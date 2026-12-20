# Cierre de la fase 6 — Prueba estadística del azar (`password_generator`)

Fecha: 2026-12-20. Autora: Antonella. Informe de punto de control (plantilla 20.6 de `GUIA_PROYECTOS.md`). Al final, en el anexo, va el texto íntegro de la propuesta técnica aprobada, que hasta hoy solo estaba fuera del repositorio (decisión del titular a la duda 6 de Thiago: «Opción 2»).

## Punto de control — Fase 6, prueba estadística del azar (2026-12-20)

**Hecho:**
- La arquitectura de la prueba, escrita antes de implementar: la sección 3, nueva, y sus referencias en 1.1, 1.5, 1.7, 1.8, 1.9 y 1.13 (commit `6f911e9`, con el texto de Thiago). La sección 1.7 quedó al día en ese mismo commit.
- `tests/randomness.html`, `tests/randomness.js` y `tests/run_randomness.py`: la prueba, fuera de la suite, con 30 configuraciones y 60 pruebas de chi cuadrado (`279efd2`, de Damián), y su informe, `docs/pruebas/2026-12-19-fase-6-prueba-del-azar.md` (`44694fd`). `js/` no cambió.
- `tests/violeta_randomness.test.js`, con 6 pruebas dentro de la suite, y `tests/violeta_randomness_recount.py` y `tests/violeta_randomness_mutations.py`, que se ejecutan a mano (`d8f6c01`, de Violeta). Su informe es `docs/pruebas/2026-12-20-fase-6-violeta.md` (`a9fcba3` y `1e6e860`), con una nota de corrección al final (`01a2fee`).
- El cierre de la arquitectura: los tres archivos de Violeta, la nota sobre `--fail-fast` y lo comprobado en tres bloques (`ae5d530`, con el texto de Thiago).
- Una línea en `CLAUDE.md` 2.16: el pie de copyright no va en las páginas de `tests/` (`6467065`).
- En el plan, la limitación conocida de los bits de entropía (`f169396`).

**Comprobado** (informes de Damián y de Violeta, en Chrome 159):

| Criterio de la fase 6 | Resultado | Evidencia |
|---|---|---|
| 1. La prueba usa el código de producción tal como está | Cumple | Violeta, sección 4: `js/`, `index.html` y `css/` sin cambios desde `69b24de`; una prueba de la suite lo vigila |
| 2. Muestra, nivel y corrección fijados antes de la primera ejecución | Cumple | Violeta, sección 4: `6f911e9` (arquitectura) es anterior a `279efd2` (código) |
| 3. Control negativo | Cumple | Los cuatro defectos de 3.6 caen con código 1, dos veces: Damián, sección 3; Violeta, sección 4 |
| 4. Con el código real, la prueba pasa | Cumple | `PASS 60/60` en dos corridas con muestras distintas: Damián (código 0, cociente máximo 0,7397) y Violeta (cociente máximo 0,8593) |
| 5. Comando documentado y tiempo medido | Cumple | 1.681,7 s (Damián) y 1.736,5 s (Violeta), medidos por el lanzador |
| 6. `deno fmt` y `deno lint` limpios | Cumple | Damián, sección 3; Violeta, sección 4 |
| «Queda fuera» | Cumple | La prueba no está en `TEST_FILES`; `js/` no cambió; no se tocó ningún otro proyecto |

Lo comprobé yo después de escribir el cierre de la arquitectura: `python tests/run_tests.py` da `PASS 85/85` con código 0.

**No verificado:**
- Otros navegadores: solo Chrome 159 (decisión del titular: «No la hagas, solo Chrome»).
- La página de la prueba publicada en GitHub Pages: las corridas se hicieron con el servidor local.
- Quitar solo el muestreo por rechazo: queda como cálculo (decisión del titular: «No la hagas, déjalo como cálculo»). Lo vigila la suite.
- El sesgo mínimo que detecta la prueba: el rango de 3.7 es una aproximación, y solo se midió un punto, el 5 % (decisión del titular: «No la hagas, déjala como aproximación»).
- El código de salida de la corrida de Violeta: no se guardó.
- Que una corrida correcta falle por azar 1 vez de cada 100: no se midió.
- El detalle está en la sección 1.13 de `docs/03-arquitectura.md`.

**Hallazgos:** ninguno. Observaciones de Violeta, sin error: con `--fail-fast` el título cuenta solo las pruebas que corrieron (anotado en 3.1); el lanzador muestra `&lt;port&gt;` en un mensaje de error, porque así entrega Chrome el título; la arquitectura no nombraba sus archivos (resuelto en el cierre); y la página publicada arranca sola al abrirla (decidido por el titular).

