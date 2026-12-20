# Cierre de la fase 8 — Aviso de copia, nota de privacidad, textos y consola sin WebGL (`password_generator`)

Fecha: 2026-12-20. Autora: Antonella. Informe de punto de control (plantilla 20.6 de `GUIA_PROYECTOS.md`). Al final, en el anexo, va el texto íntegro de la propuesta técnica aprobada, que hasta hoy solo estaba fuera del repositorio (decisión del titular: «Sí, guárdala»).

## Punto de control — Fase 8, aviso de copia, nota de privacidad, textos y consola sin WebGL (2026-12-20)

**Hecho:**
- El plan de la fase 8 (commit `3806949`) y su registro, con la sección 3.1 y el punto 2 del alcance ajustados a las decisiones del titular (`9a05d4b`).
- La arquitectura de la fase, escrita antes de implementar (`32af4aa`, con el texto de Thiago).
- La implementación de Damián: `js/texts.js` con los once textos del JavaScript (`0ac4b8a`); el aviso de la copia fallida visible hasta la siguiente acción (`9758174`); la nota de privacidad nueva (`1fc79e2`); la comprobación de WebGL 2 antes de cargar Three.js (`91ec4a5`); un comentario ajustado (`f8f6fc6`); y la fila 8 del plan, la nota de E-005 y `CONTEXTO.md` (`e26ec2f`), que el titular aceptó («Aceptarlos» y «Sí, acéptalas»). Su informe, guardado en `docs/pruebas/2026-12-20-fase-8-damian.md` (`31bf788`).
- Las pruebas de Violeta, `tests/violeta_phase8.test.js`, y su informe, `docs/pruebas/2026-12-20-fase-8-violeta.md` (`449eb8a`).
- En este cierre: las frases de la arquitectura escritas antes de implementar, al día con el informe de Violeta (criterio 7, texto de Thiago); la corrección de O-3 en el plan; la nota de E-005 al día; y dos pruebas a mano nuevas en `CONTEXTO.md`.
- La receta BotDeDetecciónDeRecursosFaltantes 1.1, en `agents-work` (`7ecb458`).

**Comprobado** (informes de Damián y de Violeta, en Chrome 159 de escritorio):

| Criterio de la fase 8 | Resultado | Evidencia |
|---|---|---|
| 1. Con la copia bloqueada, el mensaje se ve junto al botón y `#copy_status` lo sigue anunciando | Cumple | Violeta, sección 4: se ve en cinco tamaños, con el texto exacto, entre los botones y la barra de fortaleza; en el árbol de accesibilidad es `status`, no ignorado |
| 2. La nota de privacidad dice el texto aprobado | Cumple | Violeta, secciones 1 y 4: el texto coincide, y es cierto: tras generar, copiar y cambiar opciones, nada sale de la página y solo se guardan las opciones |
| 3. `js/main.js` sin textos visibles, y las mismas palabras que antes salvo las de 1 y 2 | Cumple | `texts.test.js` y las pruebas de Violeta sobre `js/texts.js`; las palabras de antes coinciden con `32af4aa` |
| 4. Sin WebGL, consola limpia y contraseña generada; con WebGL, el fondo como antes | Cumple | Violeta, sección 2: ningún mensaje, apagando WebGL de dos formas; con la copia anterior, los 3 errores. Con WebGL, el fondo dibuja como antes |
| 5. Cada cambio con su prueba y control negativo; suite y Deno limpios | Cumple | `PASS 115/115`, código 0; Deno sin diferencias ni avisos. Control negativo: 17 de 17 (Damián, sección 3) y 13 de 13 más 9 repetidas (Violeta, sección 1) |
| 6. La sección 4 de la arquitectura describe el producto nuevo y la nota de E-005 queda resuelta | Cumple | Arquitectura `32af4aa`, contrastada por Violeta sin afirmaciones falsas; la nota de E-005, al día en este cierre |
| 7. Las frases escritas antes de implementar, al día con el informe de Violeta | Cumple con este cierre | Los 22 cambios de Thiago, que cubren las diez frases de la lista de Violeta |

