"""End-to-end tests of the real page, against the acceptance criteria of phases 1 and 2.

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

import base64
import json
import os
import re
import statistics
import struct
import sys
import tempfile
import time
import unittest
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import pdf_factory  # noqa: E402
from cdp import BASE_URL, Browser, CdpError  # noqa: E402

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


# ---------------------------------------------------------------------------
# Phase 2: bold and italic, URLs and split words, index, images, tables, notes
# ---------------------------------------------------------------------------


def markdown_tables(markdown):
    """The Markdown tables of a text: each one is the list of its lines."""
    tables, current = [], []
    for line in markdown.split("\n"):
        if line.startswith("|"):
            current.append(line)
        elif current:
            tables.append(current)
            current = []
    if current:
        tables.append(current)
    return tables


def table_cells(line):
    """The cells of a Markdown table row; an escaped bar is not a separator."""
    return [cell.strip() for cell in re.split(r"(?<!\\)\|", line.strip())[1:-1]]


class InlineFormats(PageCase):
    """RF-10: bold and italic, written as Markdown."""

    def test_bold_italic_and_both_are_marked(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.inline_formats_document())
        self.assertIn(
            "Una frase con **negrita fuerte** y con *cursiva suave* y con ***ambas cosas*** dentro.", markdown
        )

    def test_a_bold_word_that_opens_a_numbered_item_is_marked(self):
        # Sample A: "1. Diagnóstico. Levantamiento…" with the first word in bold.
        self.open()
        markdown = self.markdown_of(pdf_factory.bold_lead_in_list_document())
        lines = markdown.split("\n")
        self.assertIn("1. **Diagnostico.** Levantamiento del plano del almacen.", lines)
        self.assertIn("3. **Analisis.** Clasificacion de las referencias por rotacion.", lines)

    def test_the_body_font_is_never_marked(self):
        # If the whole body is bold, bold is the normal weight of the document.
        self.open()
        markdown = self.markdown_of(pdf_factory.body_in_bold_document())
        self.assertNotIn("*", markdown)

    def test_headings_and_plain_text_carry_no_marks(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.structured_document())
        self.assertNotIn("*", markdown)


class UrlsAndSplitWords(PageCase):
    """RF-11: URLs and words cut at the end of a line."""

    def test_url_cut_after_a_slash_is_whole(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Ver https://www.ejemplo-sitio.org/uno/dos/", "tres/final.html para mas datos de la referencia."
        ))
        self.assertIn("Ver https://www.ejemplo-sitio.org/uno/dos/tres/final.html para mas datos", markdown)

    def test_url_cut_twice_is_whole(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Ver https://www.ejemplo-sitio.org/uno/dos/", "tres/cuatro/cinco_seis_", "siete/final.html para mas datos."
        ))
        self.assertIn("https://www.ejemplo-sitio.org/uno/dos/tres/cuatro/cinco_seis_siete/final.html para", markdown)

    def test_a_url_that_ends_a_sentence_does_not_swallow_the_next_one(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Consulte la fuente en https://www.ejemplo-sitio.org.",
            "Esta es otra frase que empieza en mayuscula y cierra aqui.",
        ))
        self.assertIn("https://www.ejemplo-sitio.org.", markdown)
        self.assertNotIn("org.Esta", markdown)
        self.assertNotIn("ejemplo-sitio.orgEsta", markdown)
        self.assertIn("Esta es otra frase que empieza en mayuscula y cierra aqui.", markdown)

    def test_url_cut_by_the_end_of_the_page_is_whole(self):
        # E-008: the reference list of sample B has one URL that starts at the
        # bottom of a page and goes on at the top of the next one.
        self.open()
        markdown = self.markdown_of(pdf_factory.url_across_pages_document())
        self.assertIn("https://www.ejemplo-sitio.org/uno/dos/final.html", markdown)

    def test_hyphen_rule_c(self):
        # The hyphen goes only when the word joined shows up elsewhere in the
        # document; a dash followed by a one-letter word keeps its space.
        self.open()
        markdown = self.markdown_of(pdf_factory.hyphen_document())
        self.assertIn("nueva informacion que llega", markdown, "informa- + cion: the word appears whole elsewhere")
        self.assertIn("Se usan las tecnicas rapidas", markdown, "tecni- + cas: the word appears whole elsewhere")
        self.assertIn("espacio-tiempo", markdown, "a real hyphen stays")
        self.assertIn("la raro-pedia sin", markdown, "raro- + pedia never appears whole: the hyphen stays")
        self.assertIn("las tecnicas- y los metodos", markdown, "a dash before a one-letter word keeps its space")

    def test_split_word_at_the_end_of_a_page_is_joined(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.hyphen_across_pages_document())
        self.assertIn("la nueva informacion llega con cada pedido", markdown)


class IndexEntries(PageCase):
    """RF-12 and D-25: no dot leaders, the page number stays."""

    def test_entries_are_list_items_without_dots_and_with_their_page(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.index_document())
        lines = markdown.split("\n")
        for entry in ("- PRESENTACION 7", "- PROLOGO 9", "- Primera seccion del libro 14", "- Segunda seccion xii"):
            self.assertIn(entry, lines)
        index_part = markdown.split("Y asi sucesivamente")[0]
        self.assertNotRegex(index_part, r"\.{4,}", "dot leaders left over")
        self.assertNotRegex(index_part, r"(?:\. ){4,}", "spaced dot leaders left over")

    def test_an_entry_written_on_two_lines_is_one_item(self):
        self.open()
        lines = self.markdown_of(pdf_factory.index_document()).split("\n")
        self.assertIn("- Un titulo de entrada largo que se parte en dos lineas de la tabla de contenido 33", lines)

    def test_entries_without_a_number_or_with_spaced_dots(self):
        self.open()
        lines = self.markdown_of(pdf_factory.index_document()).split("\n")
        self.assertIn("- Entrada sin numero", lines)
        self.assertIn("- Puntos con espacios 45", lines)

    def test_a_sentence_with_dots_in_the_middle_is_not_an_index_entry(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.index_document())
        self.assertIn("Y asi sucesivamente...... pero esta es una frase corriente que no es un indice.", markdown)
        self.assertNotRegex(markdown, r"(?m)^- Y asi")


class ImagesAndFigures(PageCase):
    """RF-13, D-27, D-28: one mark per image, with its caption inside."""

    def test_image_with_a_two_line_caption_and_image_without_caption(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.images_document())
        lines = markdown.split("\n")
        self.assertIn("[Imagen: Figura 1. Una foto de ejemplo con pie de figura que dura dos lineas completas.]", lines)
        self.assertIn("[Imagen]", lines)
        self.assertEqual(len(re.findall(r"\[Imagen", markdown)), 2, "the tiny image must leave no mark")
        self.assertEqual(markdown.count("Figura 1."), 1, "the caption is repeated outside the mark")

    def test_marks_keep_their_place_in_the_reading_order(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.images_document())
        self.assertLess(markdown.index("[Imagen: Figura 1."), markdown.index("[Imagen]"))
        self.assertLess(markdown.index("[Imagen]"), markdown.index("Fin de la pagina"))

    def test_layers_on_top_of_each_other_are_one_image(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.image_layers_document())
        self.assertEqual(len(re.findall(r"\[Imagen", markdown)), 1, markdown)

    def test_an_image_repeated_on_every_page_is_not_a_figure(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.repeated_logo_document())
        self.assertNotIn("[Imagen", markdown)

    def test_a_scan_with_recognized_text_gets_no_marks(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.full_page_image_document())
        self.assertNotIn("[Imagen", markdown)
        self.assertIn("Texto reconocido sobre una pagina escaneada", markdown)

    def test_drawn_figure_keeps_its_text_right_after_the_mark(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.drawn_figure_document())
        mark = "[Imagen: Figura 3. Un diagrama dibujado con cajas.]"
        self.assertIn(mark, markdown)
        after = markdown[markdown.index(mark) + len(mark):].lstrip()
        self.assertTrue(after.startswith("Observar Analizar Actuar"), after[:80])
        self.assertEqual(markdown.count("Figura 3."), 1)

    def test_a_caption_with_html_stays_text(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.hostile_caption_document())
        self.assertIn("<script>window.__pwned=1</script>", markdown)
        self.assertEqual(browser.evaluate("typeof window.__pwned"), "undefined")
        self.assertEqual(browser.evaluate("document.querySelectorAll('img').length"), 0)


class Tables(PageCase):
    """RF-14: a Markdown table when the columns are recognized, a mark when not."""

    ROWS = [["Nombre", "Valor", "Nota"], ["Alfa", "10", "uno | dos"], ["Beta", "20", "segunda"], ["Gamma", "30", ""]]

    def test_a_drawn_grid_becomes_a_table_with_its_title_before_it(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.table_document(self.ROWS))
        tables = markdown_tables(markdown)
        self.assertEqual(len(tables), 1, markdown)
        header, separator, *body = tables[0]
        self.assertEqual(table_cells(header), ["Nombre", "Valor", "Nota"])
        self.assertEqual(table_cells(separator), ["---", "---", "---"])
        self.assertEqual([table_cells(row) for row in body], [
            ["Alfa", "10", "uno \\| dos"], ["Beta", "20", "segunda"], ["Gamma", "30", ""],
        ])
        self.assertLess(markdown.index("Tabla 1. Valores de ejemplo"), markdown.index("| Nombre"))
        self.assertNotIn("[Tabla", markdown)

    def test_a_grid_without_a_title_is_still_a_table(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.table_document([["A1", "B1"], ["A2", "B2"], ["A3", "B3"]], title=None))
        tables = markdown_tables(markdown)
        self.assertEqual(len(tables), 1, markdown)
        self.assertEqual(len(tables[0]), 4, "header, separator and two rows")

    def test_cell_text_is_never_html_or_markdown(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.table_document(
            [["Dato", "Texto"], ["<script>window.__pwned=1</script>", "a | b"], ["<img src=x onerror=window.__pwned=2>", "ok"]]
        ))
        self.assertIn("<script>window.__pwned=1</script>", markdown)
        self.assertIn("a \\| b", markdown)
        self.assertEqual(browser.evaluate("typeof window.__pwned"), "undefined")
        for table in markdown_tables(markdown):
            self.assertEqual({len(table_cells(row)) for row in table}, {2}, "an unescaped bar broke a row")

    def test_a_titled_table_without_drawn_lines_gets_the_not_rebuilt_mark(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.table_without_rules_document())
        lines = markdown.split("\n")
        self.assertIn("[Tabla: no se pudo reconstruir]", lines)
        self.assertEqual(markdown_tables(markdown), [])
        self.assertLess(markdown.index("Tabla 3."), markdown.index("[Tabla: no se pudo reconstruir]"))
        self.assertLess(markdown.index("[Tabla: no se pudo reconstruir]"), markdown.index("Nombre Valor Alfa 10 Beta 20"))

    def test_a_page_frame_and_a_single_column_box_are_not_tables(self):
        for document in (pdf_factory.page_frame_document(), pdf_factory.one_column_box_document()):
            self.open()
            markdown = self.markdown_of(document)
            self.assertEqual(markdown_tables(markdown), [], markdown)
            self.assertNotIn("[Tabla", markdown)


class Footnotes(PageCase):
    """RF-15 and D-26: [^n] calls, numbered one after the other, notes before the next heading."""

    def test_calls_notes_and_numbering_across_chapters(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.footnotes_document())
        self.assertRegex(markdown, r"El clima se calento ?\[\^1\] muy rapidamente")
        self.assertRegex(markdown, r"Otra frase con nota ?\[\^2\] que sigue")
        # The second chapter numbers its note 1 again in the PDF; here it goes on (D-26).
        self.assertRegex(markdown, r"vuelve a uno ?\[\^3\] en el pdf")
        defs = re.findall(r"(?m)^\[\^(\d+)\]: (.*)$", markdown)
        self.assertEqual([number for number, _ in defs], ["1", "2", "3"])
        self.assertEqual(defs[0][1], "Primera nota al pie del capitulo uno, con texto largo que sigue en una segunda linea de la misma nota.")
        self.assertEqual(defs[2][1], "Nota del capitulo dos que en el pdf es la uno.")

    def test_each_note_goes_before_the_next_heading(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.footnotes_document())
        self.assertLess(markdown.index("[^2]: Segunda nota"), markdown.index("# Capitulo dos"))
        self.assertLess(markdown.index("[^1]: Primera nota"), markdown.index("# Capitulo dos"))
        # The last note has no heading after it: it goes at the end.
        self.assertTrue(markdown.rstrip().endswith("[^3]: Nota del capitulo dos que en el pdf es la uno."))

    def test_a_note_stays_in_its_section_when_a_heading_follows(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.footnote_in_section_document())
        self.assertLess(markdown.index("[^1]: Nota de la primera parte."), markdown.index("## Otra seccion"))
        self.assertLess(markdown.index("[^1]"), markdown.index("[^1]: Nota"))

    def test_numbers_that_are_not_calls_stay_as_they_are(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.footnote_lookalikes_document())
        self.assertIn("El sistema empezo en 1951 y llego a 2011 con 3 mil pedidos en el area 51.", markdown)
        self.assertNotIn("[^", markdown, "a call without a note must not invent one")

    def test_note_text_is_never_html_or_a_second_definition(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.hostile_footnote_document())
        self.assertEqual(browser.evaluate("typeof window.__pwned"), "undefined")
        self.assertEqual(len(re.findall(r"(?m)^\[\^\d+\]:", markdown)), 1, markdown)


class WarningBox(PageCase):
    """D-33: the two warnings of a result share one box, one sentence per line."""

    def test_the_message_text_keeps_its_line_breaks(self):
        self.open()
        measure = browser.evaluate("""(() => {
          const text = document.getElementById('message_text');
          const message = document.getElementById('message');
          message.hidden = false;
          text.textContent = 'una frase';
          const one = text.getBoundingClientRect().height;
          text.textContent = 'una frase\\notra frase';
          return { whiteSpace: getComputedStyle(text).whiteSpace, one, two: text.getBoundingClientRect().height };
        })()""")
        self.assertEqual(measure["whiteSpace"], "pre-line")
        self.assertGreater(measure["two"], measure["one"] * 1.8, measure)


# --- The three samples of the owner, phase 2 (structure and counts only) ---


class SamplesPhase2(PageCase):
    @classmethod
    def setUpClass(cls):
        missing = [name for name, path in SAMPLES.items() if not Path(path).is_file()]
        if missing:
            raise unittest.SkipTest(f"samples {missing} are not on this computer")
        cls.converted = {}

    def markdown_of_sample(self, name):
        if name not in self.converted:
            self.open()
            state = self.convert(SAMPLES[name])
            self.assertTrue(state["result"], state["message"])
            self.converted[name] = state["text"]
        return self.converted[name]

    # -- sample A -----------------------------------------------------------

    def test_a_keeps_bold_lead_ins_and_italics_and_no_marks_of_other_kinds(self):
        text = self.markdown_of_sample("A")
        lines = text.split("\n")
        self.assertEqual(len([l for l in lines if re.match(r"\d+\. \*\*[^*]+\*\*", l)]), 5, "the five numbered items start in bold")
        self.assertGreaterEqual(len(re.findall(r"(?<!\*)\*[^*\s][^*]*\*(?!\*)", text)), 5, "italics")
        self.assertEqual([l for l in lines if l.startswith("#") and "*" in l], [], "a heading carries marks")
        self.assertNotIn("[Imagen", text)
        self.assertNotIn("[Tabla", text)

    # -- sample B -----------------------------------------------------------

    def test_b_every_image_and_figure_has_one_mark_with_its_caption(self):
        text = self.markdown_of_sample("B")
        marks = re.findall(r"(?m)^\[Imagen[^\n]*\]$", text)
        self.assertEqual(len(marks), 5, marks)
        for number in range(1, 6):
            self.assertEqual(len([m for m in marks if m.startswith(f"[Imagen: Figura {number}.")]), 1, f"figure {number}")
            self.assertEqual(text.count(f"Figura {number}."), 1, f"the caption of figure {number} is repeated outside its mark")

    def test_b_tables_are_rebuilt(self):
        text = self.markdown_of_sample("B")
        tables = markdown_tables(text)
        self.assertEqual(len(tables), 2, "sample B has two tables")
        for table in tables:
            self.assertEqual({len(table_cells(row)) for row in table}, {2})
            self.assertGreaterEqual(len(table), 6, "header, separator and four rows")
        self.assertNotIn("[Tabla: no se pudo reconstruir]", text)

    def test_b_urls_of_the_references_are_whole(self):
        # E-008: one URL is cut by the end of a page and comes out in two paragraphs.
        text = self.markdown_of_sample("B")
        self.assertNotRegex(text, r"https?://\S*[./_-]\n\n\S+/", "a URL is cut by a paragraph break")
        self.assertNotRegex(text, r"https?://\S*_ \S", "a URL has a space inside")

    def test_b_the_url_cut_inside_a_page_is_whole_and_the_list_has_every_url(self):
        # E-008 (vuelta 1): the URL that used to come out in two paragraphs, and
        # one with a space inside, are now whole; every URL of the list is there.
        text = self.markdown_of_sample("B")
        self.assertIn(
            "https://www.toyota-global.com/company/history_of_toyota/75years/data/company_information/"
            "management_and_finances/management/tqm/change.html", text)
        self.assertNotIn("management_and_ finances", text)
        urls = re.findall(r"https?://\S+", text)
        self.assertEqual(len(urls), 15, "sample B gives 15 URLs in the output")
        self.assertEqual([u for u in urls if u.endswith(".") or u.endswith("-")], [], "a URL ends cut")

    def test_b_urls_are_found_in_the_reference_list(self):
        text = self.markdown_of_sample("B")
        self.assertGreaterEqual(len(re.findall(r"https?://", text)), 14)

    def test_b_bold_and_italic_text_of_the_body_is_marked(self):
        text = self.markdown_of_sample("B")
        self.assertGreaterEqual(len(re.findall(r"\*\*[^*\n]+\*\*", text)), 10)
        self.assertGreaterEqual(len(re.findall(r"(?<!\*)\*[^*\s][^*\n]*\*(?!\*)", text)), 25)

    # -- sample C (the book) ------------------------------------------------

    def test_c_calls_and_notes_are_linked_and_numbered_one_after_the_other(self):
        text = self.markdown_of_sample("C")
        calls = [int(n) for line in text.split("\n") if not line.startswith("[^") for n in re.findall(r"\[\^(\d+)\]", line)]
        defs = [int(n) for n in re.findall(r"(?m)^\[\^(\d+)\]:", text)]
        self.assertGreaterEqual(len(calls), 80, "the book has about 88 notes")
        self.assertEqual(calls, list(range(1, len(calls) + 1)), "calls out of order")
        self.assertEqual(defs, calls, "every call needs its note, in the same order")

    def test_c_every_note_is_before_the_next_heading(self):
        text = self.markdown_of_sample("C")
        pending = []
        for line in text.split("\n"):
            if line.startswith("#"):
                self.assertEqual(pending, [], f"notes still waiting at the heading: {line[:40]}")
                continue
            definition = re.match(r"\[\^(\d+)\]: ", line)
            if definition:
                self.assertIn(int(definition.group(1)), pending, "a note before its call")
                pending.remove(int(definition.group(1)))
                continue
            pending += [int(n) for n in re.findall(r"\[\^(\d+)\]", line)]
        self.assertEqual(pending, [], "notes left without a place at the end")

    def test_c_index_has_no_dot_leaders(self):
        text = self.markdown_of_sample("C")
        self.assertNotRegex(text, r"\.{6,}")
        self.assertNotRegex(text, r"(?:\. ){5,}")
        start = text.index("CONTENIDO")
        end = text.index("Presentación", start)
        entries = [l for l in text[start:end].split("\n") if l.startswith("- ")]
        self.assertGreaterEqual(len(entries), 100, "the index of the book has more than 100 entries")
        with_page = [l for l in entries if re.search(r" (?:\d{1,3}|[ivxlcdm]{1,6})$", l)]
        self.assertGreaterEqual(len(with_page), len(entries) - 1, "an entry lost its page number")

    def test_c_tables_and_images(self):
        text = self.markdown_of_sample("C")
        self.assertEqual(len(markdown_tables(text)), 3, "the book has three tables with a grid")
        self.assertNotIn("[Tabla: no se pudo reconstruir]", text)
        self.assertEqual(len(re.findall(r"(?m)^\[Imagen\]$", text)), 4, "the cover and three images without a caption")

    def test_c_bold_and_italic_in_the_body(self):
        text = self.markdown_of_sample("C")
        self.assertGreaterEqual(len(re.findall(r"(?<!\*)\*[^*\s][^*\n]*\*(?!\*)", text)), 250)

    def test_all_samples_convert_with_a_clean_console_and_only_the_two_cdns(self):
        # RNF-01 and RNF-09 again on the code of phase 2 (indicative: the owner repeats them by hand).
        for name in "ABC":
            with self.subTest(sample=name):
                self.open()
                self.convert(SAMPLES[name])
                self.assert_no_console_problems()
                for request in browser.requests():
                    if request["url"].startswith(("data:", "blob:")):
                        continue
                    self.assertIn(request["url"].split("/")[2].split(":")[0], Privacy.ALLOWED_HOSTS, request["url"])
                    self.assertEqual(request["method"], "GET", request["url"])


class PhaseTwoRegression(PageCase):
    """Criterion 5: what phase 1 proved still holds on documents with phase 2 features."""

    def test_cancel_still_works_on_a_document_with_images_and_footnotes(self):
        self.open()
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 20})
        try:
            pages = []
            for number in range(150):
                pages.append(
                    pdf_factory.body_lines(pdf_factory.FULL_LINE_PARAGRAPH, y_top=700)
                    + [pdf_factory.image(100, 300, 200, 100), pdf_factory.text(72, 280, 10, f"Figura {number}. Pie de figura.")]
                    + pdf_factory.call_line(72, 240, "Una llamada", "1", " de nota.")
                    + [pdf_factory.text(72, 120, 8, "1 Nota al pie de la pagina.")]
                )
            browser.set_file_from_disk(write_fixture("lento_fase2.pdf", pdf_factory.build_pdf(pages)))
            browser.wait_for(
                "(()=>{const b=document.getElementById('progress_bar');return b.hasAttribute('value') && b.value>0})()",
                60, "progress above zero",
            )
            browser.evaluate("document.getElementById('cancel_button').click()")
            browser.wait_for(FINISHED_JS, 30, "back to start")
        finally:
            browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        self.assertTrue(self.state()["start"])
        self.assertEqual(self.state()["text"], "")
        state = self.convert(write_fixture("otro_fase2.pdf", pdf_factory.structured_document()))
        self.assertTrue(state["result"])
        self.assert_no_console_problems()

    def test_a_full_cycle_with_phase_two_features_has_a_clean_console(self):
        self.open()
        for document in (pdf_factory.footnotes_document(), pdf_factory.drawn_figure_document(),
                         pdf_factory.table_document(Tables.ROWS), pdf_factory.index_document()):
            self.markdown_of(document)
        self.assert_no_console_problems()

    def test_nothing_is_stored_after_converting_a_document_with_phase_two_features(self):
        self.open()
        self.markdown_of(pdf_factory.footnotes_document())
        self.assertEqual(browser.evaluate("localStorage.length + sessionStorage.length + document.cookie.length"), 0)


class UrlJoinNeighbours(PageCase):
    """E-008, vuelta 1: cases next to the fix (lesson: test the neighbours of a heuristic)."""

    def test_url_cut_after_a_hyphen_at_the_end_of_the_page_is_whole(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/uno-", "dos/final.html"))
        self.assertIn("https://www.ejemplo-sitio.org/uno-dos/final.html", markdown)

    def test_url_cut_after_a_slash_at_the_end_of_the_page_goes_on_in_uppercase_path(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/", "Articulo/Final.html"))
        self.assertIn("https://www.ejemplo-sitio.org/Articulo/Final.html", markdown)

    def test_a_url_ending_a_sentence_at_the_end_of_the_page_does_not_swallow_the_next_page(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Consulte la fuente en https://www.ejemplo-sitio.org.", "Esta es otra frase que empieza en mayuscula."))
        self.assertIn("https://www.ejemplo-sitio.org.", markdown)
        self.assertNotIn("org.Esta", markdown)
        self.assertRegex(markdown, r"(?m)^Esta es otra frase que empieza en mayuscula\.")

    def test_a_complete_url_at_the_end_of_the_page_does_not_swallow_the_next_reference(self):
        # A URL that ends in a slash may be complete: a new entry in capitals
        # at the top of the next page is a paragraph of its own.
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "Otra referencia independiente que empieza en mayuscula."))
        self.assertNotIn("articulo/Otra", markdown)
        self.assertNotIn("articulo/ Otra", markdown)

    def test_references_with_hanging_indent_keep_every_url_whole(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.references_with_hanging_indent_document([
            ["Autor, A. (2020). Una obra citada. https://www.ejemplo-sitio.", "org/uno/dos/final.html"],
            ["Otro, B. (2021). Otra obra citada. https://www.otro-sitio.com/", "ruta/larga/pagina.html"],
            ["Tercero, C. (2022). Una obra mas sin enlace."],
        ]))
        self.assertIn("https://www.ejemplo-sitio.org/uno/dos/final.html", markdown)
        self.assertIn("https://www.otro-sitio.com/ruta/larga/pagina.html", markdown)

    def test_a_dotted_url_followed_by_an_uppercase_line_in_the_page_stays_apart(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Consulte https://www.ejemplo-sitio.org/uno/dos.", "Despues viene una frase nueva que sigue aparte."))
        self.assertNotIn("dos.Despues", markdown)
        self.assertIn("https://www.ejemplo-sitio.org/uno/dos.", markdown)


class UrlJoinNeighboursRound2(PageCase):
    """E-009, vuelta 2: the neighbours of the corrected rule (lesson: test "joins" and "does not join" together)."""

    def test_url_ending_in_a_hyphen_does_not_take_an_entry_that_starts_with_a_hyphenated_surname(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo-", "Garcia-Perez, J. (2020). Un titulo largo."))
        self.assertIn("https://www.ejemplo-sitio.org/articulo-\n", markdown)
        self.assertNotIn("articulo-Garcia", markdown)

    def test_url_ending_in_a_slash_does_not_take_an_entry_that_starts_with_an_abbreviation(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "Dr. Smith, J. (2020). Un titulo largo."))
        self.assertIn("https://www.ejemplo-sitio.org/articulo/\n", markdown)
        self.assertNotIn("articulo/Dr", markdown)

    def test_url_cut_after_a_slash_goes_on_with_a_digit_piece_at_the_next_page(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "2020/final.html"))
        self.assertIn("https://www.ejemplo-sitio.org/articulo/2020/final.html", markdown)

    def test_url_cut_after_a_query_sign_goes_on_with_a_lowercase_piece_at_the_next_page(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/ver?id=", "abc123"))
        self.assertIn("https://www.ejemplo-sitio.org/ver?id=abc123", markdown)

    def test_url_cut_after_a_slash_goes_on_with_a_single_uppercase_word(self):
        # E-010: it joined before the fix of E-009 and does not now.
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Fuente: https://es.wikipedia.org/wiki/", "Japon"))
        self.assertIn("https://es.wikipedia.org/wiki/Japon", markdown)

    def test_url_cut_after_a_query_sign_goes_on_with_an_uppercase_code_in_the_page(self):
        # E-010 (same cause, inside a page).
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Video: https://www.ejemplo-sitio.org/watch?v=", "Xy3QaB9"))
        self.assertIn("https://www.ejemplo-sitio.org/watch?v=Xy3QaB9", markdown)

    def test_a_complete_url_does_not_take_an_entry_whose_first_word_has_a_slash(self):
        # E-011: "I/O" has a slash, so the rule of E-009 reads the entry as a URL piece.
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "I/O Systems Inc. (2019). Un titulo largo."))
        self.assertNotIn("articulo/I/O", markdown)


CONTINUES_URL_JS = """(async (pairs) => {
  const module = await import('./js/inline_text.js');
  return pairs.map(([previous, next]) => module.continuesUrl(previous, next));
})"""


class UrlJoinNeighboursRound3(PageCase):
    """E-010 and E-011, round 3: both sides of the rule (a piece joins, a new entry does not)."""

    def joins(self, previous, next_text):
        return browser.evaluate(f"{CONTINUES_URL_JS}({json.dumps([[previous, next_text]])})")[0]

    def test_url_cut_after_a_slash_goes_on_with_a_single_uppercase_word_at_the_next_page(self):
        # E-010 (page join).
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Fuente: https://es.wikipedia.org/wiki/", "Japon"))
        self.assertIn("https://es.wikipedia.org/wiki/Japon", markdown)

    def test_url_cut_after_a_query_sign_goes_on_with_an_uppercase_code_in_the_page(self):
        # E-010 (line join).
        self.open()
        markdown = self.markdown_of(pdf_factory.url_document(
            "Video: https://www.ejemplo-sitio.org/watch?v=", "Xy3QaB9"))
        self.assertIn("https://www.ejemplo-sitio.org/watch?v=Xy3QaB9", markdown)
        self.assertNotIn("v= Xy3", markdown)

    def test_a_complete_url_does_not_take_an_entry_that_starts_with_a_slash_word(self):
        # E-011.
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "I/O Systems Inc. (2019). Un titulo largo."))
        self.assertNotIn("articulo/I/O", markdown)
        self.assertIn("https://www.ejemplo-sitio.org/articulo/\n", markdown)

    def test_a_complete_url_does_not_take_an_entry_that_starts_with_an_ampersand_word(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "AT&T Corp. (2019). Un titulo largo."))
        self.assertNotIn("articulo/AT&T", markdown)

    def test_a_complete_url_does_not_take_an_entry_that_starts_with_a_dotted_name(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "McDonald.com Inc. (2019). Un titulo largo."))
        self.assertNotIn("articulo/McDonald", markdown)

    def test_a_complete_url_does_not_take_a_corporate_author_entry_with_an_ampersand(self):
        # E-012: the second word of the entry is "(2019)." and not an uppercase word, so the rule of E-011 does not see an entry.
        self.open()
        markdown = self.markdown_of(pdf_factory.two_page_document(
            "Referencia: https://www.ejemplo-sitio.org/articulo/", "AT&T. (2019). Un titulo largo."))
        self.assertNotIn("articulo/AT&T", markdown)

    def test_a_real_heading_after_a_complete_url_stays_apart(self):
        # Observation: a heading with its own style is a block of its own, so the single word rule of E-010 does not reach it.
        self.open()
        page_one = pdf_factory.body_lines(pdf_factory.FULL_LINE_PARAGRAPH, y_top=700) + [
            pdf_factory.text(72, 130, 12, "Referencia: https://www.ejemplo-sitio.org/articulo/")]
        page_two = [pdf_factory.text(72, 700, 18, "Conclusiones", "F2")] + pdf_factory.body_lines(
            pdf_factory.FULL_LINE_PARAGRAPH, y_top=650)
        markdown = self.markdown_of(pdf_factory.build_pdf([page_one, page_two]))
        self.assertNotIn("articulo/Conclusiones", markdown)
        self.assertIn("# Conclusiones", markdown)

    def test_function_level_neighbours(self):
        self.open()
        url = "https://www.ejemplo-sitio.org/articulo/"
        cases = [
            # (previous, next, expected)
            (url, "Japon", True),
            (url, "Xy3QaB9", True),
            (url, "Final.html", True),
            (url, "Articulos/2020/Final.html", True),
            (url, "final.html", True),
            (url, "2020/final.html", True),
            (url, "I/O Systems Inc. (2019). Titulo.", False),
            (url, "AT&T Corp. (2019). Titulo.", False),
            (url, "McDonald.com Inc. (2019). Titulo.", False),
            (url, "Garcia-Perez, J. (2020). Titulo.", False),
            (url, "Dr. Smith, J. (2020). Titulo.", False),
            (url, "Otra referencia completa (2020).", False),
            (url, "Smith (2020). Titulo.", False),
            (url, "", False),
            (url, "   ", False),
        ]
        results = browser.evaluate(f"{CONTINUES_URL_JS}({json.dumps([[p, n] for p, n, _ in cases])})")
        wrong = [(p, n, e, r) for (p, n, e), r in zip(cases, results) if e != r]
        self.assertEqual(wrong, [], "continuesUrl differs from the expected value")



# ---------------------------------------------------------------------------
# Polish round (D-38): E-012, E-003, E-004, E-007, O-5 and what they must not break
# ---------------------------------------------------------------------------


def blocks_of(markdown):
    """The non-empty blocks of the Markdown, separated by blank lines."""
    return [block for block in markdown.split("\n\n") if block.strip()]


def heading_lines(markdown):
    return [line for line in markdown.split("\n") if line.startswith("#")]


class PolishRound(PageCase):
    # -- E-004: centered lines -----------------------------------------------

    def test_centered_dedication_lines_are_paragraphs_of_their_own(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.centered_dedication_document())
        blocks = blocks_of(markdown)
        self.assertEqual(len(blocks), 4, markdown)
        self.assertEqual(blocks[1], "pago bueno dado")
        self.assertEqual(blocks[2], "dona pago")

    def test_a_centered_line_above_a_paragraph_does_not_take_its_first_line(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.centered_line_then_body_document())
        blocks = blocks_of(markdown)
        self.assertEqual(len(blocks), 3, markdown)
        self.assertEqual(blocks[1], "pago bueno dado")
        self.assertTrue(blocks[2].startswith("Este parrafo de relleno"), blocks[2])

    def test_a_centered_line_under_a_list_item_is_not_part_of_the_item(self):
        # The line after a list item that closes its sentence is not a paragraph,
        # so only the centered-line rule keeps the two apart.
        self.open()
        markdown = self.markdown_of(pdf_factory.centered_line_after_a_list_item_document())
        blocks = blocks_of(markdown)
        self.assertEqual(len(blocks), 4, markdown)
        self.assertEqual(len([l for l in blocks[1].split("\n") if l.startswith("- ")]), 2, blocks[1])
        self.assertEqual(blocks[2], "pago bueno dado")

    def test_full_width_lines_symmetric_about_the_middle_are_not_centered(self):
        # Control: a justified line is symmetric too, but it starts at the margin.
        self.open()
        markdown = self.markdown_of(pdf_factory.symmetric_full_width_lines_document())
        blocks = blocks_of(markdown)
        self.assertEqual(len(blocks), 2, markdown)
        self.assertTrue(blocks[0].endswith("dona pago."), blocks[0])
        self.assertGreater(len(blocks[0].split(" pago dado ")), 3, blocks[0])

    def test_a_line_three_body_sizes_in_is_not_centered(self):
        # Control: the minimum distance from the margin is 4.5 body sizes.
        self.open()
        markdown = self.markdown_of(pdf_factory.lines_a_little_away_from_the_margin_document())
        blocks = blocks_of(markdown)
        self.assertEqual(len(blocks), 2, markdown)
        self.assertIn("pago dado bueno ando", blocks[0])

    # -- E-003: title of the document and nested headings ----------------------

    def test_a_centered_title_with_the_style_of_the_sections_is_level_one(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.document_with_centered_title_document())
        self.assertEqual(heading_lines(markdown), ["# pago bueno dado", "## A. pago bueno", "## B. dado bueno"])

    def test_a_bigger_heading_under_a_labelled_heading_is_one_level_deeper(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.document_with_centered_title_document(nested=True))
        self.assertEqual(
            heading_lines(markdown),
            ["# pago bueno dado", "## A. pago bueno", "### dona pago", "## B. dado bueno"],
        )

    def test_a_first_heading_at_the_margin_is_not_a_title(self):
        # Control: without the centered first heading nothing moves down a level.
        self.open()
        markdown = self.markdown_of(pdf_factory.document_with_centered_title_document(centered_title=False))
        self.assertEqual(heading_lines(markdown), ["# pago bueno dado", "# A. pago bueno", "# B. dado bueno"])

    def test_a_bigger_heading_under_a_heading_without_a_label_keeps_its_size_order(self):
        # Control: only a section label ("A.", "2.") makes the bigger heading a child.
        self.open()
        markdown = self.markdown_of(pdf_factory.big_heading_under_a_plain_heading_document())
        self.assertEqual(heading_lines(markdown), ["## pago bueno", "# dona pago", "## dado bueno"])

    # -- E-007: lettered list of short answers ----------------------------------

    def test_lone_short_lettered_lines_out_of_sequence_are_not_a_list(self):
        # Control: "a." then "c." is not a run, so the lines stay abbreviations.
        self.open()
        markdown = self.markdown_of(pdf_factory.letters_out_of_sequence_document())
        self.assertNotRegex(markdown, r"(?m)^- ", markdown)
        self.assertIn("a. si.", markdown)
        self.assertIn("c. no.", markdown)

    # -- O-5: closing bracket in a caption --------------------------------------

    def test_a_closing_bracket_in_a_caption_is_escaped(self):
        self.open()
        markdown = self.markdown_of(
            pdf_factory.bracket_caption_document("Figura 1. Esquema [A] y final [fin]")
        )
        self.assertIn("[Imagen: Figura 1. Esquema [A\\] y final [fin\\]]", markdown)
        mark = next(line for line in markdown.split("\n") if line.startswith("[Imagen"))
        self.assertEqual(len(re.findall(r"(?<!\\)\]", mark)), 1, "only the last bracket closes the mark")

    def test_a_caption_without_brackets_is_unchanged(self):
        self.open()
        markdown = self.markdown_of(pdf_factory.bracket_caption_document("Figura 1. Esquema simple."))
        self.assertIn("[Imagen: Figura 1. Esquema simple.]", markdown)

    # -- the samples ------------------------------------------------------------

    def convert_sample(self, name):
        if not Path(SAMPLES[name]).is_file():
            self.skipTest(f"sample {name} is not on this computer")
        self.open()
        state = self.convert(SAMPLES[name])
        self.assertTrue(state["result"], state["message"])
        return state["text"]

    def test_sample_a_has_one_title_over_its_sections(self):
        markdown = self.convert_sample("A")
        headings = heading_lines(markdown)
        self.assertEqual(len([h for h in headings if h.startswith("# ")]), 1, headings)
        self.assertTrue(markdown.startswith("# "), "the title opens the document")
        sections = [h for h in headings if re.match(r"## [A-E]\. ", h)]
        self.assertEqual(len(sections), 5, headings)
        position = headings.index(sections[0])
        self.assertTrue(headings[position + 1].startswith("### "), "the title of the work sits under section A")
        self.assertEqual(len([h for h in headings if h.startswith("### ")]), 1, headings)
        # The centered lines of the title page are paragraphs of their own.
        title_page = markdown.split("\n## A. ")[0]
        self.assertEqual(len(blocks_of(title_page)), 3, title_page)

    def test_sample_b_title_page_lines_are_separate(self):
        markdown = self.convert_sample("B")
        title_page = markdown.split("\n## 1. ")[0]
        # title, subtitle, author and program, each on its own
        self.assertEqual(len(blocks_of(title_page)), 4, title_page)

    def test_sample_c_keeps_its_notes_and_headings(self):
        markdown = self.convert_sample("C")
        # The book came out identical before and after the polish (compared
        # against the commit before it); here, only the structure that must hold.
        self.assertGreaterEqual(len(re.findall(r"(?m)^\[\^\d+\]: ", markdown)), 80)
        self.assertGreater(len(re.findall(r"(?m)^#{1,6} ", markdown)), 10)


# ---------------------------------------------------------------------------
# Phase 3: the 3D background (RF-16, RNF-10, D-48)
# ---------------------------------------------------------------------------

# Counts what the page asks WebGL to draw. `clear` runs once per rendered frame
# and `drawArrays` once per visible piece and frame, so the counters show
# whether the loop is really cancelled (not only hidden) without a graphics card.
FRAME_COUNTER_JS = """(() => {
  window.__frames = 0; window.__draws = 0;
  if (typeof WebGL2RenderingContext === 'undefined') return;
  const proto = WebGL2RenderingContext.prototype;
  const clear = proto.clear, draw = proto.drawArrays;
  proto.clear = function (...args) { window.__frames += 1; return clear.apply(this, args); };
  proto.drawArrays = function (...args) { window.__draws += 1; return draw.apply(this, args); };
})();"""

NO_WEBGL_JS = """(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/i.test(String(type)) ? null : original.call(this, type, ...rest);
  };
})();"""

# Times a conversion inside the page, from the moment the converting screen
# shows to the moment the result shows, so the polling of the harness adds nothing.
CONVERSION_TIMER_JS = """(() => {
  window.__timer = {};
  for (const [id, key] of [['screen_converting', 'start'], ['screen_result', 'end']]) {
    const element = document.getElementById(id);
    new MutationObserver(() => {
      if (!element.hidden && window.__timer[key] === undefined) window.__timer[key] = performance.now();
    }).observe(element, { attributes: true, attributeFilter: ['hidden'] });
  }
})()"""

SCENE_STATE_JS = "document.getElementById('scene_canvas').dataset.animation"
CONVERTING_VISIBLE_JS = "!document.getElementById('screen_converting').hidden"
BACKGROUND_SERIES_LENGTH = 7  # D-48: 7 conversions with the background and 7 without
LIGHT_SCENE_CONTRAST = 1.40  # docs/03-arquitectura.md, 7.8
DARK_SCENE_CONTRAST = 2.18
MAX_FRAMES_PER_SECOND = 30


def decode_png(data):
    """Reads a PNG made by Chrome (8-bit RGB or RGBA, not interlaced): (width, height, channels, rows)."""
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    position, packed = 8, b""
    while position < len(data):
        length, kind = struct.unpack(">I4s", data[position:position + 8])
        body = data[position + 8:position + 8 + length]
        position += 12 + length
        if kind == b"IHDR":
            width, height, depth, color, _, _, interlace = struct.unpack(">IIBBBBB", body)
            assert depth == 8 and interlace == 0 and color in (2, 6), (depth, color, interlace)
            channels = 3 if color == 2 else 4
        elif kind == b"IDAT":
            packed += body
    raw = zlib.decompress(packed)
    stride = width * channels
    rows, previous, cursor = [], bytearray(stride), 0
    for _ in range(height):
        filter_type = raw[cursor]
        line = bytearray(raw[cursor + 1:cursor + 1 + stride])
        cursor += 1 + stride
        for index in range(stride):
            left = line[index - channels] if index >= channels else 0
            above = previous[index]
            upper_left = previous[index - channels] if index >= channels else 0
            if filter_type == 1:
                line[index] = (line[index] + left) & 255
            elif filter_type == 2:
                line[index] = (line[index] + above) & 255
            elif filter_type == 3:
                line[index] = (line[index] + (left + above) // 2) & 255
            elif filter_type == 4:
                estimate = left + above - upper_left
                distances = (abs(estimate - left), abs(estimate - above), abs(estimate - upper_left))
                best = (left, above, upper_left)[distances.index(min(distances))]
                line[index] = (line[index] + best) & 255
        rows.append(bytes(line))
        previous = line
    return width, height, channels, rows


def differing_pixels(first, second):
    _, _, channels, first_rows = first
    _, _, _, second_rows = second
    count = 0
    for row_a, row_b in zip(first_rows, second_rows):
        if row_a == row_b:
            continue
        for index in range(0, len(row_a), channels):
            if row_a[index:index + channels] != row_b[index:index + channels]:
                count += 1
    return count


def relative_luminance(rgb):
    def channel(value):
        value /= 255
        return value / 12.92 if value <= 0.03928 else ((value + 0.055) / 1.055) ** 2.4
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])


def contrast_ratio(first, second):
    high, low = sorted((relative_luminance(first), relative_luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


class PhaseThreeBackground(PageCase):
    """Criteria 1 and 2 of phase 3 and RNF-10, on the real page. Reduced motion is
    emulated in both directions: Chrome on Windows inherits the system setting."""

    def setUp(self):
        self.init_scripts = [
            browser.call("Page.addScriptToEvaluateOnNewDocument", {"source": FRAME_COUNTER_JS})["identifier"]
        ]
        self.hidden_tab = None

    def tearDown(self):
        for identifier in self.init_scripts:
            browser.call("Page.removeScriptToEvaluateOnNewDocument", {"identifier": identifier})
        browser.call("Network.setBlockedURLs", {"urls": []})
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        browser.call("Fetch.disable")
        browser.call("Network.setCacheDisabled", {"cacheDisabled": False})
        browser.call("Emulation.setDeviceMetricsOverride", {
            "width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False,
        })
        if self.hidden_tab is not None:
            self.show_tab()

    # -- helpers -----------------------------------------------------------

    def add_init_script(self, source):
        self.init_scripts.append(
            browser.call("Page.addScriptToEvaluateOnNewDocument", {"source": source})["identifier"]
        )

    def open_scene(self, scheme="light", reduced=False, width=1280, height=800, scale=1, expect="running"):
        browser.events.clear()
        browser.call("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": scale, "mobile": False,
        })
        browser.call("Emulation.setEmulatedMedia", {"features": [
            {"name": "prefers-color-scheme", "value": scheme},
            {"name": "prefers-reduced-motion", "value": "reduce" if reduced else "no-preference"},
        ]})
        browser.call("Emulation.setFocusEmulationEnabled", {"enabled": True})
        browser.call("Page.navigate", {"url": f"{BASE_URL}/"})
        browser.wait_for("document.readyState === 'complete'", 30, "page load")
        browser.pump(0.3)
        if expect is not None:
            self.wait_scene(expect)

    def scene_state(self):
        return browser.evaluate(SCENE_STATE_JS)

    def wait_scene(self, expected, seconds=40):
        try:
            browser.wait_for(f"{SCENE_STATE_JS} === {json.dumps(expected)}", seconds, f"scene {expected}")
        except CdpError:
            self.fail(f"the scene should be {expected!r}, it is {self.scene_state()!r}")

    def frames(self):
        return browser.evaluate("window.__frames")

    def draws(self):
        return browser.evaluate("window.__draws")

    def frames_during(self, seconds):
        before = self.frames()
        browser.pump(seconds)
        return self.frames() - before

    def screenshot(self):
        """The page without the card, so only the background and the page color show."""
        browser.evaluate("document.getElementById('card').style.visibility = 'hidden'")
        browser.pump(0.1)
        data = browser.call("Page.captureScreenshot", {"format": "png"})["data"]
        browser.evaluate("document.getElementById('card').style.visibility = ''")
        return base64.b64decode(data)

    def convert_slowly(self, pages=150):
        """Starts a conversion that lasts several seconds and waits until it shows."""
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 20})
        browser.set_file_from_disk(write_fixture("fondo_largo.pdf", pdf_factory.long_document(pages)))
        browser.wait_for(CONVERTING_VISIBLE_JS, 60, "the converting screen")

    def finish_conversion(self):
        browser.wait_for(FINISHED_JS, CONVERSION_TIMEOUT_SECONDS, "the end of the conversion")
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})

    def hide_tab(self):
        targets = browser.call("Target.getTargets")["targetInfos"]
        own = next(t["targetId"] for t in targets if t["type"] == "page" and t["url"].startswith("http://localhost"))
        # The page keeps its own focus emulated for the other tests; a real second
        # tab hides it only when that emulation is off.
        browser.call("Emulation.setFocusEmulationEnabled", {"enabled": False})
        other = browser.call("Target.createTarget", {"url": "about:blank"})["targetId"]
        self.hidden_tab = (own, other)
        browser.pump(1.0)

    def show_tab(self):
        own, other = self.hidden_tab
        self.hidden_tab = None
        browser.call("Target.activateTarget", {"targetId": own})
        browser.call("Target.closeTarget", {"targetId": other})
        browser.call("Emulation.setFocusEmulationEnabled", {"enabled": True})
        browser.pump(0.5)

    # -- the canvas is decoration ------------------------------------------

    def test_canvas_is_decoration_behind_the_page_and_out_of_the_way(self):
        self.open_scene()
        facts = browser.evaluate("""(() => {
          const canvas = document.getElementById('scene_canvas');
          const style = getComputedStyle(canvas);
          const page = getComputedStyle(document.querySelector('.page'));
          return {
            hidden: canvas.getAttribute('aria-hidden'), position: style.position,
            events: style.pointerEvents, tabIndex: canvas.tabIndex, role: canvas.getAttribute('role'),
            layer: Number(style.zIndex), pageLayer: Number(page.zIndex),
            width: canvas.clientWidth, height: canvas.clientHeight,
            viewport: [document.documentElement.clientWidth, document.documentElement.clientHeight],
            atCorner: document.elementFromPoint(4, 4).id,
          };
        })()""")
        self.assertEqual(facts["hidden"], "true")
        self.assertEqual(facts["position"], "fixed")
        self.assertEqual(facts["events"], "none")
        self.assertLess(facts["layer"], facts["pageLayer"])
        self.assertEqual([facts["width"], facts["height"]], facts["viewport"], "covers the whole window")
        self.assertNotEqual(facts["atCorner"], "scene_canvas")
        # Real Tab presses never land on the canvas.
        for _ in range(12):
            browser.press("Tab")
            self.assertNotEqual(browser.evaluate("document.activeElement.id"), "scene_canvas")

    def test_background_is_drawn_and_changes_the_picture(self):
        # With the background blocked the page has only its gradient; with it, the pieces show.
        browser.call("Network.setBlockedURLs", {"urls": ["*three.module.js*"]})
        self.open_scene(reduced=True, expect="off")
        without = decode_png(self.screenshot())
        browser.call("Network.setBlockedURLs", {"urls": []})
        self.open_scene(reduced=True, expect="still")
        with_background = decode_png(self.screenshot())
        changed = differing_pixels(without, with_background)
        total = with_background[0] * with_background[1]
        self.assertGreater(changed, total * 0.001, f"the background draws almost nothing: {changed} of {total} pixels")
        self.assertLess(changed, total * 0.5, f"the background covers the page: {changed} of {total} pixels")

    def test_scene_colors_come_from_tokens_in_light_and_dark(self):
        tokens = {}
        for scheme in ("light", "dark"):
            self.open_scene(scheme=scheme, reduced=True, expect="still")
            tokens[scheme] = browser.evaluate("""(() => {
              const root = getComputedStyle(document.documentElement);
              return { color: root.getPropertyValue('--color_scene').trim(),
                       opacity: Number(root.getPropertyValue('--scene_opacity')),
                       accent: root.getPropertyValue('--color_accent').trim(),
                       background: root.getPropertyValue('--color_background').trim(),
                       cardAlpha: getComputedStyle(document.getElementById('card')).backgroundColor };
            })()""")
        self.assertEqual(tokens["light"]["color"], tokens["light"]["accent"])
        self.assertEqual(tokens["dark"]["color"], tokens["dark"]["accent"])
        self.assertNotEqual(tokens["light"]["color"], tokens["dark"]["color"])
        self.assertEqual(tokens["light"]["opacity"], 0.22)
        self.assertEqual(tokens["dark"]["opacity"], 0.40)
        for scheme, expected in (("light", LIGHT_SCENE_CONTRAST), ("dark", DARK_SCENE_CONTRAST)):
            token = tokens[scheme]
            hex_to_rgb = lambda value: [int(value.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
            piece, page = hex_to_rgb(token["color"]), hex_to_rgb(token["background"])
            mixed = [round(p * token["opacity"] + b * (1 - token["opacity"])) for p, b in zip(piece, page)]
            self.assertAlmostEqual(contrast_ratio(mixed, page), expected, delta=0.03, msg=scheme)
            # The text sits on an opaque card, so the background never lowers its contrast.
            self.assertTrue(token["cardAlpha"].startswith("rgb(") and not token["cardAlpha"].startswith("rgba"),
                            token["cardAlpha"])

    # -- RF-16 / criterion 1: still while converting -----------------------

    def test_a_live_change_of_color_scheme_redraws_the_still_scene_like_a_fresh_load(self):
        # Reduced motion keeps the pose fixed, so the two pictures can be compared byte for byte.
        self.open_scene(scheme="dark", reduced=True, expect="still")
        fresh_dark = self.screenshot()
        self.open_scene(scheme="light", reduced=True, expect="still")
        light = self.screenshot()
        self.assertNotEqual(fresh_dark, light, "light and dark look the same")
        browser.call("Emulation.setEmulatedMedia", {"features": [
            {"name": "prefers-color-scheme", "value": "dark"},
            {"name": "prefers-reduced-motion", "value": "reduce"},
        ]})
        browser.pump(1.0)
        self.assertEqual(self.screenshot(), fresh_dark, "the scene kept its old colors after the change")

    def test_background_moves_when_idle(self):
        self.open_scene()
        frames = self.frames_during(2.0)
        self.assertGreaterEqual(frames, 20, f"only {frames} frames in 2 s")
        first, second = self.screenshot(), None
        browser.pump(1.0)
        second = self.screenshot()
        self.assertNotEqual(first, second, "the picture did not change in a second")

    def test_background_never_draws_more_than_30_frames_per_second(self):
        self.open_scene()
        seconds = 3.0
        frames = self.frames_during(seconds)
        self.assertLessEqual(frames, MAX_FRAMES_PER_SECOND * seconds + 3, f"{frames} frames in {seconds} s")

    def test_background_stands_still_while_converting_and_moves_again_after(self):
        self.open_scene()
        self.convert_slowly()
        try:
            self.assertEqual(self.scene_state(), "still")
            frames_at_start = self.frames()
            first = self.screenshot()
            browser.pump(1.5)
            second = self.screenshot()
            self.assertTrue(browser.evaluate(CONVERTING_VISIBLE_JS), "the conversion ended too soon to judge")
            self.assertEqual(self.frames(), frames_at_start, "frames were drawn while converting")
            self.assertEqual(first, second, "the picture moved while converting")
        finally:
            self.finish_conversion()
        self.wait_scene("running")
        self.assertGreaterEqual(self.frames_during(1.0), 10, "the background did not move again")

    def test_every_way_out_of_converting_starts_the_background_again(self):
        self.open_scene()
        # Result.
        self.convert_slowly()
        self.assertEqual(self.scene_state(), "still")
        self.finish_conversion()
        self.assertTrue(self.state()["result"])
        self.wait_scene("running")
        # Cancel.
        self.open_scene()
        self.convert_slowly()
        self.assertEqual(self.scene_state(), "still")
        browser.click("#cancel_button")
        browser.call("Emulation.setCPUThrottlingRate", {"rate": 1})
        browser.wait_for("!document.getElementById('screen_start').hidden", 60)
        self.wait_scene("running")
        # Another PDF after a result, and an unreadable file.
        self.open_scene()
        self.convert(write_fixture("fondo_ciclo.pdf", pdf_factory.structured_document()))
        self.wait_scene("running")
        self.convert(write_fixture("fondo_malo.pdf", b"nada" * 40))
        self.assertIsNotNone(self.state()["message"])
        self.wait_scene("running")
        self.assertGreaterEqual(self.frames_during(1.0), 10)

    def test_results_are_the_same_with_the_background_blocked_or_without_webgl(self):
        document = pdf_factory.structured_document()
        self.open_scene()
        with_background = self.markdown_of(document)
        browser.call("Network.setBlockedURLs", {"urls": ["*three.module.js*"]})
        self.open_scene(expect="off")
        blocked = self.markdown_of(document)
        browser.call("Network.setBlockedURLs", {"urls": []})
        self.add_init_script(NO_WEBGL_JS)
        self.open_scene(expect="off")
        without_webgl = self.markdown_of(document)
        self.assertEqual(with_background, blocked)
        self.assertEqual(with_background, without_webgl)

    # -- criterion 2 and RNF-10: reduced motion and hidden tab --------------

    def test_reduced_motion_leaves_the_background_still_in_both_schemes(self):
        for scheme in ("light", "dark"):
            with self.subTest(scheme=scheme):
                self.open_scene(scheme=scheme, reduced=True, expect="still")
                browser.pump(0.5)
                frames_before = self.frames()
                first = self.screenshot()
                browser.pump(1.5)
                second = self.screenshot()
                self.assertEqual(self.frames(), frames_before, "frames were drawn with reduced motion")
                self.assertEqual(first, second, "the picture moved with reduced motion")
                self.assertEqual(self.scene_state(), "still")

    def test_reduced_motion_is_followed_live_in_both_directions(self):
        self.open_scene(reduced=False)
        browser.call("Emulation.setEmulatedMedia", {"features": [
            {"name": "prefers-color-scheme", "value": "light"},
            {"name": "prefers-reduced-motion", "value": "reduce"},
        ]})
        self.wait_scene("still")
        browser.pump(0.5)
        self.assertEqual(self.frames_during(1.0), 0)
        browser.call("Emulation.setEmulatedMedia", {"features": [
            {"name": "prefers-color-scheme", "value": "light"},
            {"name": "prefers-reduced-motion", "value": "no-preference"},
        ]})
        self.wait_scene("running")
        self.assertGreaterEqual(self.frames_during(1.0), 10)

    def test_background_pauses_with_a_hidden_tab_and_returns(self):
        self.open_scene()
        self.hide_tab()
        self.assertTrue(browser.evaluate("document.hidden"))
        self.wait_scene("still", 10)
        self.show_tab()
        self.assertFalse(browser.evaluate("document.hidden"))
        self.wait_scene("running", 10)
        self.assertGreaterEqual(self.frames_during(1.0), 10)

    def test_a_hidden_tab_does_not_wake_the_background_after_a_conversion_ends(self):
        # Converting and hidden at once: when the conversion ends the tab is still hidden.
        self.open_scene()
        self.convert_slowly()
        self.hide_tab()
        self.finish_conversion()
        self.assertEqual(self.scene_state(), "still")
        self.show_tab()
        self.wait_scene("running", 10)

    def test_reduced_motion_wins_over_leaving_the_converting_state(self):
        self.open_scene(reduced=True, expect="still")
        self.convert_slowly()
        self.finish_conversion()
        browser.pump(0.5)
        self.assertEqual(self.scene_state(), "still")
        self.assertEqual(self.frames_during(1.0), 0)

    # -- WebGL, the CDN and the limits of the collection --------------------

    def test_without_webgl_there_is_no_background_no_download_and_a_clean_console(self):
        self.add_init_script(NO_WEBGL_JS)
        self.open_scene(expect="off")
        browser.pump(1.5)
        self.assertEqual(self.scene_state(), "off")
        self.assertEqual([r for r in browser.requests() if "three" in r["url"]], [], "three.js was downloaded")
        self.assert_no_console_problems()
        self.convert(write_fixture("fondo_sin_webgl.pdf", pdf_factory.structured_document()))
        self.assert_no_console_problems()

    def test_if_the_library_does_not_load_the_converter_does_not_notice(self):
        browser.call("Network.setBlockedURLs", {"urls": ["*three.module.js*"]})
        self.open_scene(expect="off")
        browser.pump(1.0)
        state = self.convert(write_fixture("fondo_cdn.pdf", pdf_factory.structured_document()))
        self.assertTrue(state["result"])
        self.assertEqual(self.scene_state(), "off")
        exceptions = [e for e in browser.events if e["method"] == "Runtime.exceptionThrown"]
        self.assertEqual(exceptions, [], "an uncaught exception reached the page")

    def test_three_js_is_requested_after_the_page_loads_and_only_with_get(self):
        self.open_scene()
        loaded = [e["params"]["timestamp"] for e in browser.events if e["method"] == "Page.loadEventFired"]
        requests = [e for e in browser.events
                    if e["method"] == "Network.requestWillBeSent" and "three.module.js" in e["params"]["request"]["url"]]
        self.assertEqual(len(requests), 1, "three.js is requested exactly once")
        request = requests[0]["params"]
        self.assertEqual(request["request"]["method"], "GET")
        self.assertNotIn("postData", request["request"])
        self.assertTrue(request["request"]["url"].startswith("https://cdn.jsdelivr.net/npm/three@0.170.0/"))
        self.assertTrue(loaded, "no load event seen")
        self.assertGreaterEqual(request["timestamp"], loaded[0], "three.js was requested before the page was painted")

    def test_a_pdf_that_arrives_before_the_library_is_converted_first(self):
        # With the cache off the library is asked of the network again, where it can be held.
        browser.call("Network.setCacheDisabled", {"cacheDisabled": True})
        browser.call("Fetch.enable", {"patterns": [{"urlPattern": "*three.module.js*", "requestStage": "Request"}]})
        self.open_scene(expect=None)
        browser.pump(1.0)
        held = [e["params"]["requestId"] for e in browser.events if e["method"] == "Fetch.requestPaused"]
        self.assertEqual(len(held), 1, "the library request was not held")
        self.convert_slowly()
        browser.call("Fetch.continueRequest", {"requestId": held[0]})
        browser.pump(2.0)
        self.assertTrue(browser.evaluate(CONVERTING_VISIBLE_JS), "the conversion ended too soon to judge")
        self.assertEqual(self.scene_state(), "off", "the scene was built in the middle of a conversion")
        self.assertEqual(self.frames(), 0)
        self.finish_conversion()
        self.wait_scene("running")
        self.assert_no_console_problems()

    def test_a_lost_graphics_context_leaves_it_still_and_a_restored_one_moves_it(self):
        self.open_scene()
        browser.evaluate("""(() => {
          const canvas = document.getElementById('scene_canvas');
          window.__lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
          window.__lose.loseContext();
        })()""")
        self.wait_scene("still", 10)
        self.assertEqual(self.frames_during(1.0), 0)
        browser.evaluate("window.__lose.restoreContext()")
        self.wait_scene("running", 10)
        self.assertGreaterEqual(self.frames_during(1.0), 10)

    def test_pixel_ratio_is_capped_at_two_and_the_canvas_follows_the_window(self):
        self.open_scene(scale=3)
        size = browser.evaluate("""(() => { const c = document.getElementById('scene_canvas');
          return [c.width, c.height, c.clientWidth, c.clientHeight]; })()""")
        self.assertEqual(size, [size[2] * 2, size[3] * 2, size[2], size[3]], size)
        browser.call("Emulation.setDeviceMetricsOverride", {
            "width": 900, "height": 600, "deviceScaleFactor": 1, "mobile": False,
        })
        browser.wait_for("document.getElementById('scene_canvas').width === 900", 10, "canvas resize")
        self.assertEqual(browser.evaluate("document.getElementById('scene_canvas').height"), 600)

    def test_fewer_pieces_on_a_small_screen(self):
        counts = {}
        for name, width, height in (("large", 1280, 800), ("small", 390, 844)):
            self.open_scene(width=width, height=height)
            frames_before, draws_before = self.frames(), self.draws()
            browser.pump(2.0)
            frames, draws = self.frames() - frames_before, self.draws() - draws_before
            self.assertGreater(frames, 0)
            counts[name] = draws / frames
        self.assertLessEqual(counts["large"], 16, counts)
        self.assertLessEqual(counts["small"], 8, counts)
        self.assertGreater(counts["large"], counts["small"], counts)

    def test_console_is_clean_with_the_background_in_both_schemes_and_a_full_cycle(self):
        for scheme in ("light", "dark"):
            with self.subTest(scheme=scheme):
                self.open_scene(scheme=scheme)
                browser.pump(1.0)
                self.convert(write_fixture("fondo_consola.pdf", pdf_factory.structured_document()))
                browser.pump(1.0)
                self.assert_no_console_problems()

    def test_animation_code_obeys_the_rules_of_the_collection(self):
        source = (PROJECT_DIR / "js" / "animations.js").read_text(encoding="utf-8")
        code = "\n".join(l for l in source.splitlines() if not l.strip().startswith("//"))
        self.assertNotRegex(code, r"(?m)^import\s+(.*\sfrom\s+)?[\"']three", "Three.js must be loaded with import()")
        self.assertIn('import("three")', code)
        self.assertIn("requestAnimationFrame", code)
        self.assertNotIn("setInterval", code)
        self.assertNotIn("Math.random", code)
        self.assertIsNone(re.search(r"[\"'`][^\"'`\n]*[áéíóúñ¿¡][^\"'`\n]*[\"'`]", code), "Spanish text in animations.js")
        for name in ("main.js", "pdf_reader.js", "markdown_converter.js", "texts.js"):
            other = (PROJECT_DIR / "js" / name).read_text(encoding="utf-8")
            body = "\n".join(l for l in other.splitlines() if not l.strip().startswith("//"))
            self.assertNotRegex(body, r"[\"']three[\"']", f"js/{name} knows Three.js")

    # -- criterion 1, measured as D-48 fixes it ------------------------------

    def timed_book_conversion(self, with_background):
        browser.call("Network.setBlockedURLs", {"urls": [] if with_background else ["*three.module.js*"]})
        self.open_scene(expect="running" if with_background else "off")
        browser.evaluate(CONVERSION_TIMER_JS)
        state = self.convert(SAMPLES["C"])
        self.assertTrue(state["result"], state["message"])
        timer = browser.evaluate("window.__timer")
        return timer["end"] - timer["start"]

    def test_the_book_is_not_slower_with_the_background_d48(self):
        if not Path(SAMPLES["C"]).is_file():
            self.skipTest("sample C is not on this computer")
        with_background, without_background = [], []
        for _ in range(BACKGROUND_SERIES_LENGTH):
            # Alternated, with the background first, so any cold start counts against it.
            with_background.append(self.timed_book_conversion(True))
            without_background.append(self.timed_book_conversion(False))
        median_with = statistics.median(with_background)
        print(
            "\nD-48 (ms) with:", [round(t) for t in with_background], "median", round(median_with),
            "| without:", [round(t) for t in without_background], "median", round(statistics.median(without_background)),
            "range", round(min(without_background)), "-", round(max(without_background)),
        )
        # D-48 passes when the median with the background is inside the range
        # without it. Only the upper end can fail "not slower": a median below the
        # fastest conversion without the background is not slower either (reported above).
        self.assertLessEqual(
            median_with, max(without_background),
            "the median with the background is above the slowest conversion without it",
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
