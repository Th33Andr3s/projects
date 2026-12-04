// Regions of a page that are not plain text: tables, images and figures
// (RF-13 and RF-14, architecture sections 5.6 and 5.7). Pure logic: it works
// on the boxes and the text that the reader gives (see markdown_converter.js
// for the page format), never on pdf.js.
//
// Boxes are `{x, y, width, height}` with `y` the bottom edge, growing upwards.

import {
  BOX_MERGE_TOLERANCE,
  CAPTION_BLOCK_GAP_RATIO,
  CAPTION_LINE_GAP_RATIO,
  CAPTION_MAX_GAP_RATIO,
  CAPTION_MAX_LINES,
  FIGURE_CAPTION_WORDS,
  FIGURE_MERGE_GAP,
  FIGURE_MIN_SHAPE_SIDE,
  FULL_PAGE_IMAGE_RATIO,
  LINE_ALIGN_TOLERANCE,
  LINE_BASELINE_TOLERANCE_RATIO,
  LINE_MAX_THICKNESS,
  LINE_MIN_LENGTH,
  MIN_IMAGE_AREA,
  MIN_IMAGE_SIDE,
  PAGE_EDGE_BAND_RATIO,
  REPEATED_LINE_MIN_PAGE_RATIO,
  REPEATED_LINE_MIN_PAGES,
  TABLE_CAPTION_WORDS,
  TABLE_CELL_PARAGRAPH_GAP_RATIO,
  TABLE_COLUMN_TOLERANCE,
  TABLE_MAX_PAGE_AREA_RATIO,
  TABLE_MIN_COLUMNS,
  TABLE_MIN_ROWS,
  TABLE_ROW_GAP_RATIO,
} from "./conversion_settings.js";
import { assembleLine, collapseWhitespace } from "./inline_text.js";

// How far the glyphs of a line reach above and below its baseline, as a share
// of the font size. Used to find the space between a caption and a figure.
const ASCENT_RATIO = 0.8;
const DESCENT_RATIO = 0.25;
// Two lines are one if their baselines are this close, as a share of the font
// size (the same rule the converter uses for the lines of the page).
const SAME_LINE_RATIO = LINE_BASELINE_TOLERANCE_RATIO;
const HEADER_SEPARATOR = "---";
const PIPE_PATTERN = /\|/gu;
const ACCENT_PATTERN = /\p{M}/gu;
const ALIGNED_LABEL_ONLY_PATTERN = /[.:]$/u;

function top(box) {
  return box.y + box.height;
}

function right(box) {
  return box.x + box.width;
}

function unionBox(boxes) {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map(right)) - x,
    height: Math.max(...boxes.map(top)) - y,
  };
}

// Distance between two boxes along each axis; 0 or less means they overlap.
function boxGap(first, second) {
  return Math.max(
    first.x - right(second),
    second.x - right(first),
    first.y - top(second),
    second.y - top(first),
  );
}

/** Groups boxes that overlap or are closer than `tolerance`; one box per group. */
function mergeBoxes(boxes, tolerance) {
  const groups = boxes.map((box) => ({ members: [box], box }));
  let merged = true;
  while (merged) {
    merged = false;
    for (let first = 0; first < groups.length && !merged; first++) {
      for (let second = first + 1; second < groups.length; second++) {
        if (boxGap(groups[first].box, groups[second].box) <= tolerance) {
          const members = [...groups[first].members, ...groups[second].members];
          groups.splice(second, 1);
          groups[first] = { members, box: unionBox(members) };
          merged = true;
          break;
        }
      }
    }
  }
  return groups.map((group) => group.box);
}

// ---------------------------------------------------------------------------
// Tables (RF-14)
// ---------------------------------------------------------------------------

function collectRules(shapes) {
  const horizontals = [];
  const verticals = [];
  for (const shape of shapes) {
    if (shape.height <= LINE_MAX_THICKNESS && shape.width >= LINE_MIN_LENGTH) {
      horizontals.push({
        x1: shape.x,
        x2: right(shape),
        y: shape.y + shape.height / 2,
      });
    } else if (
      shape.width <= LINE_MAX_THICKNESS && shape.height >= LINE_MIN_LENGTH
    ) {
      verticals.push({
        x: shape.x + shape.width / 2,
        y1: shape.y,
        y2: top(shape),
      });
    }
  }
  return { horizontals, verticals };
}

