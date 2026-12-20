# Informe de pruebas: fase 6, prueba estadística del azar (D-15)

Fecha: 2026-12-20. Autora: Violeta. Probé lo que entregó Damián (commits `279efd2` y `44694fd`) contra los criterios de aceptación de la fase 6 del plan, con la propuesta técnica aprobada y la sección 3 de [../03-arquitectura.md](../03-arquitectura.md), escrita antes de implementar (commit `6f911e9`).

Marco: **comprobado** = lo ejecuté y vi el resultado; **leído** = lo deduje del código; **hipótesis** = sin comprobar. Equipo: Windows 11, Chrome 159.0.8154.108 sin ventana, Python 3.14.7, Deno 2.9.8 (los de la propuesta; nada nuevo instalado ni descargado).

## 1. Resumen

**Veredicto: la fase 6 cumple sus seis criterios de aceptación. No encontré errores.** Dejo cuatro observaciones de severidad Bajo o Informativo (sección 3).

| Qué | Ejecutadas | Pasan | Fallan | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Corrida oficial propia (300.000 contraseñas por configuración, 30 configuraciones, 60 pruebas de chi cuadrado) | 1 corrida (60 pruebas) | 60 | 0 | 0 | 0 |
| Recálculo independiente de los 60 estadísticos con fracciones exactas (mi corrida y la de Damián) | 2 | 2 | 0 | 0 | 0 |
| Valores críticos recalculados con dos métodos | 10 | 10 | 0 | 0 | 0 |
| Suite del proyecto (`python tests/run_tests.py`): 79 de antes y 6 mías nuevas | 85 | 85 | 0 | 0 | 0 |
| Formato, análisis y compilación (`deno fmt`, `deno lint`, `py_compile`) | 3 | 3 | 0 | 0 | 0 |
| Argumentos mal escritos y Chrome ausente en el lanzador | 4 | 4 | 0 | 0 | 0 |
| Control negativo en copias (defectos que deben caer, y la propia prueba alterada) | 43 | 43 | 0 | 0 | 0 |
| Sin ejecutar | | | | | 4 (sección 5) |

«Pasan» en el control negativo significa que cada caso terminó como se esperaba: los defectos cayeron y las alteraciones que no debían caer, no cayeron.

**Corrida oficial propia (criterios 4 y 5), comprobada:**
- Título `PASS 60/60`, **1.736,5 s (28 min 56 s)** del lanzador, desde que arranca Chrome hasta el veredicto; 1.735,5 s medidos por la página. Damián midió 1.681,7 s; la estimación era de unos 27 minutos.
- Por configuración, en la página: 24,1 a 26,2 s con longitud 8, unos 35 a 38 s con 16 y unos 104 a 108 s con 64 (las seis primeras).
- El cociente estadístico / crítico más alto fue 0,8593 (`four_types/avoid/64`, F1: 111,36 contra 129,60). Las 60 pruebas quedaron bajo su crítico.
- No capturé el código de salida de esa corrida (la lancé como proceso aparte sin guardarlo). Por el código del lanzador, `PASS` da 0 (leído). Las otras corridas de esta prueba sí muestran su código (sección 4).
- Mientras corría solo ejecuté comandos ligeros (dos scripts de segundos). No repetí la corrida oficial.
- La corrida nueva no tiene semilla: usa una muestra distinta de la de Damián, como dice 3.7.

## 2. Estado de errores anteriores

No hay: es la primera vuelta de la fase y no hay informe mío anterior sobre ella. Sobre los informes de fases anteriores (E-009 a E-011) no cambió nada: `js/`, `index.html` y `css/` son idénticos a antes de la fase (`git diff 69b24de HEAD` vacío).

## 3. Errores y observaciones

Sin errores Críticos, Altos ni Medios. Todo lo que sigue está reproducido.

