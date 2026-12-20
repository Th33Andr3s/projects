# Consulta de avisos de seguridad antes del cierre de la fase 9

Fecha: 2026-12-20. Violeta. Consulta de solo lectura, sin descargar nada y sin cambiar código.
Regla: `CLAUDE.md` 2.3 (commit `c9eb864`): consultar los avisos de las librerías con versión fija, en más de una base, al subir una versión y al cerrar cada encargo. Autorizada por el titular el 2026-12-20: «Sí, lanza a Violeta con la consulta de avisos».
Informes anteriores: `2026-12-20-auditoria-avisos-cdn.md` y `2026-12-20-auditoria-avisos-lottie-supabase-pdfjs.md`.

## 1. Resumen

**Ningún aviso afecta a las cinco versiones fijadas.** No hay nada que presentar al titular como bloqueo. Hay dos avisos que conviene conocer, ya recogidos en los informes anteriores: ninguno aplica a la versión en uso.

| Librería (versión fijada) | Avisos encontrados | ¿Afecta a la versión fijada? |
|---|---|---|
| Font Awesome 6.7.2 | Ninguno | No |
| Three.js 0.170.0 | GHSA-fq6p-x6j3-cmmq (CVE-2020-28496, denegación de servicio, alta), versiones anteriores a 0.125.0 | No |
| Lottie 2.0.12 | MAL-2024-10301 / SNYK-JS-LOTTIEFILESLOTTIEPLAYER-8310516: código malicioso en las versiones 2.0.5, 2.0.6 y 2.0.7 (octubre de 2024) | No |
| Supabase 2.45.4 | Ninguno | No |
| pdf.js 6.5.438 | GHSA-hq66-cqwq-w95j (CVE-2026-16633, alta): afecta de 5.6.83 a antes de 6.2.108; también GHSA-wgrm-67xf-hhpq (2024) y GHSA-7jg2-jgv3-fmr4 (2022) | No |

Los rangos de GHSA-fq6p-x6j3-cmmq, MAL-2024-10301 y GHSA-hq66-cqwq-w95j los comprobé en la ficha de cada aviso en la consulta anterior de hoy (informes citados arriba); en esta vuelta no volví a abrir esas fichas, solo repetí las búsquedas.

## 2. Qué consulté en esta vuelta (comprobado)

| Librería | GitHub (avisos del repositorio) | GitHub Advisory Database (filtro por paquete npm) | OSV | Snyk |
|---|---|---|---|---|
| Font Awesome | Ninguno publicado | 0 | Sin resultados | 0 vulnerabilidades directas; 6.7.2 con 0 |
| Three.js | Ninguno publicado | 0 (ver nota) | 1 entrada: GHSA-fq6p-x6j3-cmmq (2021) | Sin vulnerabilidades directas para 0.170.0 |
| Lottie | Ninguno publicado | 0 | 1 entrada: MAL-2024-10301 (31 oct 2024) | 1: código malicioso en `>=2.0.5 <2.0.8`; 2.0.12 con 0 |
| Supabase | Ninguno publicado | 0 | Sin resultados | 0 vulnerabilidades directas; no mostró la fila de 2.45.4 (ver nota) |
| pdf.js | 2: GHSA-hq66-cqwq-w95j (28 jul 2026) y GHSA-wgrm-67xf-hhpq (6 may 2024), ambos altos | 0 (ver nota) | 3: las dos anteriores y GHSA-7jg2-jgv3-fmr4 (2022) | 3 en total; «ninguna afecta a la última versión (6.5.438)» |

