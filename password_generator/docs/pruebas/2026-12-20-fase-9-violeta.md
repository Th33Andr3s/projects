# Informe de pruebas, fase 9 (valores de estilo en `:root`, H-4)

Proyecto: `password_generator`. Fecha: 2026-12-20. Pruebas de Violeta sobre los commits `b7ae8df`, `b52fd79`, `7f6d86f`, `738f5e0` y `d91f3de` de Damián, contra los seis criterios de aceptación de la fase 9 (`docs/01-plan-de-trabajo.md`, sección 4, «Fase 9»). Estado anterior a la fase: `09d628b`. Navegador: Chrome 159.0.8154.108 de escritorio, sin ventana, en Windows. No cambié código del producto.

Decisiones del titular que apliqué (2026-12-20): capturas con «azar fijo y fondo apagado», color de las partículas aparte; escala por múltiplo de 2 px; colores repetidos de `:root` se dejan; sin hoja de estilos no hay fondo 3D.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial (`python tests/run_tests.py`) | **134 ejecutadas, 134 `PASA`, 0 `FALLA`, 0 `BLOQUEADA`, 0 `NO EJECUTADA`**, código 0. Son 125 de Damián y 9 mías |
| `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` | Sin diferencias ni advertencias (21 y 19 archivos, con mi archivo) |
| Comprobaciones fuera de la suite (sección 3) | **14 ejecutadas, 14 `PASA`** (la 1 con una salvedad de 1 píxel; la 14 deja frases pendientes de Antonella) |
| Control negativo | **55 alteraciones** en copias (sección 3, «Control negativo»): 50 hicieron caer la suite; **4 no** (huecos de la regla de Damián, E-012) y 1 no puede caer (mi archivo quitado de la lista del ejecutor: el límite que ya dice 1.13). La copia sin alterar dio `PASS` las tres veces |
| Errores nuevos | **1**, de severidad Baja (E-012) |
| Observaciones | 5 (sección 4) |

Criterios de aceptación:

| # | Criterio | Resultado |
|---|---|---|
| 1 | Fuera de `:root`, sin colores, tamaños, espaciados, radios, sombras ni duraciones a mano | **Cumple.** Lo comprobé con mi propia búsqueda y con la comparación de estilos (sección 3, 3 y 4). La prueba que lo vigila tiene un hueco menor (E-012) |
| 2 | La página se ve exactamente igual (capturas idénticas, 5 tamaños × texto al 100 % y 200 % × 3 estados) | **Cumple, con una salvedad:** 65 de 67 capturas idénticas; las otras 2 difieren en 1 píxel del botón del deslizador, que también varía entre dos corridas de la misma página de antes |
| 3 | El color de las partículas se define una vez | **Cumple.** `--color_accent` es la fuente; el JavaScript lo lee. `#2dd4bf` aparece también en `--color_strength_very_strong` por decisión del titular («Dejarlos») y en un comentario de `js/animations.js` |
| 4 | El comentario de `show_copy_result` dice que el aviso lo quita una copia que sale bien | **Cumple** (texto exacto de la propuesta; lo vigila mi prueba nueva) |
| 5 | Una prueba vigila el criterio 1 con control negativo; suite, `deno fmt` y `deno lint` limpios | **Cumple.** Las 17 alteraciones de Damián que repetí cayeron; la prueba tiene 4 huecos (E-012) |
| 6 | La arquitectura describe el resultado; frases previas al día con este informe | **Describe el resultado sin afirmaciones falsas** (lo contrasté). Las frases por poner al día son de Antonella y Thiago: la lista, en la sección 6 |

## 2. Estado de errores anteriores

No hay un informe mío anterior de esta fase. De las fases anteriores, no los reprodujo la fase 9 ni la toca: E-005 (consola sin WebGL) sigue **CORREGIDO**, comprobado otra vez en la comprobación 9.

## 3. Qué comprobé y cómo

