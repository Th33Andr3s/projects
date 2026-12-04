# Arquitectura — Generador de códigos QR y de barras

Última actualización: 2026-12-04

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original.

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
La fase 2 corre una prueba automática en Node (los módulos no tocan la pantalla) y además se leen con un celular:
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
├── index.html             # Única página
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md # Este documento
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

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-12).

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `qr_encoder.js`, `barcode_encoder.js` y `code_renderer.js` son la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.
