# Arquitectura y sistema de diseño — Convertidor de PDF a Markdown

Última actualización: 2026-12-02 (implementación de la fase 1: `pdf_builder.js`, un PDF fijo cifrado y el código de error `browser_unsupported`)
Estado: refleja la propuesta técnica y de diseño de la fase 1, aprobada el 2026-12-02 (D-07 en `02-decisiones-tecnicas.md`). Cubre solo la fase 1. Las fases 2 y 3 tendrán su propia propuesta.

Fuentes: `01-plan-de-trabajo.md` (RF-01 a RF-09, RNF-01 a RNF-09), `02-decisiones-tecnicas.md` (D-01 a D-07) y `../../CLAUDE.md`.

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

La fase 1 no usa Three.js, Lottie, Inter ni Supabase. Tampoco `localStorage` ni ningún otro almacenamiento (RNF-02).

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

## 2. Componentes

```mermaid
flowchart TD
    HTML[index.html] --> MAIN[js/main.js<br/>interfaz y estados]
    MAIN --> TEXTS[js/texts.js<br/>textos visibles]
    MAIN --> READER[js/pdf_reader.js<br/>único módulo que conoce pdf.js]
    MAIN --> CONV[js/markdown_converter.js<br/>lógica pura]
    CONV --> SET[js/conversion_settings.js<br/>umbrales con nombre]
    READER --> PDFJS[(pdf.js por CDN<br/>hilo de lectura aparte)]
    TESTS[tests/] --> CONV
    TESTS --> READER
```

Reglas de la arquitectura (guía C.3):

- **La lógica no conoce la pantalla ni la librería.** `markdown_converter.js` recibe páginas en el formato propio de la sección 4 y devuelve texto. Se prueba sin PDF y sin pdf.js.
- **pdf.js queda detrás de un solo módulo.** `pdf_reader.js` es el único que la importa. Traduce sus errores a códigos propios; `main.js` nunca ve un error de la librería.
- **La interfaz no contiene reglas.** `main.js` solo muestra y recoge.
- **Una sola fuente por dato:** textos en `texts.js`, umbrales en `conversion_settings.js`, colores y medidas en los tokens de `styles.css`, versión de pdf.js en el `importmap`.

### Flujo de una conversión

1. La persona elige o suelta un archivo.
2. `main.js` lo valida: un solo archivo, extensión `.pdf` y cabecera `%PDF-`.
3. `pdf_reader.js` carga pdf.js bajo demanda, abre el documento y lee **página a página**. Tras cada página avisa del avance y libera la página.
4. `markdown_converter.js` arma el Markdown con todas las páginas.
5. `main.js` lo muestra en el área de texto editable.

### Códigos de error propios de `pdf_reader.js`

| Código | Cuándo | Aviso (sección 7.6) |
|---|---|---|
| `library_unavailable` | No se pudo descargar pdf.js | Sin librería |
| `invalid_pdf` | Archivo dañado o que no es un PDF | Dañado |
| `password_protected` | PDF con contraseña | Con contraseña (D-11) |
| `out_of_memory` | Fallo de memoria o del hilo de lectura | Sin memoria |
| `cancelled` | La persona canceló | Cancelado |

El PDF sin texto no es un error de lectura: lo decide `main.js` con el resultado (sección 5, RF-04).

## 3. Estructura de carpetas

La de 2.5 de `../../CLAUDE.md`. Archivos de la fase 1:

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

- `js/animations.js` no se crea en la fase 1: no hay animación hasta la fase 3.
- `js/config.js` no se crea: es solo para Supabase.
- `CREDITS.md` registra pdf.js y Font Awesome.
- Las muestras del titular no entran al repositorio. Los PDF de `tests/` se hacen para el proyecto, con contenido inventado y sin datos de nadie.

## 4. Modelo de datos

Todo vive en memoria mientras dura la página. Nada se guarda (RNF-02).

| Entidad | Campos |
|---|---|
| Trozo de texto | texto, posición x, posición y, ancho, tamaño de letra, identificador de fuente, si cierra línea |
| Página | número, ancho, alto, lista de trozos |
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
    }
    class PageData {
        pageNumber
        width
        height
        items
    }
    class ConversionResult {
        markdown
        sourceFileName
    }
    PageData "1" --> "*" TextItem
