# Créditos

Última actualización: 2026-12-04

Recursos de terceros que usa `book_life`. Ninguno se copia al repositorio: se cargan por CDN con versión fija (2.3 de `../CLAUDE.md`). Licencias verificadas el 2026-12-04 en la publicación oficial de cada proyecto; la de Font Awesome en https://fontawesome.com/license/free (página vigente ese día, no la de una versión concreta); la de Three.js, Lottie Player, Supabase JS y sus paquetes internos, en el registro npm (`three` 0.170.0, `@lottiefiles/lottie-player` 2.0.12 y `@supabase/supabase-js` 2.45.4, todos con licencia MIT y sin marca de retirados); la de Lora, en el archivo `ofl/lora/OFL.txt` del repositorio https://github.com/google/fonts.

## Se cargan en la web publicada

| Recurso | Versión | Autor | Licencia | Origen | Dónde se usa | Modificado |
|---|---|---|---|---|---|---|
| Font Awesome Free | 6.7.2 | Fonticons, Inc. | Iconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT | https://fontawesome.com, por cdnjs | `index.html` y el JavaScript que arma la interfaz: iconos junto a los botones y los avisos | No |
| Three.js (`three`) | 0.170.0 | mrdoob y colaboradores | MIT | https://github.com/mrdoob/three.js, por jsDelivr | `js/animations.js`, `js/home_book.js` y `js/fireworks.js`: el cielo y el libro 3D del inicio, las estrellas fugaces, el giro de hoja y los fuegos artificiales | No |
| Lottie Player (`@lottiefiles/lottie-player`) | 2.0.12 | LottieFiles y colaboradores (autor en npm: Jawish Hameed) | MIT | https://github.com/LottieFiles/lottie-player, por unpkg | `index.html`: reproduce las tres animaciones de `assets/lottie/` (corazón que late al cargar, confirmación al guardar y lluvia de corazones al final) | No |
| Supabase JS (`@supabase/supabase-js`) | 2.45.4 | Supabase | MIT | https://github.com/supabase/supabase-js, por jsDelivr (archivo `+esm`) | `js/auth.js`: sesión, base de datos y almacenamiento de fotos; los demás módulos lo usan a través de `auth.js` | No |
| Lora (tipografía) | La que sirve Google Fonts (sin versión fija) | The Lora Project Authors | SIL OFL 1.1 | https://fonts.google.com/specimen/Lora, por Google Fonts | `index.html` y `css/styles.css` (`--font_title`): los títulos y otros textos destacados del libro. Si no carga, se usa Georgia | No |

## Dentro de los paquetes anteriores

El archivo de cada paquete trae otras librerías empaquetadas. Se anotan las que declara el registro npm de cada versión (licencia leída el 2026-12-04 en `registry.npmjs.org`). No se abrió el archivo que sirve el CDN para confirmar cuáles incluye ni con qué versión exacta.

| Paquete | Versión declarada | Licencia | Va dentro de |
|---|---|---|---|
| `@supabase/auth-js` | 2.65.0 | MIT | Supabase JS 2.45.4 |
| `@supabase/postgrest-js` | 1.16.1 | MIT | Supabase JS 2.45.4 |
| `@supabase/realtime-js` | 2.10.2 | MIT | Supabase JS 2.45.4 |
| `@supabase/storage-js` | 2.7.0 | MIT | Supabase JS 2.45.4 |
| `@supabase/functions-js` | 2.4.1 | MIT | Supabase JS 2.45.4 |
| `@supabase/node-fetch` | 2.6.15 | MIT | Supabase JS 2.45.4 |
| `lottie-web` (Airbnb) | ^5.12.2 | MIT | Lottie Player 2.0.12 |
| `lit` (Google LLC) | ^2.1.2 | BSD-3-Clause | Lottie Player 2.0.12 |
| `pako` | ^2.0.4 | MIT AND Zlib | Lottie Player 2.0.12 |
| `resize-observer-polyfill` | ^1.5.1 | MIT | Lottie Player 2.0.12 |

## Servicios

| Servicio | Para qué | Nota |
|---|---|---|
| Supabase (plan gratuito) | Base de datos, inicio de sesión y almacenamiento privado de las fotos | Es un servicio, no un recurso con licencia. El proyecto se pausa tras 7 días sin actividad (ver `README.md`). No se revisaron en esta ocasión las condiciones del plan gratuito |
| Google Fonts | Sirve la tipografía Lora | Excepción aprobada por el titular solo para este proyecto (D-15 de `docs/02-decisiones-tecnicas.md`): Lora no está en la lista de 2.3 de `../CLAUDE.md` |

## Contenido

`assets/icons/favicon.ico` es la marca personal del titular, no un recurso de terceros.

**Animaciones Lottie propias del proyecto, pendientes de confirmar.** Los tres archivos de `assets/lottie/` (`save_heart.json`, `loading_heart.json` y `end_hearts.json`) no tienen su origen registrado: el commit que los agregó (12e8e0d) no lo anota. Sus capas tienen nombres propios en snake_case y todas usan las mismas curvas de suavizado, lo que sugiere que se hicieron para el proyecto, pero no hay constancia. Hasta que el titular confirme su origen y su licencia no se declaran como propias.

No hay otras imágenes ni sonidos de terceros. Las fotos del libro viven en Supabase y no forman parte del repositorio. En el código y los documentos no se encontró ningún otro recurso de terceros distinto de los anteriores.