### O-1 — Bajo — Con `--fail-fast` el título cuenta solo las pruebas que corrieron
- **Dónde:** `tests/randomness.js`, función `judge`.
- **Pasos:** `python tests/run_randomness.py --fail-fast` sobre una copia con el barajado roto (caso `no_shuffle` de mi control negativo).
- **Esperado:** (leído de la arquitectura 3.2) 60 pruebas. **Obtenido:** `FAIL 2/6: four_types/avoid/8 P:uppercase; …`: pasan 2 de las 6 que corrió antes de parar.
- **Efecto:** ninguno en el veredicto ni en el código de salida (1). Puede confundir al leerlo. `--fail-fast` es solo para el control negativo. Se anota como observación.

### O-2 — Informativo — El título con `<` sale escapado en la salida del lanzador
- **Pasos:** corrida con un `receiver` que no es de este equipo (caso `receiver_external`).
- **Obtenido:** `ERROR receiver must be http://127.0.0.1:&lt;port&gt;/` en lugar de `<port>`. Es la forma en que Chrome entrega el título por su puerto de depuración. Solo afecta al texto de un mensaje de error.

### O-3 — Informativo — Documentos que Antonella debe poner al día al cerrar
Leído, no es un error de Damián:
- La arquitectura 1.1 (árbol de `tests/`) y 1.8 no nombran mis tres archivos nuevos (sección 10).
- El conteo de la suite es hoy 85, no 79 (sube porque registré `violeta_randomness.test.js` en `TEST_FILES`, como en la fase 5). Las cifras «PASS 79/79» de los informes de Damián quedan como histórico.
- `CONTEXTO.md` sección 6 (el comando de la prueba) y la fila de la fase 6 del plan (hoy «Propuesta técnica y arquitectura aprobadas») están pendientes del cierre, como aprobó el titular.

### O-4 — Informativo — La página de la prueba arranca sola al abrirla
Decidido por el titular («Opción 1»): `tests/randomness.html` publicada pondrá a generar 28 minutos la pestaña de quien la abra. Sin receptor, solo muestra el detalle en pantalla. No lo probé publicado (sección 5).

## 4. Comprobado, criterio por criterio

**Criterio 1. Usa el código de producción tal como está. PASA.**
- Comprobado: `git diff 69b24de HEAD` de `js/`, `index.html`, `css/`, `tests/run_tests.py`, `tests/page_driver.js` y `dev_server.py` está vacío; `tests/run_tests.py` es idéntico byte a byte al de `financial_calculator` (`cmp`).
- Leído: `randomness.js` abre la página real con `with_page` y pulsa `regenerate_button`; no usa `feed_random_values`, `block_storage` ni `defineProperty`. Una prueba mía lo vigila (`violeta_randomness.test.js`, 4.ª prueba) y cae si alguien lo añade.

**Criterio 2. Muestra, nivel y corrección fijados antes de la primera ejecución. PASA.**
- Comprobado: el commit de la arquitectura (`6f911e9`, con 300.000, 0,01 y Bonferroni 1/6000 en 3.2) es anterior al de la implementación (`279efd2`). Mi prueba compara código y documento con valores escritos en la prueba: muestra 300.000, longitudes 8, 16 y 64, los diez valores críticos, el texto de 3.2 y el comando de 3.1.

**Criterio 3. Control negativo. PASA.** En copias fuera del repositorio, con la muestra oficial y `--fail-fast`, un defecto cada vez, con el diff de la copia impreso y revisado (cada texto aparece una sola vez, o la edición se rechaza). Los cuatro defectos de la arquitectura 3.6 cayeron con código 1 (de la primera configuración, `four_types/avoid/8`):

