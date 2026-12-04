# Créditos

Última actualización: 2026-12-04

Recursos de terceros que usa `measurement_calculator`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta) y la de Three.js en el registro npm (`three` 0.170.0, licencia MIT, no retirada).

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`: el fondo 3D decorativo | No |

## Datos de referencia

| Dato | Origen | Dónde se usa |
|---|---|---|
| Factores de conversión de las unidades | «La definición oficial de cada unidad», según el comentario de `js/units.js`; la fuente concreta de cada factor no está registrada | `js/units.js`: la tabla de magnitudes y unidades |
| Gramos por mililitro de cada ingrediente | Valores aproximados; sin fuente registrada | `js/units.js` (`INGREDIENT_DENSITIES`): la conversión de cocina con ingrediente |

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros. No hay imágenes, tipografías descargadas ni sonidos de terceros: la tipografía es la del sistema y el resto se dibuja con CSS, SVG y código propio. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los de la tabla.
