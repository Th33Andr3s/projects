// Background animation: translucent checkboxes, some empty and some with their
// done mark, made of planes and drawn with just their outline, that float and
// turn slowly behind the card and give a slight flash when a task is marked as
// done. It is only decoration: it never blocks or delays anything the person
// does.
//
// Rules of CLAUDE.md 2.10: loop with requestAnimationFrame, cap of 30 frames
// per second, pixelRatio of 2 at most, it adjusts to the window size, it pauses
// when the tab is hidden and, with reduced motion, it stays as a still image.
//
// Three.js is loaded with import() inside start_scene, not with a static import
// at the top: if the CDN fails or the browser has no WebGL, the task list keeps
// working the same and this file does not break it.

const MIN_FRAME_MILLISECONDS = 1000 / 30;
const MAX_DELTA_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const SMALL_SCREEN_WIDTH = 700;
const PIECES_PER_GLYPH_SMALL_SCREEN = 3;
const PIECES_PER_GLYPH_LARGE_SCREEN = 6;
const GLYPHS = ["box", "check"];

const CAMERA_FOV = 60;
const CAMERA_Z = 22;
// How much larger than the screen the area where the pieces live is, and how
// deep it is
const FIELD_MARGIN = 1.1;
const FIELD_DEPTH = 6;

// A piece is taller than it is wide; the size of each one varies
const PIECE_WIDTH = 2;
const PIECE_HEIGHT = 2;
const MIN_PIECE_SCALE = 0.7;
const MAX_PIECE_SCALE = 1.5;
// Turning speed of each piece, in radians per second
const MIN_SPIN = 0.05;
const MAX_SPIN = 0.2;
// The pieces float: they rise and fall a little, without leaving their place
const FLOAT_AMPLITUDE = 0.9;
const MIN_FLOAT_SPEED = 0.2;
const MAX_FLOAT_SPEED = 0.5;

const PIECE_COLOR = 0xfb923c;
const BASE_OPACITY = 0.45;
// Flash: it rises to 1 when something changes and fades out by itself, faster
// the higher this number is
const FLASH_DECAY_PER_SECOND = 3;
const FLASH_OPACITY = 0.3;
const FLASH_GROWTH = 0.25;
const FLASH_WHITENING = 0.6;

// Size of each checkbox drawing, in pixels, and its margin and corners
const GLYPH_TEXTURE_SIZE = 128;
const BOX_MARGIN = 14;
const BOX_RADIUS = 22;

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

// Short flash of the pieces. With no scene or with reduced motion it does
// nothing.
export function flash_scene() {
  if (scene_state) scene_state.flash();
}

