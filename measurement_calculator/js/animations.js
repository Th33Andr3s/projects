// Background animation: rings with fine tick marks, like measuring dials or the
// edge of a ruler, that turn and slowly rise behind the card and flash slightly
// every time the result changes. It is only decoration: it never blocks or
// delays anything the person does.
//
// Rules of CLAUDE.md 2.10: loop with requestAnimationFrame, cap of 30 frames
// per second, pixelRatio of 2 at most, it adjusts to the window size, it pauses
// when the tab is hidden and, with reduced motion, it stays as a still image.
//
// Three.js is loaded with import() inside start_scene, not with a static import
// at the top: if the CDN fails or the browser has no WebGL, the calculator
// keeps working the same and this file does not break it.

const MIN_FRAME_MILLISECONDS = 1000 / 30;
const MAX_DELTA_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const SMALL_SCREEN_WIDTH = 700;
const DIALS_SMALL_SCREEN = 4;
const DIALS_LARGE_SCREEN = 7;

const CAMERA_FOV = 60;
const CAMERA_Z = 22;
// How much bigger than the screen the area where the dials live is, and how
// deep it is
const FIELD_MARGIN = 1.1;
const FIELD_DEPTH = 6;
// Size of a dial (radius in scene units) and its turning and rising speed
const MIN_DIAL_RADIUS = 2.5;
const MAX_DIAL_RADIUS = 6;
const MIN_SPIN = 0.04;
const MAX_SPIN = 0.14;
const MAX_TILT = 0.55;
const MIN_DRIFT = 0.008;
const MAX_DRIFT = 0.025;
// A dial rises until it leaves through the top (a little past the edge, so it
// does not vanish in plain sight) and comes back from below
const WRAP_LIMIT = 1.25;

// The tick marks: a short one every 6 degrees and a long one every 30
const RING_SEGMENTS = 120;
const TICK_COUNT = 60;
const LONG_TICK_EVERY = 5;
const SHORT_TICK_LENGTH = 0.06;
const LONG_TICK_LENGTH = 0.13;

const DIAL_COLOR = 0x5aa9ff;
const BASE_OPACITY = 0.34;
// Flash: rises to 1 when the result changes and fades out by itself, faster the
// bigger this number is
const FLASH_DECAY_PER_SECOND = 3;
const FLASH_OPACITY = 0.5;
const FLASH_SCALE = 0.05;
const FLASH_WHITENING = 0.75;
// During the flash the dials turn faster, like a dial that "jumps" to the new
// measure
const FLASH_SPIN_BOOST = 1.6;

let scene_state = null;
let is_started = false;

// Sets up the scene on the given canvas. If something fails, nothing happens:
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

// Brief flash of the dials. With no scene or with reduced motion it does
// nothing.
export function flash_scene() {
  if (scene_state) scene_state.flash();
}