Notas sobre la calidad de las consultas:
- **El filtro por paquete de la GitHub Advisory Database no es fiable en esta consulta.** Dio 0 para `three` y 0 para `pdfjs-dist`, aunque OSV y el propio repositorio de GitHub sí listan avisos de esos paquetes. En el caso de pdf.js la página avisó de un error de carga. Por eso lo tomo como una base que no aporta, no como una confirmación de «sin avisos».
- **Supabase.** Snyk no mostró la fila de 2.45.4, solo que la última versión (2.120.1) no tiene vulnerabilidades. La conclusión se apoya en GitHub y OSV, que no listan ningún aviso del paquete, y en Snyk, que no lista ninguna vulnerabilidad para él.
- **Una sola base por defecto no basta, pero aquí coinciden.** Para cada librería, al menos dos bases independientes (repositorio de GitHub, OSV, Snyk) dan el mismo resultado.
- **Versiones más nuevas.** Snyk indica como últimas versiones: Three.js 0.187.0, Supabase 2.120.1 y pdf.js 6.5.438 (la fijada es la última). No son avisos; solo dato de contexto, y subir versión es decisión del titular (2.3).

## 3. Versiones en el repositorio (comprobado con búsqueda en archivos)

En archivos `.html` y `.js` de todo el repositorio, solo las versiones fijadas: `three@0.170.0` (35 apariciones), `font-awesome/6.7.2` (19), `lottie-player@2.0.12` (1), `supabase-js@2.45.4` (2) y `pdfjs-dist@6.5.438` (6). No hay otras versiones de ninguna. Las cifras bajan frente a mis informes anteriores porque aquellos contaban también archivos `.md`; no cambió nada en el código.

## 4. No cubierto

- Leí las páginas con una herramienta de lectura web que las resume, no los datos en bruto.
- Un aviso muy reciente puede no estar aún en las bases.
- No consulté los sitios propios de las librerías, solo GitHub, OSV y Snyk.
- No comprobé qué archivo sirve hoy cada CDN para cada URL (eso lo vigila la huella, hoy solo en `password_generator`).
- No ejecuté ninguna prueba del proyecto: esta consulta no las cubre.
- Inter (Google Fonts) no tiene versión fija en 2.3 y queda fuera del encargo.

## 5. Observación para el cierre

Los cierres de las fases 7 (`6a32b19`) y 8 (`a706956`) fueron posteriores a la regla y no llevan esta consulta (dato del encargo). Esta consulta cubre el estado actual de las cinco librerías, que no cambiaron de versión desde entonces (sección 3), así que el resultado vale también para esos cierres. Es una lectura de hoy, no una comprobación retroactiva de qué avisos había en esas fechas.

## 6. Decisión que queda al titular

Ninguna obligatoria. Siguen abiertas las dos opciones de los informes anteriores: ampliar la huella (SRI) a los demás proyectos, y repetir esta consulta en cada cierre.

## 7. Pruebas recomendadas

Recomiendo esta prueba: repetir esta consulta al cerrar la fase 9 de `password_generator` y en cada encargo posterior, como pide 2.3. Puede tomar 20 minutos (estimado, no medido). Sirve para detectar un aviso nuevo antes de entregar.

## 8. Dudas para Antonella

1. ¿Se anota en la sección 7 del plan que esta consulta cubre el cierre de la fase 9 y, en lectura de hoy, los cierres de las fases 7 y 8? Lo decide el titular; la redacción no es mía.
2. El filtro por paquete de la GitHub Advisory Database dio falsos «0». Si 2.3 sigue citando esa base como ejemplo, conviene decir que se cruce con OSV y Snyk (lo decide el titular; no toco `CLAUDE.md`).

## 9. Lecciones

La búsqueda por paquete de la GitHub Advisory Database, leída con una herramienta de resumen, puede dar «0 resultados» para paquetes que sí tienen avisos. Cruza siempre con OSV y con la página de avisos del repositorio.

## 10. Bots del catálogo

Consulta de fuentes, no ejecución de pruebas: no elegí ni descarté bots del catálogo y no creé ni cambié recetas.

## 11. Guía leída

Líneas 1 a 2006 de 2006 (entera) y `docs/06-lecciones.md` completo, leídos al inicio de esta sesión de trabajo, antes de las consultas anteriores del día. Apliqué H.5, I.5 y M.3.

## 12. Archivos y commits

- Escribí este informe. Sin descargas, sin procesos abiertos, sin cambios de código.

— Violeta · Testing y auditoría