Todas las comprobaciones de navegador usaron Chrome 159 sin ventana, con la caché apagada, un perfil temporal, la página servida por `http://127.0.0.1` con `python -m http.server` desde una raíz con una carpeta por versión (`old` = `09d628b`, `new` = `HEAD`), y el almacenamiento limpiado antes de cada carga. El azar (`crypto.getRandomValues` y `Math.random`) lo fijé desde fuera de la página, con `Page.addScriptToEvaluateOnNewDocument`; no toqué el producto.

### Comprobaciones fuera de la suite

| # | Comprobación | Resultado |
|---|---|---|
| 1 | **Capturas, criterio 2.** 5 tamaños (320×568, 360×740, 390×844, 768×1024, 1440×900) × texto al 100 % y 200 % (`font-size` de la raíz) × 3 estados (inicial; aviso de las opciones, que salió con las cuatro casillas pulsadas; aviso de la copia fallida). 30 casos por versión, 67 capturas (una por pantalla de desplazamiento). Fondo 3D apagado con `--disable-3d-apis` en las dos | `PASA` con salvedad. **65 de 67 idénticas** (se decodifican los PNG; 33.062.408 píxeles comparados). Las 2 restantes (`768×1024`, texto al 200 %, inicial, dos pantallas) difieren en **1 píxel**, en el botón del deslizador |
| 2 | **Esos 2 casos, repetidos.** 10 capturas por versión, dos veces: la versión de antes da 3 resultados distintos (dos frecuentes y uno raro) y la nueva da solo 2, los mismos de antes. Dos corridas completas de la versión de antes entre sí también difieren en 2 píxeles en ese mismo punto | `PASA`. Es variación del dibujo del botón del deslizador, no un cambio de la fase |
| 3 | **Control de las capturas.** Copia con el radio de la tarjeta en 17 px en lugar de 16, y otra con el color de la tarjeta `#17212d` en lugar de `#17212c` | `PASA`: 67 de 67 capturas distintas en las dos. El método ve un cambio de 1 px y de 1 en un canal de color |
| 4 | **Estilos calculados, antes contra ahora.** 334 instantáneas: 5 tamaños × 2 escalas × 3 estados × movimiento reducido en los dos sentidos (60), los 5 niveles de fortaleza en 2 tamaños (10), y 11 elementos interactivos con 6 combinaciones de pseudoestado forzado (`hover`, `active`, `focus`, `focus-visible` y mezclas) en 2 tamaños y 2 modos de movimiento (264). De cada elemento y de sus `::before` y `::after`: todas las propiedades que no son propiedades personalizadas, más su caja | `PASA`. 46.532 entradas, 4 diferencias, todas en **una** instantánea: el botón de copiar a medio camino de una transición (en esa corrida, la versión de antes). En 24 repeticiones de esa instantánea (12 de cada versión) volvió a salir a medio camino 1 vez, en la versión nueva y ninguna en la de antes: es el momento del sondeo, no un cambio |
| 5 | **Control de la comparación de estilos** (radio de 17 px) | `PASA`: 342 diferencias, en las 334 instantáneas |
| 6 | **Valores de 113 pares selector/propiedad** (colores, medidas, pesos, sombra, capas…) a 900×700, 360×700 y 900×900, antes y ahora | `PASA`: 339 de 339 valores iguales. Son los que escribí en mi prueba nueva |
| 7 | **Partículas en pantalla.** Con WebGL, un solo cuadro (movimiento reducido), azar fijo, 1440×900: 4 capturas (2 de antes, 2 de ahora) | `PASA`: las 4 son **byte a byte idénticas** (mismo SHA-256). En la franja izquierda, fuera de la tarjeta, 213 píxeles de partícula con un cambio medio de color de (4,6; 22,2; 19,6), el verde azulado del acento, igual antes y ahora |
| 8 | **Partículas con otro acento.** Copia con `--color_accent: #ff0000` | `PASA`: 215 píxeles de partícula con cambio medio (26,9; −0,6; −0,8): el color del fondo 3D sigue a la propiedad. Es la prueba de que «se define una sola vez» funciona en pantalla |
| 9 | **Consola.** Con WebGL: 0 mensajes, `three.module.js` pedido una vez, escena creada en `scene_canvas` con 1 dibujo. Sin WebGL (`--disable-3d-apis`), con `BotDeDetecciónDeRecursosFaltantes`: 8 peticiones y 0 hallazgos; con WebGL, 9 peticiones y 0 hallazgos | `PASA` |
| 10 | **Sin hoja de estilos** (bloqueando `styles.css` con `Fetch.failRequest`; decisión «Opción 1») | `PASA`. Página nueva: `--color_accent` vacío, 0 dibujos, ningún lienzo de escena, sin contexto 2d del punto; el único mensaje es el del navegador por la hoja bloqueada. Página de antes: la escena se arma (1 dibujo). El cambio de comportamiento es el decidido |
| 11 | **Criterio 4.** Diff de `js/main.js`: solo cambian 3 líneas de comentario; el texto es el de la propuesta. Mi prueba lo exige y que ya no diga «copy again» | `PASA` |
| 12 | **Criterio 3.** Búsqueda de `2dd4bf`, `45, 212, 191`, `0x` de seis cifras y `getComputedStyle` en `css`, `js` e `index.html` | `PASA`: `#2dd4bf` está en `--color_accent`, en `--color_strength_very_strong` (decidido) y en un comentario; el JavaScript solo lleva `0x000000` y `0xffffff` (borrado y destello, que la propuesta deja fuera) |
| 13 | **Lo que dice Damián.** `:root` tiene 77 propiedades; la hoja tiene el mismo SHA-256 que la del prototipo de Thiago; `index.html` y `js/texts.js` no cambiaron; `fmt` y `lint` limpios | `PASA` |
| 14 | **Criterio 6.** Contrasté 1.1, 1.4 (regla de `styles.test.js`), 4.7 (color de las partículas) y 4.9 (colores, tipografía, tamaños, radios, bordes, capas, transiciones, espaciado y excepciones) con el CSS y el JavaScript | `PASA`: ninguna afirmación falsa. Hay frases viejas por poner al día (sección 6) |

