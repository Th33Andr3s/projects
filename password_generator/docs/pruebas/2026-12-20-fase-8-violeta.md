# Informe de pruebas, fase 8 (aviso de copia, nota de privacidad, textos y consola sin WebGL)

Proyecto: `password_generator`. Fecha: 2026-12-20. Pruebas de Violeta, sobre los commits `0ac4b8a`, `9758174`, `1fc79e2`, `91ec4a5`, `f8f6fc6` y `e26ec2f` de Damián, contra los siete criterios de aceptación de la fase 8 (`docs/01-plan-de-trabajo.md`, sección 4). Navegador: Chrome 159.0.8154.108 de escritorio, sin ventana. No cambié código del producto.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite (`python tests/run_tests.py`) | **115 ejecutadas, 115 `PASA`, 0 `FALLA`, 0 `BLOQUEADA`, 0 `NO EJECUTADA`**, código 0. Son 98 de Damián y 17 mías |
| `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` | Sin diferencias ni advertencias (19 y 17 archivos) |
| Comprobaciones en el navegador, fuera de la suite | **14 ejecutadas, 14 `PASA`** (sección 3) |
| Control negativo propio | **13 de 13** alteraciones hicieron caer mi archivo de pruebas; la copia sin alterar dio `PASS 17/17` |
| Control negativo de Damián, repetido por mí | **9 de 9** alteraciones hicieron caer la suite (con la copia sin alterar en `PASS 115/115`) |
| Errores nuevos | **0** |
| Observaciones | 4 (sección 3, «Observaciones») |

Criterios de aceptación:

| # | Criterio | Resultado |
|---|---|---|
| 1 | Copia bloqueada: aviso visible junto al botón y `#copy_status` anunciado | **Cumple**, en 5 tamaños de pantalla |
| 2 | La nota de privacidad dice el texto aprobado | **Cumple** (leído en el DOM real y por prueba) |
| 3 | `js/main.js` sin textos visibles; la página dice las mismas palabras salvo 1 y 2 | **Cumple** |
| 4 | Sin WebGL, consola sin errores y contraseña generada; con WebGL, fondo como antes | **Cumple** en Chrome, apagando WebGL de dos formas |
| 5 | Cada cambio con prueba y control negativo; suite, `deno fmt` y `deno lint` limpios | **Cumple** |
| 6 | Sección 4 de la arquitectura describe el producto; nota de E-005 resuelta | **Cumple**, con las frases por poner al día de la sección 6 |
| 7 | Frases de la arquitectura escritas antes de implementar, al día con este informe | **Pendiente de Antonella y Thiago**: la lista está en la sección 6 |

## 2. Estado de errores anteriores

| ID | Estado | Cómo lo comprobé |
|---|---|---|
| E-005 (sin WebGL, Three.js escribía 3 errores) | **CORREGIDO** | Sección 3, comprobaciones 1 y 2: con la copia de antes de la fase, 3 errores en las dos formas de apagar WebGL; con la copia nueva, 0 |
| E-001 a E-004 (frases de la sección 4 de la arquitectura) | **CORREGIDOS** y siguen así | Leí `docs/03-arquitectura.md`: 4.1 nombra `dom.copy_icon` y el lienzo; 4.7 dice que la profundidad va de −9 a 9; 4.9 dice «ninguna fuente de texto descargada» y la fila de `--color_notice` dice «texto y borde izquierdo» |

## 3. Qué comprobé y cómo

Todas las comprobaciones de navegador usaron Chrome 159 sin ventana, con la caché apagada, un perfil temporal y la página servida desde `http://127.0.0.1` con `python -m http.server`.

