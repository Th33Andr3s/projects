# Auditoría de avisos de seguridad: Lottie 2.0.12, Supabase 2.45.4 y pdf.js 6.5.438

Fecha: 2026-12-20. Auditoría de solo lectura. No cambié código ni descargué archivos.
Respalda: prueba recomendada 2 de `docs/pruebas/2026-12-20-auditoria-avisos-cdn.md`; decisión del titular (2026-12-20): «Sí, auditoría de Violeta ahora»; versiones en `CLAUDE.md` 2.3.

## 1. Resumen

**Ningún aviso afecta a las tres versiones fijadas. No hay acción obligatoria.** Pero hay dos avisos que conviene conocer porque tocan estas librerías:

| Librería (versión fijada) | Aviso encontrado | ¿Afecta a la versión fijada? |
|---|---|---|
| pdf.js (`pdfjs-dist` 6.5.438) | GHSA-hq66-cqwq-w95j (CVE-2026-16633), alta (CVSS 4,0: 8,6): JavaScript arbitrario al abrir un PDF malicioso | **No.** Afecta de 5.6.83 a antes de 6.2.108; 6.5.438 es posterior |
| pdf.js | GHSA-wgrm-67xf-hhpq (2024) y GHSA-7jg2-jgv3-fmr4 (2022), mismo tipo | **No** (versiones antiguas; ver sección 4) |
| Lottie (`@lottiefiles/lottie-player` 2.0.12) | MAL-2024-10301 / SNYK-JS-LOTTIEFILESLOTTIEPLAYER-8310516: código malicioso insertado en versiones publicadas sin autorización (octubre 2024) | **No.** Solo 2.0.5, 2.0.6 y 2.0.7; 2.0.12 es posterior |
| Supabase (`@supabase/supabase-js` 2.45.4) | Ninguno | No aplica |

## 2. Qué consulté (comprobado el 2026-12-20)

- GitHub, avisos de `supabase/supabase-js`: «There aren't any published security advisories».
- GitHub, avisos de `LottieFiles/lottie-player`: ninguno publicado.
- GitHub, avisos de `mozilla/pdf.js`: dos, ambos «Arbitrary JavaScript execution upon opening a malicious PDF», alta: GHSA-hq66-cqwq-w95j (28 jul 2026) y GHSA-wgrm-67xf-hhpq (6 may 2024).
- OSV, `@supabase/supabase-js` en npm: sin resultados.
- OSV, `pdfjs-dist` en npm: tres entradas (GHSA-hq66-cqwq-w95j, GHSA-wgrm-67xf-hhpq, GHSA-7jg2-jgv3-fmr4).
- OSV, `@lottiefiles/lottie-player` en npm: una entrada, MAL-2024-10301, publicada el 2024-10-31. Su ficha lista como maliciosas las versiones 2.0.5, 2.0.6 y 2.0.7 (el campo de rangos muestra también «2.*», pero el registro nombra solo esas tres).
- OSV y GitHub, ficha de GHSA-hq66-cqwq-w95j: afecta a `pdfjs-dist` desde 5.6.83, corregida en 6.2.108. Pasa cuando se abre un PDF malicioso con `enableScripting` activo (valor por defecto) y sin política de contenido (CSP) que restrinja `script-src`. Solución alternativa: `enableScripting` en `false` o una CSP.
- Snyk, `@lottiefiles/lottie-player`: una vulnerabilidad, código malicioso incrustado, en `>=2.0.5 <2.0.8`; 2.0.12 con 0 vulnerabilidades. Aclara que el paquete tuvo un incidente de seguridad y pide verificar las versiones.
- Snyk, `@supabase/supabase-js`: 0 vulnerabilidades directas. No pude ver la fila de 2.45.4 en lo que mostró la página; mi conclusión sobre esa versión se apoya en que GitHub y OSV no listan avisos para el paquete.

## 3. Dónde se usan (comprobado con búsqueda en archivos)

- `@lottiefiles/lottie-player@2.0.12`: solo `book_life/index.html`.
- `@supabase/supabase-js@2.45.4`: `book_life/js/auth.js` y la página de pruebas de `book_life`.
- `pdfjs-dist@6.5.438`: `pdf_to_md/index.html` y las páginas de pruebas de `pdf_to_md` y de `quotes_and_bills`. Una búsqueda de `enableScripting` en `pdf_to_md/js` no encontró nada, es decir, el proyecto no lo configura (leído, no probado).
- No hay otras versiones de estas tres librerías en el repositorio, como fija `CLAUDE.md` 2.3.

## 4. Lectura de lo encontrado

