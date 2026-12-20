# Informe de pruebas: fase 7, vuelta 1 (correcciones de E-001 a E-004, H-3 y H-6)

Fecha: 2026-12-20. Autora: Violeta. Informe anterior de la fase: `docs/pruebas/2026-12-20-fase-7-violeta.md` (commit `b5dd364`). Contrasté con el código las cuatro correcciones de la sección 4 de `docs/03-arquitectura.md` (commit `1ff4aed`) y la frase del lienzo; reproduje H-3 (WebGL apagado) y medí H-6 (contraste de los controles que dibuja el navegador). No cambié código, pruebas ni la arquitectura.

Decisiones del titular que respaldan el encargo (2026-12-20): «Sí, apruébalas» (las cuatro correcciones), «Sí, añade la frase del lienzo», «Que Violeta lo reproduzca con WebGL apagado» (H-3) y «Que Violeta mida su contraste en Chrome» (H-6).

Distingo **comprobado** (ejecutado o medido en Chrome 159), **leído** e **hipótesis**.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial, `python tests/run_tests.py`, con las correcciones escritas | `PASS 85/85`, código 0 |
| Texto escrito frente al texto aprobado por Thiago (4 correcciones y la frase del lienzo) | Las 4 frases nuevas, con la frase del lienzo metida donde se aprobó, aparecen una sola vez en el archivo |
| `js/`, `css/`, `index.html` y `tests/` entre `e367aab` y `HEAD` | Sin cambios |
| E-001 a E-004 | Los cuatro `CORREGIDO` |
| H-3, sin WebGL | **FALLA**: 3 errores en la consola en cada una de las 2 corridas (E-005, Bajo) |
| H-3, control con WebGL | `PASA`: ningún mensaje |
| H-6, contraste de los controles nativos (Chrome 159, Windows) | Todos los medidos superan 3:1 en su borde o su relleno; el interior sin llenar del carril es 1,45:1, rodeado por una línea de 4,41:1 |
| Bloqueadas | 0 |
| No ejecutadas | Ver sección 6 |

## 2. Estado de errores anteriores

| ID | Estado | Cómo lo comprobé |
|---|---|---|
| E-001 (4.9, «sin ninguna fuente descargada») | **CORREGIDO** | El texto dice ahora «sin ninguna fuente de texto descargada» y que la única tipografía descargada es la de los iconos. **Comprobado:** con la red registrada, la página pidió `fa-solid-900.woff2` y `fa-regular-400.woff2` a cdnjs, y ninguna otra fuente (en las 4 corridas) |
| E-002 (4.1, «por su `id`») | **CORREGIDO** | El texto nombra la excepción `dom.copy_icon`, «dentro de `#copy_button`» (`js/main.js` línea 55), y la frase del lienzo: «se busca aparte, por su `id`, en la última instrucción». Leído: `start_scene(document.getElementById("scene_canvas"))` es la última instrucción del archivo (línea 357) |
| E-003 (4.7, «profundidad 9») | **CORREGIDO** | El texto dice «va de −9 a 9: `FIELD_DEPTH` vale 9 y es la distancia a cada lado del centro». Leído y calculado: posiciones de −1 a 1 (`animations.js` líneas 102 a 104), escala en z igual a `FIELD_DEPTH` = 9 (líneas 24 y 199 a 203) |
| E-004 (4.9, fila `--color_notice`) | **CORREGIDO** | El texto dice «texto y borde izquierdo» y que el fondo lleva el mismo color al 10 % escrito en su regla. Comprobado en la vuelta anterior: `borderLeftWidth` 4 px, `borderTopWidth` 0 px; `css/styles.css`, `.notice`, lo confirma |

Ninguna regresión: la suite sigue en 85/85 y la sección 4 no cambió en nada más (la diferencia entre `e367aab` y `1ff4aed` son cuatro líneas).

## 3. Errores

### E-005. Sin WebGL, Three.js escribe 3 errores en la consola

- **Severidad:** Bajo
- **Dónde:** `js/animations.js`, `start_scene` y `build_scene`; efecto visible en la consola de la página
- **Pasos para reproducir:** 1. Servir el proyecto con `python ../dev_server.py`. 2. Abrir Chrome sin ventana con `--disable-3d-apis` y depuración remota. 3. Abrir `index.html` y leer los eventos `Runtime.consoleAPICalled`, `Runtime.exceptionThrown` y `Log.entryAdded` durante 6 segundos, y luego regenerar y cambiar la longitud.
- **Esperado:** consola sin errores, como pide `CLAUDE.md` 1.5 y el plan (3.3: «Sin `console.log` ni errores en consola»).
- **Obtenido:** 3 mensajes de tipo `error`, escritos por Three.js: dos veces «THREE.WebGLRenderer: A WebGL context could not be created. Reason: disabled by enterprise policy or commandline switch» y una «THREE.WebGLRenderer: Error creating WebGL context.». Ninguna excepción sin capturar; la página sigue funcionando (la contraseña pasó de 16 a 30 caracteres al cambiar la longitud). El `try/catch` de `start_scene` absorbe la excepción, no el mensaje.
- **Frecuencia:** siempre (2 de 2 corridas sin WebGL: con movimiento reducido y sin él).
- **Evidencia:** `WebGL` falso confirmado en la misma página (`getContext('webgl2')` y `getContext('webgl')` devuelven falso). Control con WebGL activo: 0 mensajes. Detector comprobado en cada corrida: un `console.error` puesto a propósito y un 404 también aparecieron.
- **Causa raíz:** hipótesis, apoyada por la lección del 2026-12-03 de `pdf_to_md`: `animations.js` no comprueba WebGL antes de crear el renderizador. Es lo que la sección 4.7 ya dice («No se comprueba WebGL antes de cargar Three.js»).
- **Corrección:** no la hago. Opciones para el titular en la sección 8.
- **Estado:** abierto.

