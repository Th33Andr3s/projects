# Arquitectura — Calendario

Última actualización: 2026-12-22

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original: los comentarios de `js/dates.js` y `js/events.js` remiten a la sección 4.4 de este documento. La sección 9 es nueva (fase 4 del encargo 2).

## 4. Reglas de fechas

Toda la lógica de fechas vive en `js/dates.js` como funciones puras, y la de eventos (guardar, repetir, exportar) en `js/events.js`. Ninguna toca la pantalla, para poder probarlas con valores conocidos.

### 4.1 Cuadrícula del mes
- Con la semana en lunes, el primer día de la cuadrícula es el lunes anterior o igual al día 1 del mes; siempre se generan 42 días (seis semanas).
- La fecha es un texto `AAAA-MM-DD`. Sumar días, comparar y saber el día de la semana se hace con `Date` construido con año, mes y día por separado (hora local), nunca con `new Date("AAAA-MM-DD")`, que lo interpreta en UTC.
- "Hoy" se calcula con la fecha local del equipo al cargar y se vuelve a leer al volver a la pestaña (`visibilitychange`), por si la página quedó abierta de un día para otro.

### 4.2 Festivos de Colombia (Ley 51 de 1983)
- **Fijos:** 1 de enero (Año Nuevo), 1 de mayo (Día del Trabajo), 20 de julio (Independencia), 7 de agosto (Batalla de Boyacá), 8 de diciembre (Inmaculada Concepción), 25 de diciembre (Navidad).
- **Se pasan al lunes siguiente** si no caen en lunes: 6 de enero (Reyes Magos), 19 de marzo (San José), 29 de junio (San Pedro y San Pablo), 15 de agosto (Asunción de la Virgen), 12 de octubre (Día de la Raza), 1 de noviembre (Todos los Santos), 11 de noviembre (Independencia de Cartagena).
- **Según la Pascua** (domingo de Pascua calculado con el algoritmo de Meeus): Jueves Santo (Pascua − 3), Viernes Santo (Pascua − 2), Ascensión (Pascua + 43, ya en lunes), Corpus Christi (Pascua + 64, lunes) y Sagrado Corazón (Pascua + 71, lunes).
- Son 18 festivos al año. En los años en que el Sagrado Corazón cae el mismo lunes que San Pedro y San Pablo (20 de los 111 años entre 1990 y 2100, por ejemplo 2025 y 2030) quedan 17 días distintos y el día muestra los dos nombres juntos. La tabla está en un solo lugar por si cambia la ley.

### 4.3 Repeticiones
- Un evento con repetición aparece en su fecha original y en cada semana, mes o año siguiente. Cada mes: el mismo día del mes; si el mes no tiene ese día (31), ese mes no aparece. Cada año: la misma fecha; un 29 de febrero solo aparece en años bisiestos.
- Para dibujar un mes o la lista de próximos se piden las apariciones de cada evento dentro de un rango de fechas; no se guardan copias.

### 4.4 Valores de comprobación
Desde la fase 4 del encargo 2 (2026-12-04), estos casos se prueban en `tests/` (sección 9). La fase 2 original corrió una prueba automática con ellos, calculados aparte, que no está en el repositorio:
- Octubre de 2026 empieza en jueves: la cuadrícula arranca el lunes 28 de septiembre y termina el domingo 8 de noviembre (42 días).
- Festivos de 2026 (Pascua el 5 de abril): 1 y 12 de enero, 23 de marzo, 2 y 3 de abril, 1 y 18 de mayo, 8, 15 y 29 de junio, 20 de julio, 7 y 17 de agosto, 12 de octubre, 2 y 16 de noviembre, 8 y 25 de diciembre. Dieciocho en total.
- Pascua de otros años: 20 de abril de 2025, 28 de marzo de 2027.
- Un evento mensual el 31 de enero aparece el 31 de marzo y no aparece en febrero ni en abril. Uno anual el 29 de febrero de 2024 aparece en 2028 y no en 2026. Uno semanal el lunes 5 de octubre de 2026 aparece el 12, el 19 y el 26.

## 6. Diseño visual y animación

- Fondo oscuro neutro con un acento azul para la pestaña activa, el día de hoy, el botón principal y el contorno del día elegido. Buen contraste en todo (WCAG AA, 4,5 a 1 en textos; 3 a 1 en puntos, bordes y foco). El contorno de foco es ámbar, para no confundirse con el azul del acento.
- Tarjeta central de hasta 560 px de ancho en celular y tableta. **A partir de 900 px de ancho**, la tarjeta crece hasta 960 px y la vista Mes pone la cuadrícula a la izquierda y el detalle del día a la derecha, para que el calendario entero quepa sin desplazarse en un portátil.
- Celdas de la cuadrícula de al menos 44 px de alto en celular, para tocarlas con el dedo. Los seis colores de evento se eligen para distinguirse entre sí sobre el fondo oscuro y para que ninguno se confunda con el del festivo ni con el acento.
- **Animación 3D (Three.js):** hojas finas y translúcidas azules, con una franja arriba y una cuadrícula de días, como páginas sueltas de un calendario, que flotan y giran despacio detrás de la tarjeta (9 en pantallas pequeñas y 20 en las grandes) y hacen un leve destello cuando se guarda o se borra un evento o se importa un respaldo. No destellan al cancelar, al cambiar de mes o de pestaña, ni si el guardado falla por errores en el formulario. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las calculadoras.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

