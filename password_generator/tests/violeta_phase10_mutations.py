"""Negative control of phase 10, in copies outside the repository (Violeta).

Usage, from the project folder:

    python -X utf8 tests/violeta_phase10_mutations.py --work <empty folder outside the repository> [--group launcher|architecture] [--only <case>]

For every case it copies the whole project and dev_server.py into
<work>/<case>/, changes one thing in the copy, prints the diff, runs either the
suite (tests/run_tests.py) or the console launcher
(tests/run_console_without_webgl.py) of the copy, and compares the result with
what the case expects. The repository is never touched. It is not part of the
suite and no launcher runs it. Only the Python standard library is used.

The launcher group needs internet (the page asks Font Awesome from its CDN) and
git (read-only commands) for the page that came before phase 8.

Exit code: 0 every case gave what it expected, 1 some case did not, 2 it could
not run.
"""

import argparse
import difflib
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
REPOSITORY_DIR = PROJECT_DIR.parent
DEV_SERVER = REPOSITORY_DIR / "dev_server.py"
COPY_NAME = "password_generator"
SUITE = "tests/run_tests.py"
LAUNCHER = "tests/run_console_without_webgl.py"
SUITE_TIMEOUT_SECONDS = 240
LAUNCHER_TIMEOUT_SECONDS = 150
MAX_DIFF_LINES = 14
BEFORE_PHASE_8_COMMIT = "32af4aa"
PRODUCT_PATHS = ("index.html", "css", "js")

ARCHITECTURE_TEST = "architecture.test.js"
# Fragments of the names of the tests of architecture.test.js.
COLORS = "la tabla de colores de 4.9"
TYPOGRAPHY = "la tabla de tipografía de 4.9"
CONTRASTS = "la tabla de contrastes de 4.9"
LIMITS = "los topes de 4.4"
STORED = "la clave guardada"
COPY_TEXTS = "los textos de copiar de 4.6"
TEXTS_KEYS = "las claves de TEXTS"
NAMES = "cada nombre entre comillas"
NEGATIVE = "cuatro frases negativas"
# Fragments of the names of the tests of violeta_phase10.test.js.
OWN_COLORS = "dice lo que calcula el navegador"
OWN_LIMITS = "los topes de 4.4 se comportan"
OWN_STORED = "lo guardado de 4.5"
OWN_MILLISECONDS = "los 2.000 ms de 4.6: «Copiada»"
OWN_LISTS = "tests/index.html lista architecture.test.js"
OWN_GUARDS = "conserva sus guardas"
OWN_SECTION_1_14 = "1.14 de la arquitectura dice lo mismo"

DOC = "docs/03-arquitectura.md"
HTML = "index.html"
CSS = "css/styles.css"
MAIN = "js/main.js"
TEXTS_JS = "js/texts.js"
LAUNCHER_FILE = "tests/run_console_without_webgl.py"

DISABLE_FLAG = '            "--disable-3d-apis",\n'
HOST_RULE = (
    '            "--disable-3d-apis",\n'
    '            "--host-resolver-rules=MAP cdnjs.cloudflare.com ~NOTFOUND",\n'
)
SECOND_FORM = (
    '            "--disable-gpu",\n'
    '            "--disable-software-rasterizer",\n'
)
MAIN_TAG = '<script type="module" src="./js/main.js"></script>'
BODY_END = "</body>"


def case(name, group, runner, expect, edits=(), note="", **extra):
    """edits: tuples (file, old, new, count). count None means every one."""
    return {
        "name": name, "group": group, "runner": runner, "expect": expect,
        "edits": list(edits), "note": note, **extra,
    }


def inline(script):
    return (HTML, BODY_END, f"<script>{script}</script>\n{BODY_END}", 1)


