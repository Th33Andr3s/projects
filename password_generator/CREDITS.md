# Créditos

Última actualización: 2026-12-19

Recursos de terceros que usa `password_generator`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta) y la de Three.js en el registro npm (`three` 0.170.0, licencia MIT, no retirada).

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`: el fondo 3D decorativo | No |

### Huellas (SRI)

Solo este proyecto las lleva (D-14). Calculadas el 2026-12-19 sobre el archivo de cada URL y comparadas con la que publica su CDN.

| Recurso | URL | Huella | Publicada en |
|---|---|---|---|
| Font Awesome Free 6.7.2 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css | `sha512-Evv84Mr4kqVGRNSgIGL/F/aIDqQb7xQ2vcrdIwxfjThSH8CSR7PBEakCr51Ck+w+/U6swU2Im1vVX0SVk9ABhg==` | https://api.cdnjs.com/libraries/font-awesome/6.7.2?fields=sri |
| Three.js 0.170.0 | https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js | `sha256-zh+kGN4WoZSVqfcklVgOMBXXdFwpbTzgSFiX+QLd7fs=` | https://data.jsdelivr.com/v1/packages/npm/three@0.170.0?structure=flat |

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros. No hay imágenes, tipografías descargadas ni sonidos de terceros: la tipografía es la del sistema y el resto se dibuja con CSS, SVG y código propio. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los de la tabla.
