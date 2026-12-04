// Text inside a line or a block: bold and italic, URLs and words split at the
// end of a line, and the entries of an index (architecture, sections 5.3 to
// 5.5). Pure logic: it knows neither pdf.js nor the screen.
//
// A piece of text travels as `text` plus `styles`: an array with one entry per
// character (UTF-16 unit) of the text. An entry is null for plain text, a
// font style `{fontId, bold, italic}`, or `{call}` for the digits of a
// footnote call (see footnotes.js). Keeping both together lets the converter
// look at the plain text and still know which part was bold.

import {
  INDEX_CONTINUATION_MAX_GAP_RATIO,
  INDEX_LEADER_MIN_DOTS,
  MARGIN_ROUNDING_STEP,
  SPLIT_WORD_MIN_FRAGMENT,
  WORD_GAP_RATIO,
} from "./conversion_settings.js";

const WHITESPACE_PATTERN = /[\s\u{A0}]/u;
const WORD_PATTERN = /[\p{L}\p{N}]+/gu;
const SOFT_HYPHEN = "\u{AD}";

// A URL starts with a scheme or with "www.". The line breaks of a PDF cut it
// after one of these characters; a dot only counts when a lowercase letter or
// a digit follows.
const URL_START_PATTERN = /^(?:https?:\/\/|www\.)/iu;
const URL_STRONG_END_PATTERN = /[/_=&?#%~-]$/u;
const URL_DOT_END_PATTERN = /\.$/u;
const URL_CONTINUATION_PATTERN = /^[\p{Ll}\p{N}]/u;
// An uppercase piece after a URL that ends in a strong character may be the
// rest of the URL or a new entry. It is the rest when it is one word on its
// own ("Japon", "Xy3QaB9"), or when its first word has a URL mark: a slash, a
// query sign, or a dot between letters ("Final.html"), and no uppercase word
// follows it. A hyphen or a closing dot alone do not count: surnames such as
// "Garcia-Perez" and abbreviations such as "Dr." open real entries (E-009).
// A name with a mark followed by an uppercase word ("I/O Systems", "AT&T Corp.",
// "McDonald.com Inc.") is an entry too (E-011). So is one whose second word is
// not uppercase when the piece has a year in parentheses ("AT&T. (2019).",
// "I/O de sistemas (2019).", E-012).
const URL_PIECE_MARK_PATTERN = /[/_=&?#%~]|\p{L}\.\p{Ll}/u;
const FIRST_TOKEN_PATTERN = /^\S+/u;
const SECOND_TOKEN_PATTERN = /^\S+\s+(\S+)/u;
const UPPERCASE_START_PATTERN = /^\p{Lu}/u;
const PARENTHESIZED_YEAR_PATTERN = /\(\d{4}[\p{Ll}]?\)/u;

const HYPHEN_AFTER_LETTER_PATTERN = /\p{L}-$/u;
const HYPHEN_AFTER_DIGIT_PATTERN = /\p{N}-$/u;
const TRAILING_LETTERS_PATTERN = /\p{L}+$/u;
const LEADING_LETTERS_PATTERN = /^\p{L}+/u;
const LOWERCASE_START_PATTERN = /^\p{Ll}/u;
const LEADING_DIGIT_PATTERN = /^\p{N}/u;
const LAST_TOKEN_PATTERN = /\S+$/u;
const SENTENCE_END_SIMPLE_PATTERN = /[.!?:;]$/u;

// Dots (or ellipsis and middle dots) in a row, then an optional page number.
const LEADER_PATTERN = new RegExp(
  String.raw`^(.*?)\s*(?:[.\u{2026}\u{B7}]\s*){${INDEX_LEADER_MIN_DOTS},}\s*` +
    String.raw`(\d{1,4}|[ivxlcdm]{1,8})?\s*$`,
  "iu",
);

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styleCache = new Map();

/**
 * The style of the text of an item: null when it is plain, otherwise one
 * shared object per font and format.
 */
export function getTextStyle(item) {
  if (!item.bold && !item.italic) return null;
  const key = `${item.fontId}|${item.bold}|${item.italic}`;
  if (!styleCache.has(key)) {
    styleCache.set(key, {
      fontId: item.fontId,
      bold: item.bold === true,
      italic: item.italic === true,
    });
  }
  return styleCache.get(key);
}

/** An array of `count` plain entries. */
export function plainStyles(count) {
  return new Array(count).fill(null);
}

// ---------------------------------------------------------------------------
// Building text
// ---------------------------------------------------------------------------

/**
 * Joins the items of one line, left to right, with a space where the gap
 * between two of them is wide.
 *
 * @param {Array} items Text items of the line, in any order.
 * @param {function(object): Array|null} [makeStyles] Returns the styles of
 *   the characters of an item; plain when missing.
 * @returns {{text: string, styles: Array}}
 */
export function assembleLine(items, makeStyles = null) {
  const ordered = [...items].sort((a, b) => a.x - b.x);
  let text = "";
  const styles = [];
  let previous = null;
  for (const item of ordered) {
    if (previous) {
      const gap = item.x - (previous.x + previous.width);
      const gapLimit = WORD_GAP_RATIO *
        Math.max(previous.fontSize, item.fontSize);
      const spaceAlready = /\s$/u.test(text) || /^\s/u.test(item.text);
      if (gap > gapLimit && !spaceAlready) {
        text += " ";
        styles.push(null);
      }
    }
    text += item.text;
    styles.push(...(makeStyles?.(item) ?? plainStyles(item.text.length)));
    previous = item;
  }
  return { text, styles };
}

/** Collapses every run of whitespace to one space and trims both ends. */
export function collapseWhitespace(text, styles) {
  let collapsedText = "";
  const collapsedStyles = [];
  let spaceStyle = null;
  let inSpace = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (WHITESPACE_PATTERN.test(character)) {
      if (collapsedText !== "" && !inSpace) {
        inSpace = true;
        spaceStyle = styles[index] ?? null;
      }
      continue;
    }
    if (inSpace) {
      collapsedText += " ";
      collapsedStyles.push(spaceStyle);
      inSpace = false;
    }
    collapsedText += character;
    collapsedStyles.push(styles[index] ?? null);
  }
  return { text: collapsedText, styles: collapsedStyles };
}

/** Every word of the texts, in lowercase. Used by the hyphen rule. */
export function collectWords(texts) {
  const words = new Set();
  for (const text of texts) {
    for (const match of text.matchAll(WORD_PATTERN)) {
      words.add(match[0].toLowerCase());
    }
  }
  return words;
}

// ---------------------------------------------------------------------------
// Joining two lines (RF-11)
// ---------------------------------------------------------------------------

/**
 * True when the text ends in a URL that the next piece goes on with. Shared
 * by the line join and by the page join (E-008). A complete URL can also end
 * in a slash or a hyphen, so an uppercase piece only continues it when it
 * looks like part of a URL (E-009).
 */
export function continuesUrl(previousText, nextText) {
  const lastToken = LAST_TOKEN_PATTERN.exec(previousText)?.[0] ?? "";
  if (!URL_START_PATTERN.test(lastToken)) return false;
  if (URL_STRONG_END_PATTERN.test(lastToken)) {
    if (
      !LOWERCASE_START_PATTERN.test(nextText) &&
      !LEADING_DIGIT_PATTERN.test(nextText)
    ) {
      const trimmed = nextText.trim();
      const secondToken = SECOND_TOKEN_PATTERN.exec(trimmed)?.[1];
      // One word on its own is the end of the URL (E-010).
      if (secondToken === undefined) return trimmed !== "";
      const firstToken = FIRST_TOKEN_PATTERN.exec(trimmed)?.[0] ?? "";
      return URL_PIECE_MARK_PATTERN.test(firstToken) &&
        !UPPERCASE_START_PATTERN.test(secondToken) &&
        !PARENTHESIZED_YEAR_PATTERN.test(trimmed);
    }
    return true;
  }
  return URL_DOT_END_PATTERN.test(lastToken) &&
    URL_CONTINUATION_PATTERN.test(nextText);
}

/**
 * How two lines of the same paragraph are joined: how many characters to cut
 * from the end of the first one and what to put between them.
 *
 * - A URL cut by the line break is joined as it is, with nothing in between.
 * - A hyphen at the end of the line: the hyphen is dropped when the word
 *   joined (without the hyphen) shows up elsewhere in the document (rule C of
 *   the architecture); otherwise it stays and the pieces are joined with no
 *   space ("espacio-tiempo"). A piece shorter than SPLIT_WORD_MIN_FRAGMENT is
 *   a dash with a short word after it, so the space stays.
 */
function decideJoin(previousText, nextText, words) {
  if (continuesUrl(previousText, nextText)) return { cut: 0, separator: "" };
  if (previousText.endsWith(SOFT_HYPHEN)) return { cut: 1, separator: "" };

  if (HYPHEN_AFTER_LETTER_PATTERN.test(previousText)) {
    const right = LEADING_LETTERS_PATTERN.exec(nextText)?.[0] ?? "";
    if (right.length >= SPLIT_WORD_MIN_FRAGMENT) {
      const withoutHyphen = previousText.slice(0, -1);
      const left = TRAILING_LETTERS_PATTERN.exec(withoutHyphen)[0];
      const unified = `${left}${right}`.toLowerCase();
      return words?.has(unified)
        ? { cut: 1, separator: "" }
        : { cut: 0, separator: "" };
    }
  }
  if (
    HYPHEN_AFTER_DIGIT_PATTERN.test(previousText) &&
    LEADING_DIGIT_PATTERN.test(nextText)
  ) {
    return { cut: 0, separator: "" };
  }
  return { cut: 0, separator: " " };
}

/**
 * Joins two pieces of text (each `{text, styles}`) that follow each other in
 * a paragraph.
 *
 * @param {{text: string, styles: Array}} first
 * @param {{text: string, styles: Array}} second
 * @param {Set<string>} [words] Words of the document, from `collectWords`.
 */
export function joinTexts(first, second, words) {
  if (first.text === "") return { text: second.text, styles: second.styles };
  const { cut, separator } = decideJoin(first.text, second.text, words);
  const keep = first.text.length - cut;
  return {
    text: first.text.slice(0, keep) + separator + second.text,
    styles: [
      ...first.styles.slice(0, keep),
      ...(separator === "" ? [] : [null]),
      ...second.styles,
    ],
  };
}

// ---------------------------------------------------------------------------
// Index entries (RF-12, D-25)
// ---------------------------------------------------------------------------

/**
 * Reads a line of an index: a title, dots, and a page number. Returns null
 * when the line has no run of dots.
 *
 * @returns {{title: string, pageLabel: string}|null}
 */
export function parseLeaderLine(text) {
  const match = LEADER_PATTERN.exec(text);
  if (!match) return null;
  return { title: match[1].trim(), pageLabel: match[2] ?? "" };
}

function continuesIndexEntry(previous, line) {
  return !previous.index && previous.size === line.size &&
    Math.abs(previous.x - line.x) <= MARGIN_ROUNDING_STEP &&
    previous.y - line.y <= INDEX_CONTINUATION_MAX_GAP_RATIO * line.size &&
    // A title that ends in a colon or a period goes on with a lowercase line.
    (!SENTENCE_END_SIMPLE_PATTERN.test(previous.text) ||
      LOWERCASE_START_PATTERN.test(line.text));
}

/**
 * Turns the lines of an index into entries: no dots, the page number kept
 * (`PRESENTACIÓN 7`), and an entry written on two lines joined in one. The
 * entries come back marked with `index: true` and without styles.
 *
 * @param {Array} lines Lines of a page, from top to bottom.
 */
export function markIndexLines(lines) {
  const result = [];
  for (const line of lines) {
    const parsed = parseLeaderLine(line.text);
    if (!parsed) {
      result.push(line);
      continue;
    }
    let { title } = parsed;
    let anchor = line;
    const previous = result.at(-1);
    if (previous && continuesIndexEntry(previous, line)) {
      title = `${previous.text} ${title}`.trim();
      anchor = previous;
      result.pop();
    }
    if (title === "") continue;
    const text = parsed.pageLabel ? `${title} ${parsed.pageLabel}` : title;
    result.push({
      ...anchor,
      text,
      styles: plainStyles(text.length),
      index: true,
      calls: [],
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Output (RF-10)
// ---------------------------------------------------------------------------

const BOLD_CODE = 1;
const ITALIC_CODE = 2;
const FORMAT_MARKS = new Map([[1, "**"], [2, "*"], [3, "***"]]);

function getFormatCode(style, bodyFontId) {
  if (!style || style.call || style.fontId === bodyFontId) return 0;
  return (style.bold ? BOLD_CODE : 0) | (style.italic ? ITALIC_CODE : 0);
}

// A space between two pieces of text with the same format takes that format,
// so a bold phrase does not close and open again at every space.
function bridgeSpaces(text, codes) {
  let index = 0;
  while (index < text.length) {
    if (!(codes[index] === 0 && WHITESPACE_PATTERN.test(text[index]))) {
      index++;
      continue;
    }
    let end = index;
    while (
      end < text.length && codes[end] === 0 &&
      WHITESPACE_PATTERN.test(text[end])
    ) {
      end++;
    }
    const left = index > 0 ? codes[index - 1] : 0;
    const right = end < text.length ? codes[end] : 0;
    if (left !== 0 && left === right) codes.fill(left, index, end);
    index = end;
  }
}

/**
 * Writes a piece of text as Markdown: bold and italic with `**` and `*`, and
 * the calls of footnotes as `[^n]`.
 *
 * @param {string} text
 * @param {Array} styles One entry per character (see the top of the file).
 * @param {{bodyFontId?: string, escapeStart?: boolean, formats?: boolean}} options
 *   `bodyFontId`: text in this font is never marked. `escapeStart`: puts a
 *   backslash before the first character, for text that would turn into other
 *   Markdown by accident. `formats: false` leaves bold and italic out (a
 *   heading).
 */
export function renderStyled(text, styles, options = {}) {
  const { bodyFontId = null, escapeStart = false, formats = true } = options;
  const codes = Array.from(
    { length: text.length },
    (_, index) =>
      formats ? getFormatCode(styles[index] ?? null, bodyFontId) : 0,
  );
  bridgeSpaces(text, codes);

  let output = "";
  let pendingEscape = escapeStart;
  const emit = (piece) => {
    if (piece === "") return;
    if (pendingEscape) {
      output += "\\";
      pendingEscape = false;
    }
    output += piece;
  };

  let index = 0;
  while (index < text.length) {
    const call = styles[index]?.call ?? null;
    let end = index + 1;
    if (call) {
      while (end < text.length && styles[end]?.call === call) end++;
      emit(call.number === null ? text.slice(index, end) : `[^${call.number}]`);
      index = end;
      continue;
    }
    while (
      end < text.length && codes[end] === codes[index] &&
      !styles[end]?.call
    ) {
      end++;
    }
    const piece = text.slice(index, end);
    const marks = FORMAT_MARKS.get(codes[index]);
    if (marks) {
      const core = piece.trim();
      if (core === "") {
        emit(piece);
      } else {
        const lead = piece.slice(0, piece.indexOf(core));
        const trail = piece.slice(lead.length + core.length);
        emit(lead);
        output += marks;
        emit(core);
        output += marks;
        emit(trail);
      }
    } else {
      emit(piece);
    }
    index = end;
  }
  return output;
}
