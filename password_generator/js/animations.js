// Background animation: faint particles that float behind the card and flash
// slightly each time a password is generated. It is only decoration: it never
// blocks or delays anything the person does.
//
// Rules of CLAUDE.md 2.10: loop with requestAnimationFrame, cap of 30 frames
// per second, pixelRatio of 2 at most, it adjusts to the window size, it pauses
// when the tab is hidden and, with reduced motion, it stays as a still image.
//
// Three.js is loaded with import() inside start_scene, not with a static import
// at the top: if the CDN fails or the browser has no WebGL, the generator keeps
// working and this file does not break it. WebGL is checked first, so that a
// browser without it does not even request the library.

const MIN_FRAME_MILLISECONDS = 1000 / 30;
const MAX_DELTA_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const SMALL_SCREEN_WIDTH = 700;
const PARTICLES_SMALL_SCREEN = 70;
const PARTICLES_LARGE_SCREEN = 140;

const CAMERA_FOV = 60;
const CAMERA_Z = 22;
// How much larger than the screen the particle field is, and how deep it is
const FIELD_MARGIN = 1.15;
const FIELD_DEPTH = 9;

// The particles take the accent color of the page. It is defined once, in
// css/styles.css, and read from there (GUIA_PROYECTOS.md C.3).
const PARTICLE_COLOR_PROPERTY = "--color_accent";
const BASE_OPACITY = 0.5;
const BASE_SIZE = 0.45;
// Flash: it rises to 1 when generating and fades out by itself, faster the
// higher this number is
const FLASH_DECAY_PER_SECOND = 3.2;
const FLASH_OPACITY = 0.4;
const FLASH_SIZE = 0.7;
const FLASH_SCALE = 0.05;
const FLASH_WHITENING = 0.7;

let scene_state = null;
let is_started = false;

// Whether the browser can give a WebGL 2 context. Three.js 0.170.0 only works
// with WebGL 2, and without it the library writes errors to the console before
// failing, so this is checked before loading it (E-005). The context is asked
// from a canvas that is not in the page and let go at once, because browsers
// limit how many contexts a page may hold.
function detect_webgl2() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// Prepares the scene on the given canvas. If anything fails, nothing happens:
// the page looks and works without the background. Without WebGL 2 it ends
// before Three.js is requested. The two optional pieces replace the WebGL check
// and the loading of the library: only the tests pass them, so they need
// neither WebGL nor network (GUIA_PROYECTOS.md C.3).
export async function start_scene(canvas, options = {}) {
  if (is_started || !canvas) return;
  is_started = true;
  const {
    is_webgl_available = detect_webgl2,
    load_library = () => import("three"),
  } = options;
  try {
    if (!is_webgl_available()) return;
    const THREE = await load_library();
    const particle_color = read_particle_color();
    if (!particle_color) return;
    scene_state = build_scene(THREE, canvas, particle_color);
  } catch {
    scene_state = null;
  }
}

// The accent color as the style sheet writes it (for example "#2dd4bf"). It is
// empty if the style sheet did not load: then there is no background.
function read_particle_color() {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(PARTICLE_COLOR_PROPERTY)
    .trim();
}

// Short flash of the particles. With no scene or with reduced motion it does
// nothing.
export function flash_scene() {
  if (scene_state) scene_state.flash();
}

// Soft round dot, so the particles look like lights and not squares.
function make_dot_texture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.45)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function build_scene(THREE, canvas, particle_color) {
  const reduced_motion_query = globalThis.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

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

  // The particles live in a cube of side 2 and the object is stretched to cover
  // the screen: this way, when the window is resized, only the scale has to
  // change, without recalculating every position.
  const particle_count = globalThis.innerWidth < SMALL_SCREEN_WIDTH
    ? PARTICLES_SMALL_SCREEN
    : PARTICLES_LARGE_SCREEN;
  const positions = new Float32Array(particle_count * 3);
  const drift_speeds = new Float32Array(particle_count);
  for (let index = 0; index < particle_count; index += 1) {
    positions[index * 3] = Math.random() * 2 - 1;
    positions[index * 3 + 1] = Math.random() * 2 - 1;
    positions[index * 3 + 2] = Math.random() * 2 - 1;
    drift_speeds[index] = 0.01 + Math.random() * 0.03;
  }
  const position_attribute = new THREE.BufferAttribute(positions, 3);
  position_attribute.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", position_attribute);

  const base_color = new THREE.Color(particle_color);
  const flash_color = new THREE.Color(0xffffff);
  const material = new THREE.PointsMaterial({
    map: make_dot_texture(THREE),
    color: particle_color,
    size: BASE_SIZE,
    transparent: true,
    opacity: BASE_OPACITY,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const field = new THREE.Points(geometry, material);
  field.frustumCulled = false;
  const group = new THREE.Group();
  group.add(field);
  scene.add(group);

  let frame_id = 0;
  let last_render_time = 0;
  let flash_level = 0;

  function update(time, delta) {
    if (!reduced_motion_query.matches) {
      // The particles rise slowly and, on leaving through the top, come back in
      // from the bottom
      for (let index = 0; index < particle_count; index += 1) {
        const y_index = index * 3 + 1;
        positions[y_index] += drift_speeds[index] * delta;
        if (positions[y_index] > 1) positions[y_index] = -1;
      }
      position_attribute.needsUpdate = true;
      group.rotation.y = Math.sin(time * 0.12) * 0.22;
      group.rotation.x = Math.sin(time * 0.08) * 0.08;
    }

    flash_level *= Math.exp(-FLASH_DECAY_PER_SECOND * delta);
    if (flash_level < 0.002) flash_level = 0;
    material.opacity = BASE_OPACITY + FLASH_OPACITY * flash_level;
    material.size = BASE_SIZE * (1 + FLASH_SIZE * flash_level);
    material.color.copy(base_color).lerp(
      flash_color,
      flash_level * FLASH_WHITENING,
    );
    group.scale.setScalar(1 + FLASH_SCALE * flash_level);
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
    const half_height = Math.tan((CAMERA_FOV * Math.PI) / 360) * CAMERA_Z;
    field.scale.set(
      half_height * camera.aspect * FIELD_MARGIN,
      half_height * FIELD_MARGIN,
      FIELD_DEPTH,
    );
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
