# Informe de pruebas, fase 9, vuelta 1 (E-012 y O-1)

Proyecto: `password_generator`. Fecha: 2026-12-20. Pruebas de Violeta sobre los commits `dec7202`, `df42510` y `0c99479` de Damián. Informe anterior mío: `2026-12-20-fase-9-violeta.md`. Chrome 159 de escritorio, sin ventana. No cambié código del producto ni pruebas: solo escribí este informe.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial (`python tests/run_tests.py`) | **138 ejecutadas, 138 `PASA`, 0 `FALLA`, 0 `BLOQUEADA`, 0 `NO EJECUTADA`**, código 0. Son 129 de Damián (125 + 4 nuevas en `styles.test.js`) y 9 mías |
| `deno fmt --no-config --check` y `deno lint --no-config` sobre `js` y `tests` | Sin diferencias ni advertencias (21 y 19 archivos) |
| Control negativo | **18 alteraciones** en copias: 17 hicieron caer la suite; **1 no** (E-013) |
| Errores anteriores | E-012 **CORREGIDO**; O-1 **CORREGIDA** |
| Errores nuevos | **1**, de severidad Baja (E-013) |
| Regresiones | 0 |

## 2. Estado de errores anteriores

| ID | Estado | Cómo lo comprobé |
|---|---|---|
| E-012 (colores y tamaños a mano que la suite dejaba pasar) | **CORREGIDO** | Mis 4 alteraciones de entonces (`text-shadow: 0 0 var(--space_2) red`, `caret-color: red`, `fill: red`, `font-size: large`) dan ahora código 1, con `FAIL 1/138` cada una; antes daban `PASS 133/133`. Además probé 5 variantes nuevas (ver sección 3) |
| O-1 (`index.html` no se leía) | **CORREGIDA** | Un `style="color:#ff0000"` en el subtítulo da `FAIL` en la prueba nueva de `index.html` (y en 3 de mis pruebas de valores, porque cambia el color). Sin alterar: `PASS 138/138` |

## 3. Qué comprobé y cómo

Todo en copias fuera del repositorio, una alteración cada vez, con el diff de cada copia comprobado (cada texto a cambiar aparece una sola vez) y la suite completa con el lanzador. Copia sin alterar: `PASS 138/138`, código 0.

| Alteración | Resultado | Prueba que cayó |
|---|---|---|
| G01 `text-shadow: 0 0 var(--space_2) red` | Cae | palabras de color en el CSS |
| G02 `caret-color: red` | Cae | palabras de color |
| G03 `font-size: large` | Cae | medidas con palabra |
| G04 `style="color:#ff0000"` en `index.html` | Cae | `index.html` sin style (y 3 de valores mías) |
| G05 `fill: red` | Cae | palabras de color |
| H02 `border-bottom: Thick solid …` | Cae, **por la regla de colores** | palabras de color (la de medidas con palabra no lo ve, ver E-013) |
| H03 `<STYLE>` en mayúsculas en `index.html` | Cae | `index.html` sin style |
| H04 `style='…'` con comillas simples | Cae | `index.html` sin style (y mías) |
| H05 `-webkit-text-fill-color: red` (propiedad que no estaba en mis casos) | Cae | palabras de color |
| H06 `text-shadow: var(--shadow_card) RED` (color en mayúsculas) | Cae | palabras de color |
| H07 `font: large serif` | Cae | medidas con palabra |
| H08 `background: Red` | Cae | palabras de color |
| **H01 `font-size: LARGE`** (en mayúsculas) | **No cae**, `PASS 138/138` | — (E-013) |
| Regresiones de la fase: acento `#2dd4c0`; escena armada sin color; comentario viejo de `show_copy_result`; hexadecimal en `.char_digit` | Caen | las 4 de valores y color (4); «sin color no se arma la escena» (1); la del comentario (1); las 3 de formas de Damián (3) |
| `styles.test.js` quitado de `TEST_FILES` | Cae | mi prueba de la lista (`FAIL 1/127`) |

Sobre las 5 decisiones del titular:

1. **Decisión 1 (E-012):** cumplida; ver arriba.
2. **Decisión 2 (el color citado en un comentario no cuenta):** sigue como estaba; el JavaScript no cambió y su prueba pasa.
3. **Decisión 3 (O-1):** cumplida; la prueba exige también que `index.html` enlace `./css/styles.css`, para no leer una página vacía.
4. **Decisión 4 (cuarto caso de `animations.test.js`):** se queda; sigue en verde y mi alteración «sin `.trim()`» del informe anterior sigue cayendo en él.
5. **Decisión 5:** mi archivo sigue en `TEST_FILES` y pasa (9 de 9); no lo toqué.

### Regresión de los seis criterios

`git diff c5eee09 HEAD` sobre `css/`, `js/`, `index.html` y `assets/` **no tiene ningún cambio** (leído con `git diff --stat`, vacío), y `docs/03-arquitectura.md` tampoco cambió. Por eso **no repetí** las capturas, la comparación de estilos ni las comprobaciones de partículas y consola del informe anterior: lo que midieron sigue valiendo para este código. Lo que cambió es solo `tests/styles.test.js` (y documentos), y eso sí lo probé.

## 4. Errores

### E-013 — La regla de medidas con palabra no distingue mayúsculas y minúsculas

