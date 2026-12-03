# Decisiones técnicas — Convertidor de PDF a Markdown

Última actualización: 2026-12-02

Registro de decisiones y aprobaciones del titular (guía F.4, plantilla 20.3). Las aprobaciones se citan con fecha y texto literal.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-12-02 | Se alinea `../CLAUDE.md` con `GUIA_PROYECTOS.md` en siete puntos: A1, git con `add` y `commit` solo en `main`; A2, `CONTEXTO.md`, `CREDITS.md` y `docs/` en la estructura de cada proyecto; A3, carpeta `tests/`; A4, textos de JavaScript en `js/texts.js`; A5, checklist con pruebas, documentos y créditos; A6, contraste WCAG AA medido en 1.5; A7, la guía gana si hay choque. Aprobado: «Sí, apruebo A1-A7» | Las reglas del repositorio chocaban con la guía (D-62, D-64) | Aplica a todo el repositorio `projects`. Para que `docs/` siga la guía (F.4), se añadió a 1.3 una excepción a snake_case en sus nombres. Los proyectos anteriores conservan su `PLAN.md` hasta que se migren por encargo | — |
| D-02 | 2026-12-02 | Los comentarios del código de `pdf_to_md` van en inglés. Aprobado: «Opción 1, inglés» | Cumple G.2 sin mezclar idiomas dentro del proyecto, que es independiente de los demás | `../CLAUDE.md` 1.2 recoge la excepción. Los otros proyectos siguen comentando en español | A-01 |
| D-03 | 2026-12-02 | Los nombres dentro del JavaScript de `pdf_to_md` siguen el estilo propio del lenguaje: camelCase en funciones y variables, PascalCase en clases, UPPER_SNAKE_CASE en constantes. Archivos, carpetas, clases CSS, ids y claves de almacenamiento siguen en snake_case. Aprobado: «Opción 1» (a la pregunta B2) | Cumple G.2 sin mezclar estilos dentro del proyecto | `../CLAUDE.md` 1.3 recoge la excepción. Los otros proyectos siguen en snake_case | A-02 |
| D-04 | 2026-12-02 | El repositorio sigue bajo la licencia MIT, a nombre del titular legal, «Andrés Felipe Olaya Cadena» (F.6). El pie de copyright de las páginas conserva el nombre de la marca. Aprobado: «Opción 2» (a la pregunta B3) | Respeta la elección de la MIT y usa el nombre legal en los documentos legales | Cambian `../LICENSE`, la sección «Licencia» de `../README.md` y 2.16 de `../CLAUDE.md`. `pdf_to_md` no lleva `LICENSE` propio. Es una recomendación técnica, no asesoría legal | A-03 |
| D-05 | 2026-12-02 | Se confirma el resumen de entendimiento de la entrevista, incluido lo marcado como «lectura mía», con un ajuste: conservar negritas y cursivas y unir palabras partidas entre líneas es una aproximación, como las tablas, no un requisito estricto. El plan lleva una estimación de tiempo rotulada como tal, con supuestos y margen. Aprobado: «Confirmo el resumen, incluido lo que marcaste como lectura mía, con un ajuste: las negritas, cursivas y palabras partidas son una aproximación, como las tablas, no un requisito estricto. En el plan incluye una estimación de tiempo rotulada como tal, con supuestos y margen.» | Cierra la entrevista (guía B, plantilla 20.1) | Se redacta `docs/01-plan-de-trabajo.md` con las respuestas de `CONTEXTO.md` | — |
| D-06 | 2026-12-02 | Se aprueba el plan de trabajo (`01-plan-de-trabajo.md`): tres fases, requisitos RF-01 a RF-16 y RNF-01 a RNF-10, «Queda fuera» y estimación de tiempo. Arranca la fase 1 con la propuesta de Thiago (paso 1.1). Las fases 2 y 3 se aprueban aparte. Aprobado, en respuesta a «¿Apruebas el plan de trabajo, con sus tres fases y la estimación?»: «Confirmo el resumen, incluido lo que marcaste como lectura mía, con un ajuste: las negritas, cursivas y palabras partidas son una aproximación, como las tablas, no un requisito estricto. En el plan incluye una estimación de tiempo rotulada como tal, con supuestos y margen. Aprobado» | Cierra el paso 1 de la cadena | Se lanza a Thiago para la propuesta técnica y de diseño de la fase 1 | — |

## Decisiones abiertas

| ID | Tema | Opciones | Recomendación | Cuándo hay que decidir |
|---|---|---|---|---|
| A-01 | RESUELTA el 2026-12-02: ver D-02 | — | — | — |
| A-02 | RESUELTA el 2026-12-02: ver D-03 | — | — | — |
| A-03 | RESUELTA el 2026-12-02: ver D-04 | — | — | — |
| A-04 | Formateador y análisis estático sin npm (B4, G.3) | La propone Thiago | — | En la propuesta técnica |
| A-05 | Librería para leer PDF en el navegador (W-46). Fuera del stack de `../CLAUDE.md` 2.2 y 2.3 | La propone Thiago, por CDN con versión fija. El titular autorizó que se proponga: «Opción 1» (2026-12-02). No es la aprobación de una librería concreta | — | En la propuesta técnica. Si se aprueba, se agrega a 2.3 de `../CLAUDE.md` y a `CREDITS.md` |
