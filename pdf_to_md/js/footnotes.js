// Footnotes (RF-15, architecture section 5.8). A call is a small raised number
// glued to a word; its note is the small text at the bottom of the same page
// that starts with the same number. The notes are numbered one after the other
// in the whole document (D-26) and each one goes before the next heading, or at
// the end of the document (the "end of its section").
//
// Pure logic: it works on lines and blocks of markdown_converter.js.

import {
  CALL_MAX_DIGITS,
  CALL_MAX_SIZE_RATIO,
  CALL_MIN_RAISE_RATIO,
  NOTE_MAX_SIZE_RATIO,
} from "./conversion_settings.js";
import { joinTexts, plainStyles } from "./inline_text.js";

const CALL_ITEM_PATTERN = new RegExp(
  String.raw`^\s*\d{1,${CALL_MAX_DIGITS}}(?:\s+\d{1,${CALL_MAX_DIGITS}})*\s*$`,
  "u",
);
const DIGITS_PATTERN = /\d+/gu;
const NOTE_START_PATTERN = new RegExp(
  String.raw`^(\d{1,${CALL_MAX_DIGITS}})(?!\d)\s*`,
  "u",
);

/**
 * The digits of the calls inside a text item, or an empty list. An item is a
 * call when it is small and raised above the baseline of its line and holds
 * only numbers (some PDFs put two calls in one item, "8 9").
 *
 * @param {{text: string, y: number, fontSize: number}} item
 * @param {number} lineSize Font size of the line the item is in.
 * @param {number} baselineY Baseline of that line.
 * @returns {Array<{start: number, end: number, digits: string}>}
 */
export function findCallDigits(item, lineSize, baselineY) {
  if (item.fontSize > CALL_MAX_SIZE_RATIO * lineSize) return [];
  if (item.y - baselineY < CALL_MIN_RAISE_RATIO * lineSize) return [];
  if (!CALL_ITEM_PATTERN.test(item.text)) return [];
  return [...item.text.matchAll(DIGITS_PATTERN)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    digits: match[0],
  }));
}

/** A call found in the text. `number` and `note` are filled in later. */
export function createCall(digits) {
  return { digits, number: null, note: null };
}

function startOfNote(line, pendingCalls) {
  const match = NOTE_START_PATTERN.exec(line.text);
  if (!match) return null;
  const call = pendingCalls.find((candidate) =>
    Number(candidate.digits) === Number(match[1])
  );
  return call ? { call, prefixLength: match[0].length } : null;
}

/**
 * Finds the notes at the bottom of a page and ties each one to its call. The
 * lines of the notes that were found are taken out of the page.
 *
 * @param {Array} lines Lines of the page, from top to bottom.
 * @param {number} bodySize Font size of the body text.
 * @param {Set<string>} words Words of the document (for the hyphen rule).
 * @returns {{lines: Array, records: Array}} The lines left and the calls that
 *   got a note.
 */
export function extractPageNotes(lines, bodySize, words) {
  const calls = lines.flatMap((line) => line.calls ?? []);
  if (calls.length === 0) return { lines, records: [] };

  let zoneStart = lines.length;
  while (
    zoneStart > 0 && !lines[zoneStart - 1].kind &&
    lines[zoneStart - 1].size <= NOTE_MAX_SIZE_RATIO * bodySize
  ) {
    zoneStart--;
  }

  const pendingCalls = [...calls];
  const notes = [];
  for (const line of lines.slice(zoneStart)) {
    const start = startOfNote(line, pendingCalls);
    if (start) {
      pendingCalls.splice(pendingCalls.indexOf(start.call), 1);
      notes.push({
        call: start.call,
        lines: [{ line, skip: start.prefixLength }],
      });
    } else if (notes.length > 0) {
      notes.at(-1).lines.push({ line, skip: 0 });
    }
  }

  const removed = new Set();
  for (const note of notes) {
    let joined = { text: "", styles: [] };
    for (const { line, skip } of note.lines) {
      removed.add(line);
      joined = joinTexts(joined, {
        text: line.text.slice(skip),
        styles: line.styles.slice(skip),
      }, words);
    }
    note.call.note = joined.text === ""
      ? { text: "", styles: plainStyles(0) }
      : joined;
  }
  return {
    lines: lines.filter((line) => !removed.has(line)),
    records: notes.map((note) => note.call),
  };
}

/**
 * Numbers the notes in reading order and puts each one before the next
 * heading (or at the end). A note whose call is not in the text any more (it
 * was inside a caption, for example) is added at the end as a paragraph, so no
 * text is lost.
 *
 * @param {Array} blocks Blocks of the document, in order. Each may carry
 *   `styles` with the calls of its text.
 * @param {Array} records The calls that got a note, from `extractPageNotes`.
 */
export function placeFootnotes(blocks, records) {
  const output = [];
  let pending = [];
  let nextNumber = 1;

  const flush = () => {
    for (const call of pending) {
      output.push({
        type: "footnote",
        number: call.number,
        text: call.note.text,
        styles: call.note.styles,
      });
    }
    pending = [];
  };

  for (const block of blocks) {
    if (block.type === "heading") flush();
    output.push(block);
    for (const style of block.styles ?? []) {
      const call = style?.call;
      if (call?.note && call.number === null) {
        call.number = nextNumber++;
        pending.push(call);
      }
    }
  }
  flush();

  for (const call of records) {
    if (call.number === null && call.note.text !== "") {
      output.push({
        type: "paragraph",
        text: `${call.digits} ${call.note.text}`,
        styles: [...plainStyles(call.digits.length + 1), ...call.note.styles],
      });
    }
  }
  return output;
}
