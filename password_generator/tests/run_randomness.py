"""Runs the statistical randomness test of this project (D-15, phase 6).

Usage, from the project folder:

    python tests/run_randomness.py [--fail-fast] [--counts <file>] [path to chrome.exe]

It starts ../dev_server.py on a free port, a receiver on another free port of
127.0.0.1, and Chrome without a window with its own temporary profile. The test
page (tests/randomness.html) puts the verdict in its title and sends the detail
to the receiver; this script prints it and stops everything it started. It
reuses the helper functions of run_tests.py without changing them. Only the
Python standard library is used (docs/03-arquitectura.md, section 3).

  --fail-fast   stop at the first configuration that fails (for the negative
                control; it does not change the verdict, which is already FAIL)
  --counts      write the counts of every configuration to this file, so the
                statistics can be recomputed apart. Pick a path outside the
                repository: nothing is written inside it.

Exit codes:
    0  the 60 tests pass
    1  some test fails, or a rule is broken
    2  timed out (90 minutes), Chrome not found, the result did not arrive, a
       process did not stop, or it was a trial with another sample
"""

import json
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from run_tests import (
    DEV_SERVER,
    EXIT_FAIL,
    EXIT_PASS,
    EXIT_PROBLEM,
    POLL_SECONDS,
    PORTS_FREE_WAIT_SECONDS,
    PROJECT_DIR,
    find_chrome,
    find_free_port,
    is_port_open,
    read_debug_port,
    read_test_page_title,
    remove_profile,
    server_answers,
    stop_process,
    wait_until,
)

PAGE_PATH = "/tests/randomness.html"
TIMEOUT_SECONDS = 90 * 60
SERVER_WAIT_SECONDS = 60
RESULT_WAIT_SECONDS = 15
MAX_RESULT_BYTES = 20 * 1024 * 1024
VERDICT_PREFIXES = ("PASS", "FAIL", "TRIAL", "ERROR")
PROGRESS_PREFIX = "RUNNING"
OPTION_FAIL_FAST = "--fail-fast"
OPTION_COUNTS = "--counts"


class ResultReceiver:
    """Takes the one POST the test page sends with the detail of the run."""

    def __init__(self):
        self.payload = None
        self.port = find_free_port()
        receiver = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                try:
                    size = int(self.headers.get("Content-Length", ""))
                except ValueError:
                    self.send_error(411)
                    return
                if size < 0 or size > MAX_RESULT_BYTES:
                    self.send_error(413)
                    return
                if receiver.payload is not None:
                    self.send_error(409)
                    return
                try:
                    receiver.payload = json.loads(self.rfile.read(size).decode("utf-8"))
                except (UnicodeDecodeError, ValueError):
                    self.send_error(400)
                    return
                self.send_response(204)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()

            def log_message(self, format, *args):
                pass

        self.server = HTTPServer(("127.0.0.1", self.port), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)

    def start(self):
        self.thread.start()

    def stop(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)
        return not self.thread.is_alive()


def parse_arguments(arguments):
    """Returns (fail_fast, counts_path, chrome_path), or None if they are wrong."""
    fail_fast = False
    counts_path = None
    chrome_path = None
    index = 0
    while index < len(arguments):
        argument = arguments[index]
        if argument == OPTION_FAIL_FAST:
            fail_fast = True
        elif argument == OPTION_COUNTS:
            index += 1
            if index >= len(arguments):
                return None
            counts_path = Path(arguments[index])
        elif argument.startswith("--") or chrome_path is not None:
            return None
        else:
            chrome_path = argument
        index += 1
    return fail_fast, counts_path, chrome_path


def print_detail(payload):
    """Prints the tests of every configuration and the measured times."""
    print(
        f"Contrasenas por configuracion: {payload['passwords_per_configuration']}"
    )
    for entry in payload["configurations"]:
        print(f"{entry['key']}  ({entry['elapsed_ms'] / 1000:.1f} s en la pagina)")
        for test in entry["tests"]:
            status = "PASS" if test["passed"] else "FAIL"
            print(
                f"  {status} {test['kind']:2} {test['detail']:9} "
                f"estadistico {test['statistic']:.4f}  gl {test['degrees_of_freedom']}  "
                f"critico {test['critical']:.4f}  cociente {test['ratio']:.4f}"
            )
    print(f"Tiempo en la pagina: {payload['total_ms'] / 1000:.1f} s")


def write_counts(counts_path, payload):
    """Writes the counts of every configuration. Returns True if it worked."""
    try:
        counts_path.write_text(
            json.dumps(payload["configurations"], ensure_ascii=False),
            encoding="utf-8",
        )
    except OSError as error:
        print(f"No se pudo escribir {counts_path}: {error}")
        return False
    print(f"Conteos guardados en {counts_path}")
    return True


