// Decorative 3D background (RF-16, RNF-10, D-42, D-50): translucent outlines of
// ruled sheets and of `#` signs (the PDF and the Markdown) that float slowly
// behind the card. It is only decoration: it never blocks or delays anything
// the person does, and the page looks and works the same without it.
//
// Rules of ../../CLAUDE.md 2.10: requestAnimationFrame loop, at most 30 frames
// per second, pixel ratio up to 2, resize with the window, paused while the tab
// is hidden, still with reduced motion. Besides, it stands still while a PDF is
// being converted (RF-16): the loop is cancelled, not just hidden.
//
// Three.js is the only thing this file imports lazily, with import() inside
// startBackground. If the CDN fails or there is no WebGL, the converter does not
// notice (docs/03-arquitectura.md, sections 1 and 2).

const ANIMATION_STATE = { OFF: "off", STILL: "still", RUNNING: "running" };

const MAX_FRAMES_PER_SECOND = 30;
const MIN_FRAME_MS = 1000 / MAX_FRAMES_PER_SECOND;
// requestAnimationFrame timestamps jitter; without this margin a frame that is
// a hair early would be skipped and the rate would fall below 30.
const FRAME_JITTER_MS = 2;
const MS_PER_SECOND = 1000;
// A long pause (a busy main thread) must not make the pieces jump.
const MAX_DELTA_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const SMALL_SCREEN_WIDTH = 700;
const PIECES_LARGE_SCREEN = 16;
const PIECES_SMALL_SCREEN = 8;

const CAMERA_FOV_DEGREES = 50;
const CAMERA_DISTANCE = 20;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 100;
const CLEAR_COLOR = 0x000000;
const CLEAR_ALPHA = 0;
const DEGREES_PER_HALF_TURN = 180;

// Pieces float between these depths (negative is farther from the camera).
const DEPTH_FARTHEST = -8;
const DEPTH_NEAREST = 3;
// Size of a piece as a fraction of half the visible height at depth zero.
const PIECE_SCALE = 0.28;
// How many piece sizes beyond the screen edge a piece wraps around, so it is
// never seen popping in or out.
const EDGE_MARGIN_IN_PIECES = 1.5;

// Motion, in positions normalized to the range -1 to 1 and radians.
const RISE_SPEED_MIN = 0.02;
const RISE_SPEED_MAX = 0.05;
const SWAY_AMPLITUDE_MAX = 0.06;
const SWAY_SPEED_MIN = 0.1;
const SWAY_SPEED_MAX = 0.25;
const TILT_MAX = 0.5;
const ROLL_MAX = 0.6;
const SPIN_SPEED_MAX = 0.12;
const FULL_TURN = Math.PI * 2;

// Seeded generator (Numerical Recipes constants): the same layout on every
// visit, so the background is reproducible and can be compared between runs.
const LAYOUT_SEED = 20261203;
const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const LCG_MODULUS = 2 ** 32;

// Geometry of the pieces, in a unit where a sheet is one tall.
const SHEET_WIDTH = 0.7;
const SHEET_HEIGHT = 1;
const SHEET_PADDING = 0.1;
const LINE_SPACING = 0.12;
const PLAIN_LINE_LENGTHS = [1, 0.9, 1, 0.8, 1, 0.5];
const MARKDOWN_BODY_LINE_LENGTHS = [1, 0.85, 1, 0.55];
const MARKDOWN_SIGN_SIZE = 0.14;
const MARKDOWN_TITLE_LENGTH = 0.55;
const MARKDOWN_BODY_TOP = 0.08;
const STANDALONE_SIGN_SIZE = 0.7;
const SIGN_BAR_OFFSET = 1 / 6;
const SIGN_SLANT = 0.12;
const HALF = 0.5;
// Order of the pieces: every fourth one is a sign, one in four a Markdown sheet.
const PIECE_KINDS = ["sheet", "markdown_sheet", "sheet", "sign"];

const startedCanvases = new WeakSet();
const conditionListeners = new Set();
const conversionEndWaiters = [];
let converting = false;

