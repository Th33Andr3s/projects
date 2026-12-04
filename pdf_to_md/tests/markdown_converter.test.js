// Tests of the conversion logic with pages written by hand: no PDF and no
// pdf.js involved (architecture, section 8.2).

import { convertPagesToMarkdown } from "../js/markdown_converter.js";
import { assertEqual, test } from "./test_runner.js";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const LEFT_MARGIN = 72;
const BODY_SIZE = 12;
const LEADING = 14.4;
const PARAGRAPH_SPACING = 30;
const FIRST_LINE_Y = 700;
const AVERAGE_CHAR_WIDTH_RATIO = 0.5;

function makeItem(text, y, options = {}) {
  const size = options.size ?? BODY_SIZE;
  return {
    text,
    x: options.x ?? LEFT_MARGIN,
    y,
    width: text.length * size * AVERAGE_CHAR_WIDTH_RATIO,
    fontSize: size,
    fontId: options.font ?? "body_font",
    endsLine: true,
    bold: options.bold ?? false,
    italic: options.italic ?? false,
  };
}

function makePage(pageNumber, items, extras = {}) {
  return {
    pageNumber,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    items,
    images: [],
    shapes: [],
    graphicsFailed: false,
    ...extras,
  };
}

// Consecutive body lines with the normal spacing, starting at `startY`.
function bodyLines(texts, startY = FIRST_LINE_Y, options = {}) {
  return texts.map((text, index) =>
    makeItem(text, startY - index * LEADING, options)
  );
}

// A page of plain paragraphs, so the body size and spacing are well defined.
function bodyPage(pageNumber, texts = ["Plain body text of the page."]) {
  return makePage(pageNumber, bodyLines(texts));
}

const MARKS = {
  image: (caption) => `[Imagen: ${caption}]`,
  imageWithoutCaption: "[Imagen]",
  tableNotRebuilt: "[Tabla: no se pudo reconstruir]",
};

function convert(pages) {
  return convertPagesToMarkdown(pages, MARKS).markdown;
}

test("a larger font becomes a heading and the biggest is level 1", () => {
  const items = [
    makeItem("Main title", 740, { size: 24, font: "title_font" }),
    makeItem("Section title", 690, { size: 16, font: "title_font" }),
    ...bodyLines(["First paragraph line one", "first paragraph line two"], 660),
    makeItem("Another section", 600, { size: 16, font: "title_font" }),
    ...bodyLines(["Second paragraph."], 570),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "# Main title\n\n## Section title\n\n" +
      "First paragraph line one first paragraph line two\n\n" +
      "## Another section\n\nSecond paragraph.\n",
  );
});

test("a heading that wraps onto two lines is one heading", () => {
  const items = [
    makeItem("A very long title that", 740, { size: 20, font: "title_font" }),
    makeItem("wraps onto a second line", 716, { size: 20, font: "title_font" }),
    ...bodyLines([
      "Body text that follows the title and is long enough",
      "to be the main text of the page.",
    ], 660),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "# A very long title that wraps onto a second line\n\n" +
      "Body text that follows the title and is long enough " +
      "to be the main text of the page.\n",
  );
});

test("lines with normal spacing are joined and a bigger gap opens a paragraph", () => {
  const items = [
    ...bodyLines(["one", "two"], 700),
    ...bodyLines(["three", "four"], 700 - LEADING - PARAGRAPH_SPACING),
  ];
  assertEqual(convert([makePage(1, items)]), "one two\n\nthree four\n");
});

