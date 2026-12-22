# Arquitectura — Comparador de textos

Última actualización: 2026-12-22

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original. La sección 9 es nueva (fase 5 del encargo 2).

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
La fase 2 corre una prueba automática con estos casos, calculados aparte. Desde la fase 5 del encargo 2 (2026-12-06) se prueban en `tests/` (sección 9):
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
│   └── styles.css         # Todos los estilos
├── js/
│   ├── main.js            # Pantalla: entradas, opciones, tabla de resultado, navegación, copiar, descargar, memoria
│   ├── diff_tools.js      # Comparador: preparación, Myers, modificaciones, lista de cambios y formato diff. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-16). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1), y `tests/` y `docs/pruebas/`, en la fase 5 del encargo 2 (sección 9).

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `diff_tools.js` es la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.

## 9. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-06 (fase 5 del encargo 2, D-17; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 a 4 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 9.1 Estructura de `tests/`

```
text_diff/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── diff_tools.test.js          # Comparador, plegado y formato diff de js/diff_tools.js
├── page.test.js                # Lo que hace js/main.js: entradas, opciones, vistas, navegación, copiar y descargar
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
└── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias idénticas byte a byte de las de `financial_calculator` (fase 2 del encargo). El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/diff_tools.js` tal como está: sus funciones son puras y no tocan la pantalla.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (9.5), sin exportar ni mover nada.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- El azar solo aparece en las propiedades (9.7), con la semilla fija del ejecutor. Ninguna prueba depende del día ni de la hora.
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

Los casos de `diff_tools.js` son los valores de comprobación de la sección 4.7, que desde esta fase se prueban en `tests/`.

`tests/diff_tools.test.js` comprueba:

- **Los casos de 4.7,** uno por uno, con los renglones, los cambios y las estadísticas exactos.
- **Lo que se muestra es el texto tal cual (D-05):** con Ignorar espacios o Ignorar mayúsculas, los renglones y el `diff` llevan las líneas como se escribieron.
- **El formato `diff` unificado** de 4.6: cabeceras, contexto, bloques que se juntan y la marca `\ No newline at end of file`.
- **Las propiedades** de 4.7, con textos al azar (9.7).
- **Los casos grandes** de 4.7 y sus tiempos: límite de un segundo, la mejor de tres corridas. Si no se cumple, es un hallazgo.
- **Los topes de `diff_tools.js`,** justo en el borde y uno más allá: 3.000 ediciones, 40 % de parecido, 3 líneas de contexto, tramos de 6 líneas sin plegar y 2.000 caracteres por línea para comparar por palabras.

**Observación.** La cabecera de un bloque de una sola línea sale como `@@ -1,1 +1,1 @@`, con la cuenta escrita; `git diff` la abrevia a `@@ -1 +1 @@`. Queda como observación, no como error (decisión del titular, 2026-12-06): la prueba compara con lo que el código escribe hoy.

`tests/page.test.js` comprueba, por la página:

- Escribir en los dos cuadros y ver los renglones, las estadísticas y el estado de «iguales».
- Las opciones: Ignorar espacios, Ignorar mayúsculas y Solo cambios, con plegar y desplegar.
- Las dos vistas, y Anterior y Siguiente con su contador.
- Abrir archivo, Intercambiar y Limpiar.
- Copiar (el `diff` exacto) y Descargar (`diferencias.diff` y su contenido).

`tests/storage_and_limits.test.js` comprueba, por la página:

- Abrir con lo guardado, con datos dañados y con la clave renombrada (`text_diff_last`); y que la página sigue funcionando si no puede guardar.
- Los topes, justo en el borde y uno más allá: 1 MB y 20.000 líneas por cuadro, 5.000 renglones dibujados y texto guardado de 200 KB.

### 9.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- **Conexión de los módulos con la página:** una prueba comprueba que los renglones que dibuja la página y el `diff` que copia son los que devuelven `compare_texts` y `build_unified_diff` para los mismos textos y opciones.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 9.6 Sustituciones dentro del `iframe`

El ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `navigator.clipboard.writeText` | Guarda el texto que la página copia. Si se hace fallar, se comprueba el aviso de que no se pudo copiar |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee su nombre y su contenido sin descargar nada |
| El campo de archivo | Se le pone un archivo con `DataTransfer` y se lanza `change` |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- La lectura bloqueada al cargar no se puede sustituir a tiempo, y `main.js` no se puede importar: ese caso no se prueba (9.13).

### 9.7 Propiedades con textos al azar

Además de los casos fijos, `diff_tools.test.js` comprueba las propiedades de 4.7 sobre 400 pares de textos al azar.

- **Semilla fija.** Los textos salen de un generador con la semilla del ejecutor (`TEST_SEED`), que la página de pruebas muestra junto al veredicto. Con la misma semilla salen siempre los mismos textos.
- **Dos comprobadores propios, escritos en la prueba** y sin importar nada de `js/diff_tools.js`:
  - Un **aplicador del `diff`**: lee el texto en formato unificado y lo aplica al texto de antes. El resultado debe ser el texto de después.
  - La **subsecuencia común más larga**, por programación dinámica. El número de ediciones debe ser el largo de los dos textos menos el doble de ella.
- Los comprobadores son deliberadamente simples y lentos: sirven para textos cortos, que es lo que la propiedad necesita.
- Si una propiedad falla, el mensaje incluye el par de textos que la rompió.

