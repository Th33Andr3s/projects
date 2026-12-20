"""Negative control of the statistical randomness test (D-15, phase 6).

Written by Violeta on 2026-12-20. It copies the project to a work folder
outside the repository, breaks one thing at a time in the copy, runs the copy
and says whether the defect was caught. The repository is never changed.

Usage, from the project folder:

    python tests/violeta_randomness_mutations.py --work <empty folder outside the repository> [--group <name>] [--only <case>]

Groups:
  product     defects in js/main.js, with the official sample and --fail-fast.
              Each takes one or two minutes when the test catches the defect.
              One that is not caught is cut at 9 minutes and reported as not
              caught (the four-type configurations take about six minutes).
  statistics  defects in tests/randomness.js, run with a sample of 3000
              passwords (the constant is changed in the copy, so the page
              still thinks it is official). Seconds each.
  trial       the guards of the page (another sample is a trial, bad
              arguments, a receiver that is not this computer).
  suite       defects that the static tests of the suite must catch (the
              file tests/violeta_randomness.test.js), run with run_tests.py.

Every edit must match exactly one place of the copy, or the case stops: this
avoids changing a second rule with the same text (lessons, 2026-12-19). The
diff of every edit is printed before running.

Exit code: 0 if every case ended as expected, 1 if some did not, 2 wrong use.
"""

import difflib
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
DEV_SERVER = PROJECT_DIR.parent / "dev_server.py"
OFFICIAL_LINE = "const OFFICIAL_PASSWORDS = 300000;"
SMALL_SAMPLE_LINE = "const OFFICIAL_PASSWORDS = 3000;"
CASE_TIMEOUT_SECONDS = 9 * 60
SHORT_TIMEOUT_SECONDS = 5 * 60
VERDICT_PREFIXES = ("PASS", "FAIL", "TRIAL", "ERROR")

SHUFFLE_LOOP = "for (let index = characters.length - 1; index > 0; index -= 1) {"
SHUFFLE_PICK = "const other = random_index(index + 1);"
BYTE_BUFFER = "const buffer = new Uint32Array(1);"
PICK_LINE = "return characters[random_index(characters.length)];"

SMALL = [("tests/randomness.js", OFFICIAL_LINE, SMALL_SAMPLE_LINE)]

