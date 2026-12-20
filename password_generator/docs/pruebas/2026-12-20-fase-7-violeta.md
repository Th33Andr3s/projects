# Informe de pruebas: fase 7, arquitectura completa del producto (O-01)

Fecha: 2026-12-20. Autora: Violeta. Contrasté la sección 4 («El producto») y la línea 5 de `docs/03-arquitectura.md` (commit `e367aab`) con el código de hoy, contra los criterios de aceptación de la fase 7 del plan (`docs/01-plan-de-trabajo.md`). No cambié código, estilos, pruebas ni la arquitectura. Informe anterior de esta fase: ninguno (primera vuelta).

Distingo tres cosas: **comprobado** (lo ejecuté o lo medí), **leído** (lo deduje del código) e **hipótesis**.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial del proyecto, `python tests/run_tests.py`, sobre el repositorio sin tocar | `PASS 85/85`, código 0 |
| Mis comprobaciones del texto contra la página real (36), en una copia fuera del repositorio | 36 pasan, 0 fallan |
| Control negativo de esas 36 (alteraciones en la copia) | 14 de 14 alteraciones reales hicieron caer una prueba; la 15.ª (`tabindex="0"` en un botón) era equivalente: no cambia nada, no cuenta |
| Contrastes de 4.9 recalculados aparte (19 filas) | 18 coinciden con el documento; la del aviso da 7,98 con el hex que cita el documento y 8,01 medido en el navegador: la cifra del documento es la correcta |
| `BotDeContraste` (receta del catálogo), 2 estados | `PASA`: 37 y 38 textos, 10 bordes, 0 fallos |
| Texto escrito frente a texto aprobado | Idéntico byte a byte (sección 4 y línea 5) |
| Bloqueadas | 0 |
| No ejecutadas | Ver sección 5 |

Errores encontrados: **4, todos Bajos**, de precisión del texto (ninguno toca el producto). Ninguna cifra, selector ni función de la sección 4 resultó falsa. Veredicto por criterio:

| Criterio de la fase 7 | Veredicto |
|---|---|
| 1. Cada afirmación coincide con el código y nombra archivo y función o selector | Cumple, con 4 imprecisiones Bajas (E-001 a E-004) |
| 2. Ninguna cifra sin comprobar | Cumple: las cifras de CSS y de comportamiento las comprobé en el navegador; las de la animación, por lectura |
| 3. No repite lo que ya dicen el plan ni las secciones 1 a 3 | Cumple, con una observación (O-2) |
| 4. Violeta no encuentra afirmaciones falsas | Hay dos afirmaciones con «ninguna» o «por su id» que no son exactas (E-001, E-002); ninguna de las cifras |
| 5. `js/`, `css/`, `index.html` y `tests/` no cambian y la suite sigue en verde | Cumple: `git diff f4ae188 HEAD` y `git diff e367aab HEAD` no tocan esas carpetas; `PASS 85/85` |

## 2. Estado de errores anteriores

No aplica: no hay informe mío anterior de la fase 7.

## 3. Errores

Son afirmaciones del texto que no son exactas. Los pasos son de lectura del código, que es determinista; E-004 además lo comprobé en el navegador.

### E-001. 4.9, «sin ninguna fuente descargada» contradice la sección 2.5

- **Severidad:** Bajo
- **Dónde:** `docs/03-arquitectura.md`, 4.9, párrafo «Tipografía»
- **Pasos para reproducir:** 1. Leer en 4.9: «Dos pilas de fuentes del sistema, sin ninguna fuente descargada». 2. Leer 2.5, tercer punto: «Las tipografías que carga la hoja de Font Awesome». 3. `index.html` carga esa hoja por CDN (línea 10).
- **Esperado:** el texto dice que las pilas de la interfaz son del sistema y que la única fuente que se descarga es la de los iconos de Font Awesome.
- **Obtenido:** «sin ninguna fuente descargada», que es falso mientras la hoja de iconos cargue sus tipografías (leído en `index.html` y en 2.5; no medí las peticiones de red).
- **Corrección sugerida:** «sin ninguna fuente de texto descargada».

### E-002. 4.1, «los busca una vez, por su `id`» tiene una excepción