- **Severidad:** Baja. El CSS actual no escribe ninguna medida con palabra; el hueco es de la prueba hacia adelante.
- **Dónde:** `tests/styles.test.js`, `find_size_words` y `SIZE_WORDS`.
- **Cómo se encontró:** control negativo propio, buscando lo que la regla nueva no mira.
- **Pasos para reproducir:** 1. Copia del proyecto fuera del repositorio. 2. En `css/styles.css`, dentro de `.page_subtitle`, añadir `font-size: LARGE;`. 3. `python tests/run_tests.py`.
- **Esperado:** `FAIL`: una medida escrita a mano fuera de `:root` (criterio 1). Las palabras clave de CSS no distinguen mayúsculas, y `LARGE` da el mismo tamaño que `large`.
- **Obtenido:** `PASS 138/138`, código 0.
- **Frecuencia:** siempre (1 de 1).
- **Causa raíz (comprobada en la prueba):** `SIZE_WORDS.includes(word)` compara con la palabra tal cual; las palabras de la lista están en minúscula. Con `Thick` en un borde la alteración sí cayó, pero por la regla de colores, no por la de medidas.
- **Corrección:** pendiente (una línea: pasar la palabra a minúscula antes de comparar, más un caso en la lista de «debe marcar»).
- **Prueba de regresión:** la alteración anterior debe dar código 1.
- **Estado:** abierto.

### Observaciones (sin error)

- **O-6. `NON_COLOR_PROPERTIES` es una lista cerrada de 45 propiedades.** Una propiedad nueva con palabra clave hará caer la prueba hasta que se añada a la lista. Es lo que Damián documentó y lo que pedí; lo anoto para que quien cambie el CSS lo sepa.
- **O-7. Los estilos que escribe el JavaScript** (`element.style`) siguen sin leerse; lo declara Damián y lo dice el encabezado de la prueba.
- **O-8. Los conteos de Damián** quedaron corregidos en `0c99479`; coinciden con lo que medí (138 en total, 11 pruebas en `styles.test.js`).

## 5. Bots del catálogo

Usados, sin receta: `BotDeEjecuciónDePruebas`, `BotDeAnálisisEstático` y `BotDePruebaDeRegresión` (suite, `deno fmt`, `deno lint`, y la comparación del diff del producto). El control negativo de esta vuelta usó el programa de alteraciones ya hecho para el informe anterior (`vio_f9_mut.py`, en la carpeta temporal). Ninguna receta nueva ni cambiada en esta vuelta.

Descartados: `BotDeComparaciónDeCapturas`, `BotDeDetecciónDeRecursosFaltantes`, contraste, diseño adaptable y teclado, porque el producto no cambió (ver arriba); los demás por los motivos del informe anterior.

## 6. No cubierto

- Las capturas, los estilos calculados y la consola no se repitieron (el producto no cambió).
- Los estilos que escribe el JavaScript.
- Otros navegadores y celulares.
- Que la lista de propiedades sin color sea completa para el futuro: es una lista cerrada a propósito.

## 7. Pruebas recomendadas

> Recomiendo esta prueba: una vuelta corta de Damián para cerrar E-013 (comparar las palabras de tamaño en minúscula) con su caso en la lista «debe marcar» y su alteración de control negativo. Puede tomar unos 20 minutos (estimado, no medido). Sirve para cerrar el último hueco que encontré en la regla de medidas.

Siguen abiertas con el titular mis dos recomendaciones del informe anterior (la prueba en iPhone, Android, Firefox y Safari, y la comparación del fondo en movimiento).

## 8. Dudas para Antonella

1. **E-013 (Baja):** (a) una vuelta mínima de Damián, o (b) aceptarlo y anotarlo como límite en 1.4 de la arquitectura. Recomiendo (a): es una línea y la prueba ya está abierta; si el titular quiere cerrar la fase sin otra vuelta, (b) es aceptable porque el CSS actual no tiene ninguna medida con palabra.
2. Las 10 frases de la arquitectura de mi informe anterior siguen pendientes; a ellas se suman las de Damián (1.4: viñetas de colores, de palabras de tamaño y de `index.html`, y el final «Tampoco lee `index.html`»; 1.8: sus 14 alteraciones; 1.13: `styles.test.js` tiene 11 pruebas, no 7) y la que dice que la suite no vigila el aspecto (ahora la vigilan mis valores).

## 9. Lecciones

- **Las palabras clave de CSS no distinguen mayúsculas.** Una regla que compara palabras debe pasarlas a minúscula, y su lista de «debe marcar» necesita un caso en mayúsculas.
- **Cuando una alteración cae por la regla vecina, no cuenta como vigilada por la suya.** `Thick` cayó por la regla de colores, no por la de medidas: al leer el control negativo, mira qué prueba cayó, no solo que algo cayó.

## 10. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006 en la primera entrega de esta sesión; no la releí. Apliqué H.1, H.4 y H.5, J.2 a J.4 y M.5.
- `docs/06-lecciones.md`: 1 a 150 de 150, en la primera entrega.
- Esta vuelta: el informe de Damián de la vuelta 1 entero, el diff de `tests/styles.test.js` entre `c5eee09` y `HEAD`, el CONTEXTO y el registro del plan.
- Choques entre la guía y las reglas del proyecto: ninguno.

## 11. Archivos y commits

Escribí en el proyecto: `docs/pruebas/2026-12-20-fase-9-violeta-vuelta-1.md` (este informe). Ningún archivo de pruebas nuevo ni cambiado. Sin recetas nuevas.

Temporales: `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\vio_f9\` (`base_v1`, `mut4`, `mut4.log`).

Procesos: el programa de alteraciones lanzó y cerró el lanzador y su Chrome en cada copia; comprobé por línea de comandos que no queda ninguno mío.

Commit: ver `git log` (`docs(password_generator): informe de violeta de la vuelta 1 de la fase 9`).

— Violeta · Testing y auditoría