/**
 * The only rule: the background moves when none of the four reasons to stand
 * still holds. A condition that is not exactly `false` (missing, mistyped) keeps
 * it still: if in doubt, it does not move.
 */
export function shouldAnimate(
  { reducedMotion, pageHidden, converting, contextLost },
) {
  return [reducedMotion, pageHidden, converting, contextLost].every(
    (condition) => condition === false,
  );
}

/**
 * Tells the background that a conversion starts (true) or ends (false). It does
 * nothing visible by itself: the loop follows `shouldAnimate`.
 */
export function setBackgroundConverting(isConverting) {
  converting = isConverting === true;
  for (const apply of conditionListeners) apply();
  if (!converting) {
    for (const resolve of conversionEndWaiters.splice(0)) resolve();
  }
}

/**
 * Checks WebGL, loads Three.js and starts the background on `canvas`. It never
 * rejects: any failure leaves `data-animation="off"` and the page as it is.
 * `options` lets the tests replace the WebGL check and the library loader.
 */
export async function startBackground(canvas, options = {}) {
  if (!canvas || startedCanvases.has(canvas)) return;
  startedCanvases.add(canvas);
  canvas.dataset.animation = ANIMATION_STATE.OFF;
  const isWebGlAvailable = options.isWebGlAvailable ?? detectWebGl;
  const loadLibrary = options.loadLibrary ?? (() => import("three"));
  try {
    // Without WebGL the library is not even downloaded: it would only write
    // errors in the console (RNF-09).
    if (!isWebGlAvailable()) return;
    await waitForFirstPaint();
    const three = await loadLibrary();
    // A PDF that arrived before the library did is converted first.
    await waitForConversionEnd();
    const style = readSceneStyle();
    if (style === null) return;
    bindConditions(canvas, createScene(three, canvas, style));
  } catch {
    // The background is optional (2.10 of ../../CLAUDE.md): a failure here must
    // not reach the person. It stays observable in `data-animation`.
    canvas.dataset.animation = ANIMATION_STATE.OFF;
  }
}

// Three.js 0.170.0 needs WebGL 2. The probe context is released at once, because
// browsers limit how many contexts a page may hold.
function detectWebGl() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

// The library is downloaded after the page is painted, never before.
function waitForFirstPaint() {
  return new Promise((resolve) => {
    const afterPaint = () => requestAnimationFrame(() => resolve());
    if (document.readyState === "complete") {
      afterPaint();
    } else {
      globalThis.addEventListener("load", afterPaint, { once: true });
    }
  });
}

function waitForConversionEnd() {
  if (!converting) return Promise.resolve();
  return new Promise((resolve) => conversionEndWaiters.push(resolve));
}

// The colors live in CSS tokens, for light and dark (docs/03-arquitectura.md,
// 7.8). Without them there is nothing to draw: no color is invented here.
function readSceneStyle() {
  const style = getComputedStyle(document.documentElement);
  const color = style.getPropertyValue("--color_scene").trim();
  const opacity = Number.parseFloat(style.getPropertyValue("--scene_opacity"));
  return color === "" || Number.isNaN(opacity) ? null : { color, opacity };
}

// ---------------------------------------------------------------------------
// When it moves and when it stands still
// ---------------------------------------------------------------------------

function bindConditions(canvas, scene) {
  const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const darkSchemeQuery = matchMedia("(prefers-color-scheme: dark)");
  let contextLost = false;

  function apply() {
    const animate = shouldAnimate({
      reducedMotion: reducedMotionQuery.matches,
      pageHidden: document.hidden,
      converting,
      contextLost,
    });
    if (animate) scene.startLoop();
    else scene.stopLoop();
    canvas.dataset.animation = animate
      ? ANIMATION_STATE.RUNNING
      : ANIMATION_STATE.STILL;
  }

  conditionListeners.add(apply);
  document.addEventListener("visibilitychange", apply);
  reducedMotionQuery.addEventListener("change", apply);
  darkSchemeQuery.addEventListener("change", () => {
    const style = readSceneStyle();
    if (style !== null) scene.applyStyle(style);
  });
  globalThis.addEventListener("resize", () => scene.resize());
  // Context loss (memory, a graphics card change): stand still, and come back
  // when the browser restores it.
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    apply();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    scene.resize();
    apply();
  });

  // The first frame is drawn here, so there is a still picture before (and
  // without) any loop.
  scene.resize();
  apply();
}

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * LCG_MULTIPLIER + LCG_INCREMENT) % LCG_MODULUS;
    return state / LCG_MODULUS;
  };
}

