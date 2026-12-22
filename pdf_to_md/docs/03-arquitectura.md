# Arquitectura y sistema de diseño — Convertidor de PDF a Markdown

Última actualización: 2026-12-22 (desborde de las páginas legales con el texto al 200 % y `violeta_legal_claims.test.js`, en la sección 13; páginas legales del encargo de textos legales, en las secciones 3, 6, 8.1 y 13; antes, prueba permanente de un PDF con JavaScript incrustado, D-60, en el estado y en las secciones 3, 8.2 y 9, y D-61 en las secciones 6, 9 y 12; con dos frases puestas al día en las secciones 1 y 3; antes, puesta al día de D-57: la prueba del libro en un celular al cierre de la fase 2, en las secciones 1, 8.5, 9 y 11; antes, puesta al día de D-56: la web publicada y los criterios 5 y 6 de la fase 3, en el estado y en las secciones 6, 8.2, 8.5 y 10; antes, puesta al día de D-51: frases de antes de implementar en 5.2, 5.9, 6, 8.1 y 10, y árbol de la sección 3 con `tests/e2e/` y `docs/pruebas/`; antes, propuesta de la fase 3, D-50: fondo 3D con Three.js, con las respuestas D-42 a D-49; antes, pulido de D-38: sección 5.9 y resultado de la política de seguridad en la sección 6; antes, propuesta de la fase 2: lectura ampliada de pdf.js, formato, índice, imágenes, tablas y notas al pie; avisos de D-31 a D-33)
Estado: refleja la propuesta técnica y de diseño de la fase 1, aprobada el 2026-12-02 (D-07 en `02-decisiones-tecnicas.md`); la de la fase 2, aprobada el 2026-12-03 (D-24), con las respuestas del titular a sus dudas (D-25 a D-29 y D-31 a D-33); y la de la fase 3, aprobada el 2026-12-03 (D-50), con las respuestas del titular a sus dudas (D-42 a D-49). Las tres fases están implementadas y cerradas (D-22, D-37 y D-59), y el pulido terminó (D-40); sus resultados medidos están en los informes de `pruebas/`. En la fase 3, Violeta dio por buenos los criterios 1 a 4 (`pruebas/2026-12-03-fase-3.md`). El titular publicó la web el 2026-12-04 y dio su visto bueno a los tres `.md` (criterio 5). Con la web publicada, informó de que la consola no da ningún error y confirmó que, en un celular, Copiar funcionó (criterio 6) y el fondo se quedó quieto mientras convertía (D-49). Sus palabras están en `../CONTEXTO.md`, y el resumen, en 8.2. Lo que este documento dice de la fase 3 es el diseño aprobado, y el código lo sigue salvo lo anotado en el informe de Damián (`--color_scene` se define como `var(--color_accent)`, que vale lo mismo que la tabla de 7.8). El 2026-12-20, con el plan ya cerrado, se añadió una prueba de extremo a extremo (D-60, sección 8.2) y se anotó que la página no activa los scripts de los PDF (D-61, sección 6); el producto no cambió.

Fuentes: `01-plan-de-trabajo.md` (RF-01 a RF-16, RNF-01 a RNF-10), `02-decisiones-tecnicas.md` (D-01 a D-07, D-11 a D-16, D-21, D-22, D-24 a D-33, D-37 a D-51, D-56, D-57 y D-59 a D-61) y `../../CLAUDE.md`.

En este documento, **comprobado** quiere decir que se ejecutó o se midió; **leído**, que se dedujo del código o de la documentación; **hipótesis**, que falta probarlo.

## 1. Stack y versiones

| Pieza | Versión | Licencia | Uso |
|---|---|---|---|
| HTML5, CSS3, JavaScript (módulos ES) | — | — | Toda la web. Sin frameworks ni compilación |
| pdf.js (`pdfjs-dist`), compilación `legacy` | 6.5.438 | Apache 2.0 | Leer el PDF en el navegador. Por jsDelivr |
| Font Awesome Free | 6.7.2 | Iconos CC BY 4.0, fuentes OFL 1.1, código MIT | Iconos. Por cdnjs |
| Three.js (`three`) | 0.170.0 | MIT | Fase 3: el fondo 3D. Por jsDelivr |
| Deno | 2.9.8 | MIT | Solo desarrollo: formato y análisis. No se publica ni entra al repositorio |
| Python | 3.14 (el del equipo) | — | Solo desarrollo: `../dev_server.py`, el lanzador de pruebas y las pruebas de extremo a extremo de `tests/e2e/` |
| Chrome | El del equipo (158 el 2026-12-02) | — | Solo desarrollo: ejecutar las pruebas sin ventana |

Versiones y licencias verificadas el 2026-12-02 en el registro npm, en las publicaciones oficiales de GitHub de cada proyecto, en jsDelivr y en cdnjs.

Las fases 1 y 2 no usan Three.js. La fase 3 lo añade para el fondo (D-50). Ninguna fase usa Lottie, Inter ni Supabase. Tampoco `localStorage` ni ningún otro almacenamiento (RNF-02).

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

No medido: el tiempo y la memoria en un celular, y la memoria que ocupan las imágenes dentro del hilo de lectura (sección 10). Del celular consta lo que dijo el titular al cerrar la fase 2 (2026-12-03; criterio 5 de la fase 2, D-30 y D-37), con el libro de 142 páginas: «Fue muy rápido, menos de 5 segundos, la barra avanzo al 100» (`../CONTEXTO.md`, sección 2). No dijo si terminó completo o mostró el aviso; el criterio se cumple con cualquiera de los dos. No consta con qué celular ni navegador, y el tiempo es su apreciación, no una medición.

### Carga de Three.js (fase 3, D-50)

Es la versión que ya fija 2.3 de `../../CLAUDE.md` para todo el repositorio. No entra ninguna dependencia nueva al repositorio ni ningún servidor nuevo: sale de jsDelivr, como pdf.js.

Las dos claves de 2.3 se añaden al `importmap` de `index.html`, junto a las de pdf.js:

```
"three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
```

