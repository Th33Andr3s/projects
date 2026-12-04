# Informe de pruebas: fase 3 del encargo 2 (financial_calculator, materials_calculator, measurement_calculator)

Fecha: 2026-12-04. Probé los 12 commits de Damián (93d814f a 15e08ed) en `main`. Antes de escribir, `git status` estaba limpio y la rama era `main`. Desde 15e08ed no cambió ningún archivo de `js/`, `css/` ni `index.html`. Solo hubo dos commits de documentos y el mío.

## 1. Resumen

**No encontré ningún fallo en lo que entregó Damián.** Todos los criterios de aceptación se cumplen. Encontré 2 detalles bajos (E-001 y E-002) y 12 huecos de vigilancia de las pruebas, que cerré en parte con pruebas mías.

Pruebas automáticas (comprobado, ejecutado):

| Conjunto | Ejecutadas | Pasan | Fallan | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Damián, comando oficial `python tests/run_tests.py` (41 + 37 + 45) | 123 | 123 | 0 | 0 | 0 |
| Las mismas con resolución de nombres bloqueada (red emulada) | 123 | 123 | 0 | 0 | 0 |
| Mías, nuevas (5 + 6 + 4), en copia con el archivo registrado | 15 | 15 | 0 | 0 | 0 |
| **Pruebas distintas** | **138** | **138** | **0** | **0** | **0** |

Salida del comando oficial: `PASS 41/41`, `PASS 37/37` y `PASS 45/45`, las tres con código 0. Mis copias dieron `PASS 46/46`, `PASS 43/43` y `PASS 49/49`.

Comprobaciones de la fase (todas PASAN):
- `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`: código 0 en los tres proyectos, también con mis archivos añadidos.
- `python -m py_compile tests/run_tests.py`: compila en los tres.
- `test_runner.js` y `run_tests.py` son idénticos byte a byte en los tres proyectos (md5).
- Paquete minificado (`deno bundle --minify`) idéntico en los tres proyectos entre el commit de `globalThis`, el de formato y el de traducción. Cambia respecto al original, como debe.
- Control de esa comparación: al cambiar `MAX_DELTA_SECONDS` en una copia, el paquete deja de ser idéntico.
- `index.html` y `css/styles.css`, sin comentarios, idénticos antes y después de traducir, en los tres proyectos.
- Sin español en los comentarios de `js/`, `index.html`, `css/` ni `tests/`. Los 5 casos que marcó mi filtro son textos de interfaz entre comillas, no comentarios.
- Sin `window` en el código. Quedan 3 menciones en comentarios, con la palabra «window» en inglés normal.
- El diff de `globalThis` toca solo esos sitios, y el recuento coincide con la arquitectura (7 en financial, 8 en measurement).
- El análisis de los commits originales da 8, 9 y 10 avisos, como dice la arquitectura de financial y de measurement. En materials no comparé la cifra con el documento.
- Los 12 commits son de un solo proyecto cada uno, en español, con formato convencional y con la línea de coautoría. No hay `__pycache__` versionado.

Controles negativos (comprobado): rompí el código en copias fuera del repositorio, un defecto cada vez, y miré si el lanzador salía con 1. En total fueron 79 defectos, y 67 hicieron caer las pruebas.

| Proyecto | Defectos | Caen | Sobreviven |
|---|---|---|---|
| financial | 14 | 10 | 4 |
| materials | 25 | 22 | 3 |
| measurement | 36 | 31 | 5 |
| Lanzador (`TEST_FILES` vacío en los tres, y un archivo inexistente en financial) | 4 | 4 | 0 |

Cubren las fórmulas y los límites de los tres proyectos, y ahí caen casi todos, incluido el de `fraction.length` (3 a 2) de la arquitectura. Cubren también 21 factores y densidades de measurement, contrastados con su definición oficial. Los que sobreviven están en la sección 4. Con mis pruebas, de 22 defectos sobre las mismas zonas cayeron 21. El que sobrevive es equivalente: `JSON.parse(null)` da `null`.

Pantalla (comprobado, Chrome 158 sin ventana con WebGL por software):
- Consola limpia en los tres a 1440 y a 360 px. Solo aparece un aviso del controlador gráfico por software («GPU stall due to ReadPixels»), igual antes y después y ajeno al producto.
- Sin desplazamiento horizontal a 360 ni a 1440 px.
- **Fondo 3D de measurement, tarea del plan:** comparé el commit anterior a quitar `time` (fb4a8b2) con el final (15e08ed). Fijé `Math.random`, el reloj y los fotogramas, y comparé las capturas píxel a píxel. Con animación tras 180 fotogramas, la diferencia es nula (máximo 0 de 255). Con movimiento reducido (fotograma estático), el commit anterior tuvo una pequeña variación entre dos corridas iguales (máximo 8 de 255, en una zona de 141 × 130 px). El final coincide exacto con la segunda corrida del commit anterior y entre sus dos corridas. Lo veo ruido del navegador, no un cambio. También vi a ojo las capturas: los diales se ven.

