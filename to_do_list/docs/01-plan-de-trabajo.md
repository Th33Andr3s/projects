# Plan de trabajo — Lista de tareas (`to_do_list`)

Última actualización: 2026-12-22

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Este plan viene del `PLAN.md` original, migrado el 2026-12-04 (D-16). El contenido conserva su redacción; las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) y el funcionamiento por dentro en [03-arquitectura.md](./03-arquitectura.md).

---

## 1. Visión

Una lista de tareas personal, de una sola pantalla, para anotar lo que hay que hacer y tacharlo cuando esté hecho. Cada tarea tiene un título y, si se quiere, una fecha límite, una prioridad y una nota. Las tareas se ven agrupadas por cuándo tocan (vencidas, hoy, mañana, esta semana, más adelante, sin fecha), así lo urgente queda arriba sin tener que ordenar nada a mano. Pensada para el día a día de una persona, desde el celular o el computador: la lista del mercado, los pendientes de la semana, lo que hay que pagar.

Funciona así:

1. **Escribir la tarea** en el cuadro de arriba y pulsar Enter o **Agregar**. Si hace falta fecha, prioridad o nota, se despliegan con un toque.
2. **Ver las tareas** agrupadas por fecha, con las vencidas en rojo arriba. Tocar la casilla la marca como hecha y la pasa a la sección **Hechas**, plegada al final.
3. **Editar o borrar** una tarea desde su propio renglón. Al borrar hay unos segundos para **Deshacer**.

**No usa servidor ni cuentas.** Las tareas se guardan en el equipo (`localStorage`). Para pasarlas a otro equipo o tener un respaldo hay **Exportar** e **Importar** en formato JSON, igual que en el Calendario.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. El criterio de cierre que se usó fue el checklist de CLAUDE.md 2.11 (sección 7 de este documento).

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla.

**Cabecera**
- Título, el resumen ("5 pendientes · 2 vencidas") y debajo el cuadro de búsqueda y la lista Pendientes / Hechas / Todas, en una fila.

**Agregar**
- Cuadro de texto grande ("¿Qué hay que hacer?") con el botón **Agregar** al lado. Enter agrega.
- Enlace-botón **Más opciones** que despliega: Fecha (campo de fecha con botones **Hoy** y **Mañana** y uno para quitarla), Prioridad (tres botones tipo pestaña: Alta, Normal, Baja; Normal por defecto) y Nota (cuadro de texto de dos líneas).
- Un título vacío no se agrega: el cuadro muestra un aviso corto y se queda con el foco.

**Lista**
- Grupos con su encabezado ("Hoy", "Vencidas · 2") y sus tareas. Cada renglón: casilla, título, y debajo en pequeño la fecha (en rojo si está vencida), la prioridad si no es Normal (una marca "Alta" en rojo o "Baja" en gris) y el principio de la nota. A la derecha, el botón **Editar** (icono de lápiz) y **Borrar** (icono de papelera), ambos con nombre accesible.
- Tocar el título o Editar abre el diálogo de edición.
- La sección **Hechas** es un `<details>` plegado con el contador ("Hechas · 12") y, dentro, las tareas tachadas con la fecha en que se hicieron y el botón **Borrar hechas**.
- Con la lista vacía del todo, un texto amable ("Todavía no hay tareas. Escribe la primera arriba."). Con búsqueda sin resultados, "Nada coincide con «…»".

**Diálogo de edición**
- `<dialog>` con los campos Título, Fecha (con Hoy, Mañana y Quitar), Prioridad y Nota, y los botones **Guardar**, **Cancelar** y **Borrar**. Escape cancela. Al abrir, el foco va al título; al cerrar, vuelve al renglón de la tarea.

**Pie**
- Botones discretos **Exportar** e **Importar**, y el aviso de deshacer cuando corresponde.

**Comportamiento común**
- Todo lo que cambia se guarda al instante en `localStorage`, en `try/catch`. Si el almacenamiento falla, la página avisa una vez ("No se pueden guardar las tareas en este navegador") y sigue funcionando mientras esté abierta.
- Teclado: Tab recorre búsqueda, filtro, cuadro de agregar, Agregar, Más opciones (y sus campos si están abiertos), cada casilla, título (es un botón), Editar y Borrar de cada tarea, el resumen de Hechas, Borrar hechas, Exportar e Importar. En la prioridad, las flechas cambian entre Alta, Normal y Baja. Foco siempre visible. Al borrar con el teclado, el foco pasa a la tarea siguiente (o a la anterior, o al cuadro de agregar si no queda ninguna).
- Cambios anunciados a lectores de pantalla con `role="status"`: "Tarea agregada", "Tarea hecha", "Tarea borrada. Deshacer disponible", "3 tareas importadas".
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los números y las fechas

- Contadores con punto de miles si pasan de 999 ("1.250 hechas") y en singular cuando toca ("1 pendiente", "1 vencida").
- Fechas como "mié 15 oct" o "hoy", "mañana", "ayer"; en las hechas, "hecha el mar 13 oct".
- El campo de fecha es `type="date"`, que en celular abre el selector del sistema.

### 3.3 Diseño visual y animación

- Fondo oscuro neutro con acento coral (`#fb923c`) para el botón Agregar, la prioridad seleccionada y los encabezados de grupo. Las vencidas y la prioridad alta en el color de atención (`#fda4af`), siempre con texto ("Vencida", "Alta"). Verde solo para "Nada pendiente". Contraste de al menos 4,5 a 1 en textos (WCAG AA). El contorno de foco es cian (`#4cc9f0`), para no confundirse con el coral.
- Tarjeta de hasta 640 px. Cada renglón mide al menos 56 px de alto y la casilla al menos 28 px, para el dedo. Los botones Editar y Borrar son de icono con nombre accesible, de 44 px.
- Los renglones hechos van tachados y atenuados. Al marcar una tarea, una transición de 250 ms la atenúa antes de pasar a Hechas; con `prefers-reduced-motion` no hay transición.
- **Animación 3D (Three.js):** casillas marcadas translúcidas (cuadrados con su marca de verificación dibujada en una textura) que flotan y giran despacio detrás de la tarjeta y hacen un leve destello al marcar una tarea como hecha. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

### 3.4 Queda fuera