// Lines that touch each other form one component (a grid, or a rule that was
// drawn in several segments).
function findComponents(horizontals, verticals) {
  const lines = [
    ...horizontals.map((line) => ({
      kind: "h",
      line,
      box: { x: line.x1, y: line.y, width: line.x2 - line.x1, height: 0 },
    })),
    ...verticals.map((line) => ({
      kind: "v",
      line,
      box: { x: line.x, y: line.y1, width: 0, height: line.y2 - line.y1 },
    })),
  ];
  const parent = lines.map((_, index) => index);
  const find = (index) => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  for (let first = 0; first < lines.length; first++) {
    for (let second = first + 1; second < lines.length; second++) {
      if (boxGap(lines[first].box, lines[second].box) <= LINE_ALIGN_TOLERANCE) {
        parent[find(first)] = find(second);
      }
    }
  }
  const components = new Map();
  lines.forEach((entry, index) => {
    const root = find(index);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(entry);
  });
  return [...components.values()].map((entries) => ({
    horizontals: entries.filter((entry) => entry.kind === "h").map((entry) =>
      entry.line
    ),
    verticals: entries.filter((entry) => entry.kind === "v").map((entry) =>
      entry.line
    ),
    box: unionBox(entries.map((entry) => entry.box)),
  }));
}

// Values closer than the tolerance are one value. Returns them sorted.
function clusterValues(values, tolerance) {
  const sorted = [...values].sort((a, b) => a - b);
  const clusters = [];
  for (const value of sorted) {
    const last = clusters.at(-1);
    if (last && value - last.at(-1) <= tolerance) last.push(value);
    else clusters.push([value]);
  }
  return clusters.map((cluster) =>
    cluster.reduce((sum, value) => sum + value, 0) / cluster.length
  );
}

// The x positions where the columns of a drawn table are separated: the
// vertical lines, the ends of the table, and the places where the segments of
// a horizontal rule meet.
function findColumnEdges(horizontals, verticals, box) {
  const edges = [box.x, right(box), ...verticals.map((line) => line.x)];
  const byLevel = new Map();
  for (const rule of horizontals) {
    const level = Math.round(rule.y / LINE_ALIGN_TOLERANCE);
    if (!byLevel.has(level)) byLevel.set(level, []);
    byLevel.get(level).push(rule);
  }
  for (const rules of byLevel.values()) {
    const sorted = [...rules].sort((a, b) => a.x1 - b.x1);
    for (let index = 1; index < sorted.length; index++) {
      if (sorted[index].x1 - sorted[index - 1].x2 <= LINE_ALIGN_TOLERANCE) {
        edges.push((sorted[index].x1 + sorted[index - 1].x2) / 2);
      }
    }
  }
  return clusterValues(edges, LINE_ALIGN_TOLERANCE * 2);
}

// Candidate tables: grids (lines that touch, with vertical ones), and groups
// of horizontal rules with the same extent (the style with no vertical lines).
function findTableCandidates(shapes) {
  const { horizontals, verticals } = collectRules(shapes);
  const components = findComponents(horizontals, verticals);
  const candidates = [];
  const ruleOnly = [];
  for (const component of components) {
    if (component.verticals.length > 0 && component.horizontals.length >= 2) {
      candidates.push(component);
    } else if (component.verticals.length === 0) {
      ruleOnly.push(component);
    }
  }

  const groups = [];
  for (const rule of ruleOnly) {
    const group = groups.find((other) =>
      Math.abs(other.box.x - rule.box.x) <= LINE_ALIGN_TOLERANCE &&
      Math.abs(right(other.box) - right(rule.box)) <= LINE_ALIGN_TOLERANCE
    );
    if (group) group.rules.push(rule);
    else groups.push({ box: rule.box, rules: [rule] });
  }
  for (const group of groups) {
    if (group.rules.length < 2) continue;
    candidates.push({
      horizontals: group.rules.flatMap((rule) => rule.horizontals),
      verticals: [],
      box: unionBox(group.rules.map((rule) => rule.box)),
    });
  }
  return candidates;
}

function groupItemsIntoLines(items) {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const item of sorted) {
    const line = lines.at(-1);
    const tolerance = SAME_LINE_RATIO *
      Math.max(line?.size ?? 0, item.fontSize);
    if (line && line.y - item.y <= tolerance) {
      line.items.push(item);
      line.size = Math.max(line.size, item.fontSize);
    } else {
      lines.push({ y: item.y, size: item.fontSize, items: [item] });
    }
  }
  return lines;
}

