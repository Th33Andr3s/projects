"""Independent checks of the statistical randomness test (D-15, phase 6).

Written by Violeta on 2026-12-20. It does not use the code of the test under
check (tests/randomness.js): the formulas come from section 3.4 and the
thresholds from section 3.5 of docs/03-arquitectura.md, written again here.
Only the Python standard library is used.

Usage, from the project folder:

    python tests/violeta_randomness_recount.py critical
    python tests/violeta_randomness_recount.py recount <counts.json>

  critical  computes the ten critical values again, with two different
            methods, and compares them with the table of randomness.js
  recount   reads the file written by `run_randomness.py --counts`, checks that
            the counts add up, recomputes the 60 statistics with exact
            fractions and compares them with the ones the page computed

Exit codes: 0 everything agrees, 1 something differs, 2 wrong usage.
"""

import json
import math
import re
import sys
from fractions import Fraction
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
RANDOMNESS_JS = PROJECT_DIR / "tests" / "randomness.js"

# Bonferroni: 0.01 for the whole set, over 60 tests, upper tail only (3.2).
SIGNIFICANCE_PER_TEST = 0.01 / 60
# Written again here on purpose (lessons, 2026-12-07): not read from the code.
EXPECTED_CRITICAL = {
    3: 20.0383,
    7: 28.6628,
    9: 32.4464,
    15: 42.8408,
    23: 55.4909,
    24: 57.0110,
    25: 58.5205,
    63: 111.3577,
    77: 129.5955,
    83: 137.2931,
}
CRITICAL_DECIMALS = 4
RELATIVE_TOLERANCE = 1e-9
FOUR_TYPES = 4
EXPECTED_TESTS = 60


# ---------------------------------------------------------------------------
# Chi-square tail, two methods
# ---------------------------------------------------------------------------