- **No se sincroniza entre equipos.** Las tareas viven en el navegador donde se escribieron. Si eso hace falta, el camino es Supabase (CLAUDE.md 2.9), que sería otro proyecto o una versión posterior; Exportar e Importar cubren el traslado a mano.
- **No tiene subtareas, listas separadas ni etiquetas.** Una sola lista, con prioridad y fecha, basta para el uso personal que se busca; cada capa de organización extra es algo más que mantener y que explicar. Si una tarea es grande, su nota puede llevar los pasos.
- **No manda avisos ni notificaciones.** Lo vencido se ve en rojo al abrir la página, y nada más.
- **No repite tareas** ("cada lunes"). Las tareas que se repiten son eventos, y para eso está el Calendario.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas (con el favicon y el pie de copyright), `index.html` estático con cabecera, cuadro de agregar con sus opciones, grupos de ejemplo, sección Hechas, diálogo de edición y pie, `css/styles.css` responsive y README | Hecha |
| 2 | `js/task_tools.js`: fechas, grupos, orden, búsqueda, validación, limpieza y respaldo, con su prueba de valores conocidos. `js/main.js`: agregar (con opciones), marcar hecha, borrar con Deshacer, grupos en vivo, resumen y guardado en `localStorage` | Hecha |
| 3 | Diálogo de edición, búsqueda, filtro Pendientes / Hechas / Todas, sección Hechas con Borrar hechas, foco al borrar y avisos para lectores de pantalla | Hecha |
| 4 | Exportar e Importar JSON, opciones de pantalla recordadas, transición al marcar y animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12, prueba en celular y en GitHub Pages | Hecha |

Fechas de aprobación de cada fase: sin registro en el PLAN.md original.

### Encargo de textos legales (2026-12-21)

