# Informe de pruebas: fase 7 del encargo 2, warehouse_dashboard, vuelta 1

Nombre sugerido para guardarlo: `warehouse_dashboard/docs/pruebas/2026-12-07-encargo-2-fase-7-vuelta-1.md`

Fecha: 2026-12-07. Probé los commits 97b5855 (E-001), 120f05f (E-002) y ab0d1eb (E-003), más d04e5f5 (solo estado). El HEAD real era 32bf79d, un commit de documentos que no estaba en tu aviso. Rama `main`, árbol limpio al empezar y al terminar.

Según tu encargo, no hice commits, no escribí en el repositorio y no toqué `js/`, `tests/` ni documentos. Todo lo alterado fue en copias en mi carpeta temporal. No dejé pruebas nuevas en `tests/` porque no hay commit en esta vuelta. Mis comprobaciones fueron alteraciones sobre la suite de Damián.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial sin alterar, `python tests/run_tests.py`, en copia del HEAD | 207 pruebas, 207 PASAN, 0 FALLAN. 10 corridas, todas código 0 |
| Suite anterior (tests de 120f05f) sin alterar | 3 corridas, todas `PASS 207/207` |
| Comprobaciones propias independientes | 13: 13 PASAN, 0 FALLAN |
| Alteraciones del código (`js/`) | 77. 71 detectadas, 6 sobreviven |
| Alteraciones de las propias pruebas, para ver que caen | 5 sobre el escaneo y la economía, y 3 umbrales del flujo. Caen como se espera |
| BLOQUEADA | 0 |
| NO EJECUTADA | 0 (la zona horaria, pendiente de la vuelta anterior, ya se ejecutó) |

Errores nuevos: 2, ambos Bajos (E-005 y E-006). Ninguno Crítico, Alto ni Medio.

Mi veredicto:
- E-001, E-002 y E-003 están CORREGIDOS y lo que Damián declara se confirma.
- Acortar no debilitó ninguna regla en el control negativo. Sí recortó el horizonte de tiempo de algunas pruebas; está en la sección «Lo que pasó con el acortamiento».
- El flujo de 3 h en lugar de 4 h casi no ahorró tiempo. Eso cambia la decisión del titular (duda 1).

### Comprobaciones propias (todas PASAN)

1. `deno fmt --no-config --check js tests`: 71 archivos, sin diferencias.
2. `deno lint --no-config js tests`: 70 archivos, sin advertencias.
3. `python -m py_compile tests/run_tests.py`: compila.
4. `test_runner.js` y `run_tests.py` siguen idénticos byte a byte a los de `financial_calculator` (`cmp`).
5. `js/` es idéntico entre HEAD y el commit 120f05f (`diff -rq`). Los tres commits solo tocan `tests/`.
6. Tiempo de la suite en HEAD: 22,0; 21,4; 22,0; 21,9 y 22,4 s. Meta de 30 s cumplida, con 8 s de margen. La suite anterior daba 26,6; 27,0 y 27,6 s.
7. Zona horaria (H.4), ver abajo: 5 zonas, `PASS 207/207` en todas.
8. La comprobación de zona horaria puede fallar: ver abajo.
9. E-001 en sus formas: `Math.random()` (con espacios, con corchetes y con `globalThis`) y `const { random } = Math` en `unlock()` de `audio.js` dan código 1 con 1 prueba fallando («ningún archivo de js/ usa Math.random»). Una llamada en `main.js` da código 1 con 3 pruebas.
10. E-001, la prueba de la búsqueda misma: quitar la forma de desestructurar, quitar la de corchetes, o quitar el `(?<!:)` hace caer «la búsqueda de Math.random reconoce cada forma…» (3 de 3).
11. E-001, un archivo nuevo de `js/` que nadie importa, con `Math.random`: cae. Eso confirma que lee la lista de la carpeta y no solo los `import`.
12. E-002: `WALL_JAM_SECONDS` 119 y 121 dan código 1 con 1 prueba fallando («…sale a los 120 s de espera»).
13. Alteración de bandas «dejar pasar con la salida bloqueada», en sus dos formas:
    - Vaciar el fin de banda aunque nadie tome la caja: cae con 3 pruebas.
    - Tratar «retener» como «pasar» en la compuerta: cae con 4 pruebas.