**No verificado:**
- El aviso con un lector de pantalla real y en un celular real: son dos pruebas a mano nuevas tuyas (decisión del titular: «Añádela», las dos).
- Otros navegadores: solo Chrome 159 de escritorio.
- Un equipo sin WebGL de verdad: se apagó con opciones del navegador (decisión del titular: «No hacerla»).
- WebGL 2 que existe al comprobar y falla al crear la escena: es el límite que documenta la arquitectura (4.7).
- Lo que tarda la comprobación de WebGL.
- La consola sin WebGL, hacia adelante: ninguna prueba de la suite la vigila. Su lanzador entra en el encargo de pruebas permanente (decisión del titular: «Sumarlo al encargo»).
- El detalle está en la sección 1.13 de `docs/03-arquitectura.md`.

**Hallazgos:** ninguno nuevo. E-005, de la fase 7, queda corregido.

**Observaciones de Violeta, sin error:**
- **O-1:** «Ctrl + C» se parte en dos líneas a 360 px. Se deja como está («Dejarlo»).
- **O-2:** un segundo fallo de copia deja el aviso igual. Se deja como observación («Dejarlas»); si la prueba con lectores muestra que no se anuncia, se abre la corrección.
- **O-3:** «volver a copiar» no quita el aviso, solo «copiar bien». Se corrige en el plan y en la arquitectura en este cierre («Corrígela»).
- **O-4:** mientras el aviso se ve, hay más desplazamiento vertical. Ya se aceptó con la propuesta («Dejarlas»).

**Suposiciones (puedes cambiarlas):**
- Damián añadió tres pruebas que la arquitectura no listaba (dos de WebGL y una del estado inicial del aviso). Quedan descritas en la arquitectura en este cierre.
- La descripción de la página (`meta description`, «No se guarda ninguna.») no cambia: sigue siendo cierta.

**Decisiones que conviene que confirmes:** ninguna nueva. Las de la fase están en el registro de cambios del plan.

**Pendiente de tu parte:**
- Tus dos pruebas a mano nuevas: la copia fallida en un celular real y el aviso con lectores de pantalla (sección 3 de `CONTEXTO.md`).
- El encargo de los valores de estilo en `:root`, con la corrección del comentario de `show_copy_result` («En el encargo siguiente»).
- Después, el encargo de pruebas permanentes (la sección 4 de la arquitectura y la consola sin WebGL), y luego los textos legales de todo el repositorio.
- Las lecciones de los informes de la fase, que te planteo aparte.

**Commits locales creados:** `3806949`, `026644c`, `9a05d4b`, `32af4aa`, `2214d4d`, `0ac4b8a`, `9758174`, `1fc79e2`, `91ec4a5`, `f8f6fc6`, `e26ec2f`, `d7097b7`, `449eb8a`, `474fab3` y `31bf788` en `projects`, y `7357b04`, `b73f5ec`, `39b4495`, `a4faf43` y `7ecb458` en `agents-work`, más los de este cierre — sin push.

**Siguiente paso propuesto:** cerrar la fase 8 con este informe (espero tu aprobación).

## Anexo: propuesta técnica aprobada (texto íntegro)

Aprobada por el titular el 2026-12-20 («Sí, apruébala»), con sus respuestas a las seis dudas de la sección 6: el texto nuevo del aviso («Opción 2»); que el aviso se quede hasta la siguiente acción («Hasta la siguiente acción»); la nota de privacidad C («Opción C, la más estricta»); el texto de la arquitectura antes de implementar («Antes de implementar»); las muestras en la carpeta temporal («Opción 1»); y los textos legales como encargo aparte («Sí, autorízalo después de los encargos de password_generator»). Las muestras que cita no se guardaron. Los encabezados bajan dos niveles para quedar dentro de este anexo; el texto no cambia.

### Informe de Thiago — Propuesta técnica y de diseño de la fase 8 (`password_generator`)

#### 1. Estado

**Completo.** La propuesta está lista para presentarla al titular. No escribí nada en el repositorio. Tres decisiones son de producto y van como dudas con opciones (sección 6): el texto del aviso, cuánto dura en pantalla y el texto de la nota de privacidad.

Puerta de entrada comprobada: el plan de la fase 8 está aprobado y registrado en la última fila de la sección 7 de `docs/01-plan-de-trabajo.md` («Sí, apruébalo», 2026-12-20).

