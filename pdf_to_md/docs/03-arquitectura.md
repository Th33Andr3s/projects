# Arquitectura y sistema de diseño — Convertidor de PDF a Markdown

Última actualización: 2026-12-03 (pulido de D-38: sección 5.9 y resultado de la política de seguridad en la sección 6; antes, propuesta de la fase 2: lectura ampliada de pdf.js, formato, índice, imágenes, tablas y notas al pie; avisos de D-31 a D-33)
Estado: refleja la propuesta técnica y de diseño de la fase 1, aprobada el 2026-12-02 (D-07 en `02-decisiones-tecnicas.md`), y la de la fase 2, aprobada el 2026-12-03 (D-24), con las respuestas del titular a sus dudas (D-25 a D-29 y D-31 a D-33). La fase 2 está aprobada pero no implementada: lo que este documento dice de ella es el diseño. La fase 3 tendrá su propia propuesta.

Fuentes: `01-plan-de-trabajo.md` (RF-01 a RF-15, RNF-01 a RNF-09), `02-decisiones-tecnicas.md` (D-01 a D-07, D-24 a D-29 y D-31 a D-33) y `../../CLAUDE.md`.

En este documento, **comprobado** quiere decir que se ejecutó o se midió; **leído**, que se dedujo del código o de la documentación; **hipótesis**, que falta probarlo.

## 1. Stack y versiones

| Pieza | Versión | Licencia | Uso |
|---|---|---|---|
| HTML5, CSS3, JavaScript (módulos ES) | — | — | Toda la web. Sin frameworks ni compilación |
| pdf.js (`pdfjs-dist`), compilación `legacy` | 6.5.438 | Apache 2.0 | Leer el PDF en el navegador. Por jsDelivr |
| Font Awesome Free | 6.7.2 | Iconos CC BY 4.0, fuentes OFL 1.1, código MIT | Iconos. Por cdnjs |
| Deno | 2.9.8 | MIT | Solo desarrollo: formato y análisis. No se publica ni entra al repositorio |
| Python | 3.14 (el del equipo) | — | Solo desarrollo: `../dev_server.py` y el lanzador de pruebas |
| Chrome | El del equipo (158 el 2026-12-02) | — | Solo desarrollo: ejecutar las pruebas sin ventana |

Versiones y licencias verificadas el 2026-12-02 en el registro npm, en las publicaciones oficiales de GitHub de cada proyecto, en jsDelivr y en cdnjs.

Las fases 1 y 2 no usan Three.js, Lottie, Inter ni Supabase. Tampoco `localStorage` ni ningún otro almacenamiento (RNF-02).

**La fase 2 no añade ninguna pieza ni cambia ninguna versión** (D-24). Todo sale de pdf.js 6.5.438. Comprobado de nuevo el 2026-12-03: en el registro npm sigue siendo la última versión, no está retirada y su licencia es Apache 2.0; el archivo de la versión fijada sigue en jsDelivr.

### Carga de pdf.js

Las dos claves de 2.3 de `../../CLAUDE.md` van en el `importmap` de `index.html`:

```
"pdfjs": "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs",
"pdfjs/": "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/"
```

- La versión se escribe **solo ahí**. El resto de rutas sale de `import.meta.resolve("pdfjs/")`:
  - hilo de lectura: `legacy/build/pdf.worker.min.mjs`
  - mapas de caracteres: `cmaps/` (con `cMapPacked: true`)
  - fuentes estándar: `standard_fonts/`
  - decodificadores: `wasm/`
- Las tres rutas de recursos se declaran siempre, para que la librería no escriba advertencias en la consola (RNF-09). Solo se descargan si un PDF las necesita.
- La librería se carga **bajo demanda**, con `import("pdfjs")`, cuando la persona elige un PDF. La página inicial no la descarga.
- Peso: 131 KB la librería y 402 KB el hilo de lectura, comprimidos.
- Navegadores de la compilación `legacy`: Chrome 125 o posterior, Safari 18 o posterior, Firefox ESR. En uno más antiguo se muestra el aviso de navegador antiguo.

Comprobado el 2026-12-02 en Chrome 158 sin ventana, con el servidor del repositorio y una página temporal fuera del proyecto: la librería carga por el `importmap`, crea su hilo de lectura desde el CDN y devuelve el texto de un PDF hecho a mano, con posición y tamaño de letra, sin ninguna infracción de la política de la sección 6.

### Lectura ampliada (fase 2, D-24)

Desde la fase 2, `pdf_reader.js` lee de cada página, además del texto, la **lista de operaciones de dibujo**. De ahí salen los nombres reales de las fuentes, la posición de las imágenes y las líneas dibujadas.

| Qué | Cómo |
|---|---|
| Al abrir el documento | `fontExtraProperties: true` y `disableFontFace: true` |
| En cada página | Además del texto, `getOperatorList()` |

- `fontExtraProperties` hace que pdf.js entregue el nombre real de la fuente (`TimesNewRomanPS-BoldMT`, `Verdana-Italic`). Sin esa opción solo da «serif» o «sans-serif».
- `disableFontFace` evita que pdf.js intente cargar una tipografía desde el CDN cuando el PDF usa una fuente estándar no incrustada. Sin esa opción, la política de la sección 6 la bloquea y sale un error en la consola (RNF-09).

Comprobado el 2026-12-03 con sondas temporales fuera del repositorio, en Chrome 158 sin ventana, sobre las tres muestras del titular y un PDF inventado:

- Con `fontExtraProperties` llegan los nombres de fuente; sin ella, no.
- Las imágenes solo aparecen en la lista de operaciones: 3 en la muestra B y 7 en la C (4 son capas de la portada).
- Las 5 tablas de las muestras tienen líneas dibujadas.
- Con `disableFontFace: true`: cero errores de consola y cero infracciones de la política. Sin ella, el error con Helvetica no incrustada se reprodujo.
- Tiempo del libro (142 páginas) en escritorio, tres corridas: 446, 445 y 484 ms con solo texto; 772, 813 y 726 ms con la lectura ampliada.
- Un PDF inventado de 30 páginas con una imagen de 8,7 megapíxeles en cada una: de 0,06 s a unos 5 s (5,3, 5,5 y 4,6 s). pdf.js decodifica las imágenes aunque la web no las use.

No comprobado: el tiempo y la memoria en un celular, y la memoria que ocupan las imágenes dentro del hilo de lectura (sección 10).

## 2. Componentes

```mermaid
flowchart TD
    HTML[index.html] --> MAIN[js/main.js<br/>interfaz y estados]
    MAIN --> TEXTS[js/texts.js<br/>textos visibles y marcas]
    MAIN --> READER[js/pdf_reader.js<br/>único módulo que conoce pdf.js:<br/>texto, fuentes, imágenes y formas]
    MAIN --> CONV[js/markdown_converter.js<br/>lógica pura, orquesta]
    CONV --> REG[js/page_regions.js<br/>imágenes, figuras y tablas]
    CONV --> NOTES[js/footnotes.js<br/>llamadas y notas al pie]
    CONV --> INLINE[js/inline_text.js<br/>negrita, cursiva, URL, guiones e índice]
    CONV --> SET[js/conversion_settings.js<br/>umbrales y palabras con nombre]
    READER --> PDFJS[(pdf.js por CDN<br/>hilo de lectura aparte)]
    TESTS[tests/] --> CONV
    TESTS --> READER
```