### 9.8 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **Las reglas clave de `diff_tools.js`:** la regla de deslizar, el emparejamiento de modificaciones y la cabecera de los bloques se alteran, una cada vez. Las constantes numéricas se alteran en ±1 (el 40 % de parecido, en un punto).
- **Los comprobadores de 9.7:** con un defecto en el comparador, las propiedades deben caer.
- **Los topes:** cada tope de 9.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

El informe de pruebas anota cada defecto que se introdujo y qué prueba cayó.

### 9.9 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 8 usos (6 en `animations.js` y 2 en `main.js`), que el análisis marcaba con 10 avisos (8 de `no-window` y 2 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis no marcaba nada más: no hay variables sin usar.
- No hay ninguna excepción de formato.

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
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 4 en `js/`: 2 en cada archivo, salvo `main.js`, que no tiene ninguna.
- No son comentarios y no se traducen: los nombres `antes` y `despues` del `diff`, la marca `\ No newline at end of file` y los mensajes en español de `diff_tools.js` y `main.js`.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 9.10. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 9.9 siguen sin diferencias ni advertencias.

### 9.12 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 9.10.

### 9.13 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 9.4 y el control negativo de 9.8.
- **El almacenamiento bloqueado al cargar.**
- **Que otra herramienta aplique el `diff`.** El aplicador es propio (9.7); no se prueba con `git apply` ni con `patch`.
- **Los tiempos en un celular.** Los de 4.7 se miden en el equipo de escritorio.

Comprobado el 2026-12-06, antes de implementar, sobre una copia temporal fuera del repositorio (Deno 2.9.8):

- `deno lint --no-config js` marca hoy los 10 avisos de 9.9 y ninguno más.
- El paquete minificado de 9.10 es idéntico antes y después de aplicar el formato a `js/` (24.017 bytes).
- Las líneas `//` vacías de `js/` son las de 9.11, y el formateador no quita ninguna.

Comprobado al implementar (fase 5 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **Los casos grandes de 4.7 y sus tiempos.** Dentro de la suite cupieron en las tres corridas. Medidos aparte en Deno, la mejor de tres, e indicativos: 75 ms, 152 ms y 28 ms, con un límite de 1.000 ms (informe del 2026-12-06, sección 1).
- **La traducción de los comentarios: comprobaciones 1, 2, 3 y 5 de 9.11.** El paquete minificado es idéntico tras traducir (24.049 bytes), y el CSS y el HTML sin comentarios también; lo que queda en español son nombres de la interfaz entre comillas; las líneas `//` vacías son las mismas; el formato y el análisis terminan con código 0 (informe del 2026-12-06, sección 1).
- **El control negativo de la comparación de paquetes (9.10).** Al cambiar una constante, el paquete cambia (informe del 2026-12-06, sección 1).
- **Con `globalThis`, el análisis termina sin advertencias y el formato sin diferencias.** Código 0 con Deno 2.9.8 (informe del 2026-12-06, sección 1, y su vuelta 1).
- **Los topes de 9.4 con su control negativo en el borde** (hecho después del cierre; informe del 2026-12-19, secciones 1 y 3). Los 9 topes se movieron en una unidad (el 40 % de parecido, en un punto), hacia abajo y hacia arriba: 3.000 ediciones, 40 % de parecido, 3 líneas de contexto, tramos de 6 líneas sin plegar, 2.000 caracteres por línea, 1 MB y 20.000 líneas por cuadro, 5.000 renglones dibujados y texto guardado de 200 KB. Las 18 alteraciones del tope entero hacen caer la suite, con código 1 y con la prueba de su borde. De las 12 hechas en un solo sitio, 10 también; las otras 2 están en «Sigue sin comprobar».

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 9.4.** Están en `tests/diff_tools.test.js`, `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasa: 82 de 82 (informe del 2026-12-06 y su vuelta 1). El informe dice que el conteo coincide con el número de pruebas de los archivos, pero ningún informe compara la lista de 9.4 con las pruebas.
- **La comprobación 4 de 9.11: que la traducción es fiel.** Ningún informe dice que se leyera el diff de los comentarios.

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con Chrome sin red externa, y pasan (informe del 2026-12-06, secciones 1 y 4). Es un pendiente del titular: ver el cierre de la fase 5 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).
- **El 40 % de parecido, bajado en un solo sitio.** El tope se usa en dos sitios: el filtro previo y la comprobación final. Bajado a 39 % solo en uno de los dos, ninguna prueba cae: `PASS 82/82` en las 2 alteraciones (informe del 2026-12-19, filas 15 y 17 y hallazgo H-1). Bajado en los dos a la vez, o subido en cualquiera, sí cae. La causa que da el informe es una hipótesis, no comprobada. El informe propone una prueba con un par de líneas hecho para ese borde y no la escribe.

**REEMPLAZADO (2026-12-19)** por los tres bloques de arriba. Nota (2026-12-06): comprobado en la implementación y en las pruebas de Violeta (`docs/pruebas/2026-12-06-encargo-2-fase-5.md` y `docs/pruebas/2026-12-06-encargo-2-fase-5-vuelta-1.md`). Las pruebas sin conexión se emularon con Chrome sin red externa; la desconexión física de la red queda para el titular.

## 10. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 10.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Comparador de textos», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 10.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 10.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 6,40 | 9,74 |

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
- **Impresión: no está preparada.** La hoja no trae reglas de impresión y las páginas usan los colores oscuros de la web: sin fondos, el papel podría salir con texto claro. Es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
