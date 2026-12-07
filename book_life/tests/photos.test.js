// Tests of js/images.js called by themselves: the crop, the size cap, the
// refusals, the storage paths and the signed-link cache. The module is
// imported in the test page, where the import map sends the Supabase library
// to the fake client, so nothing here reaches the real project.
//
// Where the expected values come from:
// - Sizes: worked out by hand from the rule "crop to 4:3 at the centre, then
//   shrink to at most 1200 x 900, never enlarge". For example 1600 x 600 is
//   cut to 800 wide (600 * 4 / 3) and stays 800 x 600; 1199 x 900 is a little
//   narrower than 4:3, so its height is cut to 899.
// - Crop position: images made of coloured stripes. The colour of a point of
//   the result is worked out by hand from where the stripes start, and
//   compared with a tolerance because the result is a JPEG.
// - Paths: the pattern of section 4 of the architecture.
// - Link cache: the link is reused for 50 minutes, so a request 49 minutes 59
//   seconds later is served from the cache and one at 50 minutes is not.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  build_cover_photo_path,
  build_photo_path,
  clear_photo_cache,
  forget_photo_url,
  get_photo_url,
  prepare_photo,
  remove_photo,
  upload_photo,
} from "../js/images.js";
import {
  make_image_file,
  make_signed_in_state,
  read_image_size,
  read_pixel,
} from "./page_driver.js";

const RED = [220, 30, 30];
const GREEN = [30, 200, 30];
const BLUE = [30, 30, 220];
const YELLOW = [220, 220, 30];
const COLOR_TOLERANCE = 45;
const MEGABYTE = 1024 * 1024;
const MINUTE = 60 * 1000;
const START_TIME = 1790000000000;

function assert_color(actual, expected, message) {
  const distance = Math.max(
    ...actual.map((value, index) => Math.abs(value - expected[index])),
  );
  assert_true(
    distance <= COLOR_TOLERANCE,
    `${message}: expected about [${expected}] but got [${actual}]`,
  );
}

function stripes(direction, colors, stripe_size) {
  return (context) => {
    colors.forEach((color, index) => {
      context.fillStyle = `rgb(${color.join(",")})`;
      if (direction === "across") {
        context.fillRect(index * stripe_size, 0, stripe_size, 100000);
      } else {
        context.fillRect(0, index * stripe_size, 100000, stripe_size);
      }
    });
  };
}

function fresh_state() {
  clear_photo_cache();
  const state = make_signed_in_state();
  globalThis.fake_supabase_state = state;
  return state;
}

async function at_time(milliseconds, action) {
  const real_now = Date.now;
  Date.now = () => milliseconds;
  try {
    return await action();
  } finally {
    Date.now = real_now;
  }
}

test("foto: el tamaño que sale, recortada a 4:3 y sin agrandar (tabla a mano)", async () => {
  // [width, height, result width, result height]
  const cases = [
    [4000, 3000, 1200, 900],
    [3000, 4000, 1200, 900],
    [1600, 600, 800, 600],
    [800, 600, 800, 600],
    [40, 30, 40, 30],
    [1199, 900, 1199, 899],
    [1200, 900, 1200, 900],
    [1201, 900, 1200, 900],
    [1201, 901, 1200, 900],
    [1200, 901, 1200, 900],
  ];
  for (const [width, height, expected_width, expected_height] of cases) {
    const file = await make_image_file(width, height);
    const result = await prepare_photo(file);
    assert_true(result.ok, `${width} x ${height} was refused`);
    assert_equal(result.blob.type, "image/jpeg");
    const size = await read_image_size(result.blob);
    assert_deep_equal(
      [size.width, size.height],
      [expected_width, expected_height],
      `${width} x ${height}`,
    );
  }
});

test("foto: una foto pequeña no se agranda", async () => {
  const result = await prepare_photo(await make_image_file(300, 200));
  const size = await read_image_size(result.blob);
  // 300 x 200 is wider than 4:3, so it is cut to 267 wide (200 * 4 / 3
  // rounded) and kept at its own resolution.
  assert_deep_equal([size.width, size.height], [267, 200]);
});

test("foto: se recorta por el centro (ancha)", async () => {
  // Stripes of 400 px: red, green, blue, yellow. The centre 800 px are the
  // green and blue stripes, so the left half of the result is green and the
  // right half is blue.
  const file = await make_image_file(
    1600,
    600,
    stripes("across", [RED, GREEN, BLUE, YELLOW], 400),
  );
  const result = await prepare_photo(file);
  const size = await read_image_size(result.blob);
  assert_deep_equal([size.width, size.height], [800, 600]);
  assert_color(await read_pixel(result.blob, 5, 300), GREEN, "far left");
  assert_color(await read_pixel(result.blob, 300, 300), GREEN, "left");
  assert_color(await read_pixel(result.blob, 500, 300), BLUE, "right");
  assert_color(await read_pixel(result.blob, 795, 300), BLUE, "far right");
});

