# Decisiones técnicas — Libro de vida

Última actualización: 2026-12-04

Las decisiones D-01 a D-13 vienen de la tabla «Decisiones tomadas» del `PLAN.md` original, en su orden y con su texto. D-14 y D-15 son decisiones que el PLAN.md registraba fuera de esa tabla (sección 1 y cierre). El PLAN.md no registra sus fechas; la carpeta entró al repositorio el 2026-10-03 (commit `12e8e0d`). Cuando el texto no da el motivo o la consecuencia, la columna dice «Sin registro en el PLAN.md original».

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | Sin fecha en el PLAN.md | Stack: HTML, CSS, JS vanilla, Three.js, Lottie, Font Awesome, SVG. Todo por CDN según CLAUDE.md 2.3 | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-02 | Sin fecha en el PLAN.md | Datos: Supabase (base de datos, autenticación y almacenamiento privado de fotos). Sin servidor propio | Nada es público: ni el texto ni las fotos se ven sin iniciar sesión, y nada va en archivos del repositorio | Sin registro en el PLAN.md original | — |
| D-03 | Sin fecha en el PLAN.md | Acceso: login por correo y contraseña. Solo dos cuentas, creadas a mano en Supabase. Registro cerrado. La sesión dura solo mientras la pestaña esté abierta | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-04 | Sin fecha en el PLAN.md | Privacidad: sin sesión no se carga ningún dato. RLS activo en todas las tablas y políticas en el almacenamiento | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-05 | Sin fecha en el PLAN.md | Escritura directa al libro. No hay borradores | Ver D-14 | Sin registro en el PLAN.md original | — |
| D-06 | Sin fecha en el PLAN.md | Quién edita: cualquiera de los dos puede editar o borrar cualquier página. Cada página guarda quién la escribió | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-07 | Sin fecha en el PLAN.md | Fechas opcionales: una fecha, un periodo (inicio y fin) o ninguna | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-08 | Sin fecha en el PLAN.md | Orden de lectura: por la fecha de la página; si no tiene, por el día en que se guardó. Lo calcula la base de datos | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | Sin fecha en el PLAN.md | Carga por trozos: la aplicación nunca descarga el libro completo, ni para leerlo ni para listarlo | Sin registro en el PLAN.md original | Las hojas no se numeran en todo el libro, sino por entrada | — |
| D-10 | Sin fecha en el PLAN.md | Fotos: una por página, opcional, en un marco fijo 4:3, sin pie de foto, sin ampliar | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | Sin fecha en el PLAN.md | Revisión cada 1 o 2 meses: descargar, corregir fuera de la app, aplicar correcciones con copia de seguridad | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-12 | Sin fecha en el PLAN.md | Capítulos con nombre y fecha de inicio, en una tabla propia. Cada uno llega hasta donde empieza el siguiente y abre con una hoja con su nombre. Se crean desde la pantalla Capítulos | Sin registro en el PLAN.md original | Requiere ejecutar el SQL de `book_chapters` en Supabase | — |
| D-13 | Sin fecha en el PLAN.md | Estética: libro físico, colores claros, estrellas, 3D llamativo | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-14 | Sin fecha en el PLAN.md | Se eliminan los borradores y la pantalla de curaduría para pasarlos al libro. En la migración, los borradores pendientes se copiaron al libro como páginas y la tabla se renombró a `drafts_archive` | Innecesarios: escribir directo y revisar de vez en cuando es más simple | `drafts_archive` queda para borrarla cuando se confirme que nada falta (ver A-01) | Los borradores y la curaduría |
| D-15 | Sin fecha en el PLAN.md | **Excepción aprobada por la persona dueña:** la tipografía Lora, desde Google Fonts, no está en la lista de CLAUDE.md 2.3 y se deja así solo en este proyecto. Si no carga se usa Georgia | Sin registro en el PLAN.md original | La excepción no figura en CLAUDE.md 2.2 ni 2.3 | — |
| D-16 | 2026-12-04 | La documentación de este proyecto se migra de `PLAN.md` a `CONTEXTO.md` y `docs/`, junto con los otros 13 proyectos antiguos, en un solo encargo. El titular eligió migrar los 14 a la vez: «Opcion 3». Aprobó el plan del encargo: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: la guía exige `CONTEXTO.md` y registro de decisiones (F.4) | `PLAN.md` se borra; su contenido está en `CONTEXTO.md` y `docs/01` a `docs/03` | `PLAN.md` |
| D-17 | 2026-12-04 | **Encargo 2: pruebas en `tests/` y `CREDITS.md`.** Plan aprobado por el titular el 2026-12-04: «Sí, apruebo». Fase 1: `CREDITS.md` en los 14 proyectos. Las pruebas de la lógica de este proyecto van en la fase 6 del encargo. Cada fase se aprueba por separado | Auditoría del repositorio del 2026-12-04: pruebas fuera del repositorio y sin `CREDITS.md` (`GUIA_PROYECTOS.md` H.1.1 y F.5; `CLAUDE.md` 2.5) | Si una prueba descubre un fallo real, se presenta al titular como hallazgo; reorganizar el código para poder probarlo necesita su aprobación (guía G.1.3) | — |

## Decisiones abiertas

| ID | Tema | Opciones | Recomendación | Cuándo hay que decidir |
|---|---|---|---|---|
| A-01 | Borrar la tabla `drafts_archive` en Supabase | Borrarla o conservarla | El PLAN.md original: borrarla «cuando se confirme que nada falta» | Sin registro en el PLAN.md original |
| A-02 | Archivo `book_life/.env` con la contraseña de la base | Borrarlo o conservarlo | El PLAN.md original: «conviene borrarlo si ya no se usa» | Sin registro en el PLAN.md original. El 2026-12-04 el archivo ya no existe en la carpeta |
