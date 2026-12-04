# CONTEXTO — Cotizaciones y cuentas de cobro

Última actualización: 2026-12-04

## 1. Qué es

Una página para que un negocio pequeño o una persona independiente haga sus cotizaciones y sus cuentas de cobro y las entregue en PDF con su logo, con clientes y catálogo guardados, totales con IVA y retención, numeración consecutiva, estados y un resumen del mes. No es facturación electrónica. No usa servidor ni cuentas: todo vive en el navegador, con Exportar e Importar en JSON.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: fase 6 (cierre) hecha. Las pruebas a mano de la sección 3 quedaron para la persona dueña.
- Siguiente paso: las pruebas a mano de la sección 3. Ninguna fase nueva está aprobada.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Encargo 2, fase 2: propuesta técnica aprobada; Thiago prepara el texto de `docs/03-arquitectura.md` |
| Vuelta | — |
| «Va» pendiente | Texto exacto de la arquitectura de la fase 2 |
| Último agente lanzado | Thiago |
| Fecha | 2026-12-04 |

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

## 7. Notas técnicas que no son obvias

- El PDF lo escribe `js/pdf_writer.js`, sin librerías (CLAUDE.md 2.2). Las pruebas de la fase 4 leyeron el PDF con PyMuPDF, fuera del proyecto; esas pruebas no están en el repositorio.
- Los totales se calculan una sola vez en `document_model.js`; la pantalla y el PDF los muestran tal cual.
- Las multiplicaciones de dinero usan BigInt para que los valores grandes salgan exactos.
- El contador de numeración vive aparte de la lista y solo sube.
