# Arquitectura — Cotizaciones y cuentas de cobro

Última actualización: 2026-12-04

Migrado desde `PLAN.md` el 2026-12-04 (D-21). Se conserva la numeración de secciones del PLAN.md original (4, 5 y 8), porque el plan y las decisiones la citan.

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
- `next_number(counters, kind)` devuelve `${prefix}-${String(n).padStart(4, "0")}` e incrementa; con más de 9999 sigue con cinco cifras.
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
La fase 2 corre una prueba automática sobre `document_model.js`, y la fase 4 otra sobre `pdf_writer.js` y `document_layout.js` que lee el PDF generado con un lector independiente (PyMuPDF, fuera del proyecto) y compara textos, totales y número de páginas:
- Renglón 3 × 12.345 con 10 % de descuento → 33.331,5 → **33.332**; IVA 19 % → 6.333,08 → **6.333**; retención 4 % → 1.333,28 → **1.333**; total **38.332**.
- Cantidad 2,5 × 80.000 → 200.000; cantidad 0,33 × 10.000 → 3.300; 1 × 999 con 100 % de descuento → 0.
- Descuento general 10 % sobre dos renglones de 100.000 (IVA 19) y 50.000 (IVA 5): descuento 15.000; bases 90.000 y 45.000; IVA 17.100 + 2.250 = 19.350; total 154.350. Con tres renglones de 33.333 (IVA 19) y descuento general 10 %: descuento 10.000, y las bases proporcionales suman exactamente 89.999.
- Sin ser responsable de IVA: todos los IVA son 0 y no aparecen líneas de IVA.
- Formato: `format_money(1250000)` → `"$ 1.250.000"`; `format_money(0)` → `"$ 0"`; `format_date_long("2026-10-12")` → `"12 de octubre de 2026"`; `format_date_short` → `"12 oct 2026"`.
- Numeración: `COT-0001`, `COT-0002`; con contador inicial 150 → `COT-0150`; con 9999 → `COT-9999` y luego `COT-10000`; borrar un borrador no devuelve el número.
- Estados: cotización Enviada con vigencia `2026-10-01` y hoy `2026-10-02` → Vencida; Aceptada con la misma vigencia → Aceptada; cuenta de cobro Pagada nunca vence.
- Convertir una cotización con 3 renglones → cuenta de cobro con número `CC-0001`, 3 renglones iguales, total igual, vencimiento 30 días después de hoy, y la cotización queda con `converted_to`.
- WinAnsi: `"Año"` → bytes `41 F1 6F`; `"$ 1.250.000"` sale tal cual; `"→"` → `?`; `"("` → `\(`.
- Anchos: `text_width("Hola", "regular", 10)` coincide con el ancho que calcula PyMuPDF para Helvetica (diferencia menor de 0,01 puntos), lo mismo en negrita y con tildes.
- PDF: empieza por `%PDF-1.4` y termina en `%%EOF`; la tabla `xref` apunta al byte exacto de cada objeto (se comprueba leyendo los desplazamientos); PyMuPDF abre el archivo, cuenta 1 página con 5 renglones y 2 páginas con 40, extrae el número del documento, el nombre del cliente, "Total" con `$ 38.332` y la leyenda "no es una factura electrónica", y encuentra una imagen cuando hay logo.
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
├── index.html             # Única página, con las cinco vistas, los diálogos y la hoja de impresión
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar (desde el 2026-12-04, en lugar de PLAN.md)
├── docs/                  # Plan, decisiones y esta arquitectura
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
