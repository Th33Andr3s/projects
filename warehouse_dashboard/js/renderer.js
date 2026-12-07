// The 3D scene: lights, isometric orthographic camera, the static part of the
// warehouse and the drawing on the canvas. It receives Three.js as a parameter
// (it is loaded with dynamic import() in animations.js) and returns a
// controller with what the rest needs.
//
// It only draws when something changed (the camera, the size or a `mark_dirty`
// mark); this way, with the simulation paused and the camera still, it does not
// use battery. The following phases mark each frame as changed while things are
// moving.

import { CameraRig } from "./camera_rig.js";
import { SITE } from "./layout.js";
import { build_entity_layer } from "./scene_entities.js";
import { build_static_scene } from "./static_scene.js";

const BACKGROUND_COLOR = "#0b1220";
// How far from the center the camera is placed. In an orthographic camera it
// only matters that everything stays inside the range.
const CAMERA_DISTANCE = 300;
// The highest point the construction reaches (the elevator of the multilevel),
// to frame the view
const SCENE_HEIGHT = 18;
const MAX_PIXEL_RATIO = 2;
// Size of the label on screen, in pixels: a fixed part plus what each row takes
const SIGN_BASE_PIXELS = 8;
const SIGN_LINE_PIXELS = 15;
// Minimum space between two labels, in pixels, and how many times it is tried
// to move one up so that it does not overlap another. If it still does not fit,
// it is hidden until the zoom separates it from the others. In narrow windows
// the labels are a little smaller.
const SIGN_GAP_PIXELS = 4;
const SIGN_MAX_SHIFTS = 2;
const NARROW_VIEWPORT_PIXELS = 600;
const NARROW_SIGN_SCALE = 0.85;

