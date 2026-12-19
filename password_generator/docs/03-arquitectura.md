# Arquitectura — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-19

Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, y la de integridad de los recursos por CDN, de la fase 5. El resto de la arquitectura (estructura de archivos, generación, entropía y niveles) está pendiente: es la decisión abierta O-01 de [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md). Hasta entonces, eso está en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.2 a 3.4, y en la sección 5 de [CONTEXTO.md](../CONTEXTO.md).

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
└── sri.test.js                 # Fase 5 (D-14): huellas de Font Awesome y de Three.js, crossorigin y clave del importmap, leídas de index.html
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 3 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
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

Todo se prueba por la página. Las reglas son las de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), secciones 3.2 a 3.4.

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
- Las pruebas de reglas no demuestran que el azar sea uniforme.

### 1.8 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **El rechazo:** `>= max_valid` por `> max_valid`, y quitar el rechazo entero (dos defectos).
- **Los confusos:** quitar la `l` de `CONFUSING_CHARACTERS`.
- **Uno de cada tipo:** empezar la contraseña sin los caracteres obligatorios.
- **Los topes:** cada tope de 1.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.
- **El alto táctil (D-11):** el `min-height` de `.length_slider` a 32 px, a 43 px o quitado debe hacer caer `touch_targets.test.js`; un `min-width` de 600 px en el deslizador debe hacer caer la prueba de desplazamiento horizontal. Hecho el 2026-12-19: ver [docs/pruebas/2026-12-19-correccion-e-009.md](./pruebas/2026-12-19-correccion-e-009.md).
- **Las huellas (D-14):** alterar un carácter de cada huella o de la clave del `importmap`, quitar `integrity` del `<link>` o del `importmap`, quitar o cambiar `crossorigin`, o cambiar la URL de `three` sin cambiar la clave, debe hacer caer `sri.test.js`.

### 1.9 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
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

### 1.12 Orden de los commits de la fase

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
- **Que el azar sea uniforme.** Las reglas no lo demuestran (1.7).
- **El almacenamiento bloqueado al cargar.**
- **Otras zonas horarias.** Las pruebas pasan en siete: Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago (informe del 2026-12-04). Las demás no se han probado.
- **El bloqueo por huella.** La suite no usa internet, así que no ve si el navegador rechaza un archivo alterado. Se comprueba aparte, con red (2.3).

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

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 1.4.** Están en `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasó: 44 de 44 (informe del 2026-12-04) y 50 de 50 tras la vuelta 1. Ningún informe compara la lista de 1.4 con las pruebas.
- **El fallo al guardar.** `tests/storage_and_limits.test.js` tiene la prueba y la suite pasó (informe del 2026-12-04 y su vuelta 1), pero ningún informe la nombra.
- **La comprobación 4 de 1.11: que la traducción es fiel.** El informe menciona una lectura de los diffs, sin dar resultado sobre la fidelidad (informe del 2026-12-04, sección 1).

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con los CDN bloqueados desde Chrome, y pasan (informe del 2026-12-04). Es un pendiente del titular: ver el cierre de la fase 4 del encargo 2 en la sección 7 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

## 2. Integridad de los recursos por CDN (SRI)

Decisión D-14, fase 5. Solo este proyecto lleva huellas; `CLAUDE.md` 2.3 marca la excepción.

### 2.1 Dónde va cada huella

| Recurso | Dónde | Algoritmo |
|---|---|---|
| Font Awesome 6.7.2 | Atributos `integrity` y `crossorigin="anonymous"` del `<link>` | SHA-512, el que publica cdnjs |
| Three.js 0.170.0 | Clave `integrity` del `importmap`, con la URL completa de `three.module.js` | SHA-256, el que publica jsDelivr |

- La clave del `importmap` debe ser idéntica a la URL de `imports["three"]`. Si difiere en un carácter no hay error: el módulo carga sin comprobarse.
- `js/` no cambia. La huella se aplica al `import("three")` de `js/animations.js`.
- Las huellas, su fecha y su fuente están en `CREDITS.md`.

### 2.2 Si la huella no coincide

- **Font Awesome:** el navegador no aplica la hoja y faltan los iconos. Los botones conservan su texto.
- **Three.js:** el `import()` se rechaza y `start_scene` lo absorbe. No hay fondo 3D.
- En los dos casos la página genera y copia (CLAUDE.md 2.10), y el navegador escribe un error en la consola que no se puede silenciar.

### 2.3 Cómo se comprueba

- Siempre y sin red: `tests/sri.test.js` (1.4).
- Con red, al cambiar una huella o una versión: en una copia fuera del repositorio, con Chrome y la caché apagada, la página carga iconos y fondo sin errores, y un carácter cambiado en cada huella bloquea su recurso. Se confirma que el motivo es la huella: la petición responde y la consola nombra la integridad.

### 2.4 Al subir de versión

La huella nueva se calcula sobre el archivo de la URL nueva, se compara con la que publica el CDN y se cambia en el mismo paso en `index.html`, `tests/sri.test.js` y `CREDITS.md`.

### 2.5 Lo que no cubre

- Los navegadores con `importmap` pero sin su clave `integrity` (antes de Chrome 127, Firefox 138 y Safari 18): cargan Three.js sin comprobar.
- Las tipografías que carga la hoja de Font Awesome.
- La entrada `three/addons/`, que nadie usa.
- Un archivo ya alterado el día en que se fijó la huella.
- Firefox y Safari reales: pendiente del titular (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).
