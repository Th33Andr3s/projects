// Pure conversion logic: pages of positioned text in, Markdown out. It knows
// nothing about the screen or about pdf.js (architecture, section 2), so it
// can be tested with pages written by hand.
//
// Input page format (architecture, section 4):
//   { pageNumber, width, height, items: [{ text, x, y, width, fontSize,
//     fontId, endsLine }] }
// with x and y in points, y growing upwards from the bottom of the page.

import {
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
  WORD_GAP_RATIO,
} from "./conversion_settings.js";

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
const LOWERCASE_START_PATTERN = /^\p{Ll}/u;
const MARKDOWN_BLOCK_START_PATTERN = /^(#{1,6}(?=\s|$)|[>*+=|_`~])/u;

/**
 * Converts the pages of a PDF into Markdown.
 *
 * @param {Array} pages Pages in the format described at the top of the file.
 * @returns {{markdown: string, totalPages: number, pagesWithoutText: number}}
 *   `pagesWithoutText` counts the pages that had no text at all, so the caller
 *   can tell a scanned PDF (all pages) from a mixed one (some pages).
 */
export function convertPagesToMarkdown(pages) {
  const pageLines = pages.map(buildLines);
  const pagesWithoutText = pageLines.filter((lines) => lines.length === 0)
    .length;

  const cleanLines = removeEdgeLines(pageLines, pages);
  const stats = computeBodyStats(cleanLines);
  const blocks = buildBlocks(cleanLines, pages, stats);
  assignHeadingLevels(blocks);

  return {
    markdown: renderBlocks(blocks),
    totalPages: pages.length,
    pagesWithoutText,
  };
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

/** Groups the text items of a page into lines, ordered from top to bottom. */
function buildLines(page) {
  const items = page.items
    .filter((item) => typeof item.text === "string")
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const groups = [];
  for (const item of items) {
    const group = groups.at(-1);
    const tolerance = LINE_BASELINE_TOLERANCE_RATIO *
      Math.max(group?.maxSize ?? 0, item.fontSize);
    if (group && group.anchorY - item.y <= tolerance) {
      group.items.push(item);
      group.maxSize = Math.max(group.maxSize, item.fontSize);
    } else {
      groups.push({ anchorY: item.y, maxSize: item.fontSize, items: [item] });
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

  let text = "";
  let previous = null;
  for (const item of items) {
    if (previous) {
      const gap = item.x - (previous.x + previous.width);
      const gapLimit = WORD_GAP_RATIO *
        Math.max(previous.fontSize, item.fontSize);
      const spaceAlready = /\s$/u.test(text) || /^\s/u.test(item.text);
      if (gap > gapLimit && !spaceAlready) text += " ";
    }
    text += item.text;
    previous = item;
  }

  text = normalizeSpaces(text);
  if (text === "") return null;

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

  return {
    text,
    pageNumber,
    x: left,
    xEnd: right,
    startsWithEmptyItem,
    y: baselineY,
    size: mostFrequentKey(sizeChars),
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

/** Reads the list marker at the start of a line, or null if it has none. */
function parseListMarker(text) {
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
  if (letter && !LOWERCASE_ABBREVIATION_PATTERN.test(text)) {
    return {
      kind: "letter",
      weak: true,
      label: `${letter[1]}${letter[2]}`,
      rest: text.slice(letter[0].length),
    };
  }
  return null;
}

function groupIntoRuns(lines) {
  const runs = [];
  for (const line of lines) {
    const run = runs.at(-1);
    const previous = run?.lines.at(-1);
    const sameStyle = previous && previous.size === line.size &&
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

function buildBlocks(pageLines, pages, stats) {
  const blocks = [];
  if (stats.bodySize == null) return blocks;
  const paragraphGap = stats.leading * PARAGRAPH_GAP_RATIO;

  pageLines.forEach((lines, pageIndex) => {
    if (lines.length === 0) return;
    const pageNumber = pages[pageIndex].pageNumber;
    const firstBlockOfPage = blocks.length;
    const margin = findLeftMargin(lines, stats.bodySize);
    const textWidth = findRightEdge(lines, stats.bodySize) - margin;
    const runs = classifyRuns(lines, stats);

    let current = null;
    let previousLine = null;

    for (const run of runs) {
      if (run.headingKind) {
        blocks.push({
          type: "heading",
          kind: run.headingKind,
          size: run.lines[0].size,
          fontId: run.lines[0].fontId,
          text: run.lines.map((line) => line.text).join(" "),
          page: pageNumber,
        });
        current = null;
        previousLine = run.lines.at(-1);
        continue;
      }

      for (const line of run.lines) {
        const gap = previousLine ? previousLine.y - line.y : Infinity;
        const indented =
          line.x - margin > PARAGRAPH_INDENT_RATIO * stats.bodySize;
        const closesSentence = previousLine &&
          SENTENCE_END_PATTERN.test(previousLine.text);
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
        const marker = parseListMarker(line.text);
        // An indented line that opens with an empty item is a list item whose
        // bullet was drawn instead of written (checked again below).
        // The empty item also shows up where the font changes inside a
        // paragraph, so a line that follows an unfinished full line is the
        // rest of that line's block.
        const goesOnFromPrevious = current && gap <= paragraphGap &&
          !closesSentence && !previousIsShort;
        const startsDrawnBullet = !marker && line.startsWithEmptyItem &&
          !goesOnFromPrevious &&
          isBodySized(line.size, stats.bodySize) &&
          isHangingIndent(line.x, margin, stats.bodySize);

        const startsNewParagraph = !current || gap > paragraphGap ||
          previousStopsShort || previousIsShortIndentedItem ||
          startsDrawnBullet ||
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
            page: pageNumber,
          };
          blocks.push(current);
        } else if (startsDrawnBullet) {
          // The first line of a page can be the rest of an item cut by the
          // page break.
          const joined = current
            ? null
            : tryJoinAcrossPages(blocks, line, pageNumber, stats);
          if (joined) {
            current = joined;
          } else {
            current = {
              type: "list_item",
              marker: { kind: "bullet", rest: line.text },
              drawnBulletX: line.x,
              size: line.size,
              text: line.text,
              page: pageNumber,
            };
            blocks.push(current);
          }
        } else if (startsNewParagraph) {
          const joined = tryJoinAcrossPages(blocks, line, pageNumber, stats);
          if (joined) {
            current = joined;
          } else {
            current = {
              type: "paragraph",
              size: line.size,
              text: line.text,
              minX: line.x,
              page: pageNumber,
            };
            blocks.push(current);
          }
        } else {
          current.text += ` ${line.text}`;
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
    if (block.page !== pageNumber - 1 || block.type === "heading") return null;
    if (isBodySized(block.size, stats.bodySize)) return block;
  }
  return null;
}

/**
 * A paragraph cut by a page break: the previous page ended without a closing
 * sign and this page starts in lowercase. Returns the block to keep filling,
 * or null if the line starts a new paragraph.
 */
function tryJoinAcrossPages(blocks, line, pageNumber, stats) {
  const target = findBlockToJoin(blocks, pageNumber, stats);
  if (
    !target || SENTENCE_END_PATTERN.test(target.text) ||
    !LOWERCASE_START_PATTERN.test(line.text) ||
    !isBodySized(line.size, stats.bodySize)
  ) {
    return null;
  }
  target.text += ` ${line.text}`;
  target.page = pageNumber;
  return target;
}

/**
 * Headings that are bigger than the body get the first levels, the biggest
 * being level 1. Headings that differ only by font come after them: bigger
 * size first, then the style that shows up first in the document.
 */
function assignHeadingLevels(blocks) {
  const headings = blocks.filter((block) => block.type === "heading");

  const sizedSizes = [
    ...new Set(
      headings.filter((block) => block.kind === "sized")
        .map((block) => block.size),
    ),
  ].sort((a, b) => b - a);

  const fontStyles = [];
  for (const block of headings) {
    const key = `${block.size}|${block.fontId}`;
    if (
      block.kind === "font" && !fontStyles.some((style) => style.key === key)
    ) {
      fontStyles.push({ key, size: block.size });
    }
  }
  // The sort is stable, so equal sizes keep the order of first appearance.
  fontStyles.sort((a, b) => b.size - a.size);

  for (const block of headings) {
    const level = block.kind === "sized"
      ? sizedSizes.indexOf(block.size) + 1
      : sizedSizes.length + 1 +
        fontStyles.findIndex((style) =>
          style.key === `${block.size}|${block.fontId}`
        );
    block.level = Math.min(level, HEADING_MAX_LEVEL);
  }
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

// Text that would turn into other Markdown by accident gets a backslash.
function escapeBlockStart(text) {
  return text.replace(MARKDOWN_BLOCK_START_PATTERN, "\\$1");
}

function renderBlock(block) {
  switch (block.type) {
    case "heading":
      return `${"#".repeat(block.level)} ${escapeBlockStart(block.text)}`;
    case "list_item": {
      const text = escapeBlockStart(block.text);
      if (block.marker.kind === "number") {
        return `${block.marker.label} ${text}`;
      }
      if (block.marker.kind === "letter") {
        return `- ${block.marker.label} ${text}`;
      }
      return `- ${text}`;
    }
    default:
      return escapeBlockStart(block.text);
  }
}

// Numbered and bulleted lists that follow each other stay separate lists.
function getListFamily(block) {
  return block.marker.kind === "number" ? "number" : "bullet";
}

function renderBlocks(blocks) {
  let output = "";
  blocks.forEach((block, index) => {
    if (index > 0) {
      const previous = blocks[index - 1];
      const bothItems = block.type === "list_item" &&
        previous.type === "list_item" &&
        getListFamily(block) === getListFamily(previous);
      output += bothItems ? "\n" : "\n\n";
    }
    output += renderBlock(block);
  });
  return output === "" ? "" : `${output}\n`;
}