// The text of a cell: its lines joined with a space, and its paragraphs (a
// bigger gap) with a line break.
function buildCellText(items) {
  if (items.length === 0) return "";
  const lines = groupItemsIntoLines(items);
  let text = "";
  lines.forEach((line, index) => {
    const assembled = assembleLine(line.items);
    const lineText = collapseWhitespace(assembled.text, assembled.styles).text;
    if (lineText === "") return;
    if (text !== "") {
      const gap = lines[index - 1].y - line.y;
      text += gap > TABLE_CELL_PARAGRAPH_GAP_RATIO * line.size ? "<br>" : " ";
    }
    text += lineText;
  });
  return text.replace(PIPE_PATTERN, "\\|");
}

/** The Markdown of a table: a header row, a separator and the rows. */
export function tableToMarkdown(rows, hasHeader) {
  const width = rows[0].length;
  const header = hasHeader ? rows[0] : Array(width).fill("");
  const body = hasHeader ? rows.slice(1) : rows;
  const toLine = (cells) => `| ${cells.join(" | ")} |`;
  return [
    toLine(header),
    toLine(Array(width).fill(HEADER_SEPARATOR)),
    ...body.map(toLine),
  ].join("\n");
}

function buildTable(candidate, items, page) {
  const region = candidate.box;
  const levels = clusterValues(
    candidate.horizontals.map((rule) => rule.y),
    LINE_ALIGN_TOLERANCE,
  ).sort((a, b) => b - a);
  const edges = findColumnEdges(
    candidate.horizontals,
    candidate.verticals,
    region,
  );
  const columnCount = edges.length - 1;
  if (levels.length < 2 || columnCount < TABLE_MIN_COLUMNS) return null;
  if (
    region.width * region.height >
      TABLE_MAX_PAGE_AREA_RATIO * page.width * page.height
  ) {
    return null;
  }

  const inside = items.filter((item) =>
    item.text.trim() !== "" &&
    item.x >= region.x - TABLE_COLUMN_TOLERANCE &&
    item.x <= right(region) + TABLE_COLUMN_TOLERANCE &&
    item.y < levels[0] && item.y > levels.at(-1) - LINE_ALIGN_TOLERANCE
  );
  if (inside.length === 0) return null;

  const columnOf = (item) => {
    let column = 0;
    for (let index = 1; index < columnCount; index++) {
      if (item.x + TABLE_COLUMN_TOLERANCE >= edges[index]) column = index;
    }
    return column;
  };

  const bandOf = (item) => {
    let band = 0;
    while (band < levels.length - 2 && item.y < levels[band + 1]) band++;
    return band;
  };

  // The rows of a band: lines separated by a bigger gap start a new row.
  const rowsOfBand = (bandItems, splitRows) => {
    if (bandItems.length === 0) return [];
    if (!splitRows) return [bandItems];
    const lines = groupItemsIntoLines(bandItems);
    const rows = [[]];
    lines.forEach((line, index) => {
      const gap = index === 0 ? 0 : lines[index - 1].y - line.y;
      if (gap > TABLE_ROW_GAP_RATIO * line.size) rows.push([]);
      rows.at(-1).push(...line.items);
    });
    return rows;
  };

  const bandCount = levels.length - 1;
  const hasHeader = bandCount >= 2;
  const rows = [];
  for (let band = 0; band < bandCount; band++) {
    const bandItems = inside.filter((item) => bandOf(item) === band);
    const splitRows = !(hasHeader && band === 0);
    rows.push(...rowsOfBand(bandItems, splitRows));
  }

  const cellRows = rows.map((rowItems) =>
    Array.from(
      { length: columnCount },
      (_, column) =>
        buildCellText(rowItems.filter((item) => columnOf(item) === column)),
    )
  ).filter((cells) => cells.some((cell) => cell !== ""));

  const usedColumns = Array.from(
    { length: columnCount },
    (_, column) => cellRows.some((cells) => cells[column] !== ""),
  ).filter(Boolean).length;
  if (cellRows.length < TABLE_MIN_ROWS || usedColumns < TABLE_MIN_COLUMNS) {
    return null;
  }

  return {
    top: levels[0],
    bottom: levels.at(-1),
    box: region,
    markdown: tableToMarkdown(cellRows, hasHeader),
    items: inside,
  };
}