### Zona horaria distinta (H.4): comprobada

- Cómo: Chrome sin ventana, con `Emulation.setTimezoneOverride` por CDP. No toca el sistema.
- Resultado: `PASS 207/207` en Pacific/Kiritimati (UTC+14), Pacific/Pago_Pago (UTC−11), Asia/Kolkata (+5:30), America/Los_Angeles y UTC.
- Puede fallar: en una copia cambié `PAGE_TODAY_MS` de hora local a `Date.UTC(2026, 9, 14, 22, 30)`.
  - En UTC pasa.
  - En Kiritimati cae (3 pruebas, las de las descargas).
  - En Pago_Pago pasa.
  - Así que la comprobación detecta dependencia de la zona horaria.
- Límite: el cambio de zona lo apliqué a la página de pruebas. El `iframe` es del mismo origen y la prueba sustituye su `Date`.

### Lo que pasó con el acortamiento (E-003)

Comparé las mismas 72 alteraciones del control negativo contra los tests de antes (120f05f) y los de ahora (HEAD). Se hizo en copias, una a una, sin otras cargas.

- Alteraciones detectadas igual antes y después: 71 de 72. Las 4 de la prueba de despacho (margen ±1, corte de fábrica ±1, tolerancia ±1, `>` por `>=` en la llegada) caen en ambas.
- Las otras, también iguales: velocidad nominal 55 → 54 y 56, IVA, costo, OTD, catálogo y topes de la cola, entre otras.
- Hay una diferencia, con una alteración extra mía. Hice que la contabilidad de la economía se desvíe solo pasados los 13.000 s simulados.
  - Los tests de antes la detectan, porque llegaban a 4 h.
  - Los de ahora no, porque la prueba llega a 3,5 h.
  - Con el desvío desde 12.000 s, ambos la detectan.
  - Es el efecto esperado de recortar tiempo.

**Mínimo de revisiones 8 → 7.**
- Cuenta exacta: la prueba revisa cada 1.800 s. En 4 h son 8 revisiones y en 3,5 h son 7, así que el mínimo sigue siendo la cuenta exacta y no un número flojo.
- Lo comprobé en copia: con 2,5 h en vez de 3 h el mínimo se incumple y la prueba cae. Con revisiones cada hora también cae.
- No se debilitó el mínimo. Se acortó el tiempo cubierto, de 4 h a 3,5 h.

**Cortes de despacho movidos una hora antes.**
- Los valores desplazados cuadran:
  - 08:30 = 9.000 s y 09:30 = 12.600 s desde las 06:00.
  - El pedido se hace a 3.600 s, a 5.400 s del corte, igual que antes (7.200 s contra 12.600 s).
  - El pedido tardío se hace a 4.800 s, a 4.200 s del corte, igual que antes.
  - La llegada prometida 9.000 + 90/55·3.600 + 3.600 = 18.490,909 s.
- Los valores esperados siguen siendo literales de la prueba, no importados del código. Por eso la velocidad nominal ±1 sigue cayendo.
- Lo que se perdió es horizonte: un congelamiento de toda la simulación desde 11.000 s antes lo veían 4 pruebas de despacho y de flujo, y ahora lo ve solo 1 (la del OTD).

**Flujo largo de 3 h en vez de 4 h.**
- Qué sigue vigilando lo mismo: revisión cada minuto (180 por semilla), calentamiento de 1 h y umbral de 600 s sin avance.
- Medí el máximo natural de la ventana quieta, bajando el umbral en copias. Con 500 s cae y con 550 s pasa, tanto con 3 h como con 4 h. El peor tramo está dentro de las primeras 3 h, y el margen contra 600 s es corto (de 50 a 100 s).
- Qué se perdió: se mira 2 h después del calentamiento en vez de 3 h, y la corrida termina justo en el corte de las 09:00. Un congelamiento desde 11.000 o 13.000 s ya no lo ve esta prueba. Antes lo veía.
- Sí lo ven la prueba del OTD y las otras. Con un congelamiento desde 10.300 s (poco antes del final de la ventana) esta prueba sigue cayendo.
- Dato clave: puse el flujo de vuelta a 4 h en una copia y medí 21,9; 21,9 y 22,0 s. Con 3 h daba 21,4 a 22,4 s. La diferencia no se distingue del ruido. El ahorro de E-003 vino de los demás recortes (esperas de existencias, página y descargas), no de bajar el flujo a 3 h. Volver a 4 h cumple la decisión 6a y deja la suite en unos 22 s.

