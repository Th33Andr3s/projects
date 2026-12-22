# CONTEXTO — Formateador de código

Última actualización: 2026-12-21

## 1. Qué es

Una página para pegar código y dejarlo ordenado: CSS, HTML y SQL formateados o minificados, y cualquier otro texto limpio de espacios sobrantes. Nada sale del navegador. Proyecto del repositorio `projects`, con las reglas de `../CLAUDE.md` y de `GUIA_PROYECTOS.md`. El alcance, con su «Queda fuera», está en `docs/01-plan-de-trabajo.md`.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago. Las fases 1 a 5 figuran como hechas en el `PLAN.md` original (`docs/01-plan-de-trabajo.md`, sección 4).
- Último paso terminado (2026-12-04): documentación migrada desde `PLAN.md` a este archivo y a `docs/` (D-16).
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Vía | Ligera (encargo de textos legales; decisión del titular del 2026-12-21, «Opción 1») |
| Paso actual | Encargo de textos legales, fase 2 (autorizada por el titular el 2026-12-21; propuesta técnica de Thiago aprobada el 2026-12-22): nueva prueba de Violeta de la vuelta 3 terminada, con E-005 (Bajo) en `pdf_to_md`. El titular autorizó el 2026-12-22 su corrección fuera del tope de tres vueltas: toca la corrección de Damián y después una nueva prueba de Violeta solo de `pdf_to_md` |
| Vuelta | 3, la última, más una corrección de E-005 fuera del tope (autorizada por el titular el 2026-12-22, «Sí, autorizo la corrección de E-005») |
| «Va» pendiente | Ninguno hasta el informe de Violeta |
| Último agente lanzado | Violeta (aw:violeta), nueva prueba de la vuelta 3 de la fase 2 del encargo de textos legales, 2026-12-22; terminado, commits d497468 y 8152ff2, informe en `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-3-prueba.md`. Informe presentado al titular |
| Fecha | 2026-12-22 |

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

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 9 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- La carpeta se creó como `Code_Formatter` y se renombró a `code_formatter` en la fase 1 (D-01).
- Desfase de D-16, anotado al cerrar la fase 5 del encargo 2 (2026-12-06): D-16 dice que los comentarios de `js/formatters.js` citan «PLAN», pero ya citaban `03-arquitectura.md` («arquitectura 4.1» a «4.5») y desde esa fase están en inglés («architecture 4.1» a «4.5»). D-16 no se reescribe: es un registro de lo que se decidió el 2026-12-04.