/**
 * Finds the tables of a page: grids and groups of rules. A table needs at
 * least two columns and two rows, and takes its text out of the page.
 *
 * @param {{items: Array, shapes: Array, width: number, height: number}} page
 * @returns {{tables: Array<{top: number, bottom: number, box: object,
 *   markdown: string}>, items: Array}} The tables and the text items that are
 *   not part of any of them.
 */
export function extractTables(page) {
  const tables = [];
  let remaining = page.items;
  if (page.shapes.length === 0) return { tables, items: remaining };

  for (const candidate of findTableCandidates(page.shapes)) {
    const table = buildTable(candidate, remaining, page);
    if (!table) continue;
    const taken = new Set(table.items);
    remaining = remaining.filter((item) => !taken.has(item));
    tables.push({
      top: table.top,
      bottom: table.bottom,
      box: table.box,
      markdown: table.markdown,
    });
  }
  return { tables, items: remaining };
}

// ---------------------------------------------------------------------------
// Captions (RF-13, RF-14)
// ---------------------------------------------------------------------------

function normalizeForMatching(text) {
  return text.normalize("NFD").replace(ACCENT_PATTERN, "").toLowerCase();
}

function buildCaptionPattern(words, labelOnly) {
  const label = String.raw`(?:${words.join("|")})\.?\s*\d+(?:[.-]\d+)*`;
  return new RegExp(
    labelOnly
      ? `^${label}\\s*[.:]?$`
      : `^${label}\\s*(?:[.:\\u2013\\u2014-]|$)`,
    "u",
  );
}

const FIGURE_CAPTION_PATTERN = buildCaptionPattern(FIGURE_CAPTION_WORDS, false);
const TABLE_CAPTION_PATTERN = buildCaptionPattern(TABLE_CAPTION_WORDS, false);
const FIGURE_LABEL_ONLY_PATTERN = buildCaptionPattern(
  FIGURE_CAPTION_WORDS,
  true,
);
const TABLE_LABEL_ONLY_PATTERN = buildCaptionPattern(TABLE_CAPTION_WORDS, true);
const SENTENCE_END_PATTERN = /[.!?\u{2026}]["'\u{201D}\u{2019}\u{BB})\]]*$/u;

// A closing bracket in a caption would end the mark `[Imagen: ...]` early
// (O-5).
const CLOSING_BRACKET_PATTERN = /\]/gu;

function getCaptionKind(text) {
  const normalized = normalizeForMatching(text);
  if (FIGURE_CAPTION_PATTERN.test(normalized)) {
    return {
      kind: "figure",
      labelOnly: FIGURE_LABEL_ONLY_PATTERN.test(normalized),
    };
  }
  if (TABLE_CAPTION_PATTERN.test(normalized)) {
    return {
      kind: "table",
      labelOnly: TABLE_LABEL_ONLY_PATTERN.test(normalized),
    };
  }
  return null;
}

/**
 * Finds the captions of figures and tables ("Figura 1", "Tabla 2. Título"):
 * a line that starts a block, with the lines that go on from it.
 *
 * @param {Array} lines Lines of the page, from top to bottom.
 * @param {number} leading Normal distance between two lines of the body.
 */
function findCaptions(lines, leading) {
  const captions = [];
  let consumedUntil = -1;
  lines.forEach((line, index) => {
    if (index <= consumedUntil || line.index || line.kind) return;
    const info = getCaptionKind(line.text);
    if (!info) return;
    const previous = lines[index - 1];
    if (previous && previous.y - line.y <= CAPTION_BLOCK_GAP_RATIO * leading) {
      return;
    }

    const members = [line];
    let last = line;
    let closed = !info.labelOnly && SENTENCE_END_PATTERN.test(line.text);
    for (
      let next = index + 1;
      next < lines.length && members.length < CAPTION_MAX_LINES && !closed;
      next++
    ) {
      const candidate = lines[next];
      const goesOn = !candidate.kind && !candidate.index &&
        candidate.size === line.size &&
        last.y - candidate.y <= CAPTION_LINE_GAP_RATIO * line.size &&
        !getCaptionKind(candidate.text);
      if (!goesOn) break;
      members.push(candidate);
      last = candidate;
      closed = SENTENCE_END_PATTERN.test(candidate.text);
    }
    consumedUntil = index + members.length - 1;

    const texts = members.map((member) => member.text);
    const text = info.labelOnly && texts.length > 1
      ? `${texts[0].replace(ALIGNED_LABEL_ONLY_PATTERN, "")}. ${
        texts.slice(1).join(" ")
      }`
      : texts.join(" ");
    captions.push({
      kind: info.kind,
      text,
      lines: members,
      y: line.y,
      top: line.y + ASCENT_RATIO * line.size,
      bottom: last.y - DESCENT_RATIO * last.size,
    });
  });
  return captions;
}

