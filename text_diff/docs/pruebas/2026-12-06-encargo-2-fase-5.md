# Informe de pruebas — Fase 5 del encargo 2 (tests/ y CREDITS.md)

Proyectos: json_formatter, code_formatter, text_diff, generator_barcodes_qr
Fecha: 2026-12-06 · Commits probados: 88043a9 a 0a311af (sobre 225ddb9) · Rama: main, árbol limpio al empezar y al terminar
Informes anteriores de esta fase: ninguno (no existe `docs/pruebas/` todavía en ningún proyecto)

Nota para Antonella: mis escrituras en el repositorio estaban bloqueadas, así que este informe no está guardado. Guárdalo tal cual en `<proyecto>/docs/pruebas/2026-12-06-fase-5-encargo-2.md` (los cuatro llevan el mismo texto). Ese archivo no existía, así que no sobrescribe nada.

## 1. Resumen

**Veredicto.** No encontré defectos de producto: todo lo que se entregó funciona y no se cambió el comportamiento. Sí encontré **6 huecos en las pruebas**, 2 de severidad Media. El criterio «alterar una regla clave, también en ±1, hace fallar al menos una prueba» **no se cumple del todo**: 8 de mis 165 alteraciones no hicieron caer ninguna prueba (H-01 a H-05). Recomiendo devolver H-01 y H-02 a Damián antes de cerrar la fase. H-06 (licencia de Thonky) lo decide el titular.

Estados: PASA, FALLA, BLOQUEADA, NO EJECUTADA.

**Suites oficiales** (`python tests/run_tests.py`, desde cada carpeta):

| Proyecto | Ejecutadas | Pasan | Fallan | Salida |
|---|---|---|---|---|
| json_formatter | 63 | 63 | 0 | `PASS 63/63`, código 0 |
| code_formatter | 111 | 111 | 0 | `PASS 111/111`, código 0 |
| text_diff | 82 | 82 | 0 | `PASS 82/82`, código 0 |
| generator_barcodes_qr | 166 | 166 | 0 | `PASS 166/166`, código 0 |
| **Total** | **422** | **422** | **0** | |

- Cada suite pasó 3 veces: la corrida oficial, la línea base de la copia temporal y una corrida con la red externa bloqueada. Los tiempos de las pruebas de text_diff cabieron cada vez.
- Los conteos coinciden con el número real de `test(` de cada archivo (63, 111, 82 y 166).
- Todos los archivos `*.test.js` están registrados en `tests/index.html`.

**Mis comprobaciones propias.** No escribí pruebas automáticas nuevas en el repositorio porque la escritura estaba bloqueada (BLOQUEADA, ver sección 4). Las comprobaciones se hicieron sobre copias en mi carpeta temporal:

| Comprobación | Resultado |
|---|---|
| Control negativo con 165 alteraciones del código en copias (160 previstas, 4 de `globalThis` y 1 extra de privacidad) | 156 hicieron caer una prueba y 9 no. De esas 9, una es equivalente y 8 son huecos reales (H-01 a H-05) |
| `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` | PASA en los 4 (código 0; Deno 2.9.8) |
| `python -m py_compile tests/run_tests.py` | PASA en los 4 |
| `run_tests.py` y `test_runner.js` iguales byte a byte a los de la fase 2 | PASA (mismo md5 que en 8 proyectos más; `page_driver.js` es propio de cada proyecto, como diseñado) |
| Paquete minificado idéntico entre el commit de `globalThis`, el de formato y el de comentarios, y HEAD | PASA en los 4 (15.235, 33.433, 24.049 y 38.466 bytes) |
| El mismo control con un cambio de constante | PASA: el paquete cambia |
| Diff de los commits de `globalThis` | PASA: solo toca los `window` y el `x` a `_x` del generador |
| Comentarios de `js/`, `css/` e `index.html` en inglés | PASA: lo que queda en español son nombres de la interfaz entre comillas |
| Líneas `//` vacías por archivo, antes y después | PASA: 2, 2, 2 y 2 en `animations.js` y los módulos de lógica, y 0 en `main.js` y `code_renderer.js` salvo el generador, donde son 2 (`animations.js`, `barcode_encoder.js`, `code_renderer.js` y `qr_encoder.js`) |
| CSS y HTML sin comentarios idénticos a antes de la fase | PASA en los 8 archivos |
| Control del lanzador: cero archivos de prueba | PASA: `FAIL 0/0`, código 1 |
| Control del lanzador: un archivo de prueba que no existe | PASA: código 1 |
| Control del lanzador: un archivo de prueba sin registrar en `tests/index.html` | Código 0 y `PASS 46/46` (ver H-07) |
| Tablas de bloques y de corrección del QR contra la fuente pública | PASA: las dos tablas de 4 niveles por 40 versiones coinciden con el código de Nayuki (MIT) |
| Privacidad del generador | PASA: guardar la clave del Wi-Fi, el número de WhatsApp, su mensaje o el nombre del contacto hace caer 2 pruebas |