Plan aprobado por el titular el 2026-12-21 («Sí, apruébalo»). Vía de este proyecto: ligera («Opción 1»). Estado: fase 1 cerrada el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`; fase 2 autorizada por el titular el 2026-12-21, en la propuesta técnica de Thiago. El texto del plan, tal como se aprobó:

#### Objetivo

Que cada web publicada del repositorio (las 15 y el portal) tenga unas condiciones del servicio (`terms.html`) y una política de privacidad (`privacy.html`), en español, que digan exactamente lo que hace esa web, enlazadas desde su pie (guía, F.7).

#### Vía (decisión del titular, 2026-12-21, «Opción 1»)

- **Ligera** (sección 5 de `agents-work/AGENTS.md`) para las 14 webs que la cumplen y el portal: `calendar`, `code_formatter`, `financial_calculator`, `generator_barcodes_qr`, `json_formatter`, `materials_calculator`, `measurement_calculator`, `password_generator`, `pdf_to_md`, `quotes_and_bills`, `random_generator`, `text_diff`, `to_do_list` y `warehouse_dashboard`.
- **Completa** para `book_life` (Supabase, login y contenido privado).

#### Decisiones ya tomadas en la entrevista (2026-12-21)

1. Archivos `terms.html` y `privacy.html` en la raíz de cada proyecto; los del portal, en la raíz del repositorio.
2. Ley 1581 de 2012 de Colombia y jurisdicción colombiana.
3. El correo de F.6, tal cual.
4. Enlaces en una línea propia bajo el copyright, dentro del mismo pie: «Términos · Privacidad».
5. Antonella redacta los textos; el titular aprueba el texto exacto; Damián los pasa a HTML; Violeta prueba.
6. Sin página de cookies: ninguna web usa cookies (comprobado en el código el 2026-12-21).
7. El portal entra en el encargo.
8. Base de las condiciones: gratuitas y sin registro; sin garantía, como la licencia MIT; resultados orientativos, no asesoría financiera, legal ni técnica (en `quotes_and_bills`, además, no es facturación electrónica); responsabilidad de quien usa la web; cambios con fecha; contacto por correo.
9. El plan queda en el plan de cada proyecto, como el del encargo 2.

#### Fase 1: reglas del repositorio y textos

**Alcance.**

1. Cambios de `CLAUDE.md` para los archivos legales: la estructura de 2.4 (portal) y de 2.5 (cada proyecto), la línea de enlaces del pie en 2.16 y en la plantilla de 2.14, un punto en el checklist de 2.11 y un paso en 2.13. Antonella muestra el texto exacto de cada cambio antes de escribirlo.
2. Comprobar en una fuente oficial el texto de la Ley 1581 de 2012 que se cite.
3. La base común de `terms.html` y de `privacy.html`, y lo propio de cada web y del portal: qué guarda en el navegador (clave de `localStorage`), a qué terceros pide recursos (jsDelivr y cdnjs; Google Fonts solo en `warehouse_dashboard`, según el código del 2026-12-21), qué no hace (no recoge datos, no usa cookies, no envía nada) y sus avisos propios (cálculos orientativos, no es facturación electrónica, lo que nunca guarda). Cada afirmación lleva el archivo del que sale. El titular aprueba el texto exacto.

**Queda fuera.** Cambiar cualquier web. Los textos de `book_life` (fase 3). La revisión legal profesional, que es del titular (F.7). Traducciones.

**Criterios de aceptación.**

1. `CLAUDE.md` dice dónde van los dos archivos, cómo se enlazan y que forman parte del checklist, con el texto aprobado.
2. La cita de la ley coincide con su fuente oficial, que se nombra.
3. Los textos de las 14 webs y del portal están aprobados por el titular, y cada afirmación sobre lo que hace una web se puede rastrear a su código.

#### Fase 2: las 14 webs y el portal (vía ligera)

**Alcance.**

1. Propuesta técnica de Thiago: cómo se construyen las dos páginas en cada proyecto (con su propia hoja de estilos, el pie de copyright y un enlace de vuelta a la web), cómo se enlazan desde el pie y cómo se prueban.
2. Damián crea `terms.html` y `privacy.html` con el texto aprobado en las 14 webs y en el portal, añade la línea de enlaces al pie de cada `index.html` y pone al día la arquitectura de cada proyecto.
3. Violeta prueba las 16 entregas.

**Queda fuera.** Cambiar lo que hace cualquier web. `book_life`. Publicar: lo hace el titular (F.7).

**Criterios de aceptación.**

1. Las 14 webs y el portal tienen `terms.html` y `privacy.html` con el texto aprobado, sin cambios.
2. El pie de cada `index.html` y de cada página legal enlaza las dos páginas con rutas relativas `./`, y cada página legal enlaza de vuelta a su web.
3. Las páginas nuevas cumplen CLAUDE.md 1.5: se leen bien desde 360 px, se recorren con teclado con el foco visible, cumplen el contraste AA medido y no dejan errores en la consola.
4. En cada proyecto, la suite pasa entera y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
5. Las arquitecturas, `CONTEXTO.md` y los planes quedan al día.

#### Fase 3: `book_life` (vía completa)

Se plantea al terminar la fase 2, con su propia entrevista y su propio plan, que el titular aprueba aparte. Este plan no la autoriza.

#### Documentos que cambiarán (regla L2 de la vía ligera)

- **Con texto exacto antes de escribirlo:** `CLAUDE.md`; los textos legales.
- **Los escribe Antonella sin mostrarlos antes, y el titular ve el diff completo al cierre** (vía ligera, 14 webs): en cada proyecto, la fila nueva de fases, la sección del encargo y el registro de cambios del plan, la decisión del encargo en `docs/02-decisiones-tecnicas.md`, el «Estado de la cadena» y la sección 2 de `CONTEXTO.md` (con la vía anotada), y la cartera.
- **En `book_life`**, solo la fila del registro de este plan, con su texto antes de escribirla, y la vía en su «Estado de la cadena».
- **Los escribe Damián en la fase 2:** en cada proyecto, `terms.html`, `privacy.html`, `index.html` (el pie), `css/styles.css` si hace falta, sus pruebas y `docs/03-arquitectura.md`; en el portal, `terms.html`, `privacy.html`, `index.html` y `css/styles.css`.

#### Riesgos

- **Un texto que no dice lo que hace la web.** Se evita sacando cada afirmación del código, con su archivo, y con la prueba de Violeta.
- **Textos que envejecen** cuando una web cambie lo que guarda o las librerías que carga. En la fase 1 se propondrá, con su texto exacto, una regla en `CLAUDE.md` para revisar los textos legales al cambiar lo que hace una web.
- **`book_life` incumple la estructura** desde que `CLAUDE.md` pida los archivos legales hasta su fase 3. Se anota en su plan como pendiente.
- **No es asesoría legal.** Sin la revisión de un abogado, los textos son una base técnica (F.7).

#### Coste y tiempo (estimación, no medida)

- Dinero: cero. Todo con lo que ya se usa.
- Fase 1: del orden de 2 a 3 horas de la cadena, más tus aprobaciones.
- Fase 2: del orden de un día de la cadena, por ser 16 entregas iguales con pruebas.

## 5. Criterios de aceptación

Sin registro en el PLAN.md original de criterios por fase, salvo los valores de comprobación de la fase 2:

### Valores de comprobación (fase 2)

La fase 2 corre una prueba automática con estos casos, con hoy = miércoles `2026-10-14`:
- `group_of` con fecha `2026-10-13` → `overdue`; `2026-10-14` → `today`; `2026-10-15` → `tomorrow`; `2026-10-18` (domingo) → `this_week`; `2026-10-19` (lunes) → `later`; sin fecha → `no_date`; hecha con cualquier fecha → `done`.
- Hoy domingo `2026-10-18`: mañana (lunes 19) → `tomorrow` y el martes 20 → `later` (la semana terminó, `this_week` queda vacío).
- `format_due_date`: `2026-10-14` → "hoy"; `2026-10-15` → "mañana"; `2026-10-13` → "ayer"; `2026-10-30` → "vie 30 oct"; `2027-01-05` → "mar 5 ene, 2027".
- `end_of_week("2026-10-14")` → `"2026-10-18"`; `end_of_week("2026-10-18")` → `"2026-10-18"`; `add_days("2026-12-31", 1)` → `"2027-01-01"`; `add_days("2024-02-28", 1)` → `"2024-02-29"`.
- `sort_tasks`: alta sin fecha va antes que normal con fecha de hoy; dos normales, la de fecha más cercana primero; sin fecha después de con fecha; a igualdad, la creada antes primero.
- `normalize_text("  Canción ÁÉÍÓÚ ü ñ ")` → `"cancion aeiou u n"` (la ñ pierde la tilde para que "ano" encuentre "año", y se documenta); `matches` encuentra "pagar" en la nota y "LUZ" en el título "luz".
- `create_task({ title: "  " })` → error "La tarea necesita un título"; título de 201 caracteres → error; `due_date: "2026-02-30"` → error "La fecha no es válida"; `priority: "urgente"` → se guarda `"normal"`.
- `sanitize_task` con `{ id: 5 }` → `null`; con `{ id: "a", title: "x", done: "sí" }` → `done: false`; con una nota de 3.000 caracteres → recortada a 2.000.
- `parse_backup("{}")` → error "no es un respaldo"; `{ app: "calendar", version: 1, events: [] }` → error "no es un respaldo"; `{ app: "to_do_list", version: 2, tasks: [] }` → error "otra versión"; `{ app: "to_do_list", version: 1, tasks: [{ id: 1 }] }` → error "ninguna tarea válida".
- `merge_tasks` con una existente `a` y un archivo con `a` (cambiada) y `b` → 2 tareas, `added: 1`, `replaced: 1`, y `a` queda con los datos del archivo.
- Ida y vuelta: `parse_backup(export_backup(tasks)).tasks` es igual a `tasks`.
- `summarize` con 3 pendientes (una vencida) y 2 hechas → `{ pending: 3, overdue: 1, done: 2 }`.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Las tareas viven solo en este navegador y se pierden al borrar sus datos | Exportar a JSON como respaldo; el README lo dice. Si hace falta verlas en varios equipos, el camino es Supabase (sección 3.4, «Queda fuera») |
| Una tarea del día 15 aparece vencida la noche del 14 por la zona horaria | Las fechas son claves `"AAAA-MM-DD"` sin hora, y "hoy" se calcula con la fecha local; nunca pasan por `Date.toISOString()` |
| La página queda abierta de un día para otro y los grupos se desactualizan | Al volver a la pestaña (`visibilitychange`) y cada minuto mientras está visible se recalcula "hoy" y, si cambió, se redibuja la lista |
| Borrar por error | Deshacer durante 6 segundos para una tarea y para "Borrar hechas"; además, la pregunta previa en "Borrar hechas" |
| Datos dañados en `localStorage` o un archivo de respaldo ajeno | `sanitize_task` descarta solo lo dañado; `parse_backup` rechaza lo que no sea un respaldo de esta página sin tocar nada |
| Muchas tareas (cientos) frenan el dibujo | La lista se redibuja entera en cada cambio, que con 500 tareas tarda milisegundos; se mide en la fase 3 con 1.000 tareas y, si hace falta, las Hechas se dibujan solo al desplegar la sección |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

## 7. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, servida desde el portal en una subcarpeta (`/to_do_list/`), como quedará en GitHub Pages. Fecha del cierre: sin registro en el PLAN.md original.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple: `index.html`, `README.md`, `css/styles.css`, `js/main.js`, `js/animations.js` y `assets/icons/favicon.ico`. Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). Además de `main.js` y `animations.js` lleva `js/task_tools.js` (fechas, grupos, orden, búsqueda, validación, limpieza y respaldo), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px, con la lista vacía, con 7 tareas (una con un título de 120 letras sin espacios y otra con una nota larga) y con el diálogo de edición abierto, que cabe entero en pantalla en todos los tamaños. Con la lista vacía la página no se desplaza en ninguno de los tamaños probados |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, búsqueda, filtro, cuadro de agregar, Agregar, Más opciones (y fecha, Hoy, Mañana, Quitar, prioridad y nota si están abiertas), y por cada tarea su casilla, título, Editar y Borrar; el resumen de Hechas, Borrar hechas, Exportar e Importar. La prioridad son tres opciones de radio nativas (flechas y Espacio funcionan sin código). Escape cierra los diálogos (comprobado con una tecla real) y el foco vuelve a la tarea; al marcar o borrar, el foco pasa a la tarea vecina (o al cuadro de agregar). El diálogo de confirmación empieza con el foco en Cancelar. Todos los controles tienen nombre accesible ("Marcar como hecha: Pagar la luz", "Editar: …", "Borrar: …"), sin ids repetidos ni referencias rotas, y las acciones se anuncian con `role="status"` |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado (sale el aviso y la lista sigue funcionando mientras la página esté abierta), con datos guardados dañados (JSON roto, tareas sin título, prioridades y fechas inválidas: se salva lo salvable) y con movimiento reducido |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/to_do_list/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0 (con importmap). No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa la lista |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple por construcción en el fondo: mismo esquema de `animations.js` de las otras herramientas (quieto con movimiento reducido, bucle cancelado con la pestaña oculta, 30 cuadros por segundo como máximo, `pixelRatio` máximo 2). La transición al marcar una tarea se omite con movimiento reducido (comprobado simulando la preferencia: la tarea cambia de sitio al instante). En el navegador de pruebas la ventana está oculta, así que no se pudo mirar el dibujo de las casillas ni la transición; solo se comprobó que la escena se crea, el lienzo toma el tamaño de la ventana y el contexto no se pierde |
| `localStorage` con prefijo y `try/catch` | Cumple: dos claves, `to_do_list_tasks` y `to_do_list_view`, con lectura y escritura dentro de `try/catch`; lo dañado se descarta campo por campo |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML` (todo lo que escribe la persona entra con `textContent`). `Math.random` solo aparece como último recurso para el identificador de una tarea (si el navegador no tiene `crypto`) y en el adorno de la animación. Sin constantes, funciones, exportaciones ni ids sin uso. Los tres módulos pasan la revisión de sintaxis |
| Favicon y copyright (2.16) | Cumple: `assets/icons/favicon.ico` enlazado en el `<head>` (responde 200 servido desde la subcarpeta) y pie `© 2026 Andres Felipe Olaya - Dev Layer` al final de la tarjeta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz (abre `./to_do_list/`), fila nueva en la tabla 2.12 de CLAUDE.md y carpeta en el árbol de 2.4 |
| Una persona sin contexto lo entiende | Un cuadro arriba que dice "¿Qué hay que hacer?" y un botón Agregar; la fecha, la prioridad y la nota están a un toque en "Más opciones"; las tareas aparecen ya ordenadas por cuándo tocan, con las vencidas en rojo y dichas en palabras ("Vencida · jue 8 oct", "Prioridad alta"); borrar avisa y deja deshacer; un texto amable cuando no hay nada |

