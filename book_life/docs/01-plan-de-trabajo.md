# Plan de trabajo — Libro de vida

Última actualización: 2026-12-21

Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente. Migrado desde `PLAN.md` el 2026-12-04 (D-16). Las referencias a las secciones 4, 5.1, 5.2 y 9 del PLAN.md original están ahora en [03-arquitectura.md](./03-arquitectura.md).

## 1. Visión

Un libro digital **privado** que cuenta la historia de una pareja, desde el día en que se conocieron hasta hoy, escrito día a día por los dos.

Funciona así:

1. **Escribir.** Cualquiera de los dos, desde el celular, escribe una página directamente en el libro. Puede ponerle título, fechas y una foto, todo opcional.
2. **Leer.** Las páginas se leen como un libro físico, con colores claros, estrellas y animaciones.
3. **Revisar cada uno o dos meses.** Se descarga el libro, se revisa la ortografía y las tildes fuera de la aplicación (entre la persona dueña y Claude), y las correcciones se aplican de vuelta con una copia de seguridad automática.

**Nada es público.** Ni el texto ni las fotos se ven sin iniciar sesión. Por eso todo vive en Supabase y nunca en archivos del repositorio.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original. El criterio de cierre aplicado fue el checklist de CLAUDE.md 2.11 (sección 5).

## 3. Alcance

Todo vive en un solo `index.html`. Las pantallas se muestran u ocultan con JavaScript, y ninguna carga datos sin sesión.

### 3.1 Acceso
Tarjeta con correo y contraseña sobre un cielo de estrellas y corazones. Mensajes de error claros en español.

### 3.2 Inicio
El protagonista es un **libro 3D** que flota sobre el cielo de estrellas, se inclina hacia donde está el puntero y brilla con un resplandor rosa. Al tocarlo solo abre la tapa unos segundos, muestra su primera página con fuegos artificiales y se cierra. La lectura se abre únicamente con **Leer el libro** (ver 3.10, «Cómo se abre el libro para leer»). Debajo hay cuatro accesos: **Leer el libro**, **Escribir en el libro**, **Capítulos** y **Páginas y respaldo**, y un botón para cerrar sesión.

El inicio cabe en la pantalla sin desplazamiento: el libro ocupa la altura que sobra después del título y el menú (entre 150 y 300 px), y en pantallas de 700 px de alto o menos los márgenes y botones se compactan. Solo por debajo de unos 600 px de alto aparece desplazamiento.

La tarjeta del inicio es transparente para que se vea el libro; el texto lleva un halo claro para leerse sobre el cielo. Sobre el libro hay un botón real invisible, así que también se abre con teclado. Sin 3D, o con la calidad al mínimo, el botón muestra un libro dibujado; con movimiento reducido, el libro se ve quieto y se pasa a la lectura sin animación.

### 3.3 Leer el libro
- Doble página en pantallas de 900 px o más, con giro 3D de la hoja sobre el lomo. Una sola página en celular.
- Portada con el título, una foto y los nombres, sin fecha (ver 3.6). Página final con "Continuará…".
- Si hay capítulos, con la primera entrada de cada uno va antes una **hoja de capítulo**: una estrella dorada, "Capítulo N" y su nombre. Los capítulos sin páginas no aparecen y se numeran en el orden en que aparecen. En doble página la hoja de capítulo ocupa un lado del libro y la primera hoja de la entrada el otro. Saltar con la barra a la primera entrada de un capítulo muestra su hoja de capítulo.
- Cada entrada empieza en una página nueva. Un texto largo continúa en las siguientes: la aplicación mide cuánto cabe de verdad y reparte el texto.
- Las páginas se numeran **por entrada**: "Entrada 37 de 1000" y, si la entrada ocupa varias hojas, "hoja 2 de 3". El pie de cada página muestra el número de entrada. No se numeran las hojas de todo el libro porque eso obligaría a descargarlo completo.
- Si la página tiene foto, va **arriba, justo después del título**, centrada en un marco de tamaño fijo, y el texto debajo.
- Navegación por botones, flechas del teclado, Re Pág y Av Pág, Inicio y Fin, deslizar con el dedo y una barra para moverse por el libro. La barra solo salta al soltarla, para no pedir datos mientras se arrastra.
- Al cambiar el tamaño de la ventana, se vuelve a repartir el texto y se conserva el punto de lectura.

