# Plan de trabajo — Cotizaciones y cuentas de cobro

Última actualización: 2026-12-22

Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente. Migrado desde `PLAN.md` el 2026-12-04 (D-21). Las referencias «4.x» y «5» del texto apuntan a [03-arquitectura.md](./03-arquitectura.md), que conserva la numeración del PLAN.md original.

## 1. Visión

Una página para que un negocio pequeño o una persona independiente haga sus **cotizaciones** y sus **cuentas de cobro** en minutos y las entregue en PDF con su logo: se escriben los datos del negocio una sola vez, se guardan los clientes y los productos o servicios que se venden, y cada documento nuevo se arma eligiendo cliente, agregando renglones y revisando el total con IVA. Pensada para el plomero, la diseñadora, el taller, la tienda o el consultor que hoy hace las cotizaciones en Word o a mano y pierde la cuenta de cuáles le aceptaron y cuáles le deben, desde el computador o el celular.

Funciona así:

1. **Mi negocio:** nombre, NIT o cédula, teléfono, correo, logo y la leyenda legal del pie. Se escribe una vez.
2. **Nuevo documento:** se elige Cotización o Cuenta de cobro, el cliente (guardado o nuevo), se agregan renglones desde el catálogo o a mano, y los totales salen solos.
3. **Entregar:** **Descargar PDF**, **Imprimir** o **Enviar** por WhatsApp o correo con el resumen. El documento queda en la lista con su número y su estado (enviada, aceptada, pagada…), y el resumen muestra cuánto se cotizó y cuánto se cobró en el mes.

**No usa servidor ni cuentas.** Todo se guarda en el navegador del equipo, con **Exportar** e **Importar** en JSON como respaldo y para pasar los datos a otro equipo.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original. El criterio de cierre aplicado fue el checklist de CLAUDE.md 2.11 (sección 5).

## 3. Alcance

Todo vive en un solo `index.html`. Una barra de navegación dentro de la tarjeta cambia entre cinco vistas; solo una se ve a la vez. La vista inicial es **Documentos**, salvo la primera vez, que abre **Mi negocio** con un aviso de bienvenida.

### 3.1 Navegación
Cinco botones con `role="tab"`: **Documentos**, **Clientes**, **Catálogo**, **Resumen** y **Mi negocio**. En celular se muestran con icono y nombre corto.

### 3.2 Documentos (lista)
- Botón grande **Nuevo documento** que abre un diálogo chico: Cotización o Cuenta de cobro.
- Filtros: tipo (Todos, Cotizaciones, Cuentas de cobro), estado (Todos, Borrador, Enviada, Aceptada, Pagada, Vencida, Rechazada) y el cuadro de búsqueda.
- Cada renglón: número, cliente, fecha, total y una ficha de estado con color. Tocarlo abre el editor. Un menú de tres puntos por renglón: Duplicar, Convertir en cuenta de cobro (solo cotizaciones), Borrar (pregunta antes).
- Sin documentos: un texto que invita a crear el primero y, si falta el negocio, a llenar Mi negocio.

### 3.3 Editor de documento
- Arriba: número y tipo, fecha, vigencia o vencimiento, y el selector de estado.
- **Cliente:** una lista para elegir uno guardado o "Nuevo cliente", y los campos nombre, NIT o cédula, teléfono, correo, dirección. Casilla "Guardar en Clientes".
- **Renglones:** una tabla con descripción, cantidad, precio, descuento, IVA y total del renglón, y botones subir, bajar y quitar. Debajo, un cuadro **Agregar del catálogo** que busca mientras se escribe y un botón **Renglón en blanco**. En celular cada renglón es una ficha apilada, no una fila.
- **Totales:** subtotal, descuento general (campo de porcentaje), IVA por tarifa, retención (casilla y porcentaje) y total en grande.
- **Notas** (texto libre que sale en el PDF, por ejemplo forma de pago) y los datos bancarios del negocio, que vienen de Mi negocio.
- Botones: **Vista previa**, **Descargar PDF**, **Imprimir**, **Enviar** (abre WhatsApp o Correo) y **Volver a la lista**. Todo se guarda solo al escribir; no hay botón Guardar.
- La **vista previa** es el documento como saldrá en papel: logo y datos del negocio arriba, datos del cliente, tabla, totales, notas, pie legal. Es lo que se imprime.

