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

// Header and footer bands, as a fraction of the page height.
export const PAGE_EDGE_BAND_RATIO = 0.1;
// A line is a repeated header or footer when it shows up in the band of at
// least this many pages, and at least this fraction of all pages.
export const REPEATED_LINE_MIN_PAGES = 2;
export const REPEATED_LINE_MIN_PAGE_RATIO = 0.3;

// Page-to-page paragraph joins only apply to text close to the body size.
export const JOIN_MIN_SIZE_RATIO = 0.95;
export const JOIN_MAX_SIZE_RATIO = 1.05;
