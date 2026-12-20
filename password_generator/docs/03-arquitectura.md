# Arquitectura — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-20

Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, la de integridad de los recursos por CDN, de la fase 5, y la de la prueba estadística del azar, de la fase 6. El resto de la arquitectura (estructura de archivos, generación, entropía y niveles) está pendiente: es la decisión abierta O-01 de [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md). Hasta entonces, eso está en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.2 a 3.4, y en la sección 5 de [CONTEXTO.md](../CONTEXTO.md).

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
├── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
├── violeta_extra.test.js       # Redondeo de la entropía (E-002), longitud con decimales, opciones mal guardadas y texto copiado
├── violeta_catalog.test.js     # Piloto del catálogo de bots: entropía y nivel en todas las combinaciones, recorrido al azar con semilla fija, barajado, casos extremos (E-010, E-011), duración de «Copiada» y sin desplazamiento horizontal (D-11)
├── touch_targets.test.js       # Regresión de E-009 (D-11): alto mínimo del deslizador de longitud
├── sri.test.js                 # Fase 5 (D-14): huellas de Font Awesome y de Three.js, crossorigin y clave del importmap, leídas de index.html
├── violeta_sri.test.js         # Fase 5 (D-14): ningún recurso externo fuera de los tres esperados, three importado por su nombre y las dos pruebas de la fase en la lista del ejecutor
├── randomness.html             # Fase 6 (D-15): página de la prueba estadística del azar. Fuera de la suite (sección 3)
├── randomness.js               # Fase 6 (D-15): configuraciones, conteos, estadísticos, valores críticos y veredicto de esa prueba
├── run_randomness.py           # Fase 6 (D-15): lanzador de esa prueba, con su propio tope de tiempo
├── violeta_randomness.test.js  # Fase 6 (D-15): dentro de la suite. Vigila que la prueba estadística sigue fuera de la suite, que sus parámetros son los aprobados en el código y en este documento, que usa la página real, que el receptor es solo este equipo y que un ensayo nunca da PASS
├── violeta_randomness_recount.py    # Fase 6 (D-15): recalcula aparte los valores críticos y los estadísticos de un archivo de conteos. Se ejecuta a mano
└── violeta_randomness_mutations.py  # Fase 6 (D-15): control negativo de la prueba estadística, en copias fuera del repositorio. Se ejecuta a mano
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 3 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- `randomness.html`, `randomness.js` y `run_randomness.py`, los tres archivos de la prueba estadística (sección 3), no están en `TEST_FILES`: `python tests/run_tests.py` no los ejecuta. `run_randomness.py` importa funciones de `run_tests.py`, sin cambiarlo.
- `violeta_randomness.test.js` sí está en `TEST_FILES`: corre con la suite, sin red y sin ejecutar la prueba larga (1.4). Los dos programas de Python de Violeta no corren con ningún lanzador: se ejecutan a mano y solo usan la biblioteca estándar de Python (1.8 y 3.1).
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

Todo se prueba por la página, salvo las dos pruebas de la fase 5 y `violeta_randomness.test.js`, de la fase 6, que leen los archivos como texto. Las reglas son las de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.2 a 3.4, y las de la sección 2 de este documento.

`tests/page.test.js` comprueba:

- **Reglas de generación** con el azar real (1.7): longitud, solo caracteres de los tipos activos, ningún carácter confuso si se pidió, y al menos uno de cada tipo activo.
- **El rechazo,** con una fuente dirigida (1.7).
- **Entropía y niveles,** con la tabla de abajo.
- **Opciones:** la última casilla de tipo no se deja quitar y se avisa; el deslizante y el campo de longitud van juntos; una longitud fuera de rango se corrige al salir del campo.
- **Copiar:** se copia la contraseña exacta, y si el navegador no deja, queda seleccionada y se avisa.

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
- **Three.js se importa por su nombre.** `js/animations.js` usa `import("three")`, y ni él ni `js/main.js` escriben una URL de red. Así la clave del `importmap` es la que se aplica.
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

