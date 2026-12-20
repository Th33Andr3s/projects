"""A PDF that carries JavaScript must be converted and must run nothing (GHSA-hq66-cqwq-w95j).

Run from the project folder:

    python tests/e2e/test_embedded_javascript.py

It starts ../dev_server.py and Chrome without a window on the ports of
tests/e2e/cdp.py (8138 and 9238) and stops both at the end. Like the other
end-to-end tests it needs internet, because pdf.js is loaded from the CDN (D-10).

The PDF is made up here: nothing in it comes from a real document. The same
script sits in every kind of PDF action. If the page ever ran it, the script
would set a flag, change the title, ask the server for two canary URLs and open
an alert, and each of those is checked. A control test runs the same script on
purpose to prove the checks can see it.

Exit code 0 when everything passes.
"""

import base64
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from cdp import Browser  # noqa: E402

CANARY_FETCH_PATH = "/__canary_fetch"
CANARY_IMAGE_PATH = "/__canary_image"
CONVERSION_TIMEOUT_SECONDS = 120
# The same worker file the page uses (js/pdf_reader.js), set the same way.
WORKER_PATH = "legacy/build/pdf.worker.min.mjs"
EXPECTED_TITLE = "Convertidor de PDF a Markdown"
EXPECTED_MARKDOWN_LINES = [
    "# Documento con scripts de prueba",
    "Este texto ficticio debe convertirse con normalidad.",
]
ALLOWED_HOSTS = {"localhost:8138", "cdn.jsdelivr.net", "cdnjs.cloudflare.com"}
PAYLOAD = (
    "globalThis.__pdf_js_ran = 1; document.title = 'PWNED'; "
    f"fetch('{CANARY_FETCH_PATH}'); new Image().src = '{CANARY_IMAGE_PATH}'; "
    "alert('PWNED_ALERT');"
)

FINISHED_JS = """(() => {
  const q = (id) => document.getElementById(id);
  return !q('screen_result').hidden || (!q('screen_start').hidden && !q('message').hidden);
})()"""

RESULT_JS = """(() => {
  const q = (id) => document.getElementById(id);
  return {
    result: !q('screen_result').hidden,
    text: q('result_text').value,
    message: q('message').hidden ? null : q('message_text').textContent,
  };
})()"""

HOST_STATE_JS = """({
  ran: globalThis.__pdf_js_ran === undefined ? null : globalThis.__pdf_js_ran,
  title: document.title,
})"""

ACTION_KEYS_DOCUMENT = ("WC", "WS", "DS", "WP", "DP")
ACTION_KEYS_FIELD = ("K", "F", "V", "C", "E", "X", "D", "U", "Fo", "Bl")


def pdf_string(value):
    return "(" + value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") + ")"


def build_pdf_with_javascript():
    """One page of plain text plus the same JavaScript action in every place a PDF allows."""
    action = f"<< /S /JavaScript /JS {pdf_string(PAYLOAD)} >>"
    document_actions = " ".join(f"/{key} {action}" for key in ACTION_KEYS_DOCUMENT)
    field_actions = " ".join(f"/{key} {action}" for key in ACTION_KEYS_FIELD)
    content = (
        "BT /F1 22 Tf 72 700 Td (Documento con scripts de prueba) Tj ET\n"
        "BT /F1 12 Tf 72 660 Td (Este texto ficticio debe convertirse con normalidad.) Tj ET"
    )
    objects = {
        1: (f"<< /Type /Catalog /Pages 2 0 R /OpenAction {action} /AA << {document_actions} >> "
            f"/Names << /JavaScript << /Names [(init) {action}] >> >> /AcroForm 7 0 R >>"),
        2: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        3: ("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
            f"/Resources << /Font << /F1 5 0 R >> >> /AA << /O {action} /C {action} >> "
            "/Annots [6 0 R 8 0 R] >>"),
        4: f"<< /Length {len(content)} >>\nstream\n{content}\nendstream",
        5: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        6: ("<< /Type /Annot /Subtype /Widget /FT /Tx /T (campo) /V (x) /Rect [72 600 300 620] "
            f"/F 4 /P 3 0 R /AA << {field_actions} >> >>"),
        7: "<< /Fields [6 0 R] /DA (/F1 0 Tf 0 g) /DR << /Font << /F1 5 0 R >> >> >>",
        8: f"<< /Type /Annot /Subtype /Link /Rect [72 560 300 580] /Border [0 0 0] /A {action} >>",
    }
    output = bytearray(b"%PDF-1.7\n")
    offsets = {}
    for number in sorted(objects):
        offsets[number] = len(output)
        output += f"{number} 0 obj\n{objects[number]}\nendobj\n".encode("latin-1")
    last = max(objects)
    xref_offset = len(output)
    output += f"xref\n0 {last + 1}\n0000000000 65535 f \n".encode()
    for number in range(1, last + 1):
        output += f"{offsets[number]:010d} 00000 n \n".encode()
    output += f"trailer\n<< /Size {last + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode()
    return bytes(output)


