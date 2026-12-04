// The screen: it shows and collects, and holds no conversion rules. Reading is
// in pdf_reader.js, the rules are in markdown_converter.js and the texts in
// texts.js. Nothing of the PDF or of the result is stored anywhere (RNF-02).

import { setBackgroundConverting, startBackground } from "./animations.js";
import { convertPagesToMarkdown } from "./markdown_converter.js";
import { PdfReaderError, READER_ERROR, readPdf } from "./pdf_reader.js";
import { TEXTS } from "./texts.js";

const SCREENS = ["start", "converting", "result"];
const MESSAGE_ICONS = {
  info: "fa-circle-info",
  success: "fa-circle-check",
  warning: "fa-triangle-exclamation",
  error: "fa-circle-xmark",
};
const ERROR_TEXTS = {
  [READER_ERROR.LIBRARY_UNAVAILABLE]: TEXTS.libraryUnavailable,
  [READER_ERROR.BROWSER_UNSUPPORTED]: TEXTS.oldBrowser,
  [READER_ERROR.INVALID_PDF]: TEXTS.damaged,
  [READER_ERROR.PASSWORD_PROTECTED]: TEXTS.passwordProtected,
  [READER_ERROR.OUT_OF_MEMORY]: TEXTS.outOfMemory,
};

const PDF_EXTENSION_PATTERN = /\.pdf$/i;
const PDF_SIGNATURE = "%PDF-";
// The PDF specification allows some bytes before the signature.
const PDF_SIGNATURE_SEARCH_BYTES = 1024;
// Characters that file systems do not accept in a name, plus control codes.
const INVALID_FILE_NAME_CHARS = '\\/:*?"<>|';
const FIRST_PRINTABLE_CODE = 32;
const PERCENT_MAX = 100;
const DOWNLOAD_URL_LIFETIME_MS = 10000;

const elements = Object.fromEntries(
  [
    "card",
    "scene_canvas",
    "drop_zone",
    "choose_button",
    "file_input",
    "progress_label",
    "progress_bar",
    "progress_percent",
    "cancel_button",
    "result_text",
    "copy_button",
    "download_button",
    "another_button",
    "message",
    "message_icon",
    "message_text",
    "replace_dialog",
    "replace_confirm_button",
    "replace_cancel_button",
    ...SCREENS.map((name) => `screen_${name}`),
  ].map((id) => [id, document.getElementById(id)]),
);

const state = {
  screen: "start",
  controller: null,
  sourceName: TEXTS.defaultFileName,
  // What was last copied or downloaded; null until the first time.
  savedText: null,
  dragDepth: 0,
};

// ---------------------------------------------------------------------------
// Screens and messages
// ---------------------------------------------------------------------------

function showScreen(name) {
  state.screen = name;
  for (const screen of SCREENS) {
    elements[`screen_${screen}`].hidden = screen !== name;
  }
  // The background stands still while converting (RF-16); every way out of
  // that screen (result, error, cancel) comes through here.
  setBackgroundConverting(name === "converting");
  updateUnloadGuard();
}

function showMessage(kind, text) {
  elements.message.dataset.kind = kind;
  elements.message_icon.className = `fa-solid ${MESSAGE_ICONS[kind]}`;
  elements.message_text.textContent = text;
  elements.message.hidden = false;
}

function clearMessage() {
  elements.message.hidden = true;
  elements.message_text.textContent = "";
}

function setProgress(pagesRead, totalPages) {
  if (totalPages === 0) {
    // Not known yet: the bar shows an unspecified wait.
    elements.progress_bar.removeAttribute("value");
    elements.progress_label.textContent = TEXTS.preparing;
    elements.progress_percent.textContent = "";
    return;
  }
  const percent = Math.floor((pagesRead / totalPages) * PERCENT_MAX);
  const currentPage = Math.min(pagesRead + 1, totalPages);
  elements.progress_bar.value = percent;
  elements.progress_label.textContent = TEXTS.progress(currentPage, totalPages);
  elements.progress_percent.textContent = TEXTS.progressPercent(percent);
}

// ---------------------------------------------------------------------------
// Unsaved result: the browser warns before leaving (RF-07, D-14)
// ---------------------------------------------------------------------------

function hasUnsavedResult() {
  return state.screen === "result" &&
    elements.result_text.value !== state.savedText;
}

function warnBeforeLeaving(event) {
  event.preventDefault();
  // Some browsers only warn when the legacy property is set.
  event.returnValue = "";
}

function updateUnloadGuard() {
  if (hasUnsavedResult()) {
    globalThis.addEventListener("beforeunload", warnBeforeLeaving);
  } else {
    globalThis.removeEventListener("beforeunload", warnBeforeLeaving);
  }
}

// ---------------------------------------------------------------------------
// Choosing a file
// ---------------------------------------------------------------------------

async function hasPdfSignature(file) {
  const head = await file.slice(0, PDF_SIGNATURE_SEARCH_BYTES).text();
  return head.includes(PDF_SIGNATURE);
}

async function handleFiles(fileList) {
  if (state.controller) return;
  const files = [...fileList];
  if (files.length === 0) return;
  if (files.length > 1) {
    showMessage("error", TEXTS.multipleFiles);
    return;
  }

  const [file] = files;
  if (
    !PDF_EXTENSION_PATTERN.test(file.name) || !(await hasPdfSignature(file))
  ) {
    showMessage("error", TEXTS.notPdf);
    return;
  }
  if (hasUnsavedResult() && !(await confirmReplace())) return;
  await convertFile(file);
}

function confirmReplace() {
  return new Promise((resolve) => {
    const dialog = elements.replace_dialog;
    dialog.returnValue = "";
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "replace"),
      { once: true },
    );
    dialog.showModal();
  });
}