## 2. Estado de errores anteriores

| ID | Estado | Evidencia |
|---|---|---|
| E-001 | CORREGIDO | La alteración en `unlock()` de `audio.js` da código 1. La búsqueda lee la lista de `js/`. Quedan dos huecos pequeños, nuevos (E-005 y E-006) |
| E-002 | CORREGIDO | 119 y 121 dan código 1. La comparación usa 120 escrito aparte en la prueba |
| E-003 | CORREGIDO | La suite tarda de 21,4 a 22,4 s (5 corridas, meta de 30 s). Matiz: el flujo de 3 h contradice la decisión 6a y casi no ahorra tiempo. Lo decide el titular |
| E-004 | PERSISTE, aceptado | `>` por `>=` en cortes sigue dando código 2 (62,6 s, «tiempo agotado») en las dos suites. El titular lo aceptó («opción 1») según 32bf79d. Falta solo el texto de 30.10 |
| `DOCK_PALLET_FLUSH_SECONDS` 41 (Bajo, de la vuelta anterior) | PERSISTE | Sigue sin hacer caer ninguna prueba. No está en ninguna lista aprobada |
| Zona horaria (H.4) | CORREGIDO | Ejecutada y pasa. Ver arriba |
| Fallo intermitente de arranque | Sin repetirse | Unas 190 corridas del lanzador en esta vuelta, sin ninguna con fallo de arranque. Los únicos código 2 fueron los 2 provocados de E-004. Es buena señal, no una prueba |

## 3. Errores

### E-005: Bajo. La búsqueda de `Math.random` no ve tres formas

- **Dónde:** `tests/flow.test.js`, prueba «ningún archivo de js/ usa Math.random».
- **Cómo se encontró:** control negativo en copia.
- **Pasos para reproducir:**
  1. Copiar el proyecto y `dev_server.py` fuera del repositorio.
  2. En la copia, en `js/audio.js`, función `unlock()`, añadir en la primera línea una de estas: `Math?.random();`, `const m = Math; m.random();` o `Reflect.get(Math, "random")();`.
  3. Ejecutar `python tests/run_tests.py`.
- **Esperado:** el criterio dice «nada de `js/` usa `Math.random`», así que alguna prueba debería caer.
- **Obtenido:** `PASS 207/207`, código 0, con las tres.
- **Frecuencia:** siempre (3 de 3). Las cuatro formas que Damián declara sí caen.
- **Por qué no las ve el contador en tiempo de ejecución:** `unlock()` solo corre con un gesto de la persona, y las pruebas de la página no lo ejecutan.
  - El alias puesto en `sim_clock.js` sí cae (código 1), porque ese código corre al cargar.
  - Cae solo en lo que las pruebas ejecutan.
- **Hoy:** `js/` no usa `Math.random` en ninguna forma, así que el criterio se cumple. Es un hueco de vigilancia hacia adelante.
- **Estado:** abierto, a decisión del titular. Un caso extraño; lo decide él.

### E-006: Bajo. Un archivo de `js/` con dígito o mayúscula en el nombre no se lee

- **Dónde:** `tests/flow.test.js`, expresiones `href="([a-z_]+\.js)"` y `"\.\/([a-z_]+\.js)"`.
- **Pasos para reproducir:**
  1. En una copia, crear `js/zz2_file.js` con `export function zz() { return Math.random(); }`. No hace falta importarlo.
  2. Ejecutar la suite.
