// Tests of phase 8 (E-005): without WebGL 2, Three.js is not loaded. They
// import js/animations.js directly and give start_scene its two optional
// pieces, so they need neither WebGL nor network.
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

test("con WebGL 2 la librería se pide una vez, y un fallo al armar la escena no sale", async () => {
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
});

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