Nota de la migración: la fila «Estructura como en 2.5» describe el estado al cierre, cuando el proyecto tenía `PLAN.md`. Desde el 2026-12-04 su lugar lo ocupan `CONTEXTO.md` y `docs/` (D-16).

Nota (2026-12-06): la fila «comentarios en español» describe el cierre original. Desde la fase 4 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con la lista vacía y con 7 tareas (pendientes en todos los grupos y una hecha, con las hechas abiertas y "Más opciones" abierto). La lista crece con las tareas, así que con tareas la página se desplaza siempre; con la lista vacía no.

| Pantalla | Lista vacía | 7 tareas |
|---|---|---|
| 320×640 | 0 | 1426 |
| 360×740 | 0 | 1137 |
| 390×844 | 0 | 979 |
| 768×1024 | 0 | 570 |
| 1366×768 | 0 | 794 |
| 1920×950 | 0 | 644 |

Además:
- **Lógica:** 109 comprobaciones automáticas, entre ellas las de la sección 5, y una prueba con 5.000 tareas al azar con campos dañados de todo tipo (ninguna rompe `sanitize_task` ni deja una tarea con forma inválida). Los cálculos con días se probaron sobre 400 días seguidos, años bisiestos, fin de año y semanas que empiezan en lunes.
- **Velocidad:** agrupar 5.000 tareas, 10 ms; buscar en 5.000, 5 ms. En el navegador, con 1.000 tareas la lista se dibuja entera en unos 30 ms por cambio y una búsqueda tarda menos de 20 ms.
- **Cambio de día:** con la página abierta y simulando que pasa la medianoche, al volver a la pestaña "Mañana" pasa a "Hoy" y "Hoy" a "Vencidas" sin recargar.
- **Respaldo:** exportar baja `tareas.json` con las 4 tareas de la prueba; importar rechaza con su motivo un archivo ajeno, uno que no es JSON, uno de otra versión y uno sin tareas válidas; con uno bueno pregunta ("El archivo trae 2 tareas (1 reemplaza a una que ya está)") y, al aceptar, fusiona; al cancelar no toca nada.
- **Deshacer:** borrar una, borrar varias hechas y restaurar funcionan; el aviso se apaga solo a los 6 segundos.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre las fichas, da 6,3). El foco, los bordes de los controles y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Las tareas viven solo en el navegador y en el archivo de respaldo que la persona descargue.

### Pruebas que solo se pueden hacer a mano