`page_regions.js`, `footnotes.js` e `inline_text.js` son de la fase 2 (D-24). Son lógica pura, como `markdown_converter.js`: no conocen pdf.js ni la pantalla, y cada uno tiene su archivo de pruebas. Leen sus umbrales de `conversion_settings.js`. Se separan porque `markdown_converter.js` ya tiene 730 líneas; 2.5 de `../../CLAUDE.md` permite dividir la lógica en más archivos dentro de `js/`.

Reglas de la arquitectura (guía C.3):

- **La lógica no conoce la pantalla ni la librería.** `markdown_converter.js` recibe páginas en el formato propio de la sección 4 y devuelve texto. Se prueba sin PDF y sin pdf.js.
- **pdf.js queda detrás de un solo módulo.** `pdf_reader.js` es el único que la importa. Traduce sus errores a códigos propios; `main.js` nunca ve un error de la librería.
- **La interfaz no contiene reglas.** `main.js` solo muestra y recoge.
- **Una sola fuente por dato:** textos en `texts.js`, umbrales en `conversion_settings.js`, colores y medidas en los tokens de `styles.css`, versión de pdf.js en el `importmap`.

La fase 2 mantiene las cuatro reglas. Dos consecuencias:

- **Las marcas son textos.** `[Imagen: …]`, `[Imagen]` y `[Tabla: no se pudo reconstruir]` viven en `texts.js`. `main.js` se las pasa al conversor; la lógica no las escribe.
- **Las palabras que reconocen un título de figura o de tabla** (figura, tabla, cuadro, gráfico, ilustración y sus formas en inglés) viven en `conversion_settings.js`, escritas sin tildes y comparadas sin tildes.

### Flujo de una conversión

1. La persona elige o suelta un archivo.
2. `main.js` lo valida: un solo archivo, extensión `.pdf` y cabecera `%PDF-`.
3. `pdf_reader.js` carga pdf.js bajo demanda, abre el documento y lee **página a página**: el texto y, desde la fase 2, la lista de operaciones. Tras cada página avisa del avance y libera la página.
4. `markdown_converter.js` arma el Markdown con todas las páginas. Desde la fase 2 se apoya en `page_regions.js`, `footnotes.js` e `inline_text.js`.
5. `main.js` lo muestra en el área de texto editable, con los avisos que toquen (D-12 y D-29). Si coinciden los dos en el mismo PDF, se muestran los dos (D-32), en un solo recuadro de aviso y cada frase en su línea (D-33).

### Fallo suave por página (fase 2, D-29)

Si la lista de operaciones de una página no se puede leer, la conversión no se detiene:

- Esa página conserva su texto, convertido con las reglas de la fase 1. Pierde solo las marcas de imagen, las tablas y la negrita y cursiva.
- `pdf_reader.js` marca la página y el resultado lleva la cuenta de páginas afectadas.
- Al terminar, `main.js` muestra el aviso de 7.6 con el número real.
- Cancelar y la falta de memoria siguen como en la fase 1: no son fallos suaves.

### Códigos de error propios de `pdf_reader.js`

| Código | Cuándo | Aviso (sección 7.6) |
|---|---|---|
| `library_unavailable` | No se pudo descargar pdf.js | Sin librería |
| `browser_unsupported` | El navegador es demasiado antiguo para interpretar pdf.js | Navegador antiguo |
| `invalid_pdf` | Archivo dañado o que no es un PDF | Dañado |
| `password_protected` | PDF con contraseña | Con contraseña (D-11) |
| `out_of_memory` | Fallo de memoria o del hilo de lectura | Sin memoria |
| `cancelled` | La persona canceló | Cancelado |

El PDF sin texto no es un error de lectura: lo decide `main.js` con el resultado (sección 5, RF-04). La fase 2 no añade códigos de error: el fallo suave por página no es un error, es un aviso.

## 3. Estructura de carpetas

La de 2.5 de `../../CLAUDE.md`. Archivos de las fases 1 y 2:

```
pdf_to_md/
├── index.html
├── README.md
├── CONTEXTO.md
├── CREDITS.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md
├── css/
│   └── styles.css
├── js/
│   ├── main.js
│   ├── texts.js
│   ├── pdf_reader.js
│   ├── markdown_converter.js
│   ├── page_regions.js       # Fase 2
│   ├── footnotes.js          # Fase 2
│   ├── inline_text.js        # Fase 2
│   └── conversion_settings.js
├── tests/
│   ├── index.html            # Página de pruebas
│   ├── test_runner.js        # Ejecutor mínimo propio
│   ├── run_tests.py          # Lanzador sin ventana (sección 8)
│   ├── pdf_builder.js        # Arma PDF de prueba en memoria
│   ├── *.test.js             # Pruebas
│   └── password_protected.pdf # Único PDF fijo: cifrado, para el aviso de clave
└── assets/
    └── icons/
        └── favicon.ico
```

- Cada módulo nuevo de la fase 2 lleva su archivo `*.test.js` en `tests/`.
- `js/animations.js` no se crea en las fases 1 y 2: no hay animación hasta la fase 3.
- `js/config.js` no se crea: es solo para Supabase.
- `CREDITS.md` registra pdf.js y Font Awesome.
- Las muestras del titular no entran al repositorio. Los PDF de `tests/` se hacen para el proyecto, con contenido inventado y sin datos de nadie.

## 4. Modelo de datos

Todo vive en memoria mientras dura la página. Nada se guarda (RNF-02).

| Entidad | Campos |
|---|---|
| Trozo de texto | texto, posición x, posición y, ancho, tamaño de letra, identificador de fuente, si cierra línea. Fase 2: negrita (sí o no), cursiva (sí o no) |
| Página | número, ancho, alto, lista de trozos. Fase 2: lista de imágenes, lista de formas |
| Imagen (fase 2) | posición x, posición y, ancho, alto |
| Forma (fase 2) | posición x, posición y, ancho y alto de cada trazo relleno o trazado: bordes de tabla, cajas de diagramas, raya de las notas al pie |
| Resultado | Markdown, nombre del archivo original |

```mermaid
classDiagram
    class TextItem {
        text
        x
        y
        width
        fontSize
        fontId
        endsLine
        bold
        italic
    }
    class PageData {
        pageNumber
        width
        height
        items
        images
        shapes
    }
    class Box {
        x
        y
        width
        height
    }
    class ConversionResult {
        markdown
        sourceFileName
    }
    PageData "1" --> "*" TextItem
    PageData "1" --> "*" Box : images
    PageData "1" --> "*" Box : shapes
```

El identificador de fuente es el que da pdf.js (por ejemplo `g_d0_f1`). Distingue una fuente de otra; no dice si es negrita. Desde la fase 2, `pdf_reader.js` deduce la negrita y la cursiva del nombre real de la fuente y las entrega ya resueltas: el conversor nunca ve un nombre de fuente.

De las imágenes solo se guarda el recuadro que ocupan. Su contenido no se guarda, no se muestra y no sale del navegador (RNF-01, RNF-02).

