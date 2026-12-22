# Arquitectura — Lista de tareas (`to_do_list`)

Última actualización: 2026-12-22

Viene de las secciones «Cómo funciona por dentro» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-16). El stack y el modelo de una tarea están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-01 a D-03).

## 1. Cómo funciona por dentro

Toda la lógica que no toca la pantalla vive en `js/task_tools.js` como funciones puras, para probarla con valores conocidos. Las que dependen de "hoy" lo reciben como parámetro.

### 1.1 Fechas
- `today_key(date)`: `"AAAA-MM-DD"` de una fecha local. `add_days(key, days)`: suma días a una clave. `end_of_week(key)`: la clave del domingo de esa semana (la semana empieza en lunes, como en Colombia).
- `format_due_date(key, today_key)`: "hoy", "mañana", "ayer" o "mié 15 oct" (con ", 2027" si el año no es el de hoy). Los nombres de días y meses son listas propias.
- `group_of(task, today_key)`: `"overdue"` (fecha anterior a hoy), `"today"`, `"tomorrow"`, `"this_week"` (hasta el domingo de esta semana, sin incluir hoy ni mañana), `"later"` o `"no_date"`. Una tarea hecha no tiene grupo de fecha: va a `"done"`.

### 1.2 Orden y grupos
- `sort_tasks(tasks)`: prioridad (alta, normal, baja), luego fecha (sin fecha al final), luego `created_at`. Devuelve una lista nueva.
- `group_tasks(tasks, today_key)`: `{ overdue: [...], today: [...], tomorrow: [...], this_week: [...], later: [...], no_date: [...], done: [...] }`, cada grupo ya ordenado; `done` va por `done_at` descendente.
- `summarize(tasks, today_key)`: `{ pending, overdue, done }`.

### 1.3 Búsqueda
- `normalize_text(text)`: minúsculas y sin tildes ni diéresis (`"Canción"` → `"cancion"`), con `normalize("NFD")` y quitando las marcas.
- `matches(task, query)`: la consulta normalizada está en el título o la nota normalizados. Consulta vacía: todas coinciden.

### 1.4 Tareas
- `create_task(fields, now, id)`: recorta y valida; título obligatorio (1 a 200 caracteres), nota hasta 2.000, fecha `"AAAA-MM-DD"` válida o `null`, prioridad de las tres o `"normal"`. Devuelve `{ task }` o `{ error }`.
- `update_task(task, fields, now)`: lo mismo sobre una existente; marcar hecha pone `done_at`, desmarcar lo quita.
- `sanitize_task(value, now)`: recibe cualquier cosa (de `localStorage` o de un archivo) y devuelve una tarea válida o `null`: id de texto, título válido, nota recortada a su máximo, fecha válida o `null`, prioridad válida o `"normal"`, `done` booleano, `created_at` ISO o la hora actual (`now`), y `done_at` ISO si está hecha (si falta, la fecha de creación). Una lista guardada con tareas dañadas pierde solo las dañadas.

### 1.5 Respaldo
- `export_backup(tasks)`: el JSON `{ app: "to_do_list", version: 1, exported_at, tasks }` con sangría de 2 espacios.
- `parse_backup(text, now)`: `{ tasks }` o `{ error }` con el motivo ("no es un archivo JSON", "no es un respaldo de la lista de tareas", "es de otra versión", "no trae ninguna tarea válida"). Las tareas pasan por `sanitize_task`.
- `merge_tasks(current, imported)`: las importadas reemplazan a las que tienen el mismo id y se agregan las demás; devuelve `{ tasks, added, replaced }`.

Los valores de comprobación de estas funciones están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5. Desde la fase 4 del encargo 2 (2026-12-04) se prueban en `tests/` (sección 3).

## 2. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
to_do_list/
├── index.html             # Página de la herramienta
├── terms.html             # Condiciones del servicio (sección 4)
├── privacy.html           # Política de privacidad (sección 4)
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado actual y cómo retomar
├── CREDITS.md             # Librerías y recursos de terceros, con su licencia
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md # Este documento
│   └── pruebas/           # Un informe de prueba por fecha
├── tests/                 # Pruebas de la lógica (sección 3)
├── css/
│   └── styles.css         # Todos los estilos
├── js/
│   ├── main.js            # Pantalla: agregar, lista por grupos, edición, búsqueda, deshacer, respaldo, guardado
│   ├── task_tools.js      # Fechas, grupos, orden, búsqueda, validación, limpieza y respaldo. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `task_tools.js` es la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.

