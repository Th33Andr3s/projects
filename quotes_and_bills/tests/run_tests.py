"""Runs the browser tests of this project without opening a browser by hand.

Usage, from the project folder:

    python tests/run_tests.py [path to chrome.exe]

It asks the system for free ports, starts ../dev_server.py on one of them,
starts Chrome without a window with its own temporary profile and a free
debugging port, reads the title of the test page through that port, and stops
everything it started. Only the Python standard library is used (architecture,
section 10.3). The ports change on every run, so it never collides with a
server that is already open.

Exit codes:
    0  all tests pass
    1  some test fails, or no test ran
    2  timed out, Chrome not found, or a process did not stop
"""

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

TIMEOUT_SECONDS = 60
POLL_SECONDS = 0.5
STOP_WAIT_SECONDS = 10
PORTS_FREE_WAIT_SECONDS = 5

EXIT_PASS = 0
EXIT_FAIL = 1
EXIT_PROBLEM = 2

PROJECT_DIR = Path(__file__).resolve().parent.parent
DEV_SERVER = PROJECT_DIR.parent / "dev_server.py"

CHROME_RELATIVE_PATH = Path("Google") / "Chrome" / "Application" / "chrome.exe"
CHROME_ROOT_VARIABLES = ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")
DEBUG_PORT_FILE = "DevToolsActivePort"


def find_chrome(explicit_path):
    """Returns the path of chrome.exe, or None if it is not found."""
    if explicit_path:
        path = Path(explicit_path)
        return path if path.is_file() else None
    for variable in CHROME_ROOT_VARIABLES:
        root = os.environ.get(variable)
        if root and (Path(root) / CHROME_RELATIVE_PATH).is_file():
            return Path(root) / CHROME_RELATIVE_PATH
    return None


def find_free_port():
    """Asks the system for a port nobody is using right now."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.settimeout(0.5)
        return probe.connect_ex(("127.0.0.1", port)) == 0


def wait_until(condition, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if condition():
            return True
        time.sleep(POLL_SECONDS)
    return False


def server_answers(page_url):
    try:
        with urllib.request.urlopen(page_url, timeout=2) as response:
            return response.status == 200
    except (urllib.error.URLError, OSError):
        return False


def read_debug_port(profile_dir):
    """Returns the debugging port Chrome chose, or None if it is not known yet.

    With --remote-debugging-port=0 Chrome picks a free port and writes it as
    the first line of DevToolsActivePort inside its profile folder.
    """
    port_file = profile_dir / DEBUG_PORT_FILE
    try:
        first_line = port_file.read_text(encoding="utf-8").splitlines()[0]
        return int(first_line)
    except (OSError, IndexError, ValueError):
        return None


def read_test_page_title(debug_port, page_url):
    """Returns the title of the test page tab, or None if it is not there."""
    try:
        url = f"http://127.0.0.1:{debug_port}/json/list"
        with urllib.request.urlopen(url, timeout=2) as response:
            tabs = json.load(response)
    except (urllib.error.URLError, OSError, ValueError):
        return None
    for tab in tabs:
        if tab.get("type") == "page" and tab.get("url", "").startswith(page_url):
            return tab.get("title", "")
    return None


def stop_process(process):
    """Stops a process and everything it started. Returns True if it is gone."""
    if process.poll() is None:
        if os.name == "nt":
            # Chrome starts child processes; /T takes the whole tree down.
            subprocess.run(
                ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                capture_output=True,
                check=False,
            )
        else:
            process.kill()
    try:
        process.wait(timeout=STOP_WAIT_SECONDS)
    except subprocess.TimeoutExpired:
        return False
    return True


def remove_profile(profile_dir):
    # Chrome may take a moment to release its files after it exits.
    for _ in range(10):
        shutil.rmtree(profile_dir, ignore_errors=True)
        if not profile_dir.exists():
            return True
        time.sleep(POLL_SECONDS)
    return False


def run_tests(chrome, profile_dir, started, ports):
    """Starts the server and Chrome, waits for the verdict and returns the exit code.

    Every process it starts is appended to `started` and every port it uses to
    `ports`, so the caller can stop and check them whatever happens here.
    """
    server_port = find_free_port()
    ports.append(server_port)
    page_url = f"http://127.0.0.1:{server_port}/tests/"

    server = subprocess.Popen(
        [sys.executable, str(DEV_SERVER), str(server_port)],
        cwd=PROJECT_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    started.append(server)
    if not wait_until(lambda: server_answers(page_url), TIMEOUT_SECONDS):
        print("El servidor de desarrollo no respondio a tiempo.")
        return EXIT_PROBLEM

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

    title = None
    debug_port = None
    deadline = time.monotonic() + TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        if browser.poll() is not None:
            print("Chrome se cerro antes de dar el resultado.")
            return EXIT_PROBLEM
        if debug_port is None:
            debug_port = read_debug_port(profile_dir)
            if debug_port is not None:
                ports.append(debug_port)
        if debug_port is not None:
            title = read_test_page_title(debug_port, page_url)
            if title and title.startswith(("PASS", "FAIL")):
                break
        time.sleep(POLL_SECONDS)
    else:
        print(f"Tiempo agotado ({TIMEOUT_SECONDS} s). Ultimo titulo: {title!r}")
        return EXIT_PROBLEM

    print(title)
    if title.startswith("PASS"):
        return EXIT_PASS
    if "internet" in title:
        print(
            "Las pruebas de lectura de PDF descargan pdf.js de cdn.jsdelivr.net y "
            "necesitan internet. Revisa tu conexion."
        )
    print("Para ver el detalle: python ../dev_server.py y abrir http://localhost:8080/tests/")
    return EXIT_FAIL


def main():
    sys.stdout.reconfigure(errors="replace")

    chrome = find_chrome(sys.argv[1] if len(sys.argv) > 1 else None)
    if chrome is None:
        print("No se encontro Chrome. Pasa la ruta de chrome.exe como primer argumento.")
        return EXIT_PROBLEM

    profile_dir = Path(tempfile.mkdtemp(prefix="quotes_and_bills_chrome_"))
    started = []
    ports = []
    try:
        exit_code = run_tests(chrome, profile_dir, started, ports)
    finally:
        # Chrome first, then the server; only what this script started.
        results = [stop_process(process) for process in reversed(started)]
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
