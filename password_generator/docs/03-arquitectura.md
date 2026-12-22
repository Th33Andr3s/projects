# Arquitectura — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-22

Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, la de integridad de los recursos por CDN, de la fase 5, la de la prueba estadística del azar, de la fase 6, y la del producto, de la fase 7 (O-01 de [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md)). Las reglas del producto siguen en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.1 a 3.5: la sección 4 dice en qué parte del código se cumple cada una.

## 1. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 4 del encargo 2, D-10; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 y 3 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 1.1 Estructura de `tests/`

```
password_generator/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe, la maneja por sus id y mide sus elementos
├── page.test.js                # Lo que hace js/main.js: generación, fortaleza, opciones y copiar
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
├── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
├── violeta_extra.test.js       # Redondeo de la entropía (E-002), longitud con decimales, opciones mal guardadas y texto copiado
├── violeta_catalog.test.js     # Piloto del catálogo de bots: entropía y nivel en todas las combinaciones, recorrido al azar con semilla fija, barajado, casos extremos (E-010, E-011), duración de «Copiada» y sin desplazamiento horizontal (D-11)
├── touch_targets.test.js       # Regresión de E-009 (D-11): alto mínimo del deslizador de longitud
├── sri.test.js                 # Fase 5 (D-14): huellas de Font Awesome y de Three.js, crossorigin y clave del importmap, leídas de index.html
├── violeta_sri.test.js         # Fase 5 (D-14): ningún recurso externo fuera de los tres esperados, three importado por su nombre y las dos pruebas de la fase en la lista del ejecutor
├── texts.test.js               # Fase 8: ningún texto visible dentro de js/main.js, texto de la nota de privacidad y lugar de #copy_status, leídos de los archivos
├── animations.test.js          # Fase 8 (E-005): sin WebGL 2 no se carga Three.js. Importa js/animations.js con el detector y la carga sustituidos. Fase 9 (H-4): el color que recibe la escena es el de --color_accent
├── violeta_phase8.test.js      # Fase 8: js/texts.js como módulo y las palabras de antes de la fase, el aviso de copia dentro de la tarjeta en cinco anchos y dos tamaños de texto, la copia sin portapapeles, los temporizadores y que nada sale de la página
├── styles.test.js              # Fase 9 (H-4): ningún valor de estilo suelto fuera de :root en css/styles.css, propiedades definidas una vez y usadas, el color de las partículas leído de --color_accent e index.html sin estilos propios
├── violeta_phase9.test.js      # Fase 9 (H-4): los valores calculados de la página real son los de antes de la fase, en tres tamaños; el estilo de los avisos, los niveles de fortaleza, el foco y las duraciones; el color que recibe la escena con la hoja real; el comentario de show_copy_result y las dos pruebas de la fase en la lista del ejecutor
├── architecture.test.js        # Fase 10: la sección 4 de este documento contra el producto: colores, tipografía y contrastes de 4.9, topes, lo guardado, textos de copiar, claves de TEXTS y nombres que existen
├── violeta_phase10.test.js     # Fase 10: la sección 4 de este documento contra lo que hace la página real (colores calculados, topes, lo guardado y los 2.000 ms), las listas del ejecutor, las guardas del lanzador de la consola sin WebGL y 1.14 contra ese lanzador
├── randomness.html             # Fase 6 (D-15): página de la prueba estadística del azar. Fuera de la suite (sección 3)
├── randomness.js               # Fase 6 (D-15): configuraciones, conteos, estadísticos, valores críticos y veredicto de esa prueba
├── run_randomness.py           # Fase 6 (D-15): lanzador de esa prueba, con su propio tope de tiempo
├── run_console_without_webgl.py  # Fase 10: lanzador aparte de la suite. Abre la página real en Chrome sin WebGL y sale con error si la consola recibe algún mensaje (1.14)
├── violeta_randomness.test.js  # Fase 6 (D-15): dentro de la suite. Vigila que la prueba estadística sigue fuera de la suite, que sus parámetros son los aprobados en el código y en este documento, que usa la página real, que el receptor es solo este equipo y que un ensayo nunca da PASS
├── violeta_randomness_recount.py    # Fase 6 (D-15): recalcula aparte los valores críticos y los estadísticos de un archivo de conteos. Se ejecuta a mano
├── violeta_randomness_mutations.py  # Fase 6 (D-15): control negativo de la prueba estadística, en copias fuera del repositorio. Se ejecuta a mano
└── violeta_phase10_mutations.py     # Fase 10: control negativo del lanzador de la consola sin WebGL, de architecture.test.js y de violeta_phase10.test.js, en copias fuera del repositorio. Se ejecuta a mano
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 3 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- `randomness.html`, `randomness.js` y `run_randomness.py`, los tres archivos de la prueba estadística (sección 3), no están en `TEST_FILES`: `python tests/run_tests.py` no los ejecuta. `run_randomness.py` importa funciones de `run_tests.py`, sin cambiarlo.
- `run_console_without_webgl.py`, el lanzador de la consola sin WebGL (1.14), tampoco corre con `python tests/run_tests.py`: tiene su propio comando. Importa funciones de `run_tests.py`, sin cambiarlo. `architecture.test.js` y `violeta_phase10.test.js` sí están en `TEST_FILES`.
- `violeta_randomness.test.js` sí está en `TEST_FILES`: corre con la suite, sin red y sin ejecutar la prueba larga (1.4). Los tres programas de Python de Violeta no corren con ningún lanzador: se ejecutan a mano y solo usan la biblioteca estándar de Python (1.8 y 3.1). El de la fase 10 necesita además internet y Git, en solo lectura, para sus casos del lanzador de la consola (1.8).
- No hay módulo de lógica que importar: toda la lógica está en `js/main.js`.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (1.5), sin reorganizar el código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Con el azar, las pruebas comprueban reglas y no resultados fijos (1.7). Ninguna prueba depende del día ni de la hora.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

### 1.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 1.3 Lanzador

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

### 1.4 Qué se prueba y de dónde salen los valores

Todo se prueba por la página, con estas excepciones. Leen los archivos como texto las dos pruebas de la fase 5, `violeta_randomness.test.js`, de la fase 6, `texts.test.js`, de la fase 8, y `styles.test.js`, de la fase 9. `animations.test.js`, de la fase 8, importa `js/animations.js` directamente. Una prueba de `violeta_phase8.test.js`, de la fase 8, importa `js/texts.js`; las demás de ese archivo van por la página. Y en `violeta_phase9.test.js`, de la fase 9, las pruebas de los valores, los avisos, los niveles y el foco van por la página; la del color importa `js/animations.js`; la del comentario lee `js/main.js` como texto, y la de la lista, `tests/index.html`. `architecture.test.js`, de la fase 10, lee como texto este documento y los archivos del producto, importa `js/texts.js` y va por la página para los topes del formulario, lo guardado y los textos del botón de copiar. `violeta_phase10.test.js`, también de la fase 10, lee como texto este documento, `tests/index.html`, `tests/run_tests.py` y el lanzador de la consola sin WebGL, y va por la página para los colores calculados, los topes, lo guardado y los 2.000 ms. Las reglas son las de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.1 a 3.4, y las de la sección 2 de este documento.

`tests/page.test.js` comprueba:

- **Reglas de generación** con el azar real (1.7): longitud, solo caracteres de los tipos activos, ningún carácter confuso si se pidió, y al menos uno de cada tipo activo.
- **El rechazo,** con una fuente dirigida (1.7).
- **Entropía y niveles,** con la tabla de abajo.
- **Opciones:** la última casilla de tipo no se deja quitar y se avisa; el deslizante y el campo de longitud van juntos; una longitud fuera de rango se corrige al salir del campo.
- **Copiar:** se copia la contraseña exacta, y si el navegador no deja, queda seleccionada y se avisa.
- **El aviso de la copia fallida (fase 8):** antes de copiar, `#copy_status` está oculto. Con el portapapeles bloqueado, dice el texto exacto aprobado, se ve (mide más que el punto de 1 × 1 px de cuando está oculto) y conserva `role="status"`. Pasados más de 2 segundos sigue ahí, y el botón sigue en «Copia a mano». Un segundo intento que también falla lo deja a la vista. Al generar otra, al cambiar una opción y al copiar bien, vuelve a estar oculto. El mensaje de la copia correcta no se ve. El texto esperado y los 2.000 ms están escritos en la prueba; no se importan del código.

Valores de entropía calculados aparte el 2026-12-04 (Python, fuera del repositorio). Cada par de filas está a un lado y otro de un cambio de nivel:

| Tipos activos | Evitar confusos | Alfabeto | Longitud | Bits | Nivel |
|---|---|---|---|---|---|
| Los cuatro (opciones iniciales) | Sí | 81 | 16 | 101 | Muy fuerte |
| Números | Sí | 8 | 13 | 39 | Débil |
| Mayúsculas y números | Sí | 32 | 8 | 40 | Aceptable |
| Mayúsculas, números y símbolos | No | 61 | 10 | 59 | Aceptable |
| Números | Sí | 8 | 20 | 60 | Fuerte |
| Mayúsculas | No | 26 | 19 | 89 | Fuerte |
| Números | Sí | 8 | 30 | 90 | Muy fuerte |

`tests/storage_and_limits.test.js` comprueba:

- Abrir con opciones guardadas, con datos dañados, con todos los tipos apagados y con la clave renombrada (`password_generator_options`).
- Que nunca se guarda la contraseña: solo las opciones.
- Los topes, justo en el borde y uno más allá: longitud 8 y 64.

`tests/violeta_catalog.test.js` (piloto del catálogo de bots, 2026-12-19) comprueba:

- **Entropía y nivel** en todas las combinaciones de tipos, con y sin «evitar confusos», en todas las longitudes. Los logaritmos esperados se calcularon aparte (módulo `decimal` de Python) y están escritos en la prueba.
- **Las reglas de generación y lo guardado** tras cada acción de un recorrido con semilla fija (1.7).
- **El barajado:** los caracteres obligatorios no quedan siempre al principio.
- **Casos extremos:** longitudes escritas con exponente (E-010) y valores guardados que no son un objeto (E-011).
- **El botón de copiar:** dice «Copiada» unos 2 segundos y vuelve a «Copiar».
- **Sin desplazamiento horizontal** y con el deslizador dentro de la pantalla, en los anchos y tamaños de texto de D-11.

`tests/touch_targets.test.js` es la prueba de regresión de E-009 (D-11): el deslizador de longitud mide al menos 44 px de alto (`GUIA_PROYECTOS.md`, D.3 y W-24) con 320, 360, 390, 768 y 1440 px de ancho y el texto al 100 % y al 200 %. El valor esperado está escrito en la prueba; no se lee de la hoja de estilos.

`tests/sri.test.js` (fase 5, D-14) lee `../index.html` y lo analiza, sin conexión. Exige que el `<link>` de Font Awesome lleve su huella y `crossorigin="anonymous"`, que la única clave de `integrity` en el `importmap` sea idéntica a la URL de `three` y que su valor sea la huella de Three.js. Las URL y las huellas esperadas están escritas en la prueba, con su fuente; no se leen de ningún otro archivo. No comprueba que el navegador bloquee: eso necesita red (2.3).

`tests/violeta_sri.test.js` (fase 5, D-14) añade tres comprobaciones, también sin conexión y leyendo los archivos como texto:

- **Ningún recurso externo fuera de los tres esperados.** Reúne todas las URL externas escritas en `index.html`, en sus etiquetas y en el `importmap`, y exige que sean exactamente tres: la hoja de Font Awesome, `three.module.js` y la entrada `three/addons/`. Es estricta a propósito (decisión del titular, 2026-12-19): un recurso nuevo entraría sin huella. Añadir una librería o quitar la entrada `three/addons/` obliga a cambiar esta prueba en el mismo paso.
- **Three.js se importa por su nombre.** `js/animations.js` usa `import("three")`, y ni él, ni `js/main.js`, ni `js/texts.js` escriben una URL de red. Así la clave del `importmap` es la que se aplica. La prueba lleva escrita la lista de archivos de `js/`: un archivo nuevo en esa carpeta obliga a añadirlo a la lista en el mismo paso.
- **Las dos pruebas de la fase están en `TEST_FILES`.** Vigila que `sri.test.js` no se quede fuera del ejecutor. No puede vigilarse a sí misma (1.13).

Las URL esperadas están escritas en la prueba; no se leen de `sri.test.js` ni de la página.

`tests/violeta_randomness.test.js` (fase 6, D-15) vigila, sin conexión y sin ejecutar la prueba larga, lo que la fase fijó antes de la primera corrida. Lee los archivos como texto:

- **Los tres archivos de la prueba estadística existen y siguen fuera de la suite.** No están en `TEST_FILES` y `run_tests.py` no los nombra.
- **La muestra, las longitudes y los diez valores críticos de `tests/randomness.js` son los aprobados** (3.2, 3.3 y 3.5). Los valores esperados están escritos en la prueba; no se leen del código.
- **Este documento dice lo mismo que el código.** La prueba lee la sección 3 de este archivo y exige la fila de la muestra y la de la corrección de 3.2, el comando de 3.1 y la tabla de 3.5. Cambiar esas líneas o el título de la sección 3 obliga a cambiar la prueba en el mismo paso. Otra tabla en la sección 3, o después de ella, cuyas filas empiecen por un entero y un número con cuatro decimales, la haría caer.
- **La prueba estadística usa la página real.** `tests/randomness.js` la abre con `with_page`, pulsa `regenerate_button` y no sustituye el azar, el almacenamiento ni el portapapeles.
- **El receptor es solo este equipo,** y el lanzador corta a los 90 minutos.
- **Un ensayo nunca da `PASS`,** y una muestra que no sea un entero positivo dentro del tope se rechaza.

Varias de estas comprobaciones buscan una línea exacta de `tests/randomness.js` o de `tests/run_randomness.py`. Reescribir una de esas líneas, aunque haga lo mismo, hace caer la prueba.

`tests/texts.test.js` (fase 8) lee `../index.html`, `../js/main.js` y `../js/texts.js` como texto, sin conexión:

- **Ningún texto visible dentro de `js/main.js`.** Quita los comentarios, reúne los literales entre comillas y las plantillas, y exige que ninguno tenga tildes, diéresis, `ñ` (en minúscula o en mayúscula), `¿`, `¡` ni espacios, ni empiece por una mayúscula seguida de una minúscula. La única excepción son los que empiezan por `fa-`, que son clases de iconos. Falla también si no encuentra ningún literal. No se aplica a `js/animations.js`, que no escribe textos y tiene literales con espacios (colores y una consulta de medios).
- **La propia regla.** Una prueba le da un texto de cada forma, que debe marcar, y siete literales de `js/main.js` que debe dejar pasar, y comprueba que un texto dentro de un comentario no cuenta.
- **La nota de privacidad.** El texto de `.privacy_note` en `index.html`, con los espacios seguidos reducidos a uno, es exactamente el que aprobó el titular. Está escrito en la prueba.
- **El lugar del aviso de copia.** En `index.html`, `#copy_status` es el elemento que sigue a `.result_actions`, va justo antes de `#strength`, lleva `role="status"` y trae la clase `visually_hidden`: empieza oculto.
- **«Copiar», escrito dos veces.** El texto inicial de `#copy_label` en `index.html` es «Copiar», el mismo que repone el JavaScript (4.6).

`tests/animations.test.js` (fase 8, E-005) importa `../js/animations.js` y llama a `start_scene` con sus dos piezas opcionales sustituidas (4.7). No usa red ni necesita WebGL:

- **Sin WebGL 2 no se carga la librería.** Con el detector en falso, la función de carga no se llama. Con el detector en verdadero, se llama una vez. Desde la fase 9, ese caso pone `--color_accent` en la raíz de la página de pruebas, para que `start_scene` llegue a armar la escena (4.7), y lo quita al terminar; la librería de la prueba es un objeto vacío, así que armar la escena falla, y ese fallo no sale.
- **El detector de fábrica pide `webgl2`.** Con `getContext` sustituido para que solo `webgl` dé un contexto, la función de carga no se llama y el contexto pedido fue `webgl2`.
- **El detector de fábrica suelta el contexto.** Con `getContext` sustituido para que `webgl2` dé un contexto, la función de carga se llama una vez, `webgl2` es lo único que se pidió y ese contexto se soltó.
- **Si pedir el contexto lanza un error,** la función de carga no se llama.
- **Nada llega a la consola** en los casos que la vigilan: los dos del detector sustituido, el del error y el de «sin color». La consola se sustituye en la página de pruebas mientras dura el caso y se repone después.
- **El color de las partículas (fase 9, H-4).** Un caso pone `--color_accent` a un valor conocido en la raíz de la página de pruebas y da a `start_scene` una librería falsa que anota lo que recibe: el color con que se crean el color base y el material es ese valor. El valor está escrito en la prueba y no es el del acento de la página. Sustituye `matchMedia` para que responda «movimiento reducido», así no queda un bucle corriendo, y al terminar quita la propiedad y repone `matchMedia`.
- **El nombre pedido y el recorte (fase 9).** Otro caso sustituye `getComputedStyle` en la página de pruebas por uno que anota el nombre que se le pide y devuelve el color con espacios y un salto de línea a los lados: se pide `--color_accent`, una sola vez, y el color llega a la escena sin espacios. Hace falta porque Chrome ya entrega la propiedad recortada: con el estilo real, quitar el recorte no hace caer nada. Decisión del titular, 2026-12-20: el caso se queda.
- **Sin color no hay escena (fase 9).** Otro caso deja la página de pruebas sin `--color_accent`: la función de carga se llama una vez, la librería falsa no crea ningún color ni ningún material, y nada llega a la consola.
- `start_scene` solo prepara la escena una vez por módulo. Cada caso importa el módulo con una dirección distinta (un parámetro al final de la ruta), para tener una copia nueva.
- No comprueba la consola de la página real sin WebGL: la suite no puede apagarlo (1.13 y 4.10). Desde la fase 10 lo hace un lanzador aparte (1.14).

`tests/violeta_phase8.test.js` (fase 8) añade lo que las pruebas anteriores de la fase no vigilaban:

