# Decisiones técnicas — Formateador de código

Última actualización: 2026-12-04

Registro de decisiones y aprobaciones del titular (guía F.4, plantilla 20.3). Las decisiones D-01 a D-15 vienen del `PLAN.md` original (nota de cabecera y sección 2, «Decisiones tomadas»), con su redacción. Su fecha es la del único commit que introdujo el proyecto (227b178, 2026-10-10), porque el `PLAN.md` no fecha cada decisión. El `PLAN.md` no registraba motivo ni consecuencia por separado: donde la redacción original los incluía, se conservan en la misma celda.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-10 | **Nombre de la carpeta.** La carpeta se creó como `Code_Formatter` y en la Fase 1 se renombró a `code_formatter`, que es el nombre que usa el plan, el portal y la tabla 2.12 de CLAUDE.md | CLAUDE.md 1.3 pide snake_case en minúscula para carpetas y archivos, y 2.7 recuerda que GitHub Pages distingue mayúsculas en las direcciones | Sin registro en el PLAN.md original | — |
| D-02 | 2026-10-10 | **Stack:** HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-03 | 2026-10-10 | **Datos:** ninguno en servidor. Las opciones y el último texto en `localStorage` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-04 | 2026-10-10 | **Lenguajes:** **CSS**, **HTML** y **SQL**, cada uno con su formateador propio basado en un tokenizador (ver `03-arquitectura.md`, sección 4), más **Texto** para cualquier otra cosa (solo limpieza de espacios) | Elegidos porque se pueden formatear con seguridad sin entender toda su gramática: basta con respetar cadenas y comentarios y conocer sus bloques | Sin registro en el PLAN.md original | — |
| D-05 | 2026-10-10 | **Regla de oro:** el formateador nunca cambia el contenido, solo los espacios. Cadenas, comentarios, nombres, valores y atributos salen exactamente como entraron; en HTML tampoco se toca lo que hay dentro de `<pre>`, `<textarea>`, `<script>` y `<style>`. La única excepción es SQL, que pone las palabras clave en mayúscula (opción, activada por defecto) | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-06 | 2026-10-10 | **Detección:** al pegar, la lista de lenguaje queda en **Detectar** y la página adivina (`03-arquitectura.md`, 4.5). La persona puede fijar el lenguaje a mano, y esa elección se recuerda mientras no se vacíe la entrada | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-07 | 2026-10-10 | **Modos:** **Formateado** y **Minificado**, con dos botones tipo pestaña. Minificado quita todo el espacio que no cambia el significado; en Texto está desactivado | En Texto no hay forma segura de saber qué espacios sobran | Sin registro en el PLAN.md original | — |
| D-08 | 2026-10-10 | **Sangría:** 2 espacios (por defecto), 4 espacios o tabulación | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | 2026-10-10 | **Limpieza común:** en todos los lenguajes, al formatear: espacios al final de cada línea fuera, saltos de línea `\r\n` y `\r` pasan a `\n`, nunca más de una línea en blanco seguida, y el resultado termina sin salto de línea final | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-10 | 2026-10-10 | **Avisos:** lo que el formateador no entiende no detiene nada: se formatea lo que se puede y se muestra un aviso con la línea ("Aviso: hay una llave sin cerrar desde la línea 14"). Como mucho se muestra un aviso, el primero | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-11 | 2026-10-10 | **Resultado en vivo:** igual que en el Formateador de JSON: se recalcula 150 ms después de dejar de escribir; entrada de hasta 2 MB y resultado de hasta 20.000 líneas en pantalla (más allá, un aviso, y Copiar y Descargar entregan el resultado completo) | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-12 | 2026-10-10 | **Copiar y descargar:** **Copiar** copia el resultado; si el navegador no deja, lo selecciona y avisa. **Descargar** guarda el archivo con la extensión del lenguaje: `resultado.css`, `resultado.html`, `resultado.sql` o `resultado.txt` | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-13 | 2026-10-10 | **Estadísticas:** bajo el resultado: lenguaje, tamaño de entrada y de salida, y líneas del resultado | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-14 | 2026-10-10 | **Estética:** la misma del Formateador de JSON (misma pantalla, cuadros monoespaciados, entrada y resultado lado a lado en pantallas anchas), con acento ámbar para distinguirlo. Animación 3D sutil de fondo | Acento ámbar para distinguirlo del Formateador de JSON | Sin registro en el PLAN.md original | — |
| D-15 | 2026-10-10 | **Idioma:** interfaz en español. Los avisos son propios, iguales en cualquier navegador | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-16 | 2026-12-04 | **Migración de la documentación.** El contenido de `PLAN.md` pasa a `CONTEXTO.md`, `docs/01-plan-de-trabajo.md`, `docs/02-decisiones-tecnicas.md` y `docs/03-arquitectura.md`, y `PLAN.md` se borra (git conserva el original). Se migran los 14 proyectos antiguos a la vez. Elección del titular el 2026-12-04: «Opcion 3». Aprobación del plan del encargo el 2026-12-04: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y registro de decisiones, obligatorios según `GUIA_PROYECTOS.md` F.4 | Las referencias del código a «PLAN» (comentarios de `js/formatters.js`) quedan apuntando a un archivo que ya no existe; las secciones 4.1 a 4.6 conservan su número en `03-arquitectura.md` | — |

## Decisiones abiertas

Ninguna registrada en el `PLAN.md` original.