#### 2. Propuesta

Viabilidad (guía C.5): **VIABLE**. Coste cero: ninguna librería, versión ni servicio nuevo. Un archivo nuevo (`js/texts.js`, que CLAUDE.md 2.5 ya prevé) y cambios en `js/main.js`, `js/animations.js` e `index.html`. `css/styles.css` no cambia. Tamaño estimado, no medido: unas 60 líneas de producto y entre 150 y 250 de pruebas.

Todo lo de abajo lo probé en un prototipo fuera del repositorio (sección 3).

##### 2.1 Decisión A — Cómo se ve el aviso de la copia fallida (H-1)

Hoy `#copy_status` lleva la clase `visually_hidden`: el mensaje existe, pero mide 1 × 1 px.

| Criterio | A1: el mismo `#copy_status` se hace visible | A2: un elemento nuevo visible, y `#copy_status` sigue oculto | A3: usar `#options_notice` |
|---|---|---|---|
| Ajuste al objetivo | Cumple el criterio 1 tal cual | Cumple, con el texto dos veces | No: no está junto al botón |
| Complejidad | 1 clase que cambia en JS | Elemento, id y sincronía nuevos | Baja |
| Rendimiento | Sin efecto | Sin efecto | Sin efecto |
| Coste | 0 | 0 | 0 |
| Mantenimiento | Una sola fuente del mensaje | Dos sitios que mantener iguales | Mezcla dos avisos distintos |
| Escalabilidad | No aplica | No aplica | No aplica |
| Seguridad | Texto con `textContent` | Igual | Igual |
| Curva de aprendizaje | Ninguna | Ninguna | Ninguna |
| Compatibilidad | `role="status"` se conserva | El visible necesita `aria-hidden` para no leerse dos veces | Igual que hoy |
| Ecosistema y licencia | Nada nuevo | Nada nuevo | Nada nuevo |
| Margen de crecimiento | Sirve para otros avisos de copia | Igual | Malo |

**Recomendación: A1.**

- Al fallar, `#copy_status` cambia su clase de `visually_hidden` a `notice`, la misma del aviso de las opciones. Al copiar bien y al reiniciar vuelve a `visually_hidden`.
- Sigue en el mismo sitio del HTML: justo debajo de los dos botones y encima de la barra de fortaleza. `index.html` no cambia por esto.
- Conserva `role="status"`: el lector de pantalla lo sigue anunciando.
- El mensaje de copia correcta («Contraseña copiada al portapapeles.») sigue oculto: en pantalla ya lo dicen «Copiada» y el icono. El plan solo pide mostrar el de fallo.
- No añado icono ni color: reutiliza `.notice` (guía D.2, regla 8). Así no entra ningún valor de estilo suelto nuevo, que es el encargo siguiente (H-4).

**Consecuencias, incluidas las negativas:**

- La tarjeta crece solo mientras el aviso se ve. Medido en el prototipo, con el texto de hoy: 63 px de alto del aviso en 768 y 1440 px de ancho, 85 en 390, 106 en 360 y 128 en 320, más 10 px de margen.
- En 1440 × 900 aparece desplazamiento vertical mientras el aviso se ve: 63 a 85 px con la nota de privacidad B. En 390 × 844, 96 a 117 px.
- A 360 px, «Copia a mano» ocupa dos líneas dentro del botón. Ya pasaba hoy, durante 2 segundos.
- Contraste del aviso, calculado con la fórmula de WCAG: 8,01 el texto sobre su fondo y 9,93 el borde izquierdo sobre la tarjeta. Coincide con el 8,01 que Violeta midió en el aviso de las opciones.

**Muestras** (fuera del repositorio, porque el encargo no deja escribir en él):
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thiago_f8\out2\thiago_f8_muestra_360.png`
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thiago_f8\out2\thiago_f8_muestra_1440.png`

Las dos muestran el aviso con el texto de la opción 2 y la nota B.

##### 2.2 Textos exactos que debe aprobar el titular

**Mensaje visible de la copia fallida:**

