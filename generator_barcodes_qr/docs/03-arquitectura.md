# Arquitectura — Generador de códigos QR y de barras

Última actualización: 2026-12-22

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original. La sección 9 es nueva (fase 5 del encargo 2).

## 4. Cómo se codifica

Toda la lógica vive en funciones puras, sin tocar la pantalla, para probarla con valores conocidos:

- `js/qr_encoder.js`: de un texto a una matriz de módulos (`true` = negro).
- `js/barcode_encoder.js`: de un texto a una lista de barras y espacios con su ancho en módulos, más el texto legible.
- `js/code_renderer.js`: de una matriz o de una lista de barras a un dibujo neutro (rectángulos y textos en módulos) y de ahí a un SVG o a un PNG (vía `<canvas>`). La hoja de impresión de "Varios a la vez" la arma `main.js` con esos mismos SVG y la hoja de estilos.

### 4.1 QR
1. **Modo:** numérico si todo son dígitos, alfanumérico si todo está en los 45 caracteres de ese modo (mayúsculas, dígitos, espacio y `$ % * + - . / :`), y bytes (UTF‑8) en cualquier otro caso. No se usa ECI: los lectores actuales asumen UTF‑8 y así los QR salen más cortos.
2. **Versión:** la menor (1 a 40) cuya capacidad para ese modo y nivel alcance, según la tabla de capacidades del estándar.
3. **Datos:** indicador de modo (4 bits), contador de caracteres (su largo depende de la versión), los datos empaquetados según el modo, terminador, relleno a byte y los bytes de relleno `0xEC` y `0x11` alternados hasta llenar.
4. **Corrección:** los datos se parten en bloques según la tabla de versión y nivel; a cada bloque se le calculan sus códigos Reed‑Solomon en GF(256) con el polinomio `0x11D`, con el generador del grado que pide el bloque. Luego se intercalan datos y códigos como manda el estándar.
5. **Matriz:** patrones de búsqueda, separadores, patrones de alineación (según la versión), líneas de sincronía, módulo oscuro, reservas de formato y versión; los bits se colocan en zigzag de dos columnas de derecha a izquierda saltando las zonas reservadas.
6. **Máscara:** se prueban las 8 máscaras, se calcula la penalización con las cuatro reglas (corridas, bloques 2×2, patrones parecidos al de búsqueda y proporción de oscuros) y se elige la de menor puntaje.
7. **Formato y versión:** 15 bits de formato (nivel y máscara) con su código BCH y la máscara `0x5412`, escritos en los dos lugares; para versiones 7 o más, 18 bits de versión con su BCH.

### 4.2 Code 128
- Dos juegos: B (mayúsculas, minúsculas y símbolos, un carácter por símbolo) y C (pares de dígitos, dos por símbolo). El juego A no se usa: solo sirve para caracteres de control, que no se admiten, y todo lo imprimible cabe en B y C. Para elegir entre B y C se usa programación dinámica, que da siempre la cantidad mínima de símbolos (cada cambio de juego cuesta un símbolo); si empatan, se queda en B.
- Dígito de control: `(valor de inicio + Σ posición × valor) mod 103`. Luego la parada (patrón de 13 módulos). Ancho total: `11 × (n + 2) + 13` módulos.
- Caracteres fuera del ASCII imprimible (tildes, eñe) se rechazan con aviso: Code 128 no los lleva.

### 4.3 EAN‑13, EAN‑8 y UPC‑A
- Dígito de control: suma de los dígitos en posiciones impares más tres veces los de posiciones pares (contando desde la derecha del número sin control), y lo que falte para la decena.
- EAN‑13: el primer dígito no se dibuja; decide la paridad (L o G) de los seis de la izquierda según la tabla; los seis de la derecha van en R. Guardas `101`, `01010`, `101`; 95 módulos. UPC‑A es un EAN‑13 con primer dígito 0 y texto de 12 dígitos. EAN‑8: cuatro en L y cuatro en R, 67 módulos.
- Texto legible debajo con el primer dígito a la izquierda de la primera guarda, como en los empaques.

### 4.4 Code 39 e ITF‑14
- Code 39: 43 caracteres más el asterisco de inicio y fin, cada uno con 9 elementos (3 anchos, en proporción 3 a 1 con los finos) y un espacio fino entre caracteres. Las minúsculas se pasan a mayúsculas antes de codificar y se avisa. Sin dígito de control (no es obligatorio y los lectores no lo esperan por defecto).
- ITF‑14: 14 dígitos (13 más control, calculado como en EAN), codificados por pares entrelazados (barras del primero, espacios del segundo), inicio de cuatro módulos finos y fin de barra ancha, espacio fino y barra fina (proporción 3 a 1), con un marco portador de 5 módulos alrededor, como se usa en cajas. Mide 135 módulos de símbolo.

