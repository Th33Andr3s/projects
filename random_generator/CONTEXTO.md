# CONTEXTO — Generador aleatorio (`random_generator`)

Última actualización: 2026-12-04

## 1. Qué es

Página para dejar algo al azar de forma justa: números en un rango, elegir de una lista, mezclarla o repartirla en equipos, y tirar dados o monedas. Usa `crypto.getRandomValues` con muestreo por rechazo, nunca `Math.random` para decidir. Nada sale del navegador; recuerda opciones, lista e historial (`localStorage`).

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 5 del plan están hechas ([01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 4).
- Último paso terminado: migración de la documentación desde `PLAN.md` (2026-12-04, D-13).
- Siguiente paso: sin definir. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Ninguno: no hay fase en curso |
| Vuelta | — |
| «va» pendiente | Ninguno |
| Último agente lanzado | Antonella (migración de la documentación) |
| Fecha | 2026-12-04 |

## 3. Pendiente del titular

- Las pruebas a mano listadas en [01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7: sin registro en el PLAN.md original de si se hicieron.
- Brechas de la auditoría del repositorio del 2026-12-04 que afectan a este proyecto y quedan para encargos aparte: pruebas en `tests/`, textos en `js/texts.js`, `CREDITS.md` y CSP.

## 4. Decisiones abiertas

Ninguna registrada en el PLAN.md original. Ver [02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, «Queda fuera», fases, valores de comprobación, riesgos y cierre |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Lógica de azar de `random_tools.js` y estructura de archivos |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Antes de cambiar algo, leer las reglas del repositorio ([CLAUDE.md](../CLAUDE.md)), este archivo y el plan.

## 7. Notas técnicas que no son obvias

- Toda la lógica de azar recibe la fuente como parámetro (D-03), para probarla con una fuente fija.
- La mezcla del rango entero en «Sin repetir» se usa con rangos de 2.000 valores o menos ([03-arquitectura.md](./docs/03-arquitectura.md), sección 1.2). La tabla de riesgos del plan describe otro criterio; ver la nota en su sección 6.
- `Math.random` solo se usa en los valores de adorno de la animación, nunca para el resultado (sección 7 del plan).