- **pdf.js.** La versión fijada 6.5.438 queda por encima de la corrección (6.2.108). Es una cifra comparada en los datos del aviso, no una prueba ejecutada contra la librería. Los dos avisos antiguos (2022 y 2024) son de versiones muy anteriores; de ellos no obtuve rangos exactos en esta consulta. Los doy por no aplicables por su fecha frente a 6.5.438, no por haber leído su rango (hipótesis razonable, no comprobada).
- **Lottie.** El incidente de 2024 fue de versiones alteradas en npm, no de un fallo de código. 2.0.12 es posterior y Snyk la da como no afectada. Aun así, el riesgo de fondo (que alguien publique en npm una versión alterada) existe en cualquier librería cargada por `unpkg` sin huella. `book_life` carga Lottie sin `integrity`.
- **Supabase.** Sin avisos. La seguridad de `book_life` depende sobre todo de RLS y de las reglas de 2.9, que este encargo no revisa.

## 5. No cubierto

- No leí la fuente de datos en bruto: las páginas pasaron por una herramienta de lectura web que resume.
- No consulté los sitios propios de las tres librerías, solo sus repositorios de GitHub y bases de terceros (GitHub, OSV, Snyk).
- Un aviso muy reciente puede no estar en las bases todavía.
- No comprobé si hay versiones más nuevas con correcciones de otro tipo.
- No comprobé qué archivo sirve hoy el CDN para cada URL (eso es lo que vigilaría una huella).
- No ejecuté pruebas de pdf.js con un PDF malicioso.

## 6. Decisión que queda al titular (opcional)

No hay aviso aplicable. Opcional: ampliar la huella (SRI) a `book_life` para Lottie y a `pdf_to_md` para pdf.js, como ya está en `password_generator`. Para pdf.js, además de la huella, la política de contenido de `pdf_to_md` (lección del 2026-12-03) ya restringe scripts; no la audité aquí. La lección del 2026-12-19 advierte que lo que el CDN genera al vuelo (`+esm`, como Supabase) no admite huella. Cambiaría `CLAUDE.md` 2.3.

## 7. Reglas propias frente a la guía

Sin choque nuevo. Misma conclusión que en el informe anterior: fijar una sola versión (2.3) coincide con C.2 y G.6, y esta consulta cumple a mano el escaneo de I.5 para estas tres librerías.

## 8. Pruebas recomendadas

Recomiendo esta prueba: abrir `pdf_to_md` con un PDF de prueba que lleve JavaScript incrustado (ficticio, creado a propósito) y comprobar con el navegador que no se ejecuta nada. Puede tomar 1 hora (estimado, no medido). Sirve para confirmar en la práctica lo que el aviso da por corregido y que la CSP del proyecto lo cubre.

Recomiendo esta prueba: repetir esta consulta, junto con la de Three.js y Font Awesome, en cada cierre de fase y al subir una versión de librería. Puede tomar 30 minutos (estimado, no medido). Sirve para detectar un aviso nuevo antes de entregar.

## 9. Dudas para Antonella

1. ¿Se presenta al titular la ampliación de huellas a `book_life` y `pdf_to_md` (sección 6)? Es su decisión; no es una brecha de la guía.
2. El aviso GHSA-hq66-cqwq-w95j sale en agosto de 2026 y afecta a 5.6.83 y siguientes: antes de subir `pdfjs-dist` por encima de 6.2.108 no hace falta nada; pero si alguna vez se baja a una 5.x, quedaría afectado. Conviene anotarlo en `CREDITS.md` o en las decisiones de `pdf_to_md` si el titular quiere (no lo tocó esta auditoría).

## 10. Bots del catálogo

Consulta de fuentes, no ejecución de pruebas. No abrí `catalogo/README.md` ni «Cómo elegir», así que no elegí ni descarté bots. Sin recetas nuevas ni cambiadas.

## 11. Lecciones

Cuando una librería tuvo un incidente de cadena de suministro, el aviso aparece como «malware» en OSV (prefijo `MAL-`) y no en los avisos de GitHub del repositorio, que pueden estar vacíos. Al auditar, consulta también OSV y Snyk, no solo GitHub.

## 12. Guía leída

Líneas 1 a 2006 de 2006 (entera) y `docs/06-lecciones.md` completo, leídos al inicio de la sesión; los apliqué a este encargo. Secciones aplicadas: 1, 2, 9, 11 (H.5), 12 (I.5), 16 (M.3), 18.2.

## 13. Archivos y commits

- Escribí este informe: `D:/Proyectos Andres/Aws Dev Layer/projects/password_generator/docs/pruebas/2026-12-20-auditoria-avisos-lottie-supabase-pdfjs.md`.
- Sin descargas, sin procesos abiertos, sin cambios de código ni recetas.

— Violeta · Testing y auditoría
