# Plan de trabajo — Generador de códigos QR y de barras

Última actualización: 2026-12-21
Estado: fases 1 a 4 hechas; fase 5 «Hecha, con pruebas a mano pendientes», según el `PLAN.md` original. Documentación migrada el 2026-12-04 (D-12).

Fuente: `PLAN.md` original (commit f602aa5, 2026-10-10), con su redacción. Las decisiones están en `02-decisiones-tecnicas.md` y el detalle técnico en `03-arquitectura.md`.

El `PLAN.md` decía: «Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.»

## 1. Visión

Una página para crear un código QR o un código de barras en segundos y llevárselo como imagen: se escribe el texto, el enlace o el número, el código aparece al instante y se descarga en SVG o PNG, se copia o se imprime. Pensada para quien pone el menú de su negocio en un QR, comparte la clave del Wi‑Fi de la casa o la oficina, deja su contacto en una tarjeta, etiqueta productos o cajas con un código de barras, o necesita una hoja con varios códigos para pegar en el inventario, desde el computador o el celular.

Funciona así:

1. **Elegir qué crear** en una de dos pestañas: **QR** o **Código de barras**.
2. **Escribir el contenido.** El código se dibuja solo mientras se escribe, grande y nítido, con un aviso claro si algo no sirve ("un EAN‑13 lleva 12 o 13 dígitos").
3. **Descargar** en SVG o PNG, **Copiar** la imagen o **Imprimir**. Con varios contenidos a la vez, una hoja lista para imprimir con un código por etiqueta.

**No usa servidor ni cuentas.** Nada sale del navegador: el QR se calcula en el equipo, no se envía a ningún servicio para generarlo. Lo único que se recuerda en el equipo son las opciones y el último contenido corto.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. Lo comprobado al cierre está en la sección 6.

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla.

#### 3.1.1 Pestañas
Dos botones con `role="tab"`: **QR** y **Código de barras**. Cada una muestra sus campos y comparte el recuadro de resultado y los botones de abajo.

#### 3.1.2 Pestaña QR
- Selector **Tipo de contenido** (botones de radio con aspecto de fichas): Texto o enlace, Wi‑Fi, Contacto, WhatsApp.
- **Texto o enlace:** un cuadro de texto de varias líneas ("Escribe un texto o pega un enlace"), con contador "34 caracteres · versión 3‑M" debajo.
- **Wi‑Fi:** Nombre de la red, Clave (con botón para verla), Seguridad (WPA/WPA2 por defecto, WEP, Sin clave) y casilla Red oculta.
- **Contacto:** Nombre, Apellido, Teléfono, Correo, Empresa, Cargo, Sitio web. Solo el nombre es obligatorio.
- **WhatsApp:** Número con indicativo (57 por defecto, Colombia) y Mensaje opcional.
- Opciones: **Corrección de errores** (L 7 %, M 15 %, Q 25 %, H 30 %) y **Tamaño** de la imagen.

#### 3.1.3 Pestaña Código de barras
- Selector **Tipo**: Code 128, EAN‑13, EAN‑8, UPC‑A, Code 39, ITF‑14.
- Un campo de texto con una pista según el tipo ("12 o 13 dígitos", "letras mayúsculas, números y - . $ / + % espacio").
- Opciones: casilla **Mostrar el texto debajo**, **Alto** de las barras (corto, normal, alto) y **Tamaño**.
- Debajo del campo, en gris, el valor que se va a codificar con el dígito de control ya calculado ("770200400350**8**").

#### 3.1.4 Resultado
- Un recuadro blanco con el código en SVG, centrado, de hasta 320 px de lado en escritorio y el ancho de la tarjeta en celular. Antes de escribir algo muestra un QR de ejemplo atenuado con el texto "Escribe algo para generar tu código".
- Debajo, una línea pequeña con qué se generó ("QR · 34 bytes · versión 3 · corrección M" o "EAN‑13 · 7702004003508").
- Botones: **Descargar SVG**, **Descargar PNG**, **Copiar** e **Imprimir**.