browser = None
workdir = None


def setUpModule():
    global browser, workdir
    workdir = tempfile.TemporaryDirectory(prefix="pdf_to_md_js_")
    browser = Browser()


def tearDownModule():
    if browser is not None:
        browser.close()
    if workdir is not None:
        workdir.cleanup()


def dialogs():
    return [e["params"].get("message") for e in browser.events if e["method"] == "Page.javascriptDialogOpening"]


def canary_requests():
    return [r["url"] for r in browser.requests() if "__canary" in r["url"]]


class EmbeddedJavascriptTest(unittest.TestCase):
    def test_the_pdf_really_carries_javascript_that_pdfjs_recognizes(self):
        pdf = build_pdf_with_javascript()
        # Static count: the script is in the places the test says it is.
        self.assertEqual(pdf.count(b"/S /JavaScript"), 1 + len(ACTION_KEYS_DOCUMENT) + 1 + 2 + len(ACTION_KEYS_FIELD) + 1)
        browser.open("/")
        encoded = base64.b64encode(pdf).decode()
        recognized = browser.evaluate("""(async () => {
          const library = await import('pdfjs');
          library.GlobalWorkerOptions.workerSrc = new URL(%s, JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['pdfjs/']).href;
          const bytes = Uint8Array.from(atob(%s), (c) => c.charCodeAt(0));
          const doc = await library.getDocument({ data: bytes, disableFontFace: true }).promise;
          return await doc.hasJSActions();
        })()""" % (json.dumps(WORKER_PATH), json.dumps(encoded)))
        self.assertTrue(recognized, "pdf.js does not see the JavaScript, so the next test would prove nothing")

    def test_control_the_checks_see_the_script_when_it_runs_on_purpose(self):
        browser.open("/")
        browser.evaluate(
            "(() => { const s = document.createElement('script'); s.textContent = "
            + json.dumps(PAYLOAD) + "; document.head.appendChild(s); })()"
        )
        browser.pump(1.5)
        state = browser.evaluate(HOST_STATE_JS)
        self.assertEqual(state, {"ran": 1, "title": "PWNED"})
        self.assertTrue(any(CANARY_FETCH_PATH in url for url in canary_requests()))
        self.assertTrue(any(CANARY_IMAGE_PATH in url for url in canary_requests()))
        self.assertEqual(dialogs(), ["PWNED_ALERT"])

    def test_a_pdf_with_javascript_converts_and_runs_nothing(self):
        path = Path(workdir.name) / "con_scripts.pdf"
        path.write_bytes(build_pdf_with_javascript())
        browser.open("/")
        browser.set_file_from_disk(path)
        browser.pump(0.5)
        browser.wait_for(FINISHED_JS, CONVERSION_TIMEOUT_SECONDS, "conversion of the PDF with scripts")
        browser.pump(2.0)
        shown = browser.evaluate(RESULT_JS)
        self.assertTrue(shown["result"], f"no result, message: {shown['message']}")
        lines = [line for line in shown["text"].splitlines() if line.strip()]
        self.assertEqual(lines, EXPECTED_MARKDOWN_LINES)
        self.assertEqual(browser.evaluate(HOST_STATE_JS), {"ran": None, "title": EXPECTED_TITLE})
        self.assertEqual(canary_requests(), [])
        self.assertEqual(dialogs(), [])
        problems = [p for p in browser.console_problems() if "beforeunload" not in p[1]]
        self.assertEqual(problems, [], "console problems")
        hosts = {r["url"].split("/")[2] for r in browser.requests() if r["url"].startswith("http")}
        self.assertLessEqual(hosts, ALLOWED_HOSTS)
        self.assertEqual([r["url"] for r in browser.requests() if r.get("method") != "GET"], [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