### Mis pruebas nuevas (`tests/violeta_phase9.test.js`, 9 pruebas)

Cubren lo que las de Damián no vigilaban. Las suyas vigilan la **forma** (ningún valor suelto, propiedades sanas); las mías, que los **valores** detrás de las propiedades siguen siendo los de antes:

- 3 pruebas: 113 valores calculados de la página real, en un iframe de 900×700, 360×700 y 900×900 (las alturas de 700 y de 900 px dejan dentro y fuera la consulta `max-height: 880px`). Los valores esperados están escritos en el archivo, medidos en la página de `09d628b`.
- Aviso de las opciones y aviso de la copia fallida: su estilo calculado.
- Los 5 niveles de fortaleza: color de la etiqueta y de cada segmento.
- Foco, escala al pulsar y duraciones: valores de las propiedades, leídos con un elemento auxiliar.
- Con la hoja de estilos real aplicada (`adoptedStyleSheets`), la escena recibe `#2dd4bf`, el color que el código escribía antes.
- El comentario de `show_copy_result` (criterio 4).
- `styles.test.js` y mi archivo están en `TEST_FILES` de `tests/index.html`.

Cinco de ellas pasan también sobre la copia de antes de la fase (las tres de valores, la del aviso y la de los niveles); eso demuestra que miden la página de antes. Las otras cuatro dependen de lo nuevo (propiedades, lectura del color, comentario, lista) y caen sobre esa copia, como debe ser (`FAIL 3/123` en la copia de antes con las ocho primeras; la de la lista se añadió después).

Registré el archivo en `TEST_FILES` de `tests/index.html` (una línea). El total subió de 125 a 134.

### Control negativo (H.1)

Siempre en copias fuera del repositorio, una alteración cada vez, con el diff de cada copia impreso y comprobado (cada texto a cambiar aparece una sola vez). Copia sin alterar: `PASS 133/133` y, tras añadir mi última prueba, `PASS 134/134`.