// Draws a checkbox with just its outline, with a very faint veil inside, so it
// can be read without covering anything; the "check" one also carries its done
// mark
function make_glyph_texture(THREE, glyph) {
  const canvas = document.createElement("canvas");
  canvas.width = GLYPH_TEXTURE_SIZE;
  canvas.height = GLYPH_TEXTURE_SIZE;
  const context = canvas.getContext("2d");
  const inner = GLYPH_TEXTURE_SIZE - BOX_MARGIN * 2;
  context.beginPath();
  // roundRect does not exist in slightly old browsers: there the checkbox gets
  // square corners
  if (context.roundRect) {
    context.roundRect(BOX_MARGIN, BOX_MARGIN, inner, inner, BOX_RADIUS);
  } else context.rect(BOX_MARGIN, BOX_MARGIN, inner, inner);
  context.fillStyle = "rgba(255, 255, 255, 0.12)";
  context.fill();
  context.lineWidth = 6;
  context.strokeStyle = "rgba(255, 255, 255, 0.95)";
  context.stroke();
  if (glyph === "check") {
    context.beginPath();
    context.moveTo(GLYPH_TEXTURE_SIZE * 0.3, GLYPH_TEXTURE_SIZE * 0.52);
    context.lineTo(GLYPH_TEXTURE_SIZE * 0.44, GLYPH_TEXTURE_SIZE * 0.67);
    context.lineTo(GLYPH_TEXTURE_SIZE * 0.72, GLYPH_TEXTURE_SIZE * 0.34);
    context.lineWidth = 10;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
  }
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

  // The symbols are soft colored shapes: they do not need edge smoothing.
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

  const pieces_per_glyph = globalThis.innerWidth < SMALL_SCREEN_WIDTH
    ? PIECES_PER_GLYPH_SMALL_SCREEN
    : PIECES_PER_GLYPH_LARGE_SCREEN;
  const geometry = new THREE.PlaneGeometry(PIECE_WIDTH, PIECE_HEIGHT);

  // Each symbol is a mesh with its texture, and all its pieces are drawn at
  // once. They are seen from both sides as they turn.
  const groups = GLYPHS.map((glyph) => {
    const material = new THREE.MeshBasicMaterial({
      map: make_glyph_texture(THREE, glyph),
      color: PIECE_COLOR,
      transparent: true,
      opacity: BASE_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, pieces_per_glyph);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The positions change every frame: the per-box visibility calculation is
    // useless, so it is always drawn
    mesh.frustumCulled = false;
    scene.add(mesh);
    const pieces = Array.from({ length: pieces_per_glyph }, () => ({
      unit_x: random_between(-1, 1),
      unit_y: random_between(-1, 1),
      unit_z: random_between(-1, 1),
      scale: random_between(MIN_PIECE_SCALE, MAX_PIECE_SCALE),
      rotation_x: random_between(0, Math.PI * 2),
      rotation_y: random_between(0, Math.PI * 2),
      rotation_z: random_between(0, Math.PI * 2),
      spin_x: random_between(MIN_SPIN, MAX_SPIN),
      spin_y: random_between(MIN_SPIN, MAX_SPIN),
      spin_z: random_between(MIN_SPIN, MAX_SPIN),
      float_speed: random_between(MIN_FLOAT_SPEED, MAX_FLOAT_SPEED),
      phase: random_between(0, Math.PI * 2),
    }));
    return { mesh, material, pieces };
  });

  const base_color = new THREE.Color(PIECE_COLOR);
  const flash_color = new THREE.Color(0xffffff);
  const placeholder = new THREE.Object3D();

  let half_width = 1;
  let half_height = 1;
  let size_factor = 1;
  let frame_id = 0;
  let last_render_time = 0;
  let flash_level = 0;

  function place_pieces(time) {
    const growth = 1 + FLASH_GROWTH * flash_level;
    const float_factor = reduced_motion_query.matches ? 0 : 1;
    groups.forEach(({ mesh, pieces }) => {
      pieces.forEach((piece, index) => {
        placeholder.position.set(
          piece.unit_x * half_width,
          piece.unit_y * half_height +
            Math.sin(time * piece.float_speed + piece.phase) * FLOAT_AMPLITUDE *
              float_factor * size_factor,
          piece.unit_z * FIELD_DEPTH,
        );
        placeholder.rotation.set(
          piece.rotation_x,
          piece.rotation_y,
          piece.rotation_z,
        );
        placeholder.scale.setScalar(piece.scale * size_factor * growth);
        placeholder.updateMatrix();
        mesh.setMatrixAt(index, placeholder.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  function update(time, delta) {
    if (!reduced_motion_query.matches) {
      groups.forEach(({ pieces }) =>
        pieces.forEach((piece) => {
          piece.rotation_x += piece.spin_x * delta;
          piece.rotation_y += piece.spin_y * delta;
          piece.rotation_z += piece.spin_z * delta;
        })
      );
    }

    flash_level *= Math.exp(-FLASH_DECAY_PER_SECOND * delta);
    if (flash_level < 0.002) flash_level = 0;
    groups.forEach(({ material }) => {
      material.opacity = BASE_OPACITY + FLASH_OPACITY * flash_level;
      material.color.copy(base_color).lerp(
        flash_color,
        flash_level * FLASH_WHITENING,
      );
    });
    place_pieces(time);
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
    // On narrow screens the pieces shrink in proportion, so they do not cover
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
