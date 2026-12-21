# Consulta de avisos de seguridad antes del cierre de la fase 10

Fecha: 2026-12-21. Violeta. Consulta de solo lectura, sin descargar nada y sin cambiar código.
Regla: `CLAUDE.md` 2.3 (consultar los avisos de las librerías con versión fija, en más de una base, al subir una versión y al cerrar cada encargo).
Informe anterior: `2026-12-20-consulta-avisos-cierre-fase-9.md` (y los dos de auditoría del 2026-12-20 que cita).

## 1. Resumen

**Ningún aviso afecta a las cinco versiones fijadas. No hay nada que presentar al titular como bloqueo.** El resultado es el mismo de la consulta de la fase 9. Esta vez abrí la ficha de cada aviso para leer su rango, no solo el listado.

| Librería (versión fijada) | Avisos encontrados | ¿Afecta a la versión fijada? |
|---|---|---|
| Font Awesome 6.7.2 | Ninguno | No |
| Three.js 0.170.0 | GHSA-fq6p-x6j3-cmmq (denegación de servicio, alta), versiones anteriores a 0.125.0 | No |
| Lottie 2.0.12 | MAL-2024-10301 / SNYK-JS-LOTTIEFILESLOTTIEPLAYER-8310516: código malicioso en 2.0.5, 2.0.6 y 2.0.7 | No |
| Supabase 2.45.4 | Ninguno | No |
| pdf.js 6.5.438 | GHSA-hq66-cqwq-w95j (alta): de 5.6.83 a antes de 6.2.108. GHSA-wgrm-67xf-hhpq (alta): antes de 4.2.67. GHSA-7jg2-jgv3-fmr4 (alta): antes de 1.10.100 y de 2.0.0 a antes de 2.0.550 | No |

## 2. Qué consulté (comprobado)

Fuentes: páginas de avisos del repositorio de cada librería en GitHub, OSV (listado por paquete y ficha de cada aviso por su API de lectura) y Snyk (página del paquete). Todas con la herramienta de lectura web, sin descargar nada.

| Librería | GitHub (avisos del repositorio) | OSV | Snyk |
|---|---|---|---|
| Font Awesome | «No hay avisos publicados» | Sin resultados para `@fortawesome/fontawesome-free` | Sin vulnerabilidades directas; 6.7.2 con 0 en todas las severidades |
| Three.js | «No hay avisos publicados» | 1 entrada para `three`: GHSA-fq6p-x6j3-cmmq; ficha: introducido en 0, corregido en 0.125.0 | Página del paquete: 1 en total, «ninguna afecta a la última versión»; página de 0.170.0: sin vulnerabilidades directas |
| Lottie | «No hay avisos publicados» | 1 entrada: MAL-2024-10301 (31 oct 2024); ficha: afecta a 2.0.5, 2.0.6 y 2.0.7 | 1: código embebido malicioso en `>=2.0.5 <2.0.8`; 2.0.12 es la última versión y no está afectada |
| Supabase | «No hay avisos publicados» | Sin resultados para `@supabase/supabase-js` | Sin vulnerabilidades directas (ver nota) |
| pdf.js | 2: GHSA-hq66-cqwq-w95j (28 jul 2026) y GHSA-wgrm-67xf-hhpq (6 may 2024), ambos altos; la página no muestra versiones | 3 para `pdfjs-dist`: las dos anteriores y GHSA-7jg2-jgv3-fmr4 (2022); rangos leídos en la ficha de cada una | 3 en total, «ninguna afecta a la última versión (6.5.438)» |

Rangos leídos en las fichas de OSV:
- GHSA-hq66-cqwq-w95j: introducido en 5.6.83, corregido en 6.2.108 (publicado 2026-08-06, modificado 2026-09-10). 6.5.438 queda fuera.
- GHSA-wgrm-67xf-hhpq: corregido en 4.2.67. 6.5.438 queda fuera.
- GHSA-7jg2-jgv3-fmr4: `>=0 <1.10.100` y `>=2.0.0 <2.0.550`. 6.5.438 queda fuera.
- GHSA-fq6p-x6j3-cmmq: anterior a 0.125.0. 0.170.0 queda fuera.
- MAL-2024-10301: solo 2.0.5, 2.0.6 y 2.0.7. 2.0.12 queda fuera. El aviso no dice que 2.0.12 sea segura; dice cuáles versiones llevaban el código malicioso.

