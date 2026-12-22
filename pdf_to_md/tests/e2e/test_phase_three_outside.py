"""Phase 3, step 3.3 and checklist 2.11: what lives outside the project folder, and the checklist.

Run from the project folder:

    python tests/e2e/test_phase_three_outside.py

The static tests only read files. The portal tests start ../dev_server.py from the
repository root and Chrome without a window, on the ports of tests/e2e/cdp.py
(8138 and 9238), and stop both at the end. The portal tests need internet
because Font Awesome comes from the CDN.

The exact texts are compared with the decisions D-43 to D-47 of
docs/02-decisiones-tecnicas.md and with the markup in docs/03-arquitectura.md (8.6),
so a text that drifts from what the owner approved makes a test fail.
"""

import hashlib
import json
import os
import re
import sys
import unittest
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent.parent
REPO_ROOT = PROJECT_DIR.parent
# The portal lives in the repository root, so the dev server must serve that folder.
os.environ["PDF_TO_MD_PROJECT_DIR"] = str(REPO_ROOT)
sys.path.insert(0, str(Path(__file__).resolve().parent))

from cdp import BASE_URL, Browser  # noqa: E402

DECISIONS = (PROJECT_DIR / "docs" / "02-decisiones-tecnicas.md").read_text(encoding="utf-8")
ARCHITECTURE = (PROJECT_DIR / "docs" / "03-arquitectura.md").read_text(encoding="utf-8")
CLAUDE = (REPO_ROOT / "CLAUDE.md").read_text(encoding="utf-8")
PORTAL = (REPO_ROOT / "index.html").read_text(encoding="utf-8")
GITIGNORE = (REPO_ROOT / ".gitignore").read_text(encoding="utf-8")
README = (PROJECT_DIR / "README.md").read_text(encoding="utf-8")
PROJECT_HTML = (PROJECT_DIR / "index.html").read_text(encoding="utf-8")
CREDITS = (PROJECT_DIR / "CREDITS.md").read_text(encoding="utf-8")

COPYRIGHT_TEXT = "© 2026 Andres Felipe Olaya - Dev Layer"
SNAKE_CASE = re.compile(r"^[a-z0-9]+(_[a-z0-9]+)*$")
PORTAL_CARD_COUNT = 15


def decision_row(identifier):
    match = re.search(rf"(?m)^\| {identifier} \|.*$", DECISIONS)
    assert match, f"{identifier} is not in the decisions"
    return match.group(0)


def quoted_after(row, marker):
    """The text between « and » that follows `marker` in a decision row."""
    start = row.index(marker) + len(marker)
    opening = row.index("«", start)
    closing = row.index("»", opening)
    return row[opening + 1:closing]


class CollectLocalReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []
        self.ids = []
        self.classes = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        for name in ("href", "src"):
            if name in values:
                self.references.append((tag, name, values[name]))
        if "id" in values:
            self.ids.append(values["id"])
        if "class" in values:
            self.classes.extend(values["class"].split())