- La versión se escribe **solo ahí**.
- La librería se carga con `import("three")` **dentro** de `js/animations.js`, nunca con un `import` al inicio del archivo. Si el CDN falla, el convertidor no se entera: la web queda como hoy, sin fondo (2.10 de `../../CLAUDE.md`).
- Se descarga después de pintar la página, no antes.
- **Antes de cargarla se comprueba que hay WebGL**, con un lienzo de prueba. Sin WebGL no se descarga la librería ni se crea el dibujo.
- Peso: 207 KB comprimidos (1,3 MB sin comprimir) en cada primera visita, aunque no se convierta nada.

Verificado el 2026-12-03, dos veces (al proponer y al escribir este documento):

- Registro npm: `three` 0.170.0 existe, licencia MIT, no retirada, publicada el 2024-10-31. La última es 0.187.0. No se sube: 0.170.0 es la versión del repositorio y cambiarla es otra decisión.
- jsDelivr: `three.module.js` de 0.170.0 responde 200; 207.048 bytes comprimido con Brotli.
- Vulnerabilidades: consulta a OSV (`api.osv.dev`) para `three` 0.170.0: ninguna conocida.
- Leído en su código publicado: Three.js 0.170.0 no usa `eval` ni `new Function`.

Comprobado el 2026-12-03 con un prototipo temporal fuera del repositorio (copia del proyecto con un `animations.js` de prueba, Chrome 158 sin ventana, `../dev_server.py`, libro de 142 páginas del titular leído desde su equipo, sin copiarlo):

- **Con la política de la sección 6, sin tocarla:** cero errores, avisos e infracciones al cargar Three.js, dibujar y convertir el libro. Solo peticiones GET al servidor local, a jsDelivr y a cdnjs.
- **Con las banderas de las pruebas del proyecto (`--disable-gpu`)** WebGL funciona por software y la consola queda limpia.
- **Sin WebGL (`--disable-3d-apis`):** con la comprobación previa, cero mensajes y Three.js no se descarga. Sin ella, Three.js escribe 3 errores en la consola (RNF-09).
- **Se detiene:** 0 cuadros dibujados durante la conversión del libro; vuelve a moverse al mostrar el resultado.
- **Movimiento reducido:** dos capturas con un segundo de diferencia, idénticas. Sin esa preferencia, distintas.
- **Tiempo del libro**, mediana de 7 conversiones por serie (se descartan las 2 primeras):

| Serie | Sin tarjeta gráfica | Con tarjeta gráfica |
|---|---|---|
| Sin fondo | 1250 y 1238 ms | 1241 ms |
| Fondo detenido | 1322 y 1152 ms | 1203 ms |
| Fondo sin detener | 1399 ms | 1194 ms |

En ese computador no hay diferencia medible: las series varían entre sí unos 100 ms por ruido. Detener el fondo lo pide RF-16; donde puede pesar es en un celular (hipótesis, no medido).

**El prototipo no es el código final.** Las cifras de arriba son las del prototipo. Violeta midió sobre el código final, como fija D-48, en tres corridas: la mediana con fondo quedó dentro del rango sin fondo en las tres, con una diferencia entre medianas de -9 a +48 ms (`pruebas/2026-12-03-fase-3.md`). Es indicativo: Chrome sin ventana usa WebGL por software.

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
    MAIN --> ANIM[js/animations.js<br/>fondo 3D, fase 3:<br/>único módulo que conoce Three.js]
    ANIM --> THREE[(Three.js por CDN<br/>carga bajo demanda)]
    TESTS[tests/] --> CONV
    TESTS --> READER
    TESTS --> ANIM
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

### El fondo 3D (fase 3, D-50) — `animations.js`

Toda la animación vive en `js/animations.js` (2.10 de `../../CLAUDE.md`). Es el único módulo que conoce Three.js. Exporta tres funciones:

| Función | Qué hace |
|---|---|
| `shouldAnimate(conditions)` | La única regla. Pura: no toca la pantalla ni Three.js |
| `startBackground(canvas)` | Comprueba WebGL, carga Three.js, arma la escena y arranca |
| `setBackgroundConverting(converting)` | Avisa de que la conversión empieza o termina |

- **Una sola regla, pura y probada:** `shouldAnimate({ reducedMotion, pageHidden, converting, contextLost })` devuelve verdadero solo si las cuatro son falsas. Se prueba sin WebGL y sin cargar Three.js.
- **`main.js` solo hace tres llamadas:** arrancar el fondo, avisar al entrar al estado Convirtiendo y avisar al salir de él (a Resultado, a Error o a Inicio por Cancelar). Sigue sin contener reglas.
- **El convertidor no depende del fondo.** Si Three.js no carga, no hay WebGL o el dibujo falla, la conversión funciona igual y la consola queda limpia (RNF-09).

Cuándo se mueve y cuándo no:

| Situación | Qué pasa |
|---|---|
| Convirtiendo (RF-16) | Se **cancela el bucle de dibujo** (`requestAnimationFrame`); no basta con ocultarlo. El lienzo conserva el último cuadro. Vuelve a moverse al salir del estado Convirtiendo |
| Movimiento reducido (RNF-10) | Un solo cuadro quieto, como en la colección |
| Pestaña oculta (RNF-10) | Bucle cancelado |
| Sin WebGL | No hay fondo y Three.js no se descarga |
| Llega un PDF antes de que Three.js termine de bajar | La escena se arma al acabar la conversión |

Límites de la colección, que se mantienen: 30 cuadros por segundo como máximo, `pixelRatio` hasta 2, ajuste al cambiar el tamaño de la ventana, 16 piezas en escritorio y 8 en celular.

**Estado observable para las pruebas:** el lienzo lleva el atributo `data-animation`, con uno de tres valores.

| Valor | Significado |
|---|---|
| `off` | No hay fondo: sin WebGL, o la librería aún no cargó o no pudo cargar |
| `still` | Hay escena dibujada y el bucle está detenido |
| `running` | El bucle dibuja |

Violeta lo lee sin depender de la tarjeta gráfica.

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

La de 2.5 de `../../CLAUDE.md`, que pide `docs/pruebas/` en todo proyecto con pruebas, más la carpeta que su excepción autoriza solo en este proyecto: `tests/e2e/` (D-16). Archivos de las fases 1, 2 y 3, y la prueba que se añadió el 2026-12-20 (D-60):