Nota de la migración: en el árbol original, el lugar de `CONTEXTO.md` y `docs/` lo ocupaba `PLAN.md`. Al migrar, el proyecto no tenía `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1) y `tests/`, en la fase 4 del encargo 2 (sección 3).

## 3. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 4 del encargo 2, D-17; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 y 3 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 3.1 Estructura de `tests/`

```
to_do_list/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── task_tools.test.js          # Fechas, grupos, orden, búsqueda, validación y respaldo de js/task_tools.js
├── page.test.js                # Lo que hace js/main.js: agregar, grupos, editar, borrar, buscar y respaldo
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
├── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
└── violeta_extra.test.js       # Semana con cambio de año y 29 de febrero, año en la fecha y claves de fecha válidas
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 3 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/task_tools.js` tal como está: son funciones puras que reciben «hoy» y la hora actual como parámetros.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (3.5), sin reorganizar el código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Ninguna prueba depende del día ni de la zona horaria en que se ejecuta: «hoy» se fija (3.6). El azar solo aparece en los identificadores de las tareas, y de ellos se comprueban reglas (texto no vacío y sin repetirse).
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

### 3.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 3.3 Lanzador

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

### 3.4 Qué se prueba y de dónde salen los valores

Los casos de `task_tools.js` son los valores de comprobación de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5, que desde esta fase se prueban en `tests/`.

`tests/task_tools.test.js` comprueba:

- **Grupos** con hoy miércoles 14 de octubre de 2026 y con hoy domingo 18 (la semana terminó y «Esta semana» queda vacío).
- **Fechas:** `format_due_date`, fin de semana, y sumar días al pasar de año y en febrero de un año bisiesto.
- **Orden, resumen y búsqueda** sin tildes ni mayúsculas.
- **Tareas:** `create_task`, `update_task` (marcar y desmarcar hecha) y `sanitize_task`.
- **Respaldo:** los cuatro errores de `parse_backup`, la fusión y la ida y vuelta.

`tests/page.test.js` comprueba, por la página y con «hoy» fijo:

- Los seis grupos y el resumen con hoy miércoles; con hoy domingo, «Esta semana» no aparece.
- Agregar, con los botones Hoy y Mañana (el 31 de diciembre de 2026, Mañana da `2027-01-01`).
- Marcar hecha con la transición y sin ella, editar, borrar y Deshacer, y Borrar hechas con su pregunta.
- Buscar, el filtro, y exportar (`tareas.json`) e importar.

`tests/storage_and_limits.test.js` comprueba, por la página:

- Abrir con tareas guardadas, con datos dañados y con las claves renombradas (`to_do_list_tasks` y `to_do_list_view`).
- Los topes, justo en el borde y uno más allá: título de 200 caracteres, nota de 2.000 y respaldo de 5 MB.

### 3.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 3.6 Sustituciones dentro del `iframe`

Además del portapapeles, el ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `Date` | Fija «hoy». Después la prueba lanza `visibilitychange`, que es el aviso con que la página vuelve a leer el día |
| `matchMedia` | Fija la preferencia de movimiento reducido, en los dos sentidos: con ella la tarea cambia de sitio al instante y sin ella espera la transición |
| `setTimeout` | Se anotan los temporizadores que pide la página, que siguen funcionando. Así se comprueba que Deshacer pide 6.000 ms y se lanza a mano, sin esperar |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee el JSON sin descargar nada |
| El campo de archivo | Se le pone un archivo con `DataTransfer` y se lanza `change` |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que la página sigue funcionando si no puede guardar |

- **El primer dibujo ocurre con el día real** y el fijo llega después: lo que solo pasa al cargar no se prueba con el día fijo.
- **Si se quita de la página el aviso `visibilitychange`,** estas pruebas fallan.
- La fecha fija se construye con números locales (año, mes, día y hora), para que valga en cualquier zona horaria.
- Chrome sin ventana hereda de Windows la preferencia de movimiento reducido: por eso se fija siempre, y no se deja la del equipo.

### 3.7 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **`task_tools.js`:** en `end_of_week`, `7 - weekday` por `6 - weekday`.
- **`main.js`:** `UNDO_MILLISECONDS` de 6000 a 5000.
- **La fecha fija:** sin sustituir `Date`, las pruebas de «hoy» fallan.
- **Los topes:** cada tope de 3.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

### 3.8 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 10 usos (6 en `animations.js` y 4 en `main.js`), que el análisis marcaba con 11 avisos (10 de `no-window` y 1 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis no marcaba nada más: no hay variables sin usar.
- No hay ninguna excepción de formato.

### 3.9 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 3.10 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 3 en `js/`.
- No son comentarios y no se traducen: los nombres de días y meses y los mensajes en español de `task_tools.js` y `main.js`. Tampoco se toca el rango de marcas (U+0300 a U+036F) de la expresión regular de `normalize_text`.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 3.9. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 3.8 siguen sin diferencias ni advertencias.

### 3.11 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 3.9.

### 3.12 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 3.4 y el control negativo de 3.7.
- **Lo que solo pasa al cargar con el día fijo,** y el repaso de «hoy» de cada minuto: se prueba el de `visibilitychange`, que hace lo mismo.
- **Otras zonas horarias.** Las pruebas pasan en siete: Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago (informe del 2026-12-04). Las demás no se han probado.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- La página real se deja manejar dentro de un `iframe` con el ejecutor y el lanzador sin modificar, y el lanzador da código 0 con todo en verde.
- La fecha fija: los seis grupos con hoy miércoles, «Esta semana» vacío con hoy domingo, y el botón Mañana el 31 de diciembre.
- Marcar hecha con movimiento reducido y sin él.
- El temporizador de 6.000 ms de Deshacer, anotado y lanzado a mano.
- Los tres primeros defectos de 3.7 hacen fallar al menos una prueba, uno cada vez.
- El paquete minificado es idéntico antes y después de formatear.
- Con `globalThis`, el análisis termina sin advertencias y el formato sin diferencias.

Comprobado al implementar (fase 4 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **La traducción de los comentarios: comprobaciones 1, 2, 3 y 5 de 3.10.** El paquete minificado es idéntico tras traducir, y `index.html` y `css/` sin comentarios también; no queda español en los comentarios; las líneas `//` vacías son las mismas; el formato y el análisis terminan sin diferencias ni avisos (informe del 2026-12-04, sección 1).
- **Los topes de 3.4 con su control negativo en el borde, en el código** (hecho después del cierre; informe del 2026-12-19, secciones 1 y 3). Los 3 topes se movieron en una unidad, hacia abajo y hacia arriba: título de 200 caracteres, nota de 2.000 y respaldo de 5 MB. De 22 alteraciones, 10 hacen caer la suite, con código 1: todas las del código, solo o junto con el HTML. Las otras 12 mueven solo el `maxlength` del HTML y no hacen caer nada: están en «Sigue sin comprobar».

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 3.4.** Están en `tests/task_tools.test.js`, `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasa: 112 de 112 (informe del 2026-12-04) y 120 de 120 tras la vuelta 1. Ningún informe compara la lista de 3.4 con las pruebas.
- **Exportar, importar y el fallo al guardar.** `tests/page.test.js` tiene las pruebas y la suite pasa, pero ningún informe las nombra.
- **La comprobación 4 de 3.10: que la traducción es fiel.** El informe menciona una lectura de los diffs, sin dar resultado sobre la fidelidad (informe del 2026-12-04, sección 1).

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con los CDN bloqueados desde Chrome, y pasan (informe del 2026-12-04, secciones 1 y 4). Es un pendiente del titular: ver el cierre de la fase 4 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).
- **El `maxlength` del HTML de título y nota.** Es la copia en `index.html` de los topes de 200 y de 2.000 caracteres, en los cuatro campos (título y nota, al agregar y al editar). Movido solo en una unidad, sin tocar el código, ninguna prueba cae: `PASS 120/120` en las 12 alteraciones (informe del 2026-12-19, sección 3 y hallazgo C-1). El informe propone una prueba que lea ese atributo y no la escribe.

## 4. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 4.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Lista de tareas», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 4.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 4.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 7,19 | 8,46 |

### 4.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 3.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 4.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión y las páginas usan los colores oscuros de la web: sin fondos, el papel podría salir con texto claro. Es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
