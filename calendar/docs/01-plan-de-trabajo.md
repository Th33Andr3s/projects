# Plan de trabajo — Calendario

Última actualización: 2026-12-19
Estado: fases 1 a 4 hechas; fase 5 «Hecha (las pruebas en celular, de descarga y en GitHub Pages quedan para la persona dueña)», según el `PLAN.md` original. Documentación migrada el 2026-12-04 (D-14).

Fuente: `PLAN.md` original (commits 16e9251, 2026-10-08, y 227b178, 2026-10-10), con su redacción. Las decisiones están en `02-decisiones-tecnicas.md` y el detalle técnico en `03-arquitectura.md`.

El `PLAN.md` decía: «Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.»

## 1. Visión

Una agenda personal sencilla: un calendario de mes donde se anotan eventos por día (citas, cumpleaños, pagos, recordatorios) y se ven de un vistazo los próximos. Pensada para usarse desde el celular, sin cuentas ni servidor, con los festivos de Colombia ya marcados.

Funciona así:

1. **Ver el mes** en una cuadrícula. Cada día muestra puntos de color por cada evento que tiene; los festivos van marcados.
2. **Tocar un día** para ver sus eventos y agregar uno nuevo con título, hora opcional, color y notas.
3. **Ver la lista de lo que viene** en la pestaña Próximos: los eventos de los siguientes días, en orden.

**No usa servidor ni cuentas.** Los eventos se guardan en el equipo (`localStorage`). Para pasarlos a otro equipo o tener un respaldo hay **Exportar** e **Importar** en formato JSON.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. Lo comprobado al cierre está en la sección 6.

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla con dos pestañas.

#### 3.1.1 Mes
- **Cabecera:** botón "mes anterior", el nombre del mes y el año ("Octubre de 2026"), botón "mes siguiente" y un botón **Hoy** que vuelve al mes y al día actuales.
- **Cuadrícula:** siete columnas, de lunes a domingo, con las iniciales de los días arriba. Se muestran los días del mes y, atenuados, los del mes anterior y siguiente que completan la primera y la última semana. Siempre seis filas, para que la cuadrícula no cambie de alto al pasar de mes.
- Cada día muestra su número y hasta tres puntos del color de sus eventos (si hay más, un "+2"). El día de hoy lleva un círculo con el acento. Los festivos llevan un punto distinto y su nombre sale en el detalle del día. El día elegido queda resaltado.
- **Detalle del día**, debajo de la cuadrícula (a la derecha en pantallas anchas, ver `03-arquitectura.md`, sección 6): la fecha completa ("Lunes 12 de octubre de 2026"), el nombre del festivo si lo es, la lista de eventos del día ordenados por hora (los de todo el día primero), cada uno con su color, título, hora y un botón de editar. Debajo, el botón **Agregar evento**, que abre el diálogo con esa fecha ya puesta.
- Al cargar se muestra el mes actual con el día de hoy elegido.

#### 3.1.2 Próximos
- Lista de los eventos desde hoy hasta 90 días adelante, agrupados por día ("Hoy", "Mañana", "Jueves 15 de octubre"), con la repetición ya resuelta (un cumpleaños anual aparece en su fecha de este año).
- Cada evento muestra color, título, hora y notas en una línea (recortadas), y se toca para editarlo.
- Si no hay nada: "No tienes eventos en los próximos 90 días." con el botón **Agregar evento** para hoy.
- Los festivos aparecen en la lista como días marcados, sin botón de editar.

#### 3.1.3 Diálogo del evento
- Campos: **Título** (hasta 80 caracteres), **Fecha** (`type="date"`), **Todo el día** (casilla, marcada por defecto; al desmarcarla aparecen **Inicio** y **Fin** con `type="time"`), **Color** (seis botones redondos, uno elegido), **Repetir** (lista: No, Cada semana, Cada mes, Cada año; si se elige una repetición, una línea avisa que la fecha es la del primer día y que los cambios valen para todas las repeticiones) y **Notas** (hasta 500 caracteres). Se guardan hasta 5.000 eventos; al llegar al tope el título avisa que hay que borrar alguno.
- Botones: **Guardar** y **Cancelar**. Al editar, además **Borrar**, que pide confirmación dentro del diálogo.
- Validación al guardar: el título no puede quedar vacío; la fecha debe ser válida; si hay hora de fin, debe ser posterior a la de inicio. El aviso sale bajo el campo y el foco va al primer campo con error.
- Al guardar, el diálogo se cierra, el calendario se actualiza y se muestra el día del evento (aunque esté en otro mes). El foco vuelve al día en la cuadrícula o, en Próximos, al evento; al borrar en Próximos va a la pestaña. Se avisa a lectores de pantalla ("Evento guardado").