**Los bots «Destructivo» no se ejecutan** (recomendación del informe del piloto; decisión del titular: «Opción 3, No hacerla»). No aplican a una página estática:
- Carga web y estrés buscan saturar un servidor, y esta página no tiene servidor propio. Cargar GitHub Pages a propósito sería abusar de un servicio ajeno.
- Límites ya está cubierto: los topes tienen pruebas y control negativo.
- Recuperación e interrupciones buscan datos que se corrompen o procesos que quedan a medias. La página solo guarda sus opciones en `localStorage`, y la suite ya prueba que siga funcionando si no puede guardar.

**Suposiciones (puedes cambiarlas):**
- La página de la prueba recibe por la URL `receiver` y `fail_fast`, además de `passwords`, y valida los tres. El lanzador tiene una opción interna, `extra_query`, que no se alcanza desde la línea de comandos (Damián, sección 5).
- El «barajado ingenuo» de Damián y de Violeta es una variante distinta de la que simuló Thiago, y cae con más margen (Damián, sección 5).

**Decisiones que conviene que confirmes:** ninguna nueva. Las de la fase están en el registro de cambios del plan.

**Pendiente de tu parte:**
- Ninguna prueba a mano nueva.
- La auditoría de solo lectura de los avisos de seguridad de Three.js 0.170.0 y Font Awesome 6.7.2, a cargo de Violeta tras el cierre (decisión del titular: «Sí, auditoría de Violeta tras el cierre»).
- Las lecciones de los informes de la fase, que te planteo aparte.

**Commits locales creados:** `69b24de`, `3dd225d`, `9d3f48e`, `397d5da`, `6f911e9`, `5d73505`, `c79f346`, `279efd2`, `44694fd`, `e5cc291`, `5e3c47c`, `d8f6c01`, `a9fcba3`, `1e6e860`, `c5646fc`, `6467065`, `d5b77df`, `042a057`, `f169396`, `ae5d530` y `01a2fee`, más los de este cierre — sin push.

**Siguiente paso propuesto:** cerrar la fase 6 con este informe (espero tu aprobación).

## Anexo: propuesta técnica aprobada (texto íntegro)

Aprobada por el titular el 2026-12-19 («Sí, apruébala»), con sus respuestas a las ocho dudas de la sección 6: seguir aunque la prueba no detecte la falta del muestreo por rechazo («Continuemos»); comparar las frecuencias con lo que predice el diseño («Que compare con lo que el diseño predice»); 300.000 contraseñas por configuración, un nivel de 0,01 con Bonferroni y el texto de la arquitectura antes de implementar («Opción 1» en las tres); guardar la propuesta también en este anexo («Opción 2»); añadir el comando a `CONTEXTO.md` al cerrar («Si, añadelo»); y publicar la página de la prueba como está («Opción 1»). Los encabezados bajan dos niveles para quedar dentro de este anexo; el texto no cambia.

### Informe de Thiago — propuesta técnica de la fase 6 (prueba estadística del azar)

#### 1. Estado

**Completo.** La propuesta está lista para presentarla al titular. No escribí en ningún documento ni hice commits; el repositorio sigue limpio.

Hay dos avisos que el titular debe leer antes de aprobar (2.2): cambian lo que la prueba puede prometer.

#### 2. Propuesta

##### 2.1 Resumen

- La prueba abre la página real en un `iframe`, pulsa «Generar otra» y lee la contraseña en pantalla. **No hace falta cambiar `js/`.**
- 300.000 contraseñas por configuración, 30 configuraciones: 9 millones de contraseñas y 264 millones de caracteres.
- 60 pruebas de chi cuadrado. Nivel de significación de 0,01 para el conjunto, con corrección de Bonferroni: 1/6000 por prueba.
- Comando: `python tests/run_randomness.py`. Tres archivos nuevos en `tests/`, ninguno en la suite.
- Tiempo estimado: unos 27 minutos por corrida. No es una medida de la corrida completa (2.7).
- Coste: 0. Sin librerías ni herramientas nuevas. Viabilidad (C.5): **VIABLE**, con los límites de 2.2.

##### 2.2 Dos avisos para el titular

**Aviso 1. La prueba no puede detectar que falte el rechazo.** El informe del piloto la recomendaba «para confirmar que el muestreo por rechazo no deja sesgo». Eso no es alcanzable.

