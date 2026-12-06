# CONTEXTO — Formateador de JSON (`json_formatter`)

Última actualización: 2026-12-06

## 1. Qué es

Página para pegar un JSON y dejarlo legible: lo formatea con sangría o lo minifica, ordena las claves si se pide, avisa del error con su línea y columna, y deja copiar o descargar el resultado. Usa un analizador propio que no cambia nada del contenido. Nada sale del navegador; recuerda las opciones y el último texto corto (`localStorage`).

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 5 del plan están hechas ([01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 4).
- Último paso terminado: migración de la documentación desde `PLAN.md` (2026-12-04, D-15).
- Siguiente paso: sin definir. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 5 del encargo 2: texto exacto de la arquitectura de Thiago entregado y presentado al titular |
| Vuelta | — |
| «Va» pendiente | Texto exacto de la sección de calidad de la arquitectura |
| Último agente lanzado | Thiago |
| Fecha | 2026-12-06 |

## 3. Pendiente del titular

- Las pruebas a mano listadas en [01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7 (celular, copiar y descargar, GitHub Pages, movimiento reducido, JSON real y JSON grande en el celular). La fase 5 las dejó para la persona dueña; sin registro en el PLAN.md original de si se hicieron.
- Brechas de la auditoría del repositorio del 2026-12-04 que afectan a este proyecto: pruebas en `tests/` (encargo 2, fase 5), textos en `js/texts.js` y CSP (sin encargo). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).

## 4. Decisiones abiertas

Ninguna registrada en el PLAN.md original. Ver [02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, valores de comprobación, riesgos y cierre |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Analizador, escritor y estadísticas de `json_tools.js`, y estructura de archivos |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Antes de cambiar algo, leer las reglas del repositorio ([CLAUDE.md](../CLAUDE.md)), este archivo y el plan.

## 7. Notas técnicas que no son obvias

- No se usa `JSON.parse`: el analizador es propio para no cambiar números grandes, orden de claves ni escapes (D-04).
- Si se sirve otra carpeta en el mismo puerto de `localhost` con un servidor que deja guardar copias, el navegador puede mostrar archivos viejos; `dev_server.py` no tiene ese problema (sección 7 del plan).