### 3.4 Clientes y Catálogo
- Dos listas iguales en forma: cuadro de búsqueda, botón **Agregar**, y cada elemento con sus datos y botones Editar y Borrar (borrar pregunta; los documentos viejos no se afectan porque llevan su copia). Cliente: nombre, NIT o cédula, teléfono, correo, dirección. Producto o servicio: nombre, descripción corta, precio, IVA.
- Editar abre un `<dialog>` con los campos, Guardar y Cancelar; Escape cierra.

### 3.5 Resumen
- Selector de mes (por defecto el actual). Cuatro cifras grandes: cotizado, aceptado, cobrado, pendiente por cobrar. Debajo, la lista de cuentas de cobro pendientes con su vencimiento (las vencidas primero, en el color de atención) y las barras de los últimos seis meses (cotizado y cobrado).

### 3.6 Mi negocio
- Los campos de la decisión «Mi negocio» (D-10), el logo con vista previa y botón para quitarlo, y la sección **Respaldo** con Exportar e Importar.

### 3.7 Comportamiento común
- Todo se guarda al instante en `localStorage` (con una espera de 300 ms al escribir), dentro de `try/catch`. Si el almacenamiento falla, se avisa con una franja fija "No se pudo guardar en este navegador" y se ofrece Exportar.
- Teclado: Tab recorre todo; las flechas, Inicio y Fin cambian de vista en la navegación; en la tabla de renglones, Enter en el último campo agrega un renglón nuevo; Escape cierra diálogos. Foco siempre visible.
- Los cambios de estado, las descargas y los borrados se anuncian a lectores de pantalla con `role="status"`; los avisos de error con `role="alert"`.
- Sin `console.log` ni errores en consola.

### 3.8 Diseño visual y animación

- Fondo oscuro neutro con acento cian (`#22d3ee`) para la vista activa y los botones principales. Los estados con colores propios de contraste suficiente: Borrador gris, Enviada azul, Aceptada y Pagada verde, Vencida y Rechazada en el color de atención. Contraste de al menos 4,5 a 1 en textos (WCAG AA). El contorno de foco es ámbar.
- Tarjeta de hasta 960 px. La tabla de renglones se vuelve fichas apiladas por debajo de 700 px. La vista previa del documento es blanca, con texto oscuro, tipografía del sistema, y mide como una hoja carta a escala.
- **Animación 3D (Three.js):** hojas de papel blancas, translúcidas, que flotan y giran despacio detrás de la tarjeta, con un leve destello al descargar o enviar un documento. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

### Queda fuera

(Sección «Qué no es» del PLAN.md original.)

- **No es facturación electrónica.** En Colombia una factura de venta debe ser electrónica y pasar por la DIAN a través de un proveedor autorizado; una página estática no puede emitirla. Esta herramienta hace cotizaciones y cuentas de cobro, que son los documentos que usan las personas y negocios no obligados a facturar o que cotizan antes de facturar. Cada documento lleva la nota "Este documento no es una factura electrónica".
- **No lleva contabilidad ni calcula impuestos a declarar.** Muestra el IVA de cada documento y, si se quiere, la retención en la fuente, con los porcentajes que la persona elija; no decide por ella qué porcentaje le aplica.
- **No envía correos ni mensajes por sí sola.** Abre WhatsApp o el programa de correo con el texto listo; el PDF se descarga y se adjunta a mano. Una página estática no puede mandar archivos.
- **No comparte datos entre personas ni equipos.** Los datos viven en el navegador. Si el negocio necesita varios equipos o varias personas, el camino es una fase posterior con Supabase (CLAUDE.md 2.9), fuera de este plan.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas (con el favicon y el pie de copyright), `index.html` estático con las cinco vistas, el editor con una tabla de ejemplo, la vista previa, los diálogos y la hoja de impresión; `css/styles.css` responsive y README | Hecha |
| 2 | `js/document_model.js` (dinero, totales, numeración, estados, validación, fechas, respaldo) con su prueba de valores conocidos; `js/main.js` con la memoria en `localStorage`, Mi negocio (con logo), Clientes y Catálogo completos | Hecha |
| 3 | Documentos: lista con filtros y búsqueda, Nuevo, editor en vivo con cliente, renglones, catálogo, totales y estado, vista previa, Duplicar, Convertir y Borrar | Hecha |
| 4 | `js/pdf_writer.js` y `js/document_layout.js` con su prueba leyendo el PDF; Descargar PDF, Imprimir y Enviar por WhatsApp y correo | Hecha |
| 5 | Resumen con cifras, pendientes y barras; Exportar e Importar; aviso de bienvenida; animación 3D de fondo (`js/animations.js`) | Hecha |
| 6 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12 y carpeta en 2.4. La apertura del PDF en varios lectores, la impresión en papel y la prueba en GitHub Pages quedan para la persona dueña (ver [CONTEXTO.md](../CONTEXTO.md), sección 3) | Hecha |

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

