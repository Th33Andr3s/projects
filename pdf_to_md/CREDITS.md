# Créditos

Última actualización: 2026-12-03

Recursos de terceros que usa `pdf_to_md`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-02 en la publicación oficial de cada proyecto; la de Three.js, el 2026-12-03 en el registro npm (`three` 0.170.0, licencia MIT, no retirada).

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| pdf.js (`pdfjs-dist`, compilación `legacy`) | 6.5.438 | Mozilla y colaboradores | Apache 2.0 | https://github.com/mozilla/pdf.js, por jsDelivr | `js/pdf_reader.js`: leer el texto del PDF en el navegador, en un hilo de lectura aparte | No |
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html`: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`: el fondo 3D decorativo, que se detiene mientras se convierte | No |

## Solo desarrollo (no se publican)

| Herramienta | Versión | Licencia | Para qué |
|---|---|---|---|
| Deno | 2.9.8 | MIT | Formato (`deno fmt`) y análisis estático (`deno lint`) de HTML, CSS y JavaScript. Se instala fuera del repositorio |

## Contenido

No hay imágenes, tipografías descargadas ni sonidos de terceros. Los PDF de prueba de `tests/` se hicieron para este proyecto y su contenido es inventado.