**A. Valores de `:root` (25 alteraciones, todas cayeron, todas por mis pruebas).** Ninguna hizo caer las 125 de Damián: sus pruebas vigilan la forma, no el valor.

| Alteración | Cayeron |
|---|---|
| Radio de la tarjeta 16→17 px; color de la tarjeta; `--space_8` 16→18; sombra 50→51 px; capa de la página 1→2; espaciado de letra de la contraseña; casilla 22→23; resplandor 45→46 %; borde de control 1,5→2 px; segmento 8→9 px; enlace de salto −100→−101; capa del salto 20→21; interlineado del pie; base del botón 130→131; ancho de la tarjeta 480→481 (15 alteraciones) | Las 3 pruebas de valores (3 de 3 en cada una) |
| Tamaño de letra del título (`1.7rem`→`1.71rem`) | 2 de las 3 pruebas de valores (la del iframe de 360 px no ve la diferencia: ahí manda el `5.2vw`) |
| Peso 600→500 | Las 3 de valores y la de los avisos (4) |
| Acento `#2dd4bf`→`#2dd4c0` | Las 3 de valores y la del color de la escena (4) |
| Color de la fortaleza media | La de los niveles (1) |
| Fondo del aviso 0,1→0,11; radio pequeño 8→9 | La de los avisos (1 en cada una) |
| Duración del hover 0,2→0,3 s; escala al pulsar 0,98→0,97; contorno del foco 3→4 px; color del foco | La de foco, escala y duraciones (1 en cada una) |

**B. Color de las partículas y comentario (6 alteraciones, todas cayeron).** Leer `--color_accent_strong` (4 pruebas: dos de Damián, la de `styles.test.js` y la mía); quitar `.trim()` (solo el caso de espacios de Damián); devolver `"#2dd4bf"` en la lectura (4); devolver el número `0x2dd4bf` en la lectura (5, una de ellas mía); armar la escena sin color (el caso «sin color», 1); y volver al comentario viejo (solo mi prueba nueva).

**C. Las alteraciones de Damián que repetí (17 de 17 cayeron, con el lanzador y la suite entera):** hexadecimal en `.char_digit`, `rgba()` en `.notice`, `24px 16px` en `.page`, `0.95rem` en el subtítulo, `0.25s` en la barra, `16px` de radio, la sombra escrita, `z-index: 1`, `line-height: 1.5`, `font-weight: 700`, la base de `flex` escrita, una propiedad sin definir, una circular, una repetida, una sin usar, un color con nombre y un segundo `:root`.

**D. Mis propias comprobaciones de la lista del ejecutor.** Quitar `styles.test.js` de `TEST_FILES`: cae mi prueba de la lista (`FAIL 1/127`); antes no caía ninguna (Damián lo anotó: el total solo bajaba de 125 a 118). Quitar mi propio archivo de la lista: `PASS 125/125`, no cae nada, porque la prueba que vigila la lista es la que dejó de correr. Es el mismo límite que ya dice 1.13.

**E. Huecos buscados en la regla de Damián (E-012).** Cuatro alteraciones que dejan un color o un tamaño escrito a mano **no cayeron** (`PASS 133/133`): `text-shadow: 0 0 var(--space_2) red`, `caret-color: red`, `fill: red` y `font-size: large`. La quinta, un `style="color:#ff0000"` en `index.html`, sí hizo caer las tres pruebas de valores de mi archivo, porque cambia el color del subtítulo, no la regla de Damián (que no lee `index.html`).

## 4. Errores

### E-012 — La regla de colores y la de tamaños de `styles.test.js` dejan pasar un color o un tamaño escrito a mano

