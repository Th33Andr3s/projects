# Auditoría de avisos de seguridad: Three.js 0.170.0 y Font Awesome 6.7.2

Fecha: 2026-12-20. Auditoría de solo lectura. No cambié código ni descargué archivos.
Respalda: `CLAUDE.md` 2.3 y 2.12; recomendación de origen en `docs/pruebas/2026-12-19-piloto-catalogo-bots.md` (sección 6); decisión del titular «Sí, auditoría de Violeta tras el cierre» (plan, sección 7, fila del 2026-12-20).

## 1. Resumen

**No encontré ningún aviso de seguridad que afecte a Three.js 0.170.0 ni a Font Awesome 6.7.2.**

- Three.js: existe un solo aviso histórico del paquete `three`, GHSA-fq6p-x6j3-cmmq (CVE-2020-28496, denegación de servicio al leer colores rgb/hsl, severidad alta 7.5). Afecta a versiones anteriores a 0.125.0 y se corrigió en esa versión. La 0.170.0 es posterior: no está afectada.
- Font Awesome: ningún aviso publicado en las fuentes consultadas.

Es una comprobación de fuentes públicas el 2026-12-20. No demuestra ausencia de vulnerabilidades no publicadas.

## 2. Qué consulté (comprobado)

| Fuente | Resultado |
|---|---|
| GitHub, avisos de `mrdoob/three.js` | «There aren't any published security advisories» |
| GitHub, avisos de `FortAwesome/Font-Awesome` | «There aren't any published security advisories» |
| GitHub Advisory Database, `ecosystem:npm package:three` | 0 resultados |
| OSV (osv.dev), búsqueda `three` en npm | 1 entrada: GHSA-fq6p-x6j3-cmmq, introducida en 0, corregida en 0.125.0 (publicada 2021-03-01) |
| OSV, ficha de GHSA-fq6p-x6j3-cmmq | Confirma rango «anterior a 0.125.0», CVE-2020-28496, CVSS 7.5 |
| Snyk, `three` | 1 vulnerabilidad en total, «ninguna afecta a la última versión (0.187.0)» |
| Snyk, `three@0.170.0` | Sin vulnerabilidades directas conocidas |
| Snyk, `@fortawesome/fontawesome-free` | 0 vulnerabilidades directas; 6.7.2 con 0 |
| OSV, búsqueda de `@fortawesome/fontawesome-free` en npm | Sin resultados |
| GitHub Advisory Database, palabra «fontawesome» | 6 resultados, ninguno del paquete de Font Awesome: son plugins de WordPress y otros paquetes que lo mencionan (ver sección 6) |

Que la entrada única de Snyk para `three` sea la GHSA-fq6p-x6j3-cmmq lo **deduzco** (mismo número de avisos y rango anterior a la última versión); Snyk no la identificó en el texto que obtuve.

## 3. Estado de lo que usa el repositorio (comprobado con búsqueda en archivos)

- Las versiones fijadas coinciden con `CLAUDE.md` 2.3: `three@0.170.0` en 49 menciones y `font-awesome/6.7.2` en 26, sin otras versiones.
- 16 páginas `index.html` cargan Font Awesome y 15 cargan Three.js.
- Solo `password_generator/index.html` lleva huella `integrity` (SRI), por la excepción de 2.3 (D-14 de ese proyecto). Los demás proyectos cargan las dos librerías sin huella, como fija 2.3.

## 4. Lo que no pude comprobar

- **Alcance de las fuentes.** No consulté el feed de seguridad del propio sitio de Three.js ni el de Fonticons, solo sus repositorios de GitHub y bases de terceros (GitHub, OSV, Snyk). Todas se leyeron a través de una herramienta de lectura web que resume las páginas; no leí los datos en bruto.
- **Avisos recientes.** Una base puede tardar en reflejar un aviso nuevo. El resultado vale para el 2026-12-20.
- **Cadena de suministro del CDN.** Un aviso del paquete no cubre que cdnjs, jsDelivr o unpkg sirvan un archivo alterado. Eso lo vigila la huella (SRI), hoy solo en `password_generator`.
- **Otras librerías por CDN** (Lottie 2.0.12, Supabase 2.45.4, pdf.js 6.5.438, Inter): fuera del encargo, no las consulté.
- **Función de la versión.** Las versiones 0.170.0 y 6.7.2 están fijadas a propósito; no comprobé si hay versiones más nuevas con correcciones de otro tipo.