function addSegment(points, fromX, fromY, toX, toY) {
  points.push(fromX, fromY, 0, toX, toY, 0);
}

function addRectangle(points, left, bottom, right, top) {
  addSegment(points, left, bottom, right, bottom);
  addSegment(points, right, bottom, right, top);
  addSegment(points, right, top, left, top);
  addSegment(points, left, top, left, bottom);
}

// A `#`: two slanted bars crossed by two horizontal ones.
function addSign(points, centerX, centerY, size) {
  const half = size * HALF;
  const offset = size * SIGN_BAR_OFFSET;
  const slant = size * SIGN_SLANT;
  for (const side of [-offset, offset]) {
    addSegment(
      points,
      centerX + side - slant,
      centerY - half,
      centerX + side + slant,
      centerY + half,
    );
    addSegment(
      points,
      centerX - half,
      centerY + side,
      centerX + half,
      centerY + side,
    );
  }
}

function addRuledLines(points, left, top, textWidth, lengths) {
  lengths.forEach((length, index) => {
    const y = top - index * LINE_SPACING;
    addSegment(points, left, y, left + textWidth * length, y);
  });
}

function buildSegments(kind) {
  const points = [];
  if (kind === "sign") {
    addSign(points, 0, 0, STANDALONE_SIGN_SIZE);
    return points;
  }
  const left = -SHEET_WIDTH * HALF;
  const top = SHEET_HEIGHT * HALF;
  addRectangle(points, left, -top, -left, top);
  const textLeft = left + SHEET_PADDING;
  const textWidth = SHEET_WIDTH - SHEET_PADDING * 2;
  const firstLineY = top - SHEET_PADDING - LINE_SPACING;
  if (kind === "sheet") {
    addRuledLines(points, textLeft, firstLineY, textWidth, PLAIN_LINE_LENGTHS);
    return points;
  }
  // Markdown: a `#` and a title line first, then the body.
  const signSize = MARKDOWN_SIGN_SIZE;
  addSign(points, textLeft + signSize * HALF, firstLineY, signSize);
  addSegment(
    points,
    textLeft + signSize * 2,
    firstLineY,
    textLeft + signSize * 2 + textWidth * MARKDOWN_TITLE_LENGTH,
    firstLineY,
  );
  addRuledLines(
    points,
    textLeft,
    firstLineY - MARKDOWN_BODY_TOP - LINE_SPACING,
    textWidth,
    MARKDOWN_BODY_LINE_LENGTHS,
  );
  return points;
}

function createPieces(three, scene, material, count) {
  const random = createRandom(LAYOUT_SEED);
  const between = (min, max) => min + random() * (max - min);
  const geometries = new Map();
  const pieces = [];
  for (let index = 0; index < count; index += 1) {
    const kind = PIECE_KINDS[index % PIECE_KINDS.length];
    if (!geometries.has(kind)) {
      const geometry = new three.BufferGeometry();
      geometry.setAttribute(
        "position",
        new three.Float32BufferAttribute(buildSegments(kind), 3),
      );
      geometries.set(kind, geometry);
    }
    const mesh = new three.LineSegments(geometries.get(kind), material);
    scene.add(mesh);
    pieces.push({
      mesh,
      x: between(-1, 1),
      y: between(-1, 1),
      depth: between(DEPTH_FARTHEST, DEPTH_NEAREST),
      riseSpeed: between(RISE_SPEED_MIN, RISE_SPEED_MAX),
      swayAmplitude: between(0, SWAY_AMPLITUDE_MAX),
      swaySpeed: between(SWAY_SPEED_MIN, SWAY_SPEED_MAX),
      swayPhase: between(0, FULL_TURN),
      tilt: between(-TILT_MAX, TILT_MAX),
      roll: between(-ROLL_MAX, ROLL_MAX),
      spinSpeed: between(-SPIN_SPEED_MAX, SPIN_SPEED_MAX),
      spinPhase: between(0, FULL_TURN),
    });
  }
  return pieces;
}