## 8. Estructura de archivos del proyecto

```
calendar/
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
│   ├── main.js              # Pantalla: pestañas, cuadrícula, detalle, diálogo, lista, respaldo
│   ├── dates.js             # Cuadrícula del mes, festivos de Colombia y formato de fechas
│   ├── events.js            # Guardar y cargar eventos, repeticiones, exportar e importar
│   └── animations.js        # Hojas 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` y no tenía `assets/`. Se actualizó en la migración del 2026-12-04 (D-14): `CONTEXTO.md` y `docs/` sustituyen a `PLAN.md`, y `assets/icons/favicon.ico` existe desde la «Actualización posterior: favicon y copyright» que el propio `PLAN.md` registró (`01-plan-de-trabajo.md`, sección 6).

El `PLAN.md` decía: «`dates.js` y `events.js` son archivos de lógica importados desde `main.js`, como permite CLAUDE.md 2.5. Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie.» La segunda frase quedó superada al agregar el favicon.

## 9. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 4 del encargo 2, D-15; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 y 3 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 9.1 Estructura de `tests/`

```
calendar/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── dates.test.js               # Reglas de fechas, festivos y formato de js/dates.js
├── events.test.js              # Eventos, repeticiones, guardado y respaldo de js/events.js
├── page.test.js                # Lo que hace js/main.js: mes, detalle, diálogo, Próximos y respaldo
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
├── storage_and_limits.test.js  # Lo guardado en localStorage y los topes, por la página
└── violeta_holidays.test.js    # Festivos de 1900, 2018, 2024, 2028, 2029 y 2200, con la Pascua del 1 de abril (E-003)
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 3 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/dates.js` y `../js/events.js` tal como están. `events.js` lee y escribe `localStorage`: sus pruebas usan el de la página de pruebas, y guardan y reponen lo que había.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (9.5), sin reorganizar el código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Ninguna prueba depende del día ni de la zona horaria en que se ejecuta: «hoy» se fija (9.6). El azar solo aparece en los identificadores de los eventos, y de ellos se comprueban reglas (texto no vacío, de 64 caracteres como máximo y sin repetirse).
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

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

Los casos de fechas son los de la sección 4.4, que desde esta fase se prueban en `tests/`.

`tests/dates.test.js` comprueba:

- **Cuadrícula:** octubre de 2026 va del lunes 28 de septiembre al domingo 8 de noviembre, 42 días.
- **Festivos:** los 18 de 2026, la Pascua de 2025 (20 de abril) y de 2027 (28 de marzo), y 2025 como año con dos festivos el mismo día (17 días distintos y los dos nombres juntos, sección 4.2).
- **Cuentas con fechas:** sumar días al pasar de año y en febrero de un año bisiesto, días entre dos fechas, cambiar de mes desde un día 31, y `parse_iso` con una fecha que no existe (30 de febrero).
- **Formato:** «Lunes 12 de octubre de 2026», «Octubre de 2026», «Hoy» y «Mañana», «Todo el día», «3:30 p. m.» y «8:00 a. m. – 9:30 a. m.».
- **`today_iso`:** con `Date` sustituido en la página de pruebas y repuesto al terminar.

**H-cal-1.** La constante `NBSP` de `js/dates.js` guarda un espacio normal y no uno duro. La prueba del formato de hora compara con el espacio que hay hoy y lleva un comentario que cita H-cal-1 (decisión del titular, 2026-12-04). La corrección queda para una fase futura; cuando llegue, cambia también esa prueba.

`tests/events.test.js` comprueba:

- **Repeticiones** de 4.4: mensual del día 31, anual del 29 de febrero y semanal; y el orden dentro de un día.
- **Validación** de lo escrito en el diálogo y **limpieza** de lo guardado o importado (`sanitize_event`).
- **Guardado:** ida y vuelta, JSON dañado (se puede volver a guardar) y lectura bloqueada (no se puede).
- **Respaldo:** archivo que no es un respaldo, de otra versión, con eventos que no sirven y con identificadores repetidos; y la fusión con lo que ya hay.

`tests/page.test.js` comprueba, por la página y con hoy miércoles 14 de octubre de 2026:

- Hoy, mes anterior y siguiente, elegir un día y el detalle con su festivo.
- El diálogo: agregar, editar y borrar con su confirmación, y los avisos de validación.
- Próximos: «Hoy», «Mañana», repeticiones y festivos en 90 días.
- Exportar (`calendario.json`) e importar con su resumen.

`tests/storage_and_limits.test.js` comprueba, por la página:

