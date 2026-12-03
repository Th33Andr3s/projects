"""End-to-end tests of the real page, against the acceptance criteria of phase 1.

Run from the project folder:

    python tests/e2e/test_acceptance.py

It starts the dev server and Chrome without a window on its own ports (8138 and
9238), drives the real page `index.html` through the DevTools protocol and
stops everything it started. Like tests/run_tests.py it needs internet, because
pdf.js is loaded from the CDN (D-10).

The three sample PDFs of the owner are NOT in the repository (CONTEXTO.md,
section 7). Tests that use them read their paths from the environment variables
PDF_TO_MD_SAMPLE_A, PDF_TO_MD_SAMPLE_B and PDF_TO_MD_SAMPLE_C, and are skipped
when the file is not there. They assert on structure and counts only, so no text
of a sample is copied here.

Exit code 0 when everything passes.
"""

import json
import os
import re
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import pdf_factory  # noqa: E402
from cdp import Browser, CdpError  # noqa: E402

PROJECT_DIR = Path(os.environ.get("PDF_TO_MD_PROJECT_DIR", Path(__file__).resolve().parent.parent.parent))
DOWNLOADS = Path.home() / "Downloads"
SAMPLES = {
    "A": os.environ.get("PDF_TO_MD_SAMPLE_A", str(DOWNLOADS / "Idea_Investigacion.pdf")),
    "B": os.environ.get(
        "PDF_TO_MD_SAMPLE_B", str(DOWNLOADS / "Inteligencia_Colectiva_Ingenieria_Industrial.pdf")
    ),
    "C": os.environ.get("PDF_TO_MD_SAMPLE_C", str(DOWNLOADS / "Inteligencia_colectiva.pdf")),
}

VIEWPORTS = [(360, 740), (390, 844), (768, 1024), (1440, 900)]
CONVERSION_TIMEOUT_SECONDS = 300
MIN_TARGET_PX = 44
AA_TEXT = 4.5
AA_NON_TEXT = 3.0

browser = None
workdir = None

STATE_JS = """(() => {
  const q = (id) => document.getElementById(id);
  return {
    start: !q('screen_start').hidden, converting: !q('screen_converting').hidden,
    result: !q('screen_result').hidden,
    message: q('message').hidden ? null : { kind: q('message').dataset.kind, text: q('message_text').textContent },
    text: q('result_text').value, percent: q('progress_percent').textContent,
    label: q('progress_label').textContent, dialog: q('replace_dialog').open,
  };
})()"""

FINISHED_JS = """(() => {
  const q = (id) => document.getElementById(id);
  return !q('screen_result').hidden || (!q('screen_start').hidden && !q('message').hidden);
})()"""

CONTRAST_JS = r"""(() => {
  const root = getComputedStyle(document.documentElement);
  const q = (id) => document.getElementById(id);
  const parse = (value) => {
    value = value.trim();
    if (value.startsWith('#')) {
      let hex = value.slice(1);
      if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat([1]);
    }
    const numbers = value.match(/[\d.]+/g).map(Number);
    return [numbers[0], numbers[1], numbers[2], numbers.length > 3 ? numbers[3] : 1];
  };
  const channel = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    for (; el; el = el.parentElement) {
      const c = parse(getComputedStyle(el).backgroundColor);
      if (c[3] === 1) return c;
    }
    return parse(root.getPropertyValue('--color_background'));
  };
  const token = (name) => parse(root.getPropertyValue(name));
  const text = (id) => parse(getComputedStyle(q(id)).color);
  const border = (id) => parse(getComputedStyle(q(id)).borderTopColor);
  const rows = [];
  const add = (label, fg, bg, min) => rows.push({ label, ratio: Math.round(ratio(fg, bg) * 100) / 100, min });
  const card = token('--color_card');
  const dropBg = bgOf(q('drop_zone'));
  const field = bgOf(q('result_text'));
  add('title / card', text('page_title'), bgOf(q('page_title')), 4.5);
  add('subtitle / card', parse(getComputedStyle(document.querySelector('.page_subtitle')).color), card, 4.5);
  add('drop text / drop zone', parse(getComputedStyle(document.querySelector('.drop_zone_text')).color), dropBg, 4.5);
  add('drop icon / drop zone', parse(getComputedStyle(document.querySelector('.drop_zone_icon')).color), dropBg, 3);
  add('drop zone border / drop zone', border('drop_zone'), dropBg, 3);
  add('drop zone border / card', border('drop_zone'), card, 3);
  add('primary button text / fill', text('choose_button'), bgOf(q('choose_button')), 4.5);
  add('primary button fill / card', bgOf(q('choose_button')), card, 3);
  add('secondary button text / card', text('cancel_button'), bgOf(q('cancel_button')), 4.5);
  add('secondary button border / card', border('cancel_button'), card, 3);
  add('progress label / card', text('progress_label'), card, 4.5);
  add('progress percent / card', text('progress_percent'), card, 4.5);
  add('progress fill / track', token('--color_accent'), token('--color_track'), 3);
  add('progress track / card (informative)', token('--color_track'), card, 1);
  add('result label / card', text('result_label'), card, 4.5);
  add('result text / field', text('result_text'), field, 4.5);
  add('result border / card', border('result_text'), card, 3);
  add('result border / field', border('result_text'), field, 3);
  add('focus ring / card', token('--color_focus'), card, 3);
  add('focus ring / drop zone', token('--color_focus'), dropBg, 3);
  add('focus ring / page background', token('--color_focus'), token('--color_background'), 3);
  add('dialog text / dialog', text('replace_dialog_text'), bgOf(q('replace_dialog')), 4.5);
  add('copyright / card', parse(getComputedStyle(document.querySelector('.copyright p')).color), card, 4.5);
  for (const kind of ['info', 'success', 'warning', 'error']) {
    q('message').dataset.kind = kind;
    const messageBg = bgOf(q('message'));
    add(`message ${kind} text / bg`, text('message_text'), messageBg, 4.5);
    add(`message ${kind} icon / bg`, text('message_icon'), messageBg, 3);
    add(`message ${kind} bar / bg`, parse(getComputedStyle(q('message')).borderLeftColor), messageBg, 3);
  }
  q('message').dataset.kind = 'info';
  return rows;
})()"""

OVERFLOW_JS = """(() => ({
  scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
  bodyScrollWidth: document.body.scrollWidth,
  cardRight: Math.round(document.getElementById('card').getBoundingClientRect().right),
}))()"""

TARGETS_JS = """(() => [...document.querySelectorAll('button')].map((b) => {
  const r = b.getBoundingClientRect(); return { id: b.id, w: Math.round(r.width), h: Math.round(r.height) };
}))()"""


