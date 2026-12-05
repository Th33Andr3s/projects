// Background animation: thin translucent sheets, like loose pages of a
// calendar, that float and turn slowly behind the card and give a slight flash
// every time something is saved or deleted. It is only decoration: it never
// blocks or delays anything the person does.
//
// Rules of CLAUDE.md 2.10: loop with requestAnimationFrame, cap of 30 frames
// per second, pixelRatio of 2 at most, it adjusts to the window size, it pauses
// when the tab is hidden and, with reduced motion, it stays as a still image.
//
// Three.js is loaded with import() inside start_scene, not with a static import
// at the top: if the CDN fails or the browser has no WebGL, the calendar keeps
// working the same and this file does not break it.

const MIN_FRAME_MILLISECONDS = 1000 / 30;
const MAX_DELTA_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const SMALL_SCREEN_WIDTH = 700;
const SHEETS_SMALL_SCREEN = 9;
const SHEETS_LARGE_SCREEN = 20;

const CAMERA_FOV = 60;
const CAMERA_Z = 22;
// How much larger than the screen the area where the sheets live is, and how
// deep it is
const FIELD_MARGIN = 1.1;
const FIELD_DEPTH = 6;

// A sheet is a little taller than it is wide; the size of each one varies
const SHEET_WIDTH = 2.2;
const SHEET_HEIGHT = 2.8;
const MIN_SHEET_SCALE = 0.7;
const MAX_SHEET_SCALE = 1.6;
// Turning speed of each sheet, in radians per second
const MIN_SPIN = 0.05;
const MAX_SPIN = 0.2;
// The sheets float: they rise and fall a little, without leaving their place
const FLOAT_AMPLITUDE = 0.9;
const MIN_FLOAT_SPEED = 0.2;
const MAX_FLOAT_SPEED = 0.5;

const SHEET_COLOR = 0x60a5fa;
const BASE_OPACITY = 0.4;
// Flash: it rises to 1 when something changes and fades out by itself, faster
// the higher this number is
const FLASH_DECAY_PER_SECOND = 3;
const FLASH_OPACITY = 0.3;
const FLASH_GROWTH = 0.25;
const FLASH_WHITENING = 0.6;

let scene_state = null;
let is_started = false;

// Prepares the scene on the given canvas. If anything fails, nothing happens:
// the page looks and works without the background.
export async function start_scene(canvas) {
  if (is_started || !canvas) return;
  is_started = true;
  try {
    const THREE = await import("three");
    scene_state = build_scene(THREE, canvas);
  } catch {
    scene_state = null;
  }
}

// Short flash of the sheets. With no scene or with reduced motion it does
// nothing.
export function flash_scene() {
  if (scene_state) scene_state.flash();
}

// Texture of each sheet: a faint veil with a marked edge, a strip at the top
// (where the rings go) and a grid of small days, so it reads as a calendar
// page.
function make_sheet_texture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 80;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(255, 255, 255, 0.12)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(255, 255, 255, 0.45)";
  context.fillRect(0, 0, canvas.width, 14);
  context.fillStyle = "rgba(255, 255, 255, 0.55)";
  const columns = 5;
  const rows = 5;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      context.fillRect(8 + column * 10, 24 + row * 10, 6, 6);
    }
  }
  context.strokeStyle = "rgba(255, 255, 255, 0.85)";
  context.lineWidth = 3;
  context.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function random_between(minimum, maximum) {
  return minimum + Math.random() * (maximum - minimum);
}