```

El identificador de fuente es el que da pdf.js (por ejemplo `g_d0_f1`). Distingue una fuente de otra; no dice si es negrita.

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

## 7. Sistema de diseño

### 7.1 Identidad

Sobria y de confianza. Una tarjeta central sobre un fondo liso con un degradado suave. El modo oscuro reutiliza los colores de la colección; el claro es nuevo. Sigue el modo del equipo con `prefers-color-scheme`, sin botón (RNF-07). El fondo 3D llega en la fase 3.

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
| 1 | Alguna falla, o no se ejecutó ninguna | D-11: opción 1 |
| 2 | Tiempo agotado (60 segundos), no se encontró Chrome o un puerto estaba ocupado | D-12: opción 2, convertir y avisar |

- Chrome se busca en su ruta de instalación habitual. Se puede pasar otra ruta como primer argumento.
- El lanzador solo detiene los procesos que arrancó. No toca otras ventanas de Chrome ni otros servidores.
- Para ver el detalle de un fallo en pantalla, la vía manual sigue valiendo: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

**Por qué así y no con `--dump-dom`:** comprobado el 2026-12-02 que `chrome --headless --dump-dom`, con y sin `--virtual-time-budget`, vuelca la página antes de que pdf.js termine en su hilo de lectura, y las pruebas de lectura quedarían sin resultado. Leer el título por el puerto de depuración espera en tiempo real.

Comprobado el 2026-12-02 con un prototipo temporal de este lanzador, Chrome 158 y `../dev_server.py`: resultado `PASS` en 1,6 segundos con una prueba que carga pdf.js y lee un PDF; código de salida 0; ningún proceso de Chrome quedó abierto.

### 8.5 Lo que esta vía no cubre

- **Un celular.** Chrome sin ventana en el computador no mide la memoria ni el tiempo de un teléfono.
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

## 10. Límites conocidos

- **RF-03 no se puede garantizar al 100 %.** Si el celular cierra la pestaña por falta de memoria, ninguna página web puede mostrar un aviso. El aviso cubre los fallos que el navegador sí comunica.
- **RF-07:** el texto del aviso al salir lo pone el navegador y no se puede cambiar. En Safari de iPhone ese aviso no es fiable.
- **Columnas:** un PDF a dos columnas puede salir con el texto mezclado.
- **Tablas, gráficas y diagramas** salen en la fase 1 como líneas sueltas. Son de la fase 2.
- **Reserva si el libro no cabe en la memoria de un celular:** leer el archivo por trozos en vez de entero. No se construye ahora; solo si la medición lo pide, y como decisión nueva.

## 11. Dudas de producto (resueltas)

El titular las respondió el 2026-12-02. La respuesta de cada una, con su texto literal, está en `02-decisiones-tecnicas.md`.

| N.º | Duda | Opciones | Afecta a | Respuesta |
|---|---|---|---|---|
| 1 | PDF protegido con contraseña | (1) aviso de que no se puede convertir, recomendada; (2) pedir la contraseña en la página | Paso 1.3: código `password_protected` y su texto |
| 2 | PDF con unas páginas con texto y otras escaneadas | (1) convertir lo que tiene texto, sin aviso, recomendada; (2) convertir y avisar de cuántas páginas no tenían texto | Paso 1.3: RF-04 |
| 3 | Elegir otro PDF con un resultado sin copiar ni descargar | (1) pedir confirmación antes de reemplazarlo, recomendada; (2) reemplazarlo sin preguntar | Paso 1.5 | D-13: opción 1 |
| 4 | Aviso al salir si se editó el texto después de copiar o descargar | (1) vuelve a avisar, recomendada; (2) no avisa más | Paso 1.5: RF-07 | D-14: opción 1 |
| 5 | Muestra visual antes de implementar | (1) no hace falta, recomendada; (2) muestra estática del modo claro y el oscuro, que exige autorizar la carpeta `docs/diseno/muestras/` | Paso 1.2 en adelante: estilos | D-15: opción 1 |

## 12. Queda fuera de este documento

- RF-10 a RF-16: formato, URL, índice, imágenes, tablas, notas al pie y fondo 3D.
- Cualquier almacenamiento, cuentas o servidor.
- OCR, varios PDF a la vez y lo demás de «Después» en el plan.