| # | Comprobación | Resultado |
|---|---|---|
| 1 | Sin WebGL (`--disable-3d-apis`): consola, peticiones y contraseña | `PASA`. 0 mensajes, 0 excepciones, 8 peticiones y **ninguna a `three.module.js`**; contraseña de 16 caracteres generada; `getContext("webgl2")` pedido una vez, a un lienzo fuera de la página, y devolvió nulo |
| 2 | Sin GPU (`--disable-gpu --disable-software-rasterizer`), segunda forma de quedarse sin WebGL | `PASA`. Mismo resultado que la 1: 0 hallazgos |
| 3 | Con WebGL: consola y fondo | `PASA`. 0 mensajes; `three.module.js` pedido una vez; contextos pedidos: uno suelto y luego `scene_canvas`, los dos `webgl2`. Dibujos a los 1,5 y a los 3 s: 32 y 58 con la página nueva, 35 y 62 con la de antes de la fase |
| 4 | Con movimiento reducido emulado | `PASA`. 1 dibujo quieto, igual que antes de la fase |
| 5 | Aviso de copia fallida en 320×568, 360×740, 390×844, 768×1024 y 1440×900 | `PASA`. Visible (el aviso mide de 85 a 150 px de alto), texto exacto de la opción 2, `role="status"`, clase `notice`, color `rgb(251, 191, 119)`, 14,4 px, peso 600. Está debajo de los botones y encima de la barra de fortaleza. Sin desplazamiento horizontal. Texto del botón: «Copia a mano» y el icono de copia |
| 6 | El aviso dura hasta la siguiente acción | `PASA`. Idéntico a los 0,8 s y a los 3,5 s (5 de 5 tamaños) |
| 7 | Transiciones desde el estado de fallo | `PASA`. Se oculta (clase `visually_hidden`, texto vacío, botón «Copiar») al **generar otra**, al **mover el deslizador**, al **marcar una casilla**, al **cambiar «evitar confusos»** y al **copiar bien** («Copiada», icono de visto, el mensaje queda oculto y a los 2 s vuelve todo al inicio). Dos fallos seguidos: sigue el mismo aviso. Una longitud escrita que no vale (por ejemplo, 3) lo deja como está |
| 8 | Tras el fallo, la contraseña queda seleccionada | `PASA`. La selección es igual a la contraseña, 16 de 16 caracteres, en los 5 tamaños |
| 9 | Árbol de accesibilidad de Chrome | `PASA`. `#copy_status` es `status`, no ignorado, `live=polite`, `atomic=true`, antes y después del fallo |
| 10 | Navegador sin `navigator.clipboard` | `PASA`. Mismo aviso a la vista y contraseña seleccionada |
| 11 | La nota de privacidad es cierta: generar 5 veces, copiar y cambiar opciones | `PASA`. 0 peticiones nuevas después de las acciones; ninguna con método distinto de `GET`; la contraseña no está en ninguna URL ni en el almacenamiento; `localStorage` solo tiene `password_generator_options`; sin cookies, `sessionStorage`, IndexedDB ni cachés. El texto del DOM es el aprobado |
| 12 | Contraste (`BotDeContraste`), 3 estados: inicial, aviso de copia fallida y aviso de copia más aviso de opciones | `PASA`. 37, 38 y 39 textos y 10 bordes en cada estado, 0 fallos. El texto del aviso de copia mide **8,01:1** (umbral 4,5:1), igual al cálculo de la arquitectura |
| 13 | Diseño adaptable (`BotDeRevisiónDeDiseñoAdaptable`), 5 tamaños por 2 escalas de texto | `PASA`. 10 corridas, 0 desbordes, solapes, recortes ni objetivos pequeños |
| 14 | Teclado (`BotDeNavegaciónPorTeclado`) | `PASA`. 11 paradas, 0 hallazgos; el aviso no es enfocable y no añade paradas |

Además, **leído, no ejecutado** (rótulo del catálogo: «leído»):

- `git diff 32af4aa HEAD -- js/main.js js/animations.js`: las funciones `random_index`, `pick_character`, `get_active_alphabets` y `generate_password` no tienen ninguna línea cambiada. No repetí la prueba estadística de 28 minutos, porque la generación no cambió.
- Los diez textos que existían antes de la fase tienen en `js/texts.js` las mismas palabras que en `js/main.js` del commit `32af4aa`. Lo vigila además mi prueba nueva (la lista de palabras de antes está escrita en la prueba).
- Con Three.js caído y WebGL disponible (`Fetch.failRequest` sobre `three.module.js`, que la página pidió y se le negó una vez): la contraseña se genera y no sale ninguna excepción. El único mensaje es el que escribe el propio navegador, `Failed to load resource: net::ERR_FAILED`. Esto no cambió con la fase.
- Sección 4 de la arquitectura contrastada con el código: 4.1 (archivos y arranque), 4.6 (tabla de resultados, `#copy_status`, 2.000 ms, textos y claves de `TEXTS`), 4.7 (`detect_webgl2`, `start_scene(canvas, options)`, límite documentado), 4.8 y 4.10. No encontré ninguna afirmación falsa. El plan, 3.1, también coincide.

