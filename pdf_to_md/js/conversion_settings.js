// Named thresholds for the PDF-to-Markdown rules (architecture, sections 5.1
// and 5.2). The values are a hypothesis tuned with the test PDFs; changing one
// changes how every document is converted, so each change needs its tests.

// Font sizes are rounded to this step (points) before being compared.
export const FONT_SIZE_ROUNDING_STEP = 0.5;

// Two text items share a line when their baselines differ by less than this
// fraction of the larger font size. Wide enough to keep superscripts and
// subscripts on the line of the word they belong to.
export const LINE_BASELINE_TOLERANCE_RATIO = 0.4;

// A space is inserted between two items of a line when the gap between them is
// larger than this fraction of the font size.
export const WORD_GAP_RATIO = 0.15;

// A line is a heading when its font is this much larger than the body font.
export const HEADING_MIN_SIZE_RATIO = 1.15;
export const HEADING_MAX_LEVEL = 6;
// A run of same-style lines longer than this is a pull quote, not a heading.
export const HEADING_MAX_LINES = 4;

// Short, isolated lines in a font other than the body font are headings too
// (for example a bold line of body size).
export const FONT_HEADING_MAX_LINES = 2;
export const FONT_HEADING_MAX_CHARS = 100;
// At least this share of the characters of the line must be in that font, so a
// reference that starts with an italic title is not taken for a heading.
export const FONT_HEADING_MIN_FONT_SHARE = 0.9;
// Smaller text (captions, footnotes) is never a heading by font alone.
export const FONT_HEADING_MIN_SIZE_RATIO = 0.95;

// Consecutive lines of the same style belong to one run when their baselines
// are closer than this multiple of the font size.
export const RUN_MAX_LEADING_RATIO = 1.6;

// Baseline distances used to estimate the normal line spacing of the body.
export const LEADING_SAMPLE_MIN_RATIO = 0.8;
export const LEADING_SAMPLE_MAX_RATIO = 2.5;
export const DEFAULT_LEADING_RATIO = 1.2;

// A baseline distance larger than this multiple of the normal spacing opens a
// new paragraph.
export const PARAGRAPH_GAP_RATIO = 1.3;

// A first line indented more than this multiple of the body size, after a
// line that closed a sentence, opens a new paragraph.
export const PARAGRAPH_INDENT_RATIO = 1;
// A line that closes a sentence and stops short of the right edge by more than
// this fraction of the text width is the last line of its paragraph. Needed for
// documents that separate paragraphs with neither spacing nor indentation.
export const SHORT_LINE_SHORTFALL_RATIO = 0.25;
// The right edge of the text is this percentile of where body lines end, so a
// single line that sticks out does not move it.
export const RIGHT_EDGE_PERCENTILE = 0.9;
// An indent larger than this multiple of the body size is not a list item's.
export const MAX_LIST_INDENT_RATIO = 2.5;
// This many paragraphs in a row, all indented the same, make a bulleted list.
export const MIN_INDENTED_LIST_ITEMS = 2;
// Left margin candidates are grouped to this many points.
export const MARGIN_ROUNDING_STEP = 2;
// A left position is a margin candidate when it has at least this share of the
// lines that the most common position has.
export const MARGIN_MIN_SHARE = 0.2;

// A line is centered on the page (a title page, a dedication) when the middle
// of the line is within this share of the page width of the middle of the page
// and it starts at least this many body sizes to the right of the leftmost line
// of the page. A full-width line of justified text is symmetric too, but starts
// at that edge (E-004). The tolerance is tight on purpose: a short indented
// line can sit near the middle by chance, so the minimum distance is larger
// than the indent of the first line of a paragraph (3.5 body sizes in the
// book sample).
export const CENTER_TOLERANCE_RATIO = 0.005;
export const CENTERED_MIN_INDENT_RATIO = 4.5;

// Header and footer bands, as a fraction of the page height.
export const PAGE_EDGE_BAND_RATIO = 0.1;
// A line is a repeated header or footer when it shows up in the band of at
// least this many pages, and at least this fraction of all pages.
export const REPEATED_LINE_MIN_PAGES = 2;
export const REPEATED_LINE_MIN_PAGE_RATIO = 0.3;

// Page-to-page paragraph joins only apply to text close to the body size.
export const JOIN_MIN_SIZE_RATIO = 0.95;
export const JOIN_MAX_SIZE_RATIO = 1.05;

