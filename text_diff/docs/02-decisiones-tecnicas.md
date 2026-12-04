# Decisiones técnicas — Comparador de textos

Última actualización: 2026-12-04

Registro de decisiones y aprobaciones del titular (guía F.4, plantilla 20.3). Las decisiones D-01 a D-15 vienen del `PLAN.md` original (sección 2, «Decisiones tomadas»), con su redacción. Su fecha es la del único commit que introdujo el proyecto (227b178, 2026-10-10), porque el `PLAN.md` no fecha cada decisión. El `PLAN.md` no registraba motivo ni consecuencia por separado: donde la redacción original los incluía, se conservan en su celda.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-10 | **Stack:** HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-02 | 2026-10-10 | **Datos:** ninguno en servidor. Las opciones y los dos textos en `localStorage` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-03 | 2026-10-10 | **Unidad de comparación: líneas.** Dentro de cada par de líneas que cambió se comparan además las **palabras**, para resaltar solo lo distinto (`03-arquitectura.md`, 4.3) | Es lo que la gente espera de un comparador y lo que entiende el formato `diff` | Sin registro en el PLAN.md original | — |
| D-04 | 2026-10-10 | **Algoritmo:** el de **Myers** (el mismo de Git y de la mayoría de editores). Escrito a mano en `js/diff_tools.js`, sin librerías, en una sola función para líneas y para palabras | Da la lista de cambios más corta y es rápido en textos parecidos, que es el caso normal | Sin registro en el PLAN.md original | — |
| D-05 | 2026-10-10 | **Regla de oro:** lo que se muestra es el texto tal cual. Las opciones de ignorar espacios o mayúsculas solo cambian cómo se decide si dos líneas son iguales; en pantalla y en el `diff` descargado las líneas salen exactamente como se escribieron | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-06 | 2026-10-10 | **Vistas:** **Unificada** (una sola columna con `−` y `+`, como en Git) y **Lado a lado** (antes a la izquierda, después a la derecha, con las líneas emparejadas), con dos botones tipo pestaña. En pantallas angostas la primera vez se abre Unificada; la elección se recuerda | En pantallas angostas Unificada se lee mejor | Sin registro en el PLAN.md original | — |
| D-07 | 2026-10-10 | **Solo cambios:** casilla que esconde las líneas iguales, dejando tres de contexto alrededor de cada cambio y un renglón plegado "12 líneas iguales" que se despliega con un toque | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-08 | 2026-10-10 | **Opciones de comparación:** **Ignorar espacios** (al inicio y al final de la línea, y varios seguidos cuentan como uno) e **Ignorar mayúsculas**. Las dos apagadas por defecto | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | 2026-10-10 | **Navegación:** botones **Anterior** y **Siguiente** con el contador "Cambio 2 de 7". Llevan el cambio a la vista y lo marcan | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-10 | 2026-10-10 | **Entradas:** cada cuadro tiene su botón **Abrir archivo** (se lee en el navegador, no se sube a ningún lado) y entre los dos hay **Intercambiar**, que cambia uno por otro. Botón **Limpiar** que vacía los dos | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | 2026-10-10 | **Resultado en vivo:** se recalcula 200 ms después de dejar de escribir en cualquiera de los dos cuadros. Hasta 1 MB y 20.000 líneas por cuadro; hasta 5.000 renglones dibujados (más allá, un aviso que recomienda "Solo cambios", Copiar o Descargar, que entregan el resultado completo) | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-12 | 2026-10-10 | **Copiar y descargar:** **Copiar** copia el `diff` en formato unificado estándar (`03-arquitectura.md`, 4.6); si el navegador no deja, lo muestra en un cuadro seleccionado y avisa. **Descargar** guarda `diferencias.diff` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-13 | 2026-10-10 | **Estadísticas:** bajo las opciones: "3 cambios · +5 líneas · −2 líneas · 40 iguales", o "Los dos textos son iguales" en verde (y "iguales salvo espacios" o "salvo mayúsculas" si solo las opciones los igualan) | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-14 | 2026-10-10 | **Estética:** la misma de los dos formateadores (tarjeta oscura, cuadros monoespaciados, pestañas), con acento azul para distinguirlo. El verde y el rojo quedan reservados para agregado y quitado, y nunca son la única señal: siempre van con `+`, `−` y texto para lectores de pantalla. Animación 3D sutil de fondo | Acento azul para distinguirlo de los formateadores | Sin registro en el PLAN.md original | — |
| D-15 | 2026-10-10 | **Idioma:** interfaz en español. Los nombres de archivo del `diff` son `antes` y `después`, sin tilde (`despues`) | Para que no den problemas en ninguna herramienta | Sin registro en el PLAN.md original | — |
| D-16 | 2026-12-04 | **Migración de la documentación.** El contenido de `PLAN.md` pasa a `CONTEXTO.md`, `docs/01-plan-de-trabajo.md`, `docs/02-decisiones-tecnicas.md` y `docs/03-arquitectura.md`, y `PLAN.md` se borra (git conserva el original). Se migran los 14 proyectos antiguos a la vez. Elección del titular el 2026-12-04: «Opcion 3». Aprobación del plan del encargo el 2026-12-04: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y registro de decisiones, obligatorios según `GUIA_PROYECTOS.md` F.4 | Las secciones 4.1 a 4.7 conservan su número en `03-arquitectura.md` | — |

## Decisiones abiertas

Ninguna registrada en el `PLAN.md` original.