| Opción | Texto exacto |
|---|---|
| 1. El de hoy, sin cambiar nada | `No se pudo copiar solo. La contraseña quedó seleccionada: cópiala con Ctrl y C, o mantén pulsado sobre ella.` |
| 2. Recomendada | `No se pudo copiar. La contraseña quedó seleccionada: cópiala con Ctrl + C o, en el celular, mantén pulsado sobre ella y elige Copiar.` |

- Por qué la 2: «copiar solo» se entiende mal al leerlo, «Ctrl + C» es como se escribe un atajo, y dice a quién va cada instrucción y el último paso en el celular.
- Lo negativo de la 2: es más larga. Mide lo mismo que la 1 a 360 px (106 px) y una línea más (unos 22 px) en los otros cuatro tamaños.
- El texto del botón, «Copia a mano», no cambia.

**Nota de privacidad** (va en `index.html`, no en `js/texts.js`: no la escribe el JavaScript):

| Opción | Texto exacto | Altura extra |
|---|---|---|
| A. La frase del plan | `No se guarda ninguna contraseña ni se envía nada a ningún servidor.` | Ninguna en 320, 360, 768 y 1440; una línea más en 390, sin desplazamiento |
| B. Recomendada | `No se guarda ninguna contraseña ni se envía nada a ningún servidor. En este dispositivo solo se recuerdan las opciones que elegiste.` | 41 px más de desplazamiento en 320 y 360 (de 305 a 346 y de 77 a 118); sin desplazamiento en 390, 768 y 1440 |
| C. La más estricta | `Ninguna contraseña se guarda ni sale de este dispositivo. Aquí solo se recuerdan las opciones que elegiste.` | 20 px más en 320 y 360 (de 305 a 325 y de 77 a 98) |

- Por qué la B: cumple la frase del plan y además dice lo que sí se guarda, que es lo que originó H-2 (guía I.2: la nota dice exactamente lo que hace el producto).
- Un matiz que el titular debe conocer: «ni se envía nada a ningún servidor» es cierto para los datos de la persona, pero la página sí pide a dos CDN los iconos y el fondo 3D, y esos servidores ven la dirección IP, como en cualquier visita web. La opción C evita esa frase absoluta, pero se aparta de la redacción del plan.
- El icono del escudo y el estilo de la nota no cambian.

##### 2.3 Decisión B — Forma de `js/texts.js` (H-5)

| Criterio | B1: un objeto `TEXTS` congelado | B2: una constante exportada por texto | B3: un archivo JSON leído con `fetch` |
|---|---|---|---|
| Ajuste al objetivo | Cumple | Cumple | Cumple, con riesgo |
| Complejidad | 1 `import` | 11 nombres en el `import` | Carga asíncrona y manejo de fallo |
| Rendimiento | 1 archivo pequeño más | Igual | Retrasa la primera contraseña |
| Coste | 0 | 0 | 0 |
| Mantenimiento | Todos los textos a la vista | Igual, más disperso | Un fallo de red deja la página sin textos |
| Escalabilidad | Suficiente para 11 textos | Igual | Sobra |
| Seguridad | Sin efecto | Sin efecto | Una petición más |
| Curva de aprendizaje | Ninguna; es el patrón de `pdf_to_md` | Ninguna | Baja |
| Compatibilidad | Módulo ES, como el resto | Igual | Igual |
| Ecosistema y licencia | Nada nuevo | Nada nuevo | Nada nuevo |
| Margen de crecimiento | Otro idioma sería otro objeto | Peor | Mejor, pero nadie lo pidió |

**Recomendación: B1.** `export const TEXTS = Object.freeze({...})`, con claves en snake_case. El archivo se escribe de nuevo en este proyecto: no se importa nada de `pdf_to_md` (CLAUDE.md 2.6).

Inventario: son **11 textos** en `js/main.js`, 10 fijos y 1 con número. `js/animations.js` no tiene ninguno.

| Clave propuesta | Texto (sin cambiar ninguna palabra) |
|---|---|
| `strength_very_strong` | Muy fuerte |
| `strength_strong` | Fuerte |
| `strength_fair` | Aceptable |
| `strength_weak` | Débil |
| `strength_bits(bits)` | `{bits} bits` |
| `copy_idle_label` | Copiar |
| `copy_done_label` | Copiada |
| `copy_done_status` | Contraseña copiada al portapapeles. |
| `copy_failed_label` | Copia a mano |
| `copy_failed_status` | El que apruebe el titular en 2.2 |
| `last_type_notice` | Debe quedar al menos un tipo de caracteres. |