function build_scene(THREE, canvas) {
  const reduced_motion_query = globalThis.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  // The sheets are soft colored rectangles: they do not need edge smoothing.
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  camera.position.z = CAMERA_Z;

  const sheet_count = globalThis.innerWidth < SMALL_SCREEN_WIDTH
    ? SHEETS_SMALL_SCREEN
    : SHEETS_LARGE_SCREEN;
  const sheets_data = Array.from({ length: sheet_count }, () => ({
    unit_x: random_between(-1, 1),
    unit_y: random_between(-1, 1),
    unit_z: random_between(-1, 1),
    scale: random_between(MIN_SHEET_SCALE, MAX_SHEET_SCALE),
    rotation_x: random_between(0, Math.PI * 2),
    rotation_y: random_between(0, Math.PI * 2),
    rotation_z: random_between(0, Math.PI * 2),
    spin_x: random_between(MIN_SPIN, MAX_SPIN),
    spin_y: random_between(MIN_SPIN, MAX_SPIN),
    spin_z: random_between(MIN_SPIN, MAX_SPIN),
    float_speed: random_between(MIN_FLOAT_SPEED, MAX_FLOAT_SPEED),
    phase: random_between(0, Math.PI * 2),
  }));

  // All the sheets are drawn at once (a single call). They are seen from both
  // sides as they turn.
  const material = new THREE.MeshBasicMaterial({
    map: make_sheet_texture(THREE),
    color: SHEET_COLOR,
    transparent: true,
    opacity: BASE_OPACITY,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const sheets = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(SHEET_WIDTH, SHEET_HEIGHT),
    material,
    sheet_count,
  );
  sheets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The positions change every frame: the per-box visibility calculation is
  // useless, so it is always drawn
  sheets.frustumCulled = false;
  scene.add(sheets);

  const base_color = new THREE.Color(SHEET_COLOR);
  const flash_color = new THREE.Color(0xffffff);
  const placeholder = new THREE.Object3D();

  let half_width = 1;
  let half_height = 1;
  let size_factor = 1;
  let frame_id = 0;
  let last_render_time = 0;
  let flash_level = 0;

  function place_sheets(time) {
    const growth = 1 + FLASH_GROWTH * flash_level;
    const float_factor = reduced_motion_query.matches ? 0 : 1;
    sheets_data.forEach((sheet, index) => {
      placeholder.position.set(
        sheet.unit_x * half_width,
        sheet.unit_y * half_height +
          Math.sin(time * sheet.float_speed + sheet.phase) * FLOAT_AMPLITUDE *
            float_factor * size_factor,
        sheet.unit_z * FIELD_DEPTH,
      );
      placeholder.rotation.set(
        sheet.rotation_x,
        sheet.rotation_y,
        sheet.rotation_z,
      );
      placeholder.scale.setScalar(sheet.scale * size_factor * growth);
      placeholder.updateMatrix();
      sheets.setMatrixAt(index, placeholder.matrix);
    });
    sheets.instanceMatrix.needsUpdate = true;
  }

  function update(time, delta) {
    if (!reduced_motion_query.matches) {
      sheets_data.forEach((sheet) => {
        sheet.rotation_x += sheet.spin_x * delta;
        sheet.rotation_y += sheet.spin_y * delta;
        sheet.rotation_z += sheet.spin_z * delta;
      });
    }

    flash_level *= Math.exp(-FLASH_DECAY_PER_SECOND * delta);
    if (flash_level < 0.002) flash_level = 0;
    material.opacity = BASE_OPACITY + FLASH_OPACITY * flash_level;
    material.color.copy(base_color).lerp(
      flash_color,
      flash_level * FLASH_WHITENING,
    );
    place_sheets(time);
  }

  function render_frame(time, delta) {
    update(time, delta);
    renderer.render(scene, camera);
  }

  // With reduced motion a single still frame is drawn.
  function render_once() {
    render_frame(1.5, 0);
  }

  function frame(now) {
    frame_id = requestAnimationFrame(frame);
    // The frame is skipped if it is not time yet: this way the animation runs
    // at 30 frames per second at most.
    const interval = now - last_render_time;
    if (interval < MIN_FRAME_MILLISECONDS - 2) return;
    last_render_time = now;
    render_frame(now / 1000, Math.min(interval / 1000, MAX_DELTA_SECONDS));
  }

  function start_loop() {
    if (frame_id || document.hidden || reduced_motion_query.matches) return;
    last_render_time = performance.now();
    frame_id = requestAnimationFrame(frame);
  }

  function stop_loop() {
    cancelAnimationFrame(frame_id);
    frame_id = 0;
  }

  function resize() {
    const width = globalThis.innerWidth;
    const height = globalThis.innerHeight;
    renderer.setPixelRatio(
      Math.min(globalThis.devicePixelRatio || 1, MAX_PIXEL_RATIO),
    );
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    half_height = Math.tan((CAMERA_FOV * Math.PI) / 360) * CAMERA_Z *
      FIELD_MARGIN;
    half_width = half_height * camera.aspect;
    // On narrow screens the sheets shrink in proportion, so they do not cover
    // the whole background
    size_factor = Math.min(1, camera.aspect);
    // If the loop is not running (reduced motion), it is redrawn once with the
    // new size.
    if (!frame_id) render_once();
  }

  // If the browser loses the graphics context (memory, graphics card change),
  // it pauses and resumes on return.
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop_loop();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    resize();
    start_loop();
  });

  globalThis.addEventListener("resize", resize);
  // Pauses when the tab is hidden, to save battery.
  document.addEventListener(
    "visibilitychange",
    () => (document.hidden ? stop_loop() : start_loop()),
  );
  reduced_motion_query.addEventListener("change", () => {
    if (reduced_motion_query.matches) {
      stop_loop();
      render_once();
    } else {
      start_loop();
    }
  });

  resize();
  start_loop();

  return {
    flash() {
      if (reduced_motion_query.matches) return;
      flash_level = 1;
      start_loop();
    },
  };
}