export function build_renderer(
  THREE,
  { canvas, container, layout, reduced_motion },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(
    Math.min(globalThis.devicePixelRatio || 1, MAX_PIXEL_RATIO),
  );
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND_COLOR);

  const camera = new THREE.OrthographicCamera(
    -1,
    1,
    1,
    -1,
    -CAMERA_DISTANCE * 2,
    CAMERA_DISTANCE * 4,
  );
  const rig = new CameraRig(SITE, SCENE_HEIGHT, reduced_motion);

  // Lights: a soft hemisphere so that nothing is black and a sun that gives the
  // shadows
  scene.add(new THREE.HemisphereLight("#dfe9ff", "#8e96a3", 1.15));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(70, 120, 60);
  sun.target.position.set(0, 0, 0);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -150;
  sun.shadow.camera.right = 150;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 400;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const static_scene = build_static_scene(THREE, layout);
  scene.add(static_scene.group);
  const entities = build_entity_layer(THREE, scene, layout);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  let width = 1;
  let height = 1;
  let is_dirty = true;
  let shadows_on = false;

  function mark_dirty() {
    is_dirty = true;
  }

  // The labels always face the camera and look the same size on screen, near or
  // far. If two overlap, the one with the higher priority stays and the other
  // goes up just enough not to cover it; if there is no room, it is hidden.
  const sign_up = new THREE.Vector3();
  const sign_point = new THREE.Vector3();
  const sign_order = [...static_scene.signs].sort((first, second) =>
    second.priority - first.priority
  );

  function place_signs(meters_per_pixel) {
    // The numbers of the docks are small circles that look the same size on
    // screen
    const dock_label_size = (width < NARROW_VIEWPORT_PIXELS ? 18 : 24) *
      meters_per_pixel;
    static_scene.dock_labels.forEach((label) =>
      label.sprite.scale.set(dock_label_size, dock_label_size, 1)
    );
    camera.updateMatrixWorld(true);
    sign_up.setFromMatrixColumn(camera.matrixWorld, 1);
    const placed = [];
    const size_scale = width < NARROW_VIEWPORT_PIXELS ? NARROW_SIGN_SCALE : 1;
    sign_order.forEach((sign) => {
      const height_pixels = (SIGN_BASE_PIXELS + SIGN_LINE_PIXELS * sign.lines) *
        size_scale;
      const width_pixels = height_pixels * sign.aspect;
      const world_height = height_pixels * meters_per_pixel;
      sign.sprite.scale.set(world_height * sign.aspect, world_height, 1);
      let chosen = null;
      for (let shift = 0; shift <= SIGN_MAX_SHIFTS && !chosen; shift += 1) {
        sign_point.copy(sign.base_position).addScaledVector(
          sign_up,
          shift * (height_pixels + SIGN_GAP_PIXELS) * meters_per_pixel,
        );
        const projected = sign_point.clone().project(camera);
        const box = {
          x: (projected.x * 0.5 + 0.5) * width,
          y: (-projected.y * 0.5 + 0.5) * height,
          half_width: width_pixels / 2 + SIGN_GAP_PIXELS / 2,
          half_height: height_pixels / 2 + SIGN_GAP_PIXELS / 2,
        };
        const overlaps = placed.some((other) =>
          Math.abs(other.x - box.x) < other.half_width + box.half_width &&
          Math.abs(other.y - box.y) < other.half_height + box.half_height
        );
        if (!overlaps) chosen = { box, position: sign_point.clone() };
      }
      sign.sprite.visible = Boolean(chosen);
      if (!chosen) return;
      sign.sprite.position.copy(chosen.position);
      placed.push(chosen.box);
    });
  }

  function apply_camera() {
    const aspect = width / height;
    const { half_width, half_height } = rig.half_extents(aspect);
    camera.left = -half_width;
    camera.right = half_width;
    camera.top = half_height;
    camera.bottom = -half_height;
    const position = rig.camera_position(CAMERA_DISTANCE);
    camera.position.set(position.x, position.y, position.z);
    camera.lookAt(rig.target.x, 0, rig.target.z);
    camera.updateProjectionMatrix();
    place_signs((half_height * 2) / height);
  }

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(
      Math.min(globalThis.devicePixelRatio || 1, MAX_PIXEL_RATIO),
    );
    renderer.setSize(width, height, false);
    apply_camera();
    mark_dirty();
  }

  // Shadows are costly: they are turned on in wide screens and turned off if
  // the frames per second drop
  function set_shadows(enabled) {
    if (enabled === shadows_on) return;
    shadows_on = enabled;
    renderer.shadowMap.enabled = enabled;
    sun.castShadow = enabled;
    // Changing the shadows forces the materials to be recompiled
    static_scene.mesh.material.needsUpdate = true;
    mark_dirty();
  }

  // A frame: it advances the turn transition and draws if there is something
  // new to show
  function frame(dt) {
    if (rig.update(dt)) {
      apply_camera();
      mark_dirty();
    }
    if (!is_dirty) return false;
    is_dirty = false;
    renderer.render(scene, camera);
    return true;
  }

  // The camera changed from outside (drag, zoom, keyboard): it is recomputed
  // and redrawn
  function camera_changed() {
    apply_camera();
    mark_dirty();
  }

  // Actions of the toolbar buttons: 90° turn, a zoom step and going back to the
  // initial framing
  function rotate(step) {
    rig.rotate(step);
    camera_changed();
  }

  function zoom(direction) {
    rig.zoom_step(direction, width / height);
    camera_changed();
  }

  function fit() {
    rig.reset();
    camera_changed();
  }

  // The scene shows a simulation: it is called when created and every time it
  // restarts
  function attach_simulation(sim) {
    entities.attach(sim);
    mark_dirty();
  }

  // A frame of what moves: `step_alpha` (0 to 1) is how far into the current
  // simulation step we are, to interpolate
  function sync(sim, step_alpha, time) {
    const { half_height } = rig.half_extents(width / height);
    entities.sync(sim, step_alpha, {
      meters_per_pixel: (half_height * 2) / height,
      zoom: rig.zoom,
      camera,
      reduced_motion: rig.reduced_motion,
    }, time);
    mark_dirty();
  }

  function on_events(events, now) {
    entities.on_events(events, now);
  }

  // What is under a point of the screen (normalized coordinates from -1 to 1),
  // or null
  function pick(ndc_x, ndc_y) {
    pointer.set(ndc_x, ndc_y);
    raycaster.setFromCamera(pointer, camera);
    return entities.pick(raycaster);
  }

  function focus(x, z) {
    rig.set_target(x, z);
    camera_changed();
  }

  function dispose() {
    entities.dispose();
    static_scene.signs.concat(static_scene.dock_labels).forEach((sign) => {
      sign.sprite.material.map.dispose();
      sign.sprite.material.dispose();
    });
    static_scene.mesh.geometry.dispose();
    static_scene.mesh.material.dispose();
    renderer.dispose();
  }

  resize();

  return {
    rig,
    canvas,
    get aspect() {
      return width / height;
    },
    get viewport_height() {
      return height;
    },
    get shadows_on() {
      return shadows_on;
    },
    get stats() {
      return {
        draw_calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        vertices: static_scene.vertex_count,
        instances: entities.stats(),
      };
    },
    entities,
    resize,
    frame,
    mark_dirty,
    camera_changed,
    rotate,
    zoom,
    fit,
    focus,
    attach_simulation,
    on_events,
    sync,
    pick,
    set_shadows,
    dispose,
  };
}
