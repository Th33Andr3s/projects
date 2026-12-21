# Decisiones técnicas — Calculadora financiera

Última actualización: 2026-12-21

Las decisiones D-01 a D-10 vienen de la tabla «Decisiones tomadas» del `PLAN.md` original, en su orden. El PLAN.md no registra su fecha ni su motivo; la carpeta entró al repositorio el 2026-10-08 (commit `16e9251`).

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | Sin fecha en el PLAN.md | Stack: HTML, CSS, JS vanilla, Three.js, Font Awesome, SVG inline para el gráfico. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-02 | Sin fecha en el PLAN.md | Datos: ninguno en servidor. Los últimos valores de cada pestaña en `localStorage` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-03 | Sin fecha en el PLAN.md | Cálculos: cuota de préstamo con tabla de amortización, interés simple y compuesto, ahorro con aporte mensual, y conversión de tasas | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-04 | Sin fecha en el PLAN.md | Tasas: se escriben como **efectiva anual (E.A.)**, como se publican en Colombia. La app las convierte por dentro a la tasa del periodo. En la pestaña Tasas se puede partir de cualquiera | Como se publican en Colombia | Sin registro en el PLAN.md original | — |
| D-05 | Sin fecha en el PLAN.md | Moneda: pesos colombianos, `$ 1.250.000`, sin decimales. Los centavos solo se usan por dentro | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-06 | Sin fecha en el PLAN.md | Cuotas fijas (sistema francés), vencidas, un pago por mes | Es lo que usan los créditos de consumo y la mayoría de hipotecas | Sin registro en el PLAN.md original | — |
| D-07 | Sin fecha en el PLAN.md | Plazos en meses, hasta 480 (40 años). Un atajo muestra el equivalente en años | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-08 | Sin fecha en el PLAN.md | Redondeo: se calcula con decimales y se redondea solo al mostrar. En la tabla, el último abono se ajusta para que el saldo final sea exactamente cero | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | Sin fecha en el PLAN.md | Estética propia, limpia y sobria, como las otras calculadoras, con acento verde. Animación 3D sutil de fondo | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-10 | Sin fecha en el PLAN.md | Idioma: interfaz en español | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | 2026-12-04 | La documentación de este proyecto se migra de `PLAN.md` a `CONTEXTO.md` y `docs/`, junto con los otros 13 proyectos antiguos, en un solo encargo. El titular eligió migrar los 14 a la vez: «Opcion 3». Aprobó el plan del encargo: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: la guía exige `CONTEXTO.md` y registro de decisiones (F.4) | `PLAN.md` se borra; su contenido está en `CONTEXTO.md` y `docs/01` a `docs/03` | `PLAN.md` |
| D-12 | 2026-12-04 | **Encargo 2: pruebas en `tests/` y `CREDITS.md`.** Plan aprobado por el titular el 2026-12-04: «Sí, apruebo». Fase 1: `CREDITS.md` en los 14 proyectos. Las pruebas de la lógica de este proyecto van en la fase 3 del encargo. Cada fase se aprueba por separado | Auditoría del repositorio del 2026-12-04: pruebas fuera del repositorio y sin `CREDITS.md` (`GUIA_PROYECTOS.md` H.1.1 y F.5; `CLAUDE.md` 2.5) | Si una prueba descubre un fallo real, se presenta al titular como hallazgo; reorganizar el código para poder probarlo necesita su aprobación (guía G.1.3) | — |
| D-13 | 2026-12-21 | **Encargo de textos legales.** Plan aprobado por el titular el 2026-12-21: «Sí, apruébalo». Vía ligera para este proyecto («Opción 1»). Fase 1: los cambios de `CLAUDE.md` y los textos, que el titular aprueba con su texto exacto. Fase 2: `terms.html` y `privacy.html` en la raíz del proyecto, enlazados desde el pie. El plan está en la sección 4 de `docs/01-plan-de-trabajo.md` | La guía, F.7, pide condiciones del servicio y política de privacidad a todo proyecto que se publica, y este no las tenía | Los textos dicen exactamente lo que hace el proyecto, se revisan cuando cambie, y son una base técnica, no asesoría legal (F.7) | — |

## Decisiones abiertas

Sin registro en el PLAN.md original.