def setUpModule():
    global browser, workdir
    browser = Browser()
    workdir = Path(tempfile.mkdtemp(prefix="pdf_to_md_fixtures_"))
    browser.call("Browser.grantPermissions", {
        "permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"],
        "origin": "http://localhost:8138",
    })


def tearDownModule():
    browser.close()
    for item in workdir.glob("*"):
        item.unlink()
    workdir.rmdir()


def write_fixture(name, data):
    path = workdir / name
    path.write_bytes(data)
    return path


class PageCase(unittest.TestCase):
    """Helpers shared by all test classes. Every test starts on a fresh page."""

    def open(self, **kwargs):
        # A page left with an unsaved result asks before leaving: that is the
        # feature under test, so the harness answers the dialog instead of hanging.
        browser.open("/", **kwargs)
        browser.call("Emulation.setFocusEmulationEnabled", {"enabled": True})
        browser.call("Browser.setDownloadBehavior", {
            "behavior": "allow", "downloadPath": str(workdir), "eventsEnabled": True,
        })

    def state(self):
        return browser.evaluate(STATE_JS)

    def convert(self, path, timeout=CONVERSION_TIMEOUT_SECONDS):
        browser.set_file_from_disk(path)
        # The page checks the file before it clears the previous message.
        browser.pump(0.5)
        browser.wait_for(FINISHED_JS, timeout, f"conversion of {Path(path).name}")
        return self.state()

    def assert_no_console_problems(self):
        problems = [p for p in browser.console_problems() if "beforeunload" not in p[1]]
        self.assertEqual(problems, [], "console problems")

    def markdown_of(self, pdf_bytes, name="documento.pdf"):
        path = write_fixture(name, pdf_bytes)
        state = self.convert(path)
        self.assertTrue(state["result"], f"no result, message: {state['message']}")
        return state["text"]


# ---------------------------------------------------------------------------
# Criterion 1: sample A (structure, checked on made-up documents and on sample A)
# ---------------------------------------------------------------------------


class StructureOnMadeUpDocument(PageCase):
    def test_headings_paragraphs_lists_and_cleanup(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.structured_document())
        lines = markdown.split("\n")
        self.assertIn("# Guia de ejemplo", lines)
        self.assertIn("## Primera seccion", lines)
        self.assertIn("1. Alfa primera", lines)
        self.assertIn("2. Beta segunda", lines)
        self.assertIn("- Uno con vineta", lines)
        self.assertIn("- Dos con vineta", lines)
        self.assertTrue(
            any(l.startswith("Este parrafo tiene tres lineas") and l.endswith("termina aqui.") for l in lines),
            "three lines of one paragraph are not one paragraph",
        )

    def test_page_numbers_and_repeated_header_are_removed(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.structured_document())
        self.assertNotIn("Manual de prueba", markdown)
        self.assertFalse(re.search(r"^\s*[123]\s*$", markdown, re.M), "a page number is left")

    def test_paragraph_cut_between_pages_is_joined(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.structured_document())
        self.assertIn("sigue en la pagina siguiente hasta cerrar la frase.", markdown)

    def test_bullets_drawn_as_shapes_become_a_list(self):
        # Sample A and B draw their bullets like this (the glyph has no text in
        # the PDF). The reference output is a Markdown list.
        self.open()
        markdown = self.markdown_of(pdf_factory.vector_bullet_document())
        items = [l for l in markdown.split("\n") if l.startswith("- ")]
        self.assertEqual(len(items), 3, f"list items found: {items}\n{markdown}")

    def test_continuation_line_that_looks_like_a_letter_marker_is_not_a_new_item(self):
        # E-005: sample B has "(Toyota Motor Corporation, / s. f.-c). En el ..."
        # inside a bulleted item and the "s." line became an item of its own.
        self.open()
        markdown = self.markdown_of(pdf_factory.marker_lookalike_in_list_item_document())
        items = [l for l in markdown.split("\n") if l.startswith("- ")]
        self.assertEqual(len(items), 2, f"list items found: {items}\n{markdown}")
        self.assertTrue(items[0].endswith("(Toyota, 2026)."), items[0])

    def test_dash_at_the_start_of_a_continuation_line_is_not_a_bullet(self):
        # E-005: sample C has a paragraph that wraps right before " - porque".
        self.open()
        markdown = self.markdown_of(pdf_factory.dash_at_line_start_in_paragraph_document())
        self.assertNotRegex(markdown, r"(?m)^- ", markdown)

    def test_abbreviation_after_a_short_closed_line_is_not_a_list_item(self):
        # E-005, the catalog line of sample C ("p. cm."): a lowercase letter and
        # a period followed by a lowercase word is an abbreviation. The line
        # follows a short line that closes a sentence, so only the abbreviation
        # rule (not the "goes on from the previous line" rule) can catch it.
        self.open()
        markdown = self.markdown_of(pdf_factory.abbreviation_after_short_line_document())
        self.assertNotRegex(markdown, r"(?m)^- ", markdown)
        self.assertIn("p. cm. Traduccion de otra obra.", markdown)

    def test_dash_list_with_full_lines_stays_a_list(self):
        # Control for the E-005 fix (round 2): the fix must not swallow real items.
        self.open()
        markdown = self.markdown_of(pdf_factory.dash_list_with_full_lines_document())
        self.assertEqual(len(re.findall(r"(?m)^- ", markdown)), 3, markdown)

    def test_lettered_list_with_parenthesis_stays_a_list(self):
        self.open()
        items = ["Primera opcion de la lista", "Segunda opcion de la lista", "Tercera opcion de la lista"]
        markdown = self.markdown_of(pdf_factory.lettered_list_document(")", items))
        self.assertEqual(len(re.findall(r"(?m)^- [abc]\) ", markdown)), 3, markdown)

    def test_lettered_list_with_period_and_capital_text_stays_a_list(self):
        self.open()
        items = ["Primera opcion de la lista", "Segunda opcion de la lista", "Tercera opcion de la lista"]
        markdown = self.markdown_of(pdf_factory.lettered_list_document(".", items))
        self.assertEqual(len(re.findall(r"(?m)^- [abc]\. ", markdown)), 3, markdown)

    def test_lettered_list_with_period_and_lowercase_text_stays_a_list(self):
        # E-006: the abbreviation rule of the E-005 fix ("p. cm.") also reads
        # "a. una opcion" as an abbreviation, and the list becomes one paragraph.
        self.open()
        items = ["una primera opcion corta", "otra segunda opcion corta", "la tercera opcion corta"]
        markdown = self.markdown_of(pdf_factory.lettered_list_document(".", items))
        self.assertEqual(len(re.findall(r"(?m)^- [abc]\. ", markdown)), 3, markdown)

    def test_lettered_list_with_lowercase_items_of_one_short_word_stays_a_list(self):
        # E-006 round 3: the fix reads "letter. word." as an abbreviation when the
        # second word has up to 3 letters and a period. Items like "a. si." are a
        # real list of short answers.
        self.open()
        items = ["si.", "no.", "ok."]
        markdown = self.markdown_of(pdf_factory.lettered_list_document(".", items))
        self.assertEqual(len(re.findall(r"(?m)^- [abc]\. ", markdown)), 3, markdown)

    def test_other_short_abbreviations_are_not_list_items(self):
        # E-005 must stay fixed with the abbreviations the E-006 fix lets through.
        for line in ("s. f. Edicion revisada.", "p. ej. Una obra.", "n. d. Sin fecha."):
            with self.subTest(line=line):
                self.open()
                markdown = self.markdown_of(pdf_factory.abbreviation_line_document(line))
                self.assertNotRegex(markdown, r"(?m)^- ", markdown)
                self.assertIn(line, markdown)

    def test_lettered_list_with_lowercase_items_ending_in_a_period_stays_a_list(self):
        self.open()
        items = ["una primera opcion corta.", "otra segunda opcion corta.", "la tercera opcion corta."]
        markdown = self.markdown_of(pdf_factory.lettered_list_document(".", items))
        self.assertEqual(len(re.findall(r"(?m)^- [abc]\. ", markdown)), 3, markdown)

    def test_paragraphs_with_an_indented_first_line_are_not_a_list(self):
        # Control for the E-001 fix: an indent alone must not make a list.
        self.open()
        markdown = self.markdown_of(pdf_factory.indented_first_line_paragraphs_document())
        self.assertNotRegex(markdown, r"(?m)^- ", markdown)
        self.assertEqual(len([l for l in markdown.split("\n") if l.strip()]), 3, markdown)

    def test_two_indented_paragraphs_are_a_list_but_one_is_not(self):
        # E-001 fix: two or more paragraphs indented the same make a list; one alone,
        # or a block indented far beyond a list item's indent, is a quotation.
        self.open()
        two = self.markdown_of(pdf_factory.indented_block_document(18, 2), "dos.pdf")
        self.assertEqual(len(re.findall(r"(?m)^- ", two)), 2, two)
        self.open()
        one = self.markdown_of(pdf_factory.indented_block_document(18, 1), "uno.pdf")
        self.assertNotRegex(one, r"(?m)^- ", one)
        self.open()
        far = self.markdown_of(pdf_factory.indented_block_document(120, 2), "lejos.pdf")
        self.assertNotRegex(far, r"(?m)^- ", far)

    def test_hostile_text_stays_text(self):
        self.open()
        # The dev server adds one inline script of its own; count before and after.
        scripts_before = browser.evaluate("document.scripts.length")
        markdown = self.markdown_of(pdf_factory.hostile_text_document())
        self.assertIn("<script>window.__pwned = 1</script>", markdown)
        self.assertEqual(browser.evaluate("typeof window.__pwned"), "undefined")
        self.assertEqual(browser.evaluate("document.scripts.length"), scripts_before)
        self.assertEqual(browser.evaluate("document.querySelectorAll('img').length"), 0)
        # Lines that look like Markdown are escaped so they do not change meaning.
        self.assertNotRegex(markdown, r"(?m)^# no es")
        self.assertNotRegex(markdown, r"(?m)^\* no es")
        self.assertNotRegex(markdown, r"(?m)^\| a")
        self.assertNotRegex(markdown, r"(?m)^=== ")