```
pdf_to_md/
├── index.html
├── terms.html
├── privacy.html
├── README.md
├── CONTEXTO.md
├── CREDITS.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md
│   └── pruebas/              # Un informe de prueba por fecha (D-16)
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
│   ├── animations.js         # Fase 3
│   └── conversion_settings.js
├── tests/
│   ├── index.html            # Página de pruebas
│   ├── test_runner.js        # Ejecutor mínimo propio
│   ├── run_tests.py          # Lanzador sin ventana (sección 8)
│   ├── pdf_builder.js        # Arma PDF de prueba en memoria
│   ├── *.test.js             # Pruebas
│   ├── password_protected.pdf # Único PDF fijo: cifrado, para el aviso de clave
│   └── e2e/                  # Pruebas de extremo a extremo, en Python (D-16)
│       ├── cdp.py            # Arranca el servidor y Chrome sin ventana (puertos 8138 y 9238)
│       ├── pdf_factory.py    # Arma PDF inventados para estas pruebas
│       ├── test_acceptance.py           # La página real contra los criterios de aceptación
│       ├── test_phase_three_outside.py  # Paso 3.3 y checklist 2.11
│       └── test_embedded_javascript.py  # Un PDF con JavaScript no ejecuta nada (D-60)
└── assets/
    └── icons/
        └── favicon.ico
```

- Cada módulo nuevo de la fase 2 lleva su archivo `*.test.js` en `tests/`.
- `js/animations.js` se crea en la fase 3, con su archivo `tests/animations.test.js`. Las fases 1 y 2 no tienen animación.
- `js/config.js` no se crea: es solo para Supabase.
- `CREDITS.md` registra pdf.js y Font Awesome. En la fase 3 se le añade la fila de Three.js 0.170.0, MIT.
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

La fase 3 no cambia el modelo de datos. El fondo solo guarda en memoria sus cuatro condiciones (movimiento reducido, pestaña oculta, convirtiendo y contexto de dibujo perdido), y no guarda nada entre visitas.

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
| RF-16 | Tarjeta central (7.1) y fondo 3D con Three.js que cancela su bucle de dibujo mientras convierte (sección 2, 7.8, D-50) |
| RNF-01 | pdf.js no envía datos. La política de la sección 6 limita las conexiones a los dos CDN |
| RNF-02 | No se usa ningún almacenamiento |
| RNF-03 | Lectura en hilo aparte, página a página. El tiempo se mide con el libro |
| RNF-04 a RNF-07 | Sistema de diseño, sección 7 |
| RNF-08 | Todos los textos en `js/texts.js` |
| RNF-09 | Sin `console` en el código; rutas de recursos de pdf.js declaradas; política comprobada sin infracciones. Fase 3: WebGL se comprueba antes de cargar Three.js |
| RNF-10 | `shouldAnimate` (sección 2): con movimiento reducido, un solo cuadro quieto; con la pestaña oculta, bucle cancelado |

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

**Estas reglas ya no son una hipótesis.** Se probaron con las tres muestras del titular y la fase 1 está cerrada (D-22). Comprobado por Violeta: con la muestra A salen los títulos, las listas y ningún número de página; con la muestra B, los títulos y ningún número de página; con el libro, ningún número de página suelto ni encabezado repetido. La unión del párrafo cortado entre páginas se comprobó con un PDF inventado; no se contó sobre las muestras. Las pruebas siguen en verde tras la fase 3 (`pruebas/2026-12-03-fase-3.md`). Los ajustes posteriores a estas reglas están en 5.9.

Las reglas de 5.3 a 5.8 son de la fase 2 (D-24 a D-29). El formato de salida de cada una es parte de lo aprobado. Su viabilidad se comprobó con sondas sobre las muestras antes de implementar. La fase 2 ya está implementada y probada (D-37): los aciertos y fallos medidos con el conversor final están en los informes de `pruebas/`. Los umbrales nuevos son constantes con nombre en `conversion_settings.js`.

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

Reglas que se añaden a 5.1, 5.4 y 5.6. Sus umbrales son constantes con nombre en `conversion_settings.js`. Violeta las probó el 2026-12-03 (`pruebas/2026-12-03-pulido.md`): E-003, E-004, E-007, E-012 y O-5 quedaron corregidos, con las tres muestras y con PDF inventados, y el titular dio por bueno el pulido (D-40). Sigue como hipótesis, sin probar: una línea centrada entre márgenes distintos, y no sobre la página, no se reconocería como centrada; ninguna muestra lo tiene.

- **Título del documento (E-003):** el primer bloque, si es un título por fuente (no por tamaño), de una sola línea y centrado en la página, es el nivel 1 y el resto baja un nivel (siempre que haya más títulos). Un título más grande justo debajo de un título con rótulo de sección («A. …», «2. …») queda un nivel por debajo de ese título.
- **Líneas centradas (E-004):** una línea centrada en la página (su punto medio a menos de 0,5 % del ancho de la página del medio, y a 4,5 tamaños de cuerpo o más del borde izquierdo de la página) forma su propio párrafo, y también la línea que le sigue. No cuenta si solo continúa una línea llena de arriba. Las líneas justificadas y las primeras líneas con sangría no cuentan.
- **Lista con letras seguidas (E-007):** dos líneas seguidas cuyas letras se siguen («a.» y «b.») son elementos de lista aunque parezcan una abreviatura («a. si.»). Una línea suelta sigue leyéndose como abreviatura. Límite: una lista de un solo elemento con una palabra corta («a. si.») se lee como abreviatura.
- **Entrada tras una URL completa (E-012):** tras una URL que termina en `/`, `?x=` o similar, una pieza cuya primera palabra lleva marca de URL y que trae un año entre paréntesis («AT&T. (2019).») es una entrada nueva, no el resto de la URL.
- **Corchete en un pie de figura (O-5):** un `]` dentro del pie sale como `\]` en la marca `[Imagen: …]`.

## 6. Privacidad y seguridad