# kind, name, edits, arguments, expected exit code, expected text in the output
CASES = [
    # ---------------- product: what the test must catch ----------------
    ("product", "no_shuffle", [("js/main.js", SHUFFLE_LOOP, SHUFFLE_LOOP.replace("index > 0", "index > characters.length"))], ["--fail-fast"], 1, "P:"),
    ("product", "shuffle_off_by_one", [("js/main.js", SHUFFLE_PICK, "const other = random_index(index);")], ["--fail-fast"], 1, "P:"),
    ("product", "shuffle_naive", [("js/main.js", SHUFFLE_PICK, "const other = random_index(characters.length);")], ["--fail-fast"], 1, "P:"),
    ("product", "skip_last_swap", [("js/main.js", SHUFFLE_LOOP, SHUFFLE_LOOP.replace("index > 0", "index > 1"))], ["--fail-fast"], 1, "P:"),
    ("product", "byte_without_rejection", [("js/main.js", BYTE_BUFFER, "const buffer = new Uint8Array(1);")], ["--fail-fast"], 1, "F1"),
    ("product", "letter_twice_in_alphabet", [("js/main.js", 'lowercase: "abcdefghijklmnopqrstuvwxyz",', 'lowercase: "aabcdefghijklmnopqrstuvwxyz",')], ["--fail-fast"], 1, "F1"),
    ("product", "symbol_never_appears", [("js/main.js", 'symbols: "!@#$%^&*()-_=+[]{};:,.<>?",', 'symbols: "!@#$%^&*()-_=+[]{};:,.<>",')], ["--fail-fast"], 1, "F1"),
    ("product", "bias_5_percent_on_two_characters", [("js/main.js", PICK_LINE, "const index = random_index(characters.length);\n  return characters[index === 1 && random_index(20) === 0 ? 0 : index];")], ["--fail-fast"], 1, "F1"),
    ("product", "no_mandatory_characters", [("js/main.js", "const characters = alphabets.map(pick_character);", "const characters = [];")], ["--fail-fast"], 1, "FAIL"),
    ("product", "confusing_l_allowed", [("js/main.js", 'const CONFUSING_CHARACTERS = "0Oo1lI|";', 'const CONFUSING_CHARACTERS = "0Oo1I|";')], ["--fail-fast"], 1, "FAIL"),
    # ---------------- statistics: the code that judges ----------------
    ("statistics", "baseline_small_sample", SMALL, [], 0, "PASS 60/60"),
    ("statistics", "small_sample_sees_no_shuffle", SMALL + [("js/main.js", SHUFFLE_LOOP, SHUFFLE_LOOP.replace("index > 0", "index > characters.length"))], ["--fail-fast"], 1, "P:"),
    ("statistics", "verdict_blind_does_not_see_no_shuffle", SMALL + [("js/main.js", SHUFFLE_LOOP, SHUFFLE_LOOP.replace("index > 0", "index > characters.length")), ("tests/randomness.js", "passed: statistic <= critical,", "passed: statistic <= critical * 1000,")], ["--fail-fast"], 0, "PASS"),
    ("statistics", "f1_formula_changed", SMALL + [("tests/randomness.js", "f1 += (observed - expected) ** 2 / expected;", "f1 += Math.abs(observed - expected) / expected;")], [], 1, "autocomprobaci"),
    ("statistics", "f2_expected_wrong", SMALL + [("tests/randomness.js", "counts.passwords * (counts.length - ALL_TYPES.length)", "counts.passwords * (counts.length - 3)")], [], 1, "autocomprobaci"),
    ("statistics", "p_variance_wrong", SMALL + [("tests/randomness.js", "variance += passwords * amount * (length - amount) /", "variance += passwords * amount * (length - 1) /")], [], 1, "autocomprobaci"),
    ("statistics", "p_uses_wrong_mean", SMALL + [("tests/randomness.js", "const mean = type_totals[type_index] / length;", "const mean = type_totals[type_index] / (length + 1);")], [], 1, "autocomprobaci"),
    ("statistics", "f1_degrees_wrong", SMALL + [("tests/randomness.js", "total_characters - counts.types.length", "total_characters - 1")], [], 2, "ERROR"),
    ("statistics", "critical_value_too_low", SMALL + [("tests/randomness.js", "83: 137.2931,", "83: 40.2931,")], [], 1, "FAIL"),
    # ---------------- trial: guards of the page ----------------
    ("trial", "other_sample_is_trial", [], ["passwords=1000"], 2, "TRIAL 60/60"),
    ("trial", "trial_guard_removed_gives_pass", [("tests/randomness.js", "official: passwords === OFFICIAL_PASSWORDS,", "official: true,")], ["passwords=1000"], 0, "PASS 60/60"),
    ("trial", "sample_not_a_number", [], ["passwords=abc"], 2, "ERROR"),
    ("trial", "sample_zero", [], ["passwords=0"], 2, "ERROR"),
    ("trial", "sample_too_big", [], ["passwords=10000001"], 2, "ERROR"),
    ("trial", "sample_with_exponent", [], ["passwords=1e3"], 2, "ERROR"),
    ("trial", "launcher_times_out_and_stops_everything", [("tests/run_randomness.py", "TIMEOUT_SECONDS = 90 * 60", "TIMEOUT_SECONDS = 20")], [], 2, "Tiempo agotado"),
    ("trial", "receiver_not_this_computer", [], ["passwords=1000", "receiver=http://127.0.0.2:9/"], 2, "ERROR"),
    ("trial", "receiver_external", [], ["passwords=1000", "receiver=http://example.com:80/"], 2, "ERROR"),
    # ---------------- suite: static tests of tests/violeta_randomness.test.js ----------------
    ("suite", "critical_83_typo", [("tests/randomness.js", "83: 137.2931,", "83: 127.2931,")], [], 1, "FAIL"),
    ("suite", "sample_changed", [("tests/randomness.js", OFFICIAL_LINE, "const OFFICIAL_PASSWORDS = 200000;")], [], 1, "FAIL"),
    ("suite", "length_added", [("tests/randomness.js", "const LENGTHS = [8, 16, 64];", "const LENGTHS = [8, 16, 32, 64];")], [], 1, "FAIL"),
    ("suite", "randomness_in_test_files", [("tests/index.html", '"./violeta_sri.test.js",', '"./violeta_sri.test.js",\n      "./randomness.js",')], [], 1, "FAIL"),
    ("suite", "randomness_mentioned_in_launcher", [("tests/run_tests.py", "TIMEOUT_SECONDS = 60", "TIMEOUT_SECONDS = 60  # randomness")], [], 1, "FAIL"),
    ("suite", "randomness_replaces_random_source", [("tests/randomness.js", 'page.press("regenerate_button");', 'page.feed_random_values([1]);\n      page.press("regenerate_button");')], [], 1, "FAIL"),
    ("suite", "randomness_uses_math_random", [("tests/randomness.js", "const YIELD_EVERY = 5000;", "const YIELD_EVERY = 5000 + Math.random() * 0;")], [], 1, "FAIL"),
    ("suite", "launcher_timeout_changed", [("tests/run_randomness.py", "TIMEOUT_SECONDS = 90 * 60", "TIMEOUT_SECONDS = 900 * 60")], [], 1, "FAIL"),
    ("suite", "receiver_open_to_network", [("tests/run_randomness.py", 'HTTPServer(("127.0.0.1", self.port), Handler)', 'HTTPServer(("0.0.0.0", self.port), Handler)')], [], 1, "FAIL"),
    ("suite", "receiver_pattern_opened", [("tests/randomness.js", "const RECEIVER_PATTERN = /^http:\\/\\/127\\.0\\.0\\.1:\\d{1,5}\\/?$/;", "const RECEIVER_PATTERN = /^http:\\/\\/[a-z0-9.]+:\\d{1,5}\\/?$/;")], [], 1, "FAIL"),
    ("suite", "trial_guard_removed", [("tests/randomness.js", "official: passwords === OFFICIAL_PASSWORDS,", "official: true,")], [], 1, "FAIL"),
    ("suite", "trial_limit_changed", [("tests/randomness.js", "const MAX_TRIAL_PASSWORDS = 10000000;", "const MAX_TRIAL_PASSWORDS = 100000000;")], [], 1, "FAIL"),
    ("suite", "trial_regex_loosened", [("tests/randomness.js", "!/^[1-9][0-9]*$/.test(raw_passwords)", "!/^[0-9]*$/.test(raw_passwords)")], [], 1, "FAIL"),
    ("suite", "document_sample_changed", [("docs/03-arquitectura.md", "| Contraseñas por configuración | 300.000 |", "| Contraseñas por configuración | 200.000 |")], [], 1, "FAIL"),
    ("suite", "document_critical_changed", [("docs/03-arquitectura.md", "| 63 | 111,3577 |", "| 63 | 111,3578 |")], [], 1, "FAIL"),
]


