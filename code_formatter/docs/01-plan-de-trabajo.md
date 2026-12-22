# Plan de trabajo — Formateador de código

Última actualización: 2026-12-21
Estado: fases 1 a 5 hechas, según el `PLAN.md` original. Documentación migrada el 2026-12-04 (D-16).

Fuente: `PLAN.md` original (commit 227b178, 2026-10-10), con su redacción. Las decisiones están en `02-decisiones-tecnicas.md` y el detalle técnico en `03-arquitectura.md`.

El `PLAN.md` decía: «Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.»

## 1. Visión

Una página para pegar código y dejarlo ordenado: **CSS**, **HTML** y **SQL** con sangría y saltos de línea en su sitio, o comprimidos en una sola línea; y cualquier otro texto limpio de espacios sobrantes. Pensada para quien copia un estilo de una herramienta, una consulta de un registro o un trozo de HTML de una respuesta y necesita leerlo o pegarlo limpio, desde el computador o el celular. Es el hermano del Formateador de JSON: misma pantalla, misma forma de trabajar.

Funciona así:

1. **Pegar el código** en el cuadro de entrada. La página detecta si es CSS, HTML o SQL; si se equivoca, se elige el lenguaje en la lista.
2. **Ver el resultado al instante**, formateado o minificado según el modo, con la sangría que se prefiera. Si algo no cuadra (una llave sin cerrar, un texto sin cerrar), un aviso lo dice con su línea, pero el resultado se muestra igual.
3. **Copiar o descargar** el resultado.

**No usa servidor ni cuentas.** Nada de lo que se pega sale del navegador. Lo único que se recuerda en el equipo son las opciones y el último texto (si no es muy grande).

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. Las metas medidas al cierre (exactitud, velocidad, contraste y límites) están en la sección 6.

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla, con la misma disposición que `json_formatter`.

**Entrada**
- **Cuadro de texto** grande ("Pega aquí tu código"), monoespaciado, que crece con el contenido hasta un máximo y luego se desplaza. Botón **Limpiar**.
- Debajo, el **estado en vivo**: "Listo · CSS" en verde, o un aviso en el color de atención ("Aviso: hay una llave sin cerrar desde la línea 14") con el botón **Ir a la línea**, que pone el cursor al inicio de esa línea. Con el cuadro vacío no se muestra nada.

**Opciones**
- **Lenguaje:** lista con Detectar (por defecto), CSS, HTML, SQL y Texto. En Detectar, la lista muestra entre paréntesis lo que se detectó: "Detectar (CSS)".
- **Modo:** Formateado / Minificado (botones con `role="tab"`). En Texto, Minificado queda desactivado.
- **Sangría:** lista con 2 espacios, 4 espacios y tabulación. Desactivada en Minificado.
- **Palabras clave en mayúscula:** casilla, marcada por defecto. Solo se ve con SQL.

**Resultado**
- Cuadro de solo lectura, monoespaciado. Si la entrada está vacía, muestra un texto atenuado ("Aquí aparece el resultado").
- Botones **Copiar** y **Descargar**, desactivados cuando no hay resultado.
- **Estadísticas** en una línea: "CSS · Entrada 1,2 KB · Salida 1,6 KB · 48 líneas".

**Comportamiento común**
- Lo que se recuerda va en `localStorage` con la clave `code_formatter_last`, en `try/catch`: lenguaje elegido, modo, sangría, mayúsculas en SQL y el texto de entrada si pesa 200 KB o menos. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre Limpiar, entrada, estado, opciones, resultado y botones; en el modo, las flechas, Inicio y Fin cambian entre Formateado y Minificado. Dentro del cuadro de entrada Tab sigue siendo la tecla para moverse. Foco siempre visible.
- Copiar y Descargar: el botón dice "Copiado" dos segundos; se avisa a lectores de pantalla.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los números

- Tamaños con una cifra decimal y coma ("1,2 KB"); bytes enteros ("850 B").
- Líneas con punto de miles si pasan de 999 ("1.250 líneas").
- Las líneas de los avisos se cuentan desde 1, como en los editores.

### 3.3 Queda fuera