- Se quedan en `main.js` porque no son textos visibles: las clases de los iconos, los `id`, los alfabetos y los caracteres confusos.
- «Copiar» queda escrito dos veces: en `index.html`, como texto inicial del botón, y en `texts.js`, para cuando el JavaScript lo repone. Lo dejo así y se anota en la arquitectura, como ya pasa con los topes.
- Las funciones de generación (`random_index`, `pick_character`, `get_active_alphabets`, `generate_password`) no se tocan. En el prototipo no cambió ninguna de sus líneas.

**Consecuencias negativas:**
- `tests/violeta_sri.test.js` lleva una lista fija de dos archivos de JavaScript para vigilar que ninguno escriba una URL de red. Hay que añadirle `../js/texts.js` en el mismo paso, o el archivo nuevo queda sin vigilar.
- Un `import` más: si `texts.js` no carga, `main.js` no arranca. Los dos vienen del mismo origen, así que el riesgo es el mismo que ya tiene `animations.js`.

##### 2.4 Decisión C — Consola sin WebGL (E-005)

| Criterio | C1: probar `webgl2` en un lienzo aparte antes de cargar Three.js | C2: probar sobre `#scene_canvas` | C3: usar el detector de `three/addons` | C4: callar `console.error` |
|---|---|---|---|---|
| Ajuste al objetivo | Cumple: 0 mensajes | Cumple, con riesgo | Cumple | Oculta, no arregla |
| Complejidad | 1 función de 8 líneas | Parecida | Un módulo más del CDN | Baja |
| Rendimiento | Sin WebGL no se descarga Three.js | Igual | Una petición más | Sin mejora |
| Coste | 0 | 0 | 0 | 0 |
| Mantenimiento | Mismo patrón que `pdf_to_md` | Frágil | Atado a la carpeta de complementos | Malo |
| Escalabilidad | No aplica | No aplica | No aplica | No aplica |
| Seguridad | Nada nuevo | Nada nuevo | Carga un archivo **sin huella** (D-14 no cubre `three/addons/`) | Tapa errores reales |
| Curva de aprendizaje | Ninguna | Ninguna | Baja | Ninguna |
| Compatibilidad | La extensión para soltar el contexto está en todos los navegadores desde 2018 | Three.js pediría después otro contexto sobre el mismo lienzo, con otros atributos | Igual que C1 | Igual |
| Ecosistema y licencia | Nada nuevo | Nada nuevo | MIT, sin huella | Nada nuevo |
| Margen de crecimiento | Bueno | Malo | Regular | Malo |

**Recomendación: C1.**

- `start_scene` comprueba primero si hay WebGL 2 con un lienzo que no está en la página, y suelta ese contexto enseguida. Si no hay, termina sin cargar Three.js.
- Pide `webgl2`, no `webgl`: Three.js 0.170.0 solo usa WebGL 2.
- `start_scene(canvas, options = {})` acepta dos piezas opcionales, `is_webgl_available` y `load_library`, para poder probarlo sin WebGL real ni red (guía C.3). `main.js` lo sigue llamando igual que hoy.
- La regla de la huella sigue cumpliéndose: `import("three")` sigue escrito por su nombre.

**Consecuencias negativas:**
- `start_scene` gana un parámetro que solo usan las pruebas.
- Cada carga crea un contexto WebGL 2 de más y lo suelta. No medí cuánto tarda.
- No cubre el caso de un equipo que tiene WebGL 2 en la comprobación y falla después al crear la escena. Three.js escribiría sus errores igual. Queda como límite conocido.

##### 2.5 Pruebas que pide el criterio 5 (diseño, no código)