## 4. H-3: página sin WebGL

Comprobado en Chrome 159, con un servidor local y una copia del proyecto sin cambios en `js/`, `css/` ni `index.html`.

| Corrida | WebGL | Movimiento reducido | Mensajes de error | Excepciones | Resultado |
|---|---|---|---|---|---|
| A | No (`--disable-3d-apis`) | Sí (lo hereda Windows) | 3 de Three.js | 0 | FALLA |
| B | No | No (emulado) | 3 de Three.js | 0 | FALLA |
| C (control) | Sí | No | 0 | 0 | PASA |

- Ningún aviso del tipo «security» (huellas) en ninguna corrida.
- Las 3 corridas hicieron lo mismo con la página: abrir, esperar 6 s, regenerar, deslizar la longitud a 30 y pulsar Copiar. La contraseña cambió de 16 a 30 en las tres.
- «Copia a mano» salió en las tres: un `click()` por código no es un gesto de la persona (lección del 2026-12-02). No es un hallazgo.
- Los mensajes salen por la consola de la página (`console.error` de Three.js), así que un lector de la consola los verá.

## 5. H-6: contraste de los controles que dibuja el navegador

Método: captura de pantalla del Chrome 159 en Windows a 800 × 1000, escala 1, con la página en su estado normal (tema oscuro, sin `color-scheme`), cuatro casillas sin marcar (tres de tipo y «Evitar confusos»), una marcada y el deslizador en 16. Leí los píxeles de cada control con un lector de PNG propio (Python, biblioteca estándar) y calculé el contraste con la fórmula de WCAG 2 contra el fondo de la tarjeta, `#17212c`. Las cifras son cortadas a dos decimales.

| Control | Parte | Color medido | Contraste contra la tarjeta |
|---|---|---|---|
| Casilla sin marcar (4 de 4 iguales) | Borde | `#767676` | **3,58** |
| | Relleno | `#ffffff` | 16,27 |
| Casilla marcada | Relleno | `#2dd4bf` | 8,74 |
| | Marca de verificación sobre el relleno | `#3b3b3b` sobre `#2dd4bf` | 6,02 |
| Deslizador | Parte llena del carril y botón | `#2dd4bf` | 8,74 |
| | Línea que rodea el carril | `#858585` | **4,41** |
| | Interior del carril sin llenar | `#3b3b3b` | **1,45** |
| | Interior sin llenar contra su línea | `#3b3b3b` contra `#848585` | 3,03 |
| | Interior sin llenar contra la parte llena | `#3b3b3b` contra `#2dd4bf` | 6,02 |

Lectura (la valoración es del titular; la guía D.3 pide 3:1 en iconos y bordes de controles):

- **Casillas:** borde de 3,58:1 sin marcar y relleno de 8,74:1 marcada. Cumplen 3:1.
- **Deslizador:** el botón y la parte llena, 8,74:1; el carril sin llenar queda dibujado por su línea, 4,41:1. El interior solo, 1,45:1, no llega a 3:1, pero no es lo que marca el control: lo marcan la línea y el botón. No propongo cambiar nada; lo dejo como medida.
- **Límites:** solo Chrome 159 de escritorio en Windows. Firefox y Safari dibujan estos controles de otra forma y no se midieron. No medí el foco, el puntero encima ni el estado deshabilitado. La captura tiene suavizado: los colores citados son los más repetidos dentro de cada control.
- Para la sección 4.9: la frase «Sin calcular: las casillas y el deslizador» queda superada por esta medida. Lo pone al día Thiago, con aprobación.

## 6. No cubierto

- **Otros navegadores** para H-3 y H-6. Solo Chrome 159.
- **Que Three.js escriba los mismos mensajes en un dispositivo sin WebGL de verdad.** Lo apagué con una opción del navegador; el motivo escrito («disabled by enterprise policy or commandline switch») lo dice. Con una tarjeta o un celular sin WebGL el texto puede variar.
- **Las 36 comprobaciones de la vuelta anterior no se repitieron:** el código no cambió y el texto cambió en 4 frases, que comprobé aparte.
- `deno fmt` y `deno lint`: no se ejecutaron; `js/` y `tests/` no cambiaron.
- El estado de los otros hallazgos de Thiago (H-1, H-2, H-4 y H-5): no son de este encargo.