### 4.5 Dibujo
- SVG con `viewBox` en módulos y `shape-rendering="crispEdges"`, un `<rect>` blanco de fondo y un solo `<path>` negro con todos los módulos o barras, para que pese poco. El texto legible va en `<text>` con fuente monoespaciada del sistema.
- PNG: se dibuja el mismo contenido en un `<canvas>` al tamaño pedido con el módulo en píxeles enteros (para que no se vean bordes grises) y se exporta con `toBlob`.
- Hoja de impresión: rejilla de etiquetas en `@media print`, con márgenes de 1 cm, y `page-break-inside: avoid` en cada etiqueta.

### 4.6 Valores de comprobación
La fase 2 corre una prueba automática en Node (los módulos no tocan la pantalla) y además se leen con un celular. Desde la fase 5 del encargo 2 (2026-12-06) estos valores se prueban en `tests/`, en el navegador y sin Node (sección 9); la lectura con un celular sigue siendo del titular:
- QR `"HELLO WORLD"` en 1‑M: modo alfanumérico, 16 palabras de datos `20 5B 0B 78 D1 72 DC 4D 43 40 EC 11 EC 11 EC 11` y 10 de corrección `C4 23 27 77 EB D7 E7 E2 5D 17` (ejemplo público de referencia del tutorial de Thonky, con 196 en el primer byte de corrección; se confirma además leyendo el QR con un celular), matriz de 21×21, patrones de búsqueda en las tres esquinas, 15 bits de formato que coinciden con la tabla para M y la máscara elegida.
- GF(256): `multiply(0x53, 0x8C)` → `0x01` y `multiply(0x02, 0x8E)` → `0x01` (pares inversos); el generador de grado 10 empieza por `1, 216, 194, 159, 111, 199, 94, 95, 113, 157, 193`.
- Selección de versión: 25 caracteres alfanuméricos en L → versión 1; 26 → versión 2; 2.953 bytes en L → versión 40; 2.954 → aviso. Un texto con tildes ("Año") → modo bytes, 4 bytes.
- Penalización de máscara: una matriz de 21×21 toda blanca suma 798 por corridas, 1.200 por bloques de 2×2 y 90 por proporción (0 % de negros: el múltiplo de 5 más cercano al 50 % está a 45, o sea 9 pasos de 10); un tablero de ajedrez da 0.
- EAN‑13: `770200400350` → control `8`, `7702004003508`; `400638133393` → `1`; `7702004003507` → aviso "el dígito de control debería ser 8". EAN‑8: `9638507` → `4`. UPC‑A: `03600029145` → `2`. ITF‑14: `1770200400350` → `5`.
- EAN‑13 `7702004003508` dibuja 95 módulos, empieza en `101` y la paridad de la izquierda para el primer dígito 7 es `L G L G L G`.
- Code 128 `"A"` → inicio B (104), valor 33, control `(104 + 33) mod 103 = 34`; `"1234567890"` → inicio C, cinco pares, control `(105 + 1·12 + 2·34 + 3·56 + 4·78 + 5·90) mod 103`; `"AB123456CD"` → cambia a C para `123456` y vuelve a B (10 símbolos contra 11 solo en B), mientras que `"AB1234CD"` empata y se queda en B; `"Año"` → aviso.
- Code 39 `"ABC-123"` → 9 caracteres con asteriscos, `9 × 15 + 8 = 143` módulos de ancho (15 por carácter con proporción 3 a 1, más 8 espacios entre caracteres); `"abc"` → `"ABC"` con aviso.
- Wi‑Fi (red `Casa;2`, clave `p@ss,word`, WPA) → `WIFI:T:WPA;S:Casa\;2;P:p@ss\,word;;`; un nombre o clave que solo tenga dígitos hexadecimales (`1234`) va entre comillas para que no se lea como hexadecimal. WhatsApp (57, 3001234567, "Hola") → `https://wa.me/573001234567?text=Hola`. Contacto → texto que empieza por `BEGIN:VCARD` y `VERSION:3.0` y termina en `END:VCARD`, con `N:` y `FN:` correctos.
- Dibujo: el SVG de un QR de versión 1 tiene `viewBox="0 0 29 29"` (21 más 4 de zona de silencio a cada lado) y el PNG de 512 px usa un módulo de 17 px (512 ÷ 29, entero) con el resto repartido en el borde.