## 2. Estado de errores anteriores

No hay informes anteriores míos de esta fase: `docs/pruebas/` aún no existe en los tres proyectos.

## 3. Errores (reproducidos)

Los dos vienen de antes de la fase 3 y no los causó Damián.

### E-001: la cifra «sin redondear» puede mostrar un número menor que el que se compra
- **Severidad:** Bajo.
- **Dónde:** `materials_calculator`, pestaña Acabados (también afecta a las otras líneas que usan el mismo texto).
- **Pasos:** 1. Abrir la pestaña Acabados. 2. Escribir área 70,01, manos 1, rendimiento 35, desperdicio 0. 3. Mirar la pintura.
- **Esperado:** el comentario de `raw_text` promete «los decimales justos para verse distinto del redondeado»: 2,0003.
- **Obtenido:** `3 galones (2)`. La cuenta real es 2,000286. Como `MAX_RAW_DECIMALS` es 3, no llega a mostrar la diferencia y aparece un «(2)» junto a «3».
- **Frecuencia:** siempre con un exceso menor que 0,0005 sobre un entero.
- **Evidencia:** reproducido con una prueba de sondeo, que no entregué.
- **Causa raíz:** la lectura del código indica que es el tope de 3 decimales (hipótesis).
- **Estado:** abierto. Decide el titular si se pule o se acepta; no escribí prueba porque el comportamiento deseado es decisión de producto.

### E-002: la traducción de comentarios quitó los saltos de párrafo
- **Severidad:** Bajo (legibilidad).
- **Dónde:** los 9 archivos de `js/` que tenían líneas `//` vacías.
- **Esperado:** «se conserva el porqué de cada comentario». Hoy, por ejemplo, el encabezado de `units.js` (partido en tres párrafos) quedó en uno solo.
- **Obtenido:** las líneas `//` vacías pasaron de 2, 1 y 2 en `animations.js`, `finance.js` y `materials.js`, y de 2 en `units.js`, a 0. En total 11 líneas.
- **Reproducción:** contar con `git show <commit>:<archivo> | grep -cE '^\s*//\s*$'` antes (83a7495, 1ca0ce0, 8cd3957) y después (15e08ed, 36a3a65, 9958db9).
- **Estado:** abierto. No afecta al código (el paquete es idéntico).

Observaciones (no son errores):
- El tipo de commit `style` no está en la lista de la guía J.4 (feat, fix, docs, test, refactor, perf, chore, ci). `CLAUDE.md` 1.1 no fija lista, así que no hay choque.
- En `units.js` el comentario traducido dice «0,0254 m» con coma decimal en un texto en inglés.

## 4. No cubierto y hueco de las pruebas de Damián

Huecos que mis controles negativos mostraron en las pruebas de Damián. Cada uno es un cambio que las pruebas no notan:
- financial y materials: no hay ninguna prueba de la memoria (`localStorage`). Cambiar el prefijo de la clave (regla 2.9 de `CLAUDE.md`) no hace caer nada. Tampoco los topes de 30 y de 12 caracteres, ni descartar lo guardado que no sirve. **Lo cubren mis archivos nuevos.** measurement sí tenía estas pruebas.
- materials: el tope de 10 manos de pintura (±1). **Lo cubre mi archivo.** Sigue sin cubrirse `MAX_RAW_DECIMALS` (ligado a E-001).
- measurement: los límites del exponente (1e15 y 1e-6), las 15 cifras al repetir lo escrito y la tolerancia del cero absoluto solo se probaban lejos de su borde. **Lo cubre mi archivo.**
- Siguen sin vigilar (los cambios no hacen caer ninguna prueba): `COPIED_MILLISECONDS` (financial), el texto de la fórmula `celsius>kelvin` de measurement, y que el último abono de la tabla de financial sea exacto (cualquier error pequeño queda dentro de la tolerancia). No escribí pruebas para estos: son detalles de poco riesgo.

