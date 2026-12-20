// Tests of phase 8 (E-005): without WebGL 2, Three.js is not loaded. They
// import js/animations.js directly and give start_scene its two optional
// pieces, so they need neither WebGL nor network.
//
// Tests of phase 9 (H-4): the color of the particles is the one of the
// --color_accent property of the page, read when the scene is built. The test
// page has no style sheet of the product, so each case sets the property on the
// root element itself and removes it afterwards.
//
// start_scene prepares the scene only once per module, so every case imports
// the module with a different query string to get a fresh copy.
//
// What they cannot check: the console of the real page without WebGL, because
// this suite cannot switch WebGL off (docs/03-arquitectura.md, 1.13 and 4.10).
import { assert_equal, assert_true, test } from "./test_runner.js";

let copy_number = 0;

async function fresh_module() {
  copy_number += 1;
  return await import(`../js/animations.js?case=${copy_number}`);
}

// Records everything the code writes to the console while `body` runs, and
// puts the console back afterwards.
async function with_console_watch(body) {
  const written = [];
  const original = {};
  for (const name of ["log", "info", "warn", "error", "debug"]) {
    original[name] = console[name];
    console[name] = (...parts) => written.push(`${name}: ${parts.join(" ")}`);
  }
  try {
    await body();
  } finally {
    Object.assign(console, original);
  }
  return written;
}

// Makes document.createElement("canvas").getContext answer like a browser that
// has the given kinds of context. Each kind answers with a context whose
// WEBGL_lose_context extension records that it was let go.
async function with_contexts(kinds, body) {
  const original = HTMLCanvasElement.prototype.getContext;
  const requested = [];
  const let_go = [];
  HTMLCanvasElement.prototype.getContext = function (kind) {
    requested.push(kind);
    if (!kinds.includes(kind)) return null;
    return {
      getExtension: (name) =>
        name === "WEBGL_lose_context"
          ? { loseContext: () => let_go.push(kind) }
          : null,
    };
  };
  try {
    await body({ requested, let_go });
  } finally {
    HTMLCanvasElement.prototype.getContext = original;
  }
}

// The color the page would have in --color_accent. It is not the accent of the
// product, so the case fails if the code keeps a color of its own.
const KNOWN_ACCENT = "#a1b2c3";
const ACCENT_PROPERTY = "--color_accent";

async function with_accent(value, body) {
  const root = document.documentElement;
  if (value === null) root.style.removeProperty(ACCENT_PROPERTY);
  else root.style.setProperty(ACCENT_PROPERTY, value);
  try {
    await body();
  } finally {
    root.style.removeProperty(ACCENT_PROPERTY);
  }
}

// Reduced motion on, so building the scene leaves no animation loop running.
async function with_reduced_motion(body) {
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  try {
    await body();
  } finally {
    globalThis.matchMedia = original;
  }
}

// A stand-in for Three.js with just what build_scene calls. It records the
// color each Color and each PointsMaterial is created with.
function make_recording_library() {
  const record = { colors: [], material_colors: [], load_calls: 0 };
  const color_stub = {
    copy() {
      return this;
    },
    lerp() {
      return this;
    },
  };
  const library = {
    WebGLRenderer: class {
      setClearColor() {}
      setPixelRatio() {}
      setSize() {}
      render() {}
    },
    Scene: class {
      add() {}
    },
    PerspectiveCamera: class {
      position = {};
      updateProjectionMatrix() {}
    },
    BufferAttribute: class {
      setUsage() {}
    },
    DynamicDrawUsage: 0,
    BufferGeometry: class {
      setAttribute() {}
    },
    Color: class {
      constructor(value) {
        record.colors.push(value);
      }
      copy() {
        return this;
      }
      lerp() {
        return this;
      }
    },
    CanvasTexture: class {},
    SRGBColorSpace: "srgb",
    PointsMaterial: class {
      color = color_stub;
      constructor(options) {
        record.material_colors.push(options.color);
      }
    },
    AdditiveBlending: 2,
    Points: class {
      scale = { set() {} };
    },
    Group: class {
      rotation = {};
      scale = { setScalar() {} };
      add() {}
    },
  };
  const load_library = () => {
    record.load_calls += 1;
    return Promise.resolve(library);
  };
  return { record, load_library };
}

function make_spy_library() {
  const calls = { count: 0 };
  // An empty object is not Three.js: building the scene fails and start_scene
  // must absorb it.
  const load_library = () => {
    calls.count += 1;
    return Promise.resolve({});
  };
  return { calls, load_library };
}

test("sin WebGL 2 no se pide la librería y nada llega a la consola", async () => {
  const { start_scene } = await fresh_module();
  const { calls, load_library } = make_spy_library();
  const written = await with_console_watch(() =>
    start_scene(document.createElement("canvas"), {
      is_webgl_available: () => false,
      load_library,
    })
  );
  assert_equal(calls.count, 0, "times the library was requested:");
  assert_equal(written.join(" | "), "", "console output:");
});