#### 3.1.4 Exportar e importar
- Dos botones discretos en el pie de la tarjeta: **Exportar** e **Importar**.
- Exportar descarga `calendario.json`: `{ "app": "calendar", "version": 1, "events": [...] }`. Si no hay eventos, el botón está desactivado.
- Importar abre el selector de archivos. Si el archivo no tiene ese formato, avisa ("Este archivo no es un respaldo del calendario"); lo mismo si es de otra versión, si no trae ningún evento que sirva, si pesa más de 5 MB o si con él se pasaría el tope de 5.000 eventos, y en esos casos solo se ofrece **Cerrar**. Si sirve, muestra cuántos eventos trae, cuántos reemplazarían a uno existente (mismo id) y cuántos no servían y se dejan fuera, con **Importar** y **Cancelar**. Al importar, la animación de fondo hace su destello y se avisa a lectores de pantalla.

#### 3.1.5 Comportamiento común
- Lo que se recuerda va en `localStorage`, en `try/catch`: los eventos en `calendar_events` y la última pestaña vista en `calendar_view`. Al abrir la página siempre se ve el mes de hoy con el día de hoy elegido, aunque se hubiera cerrado en otro mes. Si el almacenamiento falla, el calendario funciona igual pero avisa una sola vez, arriba, que no puede guardar ("Tu navegador no permite guardar. Los eventos se perderán al cerrar la página.").
- Teclado: Tab recorre pestañas, cabecera, cuadrícula (un solo tabulador: entra al día elegido), detalle y botones; en las pestañas, flechas, Inicio y Fin cambian de vista; en la cuadrícula, las flechas mueven el día, Inicio y Fin van al primer y último día de la semana, Re Pág y Av Pág cambian de mes, Enter abre el diálogo para agregar. Foco siempre visible.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran las fechas y horas

- Fecha completa: "Lunes 12 de octubre de 2026". En la lista de próximos, "Hoy" y "Mañana" en lugar de la fecha.
- Horas en formato de 12 horas con "a. m." y "p. m.", como se dice en Colombia: "3:30 p. m.", "8:00 a. m. – 9:30 a. m.". Los campos del diálogo usan `type="time"`, que el navegador muestra como la persona lo tenga configurado.
- Sin hora: "Todo el día".
- Nombres de meses y días en minúscula dentro de frases, con mayúscula inicial cuando empiezan la frase.

### 3.3 Queda fuera

Sin registro en el PLAN.md original de una sección «Queda fuera». Las exclusiones que sí aparecen en sus decisiones (`02-decisiones-tecnicas.md`) son: sin vista de semana (D-03), repeticiones sin fecha de fin y sin excepciones por fecha (D-05), borrado sin papelera (D-10) y datos solo en el navegador, sin Supabase (D-02).

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas, `index.html` con las dos pestañas, la cuadrícula de un mes de ejemplo, el detalle del día y el diálogo del evento (todo estático), `css/styles.css` responsive y README | Hecha |
| 2 | Reglas de fechas (`js/dates.js`: cuadrícula, festivos, formato) con su prueba de valores conocidos, y la vista Mes navegable (`js/main.js`): cambiar de mes, Hoy, elegir día con el dedo y con el teclado | Hecha |
| 3 | Eventos (`js/events.js`): guardar y cargar en `localStorage`, repeticiones, el diálogo de agregar, editar y borrar (con lo que se activan los botones **Agregar evento**, hoy ocultos), los puntos en la cuadrícula, el detalle del día y la pestaña Próximos con sus eventos | Hecha |
| 4 | Exportar e importar JSON y animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12, prueba en celular y en GitHub Pages | Hecha (las pruebas en celular, de descarga y en GitHub Pages quedan para la persona dueña, sección 11 del `PLAN.md` original, hoy sección 6 de este documento) |