| Cambio | Qué debe vigilar la prueba | Control negativo |
|---|---|---|
| Aviso visible | Con la copia bloqueada: texto exacto, mide más de 1 × 1 px, está entre los botones y la barra de fortaleza, y conserva `role="status"`. Al copiar bien y al generar otra: oculto | Dejar la clase oculta al fallar; quitar el `role`; cambiar una palabra; y, si el titular elige que no desaparezca solo, reponer el temporizador |
| Nota de privacidad | El texto de `.privacy_note` en `index.html` es exactamente el aprobado, escrito en la prueba | Cambiar una palabra |
| `texts.js` | Ningún literal de `main.js` tiene tildes, `ñ`, espacios ni empieza por mayúscula seguida de minúscula, salvo los que empiezan por `fa-`. Y la página dice las mismas palabras: las pruebas de hoy, con el mensaje de fallo comparado entero en lugar de por su comienzo | Devolver a `main.js` un texto de cada forma: con espacio, de una palabra y con plantilla |
| WebGL | Con el detector en falso, la librería no se pide; en verdadero, se pide una vez; y el detector de fábrica da falso si `webgl2` no existe aunque `webgl` sí | Quitar la comprobación; pedir `webgl` en lugar de `webgl2` |

- La regla estática de `texts.js` la probé: marca exactamente los 11 textos en el `main.js` de hoy y ninguno en el prototipo. En `animations.js` da 4 falsos positivos (colores y la consulta de movimiento reducido), así que se aplica solo a `main.js`.
- El criterio 4 completo (consola limpia sin WebGL y fondo igual con WebGL) necesita un Chrome con WebGL apagado, que el lanzador de la suite no ofrece. Lo comprueba Violeta aparte, con `--disable-3d-apis`, como en la fase 7.
- La suite de hoy **no ve** ninguno de estos cambios: pasó 85 de 85 sobre el prototipo. Sin pruebas nuevas, la fase quedaría sin vigilar.
- No propongo repetir la prueba estadística de 28 minutos: la generación no cambia. Sí conviene que Violeta confirme con el diff que esas cuatro funciones quedan idénticas.

Orden de commits sugerido, uno por cambio lógico: textos a `texts.js` sin cambiar palabras; aviso visible; nota de privacidad; WebGL; documentos.

##### 2.6 Documentos que quedan afectados

Para cuando se encargue el texto, tras la aprobación:

- `docs/03-arquitectura.md`: 1.1 (si hay archivos de prueba nuevos), 1.4 (lista de pruebas y la frase «ni él ni `js/main.js` escriben una URL de red»), 1.11 («los mensajes en español de `main.js`»), 4.1 (tabla de archivos, «No existen `js/texts.js`…» y el diagrama), 4.6 (tabla de resultados, `#copy_status`, los 2.000 ms y «Textos»), 4.7 (fila «La página funciona sin el 3D» y «No se comprueba WebGL…»), 4.8 (avisos), 4.9 (uso de `--color_notice`) y 4.10 («Sin WebGL»).
- `docs/01-plan-de-trabajo.md`: la nota de E-005 de la sección 6 y, si el aviso deja de desaparecer solo, la sección 3.1.
- `CONTEXTO.md`: el árbol de archivos.
- `CREDITS.md` y `CLAUDE.md`: sin cambios.

##### 2.7 Catálogo de bots de producto

No propongo ninguno. Ningún requisito de la fase 8 pide una función de monitoreo, administración ni operación.

#### 3. Verificado

**Versiones y licencias.** La fase no añade ni cambia ninguna librería. Las de CLAUDE.md 2.3 siguen igual y no las volví a verificar.

Consultado el 2026-12-20:

| Qué | Fuente | Resultado |
|---|---|---|
| Three.js sin WebGL 1 | Guía de migración oficial, `github.com/mrdoob/three.js/wiki/Migration-Guide` | «`WebGLRenderer` no longer supports WebGL 1», en el paso de r162 a r163. La herramienta leyó los primeros 100.000 de 118.674 caracteres |
| Portapapeles | MDN, `Clipboard/writeText` | Solo en contexto seguro; `NotAllowedError` si no se permite |
| Soltar el contexto | MDN, `WEBGL_lose_context` | Disponible en WebGL 1 y 2, en todos los navegadores desde abril de 2018 |

**Comprobado en el prototipo** (copia del proyecto fuera del repositorio, Chrome del equipo sin ventana, Deno 2.9.8 y Python):

