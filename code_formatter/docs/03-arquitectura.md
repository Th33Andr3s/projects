# Arquitectura — Formateador de código

Última actualización: 2026-12-22

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original: los comentarios de `js/formatters.js` remiten a las secciones 4.1 a 4.6 de este documento. La sección 9 es nueva (fase 5 del encargo 2).

## 4. Cómo se formatea cada lenguaje

Toda la lógica vive en `js/formatters.js` como funciones puras, sin tocar la pantalla, para probarlas con valores conocidos. Cada formateador recibe el texto y las opciones y devuelve `{ text, warning }`, donde `warning` es `null` o `{ line, message }`.

### 4.1 Limpieza común (todos los lenguajes, modo Formateado)
- Saltos `\r\n` y `\r` pasan a `\n`.
- Se quitan los espacios y tabulaciones al final de cada línea (nunca al inicio, que es la sangría).
- Dos o más líneas en blanco seguidas pasan a una.
- Se quitan las líneas en blanco del principio y del final.
- Para **Texto** esto es todo lo que se hace, y además las tabulaciones al inicio de línea pasan a la sangría elegida (y al revés, si se elige tabulación).

### 4.2 CSS
- **Tokenizador:** recorre el texto y separa cadenas (`"…"` y `'…'`, con escapes), comentarios (`/* … */`), llaves, punto y coma, dos puntos, paréntesis y el resto. Dentro de cadenas y comentarios no se cambia nada, ni siquiera los espacios.
- **Formateado:** cada selector en su línea, con `{` al final de la misma línea; cada declaración en su propia línea, con sangría, `propiedad: valor;` (un espacio tras los dos puntos, ninguno antes del punto y coma, y punto y coma al final aunque faltara); `}` solo en su línea; una línea en blanco entre reglas; los bloques anidados (`@media`, `@supports`, `@font-face`, `@keyframes`) aumentan la sangría. Los comentarios se conservan en su sitio, en su propia línea si estaban solos. Los selectores separados por coma se parten uno por línea. Las comas dentro de paréntesis (`rgb(0, 0, 0)`) se dejan como estaban.
- **Minificado:** sin comentarios (salvo los que empiezan por `/*!`, que son de licencia), sin espacios fuera de cadenas, sin el último `;` de cada bloque.
- **Avisos:** llave abierta sin cerrar ("hay una llave sin cerrar desde la línea N"), llave de cierre sin abrir ("sobra una llave de cierre en la línea N"), cadena o comentario sin cerrar. Si falta una llave de cierre, se cierra al final del resultado para que quede ordenado, y el aviso lo dice.

### 4.3 HTML
- **Tokenizador:** separa etiquetas (`<…>`, respetando atributos con comillas que contienen `>`), comentarios (`<!-- … -->`), el `<!DOCTYPE …>` y el texto. El contenido de `<pre>`, `<textarea>`, `<script>` y `<style>` se copia tal cual hasta su cierre, sin tocar una sola letra.
- **Formateado:** cada etiqueta de bloque (`html`, `head`, `body`, `div`, `section`, `article`, `header`, `footer`, `main`, `nav`, `aside`, `ul`, `ol`, `li`, `table`, `thead`, `tbody`, `tr`, `td`, `th`, `form`, `fieldset`, `p`, `h1` a `h6`, `blockquote`, `figure`, `details`, `summary`, `dialog`, `template`, `select`, `option`, `label`, `button`, `canvas`, `svg` y las de `head`: `meta`, `link`, `title`, `script`, `style`) en su propia línea con sangría según su nivel; las etiquetas de línea (`a`, `span`, `strong`, `em`, `b`, `i`, `u`, `small`, `code`, `kbd`, `abbr`, `img`, `br`, `wbr`, `sup`, `sub`, `mark`, `time`, `q`, `cite`, `s`, `input`) se quedan en la línea con su texto, como estaban. Las etiquetas vacías (`br`, `img`, `input`, `meta`, `link`, `hr`, `source`, `track`, `area`, `base`, `col`, `embed`, `param`, `wbr`) no abren nivel. Los atributos salen exactamente como entraron (orden, comillas, espacios internos). El texto suelto se recorta de espacios en los bordes y se parte en líneas solo si ya tenía saltos.
- **Minificado:** se quitan los saltos y la sangría entre etiquetas de bloque y los comentarios (salvo los condicionales `<!--[if …]>`); dentro de las de línea los espacios se reducen a uno, porque ahí sí separan palabras; `<pre>`, `<textarea>`, `<script>` y `<style>` quedan intactos.
- **Avisos:** etiqueta de cierre sin su apertura ("sobra una etiqueta de cierre `</div>` en la línea N") y etiqueta abierta sin cerrar al final ("falta cerrar `<div>` abierto en la línea N"). Un cierre que no coincide con la última abierta cierra las intermedias, como hace el navegador. Como HTML es permisivo, nunca se cierra nada por cuenta propia en el resultado: se avisa y ya.

