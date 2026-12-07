# Informe de pruebas: fase 7 del encargo 2, warehouse_dashboard

Nombre sugerido para guardarlo: `warehouse_dashboard/docs/pruebas/2026-12-07-fase-7-encargo-2.md`

Fecha: 2026-12-07. Commits probados: fb9570d, 0760cfd, b6cbb78, ed357e0, d256290, 39b050d, más 71fae1a (solo estado). Rama `main`, árbol limpio al empezar y al terminar.

Según tu encargo, no guardé este informe en el proyecto ni hice commits, y no toqué `js/`, `tests/` ni documentos. Todo lo que alteré fue en copias en mi carpeta temporal. No escribí pruebas nuevas dentro de `tests/`: lo que sobrevivió al control negativo va abajo como recomendación.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial, `python tests/run_tests.py` sin alterar | 206 pruebas. 206 PASAN, 0 FALLAN. Ejecutada 10 veces, todas `PASS 206/206` con código 0 |
| Comprobaciones propias independientes | 20: 19 PASAN, 1 FALLA (tiempo, E-003) |
| Controles negativos (alteraciones en copia) | 56. 52 detectadas, 4 sobreviven (E-001 y E-002) |
| BLOQUEADA | 0 |
| NO EJECUTADA | 2 (ver sección 4) |

Errores nuevos: 4. Ninguno Crítico ni Alto: 2 Medios (E-001 y E-002), 1 Bajo (E-003) y 1 Informativo (E-004).

Mi veredicto: lo que Damián declara se confirma, con matices.
- La suite pasa y detecta casi todo lo que se le altera.
- Hay 4 alteraciones que no detecta, dos de ellas sobre reglas que la propia fase dice vigilar.
- El tiempo de la suite pasa de la meta de 30 s en 4 de 5 corridas.

### Lo comprobado, punto por punto

Marcado `PASA` salvo donde dice otra cosa.

1. `deno fmt --no-config --check js tests`: 71 archivos, sin diferencias.
2. `deno lint --no-config js tests`: 70 archivos, sin advertencias.
3. `python -m py_compile tests/run_tests.py`: compila.
4. `test_runner.js` y `run_tests.py` son idénticos byte a byte a los de `financial_calculator` (`cmp`).
5. Tiempo de la suite: FALLA contra la meta de 30 s (E-003).
   - 5 corridas completas: 32,8; 28,6; 32,4; 35,0 y 32,8 s. La media es 32,3 s.
   - Siguen muy por debajo del tope de 60 s del lanzador.
6. `js/` no contiene `Math.random` (búsqueda en los 49 archivos).
7. `window` solo queda como nombre de variable local en `sim_coordinator.js` y `truck_schedule.js`.
8. Muro de red independiente, como en 30.6.
   - Probé en una copia con Chrome, `--host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"` y `--log-net-log`.
   - Resultado: `PASS 206/206`.
   - En el registro hay 2.430 peticiones iniciadas por la página (`initiator` = el servidor local), todas a `127.0.0.1`.
   - Ninguna mención a `cdnjs`, `fonts.googleapis`, `jsdelivr` ni `unpkg`.
   - Hay peticiones externas de Chrome mismo (autofill, accounts.google, update, clientservices…) con otro `initiator`. Coincide con lo que dijo Damián. Lo de UDP/IPv6 no lo comprobé: miré solo el registro de red HTTP, no paquetes.