- **Severidad:** Baja. El CSS actual cumple el criterio 1; el hueco es de la prueba que debe vigilarlo hacia adelante.
- **Dónde:** `tests/styles.test.js`, las reglas de colores con nombre (`COLOR_PROPERTY_PATTERN`) y de valores sueltos.
- **Cómo se encontró:** control negativo propio, buscando lo que la regla no mira.
- **Pasos para reproducir:** 1. Copia del proyecto fuera del repositorio. 2. En `css/styles.css`, dentro de `.card_header`, añadir `text-shadow: 0 0 var(--space_2) red;`. 3. `python tests/run_tests.py`.
- **Esperado:** `FAIL`: un color escrito a mano fuera de `:root` (criterio 1).
- **Obtenido:** `PASS 133/133`, código 0. Lo mismo con `caret-color: red` en `.length_input`, `fill: red` en `.fa-lock` y, para los tamaños, `font-size: large` en `.page_subtitle`.
- **Frecuencia:** siempre (4 de 4 alteraciones).
- **Causa raíz (comprobada en la prueba):** la regla de colores solo mira las propiedades `color`, `background`, `background-color`, `border*`, `outline*`, `box-shadow` y `accent-color`; `text-shadow`, `caret-color`, `fill`, `stroke`, `text-decoration-color` y otras no están. Y la regla de valores sueltos busca dígitos y colores en hexadecimal o en funciones, así que una palabra clave de tamaño (`large`, `medium`) no se ve.
- **Corrección:** pendiente. Opciones en la sección 8.
- **Prueba de regresión:** las cuatro alteraciones anteriores deben dar código 1.
- **Estado:** abierto.

### Observaciones (sin error)

- **O-1. `index.html` no se lee.** Un `style="color:#ff0000"` en la página no lo ve `styles.test.js`. Lo dice la arquitectura (1.4). Con la alteración E de arriba, solo lo vieron mis pruebas de valores porque el color cambió; con el mismo color, no cae nada.
- **O-2. `#2dd4bf` está en tres sitios** (`--color_accent`, `--color_strength_very_strong` y un comentario de `js/animations.js`). Es lo que decidió el titular y lo que Damián anotó (suposición 1); el criterio 3 se refiere al color de las partículas, que sale de una sola fuente.
- **O-3. Con `--color_accent` en un formato que Three.js no entiende** (por ejemplo `rgb(…)`), `styles.test.js` lo rechaza (exige `#rrggbb`). Si el titular cambia el acento a otro formato, la prueba fallará aunque funcione; es lo que dice 4.7.
- **O-4. Sin hoja de estilos, la página nueva ya no arma el fondo** y la de antes sí. Es la decisión «Opción 1»; lo dejo escrito para que conste el cambio de comportamiento.
- **O-5. Las capturas tienen un ruido de 1 o 2 píxeles en el botón del deslizador** en este Chrome. Cualquier prueba de capturas futura debe repetir la captura de la versión de antes antes de dar por mala una diferencia tan pequeña (lo dice la receta nueva).

## 5. Bots del catálogo

Producto: sitio web estático de una página (guía, 18.2), con un fondo 3D. Tablas de «Cómo elegir»: web (secciones 5, 6, 10 y 15) más las fichas «Aplica: Todos».

**Usados**

| Bot | Receta |
|---|---|
| BotDeComparaciónDeCapturas | **Nueva, versión 1.0**: `recetas/BotDeComparaciónDeCapturas.md`, `.ts`, `.py` e `.init.js` (comprobaciones 1 a 3 y 7 a 8). Probada: la misma página dos veces da 0 diferencias en el caso de prueba (4 de 4 capturas), un radio de 17 px da 4 de 4 distintas, y una comparación sin capturas da código 2 |
| BotDeDetecciónDeRecursosFaltantes | Sin cambios (1.1): consola con y sin WebGL, comprobación 9 |
| BotDePruebaDeRegresión, BotDeDetecciónDeRegresiones, BotDeEjecuciónDePruebas | Sin receta: la suite entera y la comparación de estilos calculados antes y ahora |
| BotDeAnálisisEstático | Sin receta: `deno fmt` y `deno lint` |
| BotDeVerificaciónDeCorrecciones | Sin receta: la copia de antes y la nueva en las mismas comprobaciones |

**Descartados**