1. En **uno o dos celulares** (uno con iPhone si es posible): agregar tareas con el teclado del teléfono, usar el selector de fecha del sistema, marcar, editar y borrar con el dedo (que las casillas y los botones se toquen sin error), y deshacer. Mirar que el aviso de deshacer no tape lo que se está haciendo.
2. **Mirar el fondo y la transición** a simple vista en un monitor: casillas vacías y marcadas, coral, tenues, detrás de la tarjeta, con un destello al marcar una tarea, y la tarea atenuándose un momento antes de pasar a Hechas.
3. **Exportar e importar de verdad:** descargar `tareas.json`, comprobar que se guarda donde esperas, borrar los datos del sitio y volver a importarlo (el selector de archivos del sistema no se pudo abrir en el navegador de pruebas; allí se simuló).
4. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/to_do_list/` y comprobar que carga sin errores, con iconos y fondo, y que las tareas se guardan al recargar. Si se ve una versión vieja, recargar con Ctrl y F5.
5. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto y las tareas cambian de sitio sin transición.
6. **Un día de uso real:** apuntar las tareas de la semana con fechas, dejar la página abierta de un día para otro y comprobar que "Mañana" se vuelve "Hoy" al volver. Probar también en un navegador con el almacenamiento bloqueado (ventana privada estricta) para ver el aviso.

Si estas pruebas a mano se hicieron y con qué resultado: sin registro en el PLAN.md original.

## 8. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-10 | Proyecto agregado al repositorio (commit `227b178`). Fases 1 a 5 hechas; sin registro en el PLAN.md original de la fecha de cada una |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-16) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-17) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-04 | Fase 4 del encargo 2 aprobada por el titular («Aprobado») para calendar, password_generator, random_generator y to_do_list: `tests/` con el ejecutor y el lanzador de la fase 2, pruebas de los módulos de lógica contra valores conocidos y de `main.js` por la página real en un `iframe` (método de la fase 3), con pruebas de `localStorage` y de límites y control negativo en los bordes; `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/` (otros avisos, como variables sin usar, se preguntan al titular caso por caso); comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar. En password_generator se crea `docs/03-arquitectura.md` solo con la sección de calidad (O-01 sigue abierto para el resto). Con azar, las pruebas comprueban reglas y no resultados fijos; con la fecha de hoy, Thiago propone cómo fijarla sin reorganizar el código. Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP y el resto de O-01; un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; las pruebas no dependen del día de ejecución; paquete minificado idéntico tras formatear y traducir; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide fijar «hoy» en las pruebas sustituyendo `Date` dentro del `iframe` después de cargar y lanzando `visibilitychange`, el aviso con el que la página ya vuelve a leer el día, sin tocar `js/` («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide probar el azar con reglas sobre el azar real más una fuente dirigida que vigila el rechazo: en `random_tools.js`, fuentes escritas en la prueba (ya la recibe como parámetro); en `password_generator`, `crypto.getRandomValues` sustituido dentro del `iframe` por una lista de valores («Opción 1»). La prueba estadística de la sección 5 del plan de `random_generator` entra, porque está en sus valores de comprobación |
| 2026-12-04 | Fase 4 del encargo 2: el titular decide que el hallazgo H-cal-1 de `calendar` (constante `NBSP` con un espacio normal) se pruebe tal como está hoy y se corrija en una fase futura («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores («Apruebo»). Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba el texto exacto de Thiago para la arquitectura (secciones nuevas de calidad y correcciones de notas viejas, sin la línea de `CREDITS.md` del árbol, que se pregunta aparte), escrito antes de que empiece Damián («Apruebo») |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba añadir `CREDITS.md` al árbol de archivos de `docs/03-arquitectura.md` (punto 7.4 de Thiago), escrito tras la entrega de Damián («Apruebo») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto exacto de los documentos de cierre (A: pruebas y mapa de documentos en `CONTEXTO.md`; B: nota sobre los comentarios en el plan; C: H-cal-2 en el plan de `calendar`), escrito tal cual («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto para E-006 (archivos de Violeta en el árbol de `tests/` de la arquitectura) y E-007 (fechas de «Última actualización», de la nota sobre los comentarios y de la fila de H-cal-2), y dejar E-008 como en la fase 3 («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2 cerrada por el titular («Aprobado»): 120 pruebas en verde en este proyecto con `python tests/run_tests.py` (484 en los cuatro de la fase), Deno sin diferencias ni advertencias, comentarios en inglés con las mismas líneas `//` vacías, paquete minificado idéntico tras formatear y traducir, pruebas independientes del día y de la zona horaria; la vuelta 1 registró las pruebas de Violeta (E-001 a E-003) y los documentos de cierre corrigieron E-004, E-006 y E-007. Informes de Violeta en `docs/pruebas/`. Pendientes del titular: Firefox y celular real, lector de pantalla, contraste y foco a 360 px, y las pruebas con la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | Arquitectura: la línea de lo que las pruebas no cubren sobre la zona horaria dice ahora en qué siete zonas pasan, según el informe del 2026-12-04 («Sí, autorízalo»). El titular encarga el control negativo de cada tope de 3.4, hecho después del cierre en copias («Opción 2»): todas las alteraciones del código hacen caer la suite; las 12 que mueven solo el `maxlength` del HTML de título y nota no hacen caer ninguna prueba (`docs/pruebas/2026-12-19-control-negativo-topes.md`, hallazgo C-1). Autoriza preparar el texto para la arquitectura, con lo del código en «Comprobado» y lo del HTML en «Sigue sin comprobar» («Sí, autorízalo»), y lo aprueba («Aprobado») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
| 2026-12-21 | Encargo de textos legales, fase 1: anexo «Textos legales aprobados (2026-12-21)» al final de este plan, con los dos archivos aprobados copiados tal cual, por decisión del titular («Opción 1, el anexo en cada plan») |
| 2026-12-21 | Encargo de textos legales: el titular cierra la fase 1 («Todo ok»), aprueba sus dos lecciones y que su informe de cierre se guarde en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`. Cerrar la fase 1 no autoriza la fase 2 |
| 2026-12-21 | Encargo de textos legales: el titular autoriza la fase 2 y que Thiago prepare su propuesta técnica («Sí, autorizo la fase 2 y lanza a Thiago») |
| 2026-12-21 | Encargo de textos legales, fase 2, dudas de la propuesta técnica de Thiago. El titular decide («Sí, 1a, apruebo Volver a {Nombre} y el cambio de 2.17»): la sección 1 de la política de privacidad termina sin la marca `{lo que guarda — una frase}`, que se quita del anexo (A.1); el enlace de vuelta de las páginas legales dice «Volver a {Nombre}»; y `CLAUDE.md` 2.17 incluye `terms.html` y `privacy.html` en el comando de formato de `pdf_to_md` (commit c7f335f) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores y las suposiciones de su informe («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la prueba de Violeta (`calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-prueba.md`). El titular elige lo que recomiendan los agentes («Lo que los agentes recomiendan»): la viñeta de terceros del portal queda como la escribió Damián, «**cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.»; E-001 (desborde a 320 px con el texto al 200 %) lo corrige Damián en la vuelta 1; E-002 (defecto previo de `pdf_to_md` en `rejectWhenAborted`) se anota como error Bajo en la lista de pulido |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba una segunda vuelta de corrección para E-003 (Bajo) y E-004 (Medio) de `warehouse_dashboard`, del informe de Violeta `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md` («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba los cambios de Violeta en 7 recetas del catálogo de `agents-work` (BotDeRevisiónDeDiseñoAdaptable 1.1 y una línea de uso en otras 6), commit 38565bb de `agents-work` («Sí, apruébalas») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba BotDeRevisiónDeDiseñoAdaptable 1.2 (commit 7395015 de `agents-work`) y autoriza la revisión independiente de código y de seguridad de la fase 2 (guía, H.6 y L.2; vía ligera, L7) antes del cierre, con dos revisores en solo lectura («Apruebo y autorizo») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la revisión independiente (código y seguridad, sin Críticos ni Altos). El titular decide («Lo que los agentes recomiendan y aprobado el texto»): los textos legales se corrigen antes del cierre (los Medios H-1, borrar los datos del sitio borra los de todas las webs del dominio, y M-1, el teléfono del cliente va a `wa.me`, y los Bajos de texto), con el texto exacto que el titular aprueba antes de escribirlo; Damián los aplica en la vuelta 3 junto con los dos Bajos de CSS (formato del bloque `legal_*` en 11 webs y un selector sin uso en el portal), y Violeta prueba. Además aprueba el texto de `CLAUDE.md` 2.12: `warehouse_dashboard` no recuerda la semilla (B-8) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba el texto exacto de las correcciones C-1 a C-8 de los textos legales («Sí, apruebo el texto de C-1 a C-8»), escritas en el anexo de este plan con una nota fechada. Damián las pasa a las páginas en la vuelta 3, la última |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular autoriza una corrección de E-005 (Bajo) en `pdf_to_md` fuera del tope de tres vueltas («Sí, autorizo la corrección de E-005»). Damián la corrige y Violeta prueba de nuevo solo `pdf_to_md` |

## Anexo. Textos legales aprobados (2026-12-21)

Los dos archivos que el titular aprobó el 2026-12-21 («Sí, 1,1»), copiados tal cual dentro de un bloque de código para que sus títulos no se mezclen con los de este plan. Se guardan aquí por su decisión del 2026-12-21 («Opción 1, el anexo en cada plan»). Son la fuente de `terms.html` y `privacy.html` en la fase 2.

> Corregido el 2026-12-22 tras la revisión independiente de la fase 2, con el texto que aprobó el titular el 2026-12-22 («Sí, apruebo el texto de C-1 a C-8»): cambios C-1 a C-8.

### A.1 Base común (`2026-12-21-textos-legales-base.md`)

````markdown
# Textos legales: base común (borrador de Antonella, sin aprobar)

Marcas que se cambian en cada web: `{Nombre}` (el título de la web), `{qué hace}`, `{lo que guarda}`, `{terceros}`, `{enlaces que salen}`, `{avisos propios}`. Lo propio de cada web va en el archivo de fichas.

`{fecha}`: la fecha en que Damián escribe la página en la fase 2, en formato AAAA-MM-DD.

---

## terms.html — Condiciones del servicio

# Condiciones del servicio — {Nombre}

Última actualización: {fecha}

## 1. Quién ofrece esta web

{Nombre} es una web gratuita de Andrés Felipe Olaya Cadena (en adelante, «el titular»), publicada en GitHub Pages. {qué hace}

## 2. Uso de la web

- Es gratuita y no pide registro ni cuenta.
- Al usarla aceptas estas condiciones. Si no estás de acuerdo con ellas, no la uses.
- Puedes usarla para fines personales o de trabajo, siempre de forma lícita y sin intentar dañarla ni dañar a otras personas.

## 3. Tus datos

Lo que escribes o abres en esta web se procesa en tu navegador. La [Política de privacidad](./privacy.html) explica qué se guarda, dónde y cómo borrarlo.

*Variante para `pdf_to_md`: «Lo que abres en esta web se procesa en tu navegador y no se guarda. La [Política de privacidad](./privacy.html) lo explica.» Variante para el portal: «Esta web no pide datos ni guarda nada. La [Política de privacidad](./privacy.html) lo explica.»*

## 4. Sin garantía

La web se ofrece «tal cual», sin garantía de ningún tipo, igual que su código, publicado bajo la licencia MIT. Puede tener errores, cambiar o dejar de estar disponible sin aviso.

## 5. Resultados orientativos

Lo que obtienes con esta web es orientativo y no es asesoría profesional: revísalo antes de tomar una decisión con ello. {avisos propios}

*Variante para el portal: «Esta web solo enlaza las demás. Cada una dice en sus condiciones el alcance de lo que obtienes con ella.»*

## 6. Responsabilidad

Tú eres responsable de cómo usas la web y lo que obtienes de ella. En la medida en que la ley colombiana lo permita, el titular no responde por daños que se deriven del uso de la web o de no poder usarla.

## 7. Código abierto

El código de esta web se publica bajo la licencia MIT, cuyo texto está en el archivo `LICENSE` del repositorio. Esa licencia rige el código; estas condiciones rigen el uso de la web publicada.

## 8. Cambios

El titular puede cambiar estas condiciones. La versión vigente es la publicada en esta página, con la fecha de su última actualización.

## 9. Ley aplicable

Estas condiciones se rigen por las leyes de Colombia. Cualquier controversia se resuelve ante los jueces de Colombia.

## 10. Contacto

andresfoc2020@gmail.com

---

## privacy.html — Política de privacidad

# Política de privacidad — {Nombre}

Última actualización: {fecha}

## 1. Resumen

El titular no recoge ni guarda los datos que usas en esta web, y la web no le envía ninguno. Esta web no tiene cuentas, no envía formularios, no usa analítica ni publicidad y su código no crea cookies.

## 2. Responsable

Andrés Felipe Olaya Cadena. Correo: andresfoc2020@gmail.com.

## 3. Qué se guarda y dónde

{lo que guarda}

Eso se guarda solo en el almacenamiento local de tu navegador (`localStorage`), en tu equipo. No sale de él, y el titular no tiene acceso. Se guarda sin cifrar: cualquiera que use este navegador en tu equipo puede verlo. Para borrarlo, borra los datos de este sitio en la configuración de tu navegador. Ten en cuenta que todas las webs de este sitio comparten la misma dirección, así que eso borra también lo que guardan las demás. {botón propio para borrar, si existe}

*Variante para las webs que no guardan nada (`pdf_to_md` y el portal): la sección 3 dice solo «Esta web no guarda nada en tu navegador ni en ningún otro sitio. {lo propio}», y en la sección 6 la frase «lo que la web guarda está en tu equipo y lo controlas tú» se cambia por «esta web no guarda nada».*

## 4. Servicios de terceros

Al abrir la web, tu navegador pide archivos a estos servicios:

- **GitHub Pages**, que aloja la web. Según la documentación de GitHub, registra y guarda la dirección IP de quien visita la web, por seguridad.
{terceros}

Como en cualquier visita a una web, esos servicios reciben tu dirección IP y datos técnicos de tu navegador. Cada uno se rige por su propia política de privacidad. Lo que escribes en la web no se les envía.

{enlaces que salen}

## 5. Cookies

El código de esta web no crea cookies. Por eso no tiene política de cookies.

## 6. Ley de protección de datos

Esta política sigue la Ley 1581 de 2012 de Colombia, de protección de datos personales. El titular no trata los datos que usas en esta web (artículo 3 de esa ley), así que no los tiene para consultarlos, corregirlos ni borrarlos: lo que la web guarda está en tu equipo y lo controlas tú. Si le escribes a andresfoc2020@gmail.com, recibe tu dirección de correo y lo que le escribas, y los usa solo para responderte. Si tienes una pregunta o quieres ejercer los derechos del artículo 8 de esa ley, escribe a ese mismo correo.

## 7. Cambios

El titular puede cambiar esta política. La versión vigente es la publicada en esta página, con la fecha de su última actualización.
````

### A.2 Lo propio de cada web (`2026-12-21-textos-legales-fichas.md`)

````markdown
# Textos legales: lo propio de cada web (borrador de Antonella, sin aprobar)

Cada bloque llena las marcas de la base (`2026-12-21-textos-legales-base.md`). Debajo de cada bloque va de dónde sale cada afirmación, con el archivo y la línea del 2026-12-21. Esa columna de evidencia no va en las páginas.

Terceros comunes a las 14 webs (sección 4 de la privacidad, después de GitHub Pages):

- **jsDelivr** (`cdn.jsdelivr.net`): la librería Three.js, para el fondo animado.
- **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.

Evidencia: `calendar/index.html:10` y `:15`, `calendar/js/animations.js:59`; igual en las demás webs.

---

## Portal (`index.html` de la raíz)

- `{Nombre}`: Proyectos
- `{qué hace}`: Reúne y enlaza las webs de este sitio. Cada web tiene sus propias condiciones y su propia política de privacidad.
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. Su único código pone el año actual en el pie.
- `{terceros}`: solo **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome. (No carga Three.js.)
- `{enlaces que salen}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| No guarda nada; solo pone el año | `js/main.js:1-8` |
| Solo pide Font Awesome a cdnjs | `index.html:9-12`, `:234` |
| Enlaces solo a las webs del sitio | `index.html:29-213` |

