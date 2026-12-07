**Informe: comprobación documental del cierre de la fase 7, encargo 2, `warehouse_dashboard`**

Fecha: 2026-12-07. Probé `main` en f25f9fc, con el árbol limpio al empezar y al terminar. No hice commits ni toqué documentos, código ni pruebas, y no guardé este informe porque pediste que Antonella lo guarde. Nombre sugerido: `docs/pruebas/2026-12-07-encargo-2-fase-7-cierre-documental.md`. No leí ni creé `book_life/.env`. El servidor del titular (PID 2244, puerto 8123) sigue vivo y no lo toqué. Tras mi corrida no queda ningún proceso mío.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial (`python tests/run_tests.py`) | `PASS 208/208`, código 0, 21,3 s (meta de 30 s cumplida) |
| `deno fmt --no-config --check js tests` (Deno 2.9.8) | 71 archivos, sin diferencias, código 0 |
| `deno lint --no-config js tests` | 70 archivos, sin advertencias, código 0 |
| `python -m py_compile tests/run_tests.py` | compila |
| Textos aprobados (A1 a D10) contra los documentos | todos escritos tal cual; el texto «Actual» ya no aparece en ningún sitio |
| Hallazgos documentales míos | 3 bajos y 3 informativos (sección 3) |
| BLOQUEADA y NO EJECUTADA | 0 y 0 |

No hay contradicción entre `CONTEXTO.md`, el plan, las decisiones, la arquitectura, `README.md` y `CREDITS.md` en lo que cambió hoy, salvo los puntos de la sección 3.

Todo lo de esta sección lo comprobé ejecutándolo o leyendo el archivo real.

- **Suite y Deno.** Los resultados son los de la tabla.
- **`test_runner.js` y `run_tests.py`.** Son idénticos byte a byte a los de `financial_calculator` (`cmp`). Los códigos 0, 1 y 2 y el tope de 60 s coinciden con `CONTEXTO.md` §6 y con 30.3.
- **Tope de 30 s por prueba y cero pruebas igual a `FAIL`.** Coinciden con 30.2 (`test_runner.js`).
- **Texto aprobado.** Comparé como subcadena exacta cada bloque «Nueva» o añadido del archivo aprobado contra los cuatro documentos, y ninguno falta. B3 lleva una marca de posición; la fila 482 del plan coincide con la plantilla y con «Opción 1».
- **Árbol de la sección 8.** Los 49 archivos de `js/` y los 22 de `tests/` coinciden con el disco, y la lista de 30.1 coincide con `tests/`. `TEST_FILES` de `tests/index.html` lista las 18 pruebas.
- **Líneas de `js/`.** `js/` mide 19.932 líneas, como dice 30.11.
- **`globalThis`.** El commit b6cbb78 cambia 24 líneas en 7 archivos, como dice 30.11. `window` solo queda como variable local en `sim_coordinator.js` y `truck_schedule.js`.
- **Líneas `//` vacías.** Hay 25 en 22 archivos, con 2 en `animations.js`, `belts.js` y `layout.js` y 1 en 19 más, como dice 30.13.
- **Español en comentarios.** Mi filtro solo encontró nombres propios y textos de interfaz citados («Bogotá», «Mercancía», «Día 1»). Es un filtro, no una prueba.
- **`Math.random`.** No aparece en `js/`. Las formas de E-005 no se reconocen, como dice 30.7. La expresión regular de nombres de archivo es `[a-z0-9_]+\.js` (E-006).
- **Hashes de 30.14.** Los diez existen. fb9570d y 0760cfd tocan solo `tests/`, b6cbb78 y ed357e0 solo `js/`, d256290 solo `tests/page_driver.js`, y 97b5855, 120f05f, ab0d1eb y 269c06b solo `tests/`.
- **Documentos intactos.** `README.md` y `CREDITS.md` no cambiaron en los commits de cierre. La página de pruebas no carga librerías, así que `CREDITS.md` sigue vigente.
- **Capacidades del `README.md`.** 100.000, 50.000 y 25.000 cajas coinciden con `js/config.js`, y 60 productos con `js/catalog.js`.
- **Enlaces.** Todos los enlaces relativos de los seis documentos resuelven.
- **Fechas.** Las «Última actualización» de `CONTEXTO.md`, el plan, las decisiones y la arquitectura son 2026-12-07.
- **Cifras de pruebas.** Ningún documento escribe el número de pruebas (F.2).
- **Cifras de 30.9 a 30.15.** Coinciden con mis informes anteriores: suite de 20,5 a 23,1 s en 6 corridas, economía a 3,5 h, zonas de −11 a +14, y muro de red con peticiones solo a `127.0.0.1`. También coinciden E-004 con código 2, E-005, E-006, las 25 líneas vacías y los paquetes idénticos.

## 2. Estado de errores anteriores

No hay IDs abiertos de mis informes anteriores que toquen documentos. E-004 y E-005 están aceptados por el titular y escritos en 30.10 y 30.7. E-006 sigue CORREGIDO: la suite lo vigila y el documento coincide.

## 3. Hallazgos documentales

La clasificación es tuya; las severidades son mi propuesta.

**D-01 · Bajo · `CONTEXTO.md` §3 atribuye un hallazgo a un registro donde no está.**
- Pasos: lee `CONTEXTO.md` línea 29, y busca `DOCK_PALLET` en `docs/01-plan-de-trabajo.md`.
- Esperado: los tres hallazgos de la fase 7 salen del «registro de cambios del plan, 2026-12-07», como dice el texto.
- Obtenido: el 3a (pallet listo) y el 4a (CSV) están en la fila 478 del plan. «Mover `DOCK_PALLET_FLUSH_SECONDS` en 1 no hace caer ninguna prueba» no está en ningún sitio del plan. Solo está en 30.15 y en mis informes. Es un texto aprobado; la imprecisión es de procedencia.

