"""Checks that the page writes nothing to the console when WebGL is missing.

Usage, from the project folder:

    python tests/run_console_without_webgl.py [path to chrome.exe]

It starts ../dev_server.py on a free port and Chrome without a window, with
--disable-3d-apis, its own temporary profile and a free debugging port. It
opens the real page (index.html) and listens, through the debugging port, to
everything the browser would show in its developer tools: calls to `console`,
uncaught errors and the browser log (failed requests, security notices). It
stops everything it started. It is not part of the suite: python
tests/run_tests.py does not run it, and it needs internet because the page
asks Font Awesome from its CDN. It reuses the helper functions of run_tests.py
without changing them. Only the Python standard library is used
(docs/03-arquitectura.md, section 1.14).

Three guards keep a clean result from being empty:
  1. the listener sees a probe message written on about:blank;
  2. WebGL is really off: webgl2 and webgl give no context;
  3. the page started: #password_output no longer holds the filler dots.

Exit codes:
    0  no message
    1  some message
    2  could not run: the probe did not arrive, WebGL is available, the page did
       not generate the password, timed out (60 seconds), Chrome not found or a
       process did not stop
"""

import base64
import hashlib
import json
import os
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from run_tests import (
    DEV_SERVER,
    EXIT_FAIL,
    EXIT_PASS,
    EXIT_PROBLEM,
    PORTS_FREE_WAIT_SECONDS,
    PROJECT_DIR,
    find_chrome,
    find_free_port,
    is_port_open,
    read_debug_port,
    remove_profile,
    server_answers,
    stop_process,
    wait_until,
)

TIMEOUT_SECONDS = 60
QUIET_SECONDS = 2.0
SERVER_WAIT_SECONDS = 30
DEBUG_PORT_WAIT_SECONDS = 30
PROBE_WAIT_SECONDS = 5
COMMAND_WAIT_SECONDS = 10
SOCKET_CONNECT_SECONDS = 5
EVENT_POLL_SECONDS = 0.25
MAX_FRAME_WAIT_SECONDS = 30
MAX_DESCRIPTION_CHARACTERS = 300

PAGE_PATH = "/index.html"
# The periodic request of the reload notice that dev_server.py adds to pages. It
# is not the page's own activity, so it must not keep the wait going.
DEV_STATUS_ROUTE = "/__dev_status"
PROBE_TOKEN = "console-without-webgl-probe"
# index.html shows these characters in #password_output until main.js generates
# the first password.
FILLER_CHARACTER = chr(0x2022)

WEBSOCKET_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
OPCODE_TEXT = 0x1
OPCODE_CLOSE = 0x8
OPCODE_PING = 0x9
OPCODE_PONG = 0xA
FINAL_BIT = 0x80
MASK_BIT = 0x80
SMALL_PAYLOAD_LIMIT = 126
MEDIUM_PAYLOAD_LIMIT = 65536
RECEIVE_CHUNK_BYTES = 65536

MESSAGE_EVENTS = (
    "Runtime.consoleAPICalled",
    "Runtime.exceptionThrown",
    "Log.entryAdded",
)
WEBGL_CHECK = (
    "['webgl2','webgl'].map(function(kind){try{"
    "return document.createElement('canvas').getContext(kind)!==null"
    "}catch(error){return false}})"
)
PASSWORD_READ = (
    "(function(){var output=document.getElementById('password_output');"
    "return output===null?null:output.textContent.trim()})()"
)