## Calendario (`calendar`)

- `{qué hace}`: Es una agenda personal: un calendario de mes con tus eventos, los festivos de Colombia y una lista de próximos eventos.
- `{lo que guarda}`: Tus eventos (título, fecha, horas, color, repetición y notas) y la última vista que abriste. Los festivos se calculan en la página; no se consultan a ningún servicio.
- `{botón propio para borrar}`: También puedes borrar cada evento desde la página. «Exportar» descarga tus eventos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `calendar_events` con `{id, title, date, all_day, start, end, color, repeat, notes}` | `js/events.js:15`, `:79-107`, `:169-176` |
| Clave `calendar_view` con la última vista | `js/main.js:39`, `:784-793` |
| Festivos calculados en el código | `js/dates.js:45-75` |
| Exportar e importar JSON local | `js/events.js:189-196`, `js/main.js:640-652`, `:692-737` |
| Borrado evento por evento | `js/main.js:576-584` |

## Formateador de código (`code_formatter`)

- `{qué hace}`: Ordena código CSS, HTML o SQL: lo formatea o lo minifica y avisa de lo que quedó sin cerrar.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `code_formatter_last` con `{language, mode, indent, uppercase_keywords, text}` | `js/main.js:7`, `:227-242` |
| Texto solo si ≤ 200 KiB | `js/main.js:15`, `:229-236` |
| «Limpiar» borra lo guardado | `index.html:53-59`, `js/main.js:492-499` |