def wait_for_verdict(browser, profile_dir, page_base_url, ports):
    """Returns the verdict title, or None if Chrome closed or time ran out."""
    debug_port = None
    last_progress = None
    deadline = time.monotonic() + TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        if browser.poll() is not None:
            print("Chrome se cerro antes de dar el resultado.")
            return None
        if debug_port is None:
            debug_port = read_debug_port(profile_dir)
            if debug_port is not None:
                ports.append(debug_port)
        if debug_port is not None:
            title = read_test_page_title(debug_port, page_base_url)
            if title and title.startswith(VERDICT_PREFIXES):
                return title
            if title and title.startswith(PROGRESS_PREFIX):
                # Print only when a new configuration starts, not every poll.
                progress = " ".join(title.split()[:3])
                if progress != last_progress:
                    print(title, flush=True)
                    last_progress = progress
        time.sleep(POLL_SECONDS)
    print(f"Tiempo agotado ({TIMEOUT_SECONDS // 60} min).")
    return None


def exit_code_of(title):
    if title.startswith("PASS"):
        return EXIT_PASS
    if title.startswith("FAIL"):
        return EXIT_FAIL
    return EXIT_PROBLEM


def run_randomness(
    chrome, profile_dir, started, ports, receiver, fail_fast, counts_path, extra_query=None
):
    """Starts the server and Chrome, waits for the verdict and returns the exit code.

    `extra_query` adds parameters to the page address. It is not reachable from
    the command line; it exists so the mechanics can be tried with a small sample.

    Every process it starts is appended to `started` and every port it uses to
    `ports`, so the caller can stop and check them whatever happens here.
    """
    server_port = find_free_port()
    ports.extend([server_port, receiver.port])
    page_base_url = f"http://127.0.0.1:{server_port}{PAGE_PATH}"
    query = {"receiver": f"http://127.0.0.1:{receiver.port}/"}
    if fail_fast:
        query["fail_fast"] = "1"
    query.update(extra_query or {})
    page_url = f"{page_base_url}?{urllib.parse.urlencode(query)}"

    server = subprocess.Popen(
        [sys.executable, str(DEV_SERVER), str(server_port)],
        cwd=PROJECT_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    started.append(server)
    if not wait_until(lambda: server_answers(page_base_url), SERVER_WAIT_SECONDS):
        print("El servidor de desarrollo no respondio a tiempo.")
        return EXIT_PROBLEM

    clock_start = time.monotonic()
    browser = subprocess.Popen(
        [
            str(chrome),
            "--headless",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            f"--user-data-dir={profile_dir}",
            "--remote-debugging-port=0",
            page_url,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    started.append(browser)

    title = wait_for_verdict(browser, profile_dir, page_base_url, ports)
    elapsed = time.monotonic() - clock_start
    if title is None:
        return EXIT_PROBLEM

    print(title)
    print(f"Tiempo desde que arranca Chrome hasta el veredicto: {elapsed:.1f} s")
    if not wait_until(lambda: receiver.payload is not None, RESULT_WAIT_SECONDS):
        print("No llego el detalle de la prueba.")
        return EXIT_PROBLEM
    print_detail(receiver.payload)
    counts_saved = write_counts(counts_path, receiver.payload) if counts_path else True
    code = exit_code_of(title)
    if title.startswith("TRIAL"):
        print("Fue un ensayo con otra muestra: no vale como resultado.")
    return code if counts_saved else EXIT_PROBLEM


def main():
    sys.stdout.reconfigure(errors="replace")

    parsed = parse_arguments(sys.argv[1:])
    if parsed is None:
        print(
            "Uso: python tests/run_randomness.py [--fail-fast] [--counts <archivo>] "
            "[ruta de chrome.exe]"
        )
        return EXIT_PROBLEM
    fail_fast, counts_path, chrome_path = parsed

    chrome = find_chrome(chrome_path)
    if chrome is None:
        print("No se encontro Chrome. Pasa la ruta de chrome.exe como argumento.")
        return EXIT_PROBLEM

    profile_dir = Path(tempfile.mkdtemp(prefix=f"{PROJECT_DIR.name}_randomness_"))
    started = []
    ports = []
    receiver = ResultReceiver()
    receiver.start()
    try:
        exit_code = run_randomness(
            chrome, profile_dir, started, ports, receiver, fail_fast, counts_path
        )
    finally:
        # Chrome first, then the server, then the receiver; only what this
        # script started.
        results = [stop_process(process) for process in reversed(started)]
        results.append(receiver.stop())
        profile_removed = remove_profile(profile_dir)
        ports_free = wait_until(
            lambda: not any(is_port_open(port) for port in ports),
            PORTS_FREE_WAIT_SECONDS,
        )

    if not (all(results) and ports_free):
        print("Aviso: algun proceso no termino. Revisa Chrome y el servidor de pruebas.")
        return EXIT_PROBLEM
    if not profile_removed:
        print(f"Aviso: no se pudo borrar el perfil temporal de Chrome: {profile_dir}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