### 4.4 SQL
- **Tokenizador:** separa cadenas (`'…'` con `''` como escape, `"…"` y `` `…` `` para identificadores), comentarios (`-- …` hasta fin de línea y `/* … */`), paréntesis, comas, punto y coma y palabras.
- **Formateado:** las palabras clave principales empiezan línea: `SELECT`, `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`, `OFFSET`, `INSERT INTO`, `VALUES`, `UPDATE`, `SET`, `DELETE FROM`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `WITH`, `UNION`, `UNION ALL`. Dentro de `SELECT`, `SET` y `VALUES`, si hay un solo elemento se queda en la línea de la palabra clave (`SELECT *`, `SET a = 1`) y si hay varios, cada uno separado por coma va en su línea con sangría (`SELECT DISTINCT` mantiene el `DISTINCT` en la primera línea); en `CREATE TABLE` cada columna va en su línea dentro de los paréntesis; en `WITH` cada tabla temporal (`nombre AS (…)`) empieza línea; `AND` y `OR` empiezan línea con sangría dentro de `WHERE`, `HAVING` y `ON`; los `JOIN` (`JOIN`, `LEFT JOIN`, `INNER JOIN`, `RIGHT JOIN`, `FULL JOIN`, `CROSS JOIN`) empiezan línea al nivel de `FROM` y su `ON` va con sangría; las subconsultas entre paréntesis aumentan la sangría; `CASE … WHEN … THEN … ELSE … END` pone cada `WHEN` en su línea; `;` cierra la sentencia y deja una línea en blanco antes de la siguiente. Las palabras clave (la lista de 4.4 más `AS`, `ON`, `IN`, `NOT`, `NULL`, `IS`, `LIKE`, `BETWEEN`, `EXISTS`, `DISTINCT`, `CASE`, `WHEN`, `THEN`, `ELSE`, `END`, `ASC`, `DESC`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `INTO`, `TABLE`, `INDEX`, `VIEW`, `PRIMARY`, `KEY`, `DEFAULT`, `TRUE`, `FALSE`) pasan a mayúscula si la casilla está marcada; los nombres de tablas y columnas no se tocan nunca, ni lo que va entre comillas.
- **Minificado:** una sentencia por línea, un solo espacio entre palabras, sin comentarios.
- **Avisos:** paréntesis sin cerrar o de más, cadena o comentario sin cerrar. Lo que queda abierto no se cierra por cuenta propia: se avisa y ya.
- **Detalles de la fase 3:** `COUNT`, `SUM`, `AVG`, `MIN` y `MAX` solo pasan a mayúscula si van seguidas de un paréntesis (así una columna llamada `count` no cambia), y una palabra con punto (`t.key`) tampoco se toca. Un paréntesis que empieza con `SELECT` o `WITH` es una subconsulta (con sangría); cualquier otro (`IN (1, 2)`, `COUNT(*)`) se deja en una línea. Un comentario de línea (`-- …`) nunca se deja pegado a algo que lo comentaría: lo que sigue va en la línea de abajo.