class DevToolsSocket:
    """A minimal WebSocket client, enough to talk to Chrome's debugging port.

    Python has no WebSocket client in its standard library. This one only does
    what Chrome needs here: text messages, long messages split in frames, ping
    and close. It is not a general client.
    """

    def __init__(self, url):
        parts = urllib.parse.urlsplit(url)
        self.sock = socket.create_connection(
            (parts.hostname, parts.port), timeout=SOCKET_CONNECT_SECONDS
        )
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        request = (
            f"GET {parts.path} HTTP/1.1\r\n"
            f"Host: {parts.hostname}:{parts.port}\r\n"
            "Upgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(request.encode("ascii"))
        self.buffer = b""
        while b"\r\n\r\n" not in self.buffer:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise OSError("the debugging port closed the handshake")
            self.buffer += chunk
        head, self.buffer = self.buffer.split(b"\r\n\r\n", 1)
        expected = base64.b64encode(
            hashlib.sha1((key + WEBSOCKET_GUID).encode("ascii")).digest()
        )
        if not head.startswith(b"HTTP/1.1 101") or expected not in head:
            raise OSError(f"the debugging port refused the handshake: {head[:80]!r}")
        self.next_id = 0

    def close(self):
        self.sock.close()

    def _send_frame(self, opcode, payload):
        mask = os.urandom(4)
        masked = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
        size = len(payload)
        if size < SMALL_PAYLOAD_LIMIT:
            header = struct.pack("!BB", FINAL_BIT | opcode, MASK_BIT | size)
        elif size < MEDIUM_PAYLOAD_LIMIT:
            header = struct.pack(
                "!BBH", FINAL_BIT | opcode, MASK_BIT | SMALL_PAYLOAD_LIMIT, size
            )
        else:
            header = struct.pack(
                "!BBQ", FINAL_BIT | opcode, MASK_BIT | 127, size
            )
        self.sock.sendall(header + mask + masked)

    def _read_bytes(self, count, deadline):
        """Returns `count` bytes, or None if the deadline passes first."""
        while len(self.buffer) < count:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                return None
            self.sock.settimeout(remaining)
            try:
                chunk = self.sock.recv(RECEIVE_CHUNK_BYTES)
            except socket.timeout:
                return None
            if not chunk:
                raise OSError("the debugging port closed the connection")
            self.buffer += chunk
        data, self.buffer = self.buffer[:count], self.buffer[count:]
        return data

    def send(self, method, params=None):
        """Sends a command and returns its id."""
        self.next_id += 1
        message = {"id": self.next_id, "method": method, "params": params or {}}
        self._send_frame(OPCODE_TEXT, json.dumps(message).encode("utf-8"))
        return self.next_id

    def receive(self, seconds):
        """Returns the next message as a dict, or None if none arrives in time."""
        deadline = time.monotonic() + seconds
        parts = []
        while True:
            head = self._read_bytes(2, deadline)
            if head is None:
                return None
            is_final = head[0] & FINAL_BIT
            opcode = head[0] & 0x0F
            size = head[1] & 0x7F
            # A frame that started is read whole, even past the deadline: cutting
            # it would leave the stream out of step.
            frame_deadline = time.monotonic() + MAX_FRAME_WAIT_SECONDS
            if size == SMALL_PAYLOAD_LIMIT:
                size = struct.unpack("!H", self._read_bytes(2, frame_deadline))[0]
            elif size == 127:
                size = struct.unpack("!Q", self._read_bytes(8, frame_deadline))[0]
            payload = self._read_bytes(size, frame_deadline)
            if payload is None:
                raise OSError("a message from the debugging port was cut short")
            if opcode == OPCODE_CLOSE:
                raise OSError("the debugging port closed the connection")
            if opcode == OPCODE_PING:
                self._send_frame(OPCODE_PONG, payload)
                continue
            parts.append(payload)
            if is_final:
                return json.loads(b"".join(parts).decode("utf-8"))

    def call(self, method, params, on_event, seconds=COMMAND_WAIT_SECONDS):
        """Runs a command and returns its answer. Events that arrive go to on_event."""
        wanted = self.send(method, params)
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            message = self.receive(deadline - time.monotonic())
            if message is None:
                break
            if message.get("id") == wanted:
                if "error" in message:
                    raise OSError(f"{method} failed: {message['error']}")
                return message
            on_event(message)
        raise OSError(f"no answer to {method}")


class PageWatcher:
    """Collects what the browser reports and tells when the page has settled."""

    def __init__(self):
        self.messages = []
        self.urls = []
        self.in_flight = set()
        self.loaded = False
        self.last_activity = time.monotonic()
        self.listening = True

    def on_event(self, event):
        # A copy of the launcher that stops listening must be caught by the probe.
        if not self.listening:
            return
        method = event.get("method")
        params = event.get("params", {})
        if method in MESSAGE_EVENTS:
            self.messages.append(event)
            self._touch()
        elif method == "Page.loadEventFired":
            self.loaded = True
            self._touch()
        elif method == "Network.requestWillBeSent":
            url = params["request"]["url"]
            if DEV_STATUS_ROUTE not in url:
                self.in_flight.add(params["requestId"])
                self.urls.append(url)
                self._touch()
        elif method in ("Network.loadingFinished", "Network.loadingFailed"):
            if params["requestId"] in self.in_flight:
                self.in_flight.discard(params["requestId"])
                self._touch()

    def _touch(self):
        self.last_activity = time.monotonic()

    def is_quiet(self):
        return (
            self.loaded
            and not self.in_flight
            and time.monotonic() - self.last_activity >= QUIET_SECONDS
        )

    def reset(self):
        self.messages.clear()
        self.urls.clear()
        self.in_flight.clear()
        self.loaded = False
        self._touch()


def describe_message(event):
    """One line with the kind and the origin of a message, for the report."""
    method = event["method"]
    params = event["params"]
    if method == "Runtime.consoleAPICalled":
        text = " ".join(
            str(argument.get("value", argument.get("description", "")))
            for argument in params.get("args", [])
        )
        frames = params.get("stackTrace", {}).get("callFrames", [])
        origin = f" ({frames[0].get('url', '')}:{frames[0].get('lineNumber', '')})" if frames else ""
        line = f"console.{params.get('type', '?')}: {text}{origin}"
    elif method == "Runtime.exceptionThrown":
        details = params["exceptionDetails"]
        text = details.get("exception", {}).get("description", details.get("text", ""))
        origin = f" ({details.get('url', '')}:{details.get('lineNumber', '')})"
        line = f"error sin capturar: {text}{origin}"
    else:
        entry = params["entry"]
        line = (
            f"registro del navegador {entry.get('source', '?')}/"
            f"{entry.get('level', '?')}: {entry.get('text', '')} "
            f"({entry.get('url', '')})"
        )
    return line[:MAX_DESCRIPTION_CHARACTERS].replace("\n", " ")


def evaluate(cdp, watcher, expression):
    answer = cdp.call(
        "Runtime.evaluate",
        {"expression": expression, "returnByValue": True},
        watcher.on_event,
    )
    return answer["result"]["result"].get("value")


def read_probe(cdp, watcher):
    """Guard 1: writes a message on about:blank and waits until it is heard."""
    cdp.call(
        "Runtime.evaluate",
        {"expression": f"console.warn('{PROBE_TOKEN}')"},
        watcher.on_event,
    )
    deadline = time.monotonic() + PROBE_WAIT_SECONDS
    while time.monotonic() < deadline:
        if any(
            PROBE_TOKEN in describe_message(event) for event in watcher.messages
        ):
            return True
        event = cdp.receive(EVENT_POLL_SECONDS)
        if event:
            watcher.on_event(event)
    return False


def check_console(chrome, profile_dir, started, ports):
    """Runs the check and returns the exit code.

    Every process it starts is appended to `started` and every port it uses to
    `ports`, so the caller can stop and check them whatever happens here.
    """
    server_port = find_free_port()
    ports.append(server_port)
    page_url = f"http://127.0.0.1:{server_port}{PAGE_PATH}"

    server = subprocess.Popen(
        [sys.executable, str(DEV_SERVER), str(server_port)],
        cwd=PROJECT_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    started.append(server)
    if not wait_until(lambda: server_answers(page_url), SERVER_WAIT_SECONDS):
        print("ERROR: el servidor de desarrollo no respondio a tiempo.")
        return EXIT_PROBLEM

    browser = subprocess.Popen(
        [
            str(chrome),
            "--headless",
            "--disable-3d-apis",
            "--no-first-run",
            "--no-default-browser-check",
            f"--user-data-dir={profile_dir}",
            "--remote-debugging-port=0",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    started.append(browser)
    if not wait_until(
        lambda: read_debug_port(profile_dir) is not None, DEBUG_PORT_WAIT_SECONDS
    ):
        print("ERROR: Chrome no abrio el puerto de depuracion a tiempo.")
        return EXIT_PROBLEM
    debug_port = read_debug_port(profile_dir)
    ports.append(debug_port)

    with urllib.request.urlopen(
        f"http://127.0.0.1:{debug_port}/json/list", timeout=SOCKET_CONNECT_SECONDS
    ) as response:
        tabs = json.load(response)
    target = next((tab for tab in tabs if tab.get("type") == "page"), None)
    if target is None:
        print("ERROR: Chrome no tiene ninguna pestana.")
        return EXIT_PROBLEM

    cdp = DevToolsSocket(target["webSocketDebuggerUrl"])
    try:
        return observe_page(cdp, page_url)
    finally:
        cdp.close()


def observe_page(cdp, page_url):
    watcher = PageWatcher()
    for method in ("Runtime.enable", "Log.enable", "Page.enable", "Network.enable"):
        cdp.call(method, {}, watcher.on_event)
    # With the cache on, a resource served from it is never requested and so is
    # never seen.
    cdp.call("Network.setCacheDisabled", {"cacheDisabled": True}, watcher.on_event)

    if not read_probe(cdp, watcher):
        print("ERROR: el lanzador no oyo el mensaje de sonda: no puede ver la consola.")
        return EXIT_PROBLEM
    # The tab can replay messages of an earlier page: clear what the browser
    # keeps and the launcher's own list before the page loads.
    cdp.call("Runtime.discardConsoleEntries", {}, watcher.on_event)
    cdp.call("Log.clear", {}, watcher.on_event)
    watcher.reset()

    started_at = time.monotonic()
    navigation = cdp.call("Page.navigate", {"url": page_url}, watcher.on_event)
    if "errorText" in navigation["result"]:
        print(f"ERROR: no se pudo abrir la pagina: {navigation['result']['errorText']}")
        return EXIT_PROBLEM
    deadline = started_at + TIMEOUT_SECONDS
    while not watcher.is_quiet():
        if time.monotonic() > deadline:
            print(
                f"ERROR: tiempo agotado ({TIMEOUT_SECONDS} s): la pagina no quedo en calma "
                f"(cargada: {watcher.loaded}, peticiones en curso: {len(watcher.in_flight)})."
            )
            return EXIT_PROBLEM
        event = cdp.receive(EVENT_POLL_SECONDS)
        if event:
            watcher.on_event(event)
    found = list(watcher.messages)
    # Stop counting: what the checks below do must not add messages.
    watcher.listening = False

    webgl = evaluate(cdp, watcher, WEBGL_CHECK)
    password = evaluate(cdp, watcher, PASSWORD_READ)
    print(f"peticiones de la pagina: {len(watcher.urls)}")
    for url in watcher.urls:
        print(f"  {url}")
    print(f"WebGL 2 y WebGL disponibles: {webgl}")
    if webgl is None or any(webgl):
        print("ERROR: hay WebGL: el navegador ignoro --disable-3d-apis y la corrida no prueba nada.")
        return EXIT_PROBLEM
    if not password or set(password) == {FILLER_CHARACTER}:
        print("ERROR: la pagina no genero la contrasena: no arranco.")
        return EXIT_PROBLEM

    if not found:
        print("PASS: ningun mensaje en la consola.")
        return EXIT_PASS
    print(f"FAIL: {len(found)} mensaje(s) en la consola:")
    for event in found:
        print(f"  {describe_message(event)}")
    return EXIT_FAIL


def main():
    sys.stdout.reconfigure(errors="replace")

    if len(sys.argv) > 2:
        print("Uso: python tests/run_console_without_webgl.py [ruta de chrome.exe]")
        return EXIT_PROBLEM
    chrome = find_chrome(sys.argv[1] if len(sys.argv) > 1 else None)
    if chrome is None:
        print("No se encontro Chrome. Pasa la ruta de chrome.exe como primer argumento.")
        return EXIT_PROBLEM

    profile_dir = Path(tempfile.mkdtemp(prefix=f"{PROJECT_DIR.name}_console_chrome_"))
    started = []
    ports = []
    try:
        exit_code = check_console(chrome, profile_dir, started, ports)
    except (OSError, ValueError, KeyError, urllib.error.URLError) as error:
        print(f"ERROR: la comprobacion no pudo ejecutarse: {error}")
        exit_code = EXIT_PROBLEM
    finally:
        # Chrome first, then the server; only what this script started.
        results = [stop_process(process) for process in reversed(started)]
        profile_removed = remove_profile(profile_dir)
        ports_free = wait_until(
            lambda: not any(is_port_open(port) for port in ports),
            PORTS_FREE_WAIT_SECONDS,
        )

    if not (all(results) and ports_free):
        print("Aviso: algun proceso no termino. Revisa Chrome y el servidor de desarrollo.")
        return EXIT_PROBLEM
    if not profile_removed:
        print(f"Aviso: no se pudo borrar el perfil temporal de Chrome: {profile_dir}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