9. 30.12, formato. Con `deno bundle --minify`, los paquetes de b6cbb78, ed357e0 y 39b050d dan el mismo SHA-256 (`f18d9eb8…`). Los paquetes de 0760cfd y b6cbb78 difieren, como se espera por `globalThis`.
10. 30.12, control negativo de la comprobación. Con `MAX_STEPS_PER_FRAME` 80 a 81 en una copia, el paquete cambia.
11. 30.13, traducción: el código no cambió. Comparados sin minificar y con los comentarios quitados, ed357e0 y 39b050d son idénticos (518.843 caracteres). El minificado también es idéntico.
12. 30.13: `index.html` y `css/styles.css` son idénticos antes y después de quitar los comentarios.
13. 30.13: las líneas `//` vacías son 25 en 22 archivos, y las cuentas por archivo coinciden antes y después.
14. 30.13: no encontré español en comentarios de `js/`, `tests/`, `index.html` ni `css/`. Es un filtro, no una prueba. Las tildes que salen en comentarios son textos de interfaz citados (por ejemplo «Mercancía», «Día 1»).
15. 30.13, fidelidad. Leí el diff de `sim_orders.js` (unas 25 líneas de comentario) y la traducción es fiel. Una muestra de un archivo no es todo el diff.
16. Lanzador sin Chrome (ruta falsa): sale con código 2.
17. Lanzador sin archivos de prueba: sale con código 1, título `FAIL 0/0: no tests ran`, en 2,6 s.
18. Lanzador con tiempo agotado: sale con código 2 (caso `>` por `>=`, ver E-004).
19. Limpieza: tras todas las corridas no quedan procesos ni perfiles temporales míos.
    - El `dev_server.py` del puerto 8123 (PID 2244) sigue vivo y no lo toqué.
    - Un perfil `warehouse_dashboard_chrome_*` huérfano en el temporal vino de una corrida mía que corté por error. Lo borré.
20. Orden de commits como en 30.14: pruebas (fb9570d, 0760cfd), `globalThis` (b6cbb78), formato (ed357e0), pruebas (d256290), traducción (39b050d).
    - 39b050d toca exactamente 51 archivos: 49 de `js/`, `index.html` y `css/styles.css`.
    - b6cbb78 toca solo lo declarado. Leí su diff completo: es `window` → `globalThis`, 14 parámetros con guion bajo, una variable sin uso, `let` → `const` y la clave `READY` repetida.
    - Quitar la primera clave `READY` no cambia nada: en JavaScript gana la última, «Lista para llevar».

### Control negativo

Alteré el código en una copia fuera del repositorio, una alteración cada vez, con el lanzador real y sin otras cargas mías.

**Todas las de 30.10 se detectan**, salvo la de bandas «dejar pasar con la salida bloqueada», que no ejecuté.
- Azar: constante +1 y `fork` sin nombre.
- Cola: desempate invertido.
- Reloj: escala 3 y 5, tope 79 y 81.
- Bandas: hueco 0,11 y 0,13.
- Máquinas de estados: transición añadida y transición quitada.
- Cortes: margen 3599 y 3601, `>` por `>=`, y corte de fábrica movido 1 minuto (primero y último).
- Muro: soltar con una caja menos.
- Cancelar: no devolver las cajas y permitir cancelar un pedido completo.
- OTD: contar despachados.
- Economía: IVA 0,18 y 0,20, y costo de lo vendido con el precio de venta.
- Catálogo: 59/61 productos, 19/21 categorías, 39/41 letras, y aceptar precio igual (en `catalog.js` y en `ui_catalog.js`).
- Cola de pedidos: 4999 y 5001.
- Primer camión: 39 y 41.
- Pico de pedidos: 119 y 121.
- Página: e-commerce encendido al arrancar, clave sin prefijo, y quitar el `try/catch` de leer y el de guardar.
- `Math.random` en un módulo de la simulación.
- Muro de red: quitar la política.
- Lanzador: cero archivos de prueba.

**Extras míos, 11:** 8 detectados y 3 sobreviven.
- Detectados: tolerancia de entrega 3599 y 3601, `>` por `>=` en la llegada, `MAX_CUTOFFS` 23 y 25, una velocidad más, `DAY_SECONDS` +1, y el IVA mal usado en `inventory.js`.
- Sobreviven: `WALL_JAM_SECONDS` 119 y 121, y `DOCK_PALLET_FLUSH_SECONDS` 41.
- Ejecuté también una alteración de `Math.random` dentro de `unlock()` en `audio.js` (la cuenta del apartado 1 las incluye): sobrevive.