## 5. Criterios de aceptación y cierre (checklist de CLAUDE.md 2.11)

Revisión técnica hecha con la aplicación corriendo, servida desde el portal en una subcarpeta (`/quotes_and_bills/`), como quedará en GitHub Pages. Estado registrado en el PLAN.md original (antes de la migración).

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple: `index.html`, `README.md`, `css/styles.css`, `js/` y `assets/icons/favicon.ico`. Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/`. En `js/` hay los tres módulos de lógica del plan y, además, la pantalla dividida en `main.js` y los `view_*.js` (sección 8 de la arquitectura), que 2.5 permite al crecer la lógica |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px en las cinco secciones, con el editor abierto (renglones apilados en fichas por debajo de 700 px), con la vista previa (la tabla del documento se desplaza por dentro de la hoja en pantallas angostas), con el menú de tres puntos y con los diálogos, que caben enteros. Con 320 px las secciones se muestran solo con su icono (el nombre queda para lectores de pantalla) porque cinco nombres no caben |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, la sección activa y todo el contenido en orden; las flechas, Inicio y Fin cambian de sección; en el editor, Enter en el último campo del último renglón agrega otro; subir y bajar renglones mueven el foco con ellos; Escape cierra los diálogos y los menús; el diálogo de confirmación empieza con el foco en Cancelar. Todos los controles tienen nombre accesible ("Cantidad del renglón 2", "Quitar el renglón 1", "Más acciones para COT-0150"), sin ids repetidos ni referencias rotas; las secciones usan `role="tablist"`, `tab` y `tabpanel`, los errores de validación y de almacenamiento usan `role="alert"` y las acciones (documento creado, PDF descargado, cliente guardado…) se anuncian con `role="status"` |
| Sin errores en la consola | Cumple: limpia al cargar y al usar todo el flujo, y también con Three.js caído, con el almacenamiento bloqueado (sale la franja y la página sigue funcionando mientras esté abierta), con datos guardados dañados (campos mal formados, listas que no son listas, documentos sin renglones válidos: se salva lo salvable) y con JSON roto |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/quotes_and_bills/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0 (con importmap). No se carga Lottie porque no se usa. El PDF no usa ninguna librería: lo escribe `pdf_writer.js` |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple por construcción en el fondo: mismo esquema de `animations.js` de las otras herramientas (quieto con movimiento reducido, bucle cancelado con la pestaña oculta, 30 cuadros por segundo como máximo, `pixelRatio` máximo 2). La página no tiene más animaciones que las transiciones de botones, que se omiten con movimiento reducido. En el navegador de pruebas la ventana está oculta, así que no se pudo mirar el dibujo de las hojas; solo se comprobó que la escena se crea, el lienzo toma el tamaño de la ventana y el contexto no se pierde |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `quotes_and_bills_data`, con lectura y escritura dentro de `try/catch`. Se guarda 300 ms después de escribir y también al cerrar la pestaña (`pagehide` y `visibilitychange`), y si no se puede guardar sale una franja fija con el botón Exportar |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML` (todo lo que escribe la persona entra con `textContent`). `Math.random` solo aparece como último recurso para un identificador y en el adorno de la animación. Sin constantes, funciones, exportaciones ni ids sin uso. Todos los módulos pasan la revisión de sintaxis |
| Favicon y copyright (2.16) | Cumple: `assets/icons/favicon.ico` enlazado en el `<head>` (responde 200 servido desde la subcarpeta) y pie `© 2026 Andres Felipe Olaya - Dev Layer` al final de la tarjeta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz (abre `./quotes_and_bills/`), fila nueva en la tabla 2.12 de CLAUDE.md y carpeta en el árbol de 2.4 |
| Una persona sin contexto lo entiende | La primera vez abre Mi negocio con una bienvenida y la nota de que no es facturación electrónica; la lista vacía dice qué hacer ("Toca «Nuevo documento»…"); crear un documento lleva directo al editor con el cursor en el cliente; si falta algo para descargar, la página dice qué falta y lleva el foco ahí (si falta el nombre del negocio, lleva a Mi negocio); y los estados se leen en palabras ("Vencida"), no solo en color |

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con la lista vacía, con la lista de dos documentos, con la cotización de tres renglones abierta en el editor y con su vista previa abierta debajo. El editor es largo por naturaleza (cliente, renglones, totales, notas y botones), así que se desplaza siempre.