- El PDF se lee con `file.arrayBuffer()` y se entrega a pdf.js. No hay ninguna petición de red con datos del PDF.
- Las únicas peticiones son descargas desde dos servidores: `cdn.jsdelivr.net` (pdf.js y, desde la fase 3, Three.js) y `cdnjs.cloudflare.com` (Font Awesome).
- `terms.html` y `privacy.html` no piden nada a ninguno de los dos: solo su hoja de estilos y su favicon. Llevan la misma política de contenido (13).
- El texto del PDF se muestra como valor de un área de texto, nunca como HTML (guía I.4, W-44).
- pdf.js 6.5.438 no usa `eval` (leído en su código publicado).
- **Los scripts de los PDF no se activan (D-61).** `pdf_reader.js` abre el documento con `getDocument` y solo lee el texto, la lista de operaciones y los nombres de las fuentes. La página no usa el visor de pdf.js ni la opción `enableScripting`. Leído el 2026-12-20: en `js/` y en `index.html` no aparecen `enableScripting`, `getJSActions`, `eval(` ni `new Function`. Comprobado por Violeta con un PDF inventado: se convierte y no ejecuta nada (8.2).
- **Aviso GHSA-hq66-cqwq-w95j (CVE-2026-16633), alto:** afecta a `pdfjs-dist` desde 5.6.83 hasta antes de 6.2.108, con `enableScripting` activo y sin una política que restrinja `script-src`. No aplica a este proyecto: la versión fijada, 6.5.438, es posterior a la corrección, y la página no activa los scripts. Verificado el 2026-12-20 en GitHub Advisory Database y en OSV. La política de abajo no es la defensa: conserva `'unsafe-inline'` (D-39).

### Política de seguridad de contenido

Va en una etiqueta `meta` de `index.html`:

```
default-src 'none'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net blob:; worker-src blob:; style-src 'self' https://cdnjs.cloudflare.com; font-src https://cdnjs.cloudflare.com; img-src 'self' data: blob:; connect-src 'self' https://cdn.jsdelivr.net; base-uri 'none'; form-action 'none'
```

- `'unsafe-inline'` hace falta para el `importmap` y para el aviso de recarga que añade `../dev_server.py` en local.
- `connect-src 'self'` hace falta para la consulta de recarga de `../dev_server.py`.
- `blob:` hace falta porque pdf.js arranca su hilo de lectura desde otro origen con un envoltorio local.
- **Condición aprobada:** si la política produce algún error de consola, en local o publicada, se retira y se informa.

Comprobado el 2026-12-02 en Chrome 158 con una página temporal: cero infracciones al cargar pdf.js y leer un PDF. Comprobado después con la página real, en local y con Font Awesome cargado desde cdnjs: cero errores y avisos de consola al cargar, en claro y en oscuro, y al convertir las muestras A, B y C; las peticiones van solo al propio sitio, a jsDelivr y a cdnjs; y la política bloquea los envíos a otros sitios (informes de Violeta, de `pruebas/2026-12-02-fase-1.md` a `pruebas/2026-12-03-fase-3.md`; responsable técnico, sobre el commit 4461e55, en `../CONTEXTO.md`). No comprobado por separado: que cada icono se dibuje en la página del proyecto. Web publicada (D-49): el titular la publicó el 2026-12-04 e informó de que no sale ningún error en la consola (sus palabras, en 8.2). No consta con qué navegador ni con qué PDF.

**Quitar `'unsafe-inline'` (D-38): no se aplicó.** Comprobado el 2026-12-03 en Chrome con una copia del proyecto que sustituye `'unsafe-inline'` por el hash SHA-256 del `importmap` (`sha256-6Eu3mTVp5mvxDcpqTtDuK0zs/EtOg1q0fkg/lWWM8ic=`): el `importmap` funciona, pero `../dev_server.py` agrega a cada página HTML su propio script en línea y la política lo bloquea con un error de consola («Executing inline script violates the following Content Security Policy directive»). Eso incumple la condición de arriba en local. Publicada no se pudo comprobar (publica el titular), pero allí no existe ese script. El titular decidió dejar la política como está (D-39).

### Fase 2: la política no cambia

- La lectura ampliada no añade peticiones de red ni cambia la política (D-24). Exige abrir el documento con `disableFontFace: true` (sección 1).
- Comprobado el 2026-12-03 con una sonda que usa la misma política: cero errores de consola y cero infracciones con las muestras A, B y C y un PDF inventado; peticiones solo a jsDelivr y al servidor local.
- **No comprobado: un PDF con imágenes JPEG 2000 o JBIG2.** pdf.js puede decodificarlas con WebAssembly (carpeta `wasm/`) y la política no lo permite expresamente. La comprobación estaba prevista para el paso 2.3 y no consta en ningún informe ni commit: la fase 2 se cerró sin ella (D-37) y Violeta la dejó como no cubierta, por no tener un PDF así (`pruebas/2026-12-03-fase-2.md`, sección 7). Lo único visto de esa carpeta: con las muestras A y C, pdf.js descarga `qcms_bg.wasm` desde jsDelivr y la consola queda sin mensajes (responsable técnico, cierre de la fase 2, en `../CONTEXTO.md`); eso no prueba JPEG 2000 ni JBIG2. Si sale un error de consola, vale la condición aprobada: la política se retira y se informa; cualquier otro ajuste es una decisión nueva del titular.
- Las marcas y las tablas son texto dentro del área de texto, nunca HTML. El `<br>` de una celda es texto del Markdown; la página no lo interpreta (guía I.4, W-44).

### Fase 3: la política no cambia

- El fondo no cambia la política (D-39 y D-50). Three.js sale de `cdn.jsdelivr.net`, que `script-src` ya permite.
- **Una petición más al abrir la página:** la descarga de Three.js desde jsDelivr. Hasta la fase 2, la página inicial solo pedía Font Awesome. No lleva datos del PDF: RNF-01 no cambia.
- Comprobado el 2026-12-03 con el prototipo de la sección 1 y la política actual: cero errores, avisos e infracciones al cargar Three.js, dibujar y convertir el libro.
- Sigue valiendo la condición aprobada: si la política produce algún error de consola, en local o publicada, se retira y se informa.
- **La política en la web publicada (D-49):** el titular publicó la web el 2026-12-04 e informó de que no sale ningún error en la consola y de que todo funciona bien; después, de que funciona bien en el celular, sin errores (sus palabras, en 8.2). No consta otra comprobación de la web publicada.

## 7. Sistema de diseño

### 7.1 Identidad

Sobria y de confianza. Una tarjeta central sobre un fondo liso con un degradado suave. El modo oscuro reutiliza los colores de la colección; el claro es nuevo. Sigue el modo del equipo con `prefers-color-scheme`, sin botón (RNF-07). El fondo 3D es de la fase 3 (7.8).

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