test("foto: se recorta por el centro (alta)", async () => {
  // Stripes of 875 px high: the cut keeps rows 875 to 3125 of 4000, which is
  // 1125 rows of the second stripe and 1125 of the third. Scaled by 0.4, the
  // top half of the result (rows 0 to 449) is green and the bottom is blue.
  const file = await make_image_file(
    3000,
    4000,
    (context) => {
      const bands = [[0, RED], [875, GREEN], [2000, BLUE], [3125, YELLOW]];
      bands.forEach(([top, color], index) => {
        const bottom = bands[index + 1]?.[0] ?? 4000;
        context.fillStyle = `rgb(${color.join(",")})`;
        context.fillRect(0, top, 3000, bottom - top);
      });
    },
  );
  const result = await prepare_photo(file);
  const size = await read_image_size(result.blob);
  assert_deep_equal([size.width, size.height], [1200, 900]);
  assert_color(await read_pixel(result.blob, 600, 100), GREEN, "top");
  assert_color(await read_pixel(result.blob, 600, 800), BLUE, "bottom");
});

test("foto: el fondo transparente sale blanco, no negro", async () => {
  const file = await make_image_file(800, 600, () => {});
  const result = await prepare_photo(file);
  assert_color(
    await read_pixel(result.blob, 400, 300),
    [255, 255, 255],
    "centre",
  );
  assert_color(await read_pixel(result.blob, 2, 2), [255, 255, 255], "corner");
});

test("foto: se rechaza lo que no es una imagen", async () => {
  const result = await prepare_photo(
    new File(["texto"], "nota.txt", { type: "text/plain" }),
  );
  assert_deep_equal(result, {
    ok: false,
    message: "Ese archivo no es una imagen.",
  });
});

test("foto: el máximo de entrada es 25 MB, en el borde exacto", async () => {
  const too_big = new File(
    [new Uint8Array(25 * MEGABYTE + 1)],
    "grande.png",
    { type: "image/png" },
  );
  const refused = await prepare_photo(too_big);
  assert_deep_equal(refused, {
    ok: false,
    message: "La foto es demasiado grande. El máximo es 25 MB.",
  });

  // Exactly 25 MB passes the size check and then fails because the bytes are
  // not an image: a different message proves the check is on the boundary.
  const exact = new File([new Uint8Array(25 * MEGABYTE)], "justa.png", {
    type: "image/png",
  });
  const unreadable = await prepare_photo(exact);
  assert_deep_equal(unreadable, {
    ok: false,
    message: "No pudimos leer esa foto. Prueba con otra, en formato JPG o PNG.",
  });
});

test("foto: un archivo de imagen que no se puede leer da un aviso claro", async () => {
  const result = await prepare_photo(
    new File([new Uint8Array([1, 2, 3, 4])], "rota.jpg", {
      type: "image/jpeg",
    }),
  );
  assert_equal(result.ok, false);
  assert_equal(
    result.message,
    "No pudimos leer esa foto. Prueba con otra, en formato JPG o PNG.",
  );
});

test("rutas: pages/{id}-{marca}.jpg y cover/cover-{marca}.jpg", async () => {
  await at_time(START_TIME, () => {
    assert_equal(
      build_photo_path("abc-123"),
      `pages/abc-123-${START_TIME}.jpg`,
    );
    assert_equal(build_cover_photo_path(), `cover/cover-${START_TIME}.jpg`);
  });
  await at_time(START_TIME + 1, () => {
    assert_equal(
      build_photo_path("abc-123"),
      `pages/abc-123-${START_TIME + 1}.jpg`,
    );
  });
});

test("subir: va al contenedor privado, sin reemplazar, como JPEG", async () => {
  const state = fresh_state();
  const blob = new Blob(["foto"], { type: "image/jpeg" });
  const result = await upload_photo("pages/a-1.jpg", blob);
  assert_deep_equal(result, { ok: true });
  assert_true(state.files.has("pages/a-1.jpg"));
  const upload = state.notes.find((item) => item.operation === "upload");
  assert_equal(upload.bucket, "book_images");
  assert_equal(upload.upsert, false);
  assert_equal(upload.content_type, "image/jpeg");
});