- El generador pide números de 32 bits. Sin rechazo, con 81 caracteres, 49 de ellos saldrían una vez más de cada 53.024.287: un sesgo de 2 partes en 100 millones (calculado).
- Para verlo harían falta del orden de 10^19 caracteres. Con cualquier muestra posible, la prueba pasa igual con rechazo que sin él.
- El rechazo sigue vigilado por la prueba de la fuente dirigida de la suite (arquitectura 1.7).
- Lo que la prueba sí aporta: detecta un barajado defectuoso, que hoy solo vigila una prueba débil (el motivo de D-15), y sesgos gruesos de frecuencia, del 1 % al 6,5 % por carácter según la configuración.
- El criterio 3 del plan se cumple igual: admite «un barajado defectuoso o un muestreo sin rechazo». Propongo además un muestreo sin rechazo en su forma visible, sobre un byte (2.5).

**Aviso 2. Con varios tipos activos, los caracteres no salen con la misma frecuencia, y es por diseño.** El objetivo del plan dice «cada carácter del alfabeto sale con la misma frecuencia».

- El plan (3.4, paso 3) pone un carácter obligatorio de cada tipo. Los tipos con pocos caracteres salen más.
- Con las opciones iniciales (16, cuatro tipos, sin confusos), cada dígito sale un 44 % más que cada mayúscula: 0,273 frente a 0,190 veces por contraseña (calculado a partir del código leído).
- La prueba compara con lo que el diseño predice, no con una frecuencia plana. Con un solo tipo sí es plana.
- No propongo cambiar nada: es el diseño aprobado (D-04, D-06). Observación fuera de alcance: por esa misma regla, los bits que muestra la página son un tope, algo por encima de la entropía real.

##### 2.3 Decisiones, con alternativas

**Decisión 1. Cómo se generan las contraseñas con el código real**

| Criterio | A. Página en `iframe` | B. Extraer el texto de `main.js` | C. Deno con un DOM falso | D. Exportar la función |
|---|---|---|---|---|
| Código tal como está | Sí, y por lo que ve la persona | El texto sí; la página no | Sí, pero fuera del navegador | No |
| Cambia `js/` | No | No | No | Sí |
| Fragilidad | Baja: usa el ayudante de 1.5 | Alta: corta el archivo por marcas | Alta: unas 40 líneas de DOM inventado | Baja |
| Azar que se prueba | El de Chrome | El de Chrome | El de Deno | El de Chrome |
| Velocidad | 92 a 358 µs por contraseña (medido) | Mayor | Sin medir | Como mucho un 40 % menos (estimado) |
| Decisión aparte del titular | No | No | No | Sí (G.1.3) |

**Recomendación: A.** Motivo: cumple el criterio 1 al pie de la letra y reutiliza `page_driver.js` sin tocarlo (`with_page`, `press`, `text`).

- Consecuencia negativa: es lenta. Cada clic también guarda opciones, dibuja y avisa al fondo.
- La opción D no compensa. Medí en Chrome el coste de las llamadas a `crypto.getRandomValues` de una contraseña de 64 (128 llamadas): 255 µs, de los 345 que cuesta el clic entero. El freno está en cómo pide los números el producto, y eso es «cambiar cómo se generan», que queda fuera.
- **Por tanto, ninguna vía razonable exige cambiar `js/`.** No hay decisión G.1.3 que plantear.

**Decisión 2. Lanzador y salida del resultado**

| Criterio | A. Lanzador en Python con receptor local | B. Solo el título | C. Lanzador en Deno por el puerto de depuración | D. A mano en el navegador |
|---|---|---|---|---|
| Detalle de la misma corrida | Sí, completo | No: Chrome corta el título | Sí | Sí, copiando de la pantalla |
| Herramientas | Python, ya usado | Python | Deno con cuatro permisos | Ninguna |
| Código nuevo | Unas 100 líneas | Unas 60 | Unas 100 | 0 |
| Código de salida | Sí | Sí | Sí | No |
| Toca `run_tests.py` | No: lo importa | No | No | No |

**Recomendación: A.** `tests/run_randomness.py` importa las funciones de `run_tests.py`, que sigue idéntico byte a byte. No puede usarse el lanzador actual: tiene 60 segundos de tope y la URL fija.

- El veredicto va en el título, como en 1.2. El detalle lo envía la página con un `POST` a un receptor que el lanzador abre en `127.0.0.1`, en un puerto libre.
- Comprobado en un prototipo: llegaron 200.086 bytes con tildes intactas. Y el título no sirve para datos: de 21.000 caracteres, Chrome devolvió 4.731, con las comillas escapadas.
- Consecuencia negativa: un segundo lanzador que mantener, y un puerto local más mientras corre.