## 2. Estado de errores anteriores

No hay informes anteriores de esta fase en `docs/pruebas/` (la carpeta no existe todavía). No aplica.

## 3. Errores

### E-001: Medio. `Math.random` solo se vigila en la simulación

- **Dónde:** `tests/flow.test.js`, pruebas «ningún módulo de la simulación usa Math.random» y «una hora de corrida no llama a Math.random ni una vez».
- **Cómo se encontró:** control negativo en copia.
- **Pasos para reproducir:**
  1. Copiar el proyecto y `dev_server.py` fuera del repositorio.
  2. En la copia, en `js/audio.js`, función `unlock()`, añadir `Math.random();` en la primera línea.
  3. Ejecutar `python tests/run_tests.py` en la copia.
- **Esperado:** el criterio aprobado dice «nada de `js/` usa `Math.random`», así que alguna prueba debería caer.
- **Obtenido:** `PASS 206/206`, código 0.
- **Frecuencia:** siempre (1 de 1).
- **Lo que sí cae:** una llamada en un módulo de la simulación, o en código que corre al cargar la página (alteración en `sim_clock.js`, cae por la página).
- **Causa (leída en el código):** el escaneo de texto sigue los `import` solo desde `simulation.js`. El contador en tiempo de ejecución solo cubre lo que la página ejecuta en las pruebas.
- **Hoy:** una búsqueda con `grep` en `js/` da 0 usos, así que el criterio se cumple.
- **Qué falta:** solo la vigilancia hacia adelante.
- **Corrección sugerida (para Damián):** que el escaneo también parta de `main.js`, o que recorra todos los archivos de `js/`.
- **Estado:** abierto.

### E-002: Medio. La regla de 120 s del atasco de muros no está vigilada

- **Dónde:** `tests/walls_and_cancel.test.js`, prueba «con los muros bajados el aviso 'muros llenos' sale a los 120 s de espera».
- **Cómo se encontró:** control negativo extra.
- **Pasos para reproducir:**
  1. Copia del proyecto.
  2. En `js/config.js`, cambiar `WALL_JAM_SECONDS = 120` a 119 (o a 121).
  3. Ejecutar la suite en la copia.
- **Esperado:** el título dice «a los 120 s», así que alterar la regla en ±1 debe hacer caer una prueba.
- **Obtenido:** `PASS 206/206` con 119 y con 121.
- **Frecuencia:** siempre (2 de 2).
- **Causa (leída en el código):** la prueba compara `sim.now - jam_started_at` con `WALL_JAM_SECONDS` importada del propio código. El valor esperado sale del código bajo prueba, y no hay ningún 120 escrito aparte.
- **Contradice:** 30.1 («cada valor esperado se calcula aparte») y el criterio del plan «alterar una regla clave, también en ±1, hace fallar al menos una prueba». La constante no estaba en la lista de 30.10, pero el título de la prueba promete el valor.
- **Corrección sugerida:** comparar con el literal `120`, como hacen las pruebas de `CUTOFF_MARGIN_SECONDS` (3600) y de los topes.
- **Caso vecino, Bajo:** `DOCK_PALLET_FLUSH_SECONDS` 40 a 41 tampoco cae, ninguna prueba mira ese efecto. No está en ninguna lista aprobada; lo anoto para que el titular decida si lo quiere.
- **Estado:** abierto.

### E-003: Bajo. La suite pasa de la meta de 30 s

