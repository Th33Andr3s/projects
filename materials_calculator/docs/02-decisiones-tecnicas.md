# Decisiones técnicas — Calculadora de materiales (`materials_calculator`)

Última actualización: 2026-12-21

Las decisiones D-01 a D-10 vienen de la sección «Decisiones tomadas» del `PLAN.md` original, en su orden y con su redacción. El PLAN.md no les ponía fecha: se usa la del commit que lo introdujo (`16e9251`, 2026-10-08). Cuando el PLAN.md daba el motivo o la consecuencia, van en su columna.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Stack:** HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-02 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Datos:** ninguno en servidor. Los últimos valores de cada pestaña en `localStorage` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-03 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Trabajos:** muro de ladrillo o bloque, concreto para losa, columna o viga, pañete y pintura de paredes, y piso de baldosa o cerámica | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-04 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Unidades:** medidas en metros y centímetros. Cemento en bultos de 50 kg, arena y grava en metros cúbicos, pintura en galones, pegante en bultos de 25 kg, boquilla en kilos, baldosa en cajas y piezas | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-05 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Redondeo:** lo que se compra por unidad se redondea hacia arriba (ladrillos, bultos, galones, cajas). La arena y la grava se muestran en m³ con dos decimales | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-06 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Desperdicio:** cada pestaña tiene un campo de desperdicio con un valor inicial habitual (5 % en muro y concreto, 10 % en pañete, pintura y piso), siempre visible y editable | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-07 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Tablas de obra:** rendimientos y dosificaciones en una sola tabla en `js/materials.js`, con sus valores de referencia anotados | Para ajustarlos sin tocar la pantalla | Sin registro en el PLAN.md original | — |
| D-08 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Lista de compras:** un botón por pestaña que copia la lista de materiales como texto, lista para pegar o enviar | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Estética:** propia, limpia y sobria, como las otras calculadoras, con acento naranja. Animación 3D sutil de fondo | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-10 | 2026-10-08 (commit; sin fecha en el PLAN.md) | **Idioma:** interfaz en español, con los nombres que se usan en Colombia (bulto, pañete, boquilla, tolete) | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | 2026-12-04 | **Migración de la documentación:** el `PLAN.md` se reparte en `CONTEXTO.md`, `docs/01-plan-de-trabajo.md`, `docs/02-decisiones-tecnicas.md` y `docs/03-arquitectura.md`, y se borra. El titular eligió migrar los 14 proyectos con `PLAN.md` a la vez: «Opcion 3». Después aprobó el plan del encargo: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y el registro de decisiones, obligatorios según la guía (F.4) | El `PLAN.md` deja de existir; git conserva el original | `PLAN.md` |
| D-12 | 2026-12-04 | **Encargo 2: pruebas en `tests/` y `CREDITS.md`.** Plan aprobado por el titular el 2026-12-04: «Sí, apruebo». Fase 1: `CREDITS.md` en los 14 proyectos. Las pruebas de la lógica de este proyecto van en la fase 3 del encargo. Cada fase se aprueba por separado | Auditoría del repositorio del 2026-12-04: pruebas fuera del repositorio y sin `CREDITS.md` (`GUIA_PROYECTOS.md` H.1.1 y F.5; `CLAUDE.md` 2.5) | Si una prueba descubre un fallo real, se presenta al titular como hallazgo; reorganizar el código para poder probarlo necesita su aprobación (guía G.1.3) | — |
| D-13 | 2026-12-21 | **Encargo de textos legales.** Plan aprobado por el titular el 2026-12-21: «Sí, apruébalo». Vía ligera para este proyecto («Opción 1»). Fase 1: los cambios de `CLAUDE.md` y los textos, que el titular aprueba con su texto exacto. Fase 2: `terms.html` y `privacy.html` en la raíz del proyecto, enlazados desde el pie. El plan está en la sección 4 de `docs/01-plan-de-trabajo.md` | La guía, F.7, pide condiciones del servicio y política de privacidad a todo proyecto que se publica, y este no las tenía | Los textos dicen exactamente lo que hace el proyecto, se revisan cuando cambie, y son una base técnica, no asesoría legal (F.7) | — |

## Decisiones abiertas

Ninguna registrada en el PLAN.md original.