- **No formatea JavaScript, Python ni otros lenguajes de programación.** Formatearlos bien exige entender su gramática completa (cadenas, plantillas, expresiones regulares, comentarios, inserción de puntos y coma); hacerlo "a ojo" por las llaves rompe código real, y las librerías que lo hacen bien (Prettier, Black) están fuera del stack de CLAUDE.md 2.2. Si más adelante se quiere JavaScript, será un proyecto aparte con un analizador propio, como se hizo con el JSON.
- **No es un validador.** Los avisos ayudan a encontrar un error evidente, pero un CSS o un HTML "aceptados" no son necesariamente correctos.
- **No formatea JSON:** para eso está `json_formatter`.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Renombrar la carpeta a `code_formatter`, estructura de carpetas (con el favicon y el pie de copyright), `index.html` estático con entrada, opciones, resultado y estado de ejemplo, `css/styles.css` responsive y README | Hecha |
| 2 | Limpieza común, detección de lenguaje y formateador de CSS (`js/formatters.js`) con su prueba de valores conocidos, y la pantalla en vivo (`js/main.js`): entrada, lenguaje, modo, sangría, resultado y avisos con "Ir a la línea". Se adelantaron de la fase 4 el tope de 2 MB y el límite de 20.000 líneas mostradas | Hecha |
| 3 | Formateadores de HTML y SQL con sus pruebas, la casilla de mayúsculas (solo visible con SQL) y los dos lenguajes de vuelta en la lista | Hecha |
| 4 | Estadísticas, Copiar, Descargar (con la extensión del lenguaje), Limpiar, valores recordados y animación 3D de fondo (`js/animations.js`); con Copiar y Descargar, el aviso del resultado demasiado largo pasa a decir que se puede copiar o descargar completo | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12, prueba en celular y en GitHub Pages | Hecha |

El `PLAN.md` original no registra la fecha de cierre de cada fase ni el texto de la aprobación de la persona dueña.

### Encargo de textos legales (2026-12-21)

Plan aprobado por el titular el 2026-12-21 («Sí, apruébalo»). Vía de este proyecto: ligera («Opción 1»). Estado: fase 1 en curso; fase 2 pendiente de la fase 1 y de su propuesta técnica. El texto del plan, tal como se aprobó:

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

Sin registro en el PLAN.md original de criterios de aceptación por fase. El cierre se comprobó contra el checklist de CLAUDE.md 2.11 (sección 6) y contra los valores de comprobación de `03-arquitectura.md`, 4.6.

## 6. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, servida desde el portal en una subcarpeta (`/code_formatter/`), como quedará en GitHub Pages.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple: `index.html`, `README.md`, `css/styles.css`, `js/main.js`, `js/animations.js` y `assets/icons/favicon.ico`. Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). Además de `main.js` y `animations.js` lleva `js/formatters.js` (detección y los cuatro formateadores), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px, ni vacío, ni con resultado, ni con aviso. En 1366×768 y 1920×950 la página entera cabe sin desplazarse vertical (ver la tabla de abajo) |
| Teclado y foco visible | Cumple: Tab recorre el enlace de salto, Limpiar, entrada, "Ir a la línea" (si hay aviso), modo, lenguaje, sangría, mayúsculas (con SQL), resultado, Copiar y Descargar (los desactivados se saltan); las flechas, Inicio y Fin cambian de modo saltándose Minificado cuando está desactivado; Espacio marca la casilla. Todos los controles tienen contorno cian de 3 px y nombre accesible, sin ids repetidos ni referencias rotas; el modo usa `role="tablist"`, `tab` y `tabpanel`, y el estado y los avisos de copiar, descargar y limpiar se anuncian con `role="status"` |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado y con datos guardados dañados (se descarta cada campo malo por separado) |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/code_formatter/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0 (con importmap). No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el formateador |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple por construcción: `animations.js` es el mismo de `json_formatter` con otros símbolos y color (quieto con movimiento reducido, bucle cancelado con la pestaña oculta, 30 cuadros por segundo como máximo, `pixelRatio` máximo 2). En el navegador de pruebas la ventana está oculta, así que el dibujo en sí no se pudo mirar: solo se comprobó que la escena se crea, el lienzo toma el tamaño de la ventana y el contexto no se pierde |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `code_formatter_last`, con lectura y escritura dentro de `try/catch`. El texto solo se guarda si pesa 200 KB o menos (comprobado con 351 KB: no se guarda) y Limpiar lo borra |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin constantes, funciones ni importaciones sin uso (se dejó de exportar `clean_text`, que solo usa `formatters.js`). Los tres módulos pasan `node --check` |
| Favicon y copyright (2.16) | Cumple: `assets/icons/favicon.ico` enlazado en el `<head>` (responde 200 servido desde la subcarpeta) y pie `© 2026 Andres Felipe Olaya - Dev Layer` al final de la tarjeta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz (abre `./code_formatter/`), fila nueva en la tabla 2.12 de CLAUDE.md y carpeta en el árbol de 2.4 (que también recibió `json_formatter`, que faltaba) |
| Una persona sin contexto lo entiende | Una sola pantalla con un cuadro para pegar y otro con el resultado, que aparece solo; el estado dice "Listo · CSS" o el aviso con su línea y un botón que lleva hasta ella; los botones desactivados dejan claro cuándo hay algo que copiar; un texto arriba explica que nada sale del navegador |