### 3.4 Escribir en el libro
- Texto de la página, título opcional, fechas opcionales (con "Hasta" bloqueado hasta elegir fecha y sin permitir fechas anteriores) y foto opcional.
- Una copia del texto sin enviar se guarda en el equipo para no perderlo si se cierra la pestaña. Se borra al guardar y al cerrar sesión a propósito.
- Si falla el guardado, el texto y la foto elegida se quedan en pantalla.
- Al guardar, una animación Lottie de confirmación y una ráfaga de corazones.
- El mismo formulario sirve para **editar** una página existente: se puede cambiar o quitar la foto.

### 3.5 Capítulos
- Lista de capítulos con su nombre, la fecha en que empiezan y cuántas páginas tienen. Un capítulo sin páginas lo avisa: no aparece en el libro.
- Formulario para crear, o editar (nombre y fecha). Dos capítulos no pueden empezar el mismo día. Al borrar uno se pide confirmación y sus páginas no se borran: pasan a formar parte del capítulo anterior.
- Si falta crear la tabla en Supabase, la pantalla lo dice y apunta a esta sección del PLAN (hoy, a la sección `book_chapters` de la arquitectura).

### 3.6 Portada del libro
Panel dentro de **Páginas y respaldo**, "Portada del libro": elegir, cambiar o quitar la foto (se recorta 4:3 como las de las páginas), escribir los nombres que salen en la portada y guardar. La portada es la misma en el libro 3D del inicio y en la primera hoja de la lectura: título "Libro de vida", la foto y los nombres. Sin foto queda un corazón en su lugar; sin nombres guardados se usan los de las dos cuentas. No lleva fecha. Se guarda en Supabase (ver `book_settings` en la arquitectura), nunca en archivos del repositorio.

### 3.7 Páginas y respaldo
- **Páginas del libro:** lista paginada de 10 en 10, en el orden del libro pero de la más reciente a la más antigua. La base entrega solo las 10 que se ven. Cada una muestra fecha, autor, título, miniatura de la foto y texto, y permite leer completo, editar y borrar. Los botones de paginación están arriba y abajo de la lista, y desaparecen si hay 10 páginas o menos. Varios clics seguidos suman hojas y solo se ejecuta el último pedido.
- **Descargar el libro:** un archivo con todas las páginas, que sirve como respaldo y para revisar el texto fuera de la aplicación.
- **Aplicar correcciones:** sube un archivo de correcciones, consulta a la base solo las páginas que el archivo menciona, muestra un resumen de lo que cambiaría y, al confirmar, descarga primero una copia de seguridad de las páginas que van a cambiar.

### 3.8 Revisión periódica del texto

1. En **Páginas y respaldo**, descargar el libro.
2. En una sesión con Claude, revisar y corregir ortografía, tildes y puntuación, respetando lo que cada uno quiso contar. El texto pasa por la conversación solo cuando la persona dueña decide compartirlo.
3. Claude prepara un archivo de correcciones.
4. En **Páginas y respaldo, Aplicar correcciones**, se sube el archivo, se revisa el resumen y se confirma. Antes de cambiar nada se descarga una copia de seguridad de las páginas que cambiarán.

Los formatos JSON de la descarga y de las correcciones, y el orden de lectura, están en la arquitectura (secciones 5.1 y 5.2).

### 3.9 Fotos

- **Una foto por página, opcional.** Sin pie de foto. No se puede ampliar.
- **Marco fijo.** En la página del libro hay un rectángulo de proporción 4:3 que siempre mide lo mismo. Va arriba, después del título, centrado.
- **Recorte al elegir la foto.** La foto se recorta al centro con proporción 4:3 y se reduce a 1200×900 como máximo en el navegador, antes de subirla. Lo que se ve en la vista previa es exactamente lo que queda. Una foto vertical pierde franjas arriba y abajo.
- **Foto pequeña:** no se agranda.
- **Formato:** JPEG, unos 100 a 300 KB por foto. Con el plan gratuito (1 GB) caben miles.
- **Se adjunta al escribir o al editar la página,** no en un paso aparte.
- **Orden al guardar:** primero se sube la foto, después se guarda la página. Si la página falla, la foto subida se borra. Al reemplazar o quitar una foto, la anterior se borra solo después de guardar el cambio.
- **Al borrar una página** se borra también su foto.
- **Enlaces temporales.** Las fotos se muestran con enlaces que vencen y se renuevan solos.

### 3.10 Diseño visual y animaciones

Todas las animaciones están en `js/animations.js` o en CSS, son decorativas, respetan `prefers-reduced-motion` y se pausan con la pestaña oculta, según CLAUDE.md 2.10. El uso de recursos, el rendimiento y cómo se dibuja el libro 3D están en la arquitectura (sección 7).

