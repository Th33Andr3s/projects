# Arquitectura — Formateador de código

Última actualización: 2026-12-04

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original para que las referencias del código (`js/formatters.js` cita «PLAN 4.1», «PLAN 4.2», etc.) sigan encontrando su texto aquí.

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
La fase 2 (CSS) y la fase 3 (HTML y SQL) corren una prueba automática con estos casos, calculados aparte:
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
├── README.md
├── CONTEXTO.md              # Estado y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md   # Este documento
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

El árbol original listaba `PLAN.md` en lugar de `CONTEXTO.md` y `docs/`; se actualizó en la migración del 2026-12-04 (D-16).

`formatters.js` es un archivo de lógica importado desde `main.js`, como permite CLAUDE.md 2.5. Si crece demasiado, se parte en `css_formatter.js`, `html_formatter.js` y `sql_formatter.js`, siempre importados desde `main.js`.