// ---------------------------------------------------------------------------
// Images and figures (RF-13)
// ---------------------------------------------------------------------------

function getImageKey(box) {
  return [box.x, box.y, box.width, box.height].map(Math.round).join("|");
}

function isInEdgeBand(box, pageHeight) {
  const centerY = box.y + box.height / 2;
  return centerY >= pageHeight * (1 - PAGE_EDGE_BAND_RATIO) ||
    centerY <= pageHeight * PAGE_EDGE_BAND_RATIO;
}

/**
 * Finds the images that repeat in the header or the footer of many pages, such
 * as a logo. The same rule as for repeated lines (RF-09).
 *
 * @returns {Set<string>} Keys to give to `planPageRegions`.
 */
export function findRepeatedImages(pages) {
  const pagesByKey = new Map();
  pages.forEach((page, pageIndex) => {
    for (const image of page.images ?? []) {
      if (!isInEdgeBand(image, page.height)) continue;
      const key = getImageKey(image);
      if (!pagesByKey.has(key)) pagesByKey.set(key, new Set());
      pagesByKey.get(key).add(pageIndex);
    }
  });
  const minPages = Math.max(
    REPEATED_LINE_MIN_PAGES,
    Math.ceil(REPEATED_LINE_MIN_PAGE_RATIO * pages.length),
  );
  return new Set(
    [...pagesByKey].filter(([, set]) => set.size >= minPages).map(([key]) =>
      key
    ),
  );
}

function findImageGroups(page, repeatedImages, hasText) {
  const candidates = (page.images ?? []).filter((image) =>
    image.width >= MIN_IMAGE_SIDE && image.height >= MIN_IMAGE_SIDE &&
    image.width * image.height >= MIN_IMAGE_AREA &&
    !repeatedImages.has(getImageKey(image))
  );
  const groups = mergeBoxes(candidates, BOX_MERGE_TOLERANCE);
  const pageArea = page.width * page.height;
  return groups.filter((group) =>
    !(hasText && group.width * group.height >= FULL_PAGE_IMAGE_RATIO * pageArea)
  );
}

// Space between a caption and a region, when the region is below the caption
// (a caption above a figure) or above it (a caption below). Negative or too
// large means they are not next to each other.
function distanceToCaption(caption, region) {
  const caseAbove = caption.bottom - top(region);
  const caseBelow = region.y - caption.top;
  return Math.max(caseAbove, caseBelow);
}

function isNear(distance, maxDistance) {
  return distance >= -BOX_MERGE_TOLERANCE && distance <= maxDistance;
}

// The drawn pieces of a figure (boxes of a diagram, the frame of a chart),
// grown with the pieces that are next to them.
function findDrawnFigure(caption, shapes, maxDistance) {
  const pieces = shapes.filter((shape) =>
    Math.min(shape.width, shape.height) > LINE_MAX_THICKNESS &&
    Math.max(shape.width, shape.height) >= FIGURE_MIN_SHAPE_SIDE
  );
  let seed = null;
  let seedDistance = Infinity;
  for (const piece of pieces) {
    const distance = distanceToCaption(caption, piece);
    if (isNear(distance, maxDistance) && distance < seedDistance) {
      seed = piece;
      seedDistance = distance;
    }
  }
  if (!seed) return null;

  const cluster = [seed];
  const rest = shapes.filter((shape) =>
    shape !== seed && Math.max(shape.width, shape.height) >= BOX_MERGE_TOLERANCE
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (let index = rest.length - 1; index >= 0; index--) {
      if (
        cluster.some((member) =>
          boxGap(member, rest[index]) <= FIGURE_MERGE_GAP
        )
      ) {
        cluster.push(rest[index]);
        rest.splice(index, 1);
        grew = true;
      }
    }
  }
  return { box: unionBox(cluster), distance: seedDistance };
}

function isInsideAnyBox(shape, boxes) {
  return boxes.some((box) =>
    shape.x >= box.x - LINE_ALIGN_TOLERANCE &&
    right(shape) <= right(box) + LINE_ALIGN_TOLERANCE &&
    shape.y >= box.y - LINE_ALIGN_TOLERANCE &&
    top(shape) <= top(box) + LINE_ALIGN_TOLERANCE
  );
}