- **Sin red externa.** Usé Chrome con `--host-resolver-rules` hacia `127.0.0.1` solamente. No toqué la red del sistema.
- **Consola de las 4 páginas.** Cargué las páginas en Chrome sin ventana, con y sin WebGL por software (SwiftShader). No hay errores de JavaScript.
  - Aparece un mensaje de rendimiento de SwiftShader, que es del controlador gráfico y no de la página.
  - El generador muestra un mensaje de nivel verbose, «Password field is not contained in a form». No es error ni advertencia, y la página ya era así antes de la fase.
  - Hay un `<canvas>` en cada página, así que el código con `globalThis` de `animations.js` se ejecuta sin fallos. El evento `resize` no lo provoqué.
- **Tiempos de text_diff.** Los medí fuera del navegador con el mismo código y los mismos casos, en Deno, mejor de 3. Son indicativos:
  - 3.000 contra 3.000 líneas distintas: 75 ms.
  - 12.000 líneas con 6.000 cambios: 152 ms.
  - 20.000 líneas con 200 cambios: 28 ms.
  - El límite es 1.000 ms, así que hay margen.

**Bloqueadas y no ejecutadas:** ver sección 4.

## 2. Estado de errores anteriores

No hay informe anterior de esta fase. No aplica.

## 3. Hallazgos

No reproduje ningún defecto de producto. Los hallazgos son huecos de las pruebas: reproduje cada uno aplicando la alteración en una copia fuera del repositorio y viendo que la suite sigue en verde. Los valores de H-01 a H-03 los confirmé además ejecutando el módulo en Deno.

### H-01 — json_formatter: «al ordenar se decodifica la clave» no vigila nada · Medio
- **Dónde:** `js/json_tools.js`, función `decode_key`; prueba «al ordenar se decodifica la clave: \u0061 va como a».
- **Pasos:** en una copia, cambia `return JSON.parse(raw_key);` por `return raw_key;` y ejecuta `python tests/run_tests.py`.
- **Esperado:** cae al menos una prueba.
- **Obtenido:** `PASS 63/63`.
- **Causa:** el dato de la prueba, `"\u0061"` contra `"b"`, sale bien también sin decodificar, porque la barra invertida (92) va antes que `b` (98).
- **Comprobado en Deno** con `{"b":1,"\u007a":2,"a":3}`:
  - código real: `{"a":3,"b":1,"\u007a":2}`;
  - alterado: `{"\u007a":2,"a":3,"b":1}`.
- **Prueba que falta:** una clave escapada cuya letra decodificada ordene distinto que su texto crudo, como `\u007a` entre `a` y `b`.

### H-02 — code_formatter: solo COUNT se prueba entre las funciones SQL · Medio
- **Dónde:** `js/formatters.js`, `SQL_FUNCTIONS = ["COUNT","SUM","AVG","MIN","MAX"]`.
- **Pasos:** en una copia, quita `"MIN"` del conjunto y ejecuta las pruebas.
- **Esperado:** cae una prueba.
- **Obtenido:** `PASS 111/111`.
- **Comprobado en Deno:** con `select min(a), max(b), sum(c), avg(d), count(e) from t` y la casilla de mayúsculas, el código real da `MIN(a)`. El alterado deja `min(a)`.
- **Causa:** la única prueba de funciones usa `count(*)`. SUM, AVG, MIN y MAX no aparecen en ninguna.