#### 3.1.5 Varios a la vez
- Un `<details>` plegado, "Varios a la vez", con un cuadro de texto (un contenido por línea), el contador "12 códigos (1 con error)" y el botón **Imprimir hoja**. La rejilla se dibuja debajo, con el texto de cada uno y las líneas malas marcadas con su motivo.

#### 3.1.6 Comportamiento común
- Lo que se recuerda va en `localStorage` con la clave `generator_barcodes_qr_last`, en `try/catch`: pestaña activa, tipo de contenido, tipo de barras, opciones y el último contenido de Texto o enlace y de barras si pesa 2 KB o menos. **La clave del Wi‑Fi y los datos de contacto no se guardan**, porque son datos sensibles y la página no debe dejarlos en un equipo compartido. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre pestañas, fichas de tipo, campos, opciones, botones y el bloque de varios; en las pestañas y en las fichas, las flechas, Inicio y Fin cambian de opción; Escape cierra la vista previa del campo de clave. Foco siempre visible.
- Cada código generado se anuncia a lectores de pantalla una vez ("Código listo: QR de 34 bytes"), y el SVG lleva `role="img"` con un `aria-label` que describe el contenido sin repetirlo si es una clave.
- Los avisos (dígito de control equivocado, carácter no permitido, texto que no cabe) salen debajo del campo en el color de atención y dejan el último código válido en pantalla, atenuado.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los textos y números

- El texto legible de los códigos de barras sale tal cual, sin puntos de miles ni espacios, para que sea el mismo que el codificado.
- El contador de bytes y de códigos lleva punto de miles si pasa de 999 ("2.953 bytes").
- El campo de barras usa `inputmode="numeric"` cuando el tipo solo acepta dígitos, para que el celular muestre el teclado de números; con Code 128 y Code 39, el teclado normal.
- El nombre del archivo descargado usa solo letras, números y guion bajo del contenido, hasta 30 caracteres: `qr_menu_del_dia.svg`, `barcode_ean13_7702004003508.png`.

### 3.3 Queda fuera

- **No lee códigos.** No usa la cámara ni decodifica imágenes. Solo genera.
- **No acorta enlaces ni cuenta escaneos.** Un QR de esta página es el texto tal cual; no hay un servicio en medio que pueda caerse o cobrar después.
- **No pone logos ni colores dentro del QR.** Los códigos salen en negro sobre blanco, que es lo que cualquier lector lee a la primera. Un QR con dibujos encima se lee peor y no aporta nada a quien escanea.
- **No asigna códigos de barras comerciales.** Un EAN‑13 o UPC‑A para vender en una cadena lo asigna GS1 (en Colombia, GS1 Colombia); esta página solo dibuja el número que ya se tiene o uno interno para uso propio.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas (con el favicon y el pie de copyright), `index.html` estático con las dos pestañas, sus campos y opciones, un resultado de ejemplo y el bloque Varios a la vez, `css/styles.css` responsive (con la hoja de impresión) y README | Hecha |
| 2 | `js/qr_encoder.js` completo (modos, versiones, Reed‑Solomon, máscaras, formato y versión) con su prueba de valores conocidos; `js/code_renderer.js` con el SVG; `js/main.js` con la pestaña QR de Texto o enlace en vivo, el contador y Descargar SVG | Hecha |
| 3 | `js/barcode_encoder.js` (Code 128, EAN‑13, EAN‑8, UPC‑A, Code 39, ITF‑14) con su prueba; pestaña Código de barras en vivo con dígito de control, avisos y texto legible; Descargar PNG, Copiar e Imprimir | Hecha |
| 4 | Tipos Wi‑Fi, Contacto y WhatsApp; Varios a la vez con la hoja de impresión; valores recordados; animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12 y carpeta en 2.4. Las lecturas con celular, la impresión en papel y la prueba en GitHub Pages quedan para la persona dueña (sección 11 del `PLAN.md` original, hoy sección 6 de este documento) | Hecha, con pruebas a mano pendientes |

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