El `PLAN.md` original no registra la fecha de cierre de cada fase ni el texto de la aprobación de la persona dueña.

## 5. Criterios de aceptación

Sin registro en el PLAN.md original de criterios de aceptación por fase. El cierre se comprobó contra el checklist de CLAUDE.md 2.11 (sección 6) y contra los valores de comprobación de `03-arquitectura.md`, 4.4.

## 6. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además de `main.js` y `animations.js` lleva `dates.js` y `events.js` (la lógica de fechas y de eventos), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal en ninguna vista desde 320 hasta 1920 px. En portátil (1366×768) y en 1920×950 el mes cabe entero sin desplazarse vertical; en celular y tableta se desplaza hasta el detalle del día (ver la tabla de abajo) |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, pestaña activa, cabecera, un solo punto de entrada a la cuadrícula, detalle, botones y respaldo; las flechas, Inicio, Fin, Re Pág y Av Pág mueven el día; Enter agrega un evento; Escape cierra el diálogo y devuelve el foco. Todos los controles tienen contorno ámbar de 3 px (los colores del diálogo lo muestran en su círculo). Los 98 controles tienen nombre accesible, sin ids repetidos ni referencias rotas; pestañas con `role="tablist"`, `tab` y `tabpanel`, cuadrícula con `role="grid"` y cada día con su fecha, "hoy", festivo y cantidad de eventos |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado, lleno o con datos dañados (JSON roto, `null`, entradas de tipos equivocados: se ignoran las malas y se muestra lo bueno) |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/calendar/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el calendario |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta, sin bucle y sin destello; al ocultar la pestaña el bucle se cancela y se retoma al volver. Tope de 30 cuadros por segundo comprobado y `pixelRatio` máximo 2 en el código |
| `localStorage` con prefijo y `try/catch` | Cumple: dos claves, `calendar_events` y `calendar_view`, con lectura y escritura dentro de `try/catch`; lo dañado se descarta campo por campo y, si no se puede guardar, un aviso fijo lo dice y el calendario sigue funcionando en la sesión |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin constantes, funciones ni importaciones sin uso; lo que solo se usa dentro de su propio archivo ya no se exporta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila actualizada en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Dos pestañas con nombre e icono; tocar un día muestra sus eventos y un botón claro para agregar uno; el diálogo pide solo el título y la fecha; los avisos salen bajo el campo; un texto en el pie explica que los eventos viven solo en el navegador y ofrece el respaldo |

Nota de la migración (2026-12-04): la fila «Estructura como en 2.5» es el registro del cierre tal como se escribió; hoy el proyecto tiene `assets/icons/favicon.ico` (ver «Actualización posterior», abajo) y ya no tiene `PLAN.md` sino `CONTEXTO.md` y `docs/` (D-14). El checklist original no tenía fila de favicon y copyright porque se agregaron después.

Nota (2026-12-06): la fila «comentarios en español» describe el cierre original. Desde la fase 4 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

### Cuánto hay que desplazarse en la vista Mes (píxeles extra de alto de la página)

Medido con un día de tres eventos elegido (el 12 de octubre, festivo, con dos eventos repetidos y uno con hora).

| Pantalla | Píxeles extra | Ancho de cada día |
|---|---|---|
| 320×640 | 518 | 36 px |
| 360×740 | 357 | 41 px |
| 390×844 | 255 | 41 px |
| 768×1024 | 142 | 70 px |
| 1366×768 | 0 | 79 px |
| 1920×950 | 0 | — |

La vista Próximos es una lista y crece con los eventos, así que siempre se desplaza.

