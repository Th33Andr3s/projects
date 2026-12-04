# Créditos

Última actualización: 2026-12-04

Recursos de terceros que usa `warehouse_dashboard`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta); la de Three.js, en el registro npm (`three` 0.170.0, licencia MIT, no retirada); la de Inter, en el archivo `LICENSE.txt` del repositorio https://github.com/rsms/inter (SIL OFL 1.1, «Copyright (c) 2016 The Inter Project Authors»), que es el origen que usa Google Fonts.

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js` lo carga; `js/renderer.js`, `js/static_scene.js`, `js/scene_entities.js` y `js/geometry_parts.js` dibujan con él la escena 3D del simulador (bodega, camiones, cajas y montacargas) | No |
| Inter (tipografía) | La que sirve Google Fonts, pesos 400, 500, 600 y 700 (sin versión fija) | The Inter Project Authors | SIL OFL 1.1 | https://github.com/rsms/inter, por Google Fonts | `index.html` y `css/styles.css` (`--font_ui`): toda la interfaz. Si no carga, se usa la tipografía del sistema | No |

## Datos de terceros

| Dato | Origen | Dónde se usa |
|---|---|---|
| Nombres y precios de venta de los 20 productos de fábrica | Precios publicados el 2026-10-12 por Falabella.com.co, Studio F y Arturo Calle, con IVA, según `docs/01-plan-de-trabajo.md` (sección 29). Los nombres son marcas de sus respectivos titulares (Barbie, Hot Wheels, LEGO, Squishmallows, Studio F, Levi's, Basement, Arturo Calle, Ecko, Federation, Urban Plus, Nike, Motorola, Sony, Samsung y Apple). Se usan solo como texto de ejemplo, sin logos ni imágenes | `js/catalog.js` |
| Costos de compra y unidades por caja de esos productos | Estimados por el proyecto a partir de márgenes brutos típicos tomados de informes de Inditex, Mattel, Damodaran y Best Buy, no de datos colombianos. No son precios reales de proveedor | `js/catalog.js` |
| Kilómetros por carretera desde Bogotá a las 27 ciudades de destino | «Aproximados», según el comentario de `js/catalog.js`; la fuente no está registrada | `js/catalog.js` |
| Contorno de Colombia y coordenadas de las ciudades | Dibujo propio y aproximado según `js/colombia_map.js`; no hay constancia de la fuente de las coordenadas | `js/colombia_map.js` |

La demanda por categoría se apoya en el informe de la CCCE citado en `docs/01-plan-de-trabajo.md` (sección 29); no se copia ningún archivo suyo.

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros. No hay imágenes, animaciones ni archivos de audio de terceros: el sonido ambiente se genera con la Web Audio API del navegador, con código propio. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los anteriores.