Revisión técnica hecha con la aplicación corriendo, servida desde el portal en una subcarpeta (`/generator_barcodes_qr/`), como quedará en GitHub Pages.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple: `index.html`, `README.md`, `css/styles.css`, `js/main.js`, `js/animations.js` y `assets/icons/favicon.ico` (copia idéntica a la original de la raíz). Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). Además lleva tres módulos de lógica pura (`qr_encoder.js`, `barcode_encoder.js` y `code_renderer.js`), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal a 320, 360, 768 y 1280 px de ancho, con los cuatro tipos de QR, con un nombre de red de 90 letras seguidas, con un sitio web de 120 caracteres, con Code 128 de 80 caracteres, con ITF-14 y con el lote abierto. Ningún campo, botón ni resumen mide menos de 44 px de alto a 320 px. Desde 760 px los campos van a la izquierda y el código a la derecha; por debajo de 760 px el código va arriba y se queda a la vista mientras se baja a los campos |
| Teclado y foco visible | Cumple: con pulsaciones reales, las flechas, Inicio y Fin cambian de pestaña y de ficha de tipo de contenido (en las fichas, Inicio y Fin están hechos a mano; las flechas son las nativas de un grupo de radios); Escape en el campo de la clave del Wi-Fi la vuelve a ocultar. Todos los controles tienen contorno ámbar de 3 px y nombre accesible; sin ids repetidos ni referencias ARIA rotas (comprobado por script). Las pestañas usan `role="tablist"`, `tab` y `tabpanel`; el aviso usa `role="alert"`; el código listo, las descargas y el copiar se anuncian con `role="status"` (el código listo, pasado un instante sin escribir y no con cada letra) |
| Sin errores en la consola | Cumple: limpia al cargar y al recorrer los cuatro tipos de QR, los seis tipos de barras, el aviso de "no cabe" y su botón de bajar la corrección, el lote con líneas malas, las descargas y la impresión; y con datos guardados dañados (tipos equivocados, valores que no existen en las listas), donde se descarta cada campo malo por separado. Con Three.js caído o el almacenamiento bloqueado queda cubierto por construcción (`import()` dentro de `try/catch` y lecturas y escrituras de `localStorage` en `try/catch`), pero no se simuló |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/generator_barcodes_qr/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0 (con importmap). No se carga Lottie ni Supabase porque no se usan. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple por construcción: mismo esquema de `animations.js` de las otras herramientas (quieto con movimiento reducido, bucle cancelado con la pestaña oculta, 30 cuadros por segundo como máximo, `pixelRatio` máximo 2, redibujo al cambiar de tamaño, pérdida del contexto gráfico tratada), y transiciones apagadas con movimiento reducido en la hoja de estilos. Se comprobó que la escena se crea, el lienzo toma el tamaño de la ventana, el contexto sigue vivo y los cubos se ven; no se pudo activar "reducir movimiento" en el navegador de pruebas |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `generator_barcodes_qr_last`, con lectura y escritura dentro de `try/catch`. Se comprobó que **no aparecen** en lo guardado la clave ni el nombre de la red Wi-Fi, ni el nombre, el correo y el teléfono de un contacto, ni el número de WhatsApp; el texto libre, el contenido de barras y las opciones sí, y vuelven al recargar |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, `TODO`, `eval` ni `innerHTML` (el SVG entra con `DOMParser` e `importNode` y todo texto con `textContent`). `Math.random` solo aparece en los valores de adorno de los cubos y está dicho en un comentario. Sin constantes, funciones ni ids sin uso (revisado por script). Las dos clases de error (`QrError` y `BarcodeError`) siguen la convención de `JsonSyntaxError` de `json_formatter` |
| Favicon y copyright (2.16) | Cumple: `assets/icons/favicon.ico` enlazado en el `<head>` justo después de la descripción, y pie `© 2026 Andres Felipe Olaya - Dev Layer` al final de la tarjeta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz (abre `./generator_barcodes_qr/` y responde 200), fila nueva en la tabla 2.12 de CLAUDE.md y carpeta en el árbol de 2.4 |
| Una persona sin contexto lo entiende | Dos pestañas con nombres claros, un código de ejemplo atenuado con "Escribe algo para generar tu código", cada tipo de contenido con sus propios campos, avisos en palabras ("El dígito de control debería ser 8, no 7. Corrígelo o bórralo para que se calcule solo.") y botones que dicen qué hacen. Un texto arriba explica que nada sale del navegador |

