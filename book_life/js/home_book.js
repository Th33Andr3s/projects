// The 3D book of the home screen: covers, spine and leaves made of simple
// shapes. It floats over its place and tilts toward where the pointer is. It
// has two sequences:
// - show the page ("peek"): when the book is tapped it turns toward the person
//   looking at it, opens the cover, leaves it open for a while (while the scene
//   launches fireworks) and closes it. Without changing size.
// - open to read ("open", "land", "release"): it turns and opens the cover;
//   then it slides, grows and stretches until it sits exactly over the book of
//   the reading screen (the right leaf of the 3D is the right leaf of the real
//   book); finally it fades away. This way the reading appears over this same
//   book, with no abrupt change.
//
// This module does not import Three.js: the scene hands the library to it. This
// way, if the CDN fails, nothing breaks.

const BOOK_WIDTH = 100;
const BOOK_HEIGHT = 135;
const BOOK_THICKNESS = 20;
const COVER_THICKNESS = 3;
// The leaves are a little smaller than the covers: the edge of the cover is the
// frame of the real book.
const PAGES_WIDTH = BOOK_WIDTH - 6;
const PAGES_HEIGHT = BOOK_HEIGHT - 6;
// The book lives in front of the sky (hearts and petals are at z = 0), so that
// it never covers them.
const BOOK_DEPTH = 120;
const OPEN_ANGLE = 2.85;
const APPEAR_SPEED = 2.2;
// Opening to read: a pause to turn before opening the cover, the path to the
// real book and the final fade.
const OPEN_COVER_DELAY_SECONDS = 0.2;
const LAND_SECONDS = 1.1;
const RELEASE_SECONDS = 0.3;
// If the tab is asleep and the animation does not advance, the person is not
// left waiting.
const OPEN_SAFETY_SECONDS = 3;
const LAND_SAFETY_SECONDS = 3;
const RELEASE_SAFETY_SECONDS = 1;
// Paper colour of the leaves of the real book (--paper in styles.css): the 3D
// and the real book must match.
const PAPER_COLOR = "#fffdf8";
const HOVER_SCALE = 1.07;
// Speeds at which the book approaches its final pose (per second): no jumps
// between sequences.
const FACING_SPEED = 5;
const COVER_SPEED = 3.4;
// How long the book stays open, counted from when the cover finished opening.
const PEEK_HOLD_SECONDS = 3.1;
const PEEK_SAFETY_SECONDS = 10;
// The open cover takes almost two book widths: the whole is centred and, if it
// does not fit, it is shrunk.
const OPEN_SPREAD_UNITS = BOOK_WIDTH * 1.96;
const SCREEN_FIT_MARGIN = 0.94;

function clamp_unit(value) {
  return Math.min(1, Math.max(0, value));
}

function ease_in_out(value) {
  return value < 0.5 ? 2 * value * value : 1 - (-2 * value + 2) ** 2 / 2;
}

function ease_out(value) {
  return 1 - (1 - value) ** 3;
}

