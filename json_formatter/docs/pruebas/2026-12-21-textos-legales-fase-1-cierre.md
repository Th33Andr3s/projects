## Punto de control — Encargo de textos legales, fase 1: reglas del repositorio y textos (2026-12-21)

Vía ligera para las 14 webs y el portal (sección 5 de `agents-work/AGENTS.md`); `book_life`, vía completa. Escrito por Antonella.

**Hecho:**

1. `CLAUDE.md`: los siete cambios aprobados («Sí, apruébalos»): sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6).
2. Ley 1581 de 2012: leídos los artículos 2, 3 y 8 en la copia del sistema de información normativa de la Alcaldía de Bogotá (SISJUR, `Norma1.jsp?i=49981`). Los textos citan solo los artículos 3 y 8 por su número, sin frases literales.
3. Textos legales: la base común y lo propio de cada web y del portal, aprobados («Sí, 1,1») y guardados tal cual en un anexo al final del plan de las 14 webs («Opción 1, el anexo en cada plan»; commit 311189b).
4. `book_life`: fila del registro del plan y vía completa en su cadena, con texto exacto aprobado (commits bebf08d y f9e0a4f).
5. Registro, estado de la cadena y cartera al día en cada paso.

**Criterios de aceptación:**

| Criterio | Evidencia | Cumple |
|---|---|---|
| 1. `CLAUDE.md` dice dónde van los dos archivos, cómo se enlazan y que forman parte del checklist, con el texto aprobado | 53fead6; las 19 líneas añadidas comparadas una por una con el texto aprobado, sin ninguna de más | Sí |
| 2. La cita de la ley coincide con su fuente oficial, que se nombra | Los textos citan los artículos 3 (definiciones, Tratamiento) y 8 (derechos del titular), y su contenido coincide con la copia de SISJUR, que se nombra en este informe. La copia del Senado no respondió (tiempo agotado) | Sí, con la salvedad de la fuente (ver «No verificado») |
| 3. Textos aprobados por el titular, y cada afirmación rastreable al código | Aprobación «Sí, 1,1»; cada afirmación de las fichas lleva su archivo y línea | Sí, con la salvedad de «No verificado» |

**Comprobado:**

- Contra el código, por Antonella: los límites de texto guardado (200 KiB, 2048 caracteres, 50 KiB, historial de 50), las exclusiones del generador de QR, los campos de clientes y los datos de pago de `quotes_and_bills`, WhatsApp y correo solo al tocar, pdf.js pedido al convertir, Google Fonts en el simulador, que ninguna página publicada usa cookies, los avisos citados de cada web, los nombres de los botones y que «Limpiar» también borra lo guardado.
- GitHub Pages registra la IP de quien visita, por seguridad: documentación oficial de GitHub leída desde su repositorio público (`github/docs`, `what-is-github-pages.md`, sección «Data collection»).
- El anexo es copia exacta de los dos archivos aprobados en los 14 planes (comparación por script; solo se pasaron a LF los fines de línea del archivo de fichas).
- Suites de las 14 webs tras el plan (3e30d60): todas en verde (187, 113, 46, 166, 65, 43, 49, 167, 186, 146, 127, 82, 120 y 208). Después solo cambiaron documentos.

**No verificado:**

- Las líneas de evidencia de las fichas que salen de la ficha del agente y que no abrí una por una (las que no están en «Comprobado»).
- La Ley 1581 en la fuente del Senado ni en el Diario Oficial: el Senado no respondió y la copia de SISJUR tiene las tildes rotas. Por eso los textos no copian frases de la ley.
- docs.github.com no se pudo abrir (falló el DNS); se leyó la fuente de esa misma página en GitHub.

**Hallazgos:**

- Guía I.2: `quotes_and_bills` guarda sin cifrar datos personales y financieros. El titular autorizó planearlo en un encargo aparte («Sí, 1,1»).
- Errores de Antonella en la fase, todos corregidos y contados al titular: fila del plan de `pdf_to_md` con dos columnas en una tabla de tres (corregida en 6f7eb8c); tres scripts detenidos antes de escribir o a medias, sin efecto final; el archivo de fichas quedó en CRLF al corregirlo con Python sin `newline=""` (la lección ya existía, del 2026-12-03); la ficha del agente traía «Vaciar» y «Borrar tareas hechas» en lugar de «Limpiar» y «Borrar hechas», corregido antes de presentar.

**Suposiciones (puedes cambiarlas):**

- La fecha de cada página legal es la del día en que Damián la escriba.
- Los textos del portal salen de la ficha «Portal» del anexo de cualquiera de los 14 planes: son iguales en todos.

**Decisiones que conviene que confirmes:** ninguna nueva.

**Pendiente de tu parte:** el cierre de esta fase. La revisión legal profesional de los textos sigue siendo tuya (F.7).

**Commits locales creados (sin push):**

- `projects`: 3e30d60, 53fead6, 6f7eb8c, bebf08d, f9e0a4f, eeab6f8, 311189b.
- `agents-work`: 1034e8a, 8c5a5c4.

**Diff completo (L2):** `2026-12-21-textos-legales-fase-1-diff-projects.diff` (7128 líneas; 45 archivos, 6044 líneas añadidas y 117 quitadas; 4662 de las añadidas son el anexo, copia del texto aprobado) y `2026-12-21-textos-legales-fase-1-diff-cartera.diff` (12 líneas). Lo que se escribió sin mostrar antes el texto es: en cada web, el estado de la cadena y la sección 2 de `CONTEXTO.md`, las filas del registro, la decisión del encargo en `docs/02-decisiones-tecnicas.md`, las fechas de los documentos, la introducción del anexo; y la cartera.

**Lecciones propuestas:**

1. Antes de poner en un texto para el público el nombre de un botón o un aviso que trae el informe de un agente, se comprueba en el `index.html` o en `texts.js`: un agente de solo lectura puede dar un nombre parecido pero distinto.
2. Si docs.github.com no se puede abrir, la misma página se lee desde su fuente en el repositorio público `github/docs` (`raw.githubusercontent.com/github/docs/main/content/...`).

**Siguiente paso propuesto:** con tu cierre, la fase 2: la propuesta técnica de Thiago para construir `terms.html` y `privacy.html` en las 14 webs y el portal. Cerrar esta fase no autoriza la siguiente.

**Cierre:** aprobado por el titular el 2026-12-21 («Todo ok»), junto con las dos lecciones propuestas y la decisión de guardar este informe en `docs/pruebas/` de cada una de las 14 webs.
