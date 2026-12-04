# Créditos

Última actualización: 2026-12-04

Recursos de terceros que usa `quotes_and_bills`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta) y la de Three.js en el registro npm (`three` 0.170.0, licencia MIT, no retirada).

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`: el fondo 3D decorativo | No |

## Solo en las pruebas

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| pdf.js (`pdfjs-dist`, compilación `legacy`) | 6.5.438 | Mozilla y colaboradores | Apache 2.0 | https://github.com/mozilla/pdf.js, por jsDelivr | `tests/`: leer el PDF que genera el proyecto, como lector independiente. La página publicada no lo carga | No |

## Datos y servicios

| Qué | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|
| Anchos de letra de Helvetica y Helvetica-Bold (archivos AFM de las fuentes estándar de PDF) | Adobe Systems Incorporated (© 1985 a 1997) | Se pueden usar, copiar y distribuir con cualquier fin y sin costo, con o sin modificación, si se conservan los avisos de copyright, no se distribuyen los AFM sin el aviso `MustRead.html`, se anotan las modificaciones y no se cambia ese párrafo. Texto verificado el 2026-12-04 en la copia de `MustRead.html` que distribuye Apache PDFBox (https://github.com/apache/pdfbox, `pdfbox/src/main/resources/org/apache/pdfbox/resources/afm/`); la dirección de descarga de Adobe no respondió ese día | Core 14 AFM Files de Adobe | `js/pdf_writer.js`: dos tablas de números (`REGULAR_WIDTHS` y `BOLD_WIDTHS`) para medir el texto de los PDF. Los AFM no se incluyen, solo esos anchos. Las fuentes no se incrustan en el PDF: lo hace el lector | Se copiaron solo los anchos, como números |
| Enlace de WhatsApp (`https://wa.me/...`) | WhatsApp | Es un servicio, no un recurso con licencia | https://wa.me | `js/document_layout.js`: arma el enlace con el mensaje; la persona lo abre | No aplica |

El escritor de PDF es propio (sin librerías): escribe PDF 1.4 con las fuentes estándar Helvetica y Helvetica-Bold.

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros. El logo del negocio lo sube cada persona en su navegador y no forma parte del repositorio. Ni imágenes, ni tipografías descargadas ni sonidos de terceros: la tipografía es la del sistema. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los anteriores.