| Defecto en `js/main.js` de la copia | Código | Cayó (estadístico / crítico) |
|---|---|---|
| Sin barajar (`index > 0` por `index > characters.length`) | 1 | P de los cuatro tipos (el título los nombra); mayúsculas, minúsculas y números: 37.241, 37.240 y 52.587 veces su crítico |
| Barajado con error de uno (`random_index(index)`) | 1 | P de los cuatro tipos; mayúsculas, minúsculas y números: 748, 769 y 1.074 veces |
| Barajado ingenuo (`random_index(characters.length)`) | 1 | P de los cuatro tipos; mayúsculas, minúsculas y números: 3.438, 548 y 429 veces |
| Muestreo sin rechazo sobre un byte (`Uint8Array`) | 1 | F1: 52,0 veces; F2: 370,4 veces. P no cae |

Defectos que añadí (todos código 1):

| Defecto | Cayó |
|---|---|
| Saltar el último intercambio del barajado (`index > 1`) | P de mayúsculas y minúsculas: 1.548 y 1.562 veces |
| Una letra duplicada en el alfabeto (`"aab…"`) | F1: 187 veces; F2: 20,8 |
| Un símbolo que nunca sale (se quita `?`) | F1: 213 veces; F2: 22,2 |
| Sesgo de 5 % entre dos caracteres (`B` cede a `A` el 5 % de sus salidas) | F1: 3,07 veces su crítico (397,5 contra 129,6) |
| Sin carácter obligatorio por tipo | `FAIL` directo: «a una contraseña le falta un tipo de los activos» |
| La `l` deja de ser confusa | `FAIL` directo: «un carácter fuera del alfabeto» |

- Un barajado defectuoso no hizo caer F1 ni F2, y el muestreo sin rechazo no hizo caer P: cada familia dice qué falló, como dice 3.4.
- **Sesgo mínimo que se ve (hipótesis a partir de lo medido):** el sesgo de 5 % en dos caracteres dio 397,5 contra un crítico de 129,6. El aporte del sesgo sube con su cuadrado, así que con la mitad (2,5 %) rondaría 160, aún sobre el crítico, y con un 1 % quedaría en torno a 90, bajo el crítico. No lo ejecuté. Coincide con lo que dice 3.7.
- No ejecuté el defecto de 3.6 que Damián también dejó sin ejecutar (sección 5).

**La propia prueba alterada (la copia con la muestra de 3.000, mismo código):**

| Alteración en `tests/randomness.js` | Resultado esperado y obtenido |
|---|---|
| Sin alterar, muestra de 3.000 | `PASS 60/60`, código 0 (base: la muestra pequeña también pasa) |
| Barajado roto con la muestra de 3.000 | `FAIL 2/6`, código 1: la muestra pequeña ya ve el defecto |
| Barajado roto y veredicto ciego (`critical * 1000`) | `PASS`, código 0: la comparación con el crítico es lo que vigila |
| Fórmula de F1 cambiada, o el esperado de F2, o la varianza de P, o la media de P | `FAIL la autocomprobación de los estadísticos no coincide`, código 1, antes de generar nada |
| Grados de libertad de F1 mal escritos | `ERROR no critical value for 80 degrees`, código 2 |
| Un valor crítico demasiado bajo (83: 40,29) | `FAIL 57/60`, código 1 |

Lo que **no** cae con la corrida y sí con mi prueba estática: un valor crítico con un dígito mal (83: 127,2931), la muestra cambiada a 200.000, una longitud añadida, el timeout del lanzador cambiado, el receptor abierto a la red, la prueba incluida en `TEST_FILES`, o una sustitución del azar dentro de la página. Mis 15 casos de la suite cayeron con código 1, cada uno por la prueba que le corresponde (incluidos documento y código por separado).

**Guardas de la página (casos `trial`, 9 de 9 como se esperaba):**
- 1.000 contraseñas por configuración: `TRIAL 60/60`, código 2 (un ensayo nunca da PASS).
- Quitar la guarda (`official: true`) con 1.000: `PASS 60/60`, código 0. Ninguna prueba del código lo veía; mi 5.ª prueba estática lo vigila ahora.
- Muestras `abc`, `0`, `10000001` y `1e3`: `ERROR passwords must be a whole number up to 10000000`, código 2.
- Receptor `127.0.0.2` o `example.com`: `ERROR receiver must be …`, código 2 y sin enviar nada.
- Tiempo máximo del lanzador alterado a 20 s: `Tiempo agotado`, código 2, y después **0 procesos de Chrome** (comprobado con `tasklist`).

