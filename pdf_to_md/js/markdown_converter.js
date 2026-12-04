// Pure conversion logic: pages of positioned text in, Markdown out. It knows
// nothing about the screen or about pdf.js (architecture, section 2), so it
// can be tested with pages written by hand.
//
// Input page format (architecture, section 4):
//   { pageNumber, width, height,
//     items: [{ text, x, y, width, fontSize, fontId, endsLine, bold, italic }],
//     images: [box], shapes: [box], graphicsFailed }
// with x and y in points, y growing upwards from the bottom of the page, and
// a box being { x, y, width, height } with y the bottom edge. `bold`, `italic`,
// `images`, `shapes` and `graphicsFailed` come from the second phase of the
// reader and may be missing (a page with text only).

import {
  CALL_MAX_SIZE_RATIO,
  CENTER_TOLERANCE_RATIO,
  CENTERED_MIN_INDENT_RATIO,
  DEFAULT_LEADING_RATIO,
  FONT_HEADING_MAX_CHARS,
  FONT_HEADING_MAX_LINES,
  FONT_HEADING_MIN_FONT_SHARE,
  FONT_HEADING_MIN_SIZE_RATIO,
  FONT_SIZE_ROUNDING_STEP,
  HEADING_MAX_LEVEL,
  HEADING_MAX_LINES,
  HEADING_MIN_SIZE_RATIO,
  JOIN_MAX_SIZE_RATIO,
  JOIN_MIN_SIZE_RATIO,
  LEADING_SAMPLE_MAX_RATIO,
  LEADING_SAMPLE_MIN_RATIO,
  LINE_BASELINE_TOLERANCE_RATIO,
  MARGIN_MIN_SHARE,
  MARGIN_ROUNDING_STEP,
  MAX_LIST_INDENT_RATIO,
  MIN_INDENTED_LIST_ITEMS,
  PAGE_EDGE_BAND_RATIO,
  PARAGRAPH_GAP_RATIO,
  PARAGRAPH_INDENT_RATIO,
  REPEATED_LINE_MIN_PAGE_RATIO,
  REPEATED_LINE_MIN_PAGES,
  RIGHT_EDGE_PERCENTILE,
  RUN_MAX_LEADING_RATIO,
  SHORT_LINE_SHORTFALL_RATIO,
  SUPERSCRIPT_MAX_RAISE_RATIO,
} from "./conversion_settings.js";
import {
  createCall,
  extractPageNotes,
  findCallDigits,
  placeFootnotes,
} from "./footnotes.js";
import {
  assembleLine,
  collapseWhitespace,
  collectWords,
  continuesUrl,
  getTextStyle,
  joinTexts,
  markIndexLines,
  plainStyles,
  renderStyled,
} from "./inline_text.js";
import {
  extractTables,
  findRepeatedImages,
  planPageRegions,
} from "./page_regions.js";

// Bullet glyphs, including the private-use ones that symbol fonts produce.
const GLYPH_BULLET_PATTERN =
  /^[\u{2022}\u{25E6}\u{25AA}\u{25AB}\u{25CF}\u{25CB}\u{25A0}\u{25A1}\u{2023}\u{2043}\u{B7}\u{F0B7}\u{F0A7}\u{F0D8}]\s*/u;
const DASH_BULLET_PATTERN = /^[-\u{2013}\u{2014}]\s+/u;
const NUMBER_MARKER_PATTERN = /^(\d{1,3})[.)]\s+/u;
const LETTER_MARKER_PATTERN = /^([a-zA-Z])([.)])\s+/u;
// An abbreviation is a lowercase letter and a period followed by a second
// short abbreviation ("p. cm.", "s. f.", "p. ej."). The second word must end
// in a period too: "a. una opcion" is a list item (E-006).
const LOWERCASE_ABBREVIATION_PATTERN = /^\p{Ll}\.\s+\p{Ll}{1,3}\./u;

