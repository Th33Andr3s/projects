# Informe de Damián — Fase 9, valores de estilo en `:root` (H-4)

Fecha: 2026-12-20. Proyecto: `password_generator`. Rama `main`, sin push.

## 1. Hecho

| Archivo | Cambio |
|---|---|
| `js/main.js` | Comentario de `show_copy_result` con el texto aprobado. Solo comentario: el paquete minificado sale idéntico |
| `js/animations.js` | `PARTICLE_COLOR` (`0x2dd4bf`) pasa a `PARTICLE_COLOR_PROPERTY = "--color_accent"`. `read_particle_color()` lee la propiedad con `getComputedStyle(document.documentElement)` y le quita los espacios. `start_scene` la llama tras cargar la librería y, si llega vacía, termina sin armar la escena. `build_scene` recibe el color. Texto de la propuesta, sin cambios |
| `css/styles.css` | Hoja del prototipo de Thiago, copiada tal cual (mismo `sha256` que el archivo de la propuesta). `:root` pasa de 23 a 77 propiedades; `--radius` es ahora `--radius_extra_large`; las reglas solo escriben `var(--…)` salvo las excepciones aprobadas |
| `tests/styles.test.js` | Nuevo, 7 pruebas: la regla de valores sueltos (con casos que marca y casos que deja pasar), el CSS sin valores sueltos, la regla de colores con nombre, el CSS sin colores con nombre, la regla de propiedades, el CSS con propiedades sanas, y el color de las partículas |
| `tests/animations.test.js` | 3 casos nuevos (color recibido por la escena, nombre pedido y recorte de espacios, sin color no hay escena) y un caso existente que ahora pone `--color_accent`, como dice la arquitectura (1.4) |
| `tests/index.html` | `./styles.test.js` en `TEST_FILES` |

Nombres de la arquitectura seguidos tal cual: `tests/styles.test.js`, `read_particle_color`, `PARTICLE_COLOR_PROPERTY`, las propiedades de la propuesta y los tres casos del color en `animations.test.js`. Se añadió un cuarto caso (el recorte de espacios, ver sección 5, suposición 2).

## 2. Comprobado

Todo el 2026-12-20, en Chrome sin ventana con el lanzador del proyecto, Python y Deno 2.9.8.

| Qué | Resultado |
|---|---|
| Suite antes de empezar | `PASS 115/115` |
| Suite al final | `PASS 125/125` (115 + 7 de `styles.test.js` + 3 casos nuevos de `animations.test.js`). El total subió al registrar el archivo |
| `deno fmt --no-config --check js tests` | 20 archivos, sin diferencias |
| `deno lint --no-config js tests` | 18 archivos, sin advertencias |
| `python -m py_compile` de los 4 programas de Python de `tests/` | Compilan |
| Comentario de `main.js` | Paquete minificado (1.10) idéntico byte a byte antes y después. Control: cambiar `COPIED_MILLISECONDS` de 2000 a 2001 en una copia lo hace diferir |
| Hoja de estilos contra la anterior | Programa propio (`dam_f9/equiv.py`, fuera del repositorio): 200 declaraciones en cada hoja, con los `var()` resueltos y `--radius` resuelto a su valor, 0 diferencias. Control: un radio de 8 a 9 px da 1 diferencia |
| Propiedades de `:root` | 77 (contadas con `grep`) |

### Control negativo (1.8, fase 9)

Un defecto cada vez, en una copia del proyecto completo fuera del repositorio (`dam_f9/negative.py`), con el lanzador. Todos dieron código 1 salvo el último. Control sin alterar: `PASS 125/125`, código 0.