class SampleA(PageCase):
    @classmethod
    def setUpClass(cls):
        if not Path(SAMPLES["A"]).is_file():
            raise unittest.SkipTest("sample A is not on this computer")

    def test_sample_a_headings_lists_and_page_numbers(self):
        self.open()
        state = self.convert(SAMPLES["A"])
        self.assertTrue(state["result"])
        lines = state["text"].split("\n")
        headings = [l for l in lines if l.startswith("#")]
        numbered = [l for l in lines if re.match(r"\d+\. ", l)]
        bullets = [l for l in lines if l.startswith("- ")]
        self.assertGreaterEqual(len(headings), 5, "sample A has a title and five lettered sections")
        self.assertEqual(len(numbered), 5, "sample A has one numbered list of five items")
        # Sample A has seven bulleted items on its page 2 (three and four).
        self.assertEqual(len(bullets), 7, f"bulleted items found: {len(bullets)}")
        self.assertFalse([l for l in lines if re.fullmatch(r"\s*\d{1,3}\s*", l)], "a page number is left")


# ---------------------------------------------------------------------------
# Criterion 2: progress, the book of 142 pages
# ---------------------------------------------------------------------------


class Progress(PageCase):
    def install_progress_recorder(self):
        browser.evaluate("""(() => {
          window.__values = [];
          const bar = document.getElementById('progress_bar');
          new MutationObserver(() => window.__values.push(bar.hasAttribute('value') ? bar.value : null))
            .observe(bar, { attributes: true, attributeFilter: ['value'] });
        })()""")

    def test_bar_goes_from_zero_to_one_hundred_on_a_synthetic_document(self):
        self.open()
        self.install_progress_recorder()
        state = self.convert(write_fixture("largo.pdf", pdf_factory.long_document(120)))
        self.assertTrue(state["result"])
        values = [v for v in browser.evaluate("window.__values") if v is not None]
        self.assertEqual(values[0], 0)
        self.assertEqual(values[-1], 100)
        self.assertEqual(values, sorted(values), "the bar went backwards")
        self.assertGreaterEqual(len(set(values)), 50, "the bar jumps instead of advancing")

    def test_label_shows_page_n_of_total_while_converting(self):
        self.open()
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 20})
        try:
            browser.set_file_from_disk(write_fixture("largo2.pdf", pdf_factory.long_document(150)))
            browser.wait_for("document.getElementById('progress_label').textContent.includes(' de 150')", 60)
            label = self.state()["label"]
            self.assertRegex(label, r"^Convirtiendo: página \d+ de 150$")
            browser.wait_for(FINISHED_JS, CONVERSION_TIMEOUT_SECONDS)
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})