### H-03 — code_formatter: la línea en blanco antes de una arroba sin bloque que sigue a una regla no está vigilada · Bajo
- **Dónde:** `write_formatted_css`, rama `statement` (`if (last === "close") lines.push("")`).
- **Pasos:** quita esa línea en una copia y ejecuta las pruebas.
- **Esperado:** cae una prueba.
- **Obtenido:** `PASS 111/111`.
- **Comprobado en Deno:** con `a{b:c}@import url(x);d{e:f}`, el código real separa la arroba con una línea en blanco. El alterado la pega a la llave de cierre.
- **Causa:** la prueba existente solo cubre la arroba al principio (`@import "a.css";a{b:c}`).

### H-04 — generator_barcodes_qr: las tablas de los QR de las versiones 11 a 26 y 28 a 39 no se comprueban · Bajo
- **Dónde:** `ECC_CODEWORDS_PER_BLOCK` y `BLOCK_COUNTS` en `js/qr_encoder.js`.
- **Pasos:** en una copia, cambia ±1 una de estas entradas y ejecuta las pruebas:
  - versión 20, nivel Q, palabras de corrección;
  - versión 33, nivel M, palabras de corrección;
  - versión 14, nivel Q, número de bloques.
- **Esperado:** cae una prueba.
- **Obtenido:** `PASS 166/166` en los tres casos.
- **Causa:** el lector independiente solo trae las versiones 1 a 10, 27 y 40. Eso es lo que dice la arquitectura (sección 9.12 y comentario de `tests/qr_reader.js`) y lo que aprobó el plan, así que el criterio se cumple. Aun así, un error de ±1 en esas 28 versiones pasaría las pruebas.
- **El producto está bien:** comparé las dos tablas completas con las de Nayuki, y coinciden en las 160 posiciones de cada una.

### H-05 — json_formatter y code_formatter: el desplazamiento de la página en «Ir al error» no se ejecuta en ninguna prueba · Bajo
- **Dónde:** `go_to_offset` en `js/main.js`, rama `globalThis.scrollBy(...)`. Esta línea es una de las que cambió el commit de `globalThis`.
- **Pasos:** cambia `globalThis.scrollBy(` por `globalThis.scrollByX(` en una copia y ejecuta las pruebas.
- **Obtenido:** `PASS 63/63` en json_formatter y `PASS 111/111` en code_formatter.
- **Causa:** ninguna prueba tiene el error fuera de la vista.
- **Hipótesis:** en una página `globalThis` es `window`, así que el cambio no debería romper nada. No lo reproduje en un navegador con la ventana baja.