Nota de la migración (2026-12-04): la fila «Estructura como en 2.5» es el registro del cierre tal como se escribió; hoy el proyecto ya no tiene `PLAN.md` sino `CONTEXTO.md` y `docs/` (D-16).

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con la entrada vacía, con un CSS corto y con un aviso (llave sin cerrar). En pantallas anchas la página tampoco se desplaza con un resultado largo: el cuadro llega a su máximo y el contenido se mueve dentro de él.

| Pantalla | Vacío | CSS corto | Con aviso |
|---|---|---|---|
| 320×640 | 450 | 492 | 566 |
| 360×740 | 466 | 393 | 466 |
| 768×1024 | 148 | 98 | 148 |
| 1366×768 | 0 | 0 | 0 |
| 1920×950 | 0 | 0 | 0 |

Con SQL, la casilla de mayúsculas suma una fila de opciones en pantallas anchas. Los cuadros ceden ese alto y en 1366×768, 1440×900 y 1920×950 la página sigue cabiendo; en pantallas más bajas hay un desplazamiento pequeño (6 px en 1280×720 y 22 px en 1100×700).

Además:
- **Exactitud:** los formateadores pasan los valores de comprobación de 4.6 (`03-arquitectura.md`) y unas 190 comprobaciones más (134 de CSS y Texto, 60 de HTML y SQL, y 40 muestras de uso real que se formatean y minifican dos veces sin cambiar). Formatear lo ya formateado no cambia nada en ningún lenguaje, y quitando los espacios el SQL sin comentarios sale igual que entró.
- **Velocidad:** 3,8 MB de CSS se formatean en 0,45 s, 1,5 MB de HTML en 0,3 s y 2,3 MB de SQL en 1,3 s. Un HTML o SQL con miles de niveles anidados se devuelve sin cambios con un aviso, en vez de fallar.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre la pestaña, da 6,3). El foco, los bordes de los controles y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Límites:** 2 MB de entrada (por encima, un aviso y Copiar y Descargar desactivados) y 20.000 líneas mostradas; por encima, un aviso, con Copiar y Descargar entregando el resultado completo.
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Nada de lo que se pega sale del navegador.

### Pruebas que solo se pueden hacer a mano

1. En **uno o dos celulares** (uno con iPhone si es posible): pegar CSS, HTML y SQL desde el menú del teléfono, mirar que el teclado no tape los cuadros, usar **Ir a la línea**, cambiar de modo y tocar **Copiar** y pegar en otra aplicación. Mirar que el fondo se vea fluido.
2. **Copiar y descargar de verdad:** comprobar que **Copiar** deja el resultado en el portapapeles (en el navegador de pruebas el portapapeles no se pudo usar y entró el aviso "Copia a mano") y que **Descargar** guarda `resultado.css`, `.html`, `.sql` o `.txt` donde esperas.
3. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/code_formatter/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https). Si se ve una versión vieja, recargar con Ctrl y F5.
4. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto, y mirar el fondo a simple vista en un monitor (símbolos ámbar tenues detrás de la tarjeta, sin tapar el texto).
5. **Comparar con código real tuyo:** pegar una hoja de estilos, una página y una consulta que uses, formatearlas y compararlas con otra herramienta; el contenido debe ser idéntico salvo los espacios (y las mayúsculas de las palabras clave de SQL).
6. Probar con un archivo de más de 1 MB en el celular: debe responder en pocos segundos o avisar que el resultado es demasiado largo para mostrarlo.