**Decisión 3. Tamaño de la muestra (igual en las 30 configuraciones)**

| Contraseñas por configuración | Total | Tiempo estimado | Sesgo detectable, del peor al mejor caso |
|---|---|---|---|
| 100.000 | 3 millones | 9 min | 11,2 % a 0,8 % |
| **300.000** | **9 millones** | **27 min** | **6,5 % a 0,5 %** |
| 500.000 | 15 millones | 45 min | 5,0 % a 0,4 % |
| 1.000.000 | 30 millones | 91 min | 3,5 % a 0,3 % |

- «Sesgo detectable»: desviación relativa de un solo carácter que la prueba detecta 99 de cada 100 veces (aproximación normal, calculada). El peor caso es un símbolo con los cuatro tipos y longitud 8; el mejor, dígitos solos con longitud 64.
- **Recomendación: 300.000.** Son 900.000 contraseñas por conjunto de caracteres, cerca del millón que recomendó el piloto.
- Motivo: los defectos reales son gruesos (un carácter que nunca sale, un barajado mal hecho, un módulo sobre un byte: del 33 % al 100 %). Entre 300.000 y un millón no hay ningún defecto realista que uno vea y el otro no. Y el sesgo fino (aviso 1) no lo ve ninguno.
- Con 300.000, la simulación de 2.5 detecta los defectos del control negativo con margen.
- Consecuencia negativa: un sesgo de un carácter por debajo del 6,5 % en el peor caso puede pasar.

**Decisión 4. Nivel de significación y corrección**

| Criterio | 0,05 | 0,01 | 0,001 |
|---|---|---|---|
| Falsa alarma por azar | 1 de cada 20 corridas | 1 de cada 100 | 1 de cada 1.000 |
| Por prueba (60) | 1/1.200 | 1/6.000 | 1/60.000 |
| Pérdida de potencia | — | Pequeña | Algo mayor |

- **Recomendación: 0,01 para el conjunto, con Bonferroni.** Un fallo va al titular como hallazgo: 1 de cada 20 serían demasiadas falsas alarmas.
- Bonferroni y no otra corrección porque vale aunque las pruebas dependan entre sí, y aquí comparten muestra. Para un veredicto global, Holm da el mismo resultado.
- Una sola cola, la superior: solo importa que el desajuste sea demasiado grande.
- El veredicto compara cada estadístico con un valor crítico fijo. No se calculan valores p: es menos código que validar.
- Reglas fijadas antes de ejecutar: la muestra no se amplía ni se recorta; una corrida que falla no se repite para ver si pasa; una corrida con otra muestra es un ensayo y no da `PASS`.

Decisiones menores, en una línea:

- Tres archivos sueltos en `tests/`, sin subcarpeta: `CLAUDE.md` 2.5 no permite subcarpetas nuevas.
- El nombre no acaba en `.test.js`, para que nadie los añada a `TEST_FILES`.
- La página no sustituye nada dentro del `iframe`: `crypto` real y `localStorage` real. Bloquear el guardado ahorraría un 13 % de tiempo y no compensa apartarse del código tal como está.
- La página se comprueba a sí misma antes de generar: tres vectores fijos con su estadístico calculado aparte. Si no coinciden, falla.
- No se guarda ninguna contraseña: solo conteos (D-03).

##### 2.4 Qué se mide exactamente

**Configuraciones (30):** 5 conjuntos por 2 valores de «evitar confusos» por 3 longitudes (8, 16 y 64). Primero los cuatro tipos juntos.

| Conjunto | Alfabeto con confusos | Sin confusos |
|---|---|---|
| Los cuatro | 87 | 81 |
| Mayúsculas | 26 | 24 |
| Minúsculas | 26 | 24 |
| Números | 10 | 8 |
| Símbolos | 25 | 25 |

Los símbolos no tienen ningún carácter confuso: sus dos configuraciones miden el mismo alfabeto por dos caminos del código.

**Reglas previas, sin estadística.** Cualquier incumplimiento es `FAIL` directo: el formulario muestra las opciones pedidas; cada contraseña mide lo pedido; todos sus caracteres son del alfabeto; hay al menos uno de cada tipo activo.