// A line that ends like this closes a sentence (also when followed by a
// closing quote or bracket).
const SENTENCE_END_PATTERN = /[.!?\u{2026}:;]["'\u{201D}\u{2019}\u{BB})\]]*$/u;
const HEADING_REJECT_END_PATTERN = /[.,;]$/u;
const PAGE_NUMBER_PATTERN = /^[\s\d\-\u{2013}\u{2014}.|/()]*$/u;
const DIGITS_ONLY_PATTERN = /^[\d\s]+$/u;
const DIGITS_OR_SPACE_PATTERN = /^[\d\s]*$/u;
const LOWERCASE_START_PATTERN = /^\p{Ll}/u;
const MARKDOWN_BLOCK_START_PATTERN = /^(#{1,6}(?=\s|$)|[>*+=|_`~])/u;

/**
 * Converts the pages of a PDF into Markdown.
 *
 * @param {Array} pages Pages in the format described at the top of the file.
 * @param {{image: function(string): string, imageWithoutCaption: string,
 *   tableNotRebuilt: string}} marks The texts of the marks that stand for the
 *   images and for the tables that could not be rebuilt.
 * @returns {{markdown: string, totalPages: number, pagesWithoutText: number,
 *   pagesWithoutGraphics: number}} `pagesWithoutText` counts the pages that had
 *   no text at all, so the caller can tell a scanned PDF (all pages) from a
 *   mixed one (some pages). `pagesWithoutGraphics` counts the pages whose
 *   images and lines could not be read (D-29).
 */
export function convertPagesToMarkdown(pages, marks) {
  const readyPages = pages.map((page) => ({
    ...page,
    images: page.images ?? [],
    shapes: page.shapes ?? [],
  }));
  const words = collectWords(
    readyPages.flatMap((page) => page.items.map((item) => item.text)),
  );
  const repeatedImages = findRepeatedImages(readyPages);

  const pageData = readyPages.map((page) => {
    const { tables, items } = extractTables(page);
    const lines = markIndexLines(buildLines({ ...page, items }, words));
    return { tables, lines };
  });
  const pagesWithoutText =
    pageData.filter((data) =>
      data.lines.length === 0 && data.tables.length === 0
    ).length;
  const result = {
    markdown: "",
    totalPages: pages.length,
    pagesWithoutText,
    pagesWithoutGraphics: readyPages.filter((page) => page.graphicsFailed)
      .length,
  };
  // A PDF with no text at all is a scanned one, even if it has images (RF-04).
  if (pagesWithoutText === pages.length) return result;

  const cleanLines = removeEdgeLines(pageData.map((data) => data.lines), pages);
  const stats = computeBodyStats(cleanLines);
  const records = [];
  const finalLines = cleanLines.map((lines, pageIndex) => {
    const notes = extractPageNotes(lines, stats.bodySize, words);
    records.push(...notes.records);
    return planPageRegions({
      page: readyPages[pageIndex],
      lines: notes.lines,
      tables: pageData[pageIndex].tables,
      bodySize: stats.bodySize,
      leading: stats.leading,
      repeatedImages,
      marks,
    });
  });

  const blocks = placeFootnotes(
    buildBlocks(finalLines, readyPages, stats, words),
    records,
  );
  assignHeadingLevels(blocks);
  result.markdown = renderBlocks(blocks, stats);
  return result;
}

// ---------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------

function roundFontSize(size) {
  return Math.round(size / FONT_SIZE_ROUNDING_STEP) * FONT_SIZE_ROUNDING_STEP;
}

function countVisibleChars(text) {
  return text.replace(/\s/gu, "").length;
}

function normalizeSpaces(text) {
  return text.replace(/[\s\u{A0}]+/gu, " ").trim();
}

function mostFrequentKey(counts) {
  let bestKey = null;
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      bestKey = key;
      bestCount = count;
    }
  }
  return bestKey;
}

function addCount(counts, key, amount) {
  counts.set(key, (counts.get(key) ?? 0) + amount);
}

function buildLines(page) {
  const items = page.items
    .filter((item) => typeof item.text === "string")
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const groups = [];
  for (const item of items) {
    const group = groups.at(-1);
    const tolerance = LINE_BASELINE_TOLERANCE_RATIO *
      Math.max(group?.maxSize ?? 0, item.fontSize);
    // A raised call can sit between two lines, on a baseline of its own: it
    // belongs to the line below, which is the one with the word it follows.
    const isCallAboveItem = group && group.onlyDigits &&
      group.maxSize <= CALL_MAX_SIZE_RATIO * item.fontSize &&
      group.anchorY - item.y <= SUPERSCRIPT_MAX_RAISE_RATIO * item.fontSize;
    if (group && (group.anchorY - item.y <= tolerance || isCallAboveItem)) {
      group.items.push(item);
      group.maxSize = Math.max(group.maxSize, item.fontSize);
      group.onlyDigits = group.onlyDigits &&
        DIGITS_OR_SPACE_PATTERN.test(item.text) && !isCallAboveItem;
      if (isCallAboveItem) group.anchorY = item.y;
    } else {
      groups.push({
        anchorY: item.y,
        maxSize: item.fontSize,
        items: [item],
        onlyDigits: DIGITS_ONLY_PATTERN.test(item.text),
      });
    }
  }

  const lines = [];
  for (const group of groups) {
    const line = buildLine(group.items, page.pageNumber);
    if (line) lines.push(line);
  }
  return lines;
}

