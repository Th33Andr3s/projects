**Informe de pruebas: fase 7 del encargo 2, warehouse_dashboard, vuelta 2**

No lo guardé en `docs/pruebas/` porque el encargo dice que no escriba en el repositorio. Nombre sugerido: `warehouse_dashboard/docs/pruebas/2026-12-07-encargo-2-fase-7-vuelta-2.md`.

Probé el commit 269c06b. HEAD era 0947222, un commit de documentos. La rama era `main` y el árbol estaba limpio al empezar y al terminar. No hice commits. Todo lo alterado fue en una copia en mi carpeta temporal, `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\698898503230\scratchpad\w7c\`.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial sin alterar, `python tests/run_tests.py`, en copia del HEAD | 208 pruebas (207 + la de regresión de E-006). 6 corridas: 6 `PASS 208/208`, código 0 |
| Tiempo de la suite | 23,1; 21,0; 20,5; 20,9; 21,1 y 22,0 s (media 21,4). Meta de 30 s cumplida. Las corridas con alteraciones que pasaron dieron de 22,2 a 23,7 s |
| Comprobaciones propias | 11: 11 PASAN, 0 FALLAN |
| Alteraciones del código (`js/`) | 76. 70 detectadas con código 1 y 1 con código 2 (E-004, aceptado). 5 sobreviven |
| Alteraciones de las propias pruebas | 3 sobre los patrones de E-006: caen. 2 sobre `LONG_RUN_HOURS` (3 y 5): pasan, ver sección 5 |
| BLOQUEADA | 0 |
| NO EJECUTADA | 0 |

Errores nuevos: 0. Ninguno Crítico, Alto, Medio ni Bajo.

Mi veredicto:
- La decisión 6a está cumplida. El flujo largo son 3 semillas de 4 h y el tiempo de la suite no sube.
- E-006 está CORREGIDO.
- La vuelta se puede cerrar con los textos propuestos en el punto 3 de la sección 7.

### Comprobaciones propias (todas PASAN)

1. `deno fmt --no-config --check js tests`: 71 archivos, sin diferencias.
2. `deno lint --no-config js tests`: 70 archivos, sin advertencias.
3. `python -m py_compile tests/run_tests.py`: compila.
4. `test_runner.js` y `run_tests.py` siguen idénticos byte a byte a los de `financial_calculator` (`cmp`).
5. `git diff 120f05f HEAD -- js` está vacío. El commit 269c06b solo toca `tests/flow.test.js`.
6. Tiempo de la suite: 6 corridas, de 20,5 a 23,1 s.
7. Zona horaria (H.4): `PASS 208/208` en Pacific/Kiritimati, Pacific/Pago_Pago, Asia/Kolkata, America/Los_Angeles y UTC. Usé `Emulation.setTimezoneOverride` en Chrome sin ventana, sin tocar el sistema. La capacidad de detectar la dependencia de zona la comprobé en la vuelta 1 y el cambio de este commit no la toca.
8. E-006, archivos nuevos en `js/` con `Math.random`, sin importarlos:
   - `zz2_file.js` y `z9.js` (con dígito) hacen caer 1 prueba, «ningún archivo de js/ usa Math.random». En la vuelta 1 `zz2_file.js` pasaba.
   - `zz_plain.js` (sin dígito, control) también cae.
9. E-006, alteraciones de la prueba nueva. Cada una hace caer 1 de 208 («la lista de archivos de js/ y los imports reconocen un nombre con dígito (E-006)»):
   - Quitar el dígito de `JS_FILE_NAME`.
   - Quitar el dígito solo del patrón de imports.
   - Quitar el dígito solo del patrón de la lista.
   Así la prueba vigila los dos patrones por separado.
10. Horizonte del flujo largo. El congelamiento de toda la simulación a partir de un instante, con la prueba de flujo de 4 h:
    - Desde 11.000 s y desde 13.000 s: caen 2 pruebas, la de flujo («…en 4 horas con 3 semillas») y la del OTD. En la vuelta 1, con 3 h, solo caía 1.
    - Desde 10.300 s: caen 4 pruebas.
    - Desde 14.000 s: cae solo la del OTD.
    Esto confirma que volver a 4 h recupera el horizonte que se había perdido.
11. Alteraciones de la vuelta 1 que vuelven a caer: `WALL_JAM_SECONDS` 119 y 121, bandas («dejar pasar con la salida bloqueada» en sus dos formas), IVA y costo, OTD, velocidad nominal 54 y 56, catálogo, tope de la cola. Y las formas de `Math.random` de E-001 (corchetes, desestructurar, `globalThis`, espaciado, `main.js` y el alias en `sim_clock.js`).

### Alteraciones que sobreviven (5 de 76)

| Alteración | Estado |
|---|---|
| `Math?.random()`, `Reflect.get(Math, "random")()` y `const m = Math; m.random()`, los tres en `unlock()` de `audio.js` | Es E-005, aceptado como límite conocido. No lo cuento como error abierto |
| `DOCK_PALLET_FLUSH_SECONDS` 41 | PERSISTE desde la vuelta anterior, Bajo. No está en la lista aprobada |
| Desvío de la economía solo pasados los 13.000 s | Observación informativa, sin ID, ver sección 5 |

## 2. Estado de errores anteriores

| ID | Estado | Evidencia |
|---|---|---|
| E-001 | CORREGIDO | Sigue cayendo con corchetes, desestructurar, `globalThis`, espaciado, `main.js` y el alias en `sim_clock.js` |
| E-002 | CORREGIDO | `WALL_JAM_SECONDS` 119 y 121 siguen cayendo |
| E-003 | CORREGIDO | Suite de 20,5 a 23,1 s con el flujo de nuevo en 4 h. Meta de 30 s cumplida |
| E-004 | PERSISTE, aceptado | `>` por `>=` en los cortes da código 2, 62,9 s, «tiempo agotado». Aceptado por el titular, «Aprobado, opción 1» |
| E-005 | PERSISTE, aceptado | Las 3 formas siguen sin detectarse. Límite conocido |
| E-006 | CORREGIDO | `zz2_file.js` y `z9.js` ahora hacen caer la suite. Prueba de regresión nueva, que cae con cualquiera de las 3 alteraciones de patrón |
| `DOCK_PALLET_FLUSH_SECONDS` 41 (Bajo) | PERSISTE | No hace caer ninguna prueba |
| Zona horaria (H.4) | CORREGIDO | 5 zonas, `PASS 208/208` en todas |
| Fallo intermitente de arranque | Sin repetirse | 6 corridas sin alterar y 76 alteradas, sin ningún fallo de arranque. Los únicos código 2 fueron los de E-004 |

## 3. Errores

Ninguno nuevo.

## 4. No cubierto

- No ejecuté el muro de red independiente (registro de red de Chrome). Solo cambió `tests/flow.test.js` y lo comprobé en la vuelta anterior.
- 3D, audio, otros navegadores, celular, lector de pantalla y corridas de varios días simulados: fuera del encargo, como antes.
- No medí cobertura.
- Un nombre de archivo de `js/` con guion (`zz-dash.js`) o con mayúsculas (`ZzUpper.js`) con `Math.random` no hace caer la suite (comprobado: `PASS 208/208` con ambos). El patrón solo acepta `[a-z0-9_]`, que coincide con la regla de snake_case del proyecto. Es informativo, no error.
- El control negativo cubre las alteraciones que elegí. Leí el título del fallo en los casos del flujo, la economía y `Math.random`, no en todos.
- Cada alteración corrió una sola vez, sin otras cargas en el equipo.

## 5. Observaciones, sin error

- **`LONG_RUN_HOURS` no tiene guardia.** Con 3 o con 5 en lugar de 4 la suite pasa (`PASS 208/208`). Es un parámetro de la prueba, no una regla del producto. Que sean 4 h lo vigilan solo el texto de 30.9 y el nombre de la prueba. No pido cambio, pero queda dicho.
- **La economía sigue en 3,5 h.** El desvío de la contabilidad solo desde 13.000 s no cae con la suite actual. Con el desvío desde 12.000 s sí cae. Con los tests de antes de E-003, que llegaban a 4 h, también caía (medido en la vuelta 1). No es 6a: es el recorte de E-003, que ya se aceptó.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: repetir la suite 30 veces seguidas en un equipo sin otras cargas, para estimar el fallo intermitente de arranque. Puede tomar unos 11 min (estimado, no medido: 30 × 22 s). Sirve para cerrar con datos ese riesgo. En las dos vueltas van más de 270 corridas sin repetirse.

> Recomiendo esta prueba: alterar una a una las constantes de `config.js` y de los módulos `sim_*.js` en ±1 y ver cuáles no hacen caer ninguna prueba. Puede tomar entre 30 y 60 min (estimado, no medido, unas 100 constantes por 22 s). Sirve para cerrar con datos el hueco de `DOCK_PALLET_FLUSH_SECONDS`.

## 7. Dudas para Antonella

1. **Economía a 4 h.** ¿El titular acepta el horizonte de 3,5 h de la economía (sección 5) o se alarga a 4 h? Mi recomendación es aceptarlo: la vigilan la conservación cada media hora y el OTD, y lo que se perdió son 30 minutos al final.
2. **DOCK_PALLET_FLUSH_SECONDS 41.** ¿Se acepta por escrito como Bajo o se añade a una vuelta futura? Mi recomendación: aceptarlo con la prueba recomendada de ±1.
3. **Textos del cierre documental (propuesta, no los escribí).** Todas las cifras son de esta vuelta, medidas el 2026-12-07 con el lanzador real.
   - **30.7, fila «Sin `Math.random`»:** hoy dice «se lee el código de `js/` siguiendo sus `import`». Propongo: «Se lee la lista de archivos de `js/` que da el servidor, más los `import` desde `main.js` y `simulation.js`. Los nombres son `[a-z0-9_]+.js`. Reconoce `Math.random`, `Math["random"]`, `Math . random` y sacar `random` de `Math`. No reconoce `Math?.random`, el alias `const m = Math; m.random()` ni `Reflect.get(Math, "random")` (E-005, aceptado), ni nombres con guion o mayúsculas, que el proyecto no usa. Además, un vigilante cuenta cero llamadas durante las pruebas».
   - **30.9:** añadir «Medido el 2026-12-07: la suite completa tarda de 20,5 a 23,1 s (6 corridas) con 208 pruebas». «4 h simuladas como máximo» y «3 semillas de 4 h» ya coinciden con lo que hay.
   - **30.10:**
     - Cambiar «el lanzador debe salir con código 1» por «código distinto de 0».
     - Anotar: «`>` por `>=` en los cortes cuelga la simulación y el lanzador sale con código 2 por tiempo agotado (62,9 s). Se acepta («Aprobado, opción 1», 2026-12-07)».
     - Añadir `WALL_JAM_SECONDS` 119 y 121, `Math.random` en `unlock()` de `audio.js` (con las formas que cubre la prueba) y un archivo nuevo en `js/` con dígito en el nombre.
   - **30.11:** `js/` mide 19.932 líneas, no 19.238 (medido en la vuelta 1: la traducción partió comentarios a 80 columnas). Conviene que quien lo escriba lo recuente.
   - **Número de pruebas:** 208, escrito en un único sitio (F.2).
   - **Pendientes de la vuelta 1, siguen abiertos:**
     - D-04 de `docs/02-decisiones-tecnicas.md` dice «Los comentarios van en español». Marcarlo REEMPLAZADO por la decisión del 2026-12-04.
     - `CONTEXTO.md`, sección 6 (línea 49): dice «El proyecto no tiene carpeta `tests/`». Debe recoger el comando de pruebas, la ruta de Deno (`C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`) y los comandos de formato y análisis. «Paso actual» (línea 19) y «Último agente lanzado» (línea 22) también deben ponerse al día con la fecha real.
     - Plan: la tabla de fases no recoge la fase 7 del encargo 2.
     - Arquitectura: el árbol de la sección 8, con la lista real de `tests/` (lección del 2026-12-06), y la nota al final de 4.10.

## 8. Lecciones

- Un parámetro de duración de una prueba (`LONG_RUN_HOURS`) no falla al cambiarlo: la regla «4 h» solo la vigilan el nombre de la prueba y el documento. Si importa, se escribe como comprobación aparte.
- Un patrón de nombres de archivo compartido por dos expresiones (`JS_FILE_NAME`) se vigila con una prueba que alimente cada expresión por separado con un nombre con dígito. Una sola alteración no basta: hay que alterar cada expresión por separado.
- Esta vuelta repitió la lección del 2026-12-06 sobre los heredocs: un heredoc con `\\` redujo a la mitad las barras invertidas de mi script de alteraciones y rompió un intento. Los scripts con barras invertidas se escriben con la herramienta de archivos.

## 9. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006 (entera, en cuatro partes).
- Lecciones: `docs/06-lecciones.md`, 1 a 82 de 82.
- Proyecto: `CLAUDE.md` de `projects`, `CONTEXTO.md` (en parte), el plan (filas del 2026-12-07), arquitectura 30.7 a 30.11 y mi informe de la vuelta 1.
- Aplicadas: secciones 0, 1, 2 (sin push), H.1, H.4, H.5, H.7, J.2 y M.5.
- Reglas del proyecto contra la guía: ninguna choca.

## 10. Archivos y commits

- Escribí en el repositorio: nada. No hay commits míos. `python -m py_compile` toca `tests/__pycache__/`, ignorado por git.
- Temporales fuera del proyecto, en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\698898503230\scratchpad\`:
  - Copia probada: `w7c\`.
  - Scripts: `mutate_w7c.py`, `e006_alt.py`, `e006_w7c.py`, `timeit.py` y `tz_run.py`.
  - Registro de las 76 alteraciones: `mut_w7c.log`.
- Procesos: no quedó ninguno mío (0 `chrome.exe` al terminar). El `dev_server.py` del puerto 8123 (PID 2244) sigue vivo, porque es del titular.

— Violeta · Testing y auditoría