def read_file(path):
    # newline="" keeps the line endings, so the copy is not changed by reading
    # and writing (lessons, 2026-12-03).
    with open(path, encoding="utf-8", newline="") as handle:
        return handle.read()


def write_file(path, text):
    with open(path, "w", encoding="utf-8", newline="") as handle:
        handle.write(text)


def make_copy(work, name):
    root = work / name
    shutil.rmtree(root, ignore_errors=True)
    project = root / PROJECT_DIR.name
    shutil.copytree(
        PROJECT_DIR,
        project,
        ignore=shutil.ignore_patterns(".git", "__pycache__", "node_modules"),
    )
    shutil.copy(DEV_SERVER, root / DEV_SERVER.name)
    return project


def apply_edits(project, edits):
    """Applies each edit once and prints its diff. Returns False if one does not match exactly once."""
    for relative, old, new in edits:
        path = project / relative
        text = read_file(path)
        # Line endings of the file: the edit text uses \n.
        newline = "\r\n" if "\r\n" in text else "\n"
        old_text = old.replace("\n", newline)
        new_text = new.replace("\n", newline)
        found = text.count(old_text)
        if found != 1:
            print(f"  EDICION NO VALIDA: {relative}: el texto aparece {found} veces: {old[:60]!r}")
            return False
        changed = text.replace(old_text, new_text)
        write_file(path, changed)
        diff = list(
            difflib.unified_diff(
                text.splitlines(), changed.splitlines(), relative, relative, lineterm="", n=0
            )
        )
        for line in diff[2:]:
            print(f"  {line}")
    return True