| Alteración | Código | Pruebas que cayeron |
|---|---|---|
| Hexadecimal en `.char_digit` | 1 | valores sueltos; colores con nombre; propiedades (efecto: `--color_digit` queda sin usar) |
| `hsl()` en `.char_digit` | 1 | las mismas tres |
| `rgba()` en `.notice` | 1 | las mismas tres |
| Color con nombre (`orange`) en `.char_symbol` | 1 | colores con nombre; propiedades |
| `24px 16px` en `.page` | 1 | valores sueltos |
| `0.95rem` en `.page_subtitle` | 1 | valores sueltos |
| `0.25s` en la barra de fortaleza | 1 | valores sueltos; propiedades |
| `16px` de radio en `.card` | 1 | valores sueltos; colores con nombre; propiedades |
| Sombra escrita en `.card` | 1 | valores sueltos; colores con nombre; propiedades |
| `z-index: 1` en `.page` | 1 | valores sueltos; propiedades |
| `line-height: 1.5` en `body` | 1 | valores sueltos |
| `font-weight: 700` en `.strength_label` | 1 | valores sueltos; propiedades |
| Base de `flex` escrita (`1 1 130px`) en `.button` | 1 | valores sueltos; propiedades |
| Propiedad sin definir (`--space_33`) | 1 | propiedades |
| `--space_2` que se refiere a sí misma | 1 | propiedades |
| `--space_2` definida dos veces | 1 | propiedades |
| Propiedad sin usar | 1 | propiedades |
| Segundo bloque `:root` | 1 | valores sueltos (exige un solo bloque) |
| `--color_accent` como `rgb()` | 1 | color de las partículas |
| `0x2dd4bf` de vuelta en `js/animations.js` | 1 | color de las partículas |
| Color escrito en el JS como `"#2dd4bf"`, como número y como `rgb()`, en base y material a la vez | 1 los tres | casos del color de `animations.test.js` (y `styles.test.js` en los dos primeros) |
| Color escrito solo en el color base; solo en el material | 1 los dos | casos del color de `animations.test.js` |
| Escena armada sin color (quitar `if (!particle_color) return;`) | 1 | «sin `--color_accent` no se arma la escena» |
| Leer `--color_accent_strong` en lugar de `--color_accent` | 1 | casos del color; `styles.test.js` |
| Quitar `.trim()` | **0 en la primera versión del caso; 1 tras la corrección** | Ver sección 4 |
| `styles.test.js` fuera de `TEST_FILES` | 0, `PASS 118/118` | Nada cae; solo baja el total de 125 a 118 (1.13 ya lo dice) |

Nota: las pruebas de «colores con nombre» y de propiedades caen a veces como efecto y no como causa: la regla lee `px` o las letras de un hexadecimal como una palabra en una propiedad de borde o de color, y el valor sustituido deja su propiedad sin usar. La causa es la de la primera columna.

Dentro de `styles.test.js`, las pruebas de la regla de valores, la de colores con nombre y la de propiedades llevan además su propia lista de casos: valores que deben marcar y valores que deben dejar pasar (entre ellos cada excepción de 4.9, y las excepciones con selector o propiedad fuera de su sitio). Esas listas se ejecutaron con la suite en verde; no cuenté sus casos uno a uno.

## 3. No verificado

- **Capturas píxel a píxel del criterio 2.** No las hice: la arquitectura (4.10) las asigna a la prueba de la fase. Lo que sí comprobé es la igualdad declaración por declaración de las dos hojas (sección 2). Esa comparación no ve que el navegador aplique igual cada declaración; lo vio Thiago en estilos calculados sobre el prototipo, que es el mismo archivo.
- **Que el color de las partículas se dibuje igual en pantalla.** Las pruebas vigilan qué color recibe la escena (con una librería falsa), no lo que se pinta. Con la librería real, en la página real, no lo comprobé.
- **La página real con WebGL: consola sin errores y escena creada.** No lo ejecuté; los casos nuevos usan una librería falsa.
- **Otros navegadores y celulares.** Solo Chrome sin ventana. En particular, no vi qué devuelve `getPropertyValue` en Firefox o Safari: el `.trim()` y su caso sustituto existen por eso.
- **Estados con el puntero encima, con el foco, al pulsar y niveles de fortaleza,** en el navegador: los cubre solo la comparación de declaraciones.
- Pruebas de Violeta, revisión independiente (H.6): fuera de mi encargo.

## 4. Errores corregidos y hallazgos de la propia implementación

- **Quitar `.trim()` no hacía caer ninguna prueba** (primera versión del caso de espacios): Chrome devuelve la propiedad ya recortada. Se sustituyó `getComputedStyle` por uno que devuelve el valor con espacios y anota el nombre pedido. Con el cambio, quitar `.trim()` da código 1. Commit `7f6d86f`. Lección de «una prueba que nombra una regla puede no vigilarla».
- **El texto de la propuesta choca con la prueba de la arquitectura.** El comentario aprobado de `read_particle_color` cita el ejemplo `"#2dd4bf"`, y la prueba pedida («`js/animations.js` no contiene `2dd4bf`») lo habría marcado. Resolví buscar el color solo en el código, sin comentarios. Ver suposición 1.

## 5. Suposiciones (el titular puede cambiarlas)

