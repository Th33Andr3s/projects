// Every text that the JavaScript writes on the screen (CLAUDE.md 2.5 and
// GUIA_PROYECTOS.md C.3). Logic files import this object and carry no visible
// text of their own. The fixed texts of the page live in index.html.
//
// The object is frozen so that no module can change a text by accident.

export const TEXTS = Object.freeze({
  strength_very_strong: "Muy fuerte",
  strength_strong: "Fuerte",
  strength_fair: "Aceptable",
  strength_weak: "Débil",
  strength_bits: (bits) => `${bits} bits`,
  // Also written in index.html as the initial text of the copy button
  copy_idle_label: "Copiar",
  copy_done_label: "Copiada",
  copy_done_status: "Contraseña copiada al portapapeles.",
  copy_failed_label: "Copia a mano",
  copy_failed_status:
    "No se pudo copiar. La contraseña quedó seleccionada: cópiala con Ctrl + C o, en el celular, mantén pulsado sobre ella y elige Copiar.",
  last_type_notice: "Debe quedar al menos un tipo de caracteres.",
});
