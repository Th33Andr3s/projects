# Arquitectura — Comparador de textos

Última actualización: 2026-12-04

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original.

## 4. Cómo se compara

Toda la lógica vive en `js/diff_tools.js` como funciones puras, sin tocar la pantalla, para probarlas con valores conocidos. La función principal recibe los dos textos y las opciones y devuelve la lista de cambios (sección 4.4); otras funciones la convierten en renglones para cada vista y en el `diff` de texto.

### 4.1 Preparación
- Saltos `\r\n` y `\r` pasan a `\n`. Se parte por `\n`. Un salto de línea final no crea una línea vacía de más, pero se recuerda si cada texto termina con salto o no. Para la pantalla, que uno termine con salto y el otro no, no es un cambio (el estado dice "iguales salvo el salto de línea final"); para el formato `diff`, en cambio, esa última línea sí va como quitada y agregada, con la marca `\ No newline at end of file`, porque así lo exigen las herramientas que aplican parches.
- Cada línea tiene una **clave de comparación**: la línea tal cual, o, con **Ignorar espacios**, recortada y con los espacios y tabulaciones seguidos reducidos a uno; con **Ignorar mayúsculas**, en minúscula. Dos líneas son iguales si sus claves lo son. Lo que se muestra es siempre la línea original.
- Las claves se cambian por números (la misma clave, el mismo número) para que comparar dos líneas sea comparar dos enteros y el algoritmo corra rápido.

### 4.2 Diferencias entre líneas (algoritmo de Myers)
- Primero se quitan las líneas iguales del principio y del final, que suelen ser la mayoría; el algoritmo solo trabaja con lo del medio.
- Myers busca el camino más corto que convierte el texto de antes en el de después, avanzando en diagonal por las líneas iguales. Devuelve una lista de operaciones en orden: **igual**, **quitada** o **agregada**, cada una con sus números de línea en antes y en después.
- Su costo crece con el número de diferencias. Para que un par de textos muy distintos (por ejemplo, dos archivos que no tienen nada que ver) no congele el celular, hay un tope de **3.000 pasos de edición** (líneas quitadas más agregadas; la memoria crece con su cuadrado, unos 18 MB con 3.000). Si se supera, se buscan las líneas que aparecen **una sola vez en cada texto y en el mismo orden** (la idea del diff "patience"): son puntos fijos que parten el problema en tramos pequeños, cada uno resuelto por su cuenta, así que un archivo con miles de cambios repartidos se compara bien (aunque no siempre por el camino más corto). Si ni así hay forma (no hay ningún punto fijo, como en dos archivos que no tienen nada que ver), lo que queda del medio se muestra como un solo bloque quitado y otro agregado, y un aviso lo dice ("Los textos son tan distintos que no se alinearon línea por línea"). Medido en la fase 2: 20.000 líneas por lado con 200 cambios se comparan en 30 ms, y 12.000 líneas con 6.000 cambios, en 170 ms.
- Cuando una línea quitada va seguida de una agregada, Myers a veces alinea mal una línea vacía o un cierre de llave. Después del algoritmo, los bloques de cambio se deslizan hacia abajo mientras la primera línea del bloque sea igual a la que le sigue (la "regla de deslizar" de Git), que es lo que hace que el resultado se vea natural.

### 4.3 Diferencias dentro de una línea
- Un bloque de líneas quitadas seguido de uno de agregadas es una **modificación**. Se emparejan la primera quitada con la primera agregada, la segunda con la segunda, y así hasta que se acaba el bloque más corto; las sobrantes quedan como quitadas o agregadas sueltas.
- Cada par se compara por **palabras**: la línea se parte en trozos de palabra (letras, números y guion bajo), de puntuación (cada signo por separado) y de espacios, y se corre el mismo Myers sobre esos trozos. Las partes quitadas se resaltan en la línea de antes y las agregadas en la de después.
- Si las dos líneas se parecen poco, el resaltado por palabras sería un confeti sin sentido: el par se muestra como una línea quitada y otra agregada enteras, sin resaltado interno. El parecido es la parte de las letras y números que están en trozos iguales respecto a la línea más larga (los signos y los espacios no cuentan, porque casi todas las líneas de código los comparten); menos del 40 % es "se parecen poco". Si una línea no tiene ni una letra ni un número (`});`), cuentan los signos. Una línea de más de 2.000 caracteres no se compara por palabras, y entre todas las líneas de una comparación hay un tope de 400.000 trozos, para que un archivo con miles de líneas largas modificadas no se trabe.
- Las opciones de ignorar espacios y mayúsculas también aplican aquí, al comparar trozos.

### 4.4 Lista de cambios
El resultado del comparador es una lista de **renglones**, en orden, cada uno de un tipo:
- `equal`: una línea que está en los dos textos, con su número en cada uno.
- `removed` / `added`: una línea que solo está en uno.
- `modified`: un par de líneas emparejadas, con sus trozos resaltados.

Y, aparte, los **cambios**: cada grupo de renglones seguidos que no son `equal` es un cambio, numerado desde 1. Es lo que recorren Anterior y Siguiente y lo que cuentan las estadísticas. Las dos vistas y el `diff` de texto se construyen a partir de la misma lista, para que nunca cuenten cosas distintas.

### 4.5 Solo cambios
Con la casilla marcada, de cada tramo de renglones `equal` se dejan los tres primeros y los tres últimos (si el tramo está al inicio o al final del texto, solo los tres que tocan al cambio) y el resto se pliega en un renglón "N líneas iguales · Mostrar". Un tramo de seis o menos líneas no se pliega, porque no se ahorra nada. Al desplegar, el tramo se muestra entero hasta que se recalcule el resultado.