// ---------------------------------------------------------------------------
// Conversion
// ---------------------------------------------------------------------------

function cleanFileName(name) {
  const withoutExtension = [...name.replace(PDF_EXTENSION_PATTERN, "")]
    .map((character) =>
      INVALID_FILE_NAME_CHARS.includes(character) ||
        character.charCodeAt(0) < FIRST_PRINTABLE_CODE
        ? "_"
        : character
    )
    .join("")
    .trim();
  return withoutExtension === "" ? TEXTS.defaultFileName : withoutExtension;
}

function backToStart(kind, text) {
  showScreen("start");
  showMessage(kind, text);
  elements.choose_button.focus();
}

// The two warnings of a result go in one box, one sentence per line (D-33).
function buildResultWarning(pagesWithoutText, pagesWithoutGraphics) {
  const sentences = [];
  if (pagesWithoutText > 0) {
    sentences.push(TEXTS.pagesWithoutText(pagesWithoutText));
  }
  if (pagesWithoutGraphics > 0) {
    sentences.push(TEXTS.pagesWithoutGraphics(pagesWithoutGraphics));
  }
  return sentences.join("\n");
}

function showResult(markdown, pagesWithoutText, pagesWithoutGraphics) {
  elements.result_text.value = markdown;
  state.savedText = null;
  showScreen("result");
  elements.result_text.focus();
  const warning = buildResultWarning(pagesWithoutText, pagesWithoutGraphics);
  if (warning !== "") showMessage("warning", warning);
}

function handleConversionError(error) {
  if (error instanceof PdfReaderError) {
    if (error.code === READER_ERROR.CANCELLED) {
      backToStart("info", TEXTS.cancelled);
    } else {
      backToStart("error", ERROR_TEXTS[error.code] ?? TEXTS.damaged);
    }
    return;
  }
  // The file could not even be read from disk.
  backToStart("error", TEXTS.damaged);
}

async function convertFile(file) {
  const controller = new AbortController();
  state.controller = controller;
  clearMessage();
  setProgress(0, 0);
  showScreen("converting");
  elements.cancel_button.focus();

  try {
    const buffer = await file.arrayBuffer();
    const pages = await readPdf(buffer, {
      signal: controller.signal,
      onProgress: setProgress,
    });
    const { markdown, pagesWithoutText, pagesWithoutGraphics } =
      convertPagesToMarkdown(pages, TEXTS.marks);
    if (markdown === "") {
      backToStart("error", TEXTS.scanned);
      return;
    }
    state.sourceName = cleanFileName(file.name);
    showResult(markdown, pagesWithoutText, pagesWithoutGraphics);
  } catch (error) {
    handleConversionError(error);
  } finally {
    state.controller = null;
  }
}

// ---------------------------------------------------------------------------
// Copy and download
// ---------------------------------------------------------------------------

function markSaved(text) {
  state.savedText = text;
  updateUnloadGuard();
}

async function copyResult() {
  const text = elements.result_text.value;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Blocked or unavailable clipboard: leave the text selected to copy by hand.
    elements.result_text.select();
    showMessage("error", TEXTS.copyFailed);
    return;
  }
  markSaved(text);
  showMessage("success", TEXTS.copied);
}

function downloadResult() {
  const text = elements.result_text.value;
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${state.sourceName}.md`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
  markSaved(text);
  showMessage("success", TEXTS.downloaded(state.sourceName));
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function isFileDrag(event) {
  return event.dataTransfer?.types.includes("Files") === true;
}

function setDragging(isDragging) {
  elements.card.classList.toggle("is_dragging", isDragging);
}

function bindDragAndDrop() {
  // Dropping a file anywhere on the page converts it, and the browser never
  // leaves the page to open the PDF by itself.
  globalThis.addEventListener("dragenter", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    state.dragDepth += 1;
    setDragging(!state.controller);
  });
  globalThis.addEventListener("dragover", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = state.controller ? "none" : "copy";
  });
  globalThis.addEventListener("dragleave", (event) => {
    if (!isFileDrag(event)) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) setDragging(false);
  });
  globalThis.addEventListener("drop", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    state.dragDepth = 0;
    setDragging(false);
    handleFiles(event.dataTransfer.files);
  });
}

function bindEvents() {
  elements.choose_button.addEventListener(
    "click",
    () => elements.file_input.click(),
  );
  elements.another_button.addEventListener(
    "click",
    () => elements.file_input.click(),
  );
  elements.file_input.addEventListener("change", () => {
    const files = [...elements.file_input.files];
    // Cleared so choosing the same file again still fires `change`.
    elements.file_input.value = "";
    handleFiles(files);
  });
  elements.cancel_button.addEventListener(
    "click",
    () => state.controller?.abort(),
  );
  elements.copy_button.addEventListener("click", copyResult);
  elements.download_button.addEventListener("click", downloadResult);
  elements.result_text.addEventListener("input", updateUnloadGuard);
  elements.replace_confirm_button.addEventListener(
    "click",
    () => elements.replace_dialog.close("replace"),
  );
  elements.replace_cancel_button.addEventListener(
    "click",
    () => elements.replace_dialog.close("cancel"),
  );
  bindDragAndDrop();
}

function isBrowserSupported() {
  return typeof import.meta.resolve === "function" &&
    typeof HTMLDialogElement !== "undefined" &&
    typeof elements.replace_dialog.showModal === "function";
}

if (isBrowserSupported()) {
  bindEvents();
  startBackground(elements.scene_canvas);
} else {
  elements.choose_button.disabled = true;
  showMessage("error", TEXTS.oldBrowser);
}