**F1. Frecuencia de cada carácter dentro de su tipo (30 pruebas).**
- Para cada tipo activo: esperado = caracteres de ese tipo observados, dividido por el tamaño del alfabeto del tipo.
- Estadístico: suma de (observado − esperado)² / esperado sobre todos los caracteres.
- Grados de libertad: tamaño del alfabeto menos número de tipos activos.
- Con un solo tipo es la prueba clásica de uniformidad sobre 300.000 × longitud caracteres.

**F2. Reparto entre tipos (6 pruebas, solo con los cuatro tipos).**
- Para cada tipo: observado = caracteres de ese tipo menos 300.000 (los obligatorios).
- Esperado = 300.000 × (longitud − 4) × tamaño del tipo / tamaño del alfabeto.
- 3 grados de libertad.

**P. Posición de cada tipo tras el barajado (24 pruebas, solo con los cuatro tipos).**
- Para cada tipo y cada posición, C = contraseñas con ese tipo en esa posición.
- Estadístico: suma sobre las posiciones de (C − media)², dividida por S.
- S = suma, sobre las contraseñas, de d × (longitud − d) / (longitud × (longitud − 1)), donde d es cuántos caracteres de ese tipo tiene la contraseña.
- Grados de libertad: longitud − 1.
- Es una prueba condicionada a la composición de cada contraseña: solo mira el orden. Un sesgo de frecuencia no la hace caer, y un barajado malo no hace caer F1 ni F2. Así el informe dice qué falló.

**Con un solo tipo no hay prueba de posición.** El carácter obligatorio sale del mismo alfabeto que el resto y no se distingue. Un barajado defectuoso ahí no cambia nada observable. La simulación lo confirma.

**Valores críticos (1/6000 por prueba), calculados aparte:**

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

La prueba pasa si los 60 estadísticos quedan en su valor crítico o por debajo.

##### 2.5 Control negativo

En una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, localizado por un trozo de texto único y con el diff revisado antes de ejecutar. Con la muestra oficial y `--fail-fast`.

| Defecto en `js/main.js` de la copia | Debe caer | Simulado: estadístico / crítico |
|---|---|---|
| Sin barajar | P | Unas 37.000 veces (longitud 8) |
| Barajado con error de uno: `random_index(index)` | P | 750 (8), 115 (16), 3 a 6 (64) |
| Barajado ingenuo: cada posición con cualquiera | P | 33 a 76 (8), 6 a 22 (16) |
| Muestreo sin rechazo sobre un byte: `Uint8Array`, módulo directo | F1 y F2 | 53 y 372 (8) |

- Los cocientes salen de una simulación mía, con una reimplementación independiente del algoritmo y semilla fija. No es el código del producto.
- El barajado ingenuo con longitud 64 queda en el límite (1,0 a 1,6): se da por detectado con 8 y con 16.
- Con el byte y solo números sin confusos (8 caracteres) no hay sesgo, porque 256 es múltiplo de 8: ahí no cae, y es correcto.
- **Control que no cae, y se declara:** quitar solo el rechazo, con 32 bits. Calculado, no ejecutado (aviso 1).
- Cada control tarda 1 o 2 minutos con `--fail-fast`: falla en la primera configuración (estimado).

##### 2.6 Comando y archivos

Desde la carpeta del proyecto:

```
python tests/run_randomness.py [--fail-fast] [--counts <archivo>] [ruta de chrome.exe]
```

| Archivo | Qué es |
|---|---|
| `tests/randomness.html` | La página de la prueba. No está en `TEST_FILES` |
| `tests/randomness.js` | Configuraciones, conteos, estadísticos, valores críticos y veredicto |
| `tests/run_randomness.py` | Lanzador: servidor, Chrome sin ventana, receptor, tiempo y código de salida |

- Códigos de salida: 0 pasa; 1 falla; 2 no pudo ejecutarse (tiempo agotado a los 90 minutos, sin Chrome, resultado no recibido) o fue un ensayo con otra muestra.
- La muestra oficial es una constante de `randomness.js`. `?passwords=n` sirve solo para ensayar la mecánica: el título dice `TRIAL`, nunca `PASS`.
- `--fail-fast` para en la primera configuración que falla. No cambia el veredicto: ya es `FAIL`.
- `--counts` guarda los conteos fuera del repositorio. Sirve para que Violeta recalcule los 60 estadísticos aparte, sin el código de la prueba.
- La salida da, por prueba: configuración, estadístico, grados de libertad, valor crítico y cociente.
- No cambian: `js/`, `index.html`, `css/`, `tests/index.html`, `run_tests.py`, `page_driver.js`, `dev_server.py`, `README.md`, `CREDITS.md` ni `CLAUDE.md`.

