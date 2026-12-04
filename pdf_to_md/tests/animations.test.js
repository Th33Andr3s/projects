// Tests of the background rule and of its fail-soft start (RF-16, RNF-10, D-50).
// Neither needs WebGL nor Three.js: the rule is pure, and the start takes its
// WebGL check and its library loader as options.

import {
  setBackgroundConverting,
  shouldAnimate,
  startBackground,
} from "../js/animations.js";
import { assertEqual, assertTrue, test } from "./test_runner.js";

const ALL_CLEAR = {
  reducedMotion: false,
  pageHidden: false,
  converting: false,
  contextLost: false,
};
const CONDITION_NAMES = Object.keys(ALL_CLEAR);

test("shouldAnimate: it moves only when none of the four conditions holds", () => {
  assertEqual(shouldAnimate(ALL_CLEAR), true);
});

for (const name of CONDITION_NAMES) {
  test(`shouldAnimate: ${name} alone keeps it still`, () => {
    assertEqual(shouldAnimate({ ...ALL_CLEAR, [name]: true }), false);
  });
}

test("shouldAnimate: with all four conditions it stays still", () => {
  const allTrue = Object.fromEntries(
    CONDITION_NAMES.map((name) => [name, true]),
  );
  assertEqual(shouldAnimate(allTrue), false);
});

test("shouldAnimate: all sixteen combinations follow the rule", () => {
  for (let mask = 0; mask < 2 ** CONDITION_NAMES.length; mask += 1) {
    const conditions = Object.fromEntries(
      CONDITION_NAMES.map((name, index) => [name, (mask >> index & 1) === 1]),
    );
    assertEqual(shouldAnimate(conditions), mask === 0, `mask ${mask}:`);
  }
});

test("shouldAnimate: a missing or non-boolean condition keeps it still", () => {
  for (const name of CONDITION_NAMES) {
    const { [name]: _removed, ...missing } = ALL_CLEAR;
    assertEqual(shouldAnimate(missing), false, `${name} missing:`);
    assertEqual(
      shouldAnimate({ ...ALL_CLEAR, [name]: 0 }),
      false,
      `${name} = 0:`,
    );
    assertEqual(
      shouldAnimate({ ...ALL_CLEAR, [name]: null }),
      false,
      `${name} = null:`,
    );
  }
});

test("startBackground: without WebGL it does not load the library and stays off", async () => {
  const canvas = document.createElement("canvas");
  let libraryLoads = 0;
  await startBackground(canvas, {
    isWebGlAvailable: () => false,
    loadLibrary: () => {
      libraryLoads += 1;
      return Promise.resolve({});
    },
  });
  assertEqual(libraryLoads, 0, "library loads:");
  assertEqual(canvas.dataset.animation, "off");
});

test("startBackground: if the library does not load it stays off and does not throw", async () => {
  const canvas = document.createElement("canvas");
  await startBackground(canvas, {
    isWebGlAvailable: () => true,
    loadLibrary: () => Promise.reject(new Error("CDN down")),
  });
  assertEqual(canvas.dataset.animation, "off");
});

// A stand-in for the library that records which parts of it the scene touches.
// `then` is not recorded: a promise looks for it when it resolves with this.
function makeRecordingLibrary(touched) {
  return new Proxy({}, {
    get(_target, name) {
      if (name !== "then") touched.push(name);
      return undefined;
    },
  });
}

function withSceneTokens(body) {
  const root = document.documentElement;
  root.style.setProperty("--color_scene", "#1d4ed8");
  root.style.setProperty("--scene_opacity", "0.22");
  return Promise.resolve(body()).finally(() => {
    root.style.removeProperty("--color_scene");
    root.style.removeProperty("--scene_opacity");
  });
}

test("startBackground: without the color tokens nothing is built", async () => {
  const canvas = document.createElement("canvas");
  const touched = [];
  await startBackground(canvas, {
    isWebGlAvailable: () => true,
    loadLibrary: () => Promise.resolve(makeRecordingLibrary(touched)),
  });
  assertEqual(touched.length, 0, "parts of the library used:");
  assertEqual(canvas.dataset.animation, "off");
});

test("startBackground: with the tokens it builds, and a library that breaks leaves it off", () =>
  withSceneTokens(async () => {
    const canvas = document.createElement("canvas");
    const touched = [];
    await startBackground(canvas, {
      isWebGlAvailable: () => true,
      loadLibrary: () => Promise.resolve(makeRecordingLibrary(touched)),
    });
    assertTrue(touched.includes("WebGLRenderer"), "the scene was not built");
    assertEqual(canvas.dataset.animation, "off");
  }));

test("startBackground: a canvas is started only once", async () => {
  const canvas = document.createElement("canvas");
  let libraryLoads = 0;
  const options = {
    isWebGlAvailable: () => true,
    loadLibrary: () => {
      libraryLoads += 1;
      return Promise.reject(new Error("CDN down"));
    },
  };
  await startBackground(canvas, options);
  await startBackground(canvas, options);
  assertEqual(libraryLoads, 1, "library loads:");
});

test("startBackground: without a canvas it does nothing", async () => {
  await startBackground(null);
  await startBackground(undefined);
  assertTrue(true);
});

test("startBackground: a conversion in progress holds the scene until it ends", async () => {
  const canvas = document.createElement("canvas");
  let libraryLoaded = false;
  setBackgroundConverting(true);
  try {
    const started = startBackground(canvas, {
      isWebGlAvailable: () => true,
      loadLibrary: () => {
        libraryLoaded = true;
        return Promise.resolve({});
      },
    });
    // The library may arrive, but nothing is built while converting.
    await new Promise((resolve) => setTimeout(resolve, 300));
    assertEqual(libraryLoaded, true, "library loaded:");
    assertEqual(canvas.dataset.animation, "off", "state while converting:");
    let finished = false;
    started.then(() => finished = true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assertEqual(finished, false, "start finished while converting:");
  } finally {
    setBackgroundConverting(false);
  }
});
