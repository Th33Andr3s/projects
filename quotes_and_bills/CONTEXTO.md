# CONTEXTO — Cotizaciones y cuentas de cobro

Última actualización: 2026-12-21

## 1. Qué es

Una página para que un negocio pequeño o una persona independiente haga sus cotizaciones y sus cuentas de cobro y las entregue en PDF con su logo, con clientes y catálogo guardados, totales con IVA y retención, numeración consecutiva, estados y un resumen del mes. No es facturación electrónica. No usa servidor ni cuentas: todo vive en el navegador, con Exportar e Importar en JSON.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago.
- Último paso terminado: fase 6 (cierre) hecha. Las pruebas a mano de la sección 3 quedaron para la persona dueña.
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece. Siguen pendientes las pruebas a mano de la sección 3.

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

### Qué no se pudo comprobar en el cierre
- **La impresión real:** `window.print()` se llamó (con la vista previa ya dibujada) pero el navegador de pruebas no imprime, así que la hoja de impresión (`@media print`, solo el documento y sin la interfaz) queda para la prueba a mano.
- **El dibujo del fondo 3D** (la ventana del navegador de pruebas está oculta).
- **Abrir el PDF en Chrome, Edge, Acrobat y los visores de celular**, y descargar y abrir los archivos de verdad (allí las descargas se interceptaron).

### Pruebas que solo se pueden hacer a mano
1. **Abrir el PDF** en Chrome, Edge, Acrobat Reader y el visor de un celular Android y de un iPhone: logo, tildes, alineación de los números, salto de página con 40 renglones y "Página 1 de 2".
2. **Imprimir en papel** (o "Guardar como PDF" desde el diálogo de impresión del navegador) un documento desde la vista previa y comparar con el PDF: que salga solo el documento, sin menús ni botones, y que una tabla larga pase a la hoja siguiente con su cabecera.
3. **Enviar de verdad:** tocar Enviar por WhatsApp con un número propio y comprobar que abre el chat con el resumen; tocar Correo y comprobar que abre el programa de correo con asunto y cuerpo. Adjuntar el PDF a mano.
4. **Un flujo completo en el celular:** llenar Mi negocio con logo (elegido desde la galería), crear un cliente y dos productos, hacer una cotización con renglones del catálogo, marcarla aceptada, convertirla en cuenta de cobro, marcarla pagada y verla en el Resumen. Mirar que los renglones apilados se llenen cómodos con el teclado del teléfono y que los campos de número muestren el teclado numérico.
5. **Respaldo entre equipos:** exportar en un equipo, importar en otro y comprobar que todo está igual, incluido el logo.
6. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/quotes_and_bills/` y comprobar que carga sin errores, con iconos y fondo, y que descarga el PDF. Si se ve una versión vieja, recargar con Ctrl y F5.
7. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto, y mirar el fondo a simple vista en un monitor (hojas translúcidas detrás de la tarjeta, sin tapar el texto).
8. **Un caso real:** hacer con la página una cotización que ya hayas hecho en otra herramienta y comparar los totales (IVA y retención) con tu cuenta; si algún redondeo difiere de tu contador, anota el caso.

## 4. Decisiones abiertas

Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md), sección «Decisiones abiertas».

## 5. Mapa de documentos

| Documento | Para qué sirve |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado, pendientes y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, «Queda fuera», fases, cierre, riesgos y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Módulos, dinero y redondeo, numeración, validación, escritor de PDF, respaldo, valores de comprobación y formato |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8). Antes de trabajar, leer `CLAUDE.md` de la raíz, este archivo y el plan.

Pruebas (necesitan conexión, porque pdf.js se carga por CDN; sin ella fallan con aviso): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 10 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- El PDF lo escribe `js/pdf_writer.js`, sin librerías (CLAUDE.md 2.2). Las pruebas de `tests/` lo leen por sus bytes y con pdf.js, que solo cargan las pruebas. Las pruebas originales de la fase 4 lo leían con PyMuPDF, fuera del proyecto, y no están en el repositorio.
- Los totales se calculan una sola vez en `document_model.js`; la pantalla y el PDF los muestran tal cual.
- Las multiplicaciones de dinero usan BigInt para que los valores grandes salgan exactos.
- El contador de numeración vive aparte de la lista y solo sube.