- **Suite:** 85 de 85 con código 0 en la copia sin cambios y en el prototipo.
- **Formato y análisis:** `deno fmt --check` y `deno lint` sin diferencias ni avisos en el prototipo.
- **Sin WebGL (`--disable-3d-apis`):** la copia sin cambios escribe los 3 errores de E-005 y pide `three.module.js`. El prototipo escribe 0 mensajes y no pide Three.js, en 2 de 2 corridas. El detector vio un `console.error` puesto a propósito en cada corrida.
- **Con WebGL:** 0 mensajes y el fondo dibuja: 242 dibujos en el prototipo frente a 226 a 239 en la copia sin cambios, en la misma ventana de tiempo.
- **Three.js pide solo `webgl2`:** se ve en las peticiones de contexto registradas.
- **Aviso:** al fallar la copia, `#copy_status` pasa de 1 × 1 px a visible, 10 px debajo de los botones, con 14,4 px, peso 600 y los colores de `.notice`. Sigue en el árbol de accesibilidad como `status`, sin ignorar. Al generar otra vuelve a 1 × 1 px.
- **Alturas y desplazamiento** de cada texto candidato en 320 × 568, 360 × 740, 390 × 844, 768 × 1024 y 1440 × 900. Sin desplazamiento horizontal en ninguno.
- **Contraste del aviso:** 8,01 y 9,93, calculados.

Método de las medidas de desplazamiento: `scrollHeight` menos el alto de la ventana, con el ancho fijado sin `mobile: true`. Es el mismo de la nota del 2026-12-19 del plan, y la base da las mismas cifras (77 y 305).

#### 4. No verificado

- **Lector de pantalla real.** Comprobé el árbol de accesibilidad, no el anuncio hablado. Sigue en los pendientes del titular.
- **Celular real.** Que la contraseña quede seleccionada y que mantener pulsado ofrezca «Copiar» en iPhone y Android. El texto de hoy ya lo afirma sin estar probado.
- **Anchos reales en celular.** Chrome sin ventana dibuja una barra de desplazamiento de 15 px; en un celular el aviso tendría unos 15 px más de ancho y, a 360 px, una línea menos.
- **Otros navegadores.** Solo Chrome de escritorio.
- **Un equipo sin WebGL de verdad.** Lo apagué con una opción del navegador, como Violeta.
- **El coste en tiempo de la comprobación de WebGL.**
- **La prueba de `animations.js` importándolo directamente** con piezas sustituidas: es diseño, no la ejecuté.
- **El tiempo de lectura del aviso:** unos 7 segundos para 23 palabras es una estimación a 200 palabras por minuto, no una medida.

#### 5. Suposiciones

Reversibles y baratas de cambiar:

- Reutilizar la clase `.notice` para el aviso, sin icono ni estilo nuevo.
- El mensaje de copia correcta sigue oculto.
- Nombres: las claves de `TEXTS`, `is_webgl_available`, `load_library` y `detect_webgl2`.
- La nota de privacidad se queda en `index.html`.
- «Copiar» queda escrito en `index.html` y en `texts.js`.
- La consola limpia sin WebGL se comprueba fuera de la suite.

#### 6. Dudas para Antonella

1. **Texto del aviso de copia fallida.** Opción 1: el de hoy sin cambios. Opción 2: el nuevo de 2.2. Recomiendo la 2.
2. **Cuánto dura el aviso en pantalla.** (a) Se queda hasta la siguiente acción: generar otra, cambiar una opción o volver a copiar; el botón sigue diciendo «Copia a mano» ese tiempo. (b) 2 segundos, como hoy. (c) Un tiempo fijo más largo, por ejemplo 8 segundos. Recomiendo (a): en 2 segundos no se alcanza a leer, y la persona necesita el texto mientras copia a mano. El prototipo usa (a). Si elige (a), la sección 3.1 del plan debe decirlo.
3. **Texto de la nota de privacidad.** Opciones A, B o C de 2.2. Recomiendo la B. La C es la única que no afirma «no se envía nada».
4. **Cuándo se escribe el texto de la arquitectura.** (a) Antes de implementar, como en las fases 5 y 6. (b) Al cerrar, cuando el código exista. Recomiendo (a) para la sección 4, que describe el producto y debe cambiar en el mismo paso que el código.
5. **Las dos muestras.** (a) Se quedan en la carpeta temporal. (b) Se guardan en `docs/diseno/muestras/` como documentación. El encargo no me dejó escribirlas en el repositorio. Ojo: CLAUDE.md 2.5 no prevé esa carpeta.
6. **Observación fuera de la fase, sin reabrir nada.** La guía (F.7 y W-54) pide condiciones del servicio y política de privacidad en todo proyecto publicado, y no encontré ninguna mención en los documentos de `projects`. No sé si el titular ya lo decidió en otro sitio. Opciones: (a) dejarlo; (b) planteárselo al titular como encargo aparte para el repositorio entero.