Una sola página con cuatro estados (las dos páginas legales, sección 13, no forman parte de este mapa).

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

### 7.8 Fondo 3D (fase 3, D-42 y D-50)

**Motivo (D-42):** hojas con renglones y signos `#` en contorno, translúcidos, que flotan despacio. Son el PDF y el Markdown. El titular lo eligió tras ver cuatro capturas del prototipo, en claro y en oscuro, a 1440 × 900 y a 390 × 844.

- **Es decoración.** No lleva información, no recibe clics ni foco y se oculta a los lectores de pantalla (`aria-hidden="true"`).
- **El aspecto sin fondo es el de hoy.** El degradado del `body` se queda y la tarjeta sigue opaca. Sin WebGL, sin la librería o con el fondo detenido, la página se ve y se usa igual.
- **No cambia nada más del sistema de diseño:** ni pantallas, ni componentes de la tarjeta, ni textos. `js/texts.js` no cambia.
- **Sin destello** al terminar la conversión. Otros proyectos de la colección lo tienen; RF-16 no lo pide.
- **Sin Lottie ni Inter.**

En el HTML: un `<canvas id="scene_canvas" class="scene_canvas" aria-hidden="true">` al inicio del `body`. En el CSS: `.scene_canvas` fijo, a pantalla completa y sin recibir clics; `.page` por encima.

**Los colores de la escena son tokens de CSS, no valores del JavaScript.** Es el primer proyecto de la colección con modo claro, y el fondo debe cambiar con el modo del equipo (RNF-07). `animations.js` los lee de los tokens.

| Token | Claro | Oscuro |
|---|---|---|
| `--color_scene` | `#1d4ed8` (el acento) | `#60a5fa` (el acento) |
| `--scene_opacity` | 0,22 | 0,40 |

Contraste de una pieza contra el color de fondo, calculado el 2026-12-03 con la fórmula de WCAG 2.x (la pieza mezclada con el fondo según su opacidad): **1,40 en claro y 2,18 en oscuro**. Es bajo a propósito: es decoración y no lleva información (guía D.3). **Ningún contraste de 7.2 cambia**, porque todo el texto está sobre la tarjeta opaca.

Estados del fondo:

| Estado | Qué se ve |
|---|---|
| Sin fondo (`off`) | El degradado de hoy |
| Quieto (`still`) | Las piezas dibujadas, sin moverse: mientras convierte, con movimiento reducido o con la pestaña oculta |
| En movimiento (`running`) | Las piezas flotan despacio |