### 1.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- **Medidas:** el ayudante da el ancho y el alto en pantalla de un elemento (`getBoundingClientRect`) y cambia el tamaño del texto con el `font-size` de la raíz, en porcentaje. `with_page` recibe el ancho del `iframe` como tercer parámetro; si no se indica, son 900 px. El alto es siempre de 700 px. Así se mide un mismo control a varios anchos y con el texto al 100 % y al 200 %. Cambiar el `font-size` de la raíz escala lo que el CSS mide en `rem`; no es el zoom del navegador.
- **Acceso directo al `iframe`:** dos pruebas de `violeta_catalog.test.js` lo buscan por su título (`page under test`) para leer los errores de la página y el ancho del documento. Si el ayudante cambia ese título, hay que cambiarlas.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.
- **Lo usa también la prueba estadística** (sección 3), sin cambiarlo: `with_page`, `press` y `text`. Si el ayudante cambia esas tres piezas, hay que revisar `tests/randomness.js`, que la suite no ejecuta.

### 1.6 Sustituciones dentro del `iframe`

Además del portapapeles, el ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `crypto.getRandomValues` | Entrega una lista de valores dada por la prueba: escrita a mano en la prueba del rechazo y generada con semilla fija en el recorrido al azar de `violeta_catalog.test.js` (1.7) |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- La lectura bloqueada al cargar no se puede sustituir a tiempo, y `main.js` no se puede importar: ese caso no se prueba (1.13).

### 1.7 Azar

Decisión del titular (2026-12-04): con el azar del sistema, las pruebas comprueban reglas y no resultados fijos, más una fuente dirigida que vigila el rechazo.

- **Reglas con el azar real.** Lo que debe cumplirse salga lo que salga, sobre 200 contraseñas por configuración. No pueden fallar por azar. Si una falla, el mensaje incluye la contraseña que la rompió, porque con el azar real no hay semilla que imprimir. Esa contraseña no se usa en ningún sitio.
- **El rechazo.** Las reglas no ven si falta. Se vigila sustituyendo `crypto.getRandomValues` dentro del `iframe` por una lista de valores escrita en la prueba, con valores del sobrante: el generador debe descartarlos y pedir otro. Con solo minúsculas (26 caracteres), el sobrante empieza en 4.294.967.274, porque 2^32 = 26 × 165.191.049 + 22.
- **Esa prueba conoce cuántos números pide el generador por contraseña.** Si se cambia el algoritmo a propósito, hay que cambiar la prueba.
- **Recorrido con semilla fija** (`violeta_catalog.test.js`, piloto del 2026-12-19). Las acciones se eligen con un generador de semilla fija, escrita en la prueba. La página recibe sus números de una lista generada con otra semilla, así que el recorrido y sus contraseñas son los mismos en cada corrida. Tras cada acción se comprueban reglas, no una contraseña esperada. Si falla, el mensaje da la semilla y las últimas acciones.
- Las pruebas de reglas no demuestran que el azar sea uniforme. Lo mide aparte la prueba estadística de la sección 3, que no forma parte de la suite (D-15).

### 1.8 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito (o la página y la lista de pruebas, en las dos líneas de D-14; o la propia prueba y este documento, en las de D-15) sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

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

### 1.9 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- Los cuatro archivos de Python de `tests/` quedan fuera de Deno, que no trata Python. Solo se comprueba que compilan, con `python -m py_compile tests/run_tests.py tests/run_randomness.py tests/violeta_randomness_recount.py tests/violeta_randomness_mutations.py`.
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
- No son comentarios y no se traducen: los nombres de los niveles de fortaleza y los mensajes en español de `main.js`.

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
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 1.4 y el control negativo de 1.8.
- **Que el azar sea uniforme.** Las reglas de la suite no lo demuestran (1.7). Lo mide aparte la prueba estadística, con los límites de 3.7.
- **El almacenamiento bloqueado al cargar.**
- **Otras zonas horarias.** Las pruebas pasan en siete: Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago (informe del 2026-12-04). Las demás no se han probado.
- **El bloqueo por huella.** La suite no usa internet, así que no ve si el navegador rechaza un archivo alterado. Se comprueba aparte, con red (2.3).
- **Que `violeta_sri.test.js` y `violeta_randomness.test.js` sigan en `TEST_FILES`.** Un archivo fuera de la lista no corre y nada lo avisa, salvo que el total de pruebas baja.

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