Lo que no probé:
- **Prueba sin conexión real:** no desconecté la red, porque cambiar el sistema está prohibido. La emulé con una regla de Chrome que no resuelve nombres externos salvo `localhost`, y las 123 pasan. Aun así, el `iframe` no necesita internet.
- Otros navegadores, el celular y un lector de pantalla.
- El 3D en una GPU real (usé WebGL por software), y los tiempos de rendimiento.
- La traducción de comentarios línea por línea: leí por completo el diff de `js/main.js` y `units.js` de measurement, y por muestreo el resto. La fidelidad en financial y materials queda sin leer completa.
- «Documentos sin contradicciones» y el informe en `docs/pruebas/`: `CONTEXTO.md` y el informe aún no están escritos, y Antonella los guarda al cierre. Solo verifiqué las cifras que citan las arquitecturas (identidad byte a byte de `test_runner.js` y `run_tests.py`, 8 usos de `window`, pares de conversión, avisos de análisis).
- Los archivos de pruebas nuevos no están registrados en `TEST_FILES` de `tests/index.html` (ver sección 9), así que el comando oficial aún no los ejecuta.
- Almacenamiento bloqueado por el navegador (`localStorage` que lanza error): no se puede simular desde el `iframe`. NO EJECUTADA.

## 5. Pruebas recomendadas

> Recomiendo esta prueba: abrir los tres proyectos en un celular real y en Firefox y Safari, probando conversión, copiar (con `https`) y el fondo 3D. Puede tomar unos 30 a 45 minutos (estimado, no medido). Sirve para el riesgo de otros navegadores y de WebGL en GPU real, que hoy solo se probó en Chrome de escritorio con WebGL por software.

> Recomiendo esta prueba: repetir la corrida oficial de las pruebas con la red del equipo realmente desconectada, por el titular o por quien autorice. Puede tomar unos 5 minutos (estimado). Sirve para confirmar la tarea «desconectando la red», que solo emulé.

## 6. Dudas para Antonella

1. **Registrar mis pruebas.** No toqué `tests/index.html` (lo tomé como configuración del ejecutor). Hay que añadir a `TEST_FILES` una línea por proyecto: `./storage.test.js` en financial, `./storage_and_limits.test.js` en materials y `./limits.test.js` en measurement. Esto debe hacerlo Damián. Opciones: (a) que lo haga Damián y se comprueben los totales (46, 43 y 49); (b) que el titular me autorice a editarlo. Recomiendo (a).
2. **E-001 y E-002.** Opciones: pulir (Damián), o aceptar por escrito. Recomiendo aceptar E-002 y decidir E-001 con el titular.

## 7. Lecciones

- En `window`/`globalThis` y en comentarios, la comprobación más fiable fue comparar el paquete minificado, no leer los diffs a ojo. Ya estaba en las lecciones; confirmada.
- Para comparar un fondo animado antes y después: fijar `Math.random`, `performance.now` y `requestAnimationFrame`, avanzar N fotogramas a mano y comparar píxeles. Con movimiento reducido, corre dos veces el commit viejo antes de dar una diferencia por real.
- Un control negativo de constantes debe probar también los bordes (±1 del límite), no solo mover un valor. Aquí 12 de 79 defectos sobrevivieron por probar lejos del límite o por no probar la memoria.

## 8. Guía leída

Leí `GUIA_PROYECTOS.md` entera: líneas 1 a 2006 de 2006, en tres tramos. Leí también `docs/06-lecciones.md` entero. Apliqué las secciones 1, 2, 11 (H.1 a H.7), 12 (I.2, I.4) y 13 (módulo J), y de la 18 solo lo que toca a una web (W-13 y W-21).

También leí `CLAUDE.md` (1.2, 1.3, 2.5, 2.6, 2.11, 2.17), la fase 3 del plan de cada proyecto y sus secciones de arquitectura. No encontré choque entre reglas del proyecto y la guía en esta fase.

## 9. Archivos y commits

Pruebas que escribí (una prueba por línea de `test(...)`):
- `D:/Proyectos Andres/Aws Dev Layer/projects/financial_calculator/tests/storage.test.js` (5 pruebas: clave y prefijo, restauración, JSON dañado, descarte campo por campo, tope de 30).
- `D:/Proyectos Andres/Aws Dev Layer/projects/materials_calculator/tests/storage_and_limits.test.js` (6 pruebas: lo mismo, más casillas, tope de 12 y las 10 manos de pintura).
- `D:/Proyectos Andres/Aws Dev Layer/projects/measurement_calculator/tests/limits.test.js` (4 pruebas: exponentes, 15 cifras, cero absoluto).

Pasan `deno fmt --check` y `deno lint` en los tres proyectos.

Commit: `f8747a1` «test(calculadoras): agrega pruebas de la memoria y de los límites que la fase 3 dejó sin vigilar (encargo 2, fase 3)». Sin push.

Este informe no lo guardé en `docs/pruebas/`: por la decisión del titular («Opción 2», registro de cambios del plan, 2026-12-04), lo guarda Antonella con este texto exacto.

Temporales (borrados al terminar no; están fuera del proyecto): `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\violeta_f3`. Detuve los servidores y navegadores que lancé.

— Violeta · Testing y auditoría