#### Ya hecho
- Cielo de estrellas que titilan, corazones que suben y pétalos de rosa que caen (Three.js).
- Ráfaga de corazones al entrar y al guardar.
- Destellos que aparecen y desaparecen alrededor de las tarjetas.
- Corazón latiendo en la pantalla de acceso.
- Giro 3D de las hojas del libro.
- Libro 3D del inicio: tapas, lomo, hojas con rayitas y portada con el título, hecha en un canvas. Flota y se inclina hacia el puntero. Al tocarlo solo abre la tapa unos segundos, muestra su primera página con fuegos artificiales y se cierra, sin cambiar de tamaño ni de pantalla. La lectura se abre únicamente con el botón "Leer el libro".
- Estrellas fugaces ocasionales, una cada 7 a 15 segundos, cruzando el cielo en diagonal.
- Lottie: corazón que late mientras carga, confirmación al guardar y lluvia de corazones al llegar a la última página (una vez por llegada).

#### Cómo se abre el libro para leer
Al pulsar "Leer el libro" no hay un cambio de pantalla con otro dibujo: el mismo libro 3D se convierte en el libro de la lectura.
1. El libro gira de frente y abre la tapa. El inicio (título, menú) se desvanece, menos el libro, y la lectura se prepara sin verse mientras carga.
2. Con la tapa abierta, el libro se desliza, crece y se estira (cada eje por separado, porque el libro real tiene otras proporciones) hasta que su hoja derecha queda exactamente sobre la hoja derecha del libro real. En doble página la tapa abierta queda sobre la hoja izquierda; en una sola página queda fuera de la pantalla. El destino se mide en cada cuadro.
3. El papel del 3D es del mismo color y con la misma sombra de lomo que el real, y sin renglones ni corazón (esos se apagan en el trayecto). Entonces la lectura aparece encima: primero el libro y el título, y un instante después los controles y el texto de ayuda.
4. Cuando el libro real ya cubre todo, el 3D se desvanece.
- Si la persona se va a otra pantalla o cierra sesión durante la apertura, esta se abandona y el 3D se desvanece.
- Si el libro no se pudo cargar o está vacío, no hay dónde aterrizar: el 3D solo se desvanece y se ve el mensaje.
- Sin 3D, con movimiento reducido o con la pestaña oculta, se pasa directo a la lectura sin animación.

### Queda fuera

Lo que el PLAN.md original excluye de forma expresa:

- Borradores y pantalla de curaduría: existían antes y se eliminaron por innecesarios (D-14).
- Contenido público: ni el texto ni las fotos se ven sin iniciar sesión, y nada va en archivos del repositorio.
- Pie de foto y ampliar fotos; más de una foto por página.
- Numerar las hojas de todo el libro (obligaría a descargarlo completo).
- Conexiones permanentes: no usa tiempo real.
- Modificar fotos con el archivo de correcciones.
- Historial de cambios del libro (riesgo aceptado; se mitiga con la copia previa a las correcciones).

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Preparación de Supabase | Hecha |
| 1 | Base de la aplicación y acceso | Hecha |
| 2 | Escritura directa al libro, con fechas opcionales y periodos | Hecha |
| 3 | Páginas y respaldo: lista, editar, borrar, descargar y aplicar correcciones | Hecha |
| 4 | Lectura del libro: papel, doble página, giro 3D, teclado y deslizar | Hecha |
| 4b | Fotos opcionales en marco fijo | Hecha |
| 5 | Animaciones y portada 3D | Hecha |
| 6 | Capítulos por nombre: tabla, pantalla para crearlos y hoja de capítulo en la lectura | Hecha (falta ejecutar el SQL y definir los capítulos reales) |
| 7 | Cierre: checklist de CLAUDE.md 2.11, pruebas en dos celulares y en GitHub Pages | Revisión técnica hecha; faltan las pruebas en celulares y en GitHub Pages (ver [CONTEXTO.md](../CONTEXTO.md), sección 3) |

## 5. Criterios de aceptación y cierre (checklist de CLAUDE.md 2.11)