// ---------------------------------------------------------------------------
// Phase 2 (architecture, sections 5.3 to 5.8). Hypotheses tuned with the test
// PDFs and with the samples of the owner, like the thresholds above.
// ---------------------------------------------------------------------------

// A page with more drawn boxes and lines than this (a map, a plot with
// thousands of strokes) is not analyzed for tables.
export const MAX_SHAPES_PER_PAGE = 1500;

// --- Words split by a hyphen, URLs and the index (5.4, 5.5) -----------------

// At the end of a line, a hyphen followed by a word piece shorter than this is
// a dash ("técnicas- y"), not a split word, so the lines keep their space.
export const SPLIT_WORD_MIN_FRAGMENT = 2;
// A line with at least this many dots in a row is an entry of an index.
export const INDEX_LEADER_MIN_DOTS = 6;
// The first half of an index entry written on two lines is at most this many
// font sizes above the second half.
export const INDEX_CONTINUATION_MAX_GAP_RATIO = 1.6;

// --- Footnotes (5.8) ---------------------------------------------------------

// A note call is a small number: at most this share of the size of its line...
export const CALL_MAX_SIZE_RATIO = 0.85;
// ...raised by at least this share of that size above the baseline...
export const CALL_MIN_RAISE_RATIO = 0.15;
// ...and with at most this many digits.
export const CALL_MAX_DIGITS = 3;
// A small item that sits between two lines belongs to the line below it when
// it is raised by at most this share of its own font size (a superscript).
export const SUPERSCRIPT_MAX_RAISE_RATIO = 0.7;
// Lines at the bottom of a page that are at most this share of the body size
// can be notes.
export const NOTE_MAX_SIZE_RATIO = 0.85;

// --- Images, figures and captions (5.6) --------------------------------------

// Images smaller than this in either direction (points), or in area, are
// bullets and ornaments, not figures.
export const MIN_IMAGE_SIDE = 16;
export const MIN_IMAGE_AREA = 1000;
// An image that covers this share of the page, under text, is a scanned page
// with recognized text and gets no mark.
export const FULL_PAGE_IMAGE_RATIO = 0.9;
// Boxes that overlap or are closer than this (points) are one image.
export const BOX_MERGE_TOLERANCE = 2;
// Two boxes of a drawn figure that are closer than this (points) belong to
// the same figure.
export const FIGURE_MERGE_GAP = 12;
// A drawn figure has at least one box with a side this long (points); bullets
// and ticks are smaller.
export const FIGURE_MIN_SHAPE_SIDE = 10;
// A caption is at most this many body font sizes away from its figure or table.
export const CAPTION_MAX_GAP_RATIO = 4;
export const CAPTION_MAX_LINES = 4;
// A caption goes on to the next line when that line is closer than this
// multiple of the font size.
export const CAPTION_LINE_GAP_RATIO = 1.6;
// A caption starts a block: the line above it is farther than this multiple of
// the normal line spacing.
export const CAPTION_BLOCK_GAP_RATIO = 1.3;
// Words that open the caption of a figure or of a table, without accents.
export const FIGURE_CAPTION_WORDS = [
  "figura",
  "fig",
  "grafico",
  "grafica",
  "ilustracion",
  "imagen",
  "diagrama",
  "figure",
  "image",
  "chart",
  "illustration",
  "diagram",
];
export const TABLE_CAPTION_WORDS = ["tabla", "cuadro", "table"];

// --- Tables (5.7) ------------------------------------------------------------

// A drawn line is a box thinner than this and longer than the second value
// (points).
export const LINE_MAX_THICKNESS = 2.5;
export const LINE_MIN_LENGTH = 8;
// Lines whose ends or positions differ less than this (points) are aligned.
export const LINE_ALIGN_TOLERANCE = 2;
// A table needs at least this many columns and rows.
export const TABLE_MIN_COLUMNS = 2;
export const TABLE_MIN_ROWS = 2;
// A table does not cover more than this share of the page area; a frame
// around the whole page is not a table.
export const TABLE_MAX_PAGE_AREA_RATIO = 0.8;
// Between rules, a new row starts after a gap larger than this multiple of the
// font size; inside a cell, a new paragraph does.
export const TABLE_ROW_GAP_RATIO = 1.7;
export const TABLE_CELL_PARAGRAPH_GAP_RATIO = 1.6;
// A text starts in the column whose left edge is at most this far to its right
// (points).
export const TABLE_COLUMN_TOLERANCE = 3;