function buildLine(groupItems, pageNumber) {
  const items = [...groupItems].sort((a, b) => a.x - b.x);

  // Some PDFs draw a bullet as a shape and leave an empty text chunk where
  // its glyph would be: an empty item that opens the line marks that spot.
  const startsWithEmptyItem = items[0].text === "";

  // The style of a line is the one that covers most of its characters.
  const sizeChars = new Map();
  const fontChars = new Map();
  let baselineY = items[0].y;
  let baselineChars = -1;
  let left = Infinity;
  let right = -Infinity;
  for (const item of items) {
    const chars = countVisibleChars(item.text);
    if (chars === 0) continue;
    addCount(sizeChars, roundFontSize(item.fontSize), chars);
    addCount(fontChars, item.fontId, chars);
    if (chars > baselineChars) {
      baselineChars = chars;
      baselineY = item.y;
    }
    left = Math.min(left, item.x);
    right = Math.max(right, item.x + item.width);
  }
  const size = mostFrequentKey(sizeChars);

  // Each character gets its style; the digits of a raised call get the call.
  const calls = [];
  const makeStyles = (item) => {
    const styles = plainStyles(item.text.length);
    const found = findCallDigits(item, size ?? item.fontSize, baselineY);
    if (found.length === 0) return styles.fill(getTextStyle(item));
    for (const { start, end, digits } of found) {
      const call = createCall(digits);
      calls.push(call);
      styles.fill({ call }, start, end);
    }
    return styles;
  };
  const assembled = assembleLine(items, makeStyles);
  const { text, styles } = collapseWhitespace(
    assembled.text,
    assembled.styles,
  );
  if (text === "") return null;

  return {
    text,
    styles,
    calls,
    pageNumber,
    x: left,
    xEnd: right,
    startsWithEmptyItem,
    y: baselineY,
    size,
    fontId: mostFrequentKey(fontChars),
    // Share of the characters that are in the main font of the line.
    fontShare: Math.max(...fontChars.values()) /
      [...fontChars.values()].reduce((sum, chars) => sum + chars, 0),
  };
}

// ---------------------------------------------------------------------------
// Headers, footers and page numbers (architecture 5.2)
// ---------------------------------------------------------------------------

function getEdgeBand(line, pageHeight) {
  if (line.y >= pageHeight * (1 - PAGE_EDGE_BAND_RATIO)) return "top";
  if (line.y <= pageHeight * PAGE_EDGE_BAND_RATIO) return "bottom";
  return null;
}

function isPageNumberText(text) {
  return /\d/u.test(text) && PAGE_NUMBER_PATTERN.test(text);
}

// Digits are removed so "Chapter 1" and "Chapter 2" count as the same line.
function getRepetitionKey(band, text) {
  const withoutDigits = normalizeSpaces(
    text.toLowerCase().replace(/\d+/gu, ""),
  );
  return withoutDigits === "" ? null : `${band}|${withoutDigits}`;
}

function removeEdgeLines(pageLines, pages) {
  const pagesByKey = new Map();
  const bands = pageLines.map((lines, pageIndex) =>
    lines.map((line) => {
      const band = getEdgeBand(line, pages[pageIndex].height);
      if (band) {
        const key = getRepetitionKey(band, line.text);
        if (key) {
          if (!pagesByKey.has(key)) pagesByKey.set(key, new Set());
          pagesByKey.get(key).add(pageIndex);
        }
      }
      return band;
    })
  );

  const minPages = Math.max(
    REPEATED_LINE_MIN_PAGES,
    Math.ceil(REPEATED_LINE_MIN_PAGE_RATIO * pages.length),
  );

  return pageLines.map((lines, pageIndex) =>
    lines.filter((line, lineIndex) => {
      const band = bands[pageIndex][lineIndex];
      if (!band) return true;
      if (isPageNumberText(line.text)) return false;
      const key = getRepetitionKey(band, line.text);
      return !(key && pagesByKey.get(key).size >= minPages);
    })
  );
}