### H-06 — generator_barcodes_qr: la licencia de Thonky quedó sin verificar y parece no permitida · Medio (documental, lo decide el titular)
- **Dónde:** `CREDITS.md`, fila «Tutorial de códigos QR de Thonky».
- **Estado de la fila:** dice que la licencia no está verificada porque el 2026-12-06 hubo un error de DNS.
- **Lo que leí hoy** en la página oficial (https://www.thonky.com/qr-code-tutorial/, resumida por la herramienta de lectura, no verificada a mano): «Creative Commons Attribution-NonCommercial 4.0 International», con pie «© 2026 Thonky.com».
- **Conflicto con la guía:** CC BY-NC no está entre las licencias permitidas de C.2, que son MIT, Apache 2.0, BSD, CC0, CC-BY y OFL. F.5 pide verificar la licencia en la fuente antes de que el recurso entre.
- **Alcance real:** el proyecto solo cita cifras de ejemplo, como `HELLO WORLD` en 1-M. No copia texto ni código.
- **Decisión del titular:** aceptar la cita como referencia de datos, o quitarla y dejar solo la norma ISO/IEC 18004 y ZXing.
- **Para actualizar la fila:** la licencia que consta hoy es CC BY-NC 4.0. La fila de ZXing (Apache 2.0) está bien.

### H-07 — Observaciones del lanzador y la documentación · Informativo
- **Tiempo agotado en lugar de FAIL.** Si una prueba se queda esperando, el lanzador termina con código 2 («Tiempo agotado, último título RUNNING»), no con 1. Lo vi al bajar `MAX_BATCH_LINES` del generador a 199: se detecta, pero sin el nombre de la prueba que falla. La suite normal tarda unos 30 s y el tope por prueba es 30 s, que junto cabe mal en los 60 s del lanzador.
- **Archivo sin registrar.** Un archivo de prueba que no se añade a `TEST_FILES` no se ejecuta y nada avisa; con la lista recortada sale `PASS 46/46` y código 0. Ya está documentado como regla («comprueba que el total sube»), pero solo la vigila una persona.
- **Textos que se quedaron viejos.**
  - Las cuatro arquitecturas conservan «Falta comprobar al implementar…» en su sección de calidad (3.12, 9.12 y equivalentes).
  - La de generator_barcodes_qr (línea 118) dice que `CREDITS.md` «solo añade el tutorial de Thonky», pero ya añade también la fila de ZXing. Está previsto corregirla al cierre, con texto aprobado.
  - El desfase de D-16 de code_formatter, donde se cita «PLAN», también está anotado para el cierre.
- **Aún no existe `docs/pruebas/`.** CLAUDE.md 2.5 la exige en proyectos con `tests/`; este informe la crea al guardarse.

**Alteraciones que sobrevivieron y no son huecos:** «el escape `\u` salta 1+4 en vez de 2+4» en json_tools.js es un mutante equivalente. El último dígito hexadecimal se vuelve a leer como carácter normal y el resultado no cambia.

## 4. No cubierto

- **Pruebas propias nuevas (BLOQUEADA).** No las escribí porque la escritura estaba bloqueada para este encargo. Los huecos H-01 a H-05 quedan descritos para que Damián los cierre con pruebas nuevas.
- **Celular real y pruebas a mano del titular.** Siguen pendientes. Ya estaban listadas en el plan, sección 7 de cada proyecto, y en CONTEXTO.md.
- **Lector de pantalla.** Esta fase no cambió comportamiento. No lo probé.
- **3D y evento `resize`.** Las animaciones corrieron solo con WebGL por software, sin GPU real. No probé el redimensionado de la ventana ni el contenido visual del fondo.
- **Cambio de zona horaria y orden de ejecución de las pruebas.** No lo comprobé. Las pruebas no usan fecha ni azar: solo `Date.now()` para esperar y semilla fija en text_diff. Cada prueba abre la página de nuevo.
- **Almacenamiento bloqueado al cargar.** La propia arquitectura lo declara fuera de alcance.
- **Cobertura de código.** No se mide, como dice la arquitectura. La suplen la lista de qué se prueba y los controles negativos.
- **Red desconectada del sistema.** La simulé con Chrome y no toqué la red del equipo. Las suites pasan sin red externa.
- **Comparación del PNG módulo por módulo con una prueba mía.** La leí y la vi pasar. Mis controles no la alteraron, salvo las constantes del renderizador.
- **Lectura del QR con un celular.** Es del titular y queda fuera de la fase.

## 5. Pruebas recomendadas

> Recomiendo esta prueba: abrir cada una de las cuatro páginas en un celular real con `https` (por ejemplo, la web publicada) y repetir lo que `docs/01-plan-de-trabajo.md` lista en su sección 7. Puede tomar unos 20 minutos por proyecto (estimado, no medido). Sirve para el portapapeles, la descarga y el lector real de QR, que Chrome sin ventana no cubre.

> Recomiendo esta prueba: cargar las páginas en Chrome con GPU real y redimensionar la ventana con el 3D encendido. Puede tomar unos 10 minutos (estimado, no medido). Sirve para el código de `animations.js` que cambió de `window` a `globalThis`, que corrí solo con WebGL por software.

> Recomiendo esta prueba: una corrida con lector de pantalla (NVDA) sobre cada interfaz. Puede tomar una hora por proyecto (estimado, no medido). Sirve para el riesgo de accesibilidad que ninguna herramienta automática prueba.

**Pruebas para Damián (H-01 a H-05):**
- Una clave con escape cuyo orden decodificado difiera del crudo, como `\u007a` entre `a` y `b`.
- Una consulta con `min(...)`, `max(...)`, `sum(...)` y `avg(...)` en minúscula.
- `a{b:c}@import url(x);d{e:f}` con su línea en blanco.
- Para las tablas de QR de versiones 11 a 26 y 28 a 39: añadir al lector de pruebas esas filas de la fuente pública, o una comprobación contra las tablas completas, que ya verifiqué.
- Para H-05, un caso con la ventana más baja que el cuadro de texto, o aceptarlo como cubierto por lectura. Hay también una opción más barata: un contador de pruebas esperado que falle si el total baja.

## 6. Dudas para Antonella

1. **H-01 a H-05.** ¿Los devuelvo a Damián con las pruebas que faltan (opción recomendada para H-01 y H-02), o se aceptan por escrito como Bajo? Para H-04 y H-05 recomiendo aceptarlos.
2. **H-06.** ¿Se lo planteas al titular como decisión (aceptar la cita de Thonky con su licencia CC BY-NC 4.0 como referencia, o quitarla)? Recomiendo aceptar solo las cifras si él lo aprueba, y anotar la licencia hoy leída.
3. **H-07.** ¿Propones un guardián del total de pruebas, o dejamos la regla escrita? Recomiendo dejarla como está, porque la fase 5 no lo pidió.

## 7. Lecciones

- Una prueba que cita una regla en su nombre puede no vigilarla: «se decodifica la clave» pasaba sin decodificar porque el dato elegido ordenaba igual con y sin decodificar. Al escribir la prueba, elige un dato que cambie el resultado si la regla falta.
- En Windows, un script de Python con rutas que empiezan por `/tmp/...` crea esa carpeta en la raíz del disco (`C:\tmp`), fuera de la carpeta temporal del agente. Pasa a Python rutas de unidad completas (`C:/...`) o una ruta de la variable de entorno `TEMP`.
- Con Chrome sin ventana, `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` activa WebGL por software y permite revisar la consola de una página con 3D sin GPU. Un argumento con espacios, como `--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1`, debe ir entre comillas como un solo argumento.
- Un lanzador con un tope total de 60 s y pruebas con tope de 30 s convierte un fallo por espera en «tiempo agotado» y pierde el nombre de la prueba.

## 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, leída entera.
- `docs/06-lecciones.md`: líneas 1 a 67 de 67.
- Aplicado de la guía:
  - Sección 1: prioridades.
  - Sección 2: restricciones.
  - Módulo H: H.1 a H.7, con los estados `PASA`, `FALLA`, `BLOQUEADA`, `NO EJECUTADA`.
  - D.3: accesibilidad. F.2: documentos desactualizados. F.5: créditos. G.2 y G.3: idioma y análisis estático.
  - I.1: nada de secretos en las pruebas.
  - J.2 a J.4: solo `add` y `commit`.
  - M.3: separar lo comprobado, lo leído y la hipótesis.
  - M.5: procesos propios cerrados.
  - 18.2.1: web.
- No hubo choque entre las reglas del proyecto y la guía en este encargo.

## 9. Archivos y commits

- No escribí ningún archivo ni commit en el repositorio, porque la escritura estaba bloqueada. `git status` está limpio y la rama es `main`.
- Los 4 `tests/__pycache__/run_tests.cpython-314.pyc` los generó mi `py_compile`; los borré. Ya estaban ignorados por `.gitignore`.
- Detuve los 4 servidores de desarrollo que levanté (puertos 18700 a 18703) y comprobé que quedaron libres.
- Lo que sigue en mi carpeta temporal queda fuera del repositorio.
- **Pendiente de limpieza:** mi script de Python creó, por una ruta mal resuelta, carpetas vacías bajo `C:\tmp\claude\s\`. Borré los contenidos, pero no pude eliminar `C:\tmp` porque el control de seguridad bloqueó ese `rmdir`. Si ya no lo necesitas, bórralo a mano.

— Violeta · Testing y auditoría