## Calculadora financiera (`financial_calculator`)

- `{qué hace}`: Calcula la cuota de un préstamo con su tabla de amortización, el interés simple y compuesto, el ahorro con aportes mensuales y la conversión de tasas.
- `{lo que guarda}`: El último cálculo que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los cálculos usan cuota fija mensual y tasas vencidas, y no incluyen seguros, comisiones ni cambios de tasa: la cuota de tu banco puede ser mayor.

| Afirmación | Evidencia |
|---|---|
| Clave `financial_calculator_last` con `{calculation, fields}` | `js/main.js:15`, `:914-928`, `:975-986` |
| Aviso de cuota fija, seguros, comisiones y tasas vencidas | `index.html:110-113`, `:452-455` |

## Generador de códigos QR y de barras (`generator_barcodes_qr`)

- `{qué hace}`: Crea códigos QR y códigos de barras, y deja descargarlos, copiarlos o imprimirlos.
- `{lo que guarda}`: Las opciones que elegiste, y el último texto del QR de texto y el del código de barras, si cada uno tiene 2048 caracteres o menos. Nunca guarda el nombre ni la clave de una red Wi-Fi, los datos de un contacto, el número ni el mensaje de WhatsApp, ni las listas de «Varios a la vez».
- `{botón propio para borrar}`: —
- `{lo propio, después del botón}`: Al descargar un código, el nombre del archivo puede incluir el nombre de la red Wi-Fi, el del contacto o el número de WhatsApp. Ese archivo queda en tu equipo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `generator_barcodes_qr_last`: opciones, `qr_text` y `barcode_text` si ≤ 2048 | `js/main.js:31`, `:256-280` |
| No guarda Wi-Fi, contacto, WhatsApp ni lotes | `js/main.js:1-4`, `:256-275` |
| Nombre de archivo con red, contacto o número | `js/main.js:186-195`, `:340`, `:359`, `:371` |

## Formateador de JSON (`json_formatter`)

- `{qué hace}`: Ordena un JSON: lo formatea o lo minifica, ordena sus claves si lo pides y avisa de los errores.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `json_formatter_last` con `{mode, indent, sort_keys, text}` | `js/main.js:14`, `:183-198` |
| Texto solo si ≤ 200 KiB | `js/main.js:21`, `:185-191` |
| «Limpiar» | `index.html:47-49`, `js/main.js:453-459` |

## Calculadora de materiales (`materials_calculator`)

- `{qué hace}`: Calcula cuánto material comprar para obras pequeñas: muros, concreto, pañete y pintura, y pisos.
- `{lo que guarda}`: El tipo de obra que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Las cantidades son aproximadas y usan rendimientos habituales: confírmalas con el empaque de cada producto y compra un poco de más.

| Afirmación | Evidencia |
|---|---|
| Clave `materials_calculator_last` con `{job, fields}` | `js/main.js:19`, `:59-96`, `:1262-1274` |
| Aviso de cantidades aproximadas | `index.html:145-146` |

## Calculadora de medidas (`measurement_calculator`)

- `{qué hace}`: Convierte entre unidades de longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión.
- `{lo que guarda}`: Tu última conversión: la magnitud, el valor, el ingrediente y las unidades que elegiste.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los pesos de cocina son aproximados.

| Afirmación | Evidencia |
|---|---|
| Clave `measurement_calculator_last` con `{magnitude, value, ingredient, pairs}` | `js/main.js:16`, `:177-183` |
| Aviso de pesos de cocina | `index.html:106-107` |

## Generador de contraseñas (`password_generator`)