Revisión técnica hecha con la aplicación corriendo contra una base simulada y contra el proyecto real de Supabase (solo lecturas con la clave pública). Estado registrado en el PLAN.md original (antes de la migración).

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Hay además `PLAN.md` y las carpetas `assets/icons` y `assets/img` vacías, permitido por 2.5 |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` y el aviso de la pausa de Supabase a los 7 días |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal ni controles fuera de pantalla en inicio, escribir, capítulos, páginas y lectura. Los títulos de pantalla no son controles |
| Teclado y foco visible | Cumple: con Tab el foco muestra un contorno naranja de 3 px; todos los botones, campos y la barra de página tienen regla de foco |
| Sin errores en la consola | Sin errores ni promesas rechazadas en las pruebas. El panel de pruebas no puede descargar algunas fuentes externas; en un navegador normal cargan |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2, Three.js 0.170.0, Lottie 2.0.12, Supabase 2.45.4. **Excepción aprobada por la persona dueña:** la tipografía Lora, desde Google Fonts, no está en la lista de 2.3 y se deja así solo en este proyecto. Si no carga se usa Georgia |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: sin animación 3D con movimiento reducido y el bucle se detiene al ocultar la pestaña |
| `localStorage` con prefijo y `try/catch` | Cumple: claves `book_life_...` y toda lectura y escritura dentro de `try/catch` |
| Supabase: RLS, registro cerrado, sin datos sin sesión, exportación | Cumple. Con la clave pública y sin sesión: `book_entries`, `profiles` y `drafts_archive` responden "permiso denegado"; `book_chapters` responde vacío (se cierra con el `revoke` de la sección 4 de la arquitectura); el almacenamiento no lista nada; `disable_signup` está en verdadero y no hay usuarios anónimos. La clave de `config.js` es de rol `anon`. Sin sesión no hay ningún dato en pantalla. La descarga del libro incluye capítulos |
| Secretos | No hay `service_role` ni contraseñas en el repositorio. `book_life/.env` tiene la contraseña de la base y está en `.gitignore`: no se publica, pero conviene borrarlo si ya no se usa |
| Código en inglés, comentarios en inglés, snake_case | Cumple. Los comentarios de `js/`, `index.html` y `css/` se tradujeron al inglés en la fase 6 del encargo 2 (CLAUDE.md 1.2) |
| Pruebas de la lógica en `tests/`, ejecutadas y en verde | Cumple: 246 pruebas, `PASS 246/246`, sin conexión y con un Supabase falso (fase 6 del encargo 2; informes en [docs/pruebas/](./pruebas/)) |
| `deno fmt --check` y `deno lint` sin diferencias ni advertencias en `js/` y `tests/` | Cumple (fase 6 del encargo 2) |
| Agregado al portal | Cumple: tarjeta de `book_life` en el `index.html` de la raíz |

Las pruebas que solo se pueden hacer a mano están en [CONTEXTO.md](../CONTEXTO.md), sección 3.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Supabase pausa el proyecto tras 7 días sin uso (plan gratuito) | Se documenta en el README. Reactivar desde el panel toma un minuto |
| El libro no guarda historial de cambios | Antes de aplicar correcciones se descarga una copia automática. Se recomienda descargar el libro cada cierto tiempo |
| Perder un texto por falta de red al guardar | El texto y la foto se conservan en pantalla, y el texto también en una copia local |
| El repositorio es público | Ningún texto ni foto en archivos. Todo en Supabase con RLS y almacenamiento privado |
| Fotos HEIC de iPhone en algunos navegadores | Si no se pueden leer, se avisa y se pide otra en JPG o PNG |
| Archivos de foto sin usar tras un fallo | Se borran al fallar el guardado, y al reemplazar, quitar o borrar la página |
| El 3D pesa demasiado en un equipo lento | Tope de cuadros, calidad adaptable, y el libro funciona sin 3D |
| Dependencia de un servicio externo | Descarga del libro en cualquier momento |

## 7. Registro de cambios

| Fecha | Cambio |
|---|---|
| Sin fecha en el PLAN.md | Se eliminaron los borradores y la pantalla de curaduría; los borradores pendientes se copiaron al libro y la tabla se renombró a `drafts_archive` (D-14) |
| Sin fecha en el PLAN.md | Actualización posterior al cierre: se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes aumentan en esa medida. En la pantalla de acceso, que es donde va el pie, no hay desplazamiento a 1366×768 ni a 390×844 |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-16) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-17) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-07 | Fase 6 del encargo 2 aprobada por el titular («Aprobado») para book_life. Requisito central: ninguna prueba contacta el proyecto real de Supabase; Thiago propone cómo sustituirlo dentro del stack y reorganizar código para probarlo necesita aprobación (G.1.3). Alcance: `tests/` con el ejecutor y el lanzador de la fase 2 idénticos byte a byte; pruebas de la lógica contra valores calculados aparte, con su origen anotado: fechas (formato, periodos y orden de lectura, D-07 y D-08), fotos (recorte 4:3 al centro, tope de 1200×900, una foto pequeña no se agranda, rutas), formatos de descarga v3 y de correcciones v1 con el resumen de cambios (arquitectura 5.1 y 5.2), capítulos (dos no empiezan el mismo día, los vacíos no aparecen ni se numeran, al borrar uno sus páginas pasan al anterior), «Entrada N de M», «hoja k de n» y lista de 10 en 10; pruebas de `main.js` y de las pantallas por la página real en un `iframe` contra un Supabase falso con datos inventados: sin sesión no se muestra ni se pide ningún dato, orden al guardar (primero la foto; si la página falla, la foto se borra; la foto anterior se borra solo después de guardar), texto sin enviar en `localStorage` con prefijo `book_life_` que se borra al guardar y al cerrar sesión a propósito, si falla el guardado el texto y la foto se quedan en pantalla, y límites y control negativo en los bordes. `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar y aprobada por el titular, la lista real de `tests/` y «Última actualización» al día; lecciones de las fases 4 y 5 (constantes alteradas en ±1, conexión de los módulos con la página, total que sube al registrar archivos, datos de prueba confirmados en el navegador del lanzador, licencia de cualquier fuente verificada antes de entrar en `CREDITS.md`); al lanzar a Damián se nombran los textos de documentos pendientes de aprobación y quién los escribe. Queda fuera: el proyecto real de Supabase (ni lecturas, ni escrituras, ni SQL, ni panel; ningún documento ni prueba copia su URL ni su clave, y la clave `service_role` no aparece en ningún sitio), contenido real del libro, cambiar el comportamiento (un fallo real es un hallazgo), `js/texts.js`, CSP, librerías nuevas (CLAUDE.md 2.2), el aspecto visual del 3D, Lottie y el giro de las hojas (solo se comprueba que la página carga sin errores) y las pruebas a mano del titular (sección 3 de `CONTEXTO.md`). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; ninguna petición sale hacia Supabase ni hacia otra dirección externa durante las pruebas, comprobado con la red externa bloqueada; sin sesión la página no muestra ni pide ningún dato; alterar una regla clave, también en ±1, hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; paquete minificado idéntico tras formatear y traducir; ningún dato real, URL ni clave en `tests/` ni en los documentos nuevos; informes en `docs/pruebas/`; documentos sin contradicciones, comprobado por Violeta al cierre |
| 2026-12-07 | Propuesta técnica de Thiago para la fase 6 del encargo 2 aprobada por el titular («Aprobado»): opción A, cliente de Supabase falso en `tests/` (`fake_supabase.js`) al que un mapa de importación redirige la dirección exacta del CDN, y la página real (`index.html` leída y modificada solo en memoria con el mapa, un `<base>` y el muro de red) abierta en un `iframe` con `srcdoc`; `index.html`, `js/` y `css/` no cambian para probar y no se reorganiza código (no aplica G.1.3). Con las recomendaciones: 1a, en `peek_book_animation` (`js/animations.js`) se quita `async` y se devuelve una promesa explícita, para que `deno lint` quede sin avisos (`require-await`); 2a, política de seguridad de contenido solo en el documento de prueba, como herramienta para bloquear y registrar la red externa en cada corrida (la CSP del producto sigue fuera); 3a, el campo `scope` de la descarga se añade al ejemplo de la arquitectura 5.1 en el paso de documentos; 4a, lo que vive en la base (disparador de `sort_date`, restricción única de capítulos, `book_chapter_list()`, RLS y políticas del almacenamiento) no queda probado y se deja escrito en «lo que esta vía no cubre»; 5a, el prototipo temporal de Thiago, fuera del repositorio, se conserva hasta que Damián termine y después se borra. Thiago escribe la sección 10 de `docs/03-arquitectura.md` con un texto que se presenta antes al titular |
| 2026-12-07 | El titular aprueba («Aprobado») el texto exacto de Thiago para `docs/03-arquitectura.md` en la fase 6 del encargo 2: «Última actualización», la nota de la línea 5 sobre la sección 10 nueva, el campo `scope` en el ejemplo de 5.1 y la frase que explica sus dos valores, `CREDITS.md` y `tests/` en el árbol de la sección 9, y la sección 10 nueva (calidad: pruebas, formato y análisis, apartados 10.1 a 10.14). Con los tres añadidos de Thiago (la línea de `CREDITS.md`, la frase sobre `scope` y la tabla de sustituciones de 10.8). La escribe Thiago ahora, antes de lanzar a Damián, y se pone al día al cierre de la fase |
| 2026-12-07 | El titular amplía la fase 6 del encargo 2 («Aprobado, opción 1»): Damián corrige en esta fase dos fallos reales del código, como excepción a «cambiar el comportamiento» de «Queda fuera». E-001 (informe de Violeta del 2026-12-07): al cerrar sesión desde una hoja de capítulo, `reset_book()` de `js/book.js` deja el nombre del capítulo en `#page_indicator` y en `aria-valuetext` de `#page_slider`. Reintentar (informe de Damián): en `js/chapters.js` el botón pasa el evento del clic como aviso y el texto sale con «[object PointerEvent]». Violeta lo vuelve a probar en la vuelta 1 |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») guardar en el proyecto las 23 pruebas que escribió Violeta en la fase 6 del encargo 2 (`tests/accessible_names.test.js`, `tests/dates_extra.test.js`, `tests/hostile_text.test.js`, `tests/signout_cleanup.test.js` y su registro en `tests/index.html`), tal como están; Damián les hace el commit. La prueba de E-001 de Damián en `tests/session.test.js` se conserva |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») dar por cumplido el criterio 7 de la fase 6 del encargo 2 en la parte de la traducción con la comprobación sin minificar y sin comentarios: el paquete minificado cambia porque 3 comentarios `//` de `js/animations.js` están dentro de plantillas de texto GLSL (medido por Violeta); la sección 10.11 de la arquitectura se cambia para los cambios que solo tocan comentarios, con un texto exacto que se presenta antes al titular |
| 2026-12-07 | El titular decide («Aprobado, opción 1») que el aviso «Y 1 problemas más.» de `js/pages.js` (línea 770, no concuerda en singular cuando falta un solo error) queda como hallazgo para una fase futura, junto con el paso de los textos a `js/texts.js`; no se corrige en la fase 6 del encargo 2 |
| 2026-12-07 | El titular aprueba («Aprobado») los textos exactos de documentos del cierre de la fase 6 del encargo 2: `CONTEXTO.md` (último paso, lo que las pruebas no cubren, mapa con `docs/pruebas/`, pruebas y Deno), el plan (comentarios en inglés, pruebas y Deno en el checklist) y la arquitectura (lista real de `tests/`, cifra de formato, fila de `matchMedia` en 10.8, comparación sin minificar en 10.11, zona horaria y lo comprobado en 10.14) |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») dos textos exactos más para `docs/03-arquitectura.md` en el cierre de la fase 6 del encargo 2, propuestos por Thiago al escribir: en 10.1, que el número de pruebas no se escribe en esa sección y que la cifra del cierre está en 10.14; en 10.8, que `matchMedia` se sustituye antes de que la página arranque. La tabla de 10.7 no se amplía con los archivos de Violeta |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») dos textos más del cierre de la fase 6 del encargo 2, por las observaciones O-2 y O-3 del cierre documental de Violeta: en la sección 3 de `CONTEXTO.md`, el hallazgo del aviso «Y 1 problemas más.» para una fase futura (lo escribe Antonella); en 10.13 de la arquitectura, los commits añadidos al probar la fase (lo escribe Thiago) |
| 2026-12-07 | El titular aprueba («Aprobado») el cierre de la fase 6 del encargo 2 para book_life, con el informe de cierre (plantilla 20.6): 246 pruebas en verde, los 10 criterios con evidencia en los informes de `docs/pruebas/`, E-001 y Reintentar corregidos, el aviso en singular para una fase futura y dos huecos sin prueba anotados en la arquitectura 10.14. La fase 7 del encargo (warehouse_dashboard) se aprueba aparte |
| 2026-12-21 | Encargo de textos legales de todo el repositorio: el titular aprueba el plan («Sí, apruébalo»), con la vía completa para este proyecto («Opción 1»). Las fases 1 y 2 del encargo no cambian este proyecto; sus textos legales son la fase 3, con su propia entrevista y su propio plan, que el titular aprueba aparte. El plan, tal como se aprobó, está en el plan de cada una de las 14 webs de la vía ligera (sección 4, «Encargo de textos legales (2026-12-21)»). Desde el 2026-12-21, `CLAUDE.md` (2.5, 2.11 y 2.18) pide `terms.html` y `privacy.html`; este proyecto no los tiene, y queda pendiente hasta la fase 3 |
