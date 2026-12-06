# Créditos

Última actualización: 2026-12-06

Recursos de terceros que usa `generator_barcodes_qr`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta) y la de Three.js en el registro npm (`three` 0.170.0, licencia MIT, no retirada).

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`: el fondo 3D decorativo | No |

## Estándares y servicios

Los codificadores son propios (sin librerías): implementan especificaciones publicadas y no copian código de terceros.

| Qué | Origen | Dónde se usa |
|---|---|---|
| Código QR, modelo 2 | ISO/IEC 18004, según el comentario de `js/qr_encoder.js`. «QR Code» es marca registrada de DENSO WAVE INCORPORATED; según https://www.qrcode.com/en/faq.html (visto el 2026-12-04), la especificación se puede usar sin licencia ni cuota si se siguen las normas JIS o ISO, y la marca cubre la palabra, no el dibujo | `js/qr_encoder.js` |
| Dígito de control de GS1 (EAN-13, EAN-8, UPC-A, ITF-14) | Método de GS1, según el comentario de `js/barcode_encoder.js`. Este proyecto no asigna números comerciales | `js/barcode_encoder.js` |
| Enlace de chat de WhatsApp (`https://wa.me/...`) | Formato de enlace de WhatsApp. La página solo escribe el texto del enlace dentro del QR; no llama al servicio | `js/qr_encoder.js` |
| Tutorial de códigos QR de Thonky | Referencia de los valores de prueba, por decisión del titular del 2026-12-06 (`docs/01-plan-de-trabajo.md`). Solo se citan sus cifras de ejemplo (por ejemplo `HELLO WORLD` en 1-M); no se copió texto ni código. El 2026-12-06 no se pudo abrir (error de DNS), así que su licencia no está verificada | `tests/qr_encoder.test.js` (solo en las pruebas, no se publica) |
| Tablas de bloques de corrección de errores de QR (`Version.java`, ZXing) | https://github.com/zxing/zxing, licencia Apache 2.0. Solo los números de la tabla (palabras de corrección y bloques por versión y nivel), copiados a mano a un lector independiente para comprobar el codificador | `tests/qr_reader.js` (solo en las pruebas, no se publica) |

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros. No hay imágenes, tipografías descargadas ni sonidos de terceros: la tipografía es la del sistema y el resto se dibuja con CSS, SVG y código propio. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los de la tabla.