Nota de la migración (2026-12-04): la fila «Estructura como en 2.5» es el registro del cierre tal como se escribió; hoy el proyecto ya no tiene `PLAN.md` sino `CONTEXTO.md` y `docs/` (D-12).

### Pruebas automáticas (hechas con los módulos reales)

Los módulos de lógica no tocan la pantalla, así que se probaron en Node con un decodificador **independiente** que lee la matriz o las barras sin usar el código del codificador. Los guiones de prueba no forman parte del proyecto (CLAUDE.md 2.2 prohíbe Node en él).

- **QR, 25 comprobaciones:** las 160 combinaciones de versión y nivel contra la tabla del estándar de palabras de datos; capacidades en bytes (versiones 1 a 10 y 40), numérico y alfanumérico (7.089 y 4.296 en 40-L); `HELLO WORLD` en 1-M byte a byte, con 196 en el primer byte de corrección; multiplicación en GF(256) y generador de grado 10; entrelazado de la versión 5-Q; posiciones de alineación de las versiones 1, 2, 7, 32 y 40; los 32 valores de formato y los bits de versión 7 y 8; y lectura de vuelta (las dos copias del formato, la máscara, el desentrelazado, los síndromes Reed-Solomon en cero en cada bloque y el texto idéntico) en 200 textos aleatorios, en las versiones 1, 2, 7, 10, 27 y 40 con corrección L y H, en los máximos de cada modo de la versión 40, con tildes, eñes, japonés y emoji, y en un contacto vCard.
- **Barras, 17 comprobaciones:** invariantes de las tablas (Code 128: 107 patrones de 11 módulos con barras de ancho par y todos distintos; Code 39: 44 patrones con tres anchos, 40 con dos barras anchas y 4 con tres espacios anchos; ITF: 10 patrones de dos anchos; EAN: paridad de los juegos L, R y G y las 10 paridades del primer dígito), dígitos de control conocidos, lectura de vuelta de 200 EAN-13 y de 300 textos Code 128 al azar de hasta 80 caracteres, Code 39 con sus 43 caracteres, ITF-14, EAN-8 y UPC-A, el control `55` de `PJJ123C` en Code 128, y la cantidad de símbolos de Code 128 igual al mínimo por fuerza bruta en 400 textos.
- **Dibujo, 8 comprobaciones en Node y 4 en el navegador:** el dibujo reconstruye la matriz exacta con su zona de silencio; el SVG escapa `<`, `&`, `>` y comillas; las guardas de EAN y UPC bajan hasta el texto; el marco del ITF-14. En el navegador, el PNG de tres QR (256, 512 y 1024 px) y de un EAN-13 coincide **módulo por módulo** con la matriz y las barras (0 diferencias), con módulo entero de píxeles y esquina blanca.
- **Interfaz:** los cuatro tipos de QR (con aviso de lo que falta si ya se empezó a llenar), "no cabe" con su botón para bajar la corrección (1.500 bytes con H sugiere Q y lo dibuja en la versión 39), los seis tipos de barras con control calculado, comprobado y rechazado, minúsculas pasadas a mayúsculas en Code 39, el valor completo mostrado bajo el campo, el lote de 26 líneas (1 con error), de 230 (se dibujan 200 y se avisa de las 30 de más) y vacío, las descargas (nombres `qr_menu_del_dia_mesa_7.svg` y `.png`, tipos, firma PNG, tamaño 512×512, SVG con medidas propias) y los dos modos de impresión.
- **Contraste (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre las fichas, da 6,65). El foco, los bordes de los controles y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,8).
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Nada de lo que se escribe sale del navegador.

### Desviaciones del plan original (ya corregidas arriba)

