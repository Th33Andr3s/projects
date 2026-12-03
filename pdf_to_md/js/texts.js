// Every text that JavaScript puts on the screen lives here (RNF-08). The texts
// written directly in index.html are the fixed ones: title, buttons and the
// replace dialog.

const PLURAL_ONE = 1;

export const TEXTS = Object.freeze({
  preparing: "Preparando la conversión…",
  progress: (page, total) => `Convirtiendo: página ${page} de ${total}`,
  progressPercent: (percent) => `${percent} %`,
  cancelled: "Conversión cancelada. Puedes elegir otro PDF.",
  copied: "Copiado al portapapeles.",
  copyFailed: "No se pudo copiar. Selecciona el texto y cópialo a mano.",
  downloaded: (name) => `Descargado como ${name}.md.`,
  notPdf: "Ese archivo no es un PDF. Elige un archivo .pdf.",
  multipleFiles: "Solo se convierte un PDF a la vez. Suelta uno solo.",
  scanned:
    "Este PDF es una imagen escaneada y no tiene texto, así que no se puede convertir. Prueba con un PDF en el que se pueda seleccionar el texto.",
  damaged: "No se pudo leer este PDF: el archivo está dañado o incompleto.",
  passwordProtected:
    "Este PDF está protegido con contraseña y no se puede convertir. Quítale la contraseña e inténtalo de nuevo.",
  outOfMemory:
    "Tu equipo no tiene memoria suficiente para convertir este PDF. Cierra otras pestañas o aplicaciones e inténtalo de nuevo, o usa un computador.",
  libraryUnavailable:
    "No se pudo cargar el lector de PDF. Revisa tu conexión a internet e inténtalo de nuevo. Tu PDF no se envió a ningún sitio.",
  oldBrowser:
    "Tu navegador es muy antiguo para esta página. Actualízalo e inténtalo de nuevo.",
  pagesWithoutText: (count) =>
    count === PLURAL_ONE
      ? "1 página no tenía texto y no se convirtió"
      : `${count} páginas no tenían texto y no se convirtieron`,
  pagesWithoutGraphics: (count) =>
    count === PLURAL_ONE
      ? "En 1 página no se pudieron leer las imágenes ni las tablas"
      : `En ${count} páginas no se pudieron leer las imágenes ni las tablas`,
  // The marks that go into the Markdown where an image or a table was (D-28).
  marks: Object.freeze({
    image: (caption) => `[Imagen: ${caption}]`,
    imageWithoutCaption: "[Imagen]",
    tableNotRebuilt: "[Tabla: no se pudo reconstruir]",
  }),
  // Used when the PDF has a name with nothing left after cleaning it.
  defaultFileName: "documento",
});