def tail_closed_form(degrees, statistic):
    """P(chi2 > statistic) with the finite sums valid for whole and half-whole a."""
    x = statistic / 2
    if degrees % 2 == 0:
        return math.exp(-x) * sum(x**k / math.factorial(k) for k in range(degrees // 2))
    half_steps = (degrees - 1) // 2
    total = math.erfc(math.sqrt(x))
    for k in range(1, half_steps + 1):
        total += math.exp(-x) * x ** (k - 0.5) / math.gamma(k + 0.5)
    return total


def tail_incomplete_gamma(degrees, statistic):
    """Same probability from the regularised upper incomplete gamma function:
    the series below a + 1 and the continued fraction above it."""
    a = degrees / 2
    x = statistic / 2
    log_prefix = -x + a * math.log(x) - math.lgamma(a)
    if x < a + 1:
        term = 1 / a
        total = term
        n = a
        for _ in range(100000):
            n += 1
            term *= x / n
            total += term
            if abs(term) < abs(total) * 1e-16:
                break
        return 1 - math.exp(log_prefix) * total
    tiny = 1e-300
    b = x + 1 - a
    c = 1 / tiny
    d = 1 / b
    h = d
    for i in range(1, 100000):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        d = tiny if abs(d) < tiny else d
        c = b + an / c
        c = tiny if abs(c) < tiny else c
        d = 1 / d
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-16:
            break
    return math.exp(log_prefix) * h


def quantile(tail_function, degrees, probability):
    """Statistic whose upper-tail probability is `probability`, by bisection."""
    low, high = 0.0, 10.0 * degrees + 100
    for _ in range(200):
        middle = (low + high) / 2
        if tail_function(degrees, middle) > probability:
            low = middle
        else:
            high = middle
    return (low + high) / 2


def read_table_of_randomness_js():
    text = RANDOMNESS_JS.read_text(encoding="utf-8")
    block = re.search(r"const CRITICAL_VALUES = \{(.*?)\};", text, re.S)
    if not block:
        return None
    return {
        int(key): float(value)
        for key, value in re.findall(r"(\d+):\s*([0-9.]+)", block.group(1))
    }


def command_critical():
    code = 0
    in_code = read_table_of_randomness_js()
    if in_code != EXPECTED_CRITICAL:
        print(f"La tabla de randomness.js no es la esperada: {in_code}")
        code = 1
    print("gl   cierre_cerrada  gamma_incompleta  esperado  randomness.js")
    for degrees, expected in EXPECTED_CRITICAL.items():
        closed = quantile(tail_closed_form, degrees, SIGNIFICANCE_PER_TEST)
        gamma = quantile(tail_incomplete_gamma, degrees, SIGNIFICANCE_PER_TEST)
        ok = (
            round(closed, CRITICAL_DECIMALS) == expected
            and round(gamma, CRITICAL_DECIMALS) == expected
            and in_code is not None
            and in_code.get(degrees) == expected
        )
        print(
            f"{degrees:<4} {closed:14.6f} {gamma:17.6f} {expected:9.4f} "
            f"{in_code.get(degrees) if in_code else None}  {'OK' if ok else 'DIFIERE'}"
        )
        if not ok:
            code = 1
    # Known table values, to show the two methods are right (5 % points).
    for degrees, known in ((1, 3.8415), (10, 18.3070), (30, 43.7730)):
        for name, function in (("cerrada", tail_closed_form), ("gamma", tail_incomplete_gamma)):
            value = quantile(function, degrees, 0.05)
            if round(value, 4) != known:
                print(f"Control de {name} con {degrees} gl: {value:.4f} en lugar de {known}")
                code = 1
    print("Controles de las dos formulas con puntos conocidos del 5 %: hechos")
    return code


# ---------------------------------------------------------------------------
# Recount from the counts
# ---------------------------------------------------------------------------

def check_counts_add_up(entry):
    """Returns a list of problems in the sums of one configuration."""
    problems = []
    counts = entry["counts"]
    key = counts["key"]
    passwords = counts["passwords"]
    length = counts["length"]
    four = len(counts["types"]) == FOUR_TYPES
    all_characters = sum(sum(t["character_counts"]) for t in counts["types"])
    if all_characters != passwords * length:
        problems.append(f"{key}: {all_characters} caracteres y se esperaban {passwords * length}")
    for type_ in counts["types"]:
        histogram = type_["amount_histogram"]
        if sum(histogram) != passwords:
            problems.append(f"{key} {type_['name']}: el histograma suma {sum(histogram)}")
        by_histogram = sum(amount * n for amount, n in enumerate(histogram))
        if by_histogram != sum(type_["character_counts"]):
            problems.append(f"{key} {type_['name']}: histograma y conteo de caracteres no cuadran")
        if histogram[0] != 0:
            problems.append(f"{key} {type_['name']}: hay contrasenas sin ese tipo")
        if len(type_["character_counts"]) != len(type_["characters"]):
            problems.append(f"{key} {type_['name']}: conteos y alfabeto de distinto tamano")
        if four:
            if sum(type_["position_counts"]) != sum(type_["character_counts"]):
                problems.append(f"{key} {type_['name']}: las posiciones no suman lo contado")
    if four:
        for position in range(length):
            in_position = sum(t["position_counts"][position] for t in counts["types"])
            if in_position != passwords:
                problems.append(f"{key} posicion {position}: {in_position} y se esperaban {passwords}")
    return problems


def recompute(counts):
    """The statistics of one configuration, from section 3.4 of the architecture."""
    results = {}
    types = counts["types"]
    totals = [sum(t["character_counts"]) for t in types]
    size_total = sum(len(t["characters"]) for t in types)

    f1 = Fraction(0)
    for type_, total in zip(types, totals):
        expected = Fraction(total, len(type_["characters"]))
        for observed in type_["character_counts"]:
            f1 += (observed - expected) ** 2 / expected
    results["F1"] = (f1, size_total - len(types))

    if len(types) != FOUR_TYPES:
        return results

    passwords = counts["passwords"]
    length = counts["length"]
    f2 = Fraction(0)
    for type_, total in zip(types, totals):
        observed = total - passwords
        expected = Fraction(passwords * (length - FOUR_TYPES) * len(type_["characters"]), size_total)
        f2 += (observed - expected) ** 2 / expected
    results["F2"] = (f2, FOUR_TYPES - 1)

    for type_, total in zip(types, totals):
        mean = Fraction(total, length)
        spread = sum((Fraction(c) - mean) ** 2 for c in type_["position_counts"])
        variance = sum(
            Fraction(n * d * (length - d), length * (length - 1))
            for d, n in enumerate(type_["amount_histogram"])
        )
        results[f"P:{type_['name']}"] = (spread / variance, length - 1)
    return results


def command_recount(path):
    entries = json.loads(Path(path).read_text(encoding="utf-8"))
    code = 0
    compared = 0
    worst = 0.0
    z_scores = []
    for entry in entries:
        for problem in check_counts_add_up(entry):
            print(f"SUMA: {problem}")
            code = 1
        mine = recompute(entry["counts"])
        theirs = {
            (f"{t['kind']}:{t['detail']}" if t["detail"] else t["kind"]): t
            for t in entry["tests"]
        }
        if set(mine) != set(theirs):
            print(f"{entry['key']}: pruebas distintas {sorted(mine)} contra {sorted(theirs)}")
            code = 1
            continue
        for name, (statistic, degrees) in mine.items():
            value = float(statistic)
            their = theirs[name]
            relative = abs(value - their["statistic"]) / max(1.0, abs(value))
            worst = max(worst, relative)
            compared += 1
            critical = EXPECTED_CRITICAL[degrees]
            if their["degrees_of_freedom"] != degrees or their["critical"] != critical:
                print(f"{entry['key']} {name}: gl o critico distintos")
                code = 1
            if relative > RELATIVE_TOLERANCE:
                print(f"{entry['key']} {name}: mio {value} contra {their['statistic']}")
                code = 1
            if (value <= critical) != their["passed"]:
                print(f"{entry['key']} {name}: el veredicto de la prueba no coincide")
                code = 1
            z_scores.append((value - degrees) / math.sqrt(2 * degrees))
    print(f"Pruebas recalculadas: {compared} de {EXPECTED_TESTS}")
    print(f"Diferencia relativa maxima con la pagina: {worst:.2e}")
    if z_scores:
        mean_z = sum(z_scores) / len(z_scores)
        sd_z = math.sqrt(sum((z - mean_z) ** 2 for z in z_scores) / (len(z_scores) - 1))
        print(f"(estadistico - gl) / raiz(2 gl): media {mean_z:.3f}, desviacion {sd_z:.3f}, maximo {max(z_scores):.3f}")
    if compared != EXPECTED_TESTS:
        print(f"Se esperaban {EXPECTED_TESTS} pruebas")
        code = 1
    return code


def main():
    arguments = sys.argv[1:]
    if arguments == ["critical"]:
        return command_critical()
    if len(arguments) == 2 and arguments[0] == "recount":
        return command_recount(arguments[1])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