- **Severidad:** Bajo
- **Dónde:** 4.1, viñeta «Elementos de la página»
- **Pasos:** 1. Leer `js/main.js`, línea 55: `dom.copy_icon = dom.copy_button.querySelector("i")`.
- **Esperado:** el texto dice que el icono del botón de copiar se busca dentro del botón.
- **Obtenido:** el texto dice que todos se buscan por `id`; el icono no tiene `id`.
- **Corrección sugerida:** añadir «salvo `dom.copy_icon`, que se busca dentro de `#copy_button`».

### E-003. 4.7, «con profundidad 9» es ambiguo

- **Severidad:** Bajo
- **Dónde:** 4.7, viñeta «Campo»
- **Pasos:** 1. `js/animations.js`, líneas 99 a 106: las posiciones van de −1 a 1 en los tres ejes. 2. Línea 199 a 203: `field.scale.set(..., FIELD_DEPTH)` con `FIELD_DEPTH = 9`.
- **Esperado:** el texto dice si 9 es el total o el alcance a cada lado.
- **Obtenido:** «profundidad 9». En z, el campo va de −9 a 9: 9 a cada lado del centro, 18 en total (cálculo sobre el código, no medido en pantalla).
- **Corrección sugerida:** «profundidad de −9 a 9».

### E-004. 4.9, `--color_notice` «texto, borde y fondo al 10 %»

- **Severidad:** Bajo
- **Dónde:** 4.9, tabla de colores, fila `--color_notice`
- **Pasos:** 1. `css/styles.css`, `.notice`: `border-left: 4px solid var(--color_notice)` y `background: rgba(251, 191, 119, 0.1)`. 2. En la copia, la página con el aviso visible: `borderLeftWidth` = 4 px y `borderTopWidth` = 0 px (comprobado).
- **Esperado:** el texto dice que el borde es solo el izquierdo y que el fondo escribe el color aparte, al 10 % (lo dice después de la tabla, pero la fila lo contradice).
- **Obtenido:** la fila dice «borde» a secas, y el fondo no usa la variable.
- **Corrección sugerida:** «texto y borde izquierdo; el fondo, con el mismo color al 10 %, escrito en su regla».

## 4. Qué comprobé, subsección por subsección

**Comprobado** quiere decir ejecutado en Chrome 159 sobre la página real, en una copia; **leído**, contrastado línea a línea con el código.

| Sección | Afirmaciones | Resultado |
|---|---|---|
| Línea 5 | Cita de 3.1 a 3.5 y de O-01 | Comprobado idéntica al texto aprobado. La promesa «dice en qué parte del código se cumple cada una» tiene una laguna (O-1) |
| 4.1 Archivos y arranque | Cuatro últimas instrucciones, orden de `refresh()`, estado en memoria, ausencia de `texts.js`, `config.js`, `assets/lottie` y `assets/img` | Leído, y existencia de archivos comprobada con `ls`. E-002 |
| 4.2 Generación | Orden de alfabetos, rechazo, barajado, `2 × longitud − 1` números | Comprobado: con valores todos cero, longitud 8 y los cuatro tipos, sale `a2!AAAAA` (calculado a mano antes) y se consumen 15 números |
| 4.3 Entropía | `data-level`, etiqueta, bits, depende solo de las opciones, barra con `aria-hidden` | Comprobado (101 bits, «Muy fuerte», nivel 4; igual tras regenerar) |
| 4.4 Opciones | Los 8 eventos, `input` y `change` del campo, última casilla, aviso, `submit`, topes en el HTML | Comprobado: 5, 12.5, 65 y vacío no generan; `12.7`, `100`, `3`, `1e1`, vacío, espacios y `-5` dan 12, 64, 8, 10, 16, 16 y 8; el aviso solo se oculta con un cambio válido de tipo; la longitud se lee del deslizador |
| 4.5 Guardado | Tabla de 6 filas, una clave, cinco booleanos y la longitud, se escribe al abrir | Comprobado con 14 valores guardados (nada, JSON roto, vacío, `null`, texto, número, lista, longitud 70, 12.5, 7 y `"20"`, tipo no booleano, cuatro en `false`, claves extra). Lectura con el almacenamiento bloqueado: leída |
| 4.6 Resultado y copia | Un solo `span`, clases de dígito y símbolo, atributos de `#password_output`, textos y iconos de los dos resultados, reinicio a los 2.000 ms, sin `navigator.clipboard` | Comprobado, incluido 1.800 ms todavía «Copiada» y 2.200 ms «Copiar» |
| 4.7 Animación 3D | Seis reglas de la tabla, lienzo | Lienzo (fijo, `z-index` 0, sin toques, `aria-hidden`) y `.page` (`z-index` 1) comprobados. El resto, **leído**: 70 y 140 partículas, 30 cuadros, `pixelRatio`, destello. E-003 |
| 4.8 Teclado | Enlace de salto, orden de Tab, nombres, iconos, avisos | Comprobado: orden de Tab, `top` del enlace de salto de −100 a 16 px con el foco, `aria-hidden` de los 4 iconos, `role="status"` |
| 4.9 Diseño | Tabla de 20 colores, contrastes, tipografías, tamaños, radios, foco, consultas, transiciones, iconos | Comprobado: los 20 colores de `:root` igualan la tabla y no falta ninguno; tamaños, pesos y radios por estilo calculado; regla del foco y las dos consultas por la hoja; iconos. Contrastes: ver abajo. E-001 y E-004 |
| 4.10 No comprueba | Cinco límites | Coincide con lo que hice: nada de lo que dice no comprobado lo comprobé, salvo los contrastes y el estilo calculado (ver 5) |