function makeSyntheticLine(kind, text, y, x) {
  return {
    kind,
    text,
    styles: [],
    calls: [],
    y,
    x,
    xEnd: x,
    size: null,
    fontId: null,
    fontShare: 1,
    startsWithEmptyItem: false,
  };
}

/**
 * Puts the marks of images and tables and the tables themselves among the
 * lines of a page, in reading order.
 *
 * - An image, or a drawn figure with a caption, becomes one mark with its
 *   caption inside; the caption lines are taken out.
 * - A caption of a table stays as text; if no table was found next to it, the
 *   mark of a table that could not be rebuilt follows it.
 *
 * @param {object} options
 * @param {object} options.page Page with `images`, `shapes`, `width`, `height`.
 * @param {Array} options.lines Text lines of the page, from top to bottom.
 * @param {Array} options.tables Tables of the page (from `extractTables`).
 * @param {number} options.bodySize Font size of the body text.
 * @param {number} options.leading Normal distance between lines of the body.
 * @param {Set<string>} options.repeatedImages From `findRepeatedImages`.
 * @param {{image: function(string): string, imageWithoutCaption: string,
 *   tableNotRebuilt: string}} options.marks The texts of the marks.
 * @returns {Array} The lines of the page, now with `kind` lines for marks,
 *   tables and captions, from top to bottom.
 */
export function planPageRegions(
  { page, lines, tables, bodySize, leading, repeatedImages, marks },
) {
  const hasText = lines.length > 0;
  const imageGroups = findImageGroups(page, repeatedImages, hasText);
  const tableBoxes = tables.map((table) => table.box);
  const captions = findCaptions(lines, leading);
  const maxDistance = CAPTION_MAX_GAP_RATIO * bodySize;
  const removed = new Set();
  const added = [];

  // Figure captions take the nearest image, then the nearest drawn figure.
  const figureCaptions = captions.filter((caption) =>
    caption.kind === "figure"
  );
  const pairs = [];
  for (const caption of figureCaptions) {
    for (const group of imageGroups) {
      const distance = distanceToCaption(caption, group);
      if (isNear(distance, maxDistance)) {
        pairs.push({ caption, group, distance });
      }
    }
  }
  pairs.sort((a, b) => a.distance - b.distance);
  const claimedGroups = new Set();
  const claimedCaptions = new Map();
  for (const pair of pairs) {
    if (claimedGroups.has(pair.group) || claimedCaptions.has(pair.caption)) {
      continue;
    }
    claimedGroups.add(pair.group);
    claimedCaptions.set(pair.caption, pair.group);
  }

  const drawnShapes = page.shapes.filter((shape) =>
    !isInsideAnyBox(shape, tableBoxes)
  );
  for (const caption of figureCaptions) {
    if (!claimedCaptions.has(caption)) {
      const drawn = findDrawnFigure(caption, drawnShapes, maxDistance);
      if (drawn) claimedCaptions.set(caption, drawn.box);
    }
  }

  for (const [caption, region] of claimedCaptions) {
    caption.lines.forEach((line) => removed.add(line));
    added.push(
      makeSyntheticLine(
        "mark",
        marks.image(caption.text.replace(CLOSING_BRACKET_PATTERN, "\\]")),
        Math.max(caption.y, top(region)),
        region.x,
      ),
    );
  }
  for (const group of imageGroups) {
    if (!claimedGroups.has(group)) {
      added.push(
        makeSyntheticLine(
          "mark",
          marks.imageWithoutCaption,
          top(group),
          group.x,
        ),
      );
    }
  }

  for (const caption of captions.filter((entry) => entry.kind === "table")) {
    caption.lines.forEach((line) => removed.add(line));
    added.push(
      makeSyntheticLine("caption", caption.text, caption.y, caption.lines[0].x),
    );
    const hasTable = tables.some((table) =>
      isNear(
        distanceToCaption(caption, {
          y: table.bottom,
          height: table.top - table.bottom,
        }),
        maxDistance,
      )
    );
    if (!hasTable) {
      added.push(
        makeSyntheticLine(
          "mark",
          marks.tableNotRebuilt,
          caption.bottom - DESCENT_RATIO * bodySize,
          caption.lines[0].x,
        ),
      );
    }
  }
  for (const table of tables) {
    added.push(
      makeSyntheticLine("table", table.markdown, table.top, table.box.x),
    );
  }

  return [...lines.filter((line) => !removed.has(line)), ...added].sort((
    a,
    b,
  ) => b.y - a.y);
}