class TextsOutsideTheProject(unittest.TestCase):
    """Criterion of step 3.3: the texts outside the project are literally D-43 to D-47."""

    def test_claude_table_row_is_d43_literally_and_in_its_place(self):
        description = quoted_after(decision_row("D-43"), "descripción")
        expected = f"| `pdf_to_md` | Convertidor de PDF a Markdown | {description} |"
        lines = CLAUDE.splitlines()
        self.assertEqual(lines.count(expected), 1, "the row of D-43 is not in 2.12, or it is there twice")
        position = lines.index(expected)
        self.assertTrue(lines[position - 1].startswith("| `password_generator` |"))
        self.assertTrue(lines[position + 1].startswith("| `quotes_and_bills` |"))

    def test_claude_tree_line_is_d45_between_its_neighbours(self):
        lines = CLAUDE.splitlines()
        self.assertEqual(lines.count("├── pdf_to_md/"), 1)
        position = lines.index("├── pdf_to_md/")
        self.assertEqual(lines[position - 1], "├── password_generator/")
        self.assertEqual(lines[position + 1], "├── quotes_and_bills/")

    def test_claude_table_has_one_row_per_project_folder_of_the_portal(self):
        rows = re.findall(r"(?m)^\| `([a-z_]+)` \|", CLAUDE)
        self.assertIn("pdf_to_md", rows)
        cards = re.findall(r'class="project_link" href="\./([a-z_]+)/"', PORTAL)
        self.assertEqual(sorted(rows), sorted(cards), "2.12 and the portal list different projects")

    def test_portal_card_is_d44_with_the_markup_of_the_architecture_and_is_last(self):
        row = decision_row("D-44")
        name = quoted_after(row, "nombre")
        description = quoted_after(row, "descripción")
        self.assertEqual(name, "Convertidor de PDF a Markdown")
        block = re.search(r"Marcado exacto de la tarjeta.*?```html\n(.*?)```", ARCHITECTURE, re.S)
        self.assertIsNotNone(block, "the markup of the card is not in the architecture")
        markup = block.group(1).rstrip("\n")
        self.assertIn(markup, PORTAL.replace("\r\n", "\n"), "the card is not the approved markup")
        flat = " ".join(markup.split())
        self.assertIn(name, flat)
        self.assertIn(description, re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", markup)).strip())
        self.assertIn('href="./pdf_to_md/"', markup)
        self.assertIn('class="fa-solid fa-file-pdf"', markup)
        # It is the last card, right after generator_barcodes_qr, and nothing else follows in the list.
        links = re.findall(r'class="project_link" href="\./([a-z_]+)/"', PORTAL)
        self.assertEqual(links[-2:], ["generator_barcodes_qr", "pdf_to_md"])
        after = PORTAL.split('href="./pdf_to_md/"', 1)[1]
        self.assertEqual(after.count("<li"), 0, "a card follows the new one")

    def test_gitignore_ends_with_the_lines_of_d47_and_they_work(self):
        self.assertIn("«# Caché de Python de las pruebas»", decision_row("D-47"))
        self.assertIn("`__pycache__/`", decision_row("D-47"))
        lines = GITIGNORE.splitlines()
        self.assertEqual(lines[-3:], ["", "# Caché de Python de las pruebas", "__pycache__/"])
        self.assertEqual(lines.count("__pycache__/"), 1)

    def test_readme_description_is_d46_and_it_keeps_its_three_parts(self):
        description = quoted_after(decision_row("D-46"), "README.md` del proyecto (solo ese párrafo):")
        blocks = [b for b in README.strip().split("\n\n") if b.strip()]
        self.assertEqual(blocks[0], "# Convertidor de PDF a Markdown")
        self.assertEqual(blocks[1], description)
        self.assertEqual(blocks[2], "## Ejecución local")
        self.assertEqual(blocks[3], "Desde esta carpeta:")
        self.assertEqual(blocks[4].strip(), "python ../dev_server.py")
        self.assertEqual(blocks[5], "Abrir http://localhost:8080 en el navegador.")
        self.assertEqual(len(blocks), 6)
        self.assertEqual(len(re.findall(r"(?m)^#{1,6} ", README)), 2, "the README has more than a title and one section")


class Checklist211Static(unittest.TestCase):
    """The points of 2.11 of ../CLAUDE.md that a file read can settle."""

    def test_structure_of_2_5(self):
        required = [
            "index.html", "README.md", "CONTEXTO.md", "CREDITS.md", "docs/01-plan-de-trabajo.md",
            "docs/02-decisiones-tecnicas.md", "docs/03-arquitectura.md", "tests", "css/styles.css",
            "js/main.js", "js/animations.js", "js/texts.js", "assets/icons/favicon.ico",
            "terms.html", "privacy.html",
        ]
        for name in required:
            self.assertTrue((PROJECT_DIR / name).exists(), name)
        self.assertFalse((PROJECT_DIR / "js" / "config.js").exists(), "config.js is only for Supabase")
        allowed_top = {
            "index.html", "terms.html", "privacy.html", "README.md", "CONTEXTO.md", "CREDITS.md",
            "docs", "tests", "css", "js", "assets",
        }
        found = {p.name for p in PROJECT_DIR.iterdir() if not p.name.startswith(".")}
        self.assertEqual(found - allowed_top, set(), "folders or files outside 2.5")
        self.assertEqual({p.name for p in (PROJECT_DIR / "assets").iterdir()}, {"icons"})
        self.assertEqual({p.name for p in (PROJECT_DIR / "docs").iterdir()}, {
            "01-plan-de-trabajo.md", "02-decisiones-tecnicas.md", "03-arquitectura.md", "pruebas"})  # D-16
        self.assertEqual({p.name for p in (PROJECT_DIR / "js").iterdir()}, {
            "animations.js", "conversion_settings.js", "footnotes.js", "inline_text.js", "main.js",
            "markdown_converter.js", "page_regions.js", "pdf_reader.js", "texts.js"})

    def test_names_are_snake_case(self):
        for folder in ("js", "css", "tests", "tests/e2e"):
            for path in (PROJECT_DIR / folder).iterdir():
                if path.is_file():
                    self.assertRegex(path.stem.split(".")[0], SNAKE_CASE, path.name)
        parser = CollectLocalReferences()
        parser.feed(PROJECT_HTML)
        for identifier in parser.ids:
            self.assertRegex(identifier, SNAKE_CASE, f"id {identifier}")
        for name in parser.classes:
            if name.startswith("fa-"):
                continue  # Font Awesome's own class names
            self.assertRegex(name, SNAKE_CASE, f"class {name}")

    def test_every_local_path_is_relative_with_dot_slash(self):
        parser = CollectLocalReferences()
        parser.feed(PROJECT_HTML)
        for tag, attribute, value in parser.references:
            if value.startswith(("http://", "https://", "#", "data:")):
                continue
            self.assertTrue(value.startswith("./"), f"<{tag} {attribute}={value!r}>")
        css = (PROJECT_DIR / "css" / "styles.css").read_text(encoding="utf-8")
        self.assertNotRegex(css, r"url\(\s*[\"']?/", "an absolute path in the CSS")
        for path in (PROJECT_DIR / "js").glob("*.js"):
            code = path.read_text(encoding="utf-8")
            for target in re.findall(r"""(?:import|from)\s*\(?\s*["']([^"']+)["']""", code):
                self.assertFalse(target.startswith(("../", "/")), f"{path.name} leaves the project: {target}")
                self.assertTrue(target.startswith("./") or target in ("pdfjs", "three"), f"{path.name}: {target}")

    def test_cdn_versions_are_the_ones_of_2_3(self):
        self.assertIn("font-awesome/6.7.2/css/all.min.css", PROJECT_HTML)
        self.assertIn("three@0.170.0/build/three.module.js", PROJECT_HTML)
        self.assertIn("three@0.170.0/examples/jsm/", PROJECT_HTML)
        # 2.3 of ../CLAUDE.md fixes the versions for the whole repository.
        for needle in ("three@0.170.0/build/three.module.js", "font-awesome/6.7.2", "pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs"):
            self.assertIn(needle, CLAUDE, needle)
        self.assertNotIn("lottie", PROJECT_HTML.lower())
        self.assertNotIn("fonts.googleapis", PROJECT_HTML)
        # Every library the page loads has its row in CREDITS.md with its version and license.
        self.assertRegex(CREDITS, r"Three\.js.*\| 0\.170\.0 \|.*\| MIT \|")
        self.assertRegex(CREDITS, r"pdf\.js.*\| 6\.5\.438 \|.*\| Apache 2\.0 \|")
        self.assertRegex(CREDITS, r"Font Awesome Free.*\| 6\.7\.2 \|")

    def test_favicon_is_the_brand_copy_and_is_linked_after_the_description(self):
        original = (REPO_ROOT / "assets" / "favicon.ico").read_bytes()
        copy = (PROJECT_DIR / "assets" / "icons" / "favicon.ico").read_bytes()
        self.assertEqual(hashlib.sha256(original).hexdigest(), hashlib.sha256(copy).hexdigest())
        link = '<link rel="icon" href="./assets/icons/favicon.ico" sizes="any">'
        self.assertIn(link, PROJECT_HTML)
        self.assertLess(PROJECT_HTML.index('name="description"'), PROJECT_HTML.index(link))

    def test_copyright_footer_is_exact_and_at_the_end_of_the_card(self):
        self.assertIn(f'<footer class="copyright">', PROJECT_HTML)
        # CLAUDE.md 2.14 and 2.18: the copyright line, and under it the legal links. The formatter may
        # break the second <p> across lines, so the markup is matched with any white space.
        footer = re.search(
            r'<footer class="copyright">\s*<p>(.*?)</p>\s*<p\s+class="legal_links">(.*?)</p>\s*</footer>',
            PROJECT_HTML, re.S)
        self.assertIsNotNone(footer)
        self.assertEqual(footer.group(1).strip(), COPYRIGHT_TEXT)
        self.assertEqual(
            footer.group(2).strip(),
            '<a href="./terms.html">Términos</a> · <a href="./privacy.html">Privacidad</a>')
        self.assertEqual(PROJECT_HTML.count("copyright"), 1)
        # The footer is the last thing inside the card: only the card's own closing tag follows it.
        tail = PROJECT_HTML[PROJECT_HTML.index("</footer>") + len("</footer>"):]
        self.assertRegex(tail, r"^\s*</section>\s*</main>", "the footer is not at the foot of the card")

    def test_page_basics_and_no_storage_without_prefix(self):
        self.assertIn('<html lang="es">', PROJECT_HTML)
        self.assertIn("<title>", PROJECT_HTML)
        self.assertIn('<main id="main_content"', PROJECT_HTML)
        self.assertEqual(PROJECT_HTML.count("<h1"), 1)
        for path in (PROJECT_DIR / "js").glob("*.js"):
            code = path.read_text(encoding="utf-8")
            for storage in ("localStorage", "sessionStorage", "indexedDB", "document.cookie"):
                self.assertNotIn(storage, code, f"{path.name} uses {storage} (RNF-02)")

    def test_comments_in_the_code_are_in_english_d02(self):
        spanish_words = re.compile(r"\b(el|la|los|las|que|para|una|cuando|porque|pero|con)\b", re.I)
        for path in list((PROJECT_DIR / "js").glob("*.js")):
            for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                stripped = re.sub(r"\"[^\"]*\"", "", line.strip())  # a quoted example may be Spanish
                if stripped.startswith("//") and re.search(r"[áéíóúñ¿¡]", stripped):
                    self.fail(f"{path.name}:{number} comment with Spanish characters: {stripped}")
                if stripped.startswith("//") and len(spanish_words.findall(stripped)) >= 3:
                    self.fail(f"{path.name}:{number} comment that looks Spanish: {stripped}")

    def test_last_update_lines_are_current(self):
        for name in ("CONTEXTO.md", "CREDITS.md", "docs/01-plan-de-trabajo.md", "docs/02-decisiones-tecnicas.md"):
            text = (PROJECT_DIR / name).read_text(encoding="utf-8")
            self.assertRegex(text, r"(?m)^(Última actualización|Última actualización:) ?2026-12-03", name)


class PortalCard(unittest.TestCase):
    """The new card of ../index.html, on the real portal."""

    @classmethod
    def setUpClass(cls):
        cls.browser = Browser()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()

    def open_portal(self, width=1440, height=900, scheme="light"):
        self.browser.open("/", width=width, height=height, scheme=scheme, mobile=width < 600)

    def console_problems(self):
        return [p for p in self.browser.console_problems() if "beforeunload" not in p[1]]

    def test_portal_lists_every_project_and_the_console_is_clean(self):
        for scheme in ("light", "dark"):
            self.open_portal(scheme=scheme)
            self.assertEqual(self.browser.evaluate("document.querySelectorAll('li.project_card').length"), PORTAL_CARD_COUNT)
            self.assertEqual(self.console_problems(), [], scheme)

    def test_new_card_shows_name_description_and_a_real_icon(self):
        self.open_portal()
        facts = self.browser.evaluate("""(() => {
          const link = document.querySelector('a.project_link[href="./pdf_to_md/"]');
          const icon = link.querySelector('i');
          const box = link.getBoundingClientRect();
          return {
            name: link.querySelector('.project_name').textContent.trim(),
            description: link.querySelector('.project_description').textContent.replace(/\\s+/g, ' ').trim(),
            iconContent: getComputedStyle(icon, '::before').content, iconClass: icon.className,
            iconHidden: link.querySelector('.project_icon').getAttribute('aria-hidden'),
            width: box.width, height: box.height, accessible: link.textContent.replace(/\\s+/g, ' ').trim(),
            last: document.querySelector('ul.project_list').lastElementChild.contains(link),
          };
        })()""")
        self.assertEqual(facts["name"], "Convertidor de PDF a Markdown")
        self.assertEqual(facts["description"], quoted_after(decision_row("D-44"), "descripción"))
        self.assertNotIn(facts["iconContent"], ("none", "normal", '""'), "the icon class draws nothing")
        self.assertEqual(facts["iconClass"], "fa-solid fa-file-pdf")
        self.assertEqual(facts["iconHidden"], "true")
        self.assertTrue(facts["last"])
        self.assertGreaterEqual(facts["height"], 44)
        self.assertIn("Convertidor de PDF a Markdown", facts["accessible"])

    def test_icon_class_exists_in_font_awesome_6_7_2(self):
        url = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css"
        with urllib.request.urlopen(url, timeout=30) as response:
            css = response.read().decode("utf-8")
        self.assertIn(".fa-file-pdf", css)

    def test_new_card_has_no_horizontal_overflow_at_the_four_sizes(self):
        for width, height in ((360, 740), (390, 844), (768, 1024), (1440, 900)):
            self.open_portal(width=width, height=height)
            measure = self.browser.evaluate(
                "({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth})")
            self.assertLessEqual(measure["scroll"], measure["client"], (width, measure))

    def test_the_link_opens_the_project_with_the_mouse_and_with_the_keyboard(self):
        self.open_portal()
        # It is the last card: bring it into the window before a real click.
        self.browser.evaluate("document.querySelector('a.project_link[href=\"./pdf_to_md/\"]').scrollIntoView()")
        self.browser.pump(0.3)
        self.browser.click('a.project_link[href="./pdf_to_md/"]')
        self.browser.wait_for("location.pathname === '/pdf_to_md/'", 20, "navigation by click")
        self.browser.wait_for("document.readyState === 'complete'", 20)
        self.assertEqual(self.browser.evaluate("document.title"), "Convertidor de PDF a Markdown")
        self.assertEqual(self.browser.evaluate("document.querySelector('h1').textContent.trim()"), "Convertidor de PDF a Markdown")
        self.open_portal()
        self.browser.evaluate("document.querySelector('a.project_link[href=\"./pdf_to_md/\"]').focus()")
        self.assertEqual(self.browser.evaluate("document.activeElement.getAttribute('href')"), "./pdf_to_md/")
        self.browser.press("Enter")
        self.browser.wait_for("location.pathname === '/pdf_to_md/'", 20, "navigation by keyboard")


if __name__ == "__main__":
    unittest.main(verbosity=2)
