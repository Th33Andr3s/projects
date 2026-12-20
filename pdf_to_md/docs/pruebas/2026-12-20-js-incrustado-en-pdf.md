# Prueba: PDF con JavaScript incrustado en `pdf_to_md`

Fecha: 2026-12-20. Violeta. No cambié código del producto.
Respalda: prueba recomendada 1 de `password_generator/docs/pruebas/2026-12-20-auditoria-avisos-lottie-supabase-pdfjs.md` (aviso GHSA-hq66-cqwq-w95j, CVE-2026-16633); decisión del titular (2026-12-20): «Sí, encárgale a Violeta la prueba del PDF».

## 1. Resumen

**1 prueba ejecutada: PASA. 0 fallan, 0 bloqueadas, 0 no ejecutadas.** Más 1 control (que el detector sabe ver el ataque): PASA.

Con un PDF ficticio cargado de JavaScript, `pdf_to_md` lo convirtió con normalidad y **no ejecutó nada**: ni cambió la página, ni abrió diálogos, ni hizo peticiones de red extra, ni escribió en la consola.

Lo que esto **no** demuestra: que el exploit real del aviso no funcione. No lo reproduje (no es mi alcance ni tengo su código). Demuestra que, en este producto, el JavaScript del PDF no se ejecuta, y que la versión fijada (6.5.438) está por encima de la corrección (6.2.108, dato del aviso).

## 2. Qué hice (comprobado)

- Armé un PDF ficticio de 4.844 bytes, a mano, con 22 apariciones de `/JavaScript` y 21 de `/JS`. El mismo guion de prueba va en acciones de: documento (`/OpenAction`, cierre, guardado e impresión), árbol de nombres `/Names /JavaScript`, eventos de la página (abrir y cerrar), un campo de formulario (10 eventos: tecla, formato, validación, cálculo, ratón, foco) y un enlace.
- El guion, si se ejecutara en la página, hace cuatro cosas que se pueden medir: marca `globalThis.__pdf_js_ran = 1`, cambia el título a `PWNED`, pide `/__canary_js` y `/__canary_img` al servidor, y abre `alert('PWNED_ALERT')`.
- Control (ver que la prueba puede fallar, H.1): en una página recién abierta inserté ese mismo guion a propósito como script en línea. El detector vio las cuatro cosas: marca puesta, título `PWNED`, las dos peticiones y el diálogo `PWNED_ALERT`. Es decir, la prueba cae si el ataque corre.
- Prueba real: página nueva, el PDF cargado con el selector de archivos real (`DOM.setFileInputFiles`), conversión completa. Servidor y Chrome sin ventana de la propia infraestructura del proyecto (`tests/e2e/cdp.py`, puertos 8138 y 9238), sin tocarla.

## 3. Resultados

| Comprobación | Esperado | Obtenido |
|---|---|---|
| Conversión | Termina con resultado | Pantalla de resultado, sin mensaje de error |
| Markdown | El texto ficticio del PDF | `# Documento con scripts de prueba` y la frase de cuerpo, sin nada más |
| Marca en la página | Sin definir | Sin definir |
| Título de la página | «Convertidor de PDF a Markdown» | Igual |
| Peticiones `__canary` | 0 | 0 |
| Diálogos (`alert`) | 0 | 0 |
| Consola | Sin errores ni avisos | Vacía |
| Peticiones | Solo GET al sitio, jsDelivr y cdnjs | Solo `localhost`, `cdn.jsdelivr.net` y `cdnjs.cloudflare.com`; 0 distintas de GET |
| pdf.js reconoce el JS del PDF | `hasJSActions()` verdadero | Verdadero (así el limpio no se debe a un PDF mal formado) |

Después de pedir a pdf.js que leyera el PDF dentro de la página (`getAnnotations`, `hasJSActions`), el estado de la página, las peticiones y los diálogos siguieron limpios.

Corrí el guion completo tres veces (una por cada ajuste de mi PDF); el resultado de la prueba real fue el mismo cada vez.

## 4. Por qué no se ejecuta (leído, con una comprobación)