- `{qué hace}`: Genera contraseñas al azar con la longitud y los tipos de caracteres que elijas.
- `{lo que guarda}`: Solo las opciones que elegiste: la longitud, los tipos de caracteres y si se evitan los caracteres que se confunden. Nunca guarda ninguna contraseña.
- `{botón propio para borrar}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `password_generator_options` con `{length, uppercase, lowercase, numbers, symbols, avoid_confusing}` | `js/main.js:8`, `:171-189` |
| La contraseña no se guarda | `js/main.js:1-3`, `:65`, `:251` |

## Convertidor de PDF a Markdown (`pdf_to_md`)

- `{qué hace}`: Convierte un PDF con texto en un archivo Markdown (`.md`).
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. El PDF que eliges se lee en tu equipo y nunca se envía: ni al titular ni a ningún servicio.
- `{terceros}`, además de los comunes: jsDelivr también entrega la librería pdf.js, que tu navegador pide al convertir un PDF, junto con los archivos de apoyo que necesite ese PDF (tablas de caracteres, fuentes o decodificadores). Se piden archivos de la librería, nunca se envía tu PDF; el nombre de lo que se pide puede dejar ver un rasgo técnico del documento, como el alfabeto que usa.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Sin localStorage ni cookies | grep sin resultados en `js/` |
| PDF leído en local | `js/main.js:242-246`, `js/pdf_reader.js:442` |
| pdf.js pedido al convertir | `js/pdf_reader.js:87` |
| CSP sin formularios ni otros destinos | `index.html:7-8` |

## Cotizaciones y cuentas de cobro (`quotes_and_bills`)

- `{qué hace}`: Prepara cotizaciones y cuentas de cobro para un negocio pequeño o una persona independiente, y las entrega en PDF, impresas o por WhatsApp o correo.
- `{lo que guarda}`: Los datos de tu negocio (con el logo y los datos de pago que escribas), tus clientes (nombre, NIT o cédula, teléfono, correo y dirección), tus productos, tus cotizaciones y cuentas de cobro (cada una con los datos de su cliente) y los consecutivos.
- `{botón propio para borrar}`: También puedes borrar desde la página cada cliente, producto y documento. «Exportar» descarga todos tus datos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{lo propio, después del botón}`: Si guardas datos de tus clientes, tú decides sobre ellos: te corresponde tratarlos según la Ley 1581 de 2012.
- `{enlaces que salen}` (sección 4, al final): Los botones de WhatsApp y de correo solo actúan cuando los tocas. WhatsApp abre `wa.me` con el teléfono del cliente, si lo tiene, y un resumen del documento (nombre del cliente, tipo y número, nombre del negocio, total y, si la tiene, la fecha de validez o de vencimiento); el correo abre tu programa de correo dirigido al correo del cliente, si lo tiene, con el mismo resumen. Lo que pase desde ahí lo rigen WhatsApp o tu proveedor de correo.
- `{avisos propios}`: Esta web no es facturación electrónica, y los documentos que genera no son facturas electrónicas. Revisa los valores, el IVA y la retención antes de enviarlos.

| Afirmación | Evidencia |
|---|---|
| Clave `quotes_and_bills_data` con negocio, clientes, productos, documentos y consecutivos | `js/store.js:41-56`, `js/document_model.js:737-747` |
| Campos del cliente | `js/document_model.js:618-631` |
| Datos de pago y logo | `js/document_model.js:586`, `:608`; `js/view_business.js:145-207` |
| Borrado uno por uno; exportar e importar | `js/view_lists.js:77-86`, `js/view_business.js:212-289` |
| WhatsApp y correo al tocar, con el resumen | `js/view_editor.js:673-701`, `js/document_layout.js:436-475` |
| No es facturación electrónica | `index.html:566-571`, `js/document_layout.js:37` |

## Generador aleatorio (`random_generator`)

- `{qué hace}`: Saca números al azar, elige personas de una lista, la mezcla o la reparte en equipos, y tira dados y monedas.
- `{lo que guarda}`: Las opciones que elegiste, la lista que escribiste (si ocupa 50 KB o menos) y el historial de las últimas 50 tiradas, que puede incluir los nombres que salieron.
- `{botón propio para borrar}`: El botón «Borrar historial» borra el historial; la lista se borra vaciando su campo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `random_generator_last` con opciones, lista e historial | `js/main.js:18`, `:198-230` |
| Lista ≤ 50 KiB; historial de 50 | `js/main.js:24`, `:28`, `:211-213` |
| «Borrar historial» | `js/main.js:671-676` |

## Comparador de textos (`text_diff`)

- `{qué hace}`: Compara dos textos y muestra qué líneas y palabras cambiaron.
- `{lo que guarda}`: Las opciones que elegiste y los dos últimos textos, también los abiertos desde un archivo, si cada uno ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra los dos textos, también los guardados.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `text_diff_last` con `{view, only_changes, ignore_spaces, ignore_case, before, after}` | `js/main.js:7`, `:173-186` |
| Textos solo si ≤ 200 KiB | `js/main.js:17`, `:138-141` |
| Archivos leídos en local | `js/main.js:747-781` |
| «Limpiar» | `index.html:48-53`, `js/main.js:727-735` |

## Lista de tareas (`to_do_list`)

- `{qué hace}`: Es una lista de tareas personal, con fecha límite, prioridad y notas opcionales.
- `{lo que guarda}`: Tus tareas (título, nota, fecha límite, prioridad, si está hecha y sus fechas de creación y de cierre) y el filtro que elegiste.
- `{botón propio para borrar}`: También puedes borrar cada tarea desde la página, y el botón «Borrar hechas» borra todas las tareas hechas. «Exportar» descarga tus tareas en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `to_do_list_tasks` con `{id, title, note, due_date, priority, done, created_at, done_at}` | `js/main.js:20`, `:195-201` |
| Clave `to_do_list_view` con `{filter, more_open}` | `js/main.js:21`, `:215-225` |
| Borrar tarea y «Borrar hechas»; exportar e importar | `index.html:169-174`, `js/main.js:542-552`, `:604-624`, `:726-797` |

## Simulador de centro de distribución (`warehouse_dashboard`)

- `{qué hace}`: Simula en 3D un centro de distribución, con datos simulados.
- `{lo que guarda}`: La configuración de la simulación: los valores de los controles, la del patio, el catálogo de mercancía y su reparto, la velocidad y si el sonido está silenciado. No guarda datos personales.
- `{botón propio para borrar}`: El botón «Valores de fábrica» la borra.
- `{terceros}`, además de los comunes: **Google Fonts** (`fonts.googleapis.com` y `fonts.gstatic.com`): la tipografía Inter.
- `{avisos propios}`: Los datos de la simulación son simulados y no representan una operación real.

| Afirmación | Evidencia |
|---|---|
| Clave `warehouse_dashboard_settings` con `{params, yard, speed, muted, catalog, allocation}` | `js/settings.js:10`, `:39-45`; `js/main.js:109-123` |
| «Valores de fábrica» borra la clave | `index.html:185-188`, `js/settings.js:47-53` |
| Google Fonts | `index.html:9-12` |
| Datos simulados | `index.html` del portal, `:39` |
````