Además de las páginas, la lectura y la conversión entregan dos cuentas para los avisos: páginas sin texto (D-12) y, desde la fase 2, páginas en las que no se pudo leer la lista de operaciones (D-29).

Estado de la interfaz, también solo en memoria: pantalla actual (sección 7.5) y si el resultado ya se copió o se descargó (RF-07).

## 5. Cómo se cumple cada requisito

| Requisito | Solución |
|---|---|
| RF-01 | Botón de archivo y zona para soltar. Un PDF a la vez. Si se sueltan varios, no se convierte ninguno y se avisa |
| RF-02 | Barra = páginas leídas / total, de 0 a 100 %. Cancelar destruye la tarea de lectura de pdf.js y vuelve a Inicio |
| RF-03 | Sin tope de tamaño. Lectura página a página, liberando cada una. Un fallo de memoria o del hilo de lectura se captura y muestra el aviso |
| RF-04 | Si ninguna página trae texto, aviso de escaneado y no se genera `.md` |
| RF-05 | Un área de texto editable con letra monoespaciada. Sirve para ver y para editar |
| RF-06 | Copiar con el portapapeles del navegador. Descargar como el nombre del PDF con `.md`. Ambos toman lo que hay en pantalla |
| RF-07 | Aviso del navegador al salir (`beforeunload`) mientras haya un resultado sin copiar ni descargar |
| RF-08 | Títulos, párrafos y listas con las reglas de 5.1 |
| RF-09 | Limpieza con las reglas de 5.2 |
| RF-10 | Negrita y cursiva por el nombre de la fuente (5.3). Aproximación |
| RF-11 | URL unidas sin espacio y regla C para los guiones (5.4). Aproximación |
| RF-12 | Índice como lista, sin puntos guía y con su número de página (5.5, D-25) |
| RF-13 | Una marca por imagen, con su pie de figura si lo tiene (5.6, D-27, D-28) |
| RF-14 | Tablas por líneas dibujadas, con respaldo por título (5.7). Aproximación |
| RF-15 | Llamadas y notas de Markdown, numeradas seguidas (5.8, D-26). Aproximación |
| RNF-01 | pdf.js no envía datos. La política de la sección 6 limita las conexiones a los dos CDN |
| RNF-02 | No se usa ningún almacenamiento |
| RNF-03 | Lectura en hilo aparte, página a página. El tiempo se mide con el libro |
| RNF-04 a RNF-07 | Sistema de diseño, sección 7 |
| RNF-08 | Todos los textos en `js/texts.js` |
| RNF-09 | Sin `console` en el código; rutas de recursos de pdf.js declaradas; política comprobada sin infracciones |

### 5.1 Reglas de títulos, párrafos y listas (RF-08)

- **Líneas:** los trozos con la misma altura de base forman una línea.
- **Cuerpo:** el tamaño de letra con más caracteres en el documento es el del cuerpo.
- **Título:** una línea con letra más grande que el cuerpo. También una línea corta y aislada en una fuente distinta de la del cuerpo. El nivel (`#`, `##`, `###`…) sale del tamaño: el más grande es el nivel 1.
- **Lista:** una línea que empieza con viñeta (`•`, `-`, `–`, `◦`, `▪`) o con número o letra seguidos de punto o paréntesis.
- **Párrafo:** las líneas seguidas con el interlineado normal se unen con un espacio. Un salto mayor abre un párrafo nuevo.

### 5.2 Reglas de limpieza (RF-09)

- **Encabezados y pies repetidos:** las líneas de la franja superior o inferior de la página que se repiten entre páginas (comparadas sin sus dígitos) se quitan.
- **Número de página:** un número aislado en esas franjas se quita.
- **Párrafo cortado entre páginas:** si una página termina sin signo de cierre y la siguiente empieza en minúscula, se unen.

Los umbrales de 5.1 y 5.2 (cuánto más grande es un título, alto de las franjas, en cuántas páginas debe repetirse una línea, tolerancias) son constantes con nombre en `conversion_settings.js`. Se ajustan con los PDF de prueba.

**Estas reglas son una hipótesis** hasta probarlas con las tres muestras del titular.

Las reglas de 5.3 a 5.8 son de la fase 2 (D-24 a D-29). El formato de salida de cada una es parte de lo aprobado. Su viabilidad se comprobó con sondas sobre las muestras; el conversor final no existe todavía, así que **sus umbrales son una hipótesis** hasta la prueba de Violeta. Los umbrales nuevos son constantes con nombre en `conversion_settings.js`.

### 5.3 Negrita y cursiva (RF-10) — `inline_text.js`

- Salen del nombre real de la fuente de cada trozo.
- No se marcan dentro de un título `#`.
- No se marcan cuando esa fuente es la del cuerpo del documento.

| Caso | Salida |
|---|---|
| Negrita | `**Supervisores.** Orientan…` |
| Cursiva | `el *jidoka*` |
| Las dos | `***ambas***` |

### 5.4 URL y palabras partidas (RF-11) — `inline_text.js`

- **URL:** una línea que acaba dentro de una URL (tras `/`, `.`, `-`, `_` y similares) se une con la siguiente sin espacio y sin quitar nada. Las muestras no traen anotaciones de enlace: las URL solo se pueden unir por el texto.
- **Guion a fin de línea, regla C:** el guion se quita solo si la palabra unida aparece en otra parte del mismo documento. Si no aparece, el guion se deja y las dos partes se unen sin espacio. No usa diccionario.

| Caso | Salida |
|---|---|
| URL en dos líneas | `https://www.toyota-global.com/company/…/change.html` |
| Guion real | `espacio-tiempo` |
| Palabra partida que aparece entera en otra parte | `información` |

Comprobado el 2026-12-03 con una sonda: en las tres muestras hay 14 líneas que acaban en guion y ninguna es una palabra partida; todas son guiones reales. Con la regla C, 11 de las 12 del libro salen bien; la que falla es una raya de inciso («técnicas-»). No se pudo medir con palabras partidas de verdad: se prueba con PDF inventados.

### 5.5 Índice (RF-12, D-25) — `inline_text.js`

- Se quitan los puntos guía.
- Cada entrada sale como un elemento de lista con viñeta y **conserva su número de página**.
- Una entrada escrita en dos líneas se une en una.

Salida: `- PRESENTACIÓN 7`

### 5.6 Imágenes y figuras (RF-13, D-27, D-28) — `page_regions.js`

- Una marca por imagen, en su lugar de lectura.
- Las capas superpuestas cuentan como una sola imagen.
- El pie de figura («Figura 1» y su texto) va dentro de la marca y no se repite fuera.
- **Sin pie de figura, la marca es `[Imagen]`** (D-28).
- **Figuras dibujadas** (diagramas y gráficas): todo su texto, incluidos los números de los ejes, se conserva justo después de la marca, en orden de lectura (D-27).
- Una «Nota.» bajo una figura o una tabla queda como párrafo normal, después de la marca.

| Caso | Salida |
|---|---|
| Con pie | `[Imagen: Figura 1. Línea de ensamble de camiones…]` |
| Sin pie | `[Imagen]` |

No dejan marca:

- Las imágenes diminutas (viñetas, adornos) y las que se repiten en el encabezado o el pie de cada página. Misma idea que RF-09.
- Una imagen que ocupa toda la página con texto encima (PDF escaneado con texto reconocido), para no repetir `[Imagen]` en cada página. Hipótesis: ninguna muestra lo tiene.