- Leído: en `js/` y `index.html` no hay `enableScripting`, `ScriptingManager`, `PDFViewer`, `getJSActions`, `getJavaScript`, `eval(` ni `new Function`. `js/pdf_reader.js` abre el PDF con `getDocument` y solo lee texto, operaciones e imágenes.
- Hipótesis: el aviso habla de `enableScripting` activo, una opción del visor de pdf.js. `pdf_to_md` no usa ese visor, así que el camino del aviso no existe aquí. La comprobación de arriba (el PDF no ejecutó nada) es coherente con eso.
- La CSP de `index.html` conserva `'unsafe-inline'` en `script-src` (D-39 y `docs/03-arquitectura.md` sección 6: hace falta para el `importmap` y para el aviso de recarga del servidor local). No cubre sola este riesgo y no hace falta que lo haga hoy, porque el PDF no se ejecuta. Si el producto alguna vez activara los scripts de PDF, esa CSP no los frenaría.

## 5. No cubierto

- El exploit real del aviso: no se reprodujo.
- Otras vías de un PDF malicioso (fuentes dañadas, JPEG 2000 o JBIG2 con fallos, archivos enormes). Fuera de esta prueba.
- Otros navegadores y celulares: solo Chrome de escritorio.
- Web publicada: solo en local con el servidor del proyecto.
- Las extracciones `getJSActions` y `getFieldObjects` salieron vacías con mi PDF (mi campo de formulario es mínimo): solo `hasJSActions()` confirma que pdf.js ve JavaScript. No es una prueba completa de que reconozca cada una de las acciones.
- La prueba necesita internet: pdf.js llega del CDN (igual que las pruebas del proyecto, D-10).

## 6. Errores

Ninguno. Sin errores nuevos.

## 7. Pruebas recomendadas

Recomiendo esta prueba: dejar mi script como prueba permanente en `pdf_to_md/tests/e2e/` (un archivo nuevo, sin tocar el producto). Puede tomar 30 minutos para dejarlo en el formato del proyecto (estimado, no medido). Sirve para que la regresión «un PDF con JavaScript no ejecuta nada» se vigile en cada cierre y al subir la versión de pdf.js. Es decisión del titular; no lo hice.

## 8. Dudas para Antonella

1. ¿El titular quiere esa prueba permanente (sección 7)? Si sí, la escribo yo en `tests/e2e/`, y hay que listarla en `docs/03-arquitectura.md` (tarea de Thiago).
2. Anotación opcional en `docs/02-decisiones-tecnicas.md` de que `pdf_to_md` no activa los scripts de PDF y por eso el aviso GHSA-hq66-cqwq-w95j no le aplica (lo escribe Thiago, no yo).

## 9. Bots del catálogo

No abrí `catalogo/README.md` ni «Cómo elegir» para este encargo puntual (una prueba concreta pedida por el titular), así que no elegí ni descarté bots. Sin recetas nuevas ni cambiadas.

## 10. Lecciones

Para probar que algo «no se ejecuta», incluye un control que sí lo ejecute a propósito en la misma sesión (script en línea con el mismo guion): así el detector queda demostrado y un resultado limpio vale algo.

## 11. Guía leída y entorno

Guía: líneas 1 a 2006 de 2006 (entera) y `docs/06-lecciones.md` completo, leídos al inicio de la sesión. Apliqué H.1 (control negativo, estados), H.4 y M.5.
Entorno: Python 3.14.7 y Chrome del equipo (los mismos que usa `tests/e2e`). Todo lo que lancé (servidor y Chrome) se cerró con `close()`; después comprobé que los puertos 8138 y 9238 no tienen procesos en escucha. El script y el PDF ficticio están en mi carpeta temporal, fuera del proyecto.

## 12. Archivos y commits

- Escribí este informe: `D:/Proyectos Andres/Aws Dev Layer/projects/pdf_to_md/docs/pruebas/2026-12-20-js-incrustado-en-pdf.md`.
- Script de la prueba (no entra al proyecto): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/js_pdf_probe.py`.
- Sin cambios de código ni de recetas.

— Violeta · Testing y auditoría