- **Esperado:** cae, como cae `js/zz_unreferenced.js` (sin dígito), que sí se lee por la lista.
- **Obtenido:** `PASS 207/207`, código 0.
- **Causa (leída):** el patrón solo acepta letras minúsculas y guion bajo. Un nombre como `ui_map2.js` queda fuera de la lista y de los `import`. La comparación «seguidos = listados» no avisa porque ambos lados usan el mismo patrón.
- **Hoy:** ningún archivo de `js/` tiene dígito en el nombre.
- **Estado:** abierto, Bajo.
- **Corrección sugerida:** aceptar `[a-z0-9_]+` o cualquier nombre que termine en `.js`.

## 4. No cubierto

- No ejecuté el muro de red independiente (registro de red de Chrome) en esta vuelta. Solo cambió `tests/`; el muro lo comprobé en la vuelta anterior.
- 3D, audio, otros navegadores, celular, lector de pantalla y corridas de varios días simulados: fuera del encargo, como antes.
- No medí cobertura.
- El control negativo cubre las alteraciones que elegí. «Cae» no prueba que caiga por la razón correcta: leí el título de los fallos en los casos de E-001, E-002, el flujo, la economía y las bandas, no en todos.
- La zona horaria se aplicó con el emulador de Chrome, no con el reloj del sistema.
- Las comparaciones «antes y después» son de una corrida por alteración. Cualquier diferencia de conteo (por ejemplo 12 contra 9 pruebas fallando con la constante de azar) no la analicé, porque en todos esos casos el código de salida fue el mismo.
- No verifiqué que el comentario nuevo de `120f05f` cite bien la arquitectura 4.9: solo leí que el valor, 120, coincide con el código.

## 5. Pruebas recomendadas

> Recomiendo esta prueba: repetir la suite 30 veces seguidas en un equipo sin otras cargas, para estimar el fallo intermitente de arranque. Puede tomar unos 12 min (estimado, no medido: 30 × 22 s). Sirve para cerrar con datos ese riesgo; en esta vuelta van unas 190 corridas sin repetirse.

> Recomiendo esta prueba: alterar una a una las constantes de `config.js` y de los módulos `sim_*.js` en ±1 y ver cuáles no hacen caer ninguna prueba. Puede tomar entre 30 y 60 min (estimado, no medido, unas 100 constantes por 22 s). Sirve para cerrar con datos el hueco que quedó con `DOCK_PALLET_FLUSH_SECONDS`.

## 6. Dudas para Antonella

1. **Flujo largo de 4 h contra 3 h (decisión 6a).**
   - Opción A, mi recomendación: volver a 4 h (`LONG_RUN_HOURS = 4` en `flow.test.js`). Lo medí: 21,9 s con 4 h, igual que con 3 h. Cumple 6a y recupera lo que se perdía entre las 3 h y las 4 h.
   - Opción B: aceptar 3 h por escrito. Entonces se cambian 6a, 30.9 («3 semillas de 4 h») y el nombre de la prueba.
   - Con A, el cambio de Damián sería una línea en `tests/`.
