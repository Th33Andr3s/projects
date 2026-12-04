# CONTEXTO — Lista de tareas (`to_do_list`)

Última actualización: 2026-12-04

## 1. Qué es

Lista de tareas personal de una sola pantalla: título y, si se quiere, fecha límite, prioridad y nota. Las pendientes se agrupan solas por cuándo tocan y las hechas quedan plegadas al final. Se guarda solo en el navegador (`localStorage`), con Exportar e Importar en JSON como respaldo.

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 5 del plan están hechas ([01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 4).
- Último paso terminado: migración de la documentación desde `PLAN.md` (2026-12-04, D-16).
- Siguiente paso: sin definir. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 4 del encargo 2: Damián implementa (arquitectura escrita por Thiago, commits 98590d5, d9a04a3, a964954 y 3bc4220) |
| Vuelta | — |
| «Va» pendiente | Ninguno de la cadena; aparte, la línea de `CREDITS.md` del árbol de la arquitectura |
| Último agente lanzado | Damián |
| Fecha | 2026-12-04 |

## 3. Pendiente del titular

- Las pruebas a mano listadas en [01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7: sin registro en el PLAN.md original de si se hicieron.
- Brechas de la auditoría del repositorio del 2026-12-04 que afectan a este proyecto: pruebas en `tests/` (encargo 2, fase 4), textos en `js/texts.js` y CSP (sin encargo). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).

## 4. Decisiones abiertas

Ninguna registrada en el PLAN.md original. Ver [02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, «Queda fuera», fases, criterios, riesgos y cierre |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Funciones de `task_tools.js` y estructura de archivos |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Antes de cambiar algo, leer las reglas del repositorio ([CLAUDE.md](../CLAUDE.md)), este archivo y el plan.

## 7. Notas técnicas que no son obvias

- Las fechas son claves `"AAAA-MM-DD"` sin hora ni zona horaria (D-13); ver también el riesgo de zona horaria en [01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 6.
- Con la página abierta de un día para otro, "hoy" se recalcula al volver a la pestaña y cada minuto mientras está visible (sección 6 del plan).