function createScene(three, canvas, style) {
  const renderer = new three.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(CLEAR_COLOR, CLEAR_ALPHA);
  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera(
    CAMERA_FOV_DEGREES,
    1,
    CAMERA_NEAR,
    CAMERA_FAR,
  );
  camera.position.z = CAMERA_DISTANCE;

  const material = new three.LineBasicMaterial({
    color: style.color,
    transparent: true,
    opacity: style.opacity,
    depthWrite: false,
  });
  const pieceCount = globalThis.innerWidth < SMALL_SCREEN_WIDTH
    ? PIECES_SMALL_SCREEN
    : PIECES_LARGE_SCREEN;
  const pieces = createPieces(three, scene, material, pieceCount);

  // Seconds of motion so far. It only grows while the loop runs, so a frame
  // redrawn after a resize shows the same pose the loop left.
  let elapsed = 0;
  let extentX = 1;
  let extentY = 1;
  let frameId = 0;
  let lastFrameTime = 0;

  function render() {
    for (const piece of pieces) {
      const sway = piece.swayAmplitude *
        Math.sin(elapsed * piece.swaySpeed + piece.swayPhase);
      piece.mesh.position.set(
        (piece.x + sway) * extentX,
        piece.y * extentY,
        piece.depth,
      );
      piece.mesh.rotation.set(
        piece.tilt,
        piece.spinPhase + elapsed * piece.spinSpeed,
        piece.roll,
      );
    }
    renderer.render(scene, camera);
  }

  function advance(deltaSeconds) {
    elapsed += deltaSeconds;
    for (const piece of pieces) {
      piece.y += piece.riseSpeed * deltaSeconds;
      // Out through the top, back in through the bottom.
      if (piece.y > 1) piece.y -= 2;
    }
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const interval = now - lastFrameTime;
    if (interval < MIN_FRAME_MS - FRAME_JITTER_MS) return;
    lastFrameTime = now;
    advance(Math.min(interval / MS_PER_SECOND, MAX_DELTA_SECONDS));
    render();
  }

  return {
    startLoop() {
      if (frameId !== 0) return;
      lastFrameTime = performance.now();
      frameId = requestAnimationFrame(frame);
    },
    // Cancelling the loop is what makes it stand still; the canvas keeps the
    // last frame.
    stopLoop() {
      cancelAnimationFrame(frameId);
      frameId = 0;
    },
    resize() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setPixelRatio(
        Math.min(globalThis.devicePixelRatio || 1, MAX_PIXEL_RATIO),
      );
      // `false`: the size comes from the CSS, nothing is written in a style
      // attribute.
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const tangent = Math.tan(
        (CAMERA_FOV_DEGREES * Math.PI) / DEGREES_PER_HALF_TURN / 2,
      );
      const pieceScale = tangent * CAMERA_DISTANCE * PIECE_SCALE;
      for (const piece of pieces) piece.mesh.scale.setScalar(pieceScale);
      extentY = tangent * (CAMERA_DISTANCE - DEPTH_FARTHEST) +
        pieceScale * EDGE_MARGIN_IN_PIECES;
      extentX = extentY * camera.aspect;
      // Resizing clears the canvas: draw the same pose again.
      render();
    },
    applyStyle(newStyle) {
      material.color.set(newStyle.color);
      material.opacity = newStyle.opacity;
      render();
    },
  };
}