Cuándo pasa de uno a otro lo fija la sección 2.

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
deno fmt --no-config --check index.html terms.html privacy.html css js tests
deno lint --no-config js tests
```

- Los dos deben terminar sin diferencias ni advertencias.
- Para aplicar el formato, el primero sin `--check`.
- `--no-config` evita crear un archivo de configuración en el repositorio.
- Deno no analiza CSS ni valida HTML. El CSS queda cubierto por el formateador y por la consola sin advertencias. La validación del HTML no se ha hecho: no hay un validador instalado y los informes de `pruebas/` la dan como no ejecutada.

Comprobado: `deno fmt --check` y `deno lint` terminan sin diferencias ni advertencias sobre el HTML, el CSS, el JavaScript y las pruebas del proyecto. Lo ejecutó Violeta en la fase 1 (2026-12-02; 12 y 9 archivos), en el pulido y en la fase 3 (2026-12-03), y Damián lo informa en sus entregas (`../CONTEXTO.md`).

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

**Orden para Damián:** la ampliación del lector (`pdf_reader.js` y `tests/pdf_builder.js`) va primero, dentro del paso 2.2, porque la usan los pasos 2.2, 2.3 y 2.4. La comprobación del PDF con JPEG 2000 o JBIG2, prevista como primera del paso 2.3, no consta hecha (sección 6).

**Fase 3:**

| Tipo | Con qué |
|---|---|
| Lógica de `animations.js` | `tests/animations.test.js`: `shouldAnimate` con sus cuatro condiciones. Sin WebGL y sin cargar Three.js, así `tests/index.html` no carga la librería |
| El fondo en la página real | Pruebas de extremo a extremo de Violeta, leyendo `data-animation` del lienzo |

- **Movimiento reducido se emula en los dos sentidos.** Chrome sin ventana hereda de Windows `prefers-reduced-motion: reduce` en este equipo. Sin emular la preferencia, el fondo parece roto o la prueba pasa sin vigilar nada.
- Con las banderas del lanzador (`--disable-gpu`) WebGL funciona por software y las pruebas no se rompen: con el código final pasan 186 de 186 y 183 de 183 (`pruebas/2026-12-03-fase-3.md`).

Cómo se comprueba cada criterio de la fase 3:

| Criterio | Cómo | Quién |
|---|---|---|
| 1. Quieto al convertir | `data-animation` pasa a `still` y no se dibuja ningún cuadro durante la conversión del libro | Violeta |
| 1. No más lenta (D-48) | 7 conversiones del libro con fondo y 7 sin él, alternadas. Pasa si la mediana con fondo queda dentro del rango de las conversiones sin fondo, de la más rápida a la más lenta | Violeta |
| 2. Movimiento reducido | Emulando la preferencia: dos capturas con un segundo de diferencia, iguales. Sin la preferencia, distintas | Violeta |
| 3. Checklist 2.11 | Punto por punto, con evidencia | Violeta |
| 4. Sección 6 del plan | Pruebas de extremo a extremo con las muestras A, B y C | Violeta |
| 5. Tres `.md` | Lectura del titular | Titular |
| 6. Copiar en celular (D-21) | Web publicada en `https` | Titular o responsable técnico |
| Consola de la web publicada, con la política (D-49) | Abrir la web publicada, convertir una muestra y revisar la consola | Titular o responsable técnico |
| El fondo en un celular (D-49) | Celular real con la web publicada: el fondo se ve y se queda quieto mientras convierte | Titular o responsable técnico |

**Resultado de las cuatro filas que no comprueba Violeta (2026-12-04).** Las comprobó el titular. Sus palabras, con la pregunta de cada una, están en `../CONTEXTO.md` (sección 2).

| Fila | Lo que dijo el titular |
|---|---|
| 5. Tres `.md` | «Visto bueno», a la pregunta de si lo daba a los tres `.md` de las muestras A, B y C |
| 6. Copiar en celular | «Sí, las dos», a la pregunta de si, en el celular y con la web publicada, Copiar funcionó y el fondo se quedó quieto mientras convertía |
| Consola de la web publicada | «ya subi los cambios y no sale ningun error en consola, y todo funciona bien». Después: «Si funciona bien en movil sin errores» |
| El fondo en un celular | El mismo «Sí, las dos» de la fila 6: el fondo se quedó quieto mientras convertía |

Es lo que informó el titular; no consta otra comprobación de la web publicada. No consta con qué celular, navegador ni PDF, ni si la consola mostró avisos. No se midió nada: el tiempo, la batería y la fluidez del fondo en un celular siguen sin medir (sección 10).

**Orden de entrega de la fase 3:** Damián hace los pasos 3.2 y 3.3 (sección 8.6) → Violeta prueba → el titular sube los commits (publica él) → el titular o el responsable técnico hacen las comprobaciones en la web publicada y el titular da el visto bueno a los tres `.md` → cierre. GitHub Pages puede tardar hasta 10 minutos en mostrar lo nuevo (2.8 de `../../CLAUDE.md`).

**Después del cierre (2026-12-20, D-60):**

| Tipo | Con qué |
|---|---|
| Un PDF con JavaScript incrustado no ejecuta nada | `tests/e2e/test_embedded_javascript.py`: la página real convierte un PDF inventado que lleva el mismo guion en 20 acciones `/S /JavaScript` (apertura y acciones del documento, árbol de nombres, eventos de la página, un campo de formulario y un enlace) |

- Se ejecuta aparte, desde la carpeta del proyecto: `python tests/e2e/test_embedded_javascript.py`. No entra en `python tests/run_tests.py` (8.4). Usa `tests/e2e/cdp.py`, con los puertos 8138 y 9238, y necesita internet (D-10).
- Son tres pruebas. La primera comprueba que el PDF lleva el guion y que pdf.js lo reconoce (`hasJSActions()`), para que un resultado limpio no se deba a un PDF mal formado. La segunda es el control: ejecuta el mismo guion a propósito en la página y comprueba que la prueba lo ve. La tercera convierte el PDF: el Markdown es el título y la frase del PDF, la página no cambia, no hay peticiones del guion ni diálogos, la consola no trae errores ni avisos (se descartan los mensajes que mencionan `beforeunload`) y solo hay peticiones GET al servidor local, a jsDelivr y a cdnjs.
- El PDF se arma dentro de la prueba, en una carpeta temporal: no es un archivo de `tests/`.
- Resultado de Violeta (2026-12-20, `pruebas/2026-12-20-prueba-permanente-js-incrustado.md`): 3 de 3 pasan, en dos corridas. Con una copia del proyecto alterada para ejecutar el JavaScript del PDF, la tercera cae y las otras dos siguen pasando (guía H.1).
- No cubre: el exploit real del aviso GHSA-hq66-cqwq-w95j, otros navegadores, un celular, la web publicada ni otras vías de un PDF malicioso (`pruebas/2026-12-20-js-incrustado-en-pdf.md`, sección 5).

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

- **Un celular.** Chrome sin ventana en el computador no mide la memoria ni el tiempo de un teléfono. La lectura ampliada de la fase 2 cambia los dos: por eso el criterio 5 de la fase 2 pedía repetir la prueba del libro en un celular al cierre (D-30). El titular la repitió el 2026-12-03, al cerrar la fase 2 (D-37); lo que dijo está en la sección 1, «Lectura ampliada».
- **La pestaña de red** (RNF-01) y **la consola de la página real** (RNF-09): son revisiones aparte.
- **Otros navegadores.** Solo se ejecuta en Chrome.
- **El aviso al salir** (RF-07): lo muestra el navegador y exige una persona.
- **La web publicada** (fase 3, D-21 y D-49): Copiar con `https`, la consola con la política de la sección 6, y el fondo en un celular. Publica el titular, que las comprobó el 2026-12-04 (resultado en 8.2).

Quién comprueba cada uno lo fija el plan de trabajo.

### 8.6 Cambios de la fase 3, archivo por archivo (pasos 3.2 y 3.3)

Paso 3.2, dentro del proyecto:

| Archivo | Cambio |
|---|---|
| `js/animations.js` (nuevo) | Toda la animación (sección 2) |
| `index.html` | Las dos claves de Three.js en el `importmap` (sección 1) y el lienzo al inicio del `body` (7.8) |
| `css/styles.css` | Tokens `--color_scene` y `--scene_opacity` en claro y oscuro; `.scene_canvas`; `.page` por encima (7.8) |
| `js/main.js` | Tres llamadas (sección 2). Ninguna regla |
| `tests/animations.test.js` (nuevo) | Pruebas de `shouldAnimate` (8.2) |
| `CREDITS.md` | Fila de Three.js 0.170.0, MIT |
| `README.md` | Solo el párrafo de la descripción, con el texto exacto de D-46 |

Paso 3.3, fuera del proyecto. Son los únicos archivos de la raíz que toca la fase, y cada uno con el texto exacto que aprobó el titular: se escribe solo eso.

| Archivo | Cambio | Texto exacto en |
|---|---|---|
| `../../CLAUDE.md`, tabla 2.12 | Fila de `pdf_to_md`, entre `password_generator` y `quotes_and_bills` | D-43 |
| `../../CLAUDE.md`, árbol de 2.4 | Línea `├── pdf_to_md/`, entre `├── password_generator/` y `├── quotes_and_bills/` | D-45 |
| `../../index.html` (portal) | Tarjeta al final de la lista, después de la de `generator_barcodes_qr` | D-44 y el bloque de abajo |
| `../../.gitignore` | Al final: una línea en blanco, el comentario `# Caché de Python de las pruebas` y la línea `__pycache__/` | D-47 |

Los archivos de la raíz del repositorio se escriben aquí como `../../…`, igual que `../../CLAUDE.md` en el resto de este documento.

Marcado exacto de la tarjeta del portal (D-44). El icono `fa-file-pdf` es el que ya usa la página del proyecto:

