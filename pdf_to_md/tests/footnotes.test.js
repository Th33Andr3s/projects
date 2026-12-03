// Tests of footnotes (RF-15): finding the calls, tying each one to its note at
// the bottom of the page, numbering them and placing them. Pure logic.

import {
  createCall,
  extractPageNotes,
  findCallDigits,
  placeFootnotes,
} from "../js/footnotes.js";
import { plainStyles } from "../js/inline_text.js";
import { assertDeepEqual, assertEqual, test } from "./test_runner.js";

const BODY_SIZE = 12;
const NOTE_SIZE = 7;
const BASELINE_Y = 500;

function makeCallItem(text, options = {}) {
  return {
    text,
    y: options.y ?? BASELINE_Y + 5,
    fontSize: options.fontSize ?? 8,
  };
}

function makeLine(text, y, options = {}) {
  const calls = options.calls ?? [];
  const styles = plainStyles(text.length);
  for (const call of calls) {
    const start = text.indexOf(call.digits, options.callAt ?? 0);
    styles.fill({ call }, start, start + call.digits.length);
  }
  return { text, styles, calls, y, size: options.size ?? BODY_SIZE };
}

// ---------------------------------------------------------------------------
// Finding the calls
// ---------------------------------------------------------------------------

test("a small, raised, numeric item is a call", () => {
  assertDeepEqual(
    findCallDigits(makeCallItem("3"), BODY_SIZE, BASELINE_Y),
    [{ start: 0, end: 1, digits: "3" }],
  );
});

test("two calls in one item are two calls", () => {
  const found = findCallDigits(makeCallItem("8 9 "), BODY_SIZE, BASELINE_Y);
  assertDeepEqual(found.map((call) => call.digits), ["8", "9"]);
});

test("an item that is not raised is not a call", () => {
  assertDeepEqual(
    findCallDigits(makeCallItem("3", { y: BASELINE_Y }), BODY_SIZE, BASELINE_Y),
    [],
  );
});

test("an item as big as the body text is not a call", () => {
  assertDeepEqual(
    findCallDigits(makeCallItem("3", { fontSize: 12 }), BODY_SIZE, BASELINE_Y),
    [],
  );
});

test("a small raised item with letters is not a call", () => {
  assertDeepEqual(
    findCallDigits(makeCallItem("3rd"), BODY_SIZE, BASELINE_Y),
    [],
  );
});

test("a number with more digits than a note can have is not a call", () => {
  assertDeepEqual(
    findCallDigits(makeCallItem("2026"), BODY_SIZE, BASELINE_Y),
    [],
  );
});

// ---------------------------------------------------------------------------
// Notes at the bottom of the page
// ---------------------------------------------------------------------------

test("a small line that starts with the number of a call is its note", () => {
  const call = createCall("1");
  const body = makeLine("A claim with a call1 in it.", 600, { calls: [call] });
  const note = makeLine("1 The source of the claim.", 60, { size: NOTE_SIZE });
  const { lines, records } = extractPageNotes([body, note], BODY_SIZE, null);
  assertEqual(lines.length, 1);
  assertEqual(lines[0], body);
  assertEqual(records.length, 1);
  assertEqual(call.note.text, "The source of the claim.");
});

test("the lines that go on from a note are part of it", () => {
  const call = createCall("1");
  const body = makeLine("A claim with a call1 in it.", 600, { calls: [call] });
  const first = makeLine("1 The source of", 70, { size: NOTE_SIZE });
  const second = makeLine("the claim.", 60, { size: NOTE_SIZE });
  const { lines } = extractPageNotes([body, first, second], BODY_SIZE, null);
  assertEqual(lines.length, 1);
  assertEqual(call.note.text, "The source of the claim.");
});

test("a note with no call on the page stays in the text", () => {
  const note = makeLine("1 Not a note of this page.", 60, { size: NOTE_SIZE });
  const body = makeLine("Plain text.", 600);
  const { lines, records } = extractPageNotes([body, note], BODY_SIZE, null);
  assertEqual(lines.length, 2);
  assertEqual(records.length, 0);
});

test("a small line that does not start with a number is not a note", () => {
  const call = createCall("1");
  const body = makeLine("A claim with a call1 in it.", 600, { calls: [call] });
  const small = makeLine("Source: nobody.", 60, { size: NOTE_SIZE });
  const { lines, records } = extractPageNotes([body, small], BODY_SIZE, null);
  assertEqual(lines.length, 2);
  assertEqual(records.length, 0);
  assertEqual(call.note, null);
});

test("body-sized text at the bottom is never taken as a note", () => {
  const call = createCall("1");
  const body = makeLine("A claim with a call1 in it.", 600, { calls: [call] });
  const last = makeLine("1 Looks like a note but is body text.", 60);
  const { lines } = extractPageNotes([body, last], BODY_SIZE, null);
  assertEqual(lines.length, 2);
});

// ---------------------------------------------------------------------------
// Numbering and placing
// ---------------------------------------------------------------------------

function paragraphWith(text, call) {
  const styles = plainStyles(text.length);
  const start = text.indexOf(call.digits);
  styles.fill({ call }, start, start + call.digits.length);
  return { type: "paragraph", text, styles };
}

function withNote(digits, noteText) {
  const call = createCall(digits);
  call.note = { text: noteText, styles: plainStyles(noteText.length) };
  return call;
}

test("notes are numbered in the whole document and go before the next heading", () => {
  const first = withNote("1", "First note.");
  const second = withNote("1", "Second note.");
  const blocks = [
    { type: "heading", text: "One", styles: [] },
    paragraphWith("Text with call1.", first),
    { type: "heading", text: "Two", styles: [] },
    paragraphWith("More text with call1.", second),
  ];
  const placed = placeFootnotes(blocks, [first, second]);
  assertDeepEqual(
    placed.map((block) =>
      block.type === "footnote"
        ? `[^${block.number}] ${block.text}`
        : block.text
    ),
    [
      "One",
      "Text with call1.",
      "[^1] First note.",
      "Two",
      "More text with call1.",
      "[^2] Second note.",
    ],
  );
  assertEqual(first.number, 1);
  assertEqual(second.number, 2);
});

test("a note whose call was lost is kept as a paragraph at the end", () => {
  const lost = withNote("4", "A note without its call.");
  const placed = placeFootnotes(
    [{ type: "paragraph", text: "Plain.", styles: plainStyles(6) }],
    [lost],
  );
  assertEqual(placed.length, 2);
  assertEqual(placed[1].type, "paragraph");
  assertEqual(placed[1].text, "4 A note without its call.");
  assertEqual(lost.number, null);
});

test("a call with no note gets no number", () => {
  const call = createCall("1");
  const placed = placeFootnotes([paragraphWith("Text with call1.", call)], []);
  assertEqual(placed.length, 1);
  assertEqual(call.number, null);
});
