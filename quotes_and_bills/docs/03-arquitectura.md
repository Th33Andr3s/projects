# Arquitectura — Cotizaciones y cuentas de cobro

Última actualización: 2026-12-22

Migrado desde `PLAN.md` el 2026-12-04 (D-21). Se conserva la numeración de secciones del PLAN.md original (4, 5 y 8), porque el plan y las decisiones la citan. La sección 10 se añadió el 2026-12-04 con la fase 2 del encargo 2 (D-22).

## 4. Cómo funciona por dentro

Toda la lógica que no toca la pantalla vive en funciones puras para probarla con valores conocidos:

- `js/document_model.js`: totales, redondeo, numeración, estados calculados, validación, fechas y el formato de dinero.
- `js/pdf_writer.js`: un escritor de PDF genérico (páginas, texto, líneas, rectángulos, imagen JPEG, medida de texto).
- `js/document_layout.js`: la plantilla del documento sobre el escritor (cabecera, tabla con salto de página, totales, pie) y el texto para WhatsApp y correo.
- `js/main.js`: pantalla, navegación, memoria, respaldo, impresión y envío.

### 4.1 Dinero y redondeo
- Precios y totales son enteros en pesos. Las cantidades admiten hasta dos decimales.
- Renglón: `round(quantity × unit_price × (1 − discount_percent / 100))`, con `round` = mitad hacia arriba a peso (`Math.round` sobre el valor positivo; no hay valores negativos).
- Subtotal = suma de renglones. Descuento general = `round(subtotal × percent / 100)`; base = subtotal − descuento general.
- IVA: por cada tarifa usada, `round(base de esa tarifa × tarifa / 100)`, donde la base de la tarifa es la suma de los renglones con esa tarifa menos su parte proporcional del descuento general (repartido en proporción por el método del mayor resto: cada renglón recibe la parte entera de lo que le toca y los pesos que sobran van a los renglones con mayor fracción, así la suma de lo repartido es exactamente el descuento y ningún renglón recibe más de lo que le corresponde redondeado hacia arriba).
- Retención = `round(base × withholding_percent / 100)`, sobre la base sin IVA, que es como se calcula la retención en la fuente.
- Total = base + IVA − retención. En pantalla y PDF se muestran todas las líneas que no son cero.

### 4.2 Numeración y estados
- `next_number(counters, kind, prefix)` es interna de `document_model.js`: devuelve el número, `${prefix}-${String(n).padStart(4, "0")}`, y los contadores con el de ese tipo ya incrementado; con más de 9999 sigue con cinco cifras. Desde fuera se usa a través de `create_document`, `duplicate_document` y `convert_quote_to_bill`.
- `effective_status(document, today)`: si el estado guardado es Borrador o Enviada y la fecha de vigencia o vencimiento es anterior a hoy, devuelve Vencida; si no, el guardado. Aceptada, Rechazada y Pagada nunca vencen.
- Convertir: crea una cuenta de cobro nueva con su propio número, la fecha de hoy, vencimiento a 30 días, el mismo cliente y los mismos renglones, y en la cotización guarda `converted_to` para mostrar el enlace.

### 4.3 Validación
- Un documento se puede descargar o enviar cuando tiene cliente con nombre, al menos un renglón con descripción, cantidad mayor que cero y precio mayor o igual a cero, y el negocio tiene nombre. Si falta algo, el botón avisa qué falta y lleva el foco al campo.
- NIT o cédula: solo dígitos y guion (`900123456-7`); se limpia pero no se valida el dígito de verificación, porque muchas personas lo escriben sin él.
- Teléfono para WhatsApp: se quitan espacios y signos; si no empieza por indicativo se antepone 57.