CASES = [
    # ---------------------------------------------------------------- launcher
    case("launcher_base", "launcher", "launcher", {"exit": 0},
         note="the current page"),
    case("launcher_before_phase_8", "launcher", "launcher", {"exit": 1},
         note="E-005: three console.error of Three.js", before_phase_8=True),
    case("launcher_console_table", "launcher", "launcher", {"exit": 1},
         [inline("console.table([1])")]),
    case("launcher_console_trace", "launcher", "launcher", {"exit": 1},
         [inline("console.trace('x')")]),
    case("launcher_console_assert", "launcher", "launcher", {"exit": 1},
         [inline("console.assert(false, 'x')")]),
    case("launcher_console_dir", "launcher", "launcher", {"exit": 1},
         [inline("console.dir({})")]),
    case("launcher_unhandled_rejection", "launcher", "launcher", {"exit": 1},
         [inline("Promise.reject(new Error('x'))")]),
    case("launcher_throw_after_1s", "launcher", "launcher", {"exit": 1},
         [inline("setTimeout(() => { throw new Error('x'); }, 1000)")]),
    case("launcher_fetch_404", "launcher", "launcher", {"exit": 1},
         [inline("fetch('./nothing_here.json').then((r) => r.text())")]),
    case("launcher_fetch_body_never_read", "launcher", "launcher", {"exit": 2},
         [inline("fetch('./nothing_here.json')")],
         note="limit: a response whose body nobody reads keeps the request in "
         "flight, the launcher times out (60 s) and lists no message"),
    case("launcher_image_404", "launcher", "launcher", {"exit": 1},
         [inline("new Image().src = './nothing_here.png'")]),
    case("launcher_csp_blocks_cdn", "launcher", "launcher", {"exit": 1},
         [(HTML, "<head>", "<head><meta http-equiv=\"Content-Security-Policy\""
           " content=\"default-src 'self' 'unsafe-inline'\">", 1)],
         note="a security notice of the browser log"),
    case("launcher_message_after_quiet", "launcher", "launcher", {"exit": 0},
         [inline("setTimeout(() => console.log('late'), 6000)")],
         note="declared as not covered (1.14): after the load"),
    case("launcher_no_webgl_flag", "launcher", "launcher", {"exit": 2},
         [(LAUNCHER_FILE, DISABLE_FLAG, "", 1)], note="guard 2"),
    case("launcher_no_main_tag", "launcher", "launcher", {"exit": 2},
         [(HTML, MAIN_TAG, "", 1)], note="guard 3"),
    case("launcher_no_main_tag_and_no_guard_3", "launcher", "launcher",
         {"exit": 0},
         [(HTML, MAIN_TAG, "", 1),
          (LAUNCHER_FILE,
           "if not password or set(password) == {FILLER_CHARACTER}:",
           "if False:", 1)],
         note="shows guard 3 is the only thing that stops an empty page"),
    case("launcher_no_flag_and_no_guard_2", "launcher", "launcher",
         {"exit": 0},
         [(LAUNCHER_FILE, DISABLE_FLAG, "", 1),
          (LAUNCHER_FILE, "if webgl is None or any(webgl):", "if False:", 1)],
         note="shows guard 2 is the only thing that stops a run with WebGL"),
    case("launcher_stops_listening", "launcher", "launcher", {"exit": 2},
         [(LAUNCHER_FILE, "self.listening = True", "self.listening = False", 1)],
         note="guard 1"),
    case("launcher_second_form_of_webgl_off", "launcher", "launcher",
         {"exit": 0},
         [(LAUNCHER_FILE, DISABLE_FLAG, SECOND_FORM, 1)],
         note="--disable-gpu --disable-software-rasterizer"),
    case("launcher_offline_cdn", "launcher", "launcher", {"exit": 1},
         [(LAUNCHER_FILE, DISABLE_FLAG, HOST_RULE, 1)],
         note="the CDN host does not resolve: simulates no internet"),
    case("launcher_two_arguments", "launcher", "launcher", {"exit": 2},
         args=["a", "b"]),
    case("launcher_missing_chrome_path", "launcher", "launcher", {"exit": 2},
         args=["C:/does/not/exist/chrome.exe"]),
    case("launcher_not_chrome", "launcher", "launcher", {"exit": 2},
         args=[sys.executable], note="a program that is not Chrome"),
    case("launcher_other_working_folder", "launcher", "launcher", {"exit": 0},
         note="run from another folder", run_from_elsewhere=True),
    # ------------------------------------------------------------ architecture
    case("suite_base", "architecture", "suite", {"exit": 0}),
    case("doc_minimum_not_reached", "architecture", "suite",
         {"exit": 1, "fell": CONTRASTS},
         [(DOC, "| `--color_text` | `--color_card` | 13,92 | 4,5 |",
           "| `--color_text` | `--color_card` | 13,92 | 20 |", 1)]),
    case("doc_contrast_row_removed", "architecture", "suite",
         {"exit": 0, "not_fell": ARCHITECTURE_TEST},
         [(DOC, "| `--color_digit` | `--color_field` | 10,82 | 4,5 |\n", "", 1)],
         note="not required: the table is checked row by row"),
    case("doc_color_alpha", "architecture", "suite",
         {"exit": 1, "fell": COLORS},
         [(DOC, "| `rgba(251, 191, 119, 0.1)` |",
           "| `rgba(251, 191, 119, 0.2)` |", 1)]),
    case("doc_color_renamed", "architecture", "suite",
         {"exit": 1, "fell": COLORS},
         [(DOC, "| `--color_focus` | `#ffb020` |",
           "| `--color_focus_ring` | `#ffb020` |", 1)]),
    case("doc_color_row_repeated", "architecture", "suite",
         {"exit": 1, "fell": COLORS},
         [(DOC, "| `--color_symbol` | `#fbbf77` | Símbolos de la contraseña |\n",
           "| `--color_symbol` | `#fbbf77` | Símbolos de la contraseña |\n"
           "| `--color_symbol` | `#fbbf77` | Símbolos de la contraseña |\n", 1)]),
    case("doc_typography_property_renamed", "architecture", "suite",
         {"exit": 1, "fell": TYPOGRAPHY},
         [(DOC, "| `.option_example`, `.privacy_note` | `--font_size_note` |",
           "| `.option_example`, `.privacy_note` | `--font_size_noted` |", 1)]),
    case("doc_copy_anchor_rewritten", "architecture", "suite",
         {"exit": 1, "fell": COPY_TEXTS},
         [(DOC, "devuelve el botón a «Copiar»",
           "devuelve el botón al principio", 1)]),
    case("doc_saved_field_added", "architecture", "suite",
         {"exit": 1, "fell": STORED},
         [(DOC, "`symbols` y `avoid_confusing`.",
           "`symbols`, `avoid_confusing` y `extra`.", 1)]),
    case("doc_name_that_does_not_exist", "architecture", "suite",
         {"exit": 1, "fell": NAMES},
         [(DOC, "### 4.2 Generación de la contraseña\n",
           "### 4.2 Generación de la contraseña\n\nVer `MAX_LENGHT`.\n", 1)]),
    case("doc_milliseconds_without_dot", "architecture", "suite",
         {"exit": 0, "not_fell": ARCHITECTURE_TEST},
         [(DOC, "a los 2.000 ms (`COPIED_MILLISECONDS`)",
           "a los 2000 ms (`COPIED_MILLISECONDS`)", 1)],
         note="the same number written without the thousands dot"),
    case("doc_prose_limit_changed", "architecture", "suite",
         {"exit": 0, "not_fell": ARCHITECTURE_TEST},
         [(DOC, "no es un entero entre 8 y 64", "no es un entero entre 8 y 65", 1)],
         note="a limit in prose: declared as not compared (1.4)"),
    case("doc_with_windows_line_endings", "architecture", "suite",
         {"exit": 0, "not_fell": ARCHITECTURE_TEST}, crlf=DOC,
         note="the test normalizes line endings (other tests may not)"),
    case("html_input_min_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'type="number" min="8"', 'type="number" min="9"', 1)]),
    case("html_slider_min_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'type="range" min="8"', 'type="range" min="9"', 1)]),
    case("html_input_max_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'type="number" min="8" max="64"',
           'type="number" min="8" max="65"', 1)]),
    case("html_slider_max_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'type="range" min="8" max="64"',
           'type="range" min="8" max="65"', 1)]),
    case("html_input_value_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'max="64" value="16" inputmode',
           'max="64" value="17" inputmode', 1)]),
    case("html_slider_value_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(HTML, 'max="64" value="16" />', 'max="64" value="17" />', 1)]),
    case("html_initial_copy_label", "architecture", "suite",
         {"exit": 1, "fell": "«Copiar» está en index.html como texto inicial",
          "not_fell": COPY_TEXTS},
         [(HTML, '<span id="copy_label">Copiar</span>',
           '<span id="copy_label">Copiar ya</span>', 1)],
         note="main.js rewrites the label on opening, so only texts.test.js "
         "sees the text of index.html; architecture.test.js does not"),
    case("js_extra_saved_field", "architecture", "suite",
         {"exit": 1, "fell": STORED},
         [(MAIN, "    avoid_confusing: dom.avoid_confusing.checked,\n  };",
           "    avoid_confusing: dom.avoid_confusing.checked,\n    extra: 1,\n  };",
           1)]),
    case("js_texts_key_renamed", "architecture", "suite",
         {"exit": 1, "fell": TEXTS_KEYS},
         [(TEXTS_JS, "last_type_notice:", "last_type_notices:", 1)]),
    case("js_function_renamed_everywhere", "architecture", "suite",
         {"exit": 1, "fell": NAMES},
         [(MAIN, "render_strength", "render_power", None)]),
    case("js_math_random_in_comment", "architecture", "suite",
         {"exit": 0, "not_fell": NEGATIVE},
         [(MAIN, "// Password generator:", "// Math.random is not used. Password generator:", 1)],
         note="a comment is not code"),
    case("js_inner_html_after_a_double_slash_string", "architecture", "suite",
         {"exit": 0, "not_fell": NEGATIVE},
         [(MAIN, "const MIN_LENGTH = 8;",
           'const MIN_LENGTH = 8;\nconst PROBE_TEXT = "a//b"; '
           'document.createElement("p").innerHTML;', 1)],
         note="known hole: a // inside a string hides the rest of its line "
         "from the comment stripper, so the negative sentence does not see it"),
    case("js_minimum_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(MAIN, "const MIN_LENGTH = 8;", "const MIN_LENGTH = 9;", 1)]),
    case("js_maximum_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(MAIN, "const MAX_LENGTH = 64;", "const MAX_LENGTH = 65;", 1)]),
    case("js_default_length_only", "architecture", "suite",
         {"exit": 1, "fell": LIMITS},
         [(MAIN, "const DEFAULT_OPTIONS = {\n  length: 16,",
           "const DEFAULT_OPTIONS = {\n  length: 17,", 1)]),
    case("js_storage_key_renamed", "architecture", "suite",
         {"exit": 1, "fell": STORED},
         [(MAIN, 'const STORAGE_KEY = "password_generator_options";',
           'const STORAGE_KEY = "password_generator_option";', 1)]),
    case("js_done_text_changed", "architecture", "suite",
         {"exit": 1, "fell": COPY_TEXTS},
         [(TEXTS_JS, 'copy_done_label: "Copiada"', 'copy_done_label: "Copiado"', 1)]),
    case("js_math_random_in_code", "architecture", "suite",
         {"exit": 1, "fell": NEGATIVE},
         [(MAIN, "const MIN_LENGTH = 8;",
           "const MIN_LENGTH = 8;\nconst PROBE_VALUE = Math.random();", 1)]),
    case("css_second_root_block", "architecture", "suite",
         {"exit": 1, "fell": COLORS},
         append=(CSS, "\n:root { --color_extra_one: #000000; }\n")),
    case("own_limit_moved_in_code_and_page_only", "architecture", "suite",
         {"exit": 1, "fell": [OWN_LIMITS, LIMITS]},
         [(MAIN, "const MAX_LENGTH = 64;", "const MAX_LENGTH = 65;", 1),
          (HTML, 'max="64"', 'max="65"', None)],
         note="the document still says 64"),
    case("own_milliseconds_in_code_only", "architecture", "suite",
         {"exit": 1, "fell": [OWN_MILLISECONDS, "los 2.000 ms de 4.6 son"]},
         [(MAIN, "const COPIED_MILLISECONDS = 2000;",
           "const COPIED_MILLISECONDS = 2600;", 1)]),
    case("own_color_changed_in_css_only", "architecture", "suite",
         {"exit": 1, "fell": [OWN_COLORS, COLORS]},
         [(CSS, "--color_text: #e8eef4;", "--color_text: #e8eef5;", 1)]),
    case("own_extra_saved_field", "architecture", "suite",
         {"exit": 1, "fell": [OWN_STORED, STORED]},
         [(MAIN, "    avoid_confusing: dom.avoid_confusing.checked,\n  };",
           "    avoid_confusing: dom.avoid_confusing.checked,\n    extra: 1,\n  };",
           1)]),
    case("own_architecture_test_out_of_the_list", "architecture", "suite",
         {"exit": 1, "fell": OWN_LISTS},
         [("tests/index.html", '      "./architecture.test.js",\n', "", 1)]),
    case("own_launcher_in_the_list", "architecture", "suite",
         {"exit": 1, "fell": OWN_LISTS},
         [("tests/index.html", '      "./architecture.test.js",\n',
           '      "./architecture.test.js",\n      "./run_console_without_webgl.py",\n', 1)]),
    case("own_launcher_lost_the_webgl_flag", "architecture", "suite",
         {"exit": 1, "fell": OWN_GUARDS},
         [(LAUNCHER_FILE, DISABLE_FLAG, "", 1)]),
    case("own_launcher_stopped_clearing_the_log", "architecture", "suite",
         {"exit": 1, "fell": OWN_GUARDS},
         [(LAUNCHER_FILE, '    cdp.call("Log.clear", {}, watcher.on_event)\n', "", 1)]),
    case("own_launcher_quiet_time_changed", "architecture", "suite",
         {"exit": 1, "fell": OWN_SECTION_1_14},
         [(LAUNCHER_FILE, "QUIET_SECONDS = 2.0", "QUIET_SECONDS = 3.0", 1)]),
    case("own_launcher_time_limit_changed", "architecture", "suite",
         {"exit": 1, "fell": OWN_SECTION_1_14},
         [(LAUNCHER_FILE, "TIMEOUT_SECONDS = 60", "TIMEOUT_SECONDS = 90", 1)]),
    case("own_doc_1_14_exit_code_row", "architecture", "suite",
         {"exit": 1, "fell": OWN_SECTION_1_14},
         [(DOC, "| 1 | Algún mensaje |", "| 1 | Algún error |", 1)]),
    case("css_color_property_renamed", "architecture", "suite",
         {"exit": 1, "fell": COLORS},
         [(CSS, "--color_strength_empty", "--color_strength_blank", None)]),
]


def read_text(path):
    return path.read_bytes().decode("utf-8")


def write_text(path, text):
    path.write_bytes(text.encode("utf-8"))


def build_copy(source_case_dir):
    """Copies the project and dev_server.py; returns the project copy."""
    shutil.copytree(
        PROJECT_DIR, source_case_dir / COPY_NAME,
        ignore=shutil.ignore_patterns("__pycache__"),
    )
    shutil.copy2(DEV_SERVER, source_case_dir / "dev_server.py")
    return source_case_dir / COPY_NAME


def put_page_before_phase_8(copy_dir):
    """Replaces index.html, css/ and js/ with those of the commit before phase 8."""
    for relative in PRODUCT_PATHS:
        target = copy_dir / relative
        if target.is_dir():
            shutil.rmtree(target)
        elif target.exists():
            target.unlink()
    listing = subprocess.run(
        ["git", "-C", str(REPOSITORY_DIR), "ls-tree", "-r", "--name-only",
         BEFORE_PHASE_8_COMMIT, "--",
         *(f"{COPY_NAME}/{path}" for path in PRODUCT_PATHS)],
        capture_output=True, check=True, encoding="utf-8",
    ).stdout.split()
    for repository_path in listing:
        content = subprocess.run(
            ["git", "-C", str(REPOSITORY_DIR), "show",
             f"{BEFORE_PHASE_8_COMMIT}:{repository_path}"],
            capture_output=True, check=True,
        ).stdout
        destination = copy_dir / repository_path[len(COPY_NAME) + 1:]
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(content)
    return len(listing)


def apply_case(copy_dir, spec):
    """Applies the edits of a case. Raises if an edit does not apply as written."""
    for relative, old, new, count in spec["edits"]:
        path = copy_dir / relative
        text = read_text(path)
        found = text.count(old)
        if (count is None and found == 0) or (count is not None and found != count):
            raise RuntimeError(f"{relative}: found {found} times the text to change, expected {count}: {old[:60]!r}")
        write_text(path, text.replace(old, new))
    if spec.get("append"):
        relative, extra = spec["append"]
        path = copy_dir / relative
        write_text(path, read_text(path) + extra)
    if spec.get("crlf"):
        path = copy_dir / spec["crlf"]
        write_text(path, read_text(path).replace("\n", "\r\n"))
    if spec.get("before_phase_8"):
        print(f"  page of {BEFORE_PHASE_8_COMMIT}: {put_page_before_phase_8(copy_dir)} files")


def changed_files(copy_dir):
    names = []
    for path in sorted(PROJECT_DIR.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts:
            relative = path.relative_to(PROJECT_DIR)
            other = copy_dir / relative
            if not other.exists() or other.read_bytes() != path.read_bytes():
                names.append(relative.as_posix())
    return names


def print_diff(copy_dir, names):
    for relative in names:
        before_path = PROJECT_DIR / relative
        after_path = copy_dir / relative
        before = read_text(before_path).splitlines() if before_path.exists() else []
        after = read_text(after_path).splitlines() if after_path.exists() else []
        lines = list(difflib.unified_diff(before, after, f"a/{relative}", f"b/{relative}", lineterm="", n=0))
        for line in lines[:MAX_DIFF_LINES]:
            print(f"    {line[:160]}")
        if len(lines) > MAX_DIFF_LINES:
            print(f"    ... {len(lines) - MAX_DIFF_LINES} more diff lines")


def leftover_processes(marker):
    """Process ids whose command line mentions the folder of this run."""
    command = (
        "Get-CimInstance Win32_Process | Where-Object "
        f"{{ $_.CommandLine -like '*{marker}*' -and $_.ProcessId -ne $PID }} | ForEach-Object {{ $_.ProcessId }}"
    )
    result = subprocess.run(
        ["powershell", "-NoProfile", "-Command", command],
        capture_output=True, encoding="utf-8",
    )
    return result.stdout.split()


def run_case(spec, work_dir):
    case_dir = work_dir / spec["name"]
    copy_dir = build_copy(case_dir)
    apply_case(copy_dir, spec)
    names = changed_files(copy_dir)
    print(f"  files that differ from the repository: {names or 'none'}")
    print_diff(copy_dir, names)

    if spec["runner"] == "suite":
        command = [sys.executable, "-X", "utf8", SUITE]
        timeout = SUITE_TIMEOUT_SECONDS
    else:
        command = [sys.executable, "-X", "utf8", LAUNCHER, *spec.get("args", [])]
        timeout = LAUNCHER_TIMEOUT_SECONDS
    working_folder = work_dir if spec.get("run_from_elsewhere") else copy_dir
    if spec.get("run_from_elsewhere"):
        command[3] = str(copy_dir / LAUNCHER)
    started = time.monotonic()
    result = subprocess.run(command, cwd=working_folder, capture_output=True, encoding="utf-8", timeout=timeout)
    seconds = time.monotonic() - started
    output = (result.stdout or "") + (result.stderr or "")
    stray = leftover_processes(str(case_dir))
    return {"exit": result.returncode, "output": output, "seconds": seconds, "names": names, "stray": stray}


def judge(spec, outcome):
    """Returns (verdict, why)."""
    expect = spec["expect"]
    problems = []
    if outcome["exit"] != expect["exit"]:
        problems.append(f"exit {outcome['exit']}, expected {expect['exit']}")
    title = next((line for line in outcome["output"].splitlines() if line.startswith(("PASS", "FAIL"))), "")
    fell = expect.get("fell", [])
    for fragment in [fell] if isinstance(fell, str) else fell:
        if fragment not in outcome["output"]:
            problems.append(f"the test '{fragment}' did not fall")
    if "not_fell" in expect and expect["not_fell"] in outcome["output"]:
        problems.append(f"'{expect['not_fell']}' fell and was not expected to")
    if "not_fell" in expect and expect["not_fell"] == ARCHITECTURE_TEST and "FAIL" in title:
        # The title lists names of tests, not files: a test of this file falling
        # shows by one of its names.
        for fragment in (COLORS, TYPOGRAPHY, CONTRASTS, LIMITS, STORED, COPY_TEXTS, TEXTS_KEYS, NAMES, NEGATIVE, "los 2.000 ms", "la fila del aviso"):
            if fragment in title:
                problems.append(f"a test of architecture.test.js fell: '{fragment}'")
    if outcome["stray"]:
        problems.append(f"processes left: {outcome['stray']}")
    return ("OK" if not problems else "DIFF"), "; ".join(problems)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", required=True)
    parser.add_argument("--group", choices=("launcher", "architecture"))
    parser.add_argument("--only")
    parser.add_argument("--out")
    arguments = parser.parse_args()
    work_dir = Path(arguments.work).resolve()
    if PROJECT_DIR in work_dir.parents or work_dir == PROJECT_DIR or REPOSITORY_DIR in (work_dir, *work_dir.parents):
        print("ERROR: --work must be outside the repository.")
        return 2
    work_dir.mkdir(parents=True, exist_ok=True)
    if any(work_dir.iterdir()):
        print("ERROR: --work must be an empty folder.")
        return 2

    wanted = arguments.only.split(",") if arguments.only else None
    selected = [spec for spec in CASES if (arguments.group in (None, spec["group"])) and (wanted is None or spec["name"] in wanted)]
    if not selected:
        print("ERROR: no case selected.")
        return 2
    results = []
    for spec in selected:
        print(f"[{spec['name']}] {spec['note']}")
        try:
            outcome = run_case(spec, work_dir)
        except (RuntimeError, subprocess.SubprocessError, OSError) as error:
            print(f"  ERROR: {error}")
            results.append({"name": spec["name"], "verdict": "ERROR", "why": str(error)})
            continue
        verdict, why = judge(spec, outcome)
        tail = [line for line in outcome["output"].splitlines() if line.strip()][-4:]
        for line in tail:
            print(f"    | {line[:200]}")
        print(f"  exit {outcome['exit']} in {outcome['seconds']:.1f} s -> {verdict} {why}")
        results.append({"name": spec["name"], "verdict": verdict, "why": why, "exit": outcome["exit"], "tail": tail, "files": outcome["names"]})
        shutil.rmtree(work_dir / spec["name"], ignore_errors=True)

    print("\nSummary")
    for entry in results:
        print(f"  {entry['verdict']:5} {entry['name']} {entry['why']}")
    counts = {verdict: sum(1 for entry in results if entry["verdict"] == verdict) for verdict in ("OK", "DIFF", "ERROR")}
    print(f"  total {len(results)}: {counts}")
    if arguments.out:
        write_text(Path(arguments.out), json.dumps(results, ensure_ascii=False, indent=1))
    return 0 if counts["DIFF"] == 0 and counts["ERROR"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