**Criterio 4. Con el código real, pasa. PASA** (corrida oficial propia, 60/60, sección 1).

**Estadísticos recalculados aparte. PASA.**
- Con `tests/violeta_randomness_recount.py`, escrito desde las fórmulas de 3.4 y sin leer el código de la prueba: recalculé los 60 estadísticos con fracciones exactas desde los conteos de mi corrida (diferencia relativa máxima 1,5 × 10⁻¹³) y desde los de Damián (1,63 × 10⁻¹³, coincide con lo que él declara). También comprobé que los conteos suman lo que deben (caracteres, histogramas y filas de posición) y que el veredicto de cada prueba coincide.
- Valores críticos: los diez recalculados con la fórmula cerrada y con la función gamma incompleta, a cuatro decimales; ambos métodos coinciden con la tabla de `randomness.js` y de 3.5, y reproducen puntos conocidos (3,8415; 18,3070; 43,7730). Entre mi corrida y la de Damián, la media de (estadístico − gl) / √(2 gl) fue 0,198 y −0,239, con desviaciones de 1,02 y 0,86: ninguna rareza.

**Criterio 5. Se ejecuta con el comando documentado y su tiempo queda medido. PASA.** `python tests/run_randomness.py` (con `--counts` a una carpeta temporal fuera del repositorio): 1.736,5 s. El comando de 3.1 coincide con el real y el informe de Damián anota su tiempo.

**Criterio 6. `deno fmt` y `deno lint`. PASA.** `deno fmt --no-config --check js tests`: 15 archivos sin diferencias. `deno lint --no-config js tests`: 13 archivos, 0 avisos. `python -m py_compile` de los lanzadores y de mis dos scripts compila. Los tres archivos de la fase no cambiaron respecto a lo entregado.

**Lanzador (comprobado).** `--bogus`, `--counts` sin archivo y dos rutas de Chrome: código 2 con el mensaje de uso; ruta de Chrome que no existe: código 2. Tras cada corrida, **0 procesos de Chrome o Python** míos y ningún puerto abierto.

## 5. No cubierto

1. **Quitar solo el rechazo con 32 bits** (`NO EJECUTADA`): la arquitectura 3.7 dice que no cae y por qué (sesgo de unas 2 partes en 100 millones). No gasté 28 minutos en un resultado que sale por construcción. Lo vigila la fuente dirigida de la suite (1.7), que no volví a ejecutar por separado más allá de la suite completa en verde.
2. **`--counts` hacia una ruta que no se puede escribir** (`NO EJECUTADA`): leído, el lanzador devolvería 2; no lo ejecuté porque exige una corrida completa.
3. **Otros navegadores y la página publicada** (`NO EJECUTADA`): solo Chrome 159 de escritorio y servidor local. Firefox, Safari y la página en GitHub Pages quedan sin probar.
4. **La potencia declarada (0,5 % a 6,5 %)** (`NO EJECUTADA`): sigue siendo la aproximación de la propuesta; solo medí un punto (5 % entre dos caracteres, que cae).
5. Una corrida no se puede repetir con los mismos números (sin semilla, 3.7): lo que se guarda son los conteos. Mi control con la muestra de 3.000 y el barajado con longitud 64 en toda la corrida (no solo en la primera configuración) tampoco los repetí; la afirmación de Damián de que el barajado ingenuo cae también con longitud 64 la **leo de su informe, no la comprobé yo**.
6. Una corrida correcta puede fallar por puro azar 1 de cada 100 (declarado en 3.2); no se midió.
7. No hice revisión de seguridad ni de código independiente del plan (H.6): no era parte del encargo.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: correr la fase en Firefox y Safari, ya publicada la web, con la receta de la sección 3.1 sin receptor (solo la página, mirando el título). Puede tomar unos 30 a 60 minutos por navegador (estimado, no medido). Sirve para saber si el azar de otro navegador se comporta igual; hoy solo está medido Chrome.