### Mis pruebas nuevas (`tests/violeta_phase8.test.js`, 17 pruebas)

Cubren lo que las de Damián no vigilaban:

- `js/texts.js` como módulo: sus 11 claves exactas, congelado, y las 9 palabras fijas de antes (más `strength_bits`) escritas en la prueba.
- La página dice las palabras de antes: «Muy fuerte» (101 bits), «Débil» (39), «Fuerte» (65), «Aceptable» (40), «Copiada», su mensaje, el regreso a «Copiar» a los 2 s y el aviso de la última casilla.
- 10 pruebas de geometría del aviso (320, 360, 390, 768 y 1440 px, con el texto al 100 % y al 200 %): dentro de la tarjeta, debajo de los botones, encima de la barra de fortaleza, sin desplazamiento horizontal.
- Sin `navigator.clipboard` también se avisa y queda seleccionada.
- Un fallo a 1 s de una copia buena: el temporizador de la copia buena no lo oculta.
- Una longitud escrita que no vale no oculta el aviso; una válida sí.
- El botón y el aviso vuelven como al inicio tras un fallo y generar otra.
- Nada sale de la página al generar, cambiar opciones y copiar: sustituí `fetch`, `XMLHttpRequest.open`, `sendBeacon`, `WebSocket` y `Image` dentro del `iframe` y ninguno se llamó; `localStorage` solo tiene la clave de opciones y no contiene la contraseña.

Registré el archivo en `TEST_FILES` de `tests/index.html` (una línea), como en las fases anteriores. El total subió de 98 a 115.

### Control negativo (H.1)

Siempre en copias fuera del repositorio, una alteración cada vez, con el diff de cada copia impreso. En las copias de mi control dejé en el ejecutor solo mi archivo (por velocidad); el de Damián lo repetí con la suite entera.

Mis 13 alteraciones (todas dieron código 1):

| Alteración | Prueba que cayó |
|---|---|
| M1 quitar el `clearTimeout` de `show_copy_result` | El fallo tras una copia buena (1 de 17) |
| M2 `navigator.clipboard?.writeText` | Sin portapapeles (1) |
| M3 CSS: aviso con `margin-left: 120px` | Geometría, 3 de 10 (320 y 360 con texto al 200 % y una más) |
| M4 CSS: aviso en `position: absolute` | Geometría, 10 de 17 |
| M5 «Débil» sin tilde en `texts.js` | Módulo `texts.js` y palabras de antes (2) |
| M6 quitar `Object.freeze` | Módulo `texts.js` (1) |
| M7 una clave de más en `texts.js` | Módulo `texts.js` (1) |
| M8 otro texto de «Copiada» | Módulo `texts.js` y palabras de antes (2) |
| M9 `sendBeacon` con la contraseña | Nada sale de la página (1) |
| M10 `fetch` con la contraseña en la URL | Nada sale de la página (1) |
| M11 la contraseña en `localStorage` | Nada sale de la página (1) |
| M12 una longitud que no vale reinicia el aviso | Longitud que no vale (1) |
| M13 `XMLHttpRequest` | Nada sale de la página (1) |

Las 9 alteraciones de Damián que repetí con la suite entera (todas, código 1):

| Alteración | Pruebas que cayeron |
|---|---|
| A1 aviso oculto al fallar | 15 (las dos de aviso de `page.test.js`, las mías de geometría y más) |
| A2 sin `role` | 3 |
| A4 temporizador también al fallar | 1 (la del aviso visible) |
| A6 no se oculta al reiniciar | 3 |
| T1 texto con espacios en `main.js` | 1 (`main.js` sin textos visibles) |
| T4 una palabra de la nota | 1 (nota de privacidad) |
| W1 sin comprobar WebGL | 4 |
| W2 pide `webgl` en lugar de `webgl2` | 2 |
| W3 no suelta el contexto | 1 |

Control de la receta `BotDeDetecciónDeRecursosFaltantes`: sobre la copia de antes de la fase y con WebGL apagado, dio código 1 con los 3 errores de E-005, en las dos formas de apagarlo. Sobre su `fixture` (servido como archivo local, no por `http`) dio código 1 con 7 hallazgos: pasa el control, aunque la cuenta difiere de la documentada.