// A dial of radius 1: a ring and the tick marks pointing inward. All in a
// single set of segments.
function make_dial_geometry(THREE) {
  const points = [];
  for (let index = 0; index < RING_SEGMENTS; index += 1) {
    const start_angle = (index / RING_SEGMENTS) * Math.PI * 2;
    const end_angle = ((index + 1) / RING_SEGMENTS) * Math.PI * 2;
    points.push(
      Math.cos(start_angle),
      Math.sin(start_angle),
      0,
      Math.cos(end_angle),
      Math.sin(end_angle),
      0,
    );
  }
  for (let index = 0; index < TICK_COUNT; index += 1) {
    const angle = (index / TICK_COUNT) * Math.PI * 2;
    const length = index % LONG_TICK_EVERY === 0
      ? LONG_TICK_LENGTH
      : SHORT_TICK_LENGTH;
    const inner_radius = 1 - length;
    points.push(
      Math.cos(angle),
      Math.sin(angle),
      0,
      Math.cos(angle) * inner_radius,
      Math.sin(angle) * inner_radius,
      0,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  return geometry;
}

function random_between(minimum, maximum) {
  return minimum + Math.random() * (maximum - minimum);
}

function build_scene(THREE, canvas) {
  const reduced_motion_query = globalThis.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  // Thin lines look jagged without smoothing. On high-density screens it is no
  // longer noticeable, and there smoothing would cost extra memory on modest
  // devices, so it is only turned on for normal-density ones.
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: globalThis.devicePixelRatio < 2,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  camera.position.z = CAMERA_Z;

  const geometry = make_dial_geometry(THREE);
  const base_color = new THREE.Color(DIAL_COLOR);
  const flash_color = new THREE.Color(0xffffff);
  // A single material for all the dials: this way the flash lights them up
  // together with a single change
  const material = new THREE.LineBasicMaterial({
    color: DIAL_COLOR,
    transparent: true,
    opacity: BASE_OPACITY,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Each dial is a group (position, tilt and size) with the lines inside, which
  // are the ones that turn. The position is stored in coordinates from -1 to 1
  // and converted to the screen in resize().
  const dial_count = globalThis.innerWidth < SMALL_SCREEN_WIDTH
    ? DIALS_SMALL_SCREEN
    : DIALS_LARGE_SCREEN;
  const dials = Array.from({ length: dial_count }, () => {
    const group = new THREE.Group();
    group.rotation.set(
      random_between(-MAX_TILT, MAX_TILT),
      random_between(-MAX_TILT, MAX_TILT),
      0,
    );
    const lines = new THREE.LineSegments(geometry, material);
    lines.rotation.z = random_between(0, Math.PI * 2);
    group.add(lines);
    scene.add(group);
    return {
      group,
      lines,
      unit_x: random_between(-1, 1),
      unit_y: random_between(-WRAP_LIMIT, WRAP_LIMIT),
      unit_z: random_between(-1, 1),
      radius: random_between(MIN_DIAL_RADIUS, MAX_DIAL_RADIUS),
      spin: random_between(MIN_SPIN, MAX_SPIN) * (Math.random() < 0.5 ? -1 : 1),
      drift: random_between(MIN_DRIFT, MAX_DRIFT),
      base_scale: 1,
    };
  });

  let half_width = 1;
  let half_height = 1;
  let frame_id = 0;
  let last_render_time = 0;
  let flash_level = 0;

  function place_dial(dial) {
    dial.group.position.set(
      dial.unit_x * half_width,
      dial.unit_y * half_height,
      dial.unit_z * FIELD_DEPTH,
    );
  }

  function update(delta) {
    if (!reduced_motion_query.matches) {
      const spin_factor = 1 + FLASH_SPIN_BOOST * flash_level;
      dials.forEach((dial) => {
        dial.lines.rotation.z += dial.spin * spin_factor * delta;
        dial.unit_y += dial.drift * delta;
        if (dial.unit_y > WRAP_LIMIT) dial.unit_y = -WRAP_LIMIT;
        place_dial(dial);
      });
    }

    flash_level *= Math.exp(-FLASH_DECAY_PER_SECOND * delta);
    if (flash_level < 0.002) flash_level = 0;
    material.opacity = BASE_OPACITY + FLASH_OPACITY * flash_level;
    material.color.copy(base_color).lerp(
      flash_color,
      flash_level * FLASH_WHITENING,
    );
    dials.forEach((dial) =>
      dial.group.scale.setScalar(
        dial.base_scale * (1 + FLASH_SCALE * flash_level),
      )
    );
  }

  function render_frame(delta) {
    update(delta);
    renderer.render(scene, camera);
  }

  // With reduced motion a single still frame is drawn.
  function render_once() {
    render_frame(0);
  }

  function frame(now) {
    frame_id = requestAnimationFrame(frame);
    // The frame is skipped if it is not yet time: this way the animation runs
    // at 30 frames per second at most.
    const interval = now - last_render_time;
    if (interval < MIN_FRAME_MILLISECONDS - 2) return;
    last_render_time = now;
    render_frame(Math.min(interval / 1000, MAX_DELTA_SECONDS));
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
    // On narrow screens the dials shrink in proportion, so they do not cover
    // the whole background
    const size_factor = Math.min(1, camera.aspect);
    dials.forEach((dial) => {
      dial.base_scale = dial.radius * size_factor;
      place_dial(dial);
    });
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
  // Pauses when the tab is hidden so it does not use up battery.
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
