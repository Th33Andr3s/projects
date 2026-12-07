// Photos of the pages of the book. Each page can have a single photo, always
// inside a fixed frame with a 4:3 proportion. That is why the photo is cropped
// at the centre and shrunk in the browser BEFORE uploading it: what is seen in
// the preview is exactly what is saved, and all the photos have the same size.
//
// The photos live in a private Supabase Storage container. They never have a
// public address: to show them a temporary link is requested, which is renewed
// when needed.
import { supabase_client } from "./auth.js";
import { describe_error } from "./utils.js";

const BUCKET_NAME = "book_images";
const PHOTO_WIDTH = 1200;
const PHOTO_HEIGHT = 900;
const PHOTO_QUALITY = 0.85;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const SIGNED_URL_SECONDS = 3600;
// The link is reused for a little less than its lifetime, so as not to show one
// that is about to expire.
const URL_REUSE_MILLISECONDS = 50 * 60 * 1000;

const url_cache = new Map();

// Crops the photo at the centre with the proportion of the frame and shrinks
// it. Returns { ok, blob } or { ok, message }.
export async function prepare_photo(file) {
  if (!file.type.startsWith("image/")) {
    return { ok: false, message: "Ese archivo no es una imagen." };
  }
  if (file.size > MAX_SOURCE_BYTES) {
    return {
      ok: false,
      message: "La foto es demasiado grande. El máximo es 25 MB.",
    };
  }

  let bitmap;
  try {
    // "from-image" respects the camera orientation, so phone photos do not come
    // out rotated.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      return {
        ok: false,
        message:
          "No pudimos leer esa foto. Prueba con otra, en formato JPG o PNG.",
      };
    }
  }

  const target_ratio = PHOTO_WIDTH / PHOTO_HEIGHT;
  let crop_width = bitmap.width;
  let crop_height = bitmap.height;
  if (crop_width / crop_height > target_ratio) {
    crop_width = Math.round(crop_height * target_ratio);
  } else crop_height = Math.round(crop_width / target_ratio);
  const crop_x = Math.round((bitmap.width - crop_width) / 2);
  const crop_y = Math.round((bitmap.height - crop_height) / 2);

  // A small photo is not enlarged: its resolution is kept with the same
  // proportion.
  const output_width = Math.min(PHOTO_WIDTH, crop_width);
  const output_height = Math.round(output_width / target_ratio);

  const canvas = document.createElement("canvas");
  canvas.width = output_width;
  canvas.height = output_height;
  const context = canvas.getContext("2d");
  // JPEG has no transparency: the white background avoids black areas in PNG
  // images.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, output_width, output_height);
  context.drawImage(
    bitmap,
    crop_x,
    crop_y,
    crop_width,
    crop_height,
    0,
    0,
    output_width,
    output_height,
  );
  if (typeof bitmap.close === "function") bitmap.close();

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY)
  );
  if (!blob) {
    return {
      ok: false,
      message: "No pudimos preparar esa foto. Prueba con otra.",
    };
  }
  return { ok: true, blob };
}

// Each upload uses a new name so that an old link never shows an old photo.
export function build_photo_path(entry_id) {
  return `pages/${entry_id}-${Date.now()}.jpg`;
}

// The cover photo lives in its own folder of the same private container.
export function build_cover_photo_path() {
  return `cover/cover-${Date.now()}.jpg`;
}

export async function upload_photo(path, blob) {
  try {
    const { error } = await supabase_client.storage
      .from(BUCKET_NAME)
      .upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) return { ok: false, message: describe_error(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, message: describe_error(error) };
  }
}

// Deletes a photo. If it fails nobody is told: the worst case is an unused
// file, not lost data.
export async function remove_photo(path) {
  if (!path) return;
  url_cache.delete(path);
  try {
    await supabase_client.storage.from(BUCKET_NAME).remove([path]);
  } catch {
    // No connection: the file stays unused and does not affect the book.
  }
}

// Returns a temporary link to show the photo, or null if it could not be
// obtained.
export async function get_photo_url(path) {
  const cached = url_cache.get(path);
  if (cached && cached.expires_at > Date.now()) return cached.url;

  try {
    const { data, error } = await supabase_client.storage.from(BUCKET_NAME)
      .createSignedUrl(path, SIGNED_URL_SECONDS);
    if (error || !data) return null;
    url_cache.set(path, {
      url: data.signedUrl,
      expires_at: Date.now() + URL_REUSE_MILLISECONDS,
    });
    return data.signedUrl;
  } catch {
    return null;
  }
}

// If a link stopped working (the tab was open for a long time), it is discarded
// so as to ask for another.
export function forget_photo_url(path) {
  url_cache.delete(path);
}

// On sign-out no link to the photos may remain.
export function clear_photo_cache() {
  url_cache.clear();
}