## 7. Bots del catálogo

- **Usados:**
  - `BotDePruebaDeRegresión` (sin receta): la suite, 85/85.
  - `BotDeContraste`: **no lo ejecuté** esta vuelta. Su receta dice que no mide los controles nativos del navegador, que es lo que pidió H-6. Lo medí con captura de pantalla y lectura de píxeles.
- **Receta:** sin cambios. No creé una nueva para el método de píxeles: no corresponde a un bot del catálogo con ese nombre. Dudo de si conviene (duda 3).
- **Descartados:** los de interfaz, rendimiento, seguridad y datos, por el mismo motivo que en la vuelta anterior: no cambió ningún archivo del producto.

## 8. Pruebas recomendadas y dudas para Antonella

> Recomiendo esta prueba: abrir la página en un celular o equipo real sin WebGL (por ejemplo, un Chrome con la aceleración de hardware desactivada en sus ajustes) y leer la consola. Puede tomar unos 20 minutos (estimado, no medido). Sirve para confirmar con un dispositivo real que los 3 errores de E-005 salen también sin la opción de línea de comandos.

> Recomiendo esta prueba: medir los mismos controles en Firefox y Safari reales. Puede tomar unos 30 minutos (estimado, no medido). Sirve para cubrir H-6 fuera de Chrome, que los dibuja distinto.

Dudas:

1. **E-005, ¿qué se hace?** (a) Dejarlo anotado como limitación, porque solo ocurre sin WebGL; (b) abrir un encargo para comprobar `webgl2` con un lienzo de prueba antes de cargar Three.js (lecciones del 2026-12-03 sobre WebGL y sobre `webgl2`), lo que cambia `js/animations.js` y exige propuesta técnica de Thiago y aprobación. Recomiendo (b): la regla de consola sin errores es de `CLAUDE.md` 1.5 y es de baja complejidad.
2. **Para el cierre, ¿se ponen al día 4.9 y 4.10?** 4.9 («Sin calcular: las casillas y el deslizador») y 4.10 («Sin WebGL: no se probó…» y «Las casillas y el deslizador… no se calcularon») quedan superadas por las secciones 4 y 5 de este informe. Recomiendo que Thiago escriba la actualización y el titular la apruebe.
3. **H-6, ¿se crea una receta con el método de píxeles?** (a) No, queda como medida de este informe; (b) sí, como ampliación de `BotDeContraste` para los controles nativos. Recomiendo (a) hasta que otro proyecto lo pida.

## 9. Lecciones

- **`--disable-3d-apis` apaga WebGL en el Chrome nuevo sin ventana** (`getContext('webgl')` y `('webgl2')` dan falso), y con esa opción Three.js escribe 3 errores. Sirve para reproducir la ausencia de WebGL sin tocar el producto.
- **Para medir un control que dibuja el navegador, lee los píxeles de una captura:** `Page.captureScreenshot` con escala 1 y un lector de PNG de Python (zlib y los cinco filtros) basta, sin dependencias. Contra la tarjeta, no contra el fondo de la página.
- **El carril del deslizador de Chrome con `accent-color` es gris `#3b3b3b` con una línea de `#858585`:** el interior, solo, no llega a 3:1; mira también su línea.
- **Un detector de la consola solo vale si ve una señal puesta a propósito:** en cada corrida añadí un `console.error` y un 404 antes de dar por vacía la lista de mensajes.
- **`taskkill /T` avisa de «no se pudo terminar» procesos hijos que ya habían salido:** comprueba al final con una búsqueda por línea de comandos, no por el aviso.

## 10. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, en la sesión de la primera vuelta (el mismo encargo). Apliqué D.3, G.4, H.1 a H.5, H.7, M.3 y M.5.
- `docs/06-lecciones.md`: líneas 1 a 128 de 128.
- Del proyecto: la arquitectura (sección 4 y las correcciones), el plan, `js/main.js`, `js/animations.js`, `css/styles.css` e `index.html`, y el informe de Thiago de la vuelta 1.

## 11. Archivos y commits

- Informe: `docs/pruebas/2026-12-20-fase-7-violeta-vuelta-1.md`, con un commit local en `main`.
- Receta: ninguna creada ni cambiada esta vuelta.
- Ninguna prueba en el proyecto. Temporales fuera del repositorio, en `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/`: `violeta_cdp.ts` (el sondeo por el puerto de depuración), `violeta_png.py` (lectura de la captura), `violeta_*.json`, `violeta_shots_shot.png` y los perfiles `violeta_prof_*`.
- Procesos: el servidor local (puerto 8092) y los cuatro Chrome con depuración (puertos 9341 a 9344) que lancé están detenidos; comprobé con una búsqueda por línea de comandos que no queda ninguno con `remote-debugging-port`, `dev_server` ni `violeta_prof`.
- No instalé ni descargué nada. Usé Deno 2.9.8 (ruta de `CONTEXTO.md`), Python y el Chrome del equipo. La página cargó por sí misma Font Awesome y Three.js desde sus CDN, como hace siempre.

— Violeta · Testing y auditoría