```html
        <li class="project_card">
          <a class="project_link" href="./pdf_to_md/">
            <span class="project_icon" aria-hidden="true"
              ><i class="fa-solid fa-file-pdf"></i
            ></span>
            <span class="project_name">Convertidor de PDF a Markdown</span>
            <span class="project_description"
              >Convierte un PDF en un archivo .md listo para una IA, sin que
              salga de tu equipo.</span
            >
          </a>
        </li>
```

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

Viabilidad de la fase 2 (guía C.5): **viable con condiciones**. Coste inicial, mensual y anual: 0. Condiciones: RF-10, RF-11, RF-14 y RF-15 siguen siendo aproximaciones, y el tiempo en un celular se vuelve a comprobar al cierre. Esa comprobación se hizo: el titular repitió el libro en un celular el 2026-12-03, al cerrar la fase 2 (D-37); lo que dijo está en la sección 1, «Lectura ampliada». El tiempo no se midió con reloj.

### Fase 3 (D-42 a D-50)

Decisión importante: con qué se hace el fondo. Alternativas comparadas (plantilla 20.2 de la guía):

| Criterio | A. Three.js 0.170.0 (colección) | B. Sin librería (lienzo 2D o CSS) | C. Three.js, archivo minificado |
|---|---|---|---|
| Ajuste al objetivo | RF-16 pide el estilo de la colección: es este | Imita el 3D, no es el de la colección | Igual que A |
| Complejidad | Baja: 13 proyectos ya lo hacen así | Media: perspectiva a mano | Igual que A |
| Rendimiento | 207 KB comprimidos (medido) | 0 KB | 139 KB comprimidos (medido) |
| Coste | 0 | 0 | 0 |
| Mantenimiento | El mismo patrón en todo el repositorio | Código propio distinto al resto | Rompe la URL fijada en 2.3 |
| Escalabilidad | No aplica | No aplica | No aplica |
| Seguridad | Mismo servidor que pdf.js; política sin cambios | Ninguna petición más | Igual que A |
| Curva de aprendizaje | Ninguna | Baja | Ninguna |
| Compatibilidad | Sin WebGL, la web sigue igual | Total | Igual que A |
| Ecosistema y licencia | MIT | — | MIT |
| Margen de crecimiento | No hace falta | No hace falta | No hace falta |

**Aprobada: A (D-50).** Es lo que pide RF-16 y lo que permite 2.2 de `../../CLAUDE.md`. B ahorra 207 KB pero deja este proyecto distinto al resto. C obliga a cambiar 2.3 en todos los proyectos a la vez.

| Decisión | Motivo | Consecuencia |
|---|---|---|
| Three.js 0.170.0 para el fondo (D-50) | Es el estilo de la colección que pide RF-16 y la versión que fija 2.3 | Cada primera visita descarga 207 KB más, aunque no se convierta nada. Una petición más a jsDelivr al abrir la página, sin datos del PDF. 0.170.0 es de octubre de 2024 y la última es 0.187.0: no se sube, es la versión del repositorio; sin vulnerabilidades conocidas |
| `import("three")` dentro de `animations.js` (D-50) | Si el CDN falla, el convertidor no se entera (2.10) | El fondo aparece un momento después de pintarse la página |
| Comprobar WebGL antes de crear el dibujo (D-50) | Sin esa comprobación, Three.js escribe 3 errores en la consola (RNF-09) | Sin WebGL tampoco se descarga la librería |
| Al convertir se cancela el bucle de dibujo (D-50) | RF-16: el fondo se detiene de verdad, no solo se oculta | El lienzo conserva el último cuadro |
| Una sola regla pura, `shouldAnimate` (D-50) | Se prueba sin WebGL ni Three.js (guía C.3 y H.1) | `tests/index.html` no carga la librería |
| `data-animation` en el lienzo (D-50) | Las pruebas leen el estado sin depender de la tarjeta gráfica | Un atributo más en el HTML |
| Colores de la escena en tokens de CSS (D-50) | Primer proyecto de la colección con modo claro: el fondo cambia con el modo del equipo (RNF-07). Una sola fuente por dato | `animations.js` lee los tokens; no lleva colores escritos |
| La política de seguridad no cambia (D-39, D-50) | Three.js sale de un servidor que ya está permitido | — |
| Sin destello, Lottie ni Inter (D-50) | RF-16 no los pide (guía A.3, principio 3) | — |
| Motivo: hojas con renglones y signos `#` (D-42) | Elección del titular sobre las capturas del prototipo | — |
| Criterio 1 con series alternadas y mediana (D-48) | El ruido entre series iguales es de unos 100 ms sobre 1250: una corrida contra otra no dice nada | Violeta hace 14 conversiones del libro |
| Comprobaciones en la web publicada (D-49) | Es la primera vez que la web se publica con su política y su fondo | Dos filas más en «Criterios que no comprueba Violeta» del plan |

Viabilidad de la fase 3 (guía C.5): **viable**. Coste inicial, mensual y anual: 0. Trabajo estimado: dentro de las 3 a 6 horas del plan (estimación).

### Después del cierre (2026-12-20)

| Decisión | Motivo | Consecuencia |
|---|---|---|
| Prueba permanente de un PDF con JavaScript incrustado (D-60) | Vigila que la conversión no ejecute nada de lo que trae el PDF | Un archivo más en `tests/e2e/`. Se ejecuta aparte y necesita internet |
| La página no activa los scripts de los PDF (D-61) | pdf.js se usa solo para leer. Ejecutar el JavaScript de un PDF no aporta nada a la conversión y es la vía del aviso GHSA-hq66-cqwq-w95j | Usar el visor de pdf.js, activar `enableScripting` o bajar `pdfjs-dist` por debajo de 6.2.108 es una decisión nueva del titular |

## 10. Límites conocidos

- **RF-03 no se puede garantizar al 100 %.** Si el celular cierra la pestaña por falta de memoria, ninguna página web puede mostrar un aviso. El aviso cubre los fallos que el navegador sí comunica.
- **RF-07:** el texto del aviso al salir lo pone el navegador y no se puede cambiar. En Safari de iPhone ese aviso no es fiable.
- **Columnas:** un PDF a dos columnas puede salir con el texto mezclado.
- **Tablas, gráficas y diagramas:** en la fase 1 salían como líneas sueltas. Desde la fase 2 (D-37), las tablas con líneas dibujadas salen como tablas de Markdown (5.7), y las gráficas y los diagramas con pie de figura dejan su marca `[Imagen: …]` con su texto después (5.6). Medido por Violeta con las muestras: 5 de 5 tablas, y las 5 figuras de la muestra B con su marca y su pie (`pruebas/2026-12-03-fase-2.md`). Lo que sigue sin reconocerse está abajo, en «Límites que añade la fase 2».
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

