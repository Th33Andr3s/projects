// The math of the isometric camera: where it looks, how much is visible, how it
// moves with the drag, the zoom and the 90° turns. It is pure (no Three.js or
// page), so it is tested with numbers; renderer.js only copies its result to
// the real camera.
//
// The camera is orthographic and looks at the center (target) from a fixed
// elevation angle, the true isometric one (35.264°). Turning means changing the
// horizontal angle (yaw) in 90° steps, with a short transition.

export const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const SIN_ELEVATION = Math.sin(ISO_ELEVATION);
const COS_ELEVATION = Math.cos(ISO_ELEVATION);
const INITIAL_YAW = Math.PI / 4;
export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 8;
// How long the 90° turn lasts (s)
export const ROTATE_SECONDS = 0.3;
// How far the pan moves with a keyboard arrow, as a fraction of the screen per
// second
const KEY_PAN_SCREENS_PER_SECOND = 0.6;
const KEY_ZOOM_FACTOR = 1.25;

function ease_in_out(progress) {
  return progress < 0.5
    ? 2 * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 2) / 2;
}

export class CameraRig {
  // `site` is the rectangle of the terrain {x0, x1, z0, z1}; `height` is the
  // highest point the construction reaches (to frame the view)
  constructor(site, height, reduced_motion = false) {
    this.site = site;
    this.height = height;
    this.reduced_motion = reduced_motion;
    this.reset();
  }

  set_reduced_motion(value) {
    this.reduced_motion = Boolean(value);
  }

  reset() {
    this.target = {
      x: (this.site.x0 + this.site.x1) / 2,
      z: (this.site.z0 + this.site.z1) / 2,
    };
    this.zoom = 1;
    this.yaw = INITIAL_YAW;
    this.yaw_from = INITIAL_YAW;
    this.yaw_to = INITIAL_YAW;
    this.rotate_progress = 1;
    // The number of accumulated turns, to announce the orientation (0 to 3)
    this.quarter_turns = 0;
  }

  // Height of the visible frame at zoom 1: just enough for the whole terrain to
  // fit, whatever the shape of the window. It is computed for the worst turn
  // (at 45° the terrain projects widest) and serves for all of them.
  base_frustum_height(aspect) {
    const width = this.site.x1 - this.site.x0;
    const depth = this.site.z1 - this.site.z0;
    const screen_width = (width + depth) * Math.SQRT1_2;
    const screen_height = (width + depth) * Math.SQRT1_2 * SIN_ELEVATION +
      this.height * COS_ELEVATION;
    const margin = 1.06;
    return Math.max(screen_height, screen_width / aspect) * margin;
  }

  // Half height and half width of the visible frame with the current zoom
  half_extents(aspect) {
    const half_height = this.base_frustum_height(aspect) / (2 * this.zoom);
    return { half_width: half_height * aspect, half_height };
  }

  // Turns 90° to the right (step = 1) or to the left (step = -1). If it is
  // already turning, it adds to the target.
  rotate(step) {
    const direction = step >= 0 ? 1 : -1;
    this.quarter_turns = (((this.quarter_turns + direction) % 4) + 4) % 4;
    if (this.reduced_motion) {
      this.yaw_to += direction * (Math.PI / 2);
      this.yaw = this.yaw_to;
      this.yaw_from = this.yaw_to;
      this.rotate_progress = 1;
      return;
    }
    // It starts from the current angle so that a second turn does not jump
    this.yaw_from = this.yaw;
    this.yaw_to += direction * (Math.PI / 2);
    this.rotate_progress = 0;
  }

  // Advances the turn transition. Returns true if the view changed.
  update(dt) {
    if (this.rotate_progress >= 1) return false;
    this.rotate_progress = Math.min(
      1,
      this.rotate_progress + dt / ROTATE_SECONDS,
    );
    this.yaw = this.yaw_from +
      (this.yaw_to - this.yaw_from) * ease_in_out(this.rotate_progress);
    return true;
  }

  get is_rotating() {
    return this.rotate_progress < 1;
  }