**Contrastes de 4.9.** Los recalculé con la fórmula de WCAG 2, cortados a dos decimales, con un programa mío distinto del de Thiago. Las 18 filas con colores de `:root` coinciden. La del aviso cita el fondo `#2e3134` y 8,01: con ese hex el cálculo da 7,98, pero el hex está redondeado; con el fondo sin redondear da 8,01 y `BotDeContraste` midió 8,01 en el navegador. La cifra es correcta. El texto de menor contraste sigue siendo «Débil», 5,88, y el borde de control más bajo, 3,97.

**Texto aprobado.** Extraje el texto entre las marcas del informe de Thiago y lo comparé con el archivo: sección 4, 21.104 caracteres, idéntica; línea 5, idéntica. No hay nada escrito entre el final de 3.7 y el título de la sección 4.

**Prueba que lee la arquitectura.** La suite pasa con la sección 4 escrita (`PASS 85/85`). Su expresión (`^\| (\d+) \| (\d+),(\d{4}) \|`) no encuentra filas en la sección 4: las de los contrastes empiezan por un nombre entre comillas invertidas.

**Estado del árbol.** Durante mi trabajo apareció el commit `d4cfc81` (registro de las decisiones de la fase 7, solo `docs/01-plan-de-trabajo.md`). Entre `e367aab` y `HEAD` no cambió ni la arquitectura ni nada de `js/`, `css/`, `index.html` o `tests/` (diferencia vacía).

**Cómo repetirlo.** Copia del proyecto sin `.git` a una carpeta temporal, mi archivo `doc_vs_code.test.js` (en mi carpeta temporal, no en el proyecto) añadido a su lista de pruebas y `python tests/run_tests.py`: 121 de 121 (85 + 36). La primera corrida dio `FAIL 2/121` por errores míos, no del producto: conté 19 colores y son 20, y esperé duraciones de transición que Chrome sin ventana pone en 0 s por heredar de Windows `prefers-reduced-motion: reduce`. Corregí mis pruebas (20 filas; leer la regla de la hoja en lugar del estilo calculado). No aflojé nada.

## 5. No cubierto

- **No dejé ninguna prueba permanente en el proyecto.** El plan fija que `tests/` no cambia en la fase 7, y añadir un archivo cambiaría frases de la arquitectura que cuentan archivos (lección del 2026-12-20). Mis 36 comprobaciones quedaron en mi carpeta temporal. La decisión es del titular (duda 2).
- **Leído, no ejecutado:** las partículas (70 y 140), el tope de 30 cuadros, el destello, la pausa con la pestaña oculta, el movimiento reducido, la pérdida del contexto gráfico, y que `main.js` lea lo guardado una sola vez. Three.js vive en el módulo y no se alcanza desde la página.
- **Foco visible en pantalla** y **transiciones con movimiento real:** comprobé las reglas de la hoja, no el dibujo. El Chrome de las pruebas hereda el movimiento reducido.
- **Almacenamiento bloqueado al cargar:** la primera fila de la tabla de 4.5 lo cubre y solo la leí; la propia arquitectura (1.13) dice que no se puede probar.
- **Diagrama Mermaid de 4.1:** no lo dibujé; la sintaxis la revisé a ojo.
- **Contraste de casillas y deslizador** (los dibuja el navegador): `BotDeContraste` los lista como no medibles (5 por estado).
- **Estados de «Débil» y «Aceptable» de la barra:** `BotDeContraste` se ejecutó con el estado inicial y el del aviso; el 5,88 de «Débil» lo recalculé con la fórmula, no lo medí de nuevo.
- **Otros navegadores, celular real y lector de pantalla:** como dice 4.10.
- **`deno fmt` y `deno lint`:** no los ejecuté; `js/` y `tests/` no cambiaron.
- **Los seis hallazgos de Thiago (H-1 a H-6):** no son del criterio de este encargo; no los reproduje.

