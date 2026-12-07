// What moves the scene: Three.js loading and the drawing loop. The content of
// the scene is in renderer.js and static_scene.js; here the ground is only
// prepared so that it works and stops as CLAUDE.md 2.10 requires.
//
// Rules of CLAUDE.md 2.10: loop with requestAnimationFrame (never setInterval),
// frames-per-second cap, pixelRatio of 2 at most (in renderer.js), size that
// follows the container, pause while the tab is hidden, and usable content even
// if the 3D does not load.
//
// Three.js is loaded with import() inside start_scene, not with a static import
// at the top: if the CDN fails or the browser has no WebGL, the rest of the
// page keeps working and this file does not break it.

const MAX_FPS = 60;
const MIN_FRAME_MILLISECONDS = 1000 / MAX_FPS;
// If the tab was hidden or the machine froze, the next frame does not advance
// the simulation all at once
const MAX_DELTA_SECONDS = 0.25;
// If the CDN does not answer in this time, we go on without 3D
const LOAD_TIMEOUT_MILLISECONDS = 8000;

let is_started = false;

// Calls `update(delta_seconds)` on every frame, at 60 per second at most, and
// stops while the tab is hidden
export function start_animation_loop(update) {
  if (is_started) return;
  is_started = true;
  let frame_id = 0;
  let last_frame_time = 0;

  function frame(now) {
    frame_id = requestAnimationFrame(frame);
    const interval = now - last_frame_time;
    // The frame is skipped if it is not time yet; the 2 ms margin avoids
    // skipping one in every two on 60 Hz screens
    if (interval < MIN_FRAME_MILLISECONDS - 2) return;
    last_frame_time = now;
    update(Math.min(interval / 1000, MAX_DELTA_SECONDS));
  }

  function start() {
    if (frame_id || document.hidden) return;
    last_frame_time = performance.now();
    frame_id = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(frame_id);
    frame_id = 0;
  }

  document.addEventListener(
    "visibilitychange",
    () => (document.hidden ? stop() : start()),
  );
  start();
}

// Tells whether the browser can draw in 3D, before downloading Three.js: this
// way, without WebGL, nothing is downloaded and the console does not fill with
// errors
function has_webgl() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

// Loads Three.js and builds the scene on the canvas. Returns the controller
// ready, or null if it could not be done (no network, no WebGL).
export async function start_scene(options) {
  if (!has_webgl()) return null;
  try {
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), LOAD_TIMEOUT_MILLISECONDS)
    );
    const THREE = await Promise.race([import("three"), timeout]);
    const { build_renderer } = await import("./renderer.js");
    return build_renderer(THREE, options);
  } catch {
    return null;
  }
}