test("a first line indented after a closed sentence opens a paragraph", () => {
  const items = [
    makeItem("The first paragraph ends here.", 700),
    makeItem("The second starts indented", 700 - LEADING, {
      x: LEFT_MARGIN + 2 * BODY_SIZE,
    }),
    makeItem("and goes on.", 700 - 2 * LEADING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "The first paragraph ends here.\n\nThe second starts indented and goes on.\n",
  );
});

test("an indented line after an unfinished sentence is not a new paragraph", () => {
  const items = [
    makeItem("A sentence that has not ended", 700),
    makeItem("and continues indented", 700 - LEADING, {
      x: LEFT_MARGIN + 2 * BODY_SIZE,
    }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "A sentence that has not ended and continues indented\n",
  );
});

test("a short last line that closes a sentence ends the paragraph, with no gap", () => {
  const full = "x".repeat(70);
  const items = [
    makeItem(full, 700),
    makeItem("A short last line.", 700 - LEADING),
    makeItem(full, 700 - 2 * LEADING),
    makeItem(full, 700 - 3 * LEADING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `${full} A short last line.

${full} ${full}
`,
  );
});

test("a short line that does not close a sentence does not end the paragraph", () => {
  const full = "x".repeat(70);
  const items = [
    makeItem(full, 700),
    makeItem("A short line without a period", 700 - LEADING),
    makeItem(full, 700 - 2 * LEADING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `${full} A short line without a period ${full}
`,
  );
});

test("a full-width line that closes a sentence does not end the paragraph", () => {
  const closing = `${"x".repeat(68)}.`;
  const items = [
    makeItem(closing, 700),
    makeItem("x".repeat(70), 700 - LEADING),
    makeItem("x".repeat(70), 700 - 2 * LEADING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `${closing} ${"x".repeat(70)} ${"x".repeat(70)}
`,
  );
});

test("bullets, numbers and lettered items become Markdown lists", () => {
  const items = bodyLines([
    "\u{2022} first bullet",
    "- second bullet",
    "\u{2013} third bullet",
  ], 700).concat(bodyLines([
    "1. first step",
    "2) second step",
  ], 700 - 3 * LEADING - PARAGRAPH_SPACING)).concat(bodyLines([
    "a) option a",
    "b) option b",
  ], 700 - 5 * LEADING - 2 * PARAGRAPH_SPACING));
  assertEqual(
    convert([makePage(1, items)]),
    "- first bullet\n- second bullet\n- third bullet\n\n" +
      "1. first step\n2. second step\n\n- a) option a\n- b) option b\n",
  );
});

test("the private-use bullet of symbol fonts is a bullet", () => {
  const items = bodyLines(["\u{F0B7} symbol bullet", "\u{F0B7} another"]);
  assertEqual(convert([makePage(1, items)]), "- symbol bullet\n- another\n");
});

test("a list item that wraps keeps its continuation, and a gap ends the list", () => {
  const items = [
    ...bodyLines(["- first item that is long", "and continues here"], 700),
    makeItem("- second item", 700 - 2 * LEADING),
    makeItem("Normal paragraph after the list.", 700 - 3 * LEADING - 20),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "- first item that is long and continues here\n- second item\n\n" +
      "Normal paragraph after the list.\n",
  );
});

test('E-005: a lowercase abbreviation such as "p. cm." is not a list item', () => {
  const longLine = "word ".repeat(16).trim();
  const items = bodyLines([
    longLine,
    "Levy, Pierre.",
    "p. cm. Traduccion de otra obra.",
  ]);
  assertEqual(
    convert([makePage(1, items)]),
    `${longLine} Levy, Pierre.\n\np. cm. Traduccion de otra obra.\n`,
  );
});

test("E-005: a dash that starts a wrapped line is not a bullet", () => {
  const longLine = "word ".repeat(16).trim();
  const items = bodyLines([longLine, "- because it goes on", longLine]);
  assertEqual(
    convert([makePage(1, items)]),
    `${longLine} - because it goes on ${longLine}\n`,
  );
});

test("E-006: a lettered list with lowercase items stays a list", () => {
  const longLine = "word ".repeat(16).trim() + " end.";
  const listTop = FIRST_LINE_Y - PARAGRAPH_SPACING;
  const items = [
    ...bodyLines([longLine]),
    ...bodyLines([
      "a. una primera opcion corta",
      "b. otra segunda opcion corta",
      "c. la tercera opcion corta",
    ], listTop),
    ...bodyLines([longLine], listTop - 3 * LEADING - PARAGRAPH_SPACING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    [
      longLine,
      "",
      "- a. una primera opcion corta",
      "- b. otra segunda opcion corta",
      "- c. la tercera opcion corta",
      "",
      longLine,
      "",
    ].join("\n"),
  );
});

test("E-007: a lettered list whose items are one short word with a period stays a list", () => {
  const longLine = "word ".repeat(16).trim() + " end.";
  const listTop = FIRST_LINE_Y - PARAGRAPH_SPACING;
  const items = [
    ...bodyLines([longLine]),
    ...bodyLines(["a. si.", "b. no.", "c. ok."], listTop),
    ...bodyLines([longLine], listTop - 3 * LEADING - PARAGRAPH_SPACING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    [longLine, "", "- a. si.", "- b. no.", "- c. ok.", "", longLine, ""]
      .join("\n"),
  );
});

test("E-007: two lines that start with letters that do not follow each other are still abbreviations", () => {
  const longLine = "word ".repeat(16).trim() + " end.";
  const listTop = FIRST_LINE_Y - PARAGRAPH_SPACING;
  const items = [
    ...bodyLines([longLine]),
    ...bodyLines(["s. f. Edicion revisada.", "p. ej. Una obra."], listTop),
    ...bodyLines([longLine], listTop - 2 * LEADING - PARAGRAPH_SPACING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    [
      longLine,
      "",
      "s. f. Edicion revisada.",
      "",
      "p. ej. Una obra.",
      "",
      longLine,
      "",
    ].join("\n"),
  );
});

test("a capital letter and a period inside a paragraph is not a list", () => {
  const items = bodyLines(["the report was signed by", "J. Smith in March."]);
  assertEqual(
    convert([makePage(1, items)]),
    "the report was signed by J. Smith in March.\n",
  );
});

test("a number alone in the page footer is removed, the same number in the body is kept", () => {
  const pages = [
    makePage(1, [...bodyLines(["Before", "42"]), makeItem("1", 40)]),
    makePage(2, [...bodyLines(["Other text"]), makeItem("2", 40)]),
  ];
  assertEqual(convert(pages), "Before 42\n\nOther text\n");
});

test("number formats such as '- 3 -' and '3 / 10' count as page numbers", () => {
  const pages = [
    makePage(1, [...bodyLines(["Text one."]), makeItem("- 1 -", 40)]),
    makePage(2, [...bodyLines(["Text two."]), makeItem("2 / 10", 40)]),
  ];
  assertEqual(convert(pages), "Text one.\n\nText two.\n");
});

test("a header and a footer repeated on every page are removed, ignoring digits", () => {
  const pages = [1, 2, 3].map((number) =>
    makePage(number, [
      makeItem("Annual report", 760),
      ...bodyLines([`Unique text of page ${number}.`]),
      makeItem(`Page ${number} of 3`, 40),
    ])
  );
  assertEqual(
    convert(pages),
    "Unique text of page 1.\n\nUnique text of page 2.\n\nUnique text of page 3.\n",
  );
});

test("a line in the top band that appears on one page only is kept", () => {
  const pages = [
    makePage(1, [makeItem("The only title", 760), ...bodyLines(["Body."])]),
    makePage(2, [...bodyLines(["More body."])]),
  ];
  assertEqual(convert(pages), "The only title\n\nBody.\n\nMore body.\n");
});

test("a repeated line in the middle of the page is not a header", () => {
  const pages = [1, 2, 3].map((number) =>
    makePage(number, bodyLines(["Repeated line", `Own text ${number}.`]))
  );
  assertEqual(
    convert(pages),
    "Repeated line Own text 1.\n\nRepeated line Own text 2.\n\nRepeated line Own text 3.\n",
  );
});

test("a paragraph cut by a page break is joined when the next page starts in lowercase", () => {
  const pages = [
    bodyPage(1, ["The paragraph that is cut at the end of the"]),
    bodyPage(2, ["next page and goes on."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph that is cut at the end of the next page and goes on.\n",
  );
});

test("a URL cut after a dot by a page break is joined whole (E-008)", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site."]),
    bodyPage(2, ["org/one/two/final.html"]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org/one/two/final.html\n",
  );
});

test("a URL cut after a slash by a page break is joined even if the next page starts in uppercase (E-008)", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site.org/"]),
    bodyPage(2, ["Final/page.html"]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org/Final/page.html\n",
  );
});

test("a complete URL ending in a slash at the end of a page does not take the next entry (E-009)", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site.org/article/"]),
    bodyPage(2, ["Another independent reference that starts in uppercase."]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org/article/\n\n" +
      "Another independent reference that starts in uppercase.\n",
  );
});

test("a URL cut after a slash by a page break goes on with a single uppercase word (E-010)", () => {
  const pages = [
    bodyPage(1, ["Source: https://en.example-site.org/wiki/"]),
    bodyPage(2, ["Japan"]),
  ];
  assertEqual(
    convert(pages),
    "Source: https://en.example-site.org/wiki/Japan\n",
  );
});

test("a complete URL at the end of a page does not take an entry whose first word has a slash (E-011)", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site.org/article/"]),
    bodyPage(2, ["I/O Systems Inc. (2019). A long title that goes on."]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org/article/\n\n" +
      "I/O Systems Inc. (2019). A long title that goes on.\n",
  );
});

test("a complete URL at the end of a page does not take a corporate author entry with an ampersand (E-012)", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site.org/article/"]),
    bodyPage(2, ["AT&T. (2019). A long title that goes on."]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org/article/\n\n" +
      "AT&T. (2019). A long title that goes on.\n",
  );
});

test("a URL cut after a dot inside a hanging-indent entry goes on in the same paragraph (E-008)", () => {
  const hangingIndent = 36;
  const items = [
    ...bodyLines(["Reference list with entries that have a hanging indent."]),
    makeItem(
      "Smith, J. (2020). Title. Retrieved from https://www.example-site.",
      660,
    ),
    makeItem("org/one/two/final.html", 660 - LEADING, {
      x: LEFT_MARGIN + hangingIndent,
    }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Reference list with entries that have a hanging indent.\n\n" +
      "Smith, J. (2020). Title. Retrieved from https://www.example-site.org/one/two/final.html\n",
  );
});

test("a URL that ends with a dot is not joined to an uppercase line on the next page", () => {
  const pages = [
    bodyPage(1, ["Reference: https://www.example-site.org."]),
    bodyPage(2, ["New paragraph on the next page."]),
  ];
  assertEqual(
    convert(pages),
    "Reference: https://www.example-site.org.\n\nNew paragraph on the next page.\n",
  );
});

test("pages are not joined when the first one closes its sentence", () => {
  const pages = [
    bodyPage(1, ["The paragraph ends here."]),
    bodyPage(2, ["next page starts in lowercase."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph ends here.\n\nnext page starts in lowercase.\n",
  );
});

test("pages are not joined when the next one starts in uppercase", () => {
  const pages = [
    bodyPage(1, ["The paragraph that is cut at the end of the"]),
    bodyPage(2, ["New paragraph on the next page."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph that is cut at the end of the\n\nNew paragraph on the next page.\n",
  );
});

test("pages are not joined across a page without text", () => {
  const pages = [
    bodyPage(1, ["The paragraph that is cut at the end of the"]),
    makePage(2, []),
    bodyPage(3, ["third page text."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph that is cut at the end of the\n\nthird page text.\n",
  );
});

test("small text such as a footnote is never the paragraph that continues", () => {
  const pages = [
    makePage(1, [
      ...bodyLines(["Body line of the page."]),
      makeItem("a footnote that is cut at the", 120, { size: 9 }),
    ]),
    bodyPage(2, ["next page body text."]),
  ];
  assertEqual(
    convert(pages),
    "Body line of the page.\n\na footnote that is cut at the\n\nnext page body text.\n",
  );
});

test("a paragraph cut by a page break goes on above the footnotes of the first page", () => {
  const pages = [
    makePage(1, [
      ...bodyLines(["The paragraph that is cut at the end of the"]),
      makeItem("1 A footnote of the first page.", 120, { size: 9 }),
    ]),
    bodyPage(2, ["next page and it ends here."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph that is cut at the end of the next page and it ends here.\n\n" +
      "1 A footnote of the first page.\n",
  );
});

test("a heading between the unfinished paragraph and the next page stops the join", () => {
  const pages = [
    makePage(1, [
      ...bodyLines(["The paragraph that is cut at the end of the"]),
      makeItem("A heading", 600, { size: 20, font: "title_font" }),
    ]),
    bodyPage(2, ["next page text in lowercase."]),
  ];
  assertEqual(
    convert(pages),
    "The paragraph that is cut at the end of the\n\n# A heading\n\nnext page text in lowercase.\n",
  );
});

test("a short isolated line in another font of body size is a heading", () => {
  const items = [
    ...bodyLines(["Some opening paragraph of the document."], 700),
    makeItem("Methods", 700 - LEADING - 30, { font: "bold_font" }),
    ...bodyLines([
      "Paragraph under the heading with enough body text to be the main font of the document.",
    ], 700 - 2 * LEADING - 30),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Some opening paragraph of the document.\n\n# Methods\n\n" +
      "Paragraph under the heading with enough body text to be the main font of the document.\n",
  );
});

test("a line in another font is not a heading when it ends like a sentence", () => {
  const items = [
    ...bodyLines(["Opening paragraph with enough text to be the body."], 700),
    makeItem("A bold sentence.", 700 - LEADING - 30, { font: "bold_font" }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Opening paragraph with enough text to be the body.\n\nA bold sentence.\n",
  );
});

test("a line in another font is not a heading when it is not isolated", () => {
  const items = [
    ...bodyLines(["Opening paragraph with enough text to be the body."], 700),
    makeItem("Bold lead", 700 - LEADING, { font: "bold_font" }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Opening paragraph with enough text to be the body. Bold lead\n",
  );
});

test("smaller text in another font, such as a caption, is not a heading", () => {
  const items = [
    ...bodyLines(["Opening paragraph with enough text to be the body."], 700),
    makeItem("Figure 1", 700 - LEADING - 30, { font: "italic_font", size: 9 }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Opening paragraph with enough text to be the body.\n\nFigure 1\n",
  );
});

test("headings of font and of size get different levels, font ones the lowest", () => {
  const items = [
    makeItem("Big title", 740, { size: 20, font: "title_font" }),
    ...bodyLines(["Opening paragraph with enough text to be the body."], 700),
    makeItem("Bold heading", 700 - LEADING - 30, { font: "bold_font" }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "# Big title\n\nOpening paragraph with enough text to be the body.\n\n## Bold heading\n",
  );
});

test("a line that only starts in another font is not a heading", () => {
  const items = [
    ...bodyLines(["Opening paragraph with enough text to be the body."], 700),
    {
      ...makeItem("An italic title of a reference:", 700 - LEADING - 30, {
        font: "italic_font",
      }),
      width: 150,
    },
    {
      ...makeItem(" and the rest in the body font", 700 - LEADING - 30),
      x: LEFT_MARGIN + 150,
      width: 150,
    },
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Opening paragraph with enough text to be the body.\n\n" +
      "An italic title of a reference: and the rest in the body font\n",
  );
});

test("headings that differ only by font are ranked by size and then by first appearance", () => {
  const body = [
    "Body text long enough to be the main text of the page, line one",
    "and the second line of the same paragraph that keeps going.",
  ];
  const items = [
    makeItem("Sub heading", 740, { font: "italic_font", size: 12.5 }),
    ...bodyLines(body, 700),
    makeItem("Main heading", 640, { font: "bold_font", size: 13.5 }),
    ...bodyLines(body, 600),
    makeItem("Other heading", 540, { font: "bold_italic_font", size: 12.5 }),
    ...bodyLines(body, 500),
    makeItem("Sub heading again", 440, { font: "italic_font", size: 12.5 }),
  ];
  const markdown = convert([makePage(1, items)]);
  const levels = markdown.split("\n\n").filter((block) => /^#/.test(block))
    .map((block) => block.split(" ")[0]);
  assertEqual(levels.join(","), "##,#,###,##");
});

test("items with a gap are separated by a space and items without it are not", () => {
  const items = [
    { ...makeItem("Hel", 700), width: 18 },
    { ...makeItem("lo", 700), x: LEFT_MARGIN + 18, width: 12 },
    { ...makeItem("world", 700), x: LEFT_MARGIN + 30 + 6, width: 30 },
  ];
  assertEqual(convert([makePage(1, items)]), "Hello world\n");
});

test("a raised superscript stays on the line of its word", () => {
  const items = [
    { ...makeItem("It warmed", 700), width: 54 },
    {
      ...makeItem("1", 700 + 4),
      size: 7,
      fontSize: 7,
      x: LEFT_MARGIN + 54,
      width: 3.5,
    },
    { ...makeItem(" up.", 700), x: LEFT_MARGIN + 57.5, width: 24 },
  ];
  assertEqual(convert([makePage(1, items)]), "It warmed1 up.\n");
});

test("whitespace-only items and extra spaces collapse", () => {
  const items = [
    makeItem("  spaced   out  ", 700),
    { ...makeItem("   ", 700), x: 400 },
    makeItem("\u{A0}text\u{A0}here", 700 - LEADING),
  ];
  assertEqual(convert([makePage(1, items)]), "spaced out text here\n");
});

test("text that would become Markdown by accident is escaped", () => {
  assertEqual(
    convert([bodyPage(1, ["#hashtag stays text"])]),
    "#hashtag stays text\n",
  );
  assertEqual(
    convert([bodyPage(1, ["# not a heading"])]),
    "\\# not a heading\n",
  );
  assertEqual(convert([bodyPage(1, ["> not a quote"])]), "\\> not a quote\n");
  assertEqual(convert([bodyPage(1, ["* not a list"])]), "\\* not a list\n");
});

test("a page without text is counted and the others still convert", () => {
  const result = convertPagesToMarkdown([
    bodyPage(1, ["Text."]),
    makePage(2, []),
    makePage(3, [makeItem("   ", 700)]),
  ]);
  assertEqual(result.markdown, "Text.\n");
  assertEqual(result.totalPages, 3);
  assertEqual(result.pagesWithoutText, 2);
});

test("a document without any text gives an empty result and counts every page", () => {
  const result = convertPagesToMarkdown([makePage(1, []), makePage(2, [])]);
  assertEqual(result.markdown, "");
  assertEqual(result.pagesWithoutText, 2);
  assertEqual(convertPagesToMarkdown([]).markdown, "");
});

test("a document with only page numbers gives an empty result", () => {
  const pages = [1, 2].map((number) =>
    makePage(number, [makeItem(String(number), 40)])
  );
  assertEqual(convert(pages), "");
});

const HANGING_INDENT = 18;

function bodyWithIntro() {
  return bodyLines(["An introduction that closes its sentence."], 700);
}

test("indented items that leave no bullet text become a list", () => {
  const items = [
    ...bodyWithIntro(),
    makeItem("First item", 650, { x: LEFT_MARGIN + HANGING_INDENT }),
    makeItem("Second item", 630, { x: LEFT_MARGIN + HANGING_INDENT }),
    makeItem("Third item", 610, { x: LEFT_MARGIN + HANGING_INDENT }),
    ...bodyLines(["A closing paragraph after the list."], 560),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "An introduction that closes its sentence.\n\n" +
      "- First item\n- Second item\n- Third item\n\n" +
      "A closing paragraph after the list.\n",
  );
});

test("a single indented paragraph is not a list", () => {
  const items = [
    ...bodyWithIntro(),
    makeItem("A lone quote", 650, { x: LEFT_MARGIN + HANGING_INDENT }),
    ...bodyLines(["A closing paragraph after it."], 600),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "An introduction that closes its sentence.\n\nA lone quote\n\n" +
      "A closing paragraph after it.\n",
  );
});

test("an empty text chunk before an indented line marks a drawn bullet", () => {
  const indented = LEFT_MARGIN + HANGING_INDENT;
  const itemOne = [
    makeItem("", 650, { x: indented }),
    makeItem("First item that wraps", 650, { x: indented }),
    makeItem("onto a second full line.", 636, { x: indented }),
  ];
  const itemTwo = [
    makeItem("", 620, { x: indented }),
    makeItem("Second item", 620, { x: indented }),
  ];
  assertEqual(
    convert([makePage(1, [...bodyWithIntro(), ...itemOne, ...itemTwo])]),
    "An introduction that closes its sentence.\n\n" +
      "- First item that wraps onto a second full line.\n- Second item\n",
  );
});

test("an empty chunk before a first-line indent does not make a list", () => {
  const indented = LEFT_MARGIN + HANGING_INDENT;
  const items = [
    ...bodyWithIntro(),
    makeItem("", 650, { x: indented }),
    makeItem("A paragraph whose first line is indented", 650, { x: indented }),
    makeItem("and whose second line is back at the margin.", 636),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "An introduction that closes its sentence.\n\n" +
      "A paragraph whose first line is indented " +
      "and whose second line is back at the margin.\n",
  );
});

test("centered lines far from the margin are not list items", () => {
  const items = [
    ...bodyWithIntro(),
    makeItem("", 650, { x: LEFT_MARGIN + 120 }),
    makeItem("Centered line one", 650, { x: LEFT_MARGIN + 120 }),
    makeItem("", 630, { x: LEFT_MARGIN + 120 }),
    makeItem("Centered line two", 630, { x: LEFT_MARGIN + 120 }),
  ];
  assertEqual(
    convert([makePage(1, items)]).includes("- "),
    false,
  );
});

test("an item cut by a page break goes on at the top of the next page", () => {
  const indented = LEFT_MARGIN + HANGING_INDENT;
  const first = [
    ...bodyWithIntro(),
    makeItem("", 650, { x: indented }),
    makeItem("An item that is cut by the end of the page and", 650, {
      x: indented,
    }),
  ];
  const second = [
    makeItem("", 700, { x: indented }),
    makeItem("goes on at the top of the next page.", 700, { x: indented }),
    makeItem("", 680, { x: indented }),
    makeItem("The next item.", 680, { x: indented }),
    ...bodyLines(["A closing paragraph of the page."], 600),
  ];
  assertEqual(
    convert([makePage(1, first), makePage(2, second)]),
    "An introduction that closes its sentence.\n\n" +
      "- An item that is cut by the end of the page and goes on at the top " +
      "of the next page.\n- The next item.\n\n" +
      "A closing paragraph of the page.\n",
  );
});

test("a font change at the start of a wrapped line does not open an item", () => {
  const indented = LEFT_MARGIN + HANGING_INDENT;
  const full = "An item whose first line is long enough to reach the edge of";
  const items = [
    ...bodyLines([
      "A body line that reaches the right edge of the text area of the page.",
      "A second body line that reaches the right edge of the text area ok.",
    ], 700),
    makeItem("", 650, { x: indented }),
    makeItem(full, 650, { x: indented }),
    makeItem("", 636, { x: indented, font: "italic_font" }),
    makeItem("the line, in italics here.", 636, {
      x: indented,
      font: "italic_font",
    }),
  ];
  assertEqual(
    convert([makePage(1, items)]).includes(`- ${full} the line`),
    true,
  );
});

// ---------------------------------------------------------------------------
// Phase 2: structure of the document (RF-10 to RF-15)
// ---------------------------------------------------------------------------

const BODY_WIDTH_PER_CHAR = BODY_SIZE * AVERAGE_CHAR_WIDTH_RATIO;
const NOTE_SIZE = 7;
const CALL_SIZE = 8;

function bodyParagraph(startY = FIRST_LINE_Y) {
  return bodyLines([
    "A paragraph of body text that gives the page its normal size.",
    "A second line of the paragraph, so the spacing is well defined.",
  ], startY);
}

test("bold and italic text is marked, but not in the body font or in a heading", () => {
  const lead = "Some ";
  const items = [
    makeItem(lead, FIRST_LINE_Y),
    makeItem("bold", FIRST_LINE_Y, {
      x: LEFT_MARGIN + lead.length * BODY_WIDTH_PER_CHAR,
      font: "bold_font",
      bold: true,
    }),
    makeItem(" text.", FIRST_LINE_Y, {
      x: LEFT_MARGIN + (lead.length + 4) * BODY_WIDTH_PER_CHAR,
    }),
    ...bodyLines(["Another line of plain text for the paragraph."], 685.6),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Some **bold** text. Another line of plain text for the paragraph.\n",
  );
});

test("a body font that is bold itself is not marked all over", () => {
  const items = [
    makeItem("The whole book is set in a bold font.", FIRST_LINE_Y, {
      bold: true,
    }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "The whole book is set in a bold font.\n",
  );
});

test("a word cut with a hyphen is joined when the word is in the document", () => {
  const items = [
    ...bodyLines(["The inteligen-", "cia of the group."]),
    ...bodyLines(["Another line says inteligencia in full."], 600),
  ];
  assertEqual(
    convert([makePage(1, items)]).startsWith("The inteligencia of the group."),
    true,
  );
});

test("a hyphen is kept when the joined word is not in the document", () => {
  const items = bodyLines(["The espacio-", "tiempo of the group."]);
  assertEqual(
    convert([makePage(1, items)]),
    "The espacio-tiempo of the group.\n",
  );
});

function callItem(x, y) {
  return {
    text: "1",
    x,
    y,
    width: 4,
    fontSize: CALL_SIZE,
    fontId: "body_font",
    endsLine: false,
    bold: false,
    italic: false,
  };
}

function pageWithNote(callY, noteText = "1 The source of the claim.") {
  const lead = "A claim with a call";
  return makePage(1, [
    makeItem(lead, FIRST_LINE_Y),
    callItem(LEFT_MARGIN + lead.length * BODY_WIDTH_PER_CHAR, callY),
    makeItem(" in it.", FIRST_LINE_Y, {
      x: LEFT_MARGIN + lead.length * BODY_WIDTH_PER_CHAR + 6,
    }),
    ...bodyLines(["Another line of plain text for the paragraph."], 685.6),
    makeItem(noteText, 100, { size: NOTE_SIZE }),
  ]);
}

test("a footnote call and its note become a reference and a definition", () => {
  assertEqual(
    convert([pageWithNote(FIRST_LINE_Y + 3)]),
    "A claim with a call[^1] in it. Another line of plain text for the " +
      "paragraph.\n\n[^1]: The source of the claim.\n",
  );
});

test("a call between two lines still belongs to the line below it", () => {
  // Raised enough to sit on a baseline of its own, between the two lines.
  const markdown = convert([pageWithNote(FIRST_LINE_Y + 5)]);
  assertEqual(markdown.includes("call[^1] in it."), true);
});

test("a call with no note is left as plain digits and the text is kept", () => {
  const markdown = convert([pageWithNote(FIRST_LINE_Y + 3, "Not a note.")]);
  assertEqual(markdown.includes("[^"), false);
  assertEqual(markdown.includes("call1 in it."), true);
  assertEqual(markdown.includes("Not a note."), true);
});

test("notes are numbered one after the other across pages", () => {
  const second = pageWithNote(FIRST_LINE_Y + 3);
  second.pageNumber = 2;
  const markdown = convert([pageWithNote(FIRST_LINE_Y + 3), second]);
  assertEqual(markdown.includes("call[^1] in it."), true);
  assertEqual(markdown.includes("call[^2] in it."), true);
  assertEqual(markdown.includes("[^2]: The source of the claim."), true);
});

test("index lines lose their dots and become list items with the page number", () => {
  const items = [
    makeItem("Contents", 740, { size: 24, font: "title_font" }),
    makeItem("Introduction .......... 3", 690),
    makeItem("The first chapter .......... 12", 675.6),
    ...bodyLines(
      ["A paragraph of body text that gives the page its size."],
      600,
    ),
  ];
  const markdown = convert([makePage(1, items)]);
  assertEqual(
    markdown.includes("- Introduction 3\n- The first chapter 12"),
    true,
  );
  assertEqual(markdown.includes("...."), false);
});

function tableShapes() {
  return [
    { x: 72, y: 500, width: 300, height: 0.5 },
    { x: 72, y: 480, width: 300, height: 0.5 },
    { x: 72, y: 460, width: 300, height: 0.5 },
    { x: 72, y: 460, width: 0.5, height: 40 },
    { x: 222, y: 460, width: 0.5, height: 40 },
    { x: 372, y: 460, width: 0.5, height: 40 },
  ];
}

function tablePage(extraItems = []) {
  return makePage(1, [
    ...bodyParagraph(),
    makeItem("Name", 485, { x: 80 }),
    makeItem("Age", 485, { x: 230 }),
    makeItem("Ann", 465, { x: 80 }),
    makeItem("30", 465, { x: 230 }),
    ...extraItems,
  ], { shapes: tableShapes() });
}

test("a table is written as a Markdown table between the paragraphs", () => {
  assertEqual(
    convert([tablePage()]),
    "A paragraph of body text that gives the page its normal size. " +
      "A second line of the paragraph, so the spacing is well defined.\n\n" +
      "| Name | Age |\n| --- | --- |\n| Ann | 30 |\n",
  );
});

test("the text of a table is not repeated as paragraphs", () => {
  const markdown = convert([tablePage()]);
  assertEqual(markdown.split("Ann").length - 1, 1);
});

test("an image with its caption becomes a mark with the caption", () => {
  const page = makePage(1, [
    ...bodyParagraph(),
    makeItem("Figura 1. Mapa de la ciudad", 330),
  ], { images: [{ x: LEFT_MARGIN, y: 350, width: 200, height: 150 }] });
  assertEqual(
    convert([page]).endsWith("\n\n[Imagen: Figura 1. Mapa de la ciudad]\n"),
    true,
  );
});

test("a closing bracket inside a caption is escaped so the mark stays closed (O-5)", () => {
  const page = makePage(1, [
    ...bodyParagraph(),
    makeItem("Figura 2. Nodos [A] y [B] unidos", 330),
  ], { images: [{ x: LEFT_MARGIN, y: 350, width: 200, height: 150 }] });
  assertEqual(
    convert([page]).endsWith(
      "\n\n[Imagen: Figura 2. Nodos [A\\] y [B\\] unidos]\n",
    ),
    true,
  );
});

test("an image with no caption becomes the plain mark", () => {
  const page = makePage(1, bodyParagraph(), {
    images: [{ x: LEFT_MARGIN, y: 300, width: 200, height: 150 }],
  });
  assertEqual(convert([page]).endsWith("\n\n[Imagen]\n"), true);
});

test("a PDF with images and no text at all still converts to nothing", () => {
  const page = makePage(1, [], {
    images: [{ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT }],
  });
  const result = convertPagesToMarkdown([page], MARKS);
  assertEqual(result.markdown, "");
  assertEqual(result.pagesWithoutText, 1);
});

test("the pages whose graphics could not be read are counted", () => {
  const result = convertPagesToMarkdown([
    makePage(1, bodyParagraph(), { graphicsFailed: true }),
    makePage(2, bodyParagraph()),
    makePage(3, bodyParagraph(), { graphicsFailed: true }),
  ], MARKS);
  assertEqual(result.pagesWithoutGraphics, 2);
  assertEqual(result.pagesWithoutText, 0);
});

test("pages with no graphics fields still convert (text only)", () => {
  const page = { pageNumber: 1, width: PAGE_WIDTH, height: PAGE_HEIGHT };
  page.items = bodyParagraph();
  const result = convertPagesToMarkdown([page], MARKS);
  assertEqual(result.markdown.startsWith("A paragraph of body text"), true);
  assertEqual(result.pagesWithoutGraphics, 0);
});

// A line of `text` centered on the page, as a title page does.
function centeredItem(text, y, options = {}) {
  const size = options.size ?? BODY_SIZE;
  const width = text.length * size * AVERAGE_CHAR_WIDTH_RATIO;
  return makeItem(text, y, { ...options, x: (PAGE_WIDTH - width) / 2 });
}

test("a centered first heading with the style of the sections is the title, above them (E-003)", () => {
  const items = [
    centeredItem("DOCUMENT TITLE", 740, { font: "bold_font" }),
    makeItem("A. Research title", 700, { font: "bold_font" }),
    centeredItem("Analysis of the picking process in a large center", 678, {
      font: "bold_font",
      size: 14,
    }),
    ...bodyLines(
      ["Body line one of the section", "line two of the section."],
      640,
    ),
    makeItem("B. Description", 580, { font: "bold_font" }),
    ...bodyLines(["Body line one of the next section."], 550),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "# DOCUMENT TITLE\n\n## A. Research title\n\n" +
      "### Analysis of the picking process in a large center\n\n" +
      "Body line one of the section line two of the section.\n\n" +
      "## B. Description\n\nBody line one of the next section.\n",
  );
});

test("a first heading that is not centered is not a title (E-003)", () => {
  const items = [
    makeItem("A. First section", 740, { font: "bold_font" }),
    ...bodyLines(["Body line one of the section."], 700),
    makeItem("B. Second section", 640, { font: "bold_font" }),
    ...bodyLines(["Body line one of the next section."], 600),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "# A. First section\n\nBody line one of the section.\n\n" +
      "# B. Second section\n\nBody line one of the next section.\n",
  );
});

test("a larger heading under a heading with no section label stays above it (E-003)", () => {
  const items = [
    makeItem("Chapter one", 740, { font: "bold_font" }),
    makeItem("The long title of the chapter", 710, {
      font: "bold_font",
      size: 14,
    }),
    ...bodyLines(["Body line one of the chapter."], 670),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "## Chapter one\n\n# The long title of the chapter\n\n" +
      "Body line one of the chapter.\n",
  );
});

test("short centered lines are paragraphs of their own, and so is the line after them (E-004)", () => {
  const wide = "w".repeat(74);
  const items = [
    centeredItem("Program of Industrial Engineering", 700),
    centeredItem("Initial proposal for a degree project", 686),
    makeItem(wide, 672, { x: (PAGE_WIDTH - wide.length * 6) / 2 }),
    ...bodyLines(["Body line one of the", "text goes on."], 600),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "Program of Industrial Engineering\n\n" +
      "Initial proposal for a degree project\n\n" + `${wide}\n\n` +
      "Body line one of the text goes on.\n",
  );
});

test("left-aligned short lines and full-width lines are still one paragraph (E-004)", () => {
  const full = "f".repeat(78);
  const items = [
    ...bodyLines(["Short line one", "short line two"], 700),
    ...bodyLines([full, full, "and the end"], 640),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `Short line one short line two\n\n${full} ${full} and the end\n`,
  );
});

test("an indented first line that happens to end symmetric to its start is not centered (E-004)", () => {
  const indent = 3 * BODY_SIZE;
  const first = "f".repeat(66);
  const items = [
    makeItem(first, 700, { x: LEFT_MARGIN + indent }),
    makeItem("and the paragraph goes on", 700 - LEADING),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `${first} and the paragraph goes on\n`,
  );
});

test("a centered first heading that is bigger than the body keeps the level of its size (E-003)", () => {
  const items = [
    centeredItem("Small centered title", 740, { size: 14, font: "title_font" }),
    ...bodyLines(["Body line one of the section."], 700),
    makeItem("Bigger section", 640, { size: 16, font: "title_font" }),
    ...bodyLines(["Body line one of the next section."], 600),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    "## Small centered title\n\nBody line one of the section.\n\n" +
      "# Bigger section\n\nBody line one of the next section.\n",
  );
});

test("a line that goes on from a full line is not a centered line even if it sits at the middle (E-004)", () => {
  const full = "f".repeat(70);
  const short = "g".repeat(50);
  const items = [
    ...bodyLines([full, full, full], 700),
    makeItem(short, 700 - 3 * LEADING, {
      x: (PAGE_WIDTH - short.length * 6) / 2,
    }),
  ];
  assertEqual(
    convert([makePage(1, items)]),
    `${full} ${full} ${full} ${short}\n`,
  );
});