test("con WebGL 2 la librería se pide una vez, y un fallo al armar la escena no sale", () =>
  // With the property set, start_scene gets as far as building the scene,
  // which fails with the empty library and must not come out.
  with_accent(KNOWN_ACCENT, async () => {
    const { start_scene } = await fresh_module();
    const { calls, load_library } = make_spy_library();
    const written = await with_console_watch(() =>
      start_scene(document.createElement("canvas"), {
        is_webgl_available: () => true,
        load_library,
      })
    );
    assert_equal(calls.count, 1, "times the library was requested:");
    assert_equal(written.join(" | "), "", "console output:");
  }));

test("el detector de fábrica pide webgl2: con solo webgl no se pide la librería", () =>
  with_contexts(["webgl"], async ({ requested }) => {
    const { start_scene } = await fresh_module();
    const { calls, load_library } = make_spy_library();
    await start_scene(document.createElement("canvas"), { load_library });
    assert_equal(calls.count, 0, "times the library was requested:");
    assert_true(
      requested.includes("webgl2"),
      `contexts asked for: ${requested.join(", ")}`,
    );
  }));

test("el detector de fábrica con webgl2 pide la librería y suelta el contexto", () =>
  with_contexts(["webgl2"], async ({ requested, let_go }) => {
    const { start_scene } = await fresh_module();
    const { calls, load_library } = make_spy_library();
    await start_scene(document.createElement("canvas"), { load_library });
    assert_equal(calls.count, 1, "times the library was requested:");
    assert_equal(requested.join(","), "webgl2");
    assert_equal(let_go.join(","), "webgl2", "contexts let go:");
  }));

test("si pedir el contexto lanza un error, no hay fondo y no sale ningún error", () =>
  with_contexts([], async () => {
    HTMLCanvasElement.prototype.getContext = () => {
      throw new Error("the browser refused the context");
    };
    const { start_scene } = await fresh_module();
    const { calls, load_library } = make_spy_library();
    const written = await with_console_watch(() =>
      start_scene(document.createElement("canvas"), { load_library })
    );
    assert_equal(calls.count, 0, "times the library was requested:");
    assert_equal(written.join(" | "), "", "console output:");
  }));

test("las partículas se crean con el color de --color_accent de la página", () =>
  with_accent(KNOWN_ACCENT, () =>
    with_reduced_motion(async () => {
      const { start_scene } = await fresh_module();
      const { record, load_library } = make_recording_library();
      await start_scene(document.createElement("canvas"), {
        is_webgl_available: () => true,
        load_library,
      });
      assert_equal(record.load_calls, 1, "times the library was requested:");
      // The first Color is the base color of the particles; the second, the
      // white of the flash, is not the particle color.
      assert_equal(record.colors[0], KNOWN_ACCENT, "base color:");
      assert_equal(
        record.material_colors.join(","),
        KNOWN_ACCENT,
        "material colors:",
      );
    })));

test("el color se pide a getComputedStyle con el nombre --color_accent y se le quitan los espacios de los lados", () =>
  with_reduced_motion(async () => {
    // Chrome already hands the value back trimmed, so the real style cannot
    // show whether the code trims it. Browsers have returned custom property
    // values with a space in front, so getComputedStyle is replaced here by a
    // stand-in that does.
    const original = globalThis.getComputedStyle;
    const asked = [];
    globalThis.getComputedStyle = () => ({
      getPropertyValue: (name) => {
        asked.push(name);
        return `  ${KNOWN_ACCENT} \n`;
      },
    });
    try {
      const { start_scene } = await fresh_module();
      const { record, load_library } = make_recording_library();
      await start_scene(document.createElement("canvas"), {
        is_webgl_available: () => true,
        load_library,
      });
      assert_equal(asked.join(","), ACCENT_PROPERTY, "properties asked for:");
      assert_equal(record.colors[0], KNOWN_ACCENT, "base color:");
      assert_equal(record.material_colors[0], KNOWN_ACCENT, "material color:");
    } finally {
      globalThis.getComputedStyle = original;
    }
  }));

test("sin --color_accent no se arma la escena: la librería se pide y no recibe ninguna llamada", () =>
  with_accent(null, () =>
    with_reduced_motion(async () => {
      const { start_scene } = await fresh_module();
      const { record, load_library } = make_recording_library();
      const written = await with_console_watch(() =>
        start_scene(document.createElement("canvas"), {
          is_webgl_available: () => true,
          load_library,
        })
      );
      assert_equal(record.load_calls, 1, "times the library was requested:");
      assert_equal(record.colors.length, 0, "colors created:");
      assert_equal(record.material_colors.length, 0, "materials created:");
      assert_equal(written.join(" | "), "", "console output:");
    })));