## 6. Diseño visual y animación

- Fondo oscuro neutro con acento índigo (`#818cf8`) para la pestaña activa, las fichas de tipo y los botones principales. El color de atención para los avisos. Contraste de al menos 4,5 a 1 en textos (WCAG AA). El contorno de foco es ámbar.
- Tarjeta de hasta 720 px de ancho: en escritorio los campos a la izquierda y el código a la derecha; en celular el código arriba, pegado, y los campos debajo, para que se vea cambiar mientras se escribe.
- El recuadro del código es blanco siempre, con una sombra suave y el borde de la tarjeta, para que el QR tenga su zona de silencio real y se pueda escanear desde la pantalla.
- **Animación 3D (Three.js):** una nube de cubos pequeños que se ordenan por un momento en una cuadrícula parecida a un QR y se vuelven a dispersar despacio, detrás de la tarjeta, con un leve destello cada vez que se genera un código. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

## 8. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
generator_barcodes_qr/
├── index.html             # Página de la herramienta
├── terms.html             # Condiciones del servicio (sección 10)
├── privacy.html           # Política de privacidad (sección 10)
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar
├── CREDITS.md             # Librerías y recursos de terceros, con su licencia
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md # Este documento
│   └── pruebas/           # Un informe de prueba por fecha
├── tests/                 # Pruebas de la lógica (sección 9)
├── css/
│   └── styles.css         # Todos los estilos, incluida la hoja de impresión
├── js/
│   ├── main.js            # Pantalla: pestañas, campos, opciones, resultado, descargas, varios, memoria
│   ├── qr_encoder.js      # QR: modos, versión, Reed-Solomon, máscaras, formato. Funciones puras
│   ├── barcode_encoder.js # Code 128, EAN-13, EAN-8, UPC-A, Code 39, ITF-14. Funciones puras
│   ├── code_renderer.js   # De matriz o barras a un dibujo en módulos, y de ahí a SVG y PNG (canvas)
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-12). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1), y `tests/` y `docs/pruebas/`, en la fase 5 del encargo 2 (sección 9).

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `qr_encoder.js`, `barcode_encoder.js` y `code_renderer.js` son la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.

## 9. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-06 (fase 5 del encargo 2, D-13; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 a 4 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 9.1 Estructura de `tests/`

```
generator_barcodes_qr/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── qr_reader.js                # Lector propio de QR, solo para las pruebas: de la matriz al texto (9.7)
├── qr_encoder.test.js          # Valores fijos y lectura de vuelta de js/qr_encoder.js
├── barcode_encoder.test.js     # Valores fijos y reglas de las tablas de js/barcode_encoder.js
├── code_renderer.test.js       # Dibujo de js/code_renderer.js: SVG y PNG módulo por módulo
├── page.test.js                # Lo que hace js/main.js: pestañas, tipos, avisos, descargas, copiar, imprimir y Varios a la vez
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
└── storage_and_limits.test.js  # Lo guardado, la privacidad y los topes, por la página
```

