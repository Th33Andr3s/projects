# CONTEXTO — Calculadora de materiales (`materials_calculator`)

Última actualización: 2026-12-04

## 1. Qué es

Calculadora de cuánto material comprar para obras pequeñas con las presentaciones de Colombia: muro, concreto, pañete y pintura, y piso. Redondea hacia arriba a lo que se compra, permite ajustar el desperdicio y copiar la lista de compras. Solo recuerda los últimos valores (`localStorage`).

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 5 del plan están hechas ([01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 4).
- Último paso terminado: migración de la documentación desde `PLAN.md` (2026-12-04, D-11).
- Siguiente paso: sin definir. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 3 del encargo 2: Violeta da todo por bueno tras la vuelta 1; faltan decisiones del titular (nota D, H-mat-2) y los documentos de cierre |
| Vuelta | 1, terminada |
| «Va» pendiente | Ninguno |
| Último agente lanzado | Violeta |
| Fecha | 2026-12-04 |

## 3. Pendiente del titular

- Las pruebas a mano listadas en [01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7 (celular, GitHub Pages, movimiento reducido y comparación con la ferretería). La fase 5 las dejó para la persona dueña; sin registro en el PLAN.md original de si se hicieron.
- Brechas de la auditoría del repositorio del 2026-12-04 que afectan a este proyecto: pruebas en `tests/` (encargo 2, fase 3), textos en `js/texts.js` y CSP (sin encargo). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).

## 4. Decisiones abiertas

Ninguna registrada en el PLAN.md original. Ver [02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, valores de comprobación, riesgos y cierre |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Fórmulas y tablas de obra, y estructura de archivos |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Antes de cambiar algo, leer las reglas del repositorio ([CLAUDE.md](../CLAUDE.md)), este archivo y el plan.

## 7. Notas técnicas que no son obvias

- Rendimientos y dosificaciones viven en un solo lugar, `js/materials.js` (D-07); las tablas de referencia están en [03-arquitectura.md](./docs/03-arquitectura.md).
- Si se sirve otra carpeta en el mismo puerto de `localhost` con un servidor que deja guardar copias, el navegador puede mostrar archivos viejos; `dev_server.py` no tiene ese problema (sección 7 del plan).