// ---------------------------------------------------------------------------
// Body statistics
// ---------------------------------------------------------------------------

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

/**
 * Finds what "normal text" looks like in the document: its font size, its
 * font and its line spacing. Everything else is judged against it.
 */
function computeBodyStats(pageLines) {
  const sizeChars = new Map();
  for (const lines of pageLines) {
    for (const line of lines) {
      addCount(sizeChars, line.size, countVisibleChars(line.text));
    }
  }
  const bodySize = mostFrequentKey(sizeChars);

  const fontChars = new Map();
  const distances = [];
  for (const lines of pageLines) {
    lines.forEach((line, index) => {
      if (line.size !== bodySize) return;
      addCount(fontChars, line.fontId, countVisibleChars(line.text));
      const previous = lines[index - 1];
      if (previous?.size === bodySize) {
        const distance = previous.y - line.y;
        if (
          distance >= LEADING_SAMPLE_MIN_RATIO * bodySize &&
          distance <= LEADING_SAMPLE_MAX_RATIO * bodySize
        ) {
          distances.push(distance);
        }
      }
    });
  }

  const leading = distances.length > 0
    ? median(distances)
    : DEFAULT_LEADING_RATIO * (bodySize ?? 0);
  return { bodySize, bodyFontId: mostFrequentKey(fontChars), leading };
}

// ---------------------------------------------------------------------------
// Blocks: headings, paragraphs and list items (architecture 5.1)
// ---------------------------------------------------------------------------

/**
 * Reads the list marker at the start of a line, or null if it has none. A
 * line in a letter sequence ("a." then "b.") is a list item even when it looks
 * like an abbreviation ("a. si.", E-007).
 */
function parseListMarker(text, inLetterSequence = false) {
  const glyph = GLYPH_BULLET_PATTERN.exec(text);
  if (glyph) return { kind: "bullet", rest: text.slice(glyph[0].length) };

  const dash = DASH_BULLET_PATTERN.exec(text);
  if (dash) {
    return { kind: "bullet", weak: true, rest: text.slice(dash[0].length) };
  }

  const number = NUMBER_MARKER_PATTERN.exec(text);
  if (number) {
    return {
      kind: "number",
      label: `${number[1]}.`,
      rest: text.slice(number[0].length),
    };
  }

  const letter = LETTER_MARKER_PATTERN.exec(text);
  // "p. cm." or "s. f." is an abbreviation, not the item "p." of a list
  // (E-005): see LOWERCASE_ABBREVIATION_PATTERN.
  if (
    letter && (inLetterSequence || !LOWERCASE_ABBREVIATION_PATTERN.test(text))
  ) {
    return {
      kind: "letter",
      weak: true,
      label: `${letter[1]}${letter[2]}`,
      rest: text.slice(letter[0].length),
    };
  }
  return null;
}

// A line centered on the page and clearly away from the left margin: a title
// page line, not a justified line of body text (E-004).
function isCenteredLine(line, pageWidth, margin, bodySize) {
  const middle = (line.x + line.xEnd) / 2;
  return line.x - margin >= CENTERED_MIN_INDENT_RATIO * bodySize &&
    Math.abs(middle - pageWidth / 2) <= CENTER_TOLERANCE_RATIO * pageWidth;
}

// The lines of a page that start a run of letter markers: "a." followed by
// "b.", "b." by "c.", and so on. One letter alone gives no way to tell a list
// item from an abbreviation ("s. f."), but two in a row do (E-007).
function findLetterSequenceLines(lines) {
  const sequence = new Set();
  const letterOf = (line) =>
    LETTER_MARKER_PATTERN.exec(line?.text ?? "")?.[1].toLowerCase();
  lines.forEach((line, index) => {
    const letter = letterOf(line);
    const next = letterOf(lines[index + 1]);
    if (letter && next && next.charCodeAt(0) === letter.charCodeAt(0) + 1) {
      sequence.add(line);
      sequence.add(lines[index + 1]);
    }
  });
  return sequence;
}

// Marks, tables, captions and index entries are blocks of their own.
function isStandalone(line) {
  return Boolean(line.kind || line.index);
}

function groupIntoRuns(lines) {
  const runs = [];
  for (const line of lines) {
    const run = runs.at(-1);
    const previous = run?.lines.at(-1);
    const sameStyle = previous && !isStandalone(previous) &&
      !isStandalone(line) && previous.size === line.size &&
      previous.fontId === line.fontId &&
      previous.y - line.y <= RUN_MAX_LEADING_RATIO * line.size;
    if (sameStyle) run.lines.push(line);
    else runs.push({ lines: [line] });
  }
  return runs;
}