**RF-04 no cambia:** las marcas no cuentan como texto. Un PDF sin texto sigue dando el aviso de escaneado.

### 5.7 Tablas (RF-14) — `page_regions.js`

1. **Por líneas dibujadas.** Si las líneas de la página forman una rejilla, sale una tabla de Markdown.
2. **Respaldo por título.** Si un título dice «Tabla N» (o «Cuadro», «Table») y no hay una rejilla coherente, sale la marca `[Tabla: no se pudo reconstruir]` y el texto en orden de lectura.

Dentro de la tabla:

- El título de la tabla va antes, como texto.
- Las líneas de una misma celda se unen con un espacio; los párrafos de una celda, con `<br>`.
- El carácter `|` del contenido se escapa.
- **Encabezado:** si el PDF lo marca (una línea bajo la primera fila o una rejilla completa), la primera fila es el encabezado. Si no, el encabezado va vacío: Markdown exige uno.
- **Tope de formas por página** (constante con nombre): una página con miles de trazos, como un mapa, no se analiza como tabla.

Comprobado el 2026-12-03 con una sonda de 40 líneas: las 5 tablas de las muestras salieron bien armadas a partir de sus líneas.

### 5.8 Notas al pie (RF-15, D-26) — `footnotes.js`

- **Llamada:** un número pequeño y elevado pegado a una palabra.
- **Nota:** texto pequeño al pie de la página que empieza por ese número.
- **Numeración seguida en todo el documento** (`[^1]`, `[^2]`…), aunque en el PDF vuelva a 1 en cada capítulo. El número puede no coincidir con el del PDF. Markdown no admite dos notas con el mismo número.
- **Lugar:** cada nota se coloca antes del siguiente título, de cualquier nivel, o al final del documento si no hay más títulos. Ese es el «final de su sección» de RF-15.

Salida: `calentó[^1]` en el texto y `[^1]: Reicholf, Joseph, *L’émergence…*` antes del siguiente título.

### 5.9 Pulido tras la fase 2 (D-38)

Reglas que se añaden a 5.1, 5.4 y 5.6. Sus umbrales son constantes con nombre en `conversion_settings.js` y siguen siendo hipótesis hasta la prueba de Violeta.

- **Título del documento (E-003):** el primer bloque, si es un título por fuente (no por tamaño), de una sola línea y centrado en la página, es el nivel 1 y el resto baja un nivel (siempre que haya más títulos). Un título más grande justo debajo de un título con rótulo de sección («A. …», «2. …») queda un nivel por debajo de ese título.
- **Líneas centradas (E-004):** una línea centrada en la página (su punto medio a menos de 0,5 % del ancho de la página del medio, y a 4,5 tamaños de cuerpo o más del borde izquierdo de la página) forma su propio párrafo, y también la línea que le sigue. No cuenta si solo continúa una línea llena de arriba. Las líneas justificadas y las primeras líneas con sangría no cuentan.
- **Lista con letras seguidas (E-007):** dos líneas seguidas cuyas letras se siguen («a.» y «b.») son elementos de lista aunque parezcan una abreviatura («a. si.»). Una línea suelta sigue leyéndose como abreviatura. Límite: una lista de un solo elemento con una palabra corta («a. si.») se lee como abreviatura.
- **Entrada tras una URL completa (E-012):** tras una URL que termina en `/`, `?x=` o similar, una pieza cuya primera palabra lleva marca de URL y que trae un año entre paréntesis («AT&T. (2019).») es una entrada nueva, no el resto de la URL.
- **Corchete en un pie de figura (O-5):** un `]` dentro del pie sale como `\]` en la marca `[Imagen: …]`.

## 6. Privacidad y seguridad

- El PDF se lee con `file.arrayBuffer()` y se entrega a pdf.js. No hay ninguna petición de red con datos del PDF.
- Las únicas peticiones son descargas desde dos servidores: `cdn.jsdelivr.net` (pdf.js) y `cdnjs.cloudflare.com` (Font Awesome).
- El texto del PDF se muestra como valor de un área de texto, nunca como HTML (guía I.4, W-44).
- pdf.js 6.5.438 no usa `eval` (leído en su código publicado).

### Política de seguridad de contenido

Va en una etiqueta `meta` de `index.html`:

```
default-src 'none'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net blob:; worker-src blob:; style-src 'self' https://cdnjs.cloudflare.com; font-src https://cdnjs.cloudflare.com; img-src 'self' data: blob:; connect-src 'self' https://cdn.jsdelivr.net; base-uri 'none'; form-action 'none'
```

- `'unsafe-inline'` hace falta para el `importmap` y para el aviso de recarga que añade `../dev_server.py` en local.
- `connect-src 'self'` hace falta para la consulta de recarga de `../dev_server.py`.
- `blob:` hace falta porque pdf.js arranca su hilo de lectura desde otro origen con un envoltorio local.
- **Condición aprobada:** si la política produce algún error de consola, en local o publicada, se retira y se informa.

Comprobado el 2026-12-02 en Chrome 158 con una página temporal: cero infracciones al cargar pdf.js y leer un PDF. Falta comprobarlo con la página real y con Font Awesome.

**Quitar `'unsafe-inline'` (D-38): no se aplicó.** Comprobado el 2026-12-03 en Chrome con una copia del proyecto que sustituye `'unsafe-inline'` por el hash SHA-256 del `importmap` (`sha256-6Eu3mTVp5mvxDcpqTtDuK0zs/EtOg1q0fkg/lWWM8ic=`): el `importmap` funciona, pero `../dev_server.py` agrega a cada página HTML su propio script en línea y la política lo bloquea con un error de consola («Executing inline script violates the following Content Security Policy directive»). Eso incumple la condición de arriba en local. Publicada no se pudo comprobar (publica el titular), pero allí no existe ese script. Las salidas posibles son una decisión del titular, no de Damián.

### Fase 2: la política no cambia

- La lectura ampliada no añade peticiones de red ni cambia la política (D-24). Exige abrir el documento con `disableFontFace: true` (sección 1).
- Comprobado el 2026-12-03 con una sonda que usa la misma política: cero errores de consola y cero infracciones con las muestras A, B y C y un PDF inventado; peticiones solo a jsDelivr y al servidor local.
- **No comprobado: un PDF con imágenes JPEG 2000 o JBIG2.** pdf.js puede decodificarlas con WebAssembly (carpeta `wasm/`) y la política no lo permite expresamente. No había un PDF así para probarlo. **Es la primera comprobación de Damián en el paso 2.3.** Si sale un error de consola, vale la condición aprobada: la política se retira y se informa; cualquier otro ajuste es una decisión nueva del titular.
- Las marcas y las tablas son texto dentro del área de texto, nunca HTML. El `<br>` de una celda es texto del Markdown; la página no lo interpreta (guía I.4, W-44).

## 7. Sistema de diseño

### 7.1 Identidad

Sobria y de confianza. Una tarjeta central sobre un fondo liso con un degradado suave. El modo oscuro reutiliza los colores de la colección; el claro es nuevo. Sigue el modo del equipo con `prefers-color-scheme`, sin botón (RNF-07). El fondo 3D llega en la fase 3.