Notas sobre la calidad de la consulta:
- **No consulté el filtro por paquete de la GitHub Advisory Database.** En la consulta de la fase 9 había dado falsos «0». Lo sustituí por la página de avisos de cada repositorio, que sí mostró los dos de pdf.js, y por OSV y Snyk. Cada librería tiene al menos tres fuentes consultadas.
- **Snyk y Supabase.** La página no muestra la fila de 2.45.4 (solo 9 de 857 versiones). La conclusión se apoya en GitHub y OSV, sin avisos, y en Snyk, sin vulnerabilidades directas del paquete.
- **Snyk y Three.js.** La página del paquete dice «1 en total» sin detalle. Es probable (hipótesis) que sea GHSA-fq6p-x6j3-cmmq, pero no lo comprobé. La página de 0.170.0 sí dice 0 vulnerabilidades directas.
- **Snyk y Supabase, rótulo raro.** Marca `999.9.2-canary.0` como «última versión no vulnerable». Es un rótulo anómalo de la página; no cambia el resultado.
- **Entradas `MAL-` de pdf.js.** OSV lista tres avisos de código malicioso (MAL-2026-1257, MAL-2026-1216, MAL-2026-10778), pero son de paquetes con otro nombre: `pdfjs-dist-fourth`, `pdfjs-dist-v5` y `relativity-pdfjs-dist`. No afectan a `pdfjs-dist`. Solo importan si alguien instala por error uno de esos nombres; el proyecto carga `pdfjs-dist@6.5.438` por URL de CDN con nombre exacto.
- **Versiones más nuevas (solo contexto, no son avisos).** Según Snyk: Three.js 0.188.0 (publicada hoy, 21 dic 2026), Supabase 2.121.0, Font Awesome 7.3.1, pdf.js 6.5.438 (igual que la fijada) y Lottie 2.0.12 (igual que la fijada). Subir de versión es decisión del titular (2.3).

## 3. Versiones en el repositorio (comprobado con búsqueda en archivos)

En todos los `.html` y `.js` del repositorio, solo aparecen las versiones fijadas: `three@0.170.0` (35), `font-awesome/6.7.2` (19), `lottie-player@2.0.12` (1), `supabase-js@2.45.4` (2) y `pdfjs-dist@6.5.438` (6). Son las mismas cifras de la consulta de la fase 9; la fase 10 no cambió ninguna versión. `git status` estaba limpio al empezar.

## 4. No cubierto

- Leí las páginas con una herramienta de lectura web que las resume, no los datos en bruto. Por eso verifiqué los rangos en la ficha de cada aviso y no en el listado.
- Un aviso muy reciente puede no estar aún en las bases.
- No consulté los sitios propios de las librerías, solo GitHub, OSV y Snyk. No usé la GitHub Advisory Database (ver sección 2).
- No comprobé qué archivo sirve hoy cada CDN para cada URL (lo vigila la huella, hoy solo en `password_generator`).
- No ejecuté pruebas del proyecto: esta consulta no las cubre.
- Inter (Google Fonts) no tiene versión fija en 2.3 y queda fuera del encargo.
- Dependencias de las librerías (Snyk las excluye de sus cifras): no las revisé.

## 5. Decisión que queda al titular

Ninguna obligatoria. Siguen abiertas las dos opciones de informes anteriores: ampliar la huella (SRI) a los demás proyectos y repetir esta consulta en cada cierre.

## 6. Pruebas recomendadas

Recomiendo esta prueba: repetir esta consulta al cerrar la fase siguiente de `password_generator` y en cada encargo posterior, como pide 2.3. Puede tomar 15 minutos (estimado, no medido). Sirve para detectar un aviso nuevo antes de entregar.

## 7. Dudas para Antonella

Ninguna que bloquee. Una observación: si 2.3 sigue citando la GitHub Advisory Database como ejemplo, conviene decir que su filtro por paquete dio falsos «0» y que se cruza con la página de avisos del repositorio, OSV y Snyk (ya está dicho en 2.3; lo decide el titular).

## 8. Lecciones

- La ficha de cada aviso en OSV, por `api.osv.dev/v1/vulns/<id>`, da el rango exacto de versiones; el listado de `osv.dev/list` no lo trae.
- Las entradas `MAL-` de un paquete con nombre parecido (`pdfjs-dist-v5`) salen en la búsqueda por texto, pero no son del paquete: hay que mirar el nombre.

## 9. Bots del catálogo

Consulta de fuentes, no ejecución de pruebas: no elegí ni descarté bots del catálogo y no creé ni cambié recetas.

## 10. Guía leída

Líneas 1 a 2006 de 2006 de `GUIA_PROYECTOS.md` (entera, en tres partes) y `docs/06-lecciones.md` completo (163 líneas). Leí también `CLAUDE.md` del repositorio (sección 2.3) y el informe de la fase 9. Apliqué H.5, I.5 y M.3. No releí `CONTEXTO.md` completo ni el plan entero; solo localicé la fase 10 y su registro.

## 11. Archivos y commits

- Escribí este informe. Sin descargas, sin procesos abiertos, sin cambios de código ni de pruebas, sin recetas nuevas.

— Violeta · Testing y auditoría