##### 2.7 Tiempo estimado y cómo se mide

**Estimación: unos 27 minutos** (1.630 segundos más 30 cargas de página).

- Sale de un prototipo en una copia, que solo midió tiempo: 20.000 clics por caso, una sola serie, Chrome 159 sin ventana, en este equipo.
- Medido, por contraseña: 92 µs (cuatro tipos, 8), 127 µs (16), 358 µs (64), 84 µs (números, 8) y 331 µs (mayúsculas, 64). El resto es extrapolado.
- Series cortas así varían alrededor de un 7 % (lección del 2026-12-03): tómese como 25 a 30 minutos.

**Cómo se mide en la corrida real:**
- El lanzador mide con `time.monotonic()` desde que arranca Chrome hasta el veredicto, y lo imprime en segundos.
- La página mide cada configuración con `performance.now()` y lo incluye en el resultado.
- El informe de `docs/pruebas/` anota los dos, con el equipo y la versión de Chrome. Esa es la cifra que vale (criterio 5).

##### 2.8 Criterios de aceptación y «Queda fuera»

| Criterio | Cómo se cumple |
|---|---|
| 1. Código de producción tal como está | Página real en `iframe`, sin sustituciones, `js/` intacto |
| 2. Muestra, significación y corrección fijadas antes | 2.3 y 2.4 de esta propuesta. El prototipo solo midió tiempo: no calculó ningún estadístico sobre el código real |
| 3. Control negativo | 2.5: tres barajados defectuosos y un muestreo sin rechazo |
| 4. Con el código real, pasa; si no, hallazgo | Código 0 o 1; sin repetir la corrida |
| 5. Comando documentado y tiempo medido | 2.6 y 2.7 |
| 6. `deno fmt` y `deno lint` | `randomness.js` y `randomness.html` entran en los comandos de 2.17; el `.py`, con `py_compile` |

| Queda fuera | Respetado |
|---|---|
| Meterla en la suite | Sí: no está en `TEST_FILES` ni toca `run_tests.py` |
| Cambiar cómo se generan | Sí |
| Otros proyectos | Sí: `run_tests.py` sigue idéntico al de `financial_calculator` |
| Cambiar `js/` | Sí: no hace falta |

Catálogo de bots de producto: leí «Cómo elegir». Ningún requisito aprobado de esta fase pide un bot de producto; no propongo ninguno.

##### 2.9 Texto para `docs/03-arquitectura.md`, línea a línea

Texto de diseño, válido antes de implementar. Los resultados y el tiempo medido van al informe, no aquí.

**Cambio 1. Línea 5, primera frase.**
- Actual: «Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, y la de integridad de los recursos por CDN, de la fase 5.»
- Propuesto: «Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, la de integridad de los recursos por CDN, de la fase 5, y la de la prueba estadística del azar, de la fase 6.»

**Cambio 2. Sección 1.1, árbol.** La última línea actual:

```
└── violeta_sri.test.js         # Fase 5 (D-14): ningún recurso externo fuera de los tres esperados, three importado por su nombre y las dos pruebas de la fase en la lista del ejecutor
```

pasa a ser estas cuatro (la primera solo cambia `└──` por `├──`):

```
├── violeta_sri.test.js         # Fase 5 (D-14): ningún recurso externo fuera de los tres esperados, three importado por su nombre y las dos pruebas de la fase en la lista del ejecutor
├── randomness.html             # Fase 6 (D-15): página de la prueba estadística del azar. Fuera de la suite (sección 3)
├── randomness.js               # Fase 6 (D-15): configuraciones, conteos, estadísticos, valores críticos y veredicto de esa prueba
└── run_randomness.py           # Fase 6 (D-15): lanzador de esa prueba, con su propio tope de tiempo
```

**Cambio 3. Sección 1.1, viñeta nueva** después de la que empieza «`test_runner.js` y `run_tests.py` son copias…»:

«- Los tres archivos de la prueba estadística (sección 3) no están en `TEST_FILES`: `python tests/run_tests.py` no los ejecuta. `run_randomness.py` importa funciones de `run_tests.py`, sin cambiarlo.»

**Cambio 4. Sección 1.5, viñeta nueva** al final de la lista:

«- **Lo usa también la prueba estadística** (sección 3), sin cambiarlo: `with_page`, `press` y `text`. Si el ayudante cambia esas tres piezas, hay que revisar `tests/randomness.js`, que la suite no ejecuta.»