- BotDeContraste, BotDeRevisiónDeDiseñoAdaptable y BotDeNavegaciónPorTeclado: no los ejecuté. La comparación de estilos calculados y de cajas (comprobación 4: colores, tamaños, desbordes y foco, en 334 instantáneas) es más fuerte para un cambio que no debe alterar nada: si todo es igual, el contraste, el diseño y el teclado son los que ya se midieron en las fases 7 y 8.
- BotDeFPS, BotDeGPU, BotDeRendimiento: la fase no toca el rendimiento; solo añade una lectura de estilo al armar la escena, que no medí.
- Los de videojuego y móvil (secciones 5 y 6), los de carga, estrés y concurrencia, y los de formularios, SEO, cookies y enlaces rotos: no aplican a la fase.
- BotDeRevisiónDeSecretos y BotDeRevisiónDeDependencias: la fase no añade claves ni dependencias.
- BotDePruebaDeCompatibilidadDeNavegadores: solo hay Chrome.
- BotDeLectorDePantalla, BotDeValidaciónOrtográfica y BotDeCalidadDeDatos: no hay texto nuevo ni datos (solo el comentario del código).

## 6. No cubierto

- **Otros navegadores y celulares.** Solo Chrome 159 de escritorio. En especial, Firefox y Safari pueden devolver `getPropertyValue("--color_accent")` con espacios al principio: el `.trim()` y su caso existen por eso, pero no los vi en esos navegadores.
- **Un equipo sin WebGL de verdad.** Lo apagué con `--disable-3d-apis`.
- **Capturas con el fondo 3D encendido en movimiento.** Fijé el fondo (apagado en las capturas; un solo cuadro con movimiento reducido para el color). Con movimiento normal no hay dos capturas iguales.
- **Capturas de los estados con el puntero encima, con el foco y al pulsar.** Las cubre la comparación de estilos calculados con pseudoestados forzados, no píxeles.
- **Lector de pantalla real.** Ninguna fase 9 lo toca.
- **Lo que mide una prueba de capturas en otro motor de dibujo** (por ejemplo, el de un iPhone). Las cifras son de este Chrome.
- **La prueba estadística del azar.** No la repetí: no cambió ninguna de las funciones de generación (`git diff` de `js/main.js`: solo el comentario).

### Frases de `docs/03-arquitectura.md` que este informe deja cortas o viejas (criterio 6)

No las edité. Las nombro para Antonella y Thiago:

1. **Línea 599** (intro de la sección 4): «Hasta que la fase se implemente, el código no coincide con esas partes. Al probar la fase se contrasta con el código». Ya se implementó y se contrastó (comprobación 14).
2. **Línea 944** (4.10): «Que la fase 9 no cambia el aspecto. La suite no vigila… Se comprueba al probar la fase». Se comprobó (comprobaciones 1 a 6) y desde esta vuelta la suite vigila los **valores** (mis tres pruebas de 113 valores, la de los avisos y la de los niveles), no los píxeles.
3. **Línea 945** (4.10): «El color de las partículas en pantalla… Se comprueba aparte, al probar la fase». Se comprobó (comprobaciones 7 y 8).
4. **Línea 318** (1.13): «Que la página se vea igual tras la fase 9. La suite no compara capturas». Igual que la 2.
5. **Línea 186** (1.4): «`js/animations.js` no lleva escrito el color del acento». Cierto del código; no del archivo, por el comentario (observación O-2, suposición 1 de Damián). Afinar: «en el código, sin contar los comentarios».
6. **Línea 187** (1.4), último punto: «No comprueba que el valor de cada propiedad sea el de antes de la fase: eso se comprueba aparte». Mi archivo lo comprueba ahora en parte (valores calculados, no los 77 de `:root`).
7. **Líneas 164 y 246** (1.4, 1.8): hay un cuarto caso del color en `animations.test.js` (espacios y nombre pedido) y la alteración «quitar `.trim()`» (Damián los anotó).
8. **Árbol de 1.1, lista de 1.4, bloque de control negativo de 1.8 y línea 317 de 1.13** (los archivos que deben seguir en `TEST_FILES`): añadir `violeta_phase9.test.js`, con sus 9 pruebas y las alteraciones de la sección 3. Líneas con cuenta o con «solo»: la **línea 88** («con tres excepciones»: mi archivo lee `css/styles.css` y `js/main.js` como texto e importa `js/animations.js`) y **1.4**, sobre qué prueba cada archivo.
9. **1.13:** un bloque «Comprobado al probar la fase 9» con las comprobaciones 1 a 14 de este informe, y la línea de «`styles.test.js` fuera de `TEST_FILES`: nada cae», que ya no es cierta (cae mi prueba de la lista).
10. **Sección 4.10, «Es una lectura del código»** (línea 939): lo contrasté con el código (comprobación 14); la frase puede decirlo.