- **`js/texts.js` como módulo.** Lo importa y exige sus once claves exactas, que el objeto esté congelado, el texto del aviso de la copia fallida y las palabras que ya existían antes de la fase, que están escritas en la prueba, tomadas de `js/main.js` del commit `32af4aa`.
- **La página dice las palabras de antes:** los cuatro niveles con sus bits, «Copiada» con su mensaje, el regreso a «Copiar» pasados 2 segundos y el aviso de la última casilla.
- **El aviso de la copia fallida, como dibujo.** Con 320, 360, 390, 768 y 1440 px de ancho y el texto al 100 % y al 200 %: se ve, queda dentro de la tarjeta, debajo de los botones y encima de la barra de fortaleza, y no hay desplazamiento horizontal.
- **Sin `navigator.clipboard`** también se avisa a la vista y la contraseña queda seleccionada.
- **Los temporizadores.** Un fallo un segundo después de una copia buena: el temporizador de la copia buena no oculta el aviso.
- **Una longitud escrita que no vale** deja el aviso como está; una válida lo oculta.
- **Tras un fallo y generar otra,** el botón, su icono y `#copy_status` quedan como al inicio.
- **Nada sale de la página** al generar, cambiar opciones y copiar: sustituye dentro del `iframe` las vías de salida a la red (1.6) y ninguna se llama; `localStorage` solo tiene la clave de las opciones y no contiene la contraseña; `sessionStorage` y las cookies quedan vacíos.

`tests/styles.test.js` (fase 9, H-4, ampliada en sus vueltas 1 y 2) lee `../css/styles.css`, `../js/animations.js` y `../index.html` como texto, sin conexión:

- **Ningún valor suelto fuera de `:root`.** Quita los comentarios, aparta el bloque `:root`, que debe ser uno solo, y mira el valor de cada declaración de las reglas, sin los `var(--…)`. No puede quedar ningún color hexadecimal, ninguna función de color ni ningún dígito, salvo las excepciones de 4.9, que están escritas en la prueba. Las excepciones de `.visually_hidden`, `repeat(4, 1fr)` y los factores de `flex` solo valen en su selector o en su propiedad. No mira los selectores ni la condición de las consultas de medios.
- **Palabras de color (E-012).** La prueba lleva una lista cerrada de las propiedades que no llevan color (`NON_COLOR_PROPERTIES`). En cualquier otra propiedad fuera de `:root`, también en una propiedad personalizada, toda palabra que no sea un `var(--…)` debe estar en la lista corta de palabras permitidas (`ALLOWED_COLOR_WORDS`). Así cae un color con nombre en `text-shadow`, `caret-color` o `fill`, que la primera versión de la regla no miraba. Usar en la hoja una propiedad nueva con una palabra clave obliga a añadirla a una de las dos listas en el mismo paso, sabiendo que no lleva color. Las palabras permitidas se comparan tal cual: escritas en mayúscula, se marcan.
- **Medidas con palabra (E-012 y E-013).** En ninguna declaración fuera de `:root` puede haber una palabra de tamaño: de `xx-small` a `xxx-large`, `smaller`, `larger`, `thin` y `thick` (`SIZE_WORDS`). No distingue mayúsculas de minúsculas, como CSS.
- **`index.html` sin estilos propios (O-1).** Lo analiza con `DOMParser` y exige que ningún elemento lleve el atributo `style` y que no haya ningún bloque `<style>`. Exige también que la página enlace `./css/styles.css`, para no dar por buena una página vacía.
- **Propiedades sanas.** Toda propiedad usada con `var(--…)` está definida; ninguna se define dos veces en `:root`; ninguna se refiere a sí misma; y ninguna de `:root` queda sin usar.
- **Las propias reglas.** Cada regla (valores sueltos, palabras de color, medidas con palabra, estilos de `index.html` y propiedades) tiene una prueba que le da casos que debe marcar y casos que debe dejar pasar, entre ellos cada excepción de 4.9.
- **El color de las partículas.** El código de `js/animations.js`, sin contar los comentarios, no lleva escrito el color del acento, lee la propiedad `--color_accent` y usa `getComputedStyle`; y en `:root`, `--color_accent` se define una vez, como `#` y seis cifras hexadecimales, un formato que Three.js entiende (4.7). Un comentario de ese archivo sí cita el color, como ejemplo. Decisión del titular, 2026-12-20: lo citado en un comentario no cuenta.
- No comprueba que el valor de cada propiedad sea el correcto: eso lo vigila `violeta_phase9.test.js`, para los valores que tiene escritos. Tampoco lee los estilos que el JavaScript escribe sobre un elemento (`element.style`).

`tests/violeta_phase9.test.js` (fase 9) vigila que los valores que hay detrás de las propiedades son los de antes de la fase. Las pruebas de `styles.test.js` vigilan la forma; estas, el valor:

- **Valores calculados de la página real.** Abre `../index.html` en un `iframe` propio, de 900 × 700, de 360 × 700 y de 900 × 900 px, y lee con `getComputedStyle` 113 pares de selector y propiedad en cada tamaño: colores, medidas, pesos, sombra y capas, entre otros. Los 700 y los 900 px de alto dejan dentro y fuera la consulta `(max-height: 880px)`. Los valores esperados están escritos en la prueba, medidos con el mismo método en la página del commit `09d628b`, el último antes de la fase.
- **Los dos avisos.** Provoca el de las opciones y el de la copia fallida y lee su estilo calculado.
- **Los cinco niveles de fortaleza,** del 0 al 4: el color del nombre del nivel y el de cada segmento. Cambia `data-level` a mano.
- **Foco, escala al pulsar y duraciones.** Lee esas propiedades de `:root` y las resuelve sobre un elemento auxiliar, porque la tabla de valores no llega a esos estados.
- **El color que recibe la escena con la hoja real.** Aplica `css/styles.css` a la página de pruebas con `adoptedStyleSheets`, importa `js/animations.js` y le da una librería falsa: el color base y el material reciben `#2dd4bf`, el que el JavaScript llevaba escrito antes de la fase.
- **El comentario de `show_copy_result`** (criterio 4 de la fase). Exige la frase aprobada y que ya no diga «copy again».
- **La lista del ejecutor.** `styles.test.js` y este archivo están una vez cada uno en `TEST_FILES`.
- **Es una prueba permanente.** Decisión del titular, 2026-12-20: quien cambie a propósito un color o una medida actualiza los valores de esta prueba en el mismo paso.
- **Lo que no ve:** los píxeles; los estados con el puntero encima, con el foco y al pulsar en la página real; la consulta de movimiento reducido; ni un valor que no esté en su tabla. Con el `iframe` de 360 px no distingue un cambio pequeño en el tope del tamaño del título, porque ahí manda el `5.2vw`.
- No usa `page_driver.js`: abre su propio `iframe`, con el mismo título (`page under test`), y guarda y repone `localStorage` por su cuenta.

`tests/architecture.test.js` (fase 10) compara con el producto lo que dice la sección 4 de este documento, sin conexión. No lleva escritos los valores esperados: saca cada dato del documento y lo compara con el producto. Un cambio hecho a la vez en los dos sitios no obliga a tocar la prueba; un cambio hecho en uno solo la hace caer. Qué compara lo decidió el titular el 2026-12-20:

- **Cómo lee el documento.** Toma el texto desde el título de la sección 4 hasta el final. Busca cada dato por un ancla: el párrafo que abre una tabla o una frase concreta. Cada ancla debe aparecer exactamente una vez; si falta o se repite, la prueba falla y la nombra. Reescribir una frase anclada, aunque diga lo mismo, obliga a cambiar la prueba en el mismo paso.
- **Colores.** Las filas de la tabla de colores de 4.9 y las propiedades `--color_…` del bloque `:root` de `css/styles.css`, leído como texto: los mismos nombres con los mismos valores. No puede faltar ni sobrar ninguno, ni en la tabla ni en `:root`.
- **Tipografía.** En cada fila de la tabla de tipografía de 4.9, el primer valor escrito entre comillas invertidas es el que tiene en `:root` la propiedad de esa fila.
- **Contrastes.** Recalcula cada fila de la tabla de contrastes de 4.9 con la fórmula de WCAG 2, sobre los colores de `:root`, cortada a dos decimales, y exige la cifra de la tabla. Donde la columna «Mínimo» trae un número, exige además que el contraste lo alcance; si no trae un número, debe empezar por «Ninguno». Solo mira las filas que hay: quitar una fila no la hace caer.
- **La fila del aviso.** Su fondo se calcula como la mezcla de `--color_notice_background` sobre `--color_card`, sin redondear: da 8,01, la cifra de la tabla. Con el color que la fila escribe, `#2e3134`, que es esa mezcla redondeada, daría 7,98. La prueba exige además que con la mezcla redondeada salga otra cifra que la de la tabla. Decisión del titular, 2026-12-20: la fila se deja como está y la diferencia queda como observación.
- **Topes.** El 8, el 64 y el 16 que 4.4 escribe junto a `MIN_LENGTH`, `MAX_LENGTH` y `DEFAULT_OPTIONS.length` son los de `js/main.js`, leído como texto, y los de los atributos `min`, `max` y `value` de `#length_input` y de `#length_slider` en la página real.
- **Lo guardado.** El nombre que 4.5 escribe junto a `STORAGE_KEY` es el de `js/main.js`. Al abrir la página real sin nada guardado, `localStorage` queda con esa sola clave, y su objeto tiene los seis campos que nombra 4.5 y ninguno más.
- **Textos de copiar.** «Copiar», «Copiada» y «Copia a mano», como los escribe 4.6, son los de `TEXTS` en `js/texts.js` y los que dice el botón en la página real: al abrirla, tras copiar y tras una copia bloqueada. Al abrirla, el botón ya dice lo que repuso el JavaScript: el «Copiar» escrito en `index.html` no lo vigila esta prueba, sino `texts.test.js` (arriba).
- **Los 2.000 ms.** La cifra que 4.6 escribe junto a `COPIED_MILLISECONDS` es la de `js/main.js`. Lo que tarda de verdad lo miden otras pruebas (arriba).
- **Claves de `TEXTS`.** Las claves de la tabla de 4.6 son las del objeto de `js/texts.js`: las mismas, sin faltar ni sobrar.
- **Nombres que existen.** De 4.1 a 4.9, cada nombre escrito entre comillas invertidas que sea una propiedad `--…`, un `#id`, una `.clase`, una constante en mayúsculas o un nombre con guion bajo debe existir en el producto. Las propiedades se buscan en `css/styles.css`; los `id`, en `index.html`; las clases, en `index.html` o en `css/styles.css`; las constantes, en `js/`; y los demás nombres, en `js/`, `index.html` o `css/styles.css`. Los colores hexadecimales y `#rrggbb` no cuentan como `id`: es la única excepción, y está escrita en la prueba. El producto se lee sin sus comentarios: un nombre que solo quede en un comentario cuenta como ausente.
- **Cuatro frases negativas.** `Math.random` e `innerHTML` no aparecen en el código de `js/main.js`, sin contar los comentarios (4.2 y 4.6). `prefers-color-scheme` y `color-scheme` no aparecen en `css/styles.css` (4.9).
- **Un límite de esas frases (E-014).** Para no contar los comentarios, la prueba borra de `js/main.js` todo lo que va desde un `//` hasta el final de su línea, también cuando el `//` está dentro de una cadena. Lo que siga en esa línea no se examina: un `innerHTML` escrito ahí no hace caer la prueba. Comprobado el 2026-12-21 con `innerHTML` (1.13). Leído, no reproducido: `Math.random` en esa posición tampoco se vería, y la lectura de las constantes de `js/main.js` tiene el mismo límite. Hoy ningún archivo de `js/` tiene un `//` dentro de una cadena (leído el 2026-12-21). Decisión del titular, 2026-12-21: no se corrige y queda como límite de la prueba.
- **Las propias reglas.** Las funciones que leen las tablas, buscan las anclas, calculan el contraste y comparan se prueban aparte, con textos inventados: datos que deben marcar, datos que deben dejar pasar, un ancla que falta y un ancla repetida.
- **Lo que no compara:** la tabla de tamaños y forma de 4.9 y los valores escritos en prosa, como «3 px» o «0,2 s»; las cifras de 4.7; de la tabla de eventos de 4.4, solo que sus nombres existan; la tabla de casillas y deslizador, que son colores medidos en el navegador; el color `#2e3134` de la fila del aviso; y 4.10. Tampoco ve un cambio en la prosa que no está anclada, como el «entre 8 y 64» de 4.5, ni la forma de escribir una cifra: «2000», sin el punto de miles, pasa igual. Antes de leer este documento, pasa los finales de línea de Windows a los de Unix. Comprobado el 2026-12-21 (1.13). Que un nombre exista no demuestra que la frase que lo nombra sea cierta.
- Usa `page_driver.js` (1.5), sin cambiarlo.

`tests/violeta_phase10.test.js` (fase 10) es de quien probó la fase y no depende de `architecture.test.js`. Aquella lee la hoja de estilos y el código como texto; esta compara los mismos datos de la sección 4 con lo que hace la página real, y vigila además el lanzador de la consola sin WebGL, que la suite no ejecuta. Sin conexión. Decisión del titular, 2026-12-21: es una prueba permanente.

- **Colores calculados.** Las filas de la tabla de colores de 4.9 contra lo que el navegador calcula para cada propiedad `--color_…` del elemento raíz de la página real: los mismos nombres con los mismos valores, sin faltar ni sobrar.
- **Topes en comportamiento.** Con los tres números que 4.4 escribe junto a las constantes de los topes: la página se abre en la longitud inicial; una longitud escrita una unidad por debajo del mínimo sube al mínimo, y una unidad por encima del máximo baja al máximo, en el campo y en el deslizador, al salir del campo.
- **Lo guardado tras cambiar opciones.** Mueve el deslizador a 23 y genera: `localStorage` queda con una sola clave, la que 4.5 escribe junto a `STORAGE_KEY`; su objeto tiene los campos que nombra 4.5, que deben ser seis, y la longitud guardada es 23.
- **Los 2.000 ms, con el reloj.** Tras copiar, el botón conserva el texto de la copia hecha 150 ms antes de la cifra que 4.6 escribe junto a `COPIED_MILLISECONDS`, y vuelve al texto inicial 250 ms después de ella.
- **Las listas.** `architecture.test.js` y este archivo están una vez cada uno en `TEST_FILES`, y ni `tests/index.html` ni `tests/run_tests.py` nombran el lanzador de la consola. No puede vigilar su propia presencia en la lista (1.13).
- **Las guardas del lanzador.** Lee `tests/run_console_without_webgl.py` como texto y exige 17 líneas o trozos exactos: la opción que apaga WebGL, lo que escucha (la consola, los errores sin capturar y el registro del navegador), la caché apagada, los tres vaciados, la sonda, las dos guardas finales, que las consultas del servidor de desarrollo no cuentan, que deja de contar antes de comprobar y que con algún mensaje sale con error. Reescribir una de esas líneas, aunque haga lo mismo, hace caer la prueba. No ejecuta el lanzador: solo lee su texto.
- **1.14 contra el lanzador.** Los 2 segundos de calma y el tope de 60 segundos son los de las constantes del lanzador, y 1.14 los dice con las frases que la prueba busca. El comando es el mismo en 1.14 y en el lanzador. 1.14 conserva las filas de los códigos 0 y 1 y el comienzo de la fila del código 2, y el lanzador conserva su propia tabla de códigos. `--disable-3d-apis` está en los dos. El 2 y el 60 sí están escritos en la prueba. Cambiar en 1.14 esas frases, el comando o esas filas, o cambiar el título de 1.14 o el de la sección 2, obliga a cambiar la prueba en el mismo paso. Lo demás de 1.14 no lo compara: tampoco la lista de casos del código 2.
- **Cómo lee este documento.** Toma la sección 4 desde su título, y 1.14 entre su título y el de la sección 2; cada título debe aparecer una sola vez. Los datos de 4.4, 4.5 y 4.6 los busca por las mismas frases que `architecture.test.js`.
- Usa `page_driver.js` (1.5), sin cambiarlo, y busca el `iframe` por su título para leer los estilos calculados.

### 1.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia. `block_clipboard` hace que esa función falle, y `allow_clipboard`, añadida en la fase 8, la deja copiar de nuevo: así se prueba un fallo seguido de una copia buena.
- **Medidas:** el ayudante da el ancho y el alto en pantalla de un elemento (`getBoundingClientRect`) y cambia el tamaño del texto con el `font-size` de la raíz, en porcentaje. `with_page` recibe el ancho del `iframe` como tercer parámetro; si no se indica, son 900 px. El alto es siempre de 700 px. Así se mide un mismo control a varios anchos y con el texto al 100 % y al 200 %. Cambiar el `font-size` de la raíz escala lo que el CSS mide en `rem`; no es el zoom del navegador.
- **Acceso directo al `iframe`:** dos pruebas de `violeta_catalog.test.js` lo buscan por su título (`page under test`) para leer los errores de la página y el ancho del documento. También lo buscan así varias de `violeta_phase8.test.js`, para medir dónde queda el aviso de copia y para sustituir piezas del navegador (1.6). Y una de `violeta_phase10.test.js`, para leer los estilos calculados de la página. Si el ayudante cambia ese título, hay que cambiarlas.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.
- **Lo usa también la prueba estadística** (sección 3), sin cambiarlo: `with_page`, `press` y `text`. Si el ayudante cambia esas tres piezas, hay que revisar `tests/randomness.js`, que la suite no ejecuta.

### 1.6 Sustituciones dentro del `iframe`

Además del portapapeles, el ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `crypto.getRandomValues` | Entrega una lista de valores dada por la prueba: escrita a mano en la prueba del rechazo y generada con semilla fija en el recorrido al azar de `violeta_catalog.test.js` (1.7) |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- La lectura bloqueada al cargar no se puede sustituir a tiempo, y `main.js` no se puede importar: ese caso no se prueba (1.13).
- **Sin pasar por el ayudante,** `violeta_phase8.test.js` sustituye por su cuenta dentro del `iframe`: `navigator.clipboard`, que deja sin valor, para el navegador sin portapapeles; y `fetch`, `XMLHttpRequest.prototype.open`, `navigator.sendBeacon`, `WebSocket` e `Image`, para anotar cualquier salida a la red.
- También sin pasar por el ayudante, `violeta_phase9.test.js` sustituye `navigator.clipboard` dentro de su `iframe` por uno que falla, para provocar el aviso de la copia fallida.
- **Fuera del `iframe`,** `animations.test.js` sustituye en la propia página de pruebas `HTMLCanvasElement.prototype.getContext` y los métodos de `console`, y los repone al terminar cada caso. Desde la fase 9 sustituye también `matchMedia` y, en un caso, `getComputedStyle`, y pone y quita `--color_accent` en la raíz de la página de pruebas. `violeta_phase9.test.js` sustituye `matchMedia` y añade la hoja de estilos real a `document.adoptedStyleSheets`. Todo se repone al terminar cada caso.

### 1.7 Azar

Decisión del titular (2026-12-04): con el azar del sistema, las pruebas comprueban reglas y no resultados fijos, más una fuente dirigida que vigila el rechazo.