### 4.4.1 Detalles de HTML añadidos en la fase 3
- Una etiqueta que no está en ninguna lista (un componente como `<mi-boton>` o una pieza interna de un SVG) va en su propia línea solo si ya estaba sola en la suya en el original; si no, se queda junto a su texto.
- Un comentario, una declaración (`<!DOCTYPE>`) y un `<pre>`, `<textarea>`, `<script>` o `<style>` completo rompen la línea; de estos últimos solo se sangra la primera línea y el resto sale exactamente como entró.
- Una línea en blanco entre bloques se conserva (una sola); los saltos de línea dentro de un texto también.
- Un código con miles de niveles anidados agota la pila de llamadas del navegador; en ese caso se devuelve sin cambios, con el aviso "el código tiene demasiados niveles anidados para formatearlo, así que se deja como estaba" (sin botón "Ir a la línea", porque no hay una línea).

### 4.5 Detección del lenguaje
En orden, sobre el texto sin espacios de los bordes:
1. Empieza por `<` y contiene `>`: **HTML**.
2. Su primera palabra, en mayúscula, es `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `DROP`, `WITH` o `EXPLAIN`: **SQL**.
3. Contiene `{` y, antes de la primera `{`, hay algo que parece un selector o una arroba (`@media`…): sin `=` fuera de corchetes y sin paréntesis que no sean de una pseudoclase (`:not(…)`), y después de la `{` hay un `:` seguido de `;`, de `}` o del final del texto: **CSS**. La llave de cierre no se exige, para que un CSS al que le falta una (o que se está escribiendo) se siga detectando y el aviso pueda aparecer.
4. Si no: **Texto**.

### 4.6 Valores de comprobación
La fase 2 (CSS) y la fase 3 (HTML y SQL) corren una prueba automática con estos casos, calculados aparte. Desde la fase 5 del encargo 2 (2026-12-06) se prueban en `tests/` (sección 9):
- CSS: `a{color:red;background:url("a b.png")}p,span{margin:0}` con 2 espacios es:
  ```
  a {
    color: red;
    background: url("a b.png");
  }

  p,
  span {
    margin: 0;
  }
  ```
  Minificado: `a{color:red;background:url("a b.png")}p,span{margin:0}`. La cadena `"a b.png"` conserva su espacio en los dos casos.
- CSS con `@media (max-width: 600px) { .card { padding: 8px } }` → el bloque interno con doble sangría y `padding: 8px;` con su punto y coma. `/* nota */` entre dos reglas se conserva en su línea.
- CSS con error: `a { color: red;` → resultado `a {\n  color: red;\n}` y aviso "hay una llave sin cerrar desde la línea 1". `a { color: red; } }` → aviso "sobra una llave de cierre en la línea 1".
- HTML: `<div><p>Hola <b>mundo</b></p><ul><li>a</li><li>b</li></ul></div>` es:
  ```
  <div>
    <p>Hola <b>mundo</b></p>
    <ul>
      <li>a</li>
      <li>b</li>
    </ul>
  </div>
  ```
  y minificado vuelve a ser el texto original. `<pre>  dos\n espacios</pre>` conserva sus espacios y su salto en los dos modos. `<img src="a.png" alt="x > y">` no se parte por el `>` del atributo.
- HTML con cierres: `<div><p>Hola</div>` no da aviso, porque el `</div>` cierra el `<p>` implícitamente, como hace el navegador. `<div><p>Hola` → aviso "falta cerrar `<div>` abierto en la línea 1". `<p>Hola</p></div>` → aviso "sobra una etiqueta de cierre `</div>` en la línea 1".
- SQL: `select a,b from t where x=1 and y='a b' order by a` con mayúsculas es:
  ```
  SELECT
    a,
    b
  FROM t
  WHERE x = 1
    AND y = 'a b'
  ORDER BY a
  ```
  Minificado: `SELECT a, b FROM t WHERE x = 1 AND y = 'a b' ORDER BY a`. La cadena `'a b'` y los nombres `a`, `b`, `t`, `x`, `y` no cambian; sin la casilla, `select` se queda en minúscula.
- SQL con subconsulta: `select * from (select id from t) s join u on u.id=s.id` → la subconsulta con sangría dentro de sus paréntesis y `JOIN u` al nivel de `FROM`, con `ON` sangrado.
- Texto: `"hola  \r\n\r\n\r\nmundo \t\n"` → `"hola\n\nmundo"`.
- Detección: `<p>x</p>` → HTML; `select 1` → SQL; `a{b:c}` → CSS; `hola mundo` → Texto; `x = { a: 1 }` → Texto (no CSS, porque hay `=` antes de la llave).
- Formatear lo ya formateado no cambia nada (idempotencia), en los tres lenguajes.

## 6. Diseño visual y animación

- Fondo oscuro neutro con acento ámbar (`#fbbf24`) para el modo activo y los botones principales; verde solo para "Listo" y el color de atención para los avisos. Buen contraste en todo (WCAG AA, 4,5 a 1 en textos). El contorno de foco es cian, para no confundirse con el ámbar.
- Tarjeta de hasta 720 px de ancho; a partir de 1100 px, 1200 px con entrada y resultado lado a lado, igual que en `json_formatter`. Cuadros monoespaciados de 16 px.
- **Animación 3D (Three.js):** etiquetas y símbolos translúcidos (`</>`, `{ }`, `;`) que flotan y giran despacio detrás de la tarjeta y hacen un leve destello cuando cambia el lenguaje detectado o al copiar. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

## 8. Estructura de archivos del proyecto

```
code_formatter/
├── index.html
├── terms.html
├── privacy.html
├── README.md
├── CONTEXTO.md              # Estado y cómo retomar
├── CREDITS.md               # Librerías y recursos de terceros, con su licencia
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md   # Este documento
│   └── pruebas/             # Un informe de prueba por fecha
├── tests/                   # Pruebas de la lógica (sección 9)
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Pantalla: entrada, opciones, resultado, estado, copiar, descargar y memoria
│   ├── formatters.js        # Limpieza común, detección y los formateadores de CSS, HTML y SQL
│   └── animations.js        # Símbolos 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-16). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1), y `tests/` y `docs/pruebas/`, en la fase 5 del encargo 2 (sección 9).

`formatters.js` es un archivo de lógica importado desde `main.js`, como permite CLAUDE.md 2.5. Si crece demasiado, se parte en `css_formatter.js`, `html_formatter.js` y `sql_formatter.js`, siempre importados desde `main.js`.

## 9. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-06 (fase 5 del encargo 2, D-17; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 a 4 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 9.1 Estructura de `tests/`

```
code_formatter/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── formatters.test.js          # Limpieza, detección y formateadores de CSS, HTML y SQL de js/formatters.js
├── page.test.js                # Lo que hace js/main.js: entrada, opciones, resultado, aviso, copiar y descargar
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
└── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias idénticas byte a byte de las de `financial_calculator` (fase 2 del encargo). El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/formatters.js` tal como está: sus funciones son puras y no tocan la pantalla.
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

Los casos de `formatters.js` son los valores de comprobación de la sección 4.6, que desde esta fase se prueban en `tests/`.

`tests/formatters.test.js` comprueba:

- **Los casos de 4.6,** uno por uno: CSS, HTML, SQL y Texto, formateados y minificados, con el resultado exacto.
- **Lo que no se toca (D-05):** cadenas, comentarios y atributos salen como entraron, y el contenido de `<pre>`, `<textarea>`, `<script>` y `<style>`, sin cambiar una letra.
- **Idempotencia:** formatear lo ya formateado no cambia nada, en los tres lenguajes.
- **Detección** del lenguaje, con los casos de 4.6.
- **Avisos** con su línea: llave, etiqueta, paréntesis, cadena o comentario sin cerrar o de más.
- **El tope de 40 niveles de sangría,** en el borde y uno más allá.

`tests/page.test.js` comprueba, por la página:

- Pegar un texto y ver el resultado, el lenguaje detectado y las estadísticas.
- Las opciones: lenguaje, modo, sangría y mayúsculas de SQL.
- El aviso con su línea.
- Copiar (el resultado exacto) y Descargar (nombre con la extensión del lenguaje y contenido).

`tests/storage_and_limits.test.js` comprueba, por la página:

- Abrir con lo guardado, con datos dañados y con la clave renombrada (`code_formatter_last`); y que la página sigue funcionando si no puede guardar.
- Los topes, justo en el borde y uno más allá: entrada de 2 MB, resultado de 20.000 líneas en pantalla y texto guardado de 200 KB.

### 9.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- **Conexión de los módulos con la página:** una prueba comprueba que lo que muestra la página es lo que devuelve `format_code` para el mismo texto y las mismas opciones.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 9.6 Sustituciones dentro del `iframe`

El ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `navigator.clipboard.writeText` | Guarda el texto que la página copia. Si se hace fallar, se comprueba el aviso de que no se pudo copiar |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee su nombre y su contenido sin descargar nada |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- La lectura bloqueada al cargar no se puede sustituir a tiempo, y `main.js` no se puede importar: ese caso no se prueba (9.12).

### 9.7 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **Las reglas clave de `formatters.js`:** una regla de cada lenguaje (CSS, HTML y SQL) y la de detección se alteran, una cada vez. Las constantes numéricas se alteran en ±1.
- **Los topes:** cada tope de 9.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

El informe de pruebas anota cada defecto que se introdujo y qué prueba cayó.

### 9.8 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 10 usos (6 en `animations.js` y 4 en `main.js`), que el análisis marcaba con 12 avisos (10 de `no-window` y 2 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis no marcaba nada más: no hay variables sin usar.
- No hay ninguna excepción de formato.

### 9.9 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 9.10 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 4 en `js/`: 2 en cada archivo, salvo `main.js`, que no tiene ninguna.
- No son comentarios y no se traducen: los nombres de los lenguajes, las palabras clave de SQL, las listas de etiquetas de HTML y los mensajes en español de `formatters.js` y `main.js`. La referencia a `03-arquitectura.md` de `formatters.js` se conserva.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 9.9. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 9.8 siguen sin diferencias ni advertencias.

### 9.11 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 9.9.

### 9.12 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 9.4 y el control negativo de 9.7.
- **El almacenamiento bloqueado al cargar.**

Comprobado el 2026-12-06, antes de implementar, sobre una copia temporal fuera del repositorio (Deno 2.9.8):

- `deno lint --no-config js` marca hoy los 12 avisos de 9.8 y ninguno más.
- El paquete minificado de 9.9 es idéntico antes y después de aplicar el formato a `js/` (33.393 bytes).
- Las líneas `//` vacías de `js/` son las de 9.10, y el formateador no quita ninguna.

Comprobado al implementar (fase 5 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **La traducción de los comentarios, en cuatro de las cinco comprobaciones de 9.10** (informe del 2026-12-06): el paquete minificado idéntico y el `index.html` y el `css/` iguales sin comentarios; comentarios en inglés; las mismas líneas `//` vacías; y el formato y el análisis sin diferencias ni advertencias.
- **El control negativo de la comparación de paquetes (9.9).** Con un cambio de constante, el paquete cambia (informe del 2026-12-06).
- **Con `globalThis`,** el análisis termina sin advertencias y el formato sin diferencias, y el diff del commit solo toca los `window` (informe del 2026-12-06 y su vuelta 1).
- **El control negativo de cada tope de 9.4** (hecho después del cierre; informe del 2026-12-19, secciones 1 y 3). Los 4 topes se movieron en una unidad, hacia abajo y hacia arriba: sangría de 40 niveles, entrada de 2 MB, resultado de 20.000 líneas en pantalla y texto guardado de 200 KB. Fueron 14 alteraciones (8 del tope entero y 6 de la sangría en cada lenguaje por separado) y las 14 hacen caer la suite, con código 1 y con la prueba de su borde.

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 9.4.** Están en `tests/formatters.test.js`, `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasa: 111 de 111 (informe del 2026-12-06) y 113 de 113 tras la vuelta 1. Ningún informe compara la lista de 9.4 con las pruebas.
- **La fidelidad de la traducción** (comprobación 4 de 9.10). Ningún informe dice que se leyó el diff de comentarios.

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con la red externa bloqueada desde Chrome, y pasan (informe del 2026-12-06). Es un pendiente del titular: ver el cierre de la fase 5 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

**REEMPLAZADO (2026-12-19)** por los tres bloques de arriba. Nota (2026-12-06): comprobado en la implementación y en las pruebas de Violeta (`docs/pruebas/2026-12-06-encargo-2-fase-5.md` y `docs/pruebas/2026-12-06-encargo-2-fase-5-vuelta-1.md`). Las pruebas sin conexión se emularon con Chrome sin red externa; la desconexión física de la red queda para el titular.

## 10. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 10.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Formateador de código», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 10.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 10.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 9,74 | 8,46 |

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