Además:
- **Exactitud:** las reglas de fechas coinciden con los valores de comprobación de 4.4 (`03-arquitectura.md`) (cuadrícula de octubre de 2026, Pascua de 2024 a 2027 y de 2038 y 2285, los 18 festivos de 2026, repeticiones mensuales el día 31 y anuales el 29 de febrero); los 111 años entre 1990 y 2100 cumplen que los festivos que se pasan al lunes caen en lunes.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto de borrar sobre la tarjeta, da 5,9). El foco, los bordes de los controles, el círculo de hoy, el día elegido, el anillo del festivo y los seis colores de evento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Respaldo:** exportar e importar probados con archivos válidos, con eventos dañados dentro, de otra aplicación, de otra versión, demasiado grandes y por encima del tope de 5.000 eventos.
- **Sin secretos ni datos personales en el repositorio:** el proyecto no usa claves, servidores ni cuentas. Los eventos viven solo en el navegador de quien los escribe, y ningún evento de ejemplo queda en los archivos.
- **Cuidado al probar:** si se sirve otra carpeta en el mismo puerto de `localhost`, el navegador puede mostrar archivos guardados de la carpeta anterior. `dev_server.py` no tiene este problema porque no deja guardar copias.

### Pruebas que solo se pueden hacer a mano
1. En **uno o dos celulares** (uno con iPhone si es posible): recorrer las dos pestañas, agregar un evento con hora y otro que se repita, editarlos y borrarlos, y mirar que el diálogo se vea bien con el teclado del celular abierto y que las celdas del mes se puedan tocar con comodidad. Mirar que el fondo se vea fluido.
2. **Exportar e importar de verdad:** descargar `calendario.json`, comprobar que se guarda donde esperas, borrar los datos del sitio y volver a importarlo (el selector de archivos del sistema no se pudo probar sin una persona).
3. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/calendar/` y comprobar que carga sin errores, con iconos y fondo, y que los eventos se recuerdan al recargar.
4. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
5. **Comparar con un calendario oficial** de Colombia: revisar los festivos del año en curso y del siguiente (en 2025 y 2030, por ejemplo, el Sagrado Corazón y San Pedro y San Pablo caen el mismo lunes y el día muestra los dos nombres).
6. Dejar la página abierta de un día para otro y volver a ella: el círculo de "hoy" debe pasar al día nuevo.

### Actualización posterior: favicon y copyright

Se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes en este documento aumentan en esa medida. En 1366×768 el mes sigue cabiendo entero sin desplazarse.

## 7. Riesgos

| Riesgo | Manejo |
|---|---|
| Los eventos viven solo en este navegador y se pierden al borrar sus datos | Exportar a JSON como respaldo; el README lo dice. Si hace falta verlos en varios equipos, el camino es Supabase (sección 2.9 de CLAUDE.md) |
| Un evento aparece un día antes o después por la zona horaria | Las fechas son textos `AAAA-MM-DD` y `Date` se construye con año, mes y día por separado; nunca se usa `new Date("AAAA-MM-DD")` |
| La página queda abierta y "hoy" cambia | Se vuelve a leer la fecha al volver a la pestaña |
| Muchos eventos en un día | La cuadrícula muestra tres puntos y "+N"; el detalle del día lista todos |
| Cambia la ley de festivos | La tabla de festivos está en un solo lugar de `dates.js` |
| Un archivo JSON ajeno o dañado al importar | Se valida la forma del archivo y de cada evento; lo que no sirve se descarta y se avisa cuántos eventos entraron |
| `localStorage` lleno o bloqueado | Todo en `try/catch`; un aviso fijo dice que no se puede guardar, y el calendario sigue funcionando en la sesión |
| El 3D pesa en un equipo lento | Pocas hojas, tope de cuadros, y la página funciona sin 3D |

## 8. Registro de cambios

| Fecha | Cambio | Aprobado |
|---|---|---|
| 2026-10-08 | Proyecto y `PLAN.md` en el repositorio (commit 16e9251) | Sin registro en el PLAN.md original |
| 2026-10-10 | Favicon de la marca y pie de copyright (commit 227b178; «Actualización posterior» de la sección 6) | Sin registro en el PLAN.md original |
| 2026-12-04 | Documentación migrada desde `PLAN.md` por encargo del titular (ver D-14) | 2026-12-04, D-14 |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-15) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-04 | Fase 4 del encargo 2 aprobada por el titular («Aprobado») para calendar, password_generator, random_generator y to_do_list: `tests/` con el ejecutor y el lanzador de la fase 2, pruebas de los módulos de lógica contra valores conocidos y de `main.js` por la página real en un `iframe` (método de la fase 3), con pruebas de `localStorage` y de límites y control negativo en los bordes; `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/` (otros avisos, como variables sin usar, se preguntan al titular caso por caso); comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar. En password_generator se crea `docs/03-arquitectura.md` solo con la sección de calidad (O-01 sigue abierto para el resto). Con azar, las pruebas comprueban reglas y no resultados fijos; con la fecha de hoy, Thiago propone cómo fijarla sin reorganizar el código. Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP y el resto de O-01; un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; las pruebas no dependen del día de ejecución; paquete minificado idéntico tras formatear y traducir; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide fijar «hoy» en las pruebas sustituyendo `Date` dentro del `iframe` después de cargar y lanzando `visibilitychange`, el aviso con el que la página ya vuelve a leer el día, sin tocar `js/` («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide probar el azar con reglas sobre el azar real más una fuente dirigida que vigila el rechazo: en `random_tools.js`, fuentes escritas en la prueba (ya la recibe como parámetro); en `password_generator`, `crypto.getRandomValues` sustituido dentro del `iframe` por una lista de valores («Opción 1»). La prueba estadística de la sección 5 del plan de `random_generator` entra, porque está en sus valores de comprobación |
| 2026-12-04 | Fase 4 del encargo 2, hallazgo H-cal-1 (Thiago): la constante `NBSP` de `js/dates.js` guarda un espacio normal y no uno duro desde el primer commit, así que «3:30 p. m.» podría partirse en dos renglones. El titular decide que la prueba del formato de hora compare con el espacio que hay hoy, con un comentario que cite H-cal-1, y que la corrección quede para una fase futura («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores («Apruebo»). Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba el texto exacto de Thiago para la arquitectura (secciones nuevas de calidad y correcciones de notas viejas, sin la línea de `CREDITS.md` del árbol, que se pregunta aparte), escrito antes de que empiece Damián («Apruebo») |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba añadir `CREDITS.md` al árbol de archivos de `docs/03-arquitectura.md` (punto 7.4 de Thiago), escrito tras la entrega de Damián («Apruebo») |
| 2026-12-06 | Para una fase futura (fuera del encargo 2; se decide al plantearla): H-cal-2 (E-005 de Violeta), el mes se puede mover fuera de 1900 a 2200, y desde el año 99 la cuadrícula muestra un año distinto del título, porque `new Date` trata los años 0 a 99 como 1900 a 1999. Es anterior a la fase 4 del encargo 2 |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto exacto de los documentos de cierre (A: pruebas y mapa de documentos en `CONTEXTO.md`; B: nota sobre los comentarios en el plan; C: H-cal-2 en el plan de `calendar`), escrito tal cual («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto para E-006 (archivos de Violeta en el árbol de `tests/` de la arquitectura) y E-007 (fechas de «Última actualización», de la nota sobre los comentarios y de la fila de H-cal-2), y dejar E-008 como en la fase 3 («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2 cerrada por el titular («Aprobado»): 187 pruebas en verde en este proyecto con `python tests/run_tests.py` (484 en los cuatro de la fase), Deno sin diferencias ni advertencias, comentarios en inglés con las mismas líneas `//` vacías, paquete minificado idéntico tras formatear y traducir, pruebas independientes del día y de la zona horaria; la vuelta 1 registró las pruebas de Violeta (E-001 a E-003) y los documentos de cierre corrigieron E-004, E-006 y E-007. Informes de Violeta en `docs/pruebas/`. Quedan para otra fase H-cal-1 y H-cal-2 (E-005). Pendientes del titular: Firefox y celular real, lector de pantalla, contraste y foco a 360 px, y las pruebas con la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | Arquitectura: la línea de lo que las pruebas no cubren sobre la zona horaria dice ahora en qué siete zonas pasan, según el informe del 2026-12-04 («Sí, autorízalo»). El titular encarga el control negativo de cada tope de 9.4, hecho después del cierre en copias («Opción 2»): las 28 alteraciones de los 7 topes hacen caer la suite (`docs/pruebas/2026-12-19-control-negativo-topes.md`). Autoriza preparar el texto para pasarlo a «Comprobado» en la arquitectura («Sí, autorízalo») y lo aprueba («Aprobado») |