- **Reglas con el azar real.** Lo que debe cumplirse salga lo que salga, sobre 200 contraseñas por configuración. No pueden fallar por azar. Si una falla, el mensaje incluye la contraseña que la rompió, porque con el azar real no hay semilla que imprimir. Esa contraseña no se usa en ningún sitio.
- **El rechazo.** Las reglas no ven si falta. Se vigila sustituyendo `crypto.getRandomValues` dentro del `iframe` por una lista de valores escrita en la prueba, con valores del sobrante: el generador debe descartarlos y pedir otro. Con solo minúsculas (26 caracteres), el sobrante empieza en 4.294.967.274, porque 2^32 = 26 × 165.191.049 + 22.
- **Esa prueba conoce cuántos números pide el generador por contraseña.** Si se cambia el algoritmo a propósito, hay que cambiar la prueba.
- **Recorrido con semilla fija** (`violeta_catalog.test.js`, piloto del 2026-12-19). Las acciones se eligen con un generador de semilla fija, escrita en la prueba. La página recibe sus números de una lista generada con otra semilla, así que el recorrido y sus contraseñas son los mismos en cada corrida. Tras cada acción se comprueban reglas, no una contraseña esperada. Si falla, el mensaje da la semilla y las últimas acciones.
- Las pruebas de reglas no demuestran que el azar sea uniforme. Lo mide aparte la prueba estadística de la sección 3, que no forma parte de la suite (D-15).

### 1.8 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito (o la página y la lista de pruebas, en las dos líneas de D-14; o la propia prueba y este documento, en las de D-15; o este documento y el lanzador de la consola, en las de la fase 10) sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **El rechazo:** `>= max_valid` por `> max_valid`, y quitar el rechazo entero (dos defectos).
- **Los confusos:** quitar la `l` de `CONFUSING_CHARACTERS`.
- **Uno de cada tipo:** empezar la contraseña sin los caracteres obligatorios.
- **Los topes:** cada tope de 1.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.
- **El alto táctil (D-11):** el `min-height` de `.length_slider` a 32 px, a 43 px o quitado debe hacer caer `touch_targets.test.js`; un `min-width` de 600 px en el deslizador debe hacer caer la prueba de desplazamiento horizontal. Hecho el 2026-12-19: ver [docs/pruebas/2026-12-19-correccion-e-009.md](./pruebas/2026-12-19-correccion-e-009.md).
- **Las huellas (D-14):** alterar un carácter de cada huella o de la clave del `importmap`, quitar `integrity` del `<link>` o del `importmap`, quitar o cambiar `crossorigin`, o cambiar la URL de `three` sin cambiar la clave, debe hacer caer `sri.test.js`. También una segunda clave en `integrity`, un segundo `<link>` de Font Awesome sin huella, otra versión en la URL, una huella de otro algoritmo y un espacio al final de la huella. Hecho el 2026-12-19: ver [docs/pruebas/2026-12-19-fase-5-sri.md](./pruebas/2026-12-19-fase-5-sri.md).
- **Los recursos externos (D-14):** un `<script src>`, un `<link rel="preload">` o un `<img srcset>` externos, una URL externa en `scopes`, quitar la entrada `three/addons/`, importar Three.js por su URL o por una ruta, y quitar `sri.test.js` de `TEST_FILES` deben hacer caer `violeta_sri.test.js`. Hecho el 2026-12-19, en el mismo informe.
- **La prueba estadística (D-15):** sus defectos y lo que debe caer están en 3.6. Se juzga con su propio lanzador, no con el de la suite.
- **El programa del control negativo (D-15):** `tests/violeta_randomness_mutations.py` copia el proyecto a una carpeta vacía fuera del repositorio, cambia una cosa cada vez en la copia, imprime el diff y dice si el defecto se detectó. El repositorio no cambia. Tiene cuatro grupos: `product` (defectos en `js/main.js`, con la muestra de 3.2 y `--fail-fast`), `statistics` (el código que juzga, en `tests/randomness.js`, con una muestra de 3.000), `trial` (las guardas de la página) y `suite` (lo que debe hacer caer `violeta_randomness.test.js`). En `statistics` y en `trial` el resultado esperado no siempre es el código 1: cada caso lleva escrito el suyo. Comando: `python tests/violeta_randomness_mutations.py --work <carpeta vacía fuera del repositorio> [--group <grupo>] [--only <caso>]`. Hecho el 2026-12-20: ver [docs/pruebas/2026-12-20-fase-6-violeta.md](./pruebas/2026-12-20-fase-6-violeta.md).
- **`violeta_randomness.test.js` (D-15):** debe hacer caer la suite, con código 1, cada uno de estos cambios: un dígito de un valor crítico, la muestra o las longitudes de `tests/randomness.js`; meter la prueba estadística en `TEST_FILES` o nombrarla en `run_tests.py`; sustituir el azar o usar `Math.random` en su página; cambiar el tope de tiempo del lanzador; abrir el receptor a la red; quitar la guarda de ensayo o aflojar el filtro o el tope de la muestra de ensayo; y cambiar la muestra o un valor crítico solo en este documento. Hecho el 2026-12-20, en el mismo informe.
- **El aviso de la copia fallida (fase 8):** dejar `#copy_status` oculto al fallar, quitarle `role="status"`, cambiar una palabra del mensaje, volver a ponerle el temporizador de 2 segundos, no ocultarlo al reiniciar o dejar a la vista el mensaje de la copia correcta debe hacer caer las pruebas del aviso de `page.test.js`. Moverlo de sitio en `index.html` debe hacer caer `texts.test.js`.
- **Los textos (fase 8):** devolver a `js/main.js` un texto de cada forma (uno con espacios, uno de una sola palabra y uno con plantilla), cambiar una palabra de la nota de privacidad y cambiar el «Copiar» inicial de `index.html` debe hacer caer `texts.test.js`. Escribir una URL de red en `js/texts.js` debe hacer caer `violeta_sri.test.js`.
- **WebGL (fase 8, E-005):** quitar la comprobación de `start_scene`, pedir `webgl` en lugar de `webgl2`, no soltar el contexto o devolver verdadero cuando pedirlo lanza un error debe hacer caer `animations.test.js`.
- **`violeta_phase8.test.js` (fase 8):** debe hacer caer ese archivo cada uno de estos cambios: quitar el `clearTimeout` de `show_copy_result`; usar `navigator.clipboard?.writeText`; desplazar el aviso o sacarlo del flujo de la página en el CSS; quitar una tilde o cambiar un texto de `js/texts.js`, quitarle `Object.freeze` o añadirle una clave; enviar la contraseña con `sendBeacon`, con `fetch` o con `XMLHttpRequest`, o guardarla en `localStorage`; y que una longitud que no vale reinicie el aviso.
- Las cuatro líneas de la fase 8 se hicieron el 2026-12-20. Las 17 alteraciones de quien implementó están en el [informe de quien implementó](./pruebas/2026-12-20-fase-8-damian.md), sección 3. Quien probó repitió 9 de ellas con la suite entera e hizo las 13 de su archivo: ver el [informe de la fase 8](./pruebas/2026-12-20-fase-8-violeta.md), sección 3, y 1.13.
- **Los valores de estilo (fase 9, H-4):** debe hacer caer `styles.test.js` cada uno de estos cambios en `css/styles.css`: devolver a una regla un color hexadecimal, un `rgba`, un color con nombre, una medida en `px`, una en `rem`, una duración o un radio; usar una propiedad sin definir; hacer que una se refiera a sí misma; definir una dos veces; dejar una sin usar; y abrir un segundo bloque `:root`. También devolver el color del acento al código de `js/animations.js`, o escribir `--color_accent` como `rgb()`. Que `build_scene` use un color escrito en el JavaScript, en cualquier formato, en lugar del leído, debe hacer caer el caso del color de `animations.test.js`; que la escena se arme sin `--color_accent`, el caso sin color; y quitar el recorte de espacios o leer otra propiedad, el caso del nombre y el recorte.
- **Palabras de color, medidas con palabra e `index.html` (fase 9, E-012, O-1 y E-013):** debe hacer caer `styles.test.js` un color con nombre en una propiedad que la primera versión de la regla no miraba (`text-shadow`, `caret-color`, `fill`, `stroke` o `text-decoration-color`), en minúscula o en mayúscula; una medida con palabra, también en mayúscula (`large`, `LARGE`, `Thick`); una propiedad nueva con una palabra clave que no esté en las listas; quitar de la regla el paso a minúscula; y, en `index.html`, un atributo `style`, aunque esté vacío o no cambie el aspecto, o un bloque `<style>`.
- **`violeta_phase9.test.js` (fase 9):** debe hacer caer ese archivo cambiar el valor de una propiedad de `:root` (un color, una medida, un peso, la sombra, una capa, una duración, la escala al pulsar o el contorno del foco), volver al comentario viejo de `show_copy_result` y quitar `styles.test.js` de `TEST_FILES`. Cambiar un valor de `:root` no hace caer `styles.test.js`, que vigila la forma.
- Las líneas de la fase 9 se hicieron el 2026-12-20. Las alteraciones de quien implementó están en su [primera entrega](./pruebas/2026-12-20-fase-9-damian.md), sección 2, y en sus vueltas [1](./pruebas/2026-12-20-fase-9-damian-vuelta-1.md) y [2](./pruebas/2026-12-20-fase-9-damian-vuelta-2.md). Las de quien probó, en el [informe de la fase 9](./pruebas/2026-12-20-fase-9-violeta.md), sección 3, y en sus vueltas [1](./pruebas/2026-12-20-fase-9-violeta-vuelta-1.md) y [2](./pruebas/2026-12-20-fase-9-violeta-vuelta-2.md). El resumen está en 1.13.
- **La sección 4 contra el producto (fase 10):** debe hacer caer `architecture.test.js` cada uno de estos cambios. En este documento: cambiar un color de la tabla de 4.9, quitarle una fila o añadirle una; cambiar un valor de la tabla de tipografía o una cifra de la de contrastes; cambiar el 8, el 64, el 16 o el 2.000, el nombre de la clave guardada, uno de sus campos, «Copiada» o una clave de la tabla de `TEXTS`; y reescribir una frase anclada. En el producto: cambiar un color de `:root` o añadirle una propiedad `--color_…`; mover cada tope en `js/main.js` solo, en `index.html` solo y en los dos a la vez; cambiar `COPIED_MILLISECONDS`, `STORAGE_KEY` o un texto de copiar de `TEXTS`, o quitarle una clave; renombrar una función, un `id` o una propiedad; y usar `innerHTML` en `js/main.js`. En los dos a la vez: cambiar un color y su cifra de contraste de modo que la fila baje de su mínimo. Varios de estos datos los vigilan también otras pruebas, con valores escritos: en cada caso se mira que entre las que caen esté `architecture.test.js`.
- **El lanzador de la consola sin WebGL (fase 10):** se juzga con su propio lanzador, no con el de la suite (1.14). Debe salir con código 0 con la página actual. Debe salir con código 1 con la página anterior a la fase 8 (`index.html`, `css/` y `js/` del commit `32af4aa`, con el lanzador copiado a su `tests/`), que escribía 3 errores (E-005), y con una copia de la página actual que añada, uno cada vez, un `console.log`, un `console.warn`, un `console.error`, un error sin capturar o un recurso que no existe. Y debe salir con código 2 al quitar `--disable-3d-apis`, al quitar de `index.html` la etiqueta que carga `js/main.js` y, en una copia del lanzador, al dejar de escuchar los mensajes.
- **`violeta_phase10.test.js` (fase 10):** debe hacer caer ese archivo cada uno de estos cambios: mover un tope en el código y en la página a la vez; cambiar `COPIED_MILLISECONDS` en el código; cambiar un color en `css/styles.css`; guardar un campo de más; quitar `architecture.test.js` de `TEST_FILES` o meter en ella el lanzador de la consola; quitar del lanzador la opción que apaga WebGL o el vaciado del registro del navegador; cambiar en el lanzador los 2 segundos de calma o el tope de 60 segundos; y cambiar en 1.14 la fila de un código de salida.
- **El programa del control negativo de la fase 10:** `tests/violeta_phase10_mutations.py` copia el proyecto entero y `dev_server.py` a una carpeta vacía fuera del repositorio, un caso cada vez; cambia una cosa en la copia, imprime el diff, ejecuta la suite o el lanzador de la consola de la copia y compara el resultado con lo que el caso espera. El repositorio no cambia. Tiene dos grupos: `launcher`, con 24 casos, que se juzgan con el lanzador de la consola y necesitan internet y Git en solo lectura, para armar la página anterior a la fase 8; y `architecture`, con 44, que se juzgan con la suite. El resultado esperado no siempre es el código 1: cada caso lleva escrito el suyo y, en los de la suite, qué prueba debe caer. Sale con código 0 si todos los casos dan lo esperado, 1 si alguno no y 2 si no pudo ejecutarse. Comando: `python -X utf8 tests/violeta_phase10_mutations.py --work <carpeta vacía fuera del repositorio> [--group launcher|architecture] [--only <caso>[,<caso>]]`. Tarda unos 6 minutos con `launcher` y unos 17 con `architecture`. Decisión del titular, 2026-12-21: el programa se queda.
- Las líneas de la fase 10 se hicieron el 2026-12-20 y el 2026-12-21. Las 14 alteraciones del lanzador y las 47 de `architecture.test.js` de quien implementó están en el [informe de quien implementó](./pruebas/2026-12-20-fase-10-damian.md), secciones 2.1 y 2.2. Quien probó no las repitió: hizo 24 casos propios con el lanzador y 44 con la suite, que están en el [informe de la fase 10](./pruebas/2026-12-21-fase-10-violeta-2.md), apartados 3.1 a 3.3. El resumen está en 1.13.

### 1.9 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- Los seis archivos de Python de `tests/` quedan fuera de Deno, que no trata Python. Solo se comprueba que compilan, con `python -m py_compile tests/run_tests.py tests/run_randomness.py tests/run_console_without_webgl.py tests/violeta_randomness_recount.py tests/violeta_randomness_mutations.py tests/violeta_phase10_mutations.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 7 usos (6 en `animations.js` y 1 en `main.js`), que el análisis marcaba con 8 avisos (7 de `no-window` y 1 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis no marcaba nada más: no hay variables sin usar.
- No hay ninguna excepción de formato.

### 1.10 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 1.11 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 2 en `js/`.
- No son comentarios y no se traducen: los nombres de los niveles de fortaleza y los mensajes en español, que desde la fase 8 están en `js/texts.js` (antes, en `main.js`).

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 1.10. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 1.9 siguen sin diferencias ni advertencias.

### 1.12 Orden de los commits de la fase 4 del encargo 2

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 1.10.

### 1.13 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **El toque real.** Las pruebas miden el alto del deslizador en Chrome de escritorio. El área táctil y el arrastre con el dedo solo se confirman en un celular.
- **La consola de la página y el fondo 3D.** La suite no los vigila: su lanzador no apaga WebGL ni lee la consola de la página real. Solo vigila que sin WebGL 2 no se cargue Three.js (`animations.test.js`, 1.4). La consola sin WebGL se comprobó aparte en la fase 8 (abajo) y, desde la fase 10, la vigila un lanzador aparte, que no corre con la suite (1.14). De ese lanzador, la suite solo vigila que su texto conserve las guardas (`violeta_phase10.test.js`, 1.4). La consola con WebGL y el fondo 3D se revisan aparte, al probar cada fase.
- **La cobertura.** No se mide; la suplen la lista de 1.4 y el control negativo de 1.8.
- **Que el azar sea uniforme.** Las reglas de la suite no lo demuestran (1.7). Lo mide aparte la prueba estadística, con los límites de 3.7.
- **El almacenamiento bloqueado al cargar.**
- **Otras zonas horarias.** Las pruebas pasan en siete: Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago (informe del 2026-12-04). Las demás no se han probado.
- **El bloqueo por huella.** La suite no usa internet, así que no ve si el navegador rechaza un archivo alterado. Se comprueba aparte, con red (2.3).
- **Que `violeta_sri.test.js`, `violeta_randomness.test.js`, `texts.test.js`, `animations.test.js`, `violeta_phase8.test.js`, `violeta_phase9.test.js` y `violeta_phase10.test.js` sigan en `TEST_FILES`.** Un archivo fuera de la lista no corre y nada lo avisa, salvo que el total de pruebas baja. `styles.test.js` sí está vigilado desde la fase 9, por una prueba de `violeta_phase9.test.js` (1.4), y `architecture.test.js`, desde la fase 10, por una de `violeta_phase10.test.js` (1.4). Ninguna de las dos puede vigilarse a sí misma.
- **Los píxeles.** La suite no compara capturas. Desde la fase 9 vigila los valores calculados que `violeta_phase9.test.js` tiene escritos (1.4), no lo que se dibuja. Las capturas de la fase 9 se hicieron aparte (abajo).
- **Los estilos que el JavaScript escribe sobre un elemento** (`element.style`). `styles.test.js` no los lee.
- **Que la sección 4 sea cierta entera.** `architecture.test.js` y `violeta_phase10.test.js` solo vigilan lo que comparan (1.4). El resto sigue siendo una lectura del código (4.10).
- **Que el lanzador de la consola sin WebGL se ejecute.** No corre con la suite: si nadie lo lanza, nada avisa. Decisión del titular, 2026-12-21: una pasada del lanzador es un paso fijo del cierre de cada fase (plan, sección 6). Sus propios límites están en 1.14.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- La página real se deja manejar dentro de un `iframe` con el ejecutor y el lanzador sin modificar, y el lanzador da código 0 con todo en verde.
- Las reglas con el azar real sobre 200 contraseñas, y «101 bits» y «Muy fuerte» con las opciones iniciales.
- La fuente dirigida dentro del `iframe`: los valores del sobrante se descartan.
- Los cuatro defectos de las tres primeras líneas de 1.8 hacen fallar al menos una prueba, uno cada vez.
- El paquete minificado es idéntico antes y después de formatear.
- Con `globalThis`, el análisis termina sin advertencias y el formato sin diferencias.