def kill_tree(process):
    subprocess.run(
        ["taskkill", "/PID", str(process.pid), "/T", "/F"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def run_command(command, cwd, timeout):
    environment = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1")
    started = time.monotonic()
    process = subprocess.Popen(
        command,
        cwd=cwd,
        env=environment,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    try:
        output, _ = process.communicate(timeout=timeout)
        return process.returncode, output, time.monotonic() - started, False
    except subprocess.TimeoutExpired:
        kill_tree(process)
        output, _ = process.communicate()
        return None, output, time.monotonic() - started, True


TRIAL_DRIVER = """
import sys
sys.path.insert(0, "tests")
import run_randomness as launcher
original = launcher.run_randomness
extra = dict(item.split("=", 1) for item in sys.argv[1:])
launcher.run_randomness = lambda *a, **k: original(*a, extra_query=extra, **k)
sys.argv = sys.argv[:1]
sys.exit(launcher.main())
"""


def run_case(work, kind, name, edits, arguments):
    print(f"\n=== {kind} / {name}")
    project = make_copy(work, f"{kind}_{name}")
    if not apply_edits(project, edits):
        return None, "", 0.0, False
    if kind == "suite":
        command = [sys.executable, "-B", "tests/run_tests.py"]
        timeout = SHORT_TIMEOUT_SECONDS
    elif kind == "trial":
        command = [sys.executable, "-B", "-c", TRIAL_DRIVER, *arguments]
        timeout = SHORT_TIMEOUT_SECONDS
    else:
        command = [sys.executable, "-B", "tests/run_randomness.py", *arguments]
        timeout = SHORT_TIMEOUT_SECONDS if kind == "statistics" else CASE_TIMEOUT_SECONDS
    return (*run_command(command, project, timeout),)


def summarise(output):
    """The verdict line and the first lines that say what fell."""
    lines = output.splitlines()
    verdict = next((line for line in lines if line.startswith(VERDICT_PREFIXES)), "")
    fell = [line.strip() for line in lines if line.strip().startswith("FAIL ")][:4]
    return verdict, fell


def main():
    arguments = sys.argv[1:]
    work = None
    group = None
    only = None
    index = 0
    while index < len(arguments):
        if arguments[index] == "--work" and index + 1 < len(arguments):
            work = Path(arguments[index + 1])
            index += 2
        elif arguments[index] == "--group" and index + 1 < len(arguments):
            group = arguments[index + 1]
            index += 2
        elif arguments[index] == "--only" and index + 1 < len(arguments):
            only = arguments[index + 1]
            index += 2
        else:
            print(__doc__)
            return 2
    if work is None:
        print(__doc__)
        return 2
    work = work.resolve()
    if PROJECT_DIR in work.parents or work == PROJECT_DIR:
        print("La carpeta de trabajo debe estar fuera del repositorio.")
        return 2
    work.mkdir(parents=True, exist_ok=True)

    selected = [
        case for case in CASES
        if (group is None or case[0] == group) and (only is None or case[1] == only)
    ]
    if not selected:
        print("Ningun caso coincide.")
        return 2

    rows = []
    for kind, name, edits, case_arguments, expected_code, expected_text in selected:
        code, output, seconds, timed_out = run_case(work, kind, name, edits, case_arguments)
        verdict, fell = summarise(output)
        if code is None and not timed_out:
            status = "EDICION NO VALIDA"
        else:
            ok = (not timed_out) and code == expected_code and expected_text in output
            status = "COMO SE ESPERABA" if ok else "NO COMO SE ESPERABA"
        shown_code = "tiempo agotado" if timed_out else code
        print(f"  codigo {shown_code} (esperado {expected_code}), {seconds:.1f} s, veredicto: {verdict!r}")
        for line in fell:
            print(f"    cayo: {line}")
        print(f"  -> {status}")
        rows.append((kind, name, shown_code, expected_code, round(seconds, 1), verdict[:90], status))

    print("\n=== Resumen")
    for row in rows:
        print(" | ".join(str(cell) for cell in row))
    unexpected = [row for row in rows if row[-1] != "COMO SE ESPERABA"]
    print(f"\nCasos: {len(rows)}. Como se esperaba: {len(rows) - len(unexpected)}. Otros: {len(unexpected)}")
    return 1 if unexpected else 0


if __name__ == "__main__":
    sys.exit(main())