/** Marks each run of a page as a heading ("sized" or "font") or as body. */
function classifyRuns(lines, stats) {
  const paragraphGap = stats.leading * PARAGRAPH_GAP_RATIO;
  const runs = groupIntoRuns(lines);

  runs.forEach((run, runIndex) => {
    const first = run.lines[0];
    const last = run.lines.at(-1);
    const text = run.lines.map((line) => line.text).join(" ");
    const sizeRatio = first.size / stats.bodySize;
    run.headingKind = null;
    if (isStandalone(first)) return;

    if (
      sizeRatio >= HEADING_MIN_SIZE_RATIO &&
      run.lines.length <= HEADING_MAX_LINES
    ) {
      run.headingKind = "sized";
      return;
    }

    const previousLine = lines[lines.indexOf(first) - 1];
    const isolated = !previousLine || previousLine.y - first.y > paragraphGap;
    const nextRun = runs[runIndex + 1];
    const startsListSequence = parseListMarker(first.text)?.kind === "number" &&
      nextRun && parseListMarker(nextRun.lines[0].text)?.kind === "number";
    const startsWithBullet = parseListMarker(first.text)?.kind === "bullet";

    if (
      first.fontId !== stats.bodyFontId &&
      run.lines.every((line) =>
        line.fontShare >= FONT_HEADING_MIN_FONT_SHARE
      ) &&
      sizeRatio >= FONT_HEADING_MIN_SIZE_RATIO &&
      run.lines.length <= FONT_HEADING_MAX_LINES &&
      text.length <= FONT_HEADING_MAX_CHARS &&
      !HEADING_REJECT_END_PATTERN.test(last.text) &&
      isolated && !startsWithBullet && !startsListSequence
    ) {
      run.headingKind = "font";
    }
  });
  return runs;
}

function findLeftMargin(lines, bodySize) {
  const counts = new Map();
  for (const line of lines) {
    if (line.size !== bodySize) continue;
    const key = Math.round(line.x / MARGIN_ROUNDING_STEP) *
      MARGIN_ROUNDING_STEP;
    addCount(counts, key, 1);
  }
  // The leftmost position that is common enough, not the most common one: a
  // page that is mostly an indented list still has its margin on the left.
  const mostLines = Math.max(0, ...counts.values());
  const candidates = [...counts]
    .filter(([, count]) => count >= MARGIN_MIN_SHARE * mostLines)
    .map(([key]) => key);
  return candidates.length > 0 ? Math.min(...candidates) : 0;
}

// Where the body lines of a page end on the right (see RIGHT_EDGE_PERCENTILE).
function findRightEdge(lines, bodySize) {
  const ends = lines.filter((line) => line.size === bodySize)
    .map((line) => line.xEnd)
    .sort((a, b) => a - b);
  return ends.length === 0
    ? 0
    : ends[Math.floor(RIGHT_EDGE_PERCENTILE * (ends.length - 1))];
}

// A hanging indent: far enough from the margin to be a list item, but not so
// far that the line is centered text or a block of its own.
function isHangingIndent(x, margin, bodySize) {
  const distance = x - margin;
  return distance > PARAGRAPH_INDENT_RATIO * bodySize &&
    distance <= MAX_LIST_INDENT_RATIO * bodySize;
}

function isBodySized(size, bodySize) {
  const ratio = size / bodySize;
  return ratio >= JOIN_MIN_SIZE_RATIO && ratio <= JOIN_MAX_SIZE_RATIO;
}

/** Adds a line to the text of a block, with the hyphen and URL rules. */
function appendLine(block, line, words) {
  const joined = block.text === ""
    ? { text: line.text, styles: line.styles }
    : joinTexts(block, line, words);
  block.text = joined.text;
  block.styles = joined.styles;
}

function buildStandaloneBlock(line, pageNumber) {
  const common = {
    size: line.size,
    text: line.text,
    styles: line.styles,
    page: pageNumber,
    special: true,
  };
  if (line.index) {
    return {
      ...common,
      type: "list_item",
      marker: { kind: "bullet", rest: line.text },
    };
  }
  return { ...common, type: line.kind === "table" ? "table" : "paragraph" };
}