**D-02 · Bajo · el árbol de la sección 8 conserva «21 parámetros» y hoy son 25.**
- Pasos: compara la línea `config.js # ... los 21 parámetros` con las claves `key:` de `js/config.js` (25, de `boxes_per_truck` a `dispatch_truck_capacity`).
- Esperado: la nota D3 solo marca como del diseño inicial `sim_receiving.js` y `styles.css`, y el resto de descripciones vale hoy.
- Obtenido: la descripción de `config.js` también está vieja. Es la misma familia de desfase que la nota quiere cubrir.

**D-03 · Bajo · el plan marca la fase 7 «Hecha» y `CONTEXTO.md` dice que el cierre sigue pendiente.**
- Pasos: lee la fila de la fase en el plan (línea 90, «**Hecha** (2026-12-07…)») y `CONTEXTO.md` líneas 11 a 23.
- Esperado: coherencia con la guía L.2 punto 8 y K.4, según los cuales la fase no cierra sin aprobación del titular.
- Obtenido: `CONTEXTO.md` §2 dice «Fase en curso: ninguna» y «Siguiente paso: sin registro en el PLAN.md original». Su propia tabla «Estado de la cadena» dice que el informe de cierre y el «Va» siguen pendientes. Es un desfase de momento: el texto «Hecha» lo aprobó el titular. Se resuelve al cerrar o añadiendo un matiz.

**D-04 · Informativo · la diferencia que señaló Thiago en `flow.test.js` no es una contradicción.**
- `tests/flow.test.js` contiene las dos cosas. Su cabecera (líneas 2 y 3) y las pruebas de las líneas 251 («ningún archivo de js/ usa Math.random») y 264 («una hora de corrida no llama a Math.random ni una vez») cubren «sin `Math.random`».
- El árbol de la sección 8 está completo. 30.1 es verdadero pero menos detallado.
- 30.7 ya tiene su fila «Sin `Math.random`», así que nada queda sin explicar.
- Opcional: añadir «y sin `Math.random`» en 30.1 para que los dos textos digan lo mismo. No es necesario.

**D-05 · Informativo · el plan dice 9 archivos y luego 7.**
- Fila 477 del plan: «hoy en 9 archivos». Fila 478, 30.11 y el commit b6cbb78: 7.
- Lo real es 7. La fila 478 lo corrige a continuación y la guía F.1.5 pide no reescribir el historial. No hace falta tocar nada.

**D-06 · Informativo · «un informe por fecha».**
- `CONTEXTO.md` y el árbol dicen «uno por fecha», pero `docs/pruebas/` tiene tres informes de 2026-12-07 (el primero y las vueltas 1 y 2). Es solo el modo de decirlo.

**Preexistentes que hoy no se tocaron.** Siguen en el texto original, que la arquitectura declara que «las rondas cambian».
- 4.1 dice `base_time_scale` 6, y D-27 dice 4.
- La tabla de la sección 5 tiene 21 parámetros, con valores originales.
- D-09 dice «se prueba con valores conocidos en Node (fuera del repositorio)» y no está marcada como reemplazada en parte, aunque ahora las pruebas están en `tests/`.
- El plan, en la fase 1 de §4 y en otros puntos, habla de «pruebas en Node».

## 4. No cubierto

- No releí línea por línea las rondas de ajustes de las secciones 11 a 29 del plan. Solo busqué lo que choca con la fase 7.
- No comparé una a una las cifras históricas de esas rondas (por ejemplo 203 pruebas de Node) con el código.
- No repetí el control negativo, el muro de red independiente ni las zonas horarias. Me apoyo en mis informes de la vuelta 1 y la vuelta 2, y ni `js/` ni `tests/` cambiaron desde 269c06b.
- No probé la página en un celular ni en otros navegadores.

## 5. Pruebas recomendadas

Ninguna adicional.

## 6. Dudas para Antonella

1. D-03: ¿se deja «Hecha» y «Fase en curso: ninguna» hasta el informe de cierre, o se pone al día `CONTEXTO.md` §2 en cuanto el titular apruebe?
2. D-01 y D-02: si el titular quiere cerrarlos, necesitan texto exacto aprobado:
   - D-01: citar también 30.15 en `CONTEXTO.md` línea 29.
   - D-02: cambiar «los 21 parámetros» a «los parámetros» en la descripción de `config.js`.

## 7. Lecciones

Una lección para `docs/06-lecciones.md`, si Antonella la quiere. Un árbol de archivos con comentarios por línea guarda cifras viejas («21 parámetros», «interfaz oscura») aunque los nombres de archivo estén al día. Al cerrar, revisa las cifras de cada comentario del árbol, no solo la lista de archivos.

## 8. Guía leída

`GUIA_PROYECTOS.md` entera, líneas 1 a 2006 de 2006, en tres lecturas (1–700, 701–1350 y 1351–2006). También leí `docs/06-lecciones.md` completo (82 líneas). Apliqué las secciones 0 y 1 (contradicciones entre documentos), 2 (sin push, sin escribir fuera de lo permitido), F.1, F.2, F.4, H.1, H.3, H.5, H.7, K.4, L.2 y M.5. Sobre el reglamento del proyecto: `CLAUDE.md` 2.5, 2.11 y 2.17 coinciden con lo comprobado. No hay choque entre una regla del proyecto y la guía en este encargo.

## 9. Archivos y commits

No escribí archivos en el proyecto ni hice commits. Lo único que ejecuté fue la suite (`tests/run_tests.py`, que usa un perfil temporal fuera del repositorio) y Deno de solo lectura. `git status` queda limpio.

— Violeta · Testing y auditoría