> Recomiendo esta prueba: medir el sesgo mínimo que ve la prueba, con la muestra oficial y sesgos de 1 %, 2 % y 3 % entre dos caracteres en una copia, sin `--fail-fast`. Puede tomar 28 minutos por sesgo (estimado, medido en esta corrida: 1.736 s por corrida completa). Sirve para confirmar con datos el rango de 3.7, que hoy es una aproximación.

> Recomiendo esta prueba: quitar el rechazo con 32 bits en una copia y correr la muestra oficial completa. Puede tomar 28 minutos (medido en esta corrida). Sirve solo para dejar escrito que no cae; la arquitectura ya lo declara.

## 7. Dudas para Antonella

1. **Mis archivos nuevos en la arquitectura.** Opciones: (a) añadir a 1.1 y 1.8 `violeta_randomness.test.js`, `violeta_randomness_recount.py` y `violeta_randomness_mutations.py` con una línea cada uno (recomendada, por la lección del 2026-12-19: usa la lista real de `tests/`); (b) dejar la arquitectura como está.
2. **La cifra de la suite.** Sube de 79 a 85 pruebas. Opciones: (a) dejar los informes viejos como histórico y no escribir el número en documentos vivos (recomendada, como dice 1.1); (b) ponerla al día donde aparezca.
3. **O-1 (el «FAIL 2/6» con `--fail-fast`).** Opciones: (a) dejarlo como está y anotar en 3.1 que con `--fail-fast` el conteo es solo el de las pruebas corridas (recomendada); (b) pedir a Damián que escriba siempre `/60`, que sería un cambio de código fuera de lo aprobado.
4. **Pie de copyright.** `randomness.html`, como `tests/index.html`, no lleva el pie de CLAUDE.md 2.16 («toda página»). Es una página de prueba y la de la suite ya es así; lo dejo como duda por si el titular quiere otra cosa.

## 8. Lecciones

- Si un proceso largo se lanza con `Start-Process` y su salida a un archivo, el código de salida se pierde entre llamadas: que el propio proceso escriba `exit=<código>` al final del registro, o guardar el objeto del proceso y llamar a `WaitForExit()` en la misma sesión.
- La herramienta de consola pasa a segundo plano lo que pasa de 180 segundos, aunque el tope sea de 10 minutos: para esperar una corrida larga, tandas de `sleep` de menos de 180 s.
- Una guarda de «ensayo» (`official: …`) no la vigila nadie si solo se prueba lo que falla en una corrida real: el control negativo mostró que quitarla da `PASS` con 1.000 contraseñas. Vigílala con una prueba estática del texto o con un caso de ensayo.
- Chrome entrega los títulos por su puerto de depuración con `<` y `>` escapados: un mensaje de error con ángulos sale como `&lt;`.

## 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, en cuatro lecturas. `docs/06-lecciones.md`: 1 a 111 de 111. Aplicadas: 1, 2 (4, 6 y 7), A.3 (6, 7 y 11), C.3, F.2, G.1, G.3, H.1 (3 a 8), H.2, H.4, H.5, H.7, J.2 a J.5, M.1, M.3 y M.5. Del proyecto: `CLAUDE.md`, `CONTEXTO.md`, el plan (fase 6 y registro de cambios), D-15, la arquitectura (secciones 1, 3), la propuesta de Thiago, el informe de Damián y el código entregado. **Sin choque entre las reglas del proyecto y la guía.** `git status` inicial limpio, rama `main`.