**La fase 2 no cambia el sistema de diseño** (D-24): no hay pantallas, componentes, colores ni estados nuevos, y no hace falta muestra visual. Solo añade textos (7.6). El aviso de D-29 usa el mensaje de estado de tipo aviso que ya existe (7.4), en el estado Resultado, igual que el de D-12. Cuando coinciden los dos (D-32), se muestran en un solo recuadro de aviso, cada frase en su línea: no cambia el HTML ni se añaden componentes (D-33).

### 7.2 Paleta

Los tokens se definen una sola vez en `:root` de `css/styles.css`, con nombres en snake_case (por ejemplo `--color_text`). Ningún color se escribe suelto en un componente.

| Función | Claro | Oscuro |
|---|---|---|
| Fondo | `#eef2f7` | `#0f1720` |
| Tarjeta | `#ffffff` | `#17212c` |
| Borde de tarjeta (decorativo) | `#d5dde6` | `#263443` |
| Zona para soltar | `#f5f8fc` | `#1b2735` |
| Campo | `#ffffff` | `#0f1720` |
| Pista de la barra | `#e2e8f0` | `#0f1720` |
| Texto | `#0f1720` | `#e8eef4` |
| Texto atenuado | `#4b5b6b` | `#9fb0c0` |
| Acento | `#1d4ed8` | `#60a5fa` |
| Texto sobre acento | `#ffffff` | `#0b1a33` |
| Borde de controles | `#64748b` | `#6a8094` |
| Foco | `#b45309` | `#fbbf24` |
| Éxito | `#166534` | `#4ade80` |
| Aviso | `#92400e` | `#fcd34d` |
| Error | `#b91c1c` | `#fda4af` |

Contrastes calculados el 2026-12-02 con la fórmula de WCAG 2.x:

| Par | Claro | Oscuro | Mínimo |
|---|---|---|---|
| Texto / tarjeta | 18,05 | 13,92 | 4,5 |
| Texto / fondo | 16,05 | 15,44 | 4,5 |
| Texto / campo | 18,05 | 15,44 | 4,5 |
| Texto / zona para soltar | 16,94 | 12,94 | 4,5 |
| Atenuado / tarjeta | 6,98 | 7,32 | 4,5 |
| Atenuado / fondo | 6,21 | 8,12 | 4,5 |
| Atenuado / zona para soltar | 6,55 | 6,80 | 4,5 |
| Acento / tarjeta | 6,70 | 6,40 | 4,5 |
| Texto sobre acento / acento | 6,70 | 6,83 | 4,5 |
| Éxito / tarjeta | 7,13 | 9,34 | 4,5 |
| Aviso / tarjeta | 7,09 | 11,29 | 4,5 |
| Error / tarjeta | 6,47 | 8,61 | 4,5 |
| Borde de control / tarjeta | 4,76 | 3,97 | 3 |
| Borde de control / campo | 4,76 | 4,41 | 3 |
| Borde de control / zona para soltar | 4,47 | 3,69 | 3 |
| Borde de control / pista | 3,86 | 4,41 | 3 |
| Acento (relleno) / pista | 5,44 | 7,10 | 3 |
| Foco / tarjeta | 5,02 | 9,75 | 3 |
| Foco / fondo | 4,47 | 10,81 | 3 |
| Foco / zona para soltar | 4,71 | 9,06 | 3 |

**Par que no cumple y cómo se evita:** foco contra acento (1,33 en claro y 1,52 en oscuro). El anillo de foco va separado 2 px del control (`outline-offset`), así siempre se ve contra la tarjeta, el fondo o la zona para soltar, nunca pegado al botón de acento.

Estos son los contrastes del diseño. Violeta los mide de nuevo sobre la página real (RNF-06).

### 7.3 Tipografía, iconos, espaciado y forma

- **Tipografía:** fuentes del sistema; no se descarga ninguna.
  - Interfaz: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
  - Markdown: `ui-monospace, "Cascadia Code", "SF Mono", Consolas, "Liberation Mono", monospace`
  - Escala: 0,8 / 0,9 / 1 / 1,25 / 1,6 rem. Pesos 400 y 600.
- **Iconos:** solo Font Awesome Free 6.7.2. Cada icono acompaña a un texto y se oculta a los lectores de pantalla. Ningún estado depende solo del color o del icono.
- **Espaciado:** escala de 4, 8, 12, 16, 24 y 32 px.
- **Forma:** radio de 16 px en la tarjeta y de 10 px en los controles. Ancho máximo de la tarjeta: 880 px.
- **Áreas pulsables:** 44 × 44 px como mínimo.

### 7.4 Componentes y estados

| Componente | Estados |
|---|---|
| Botón principal (acento) y secundario (borde) | Normal, foco, pulsado, deshabilitado |
| Zona para soltar | Normal, foco, con archivo encima, deshabilitada mientras convierte |
| Barra de progreso | De 0 a 100 %, con «página n de total» y el porcentaje en texto |
| Área de texto del resultado | Normal, foco |
| Mensaje de estado | Información, éxito, aviso y error: icono, texto y color |
| Pie de copyright | Texto exacto de 2.16 de `../../CLAUDE.md`, en texto atenuado |

### 7.5 Mapa de pantallas

Una sola página con cuatro estados.

```mermaid
stateDiagram-v2
    [*] --> Inicio
    Inicio --> Convirtiendo: elige o suelta un PDF válido
    Inicio --> Error: archivo no válido
    Convirtiendo --> Resultado: termina
    Convirtiendo --> Inicio: Cancelar
    Convirtiendo --> Error: escaneado, dañado, sin memoria o sin librería
    Error --> Convirtiendo: elige otro PDF
    Resultado --> Convirtiendo: Convertir otro PDF
```

| Estado | Qué se ve |
|---|---|
| Inicio | Título, frase de privacidad, zona para soltar y botón Elegir PDF |
| Convirtiendo | Barra, «página n de total» y Cancelar |
| Resultado | Área editable, Copiar, Descargar .md y Convertir otro PDF |
| Error | Mensaje junto a la zona para soltar, que sigue disponible |

Del estado Resultado a Convirtiendo: si el resultado no se copió ni se descargó, se pide confirmación antes de reemplazarlo (D-13).

### 7.6 Textos

Viven todos en `js/texts.js` o en `index.html`. Tono directo, de tú.

| Dónde | Texto |
|---|---|
| Título | Convertidor de PDF a Markdown |
| Subtítulo | Convierte un PDF en un archivo .md listo para una IA. El PDF no sale de tu equipo. |
| Zona para soltar | Suelta aquí un PDF o elígelo |
| Botones | Elegir PDF · Cancelar · Copiar · Descargar .md · Convertir otro PDF |
| Progreso | Convirtiendo: página {n} de {total} |
| Cancelado | Conversión cancelada. Puedes elegir otro PDF. |
| Resultado | Resultado en Markdown. Puedes editarlo. |
| Copiado | Copiado al portapapeles. |
| Descargado | Descargado como {nombre}.md. |
| No es PDF | Ese archivo no es un PDF. Elige un archivo .pdf. |
| Varios archivos | Solo se convierte un PDF a la vez. Suelta uno solo. |
| Escaneado | Este PDF es una imagen escaneada y no tiene texto, así que no se puede convertir. Prueba con un PDF en el que se pueda seleccionar el texto. |
| Dañado | No se pudo leer este PDF: el archivo está dañado o incompleto. |
| Sin memoria | Tu equipo no tiene memoria suficiente para convertir este PDF. Cierra otras pestañas o aplicaciones e inténtalo de nuevo, o usa un computador. |
| Sin librería | No se pudo cargar el lector de PDF. Revisa tu conexión a internet e inténtalo de nuevo. Tu PDF no se envió a ningún sitio. |
| Copia fallida | No se pudo copiar. Selecciona el texto y cópialo a mano. |
| Navegador antiguo | Tu navegador es muy antiguo para esta página. Actualízalo e inténtalo de nuevo. |