1. **El color escrito en un comentario no cuenta.** `styles.test.js` quita los comentarios del JS antes de buscar `2dd4bf`. Así se conserva el texto aprobado del comentario. Alternativa: cambiar el ejemplo del comentario por otro. La arquitectura (1.4) dice «no lleva escrito el color del acento»: sigue siendo cierto del código, pero conviene que Antonella lo afine («en el código, sin contar los comentarios»).
2. **Cuarto caso en `animations.test.js`.** Sustituye `getComputedStyle` para vigilar el nombre pedido y el recorte de espacios. No está en la lista de tres casos aprobados; si el titular lo ve de más, se quita sin tocar el producto (y `.trim()` volvería a quedar sin vigilancia en Chrome).
3. **Orden de los commits.** Cambié el orden sugerido: el JS y sus pruebas van antes que el CSS y `styles.test.js`, porque la prueba del color de las partículas falla mientras `js/animations.js` lleve el color. Así cada commit queda en verde.
4. **Las excepciones con selector.** Las del `.visually_hidden` (`1px` y `inset(50%)`) y las de `grid-template-columns` y `flex` valen solo en su selector o propiedad. Es más estricto que la propuesta, que las describe por lugar.
5. **Colores con nombre.** La regla mira las propiedades `color`, `background`, `background-color`, las que empiezan por `border` u `outline`, `box-shadow` y `accent-color`, y el valor de `border-radius` entra también (solo lleva `var()`).

## 6. Dudas para Antonella

Ninguna que bloquee.

Para poner al día en la arquitectura (no lo toqué; estaba aprobada tal cual):
- 1.4, línea del color de las partículas: «no lleva escrito el color del acento» (ver suposición 1), y el cuarto caso de `animations.test.js`.
- Sección 4 inicial (línea 599: «Hasta que la fase se implemente, el código no coincide»): quedó vieja con estos commits. Las frases de «se comprueba al probar la fase» siguen siendo de Violeta.
- 1.8, línea de la fase 9: el defecto «quitar `.trim()`» no estaba; ahora cae el caso del recorte.
- `CONTEXTO.md`, estado de la cadena: no lo toqué.

## 7. Lecciones

- Una propiedad CSS personalizada leída con `getComputedStyle` en Chrome llega sin espacios, así que un `.trim()` no se vigila con el estilo real; hay que sustituir `getComputedStyle`.
- Una propuesta con un texto de comentario y una prueba que busca un valor en el mismo archivo puede chocar entre sí: busca el valor sin comentarios.
- Al copiar el proyecto a una carpeta temporal para un control negativo, no excluyas `docs/`: una prueba de la suite lee la arquitectura y el control sin alterar falla (me ocurrió en la primera corrida, que descarté).

## 8. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera. `docs/06-lecciones.md`: líneas 1 a 150 de 150. Apliqué: secciones 1 y 2; A.3; C.3; D.2 (regla 1) y D.3; F.1 y F.2; G.1 a G.3; H.1, H.2 y H.4; J.2 a J.5; K.2 y K.3; M.1, M.3 y M.5. Leí también el plan (fase 9), la arquitectura (líneas 1 a 340 y 740 a 947), la propuesta de Thiago entera, `CONTEXTO.md` hasta la sección 7, `js/animations.js`, `js/main.js` (líneas 268 a 293), `css/styles.css`, `tests/animations.test.js`, `tests/texts.test.js` y `tests/index.html`.

Regla del proyecto contra la guía: ninguna choca.

## 9. Commits locales

| Hash | Mensaje |
|---|---|
| `b7ae8df` | docs(password_generator): corrige el comentario de show_copy_result, solo una copia que sale bien quita el aviso (h-4, fase 9) |
| `b52fd79` | refactor(password_generator): el color de las partículas se lee de --color_accent (h-4, fase 9) |
| `7f6d86f` | test(password_generator): el caso del color vigila el recorte de espacios con getComputedStyle sustituido (h-4, fase 9) |
| `738f5e0` | refactor(password_generator): valores de estilo en propiedades de :root y prueba que los vigila (h-4, fase 9) |

Este informe va en un quinto commit, `docs(password_generator): informe de Damián de la fase 9`.

Procesos: ninguno abierto. Comprobado por línea de comandos al final: sin Chrome con puerto de depuración, sin servidor de desarrollo, sin el programa del control negativo. Carpetas temporales: `dam_f9` en el temporal de la sesión (copia de trabajo `cn` ya borrada).

— Damián · Desarrollo