- **Dónde:** `python tests/run_tests.py`, meta de 30.9 («30 s o menos»).
- **Pasos para reproducir:** ejecutar la suite 5 veces seguidas, sin otras cargas mías.
- **Esperado:** 30 s o menos.
- **Obtenido:** 32,8; 28,6; 32,4; 35,0 y 32,8 s. Pasa en 1 de 5. Las 56 corridas del control negativo dieron entre 23 y 38 s.
- **Matiz:** había otro proceso de Python de otro proyecto (`evaluar_modelo.py`) corriendo en el equipo, que puede haber inflado los tiempos. No lo detuve, no es mío. Lo que Damián declara (27 a 36 s) coincide con lo mío.
- **Impacto:** no afecta al criterio duro (código 0 en menos de 60 s). Hay unos 25 s de margen contra el tope.
- **Sugerencia:** o se acorta el escenario más largo (30.9 ya prevé hacerlo), o se corrige la meta del documento a lo medido.
- **Estado:** abierto.

### E-004: Informativo. `>` por `>=` en cortes sale con código 2, no 1

- **Reproducido:** `if (at - time > margin)` a `>=` en `js/cutoffs.js`. El lanzador tarda 62 s y sale con código 2: «Tiempo agotado (60 s). Ultimo titulo: 'RUNNING'».
- **Esperado según 30.10:** código 1.
- **Obtenido:** código 2. La alteración sí se detecta, porque no sale 0, pero por el tope del lanzador, no por una prueba que falla.
- **Causa (hipótesis, no comprobada):** la página de pruebas se queda en un bucle síncrono. Con eso, el tope de 30 s por prueba del ejecutor no puede interrumpirla.
- **Qué hacer:** corregir en 30.10 el texto «debe salir con código 1» por «con código distinto de 0» y anotar este caso. No es un fallo del producto ni de las pruebas.
- **Estado:** aceptable. Lo decide el titular.

### Fallo intermitente de arranque

Damián dice haberlo visto 2 veces en unas 25 corridas, antes de d256290. No lo vi en las 10 corridas sin alterar ni en las 56 del control negativo (el único código 2 de todas fue el provocado de E-004). No puedo confirmar ni descartar que esté corregido: con unas 66 corridas sin fallo de arranque es buena señal, no una prueba.

## 4. No cubierto

- **Zona horaria distinta (H.4): NO EJECUTADA.**
  - Cambiarla exige tocar la configuración del sistema, que no puedo.
  - Leído: `PAGE_TODAY_MS` usa `new Date(2026, 9, 14, 10, 0, 0)` en hora local, y las pruebas no usan `Date.now()`.
- **Alteración «bandas: dejar pasar con la salida bloqueada»: NO EJECUTADA.** No la ejecuté por tiempo. Las de ±0,01 del hueco sí caen.
- El control negativo cubre solo lo que alteré. «Todas caen» no prueba que cada una caiga por la razón correcta (leí el título de los fallos en 6 casos, los demás solo el código de salida).
- Fuera del encargo, y no probado: aspecto y rendimiento del 3D y del audio, corridas de varios días simulados, otros navegadores, el celular, accesibilidad con lector de pantalla, y los CSV con fórmulas.
- Lo de las fórmulas en CSV es el hallazgo diferido 4a, que no cuento como error.
- No medí cobertura. No ejecuté el análisis de dependencias: no hay dependencias propias, solo CDN.
- No verifiqué la traducción de comentarios línea por línea: leí una muestra y comprobé que el código no cambió.

## 5. Pruebas recomendadas

> Recomiendo esta prueba: alterar una a una las constantes de `config.js` y de los módulos `sim_*.js` en ±1 y ver cuáles no hacen caer ninguna prueba. Puede tomar entre 30 y 60 min (estimado, no medido, ~100 constantes por 35 s). Sirve para cerrar el hueco de E-002 con datos, no con muestra.

> Recomiendo esta prueba: repetir la suite 30 veces seguidas, con y sin otra carga en el equipo. Puede tomar unos 20 min (estimado, no medido). Sirve para estimar el fallo intermitente de arranque y los tiempos de E-003.

> Recomiendo esta prueba: ejecutar la suite con otra zona horaria del sistema (por ejemplo UTC+13 y UTC−10) en una máquina o sesión de prueba, no en este equipo. Puede tomar unos 10 min (estimado, no medido). Sirve para el criterio H.4 de no depender de la zona horaria.