## 7. Pruebas recomendadas

> Recomiendo esta prueba: abrir la web en un iPhone y en un Android reales, y en Firefox y Safari de escritorio, y comprobar que el fondo 3D sale con el color del acento (verde azulado), que la consola queda sin errores y que la página se ve como antes. Puede tomar unos 20 minutos (estimado, no medido). Sirve para cubrir lo que solo vi en Chrome 159: sobre todo qué devuelven otros navegadores al leer `--color_accent` (espacios) y que Three.js entienda ese texto.

> Recomiendo esta prueba: repetir la comparación de capturas con el fondo 3D encendido y el azar fijado también dentro de Three.js (con movimiento reducido ya da un solo cuadro idéntico; con movimiento normal habría que parar el reloj de la animación). Puede tomar unas 2 horas de Damián o de Violeta (estimado, no medido). Sirve para comprobar el fondo animado fotograma a fotograma, que hoy solo se comprueba en un cuadro.

> Recomiendo esta prueba: ampliar `styles.test.js` para que lea también `index.html` (sin atributos `style` ni bloques `<style>`) y para que mire todas las propiedades que llevan color. Puede tomar unas 2 horas de Damián (estimado, no medido). Sirve para cerrar E-012 y la observación O-1. Necesita autorización: cambia una prueba existente.

## 8. Dudas para Antonella

1. **E-012.** (a) Pedir a Damián que amplíe la regla: mirar todas las propiedades salvo una lista corta de las que no llevan color, y rechazar palabras clave de tamaño; más control negativo con las cuatro alteraciones. (b) Dejarlo, y escribir en 1.4 que la regla solo mira las propiedades listadas. Recomiendo (a) en el encargo de cierre si el titular quiere que el criterio 1 quede vigilado sin huecos; si no, (b), porque hoy no hay ningún color escrito a mano y el hueco es de una prueba, no del producto.
2. **Mi archivo `violeta_phase9.test.js` fija los valores de la fase 9.** Si una fase futura cambia a propósito un color o una medida, caerá. Es lo que se busca en una fase de «no cambiar el aspecto», pero hay que decidir si se mantiene después. (a) Mantenerlo siempre, y que quien cambie el aspecto actualice los valores en el mismo paso. (b) Retirarlo al cerrar la fase 9. Recomiendo (a): es la única vigilancia permanente del aspecto y los valores son pocos.
3. **Las 10 frases de la sección 6** son un cambio de documentos: ¿las redacta Thiago antes del cierre, como en la fase 8?
4. **Receta nueva** `BotDeComparaciónDeCapturas` (cuatro archivos en `catalogo/recetas/`): hay que presentarla al titular.
5. **Suposición 1 de Damián** (el color citado en un comentario no cuenta): la acepto; falta que el titular la confirme o prefiera cambiar el ejemplo del comentario.

## 9. Lecciones