Nota de la migración: «arriba» se refiere a las secciones del `PLAN.md` original que hoy están en `03-arquitectura.md` y `02-decisiones-tecnicas.md`.
- Code 128 no usa el juego A (no hay caracteres de control) y elige B o C con programación dinámica en vez de una regla fija.
- Zonas de silencio de EAN-8 (7) y UPC-A (9) según el estándar, en vez de 10 para todos.
- La paridad del EAN-13 con primer dígito 7 es `L G L G L G` (el plan decía `L G L G G L`, que es la del 8), y el control de `HELLO WORLD` empieza en `C4` (196), no en `BC`.
- Code 39 mide 143 módulos con `ABC-123` (el plan decía `9 × 9 + 8`, una cuenta de elementos y no de módulos).
- La hoja de impresión la arma `main.js` y no `code_renderer.js`.

### Pruebas que solo se pueden hacer a mano
1. **Leer los códigos con dos celulares** (uno con iPhone si es posible), con la cámara nativa y con una aplicación de lectura: un QR corto, uno de 500 caracteres, uno con tildes y eñes, uno de Wi-Fi (que el teléfono ofrezca conectarse), uno de Contacto (que ofrezca guardar el contacto con nombre y teléfono) y uno de WhatsApp (que abra el chat con el mensaje). Y un EAN-13, un UPC-A, un Code 128 con letras y un ITF-14 con una aplicación de lectura de barras. **Es la única prueba que confirma la lectura con un lector real**: los decodificadores de las pruebas automáticas confirman la estructura, pero comparten el entendimiento del estándar de quien los escribió.
2. **Imprimir** una hoja de Varios a la vez y leer los códigos impresos; mirar que las etiquetas no se partan entre páginas y que, al imprimir un solo código, salga solo el código.
3. **Copiar de verdad:** comprobar que **Copiar** deja la imagen en el portapapeles y se pega en WhatsApp Web, un correo o un documento. En el navegador de pruebas el portapapeles rechazó la escritura por permisos (`NotAllowedError`); lo que sí se comprobó es que entonces el botón muestra "No se pudo" y se anuncia que se use Descargar PNG.
4. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/generator_barcodes_qr/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https). Si se ve una versión vieja, recargar con Ctrl y F5.
5. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
6. **Mirar el fondo a simple vista** en un monitor: cubos índigo que flotan, se ordenan en una cuadrícula parecida a un QR y se dispersan detrás de la tarjeta, sin tapar el texto, con un destello al generar.

## 7. Riesgos

| Riesgo | Manejo |
|---|---|
| El codificador QR propio tiene un error sutil y el código "se ve bien" pero no se lee | Prueba automática contra el ejemplo público de referencia (datos y corrección byte a byte), comprobación de formato y versión contra las tablas, y lectura real con dos celulares distintos en las fases 2 y 5 antes de dar el QR por bueno. Se prueban textos de versión 1, 7 (primera con bits de versión), 10, 27 y 40 |
| Un texto largo con corrección H no cabe y la persona no entiende por qué | El aviso dice cuántos bytes sobran y ofrece bajar la corrección con un botón; el contador muestra en vivo "versión 12‑H" para que se vea crecer |
| Un dígito de control mal escrito produce un código que el lector rechaza | Si se escriben todos los dígitos, se comprueba el control y se avisa cuál debería ser; si falta uno, se calcula solo y se muestra en el texto atenuado antes de dibujar |
| El PNG sale borroso o con bordes grises y no se lee | Módulo en píxeles enteros y sin suavizado; el SVG es siempre la opción nítida y se ofrece primero |
| Copiar la imagen falla (sin https, navegador sin `ClipboardItem`) | Se avisa "No se pudo copiar" y se señala Descargar PNG; nunca falla en silencio |
| Se guarda en el equipo la clave del Wi‑Fi o un contacto ajeno | Esos campos no se guardan nunca; solo se recuerda el texto libre y el número de barras, y solo si pesan 2 KB o menos |
| Doscientos códigos de golpe congelan la página en un celular | El lote se dibuja en tandas de 20 con `requestAnimationFrame` entre una y otra, el QR en SVG pesa poco, y el límite es 200 líneas |
| El QR de la pantalla no se escanea por el tema oscuro | El recuadro es blanco siempre, con zona de silencio dentro del SVG y un tamaño mínimo de 200 px en celular |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