El `PLAN.md` original no registra el resultado de estas seis pruebas.

## 7. Riesgos

| Riesgo | Manejo |
|---|---|
| El formateador cambia el contenido (una cadena, un atributo, un comentario) | Tokenizadores que tratan cadenas y comentarios como bloques intocables, y pruebas de ida y vuelta: minificar lo formateado devuelve el original compacto |
| HTML con etiquetas que el formateador no conoce (componentes, SVG interno) | Las desconocidas se tratan como de bloque si están solas en su línea en la entrada y como de línea si están junto a texto; los atributos nunca se tocan |
| SQL de un dialecto con palabras clave que no están en la lista | Solo cambia la caja de las que conoce; las demás salen como entraron. Se pueden agregar a la lista en un solo lugar |
| Alguien espera que se formatee JavaScript | La lista de lenguajes no lo ofrece, y el texto de la página lo dice; con Detectar cae en Texto, que solo limpia espacios |
| Un texto muy grande congela el celular | Tope de 2 MB, espera de 150 ms al escribir, y tokenizadores de una sola pasada |
| El portapapeles no funciona (http sin https) | Se selecciona el resultado y se avisa para copiar a mano. En GitHub Pages hay https |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

## 8. Registro de cambios

| Fecha | Cambio | Aprobado |
|---|---|---|
| 2026-10-10 | Proyecto y `PLAN.md` en el repositorio (commit 227b178) | Sin registro en el PLAN.md original |
| 2026-12-04 | Documentación migrada desde `PLAN.md` por encargo del titular (ver D-16) | 2026-12-04, D-16 |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-17) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-06 | Fase 5 del encargo 2 aprobada por el titular («Aprobado») para code_formatter, generator_barcodes_qr, json_formatter y text_diff: `tests/` con el ejecutor y el lanzador de la fase 2 idénticos byte a byte; pruebas de los módulos de lógica contra los valores de comprobación ya documentados (code_formatter y generator_barcodes_qr, arquitectura 4.6; json_formatter, valores de la fase 2 del plan; text_diff, arquitectura 4.7) y de `main.js` por la página real en un `iframe` (método de las fases 3 y 4), con `localStorage`, límites y control negativo en los bordes. Además: en generator_barcodes_qr, que nunca se guardan la clave del Wi-Fi, los datos del contacto ni el número de WhatsApp, y el QR contra el ejemplo público de referencia y las tablas (versiones 1, 7, 10, 27 y 40); en code_formatter, cadenas, comentarios, atributos y contenido de `pre`, `script` y `style` intactos, y formatear dos veces no cambia nada; en json_formatter, números grandes, orden de claves y escapes conservados, y errores con línea y columna; en text_diff, texto mostrado tal cual y formato `diff` unificado. `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar, la lista real de `tests/` y «Última actualización» al día; lecciones de la fase 4 (constantes alteradas en ±1, conexión de los módulos con la página, total que sube al registrar archivos). Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP, la lectura con celular real (del titular) y librerías nuevas (Thiago propone cómo comprobar el QR dentro del stack, CLAUDE.md 2.2); un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave, también en ±1, hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; paquete minificado idéntico tras formatear y traducir; privacidad del generador probada; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba la propuesta técnica de Thiago con sus recomendaciones en las cinco dudas («Aprobado»): (1a) `// deno-fmt-ignore` sobre `ECC_CODEWORDS_PER_BLOCK`, `BLOCK_COUNTS` y `CODE128_PATTERNS` de generator_barcodes_qr; (2a) el parámetro sin usar de `qr_encoder.js` (línea 414) pasa a llamarse `_x`, en el commit de `globalThis`; (3a) la prueba fija que el último contenido del generador se guarda con 2.048 caracteres o menos, como hace hoy el código, y la diferencia con «2 KB» de D-03 queda como H-gen-1 para una fase futura; (4a) `CREDITS.md` del generador añade el tutorial de Thonky como referencia de los valores de prueba; (5a) la cabecera `@@ -1,1 +1,1 @@` de text_diff queda como observación. El QR se comprueba con valores fijos y un lector propio en `tests/` (opción B). Tareas de la implementación, que la propuesta dejó sin verificar: las pruebas completas, los casos grandes de text_diff y sus tiempos (límite de un segundo, mejor de tres corridas; si falla, es un hallazgo), el PNG módulo por módulo, los topes con su ±1, la traducción de comentarios y el control negativo de la comparación de paquetes. Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba el texto exacto de Thiago para la sección de calidad de las cuatro arquitecturas (`docs/03-arquitectura.md`), con sus recomendaciones en las cuatro dudas («Apruebo»): (1a) el control negativo nombra las reglas que se rompen; (2a) la ruta de Deno se añade a la sección 6 de `CONTEXTO.md` en el commit de documentos de la fase; (3a) la consecuencia de D-16 de code_formatter, que dice que los comentarios citan «PLAN» cuando ya citan `03-arquitectura.md`, se anota como desfase para el cierre; (4a) la cabecera `@@ -1,1 +1,1 @@` queda como está escrita. Thiago escribe ese texto antes de que empiece Damián |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba los textos de cierre de los documentos («Aprobado»): en las cuatro arquitecturas, una nota bajo «Falta comprobar al implementar» que remite a los informes de Violeta y deja la desconexión física de la red para el titular; en la del generador, además, la frase de `CREDITS.md` (ZXing, y Thonky quitado por su licencia CC BY-NC 4.0) y la cifra real del lector de QR (612 líneas). Thonky sigue nombrado solo como origen del ejemplo `HELLO WORLD` (sección 4.6 y cabecera de `tests/qr_encoder.test.js`). Ratifica los textos que Damián escribió: la frase de pruebas y Deno en la sección 6 de los cuatro `CONTEXTO.md`, la línea de brechas de json_formatter, la frase de la lista real de `tests/` en las cuatro arquitecturas y la nota del desfase de D-16 en el `CONTEXTO.md` de code_formatter |
| 2026-12-06 | Fase 5 del encargo 2 cerrada por el titular («Aprobado»): 426 pruebas en verde en los cuatro proyectos (json_formatter 65, code_formatter 113, text_diff 82, generator_barcodes_qr 166), una sola vuelta de corrección (H-01 a H-03 de Violeta, pruebas nuevas) y cada criterio de aceptación con evidencia en los informes de `docs/pruebas/` del 2026-12-06 (fase 5, vuelta 1 y cierre documental). Para una fase futura (se decide al plantearla): H-05, el desplazamiento de «Ir al error» de json_formatter y code_formatter no se ejecuta en ninguna prueba; H-07, el lanzador termina con «tiempo agotado» y sin el nombre de la prueba cuando una prueba se queda esperando, y un archivo de prueba sin registrar no se ejecuta sin aviso; el comentario de la primera línea de `code_formatter/css/styles.css` dice «JSON válido», resto de json_formatter; los sobrevivientes del control negativo aceptados como equivalentes o declarados en la arquitectura; H-gen-1 sigue abierto en el generador. Pendiente del titular, con equipo real: celular real, GPU real con el 3D, lector de pantalla y la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar), y la nota del 2026-12-06 se marca «REEMPLAZADO (2026-12-19)», como pide `GUIA_PROYECTOS.md` (F.1.5). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator»), autoriza marcar la nota («Sí, autorízalo») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | El titular encarga el control negativo de cada tope de 9.4, hecho después del cierre en copias («Opción 2»): las 14 alteraciones de los 4 topes hacen caer la suite (`docs/pruebas/2026-12-19-control-negativo-topes.md`). Autoriza preparar el texto para pasarlo a «Comprobado» en la arquitectura («Sí, autorízalo») y lo aprueba («Aprobado») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
