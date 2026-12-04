# CONTEXTO — Formateador de código

Última actualización: 2026-12-04

## 1. Qué es

Una página para pegar código y dejarlo ordenado: CSS, HTML y SQL formateados o minificados, y cualquier otro texto limpio de espacios sobrantes. Nada sale del navegador. Proyecto del repositorio `projects`, con las reglas de `../CLAUDE.md` y de `GUIA_PROYECTOS.md`. El alcance, con su «Queda fuera», está en `docs/01-plan-de-trabajo.md`.

## 2. Estado actual

- Fase en curso: ninguna. Las fases 1 a 5 figuran como hechas en el `PLAN.md` original (`docs/01-plan-de-trabajo.md`, sección 4).
- Último paso terminado (2026-12-04): documentación migrada desde `PLAN.md` a este archivo y a `docs/` (D-16).
- Siguiente paso: sin registro en el PLAN.md original. Lo decide el titular.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Ninguna fase en curso |
| Vuelta | — |
| «va» pendiente | Ninguno |
| Último agente lanzado | Ninguno en este proyecto. Documentación migrada desde `PLAN.md` el 2026-12-04 (D-16) |
| Fecha | 2026-12-04 |

## 3. Pendiente del titular

- Las seis pruebas a mano de `docs/01-plan-de-trabajo.md` (sección 6, «Pruebas que solo se pueden hacer a mano»): el `PLAN.md` original no registra su resultado, aunque marca la fase 5 (que incluía la prueba en celular y en GitHub Pages) como hecha.

## 4. Decisiones abiertas

Ver `docs/02-decisiones-tecnicas.md`. Ninguna registrada en el `PLAN.md` original.

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| `README.md` | Qué es y cómo se ejecuta en local |
| `docs/01-plan-de-trabajo.md` | Visión, alcance, «Queda fuera», fases, cierre con el checklist de CLAUDE.md 2.11, riesgos y registro de cambios |
| `docs/02-decisiones-tecnicas.md` | Decisiones tomadas y abiertas, y aprobaciones del titular |
| `docs/03-arquitectura.md` | Cómo se formatea cada lenguaje (secciones 4.1 a 4.6), diseño visual y animación, y estructura de archivos |

## 6. Cómo retomar el trabajo

Leer `GUIA_PROYECTOS.md`, `../CLAUDE.md`, este archivo y `docs/02-decisiones-tecnicas.md`.

Ejecución local: desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas: sin registro en el PLAN.md original de cómo ejecutarlas. El proyecto no tiene carpeta `tests/`; el `PLAN.md` cita unas 190 comprobaciones automáticas, pero no dice dónde están ni con qué se ejecutan.

## 7. Notas técnicas que no son obvias

- Los comentarios de `js/formatters.js` citan «PLAN.md, sección 4.6» y «PLAN 4.1», «PLAN 4.2», «PLAN 4.3», «PLAN 4.4» y «PLAN 4.5». Ese texto está ahora en `docs/03-arquitectura.md`, con los mismos números de sección. Los comentarios no se cambiaron en la migración, porque no se toca código.
- La carpeta se creó como `Code_Formatter` y se renombró a `code_formatter` en la fase 1 (D-01).