| Pantalla | Lista vacía | Lista con 2 documentos | Editor (3 renglones) | Editor con vista previa |
|---|---|---|---|---|
| 320×640 | 0 | 119 | 3313 | 4200 |
| 360×740 | 0 | 26 | 3220 | 4107 |
| 390×844 | 0 | 0 | 3120 | 4007 |
| 768×1024 | 0 | 0 | 1213 | 2112 |
| 1366×768 | 0 | 0 | 1280 | 2335 |
| 1920×950 | 0 | 0 | 1130 | 2185 |

### Además
- **Dinero:** 140 comprobaciones automáticas sobre `document_model.js`, entre ellas todas las de la sección 4.6 de la arquitectura: el renglón 3 × 12.345 con 10 % da 33.332, el IVA 6.333, la retención 1.333 y el total 38.332; 2,5 × 80.000, 0,33 × 10.000 y el 100 % de descuento; el descuento general con dos tarifas (IVA 19.350, total 154.350) y con tres renglones iguales (las bases suman exactamente 89.999); el formato de dinero y fechas; la numeración (`COT-0001`, el contador inicial 150, `COT-9999` y `COT-10000`, y que borrar no devuelve el número); los estados calculados; convertir, duplicar y validar; la limpieza de datos dañados (incluido un logo que no es JPEG o trae caracteres raros) y el respaldo de ida y vuelta. También 5.000 renglones al azar (siempre a menos de medio peso de la cuenta exacta), 2.000 repartos de descuento (la suma siempre cuadra) y 3.000 datos guardados con basura de todo tipo (nada lanza y ningún total sale fuera de rango). Los valores grandes (100.000 × $ 9.999.999.999) salen exactos porque las multiplicaciones son con BigInt.
- **PDF, leído con un lector independiente (PyMuPDF, fuera del proyecto):** 301 comprobaciones sobre 13 archivos de prueba. Cada uno empieza por `%PDF-1.4` y termina en `%%EOF`, su tabla `xref` apunta al byte exacto de cada objeto (con entradas de 20 bytes), los `/Length` de los flujos son exactos y PyMuPDF lo abre. Se extraen el número del documento, el cliente, el total (`$ 38.332`), las líneas de IVA, descuento y retención, las fechas en palabras y la leyenda "no es una factura electrónica"; 5 renglones dan 1 página y 40 dan 2, con la cabecera de la tabla repetida, "(continuación)" arriba y los totales solo en la última; "Página 1 de 2" en cada hoja; el logo sale como imagen JPEG con sus bytes idénticos a los originales, dentro de 80 × 80 puntos y en la esquina superior izquierda (también uno en grises); una descripción de 900 palabras se reparte entre hojas sin perder ninguna; una palabra de 500 letras y un pie larguísimo no se salen de la hoja; y ningún texto pasa de los márgenes. Los anchos de texto de Helvetica y Helvetica-Bold coinciden con los de PyMuPDF con una diferencia máxima de un millonésimo de punto (48 medidas: 8 textos con tildes, signos y mayúsculas anchas, en las dos fuentes y tres tamaños). `Año` sale como `41 F1 6F`, `→` y los emojis como `?`, el euro como `80`, y `(`, `)` y `\` salen escapados. Se revisaron además dos páginas a simple vista, convertidas a imagen. El mismo código, ejecutado en el navegador, genera un PDF que empieza y termina bien (2,9 KB sin logo y 6 KB con logo).
- **Envío:** el resumen para WhatsApp y correo lleva el nombre del cliente, el número, el total y la vigencia; `wa.me` recibe el teléfono con el 57 delante si falta; sin teléfono abre WhatsApp para elegir el chat; el `mailto:` lleva asunto y cuerpo codificados; los nombres de archivo salen `cotizacion_COT-0150_alvaro_gomez.pdf` (sin tildes, espacios ni símbolos).
- **Flujo completo en el navegador:** llenar Mi negocio (se guarda solo, con el prefijo limpiado a `COT` y el NIT a `900123456-7`), agregar un cliente y un producto (con sus avisos si falta el nombre o el precio no es válido), crear una cotización, elegir el cliente, agregar un renglón del catálogo, editar cantidad, precio y descuento, quitar renglones, descuento general, retención, quitar el IVA, notas, vista previa, validar (lista lo que falta y lleva el foco), descargar el PDF (pasa de Borrador a Enviada), abrir WhatsApp, imprimir, marcarla Aceptada, convertirla en cuenta de cobro (`CC-0001`, vence a 30 días, enlaces en las dos direcciones, contadores `COT-0151` y `CC-0002`), marcarla Pagada, duplicar, borrar (la numeración no retrocede) y el Resumen (cifras del mes, el mes anterior, pendientes con las vencidas primero y las seis barras).
- **Respaldo:** exportar baja `cotizaciones_respaldo_AAAA-MM-DD.json` y anota la fecha; importar rechaza con su motivo un archivo ajeno, uno que no es JSON, uno de otra versión y uno sin las listas; con uno bueno dice cuántos clientes, productos y documentos trae y cuántos elementos dañados descartó, descarga antes un respaldo de lo actual y, al aceptar, reemplaza; al cancelar no toca nada. El recordatorio sale con más de 20 documentos y sin exportar en 30 días.
- **Numeración:** el próximo número no puede fijarse por debajo del mayor ya usado con ese prefijo (avisa cuál es el mínimo), y al cargar o importar datos el contador nunca queda por debajo de lo usado.
- **Logo:** una imagen PNG de 1200 × 600 queda en 400 × 200 como JPEG de 3 KB; un archivo que no es imagen se rechaza con su aviso sin tocar el logo guardado.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre las fichas, da 6,3), incluidos los cuatro colores de estado y el texto del documento sobre la hoja blanca (17,7); el foco, los bordes de los controles y las barras del Resumen superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Los datos de los clientes viven solo en el navegador y en el respaldo que la persona descargue. El teléfono de un cliente solo va en la dirección de WhatsApp cuando se toca Enviar, y se abre en una pestaña nueva con `noopener`.

Lo que no se pudo comprobar y las pruebas a mano están en [CONTEXTO.md](../CONTEXTO.md), sección 3.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| El PDF propio se ve bien en un lector y mal en otro | Se usa lo más básico y estable del formato (PDF 1.4, fuentes estándar, JPEG sin transformar, sin compresión de flujos) y se prueba con pdf.js en `tests/` (antes, con PyMuPDF en la fase 4) y con Chrome, Edge, Acrobat y el visor del celular a mano. Imprimir desde el navegador queda como alternativa siempre |
| Un centavo de diferencia entre pantalla y PDF | Los totales se calculan una sola vez en `document_model.js` y los dos renderizadores los muestran tal cual; la prueba de la fase 4 compara el PDF con el modelo |
| Alguien lo usa como factura y tiene un problema con la DIAN | La nota "Este documento no es una factura electrónica" va en todos los PDF y en la pantalla de Mi negocio; el nombre del proyecto no dice "factura" |
| Se borra el historial del navegador y se pierden todos los documentos | Exportar siempre visible en Mi negocio, y un recordatorio en la lista cuando hay más de 20 documentos y no se ha exportado en 30 días (se guarda la fecha de la última exportación) |
| El almacenamiento se llena (5 MB) | Logo redimensionado a 400 px; un documento típico pesa menos de 2 KB, así que caben miles. Si aun así falla, se avisa y se ofrece Exportar; no se pierde lo que ya estaba |
| Editar un cliente cambia documentos ya enviados | Cada documento lleva su copia del cliente |
| Un número de documento se repite o se salta | El contador vive aparte de la lista y solo sube; borrar no lo baja. La prueba de la fase 2 lo comprueba |
| El teléfono del cliente queda en una URL de WhatsApp | Solo se arma al tocar Enviar, se abre en una pestaña nueva y no se guarda en ningún historial propio |
| La tabla de renglones es incómoda en celular | Por debajo de 700 px cada renglón es una ficha con los campos apilados y los botones grandes |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

## 7. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-21) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-22) |
| 2026-12-04 | Fase 2 del encargo 2 aprobada por el titular («Sí, apruebo»): método de pruebas en el navegador y piloto en este proyecto (ver D-22) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba usar pdf.js 6.5.438 en las pruebas como lector independiente del PDF, con la fila ajustada de `CLAUDE.md` 2.2 y una fila nueva en `CREDITS.md`, sección «Solo en las pruebas» («Sí, apruebo») |
| 2026-12-04 | Fase 2 del encargo 2: el titular elige puertos libres en cada corrida para el lanzador de pruebas, con el mismo lanzador en todos los proyectos («Opción 1, libres») |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Fase 2 del encargo 2: el titular decide corregir en esta fase los dos desfases entre `docs/03-arquitectura.md` (secciones 4.2 y 4.6) y el código, con el texto exacto mostrado antes de escribirlo («Opción 1, corregir») |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba cambiar `window` por `globalThis` en los 16 sitios de `js/` que marca `deno lint`, en un commit propio, para dejar el análisis en cero sin desactivar reglas («Si, apruebo») |
| 2026-12-04 | Fase 2 del encargo 2: el titular decide conservar las 16 columnas de las dos tablas de anchos de `pdf_writer.js` con un comentario `// deno-fmt-ignore` sobre cada una («Opción 1») |
| 2026-12-04 | Fase 2 del encargo 2: el titular elige el ancho de línea de fábrica del formateador, 80 caracteres, con el mismo comando que `pdf_to_md` («La 1») |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba los cinco textos de `docs/03-arquitectura.md` (sección 4.2, tres cambios en 4.6 y dos líneas del árbol de la sección 8), para escribirlos al cerrar la fase; el de «Anchos» solo si Damián comprueba con pdf.js los anchos en regular y negrita («Aprobado») |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba la propuesta técnica revisada de Thiago con todas las decisiones anteriores («Aprobado») |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba el texto exacto de `docs/03-arquitectura.md` antes de implementar: una frase de la cabecera y la sección 10 «Calidad: pruebas, formato y análisis» («Aprobado») |
| 2026-12-04 | Fase 2 del encargo 2: el titular aprueba los textos del cierre: B1 a B6 de la sección 10 de `docs/03-arquitectura.md` y, en `CONTEXTO.md` y este plan, el comando de pruebas, Deno y las menciones de PyMuPDF («Aprobado») |
| 2026-12-04 | Fase 2 del encargo 2 cerrada por el titular («Cerrada fase 2»): 146 pruebas en verde con `python tests/run_tests.py`, Deno sin diferencias ni advertencias y comentarios en inglés; vuelta 1 corrigió E-001 a E-003. Quedan abiertos para decidir aparte H-1 (nombre de cliente largo se sale del PDF), H-2 (nombre del negocio cortado a 2 líneas sin aviso) y H-3 («TOTAL» en el PDF frente a «Total» en la arquitectura) |
| 2026-12-04 | H-1: el titular decide que el nombre del cliente pase a varias líneas en el PDF, cambiando `document_layout.js` («Opción 1»). Se hará en una fase nueva, con su plan y su aprobación, fuera del encargo 2 |
| 2026-12-04 | H-2: el titular decide que el nombre del negocio en el PDF pueda ocupar más de 2 líneas y que la cabecera crezca lo que haga falta («Opción 1»). Va en la misma fase nueva que H-1, fuera del encargo 2 |
| 2026-12-04 | H-3: el titular decide corregir la arquitectura para que diga «TOTAL», como el PDF, sin cambiar el producto («Opción 1») |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Fase 2 del encargo 2: el control de escritura de la empresa impidió a Violeta guardar sus dos informes de la fase en `docs/pruebas/`, porque la sesión se abrió en `projects`. El titular decide dejarlos sin guardar («Opción 3»); el cierre de la fase y este registro recogen lo esencial |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
| 2026-12-21 | El titular autoriza planear, en un encargo aparte, el cifrado de los datos que esta web guarda en el navegador, como pide la guía en I.2 («Datos en reposo cifrados») («Sí, 1,1»). No forma parte del encargo de textos legales |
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