2. **E-005 y E-006.** ¿Se corrigen en otra vuelta (2 líneas en `tests/`) o el titular los acepta por escrito como Bajos? Mi recomendación: corregir E-006 (una expresión) y aceptar E-005 con motivo, porque ninguna de esas formas existe hoy.
3. **Textos que deben recoger los documentos de cierre.** Los propongo; no los escribí.
   - **30.9:** sustituir «Los escenarios de simulación duran 4 h simuladas como máximo…» según la decisión 1. Y añadir lo medido: «Medido el 2026-12-07 con el lanzador real: la suite completa tarda de 21,4 a 22,4 s (5 corridas)».
   - **30.10:**
     - Cambiar «debe salir con código 1» por «con código distinto de 0».
     - Anotar el caso `>` por `>=` en los cortes: cuelga la simulación, el lanzador sale con código 2 por tiempo agotado (62 s) y se acepta («Aprobado, opción 1», 2026-12-07).
     - Añadir `WALL_JAM_SECONDS` 119 y 121, y `Math.random` en `audio.js`, a la lista de alteraciones.
   - **30.7, fila «Sin `Math.random`»:** hoy dice «se lee el código de `js/` siguiendo sus `import`». Ahora lee la lista de la carpeta `js/` del servidor más los `import` desde `main.js` y `simulation.js`, y reconoce `Math.random`, `Math["random"]`, `Math . random` y sacar `random` de `Math`. Dejar escrito lo que no ve (E-005 y E-006).
   - **30.11:** `js/` mide 19.932 líneas, no 19.238 (la traducción partió comentarios a 80 columnas).
   - **Número de pruebas:** 207 (una sola vez, en un único sitio, F.2).
   - **De la vuelta anterior, siguen pendientes:**
     - `docs/02-decisiones-tecnicas.md`, D-04, dice «Los comentarios van en español»: marcarlo REEMPLAZADO por la decisión del 2026-12-04.
     - `CONTEXTO.md`, sección 6: dice «El proyecto no tiene carpeta `tests/`» y le faltan el comando de pruebas, la ruta de Deno (`C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`) y los comandos de formato y análisis.
     - Plan: la tabla de fases no recoge la fase 7 del encargo 2.
     - Arquitectura: el árbol de la sección 8 (con la lista real de `tests/`) y la nota al final de 4.10.
     - Informativo: 39b050d usa el tipo `docs` en un commit con 51 archivos de código (solo comentarios). Podría haber sido `refactor`.
4. `CONTEXTO.md` dice en «Paso actual» que Violeta vuelve a probar; al cerrar hay que ponerlo al día, con la fecha real.

## 7. Lecciones

- Antes de recortar un escenario para ganar tiempo, medir cuánto cuesta cada pieza. Bajar el flujo de 4 h a 3 h ahorraba menos de 1 s y obligó a contradecir una decisión aprobada.
- Los patrones de nombres de archivo de un escaneo (`[a-z_]+`) dejan fuera nombres con dígitos. Si la regla de nombres del proyecto los admite, el escaneo debe aceptar `[a-z0-9_]+`.
- Para comprobar la independencia de zona horaria sin tocar el sistema, `Emulation.setTimezoneOverride` por CDP en Chrome sin ventana funciona. Para ver que la comprobación puede fallar, sustituir una fecha local por una `Date.UTC` y mirar que cae en una zona lejana.
- Un tiempo recortado no cambia qué reglas se vigilan, pero sí hasta cuándo. El control negativo con un congelamiento o desvío que empieza a una hora fija deja ver el horizonte real de cada prueba.

## 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006 (entera, en tres partes).
- Lecciones: `docs/06-lecciones.md`, 1 a 82 de 82.
- Proyecto: `CLAUDE.md` de `projects` (2.5, 2.11 y 2.17 en especial), `CONTEXTO.md`, el plan (registro del 2026-12-07 de la fase 7, con 6a y la aprobación de E-004), la arquitectura sección 30 (30.7 a 30.10) y D-04 de decisiones.
- Aplicadas: secciones 0, 1, 2 (sin push), H.1, H.4 (zona horaria y semilla fija), H.5, H.7, J.2 y M.5.
- Reglas del proyecto contra la guía: ninguna choca. D-04 sigue desactualizada (duda 3).

## 9. Archivos y commits

- Escribí en el repositorio: nada. No hay commits míos. `python -m py_compile` creó `tests/__pycache__/run_tests.cpython-314.pyc`, que ya existía y está ignorado por git (`.gitignore:27`).
- Temporales, fuera del proyecto, por si quieres revisar (en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\698898503230\scratchpad\`):
  - Registros: `mut_w7b_new.log` y `mut_w7b_old.log`.
  - Scripts: `setup_w7b.py`, `mutate_w7b.py`, `mutate_extra.py`, `mutate_tests_extra.py`, `tmut_w7b.py`, `timeit.py` y `tz_run.py`.
  - Copias: `w7b_new\` (HEAD) y `w7b_old\` (tests de 120f05f).
- Procesos: no quedó ninguno mío. El `dev_server.py` del puerto 8123 (PID 2244) sigue vivo, como pediste, para que lo cierre el titular.

— Violeta · Testing y auditoría