- El ejecutor y el lector de QR son propios y no usan ninguna librería (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería. `CREDITS.md` añade las tablas de bloques de corrección de errores de ZXing (Apache 2.0), de las que el lector de pruebas copia solo los números (decisión del titular, 2026-12-06). El tutorial de Thonky se aprobó primero como referencia, pero se quitó al leer su licencia, CC BY-NC 4.0, que C.2 de la guía no permite (decisión del titular, 2026-12-06).
- `test_runner.js` y `run_tests.py` son copias idénticas byte a byte de las de `financial_calculator` (fase 2 del encargo). El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/qr_encoder.js`, `../js/barcode_encoder.js` y `../js/code_renderer.js` tal como están. `qr_reader.js` no importa nada de `js/`.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (9.5), sin exportar ni mover nada.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Ninguna prueba usa el azar ni depende del día o de la hora.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).
- Esta es la lista real de `tests/` al cerrar la fase 5 del encargo 2 (2026-12-06): coincide con la lista aprobada, la fase no añadió ningún archivo.

### 9.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 9.3 Lanzador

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

- Los puertos se eligen en cada corrida: no hay puertos fijos.
- Chrome se busca en su ruta de instalación habitual. Se puede pasar otra ruta como primer argumento.
- El lanzador solo detiene los procesos que arrancó.
- Las pruebas no necesitan internet: no cargan ninguna librería y no dependen de las que carga la página.
- Para ver el detalle de un fallo en pantalla: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

### 9.4 Qué se prueba y de dónde salen los valores

Los valores fijos son los de la sección 4.6, que desde esta fase se prueban en `tests/`, en el navegador y sin Node.

`tests/qr_encoder.test.js` comprueba:

- **Valores fijos de 4.6:** `HELLO WORLD` en 1-M byte a byte (ejemplo público), GF(256), el generador de grado 10, la selección de versión, las penalizaciones de máscara y los textos de Wi-Fi, Contacto y WhatsApp.
- **Lectura de vuelta** con el lector propio (9.7): versiones 1, 2, 7, 10, 27 y 40, niveles L y H, los tres modos, la máxima capacidad, y textos con tildes, eñes, japonés y emoji. El texto leído debe ser idéntico al escrito.
- **Los topes de `qr_encoder.js`,** justo en el borde y uno más allá: 2.953 bytes y de 7 a 15 dígitos en el número de WhatsApp.

`tests/barcode_encoder.test.js` comprueba:

- **Valores fijos de 4.6:** dígitos de control, módulos, paridad, cambios de juego de Code 128 y avisos.
- **Reglas de las tablas:** número de patrones, ancho de cada uno y que no haya dos iguales.
- **El tope de 80 caracteres** de Code 128 y Code 39, en el borde y uno más allá.

`tests/code_renderer.test.js` comprueba:

- **El SVG:** `viewBox`, zona de silencio y la matriz o las barras, módulo por módulo.
- **El PNG:** dibujado en un `<canvas>` de la página de pruebas y leído píxel a píxel, coincide módulo por módulo, con módulo de píxeles enteros.

`tests/page.test.js` comprueba, por la página:

- Las dos pestañas, los cuatro tipos de QR y los seis de barras, con sus avisos.
- **La conexión con el codificador:** se reconstruye la matriz desde el SVG que muestra la página y se lee con el lector propio. Debe salir el texto escrito.
- Descargar SVG y PNG (nombre y contenido), Copiar (la imagen) e Imprimir, en sus dos modos.
- Varios a la vez: las líneas que sirven, las que no y la hoja.

`tests/storage_and_limits.test.js` comprueba, por la página:

- Abrir con lo guardado, con datos dañados y con la clave renombrada (`generator_barcodes_qr_last`); y que la página sigue funcionando si no puede guardar.
- **Privacidad:** se llenan Wi-Fi, Contacto y WhatsApp con valores únicos y se revisa todo `localStorage`, `sessionStorage` y `document.cookie`. No aparece ninguno. El texto libre sí se guarda.
- Los topes, justo en el borde y uno más allá: 200 líneas en Varios a la vez, 2.048 caracteres guardados y 30 caracteres en el nombre del archivo.

**H-gen-1.** D-03 dice que el último contenido se guarda «si pesa 2 KB o menos», pero el código cuenta 2.048 caracteres y no bytes. La prueba fija lo que el código hace hoy, 2.048 caracteres, y lleva un comentario que cita H-gen-1 (decisión del titular, 2026-12-06). La corrección queda para una fase futura; cuando llegue, cambia también esa prueba.

### 9.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. Copiar pone una imagen: la prueba sustituye `navigator.clipboard.write` dentro del `iframe` por una función que guarda lo que recibe, y comprueba que es un PNG.
- **Conexión de los módulos con la página:** la lectura del SVG de la página con el lector propio (9.4) demuestra que la página dibuja lo que entrega `encode_qr`.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 9.6 Sustituciones dentro del `iframe`

El ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `navigator.clipboard.write` | Guarda la imagen que la página copia. Si se hace fallar, se comprueba el aviso que ofrece Descargar |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee su nombre y su contenido (SVG o PNG) sin descargar nada |
| `print` | Se anota la llamada y el modo de impresión, sin abrir el diálogo del navegador |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- La lectura bloqueada al cargar no se puede sustituir a tiempo, y `main.js` no se puede importar: ese caso no se prueba (9.13).

### 9.7 Lector propio de QR

Decisión del titular (2026-12-06, opción B): el QR se comprueba con valores fijos y con un lector propio en `tests/qr_reader.js`, de unas 200 líneas, que lee la matriz de vuelta hasta el texto. No se añade ninguna librería (CLAUDE.md 2.2).

Nota (2026-12-06): el lector escrito tiene 612 líneas.

Qué comprueba el lector, en este orden:

1. Las dos copias de los bits de formato y su código BCH.
2. Los bits de versión, en las versiones 7 o más.
3. Los patrones fijos: búsqueda, alineación y sincronía.
4. La máscara, que quita.
5. El desentrelazado de los bloques.
6. Los síndromes Reed-Solomon de cada bloque, que deben ser cero.
7. El modo, el contador, los datos y el relleno, hasta el texto.

Su independencia del codificador:

- **No importa nada de `js/qr_encoder.js`.**
- **Tablas propias,** copiadas de la tabla pública del estándar y nunca del codificador: versiones 1 a 10, 27 y 40 en los cuatro niveles, 48 filas.
- **Aritmética propia:** GF(256) con tablas de logaritmos, distinta de la multiplicación del codificador.

Sus límites:

- **Comparte el entendimiento del estándar de quien lo escribe.** Lo mitigan el ejemplo público `HELLO WORLD` y la lectura con un celular real, que es del titular.
- **No detecta una mala elección de máscara:** lee bien con cualquiera de las ocho. La elección la vigilan los valores fijos de penalización de 4.6.
- **Las versiones fuera de sus tablas no se leen de vuelta.**
- Son unas 200 líneas más que mantener. (Nota, 2026-12-06: son 612.)
- `BarcodeDetector`, el lector del navegador, no existe en Chrome 158 de Windows: por eso el lector es propio.

### 9.8 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **Las reglas clave de `qr_encoder.js`:** el polinomio de GF(256), una fila de las tablas de bloques, la máscara del formato y una regla de penalización se alteran, una cada vez. Las constantes numéricas se alteran en ±1.
- **Las reglas clave de `barcode_encoder.js`:** el dígito de control, un patrón de una tabla y el módulo 103 de Code 128.
- **El dibujo:** la zona de silencio de `code_renderer.js`, en ±1.
- **La privacidad:** en la copia se hace que la página guarde la clave del Wi-Fi, y la prueba debe caer.
- **Los topes:** cada tope de 9.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

El informe de pruebas anota cada defecto que se introdujo y qué prueba cayó.

### 9.9 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 8 usos (6 en `animations.js` y 2 en `main.js`), que el análisis marcaba con 10 avisos (8 de `no-window` y 2 de `no-window-prefix`). En una página los dos nombres son el mismo objeto. Incluye `window.print()`.
- El análisis marcaba un aviso más, de `no-unused-vars`: el parámetro `x` sin usar de la segunda condición de máscara de `qr_encoder.js` (línea 414). Pasa a llamarse `_x` (decisión del titular, 2026-12-06), en el mismo commit que `globalThis`. No cambia lo que hace el código.
- Excepción de formato (decisión del titular, 2026-12-06; CLAUDE.md 2.17): `// deno-fmt-ignore` sobre tres tablas de datos cuyas columnas tienen sentido: `ECC_CODEWORDS_PER_BLOCK` y `BLOCK_COUNTS` de `qr_encoder.js`, y `CODE128_PATTERNS` de `barcode_encoder.js`. No hay ninguna otra.

### 9.10 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 9.11 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 8 en `js/`: 2 en cada archivo, salvo `main.js`, que no tiene ninguna.
- No son comentarios y no se traducen: los nombres de los tipos de código y los mensajes en español de `qr_encoder.js`, `barcode_encoder.js` y `main.js`. Las referencias a `CLAUDE.md 2.2` se conservan.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 9.10. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 9.9 siguen sin diferencias ni advertencias.

### 9.12 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`, y `x` por `_x` en `qr_encoder.js`.
3. El formato de `js/`, con las tres marcas `// deno-fmt-ignore`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 9.10.

### 9.13 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 9.4 y el control negativo de 9.8.
- **El almacenamiento bloqueado al cargar.**
- **La lectura con un lector real.** La hace el titular con un celular (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
- **Un patrón suelto equivocado de Code 128 o de Code 39 que ninguna cadena de prueba use.** Las reglas de las tablas vigilan su forma, no su valor.
- **La lectura de vuelta de las versiones de QR fuera de las tablas del lector** (9.7).
- **El papel:** la hoja impresa no se prueba; solo que se pide imprimir, y en qué modo.

Comprobado el 2026-12-06, antes de implementar, sobre una copia temporal fuera del repositorio (Deno 2.9.8):

- `deno lint --no-config js` marca hoy los 10 avisos de `window` y el de `no-unused-vars` de 9.9, y ninguno más.
- El paquete minificado de 9.10 es idéntico antes y después de aplicar el formato a `js/` (38.434 bytes).
- Las líneas `//` vacías de `js/` son las de 9.11, y el formateador no quita ninguna.

Comprobado al implementar (fase 5 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **El PNG módulo por módulo.** La prueba está en `tests/code_renderer.test.js`; quien probó la leyó y la vio pasar (informe del 2026-12-06, sección 4).
- **La traducción de los comentarios, en cuatro de las cinco comprobaciones de 9.11** (informe del 2026-12-06): el paquete minificado idéntico y el `index.html` y el `css/` iguales sin comentarios; comentarios en inglés; las mismas líneas `//` vacías; y el formato y el análisis sin diferencias ni advertencias.
- **El control negativo de la comparación de paquetes (9.10).** Con un cambio de constante, el paquete cambia (informe del 2026-12-06).
- **Con `globalThis` y `_x`,** el análisis termina sin advertencias y el formato sin diferencias, y el diff del commit solo toca los `window` y el `x` (informe del 2026-12-06 y su vuelta 1).
- **El control negativo de los topes de 9.4, salvo las 200 líneas hacia abajo** (hecho después del cierre; informe del 2026-12-19, secciones 1 y 3). Los 7 topes se movieron en una unidad, hacia abajo y hacia arriba: 2.953 bytes del QR, de 7 a 15 dígitos del número de WhatsApp (dos bordes), 80 caracteres de Code 128 y Code 39, 200 líneas en Varios a la vez, 2.048 caracteres guardados y 30 caracteres en el nombre del archivo. De las 19 alteraciones de topes (una es gruesa: la versión máxima del QR de 40 a 39), 18 hacen caer la suite, con código 1 y con la prueba de su borde. La otra, las 200 líneas bajadas a 199, está en «Sigue sin comprobar».

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 9.4.** Están en `tests/qr_encoder.test.js`, `tests/barcode_encoder.test.js`, `tests/code_renderer.test.js`, `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasa: 166 de 166 (informe del 2026-12-06 y su vuelta 1). Ningún informe compara la lista de 9.4 con las pruebas.
- **El lector de 9.7 completo, con sus 48 filas.** `tests/qr_reader.js` existe y la suite pasa. Los informes dicen que trae las versiones 1 a 10, 27 y 40 y que tiene 612 líneas, pero no dan un resultado sobre sus 48 filas ni sobre los siete pasos de 9.7.
- **Las tres marcas `// deno-fmt-ignore`.** Están en `js/qr_encoder.js` y `js/barcode_encoder.js`, y el formato termina sin diferencias (informe del 2026-12-06). Ningún informe nombra las marcas.
- **La fidelidad de la traducción** (comprobación 4 de 9.11). Ningún informe dice que se leyó el diff de comentarios.

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con la red externa bloqueada desde Chrome, y pasan (informe del 2026-12-06). Es un pendiente del titular: ver el cierre de la fase 5 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).
- **El tope de 200 líneas de Varios a la vez, bajado a 199, con el lanzador tal como está.** El lanzador terminó con «tiempo agotado» a los 60 s (código 2), dos veces, y no con código 1 ni con el nombre de la prueba, como pide 9.8. Solo en una copia con el tiempo del lanzador ampliado a 400 s terminó con código 1 y con las dos pruebas de las 200 líneas caídas (informe del 2026-12-19, sección 4). El informe propone subir el tiempo del lanzador o aceptar el código 2.
- **El texto «(hasta 200)» de las dos etiquetas de `index.html`.** Es una copia visible del tope de 200 líneas; no es un tope. Cambiado a «(hasta 199)», ninguna prueba cae: `PASS 166/166` (informe del 2026-12-19, alteración 20 y observación O-1). El informe propone una prueba que lea las dos etiquetas y no la escribe.

**REEMPLAZADO (2026-12-19)** por los tres bloques de arriba. Nota (2026-12-06): comprobado en la implementación y en las pruebas de Violeta (`docs/pruebas/2026-12-06-encargo-2-fase-5.md` y `docs/pruebas/2026-12-06-encargo-2-fase-5-vuelta-1.md`). Las pruebas sin conexión se emularon con Chrome sin red externa; la desconexión física de la red queda para el titular.

## 10. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 10.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Generador de códigos QR y de barras», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 10.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 10.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 14,74 | 7,84 | 5,68 | 10,16 |

### 10.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 9.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 10.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja trae un `@media print` de la herramienta que se aplica también a estas páginas: fuerza texto negro sobre blanco, quita la tarjeta y oculta el pie. Leído en el CSS, no probado. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