function buildBlocks(pageLines, pages, stats, words) {
  const blocks = [];
  if (stats.bodySize == null) return blocks;
  const paragraphGap = stats.leading * PARAGRAPH_GAP_RATIO;

  pageLines.forEach((lines, pageIndex) => {
    if (lines.length === 0) return;
    const pageNumber = pages[pageIndex].pageNumber;
    const firstBlockOfPage = blocks.length;
    const margin = findLeftMargin(lines, stats.bodySize);
    const textWidth = findRightEdge(lines, stats.bodySize) - margin;
    const pageWidth = pages[pageIndex].width;
    const leftEdge = Math.min(...lines.map((line) => line.x));
    const isCentered = (line) =>
      isCenteredLine(line, pageWidth, leftEdge, stats.bodySize);
    const runs = classifyRuns(lines, stats);
    const letterSequenceLines = findLetterSequenceLines(lines);

    let current = null;
    let previousLine = null;
    let previousWasCenteredOwn = false;

    for (const run of runs) {
      if (isStandalone(run.lines[0])) {
        blocks.push(buildStandaloneBlock(run.lines[0], pageNumber));
        current = null;
        previousLine = null;
        previousWasCenteredOwn = false;
        continue;
      }

      if (run.headingKind) {
        const heading = {
          type: "heading",
          kind: run.headingKind,
          size: run.lines[0].size,
          fontId: run.lines[0].fontId,
          centered: run.lines.length === 1 && isCentered(run.lines[0]),
          text: "",
          styles: [],
          page: pageNumber,
        };
        for (const line of run.lines) appendLine(heading, line, words);
        blocks.push(heading);
        current = null;
        previousLine = run.lines.at(-1);
        previousWasCenteredOwn = false;
        continue;
      }

      for (const line of run.lines) {
        const gap = previousLine ? previousLine.y - line.y : Infinity;
        const indented =
          line.x - margin > PARAGRAPH_INDENT_RATIO * stats.bodySize;
        // A URL cut after a dot is not a closed sentence: it goes on (E-008).
        const closesSentence = previousLine &&
          SENTENCE_END_PATTERN.test(previousLine.text) &&
          !continuesUrl(previousLine.text, line.text);
        const previousIsShort = previousLine &&
          textWidth - (previousLine.xEnd - margin) >
            SHORT_LINE_SHORTFALL_RATIO * textWidth;
        const previousStopsShort = closesSentence && previousIsShort;
        // Two indented lines in a row, the first one short, are two items of
        // an indented list even without a closing sign.
        const previousIsShortIndentedItem =
          isHangingIndent(line.x, margin, stats.bodySize) && previousIsShort &&
          previousLine.size === line.size && current?.type === "paragraph" &&
          isHangingIndent(previousLine.x, margin, stats.bodySize);
        const marker = parseListMarker(
          line.text,
          letterSequenceLines.has(line),
        );
        // An indented line that opens with an empty item is a list item whose
        // bullet was drawn instead of written (checked again below).
        // The empty item also shows up where the font changes inside a
        // paragraph, so a line that follows an unfinished full line is the
        // rest of that line's block.
        const goesOnFromPrevious = current && gap <= paragraphGap &&
          !closesSentence && !previousIsShort;
        // A centered line is a paragraph of its own, unless it merely goes on
        // from a full line above, and so is the line that follows it (E-004).
        const isCenteredOwn = isCentered(line) &&
          (!goesOnFromPrevious || previousWasCenteredOwn);
        const isOwnParagraph = isCenteredOwn || previousWasCenteredOwn;
        const startsDrawnBullet = !marker && line.startsWithEmptyItem &&
          !goesOnFromPrevious &&
          isBodySized(line.size, stats.bodySize) &&
          isHangingIndent(line.x, margin, stats.bodySize);

        const startsNewParagraph = !current || gap > paragraphGap ||
          previousStopsShort || previousIsShortIndentedItem ||
          startsDrawnBullet || isOwnParagraph ||
          (current.type === "paragraph" && indented && closesSentence);
        // A letter ("s. f.") or a dash can also start a line that merely
        // wraps a sentence (E-005). With no sign of a new item (normal gap,
        // same indent as the line above, full line above that does not close
        // a sentence) the line goes on from the previous one.
        // A list item whose lines all start at the same x gives no way to tell
        // a wrapped line from a new item, so there it stays a new item.
        const continuesPrevious = marker?.weak && goesOnFromPrevious &&
          Math.abs(line.x - previousLine.x) <= MARGIN_ROUNDING_STEP &&
          (current.type !== "list_item" ||
            line.x - current.firstX > MARGIN_ROUNDING_STEP);
        const opensListItem = marker && !continuesPrevious && (
          marker.kind !== "letter" || startsNewParagraph ||
          current?.type === "list_item"
        );

        if (opensListItem) {
          current = {
            type: "list_item",
            marker,
            firstX: line.x,
            size: line.size,
            text: marker.rest,
            styles: line.styles.slice(line.text.length - marker.rest.length),
            page: pageNumber,
          };
          blocks.push(current);
        } else if (startsDrawnBullet) {
          // The first line of a page can be the rest of an item cut by the
          // page break.
          const joined = current
            ? null
            : tryJoinAcrossPages(blocks, line, pageNumber, stats, words);
          if (joined) {
            current = joined;
          } else {
            current = {
              type: "list_item",
              marker: { kind: "bullet", rest: line.text },
              drawnBulletX: line.x,
              size: line.size,
              text: line.text,
              styles: line.styles,
              page: pageNumber,
            };
            blocks.push(current);
          }
        } else if (startsNewParagraph) {
          const joined = tryJoinAcrossPages(
            blocks,
            line,
            pageNumber,
            stats,
            words,
          );
          if (joined) {
            current = joined;
          } else {
            current = {
              type: "paragraph",
              size: line.size,
              text: line.text,
              styles: line.styles,
              minX: line.x,
              page: pageNumber,
            };
            blocks.push(current);
          }
        } else {
          appendLine(current, line, words);
          if (current.type === "paragraph") {
            current.minX = Math.min(current.minX, line.x);
          } else if (
            current.drawnBulletX !== undefined &&
            line.x < current.drawnBulletX - MARGIN_ROUNDING_STEP
          ) {
            // The next line goes back to the margin: it was a paragraph with
            // an indented first line, not a hanging list item.
            current.type = "paragraph";
            current.minX = line.x;
            delete current.marker;
            delete current.drawnBulletX;
          }
        }
        previousLine = line;
        previousWasCenteredOwn = isCenteredOwn;
      }
    }
    turnIndentedParagraphsIntoList(blocks, firstBlockOfPage, margin, stats);
  });
  return blocks;
}