test("subir: si falla, devuelve el aviso y no deja nada guardado", async () => {
  const state = fresh_state();
  const blob = new Blob(["foto"]);
  state.failures.push({
    storage: "upload",
    error: { message: "boom" },
    once: true,
  });
  const generic = await upload_photo("pages/a-1.jpg", blob);
  assert_deep_equal(generic, {
    ok: false,
    message: "Algo salió mal. Inténtalo de nuevo en un momento.",
  });
  state.failures.push({
    storage: "upload",
    throws: new TypeError("Failed to fetch"),
    once: true,
  });
  const offline = await upload_photo("pages/a-1.jpg", blob);
  assert_deep_equal(offline, {
    ok: false,
    message:
      "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.",
  });
  assert_equal(state.files.size, 0);
});

test("borrar foto: sin ruta no hace nada, con ruta la borra, y si falla no avisa", async () => {
  const state = fresh_state();
  state.files.set("pages/a-1.jpg", new Blob(["x"]));
  await remove_photo(null);
  await remove_photo("");
  assert_equal(state.notes.length, 0);
  await remove_photo("pages/a-1.jpg");
  assert_equal(state.files.size, 0);

  state.files.set("pages/b-1.jpg", new Blob(["x"]));
  state.failures.push({
    storage: "remove",
    throws: new TypeError("Failed to fetch"),
    once: true,
  });
  await remove_photo("pages/b-1.jpg");
  assert_true(
    state.files.has("pages/b-1.jpg"),
    "the failed remove changed nothing",
  );
});

test("enlace de foto: dura una hora, se reutiliza 50 minutos y después se pide otro", async () => {
  const state = fresh_state();
  state.files.set("pages/a-1.jpg", new Blob(["x"]));
  const requests = () =>
    state.notes.filter((item) => item.operation === "createSignedUrl");

  const first = await at_time(START_TIME, () => get_photo_url("pages/a-1.jpg"));
  assert_true(first.endsWith("#pages%2Fa-1.jpg"));
  assert_equal(requests().length, 1);
  assert_equal(requests()[0].seconds, 3600);

  await at_time(
    START_TIME + 50 * MINUTE - 1,
    () => get_photo_url("pages/a-1.jpg"),
  );
  assert_equal(requests().length, 1);
  await at_time(START_TIME + 50 * MINUTE, () => get_photo_url("pages/a-1.jpg"));
  assert_equal(requests().length, 2);
});

test("enlace de foto: olvidar uno o vaciar todo obliga a pedirlos de nuevo", async () => {
  const state = fresh_state();
  state.files.set("pages/a-1.jpg", new Blob(["x"]));
  state.files.set("pages/b-1.jpg", new Blob(["x"]));
  const requests = () =>
    state.notes.filter((item) => item.operation === "createSignedUrl");
  await at_time(START_TIME, async () => {
    await get_photo_url("pages/a-1.jpg");
    await get_photo_url("pages/b-1.jpg");
    assert_equal(requests().length, 2);
    forget_photo_url("pages/a-1.jpg");
    await get_photo_url("pages/a-1.jpg");
    await get_photo_url("pages/b-1.jpg");
    assert_equal(requests().length, 3);
    clear_photo_cache();
    await get_photo_url("pages/a-1.jpg");
    await get_photo_url("pages/b-1.jpg");
    assert_equal(requests().length, 5);
  });
});

test("enlace de foto: si no hay archivo o falla, da nulo y no se guarda el fallo", async () => {
  const state = fresh_state();
  const missing = await get_photo_url("pages/no-existe.jpg");
  assert_equal(missing, null);
  state.files.set("pages/no-existe.jpg", new Blob(["x"]));
  const found = await get_photo_url("pages/no-existe.jpg");
  assert_true(found.startsWith("data:image/gif"));

  state.failures.push({
    storage: "createSignedUrl",
    throws: new TypeError("Failed to fetch"),
    once: true,
  });
  state.files.set("pages/otra.jpg", new Blob(["x"]));
  assert_equal(await get_photo_url("pages/otra.jpg"), null);
});

test("borrar una foto olvida su enlace", async () => {
  const state = fresh_state();
  state.files.set("pages/a-1.jpg", new Blob(["x"]));
  await at_time(START_TIME, async () => {
    assert_true(Boolean(await get_photo_url("pages/a-1.jpg")));
    await remove_photo("pages/a-1.jpg");
    assert_equal(await get_photo_url("pages/a-1.jpg"), null);
  });
});