Textos de la fase 2, todos en `js/texts.js`:

| Dónde | Texto |
|---|---|
| Aviso de páginas sin imágenes ni tablas, dos o más páginas (D-29) | En {n} páginas no se pudieron leer las imágenes ni las tablas |
| Aviso de páginas sin imágenes ni tablas, una sola página (D-31) | En 1 página no se pudieron leer las imágenes ni las tablas |
| Marca de imagen con pie (RF-13) | [Imagen: {pie de figura}] |
| Marca de imagen sin pie (D-28) | [Imagen] |
| Marca de tabla no reconstruida (RF-14) | [Tabla: no se pudo reconstruir] |

- `{n}` es el número real de páginas. Con una sola página se usa el singular (D-31); con dos o más, el plural (D-29).
- Si en el mismo PDF coinciden este aviso y el de páginas sin texto (D-12), se muestran los dos (D-32), en un solo recuadro de aviso y cada frase en su línea (D-33).
- Las marcas no son textos de la interfaz: van dentro del `.md`. Viven en `texts.js` porque son texto visible en español que genera el JavaScript (RNF-08).

### 7.7 Responsividad y accesibilidad

- Móvil primero. Tamaños de prueba: 360 × 740, 390 × 844, 768 × 1024 y 1440 × 900. Sin desplazamiento horizontal en ninguno.
- Un solo `h1`. La barra es un elemento `progress` nativo con su etiqueta.
- Los cambios de estado se anuncian en una región de avisos. No se anuncia cada porcentaje.
- Todo se hace con teclado y el foco siempre se ve (RNF-05).
- La página sigue usable con el zoom al 200 %.
- Lo que no se pruebe con un lector de pantalla real se declara como no probado (guía D.3).

## 8. Calidad: formato, análisis y pruebas

### 8.1 Formato y análisis estático (Deno 2.9.8)

Deno se instala de forma portátil en una carpeta del usuario, **fuera del repositorio**, sin tocar el sistema. La descarga está autorizada en D-07.

| Dato | Valor |
|---|---|
| Origen | Publicación oficial `v2.9.8` de `denoland/deno` en GitHub |
| Archivo | `deno-x86_64-pc-windows-msvc.zip` |
| Peso | 42,9 MB |
| SHA-256 | `cba84b26e0df5ae7f74fc66b86a95b866872a86292ebd84fa1e959927edd93bf` |

Quien lo descargue comprueba el hash antes de usarlo y anota la ruta de instalación en la sección 6 de `../CONTEXTO.md`.

Comandos, desde la carpeta del proyecto:

```
deno fmt --no-config --check index.html css js tests
deno lint --no-config js tests
```

- Los dos deben terminar sin diferencias ni advertencias.
- Para aplicar el formato, el primero sin `--check`.
- `--no-config` evita crear un archivo de configuración en el repositorio.
- Deno no analiza CSS ni valida HTML. El CSS queda cubierto por el formateador y por la consola sin advertencias. La validación del HTML queda para el plan de pruebas de Violeta.

No comprobado: cómo deja Deno el HTML de este proyecto ni qué reglas marca. Se verá en el paso 1.2.

### 8.2 Qué se prueba

| Tipo | Con qué |
|---|---|
| Lógica de `markdown_converter.js` | Páginas escritas a mano en el formato de la sección 4. Sin PDF ni pdf.js |
| Lectura con `pdf_reader.js` | Unos pocos PDF mínimos de `tests/`: uno con título, párrafos y lista; uno de varias páginas con pie repetido y número de página; uno sin texto (RF-04); uno dañado |

Las pruebas de lectura descargan pdf.js del CDN: necesitan internet. Las de lógica, no.

**Fase 2:**

| Tipo | Con qué |
|---|---|
| Lógica de `page_regions.js`, `footnotes.js` e `inline_text.js` | Páginas escritas a mano, con negrita, cursiva, imágenes y formas. Un archivo `*.test.js` por módulo |
| Lectura ampliada con `pdf_reader.js` | PDF armados en memoria con `tests/pdf_builder.js`, que se amplía para dibujar líneas, poner una imagen y usar fuentes con nombre de negrita y de cursiva |
| Fallo suave por página | Una página cuya lista de operaciones falla: conserva su texto y suma uno a la cuenta del aviso |

- Cada regla lleva un caso que solo pasa si la regla se cumple, y un control negativo (guía H.1).
- Una prueba existente prohíbe literales con tilde fuera de `texts.js`. Las palabras de título de `conversion_settings.js` van sin tildes y la respetan.
- **Aciertos y fallos (criterio 4 de la fase 2):** los cuenta Violeta con las muestras, para RF-10, RF-11, RF-14 y RF-15. Referencia de las sondas del 2026-12-03, contada a mano donde se indica:

| Muestra | Lo que hay |
|---|---|
| B | 3 fotos y 2 figuras dibujadas, las 5 con pie; 2 tablas; unas 15 URL en las referencias (a mano) |
| C | Unas 80 notas al pie, con numeración que vuelve a 1 en cada capítulo; 3 tablas con rejilla (páginas 39, 105 y 126); índice en las páginas 4 a 6; portada y 3 imágenes sin pie |

**Orden para Damián:** la ampliación del lector (`pdf_reader.js` y `tests/pdf_builder.js`) va primero, dentro del paso 2.2, porque la usan los pasos 2.2, 2.3 y 2.4. La primera comprobación del paso 2.3 es la del PDF con JPEG 2000 o JBIG2 (sección 6).

### 8.3 Contrato de la página de pruebas

`tests/index.html` carga `tests/test_runner.js` y los archivos `*.test.js`. Al terminar:

- Muestra en la página cada prueba con su resultado y, si falla, el motivo.
- Pone el resultado en el **título de la página**:
  - `PASS 14/14` si todas pasan.
  - `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla.
- **Cero pruebas ejecutadas es `FAIL`.** Un error sin capturar o una promesa rechazada sin capturar también.

Las cifras son un ejemplo del formato.

### 8.4 Ejecutar las pruebas sin abrir un navegador a mano

Condición del titular en D-07. Un solo comando, desde la carpeta del proyecto:

```
python tests/run_tests.py
```

Lo que hace `tests/run_tests.py`, solo con la biblioteca estándar de Python:

1. Arranca `../dev_server.py` en el puerto **8137**, propio de este proyecto.
2. Arranca Chrome sin ventana, con un perfil temporal fuera del repositorio y el puerto de depuración **9237**:

   ```
   chrome.exe --headless --disable-gpu --no-first-run --user-data-dir=<carpeta temporal> --remote-debugging-port=9237 http://localhost:8137/tests/
   ```

3. Consulta cada medio segundo `http://127.0.0.1:9237/json/list`, que devuelve el título de la página abierta.
4. Cuando el título empieza por `PASS` o `FAIL`, lo imprime.
5. Detiene Chrome y el servidor que él mismo arrancó, y comprueba que terminaron.