**Cambio 5. Sección 1.7, última viñeta.**
- Actual: «- Las pruebas de reglas no demuestran que el azar sea uniforme.»
- Propuesto: «- Las pruebas de reglas no demuestran que el azar sea uniforme. Lo mide aparte la prueba estadística de la sección 3, que no forma parte de la suite (D-15).»

**Cambio 6. Sección 1.8, viñeta nueva** al final de la lista:

«- **La prueba estadística (D-15):** sus defectos y lo que debe caer están en 3.6. Se juzga con su propio lanzador, no con el de la suite.»

**Cambio 7. Sección 1.9, cuarta viñeta.**
- Actual: «- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.»
- Propuesto: «- `tests/run_tests.py` y `tests/run_randomness.py` quedan fuera de Deno, que no trata Python. Solo se comprueba que compilan, con `python -m py_compile tests/run_tests.py tests/run_randomness.py`.»

**Cambio 8. Sección 1.13, lista «No cubre».**
- Actual: «- **Que el azar sea uniforme.** Las reglas no lo demuestran (1.7).»
- Propuesto: «- **Que el azar sea uniforme.** Las reglas de la suite no lo demuestran (1.7). Lo mide aparte la prueba estadística, con los límites de 3.7.»

**Cambio 9. Sección nueva al final del documento.**

```markdown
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
- `--counts <archivo>` guarda los conteos en un archivo fuera del repositorio, para recalcular los estadísticos aparte.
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
```

#### 3. Verificado

Todo el 2026-12-19, en este equipo, con programas ya instalados (Python 3.14.7, Deno 2.9.8, Chrome 159.0.8154.108). Sin descargas. Scripts temporales fuera del repositorio.

- **Sin dependencias nuevas:** no hay versiones ni licencias que comprobar.
- **Leído:** `js/main.js` entero, `tests/page_driver.js`, `tests/run_tests.py`, `tests/index.html`, y las pruebas del barajado y del rechazo. En `random_generator`, su arquitectura (3.7) y su prueba estadística, que usa márgenes fijos y declara que no detecta la falta de rechazo.
- **Comprobado, velocidad:** los tiempos de 2.7, en una copia, por la página real en `iframe` con el ayudante sin tocar.
- **Comprobado, freno:** 128 llamadas a `crypto.getRandomValues` cuestan 255 µs en Chrome.
- **Comprobado, lanzador:** importar `run_tests.py` y reutilizar sus funciones funciona. El `POST` al receptor local llega entero. Chrome corta el título.
- **Comprobado, valores críticos:** dos métodos independientes coinciden en los 10. Los mismos métodos reproducen cuatro valores de tabla conocidos (3,8415; 23,2093; 59,7031; 124,3421).
- **Comprobado por simulación, calibración:** 1.500 repeticiones de 20.000 contraseñas por longitud con el algoritmo correcto. Las medias quedan en los grados de libertad, las varianzas cerca del doble y entre el 4,5 % y el 6,2 % supera el punto del 5 %. Los tres estadísticos se comportan como chi cuadrado.
- **Comprobado por simulación, defectos:** la tabla de 2.5, con 300.000 contraseñas.
- **Procesos:** cada lanzador de prueba detuvo su servidor y su Chrome y liberó los puertos. Al final, 0 procesos de Chrome.

#### 4. No verificado

- **La corrida completa.** No ejecuté las 300.000 × 30. Lo más largo fueron 200.000 clics seguidos, con 31 MB de memoria. Queda como primera tarea de la implementación un ensayo de mecánica con muestra pequeña (`TRIAL`).
- **Nueve millones de guardados seguidos en `localStorage`.** Hipótesis: sin problema. Si lo hubiera, la alternativa es bloquear el guardado dentro del `iframe`, y eso sería una decisión nueva.
- **El tiempo real.** Los 27 minutos son una extrapolación.
- **El control negativo sobre el código real alterado.** Lo simulé con mi reimplementación. Lo hace Violeta en una copia.
- **`deno fmt` y `deno lint`** sobre los archivos nuevos: no existen todavía.
- **La potencia** (2.3, decisión 3): aproximación normal, no simulada.
- **Otros navegadores.**

#### 5. Suposiciones

- Nombres de archivo: `randomness.html`, `randomness.js`, `run_randomness.py`.
- Tope del lanzador: 90 minutos, tres veces lo estimado.
- Opciones `--fail-fast` y `--counts`, y la palabra `TRIAL` para un ensayo.
- La página cede el control cada 5.000 clics para que el título muestre el avance.
- Sección nueva 3 en la arquitectura, además de poner al día 1.7, como hizo la fase 5 con su sección 2.
- El receptor acepta un solo envío, con tope de tamaño, y el lanzador no escribe nada en el repositorio.