### 4.6 Formato `diff` unificado (Copiar y Descargar)
El estándar que leen Git, GitHub y los editores:

```
--- antes
+++ despues
@@ -3,4 +3,5 @@
 línea igual
-línea quitada
+línea agregada
 línea igual
```

- Cada bloque `@@` (hunk) lleva tres líneas de contexto a cada lado, y dos cambios con seis líneas iguales o menos entre ellos van en el mismo bloque, como hace `git diff`.
- Las líneas van precedidas de un espacio, `-` o `+`. Si un texto no termina con salto de línea, tras su última línea va `\ No newline at end of file`.
- Las modificaciones (4.3) salen como sus líneas quitadas seguidas de las agregadas; el formato `diff` no tiene resaltado por palabras.
- Si los textos son iguales, lo que se copia es la cabecera sola, sin bloques, y el estado ya lo decía.

### 4.7 Valores de comprobación
La fase 2 corre una prueba automática con estos casos, calculados aparte:
- `a\nb\nc` contra `a\nc\nd` → renglones: `a` igual (1 → 1), `b` quitada (2), `c` igual (3 → 2), `d` agregada (→ 3). Un solo cambio con `b`, y otro con `d`: 2 cambios, +1, −1, 2 iguales.
- `hola mundo` contra `hola mundo cruel` → una modificación, con ` cruel` resaltado como agregado y nada quitado.
- `El gato come` contra `El perro come` → una modificación con `gato` quitado y `perro` agregado; los espacios y `El` y `come` sin resaltar.
- `x = 1;` contra `y = 2;` → se parecen poco (ninguna de sus palabras, `x` y `1` contra `y` y `2`, es igual: 0 %): se muestra como quitada y agregada enteras, sin resaltado interno.
- Textos iguales → sin cambios, estado "Los dos textos son iguales". `Hola` contra `hola` → distintos; con Ignorar mayúsculas, "iguales salvo mayúsculas". `a  b ` contra `a b` → distintos; con Ignorar espacios, "iguales salvo espacios".
- Vacío contra `a\nb` → 2 líneas agregadas, un cambio. `a\nb` contra vacío → 2 quitadas.
- `a\n` contra `a` → la misma línea `a` igual y el estado "iguales salvo el salto de línea final"; el `diff` de texto la lleva como `-a`, `+a` y la marca `\ No newline at end of file` solo en el lado de después.
- Regla de deslizar: `f() {\n}\n` contra `f() {\n}\ng() {\n}\n` → el cambio agregado es `g() {` y `}`, no `}` y `g() {`.
- `diff` de texto para `a\nb\nc\nd\ne\nf\ng\nh` contra `a\nb\nc\nd\nE\nf\ng\nh` → un solo bloque `@@ -2,7 +2,7 @@` con `b c d` de contexto, `-e`, `+E` y `f g h`.
- Tope de edición: dos textos de 3.000 líneas sin ninguna en común terminan en menos de un segundo, con el aviso de que no se alinearon. Dos textos de 12.000 líneas con 6.000 cambios repartidos (más de 3.000 ediciones) se alinean con puntos fijos, sin aviso.
- Propiedades, con 400 pares de textos al azar: los renglones de iguales y quitados reconstruyen el texto de antes y los de iguales y agregados, el de después; el número de ediciones es el mínimo posible (el largo de los dos textos menos el doble de su subsecuencia común más larga); los números de línea salen completos y en orden; aplicar el `diff` generado al texto de antes da el de después; y plegar y desplegar no pierde renglones.
- Tiempo: dos textos de 20.000 líneas con 200 cambios repartidos se comparan en menos de un segundo.

## 6. Diseño visual y animación

- Fondo oscuro neutro con acento azul (`#60a5fa`) para la pestaña activa y los botones principales. Las líneas quitadas van sobre un rojo oscuro y las agregadas sobre un verde oscuro, con el texto claro encima y los trozos resaltados en un tono más intenso del mismo color; todo con contraste de al menos 4,5 a 1 en los textos (WCAG AA). El contorno de foco es ámbar, para no confundirse con el azul ni con el verde y el rojo.
- Tarjeta de hasta 720 px de ancho; a partir de 1100 px, 1200 px, con los dos cuadros de entrada lado a lado y el resultado debajo a todo el ancho. Cuadros monoespaciados de 16 px y tabla de 14 px (las líneas largas se parten, y así caben más caracteres por renglón). Las palabras distintas dentro de una línea van además subrayadas, para que no dependan solo del color.
- El color nunca es la única señal: cada renglón quitado o agregado lleva su `−` o `+` en una columna y un texto solo para lectores de pantalla ("quitada", "agregada"); los trozos resaltados van en `<del>` y `<ins>`, que los lectores anuncian.
- **Animación 3D (Three.js):** signos `+` y `−` translúcidos, azules, que flotan y giran despacio detrás de la tarjeta y hacen un leve destello cuando el resultado pasa de "iguales" a "distintos" (o al revés) y al copiar. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

## 8. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
text_diff/
├── index.html             # Única página
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md # Este documento
├── css/
│   └── styles.css         # Todos los estilos
├── js/
│   ├── main.js            # Pantalla: entradas, opciones, tabla de resultado, navegación, copiar, descargar, memoria
│   ├── diff_tools.js      # Comparador: preparación, Myers, modificaciones, lista de cambios y formato diff. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-16).

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `diff_tools.js` es la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.