#### 7. Lecciones

- **Al sondear la consola por el puerto de depuración reutilizando la misma pestaña, Chrome vuelve a enviar los mensajes de la página anterior** al activar `Runtime`. Mi primera corrida del prototipo «mostró» los 3 errores de la copia sin cambios. Antes de navegar: ir a `about:blank`, `Runtime.discardConsoleEntries`, `Log.clear` y vaciar la lista propia.
- **Una captura con `captureBeyondViewport` cambia el diseño** (desaparece la barra de desplazamiento). Mide antes de capturar.
- **Antes de proponer un cambio, pasar la suite de hoy sobre un prototipo** dice qué deja de vigilar: aquí pasó entera, así que nada de la fase quedaba cubierto.
- **Una lista fija de archivos en una prueba se queda corta al añadir un archivo** (`violeta_sri.test.js`). Al proponer un archivo nuevo, busca las listas que enumeran los de su carpeta.

#### 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera. Apliqué: sección 1, sección 2 (puntos 6 y 7), A.3, C.1 a C.5, D.1 a D.4, F.2, G.1 a G.4, H.1 y H.4, I.2, K.3, M.1, M.3 y M.5, 18.2.1 (W-13, W-20, W-24, W-54) y la plantilla 20.2.
- `docs/06-lecciones.md`: líneas 1 a 139 de 139.
- `catalogo/producto.md`: «Cómo elegir» (líneas 1 a 44) y la sección 10 entera. De las secciones 22 y 24 y de las 21 fichas «Aplica: Todos» leí solo nombre, «Cubre» y «Aplica», no las fichas completas: ninguna la pide un requisito de la fase.
- Del proyecto: `CLAUDE.md`, `CONTEXTO.md`, el plan entero, el registro de decisiones, la arquitectura (secciones 1 y 4 enteras; de la 2 y la 3 solo los títulos), los tres informes de la fase 7, `js/main.js`, `js/animations.js`, `index.html`, `css/styles.css`, `CREDITS.md`, `tests/page_driver.js`, `tests/violeta_sri.test.js` y las pruebas de copiar de `tests/page.test.js` y `tests/violeta_catalog.test.js`.

#### 9. Archivos y commits

- **Repositorio:** ningún archivo escrito, ningún commit. `git status` sigue limpio.
- **Temporales**, todos en `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thiago_f8\`:
  - `base\` y `proto\`: la copia sin cambios y el prototipo.
  - `thiago_f8_apply.py`: aplica los cambios al prototipo.
  - `thiago_f8_cdp.ts` y `thiago_f8_texts.ts`: los sondeos.
  - `thiago_f8_sum.py` y `thiago_f8_literals.py`: resumen y regla estática.
  - `out\` y `out2\`: resultados y las dos muestras. Los de `out\` sin WebGL no valen, por la lección de la consola; valen los de `out2\`.
  - `thiago_prof_nogl\` y `thiago_prof_gl\`: perfiles de Chrome.
- **Procesos:** arranqué dos servidores locales (puertos 8097 y 8098) y dos Chrome sin ventana (9351 y 9352). Los detuve por su identificador y comprobé por línea de comandos que no queda ninguno.
- **Programas:** Chrome, Python y Deno 2.9.8 del equipo, en la ruta de `CONTEXTO.md`. No instalé ni descargué nada. La página cargó por sí misma Font Awesome y Three.js de sus CDN.

— Thiago · Arquitectura y diseño