| Código de salida | Significado |
|---|---|
| 0 | Todas las pruebas pasan |
| 1 | Alguna falla, o no se ejecutó ninguna |
| 2 | Tiempo agotado (60 segundos), no se encontró Chrome o un puerto estaba ocupado |

- Chrome se busca en su ruta de instalación habitual. Se puede pasar otra ruta como primer argumento.
- El lanzador solo detiene los procesos que arrancó. No toca otras ventanas de Chrome ni otros servidores.
- Para ver el detalle de un fallo en pantalla, la vía manual sigue valiendo: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

**Por qué así y no con `--dump-dom`:** comprobado el 2026-12-02 que `chrome --headless --dump-dom`, con y sin `--virtual-time-budget`, vuelca la página antes de que pdf.js termine en su hilo de lectura, y las pruebas de lectura quedarían sin resultado. Leer el título por el puerto de depuración espera en tiempo real.

Comprobado el 2026-12-02 con un prototipo temporal de este lanzador, Chrome 158 y `../dev_server.py`: resultado `PASS` en 1,6 segundos con una prueba que carga pdf.js y lee un PDF; código de salida 0; ningún proceso de Chrome quedó abierto.

### 8.5 Lo que esta vía no cubre

- **Un celular.** Chrome sin ventana en el computador no mide la memoria ni el tiempo de un teléfono. La lectura ampliada de la fase 2 cambia los dos: el criterio 5 de la fase 2 obliga a repetir la prueba del libro en un celular al cierre.
- **La pestaña de red** (RNF-01) y **la consola de la página real** (RNF-09): son revisiones aparte.
- **Otros navegadores.** Solo se ejecuta en Chrome.
- **El aviso al salir** (RF-07): lo muestra el navegador y exige una persona.

Quién comprueba cada uno lo fija el plan de trabajo.

## 9. Decisiones de arquitectura

Las aprobaciones están en `02-decisiones-tecnicas.md`. Aquí, el motivo técnico de cada una.

| Decisión | Motivo | Consecuencia |
|---|---|---|
| pdf.js 6.5.438 para leer PDF (D-07) | Lee en un hilo aparte, así la barra y Cancelar siguen vivos (RF-02). Da posición y tamaño de cada trozo de texto (RF-08, RF-09). Licencia permitida | La primera conversión necesita internet para bajar la librería. La versión queda fija; subirla es otra decisión |
| Compilación `legacy` | La normal exige navegadores del último año | Algo más de peso. Un iPhone con iOS 17 o anterior no puede usar la web |
| jsDelivr como CDN de pdf.js | Es el que ya usa el repositorio para Three.js | Un servidor externo menos en la fase 3 |
| Carga bajo demanda | La página inicial pesa poco | La primera conversión tarda un poco más |
| Deno 2.9.8 para formato y análisis (D-07) | Formatea JS, CSS y HTML con soporte estable, sin archivo de configuración y sin npm | No analiza CSS ni valida HTML |
| Política de seguridad de contenido | Refuerza RNF-01 con una garantía del navegador | Se retira si produce errores de consola |
| Fuentes del sistema, sin Inter | Evita una petición a Google en una web cuyo valor es la privacidad. Es lo que usa la colección | El aspecto de la letra cambia un poco de un equipo a otro |
| Ejecutor de pruebas propio en el navegador | 2.5 de `../../CLAUDE.md`: sin Node ni npm | Hay que mantenerlo; es pequeño |
| Lanzador `tests/run_tests.py` | Condición de D-07: ejecutar las pruebas sin abrir un navegador a mano | Un archivo de Python en `tests/`. Depende de que Chrome esté instalado |
| Sin tope de tamaño de archivo | RF-03 es decisión expresa del titular | La regla general de poner tope a las entradas (guía G.4) no se aplica aquí |

Alternativas descartadas para leer PDF: PDFium en WebAssembly (API de bajo nivel y binario de 4,6 MB), `unpdf` (sin hilo aparte: congela la página), MuPDF.js (licencia AGPL) y pdf-lib (no extrae texto). Para el formato: Biome (HTML experimental, 120,8 MB y archivo de configuración) y Prettier con ESLint (exigen npm, prohibido en 2.2).

### Fase 2 (D-24 a D-29 y D-31 a D-33)

| Decisión | Motivo | Consecuencia |
|---|---|---|
| Leer también la lista de operaciones de pdf.js (D-24) | Es la única vía que da el nombre real de las fuentes, la posición de las imágenes y las líneas dibujadas. Cubre RF-10, RF-13, RF-14 y RF-15 sin dependencias nuevas | El libro pasa de unos 0,45 s a unos 0,77 s en escritorio. Un PDF con muchas imágenes grandes tarda mucho más (sección 1). La barra y Cancelar siguen vivos |
| `disableFontFace: true` | Sin ella, una fuente estándar no incrustada produce un error de consola por la política (RNF-09) | No se vio ninguna en las sondas: la web no dibuja las páginas |
| Tablas por líneas dibujadas, con respaldo por título (D-24) | Las 5 tablas de las muestras tienen líneas y salieron bien. Pocos falsos positivos | Una tabla sin líneas y sin título no se detecta. Una tabla partida entre dos páginas sale como dos |
| Regla C para los guiones (D-24) | En las muestras, los 14 guiones a fin de línea son reales. Poco código y sin diccionario | Una palabra partida que no aparece entera en otra parte conserva el guion |
| Tres módulos nuevos de lógica pura (D-24) | `markdown_converter.js` ya tiene 730 líneas | Tres archivos más en `js/` y tres de pruebas en `tests/` |
| Marcas en `texts.js` y palabras de título en `conversion_settings.js` | Una sola fuente por dato; RNF-08 | `main.js` pasa las marcas al conversor |
| Fallo suave por página, con aviso (D-29) | Los fallos no son silenciosos (guía G.4); coherente con D-12 | Un texto más en `texts.js` |
| El aviso de D-29 tiene singular y plural (D-31) | Igual que el aviso de D-12 | El texto de `texts.js` cambia según el número de páginas |
| Si coinciden los avisos de D-12 y D-29, se muestran los dos (D-32) | Cada uno dice algo distinto y ninguno debe ocultar al otro | El estado Resultado puede mostrar dos avisos a la vez |
| Cuando coinciden, los dos avisos van en un solo recuadro de aviso, cada frase en su línea (D-33) | La página tiene un solo hueco de mensaje y la fase 2 no añade componentes | No cambia el HTML ni se añaden componentes |
| El índice conserva el número de página (D-25) | RF-12 solo pide quitar los puntos guía; el número ayuda a ubicar el capítulo en el PDF | — |
| Notas numeradas seguidas en todo el documento (D-26) | Siempre enlazan; Markdown no admite dos notas con el mismo número | El número puede no coincidir con el del PDF |
| El texto de las figuras dibujadas se conserva tras la marca (D-27) | El texto de las cajas es contenido útil para la IA | Los números de los ejes de una gráfica también salen |
| Imagen sin pie: `[Imagen]` (D-28) | Corta y clara para la IA | — |