## 6. Dudas para Antonella

1. E-001 y E-002: ¿se los pasas a Damián para una vuelta, o el titular los acepta como deuda?
   - Mi recomendación: corregirlos, porque son cambios de 2 a 5 líneas en `tests/` y el criterio del plan los incluye.
2. E-003: ¿se acorta la suite o se sube la meta de 30.9? Mi recomendación: acortar. Si no, anotar «30 a 35 s» en lugar de «30 s o menos».
3. Dejo para el cierre, con aprobación, cosas que deben recoger los documentos (la fase aún no los puso al día):
   - `docs/02-decisiones-tecnicas.md`, D-04, sigue diciendo «Los comentarios van en español»: marcarlo REEMPLAZADO por la decisión del 2026-12-04.
   - `CONTEXTO.md`, sección 6: ahora dice «El proyecto no tiene carpeta `tests/`», y le faltan el comando de pruebas, la ruta de Deno (`C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`) y los comandos de formato y análisis.
   - Plan, tabla de fases: no recoge la fase 7 del encargo 2.
   - Arquitectura: el árbol de la sección 8 y la nota al final de 4.10, ya previstos.
   - 30.10: la nota de E-004.
   - 30.11: hoy `js/` mide 19.932 líneas, no 19.238. La diferencia es la traducción, que partió comentarios a 80 columnas.
   - 30.9: el tiempo medido.
4. Informativo: 39b050d usa el tipo `docs` en un commit que toca 51 archivos de código (solo comentarios). Se podría haber usado `refactor`. No importa, solo para la próxima.

## 7. Lecciones

- Una prueba que escribe «a los 120 s» en el título pero compara contra la constante importada no vigila el 120. Al revisar, buscar valores esperados que vienen de una importación del módulo bajo prueba.
- Un escaneo de texto de «ningún `Math.random`» que sigue los `import` desde un solo archivo deja fuera la interfaz y el audio. Que parta de todos los puntos de entrada.
- Lanzar un script de alteraciones dos veces creó una carrera: la segunda ejecución borró la carpeta de copia de la primera, que seguía en marcha (se veía sin salida porque Python no vuelca el registro sin `-u`). Usar `-u` y comprobar los procesos antes de volver a lanzar.
- Un `nohup … &` dentro de la herramienta de segundo plano no se ve con `ps` de Git Bash, que no lista procesos de Windows. Comprobar con `Get-CimInstance Win32_Process` desde PowerShell.

## 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006 (entera).
- Lecciones: `docs/06-lecciones.md`, 1 a 82 de 82.
- Proyecto: leí el `CLAUDE.md` de `projects` (2.5, 2.11 y 2.17 en especial), `CONTEXTO.md`, el plan (fase 7 y registro de cambios del 2026-12-07), la arquitectura (sección 30, 30.1 a 30.15) y `docs/02-decisiones-tecnicas.md` (D-04, D-30, D-37).
- Aplicadas: secciones 0, 1, 2 (solo lectura), H.1, H.4, H.5, H.7, J.2 (sin commits), M.5, F.2.
- Reglas del proyecto contra la guía: no encontré ninguna que choque. La regla de comentarios en inglés de `CLAUDE.md` 1.2 coincide con la guía G.2. D-04 sigue desactualizada (ver duda 3).

## 9. Archivos y commits

- Escribí en el repositorio: nada. No hay commits míos.
- Temporales (fuera del proyecto), por si quieres revisar:
  - `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\698898503230\scratchpad\mutate_w7.py`
  - `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\698898503230\scratchpad\mut_w7.log`
  - copias en `...\scratchpad\mut_w7\`, `...\scratchpad\net_w7\` y `...\scratchpad\bund\`.
- Procesos: no quedó ninguno mío. El `dev_server.py` del puerto 8123 (PID 2244) sigue vivo, como pediste, para que lo cierre el titular.

— Violeta · Testing y auditoría