### Observaciones (sin error)

- **O-1. «Ctrl + C» se parte en dos líneas a 360 px.** En la captura de 360×740, «Ctrl» queda al final de una línea y «+ C o, …» al principio de la siguiente. El texto es el aprobado por el titular, así que no lo toqué. Es un detalle de pulido (Bajo si el titular lo quiere tratar): se evitaría con espacios que no se separan, y eso cambia el texto aprobado.
- **O-2. Un segundo fallo no cambia nada a la vista.** Si la persona vuelve a pulsar «Copia a mano» y vuelve a fallar, el aviso es idéntico. Es coherente con el plan, 3.1 («hasta la siguiente acción»), pero no hay señal de que el intento se hizo.
- **O-3. El plan, 3.1, y 4.6 dicen que «volver a copiar» termina el aviso.** Solo lo termina una copia que sale bien; si vuelve a fallar, sigue. Lo comprobé en la transición 7. Es una redacción corta, no un defecto.
- **O-4. El desplazamiento vertical aumenta mientras el aviso se ve**, como anticipó Thiago: 320×568 pasa de 325 a 485 px, 360×740 de 98 a 214, 390×844 de 1 a 117 y 1440×900 de 0 a 85; 768×1024 sigue sin desplazamiento. Medido como `scrollHeight` menos el alto de la ventana, con el ancho fijado sin `mobile: true`.

## 4. Errores

No encontré ninguno. Nada de lo que reproduje contradice un criterio de aceptación.

## 5. Bots del catálogo

Producto: sitio web estático de una página (guía, 18.2), con una animación 3D y un portapapeles. Tablas de «Cómo elegir»: web (secciones 5, 6, 10 y 15) más las fichas «Aplica: Todos».

**Usados**

| Bot | Receta |
|---|---|
| BotDeDetecciónDeRecursosFaltantes | **Pulida a 1.1**: el informe guarda ahora `requested_urls`, para demostrar que no se pidió `three.module.js` |
| BotDeContraste | Sin cambios (1.1) |
| BotDeRevisiónDeDiseñoAdaptable | Sin cambios (1.0) |
| BotDeNavegaciónPorTeclado | Sin cambios (1.0) |
| BotDeEjecuciónDePruebas, BotDePruebaDeRegresión | Sin receta: la suite entera y el diff contra `32af4aa` |
| BotDeAnálisisEstático | Sin receta: `deno fmt` y `deno lint` |
| BotDeVerificaciónDeCorrecciones | Sin receta: E-005 con la copia de antes y la nueva |
| BotDeValidaciónDeMensajes | Sin receta: textos del aviso, de la nota y de `texts.js` |
| BotDePrivacidad | Sin receta: la comprobación 11 y la prueba de «nada sale» |
| BotDeLectorDePantalla (parcial) | Sin receta: solo el árbol de accesibilidad, no un lector real |

**Descartados**

- Los de videojuego y de móvil de las secciones 5 y 6: no aplican a una web de una página.
- BotDeFPS, BotDeGPU, BotDeCargaDeRecursos, BotDeRendimiento y BotDePresupuestoDeRendimiento: la fase no toca el rendimiento, salvo un contexto WebGL más por carga, que no medí; solo conté dibujos.
- Los de carga, estrés, picos, resistencia, concurrencia y escalabilidad: no hay servidor ni metas de usuarios.
- BotDePruebaDeFormularios (solo hay un campo numérico y no se tocó), BotDePruebaDeNavegación, BotDePruebaDeSEO, BotDePruebaDeCookies y BotDePruebaDeEnlacesRotos: sin cambios ni relación con la fase.
- BotDeRevisiónDeSecretos y BotDeRevisiónDeDependencias: la fase no añade claves ni dependencias.
- BotDeValidaciónOrtográfica y BotDeValidaciónGramatical: leí los textos nuevos; no los ejecuté como bot.
- BotDePruebaDeCompatibilidadDeNavegadores: solo hay Chrome.
- BotDeCalidadDeDatos y el resto de la sección 14: no hay datos ni reportes.

## 6. No cubierto

