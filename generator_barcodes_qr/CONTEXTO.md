# CONTEXTO — Generador de códigos QR y de barras

Última actualización: 2026-12-06

## 1. Qué es

Una página para crear códigos QR (texto o enlace, Wi-Fi, contacto y WhatsApp) y códigos de barras (Code 128, EAN-13, EAN-8, UPC-A, Code 39 e ITF-14) y llevárselos en SVG o PNG, copiarlos o imprimirlos, también en una hoja de etiquetas. Los codificadores son propios y nada sale del navegador. Proyecto del repositorio `projects`, con las reglas de `../CLAUDE.md` y de `GUIA_PROYECTOS.md`. El alcance, con su «Queda fuera», está en `docs/01-plan-de-trabajo.md`.

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 4 figuran como hechas y la fase 5 como «Hecha, con pruebas a mano pendientes» en el `PLAN.md` original (`docs/01-plan-de-trabajo.md`, sección 4).
- Último paso terminado (2026-12-04): documentación migrada desde `PLAN.md` a este archivo y a `docs/` (D-12).
- Siguiente paso: sin registro en el PLAN.md original. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 5 del encargo 2: vuelta 1 probada por Violeta, H-01 a H-03 corregidos; falta la decisión sobre H-06 y el cierre |
| Vuelta | 1 |
| «Va» pendiente | Decisión sobre la cita de Thonky en `CREDITS.md` del generador (H-06) |
| Último agente lanzado | Violeta |
| Fecha | 2026-12-06 |

## 3. Pendiente del titular

- Las seis pruebas a mano de `docs/01-plan-de-trabajo.md` (sección 6, «Pruebas que solo se pueden hacer a mano»). La fase 5 las dejó expresamente para la persona dueña; la primera, leer los códigos con dos celulares, es la única que confirma la lectura con un lector real. El `PLAN.md` original no registra su resultado.

## 4. Decisiones abiertas

Ver `docs/02-decisiones-tecnicas.md`. Ninguna registrada en el `PLAN.md` original.

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| `README.md` | Qué es y cómo se ejecuta en local |
| `docs/01-plan-de-trabajo.md` | Visión, alcance, «Queda fuera», fases, cierre con el checklist de CLAUDE.md 2.11, pruebas hechas, desviaciones del plan, riesgos y registro de cambios |
| `docs/02-decisiones-tecnicas.md` | Decisiones tomadas y abiertas, y aprobaciones del titular |
| `docs/03-arquitectura.md` | Cómo se codifica cada código (secciones 4.1 a 4.6), diseño visual y animación, y estructura de archivos |

## 6. Cómo retomar el trabajo

Leer `GUIA_PROYECTOS.md`, `../CLAUDE.md`, este archivo y `docs/02-decisiones-tecnicas.md`.

Ejecución local: desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 9 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- La clave y el nombre de la red Wi-Fi, los datos de un contacto y el número de WhatsApp no se guardan nunca en `localStorage` (`docs/01-plan-de-trabajo.md`, 3.1.6).
- `Math.random` solo se usa en los valores de adorno de los cubos del fondo, y está dicho en un comentario del código.