- Abrir con eventos guardados, con datos dañados y con la clave renombrada; la pestaña recordada (`calendar_view`); y el aviso cuando el navegador no deja guardar.
- Los topes, justo en el borde y uno más allá: título de 80 caracteres, notas de 500, años de 1900 a 2200, 5.000 eventos, 3 puntos por día y respaldo de 5 MB.

### 9.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con lo guardado que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 9.6 Sustituciones dentro del `iframe`

Además del portapapeles, el ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página. El código de la página busca cada una por su nombre en el momento de usarla, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `Date` | Fija «hoy». Después la prueba lanza `visibilitychange`, que es el aviso con que la página vuelve a leer el día, y pulsa **Hoy** |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee el JSON sin descargar nada |
| El campo de archivo | Se le pone un archivo con `DataTransfer` y se lanza `change` |
| `Storage.prototype.setItem` | Lanza un error, para comprobar el aviso de que no se puede guardar |

- **El primer dibujo ocurre con el día real** y el fijo llega después. Por eso la prueba pulsa **Hoy** tras fijar la fecha, y lo que solo pasa al cargar no se prueba con el día fijo.
- **Si se quita de la página el aviso `visibilitychange`,** estas pruebas fallan.
- La fecha fija se construye con números locales (año, mes, día y hora), para que valga en cualquier zona horaria.
- La lectura bloqueada al cargar no se puede sustituir a tiempo por la página: se prueba en `events.test.js`.

### 9.7 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **`dates.js`:** en `describe_day`, `distance === 1` por `distance === 2`.
- **`events.js`:** la clave `calendar_events` por otra.
- **La fecha fija:** sin sustituir `Date`, las pruebas de «hoy» fallan.
- **Los topes:** cada tope de 9.4 se mueve en una unidad y debe caer la prueba de su borde.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

### 9.8 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 6 usos, todos en `animations.js`, que el análisis marcaba con 7 avisos (6 de `no-window` y 1 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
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
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 4 en `js/`.
- No son comentarios y no se traducen: los nombres de días, meses y festivos de `dates.js`, y los mensajes en español de `events.js` y `main.js`. Tampoco se toca la constante `NBSP` de `dates.js` (H-cal-1, 9.4). Las referencias a «docs/03-arquitectura.md, sección 4.4» se conservan.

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
- **Lo que solo pasa al cargar con el día fijo,** y el aviso de almacenamiento bloqueado al cargar por la página (se prueba en el módulo).
- **Otras zonas horarias.** Las pruebas pasan en siete: Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago (informe del 2026-12-04). Las demás no se han probado.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- La página real se deja manejar dentro de un `iframe` con el ejecutor y el lanzador sin modificar, y el lanzador da código 0 con todo en verde.
- La fecha fija: mes, día elegido, «Hoy» y «Mañana» en Próximos, y la fecha del diálogo.
- Agregar un evento por el diálogo.
- Exportar sin descargar nada e importar con un archivo puesto desde la prueba.
- El aviso cuando falla el guardado.
- Los tres primeros defectos de 9.7 hacen fallar al menos una prueba, uno cada vez.
- El paquete minificado es idéntico antes y después de formatear.
- Con `globalThis`, el análisis termina sin advertencias y el formato sin diferencias.

Comprobado al implementar (fase 4 del encargo 2, cerrada el 2026-12-06). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **La traducción de los comentarios, en cuatro de las cinco comprobaciones de 9.10** (informe del 2026-12-04): el paquete minificado idéntico, con su control negativo, y el `index.html` y el `css/` iguales sin comentarios; ningún comentario en español; las mismas líneas `//` vacías; y el formato y el análisis sin diferencias ni avisos.
- **El control negativo de cada tope de 9.4** (hecho después del cierre; informe del 2026-12-19, secciones 1 y 3). Los 7 topes se movieron en una unidad, hacia abajo y hacia arriba: título de 80, notas de 500, año mínimo 1900, año máximo 2200, 5.000 eventos, 3 puntos por día y respaldo de 5 MB. Fueron 28 alteraciones y las 28 hacen caer la suite, con código 1. El informe nombra la prueba que cae en cada una.

Sin mención propia en los informes. No se da por comprobado:

- **Las pruebas completas de 9.4.** Están en `tests/dates.test.js`, `tests/events.test.js`, `tests/page.test.js` y `tests/storage_and_limits.test.js`, y la suite pasa: 175 de 175 (informe del 2026-12-04) y 187 de 187 con las de `tests/violeta_holidays.test.js` (vuelta 1). Ningún informe compara la lista de 9.4 con las pruebas.
- **Sustituir `Date` para `today_iso`, y la lectura bloqueada.** Las dos pruebas están en `tests/dates.test.js` y `tests/events.test.js` y la suite pasa. Ningún informe las nombra.
- **La fidelidad de la traducción** (comprobación 4 de 9.10). El informe del 2026-12-04 dice que leyó los diffs y no da un resultado sobre la fidelidad.

Sigue sin comprobar:

- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con los CDN bloqueados desde Chrome, y pasan (informe del 2026-12-04). Es un pendiente del titular: ver el cierre de la fase 4 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

## 10. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 10.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Calendario», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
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