function trace_rounded_rectangle(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function trace_heart(context, center_x, center_y, size) {
  const scale = size / 76;
  context.beginPath();
  context.moveTo(center_x, center_y + 38 * scale);
  context.bezierCurveTo(
    center_x - 46 * scale,
    center_y + 6 * scale,
    center_x - 40 * scale,
    center_y - 34 * scale,
    center_x - 18 * scale,
    center_y - 34 * scale,
  );
  context.bezierCurveTo(
    center_x - 8 * scale,
    center_y - 34 * scale,
    center_x - 2 * scale,
    center_y - 28 * scale,
    center_x,
    center_y - 20 * scale,
  );
  context.bezierCurveTo(
    center_x + 2 * scale,
    center_y - 28 * scale,
    center_x + 8 * scale,
    center_y - 34 * scale,
    center_x + 18 * scale,
    center_y - 34 * scale,
  );
  context.bezierCurveTo(
    center_x + 40 * scale,
    center_y - 34 * scale,
    center_x + 46 * scale,
    center_y + 6 * scale,
    center_x,
    center_y + 38 * scale,
  );
  context.closePath();
}

function trace_sparkle(context, center_x, center_y, radius) {
  context.beginPath();
  for (let point = 0; point < 8; point += 1) {
    const angle = (point * Math.PI) / 4;
    const length = point % 2 === 0 ? radius : radius * 0.28;
    const x = center_x + Math.sin(angle) * length;
    const y = center_y - Math.cos(angle) * length;
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

// Splits a text into lines that fit a width, without cutting words.
function wrap_text(context, text, max_width) {
  const lines = [];
  let line = "";
  text.split(" ").forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > max_width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);
  return lines;
}

// Draws the cover of the book on a canvas: pink and lavender gradient, golden
// frame, the title, the photo (or a heart if there is no photo yet) and the
// names. content = { names, image }.
function draw_cover(canvas, content) {
  const width = canvas.width;
  const height = canvas.height;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#e88fbb");
  background.addColorStop(1, "#a98be3");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  // A soft shine in a corner, without washing out the colours
  const shine = context.createRadialGradient(
    width * 0.25,
    height * 0.18,
    10,
    width * 0.25,
    height * 0.18,
    width * 0.8,
  );
  shine.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  shine.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = shine;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "#ffe29a";
  context.lineWidth = 9;
  trace_rounded_rectangle(context, 28, 28, width - 56, height - 56, 26);
  context.stroke();
  context.strokeStyle = "rgba(255, 255, 255, 0.6)";
  context.lineWidth = 2.5;
  trace_rounded_rectangle(context, 50, 50, width - 100, height - 100, 18);
  context.stroke();

  // Title
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fffaf0";
  context.shadowColor = "rgba(150, 70, 140, 0.55)";
  context.shadowBlur = 10;
  context.font = '700 62px Lora, Georgia, "Times New Roman", serif';
  context.fillText("Libro de vida", width / 2, height * 0.17);
  context.shadowBlur = 0;

  // Photo with a white frame, in 4:3 proportion like the photos of the book
  const photo_width = 340;
  const photo_height = 255;
  const photo_x = (width - photo_width) / 2;
  const photo_y = height * 0.29;
  let is_photo_drawn = false;
  if (content.image) {
    context.save();
    context.shadowColor = "rgba(90, 40, 110, 0.4)";
    context.shadowBlur = 18;
    context.shadowOffsetY = 6;
    context.fillStyle = "#fffdf8";
    trace_rounded_rectangle(
      context,
      photo_x - 9,
      photo_y - 9,
      photo_width + 18,
      photo_height + 18,
      18,
    );
    context.fill();
    context.restore();
    context.save();
    trace_rounded_rectangle(
      context,
      photo_x,
      photo_y,
      photo_width,
      photo_height,
      10,
    );
    context.clip();
    context.drawImage(
      content.image,
      photo_x,
      photo_y,
      photo_width,
      photo_height,
    );
    context.restore();
    // If the browser marked the image as foreign, it cannot be used as a
    // texture: it is drawn without it.
    try {
      context.getImageData(0, 0, 1, 1);
      is_photo_drawn = true;
    } catch {
      return draw_cover(canvas, { ...content, image: null });
    }
  }
  if (!is_photo_drawn) {
    // Central heart: pink with a discreet reflection, without the white halo
    // that made it shine too much
    const heart_y = photo_y + photo_height / 2;
    context.save();
    context.shadowColor = "rgba(150, 50, 110, 0.35)";
    context.shadowBlur = 12;
    context.shadowOffsetY = 4;
    const heart_fill = context.createLinearGradient(
      0,
      heart_y - 70,
      0,
      heart_y + 60,
    );
    heart_fill.addColorStop(0, "#ffb3cf");
    heart_fill.addColorStop(1, "#ff6f9f");
    context.fillStyle = heart_fill;
    trace_heart(context, width / 2, heart_y, 170);
    context.fill();
    context.restore();
    context.fillStyle = "rgba(255, 255, 255, 0.35)";
    context.beginPath();
    context.ellipse(width / 2 - 40, heart_y - 34, 19, 11, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  // Names, on as many lines as needed
  if (content.names) {
    context.fillStyle = "#fffaf0";
    context.shadowColor = "rgba(150, 70, 140, 0.55)";
    context.shadowBlur = 8;
    context.font = 'italic 700 38px Lora, Georgia, "Times New Roman", serif';
    const lines = wrap_text(context, content.names, width - 130).slice(0, 3);
    const first_y = height * 0.77 - ((lines.length - 1) * 46) / 2;
    lines.forEach((line, index) =>
      context.fillText(line, width / 2, first_y + index * 46)
    );
    context.shadowBlur = 0;
  }

  // Sparkles in the corners and a bottom ornament
  context.fillStyle = "#ffe29a";
  [
    [0.15, 0.1, 15],
    [0.85, 0.1, 12],
    [0.14, 0.9, 12],
    [0.86, 0.9, 15],
  ].forEach(([x_ratio, y_ratio, radius]) => {
    trace_sparkle(context, width * x_ratio, height * y_ratio, radius);
    context.fill();
  });
  context.fillStyle = "#fff4f8";
  trace_heart(context, width / 2, height * 0.915, 30);
  context.fill();
}

// Edge of the leaves: thin little lines, like the edge of a real book.
function draw_page_edge(canvas) {
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff7e8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let line = 0; line < canvas.height; line += 4) {
    context.fillStyle = line % 8 === 0
      ? "rgba(190, 160, 120, 0.38)"
      : "rgba(190, 160, 120, 0.16)";
    context.fillRect(0, line, canvas.width, 1.5);
  }
}

// Inner leaf: plain paper with the shadow next to the spine, just like the
// leaves of the real book (.page_left and .page_right in styles.css), so that
// on reaching the reading it is not noticeable where the 3D ends.
function draw_inside_page(canvas, shadow_on_left) {
  const width = canvas.width;
  const height = canvas.height;
  const context = canvas.getContext("2d");
  context.fillStyle = PAPER_COLOR;
  context.fillRect(0, 0, width, height);

  const shadow = context.createLinearGradient(
    shadow_on_left ? 0 : width,
    0,
    shadow_on_left ? width : 0,
    0,
  );
  shadow.addColorStop(0, "rgba(120, 90, 60, 0.28)");
  shadow.addColorStop(0.05, "rgba(120, 90, 60, 0.07)");
  shadow.addColorStop(0.14, "rgba(120, 90, 60, 0)");
  shadow.addColorStop(1, "rgba(120, 90, 60, 0)");
  context.fillStyle = shadow;
  context.fillRect(0, 0, width, height);
}

// Ornament of the open leaf (faint lines and a small heart). It goes on a
// separate layer that fades away when moving to the reading, because the real
// book has a plain leaf.
function draw_inside_decor(canvas) {
  const width = canvas.width;
  const height = canvas.height;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);

  context.fillStyle = "rgba(200, 165, 125, 0.4)";
  for (let line = height * 0.2; line < height * 0.8; line += height * 0.075) {
    context.fillRect(width * 0.16, line, width * 0.68, 2);
  }

  context.fillStyle = "rgba(235, 105, 160, 0.5)";
  trace_heart(context, width / 2, height * 0.9, 30);
  context.fill();
}

function draw_glow(canvas) {
  const context = canvas.getContext("2d");
  const half = canvas.width / 2;
  const gradient = context.createRadialGradient(
    half,
    half,
    4,
    half,
    half,
    half,
  );
  gradient.addColorStop(0, "rgba(255, 150, 200, 0.7)");
  gradient.addColorStop(0.5, "rgba(255, 150, 200, 0.22)");
  gradient.addColorStop(1, "rgba(255, 150, 200, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
}

function make_texture(THREE, width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, texture };
}

export function create_home_book(THREE) {
  const root = new THREE.Group(); // screen position and size
  const body = new THREE.Group(); // turning and floating
  root.add(body);
  root.visible = false;

  // Moderate light: with more, the light colours of the cover burn out and the
  // heart looks lit.
  root.add(new THREE.AmbientLight(0xffffff, 1.25));
  const key_light = new THREE.DirectionalLight(0xffffff, 1.6);
  key_light.position.set(-120, 160, 320);
  root.add(key_light);

  // What the cover carries: it is changed with set_cover when the photo and the
  // names arrive
  let cover_content = { names: "", image: null };
  const cover = make_texture(
    THREE,
    512,
    690,
    (canvas) => draw_cover(canvas, cover_content),
  );
  const page_edge = make_texture(THREE, 64, 128, draw_page_edge);
  const glow = make_texture(THREE, 256, 256, draw_glow);
  const inside_left = make_texture(
    THREE,
    256,
    346,
    (canvas) => draw_inside_page(canvas, false),
  );
  const inside_right = make_texture(
    THREE,
    256,
    346,
    (canvas) => draw_inside_page(canvas, true),
  );
  const inside_decor = make_texture(THREE, 256, 346, draw_inside_decor);

  const materials = {
    paper: new THREE.MeshStandardMaterial({ color: 0xfff4e2, roughness: 0.9 }),
    edge: new THREE.MeshStandardMaterial({ color: 0xc477ac, roughness: 0.6 }),
    back: new THREE.MeshStandardMaterial({ color: 0xa06bc2, roughness: 0.6 }),
    spine: new THREE.MeshStandardMaterial({ color: 0xb866ae, roughness: 0.5 }),
    page_edge: new THREE.MeshStandardMaterial({
      map: page_edge.texture,
      roughness: 0.9,
    }),
    cover: new THREE.MeshStandardMaterial({
      map: cover.texture,
      roughness: 0.5,
    }),
    // No lights: the paper of the 3D must look the same colour as that of the
    // real book
    inside_left: new THREE.MeshBasicMaterial({ map: inside_left.texture }),
    inside_right: new THREE.MeshBasicMaterial({ map: inside_right.texture }),
  };
  const all_materials = Object.values(materials);
  const decor_material = new THREE.MeshBasicMaterial({
    map: inside_decor.texture,
    transparent: true,
    depthWrite: false,
  });

  // Leaves
  const pages_depth = BOOK_THICKNESS - COVER_THICKNESS * 2;
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(PAGES_WIDTH, PAGES_HEIGHT, pages_depth),
    [
      materials.page_edge,
      materials.paper,
      materials.page_edge,
      materials.page_edge,
      materials.inside_right,
      materials.paper,
    ],
  );
  body.add(pages);

  // Back cover
  const back_cover = new THREE.Mesh(
    new THREE.BoxGeometry(BOOK_WIDTH, BOOK_HEIGHT, COVER_THICKNESS),
    [
      materials.edge,
      materials.edge,
      materials.edge,
      materials.edge,
      materials.paper,
      materials.back,
    ],
  );
  back_cover.position.z = -(BOOK_THICKNESS / 2 - COVER_THICKNESS / 2);
  body.add(back_cover);

  // Spine. It sticks out a little from the covers on all sides: if its faces
  // coincided exactly with those of the covers, the graphics card would pick
  // one or the other at random on every frame and the edge would flicker
  // between light and dark purple.
  const spine = new THREE.Mesh(
    new THREE.BoxGeometry(5, BOOK_HEIGHT + 1, BOOK_THICKNESS + 1.2),
    materials.spine,
  );
  spine.position.x = -BOOK_WIDTH / 2 + 1.8;
  body.add(spine);

  // Front cover: it turns on the spine, which is its hinge
  const hinge = new THREE.Group();
  hinge.position.set(
    -BOOK_WIDTH / 2,
    0,
    BOOK_THICKNESS / 2 - COVER_THICKNESS / 2,
  );
  const front_cover = new THREE.Mesh(
    new THREE.BoxGeometry(BOOK_WIDTH, BOOK_HEIGHT, COVER_THICKNESS),
    [
      materials.edge,
      materials.edge,
      materials.edge,
      materials.edge,
      materials.cover,
      materials.inside_left,
    ],
  );
  front_cover.position.x = BOOK_WIDTH / 2;
  hinge.add(front_cover);
  body.add(hinge);

  // Ornament of the two open leaves, just in front of the paper. The one on the
  // cover is a child of the cover, so it goes along with it.
  const decor_right = new THREE.Mesh(
    new THREE.PlaneGeometry(PAGES_WIDTH, PAGES_HEIGHT),
    decor_material,
  );
  decor_right.position.z = pages_depth / 2 + 0.06;
  body.add(decor_right);
  const decor_left = new THREE.Mesh(
    new THREE.PlaneGeometry(BOOK_WIDTH, BOOK_HEIGHT),
    decor_material,
  );
  decor_left.position.z = -COVER_THICKNESS / 2 - 0.06;
  decor_left.rotation.y = Math.PI;
  front_cover.add(decor_left);

  // Glow behind the book
  const glow_sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow.texture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  glow_sprite.scale.set(BOOK_WIDTH * 3, BOOK_WIDTH * 3, 1);
  glow_sprite.position.z = -70;
  root.add(glow_sprite);

  // State
  let slot_x = 0;
  let slot_y = 0;
  let slot_scale = 1;
  let viewport_width = 1000;
  let appear = 0;
  let hover_target = 1;
  let hover_current = 1;
  // idle | peeking | opening | open_hold | landing | landed | releasing | gone
  let state = "idle";
  let timeline = 0; // seconds since the current sequence began
  let facing = 0; // 0 three-quarter view, 1 face on
  let cover_open = 0; // 0 closed, 1 fully open
  let held_open = 0;
  let land_progress = 0; // 0 in its home-screen place, 1 over the real book
  let release_progress = 0;
  let applied_opacity = 1;
  let target = null; // real book rect: { x, y, page_w, page_h }, in screen px
  let has_notified_open = false;
  let on_open_callback = null;
  let sequence_resolve = null;
  let sequence_promise = null;
  let safety_timer = 0;

  function set_opacity(value) {
    applied_opacity = value;
    all_materials.forEach((material) => {
      material.transparent = value < 1;
      material.opacity = value;
    });
  }

  function lerp(from, to, amount) {
    return from + (to - from) * amount;
  }

  function finish_sequence(next_state) {
    clearTimeout(safety_timer);
    state = next_state;
    // If the safety timeout cut the path short, the book ends up where it
    // should have arrived
    if (next_state === "landed") land_progress = 1;
    if (next_state === "gone") root.visible = false;
    const resolve = sequence_resolve;
    sequence_resolve = null;
    sequence_promise = null;
    on_open_callback = null;
    if (resolve) resolve();
  }

  // Cuts the sequence in progress (if there is one), telling whoever was
  // waiting for it.
  function cancel_sequence() {
    clearTimeout(safety_timer);
    const resolve = sequence_resolve;
    sequence_resolve = null;
    sequence_promise = null;
    on_open_callback = null;
    if (resolve) resolve();
  }

  function begin_sequence(next_state, safety_seconds, safety_state) {
    state = next_state;
    timeline = 0;
    held_open = 0;
    has_notified_open = false;
    sequence_promise = new Promise((resolve) => {
      sequence_resolve = resolve;
    });
    safety_timer = setTimeout(
      () => finish_sequence(safety_state),
      safety_seconds * 1000,
    );
    return sequence_promise;
  }

  // From the closed book of the home screen to the real book of the reading: it
  // slides, grows and stretches until it covers it.
  function start_landing() {
    land_progress = 0;
    return begin_sequence("landing", LAND_SAFETY_SECONDS, "landed");
  }

  return {
    group: root,

    // Where and at what size it is drawn on the home screen, in screen pixels.
    // The scene provides it on every frame.
    place(x, y, slot_width, slot_height, screen_width) {
      slot_x = x;
      slot_y = y;
      slot_scale = Math.min(
        slot_width / (BOOK_WIDTH * 1.1),
        slot_height / (BOOK_HEIGHT * 1.05),
      );
      viewport_width = screen_width;
    },

    // Where the real book of the reading is (or null if it is not visible yet).
    // The right leaf of the 3D fits over its right leaf: x and y are the centre
    // of that leaf and page_w and page_h its size.
    set_target(next_target) {
      target = next_target;
    },

    set_visible(is_visible) {
      root.visible = is_visible;
    },

    set_hover(is_hovering) {
      hover_target = is_hovering ? HOVER_SCALE : 1;
    },

    // Goes back to the closed book and makes it appear softly.
    reset() {
      cancel_sequence();
      state = "idle";
      timeline = 0;
      appear = 0;
      facing = 0;
      cover_open = 0;
      land_progress = 0;
      release_progress = 0;
      target = null;
      hinge.rotation.y = 0;
      set_opacity(1);
    },

    // Redraws the cover, for example when the typeface finishes loading.
    redraw_cover() {
      draw_cover(cover.canvas, cover_content);
      cover.texture.needsUpdate = true;
    },

    // Changes what the cover carries: { names, image }, with image already
    // loaded or null.
    set_cover(content) {
      cover_content = {
        names: content.names || "",
        image: content.image || null,
      };
      this.redraw_cover();
    },

    // It turns, opens the cover, leaves it open and closes it. It does not
    // change size. It signals when the cover is already open (to launch the
    // fireworks) and returns a promise that ends when it closes.
    peek(on_open) {
      if (state !== "idle") return sequence_promise || Promise.resolve();
      on_open_callback = on_open;
      return begin_sequence("peeking", PEEK_SAFETY_SECONDS, "idle");
    },

    // It turns toward the person looking at it and opens the cover, which stays
    // open. The promise ends when the cover is fully open; after that land()
    // has to be called.
    open() {
      if (state !== "idle" && state !== "peeking") {
        return sequence_promise || Promise.resolve();
      }
      // If it was showing the page, that sequence is cut and the opening goes
      // on from the current pose: the pose smooths itself, so there are no
      // jumps and the cover does not close again.
      const was_peeking = state === "peeking";
      cancel_sequence();
      const promise = begin_sequence(
        "opening",
        OPEN_SAFETY_SECONDS,
        "open_hold",
      );
      if (was_peeking) timeline = OPEN_COVER_DELAY_SECONDS;
      return promise;
    },

    // With the cover open, it takes the book until it sits over the real book.
    // The target has to be given beforehand with set_target. The promise ends
    // when it has arrived: there the reading can appear on top.
    land() {
      if (state === "opening") return sequence_promise.then(start_landing);
      if (state === "open_hold") return start_landing();
      return sequence_promise || Promise.resolve();
    },

    // Fades out the 3D book, already covered by the real book. The promise ends
    // when it has disappeared.
    release() {
      if (state === "gone" || state === "idle") return Promise.resolve();
      cancel_sequence();
      release_progress = 0;
      return begin_sequence("releasing", RELEASE_SAFETY_SECONDS, "gone");
    },

    update(time, delta, pointer, can_animate) {
      if (!root.visible) return;

      appear = can_animate ? Math.min(1, appear + delta * APPEAR_SPEED) : 1;
      hover_current += (hover_target - hover_current) * Math.min(1, delta * 8);
      const float_offset = can_animate ? Math.sin(time * 1.4) * 3.5 : 0;

      // Where the pose and the cover are heading at each moment
      let facing_target = 0;
      let cover_target = 0;

      if (state === "peeking") {
        timeline += delta;
        facing_target = 1;
        if (!has_notified_open && cover_open >= 0.92) {
          has_notified_open = true;
          if (on_open_callback) on_open_callback();
        }
        if (has_notified_open) held_open += delta;
        cover_target = held_open < PEEK_HOLD_SECONDS ? 1 : 0;
        const is_closed_again = held_open >= PEEK_HOLD_SECONDS &&
          cover_open < 0.02 && facing < 0.02;
        if (is_closed_again) finish_sequence("idle");
      } else if (state !== "idle") {
        facing_target = 1;
        if (state === "opening") {
          timeline += delta;
          cover_target = timeline > OPEN_COVER_DELAY_SECONDS ? 1 : 0;
          if (cover_open >= 0.97) finish_sequence("open_hold");
        } else {
          cover_target = 1;
        }
        if (state === "landing") {
          land_progress = Math.min(1, land_progress + delta / LAND_SECONDS);
          if (land_progress >= 1) finish_sequence("landed");
        }
        if (state === "releasing") {
          release_progress = Math.min(
            1,
            release_progress + delta / RELEASE_SECONDS,
          );
          if (release_progress >= 1) finish_sequence("gone");
        }
      }

      // When there is no animation (reduced motion), each pose is reached at
      // once.
      const facing_step = can_animate ? 1 - Math.exp(-FACING_SPEED * delta) : 1;
      const cover_step = can_animate ? 1 - Math.exp(-COVER_SPEED * delta) : 1;
      facing += (facing_target - facing) * facing_step;
      cover_open += (cover_target - cover_open) * cover_step;

      // Resting turn: three-quarters, so that the spine shows, and toward where
      // the pointer is
      const idle_y = -0.42 + (can_animate ? pointer.x * 0.7 : 0);
      const idle_x = 0.1 + (can_animate ? pointer.y * 0.35 : 0);
      body.rotation.y = idle_y * (1 - facing);
      body.rotation.x = idle_x * (1 - facing);

      // Advance toward the real book (m) and fine adjustment of the shape
      // (alignment), which goes in the second part of the path
      const m = target ? ease_in_out(clamp_unit(land_progress)) : 0;
      const alignment = ease_in_out(clamp_unit((m - 0.3) / 0.7));

      const open_amount = ease_in_out(clamp_unit(cover_open));
      let angle = open_amount * OPEN_ANGLE;
      angle += (Math.PI - angle) * alignment;
      hinge.rotation.y = -angle;

      // When aligned, the open cover ends up flat and exactly the size of a
      // leaf, next to the left edge of the leaves
      hinge.position.x = -BOOK_WIDTH / 2 +
        ((BOOK_WIDTH - PAGES_WIDTH) / 2) * alignment;
      front_cover.scale.set(
        lerp(1, PAGES_WIDTH / BOOK_WIDTH, alignment),
        lerp(1, PAGES_HEIGHT / BOOK_HEIGHT, alignment),
        1,
      );
      front_cover.position.x = (BOOK_WIDTH / 2) * front_cover.scale.x;
      // The spine, seen from the front with the book open, would look like a
      // strip between the leaves: it is made thinner
      const spine_hidden = Math.min(1, open_amount * 0.8 + alignment * 0.2);
      spine.visible = spine_hidden < 0.995;
      spine.scale.x = Math.max(0.01, 1 - spine_hidden);

      // With the cover open the whole takes almost two widths: it is centred so
      // that it is not shifted to one side
      const left_extent = Math.min(
        -BOOK_WIDTH / 2 + BOOK_WIDTH * Math.cos(angle),
        -BOOK_WIDTH / 2,
      );
      const spread_center = (left_extent + BOOK_WIDTH / 2) / 2;
      body.position.x = -spread_center * facing * (1 - m);
      body.position.y = float_offset * (1 - m);

      // On narrow screens the open book shrinks just enough not to overflow;
      // with the cover closed it does not change
      const fit_open = Math.min(
        1,
        (viewport_width * SCREEN_FIT_MARGIN) / (OPEN_SPREAD_UNITS * slot_scale),
      );
      const fit = 1 - (1 - fit_open) * open_amount;
      const base_scale = slot_scale * fit * hover_current *
        (0.6 + 0.4 * ease_out(appear));

      if (target) {
        // Each axis separately: the real book does not have the same
        // proportions as the 3D
        const target_x_scale = target.page_w / PAGES_WIDTH;
        const target_y_scale = target.page_h / PAGES_HEIGHT;
        root.position.set(
          lerp(slot_x, target.x, m),
          lerp(slot_y, target.y, m),
          BOOK_DEPTH,
        );
        root.scale.set(
          lerp(base_scale, target_x_scale, m),
          lerp(base_scale, target_y_scale, m),
          lerp(base_scale, Math.min(target_x_scale, target_y_scale), m),
        );
      } else {
        root.position.set(slot_x, slot_y, BOOK_DEPTH);
        root.scale.setScalar(base_scale);
      }

      // Opacity: the 3D only fades at the end, when the real book already
      // covers it
      const overall_opacity = state === "releasing"
        ? 1 - release_progress
        : state === "gone"
        ? 0
        : 1;
      if (overall_opacity !== applied_opacity) set_opacity(overall_opacity);

      // The glow and the ornament of the leaves go out while the book arrives
      // at the real book
      const glow_pulse = 0.5 + (can_animate ? Math.sin(time * 2) * 0.12 : 0);
      glow_sprite.material.opacity = glow_pulse * (1 - m) * overall_opacity;
      decor_material.opacity = (1 - clamp_unit(m / 0.5)) * overall_opacity;
      decor_right.visible = decor_material.opacity > 0.01;
      decor_left.visible = decor_right.visible;
    },
  };
}