Comprobado al implementar (fase 4 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **Los niveles de la tabla de 1.4 y los topes.** Cada fila de la tabla y los topes 8 y 64, con 7 y 65 al otro lado, tienen su prueba y pasan. Control negativo: mover en una unidad cada cambio de nivel (40, 60 y 90) y el tope 64 hace caer la suite (informe del piloto, 2026-12-19). Mover el tope 8 a 7 y a 9 también la hace caer: ver [docs/pruebas/2026-12-19-control-negativo-tope-8.md](./pruebas/2026-12-19-control-negativo-tope-8.md).
- **La traducción de los comentarios: comprobaciones 1, 2, 3 y 5 de 1.11.** El paquete minificado es idéntico tras traducir, y `index.html` y `css/` sin comentarios también; no queda español en los comentarios; las líneas `//` vacías son las mismas; el formato y el análisis terminan sin diferencias ni avisos (informe del 2026-12-04, sección 1).

Comprobado al implementar la fase 5 (SRI, 2026-12-19), en Chrome 159. El detalle está en [docs/pruebas/2026-12-19-fase-5-sri.md](./pruebas/2026-12-19-fase-5-sri.md):

- **Las dos huellas son las correctas.** Calculadas tres veces sobre el archivo de cada URL, con la misma salida, e iguales a las que publican cdnjs y jsDelivr. Son las que llevan `index.html` y `CREDITS.md`. Los dos CDN responden con `Access-Control-Allow-Origin: *` (sección 4.3 del informe).
- **Con red y sin defecto, todo carga.** La hoja se aplica, 4 de 4 iconos tienen su glifo, el fondo dibuja (39 a 45 dibujos en 2 segundos) y no hay mensajes ni excepciones (sección 4.1).
- **Una huella falsa bloquea su recurso.** Con un carácter cambiado, la petición recibe 200 y el navegador rechaza el archivo: la hoja no se aplica (0 de 4 iconos) o el fondo no dibuja (0 dibujos), sin excepciones sin capturar. El navegador escribe el motivo, con la huella que calculó, igual a la calculada aparte. La página genera y copia (sección 4.1).
- **Sin `crossorigin`, la hoja no se aplica.** El motivo escrito es la falta de CORS (sección 4.1).
- **La clave del `importmap` es la que vigila.** Con un carácter de la clave cambiado y una huella falsa, Three.js carga y dibuja sin ningún aviso. Con la clave correcta y la misma huella falsa, se bloquea (sección 4.1).
- **`three.module.js` no importa otros archivos.** La página hace una sola petición a jsDelivr (sección 4.2).
- **`sri.test.js` puede fallar.** 13 alteraciones, una cada vez: todas dan código 1 y cae la prueba que corresponde (sección 5).
- **`violeta_sri.test.js` puede fallar.** 8 de 9 alteraciones dan código 1. La que no se detecta es quitar el propio archivo de `TEST_FILES` (sección 5).
- **La suite completa.** 79 de 79 con código 0, y `deno fmt` y `deno lint` sin diferencias ni avisos (secciones 1 y 4).
- **El alcance.** Cambiaron solo los cinco archivos previstos; `js/` y `css/` no cambiaron y ningún otro proyecto lleva `integrity` (sección 4.4).
- **Chrome 159 no escribe ningún aviso por la clave `integrity`** (sección 1).

Comprobado al implementar la fase 6 (prueba estadística del azar, 2026-12-19 y 2026-12-20), en Chrome 159. El detalle está en el informe de quien implementó, [docs/pruebas/2026-12-19-fase-6-prueba-del-azar.md](./pruebas/2026-12-19-fase-6-prueba-del-azar.md) (abajo, «informe del 19»), y en el de quien probó, [docs/pruebas/2026-12-20-fase-6-violeta.md](./pruebas/2026-12-20-fase-6-violeta.md) («informe del 20»):

- **Con el código real, la prueba pasa.** Dos corridas con los parámetros de 3.2, cada una con su propia muestra: `PASS 60/60` las dos. El cociente más alto entre un estadístico y su valor crítico fue 0,7397 en la primera y 0,8593 en la segunda. La primera salió con código 0 (informe del 19, sección 2; informe del 20, sección 1).
- **El tiempo.** 1.681,7 s (28 min 2 s) y 1.736,5 s (28 min 56 s), medidos por el lanzador desde que arranca Chrome hasta el veredicto (las mismas secciones).
- **Usa el código de producción tal como está.** `js/`, `index.html`, `css/`, `tests/run_tests.py`, `tests/page_driver.js` y `dev_server.py` no cambiaron desde el commit `69b24de`, anterior a la fase, y `run_tests.py` sigue idéntico byte a byte al de `financial_calculator` (informe del 20, sección 4, criterio 1).
- **Los parámetros se fijaron antes de la primera corrida.** El commit que escribió la sección 3 de este documento (`6f911e9`) es anterior al de la implementación (`279efd2`) (informe del 20, sección 4, criterio 2).
- **Los cuatro defectos de 3.6 caen, y cae lo que 3.6 dice.** Dos veces, por quien implementó y por quien probó: código 1 en los ocho casos. Los tres barajados defectuosos hacen caer P y no F1 ni F2; el muestreo sobre un byte hace caer F1 y F2 y no P (informe del 19, sección 4; informe del 20, sección 4, criterio 3).
- **El barajado ingenuo cae también con longitud 64.** Sin `--fail-fast`: `FAIL 36/60`, con las 24 pruebas P caídas y ninguna F1 ni F2. 3.6 solo lo exige con 8 y 16. Quien probó no lo repitió (informe del 19, sección 4).
- **Seis defectos más, fuera de 3.6, también caen** con código 1: saltar el último intercambio del barajado (P); una letra duplicada en el alfabeto y un símbolo que nunca sale (F1 y F2); un sesgo del 5 % entre dos caracteres (F1, 3,07 veces su valor crítico); y quitar los caracteres obligatorios o dejar de tratar la `l` como confusa, que caen por las reglas de 3.4, antes de la estadística (informe del 20, sección 4, criterio 3).
- **La comparación con el valor crítico es lo que vigila.** En copias, con una muestra de 3.000: con el barajado roto y el veredicto cegado, la prueba da `PASS`; con una fórmula cambiada (F1, lo esperado de F2, la varianza o la media de P), la autocomprobación falla antes de generar; con un valor crítico demasiado bajo, `FAIL 57/60` (informe del 20, sección 4).
- **Las guardas de la página y del lanzador.** Con otra muestra, el título dice `TRIAL 60/60` y el código es 2 (los dos informes). Una muestra mal escrita o un receptor que no es este equipo dan `ERROR` y código 2, sin enviar nada. Con el tope del lanzador bajado a 20 segundos en una copia: tiempo agotado, código 2 y ningún proceso de Chrome después (informe del 20, sección 4).
- **La guarda de ensayo solo la vigila la prueba de la suite.** Quitada en una copia, 1.000 contraseñas dan `PASS 60/60` con código 0: la corrida no lo ve. Lo ve `violeta_randomness.test.js` (informe del 20, sección 4).
- **`violeta_randomness.test.js` puede fallar.** 15 alteraciones, una cada vez: todas dan código 1 (informe del 20, sección 4).
- **Los estadísticos, recalculados aparte.** Los 60 de cada corrida, con fracciones exactas y sin el código de la prueba: la diferencia relativa máxima es de 1,63 × 10⁻¹³. Los conteos suman lo que deben (informe del 19, sección 3; informe del 20, sección 4).
- **Los diez valores críticos de 3.5.** Recalculados por quien implementó y por quien probó, con tres métodos entre los dos: coinciden en los cuatro decimales (las mismas secciones).
- **La autocomprobación de la página.** Dos casos fijos, con sus 7 estadísticos calculados aparte con fracciones exactas. Pasa en cada corrida (informe del 19, sección 3).
- **Los argumentos del lanzador.** Un argumento desconocido, `--counts` sin archivo, dos rutas de Chrome o una ruta que no existe dan código 2. Tras cada corrida no quedó ningún proceso de Chrome ni de Python (informe del 19, sección 3; informe del 20, sección 4).
- **La suite, el formato y el análisis.** La suite pasa entera con `violeta_randomness.test.js` en la lista; `deno fmt` y `deno lint` terminan sin diferencias ni avisos, y los cuatro archivos de Python de `tests/` compilan (informe del 20, secciones 1 y 4).

Comprobado al implementar la fase 8 (aviso de copia, nota de privacidad, textos y consola sin WebGL, 2026-12-20), en Chrome 159 de escritorio, sin ventana. El detalle está en el [informe de quien implementó](./pruebas/2026-12-20-fase-8-damian.md) y en el de quien probó, el [informe de la fase 8](./pruebas/2026-12-20-fase-8-violeta.md). Los números entre paréntesis son las comprobaciones de la sección 3 de este último:

- **La suite, el formato y el análisis.** 115 de 115 con código 0: 98 de quien implementó y 17 de quien probó. `deno fmt` y `deno lint` terminan sin diferencias ni avisos (sección 1).
- **E-005 está corregido.** Con WebGL apagado de dos formas (`--disable-3d-apis`, y `--disable-gpu --disable-software-rasterizer`): ningún mensaje, ninguna excepción, ninguna petición a `three.module.js` y la contraseña generada. `webgl2` se pidió una vez, a un lienzo fuera de la página. Con la copia de antes de la fase, los 3 errores salen de las dos formas (1 y 2, y sección 2).
- **Con WebGL, el fondo sigue igual.** Ningún mensaje y `three.module.js` pedido una vez. Se piden dos contextos `webgl2`: el de la comprobación y el de `#scene_canvas`. Dibujos a los 1,5 y a los 3 segundos: 32 y 58, frente a 35 y 62 con la copia de antes de la fase. Con movimiento reducido, un dibujo quieto, como antes (3 y 4).
- **El aviso de la copia fallida se ve** en 320 × 568, 360 × 740, 390 × 844, 768 × 1024 y 1440 × 900: mide de 85 a 150 px de alto, con el texto exacto, `role="status"` y la clase `notice`, debajo de los botones y encima de la barra de fortaleza, sin desplazamiento horizontal. El botón dice «Copia a mano» (5).
- **Dura hasta la siguiente acción.** Es idéntico a los 0,8 y a los 3,5 segundos, en los cinco tamaños (6).
- **Qué lo quita y qué no.** Lo quitan generar otra, mover el deslizador, marcar una casilla, cambiar «evitar confusos» y copiar bien. No lo quitan un segundo fallo ni una longitud escrita que no vale (7).
- **Tras el fallo, la contraseña queda seleccionada:** 16 de 16 caracteres, en los cinco tamaños (8).
- **En el árbol de accesibilidad de Chrome,** `#copy_status` es `status`, no ignorado, antes y después del fallo (9).
- **Sin `navigator.clipboard`,** el mismo aviso a la vista y la contraseña seleccionada (10).
- **La nota de privacidad dice el texto aprobado, y es cierta.** Tras generar cinco veces, copiar y cambiar opciones: ninguna petición nueva, la contraseña no está en ninguna URL ni en el almacenamiento, y `localStorage` solo tiene `password_generator_options` (11).
- **Contraste, medido en el navegador** en tres estados: el inicial, el del aviso de la copia fallida y el de los dos avisos a la vez. Ningún fallo. El texto del aviso de copia da 8,01, igual que el cálculo de 4.9 (12).
- **Diseño adaptable y teclado.** Cinco tamaños por dos tamaños de texto, sin desbordes ni objetivos pequeños. Con Tab, 11 paradas: el aviso no añade ninguna (13 y 14).
- **Mientras el aviso se ve, hay más desplazamiento vertical.** Pasa de 325 a 485 px en 320 × 568, de 98 a 214 en 360 × 740, de 1 a 117 en 390 × 844 y de 0 a 85 en 1440 × 900. En 768 × 1024 sigue sin haberlo. Medido como el alto del documento menos el de la ventana, con el ancho fijado (sección 3, O-4).
- **Las pruebas de la fase pueden fallar.** Las 17 alteraciones de quien implementó dan código 1, una cada vez, y cae la prueba que corresponde: 7 del aviso de copia (A1 a A7), 6 de los textos (T1 a T6) y 4 de WebGL (W1 a W4) (informe de quien implementó, sección 3). Quien probó repitió 9 de ellas con la suite entera, también con código 1: A1, A2, A4, A6, T1, T4, W1, W2 y W3; las otras 8 las hizo solo quien implementó. Las 13 alteraciones de `violeta_phase8.test.js` dan código 1, cada una con la prueba que cae (informe de la fase 8, sección 3, «Control negativo»).
- **La generación no cambió.** Leído en el diff contra el commit `32af4aa`, no ejecutado: `random_index`, `pick_character`, `get_active_alphabets` y `generate_password` no tienen ninguna línea cambiada (sección 3).
- **La sección 4 de este documento coincide con el código.** Leído, no ejecutado: 4.1, 4.6, 4.7, 4.8 y 4.10, sin ninguna afirmación falsa (sección 3). La frase corta que señaló en 4.6 (O-3) se corrigió al cerrar la fase.

Comprobado al implementar la fase 9 (valores de estilo en `:root`, 2026-12-20), en Chrome 159 de escritorio, sin ventana. El detalle está en los informes de quien implementó, la [primera entrega](./pruebas/2026-12-20-fase-9-damian.md) y sus vueltas [1](./pruebas/2026-12-20-fase-9-damian-vuelta-1.md) y [2](./pruebas/2026-12-20-fase-9-damian-vuelta-2.md), y en los de quien probó, el [informe de la fase 9](./pruebas/2026-12-20-fase-9-violeta.md) y sus vueltas [1](./pruebas/2026-12-20-fase-9-violeta-vuelta-1.md) y [2](./pruebas/2026-12-20-fase-9-violeta-vuelta-2.md). Los números entre paréntesis son las comprobaciones de la sección 3 del informe de la fase 9:

- **La suite, el formato y el análisis.** 138 de 138 con código 0 tras la vuelta 2, y `deno fmt` y `deno lint` sin diferencias ni avisos (vuelta 2 de quien probó, sección 1). En la vuelta 1 eran 129 de quien implementó y 9 de quien probó; la vuelta 2 no añadió pruebas.
- **Las capturas (criterio 2).** 5 tamaños por texto al 100 % y al 200 % por 3 estados, con el azar fijado desde fuera de la página y el fondo 3D apagado: 67 capturas por versión, 65 idénticas. Las otras 2 (768 × 1024, texto al 200 %, estado inicial) difieren en 1 píxel, en el botón del deslizador (1).
- **Ese píxel no es de la fase.** Con esos 2 casos repetidos, la página de antes da 3 dibujos distintos de ese botón y la nueva 2, los mismos. Dos corridas completas de la página de antes también difieren entre sí en ese punto (2).
- **Las capturas ven un cambio mínimo.** Con el radio de la tarjeta en 17 px en lugar de 16, y con un canal del color de la tarjeta movido en 1, las 67 capturas salen distintas (3).
- **Estilos calculados, antes contra ahora.** 334 instantáneas, con el movimiento reducido en los dos sentidos, los cinco niveles de fortaleza y los estados con el puntero encima, al pulsar y con el foco, forzados: 46.532 entradas y 4 diferencias, todas en una instantánea, la del botón de copiar a medio camino de una transición. En 24 repeticiones de esa instantánea volvió a salir 1 vez: es el momento de la lectura, no un cambio (4). Con el radio en 17 px salen 342 diferencias (5).
- **Los 113 pares de selector y propiedad** de `violeta_phase9.test.js`, en sus tres tamaños: 339 de 339 valores iguales antes y ahora (6).
- **Las partículas en pantalla.** Con WebGL, un solo cuadro (movimiento reducido) y el azar fijado: 4 capturas, 2 de antes y 2 de ahora, idénticas byte a byte. En una copia con `--color_accent` en rojo, las partículas salen rojas (7 y 8).
- **La consola.** Con WebGL: ningún mensaje, `three.module.js` pedido una vez y la escena creada. Sin WebGL (`--disable-3d-apis`): ningún hallazgo (9).
- **Sin hoja de estilos no hay fondo.** Con `styles.css` bloqueada: `--color_accent` vacío, ningún dibujo y, en la consola, solo el mensaje del navegador por la hoja bloqueada. La página de antes de la fase sí armaba la escena (10).
- **El comentario de `show_copy_result`.** El diff de `js/main.js` solo cambia 3 líneas de comentario (11), y el paquete minificado sale idéntico antes y después (primera entrega de quien implementó, sección 2).
- **El color de las partículas se define una vez.** `#2dd4bf` está en `--color_accent`, en `--color_strength_very_strong` y en un comentario de `js/animations.js`; el código JavaScript solo lleva `0x000000` y `0xffffff` (12).
- **La hoja es la de la propuesta técnica.** Tiene el mismo SHA-256 que la del prototipo, y `:root` tiene 77 propiedades (13). Con los `var(--…)` resueltos, la hoja de antes y la nueva tienen 200 declaraciones cada una, sin diferencias (primera entrega de quien implementó, sección 2).
- **1.1, 1.4, 4.7 y 4.9 de este documento coinciden con el código.** Leído, no ejecutado: ninguna afirmación falsa (14). Las frases que quedaron cortas se pusieron al día al cerrar la fase.
- **Las pruebas de la primera entrega pueden fallar.** Quien implementó alteró el CSS y el JavaScript de un defecto en un defecto: todo dio código 1, salvo quitar `styles.test.js` de `TEST_FILES`, que entonces no hacía caer nada (primera entrega, sección 2). Quien probó hizo 55 alteraciones: 50 hicieron caer la suite, 4 no (E-012) y 1 no puede caer, la de quitar `violeta_phase9.test.js` de la lista. Entre ellas repitió 17 de quien implementó, y cayeron las 17 (sección 3, «Control negativo»).
- **Un valor cambiado solo lo ven las pruebas de valores.** Las 25 alteraciones de un valor de `:root` hicieron caer `violeta_phase9.test.js` y ninguna de las pruebas de quien implementó (la misma sección).
- **Quitar el recorte de espacios** no hacía caer nada con el estilo real, porque Chrome entrega la propiedad ya recortada. Con `getComputedStyle` sustituido, cae (primera entrega de quien implementó, sección 4).
- **E-012 y O-1, corregidos en la vuelta 1.** Las 14 alteraciones de quien implementó dan código 1 (su vuelta 1, sección 2). Quien probó hizo 18: 17 cayeron y 1 no, `font-size: LARGE`, que es E-013 (su vuelta 1, sección 3).
- **E-013, corregido en la vuelta 2.** Las 5 alteraciones de quien implementó dan código 1. Quien probó aplicó 10, y cayeron las 10; una más no se llegó a aplicar, porque el texto que cambiaba no era único (vueltas 2 de los dos).
- **El producto no cambió en las vueltas.** Leído en el diff: `css/`, `js/`, `index.html` y `assets/` no tienen ningún cambio desde el commit `c5eee09`. Por eso las capturas y las demás comprobaciones de navegador no se repitieron (vueltas 1 y 2 de quien probó, sección 3).

Comprobado al implementar la fase 10 (pruebas permanentes de la arquitectura y de la consola sin WebGL, 2026-12-20 y 2026-12-21), en Chrome 159 de escritorio, sin ventana, con Python 3.14.7 y Deno 2.9.8, en Windows. El detalle está en el [informe de quien implementó](./pruebas/2026-12-20-fase-10-damian.md) y en el de quien probó, el [informe de la fase 10](./pruebas/2026-12-21-fase-10-violeta-2.md):

- **La suite, el formato y el análisis.** 167 de 167 con código 0: las 160 de la entrega de quien implementó, 22 de ellas de `architecture.test.js`, y las 7 de `violeta_phase10.test.js`. `deno fmt` y `deno lint` terminan sin diferencias ni avisos, y los seis archivos de Python de `tests/` compilan (informe de la fase 10, secciones 1 y 5).
- **El producto no cambió.** `index.html`, `css/`, `js/`, `tests/run_tests.py`, `tests/page_driver.js`, `tests/test_runner.js` y `dev_server.py` no tienen ningún cambio desde el commit `33f4ca4` (informe de la fase 10, sección 2).
- **Con la página actual, el lanzador de la consola sale con código 0.** 3 corridas de quien implementó y 2 seguidas de quien probó: 9 peticiones, ninguna a `three.module.js`, ningún contexto `webgl2` ni `webgl`, y unos 5 segundos por corrida. También ejecutado desde otra carpeta (informe de quien implementó, sección 2; informe de la fase 10, apartado 3.1).
- **Con la página anterior a la fase 8, sale con código 1** y muestra los 3 `console.error` de Three.js (E-005). Lo hicieron los dos, cada uno con su copia del commit `32af4aa`.
- **Cada forma de mensaje da código 1,** una cada vez. Quien implementó: `console.log`, `console.warn`, `console.error`, `console.info` y `console.debug`, un error sin capturar, un `<script>` que no existe y un `console.log` 1 segundo después de la carga. Quien probó: `console.table`, `console.trace`, `console.assert` y `console.dir`, una promesa rechazada sin capturar, un error lanzado 1 segundo después, un `fetch` y una imagen que dan 404, y una política de contenido que bloquea la hoja de Font Awesome.
- **Las tres guardas dan código 2.** Quitar `--disable-3d-apis`, quitar de `index.html` la etiqueta de `js/main.js` y un lanzador que deja de escuchar: código 2 en los tres casos, a los dos. Quien implementó: no escribir el mensaje de sonda también da código 2, y quitar el vaciado de la lista propia antes de abrir la página da código 1, porque la sonda se cuenta como mensaje de la página.
- **Sin sus guardas, el lanzador daría un 0 vacío.** Sin la etiqueta de `js/main.js` y sin la guarda de la contraseña, código 0. Sin `--disable-3d-apis` y sin la guarda de WebGL, código 0 (informe de la fase 10, apartado 3.1 y O-5).
- **La otra forma de apagar WebGL.** En una copia del lanzador con `--disable-gpu --disable-software-rasterizer` en lugar de `--disable-3d-apis`: código 0, sin contexto `webgl2` ni `webgl`.
- **Sin poder resolver el nombre del CDN, sale con código 1** y muestra `net::ERR_NAME_NOT_RESOLVED` con la URL de Font Awesome. Es una simulación de no tener internet, hecha con una opción de Chrome, no la red desconectada (abajo).
- **Un mensaje 6 segundos después de la carga no se ve:** código 0. Es el límite que declara 1.14.
- **Los argumentos del lanzador.** Dos argumentos, una ruta de Chrome que no existe y un programa que no es Chrome dan código 2. El último tarda 31 segundos.
- **E-015.** Con una página que hace un `fetch` y no lee la respuesta, el lanzador sale a los 60 segundos con código 2 y no imprime los mensajes que recibió. 3 de 3, con una respuesta 404 y con una 200. Con la respuesta leída, el mismo 404 da código 1 en 5,4 segundos. Decisión del titular, 2026-12-21: no se corrige (1.14).
- **Un segundo observador coincide con el lanzador.** La receta `BotDeDetecciónDeRecursosFaltantes`, sin WebGL: ningún hallazgo con la página actual y 3 errores de consola con la del commit `32af4aa` (informe de la fase 10, sección 6).
- **`architecture.test.js` puede fallar: quien implementó.** 47 alteraciones, una cada vez, sobre una copia del proyecto entero: 18 en este documento, 26 en el producto y 3 en los dos a la vez. En las 47 la suite sale con código 1 y entre las pruebas caídas está `architecture.test.js`. Las 18 de este documento no las ve ninguna otra prueba, y 6 de las del producto tampoco: `value` en `index.html`, `COPIED_MILLISECONDS`, una función renombrada, `innerHTML`, `Math.random` y `color-scheme` (informe de quien implementó, sección 2.2).
- **Un color cambiado a la vez en la tabla y en `:root`** no hace caer la comparación de colores, como dice 1.4. Cae la de contrastes, porque la cifra queda vieja (la misma sección).
- **`architecture.test.js` puede fallar: quien probó.** 44 casos propios con la suite, mirando qué prueba cae: los 44 dan lo que el caso espera. Entre ellos están la línea base y cada sitio de un tope por separado: los tres atributos de cada campo y las tres constantes, 9 casos, y los 9 hacen caer la prueba de los topes (informe de la fase 10, apartado 3.2).
- **Lo que `architecture.test.js` no ve, comprobado.** No la hacen caer: quitar una fila de la tabla de contrastes, cambiar «entre 8 y 64» en la prosa de 4.5, escribir «2000» sin el punto de miles, pasar este documento a finales de línea de Windows y `Math.random` dentro de un comentario (informe de la fase 10, O-3).
- **E-014.** Un `innerHTML` escrito en `js/main.js` después de un `//` que va dentro de una cadena, en la misma línea: la suite pasa, 2 de 2. Decisión del titular, 2026-12-21: no se corrige y queda como límite (1.4).
- **El «Copiar» de `index.html` lo vigila `texts.test.js`.** Cambiarlo hace caer esa prueba, y no la de los textos de copiar de `architecture.test.js` (informe de la fase 10, O-2).
- **`violeta_phase10.test.js` puede fallar.** 11 de los 44 casos son suyos, y sus 7 pruebas caen, cada una por su caso (informe de la fase 10, apartado 3.3).
- **1.14 coincide con el lanzador.** Leída contra el código por quien probó, con una salvedad: la tabla de códigos no nombraba todos los casos del código 2 (O-1). Se completó al cerrar la fase, por decisión del titular del 2026-12-21.
- **Tras las corridas no quedó ningún proceso** de Chrome ni del servidor de desarrollo de quien las lanzó (los dos informes).

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 1.4.** Están en `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasó: 44 de 44 (informe del 2026-12-04) y 50 de 50 tras la vuelta 1. Ningún informe compara la lista de 1.4 con las pruebas.
- **El fallo al guardar.** `tests/storage_and_limits.test.js` tiene la prueba y la suite pasó (informe del 2026-12-04 y su vuelta 1), pero ningún informe la nombra.
- **La comprobación 4 de 1.11: que la traducción es fiel.** El informe menciona una lectura de los diffs, sin dar resultado sobre la fidelidad (informe del 2026-12-04, sección 1).
- **El prototipo de la fase 5 como primera tarea, y las 9 alteraciones de quien implementó.** Constan en el mensaje del commit `9531a11`, no en un informe de `docs/pruebas/`. El informe del 2026-12-19 cubre lo mismo con corridas propias.
- **Que los botones conservan su texto con la hoja de iconos bloqueada.** Se lee en `index.html`. El informe dice que la página genera y copia, sin nombrar el texto de los botones.
- **El código de salida de la segunda corrida oficial de la fase 6.** No se guardó. Que `PASS` da código 0 se lee en el lanzador; la primera corrida sí lo muestra (informe del 20, sección 1).
- **Que `tests/randomness.js` no sustituye nada dentro del `iframe`.** El informe del 20 lo da como leído, no como ejecutado. Sí está comprobado que añadir una sustitución hace caer `violeta_randomness.test.js`.
- **Qué prueba cae con cada una de las 15 alteraciones de `violeta_randomness.test.js`.** El informe da el total y dice que cada una cae por la suya, sin listarlas. La lista está en `tests/violeta_randomness_mutations.py`.
- **Los nueve millones de guardados seguidos en `localStorage`.** Las dos corridas oficiales terminaron, pero ningún informe lo nombra.
- **El ensayo de mecánica como primera tarea de la fase 6.** El informe del 19 da su resultado (`TRIAL 60/60`, código 2), sin decir en qué momento se hizo.
- **La página con Three.js caído y WebGL disponible.** El informe de la fase 8 da el resultado (la contraseña se genera, ninguna excepción, y el único mensaje es el del navegador por el recurso que no cargó), pero bajo el rótulo «leído, no ejecutado».
- **Los casos que cada regla de `styles.test.js` debe marcar y dejar pasar.** Se ejecutan con la suite, que pasó; quien implementó no los contó uno a uno y ningún informe los lista (primera entrega de quien implementó, sección 2).
- **Cuántas alteraciones hizo quien implementó en la primera entrega de la fase 9.** Su informe las lista con su resultado, sin dar el total.
- **Las 11 pruebas de las propias reglas de `architecture.test.js`.** Se ejecutan con la suite, que pasó. Ningún informe las lista ni dice que se alteraran una a una.
- **Qué prueba cae en cada uno de los 44 casos de la suite de quien probó.** Su informe los agrupa, sin listarlos uno a uno. Lo que espera cada caso está en `tests/violeta_phase10_mutations.py`.

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con los CDN bloqueados desde Chrome, y pasan (informe del 2026-12-04). Es un pendiente del titular: ver el cierre de la fase 4 del encargo 2 en la sección 7 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).
- **Las huellas en Firefox 138 o más, en Safari 18 o más y en otras versiones de Chrome.** Solo había Chrome 159 (informe del 2026-12-19, sección 7). Es un pendiente del titular tras publicar.
- **Las huellas en la página publicada en GitHub Pages.** Las corridas se hicieron desde `127.0.0.1`.
- **Los navegadores sin la clave `integrity` del `importmap`.** Que carguen Three.js sin comprobar, y si escriben un aviso, sale de la documentación; no se probó.
- **El efecto de la comprobación de huella en el tiempo de carga.** No se midió.
- **Quitar solo el rechazo, con los 32 bits de hoy.** Nadie lo ejecutó. Que no hace caer la prueba estadística es un cálculo (3.7). Decisión del titular (2026-12-20): se queda como cálculo.
- **El sesgo mínimo que ve la prueba estadística.** El rango de 3.7 es una aproximación. Solo se midió un punto: un 5 % entre dos caracteres, que cae. Decisión del titular (2026-12-20): se queda como aproximación.
- **La prueba estadística en otros navegadores.** Las corridas se hicieron en Chrome 159 de escritorio. Decisión del titular (2026-12-20): solo Chrome.
- **`tests/randomness.html` publicada en GitHub Pages.** Las corridas se hicieron con el servidor local. Publicada, arranca sola al abrirla y solo muestra el detalle en pantalla.
- **Que una corrida correcta falle por puro azar 1 vez de cada 100** (3.2). No se midió.
- **`--counts` hacia una ruta que no se puede escribir.** Se lee en el lanzador que daría código 2; no se ejecutó.
- **El aviso de la copia fallida con un lector de pantalla real y en un celular real.** Ni el anuncio hablado, ni si se repite cuando el fallo se repite con el mismo texto, ni que la contraseña quede seleccionada y que mantener pulsado ofrezca copiar en iPhone y Android (informe de la fase 8, sección 6).
- **La fase 8 en otros navegadores.** Solo Chrome 159 de escritorio.
- **Un equipo sin WebGL de verdad.** Se apagó de dos formas, con opciones del navegador.
- **WebGL 2 que existe al comprobar y falla al crear la escena.** Es el límite de 4.7; no se reprodujo.
- **Lo que tarda la comprobación de WebGL.** No se midió.
- **El contenido real del portapapeles.** Las pruebas sustituyen `navigator.clipboard`. Un clic real en Chrome sin ventana dio «Copiada»; no se leyó lo copiado.
- **La prueba estadística del azar tras la fase 8.** No se repitió: la generación no cambió, según el diff.
- **La fase 9 en otros navegadores y en celulares.** Solo Chrome 159 de escritorio. En especial, qué devuelven Firefox y Safari al leer `--color_accent` (el recorte de espacios existe por eso) y que el fondo salga con el color del acento. Es un pendiente del titular (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
- **El fondo 3D en movimiento, fotograma a fotograma.** Se comparó un solo cuadro, con movimiento reducido. Decisión del titular (2026-12-20): no se hace.
- **Capturas de los estados con el puntero encima, con el foco y al pulsar.** Se compararon sus estilos calculados, no sus píxeles.
- **Las capturas en otro motor de dibujo,** como el de un iPhone. Las cifras son de Chrome 159.
- **Lo que tarda la lectura del color al armar la escena.** No se midió.
- **Que la lista de propiedades sin color de `styles.test.js` esté completa para propiedades futuras.** Es cerrada a propósito: una propiedad nueva con una palabra hace caer la prueba hasta que se añade.
- **La prueba estadística del azar tras la fase 9.** No se repitió: en `js/main.js` solo cambió un comentario, según el diff.
- **El lanzador de la consola con la red desconectada de verdad.** Solo se simuló, con el nombre del CDN sin resolver (arriba). Es un pendiente del titular: punto 17 de la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola sin WebGL en otros navegadores.** El lanzador solo usa Chrome, y solo se ejecutó en la versión 159. En Firefox y en Safari es un pendiente del titular: punto 16 de la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La causa de E-015.** Es una hipótesis: que Chrome no da por terminada una petición `fetch` mientras nadie lee su respuesta. La apoya que, con la respuesta leída, el lanzador termina.
- **E-014 con `Math.random` y con las constantes.** Se lee en la prueba; solo se ejecutó con `innerHTML`.
- **Cuatro casos del código 2 del lanzador:** el servidor de desarrollo que no responde, Chrome sin ninguna pestaña, la página que no se pudo abrir y un fallo de la conversación con el puerto de depuración. Se leen en el lanzador; nadie los provocó.
- **Las alteraciones de quien implementó, repetidas por otra persona.** Quien probó no repitió las 14 del lanzador ni las 47 de `architecture.test.js`: hizo casos propios.
- **Cuánto añade `architecture.test.js` al tiempo de la suite.** No se midió por separado. La suite entera tarda unos 21 segundos.
- **La prueba estadística del azar tras la fase 10.** Ningún informe de la fase la nombra. El producto no cambió, según el diff.

### 1.14 Lanzador de la consola sin WebGL

Fase 10. Vigila que E-005 no vuelva: que la página no escriba nada en la consola cuando el navegador no tiene WebGL (4.7 y 4.10). Está fuera de la suite: `python tests/run_tests.py` no lo ejecuta. Esta subsección se escribió antes de implementar la fase, a partir de la propuesta técnica aprobada por el titular el 2026-12-20. Al implementar y al probar la fase se contrastó con el lanzador (1.13). La fila del código 2 y lo que no cubre se pusieron al día al cerrarla, el 2026-12-21.

Desde la carpeta del proyecto:

    python tests/run_console_without_webgl.py [ruta de chrome.exe]

Lo que hace `tests/run_console_without_webgl.py`, solo con la biblioteca estándar de Python:

1. Arranca `../dev_server.py` en un puerto libre y Chrome sin ventana en `about:blank`, con `--disable-3d-apis`, un perfil temporal fuera del repositorio y `--remote-debugging-port=0`. Importa funciones de `run_tests.py`, sin cambiarlo.
2. Se conecta a la pestaña por el puerto de depuración y empieza a escuchar la consola, los errores sin capturar, el registro del navegador y las peticiones, con la caché apagada. Ese puerto habla por WebSocket, que Python no trae: el lanzador lleva un cliente propio, mínimo, que solo sirve para esto.
3. Comprueba que oye: escribe un mensaje de sonda en `about:blank` y exige recibirlo. Después vacía la consola, el registro del navegador y su propia lista.
4. Abre la página real, `index.html`, servida por el servidor de desarrollo.
5. Espera a que la página termine de cargar, no quede ninguna petición en curso y pasen 2 segundos sin mensajes ni peticiones. Las consultas `/__dev_status`, que hace el aviso de recarga del servidor de desarrollo, no cuentan.
6. Deja de contar mensajes y comprueba dos cosas en la página: que pedir un contexto `webgl2` y un contexto `webgl` a un lienzo nuevo no da ninguno, y que `#password_output` ya no trae los puntos de relleno de `index.html`.
7. Imprime el veredicto y cada mensaje recibido, con su tipo y su origen. Detiene Chrome y el servidor que él mismo arrancó, borra el perfil temporal y comprueba que terminaron.

**Qué cuenta como mensaje.** Decisión del titular, 2026-12-20: todo. Cualquier llamada a `console`, también `log`, `info` y `debug`; cualquier error sin capturar; y cualquier entrada del registro del navegador, como un recurso que no carga o un aviso de seguridad.

| Código de salida | Significado |
|---|---|
| 0 | Ningún mensaje |
| 1 | Algún mensaje |
| 2 | No pudo ejecutarse: la sonda no llegó, WebGL está disponible, la página no generó la contraseña, tiempo agotado (60 segundos), no se encontró Chrome, se pasó más de un argumento, el servidor de desarrollo no respondió, Chrome no abrió el puerto de depuración (también si la ruta que se pasó no es de Chrome), Chrome no tiene ninguna pestaña, la página no se pudo abrir, falló la conversación con el puerto de depuración o un proceso no terminó |

- **Necesita internet,** a diferencia de la suite: la página pide Font Awesome a su CDN. Sin conexión, el navegador anota el recurso que falló, y el lanzador sale con código 1 y lo muestra. Decisión del titular, 2026-12-20. Comprobado el 2026-12-21 con una simulación: con el nombre del CDN sin resolver, sale con código 1 y muestra la URL de Font Awesome. Con la red desconectada de verdad no se ha ejecutado (1.13).
- **Las tres comprobaciones que dan código 2** evitan un «ningún mensaje» vacío: que el lanzador no oiga, que el navegador ignore `--disable-3d-apis` o que la página no haya arrancado.
- **Los demás casos del código 2** son de arranque o de uso: el lanzador no llegó a mirar. Además del tope de 60 segundos tiene esperas internas más cortas, para el servidor de desarrollo, el puerto de depuración, la sonda y cada orden al navegador. No se fijan aquí; agotar cualquiera da código 2.
- Los puertos se eligen en cada corrida. Chrome se busca como en 1.3, y se puede pasar otra ruta como primer argumento. El lanzador solo detiene los procesos que arrancó.
- No pasa por Deno: es Python (1.9).

Lo que no cubre:

- **Otros navegadores.** Solo el Chrome instalado. La consola sin WebGL en Firefox y en Safari es un pendiente del titular (punto 16 de la sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
- **Un equipo sin WebGL de verdad.** Lo apaga con una opción del navegador, de una sola forma. La otra forma con que se probó la fase 8, `--disable-gpu --disable-software-rasterizer`, no la repite. Al probar la fase 10 se ejecutó una copia del lanzador con esa otra forma, y dio el mismo resultado (1.13).
- **WebGL 2 que existe al comprobar y falla al crear la escena** (4.7).
- **Lo que pase después de la carga.** No pulsa ningún botón ni cambia ninguna opción: solo ve los mensajes de abrir la página. Deja de mirar cuando pasan 2 segundos sin mensajes ni peticiones: un mensaje 1 segundo después de la carga se ve; uno a los 6 segundos, no (1.13).
- **Una página que deja sin leer la respuesta de un `fetch` (E-015).** El lanzador espera a que no quede ninguna petición en curso, y esa no termina: a los 60 segundos sale con código 2, sin imprimir los mensajes que ya había recibido. La página de hoy no hace ningún `fetch`, y el fallo es cerrado: da código 2, no 0. Decisión del titular, 2026-12-21: no se corrige.
- **Que oiga las tres vías, en cada corrida.** La sonda es un `console.warn`: solo prueba que el lanzador oye la consola. Que oye también los errores sin capturar y el registro del navegador lo vigilan el control negativo (1.8) y, en el texto del lanzador, `violeta_phase10.test.js` (1.4).
- **La consola con WebGL.**
- **La página publicada.** Abre la del servidor local, que le añade su aviso de recarga.
- **Que alguien lo ejecute.** No corre con la suite. Una pasada es un paso fijo del cierre de cada fase (plan, sección 6).

### 1.15 Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

#### 1.15.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Generador de contraseñas», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Todo valor del bloque sale de un token de `:root`, como exige `tests/styles.test.js`. Se añadieron dos: `--font_size_legal_heading` (1,1 rem) y `--size_legal_card_max_width` (680 px). El bloque no declara `text-decoration`: esa prueba rechaza las palabras de color y el subrayado de los enlaces es el de fábrica del navegador (`underline`, medido).
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

#### 1.15.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 1.15.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 8,74 | 8,89 |

#### 1.15.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 1.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

#### 1.15.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión y las páginas usan los colores oscuros de la web: sin fondos, el papel podría salir con texto claro. Es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.

## 2. Integridad de los recursos por CDN (SRI)

Decisión D-14, fase 5. Solo este proyecto lleva huellas; `CLAUDE.md` 2.3 marca la excepción.

### 2.1 Dónde va cada huella

| Recurso | Dónde | Algoritmo |
|---|---|---|
| Font Awesome 6.7.2 | Atributos `integrity` y `crossorigin="anonymous"` del `<link>` | SHA-512, el que publica cdnjs |
| Three.js 0.170.0 | Clave `integrity` del `importmap`, con la URL completa de `three.module.js` | SHA-256. jsDelivr publica el valor sin prefijo; el cálculo confirmó el algoritmo |

- La clave del `importmap` debe ser idéntica a la URL de `imports["three"]`. Si difiere en un carácter no hay error: el módulo carga sin comprobarse.
- `js/` no cambia. La huella se aplica al `import("three")` de `js/animations.js`.
- Las huellas, su fecha y su fuente están en `CREDITS.md`.
- La huella va dentro del JSON. Un atributo `integrity` en la etiqueta `<script type="importmap">` no protege nada, y las pruebas no lo marcan.

### 2.2 Si la huella no coincide

- **Font Awesome:** el navegador no aplica la hoja y faltan los iconos. Los botones conservan su texto.
- **Three.js:** el `import()` se rechaza y `start_scene` lo absorbe. No hay fondo 3D.
- Sin `crossorigin`, la hoja tampoco se aplica: el navegador no puede comprobar la huella.
- En todos los casos la página genera y copia (CLAUDE.md 2.10). El navegador escribe por su cuenta un error de integridad en su registro, el que muestran las herramientas de desarrollo. No pasa por `console` ni lo escribe la página.

### 2.3 Cómo se comprueba

- En cada corrida de la suite y sin red: `tests/sri.test.js` y `tests/violeta_sri.test.js` (1.4). Vigilan lo que está escrito en los archivos, no lo que sirve el CDN.
- Con red, al cambiar una huella o una versión: en una copia fuera del repositorio, con Chrome y la caché apagada, la página carga iconos y fondo sin errores, y un carácter cambiado en cada huella bloquea su recurso. Se confirma que el motivo es la huella: la petición recibe 200 y el registro del navegador nombra la integridad.
- Cómo se mide: los iconos, por la hoja cargada (`link.sheet`) y el `content` de `::before`, porque `document.fonts.check()` da verdadero aunque la hoja no se aplique. El fondo, contando los dibujos, con el movimiento reducido emulado en «sin preferencia».

### 2.4 Al subir de versión

La huella nueva se calcula sobre el archivo de la URL nueva y se compara con la que publica el CDN. En el mismo paso cambian:

- `index.html`: la URL y la huella.
- `tests/sri.test.js`: la URL y la huella esperadas. La prueba fija también el algoritmo.
- `tests/violeta_sri.test.js`: las URL esperadas.
- `CREDITS.md`: la versión, la huella, la fecha y la fuente.
- La tabla de 2.1 de este documento.

Los fragmentos de `CLAUDE.md` 2.3 cambian según su propia regla. Calcular la huella exige descargar el archivo, y eso necesita la autorización del titular.

### 2.5 Lo que no cubre

- Los navegadores con `importmap` pero sin su clave `integrity` (antes de Chrome 127, Firefox 138 y Safari 18): cargan Three.js sin comprobar.
- Las tipografías que carga la hoja de Font Awesome.
- La entrada `three/addons/`, que este proyecto no usa.
- Un archivo ya alterado el día en que se fijó la huella.
- Firefox y Safari reales: pendiente del titular (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
- Un cambio futuro del archivo en el CDN: el navegador lo bloquearía, pero la suite no avisa, porque no usa red.
- La página publicada en GitHub Pages: sin probar (1.13).

## 3. Prueba estadística del azar

Decisión D-15, fase 6. Está fuera de la suite: `python tests/run_tests.py` no la ejecuta.

### 3.1 Cómo se ejecuta

Desde la carpeta del proyecto:

    python tests/run_randomness.py [--fail-fast] [--counts <archivo>] [ruta de chrome.exe]

- El lanzador abre `tests/randomness.html` en Chrome sin ventana. La página abre la página real en un `iframe` con el ayudante de 1.5, pulsa «Generar otra» y lee la contraseña en pantalla.
- No sustituye nada dentro del `iframe`: usa el `crypto.getRandomValues` y el `localStorage` del navegador. `js/` no cambia.
- Cada configuración se abre con sus opciones ya guardadas, y antes de generar se comprueba en el formulario que son las pedidas.
- No guarda ninguna contraseña: solo cuenta.
- El veredicto va en el título de la página, como en 1.2. El detalle lo envía la página a un receptor que el lanzador abre en `127.0.0.1`, en un puerto libre. El título no sirve para el detalle: Chrome lo corta.
- El lanzador importa funciones de `run_tests.py`, sin cambiarlo, y solo detiene lo que arrancó.

| Código de salida | Significado |
|---|---|
| 0 | Las 60 pruebas pasan |
| 1 | Alguna falla, o se incumple una regla |
| 2 | Tiempo agotado (90 minutos), no se encontró Chrome, no llegó el resultado, un proceso no terminó, o fue un ensayo con otra muestra |

- `--fail-fast` para en la primera configuración que falla. Es para el control negativo (3.6).
- Con `--fail-fast`, el conteo del título es el de las pruebas que corrieron antes de parar, no el de las 60: por ejemplo, `FAIL 2/6` si falla la primera configuración. El veredicto y el código de salida son los mismos. Se deja así por decisión del titular (2026-12-20; observación O-1 del [informe de ese día](./pruebas/2026-12-20-fase-6-violeta.md)).
- `--counts <archivo>` guarda los conteos en un archivo fuera del repositorio, para recalcular los estadísticos aparte. Lo hace `tests/violeta_randomness_recount.py`, que no usa el código de la prueba. `python tests/violeta_randomness_recount.py recount <archivo>` comprueba que los conteos suman y recalcula los 60 estadísticos con fracciones exactas; con `critical` en lugar de `recount <archivo>`, calcula de nuevo los diez valores críticos de 3.5 por dos métodos. Sale con código 0 si todo coincide, 1 si algo difiere y 2 si se usa mal.
- Tarda decenas de minutos. El tiempo medido de cada corrida queda en su informe de [docs/pruebas/](./pruebas/).

### 3.2 Parámetros fijados antes de ejecutar

| Parámetro | Valor |
|---|---|
| Contraseñas por configuración | 300.000 |
| Configuraciones | 30 |
| Pruebas de chi cuadrado | 60 |
| Nivel de significación del conjunto | 0,01 |
| Corrección | Bonferroni: 1/6000 por prueba |
| Cola | Una, la superior |

- La muestra es una constante de `tests/randomness.js`. Con otra muestra (`?passwords=n`) la corrida es un ensayo: el título dice `TRIAL` y nunca `PASS`.
- La muestra no se amplía ni se recorta según lo que vaya saliendo.
- Una corrida que falla no se repite para ver si pasa: se presenta al titular como hallazgo.
- Por puro azar falla, como mucho, 1 corrida de cada 100.
- Cambiar cualquiera de estos valores es una decisión del titular.

### 3.3 Configuraciones

Cinco conjuntos de tipos, con y sin «evitar confusos», con longitudes 8, 16 y 64. Primero los cuatro tipos juntos.

| Conjunto | Alfabeto | Sin confusos |
|---|---|---|
| Los cuatro tipos | 87 | 81 |
| Mayúsculas | 26 | 24 |
| Minúsculas | 26 | 24 |
| Números | 10 | 8 |
| Símbolos | 25 | 25 |

Los símbolos no tienen caracteres confusos: sus dos configuraciones miden el mismo alfabeto.

### 3.4 Qué se mide

Antes de la estadística, reglas que no admiten excepción: cada contraseña mide lo pedido, solo tiene caracteres del alfabeto y lleva al menos uno de cada tipo activo.

Con varios tipos activos los caracteres no salen todos con la misma frecuencia, y es por diseño: hay un carácter obligatorio de cada tipo, así que los tipos con pocos caracteres salen más. La prueba compara con lo que el diseño predice.

| Prueba | Qué mide | Cuántas | Grados de libertad |
|---|---|---|---|
| F1 | Cada carácter sale igual que los demás de su tipo | 30 | Alfabeto menos tipos activos |
| F2 | Los caracteres no obligatorios se reparten entre los tipos según su tamaño | 6 | 3 |
| P | Cada tipo cae en todas las posiciones por igual tras el barajado | 24 | Longitud menos 1 |

- **F1.** Por tipo, lo esperado es el total observado de ese tipo dividido por el tamaño de su alfabeto. El estadístico suma (observado − esperado)² / esperado sobre todos los caracteres.
- **F2.** Solo con los cuatro tipos. Observado: caracteres del tipo menos una por contraseña. Esperado: contraseñas × (longitud − 4) × tamaño del tipo / tamaño del alfabeto.
- **P.** Solo con los cuatro tipos, una por tipo. Para cada posición se cuenta en cuántas contraseñas hay un carácter de ese tipo. El estadístico es la suma de los cuadrados de las diferencias con la media, dividida por S. S es la suma, sobre las contraseñas, de d × (longitud − d) / (longitud × (longitud − 1)), donde d es cuántos caracteres de ese tipo tiene la contraseña.
- P está condicionada a la composición de cada contraseña: solo mira el orden. Un sesgo de frecuencia no la hace caer, y un barajado defectuoso no hace caer F1 ni F2.
- Con un solo tipo no hay prueba de posición: el carácter obligatorio no se distingue de los demás.
- La página se comprueba a sí misma antes de generar, con vectores fijos cuyo estadístico se calculó aparte. Si no coinciden, falla.

### 3.5 Valores críticos

Calculados aparte el 2026-12-19 (Python, fuera del repositorio) por dos métodos que coinciden en los cuatro decimales: la fórmula cerrada de la cola de chi cuadrado y la integración numérica de su densidad. Están escritos en `tests/randomness.js`. La prueba pasa si ningún estadístico supera el suyo.

| Grados de libertad | Valor crítico | Dónde se usa |
|---|---|---|
| 3 | 20,0383 | F2 |
| 7 | 28,6628 | Números sin confusos; P con longitud 8 |
| 9 | 32,4464 | Números |
| 15 | 42,8408 | P con longitud 16 |
| 23 | 55,4909 | Letras sin confusos |
| 24 | 57,0110 | Símbolos |
| 25 | 58,5205 | Letras |
| 63 | 111,3577 | P con longitud 64 |
| 77 | 129,5955 | F1, cuatro tipos sin confusos |
| 83 | 137,2931 | F1, cuatro tipos |

Si cambia el número de pruebas o el nivel de significación, cambian todos.

### 3.6 Control negativo

En una copia fuera del repositorio, un defecto cada vez en `js/main.js`, con la muestra de 3.2 y `--fail-fast`. El lanzador debe salir con código 1.

| Defecto | Debe caer |
|---|---|
| Sin barajar | P |
| Barajado con error de uno: `random_index(index)` en lugar de `random_index(index + 1)` | P |
| Barajado ingenuo: cada posición se cambia con cualquiera | P, con longitudes 8 y 16 |
| Muestreo sin rechazo sobre un byte | F1 y F2 |

Quitar solo el rechazo, con los 32 bits de hoy, no hace caer la prueba (3.7).

### 3.7 Lo que no cubre

- **Que falte el rechazo.** Con números de 32 bits, sin rechazo el sesgo sería de unas 2 partes en 100 millones. Ninguna muestra posible lo ve. Lo vigila la fuente dirigida de la suite (1.7).
- **Sesgos pequeños.** Con esta muestra detecta, 99 veces de cada 100, que un carácter se desvíe entre un 0,5 % y un 6,5 %, según la configuración (aproximación calculada). Por debajo puede pasar.
- **El barajado con un solo tipo activo.** No deja nada observable.
- **El orden entre caracteres vecinos** y cualquier otra dependencia que no sea de frecuencia o de posición.
- **La calidad del azar del sistema.** La prueba mide lo que hace la página con él.
- **Otras longitudes y otras combinaciones de tipos.**
- **Otros navegadores.** Solo Chrome de escritorio.
- **Repetirla.** No hay semilla: cada corrida usa una muestra distinta. Lo que queda son los conteos.

## 4. El producto

Fase 7 (O-01), puesta al día en las fases 8 y 9. Describe el producto con la fase 9 implementada. No fija reglas: las reglas están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.1 a 3.5, y aquí se dice en qué archivo y en qué función o selector se cumple cada una.

- Todo sale de leer `index.html`, `css/styles.css`, `js/main.js`, `js/animations.js` y `js/texts.js`. Los contrastes de 4.9 se calcularon aparte.
- Lo que cambia la fase 8 (el aviso de la copia fallida, la nota de privacidad, `js/texts.js` y la comprobación de WebGL) se escribió el 2026-12-20, antes de implementarla, a partir de la propuesta técnica aprobada por el titular. Al probar la fase se contrastó con el código, sin encontrar ninguna afirmación falsa ([informe de la fase 8](./pruebas/2026-12-20-fase-8-violeta.md), sección 3). La frase corta que salió, en 4.6, se corrigió al cerrar.
- Lo que cambia la fase 9 (las propiedades nuevas de `:root`, el color de las partículas leído de `--color_accent` y `tests/styles.test.js`) se escribió el 2026-12-20, antes de implementarla, a partir de la propuesta técnica aprobada por el titular. Al probar la fase se contrastó con el código, sin encontrar ninguna afirmación falsa ([informe de la fase 9](./pruebas/2026-12-20-fase-9-violeta.md), sección 3, comprobación 14). Las frases que quedaron cortas se pusieron al día al cerrar.
- Si el código cambia, esta sección cambia en el mismo paso.
- Una prueba de la suite lee este documento desde el título de la sección 3 hasta el final (1.4). En esta sección, ninguna tabla puede tener filas que empiecen por un entero y un número con cuatro decimales.
- Desde la fase 10, otra prueba de la suite, `tests/architecture.test.js`, compara esta sección con el producto (1.4): las tablas de colores, de tipografía y de contrastes de 4.9, los topes de 4.4, lo guardado de 4.5, y los textos de copiar, los 2.000 ms y las claves de `TEXTS` de 4.6. Exige además que existan en el producto los nombres escritos entre comillas invertidas de 4.1 a 4.9. Busca cada dato por una frase o por el párrafo que abre su tabla: reescribir una de esas frases, o nombrar de 4.1 a 4.9 algo que el producto no tiene, hace caer la suite. No demuestra que la sección sea cierta: solo vigila lo que compara.
- También desde la fase 10, una tercera prueba de la suite, `tests/violeta_phase10.test.js`, lee de esta sección la tabla de colores de 4.9, los topes de 4.4, lo guardado de 4.5 y los 2.000 ms de 4.6, por las mismas frases, y los compara con lo que hace la página real (1.4).

### 4.1 Archivos y arranque

| Archivo | Qué hace |
|---|---|
| `index.html` | La página del generador: la tarjeta con el resultado, las opciones, la nota de privacidad y el pie. Carga Font Awesome y declara el `importmap` de Three.js, los dos con huella (sección 2) |
| `css/styles.css` | Todos los estilos. Los colores, las fuentes, los tamaños, los espaciados, los radios, la sombra, las duraciones y las capas son propiedades de `:root`; las reglas solo las usan (4.9) |
| `js/main.js` | Módulo de entrada: opciones, generación, fortaleza, pantalla, copiar y eventos. No exporta nada y arranca al cargarse |
| `js/animations.js` | El fondo 3D. Exporta `start_scene` y `flash_scene`. Lee de la página el color de las partículas (4.7) |
| `js/texts.js` | Los textos que el JavaScript escribe en pantalla. Exporta el objeto `TEXTS` (4.6). No importa nada |
| `terms.html`, `privacy.html` | Las condiciones del servicio y la política de privacidad (1.15). Sin JavaScript y sin nada de terceros |
| `assets/icons/favicon.ico` | El favicon de la marca (CLAUDE.md 2.16) |

Los archivos de `tests/` están en 1.1. No existen `js/config.js`, `assets/lottie/` ni `assets/img/`.

```mermaid
flowchart TD
    page[index.html] --> styles[css/styles.css]
    page --> main[js/main.js]
    page -. "CDN, con huella" .-> font_awesome[Font Awesome 6.7.2]
    main --> animations[js/animations.js]
    main --> texts[js/texts.js]
    animations -. "import por el importmap, con huella" .-> three[Three.js 0.170.0]
    animations -. "lee el color del acento" .-> styles
    main --> random[crypto.getRandomValues]
    main --> storage[localStorage]
    main --> clipboard[navigator.clipboard]
```

Al cargarse, `js/main.js` hace esto, en este orden (sus cuatro últimas instrucciones):

1. `apply_options_to_form(load_options())`: lee lo guardado y lo pone en el formulario.
2. `setup_events()`: conecta los eventos de 4.4.
3. `refresh()`: genera la primera contraseña.
4. `start_scene(...)`: prepara el fondo sin esperarlo.

`refresh()` es el único camino que genera una contraseña. Hace, en orden: `read_options`, `save_options`, `generate_password`, `render_password`, `render_strength`, `reset_copy_state` y `flash_scene`.

- **Estado en memoria:** solo `current_password` y `copied_timer`. Las opciones no se guardan en ninguna variable: `read_options` las lee del formulario cada vez.
- **La longitud se lee del deslizador** (`#length_slider`), no del campo numérico.
- **Elementos de la página:** `main.js` los busca una vez, por su `id`, en el objeto `dom`. La excepción es `dom.copy_icon`, el icono del botón de copiar: no tiene `id` y se busca dentro de `#copy_button`. El lienzo `#scene_canvas` se busca aparte, por su `id`, en la última instrucción. Las casillas de tipo son `#use_uppercase`, `#use_lowercase`, `#use_numbers` y `#use_symbols`. Las pruebas dependen de esos `id` (1.5).

### 4.2 Generación de la contraseña

Las reglas están en el plan, sección 3.4, puntos 1 a 3. Los tamaños de cada alfabeto, en 3.3 de este documento. Todo está en `js/main.js`.

| Paso | Función | Cómo lo hace |
|---|---|---|
| Alfabetos | `get_active_alphabets` | Un texto por cada tipo activo, en el orden de `CHARACTER_SETS`: mayúsculas, minúsculas, números y símbolos. Con `avoid_confusing`, quita de cada uno los caracteres de `CONFUSING_CHARACTERS` |
| Índice al azar | `random_index(limit)` | Pide un número de 32 bits a `crypto.getRandomValues`, en un `Uint32Array(1)`. `max_valid` es el mayor múltiplo de `limit` que cabe en 2^32. Mientras el número sea mayor o igual que `max_valid`, pide otro. Devuelve el resto de dividirlo por `limit` |
| Un carácter | `pick_character` | El carácter que está en `random_index` del texto que recibe |
| Armado | `generate_password` | Primero un carácter de cada alfabeto activo. Después completa la longitud con la unión de todos. Al final baraja |
| Barajado | `generate_password` | Fisher-Yates: del último índice al 1, cambia cada posición con la de `random_index(index + 1)` |

- **Números por contraseña:** uno por carácter y uno por intercambio. Son 2 × longitud − 1, más los descartados por el rechazo. Es lo que conoce la prueba del rechazo (1.7).
- **`crypto.getRandomValues` se busca por su nombre en cada llamada.** Por eso las pruebas pueden sustituirlo dentro del `iframe` (1.6).
- **`generate_password` no valida las opciones.** Supone que hay al menos un tipo activo. Lo aseguran `handle_type_change` (4.4) y `sanitize_options` (4.5).
- **`Math.random` no aparece en `js/main.js`.** Solo lo usa la animación (4.7).

### 4.3 Entropía y niveles

La fórmula y los cuatro niveles están en el plan, sección 3.4, punto 4. Los valores de comprobación, en 1.4.

- **`calculate_entropy_bits`:** `Math.round` de la longitud por `Math.log2` del tamaño de la unión de los alfabetos activos.
- **`get_strength`:** recorre `STRENGTH_LEVELS`, que va del nivel más alto al más bajo, y toma el primero cuyo `min_bits` se alcanza. Compara con los bits ya redondeados.
- **`render_strength`:** escribe el nivel, de 1 a 4, en el atributo `data-level` de `#strength`; el nombre, en `#strength_label`; y los bits, en `#strength_bits`.
- **En `css/styles.css`:** `.strength[data-level="n"]` da color a los n primeros segmentos de `.strength_bar` y al nombre del nivel.
- La fortaleza depende solo de las opciones, no de la contraseña que salió.
- En `index.html`, `#strength` empieza con `data-level="0"` y el texto «Fortaleza», hasta el primer `refresh()`.
- La barra lleva `aria-hidden="true"`: el nivel se lee en el texto.

### 4.4 Opciones y formulario

Las reglas están en el plan, sección 3.2. Los eventos se conectan en `setup_events`, en `js/main.js`.

| Evento | Función | Qué hace |
|---|---|---|
| `input` en `#length_slider` | `handle_slider_input` | Copia el valor al campo numérico y genera |
| `input` en `#length_input` | `handle_length_input` | Solo si lo escrito es un entero entre `MIN_LENGTH` y `MAX_LENGTH`: mueve el deslizador y genera. Si no, no hace nada |
| `change` en `#length_input` | `handle_length_change` | Lee el valor con `Number` y lo corta con `Math.trunc`. Vacío o sin número: queda la longitud del deslizador. Fuera de rango: va al tope más cercano. Escribe el resultado en el campo y en el deslizador, y genera |
| `change` en una casilla de tipo | `handle_type_change` | Si no queda ninguna marcada, vuelve a marcar la que se tocó, muestra el aviso en `#options_notice` y no genera. Si queda alguna, oculta el aviso y genera |
| `change` en `#avoid_confusing` | `refresh` | Genera |
| `click` en `#regenerate_button` | `refresh` | Genera |
| `click` en `#copy_button` | `copy_password` | Copia (4.6) |
| `submit` en `#options_form` | Función en línea | `preventDefault`: Enter en el campo no recarga la página |

- **Los topes están escritos dos veces.** En `js/main.js`: `MIN_LENGTH` (8), `MAX_LENGTH` (64) y `DEFAULT_OPTIONS.length` (16). En `index.html`: los atributos `min`, `max` y `value` de `#length_input` y de `#length_slider`. Cambiar un tope obliga a cambiar los dos archivos.
- **El aviso solo se oculta** con el siguiente cambio válido de una casilla de tipo: `hide_notice` solo se llama en `handle_type_change`.
- Qué pasa con cada forma de escribir la longitud (decimales, exponente, números enormes) está en el plan, sección 3.2, comprobado en Chrome.

### 4.5 Lo que se guarda

Las reglas están en el plan, sección 3.3, y en D-02 y D-03.

- **Una sola clave:** `STORAGE_KEY`, que vale `password_generator_options`.
- **El valor:** un objeto en JSON con `length` (número) y cinco valores de sí o no: `uppercase`, `lowercase`, `numbers`, `symbols` y `avoid_confusing`.
- **Se escribe** en `save_options`, dentro de `try/catch`, en cada `refresh()`. También en el del arranque: la clave se escribe al abrir la página.
- **Se lee** una vez, al arrancar, en `load_options`, dentro de `try/catch`.
- **La contraseña nunca se guarda.** `save_options` solo recibe lo que devuelve `read_options`.

Qué queda al abrir, según lo guardado (`load_options` y `sanitize_options`):

| Lo guardado | Resultado |
|---|---|
| Nada, un JSON que no se puede leer o el almacenamiento bloqueado | Todas las opciones iniciales (`DEFAULT_OPTIONS`) |
| Algo que no es un objeto: `null`, un texto, un número o una lista | Todas las opciones iniciales |
| `length` que no es un entero entre 8 y 64 | La longitud inicial. No se lleva al tope más cercano |
| Un tipo o `avoid_confusing` que no es `true` ni `false` | Su valor inicial |
| Los cuatro tipos en `false` | Los cuatro en `true` |
| Otras claves | Se ignoran |

Si la escritura falla, `save_options` no avisa: las opciones duran mientras la página está abierta.

**La nota de privacidad** (`.privacy_note`, en `index.html`) dice eso mismo a la persona: que ninguna contraseña se guarda ni sale del dispositivo, y que solo se recuerdan las opciones. Su texto exacto lo aprobó el titular el 2026-12-20 y está escrito solo en `index.html`: es un texto fijo, no lo escribe el JavaScript.

### 4.6 Resultado en pantalla y portapapeles

Las reglas están en el plan, sección 3.1.

- **`render_password`:** las letras van como texto; cada número, en un `span` con la clase `char_digit`; cualquier otro carácter, en un `span` con la clase `char_symbol`. Todo va dentro de un solo `span`, que reemplaza el contenido de `#password_output` con `replaceChildren`.
- **Por qué un solo `span`:** `.password_output` usa `display: flex`. Sin él, cada carácter de color sería un bloque aparte y, al copiar a mano, entrarían saltos de línea.
- **No se usa `innerHTML`:** los caracteres se escriben con `createTextNode` y `textContent`.
- **`#password_output`** es un `div` con `role="textbox"`, `aria-readonly="true"`, `tabindex="0"` y `aria-label="Contraseña generada"`. En el CSS lleva `user-select: all`: un toque selecciona toda la contraseña.
- En `index.html`, `#password_output` trae 16 puntos de relleno, que se ven hasta que `main.js` genera.

`copy_password` copia la variable `current_password` con `navigator.clipboard.writeText`, no el texto de la pantalla.

| Resultado | Texto del botón (`#copy_label`) | Icono | Además |
|---|---|---|---|
| Se copió | «Copiada» | `fa-solid fa-check` | Mensaje en `#copy_status`, que sigue oculto. A los 2.000 ms todo vuelve al inicio |
| No se pudo | «Copia a mano» | `fa-regular fa-copy` | `select_password_text` deja la contraseña seleccionada, y el mensaje de `#copy_status` se ve en pantalla. Sin temporizador: se queda hasta generar otra, cambiar una opción o copiar bien |

- **Si se copió:** a los 2.000 ms (`COPIED_MILLISECONDS`), `reset_copy_state` devuelve el botón a «Copiar», vacía `#copy_status` y lo deja oculto.
- **Si no se pudo:** `show_copy_result` no pone temporizador. El botón y el aviso quedan como están hasta la siguiente acción: un `refresh()` (generar otra o un cambio válido de las opciones, 4.4) o copiar bien. Otro intento de copiar que también falla deja el mismo aviso. Decisión del titular, 2026-12-20: el mensaje no se alcanza a leer en 2 segundos.
- `reset_copy_state` se llama en cada `refresh()`.
- **`#copy_status`** lleva siempre `role="status"`: los lectores de pantalla lo anuncian en los dos casos. `show_copy_result` le cambia la clase. Con `visually_hidden` no se ve: es la que trae en `index.html` y la que tiene si se copió y tras `reset_copy_state`. Con `notice` se ve, con el mismo estilo que el aviso de las opciones (4.9): es la que tiene si no se pudo copiar. Los dos nombres están en las constantes `COPY_STATUS_HIDDEN_CLASS` y `COPY_STATUS_VISIBLE_CLASS`.
- **Dónde sale el aviso:** en `index.html`, `#copy_status` va justo después de `.result_actions` y antes de `#strength`. Por eso se ve debajo de los dos botones y encima de la barra de fortaleza. Mientras se ve, la tarjeta es más alta.
- El mensaje de la copia fallida dice qué pasó y qué hacer (`GUIA_PROYECTOS.md`, D.2, regla 5).
- Si `navigator.clipboard` no existe, el error cae en el mismo `catch` que un permiso negado.
- **Textos:** los que escribe el JavaScript están en `js/texts.js`, en el objeto `TEXTS`, congelado con `Object.freeze` (CLAUDE.md 2.5). `js/main.js` lo importa y no lleva ningún texto visible. Las palabras están solo en `js/texts.js`; aquí va qué es cada clave:

| Clave de `TEXTS` | Qué es | Dónde se usa |
|---|---|---|
| `strength_very_strong`, `strength_strong`, `strength_fair` y `strength_weak` | Los nombres de los cuatro niveles | `STRENGTH_LEVELS` |
| `strength_bits` | Función: recibe los bits y devuelve el texto que los muestra | `render_strength` |
| `copy_idle_label` | Texto del botón de copiar en reposo | `reset_copy_state` |
| `copy_done_label` y `copy_done_status` | Texto del botón y mensaje cuando se copió | `copy_password` |
| `copy_failed_label` y `copy_failed_status` | Texto del botón y mensaje cuando no se pudo | `copy_password` |
| `last_type_notice` | Aviso de la última casilla de tipo | `handle_type_change` |

- **Se quedan en `js/main.js`,** porque no son textos visibles: las clases de los iconos, los `id`, los alfabetos (`CHARACTER_SETS`) y `CONFUSING_CHARACTERS`.
- **«Copiar» está escrito dos veces:** en `index.html`, como texto inicial de `#copy_label`, y en `TEXTS.copy_idle_label`, con el que el JavaScript lo repone.
- Los textos fijos de la página (título, etiquetas, nota de privacidad y pie) están en `index.html`.

### 4.7 Animación 3D

Las reglas están en el plan, sección 3.5, y en CLAUDE.md 2.10. La carga de Three.js y su huella, en la sección 2. Todo está en `js/animations.js`.

| Regla | Dónde se cumple |
|---|---|
| La página funciona sin el 3D | `start_scene`: primero comprueba WebGL 2 y, si no hay, termina sin cargar nada. Tras cargar la librería lee el color de las partículas y, si llega vacío, termina sin armar la escena. La comprobación, `import("three")`, la lectura del color y `build_scene` van dentro de `try/catch`. `is_started` impide prepararla dos veces |
| Tope de 30 cuadros por segundo | `frame`: salta el cuadro si pasaron menos de `MIN_FRAME_MILLISECONDS` (1000 / 30) menos 2 ms |
| `pixelRatio` de 2 como máximo | `resize`: `MAX_PIXEL_RATIO` |
| Se ajusta a la ventana | `resize`, conectado al evento `resize`: tamaño del lienzo, proporción de la cámara y escala del campo |
| Pausa con la pestaña oculta | Evento `visibilitychange`: `stop_loop` o `start_loop` |
| Movimiento reducido | Consulta `(prefers-reduced-motion: reduce)`: el bucle no arranca, `render_once` dibuja una imagen quieta y `flash` no hace nada. Si la preferencia cambia con la página abierta, se aplica al momento |
| Pérdida del contexto gráfico | Eventos `webglcontextlost` y `webglcontextrestored` del lienzo: para y reanuda |

- **La escena:** un solo objeto `THREE.Points`, con mezcla aditiva y una textura de punto redondo que `make_dot_texture` dibuja en un lienzo de 64 × 64.
- **Partículas:** 70 si la ventana mide menos de 700 px de ancho al preparar la escena, y 140 si no. No se recalculan al cambiar el tamaño.
- **Campo:** las posiciones viven en un cubo de lado 2, que se estira hasta 1,15 veces la pantalla. En profundidad va de −9 a 9: `FIELD_DEPTH` vale 9 y es la distancia a cada lado del centro. Cámara con 60 grados de campo, a distancia 22.
- **Aspecto:** el color de `--color_accent`, opacidad 0,5 y tamaño 0,45.
- **El color se define una sola vez,** en `:root` de `css/styles.css` (4.9). `read_particle_color` lee la propiedad `--color_accent` del elemento raíz de la página con `getComputedStyle` y le quita los espacios de los lados. El nombre de la propiedad está en la constante `PARTICLE_COLOR_PROPERTY`. `start_scene` la llama después de cargar Three.js y pasa el texto a `build_scene`, que crea con él el color base y el material.
- **Se lee una vez,** al armar la escena. Si `--color_accent` cambia con la página abierta, las partículas no cambian.
- **Formato:** el texto llega tal como está escrito en el CSS. Three.js entiende `#rrggbb`, `rgb()`, `hsl()` y los nombres de color; con otro formato escribe un aviso en la consola. `styles.test.js` exige `#` y seis cifras hexadecimales (1.4).
- **Sin hoja de estilos,** la propiedad llega vacía y no hay fondo: `start_scene` termina sin armar la escena, con Three.js ya descargado. Decisión del titular, 2026-12-20. Comprobado en Chrome 159 con la hoja bloqueada (1.13).
- **Siguen escritos en el JavaScript,** porque no son el color de las partículas: el blanco hacia el que aclara el destello, el color de borrado del lienzo, que es transparente, y el blanco de la textura del punto.
- **Movimiento:** cada partícula sube a su velocidad y, al salir por arriba, entra por abajo. El grupo gira un poco de lado a lado.
- **Destello:** `flash_scene` pone el nivel en 1 y decae solo (`FLASH_DECAY_PER_SECOND`, 3,2). En su máximo suma 0,4 a la opacidad, multiplica el tamaño por 1,7 y la escala por 1,05, y aclara el color un 70 % hacia el blanco.
- **La primera contraseña no destella:** el primer `refresh()` corre antes de que la escena exista.
- **Dibujo:** fondo transparente, sin suavizado de bordes y con `powerPreference: "low-power"`.
- **`Math.random`** solo fija las posiciones y las velocidades de las partículas.
- **El lienzo** (`#scene_canvas`) lleva `aria-hidden="true"`. En el CSS es fijo, ocupa toda la ventana, va detrás de `.page` (`z-index` 0 y 1) y no recibe toques (`pointer-events: none`).
- **WebGL se comprueba antes de cargar Three.js** (E-005). `detect_webgl2` pide un contexto `webgl2` a un lienzo nuevo, que no está en la página, y lo suelta enseguida con la extensión `WEBGL_lose_context`: los navegadores limitan cuántos contextos puede tener una página. Si no lo obtiene, o si pedirlo lanza un error, devuelve falso.
- **Pide `webgl2`, no `webgl`:** Three.js 0.170.0 solo usa WebGL 2.
- **Sin WebGL 2,** `start_scene` termina antes de `import("three")`: no hay fondo, la librería no se descarga y Three.js no escribe nada en la consola. La página funciona igual.
- **`start_scene(canvas, options)`** acepta dos piezas opcionales: `is_webgl_available`, que sustituye a `detect_webgl2`, y `load_library`, que sustituye a `import("three")`. Solo las usan las pruebas (1.4). `main.js` no las pasa.
- **Límite:** si el equipo tiene WebGL 2 al comprobar y falla después, al crear la escena, Three.js escribe sus errores igual. El `try/catch` absorbe la excepción, no los mensajes (4.10).

### 4.8 Teclado y lectores de pantalla

- **Enlace de salto:** `.skip_link`, hacia `#main_content`. Está fuera de la pantalla y aparece al recibir el foco.
- **Orden de Tab:** el del HTML. Está en el plan, sección 6, fila «Teclado y foco visible».
- **Nombres:** `aria-label` en `#password_output` y en `#length_input`; `<label for>` en el deslizador; `<fieldset>` con `<legend>` para los tipos; cada casilla va dentro de su `<label>`.
- **Iconos:** todos llevan `aria-hidden="true"` y tienen texto al lado.
- **Avisos:** `#copy_status` y `#options_notice` llevan `role="status"`. `#copy_status` se anuncia siempre y solo se ve si la copia falló (4.6).
- **Foco y tamaños táctiles:** en 4.9.

### 4.9 Sistema de diseño

Decisión D-07 y plan, sección 3.5. Todo está en `css/styles.css`. Hay un solo tema, oscuro: no hay tema claro, ni `prefers-color-scheme`, ni la propiedad `color-scheme`.

Desde la fase 9 (H-4), todos los valores son propiedades de `:root`: las reglas solo escriben `var(--…)`, con las excepciones del final de esta sección. Lo vigila `styles.test.js` (1.4). Que los valores sigan siendo los mismos lo vigila `violeta_phase9.test.js` (1.4): quien cambie a propósito un color o una medida actualiza esa prueba en el mismo paso.

**Colores** (propiedades de `:root`):

| Propiedad | Valor | Uso |
|---|---|---|
| `--color_background` | `#0f1720` | Fondo de la página |
| `--color_background_glow` | `#14303a` | Mancha del degradado del fondo, arriba a la izquierda |
| `--color_card` | `#17212c` | Tarjeta |
| `--color_card_edge` | `#263443` | Borde de la tarjeta y líneas de separación |
| `--color_control_edge` | `#6a8094` | Borde de la contraseña, del campo de longitud y del botón secundario |
| `--color_field` | `#0f1720` | Fondo de la contraseña y del campo de longitud |
| `--color_text` | `#e8eef4` | Texto |
| `--color_text_muted` | `#9fb0c0` | Subtítulo, bits, ejemplos, nota de privacidad y pie |
| `--color_accent` | `#2dd4bf` | Botón principal, enlace de salto, iconos del título y de la nota, casillas y deslizador (`accent-color`), borde del botón secundario con el puntero encima, y partículas del fondo 3D, que lo leen desde el JavaScript (4.7) |
| `--color_accent_strong` | `#5eead4` | Botón principal con el puntero encima |
| `--color_on_accent` | `#04201c` | Texto sobre el acento |
| `--color_focus` | `#ffb020` | Contorno del foco |
| `--color_digit` | `#7dd3fc` | Números de la contraseña |
| `--color_symbol` | `#fbbf77` | Símbolos de la contraseña |
| `--color_notice` | `#fbbf77` | Aviso de las opciones y aviso de la copia fallida (los dos con la clase `.notice`): texto y borde izquierdo |
| `--color_notice_background` | `rgba(251, 191, 119, 0.1)` | Fondo de los dos avisos: el color del aviso al 10 %, escrito aparte |
| `--color_strength_empty` | `#2b3a4a` | Segmentos vacíos de la barra |
| `--color_strength_weak` | `#f87171` | Débil |
| `--color_strength_fair` | `#fbbf24` | Aceptable |
| `--color_strength_strong` | `#4ade80` | Fuerte |
| `--color_strength_very_strong` | `#2dd4bf` | Muy fuerte |

Hay un color más, dentro de `--shadow_card`: el negro al 35 % de la sombra de la tarjeta (`rgba(0, 0, 0, 0.35)`). Fuera de `:root` no hay ningún color escrito, salvo la palabra `transparent`.

Tres pares de propiedades tienen el mismo valor, porque son usos distintos: `--color_field` y `--color_background`, `--color_symbol` y `--color_notice`, y `--color_strength_very_strong` y `--color_accent`. Decisión del titular, 2026-12-20: se dejan así.

**Contrastes.** Calculados aparte el 2026-12-20 (Python, fuera del repositorio) con la fórmula de WCAG 2, sobre los valores de la tabla anterior. Cortados a dos decimales, sin redondear hacia arriba. No están medidos en el navegador.

| Primer color | Segundo color | Contraste | Mínimo |
|---|---|---|---|
| `--color_text` | `--color_card` | 13,92 | 4,5 |
| `--color_text` | `--color_field` | 15,43 | 4,5 |
| `--color_text_muted` | `--color_card` | 7,32 | 4,5 |
| `--color_digit` | `--color_field` | 10,82 | 4,5 |
| `--color_symbol` | `--color_field` | 11,01 | 4,5 |
| `--color_on_accent` | `--color_accent` | 9,18 | 4,5 |
| `--color_on_accent` | `--color_accent_strong` | 11,55 | 4,5 |
| `--color_accent` (iconos y «Muy fuerte») | `--color_card` | 8,74 | 4,5 |
| `--color_strength_weak` | `--color_card` | 5,88 | 4,5 |
| `--color_strength_fair` | `--color_card` | 9,74 | 4,5 |
| `--color_strength_strong` | `--color_card` | 9,33 | 4,5 |
| `--color_notice` (texto) | Fondo del aviso sobre la tarjeta (`#2e3134`) | 8,01 | 4,5 |
| `--color_control_edge` | `--color_card` | 3,97 | 3 |
| `--color_control_edge` | `--color_field` | 4,40 | 3 |
| `--color_focus` | `--color_card` | 8,89 | 3 |
| `--color_focus` | `--color_background` | 9,86 | 3 |
| `--color_focus` | `--color_background_glow` | 7,58 | 3 |
| `--color_strength_empty` | `--color_card` | 1,40 | Ninguno: a propósito |
| `--color_card_edge` | `--color_card` | 1,28 | Ninguno: decoración |

- El texto más bajo es «Débil», con 5,88. El borde de control más bajo, 3,97.
- Los segmentos vacíos de la barra son tenues a propósito: el nivel también está escrito (plan, sección 6).
- El contorno del foco va separado 2 px de su control: lo que tiene al lado es la tarjeta o el fondo de la página, no el control.
- **Sin calcular:** los puntos intermedios del degradado del fondo.

**Casillas y deslizador.** Los dibuja el navegador con `accent-color`, así que su contraste no sale del CSS: se midió. Medido el 2026-12-20 en Chrome 159 de escritorio, en Windows, leyendo los píxeles de una captura de pantalla, contra la tarjeta (`#17212c`). El detalle está en la sección 5 del [informe de la vuelta 1](./pruebas/2026-12-20-fase-7-violeta-vuelta-1.md).

| Control | Parte | Color medido | Contraste con la tarjeta |
|---|---|---|---|
| Casilla sin marcar | Borde | `#767676` | 3,58 |
| Casilla sin marcar | Relleno | `#ffffff` | 16,27 |
| Casilla marcada | Relleno | `#2dd4bf` | 8,74 |
| Deslizador | Parte llena del carril y botón | `#2dd4bf` | 8,74 |
| Deslizador | Línea que rodea el carril | `#858585` | 4,41 |
| Deslizador | Interior del carril sin llenar | `#3b3b3b` | 1,45 |

- La marca de la casilla (`#3b3b3b`) da 6,02 sobre su relleno.
- El interior sin llenar del carril da 1,45 contra la tarjeta. Al carril lo delimitan su línea (4,41) y la parte llena (8,74).
- **Sin medir:** estos controles en otros navegadores, que los dibujan de otra forma, y su aspecto con el foco o con el puntero encima.

**Tipografía.** Dos pilas de fuentes del sistema, sin ninguna fuente de texto descargada: `--font_ui` para la interfaz y `--font_code`, monoespaciada, para la contraseña y los ejemplos. La única tipografía que se descarga es la de los iconos, que carga la hoja de Font Awesome (2.5). Interlineado: `--line_height_text` (1,5) en `body` y en la contraseña, `--line_height_title` (1,25) en el título y `--line_height_legal` (1,4) en el pie.

| Elemento | Selector | Propiedad | Valor |
|---|---|---|---|
| Título | `.page_title` | `--font_size_title` | `clamp(1.15rem, 5.2vw, 1.7rem)` |
| Contraseña | `.password_output` | `--font_size_password` | `clamp(1.15rem, 5.4vw, 1.5rem)`, con `--letter_spacing_password` (`0.04em`) |
| Campo de longitud | `.length_input` | `--font_size_input` | `1rem`, para que iOS no amplíe la página al enfocarlo |
| Subtítulo, etiquetas y leyenda | `.page_subtitle`, `label`, `legend` | `--font_size_label` | `0.95rem` |
| Fortaleza y aviso | `.strength_text`, `.notice` | `--font_size_status` | `0.9rem` |
| Ejemplos y nota de privacidad | `.option_example`, `.privacy_note` | `--font_size_note` | `0.85rem` |
| Pie | `.copyright` | `--font_size_legal` | `0.8rem` |

Pesos: `--font_weight_semibold` (600) en botones, etiquetas, leyenda y aviso; `--font_weight_bold` (700) en el nombre del nivel; `--font_weight_regular` (400) en el texto de cada opción.

**Tamaños y forma:**

| Qué | Selector | Propiedad | Valor |
|---|---|---|---|
| Ancho máximo de la tarjeta | `.card` | `--size_card_max_width` | 480 px |
| Alto mínimo de los botones | `.button` | `--size_touch_target` | 48 px |
| Base de cada botón | `.button` | `--size_button_basis` | 130 px, como base de `flex` |
| Alto mínimo de cada opción | `.option` | `--size_touch_target`; `--size_touch_target_minimum` si la ventana mide 880 px de alto o menos | 48 px; 44 px |
| Casilla | `.option input` | `--size_checkbox` | 22 × 22 px, dentro de su etiqueta |
| Campo de longitud | `.length_input` | `--size_length_input_width` y `--size_touch_target_minimum` | 84 px de ancho y 44 px de alto mínimo |
| Deslizador | `.length_slider` | `--size_touch_target_minimum` | 44 px de alto mínimo (D-11) |
| Alto mínimo de la contraseña | `.password_output` | `--size_password_min_height` | `3.2em` |
| Segmentos de la barra | `.strength_bar span` | `--size_strength_segment_height` | 8 px de alto |
| Enlace de salto, fuera de la pantalla | `.skip_link` | `--offset_skip_link_hidden` | −100 px desde arriba |
| Radios | Varios | De `--radius_extra_small` a `--radius_extra_large` | 16 px en la tarjeta (`--radius_extra_large`); 12 px en la contraseña y los botones (`--radius_large`); 10 px en el campo de longitud y el enlace de salto (`--radius_medium`); 8 px en el aviso (`--radius_small`); 4 px en la barra (`--radius_extra_small`) |
| Bordes | Varios | `--border_width_thin`, `--border_width_control` y `--border_width_notice` | 1 px en la tarjeta y las líneas de separación; 1,5 px en la contraseña, el campo de longitud y los botones; 4 px en el borde izquierdo del aviso |
| Sombra | `.card` | `--shadow_card` | `0 20px 50px rgba(0, 0, 0, 0.35)` |
| Mancha del fondo | `body` | `--background_glow_position` y `--background_glow_reach` | Centro en `20% 10%`; se apaga al `45%` |
| Capas | `#scene_canvas`, `.page` y `.skip_link` | `--layer_scene`, `--layer_page` y `--layer_skip_link` | 0, 1 y 20 |

- **Foco:** una sola regla, con `:focus-visible`, para `.button`, `.length_input`, `.length_slider`, `.option input`, `.password_output` y `.skip_link`: un contorno de `--focus_outline_width` (3 px), continuo, de color `--color_focus`, separado `--focus_outline_offset` (2 px).
- **Adaptación al ancho:** no hay puntos de corte por ancho. La página se adapta con `clamp` en los dos tamaños de letra grandes, `flex-wrap` en `.result_actions` y el ancho máximo de la tarjeta.
- **Adaptación al alto:** una sola consulta, `(max-height: 880px)`, que reduce los espacios. El 880 va escrito en la consulta: es una de las excepciones de abajo.
- **Transiciones:** `--duration_hover` (0,2 s) en el color de los botones, `--duration_press` (0,1 s) en su escala al pulsar, que es `--scale_pressed` (0,98), y `--duration_strength` (0,25 s) en la barra. Con `(prefers-reduced-motion: reduce)` se quitan.
- **Espaciado:** una escala de once pasos, de `--space_2` (4 px) a `--space_12` (24 px), de 2 en 2 px: `--space_N` vale N veces 2 px. Todos los márgenes, rellenos y separaciones salen de ella. Los pasos son los valores que la página ya tenía. Decisión del titular, 2026-12-20: el nombre va por múltiplo de 2 px.
- **Iconos:** solo Font Awesome: `fa-lock`, `fa-copy`, `fa-check`, `fa-rotate` y `fa-shield-halved`.
- Las medidas hechas en el navegador (desplazamiento y alto táctil) están en el plan, sección 6, y en 1.4.

**Lo que sigue escrito en las reglas.** Son las excepciones al criterio de la fase 9, aprobadas por el titular el 2026-12-20 con la propuesta técnica. Están escritas también en `styles.test.js` (1.4):

| Excepción | Dónde | Por qué |
|---|---|---|
| `0` sin unidad | Reinicio de márgenes y rellenos, `inset` del lienzo y borde de `.types` | No es una medida de diseño |
| `100%`, `100vh` y `100dvh` | Lienzo, `.card`, `.length_slider`, `body` y `.page` | Es todo el contenedor o toda la ventana |
| `repeat(4, 1fr)` | `.strength_bar` | Son los cuatro segmentos del HTML |
| Los dos factores de `flex` (`1 1` y `0 0`) | `.button` y `.option input` | Son reparto, no medida. La base sí es una propiedad |
| `1px`, `1px` e `inset(50%)` | `.visually_hidden` | Es la técnica para ocultar un texto sin quitarlo a los lectores de pantalla |
| `(max-height: 880px)` | La consulta de medios | CSS no admite `var()` en la condición de una consulta de medios |
| Números dentro de los selectores | `nth-child(-n + 2)` y `data-level="1"`, entre otros | No son valores |
| Palabras clave | `transparent`, `solid`, `dashed`, `ease`, `inherit` y `none`, entre otras | No son valores sueltos |

- `--strength_color` se define en `.strength`, fuera de `:root`: su valor es solo un `var(--…)` y cambia con el nivel (4.3).
- Las palabras de tamaño (`large`, `thick` y las demás de 1.4) no entran en la excepción de las palabras clave: escriben una medida.
- `index.html` no lleva ningún atributo `style` ni ningún bloque `<style>`: todo el estilo está en `css/styles.css`.
- Las unidades `em` que van dentro de una propiedad (`3.2em` y `0.04em`) se resuelven donde se usan, con el tamaño de letra de ese elemento.

### 4.10 Lo que esta sección no comprueba

- **Es una lectura del código.** Nada de 4.1 a 4.8 se ejecutó para escribirla. Quien probó las fases 7, 8 y 9 contrastó con el código lo que cada una escribió aquí. Lo ejecutado está en 1.13. Desde la fase 10, `architecture.test.js` y `violeta_phase10.test.js` comparan con el producto una parte de lo que dice (1.4).
- **Los contrastes** de la tabla de 4.9 son un cálculo sobre los valores del CSS. Aparte, el 2026-12-20 se midieron en Chrome 159 los textos y los bordes de la página en dos estados, el inicial y el del aviso de las opciones, sin ningún fallo ([informe de la fase 7](./pruebas/2026-12-20-fase-7-violeta.md), secciones 1 y 6). En los demás estados no se midieron. El aviso de la copia fallida usa la misma clase sobre la misma tarjeta, así que le corresponde la fila del aviso de la tabla de 4.9. Se midió en Chrome 159 el 2026-12-20, junto con el estado de los dos avisos a la vez: 8,01, sin ningún fallo ([informe de la fase 8](./pruebas/2026-12-20-fase-8-violeta.md), sección 3, comprobación 12).
- **Las casillas y el deslizador** los dibuja el navegador. Su contraste se midió solo en Chrome 159 de escritorio, en Windows (4.9). En otros navegadores, con el foco y con el puntero encima no se midió.
- **Sin WebGL:** hasta la fase 8, Three.js escribía 3 errores en la consola. Es el error E-005 del [informe de la vuelta 1](./pruebas/2026-12-20-fase-7-violeta-vuelta-1.md), secciones 3 y 4, comprobado el 2026-12-20 en Chrome 159 con WebGL apagado por una opción del navegador. La fase 8 lo corrige: sin WebGL 2 no se carga Three.js (4.7). La suite no puede apagar WebGL, así que la consola limpia se comprobó aparte, al probar la fase, en Chrome 159: ningún mensaje y ninguna petición de Three.js, con WebGL apagado de dos formas, `--disable-3d-apis` y `--disable-gpu --disable-software-rasterizer` ([informe de la fase 8](./pruebas/2026-12-20-fase-8-violeta.md), sección 3, comprobaciones 1 y 2). En un equipo sin WebGL de verdad y en otros navegadores no se probó. Hacia adelante no lo vigila ninguna prueba de la suite (1.13); desde la fase 10 lo vigila un lanzador aparte, que no corre con la suite (1.14). Al probar la fase 10, ese lanzador dio código 0 con la página actual y código 1, con los 3 errores, con la página anterior a la fase 8 ([informe de la fase 10](./pruebas/2026-12-21-fase-10-violeta-2.md), apartado 3.1).
- **El aviso de la copia fallida:** en Chrome 159 de escritorio se comprobó que se ve, dónde queda, cuánto dura y que el árbol de accesibilidad lo da como `status` (1.13). No se probó con un lector de pantalla real ni en un celular. Que la contraseña quede seleccionada y que mantener pulsado sobre ella ofrezca copiar depende del navegador del celular.
- **Que la fase 9 no cambió el aspecto** se comprobó al probarla, en Chrome 159: con capturas de antes y de después, con el azar fijado y el fondo 3D apagado (plan, fase 9, criterio 2), y con los estilos calculados de los estados que las capturas no muestran (1.13). Hacia adelante, la suite vigila los valores que `violeta_phase9.test.js` tiene escritos (1.4), no los píxeles.
- **El color de las partículas en pantalla** se comprobó al probar la fase, en un solo cuadro: es igual antes y después, y sigue a `--color_accent` (1.13). La suite vigila qué color recibe la escena, no lo que se dibuja. El fondo en movimiento no se comparó fotograma a fotograma. Decisión del titular, 2026-12-20: no se hace.
- **Lectores de pantalla, otros navegadores y celulares:** siguen pendientes (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