### 4.4 Escritor de PDF
- Genera un PDF 1.4 como texto más los bytes del JPEG: catálogo, árbol de páginas, una página por hoja con su contenido, dos objetos de fuente (`/Helvetica` y `/Helvetica-Bold`, `/WinAnsiEncoding`), un XObject de imagen con `/DCTDecode` si hay logo, y la tabla `xref` con los desplazamientos exactos en bytes. Se arma en un `Uint8Array` y se descarga como `application/pdf`.
- Texto: cada cadena se convierte a WinAnsi (tildes, eñes, `$`, `—`, `€`); lo que no existe en WinAnsi sale como `?`. Se escapan `(`, `)` y `\`.
- Medidas: tabla de anchos de los 256 códigos de Helvetica y Helvetica-Bold (de los archivos AFM públicos de Adobe), para alinear a la derecha, centrar y cortar líneas por palabras al ancho de la columna.
- Página carta (612 × 792 puntos), márgenes de 50 puntos. Cuando la tabla no cabe, se cierra la página, se abre otra y se repite la cabecera de la tabla; los totales van siempre debajo del último renglón, en la página que toque. Pie con "Página 1 de 2".
- Nombre del archivo: `cotizacion_COT-0012_nombre_cliente.pdf` o `cuenta_de_cobro_CC-0003_nombre_cliente.pdf`, con el nombre en minúsculas sin tildes ni espacios.

### 4.5 Respaldo
- Exportar: `{ "app": "quotes_and_bills", "version": 1, "business": {…}, "clients": [...], "products": [...], "documents": [...], "counters": {…} }`.
- Importar: se valida que `app` y `version` coincidan y que las listas sean listas; cada documento o cliente mal formado se descarta por separado y se dice cuántos se descartaron. Antes de reemplazar, se descarga el respaldo de lo actual.

### 4.6 Valores de comprobación
Las pruebas de `tests/` comprueban estos valores en el navegador (`python tests/run_tests.py`): las de `document_model.js`, con valores conocidos; las de `pdf_writer.js` y `document_layout.js`, leyendo el PDF generado de dos formas: sus bytes, con un ayudante propio (`tests/pdf_inspector.js`), y su contenido, con un lector independiente (pdf.js 6.5.438, que solo cargan las pruebas), para comparar textos, totales y número de páginas. Las pruebas originales de las fases 2 y 4 leían el PDF con PyMuPDF, fuera del proyecto, y no están en el repositorio:
- Renglón 3 × 12.345 con 10 % de descuento → 33.331,5 → **33.332**; IVA 19 % → 6.333,08 → **6.333**; retención 4 % → 1.333,28 → **1.333**; total **38.332**.
- Cantidad 2,5 × 80.000 → 200.000; cantidad 0,33 × 10.000 → 3.300; 1 × 999 con 100 % de descuento → 0.
- Descuento general 10 % sobre dos renglones de 100.000 (IVA 19) y 50.000 (IVA 5): descuento 15.000; bases 90.000 y 45.000; IVA 17.100 + 2.250 = 19.350; total 154.350. Con tres renglones de 33.333 (IVA 19) y descuento general 10 %: descuento 10.000, y las bases proporcionales suman exactamente 89.999.
- Sin ser responsable de IVA: todos los IVA son 0 y no aparecen líneas de IVA.
- Formato: `format_money(1250000)` → `"$ 1.250.000"`; `format_money(0)` → `"$ 0"`; `format_date_long("2026-10-12")` → `"12 de octubre de 2026"`; `format_date_short` → `"12 oct 2026"`.
- Numeración: `COT-0001`, `COT-0002`; con contador inicial 150 → `COT-0150`; con 9999 → `COT-9999` y luego `COT-10000`; borrar un borrador no devuelve el número.
- Estados: cotización Enviada con vigencia `2026-10-01` y hoy `2026-10-02` → Vencida; Aceptada con la misma vigencia → Aceptada; cuenta de cobro Pagada nunca vence.
- Convertir una cotización con 3 renglones → cuenta de cobro con número `CC-0001`, 3 renglones iguales, total igual, vencimiento 30 días después de hoy, y la cotización queda con `converted_to`.
- WinAnsi: `"Año"` → bytes `41 F1 6F`; `"$ 1.250.000"` sale tal cual; `"→"` → `?`; `"("` → `\(`.
- Anchos: el ancho de `"Hola"` en regular a 10 puntos coincide con el que calcula pdf.js para Helvetica (diferencia menor de 0,01 puntos), lo mismo en negrita y con tildes. `text_width` es interna de `pdf_writer.js`: las pruebas la miden con `wrap_text` (el texto cabe en una línea con ese ancho más 0,01 y se parte con ese ancho menos 0,01) y con el ancho de cada texto que pdf.js lee del PDF.
- PDF: empieza por `%PDF-1.4` y termina en `%%EOF`; la tabla `xref` apunta al byte exacto de cada objeto (se comprueba leyendo los desplazamientos); pdf.js abre el archivo, cuenta 1 página con 5 renglones y 2 páginas con 40, extrae el número del documento, el nombre del cliente, "TOTAL" con `$ 38.332` y la leyenda "no es una factura electrónica", y encuentra una imagen cuando hay logo.
- Respaldo: exportar e importar devuelve exactamente los mismos datos; un archivo con `app` distinto se rechaza; un documento sin renglones válidos dentro del archivo se descarta y se avisa.

## 5. Cómo se muestran los números y las fechas
- Dinero: `$ 1.250.000`, con punto de miles y sin decimales, en pantalla, en el PDF y en los textos de envío. Los campos de precio aceptan el número sin puntos (`1250000`) y lo muestran con puntos al salir del campo.
- Cantidades: hasta dos decimales con coma (`2,5`); el campo acepta coma o punto.
- Porcentajes: `19 %`, con espacio.
- Fechas: campos `type="date"`; en pantalla `12 oct 2026`; en el PDF `12 de octubre de 2026`. Meses abreviados y completos escritos a mano en español, sin depender del idioma del navegador.
- Los campos numéricos usan `inputmode="decimal"` o `"numeric"` para que el celular muestre el teclado de números.

## 8. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
quotes_and_bills/
├── index.html             # Página de la herramienta, con las cinco vistas, los diálogos y la hoja de impresión
├── terms.html             # Condiciones del servicio (sección 11)
├── privacy.html           # Política de privacidad (sección 11)
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar (desde el 2026-12-04, en lugar de PLAN.md)
├── CREDITS.md             # Librerías y recursos de terceros, con su licencia
├── docs/                  # Plan, decisiones y esta arquitectura
├── tests/                 # Pruebas de la lógica en el navegador y su lanzador (python tests/run_tests.py)
├── css/
│   └── styles.css         # Todos los estilos, incluida la hoja de impresión
├── js/
│   ├── main.js            # Arranque, navegación entre las cinco secciones y conexión de las vistas
│   ├── store.js           # Los datos en memoria y su guardado en localStorage (con espera de 300 ms y franja de aviso)
│   ├── ui_helpers.js      # Elementos, avisos a lectores de pantalla, confirmaciones, descargas, identificadores
│   ├── navigation.js      # Las acciones que una vista le pide a otra (así no se importan entre sí)
│   ├── view_documents.js  # Lista con filtros y búsqueda; nuevo, duplicar, convertir y borrar
│   ├── view_editor.js     # Editor del documento: cliente, renglones, catálogo, totales, vista previa, PDF, imprimir, enviar
│   ├── view_lists.js      # Clientes y Catálogo
│   ├── view_summary.js    # Resumen: cifras del mes, pendientes y barras de seis meses
│   ├── view_business.js   # Mi negocio: datos, logo, numeración, Exportar e Importar
│   ├── document_preview.js # La vista previa del documento en HTML (lo que se imprime)
│   ├── document_model.js  # Dinero, totales, numeración, estados, validación, fechas, limpieza y respaldo. Funciones puras
│   ├── pdf_writer.js      # Escritor de PDF genérico: páginas, texto, líneas, imagen JPEG, anchos. Funciones puras
│   ├── document_layout.js # Plantilla del documento sobre el escritor, y textos de envío. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (el logo lo sube la persona y vive en `localStorage`). Los tres módulos de lógica (`document_model.js`, `pdf_writer.js` y `document_layout.js`) son la división que permite 2.5: todo lo que se puede probar sin pantalla va ahí. La pantalla creció más de lo previsto y CLAUDE.md 2.5 permite dividir `main.js` en más archivos dentro de `js/`, siempre en snake_case e importados desde `main.js`, así que cada sección vive en su `view_*.js`.

## 9. Ejecución local

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

## 10. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 2 del encargo 2, D-22; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). Los valores que se prueban están en la sección 4.6.

### 10.1 Estructura de `tests/`

```
quotes_and_bills/tests/
├── index.html               # Página de resultados
├── test_runner.js           # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py             # Lanzador: ejecuta la página sin abrir un navegador a mano
├── pdf_inspector.js         # Ayudante: lee los bytes del PDF generado y lo abre con pdf.js
├── fixtures.js              # Negocio, documentos y logo JPEG de ejemplo, inventados
├── document_model.test.js
├── pdf_writer.test.js
├── document_layout.test.js
├── page_break.test.js       # Salto de hoja con renglones de distinta altura y redondeo a medio peso
├── legal_pages.test.js      # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
└── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2).
- Las pruebas importan los módulos de `../js/` tal como están. `document_model.js`, `pdf_writer.js` y `document_layout.js` no tocan la pantalla ni `localStorage`, y reciben la fecha de hoy, el identificador y la hora como parámetros (`today`, `id`, `now`), así que no hizo falta reorganizar nada.
- Comentarios en inglés y nombres en snake_case, como el resto del proyecto (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página van en español, porque se ven en pantalla.
- Los datos de prueba son inventados. El azar de las pruebas sale de un generador propio con semilla fija, que se muestra en la página junto al veredicto y en el mensaje de la prueba que falla; nunca de `Math.random`. Ninguna prueba depende del día ni de la zona horaria.
- Las pruebas de validación comprueban el campo (`field`) y no el texto del mensaje.

### 10.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos `*.test.js`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.

### 10.3 Lanzador

Un solo comando, desde la carpeta del proyecto:

```
python tests/run_tests.py
```

Lo que hace `tests/run_tests.py`, solo con la biblioteca estándar de Python:

1. Pide al sistema un puerto libre y arranca `../dev_server.py` en él.
2. Arranca Chrome sin ventana, con un perfil temporal fuera del repositorio y `--remote-debugging-port=0`, y lee el puerto de depuración en el archivo `DevToolsActivePort` de ese perfil.
3. Consulta el título de la página de pruebas por el puerto de depuración hasta que empieza por `PASS` o `FAIL`, y lo imprime.
4. Detiene Chrome y el servidor que él mismo arrancó, borra el perfil temporal y comprueba que terminaron.

| Código de salida | Significado |
|---|---|
| 0 | Todas las pruebas pasan |
| 1 | Alguna falla, o no se ejecutó ninguna |
| 2 | Tiempo agotado (60 segundos), no se encontró Chrome o un proceso no terminó |

- Los puertos se eligen en cada corrida: no hay puertos fijos y el lanzador es el mismo archivo en todos los proyectos del repositorio.
- Chrome se busca en su ruta de instalación habitual. Se puede pasar otra ruta como primer argumento.
- El lanzador solo detiene los procesos que arrancó.
- Para ver el detalle de un fallo en pantalla: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

### 10.4 Pruebas del PDF

El PDF que generan `pdf_writer.js` y `document_layout.js` se prueba en dos capas:

- **Sus bytes**, con `tests/pdf_inspector.js`: la cabecera `%PDF-1.4` y el final `%%EOF`; cada entrada de la tabla `xref`, de 20 bytes y apuntando al byte exacto de su objeto; cada `/Length`; los bytes del JPEG, idénticos a los originales; y los bytes WinAnsi y los escapes de los textos.
- **Su lectura**, con pdf.js 6.5.438 (compilación `legacy`, por jsDelivr), como lector independiente: abre el archivo, cuenta las páginas, extrae los textos con su posición y su ancho, y encuentra la imagen del logo.

Hacen falta las dos: pdf.js repara un archivo con la `xref` dañada, así que no vigila la estructura; y un lector propio no demuestra que otro programa lo abra.

- pdf.js lo carga solo `tests/index.html`, con un `importmap`. La página publicada (`index.html` del proyecto) no lo carga. Está permitido por CLAUDE.md 2.2 y registrado en `CREDITS.md`, sección «Solo en las pruebas».
- Las pruebas de lectura necesitan internet. Sin conexión fallan con un aviso que lo dice; no se saltan.
- Las funciones internas de `pdf_writer.js` (`text_width`, `encode_winansi`, `pdf_string` y `parse_jpeg`) no se exportan: se prueban por la interfaz pública (`wrap_text`, `create_pdf`, `add_jpeg` y los bytes del PDF).

### 10.5 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **Modelo:** quitar la mitad del redondeo; calcular la retención sobre el subtotal; no subir el contador; `<` por `<=` en el vencimiento; quitar la comprobación de `app` en el respaldo.
- **Escritor:** cambiar un ancho de la tabla; quitar el escape de paréntesis; sumar 1 a un desplazamiento de la `xref`; sumar 1 a un `/Length`.
- **Plantilla:** mover `BOTTOM_LIMIT` (con el límite que declara 10.10); quitar la leyenda; no dibujar el logo.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

### 10.6 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- En el código se escribe `globalThis` en lugar de `window`. Eran 14 usos, en 13 líneas de `animations.js`, `view_editor.js`, `ui_helpers.js` y `main.js`, que el análisis marcaba con 16 avisos (14 de `no-window` y 2 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- Las dos tablas de anchos de `pdf_writer.js` (`REGULAR_WIDTHS` y `BOLD_WIDTHS`) llevan `// deno-fmt-ignore` para conservar sus 16 columnas, que corresponden a los códigos de carácter. Es la única excepción de formato.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.

### 10.7 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el cambio a `globalThis`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 10.8 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual («Mi negocio», «Borrador») y las referencias (`CLAUDE.md 2.2`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 10.7. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
4. El formato y el análisis de 10.6 siguen sin diferencias ni advertencias.

### 10.9 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar, con la fila de pdf.js en `CREDITS.md`.
2. `window` por `globalThis`.
3. El formato de `js/`, con `// deno-fmt-ignore` en las dos tablas.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 10.7.

### 10.10 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros lectores de PDF.** Que pdf.js abra el archivo no demuestra que lo abran Acrobat, Edge o el visor de un celular. Esas pruebas a mano están en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio.
- **La página real.** Su comportamiento y su consola se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la cubren la lista de 4.6 y el control negativo de 10.5.
- **Un desplazamiento pequeño del salto de hoja.** `tests/page_break.test.js` hace caer las pruebas si `BOTTOM_LIMIT` se mueve a 700, 710 o 730. Un desplazamiento de 4 puntos (720) no se detecta, porque el salto cae en el mismo renglón.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- El lanzador con puertos libres da código 0 con todo en verde y 1 con un fallo o con cero pruebas.
- pdf.js abre el PDF del proyecto y lee páginas, textos e imagen.
- El paquete minificado es idéntico antes y después de formatear, y deja de serlo al cambiar una constante.
- El análisis no da avisos por los nombres en snake_case.

Comprobado al implementar y confirmado al probar la fase:

- Los anchos de Helvetica coinciden con los de pdf.js en todos los caracteres WinAnsi, en regular y en negrita, con una tolerancia de 0,01 puntos, medidos a tamaño 100.
- `// deno-fmt-ignore` conserva las dos tablas de anchos.
- El diff de `window` por `globalThis` toca solo esos 14 usos, y la página real se comporta igual, con la consola sin errores.
- `pdf_inspector.js` comprueba que los bytes del JPEG son idénticos a los originales y que cada `/Length` es exacto.
- Sin internet, las pruebas de lectura fallan con el aviso de que falta la conexión.
- El formato y el análisis de 10.6 terminan sin diferencias ni advertencias sobre `tests/`.

## 11. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 11.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Cotizaciones y cuentas de cobro», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 11.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 11.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 9,00 | 9,74 |

### 11.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 10.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 11.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada y, en este proyecto, la página saldría en blanco.** La hoja trae un `@media print` que oculta todo el `body` (`body * { visibility: hidden }`) y solo muestra la vista previa del documento. Leído en el CSS, no probado. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