/**
 * Two or more paragraphs in a row that sit indented by the same amount, in
 * every line, are the items of a list whose bullets left no text behind.
 */
function turnIndentedParagraphsIntoList(blocks, firstIndex, margin, stats) {
  const isIndented = (block) =>
    block.type === "paragraph" && isBodySized(block.size, stats.bodySize) &&
    isHangingIndent(block.minX, margin, stats.bodySize);

  let index = firstIndex;
  while (index < blocks.length) {
    let end = index;
    while (
      end < blocks.length && isIndented(blocks[end]) &&
      Math.abs(blocks[end].minX - blocks[index].minX) <= MARGIN_ROUNDING_STEP
    ) {
      end++;
    }
    if (end - index >= MIN_INDENTED_LIST_ITEMS) {
      for (let item = index; item < end; item++) {
        const block = blocks[item];
        block.type = "list_item";
        block.marker = { kind: "bullet", rest: block.text };
      }
    }
    index = Math.max(end, index + 1);
  }
}

// The last body-sized block of the previous page. Small text at the bottom
// of that page, such as footnotes, is skipped: the paragraph goes on after it.
function findBlockToJoin(blocks, pageNumber, stats) {
  for (let index = blocks.length - 1; index >= 0; index--) {
    const block = blocks[index];
    if (
      block.page !== pageNumber - 1 || block.type === "heading" || block.special
    ) {
      return null;
    }
    if (isBodySized(block.size, stats.bodySize)) return block;
  }
  return null;
}

/**
 * A paragraph cut by a page break: the previous page ended without a closing
 * sign and this page starts in lowercase, or a URL cut by the break. Returns
 * the block to keep filling, or null if the line starts a new paragraph.
 */
function tryJoinAcrossPages(blocks, line, pageNumber, stats, words) {
  const target = findBlockToJoin(blocks, pageNumber, stats);
  if (!target || !isBodySized(line.size, stats.bodySize)) return null;
  // A URL cut by the page break goes on whatever follows: it ends in a dot or
  // starts in uppercase without closing a sentence (E-008).
  const cutsUrl = continuesUrl(target.text, line.text);
  if (
    !cutsUrl && (SENTENCE_END_PATTERN.test(target.text) ||
      !LOWERCASE_START_PATTERN.test(line.text))
  ) {
    return null;
  }
  appendLine(target, line, words);
  target.page = pageNumber;
  return target;
}