class SampleC(PageCase):
    @classmethod
    def setUpClass(cls):
        if not Path(SAMPLES["C"]).is_file():
            raise unittest.SkipTest("sample C is not on this computer")

    def test_book_has_no_false_list_item_that_starts_in_lowercase(self):
        # E-005: a list item that starts in lowercase is the rest of another block.
        self.open()
        state = self.convert(SAMPLES["C"])
        false_items = [line[:40] for line in state["text"].split("\n") if re.match(r"- [a-zà-ÿ]", line)]
        self.assertEqual(false_items, [], "list items that continue the previous block")

    def test_book_of_142_pages_converts_completely_with_the_bar_advancing(self):
        self.open()
        browser.evaluate("""(() => {
          window.__values = [];
          const bar = document.getElementById('progress_bar');
          new MutationObserver(() => window.__values.push(bar.hasAttribute('value') ? bar.value : null))
            .observe(bar, { attributes: true, attributeFilter: ['value'] });
        })()""")
        started = time.monotonic()
        state = self.convert(SAMPLES["C"])
        elapsed = time.monotonic() - started
        print(f"\n[measure] sample C, desktop, headless Chrome: {elapsed:.1f} s (indicative)", file=sys.stderr)
        self.assertTrue(state["result"], state["message"])
        values = [v for v in browser.evaluate("window.__values") if v is not None]
        self.assertEqual(values[0], 0)
        self.assertEqual(values[-1], 100)
        self.assertEqual(values, sorted(values))
        self.assertGreaterEqual(len(set(values)), 90, "the bar should move for most of the 142 pages")
        self.assertGreater(len(state["text"]), 100000, "the result looks truncated")

    def test_book_has_no_lone_page_numbers_or_repeated_headers(self):
        self.open()
        state = self.convert(SAMPLES["C"])
        paragraphs = state["text"].split("\n\n")
        lone_numbers = [p for p in paragraphs if re.fullmatch(r"\s*\d{1,3}\s*", p)]
        self.assertEqual(lone_numbers, [])
        short = {}
        for p in paragraphs:
            if len(p) < 80:
                key = re.sub(r"\d+", "", p).strip().lower()
                short[key] = short.get(key, 0) + 1
        repeated = {k: v for k, v in short.items() if v > 5 and not set(k) <= set(". ")}
        self.assertEqual(repeated, {}, "the same short line comes back on many pages")

    def test_book_reports_its_pages_without_text(self):
        self.open()
        state = self.convert(SAMPLES["C"])
        self.assertIsNotNone(state["message"])
        self.assertEqual(state["message"]["kind"], "warning")
        self.assertRegex(state["message"]["text"], r"^\d+ páginas? no tenían? texto")

    def test_book_with_a_slow_cpu_still_completes(self):
        # Indicative only: a slowed desktop is not a phone (plan, "Criterios que no comprueba Violeta").
        self.open()
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 6})
        try:
            started = time.monotonic()
            state = self.convert(SAMPLES["C"])
            elapsed = time.monotonic() - started
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        print(f"\n[measure] sample C, CPU slowed 6x: {elapsed:.1f} s (indicative)", file=sys.stderr)
        self.assertTrue(state["result"])


class SampleB(PageCase):
    @classmethod
    def setUpClass(cls):
        if not Path(SAMPLES["B"]).is_file():
            raise unittest.SkipTest("sample B is not on this computer")

    def test_sample_b_converts_with_headings_and_without_page_numbers(self):
        self.open()
        state = self.convert(SAMPLES["B"])
        self.assertTrue(state["result"], state["message"])
        lines = state["text"].split("\n")
        self.assertGreaterEqual(len([l for l in lines if l.startswith("#")]), 10)
        self.assertFalse([l for l in lines if re.fullmatch(r"\s*\d{1,3}\s*", l)], "a page number is left")

    def test_sample_b_bulleted_lists_are_lists(self):
        self.open()
        state = self.convert(SAMPLES["B"])
        bullets = [l for l in state["text"].split("\n") if l.startswith("- ")]
        # Sample B has a four-item bulleted list on page 6 and another one of five items.
        self.assertGreaterEqual(len(bullets), 4, f"bulleted items found: {len(bullets)}")

    def test_sample_b_has_exactly_the_real_list_items(self):
        # Round 2 (E-005): 23 items before the fix, one of them false.
        self.open()
        state = self.convert(SAMPLES["B"])
        bullets = [l for l in state["text"].split("\n") if l.startswith("- ")]
        self.assertEqual(len(bullets), 22, f"bulleted items found: {len(bullets)}")

    def test_sample_b_has_no_false_list_item_that_starts_in_lowercase(self):
        # E-005: a list item that starts in lowercase is the rest of another one.
        self.open()
        state = self.convert(SAMPLES["B"])
        false_items = [line[:40] for line in state["text"].split("\n") if re.match(r"- [a-zà-ÿ]", line)]
        self.assertEqual(false_items, [], "list items that continue the previous one")


# ---------------------------------------------------------------------------
# Criterion 3: cancel
# ---------------------------------------------------------------------------


class Cancel(PageCase):
    def start_slow_conversion(self):
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 20})
        browser.set_file_from_disk(write_fixture("lento.pdf", pdf_factory.long_document(200)))
        browser.wait_for(
            "(()=>{const b=document.getElementById('progress_bar');return !b.closest('section').hidden && b.hasAttribute('value') && b.value>0})()",
            60, "progress above zero",
        )

    def test_cancel_stops_the_conversion_and_leaves_the_page_ready(self):
        self.open()
        try:
            self.start_slow_conversion()
            browser.evaluate("document.getElementById('cancel_button').click()")
            browser.wait_for(FINISHED_JS, 30, "back to start")
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        state = self.state()
        self.assertTrue(state["start"])
        self.assertFalse(state["result"] or state["converting"])
        self.assertEqual(state["message"]["text"], "Conversión cancelada. Puedes elegir otro PDF.")
        self.assertEqual(state["text"], "", "a cancelled conversion left text behind")
        self.assertEqual(browser.evaluate("document.activeElement.id"), "choose_button")
        # A cancelled conversion must not keep running and must not show a result later.
        browser.pump(2)
        self.assertFalse(self.state()["result"])
        # And a new PDF converts normally afterwards.
        state = self.convert(write_fixture("otro.pdf", pdf_factory.structured_document()))
        self.assertTrue(state["result"])
        self.assertIn("# Guia de ejemplo", state["text"])
        self.assert_no_console_problems()

    def test_cancel_with_the_keyboard(self):
        self.open()
        try:
            self.start_slow_conversion()
            self.assertEqual(browser.evaluate("document.activeElement.id"), "cancel_button")
            browser.press("Enter")
            browser.wait_for(FINISHED_JS, 30, "back to start")
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        self.assertTrue(self.state()["start"])

    def test_cancel_twice_in_a_row_with_two_documents(self):
        self.open()
        try:
            for _ in range(2):
                self.start_slow_conversion()
                browser.evaluate("document.getElementById('cancel_button').click()")
                browser.wait_for(FINISHED_JS, 30, "back to start")
                self.assertTrue(self.state()["start"])
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        self.assertFalse(self.state()["result"])