  // The ground as seen from the camera: which way is "right" and which way is
  // "up on the screen", on the plane of the ground
  ground_basis() {
    const forward_x = -Math.sin(this.yaw);
    const forward_z = -Math.cos(this.yaw);
    return {
      right: { x: -forward_z, z: forward_x },
      up: { x: forward_x, z: forward_z },
    };
  }

  // The position of the camera at `distance` meters from the center
  camera_position(distance) {
    return {
      x: this.target.x + Math.sin(this.yaw) * COS_ELEVATION * distance,
      y: SIN_ELEVATION * distance,
      z: this.target.z + Math.cos(this.yaw) * COS_ELEVATION * distance,
    };
  }

  // Drag of `dx`, `dy` pixels: the world follows the finger, so the center
  // moves the opposite way
  pan_pixels(dx, dy, viewport_height, aspect) {
    if (viewport_height <= 0) return;
    const meters_per_pixel = (this.half_extents(aspect).half_height * 2) /
      viewport_height;
    const basis = this.ground_basis();
    // A meter of ground along "up" only takes sin(elevation) meters of screen;
    // that is why it is divided
    const vertical = (dy * meters_per_pixel) / SIN_ELEVATION;
    const horizontal = dx * meters_per_pixel;
    this.target.x += -basis.right.x * horizontal + basis.up.x * vertical;
    this.target.z += -basis.right.z * horizontal + basis.up.z * vertical;
    this.clamp_target();
  }

  // Keyboard pan: `x` and `y` are -1, 0 or 1 (right / up on the screen), for
  // `dt` seconds
  pan_keys(x, y, dt, aspect) {
    const half = this.half_extents(aspect);
    const basis = this.ground_basis();
    const horizontal = x * KEY_PAN_SCREENS_PER_SECOND * half.half_width * 2 *
      dt;
    const vertical =
      (y * KEY_PAN_SCREENS_PER_SECOND * half.half_height * 2 * dt) /
      SIN_ELEVATION;
    this.target.x += basis.right.x * horizontal + basis.up.x * vertical;
    this.target.z += basis.right.z * horizontal + basis.up.z * vertical;
    this.clamp_target();
  }

  // The point of the ground (relative to the center) that falls under a given
  // screen point in normalized coordinates (-1 to 1)
  ground_offset_at(ndc_x, ndc_y, aspect) {
    const half = this.half_extents(aspect);
    const basis = this.ground_basis();
    const horizontal = ndc_x * half.half_width;
    const vertical = (ndc_y * half.half_height) / SIN_ELEVATION;
    return {
      x: basis.right.x * horizontal + basis.up.x * vertical,
      z: basis.right.z * horizontal + basis.up.z * vertical,
    };
  }

  // Changes the zoom by multiplying it by `factor`. With a point (ndc_x, ndc_y)
  // the zoom goes toward that point: what is under the cursor stays under the
  // cursor.
  zoom_by(factor, aspect, ndc_x = 0, ndc_y = 0) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
    if (next === this.zoom) return;
    const before = this.ground_offset_at(ndc_x, ndc_y, aspect);
    this.zoom = next;
    const after = this.ground_offset_at(ndc_x, ndc_y, aspect);
    this.target.x += before.x - after.x;
    this.target.z += before.z - after.z;
    this.clamp_target();
  }

  // Puts the center of the view on a point of the ground (without changing the
  // zoom or the turn)
  set_target(x, z) {
    this.target.x = x;
    this.target.z = z;
    this.clamp_target();
  }

  zoom_step(direction, aspect) {
    this.zoom_by(direction > 0 ? KEY_ZOOM_FACTOR : 1 / KEY_ZOOM_FACTOR, aspect);
  }

  // The center never leaves the terrain
  clamp_target() {
    this.target.x = Math.min(
      this.site.x1,
      Math.max(this.site.x0, this.target.x),
    );
    this.target.z = Math.min(
      this.site.z1,
      Math.max(this.site.z0, this.target.z),
    );
  }
}