### Límites que añade la fase 3

- **El fondo en un celular real:** tiempo, batería y fluidez sin medir. Lo que consta es lo que dijo el titular el 2026-12-04, con la web publicada: el fondo se quedó quieto mientras convertía y la web funciona bien en el celular, sin errores (8.2).
- **La web publicada:** la consola con la política de seguridad y Copiar con `https` constan solo por lo que informó el titular el 2026-12-04 (8.2). No se anotó con qué navegador, celular ni PDF, y no hay ninguna prueba automática sobre la web publicada: las del proyecto corren en local (8.4 y 8.5).
- **Otros navegadores:** el fondo solo se probó en Chrome 158.
- **Las cifras del prototipo son indicativas.** No es el código final.
- **El aspecto** se juzgó sobre cuatro capturas del prototipo. Las capturas estaban en una carpeta temporal y no entran al repositorio: el titular revisa el aspecto final sobre la web construida.
- **Peso:** 207 KB más en cada primera visita, aunque no se convierta nada.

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
| 6 | ¿Se repite la prueba del libro en un celular al cierre de la fase 2? | Sí: lo exige el criterio 5 de la fase 2 del plan (D-30). El titular la repitió al cerrar la fase 2 (D-37) |
| 7 | Texto del aviso de D-29 cuando es una sola página | D-31: el singular, «En 1 página no se pudieron leer las imágenes ni las tablas»; con dos o más, el plural de D-29 |
| 8 | Si en el mismo PDF coinciden el aviso de D-12 y el de D-29, ¿se muestran los dos o solo uno? | D-32: se muestran los dos |
| 9 | Cuando coinciden los dos avisos, ¿van en un solo recuadro con dos líneas o en dos recuadros separados? | D-33: en un solo recuadro de aviso, cada frase en su línea; no cambia el HTML ni añade componentes |

### Dudas de la fase 3

El titular respondió las siete el 2026-12-03, antes de aprobar la propuesta (D-50). El texto literal de cada respuesta está en `02-decisiones-tecnicas.md`.

| N.º | Duda | Respuesta |
|---|---|---|
| 1 | Motivo del fondo: (1) hojas con renglones y signos `#`; (2) puntos de luz; (3) hojas lisas | D-42: opción 1 |
| 2 | Muestra antes de implementar | El titular vio las cuatro capturas del prototipo y eligió el motivo con ellas (D-42). No se crea `docs/diseno/muestras/` |
| 3 | Texto exacto de la fila de la tabla 2.12 de `../../CLAUDE.md` | D-43: aprobado |
| 4 | Texto, icono y posición de la tarjeta del portal | D-44: aprobados |
| 5a | Añadir `├── pdf_to_md/` al árbol de 2.4 de `../../CLAUDE.md` | D-45: sí |
| 5b | Nueva descripción del `README.md` del proyecto | D-46: aprobada |
| 5c | Añadir `__pycache__/` al `.gitignore` de la raíz | D-47: sí |
| 6 | Cómo se juzga «no es más lenta» en el criterio 1 | D-48: series alternadas de 7 conversiones; pasa si la mediana con fondo queda dentro del rango sin fondo |
| 7 | Comprobaciones en la web publicada: la consola con la política, y el fondo en un celular | D-49: se añaden a «Criterios que no comprueba Violeta» |

## 12. Queda fuera de este documento

- De la fase 3: el destello al terminar la conversión, Lottie, Inter, cambiar la versión de Three.js, tocar la política de seguridad y guardar algo entre visitas.
- Un aviso en pantalla con el recuento de tablas o notas fallidas. El criterio 4 de la fase 2 pide informarlo en las pruebas, no en la web.
- Quitar `'unsafe-inline'` de la política: el titular decidió dejarlo (D-39, sección 6). E-003, E-004, E-007, E-012 y O-5 se corrigieron en el pulido de D-38 (sección 5.9).
- Cualquier almacenamiento, cuentas o servidor.
- OCR, varios PDF a la vez y lo demás de «Después» en el plan.
- Activar los scripts de los PDF o usar el visor de pdf.js (D-61).

## 13. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 13.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Convertidor de PDF a Markdown», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Las dos páginas repiten la etiqueta `meta` de la política de seguridad de contenido y la de `color-scheme` de `index.html` (sección 6): una sola política por proyecto. Siguen el modo claro u oscuro del equipo con los tokens de `:root`; la hoja no restablece los márgenes del texto, así que el bloque lo hace con `:where` para no subir la especificidad. `deno fmt` también las formatea (`CLAUDE.md` 2.17, 8.1).
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 13.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 13.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Claro | 18,04 | 6,98 | 6,70 | 5,02 |
| Oscuro | 13,92 | 7,32 | 6,40 | 9,74 |

### 13.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la estructura de `tests/` está en la sección 3). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita fuera de la política de seguridad de contenido.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

Dos pruebas de `tests/e2e/test_phase_three_outside.py` (no entran en `run_tests.py`) se llevaron a la estructura y al pie aprobados, sin aflojar nada: `test_structure_of_2_5` exige y admite `terms.html` y `privacy.html` en la raíz, y `test_copyright_footer_is_exact_and_at_the_end_of_the_card` espera el pie de dos párrafos (copyright y enlaces, con cualquier salto de línea entre `<p` y `class`, porque `deno fmt` lo parte).

El orden de `TEST_FILES` importa en este proyecto: `legal_pages.test.js` y `violeta_legal_claims.test.js` van antes de `pdf_reader.test.js`. Con la prueba al final, la suite termina en «FAIL 1: uncaught: aborted» (reproducido dos veces), porque la prueba «cancelling while reading graphics is not hidden» deja una promesa rechazada sin atender, que el navegador avisa cuando algo tarda después. Es un hallazgo previo a este encargo, no corregido aquí (ver el informe de entrega).

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 13.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión. Las páginas son claras por defecto, pero con el modo oscuro del equipo el papel podría salir con texto claro: es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (la regla global); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó. Del modo claro y oscuro, la suite solo ve el que toma el navegador.