Una observación de procedimiento: en la carpeta temporal compartida escribí `contrast.py`, y Thiago nombra un temporal con ese mismo nombre en su informe. Puede haber quedado sustituido. Es un temporal fuera del repositorio.

## 6. Bots del catálogo

Leí `catalogo/README.md` y «Cómo elegir» de `pruebas.md`. Tipo de producto: web estática, con la señal «documentación». Esta fase cambia solo un documento, así que elegí lo que vigila que el documento diga lo mismo que el código.

**Usados:**

| Bot | Receta | Qué hice |
|---|---|---|
| `BotDeContraste` | Pulida: de 1.0 a 1.1 (`catalogo/recetas/BotDeContraste.md`) | Lo ejecuté sobre la copia en dos estados, el inicial y el del aviso: `PASA`. El fallo inicial (`is not valid JSON`) fue mío: escribí `states.json` con BOM desde PowerShell 5.1. Lo dejé en la receta |
| `BotDePruebaDeRegresión` | Sin receta | La suite oficial, `PASS 85/85`, sobre el repositorio sin tocar |

No ejecuté el control negativo de la receta de `BotDeContraste` (su `fixture`): en esta tarea la ejecución sobre la página dio 0 fallos y el único dato que usé de ella es una cifra que además recalculé aparte.

**Descartados:**

- **Interfaz y navegación** (`BotDeNavegaciónPorTeclado`, `BotDeRevisiónDeDiseñoAdaptable`, `BotDeDetecciónDeRecursosFaltantes` y el resto de las secciones 5, 6, 10 y 15 para web): no cambió ninguna pantalla ni ningún archivo del producto. El orden de Tab lo comprobé por el DOM y no con el bot.
- **Rendimiento, memoria, estabilidad, seguridad, privacidad, datos y persistencia** (las fichas «Aplica: Todos» de esas secciones): ningún código cambió, y la suite y mis comprobaciones ya ejercen la persistencia y las reglas de generación.

## 7. Pruebas recomendadas

> Recomiendo esta prueba: abrir `index.html` con WebGL desactivado en Chrome (por ejemplo, con la opción `--disable-gpu --disable-3d-apis`) y leer la consola y el registro del navegador. Puede tomar unos 30 minutos (estimado, no medido). Sirve para saber si Three.js escribe errores en la consola antes de que el `try/catch` los absorba, que 4.10 declara sin probar.

> Recomiendo esta prueba: una prueba permanente, dentro de la suite, que lea la tabla de colores de 4.9 y la compare con `:root`, y que compare con la página real las constantes que 4.4, 4.5 y 4.6 citan (topes, textos de copiar, 2.000 ms, claves guardadas). Es la parte de mis 36 comprobaciones que más cambia con el código. Puede tomar unas 2 horas entre escribirla y su control negativo (estimado, no medido). Sirve para que la sección 4 no envejezca sin avisar, que Thiago dejó anotado como consecuencia negativa. Necesita que el titular autorice cambiar `tests/`, que el plan de esta fase deja fuera.

## 8. Dudas para Antonella