- **Lector de pantalla real y celular real.** No probé el anuncio hablado del aviso, ni que la contraseña quede seleccionada y que «mantén pulsado → Copiar» funcione en iPhone y Android. Solo el árbol de accesibilidad de Chrome.
- **Otros navegadores.** Solo Chrome 159 de escritorio.
- **Un equipo sin WebGL de verdad.** Lo apagué de dos formas, con opciones del navegador.
- **El tiempo que cuesta la comprobación de WebGL.** No lo medí.
- **WebGL 2 que existe al comprobar y falla al crear la escena.** Es el límite que documenta 4.7; no lo reproduje.
- **La copia real del portapapeles.** En estas pruebas se sustituye `navigator.clipboard`. Un clic real con Chrome sin ventana, sin sustituirlo, dio «Copiada»; no leí el contenido del portapapeles.
- **El anuncio repetido de un mismo texto** (O-2) con un lector de pantalla: es una hipótesis.
- **Prueba estadística del azar.** No la repetí: las cuatro funciones de generación no cambiaron.
- **Lo que esta suite no puede vigilar hacia adelante:** la consola sin WebGL no la cubre ninguna prueba de la suite; la vigila la receta, que se ejecuta a mano.

### Frases de `docs/03-arquitectura.md` que este informe deja cortas o por contrastar (criterio 7)

No las edité. Las nombro para Antonella y Thiago:

1. Línea 538 (intro de la sección 4): «Se contrasta con el código al probar la fase». Ya se contrastó (este informe, sección 3, «leído»).
2. Línea 845 (4.10, contrastes): «en el navegador no se midió» sobre el aviso de la copia fallida. Se midió: 8,01:1, en el estado con la copia bloqueada.
3. Línea 847 (4.10, sin WebGL): se comprobó con `--disable-3d-apis` y también con `--disable-gpu --disable-software-rasterizer`; sigue sin probarse en un equipo sin WebGL de verdad.
4. Línea 86 (1.4): «Todo se prueba por la página, con dos excepciones». `violeta_phase8.test.js` importa `js/texts.js` directamente: son tres.
5. Línea 172 (1.5): «dos pruebas de `violeta_catalog.test.js` lo buscan por su título (`page under test`)». También lo hacen varias de `violeta_phase8.test.js`.
6. Árbol de 1.1, lista de 1.4 y control negativo de 1.8: añadir mi archivo, con sus 17 pruebas y las 13 alteraciones.
7. Línea de 1.13, «Que `violeta_sri.test.js`, `violeta_randomness.test.js`, `texts.test.js` y `animations.test.js` sigan en `TEST_FILES`»: añadir `violeta_phase8.test.js`. Damián anotó que quitar `animations.test.js` de la lista no hace caer ninguna prueba; lo confirma que 1.13 ya lo dice.
8. 1.13: un bloque «Comprobado al implementar la fase 8» con las comprobaciones 1 a 14 de este informe.
9. 1.4 y 1.8 no nombran las 2 pruebas extra de `animations.test.js` ni la comprobación del estado inicial oculto de `#copy_status` (aviso de Damián).
10. Línea 672 de 4.6 y plan 3.1: «volver a copiar» (O-3).

## 7. Pruebas recomendadas

> Recomiendo esta prueba: en un iPhone y en un Android reales, forzar la copia fallida (abrir la página por `http` desde la red local) y comprobar que la contraseña queda seleccionada, que el aviso se lee entero a 360 px y que «mantén pulsado → Copiar» funciona. Puede tomar unos 15 minutos (estimado, no medido). Sirve para cubrir el celular real, que ninguna prueba de la fase toca.

> Recomiendo esta prueba: con VoiceOver, TalkBack y NVDA, provocar la copia fallida y comprobar que el aviso se anuncia, también al repetir el fallo con el mismo texto (O-2). Puede tomar unos 30 minutos (estimado, no medido). Sirve para cubrir lo que el árbol de accesibilidad no demuestra.

> Recomiendo esta prueba: abrir la página en un equipo o navegador sin WebGL de verdad (por ejemplo, un Chrome con la aceleración desactivada en sus ajustes) y leer la consola. Puede tomar unos 20 minutos (estimado, no medido). Sirve para confirmar E-005 fuera de las opciones del navegador que usé.

> Recomiendo esta prueba: una prueba permanente de la consola sin WebGL, como lanzador aparte de la suite (Python y el puerto de depuración de Chrome, como `run_tests.py`), para que una fase futura no reintroduzca E-005. Puede tomar unas 2 horas de Damián (estimado, no medido). Sirve para vigilar con una máquina lo que hoy solo vigila una receta que se ejecuta a mano. Necesita autorización: es un archivo nuevo en `tests/`.

