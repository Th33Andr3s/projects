# Prueba permanente: PDF con JavaScript incrustado en `pdf_to_md` (2026-12-20)

Nota de Violeta. Complementa el informe `2026-12-20-js-incrustado-en-pdf.md` (commit `c0f5c3c`), que no se edita. Recoge lo que se entregó al dejar la prueba permanente en el commit `6afd1a4`. Decisión del titular (2026-12-20): «Sí, déjala permanente en pdf_to_md» y «Sí, que Violeta escriba la nota en docs/pruebas».

Dejé la prueba como archivo nuevo. No toqué el código del producto, ni la arquitectura, ni `tests/index.html`, ni ninguna configuración.

## Resumen
- **Archivo:** `tests/e2e/test_embedded_javascript.py`, junto a las otras pruebas de extremo a extremo.
- **Cómo se ejecuta:** desde `pdf_to_md`, con `python tests/e2e/test_embedded_javascript.py`. Usa el `cdp.py` del proyecto, sin modificarlo, con los puertos 8138 y 9238. Necesita internet, porque pdf.js llega por CDN (D-10).
- **Resultado:** 3 pruebas ejecutadas, 3 PASAN, 0 fallan, 0 bloqueadas, 0 no ejecutadas. Corrí el archivo 2 veces seguidas con el mismo resultado, en unos 11 segundos cada vez.
- **Commit:** `6afd1a4` en `main`, sin push.

## Las 3 pruebas
1. **El PDF lleva JavaScript y pdf.js lo reconoce.** Cuenta 20 acciones `/S /JavaScript` en el archivo y comprueba que `hasJSActions()` de pdf.js da verdadero. Sirve para que un resultado limpio no se deba a un PDF mal formado.
2. **Control.** Ejecuta el mismo guion a propósito en la página y comprueba que el detector ve las cuatro señales: la marca, el título `PWNED`, las dos peticiones `__canary` y el `alert`.
3. **El PDF con JavaScript se convierte y no ejecuta nada.** Comprueba lo siguiente:
   - El Markdown es exactamente el título y la frase de cuerpo.
   - La marca queda sin definir y el título no cambia.
   - Hay 0 peticiones `__canary` y 0 diálogos.
   - La consola está vacía.
   - Solo hay GET, y solo a `localhost`, `cdn.jsdelivr.net` y `cdnjs.cloudflare.com`.

## La prueba puede fallar (H.1)
Hice una copia del proyecto en mi carpeta temporal y le añadí a `index.html` un script que lee el PDF y ejecuta su JavaScript. Con esa copia, la prueba 3 **FALLA** con `{'ran': 1, 'title': 'PWNED'} != {'ran': None, ...}`, y las pruebas 1 y 2 siguen pasando, como debe ser. Borré la copia. Nunca alteré el código en su sitio.

## Detalle técnico
La primera versión falló porque pdf.js necesita `workerSrc` en una página recién abierta. Ahora la prueba pone el mismo archivo de worker que `js/pdf_reader.js` (`legacy/build/pdf.worker.min.mjs`). Toma la dirección base del `importmap` de la página, así que no repite la versión de pdf.js.

## Lo que queda para otros (no lo hice)
- **Thiago** debe añadir `test_embedded_javascript.py` a `docs/03-arquitectura.md`: la lista de `tests/e2e/`, la línea que cuenta cuántos archivos hay ahí y las frases que cuentan o señalan por posición.
- **CONTEXTO.md** puede anotar la prueba nueva si el titular lo quiere. No lo toqué.
- El informe `2026-12-20-js-incrustado-en-pdf.md` (commit `c0f5c3c`) sigue diciendo que la prueba permanente era «decisión del titular». No se edita, porque los informes entregados no se reescriben (F.1). Esta nota lo actualiza.

## No cubierto
Lo mismo que el informe `c0f5c3c`: no reproduje el exploit real del aviso; solo Chrome de escritorio y en local. La prueba no cubre otras vías de un PDF malicioso, como fuentes dañadas o JPEG 2000 y JBIG2.

## Guía y entorno
- Guía leída: líneas 1 a 2006 de 2006 (entera) y `docs/06-lecciones.md`. Apliqué H.1, H.4 y M.5.
- Comprobé que los puertos 8138 y 9238 no tenían procesos en escucha y que el árbol de git quedó sin cambios sin commit.
- El formato de `deno fmt` y `deno lint` es solo para JS (`CLAUDE.md` 2.17), así que no aplica a este archivo de Python.

— Violeta · Testing y auditoría