// A heading with a section label ("A. Title", "2. Title") whose next block is
// a bigger heading: the bigger one is the content of that section (the title
// of the work in a proposal), not a title above it (E-003).
function findNestedHeadings(blocks) {
  const nested = new Set();
  blocks.forEach((block, index) => {
    const previous = blocks[index - 1];
    if (
      block.type === "heading" && previous?.type === "heading" &&
      block.size > previous.size && !nested.has(previous) &&
      /^(number|letter)$/u.test(parseListMarker(previous.text)?.kind ?? "")
    ) {
      nested.add(block);
    }
  });
  return nested;
}

/**
 * Headings that are bigger than the body get the first levels, the biggest
 * being level 1. Headings that differ only by font come after them: bigger
 * size first, then the style that shows up first in the document.
 *
 * Two exceptions follow the order of the document (E-003). A first heading
 * centered on the page, with the style of the sections that follow, is the
 * title of the document: level 1, with the rest one level down. A bigger
 * heading right under a heading with a section label is one level deeper than
 * that heading.
 */
function assignHeadingLevels(blocks) {
  const headings = blocks.filter((block) => block.type === "heading");
  const nested = findNestedHeadings(blocks);
  const ranked = headings.filter((block) => !nested.has(block));

  const first = blocks[0];
  const hasTitle = first?.type === "heading" && first.kind === "font" &&
    first.centered && ranked.length > 1;
  const titleOffset = hasTitle ? 1 : 0;
  const rankedBelowTitle = hasTitle ? ranked.slice(1) : ranked;

  const sizedSizes = [
    ...new Set(
      rankedBelowTitle.filter((block) => block.kind === "sized")
        .map((block) => block.size),
    ),
  ].sort((a, b) => b - a);

  const fontStyles = [];
  for (const block of rankedBelowTitle) {
    const key = `${block.size}|${block.fontId}`;
    if (
      block.kind === "font" && !fontStyles.some((style) => style.key === key)
    ) {
      fontStyles.push({ key, size: block.size });
    }
  }
  // The sort is stable, so equal sizes keep the order of first appearance.
  fontStyles.sort((a, b) => b.size - a.size);

  let previousHeading = null;
  for (const block of headings) {
    let level;
    if (hasTitle && block === first) {
      level = 1;
    } else if (nested.has(block)) {
      level = previousHeading.level + 1;
    } else if (block.kind === "sized") {
      level = titleOffset + sizedSizes.indexOf(block.size) + 1;
    } else {
      level = titleOffset + sizedSizes.length + 1 +
        fontStyles.findIndex((style) =>
          style.key === `${block.size}|${block.fontId}`
        );
    }
    block.level = Math.min(level, HEADING_MAX_LEVEL);
    previousHeading = block;
  }
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

// Text that would turn into other Markdown by accident gets a backslash at
// its start (see renderStyled).
function renderText(block, stats, options = {}) {
  return renderStyled(block.text, block.styles, {
    bodyFontId: stats.bodyFontId,
    escapeStart: MARKDOWN_BLOCK_START_PATTERN.test(block.text),
    ...options,
  });
}

function renderBlock(block, stats) {
  switch (block.type) {
    case "heading":
      return `${"#".repeat(block.level)} ${
        renderText(block, stats, { formats: false })
      }`;
    case "list_item": {
      const text = renderText(block, stats);
      if (block.marker.kind === "number") {
        return `${block.marker.label} ${text}`;
      }
      if (block.marker.kind === "letter") {
        return `- ${block.marker.label} ${text}`;
      }
      return `- ${text}`;
    }
    case "table":
      return block.text;
    case "footnote":
      return `[^${block.number}]: ${
        renderText(block, stats, { escapeStart: false })
      }`;
    default:
      return renderText(block, stats);
  }
}

// Numbered and bulleted lists that follow each other stay separate lists.
function getListFamily(block) {
  return block.marker.kind === "number" ? "number" : "bullet";
}

function renderBlocks(blocks, stats) {
  let output = "";
  blocks.forEach((block, index) => {
    if (index > 0) {
      const previous = blocks[index - 1];
      const bothItems = block.type === "list_item" &&
        previous.type === "list_item" &&
        getListFamily(block) === getListFamily(previous);
      output += bothItems ? "\n" : "\n\n";
    }
    output += renderBlock(block, stats);
  });
  return output === "" ? "" : `${output}\n`;
}
