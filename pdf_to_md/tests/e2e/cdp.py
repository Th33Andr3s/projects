"""Minimal browser driver for the end-to-end tests (Python standard library only).

It starts ../dev_server.py and Chrome without a window on ports of its own
(8138 and 9238, so it never collides with tests/run_tests.py), and talks to
Chrome through the DevTools protocol over a hand-made WebSocket client.
Everything it starts is stopped in `close()`.
"""

import base64
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

SERVER_PORT = 8138
DEBUG_PORT = 9238
BASE_URL = f"http://localhost:{SERVER_PORT}"

REAL_PROJECT_DIR = Path(__file__).resolve().parent.parent.parent
# The mutation check serves an altered copy of the project from another folder.
PROJECT_DIR = Path(os.environ.get("PDF_TO_MD_PROJECT_DIR", REAL_PROJECT_DIR))
DEV_SERVER = REAL_PROJECT_DIR.parent / "dev_server.py"
CHROME_CANDIDATES = [
    Path(os.environ.get(root, "")) / "Google/Chrome/Application/chrome.exe"
    for root in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")
]

POLL_SECONDS = 0.2


class CdpError(Exception):
    pass


class WebSocket:
    """Just enough of RFC 6455 to talk to Chrome on localhost."""

    def __init__(self, url):
        host_port, path = url[len("ws://"):].split("/", 1)
        host, port = host_port.split(":")
        self.sock = socket.create_connection((host, int(port)), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall(
            (
                f"GET /{path} HTTP/1.1\r\nHost: {host_port}\r\n"
                "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
            ).encode()
        )
        response = b""
        while b"\r\n\r\n" not in response:
            response += self.sock.recv(1)
        if b" 101 " not in response.split(b"\r\n")[0]:
            raise CdpError(f"handshake failed: {response!r}")

    def send(self, text):
        payload = text.encode()
        header = bytearray([0x81])
        length = len(payload)
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header += struct.pack(">H", length)
        else:
            header.append(0x80 | 127)
            header += struct.pack(">Q", length)
        mask = os.urandom(4)
        header += mask
        masked = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
        self.sock.sendall(bytes(header) + masked)

    def _read(self, count):
        data = b""
        while len(data) < count:
            chunk = self.sock.recv(count - len(data))
            if not chunk:
                raise CdpError("connection closed")
            data += chunk
        return data

    def receive(self, timeout):
        """Returns the next text message, or None on timeout."""
        self.sock.settimeout(timeout)
        message = b""
        try:
            while True:
                first, second = self._read(2)
                opcode = first & 0x0F
                length = second & 0x7F
                if length == 126:
                    length = struct.unpack(">H", self._read(2))[0]
                elif length == 127:
                    length = struct.unpack(">Q", self._read(8))[0]
                data = self._read(length)
                if opcode == 0x8:
                    raise CdpError("closed by browser")
                if opcode in (0x9, 0xA):
                    continue
                message += data
                if first & 0x80:
                    return message.decode()
        except socket.timeout:
            return None


class Browser:
    def __init__(self, chrome_path=None):
        chrome = chrome_path or next((p for p in CHROME_CANDIDATES if p.is_file()), None)
        if chrome is None:
            raise CdpError("Chrome not found")
        for port in (SERVER_PORT, DEBUG_PORT):
            with socket.socket() as probe:
                probe.settimeout(0.5)
                if probe.connect_ex(("127.0.0.1", port)) == 0:
                    raise CdpError(f"port {port} is busy")
        self.profile = Path(tempfile.mkdtemp(prefix="pdf_to_md_e2e_"))
        self.processes = []
        self.server = subprocess.Popen(
            [sys.executable, str(DEV_SERVER), str(SERVER_PORT)],
            cwd=PROJECT_DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        self.processes.append(self.server)
        self._wait(lambda: self._http_ok(BASE_URL + "/"), 30, "dev server")
        self.chrome = subprocess.Popen(
            [
                str(chrome), "--headless", "--disable-gpu", "--no-first-run",
                "--no-default-browser-check", f"--user-data-dir={self.profile}",
                f"--remote-debugging-port={DEBUG_PORT}", "about:blank",
            ],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        self.processes.append(self.chrome)
        self._wait(self._find_page, 30, "chrome page")
        self.ws = WebSocket(self._find_page())
        self.next_id = 0
        self.events = []
        # A page with an unsaved result asks before it is left; unless a test
        # wants to look at that question, the harness accepts it so it cannot hang.
        self.auto_accept_dialogs = True
        for domain in ("Page", "Runtime", "Log", "Network", "DOM"):
            self.call(f"{domain}.enable")

    @staticmethod
    def _http_ok(url):
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                return response.status == 200
        except OSError:
            return False

    @staticmethod
    def _find_page():
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{DEBUG_PORT}/json/list", timeout=2) as r:
                for tab in json.load(r):
                    if tab.get("type") == "page":
                        return tab["webSocketDebuggerUrl"]
        except OSError:
            return None
        return None

    @staticmethod
    def _wait(condition, seconds, what):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if condition():
                return
            time.sleep(POLL_SECONDS)
        raise CdpError(f"timed out waiting for {what}")

    # -- protocol ----------------------------------------------------------

    def call(self, method, params=None, timeout=60):
        self.next_id += 1
        call_id = self.next_id
        self.ws.send(json.dumps({"id": call_id, "method": method, "params": params or {}}))
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            raw = self.ws.receive(max(0.05, deadline - time.monotonic()))
            if raw is None:
                continue
            message = json.loads(raw)
            if message.get("id") == call_id:
                if "error" in message:
                    raise CdpError(f"{method}: {message['error']}")
                return message.get("result", {})
            if "method" in message:
                self._remember(message)
        raise CdpError(f"{method} timed out")

    def _remember(self, message):
        self.events.append(message)
        if self.auto_accept_dialogs and message["method"] == "Page.javascriptDialogOpening":
            self.next_id += 1
            self.ws.send(json.dumps({
                "id": self.next_id, "method": "Page.handleJavaScriptDialog", "params": {"accept": True},
            }))

    def send(self, method, params=None):
        """Sends a command without waiting for its answer (for commands that block, such as navigating away from a page that asks first)."""
        self.next_id += 1
        self.ws.send(json.dumps({"id": self.next_id, "method": method, "params": params or {}}))

    def pump(self, seconds=0.0):
        """Reads pending events for a while."""
        deadline = time.monotonic() + seconds
        while True:
            raw = self.ws.receive(max(0.01, deadline - time.monotonic()))
            if raw is not None:
                message = json.loads(raw)
                if "method" in message:
                    self._remember(message)
            if time.monotonic() >= deadline:
                return

    def evaluate(self, expression, timeout=60):
        result = self.call(
            "Runtime.evaluate",
            {"expression": expression, "awaitPromise": True, "returnByValue": True},
            timeout,
        )
        if "exceptionDetails" in result:
            details = result["exceptionDetails"]
            text = details.get("exception", {}).get("description") or details.get("text")
            raise CdpError(f"evaluate failed: {text}")
        return result["result"].get("value")

    def wait_for(self, expression, seconds=30, what=None):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if self.evaluate(expression):
                return
            self.pump(POLL_SECONDS)
        raise CdpError(f"timed out waiting for: {what or expression}")

    # -- page helpers ------------------------------------------------------

    def open(self, path="/", width=1440, height=900, scheme="light", mobile=False):
        self.events.clear()
        self.call("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile,
        })
        self.call("Emulation.setEmulatedMedia", {
            "features": [{"name": "prefers-color-scheme", "value": scheme}],
        })
        self.call("Page.navigate", {"url": f"{BASE_URL}{path}"})
        self.wait_for("document.readyState === 'complete'", 30, "page load")
        self.pump(0.5)

    def set_file_from_disk(self, path):
        root = self.call("DOM.getDocument", {"depth": 0})["root"]["nodeId"]
        node = self.call("DOM.querySelector", {"nodeId": root, "selector": "#file_input"})["nodeId"]
        self.call("DOM.setFileInputFiles", {"files": [str(path)], "nodeId": node})

    KEYS = {
        "Tab": ("Tab", 9, None), "Enter": ("Enter", 13, "\r"), "Space": ("Space", 32, " "),
        "Escape": ("Escape", 27, None),
    }

    def press(self, name, shift=False):
        """A real key press (keydown and keyup) on the focused element."""
        code, virtual, char = self.KEYS[name]
        key = " " if name == "Space" else name
        base = {"key": key, "code": code, "windowsVirtualKeyCode": virtual,
                "modifiers": 8 if shift else 0}
        self.call("Input.dispatchKeyEvent", {**base, "type": "keyDown", **({"text": char} if char else {})})
        self.call("Input.dispatchKeyEvent", {**base, "type": "keyUp"})
        self.pump(0.05)

    def click(self, selector):
        """A real mouse click in the middle of an element (gives user activation)."""
        box = self.evaluate(
            f"(()=>{{const r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();"
            "return [r.x+r.width/2, r.y+r.height/2]})()"
        )
        for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
            self.call("Input.dispatchMouseEvent", {
                "type": kind, "x": box[0], "y": box[1], "button": "left", "clickCount": 1,
                "buttons": 1 if kind == "mousePressed" else 0,
            })
        self.pump(0.05)

    def console_problems(self):
        """Console errors and warnings, uncaught exceptions and failed loads."""
        found = []
        for event in self.events:
            method, params = event["method"], event.get("params", {})
            if method == "Runtime.exceptionThrown":
                found.append(("exception", params["exceptionDetails"].get("text", "")))
            elif method == "Runtime.consoleAPICalled" and params["type"] in ("error", "warning", "assert"):
                text = " ".join(str(a.get("value", a.get("description", ""))) for a in params["args"])
                found.append((params["type"], text))
            elif method == "Log.entryAdded" and params["entry"]["level"] in ("error", "warning"):
                found.append(("log." + params["entry"]["level"], params["entry"]["text"]))
        return found

    def requests(self):
        return [e["params"]["request"] for e in self.events if e["method"] == "Network.requestWillBeSent"]

    def close(self):
        try:
            self.ws.sock.close()
        except (OSError, AttributeError):
            pass
        for process in reversed(self.processes):
            if process.poll() is None:
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                               capture_output=True, check=False)
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                pass
        for _ in range(10):
            shutil.rmtree(self.profile, ignore_errors=True)
            if not self.profile.exists():
                break
            time.sleep(0.5)