**Catálogo de bots.** Leí `catalogo/README.md` y «Cómo elegir» de `pruebas.md`. El tipo de producto es web, pero esta fase no cambia nada de la página de la persona (el entregable es una herramienta de prueba), así que las secciones 5, 6, 10 y 15 (interfaz, rendimiento, web y accesibilidad) las descarté: no hay interfaz nueva que tenga controles, contraste o teclado que probar, y `js/`, `index.html` y `css/` no cambiaron. De las fichas «Todos» apliqué a mano, sin receta (no existe para ellas), la prueba de regresión de la guía (H.2: la suite completa antes y después, 79 contra 85) y el control negativo (H.1.4). No usé ningún bot con receta del catálogo (`BotDeContraste`, `BotDeDetecciónDeRecursosFaltantes`, `BotDeNavegaciónPorTeclado`, `BotDeRevisiónDeDiseñoAdaptable`) y no creé ni cambié recetas: lo que hice es propio de este proyecto (cifras y archivos de D-15), no sirve a otros tal cual. De las fichas leí solo `BotDePruebaAleatoria` y `BotDePruebaBasadaEnPropiedades`; la de regresión la usé como tipo de prueba de la guía (H.2), sin abrir su ficha, y el resto de las 302 no las revisé una a una.

## 10. Archivos y commits

Escribí en el proyecto, `password_generator/tests/` y `docs/pruebas/` (sin tocar `js/`, `index.html`, `css/` ni los tres archivos de Damián):
- `tests/violeta_randomness.test.js`: 5 pruebas de la suite (archivos fuera de la suite; parámetros y críticos aprobados; documento igual que código; la página real sin sustituciones; receptor local y guarda de ensayo).
- `tests/violeta_randomness_recount.py`: valores críticos con dos métodos y recálculo independiente de los 60 estadísticos desde un archivo de conteos.
- `tests/violeta_randomness_mutations.py`: el control negativo de los 43 casos, en copias fuera del repositorio.
- `tests/index.html`: una línea, `./violeta_randomness.test.js` en `TEST_FILES` (la suite pasa de 79 a 85; una prueba nueva en la lista del ejecutor, como en la fase 5).
- Este informe: `docs/pruebas/2026-12-20-fase-6-violeta.md`.

Recetas del catálogo: ninguna creada ni cambiada. Temporales (conteos de mi corrida, registros) en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\v6\`: `counts_official.json`, `official.log`, `mut_*.log`. Los conteos no se versionan. Procesos que lancé: todos detenidos, 0 de Chrome y de Python al terminar.

Comandos para repetir: `python tests/run_randomness.py --counts <archivo fuera del repositorio>`; `python tests/violeta_randomness_recount.py critical` y `… recount <archivo>`; `python tests/violeta_randomness_mutations.py --work <carpeta vacía fuera del repositorio> [--group product|statistics|trial|suite] [--only <caso>]`; `python tests/run_tests.py`.

— Violeta · Testing y auditoría

## Nota de corrección (2026-12-20)

El informe de arriba no se edita (guía, F.1.5). Esta nota corrige una contradicción: **`tests/violeta_randomness.test.js` tiene 6 pruebas, no 5**, y la suite pasa de 79 a 85 (79 de antes y 6 mías). Comprobado: el archivo tiene 6 llamadas a `test(` y la suite da `PASS 85/85`.

- La sección 1 (6 nuevas, 85 en total) y la sección 4 (la guarda de ensayo se vigila con una prueba estática añadida, caso `trial_guard_removed`) son correctas en la cifra; la sección 4 la llama «5.ª», pero es la **6.ª**. Las cuatro primeras (archivos fuera de la suite, parámetros aprobados, documento igual que código, página real sin sustituciones) y la 5.ª (receptor local y tope de 90 minutos) están bien numeradas.
- La sección 10 dice «5 pruebas de la suite» y enumera cinco temas: faltaba la sexta, «una muestra distinta de la oficial nunca da PASS y una muestra inválida se rechaza». Lo correcto son 6.
- Lo señaló Thiago (duda 3 de su informe del cierre de la fase 6); decisión del titular: «Sí, que Violeta escriba la nota de corrección».

— Violeta · Testing y auditoría