#### 6. Dudas para Antonella

1. **Aviso 1, la falta de rechazo no se detecta.** Opciones: (a) seguir, con el límite escrito en la arquitectura, porque el barajado sí queda bien vigilado (recomendada); (b) no hacer la fase, si el titular solo la quería por el rechazo.
2. **Aviso 2, las frecuencias no son iguales con varios tipos.** Opciones: (a) la prueba compara con lo que el diseño predice (recomendada); (b) el titular quiere revisar el diseño de los obligatorios, que sería una decisión nueva y fuera de esta fase.
3. **Muestra.** Opciones: (a) 300.000 por configuración, unos 27 minutos (recomendada); (b) 500.000, unos 45; (c) 1.000.000, unos 91.
4. **Nivel de significación del conjunto.** Opciones: (a) 0,01 (recomendada); (b) 0,001; (c) 0,05.
5. **Cuándo se escribe el texto de la arquitectura.** Opciones: (a) antes de implementar, como en la fase 5 (recomendada, porque fija los parámetros en el repositorio antes de la primera corrida); (b) al cerrar.
6. **Dónde queda la propuesta aprobada.** El criterio 2 exige que conste fijada antes de ejecutar. Opciones: (a) con la opción 5a, la sección 3 de la arquitectura basta; (b) copiarla además al informe de cierre, como en la fase 5.
7. **El comando en `CONTEXTO.md`, sección 6.** Conviene añadir `python tests/run_randomness.py` al cerrar. Lo escribes tú: (a) añadirlo; (b) dejarlo solo en la arquitectura.
8. **Publicación.** `tests/randomness.html` se publicará en GitHub Pages, como `tests/index.html`. Quien la abra pondrá su pestaña a generar durante unos 27 minutos. No expone nada. Opciones: (a) aceptarlo (recomendada); (b) que solo arranque con un parámetro en la URL.

#### 7. Lecciones

- Antes de prometer una prueba estadística, calcula el tamaño del efecto que busca. Quitar el rechazo con números de 32 bits deja un sesgo de 2 partes en 100 millones: ningún chi cuadrado lo ve.
- Si el generador garantiza «al menos uno de cada tipo», las frecuencias no son planas. La prueba debe comparar con el diseño. Separar frecuencia y posición con pruebas condicionadas dice qué falló.
- El título de la pestaña no sirve para sacar datos de Chrome sin ventana: lo corta hacia los 4.000 caracteres y `/json/list` lo devuelve con las comillas escapadas. Un `POST` a un receptor local del lanzador funciona.
- Mide dónde se va el tiempo antes de proponer tocar el producto para acelerar una prueba: aquí el 74 % eran las llamadas al azar, no la página.
- `cp -r` sobre una carpeta que ya existe en el temporal copia dentro de ella. Usa un nombre de carpeta nuevo.

#### 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, en una sola lectura. Apliqué: 2 (puntos 6 y 7), A.3 (6, 11 y 12), C.1, C.2, C.3, C.5, F.2, G.1.3, G.4, H.1 (3 y 4), H.4, K.3, M.1, M.3, M.5 y la plantilla 20.2.
- `docs/06-lecciones.md`: 1 a 111 de 111.
- `catalogo/producto.md`: «Cómo elegir» (líneas 9 a 43) y los títulos y campos «Cubre» y «Aplica» de la sección 10 en adelante. No leí las fichas completas: ningún requisito pide un bot de producto.
- Del proyecto: `CLAUDE.md`, `CONTEXTO.md`, el plan, el registro de decisiones, la arquitectura y el informe del piloto, enteros.
- Sin choque entre las reglas del proyecto y la guía.

#### 9. Archivos y commits

- **En el proyecto: nada.** Ningún archivo escrito y ningún commit. `git status` sigue limpio.
- **Temporales conservados**, por si se quiere repetir un cálculo:
  - `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\f6_proto\critical_values.py`
  - `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\f6_proto\simulate.js`
  - `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\f6_proto\power.py`
- Borré la copia del proyecto y los lanzadores de prueba.
- **Un descuido mío:** mi primera copia cayó dentro de `scratchpad\proto\`, una carpeta que ya existía de un trabajo anterior. Borré la subcarpeta que creé. `proto\dev_server.py` quedó sobrescrito con el de la raíz del repositorio. El resto de esa carpeta no lo toqué.

— Thiago · Arquitectura y diseño