## 8. Registro de cambios

| Fecha | Cambio | Aprobado |
|---|---|---|
| 2026-10-10 | Proyecto y `PLAN.md` en el repositorio (commit f602aa5) | Sin registro en el PLAN.md original |
| 2026-12-04 | Documentación migrada desde `PLAN.md` por encargo del titular (ver D-12) | 2026-12-04, D-12 |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-13) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-06 | Fase 5 del encargo 2 aprobada por el titular («Aprobado») para code_formatter, generator_barcodes_qr, json_formatter y text_diff: `tests/` con el ejecutor y el lanzador de la fase 2 idénticos byte a byte; pruebas de los módulos de lógica contra los valores de comprobación ya documentados (code_formatter y generator_barcodes_qr, arquitectura 4.6; json_formatter, valores de la fase 2 del plan; text_diff, arquitectura 4.7) y de `main.js` por la página real en un `iframe` (método de las fases 3 y 4), con `localStorage`, límites y control negativo en los bordes. Además: en generator_barcodes_qr, que nunca se guardan la clave del Wi-Fi, los datos del contacto ni el número de WhatsApp, y el QR contra el ejemplo público de referencia y las tablas (versiones 1, 7, 10, 27 y 40); en code_formatter, cadenas, comentarios, atributos y contenido de `pre`, `script` y `style` intactos, y formatear dos veces no cambia nada; en json_formatter, números grandes, orden de claves y escapes conservados, y errores con línea y columna; en text_diff, texto mostrado tal cual y formato `diff` unificado. `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar, la lista real de `tests/` y «Última actualización» al día; lecciones de la fase 4 (constantes alteradas en ±1, conexión de los módulos con la página, total que sube al registrar archivos). Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP, la lectura con celular real (del titular) y librerías nuevas (Thiago propone cómo comprobar el QR dentro del stack, CLAUDE.md 2.2); un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave, también en ±1, hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; paquete minificado idéntico tras formatear y traducir; privacidad del generador probada; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba la propuesta técnica de Thiago con sus recomendaciones en las cinco dudas («Aprobado»): (1a) `// deno-fmt-ignore` sobre `ECC_CODEWORDS_PER_BLOCK`, `BLOCK_COUNTS` y `CODE128_PATTERNS` de generator_barcodes_qr; (2a) el parámetro sin usar de `qr_encoder.js` (línea 414) pasa a llamarse `_x`, en el commit de `globalThis`; (3a) la prueba fija que el último contenido del generador se guarda con 2.048 caracteres o menos, como hace hoy el código, y la diferencia con «2 KB» de D-03 queda como H-gen-1 para una fase futura; (4a) `CREDITS.md` del generador añade el tutorial de Thonky como referencia de los valores de prueba; (5a) la cabecera `@@ -1,1 +1,1 @@` de text_diff queda como observación. El QR se comprueba con valores fijos y un lector propio en `tests/` (opción B). Tareas de la implementación, que la propuesta dejó sin verificar: las pruebas completas, los casos grandes de text_diff y sus tiempos (límite de un segundo, mejor de tres corridas; si falla, es un hallazgo), el PNG módulo por módulo, los topes con su ±1, la traducción de comentarios y el control negativo de la comparación de paquetes. Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-06 | Para una fase futura (fuera del encargo 2; se decide al plantearla): H-gen-1 (Thiago, fase 5 del encargo 2), D-03 dice que el último contenido se guarda «si pesa 2 KB o menos», pero el código cuenta 2.048 caracteres y no bytes, así que un texto con tildes puede guardarse pesando más. Leído en el código, no reproducido |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba el texto exacto de Thiago para la sección de calidad de las cuatro arquitecturas (`docs/03-arquitectura.md`), con sus recomendaciones en las cuatro dudas («Apruebo»): (1a) el control negativo nombra las reglas que se rompen; (2a) la ruta de Deno se añade a la sección 6 de `CONTEXTO.md` en el commit de documentos de la fase; (3a) la consecuencia de D-16 de code_formatter, que dice que los comentarios citan «PLAN» cuando ya citan `03-arquitectura.md`, se anota como desfase para el cierre; (4a) la cabecera `@@ -1,1 +1,1 @@` queda como está escrita. Thiago escribe ese texto antes de que empiece Damián |
| 2026-12-06 | Fase 5 del encargo 2: el titular acepta que `CREDITS.md` añada, además del tutorial de Thonky, la fila de las tablas de bloques de corrección de errores de ZXing (`Version.java`, Apache 2.0), de las que se copiaron a mano solo los números para el lector de pruebas («Opción 1»). La frase de `docs/03-arquitectura.md` que dice que `CREDITS.md` «solo añade el tutorial de Thonky» se corrige al cierre de la fase, con texto que se aprueba antes |
| 2026-12-06 | Fase 5 del encargo 2: el titular decide quitar de `CREDITS.md` la fila del tutorial de Thonky (H-06 de Violeta: su licencia, leída el 2026-12-06, es CC BY-NC 4.0, que no está entre las permitidas en C.2 de la guía) («Opción 1»). Quedan como fuentes la norma ISO/IEC 18004 y las tablas de ZXing. Las menciones a Thonky en las pruebas y en los documentos se ajustan, con texto que se aprueba antes |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba los textos de cierre de los documentos («Aprobado»): en las cuatro arquitecturas, una nota bajo «Falta comprobar al implementar» que remite a los informes de Violeta y deja la desconexión física de la red para el titular; en la del generador, además, la frase de `CREDITS.md` (ZXing, y Thonky quitado por su licencia CC BY-NC 4.0) y la cifra real del lector de QR (612 líneas). Thonky sigue nombrado solo como origen del ejemplo `HELLO WORLD` (sección 4.6 y cabecera de `tests/qr_encoder.test.js`). Ratifica los textos que Damián escribió: la frase de pruebas y Deno en la sección 6 de los cuatro `CONTEXTO.md`, la línea de brechas de json_formatter, la frase de la lista real de `tests/` en las cuatro arquitecturas y la nota del desfase de D-16 en el `CONTEXTO.md` de code_formatter |
| 2026-12-06 | Fase 5 del encargo 2 cerrada por el titular («Aprobado»): 426 pruebas en verde en los cuatro proyectos (json_formatter 65, code_formatter 113, text_diff 82, generator_barcodes_qr 166), una sola vuelta de corrección (H-01 a H-03 de Violeta, pruebas nuevas) y cada criterio de aceptación con evidencia en los informes de `docs/pruebas/` del 2026-12-06 (fase 5, vuelta 1 y cierre documental). Para una fase futura (se decide al plantearla): H-05, el desplazamiento de «Ir al error» de json_formatter y code_formatter no se ejecuta en ninguna prueba; H-07, el lanzador termina con «tiempo agotado» y sin el nombre de la prueba cuando una prueba se queda esperando, y un archivo de prueba sin registrar no se ejecuta sin aviso; el comentario de la primera línea de `code_formatter/css/styles.css` dice «JSON válido», resto de json_formatter; los sobrevivientes del control negativo aceptados como equivalentes o declarados en la arquitectura; H-gen-1 sigue abierto en el generador. Pendiente del titular, con equipo real: celular real, GPU real con el 3D, lector de pantalla y la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar), y la nota del 2026-12-06 se marca «REEMPLAZADO (2026-12-19)», como pide `GUIA_PROYECTOS.md` (F.1.5). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator»), autoriza marcar la nota («Sí, autorízalo») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | El titular encarga el control negativo de cada tope de 9.4, hecho después del cierre en copias («Opción 2»): 18 de las 19 alteraciones de los 7 topes hacen caer la suite con código 1; con las 200 líneas bajadas a 199 el lanzador agota sus 60 s y sale con código 2, y cambiar el texto visible «(hasta 200)» no hace caer ninguna prueba (`docs/pruebas/2026-12-19-control-negativo-topes.md`). Autoriza preparar el texto para la arquitectura, con esas dos cosas en «Sigue sin comprobar» («Sí, autorízalo»), y lo aprueba («Aprobado») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