1. **E-001 a E-004: ¿se corrigen en el cierre?** (a) Que Thiago escriba las cuatro correcciones sugeridas y el titular apruebe el texto, antes de cerrar la fase; (b) dejarlas como están y anotarlas como observaciones. Recomiendo (a) para E-001 y E-002, que son afirmaciones absolutas («ninguna», «por su `id`») con excepción, y (b) para E-003 y E-004 si el titular prefiere no reabrir el texto.
2. **¿Se deja una prueba permanente que vigile la sección 4?** (a) No: la sección queda como lectura del código, como dice 4.10; (b) sí, en una fase aparte, porque cambia `tests/` y las frases que cuentan archivos. Recomiendo (b) con la segunda prueba de la sección 7, a decidir después del cierre.
3. **Observaciones sin error, ¿se anotan?** O-1: la línea 5 dice que la sección 4 señala dónde se cumple cada regla de 3.1 a 3.5, pero no recoge «sin `console.log` ni errores en consola» (3.3) ni que Enter, Espacio y las flechas son del navegador. O-2: la cifra 5,9 del plan (sección 6) y la 5,88 de 4.9 son el mismo dato escrito dos veces (guía F.2). Recomiendo dejarlas, porque la fase aún no las trata.

## 9. Lecciones

- **PowerShell 5.1 escribe BOM:** `Set-Content -Encoding utf8` y `Out-File` escriben un BOM que rompe `JSON.parse` en el bot de contraste. Escribe el JSON con la herramienta de escritura o con `UTF8Encoding($false)`. Además, la herramienta de escritura conserva el BOM de un archivo que ya existía: crea uno nuevo.
- **Contar antes de escribir una cifra en una prueba:** conté a ojo 19 colores en el CSS y eran 20. Cuenta con una expresión sobre el propio archivo y escribe el número en la prueba.
- **Chrome sin ventana hereda `prefers-reduced-motion: reduce` de Windows:** el estilo calculado de `transition-duration` da `0s`. Para vigilar la regla, lee la regla de la hoja.
- **Un cambio equivalente no es un cambio.** Añadir `tabindex="0"` a un botón no altera el orden de Tab: lo conté como alteración y no cayó, con razón. Antes de dar por débil una prueba, comprueba que el cambio altera el comportamiento.
- **Carpeta temporal compartida:** nombra tus archivos con tu prefijo (`violeta_contrast.py`) para no pisar los de otro agente.

## 10. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera. Apliqué: sección 1 (conflictos), 2 (puntos 4 y 6), A.3, C.3, D.2 y D.3 (contraste), F.1 a F.4, G.1, H.1 a H.5 y H.7, M.2, M.3 y M.5, y 18.2 (W-20, W-24).
- `docs/06-lecciones.md`: líneas 1 a 128 de 128. Las que más usé: 2026-12-04 (alterar a mano un texto aprobado frente al informe), 2026-12-19 (control negativo con el cambio que sí altera, lista de «comprobado» con frase propia), 2026-12-20 (una prueba lee la sección 3, frases con conteo) y 2026-12-03 (movimiento reducido en Chrome sin ventana).
- Del proyecto: `CLAUDE.md` (en el contexto), `CONTEXTO.md`, plan entero, registro de decisiones, arquitectura entera, `js/main.js`, `js/animations.js`, `index.html` y `css/styles.css` enteros, y el informe de Thiago (`2026-12-20-thiago-fase-7-arquitectura.md`).
- Catálogo: `README.md` entero, «Cómo elegir» de `pruebas.md` (líneas 1 a 36 de 3094) y la receta `BotDeContraste.md`.

## 11. Archivos y commits

- Informe: `docs/pruebas/2026-12-20-fase-7-violeta.md` (este archivo), con un commit local en `main`.
- Receta, fuera del proyecto y sin commit (la presenta Antonella al titular): `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/BotDeContraste.md`, versión 1.1.
- Ninguna prueba en el proyecto. Temporales en `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/`: la copia (`copy/`), `copy/password_generator/tests/doc_vs_code.test.js`, `mut.py` (alteraciones), `contrast.py`, `c2.py`, `states_nobom.json` (y un `states.json` con BOM sin uso), `contrast_out/`, `chrome_profile_violeta/`.
- Procesos: el servidor local (puerto 8091) y el Chrome con depuración (puerto 9333) que lancé los detuve con su árbol de procesos; comprobé que no queda ninguno con `remote-debugging-port` ni `dev_server`. Las corridas del lanzador y de las alteraciones detuvieron los suyos.
- Usé Deno 2.9.8 (la ruta de `CONTEXTO.md`) y Python y Chrome del equipo; no instalé ni descargué nada.

— Violeta · Testing y auditoría