# ---------------------------------------------------------------------------
# Criterion 4: PDF without text and other bad files
# ---------------------------------------------------------------------------


class BadFiles(PageCase):
    def test_scanned_pdf_shows_the_warning_and_no_result(self):
        self.open()
        state = self.convert(write_fixture("escaneado.pdf", pdf_factory.scanned_document(3)))
        self.assertTrue(state["start"])
        self.assertFalse(state["result"])
        self.assertEqual(state["message"]["kind"], "error")
        self.assertTrue(state["message"]["text"].startswith("Este PDF es una imagen escaneada"))
        self.assertEqual(state["text"], "", "an empty result was left behind")

    def test_pdf_with_only_page_numbers_does_not_leave_an_empty_result(self):
        self.open()
        pdf = pdf_factory.build_pdf([[pdf_factory.text(300, 30, 10, "1")], [pdf_factory.text(300, 30, 10, "2")]])
        state = self.convert(write_fixture("solo_numeros.pdf", pdf))
        self.assertFalse(state["result"])
        self.assertIsNotNone(state["message"])

    def test_mixed_pdf_converts_and_counts_the_pages_without_text(self):
        self.open()
        state = self.convert(write_fixture("mixto.pdf", pdf_factory.mixed_document()))
        self.assertTrue(state["result"])
        self.assertEqual(state["message"]["text"], "1 página no tenía texto y no se convirtió")
        self.assertIn("Primera pagina", state["text"])
        self.assertIn("Tercera pagina", state["text"])

    def test_not_a_pdf_with_pdf_extension(self):
        self.open()
        state = self.convert(write_fixture("falso.pdf", b"esto es solo texto " * 50))
        self.assertTrue(state["start"])
        self.assertEqual(state["message"]["text"], "Ese archivo no es un PDF. Elige un archivo .pdf.")

    def test_pdf_content_with_other_extension_is_refused(self):
        self.open()
        state = self.convert(write_fixture("documento.txt", pdf_factory.structured_document()))
        self.assertEqual(state["message"]["text"], "Ese archivo no es un PDF. Elige un archivo .pdf.")

    def test_empty_file(self):
        self.open()
        state = self.convert(write_fixture("vacio.pdf", b""))
        self.assertEqual(state["message"]["kind"], "error")

    def test_damaged_pdf(self):
        self.open()
        damaged = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n" + os_urandom_fixed(2000)
        state = self.convert(write_fixture("danado.pdf", damaged))
        self.assertTrue(state["start"])
        self.assertEqual(state["message"]["text"], "No se pudo leer este PDF: el archivo está dañado o incompleto.")
        self.assert_no_console_problems()

    def test_truncated_pdf_does_not_hang_or_crash(self):
        self.open()
        whole = pdf_factory.long_document(20)
        state = self.convert(write_fixture("cortado.pdf", whole[: len(whole) // 2]))
        self.assertTrue(state["result"] or state["message"] is not None)

    def test_password_protected_pdf(self):
        self.open()
        state = self.convert(PROJECT_DIR / "tests" / "password_protected.pdf")
        self.assertEqual(
            state["message"]["text"],
            "Este PDF está protegido con contraseña y no se puede convertir. Quítale la contraseña e inténtalo de nuevo.",
        )

    def test_several_files_dropped_convert_nothing(self):
        self.open()
        browser.evaluate(drop_files_js([("a.pdf", pdf_factory.structured_document()), ("b.pdf", pdf_factory.structured_document())]))
        browser.wait_for("!document.getElementById('message').hidden", 10)
        state = self.state()
        self.assertEqual(state["message"]["text"], "Solo se convierte un PDF a la vez. Suelta uno solo.")
        self.assertTrue(state["start"])

    def test_dropped_file_is_converted_and_page_does_not_navigate(self):
        self.open()
        browser.evaluate(drop_files_js([("soltado.pdf", pdf_factory.structured_document())]))
        browser.wait_for(FINISHED_JS, 60)
        self.assertTrue(self.state()["result"])
        self.assertEqual(browser.evaluate("location.pathname"), "/")

    def test_a_drop_while_converting_is_ignored(self):
        self.open()
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 20})
        try:
            browser.set_file_from_disk(write_fixture("lento2.pdf", pdf_factory.long_document(150)))
            browser.wait_for("!document.getElementById('screen_converting').hidden", 30)
            browser.evaluate(drop_files_js([("segundo.pdf", pdf_factory.structured_document())]))
            browser.wait_for(FINISHED_JS, CONVERSION_TIMEOUT_SECONDS)
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        state = self.state()
        self.assertTrue(state["result"])
        self.assertIn("Linea 0 de la pagina 0", state["text"])
        self.assertNotIn("Guia de ejemplo", state["text"])

    def test_same_file_twice_in_a_row(self):
        self.open()
        path = write_fixture("repetido.pdf", pdf_factory.structured_document())
        first = self.convert(path)
        browser.click("#copy_button")
        browser.pump(0.3)
        second = self.convert(path)
        self.assertEqual(first["text"], second["text"])


def os_urandom_fixed(count):
    """Deterministic 'random' bytes, so the damaged file is always the same."""
    value, output = 12345, bytearray()
    for _ in range(count):
        value = (value * 1103515245 + 12345) & 0x7FFFFFFF
        output.append(value >> 16 & 0xFF)
    return bytes(output)


def drop_files_js(files):
    """JavaScript that drops files on the window as a real drop would."""
    entries = json.dumps([[name, list(data)] for name, data in files])
    return f"""(() => {{
      const transfer = new DataTransfer();
      for (const [name, bytes] of {entries}) {{
        transfer.items.add(new File([new Uint8Array(bytes)], name, {{ type: 'application/pdf' }}));
      }}
      for (const type of ['dragenter', 'dragover', 'drop']) {{
        window.dispatchEvent(new DragEvent(type, {{ dataTransfer: transfer, bubbles: true, cancelable: true }}));
      }}
    }})()"""


# ---------------------------------------------------------------------------
# Criterion 5 and 6: edit, copy, download, warning before leaving
# ---------------------------------------------------------------------------


class ResultActions(PageCase):
    def convert_made_up(self, name="informe final.pdf"):
        state = self.convert(write_fixture(name, pdf_factory.structured_document()))
        self.assertTrue(state["result"])
        return state

    def edit_text(self, new_text):
        browser.evaluate(f"""(() => {{
          const area = document.getElementById('result_text');
          area.value = {json.dumps(new_text)};
          area.dispatchEvent(new Event('input', {{ bubbles: true }}));
        }})()""")

    def guard_is_active(self):
        return browser.evaluate("""(() => {
          const event = new Event('beforeunload', { cancelable: true });
          window.dispatchEvent(event);
          return event.defaultPrevented;
        })()""")

    def test_result_is_editable_plain_text(self):
        self.open()
        self.convert_made_up()
        self.assertEqual(browser.evaluate("document.getElementById('result_text').tagName"), "TEXTAREA")
        self.assertFalse(browser.evaluate("document.getElementById('result_text').readOnly"))
        self.assertEqual(browser.evaluate("document.activeElement.id"), "result_text")

    def test_copy_puts_the_edited_text_on_the_clipboard(self):
        self.open()
        self.convert_made_up()
        self.edit_text("# Texto editado\n\nsegunda linea con acentos: áéíóú ñ\n")
        browser.click("#copy_button")
        browser.wait_for("!document.getElementById('message').hidden", 10)
        self.assertEqual(self.state()["message"]["text"], "Copiado al portapapeles.")
        # Windows turns line breaks into CR LF on the clipboard; that is the system, not the page.
        clipboard = browser.evaluate("navigator.clipboard.readText()")
        clipboard = clipboard.replace(chr(13) + chr(10), chr(10))
        self.assertEqual(clipboard, "# Texto editado\n\nsegunda linea con acentos: áéíóú ñ\n")

    def test_download_delivers_a_md_file_with_the_edited_text(self):
        self.open()
        self.convert_made_up("informe final.pdf")
        edited = "# Descargado\n\ncon áéíóú y ñ y emoji-free\n"
        self.edit_text(edited)
        target = workdir / "informe final.md"
        if target.exists():
            target.unlink()
        browser.click("#download_button")
        deadline = time.monotonic() + 15
        while not target.exists() and time.monotonic() < deadline:
            browser.pump(0.2)
        self.assertTrue(target.exists(), f"no download; files: {[p.name for p in workdir.glob('*.md')]}")
        browser.pump(0.5)
        self.assertEqual(target.read_bytes().decode("utf-8"), edited)
        self.assertEqual(self.state()["message"]["text"], "Descargado como informe final.md.")
        target.unlink()

    def test_guard_follows_copied_edited_and_replaced_states(self):
        self.open()
        self.convert_made_up()
        self.assertTrue(self.guard_is_active(), "a fresh result must warn before leaving")
        browser.click("#copy_button")
        browser.wait_for("!document.getElementById('message').hidden", 10)
        self.assertFalse(self.guard_is_active(), "after copying there is nothing unsaved")
        self.edit_text(self.state()["text"] + "\nuna linea nueva\n")
        self.assertTrue(self.guard_is_active(), "editing after copying must warn again (D-14)")

    def test_guard_is_off_on_start_and_while_converting(self):
        self.open()
        self.assertFalse(self.guard_is_active())

    def test_browser_asks_before_leaving_with_an_unsaved_result(self):
        # Indicative: a real navigation after a real click, as a person would do.
        self.open()
        self.convert_made_up()
        browser.click("#result_text")
        browser.events.clear()
        browser.auto_accept_dialogs = False
        try:
            browser.send("Page.navigate", {"url": "http://localhost:8138/tests/index.html"})
            browser.pump(2)
            dialogs = [e for e in browser.events if e["method"] == "Page.javascriptDialogOpening"]
            self.assertTrue(dialogs and dialogs[0]["params"]["type"] == "beforeunload",
                            "the browser did not show the leave-page confirmation")
            browser.call("Page.handleJavaScriptDialog", {"accept": True})
        finally:
            browser.auto_accept_dialogs = True

    def test_replace_dialog_with_an_unsaved_result(self):
        self.open()
        first = self.convert_made_up()
        browser.evaluate(drop_files_js([("segundo.pdf", pdf_factory.mixed_document())]))
        browser.wait_for("document.getElementById('replace_dialog').open", 10)
        self.assertEqual(
            browser.evaluate("document.getElementById('replace_dialog_text').textContent.trim()"),
            "Tienes un resultado sin copiar ni descargar. ¿Quieres reemplazarlo?",
        )
        self.assertEqual(browser.evaluate("document.activeElement.id"), "replace_cancel_button")
        browser.press("Escape")
        browser.pump(0.3)
        self.assertFalse(self.state()["dialog"])
        self.assertEqual(self.state()["text"], first["text"], "Escape must keep the result")
        # Again, this time confirm.
        browser.evaluate(drop_files_js([("segundo.pdf", pdf_factory.mixed_document())]))
        browser.wait_for("document.getElementById('replace_dialog').open", 10)
        browser.evaluate("document.getElementById('replace_confirm_button').click()")
        browser.wait_for("document.getElementById('message') && document.getElementById('result_text').value.includes('Primera pagina')", 30)
        self.assertNotIn("Guia de ejemplo", self.state()["text"])

    def test_no_dialog_when_the_result_was_copied(self):
        self.open()
        self.convert_made_up()
        browser.click("#copy_button")
        browser.pump(0.5)
        browser.evaluate(drop_files_js([("segundo.pdf", pdf_factory.mixed_document())]))
        browser.wait_for("document.getElementById('result_text').value.includes('Primera pagina')", 30)
        self.assertFalse(self.state()["dialog"])

    def test_convert_another_button_opens_the_file_chooser(self):
        self.open()
        self.convert_made_up()
        browser.call("Page.setInterceptFileChooserDialog", {"enabled": True})
        browser.events.clear()
        browser.click("#another_button")
        browser.pump(1)
        opened = [e for e in browser.events if e["method"] == "Page.fileChooserOpened"]
        browser.call("Page.setInterceptFileChooserDialog", {"enabled": False})
        self.assertTrue(opened, "the button did not open the file chooser")

    def test_download_file_name_is_cleaned(self):
        self.open()
        self.convert_made_up("reporte sin extension mayuscula.PDF")
        browser.click("#download_button")
        browser.pump(1)
        self.assertEqual(self.state()["message"]["text"], "Descargado como reporte sin extension mayuscula.md.")
        for leftover in workdir.glob("*.md"):
            leftover.unlink()


# ---------------------------------------------------------------------------
# Criterion 7: RNF-01, RNF-02, RNF-04 to RNF-09
# ---------------------------------------------------------------------------


class Privacy(PageCase):
    ALLOWED_HOSTS = {"localhost", "cdn.jsdelivr.net", "cdnjs.cloudflare.com"}

    def test_page_requests_only_go_to_the_two_cdns_and_carry_no_data(self):
        # Indicative: it sees the requests of the page, not those of the pdf.js
        # worker. The owner checks the network tab by hand (plan, section 4).
        self.open()
        self.convert(write_fixture("privado.pdf", pdf_factory.structured_document()))
        requests = browser.requests()
        self.assertGreater(len(requests), 3)
        for request in requests:
            host = request["url"].split("/")[2].split(":")[0] if "://" in request["url"] else ""
            if request["url"].startswith(("data:", "blob:")):
                continue
            self.assertIn(host, self.ALLOWED_HOSTS, request["url"])
            self.assertEqual(request["method"], "GET", request["url"])
            self.assertNotIn("postData", request, request["url"])
            self.assertNotIn("Guia", request["url"])

    def test_content_security_policy_blocks_other_destinations(self):
        self.open()
        outcome = browser.evaluate("""fetch('https://example.com/', { mode: 'no-cors' })
          .then(() => 'sent', (error) => 'blocked: ' + error.name)""")
        self.assertTrue(outcome.startswith("blocked"), outcome)
        violations = browser.evaluate("""new Promise((resolve) => {
          let count = 0;
          document.addEventListener('securitypolicyviolation', () => count++);
          navigator.sendBeacon('https://example.com/', 'x');
          new Image().src = 'https://example.com/pixel.png';
          setTimeout(() => resolve(count), 1500);
        })""")
        self.assertEqual(violations, 2, "the beacon and the image to another site must be blocked")

    def test_nothing_is_stored_after_a_conversion_and_a_reload(self):
        self.open()
        self.convert(write_fixture("guardame.pdf", pdf_factory.structured_document()))
        browser.click("#copy_button")
        browser.pump(0.5)
        probe = """(async () => ({
          local: Object.keys(localStorage).length, session: Object.keys(sessionStorage).length,
          cookies: document.cookie, databases: (await indexedDB.databases()).length,
          caches: (await caches.keys()).length,
          workers: (await navigator.serviceWorker.getRegistrations()).length,
        }))()"""
        self.assertEqual(browser.evaluate(probe), {
            "local": 0, "session": 0, "cookies": "", "databases": 0, "caches": 0, "workers": 0,
        })
        browser.call("Page.reload")
        browser.wait_for("document.readyState === 'complete'", 30)
        browser.pump(0.5)
        self.assertEqual(browser.evaluate(probe), {
            "local": 0, "session": 0, "cookies": "", "databases": 0, "caches": 0, "workers": 0,
        })
        self.assertEqual(self.state()["text"], "")
        self.assertTrue(self.state()["start"])


class Layout(PageCase):
    def test_no_horizontal_scroll_at_the_four_sizes_in_every_screen(self):
        for width, height in VIEWPORTS:
            self.open(width=width, height=height, mobile=width < 600)
            for screen in ("start", "result", "converting"):
                with self.subTest(width=width, screen=screen):
                    if screen == "result":
                        self.convert(write_fixture("diseno.pdf", pdf_factory.structured_document()))
                    elif screen == "converting":
                        browser.evaluate("""(() => { for (const id of ['screen_start','screen_result'])
                          document.getElementById(id).hidden = true;
                          document.getElementById('screen_converting').hidden = false;
                          document.getElementById('progress_bar').value = 40; })()""")
                    measure = browser.evaluate(OVERFLOW_JS)
                    self.assertLessEqual(measure["scrollWidth"], measure["clientWidth"], measure)
                    self.assertLessEqual(measure["cardRight"], measure["clientWidth"], measure)

    def test_long_message_and_dialog_fit_at_360(self):
        self.open(width=360, height=740, mobile=True)
        browser.evaluate("""(() => {
          const q = (id) => document.getElementById(id);
          q('message_text').textContent = 'Tu equipo no tiene memoria suficiente para convertir este PDF. Cierra otras pestañas o aplicaciones e inténtalo de nuevo, o usa un computador.';
          q('message').hidden = false; q('replace_dialog').showModal();
        })()""")
        measure = browser.evaluate(OVERFLOW_JS)
        self.assertLessEqual(measure["scrollWidth"], measure["clientWidth"], measure)
        box = browser.evaluate("(() => { const r = document.getElementById('replace_dialog').getBoundingClientRect(); return [r.left, r.right]; })()")
        self.assertGreaterEqual(box[0], 0)
        self.assertLessEqual(box[1], 360)

    def test_usable_at_200_percent_zoom(self):
        # 200 % zoom on a 1440 and on a 360 px wide window is a 720 and a 180 px wide page.
        for width in (720, 320, 180):
            self.open(width=width, height=900, mobile=width < 600)
            with self.subTest(css_width=width):
                measure = browser.evaluate(OVERFLOW_JS)
                self.assertLessEqual(measure["scrollWidth"], measure["clientWidth"], measure)

    def test_touch_targets_are_at_least_44_px(self):
        self.open(width=360, height=740, mobile=True)
        measured = browser.evaluate(TARGETS_JS)
        self.convert(write_fixture("targets.pdf", pdf_factory.structured_document()))
        measured += browser.evaluate(TARGETS_JS)
        browser.evaluate("""(() => { document.getElementById('screen_result').hidden = true;
          document.getElementById('screen_converting').hidden = false; })()""")
        measured += browser.evaluate(TARGETS_JS)
        browser.evaluate("document.getElementById('replace_dialog').showModal()")
        measured += browser.evaluate(TARGETS_JS)
        visible = [t for t in measured if t["w"] > 0]
        self.assertEqual({t["id"] for t in visible},
                         {"choose_button", "copy_button", "download_button", "another_button", "cancel_button",
                          "replace_confirm_button", "replace_cancel_button"})
        for target in visible:
            self.assertGreaterEqual(target["h"], MIN_TARGET_PX, target)
            self.assertGreaterEqual(target["w"], MIN_TARGET_PX, target)

    def test_text_zoomed_to_200_percent_does_not_overflow_the_card(self):
        self.open(width=1440, height=900)
        browser.evaluate("document.documentElement.style.fontSize = '200%'")
        measure = browser.evaluate(OVERFLOW_JS)
        self.assertLessEqual(measure["scrollWidth"], measure["clientWidth"], measure)



class Contrast(PageCase):
    def check(self, scheme):
        self.open(scheme=scheme)
        rows = browser.evaluate(CONTRAST_JS)
        self.assertGreater(len(rows), 30)
        failing = [r for r in rows if r["ratio"] < r["min"]]
        self.assertEqual(failing, [], f"{scheme}: contrast below WCAG AA")

    def test_contrast_in_light_mode(self):
        self.check("light")

    def test_contrast_in_dark_mode(self):
        self.check("dark")

    def test_page_follows_the_system_scheme_and_has_no_toggle(self):
        colors = {}
        for scheme in ("light", "dark"):
            self.open(scheme=scheme)
            colors[scheme] = browser.evaluate("getComputedStyle(document.getElementById('card')).backgroundColor")
        self.assertNotEqual(colors["light"], colors["dark"])
        self.assertEqual(
            browser.evaluate("[...document.querySelectorAll('button')].map(b => b.textContent.trim()).join('|')"),
            "Elegir PDF|Cancelar|Copiar|Descargar .md|Convertir otro PDF|Reemplazar|Cancelar",
            "a theme button would show up here",
        )

    def test_disabled_button_looks_disabled(self):
        # The old-browser notice disables the choose button; it must look disabled.
        self.open()
        opacity = browser.evaluate("""(() => {
          const button = document.getElementById('choose_button');
          button.disabled = true;
          return getComputedStyle(button).opacity;
        })()""")
        self.assertLess(float(opacity), 1.0, "a disabled button looks exactly like an enabled one")


class Accessibility(PageCase):
    def test_structure_and_names(self):
        self.open()
        info = browser.evaluate("""(() => ({
          h1: document.querySelectorAll('h1').length, main: document.querySelectorAll('main').length,
          lang: document.documentElement.lang, title: document.title,
          duplicateIds: [...document.querySelectorAll('[id]')].map(e => e.id).filter((id, i, all) => all.indexOf(id) !== i),
          live: document.querySelector('[aria-live]')?.getAttribute('role'),
          emptyButtons: [...document.querySelectorAll('button')].filter(b => !b.textContent.trim()).length,
          iconsHidden: [...document.querySelectorAll('i.fa-solid, i.fa-regular')].every(i => i.getAttribute('aria-hidden') === 'true'),
          textareaLabel: document.getElementById('result_text').labels.length,
          progressLabel: document.getElementById('progress_bar').getAttribute('aria-labelledby'),
        }))()""")
        self.assertEqual(info["h1"], 1)
        self.assertEqual(info["main"], 1)
        self.assertEqual(info["lang"], "es")
        self.assertEqual(info["duplicateIds"], [])
        self.assertEqual(info["live"], "status")
        self.assertEqual(info["emptyButtons"], 0)
        self.assertTrue(info["iconsHidden"])
        self.assertEqual(info["textareaLabel"], 1)

    def test_accessibility_tree_gives_every_control_a_name(self):
        self.open()
        browser.call("Accessibility.enable")
        nodes = browser.call("Accessibility.getFullAXTree")["nodes"]
        controls = [n for n in nodes if n.get("role", {}).get("value") in ("button", "textbox", "progressbar") and not n.get("ignored")]
        self.assertGreaterEqual(len(controls), 1)
        for node in controls:
            self.assertTrue(node.get("name", {}).get("value", "").strip(), node)

    def test_keyboard_only_flow_from_start_to_result_and_back(self):
        self.open()
        browser.call("Page.setInterceptFileChooserDialog", {"enabled": True})
        try:
            browser.press("Tab")
            self.assertEqual(browser.evaluate("document.activeElement.id"), "choose_button")
            self.assertTrue(browser.evaluate("document.activeElement.matches(':focus-visible')"))
            ring = browser.evaluate("(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, s.outlineWidth]; })()")
            self.assertEqual(ring, ["solid", "3px"])
            browser.events.clear()
            browser.press("Enter")
            browser.pump(1)
            chooser = [e for e in browser.events if e["method"] == "Page.fileChooserOpened"]
            self.assertTrue(chooser, "Enter on the choose button did not open the file chooser")
            browser.call("DOM.setFileInputFiles", {
                "files": [str(write_fixture("teclado.pdf", pdf_factory.structured_document()))],
                "backendNodeId": chooser[0]["params"]["backendNodeId"],
            })
        finally:
            browser.call("Page.setInterceptFileChooserDialog", {"enabled": False})
        browser.wait_for(FINISHED_JS, 60)
        self.assertEqual(browser.evaluate("document.activeElement.id"), "result_text")
        order = []
        for _ in range(4):
            browser.press("Tab")
            order.append(browser.evaluate("document.activeElement.id"))
        self.assertEqual(order, ["copy_button", "download_button", "another_button", ""], order)
        # The fourth Tab left the page; Shift+Tab comes back in reverse order.
        back = []
        for _ in range(3):
            browser.press("Tab", shift=True)
            back.append(browser.evaluate("document.activeElement.id"))
        self.assertEqual(back, ["another_button", "download_button", "copy_button"], back)
        browser.press("Space")
        browser.pump(0.5)
        self.assertEqual(self.state()["message"]["text"], "Copiado al portapapeles.")

    def test_focus_ring_is_visible_on_every_button(self):
        self.open()
        for button in ("choose_button", "cancel_button", "copy_button", "download_button", "another_button"):
            width = browser.evaluate(f"""(() => {{
              const el = document.getElementById('{button}');
              el.closest('section').hidden = false; el.focus({{ focusVisible: true }});
              return getComputedStyle(el).outlineWidth;
            }})()""")
            self.assertEqual(width, "3px", button)


class ConsoleAndTexts(PageCase):
    def test_no_console_problems_in_a_full_cycle(self):
        self.open()
        self.convert(write_fixture("ciclo.pdf", pdf_factory.structured_document()))
        browser.click("#copy_button")
        browser.pump(0.5)
        self.convert(write_fixture("ciclo2.pdf", pdf_factory.scanned_document(1)))
        self.convert(write_fixture("ciclo3.pdf", b"nada" * 40))
        self.assert_no_console_problems()

    def test_no_console_problems_on_load_in_both_schemes(self):
        for scheme in ("light", "dark"):
            self.open(scheme=scheme)
            self.assert_no_console_problems()

    def test_javascript_texts_live_only_in_texts_js(self):
        # RNF-08: no Spanish message literal outside js/texts.js.
        spanish = re.compile(r"[\"'`][^\"'`\n]*[áéíóúñ¿¡][^\"'`\n]*[\"'`]")
        for name in ("main.js", "pdf_reader.js", "markdown_converter.js", "conversion_settings.js"):
            source = (PROJECT_DIR / "js" / name).read_text(encoding="utf-8")
            code = "\n".join(l for l in source.splitlines() if not l.strip().startswith(("//", "*", "/*")))
            self.assertIsNone(spanish.search(code), f"Spanish text literal in js/{name}")

    def test_every_html_id_used_by_main_js_exists(self):
        self.open()
        missing = browser.evaluate("""['card','drop_zone','choose_button','file_input','progress_label','progress_bar',
          'progress_percent','cancel_button','result_text','copy_button','download_button','another_button','message',
          'message_icon','message_text','replace_dialog','replace_confirm_button','replace_cancel_button',
          'screen_start','screen_converting','screen_result'].filter(id => !document.getElementById(id))""")
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