Alternativas descartadas en la fase 2:

- **Origen de la estructura.** Solo texto y posiciones, como en la fase 1: no ve imágenes ni negritas. El árbol de etiquetas del PDF: las muestras A y B lo traen, pero el libro no, y es justo el documento con notas al pie e índice; obligaría a mantener dos caminos.
- **Tablas.** Por alineación del texto: confunde el diagrama de cajas de la muestra B con una tabla. Las dos vías a la vez: la más compleja, con los falsos positivos de la alineación.
- **Guiones.** Quitar siempre el guion: 12 errores en el libro («espaciotiempo»). Dejarlo siempre: mismo resultado que la regla C en las muestras, pero una palabra partida de verdad («informa-ción») quedaría siempre con guion.

Viabilidad de la fase 2 (guía C.5): **viable con condiciones**. Coste inicial, mensual y anual: 0. Condiciones: RF-10, RF-11, RF-14 y RF-15 siguen siendo aproximaciones, y el tiempo en un celular se vuelve a comprobar al cierre.

## 10. Límites conocidos

- **RF-03 no se puede garantizar al 100 %.** Si el celular cierra la pestaña por falta de memoria, ninguna página web puede mostrar un aviso. El aviso cubre los fallos que el navegador sí comunica.
- **RF-07:** el texto del aviso al salir lo pone el navegador y no se puede cambiar. En Safari de iPhone ese aviso no es fiable.
- **Columnas:** un PDF a dos columnas puede salir con el texto mezclado.
- **Tablas, gráficas y diagramas** salen en la fase 1 como líneas sueltas. Son de la fase 2.
- **Reserva si el libro no cabe en la memoria de un celular:** leer el archivo por trozos en vez de entero. No se construye ahora; solo si la medición lo pide, y como decisión nueva.

### Límites que añade la fase 2

- **Tablas sin líneas y sin título:** no se detectan y salen como líneas sueltas, igual que en la fase 1. Se cuentan como fallo en el informe de pruebas.
- **Tabla partida entre dos páginas:** sale como dos tablas.
- **Tablas del libro cortadas por el borde:** se ven cortadas en la página, pero el PDF sí trae ese texto y con la sonda salió entero. No se promete: el plan lo deja fuera.
- **Notas al pie que siguen en la página siguiente y notas sin llamada:** pueden quedar sueltas. Se cuentan.
- **Negrita y cursiva falsas** (texto engrosado o inclinado sin cambiar de fuente): no se detectan.
- **Figuras dibujadas sin pie y sin imagen:** no dejan marca; su texto sale como en la fase 1.
- **Palabras partidas con guion:** la regla C no se pudo medir con casos reales; ninguna muestra los tiene.
- **PDF con muchas imágenes grandes:** tarda bastante más, porque pdf.js decodifica cada imagen. En un celular será varias veces más que en escritorio (estimación, no medido).
- **Memoria de las imágenes en el hilo de lectura:** no se pudo medir. Sigue valiendo el aviso de equipo sin memoria (RF-03), con el límite ya descrito arriba.
- **Imágenes JPEG 2000 o JBIG2:** sin comprobar con la política de la sección 6.
- **Otros navegadores:** la lectura ampliada solo se probó en Chrome 158.

## 11. Dudas de producto

Las de la fase 1 están resueltas: el titular las respondió el 2026-12-02. La respuesta de cada una, con su texto literal, está en `02-decisiones-tecnicas.md`.

| N.º | Duda | Opciones | Afecta a | Respuesta |
|---|---|---|---|---|
| 1 | PDF protegido con contraseña | (1) aviso de que no se puede convertir, recomendada; (2) pedir la contraseña en la página | Paso 1.3: código `password_protected` y su texto | D-11: opción 1 |
| 2 | PDF con unas páginas con texto y otras escaneadas | (1) convertir lo que tiene texto, sin aviso, recomendada; (2) convertir y avisar de cuántas páginas no tenían texto | Paso 1.3: RF-04 | D-12: opción 2, convertir y avisar |
| 3 | Elegir otro PDF con un resultado sin copiar ni descargar | (1) pedir confirmación antes de reemplazarlo, recomendada; (2) reemplazarlo sin preguntar | Paso 1.5 | D-13: opción 1 |
| 4 | Aviso al salir si se editó el texto después de copiar o descargar | (1) vuelve a avisar, recomendada; (2) no avisa más | Paso 1.5: RF-07 | D-14: opción 1 |
| 5 | Muestra visual antes de implementar | (1) no hace falta, recomendada; (2) muestra estática del modo claro y el oscuro, que exige autorizar la carpeta `docs/diseno/muestras/` | Paso 1.2 en adelante: estilos | D-15: opción 1 |

### Dudas de la fase 2

El titular respondió las cinco primeras el 2026-12-03. La sexta la responde el plan. La séptima y la octava salieron al escribir este documento; el titular las respondió el mismo día. La novena salió al anotar D-31 y D-32; el titular la respondió también el mismo día.

| N.º | Duda | Respuesta |
|---|---|---|
| 1 | Índice: ¿se deja o se quita el número de página de cada entrada? | D-25: se deja |
| 2 | Notas al pie: ¿cómo se numeran si el PDF vuelve a 1 en cada capítulo? | D-26: seguidas en todo el documento |
| 3 | Figuras dibujadas: ¿qué se hace con el texto de dentro? | D-27: se conserva justo después de la marca, incluidos los números de los ejes |
| 4 | Imagen sin pie de figura: ¿qué marca deja? | D-28: `[Imagen]` |
| 5 | Página en la que no se pueden leer las imágenes ni las líneas: ¿aviso? | D-29: se convierte su texto y la web avisa |
| 6 | ¿Se repite la prueba del libro en un celular al cierre de la fase 2? | Sí: lo exige el criterio 5 de la fase 2 del plan |
| 7 | Texto del aviso de D-29 cuando es una sola página | D-31: el singular, «En 1 página no se pudieron leer las imágenes ni las tablas»; con dos o más, el plural de D-29 |
| 8 | Si en el mismo PDF coinciden el aviso de D-12 y el de D-29, ¿se muestran los dos o solo uno? | D-32: se muestran los dos |
| 9 | Cuando coinciden los dos avisos, ¿van en un solo recuadro con dos líneas o en dos recuadros separados? | D-33: en un solo recuadro de aviso, cada frase en su línea; no cambia el HTML ni añade componentes |

## 12. Queda fuera de este documento

- RF-16: el fondo 3D, de la fase 3.
- Un aviso en pantalla con el recuento de tablas o notas fallidas. El criterio 4 de la fase 2 pide informarlo en las pruebas, no en la web.
- El pulido pendiente: quitar `'unsafe-inline'` de la política (ver la sección 6). E-003, E-004, E-007, E-012 y O-5 se corrigieron en el pulido de D-38 (sección 5.9).
- Cualquier almacenamiento, cuentas o servidor.
- OCR, varios PDF a la vez y lo demás de «Después» en el plan.
