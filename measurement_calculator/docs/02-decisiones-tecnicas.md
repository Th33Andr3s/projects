# Decisiones técnicas — Calculadora de medidas (`measurement_calculator`)

Última actualización: 2026-12-21

Registro de decisiones (plantilla 20.3 de `GUIA_PROYECTOS.md`). D-01 a D-10 vienen de la sección «Decisiones tomadas» del `PLAN.md` original, en su orden y con su redacción. El PLAN.md no las fecha: la fecha es la del commit que las introdujo. El PLAN.md tenía dos filas con el tema «Datos» (D-02 y D-06); se conservan las dos.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-08 (commit 16e9251) | Stack: HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-02 | 2026-10-08 (commit 16e9251) | Datos: ninguno en servidor. Solo la última conversión en `localStorage` | Sin registro en el PLAN.md original | Clave única `measurement_calculator_last` | — |
| D-03 | 2026-10-08 (commit 16e9251) | Pantalla: un valor y dos unidades, con resultado al instante e intercambio de unidades | Sin registro en el PLAN.md original | Sin botón "Convertir" | — |
| D-04 | 2026-10-08 (commit 16e9251) | Magnitudes: longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión | Sin registro en el PLAN.md original | Detalle en 03-arquitectura.md | — |
| D-05 | 2026-10-08 (commit 16e9251) | Cocina: dos partes: unidades de volumen de cocina (taza, cucharada…) y conversión volumen a gramos por ingrediente, con densidades aproximadas | Sin registro en el PLAN.md original | La pantalla avisa que son aproximadas | — |
| D-06 | 2026-10-08 (commit 16e9251) | Datos (magnitud): unidades decimales (KB, MB, GB, TB, base 1000) y binarias (KiB, MiB, GiB, TiB, base 1024) en la misma lista, con su nombre claro | Evitar la confusión entre GB y GiB (riesgo del plan) | Sin registro en el PLAN.md original | — |
| D-07 | 2026-10-08 (commit 16e9251) | Cálculo: cada unidad se define por su factor respecto a una unidad base; la temperatura, que no es proporcional, con fórmulas propias | Agregar una unidad es agregar una línea | Tabla única en `js/units.js` | — |
| D-08 | 2026-10-08 (commit 16e9251) | Números: hasta 6 cifras significativas, sin ceros sobrantes, separadores en español. La coma y el punto valen como decimal al escribir | Sin registro en el PLAN.md original | Detalle en 03-arquitectura.md, 2.4 | — |
| D-09 | 2026-10-08 (commit 16e9251) | Estética: propia, limpia y sobria, como el generador de contraseñas pero con acento azul para distinguirlos. Animación 3D sutil de fondo | Distinguirlo del generador de contraseñas | Sin registro en el PLAN.md original | — |
| D-10 | 2026-10-08 (commit 16e9251) | Idioma: interfaz en español. Nombres de unidades en español con su símbolo | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | 2026-12-04 | La documentación pasa de `PLAN.md` a `CONTEXTO.md` y `docs/` (estructura de CLAUDE.md 2.5 y guía F.4), en un solo encargo para los 14 proyectos antiguos. Textos literales del titular: «Opcion 3» (migrar los 14 a la vez) y «Sí, apruebo» (plan del encargo) | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y el registro de decisiones, obligatorios en la guía | Se borra `PLAN.md`; su contenido está en estos documentos y el original queda en el historial de git | `PLAN.md` |
| D-12 | 2026-12-04 | **Encargo 2: pruebas en `tests/` y `CREDITS.md`.** Plan aprobado por el titular el 2026-12-04: «Sí, apruebo». Fase 1: `CREDITS.md` en los 14 proyectos. Las pruebas de la lógica de este proyecto van en la fase 3 del encargo. Cada fase se aprueba por separado | Auditoría del repositorio del 2026-12-04: pruebas fuera del repositorio y sin `CREDITS.md` (`GUIA_PROYECTOS.md` H.1.1 y F.5; `CLAUDE.md` 2.5) | Si una prueba descubre un fallo real, se presenta al titular como hallazgo; reorganizar el código para poder probarlo necesita su aprobación (guía G.1.3) | — |
| D-13 | 2026-12-21 | **Encargo de textos legales.** Plan aprobado por el titular el 2026-12-21: «Sí, apruébalo». Vía ligera para este proyecto («Opción 1»). Fase 1: los cambios de `CLAUDE.md` y los textos, que el titular aprueba con su texto exacto. Fase 2: `terms.html` y `privacy.html` en la raíz del proyecto, enlazados desde el pie. El plan está en la sección 4 de `docs/01-plan-de-trabajo.md` | La guía, F.7, pide condiciones del servicio y política de privacidad a todo proyecto que se publica, y este no las tenía | Los textos dicen exactamente lo que hace el proyecto, se revisan cuando cambie, y son una base técnica, no asesoría legal (F.7) | — |

## Decisiones abiertas

Sin registro en el PLAN.md original.