## 8. Dudas para Antonella

1. **O-1, «Ctrl + C» partido a 360 px.** (a) Dejarlo como está. (b) Proponer al titular espacios que no se separan en el texto aprobado. Recomiendo (a) salvo que el titular lo note en un celular: cambiaría un texto que ya aprobó.
2. **O-3, «volver a copiar».** (a) Dejar el plan, 3.1, y 4.6 como están. (b) Cambiar la frase por «o copiar bien», que es lo que hace el código. Recomiendo (b): es lo exacto (guía, I.2).
3. **Criterio 7.** Las 10 frases de la sección 6 son un cambio de documentos: ¿quién las redacta, Thiago antes del cierre?

## 9. Lecciones

- **`python -I` ignora `PYTHONIOENCODING`** (porque `-I` implica ignorar las variables de entorno). Con la salida redirigida a un archivo, el texto salió en la codificación local. Usa `python -X utf8`, que sí vale con `-I`.
- **Chrome sin ventana hereda de Windows el movimiento reducido**, y con él el fondo dibuja una sola vez: parecía que no animaba. Emula `prefers-reduced-motion: no-preference` con `Emulation.setEmulatedMedia` antes de contar dibujos.
- **Una receta que solo da un conteo** («8 peticiones») no sirve para demostrar que algo no se pidió; por eso la pulí para guardar la lista de URL.

## 10. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, por la ruta `.../agents-work/plugin/../GUIA_PROYECTOS.md` resuelta a `agents-work/GUIA_PROYECTOS.md`. Apliqué 1, 2, A.3, C.3, D.2, D.3, F.2, G.2 y G.3, H.1 a H.5, I.2, J.2 a J.4, M.3 y M.5, 18.2 (W-13, W-20, W-24, W-25, W-26) y la plantilla 20.5.
- `docs/06-lecciones.md`: líneas 1 a 139 de 139.
- Proyecto: `CLAUDE.md` de `projects`, `CONTEXTO.md`, el plan (sección 4, fase 8, secciones 3.1, 6 y 7), la arquitectura (secciones 1.1 a 1.13 y 4 enteras, salvo 1.9 a 1.12 y la 4.9 de lectura rápida), la propuesta de Thiago, el informe de Damián, el informe de la fase 7 vuelta 1, `index.html`, `css/styles.css` (`.notice`, `.visually_hidden`, `:root`), `js/main.js`, `js/animations.js` (hasta la línea 140), `js/texts.js`, `tests/animations.test.js`, `tests/page_driver.js` y el diff de `tests/page.test.js`.
- Catálogo: `README.md`, «Cómo elegir» de `pruebas.md` y las fichas por nombre, «Cubre» y «Aplica»; las recetas de los cuatro bots usados.
- Choques entre la guía y las reglas del proyecto: ninguno.

## 11. Archivos y commits

Escribí en el proyecto:

- `tests/violeta_phase8.test.js` (nuevo, 17 pruebas).
- `tests/index.html` (una línea: `./violeta_phase8.test.js` en `TEST_FILES`).
- `docs/pruebas/2026-12-20-fase-8-violeta.md` (este informe).

Recetas cambiadas, fuera del proyecto, sin commit (las presenta Antonella):

- `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/BotDeDetecciónDeRecursosFaltantes.ts` y `.md`, versión 1.1.

Temporales, en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\vio_f8\`: `vio_f8_probe.ts`, `vio_f8_cdn_down.ts`, `vio_f8_mut.py`, `vio_f8_mut_full.py`, `old\` (copia del commit `32af4aa`), las copias de las alteraciones (`mut\`, `mut2\`, `mut3\`) y `out\` (capturas y JSON).

Procesos: arranqué dos servidores de Python (puertos 8101 y 8102) y cuatro Chrome sin ventana (9333, 9334, 9335 y de nuevo 9333). Los cerré por su identificador y comprobé por línea de comandos que no queda ninguno mío. No instalé ni descargué nada: usé Chrome, Python y Deno 2.9.8 del equipo.

Commit del informe y las pruebas: ver `git log` (un solo commit, `test(password_generator): pruebas de violeta de la fase 8 e informe`).

— Violeta · Testing y auditoría