- **`getComputedStyle` en Chrome 159 lista también las propiedades personalizadas.** Al comparar estilos de una página antes y después de añadir propiedades, la cuenta de propiedades difiere (508 contra 562) y todo el recorrido sale distinto. Salta las que empiezan por `--` y compara el resto: lo que cambia de verdad son las que resuelven a un valor.
- **Una instantánea con un pseudoestado forzado puede coger una transición a medias**, y el sondeo parece mostrar un cambio de la versión nueva. Antes de creerlo, repite esa instantánea varias veces con las dos versiones.
- **Una comparación de capturas necesita su control «la misma versión dos veces»**, además del control de «un cambio pequeño»: sin él, 2 diferencias de 1 píxel parecen un fallo de la fase (era el botón del deslizador).
- **Una comparación de capturas que no encuentra ninguna captura no debe dar «PASA».** El comparador de la receta termina con código 2 si no hay PNG (H.4).
- **Un prototipo de «cambia valores a propiedades» no se vigila con pruebas de forma.** La suite de Damián (forma) dejó pasar 25 de 25 cambios de valor; hizo falta una prueba de valores calculados.
- **Las opciones que la página guarda en `localStorage` contaminan las capturas siguientes** (ya estaba en las lecciones; me volvió a ocurrir en la primera corrida): limpia el almacenamiento dentro del `addScriptToEvaluateOnNewDocument`, no entre corridas.

## 10. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, por la ruta `.../agents-work/plugin/../GUIA_PROYECTOS.md`. Apliqué 1, 2, A.3, C.3, D.2 (regla 1), D.3, F.1, F.2, G.2, G.3, H.1 a H.7, J.2 a J.4, M.3 y M.5, 18.2 (W-13, W-14, W-20, W-25) y la plantilla 20.5.
- `docs/06-lecciones.md`: líneas 1 a 150 de 150.
- Proyecto: `CLAUDE.md` de `projects`, `CONTEXTO.md` entero, el plan (fase 9 y el registro de cambios del 2026-12-20), la propuesta técnica de Thiago entera, el informe de Damián entero, `css/styles.css` (líneas 1 a 450 y 440 a 525 por comparación con la de antes), `js/animations.js` (diff), `js/main.js` (diff), `tests/styles.test.js` y el diff de `tests/animations.test.js` enteros, `tests/page_driver.js`, el informe de Violeta de la fase 8, y de `docs/03-arquitectura.md`: 1.1, 1.4, 1.8, 1.13, la intro de la sección 4, 4.7 y de 4.9 a 4.10.
- Catálogo: `README.md`, «Cómo elegir» de `pruebas.md`, las fichas de `BotDeComparaciónDeCapturas` y `BotDeDetecciónDeRegresiones`, y las recetas de `BotDeDetecciónDeRecursosFaltantes`.
- Choques entre la guía y las reglas del proyecto: ninguno.

## 11. Archivos y commits

Escribí en el proyecto:

- `tests/violeta_phase9.test.js` (nuevo, 9 pruebas).
- `tests/index.html` (una línea: `./violeta_phase9.test.js` en `TEST_FILES`).
- `docs/pruebas/2026-12-20-fase-9-violeta.md` (este informe).

Recetas nuevas, fuera del proyecto, sin commit (las presenta Antonella):

- `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/BotDeComparaciónDeCapturas.md`, `.ts`, `.py` y `.init.js`, versión 1.0.

Temporales, en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\vio_f9\`: `vio_f9_probe.ts`, `vio_f9_gl.ts`, `vio_f9_values.ts`, `vio_f9_compare_png.py`, `vio_f9_compare_styles.py`, `vio_f9_mut.py`, las dos copias de las versiones (`root\old`, `root\new`), las copias de control (`root\ctl1`, `root\ctl2`, `root\red`) y `out\` (capturas, JSON y registros).

Procesos: arranqué un servidor de Python (puerto 8201) y dos Chrome sin ventana (9444 y 9445), más los de `run_tests.py` de cada copia del control negativo. Los cerré por su identificador y comprobé por línea de comandos que no queda ninguno mío ni ningún puerto abierto. No instalé ni descargué nada: usé Chrome, Python y Deno 2.9.8 del equipo (el `deno bundle` que intenté para el comentario de `main.js` no produjo salida; me apoyé en el diff).

Commit del informe y las pruebas: ver `git log` (un solo commit, `test(password_generator): pruebas de violeta de la fase 9 e informe`).

— Violeta · Testing y auditoría
