// Background animation: thin, translucent bars, grouped like small growth
// charts (each group rises as a staircase), that slowly ascend behind the card
// and flash slightly every time the result changes. It is only decoration: it
// never blocks or delays anything the person does.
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
const CLUSTERS_SMALL_SCREEN = 3;
const CLUSTERS_LARGE_SCREEN = 6;
const BARS_PER_CLUSTER_SMALL_SCREEN = 5;
const BARS_PER_CLUSTER_LARGE_SCREEN = 6;

const CAMERA_FOV = 60;
const CAMERA_Z = 22;
// How much bigger than the screen the area where the groups live is, and how
// deep it is
const FIELD_MARGIN = 1.1;
const FIELD_DEPTH = 6;

// Dimensions of a group, in scene units: width and spacing of the bars, and
// height of the group
const BAR_WIDTH = 0.55;
const BAR_SPACING = 1;
const MIN_CLUSTER_HEIGHT = 3;
const MAX_CLUSTER_HEIGHT = 9;
// How much the height of each bar varies at random from the perfect staircase
const BAR_HEIGHT_JITTER = 0.12;
// Speed at which a group rises, as a fraction of the screen height per second
const MIN_DRIFT = 0.008;
const MAX_DRIFT = 0.02;
// A group rises until it is a little above the edge and comes back in from
// below
const EDGE_MARGIN = 1.05;
// The bars "breathe" slowly: their height rises and falls a little
const BREATH_AMPLITUDE = 0.08;
const BREATH_SPEED = 0.5;

const BAR_COLOR = 0x34d399;
const BASE_OPACITY = 0.85;
// Flash: rises to 1 when the result changes and fades out by itself, faster the
// bigger this number is
const FLASH_DECAY_PER_SECOND = 3;
const FLASH_OPACITY = 0.15;
const FLASH_GROWTH = 0.4;
const FLASH_WHITENING = 0.6;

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

// Brief flash of the bars. With no scene or with reduced motion it does
// nothing.
export function flash_scene() {
  if (scene_state) scene_state.flash();
}

// Texture of a bar: transparent at the bottom and more and more visible towards
// the top, with the tip more marked.
function make_bar_texture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createLinearGradient(0, canvas.height, 0, 0);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.06)");
  gradient.addColorStop(0.9, "rgba(255, 255, 255, 0.4)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 1)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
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

  // The bars are rectangles of soft colors: they do not need edge smoothing.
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

  const is_small = globalThis.innerWidth < SMALL_SCREEN_WIDTH;
  const cluster_count = is_small
    ? CLUSTERS_SMALL_SCREEN
    : CLUSTERS_LARGE_SCREEN;
  const bars_per_cluster = is_small
    ? BARS_PER_CLUSTER_SMALL_SCREEN
    : BARS_PER_CLUSTER_LARGE_SCREEN;

  // Each group: a staircase of bars that rises. All the bars are drawn at once
  // (a single call).
  const clusters = Array.from({ length: cluster_count }, () => {
    const height = random_between(MIN_CLUSTER_HEIGHT, MAX_CLUSTER_HEIGHT);
    return {
      unit_x: random_between(-1, 1),
      unit_y: random_between(-EDGE_MARGIN, EDGE_MARGIN),
      unit_z: random_between(-1, 1),
      height,
      drift: random_between(MIN_DRIFT, MAX_DRIFT),
      phase: random_between(0, Math.PI * 2),
      // Height of each bar as a fraction of the group: a staircase with a
      // little disorder
      steps: Array.from({ length: bars_per_cluster }, (_, index) => {
        const ratio = bars_per_cluster === 1
          ? 1
          : index / (bars_per_cluster - 1);
        return (0.25 + 0.75 * ratio ** 1.2) *
          (1 + random_between(-BAR_HEIGHT_JITTER, BAR_HEIGHT_JITTER));
      }),
    };
  });

  const material = new THREE.MeshBasicMaterial({
    map: make_bar_texture(THREE),
    color: BAR_COLOR,
    transparent: true,
    opacity: BASE_OPACITY,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bars = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    material,
    cluster_count * bars_per_cluster,
  );
  bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The positions change every frame: the per-box visibility calculation is of
  // no use, so it is always drawn
  bars.frustumCulled = false;
  scene.add(bars);

  const base_color = new THREE.Color(BAR_COLOR);
  const flash_color = new THREE.Color(0xffffff);
  const placeholder = new THREE.Object3D();

  let half_width = 1;
  let half_height = 1;
  let size_factor = 1;
  let frame_id = 0;
  let last_render_time = 0;
  let flash_level = 0;

  // Places each bar: standing on the base of its group, with the height of its
  // step (plus the breathing and the flash)
  function place_bars(time) {
    const growth = 1 + FLASH_GROWTH * flash_level;
    let index = 0;
    clusters.forEach((cluster) => {
      const breath = reduced_motion_query.matches
        ? 1
        : 1 + BREATH_AMPLITUDE * Math.sin(time * BREATH_SPEED + cluster.phase);
      const base_x = cluster.unit_x * half_width;
      const base_y = cluster.unit_y * half_height;
      cluster.steps.forEach((step, step_index) => {
        const bar_height = cluster.height * step * breath * growth *
          size_factor;
        placeholder.position.set(
          base_x +
            (step_index - (bars_per_cluster - 1) / 2) * BAR_SPACING *
              size_factor,
          base_y + bar_height / 2,
          cluster.unit_z * FIELD_DEPTH,
        );
        placeholder.scale.set(BAR_WIDTH * size_factor, bar_height, 1);
        placeholder.updateMatrix();
        bars.setMatrixAt(index, placeholder.matrix);
        index += 1;
      });
    });
    bars.instanceMatrix.needsUpdate = true;
  }

  function update(time, delta) {
    if (!reduced_motion_query.matches) {
      clusters.forEach((cluster) => {
        cluster.unit_y += cluster.drift * delta;
        // On leaving through the top, the group comes back in from below: it
        // starts with its tip just under the edge, so it does not appear
        // suddenly
        if (cluster.unit_y > EDGE_MARGIN) {
          cluster.unit_y = -EDGE_MARGIN -
            (cluster.height * size_factor * (1 + FLASH_GROWTH)) / half_height;
        }
      });
    }

    flash_level *= Math.exp(-FLASH_DECAY_PER_SECOND * delta);
    if (flash_level < 0.002) flash_level = 0;
    material.opacity = BASE_OPACITY + FLASH_OPACITY * flash_level;
    material.color.copy(base_color).lerp(
      flash_color,
      flash_level * FLASH_WHITENING,
    );
    place_bars(time);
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
    // The frame is skipped if it is not yet time: this way the animation runs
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
    // On narrow screens the groups shrink in proportion, so they do not cover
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