## 5. Reglas propias frente a la guía

Sin choque nuevo. La regla del repositorio de fijar una sola versión por librería (2.3) coincide con la guía (C.2, G.6: versiones exactas fijadas). La guía (I.5) pide un escaneo de vulnerabilidades en cada cierre de fase; esta consulta sirve como ese escaneo manual para estas dos librerías, porque el repositorio no usa npm.

## 6. Decisión que queda al titular

No hay aviso, así que **no hay acción obligatoria**. Lo que sigue es opcional y lo decide el titular:

1. Dejar las versiones como están y repetir esta consulta en el próximo cierre de fase o al subir de versión.
2. Ampliar la huella (SRI) a los demás proyectos para cubrir el riesgo de CDN alterado. Hoy 14 de 15 proyectos no la tienen; la lección del 2026-12-19 dice que no todo lo que se carga admite huella (lo generado al vuelo queda fuera). Cambiaría `CLAUDE.md` 2.3, que hoy lo limita a `password_generator`.

Nota: los seis resultados de la búsqueda «fontawesome» (por ejemplo GHSA-7frv-63r4-2q6x y GHSA-22gp-w9xj-6wwq, de 2025) no nombran el paquete de Font Awesome; la herramienta no mostró su paquete afectado. No los verifiqué uno a uno. Los trato como no relacionados por su descripción, pero es una lectura, no una comprobación.

## 7. Pruebas recomendadas

Recomiendo esta prueba: repetir esta consulta en cada cierre de fase y al subir una versión de librería. Puede tomar 15 minutos (estimado, no medido). Sirve para detectar un aviso nuevo de Three.js o Font Awesome antes de entregar.

Recomiendo esta prueba: una consulta equivalente para Lottie 2.0.12, Supabase 2.45.4 y pdf.js 6.5.438, que también se cargan por CDN. Puede tomar 30 minutos (estimado, no medido). Sirve para cubrir el resto de librerías de terceros del repositorio.

## 8. Dudas para Antonella

1. ¿Se presenta al titular la opción de ampliar la huella a los demás proyectos (sección 6, punto 2)? Es decisión suya; no la propongo como brecha porque `CLAUDE.md` 2.3 la limita a propósito y la guía no la exige.

## 9. Bots del catálogo

Este encargo es una consulta de fuentes, no una ejecución de pruebas. Leí la guía completa, pero no abrí `catalogo/README.md` ni «Cómo elegir» de `catalogo/pruebas.md`, así que no elegí ni descarté bots del catálogo. No creé ni cambié recetas.

## 10. Lecciones

Una herramienta de lectura web que resume páginas puede dar un «0 resultados» o un resumen sin el dato clave (rangos afectados). Cruza al menos dos bases (GitHub, OSV, Snyk) y abre la ficha de cada aviso para leer su rango.

## 11. Guía leída

Líneas 1 a 2006 de 2006 (entera). Apliqué las secciones 1, 2, 9 (F.2, F.5), 11 (H.5), 12 (I.5), 16 (M.3) y 18.2.

Lecciones leídas: `docs/06-lecciones.md`, 1 a 122.

## 12. Archivos y commits

- Escribí: este informe, `D:/Proyectos Andres/Aws Dev Layer/projects/password_generator/docs/pruebas/2026-12-20-auditoria-avisos-cdn.md`.
- Commit: ver abajo.
- Sin procesos abiertos; sin descargas; sin cambios de código ni de recetas.

— Violeta · Testing y auditoría
