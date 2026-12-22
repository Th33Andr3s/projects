# Plan de trabajo — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-22

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Contenido migrado desde el `PLAN.md` original el 2026-12-04 (ver [D-09](./02-decisiones-tecnicas.md)). Las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) y el estado actual en [CONTEXTO.md](../CONTEXTO.md).

---

## 1. Visión

Una página que genera contraseñas seguras al azar, con la longitud y los tipos de caracteres que la persona elija, y las copia al portapapeles con un toque. Pensada para usarse desde el celular en el momento en que una aplicación pide una contraseña nueva.

Funciona así:

1. **Elegir.** Longitud y tipos de caracteres (mayúsculas, minúsculas, números, símbolos). Las opciones se recuerdan en el equipo para la próxima vez.
2. **Generar.** La contraseña aparece en pantalla, con un indicador de qué tan fuerte es.
3. **Copiar.** Un botón la copia al portapapeles y confirma que se copió.

**No guarda contraseñas.** Ni en el equipo ni en ningún servidor. Lo único que se recuerda son las opciones elegidas. Al cerrar la pestaña, la contraseña desaparece.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original como sección propia. El criterio de cierre que se usó es el checklist de CLAUDE.md 2.11 (sección 6 de este documento).

## 3. Alcance

Todo vive en un solo `index.html`, en una sola pantalla. De arriba abajo:

### 3.1 Resultado
- La contraseña generada, en letra monoespaciada grande, con los números y símbolos en colores distintos para leerla sin confundirse.
- Botón **Copiar** que copia al portapapeles y durante dos segundos dice "Copiada". Si el navegador no permite copiar, se selecciona el texto para copiarlo a mano y se avisa en pantalla, junto al botón, hasta la siguiente acción: generar otra, cambiar una opción o copiar bien.
- Botón **Generar otra** (icono de refrescar).
- Barra de fortaleza con cuatro niveles: **Débil**, **Aceptable**, **Fuerte** y **Muy fuerte**, con color y texto, y los bits de entropía a su lado.

### 3.2 Opciones
- **Longitud:** control deslizante de 8 a 64, con el número visible y editable en un campo. Valor inicial 16. Si se escribe con decimales, al salir del campo se corta al entero de abajo (`12.7` queda en 12). Un número demasiado grande para el navegador (como `1e999`) deja la longitud anterior; uno enorme que sí puede representar (como `1e308`) queda en 64 (comprobado en Chrome).
- **Mayúsculas** (A-Z), **Minúsculas** (a-z), **Números** (0-9) y **Símbolos** (`!@#$%^&*()-_=+[]{};:,.<>?`): casillas, todas activas al inicio.
- **Evitar caracteres confusos:** quita `0 O o 1 l I |`. Activa al inicio.
- Si la persona desactiva todas las casillas, la última no se deja desactivar y se explica por qué.
- Cualquier cambio en las opciones genera una contraseña nueva al instante.

### 3.3 Comportamiento
- Al abrir la página ya hay una contraseña generada con las opciones recordadas (o las iniciales).
- Las opciones se guardan en `localStorage` con la clave `password_generator_options`, en `try/catch`. Si el almacenamiento falla, la página funciona igual con las opciones iniciales.
- Teclado: Tab recorre resultado, botones y opciones; Enter o Espacio activan; las flechas mueven el deslizante. Foco siempre visible.
- Sin `console.log` ni errores en consola.

### 3.4 Cómo se genera la contraseña

1. Se arma el **alfabeto** con los tipos activos; si "evitar confusos" está activo, se quitan esos caracteres.
2. Se eligen caracteres al azar con `crypto.getRandomValues`, usando **rechazo** para no sesgar el resultado: si el número aleatorio cae fuera del múltiplo más grande del tamaño del alfabeto, se descarta y se pide otro. Así cada carácter tiene exactamente la misma probabilidad.
3. Se garantiza **al menos un carácter de cada tipo activo**: se genera un carácter de cada tipo, se completa la longitud con el alfabeto entero y se baraja todo con el mismo generador seguro (barajado de Fisher-Yates).
4. La **entropía** se calcula como `longitud × log2(tamaño del alfabeto)` y se redondea. Niveles: menos de 40 bits, débil; de 40 a 59, aceptable; de 60 a 89, fuerte; 90 o más, muy fuerte. Es un tope: por la regla del punto 3, la entropía real queda algo por debajo (observación de Thiago en la fase 6, sin cuantificar). Es una limitación conocida, fuera de alcance.

### 3.5 Diseño visual y animación

- Fondo oscuro neutro (gris azulado) con un acento verde azulado para el botón principal y la barra de fortaleza. Buen contraste de texto en todo.
- Tarjeta central de hasta 480 px de ancho, a todo el ancho en celular, con la contraseña arriba de todo porque es lo que importa.
- **Animación 3D (Three.js):** un campo de partículas tenues que flota despacio detrás de la tarjeta y hace un leve destello al generar una contraseña. Decorativa: la página funciona igual si no carga.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Toda la animación vive en `js/animations.js`.

### Queda fuera

Lo que el PLAN.md original dejó fuera de forma expresa (decisiones D-03 y D-05):

- Guardar un historial de contraseñas generadas.
- Frases de palabras y PIN: solo contraseñas de caracteres sueltos.
- Lottie: no hay animación vectorial que lo justifique.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas, `index.html` con la pantalla completa, `css/styles.css` responsive y README | Hecha |
| 2 | Generación segura, fortaleza, copiar al portapapeles y opciones recordadas (`js/main.js`) | Hecha |
| 3 | Animación 3D de fondo (`js/animations.js`) | Hecha |
| 4 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, prueba en celular y en GitHub Pages | Revisión técnica hecha; faltan las pruebas en celular y en GitHub Pages (sección 6) |
| 5 | SRI: huella (`integrity`) en los dos recursos por CDN, Font Awesome y Three.js (D-14) | Hecha (cerrada el 2026-12-19) |
| 6 | Prueba estadística del azar, fuera de la suite (D-15) | Hecha (cerrada el 2026-12-20) |
| 7 | Arquitectura completa del producto (O-01) | Hecha (cerrada el 2026-12-20) |
| 8 | Aviso de copia visible, nota de privacidad, textos en `js/texts.js` y consola sin WebGL (H-1, H-2, H-5 y E-005) | Hecha (cerrada el 2026-12-20) |
| 9 | Valores de estilo en propiedades de `:root` (H-4) y comentario de `show_copy_result` | Hecha (cerrada el 2026-12-20) |
| 10 | Pruebas permanentes: la sección 4 de la arquitectura contra el producto, y la consola sin WebGL | Hecha (cerrada el 2026-12-21) |

### Fase 5: SRI en los recursos por CDN

**Objetivo.** Que el navegador rechace Font Awesome o Three.js si alguien los altera en el CDN. Solo en este proyecto (D-14).

**Alcance.**

1. `index.html`: `integrity` y `crossorigin="anonymous"` en el `<link>` de Font Awesome, y una clave `integrity` en el `importmap` con la URL completa de `three.module.js`, idéntica a la de `imports`.
2. Las huellas se calculan sobre los archivos de las URL de `CLAUDE.md` 2.3, descargados en memoria por un script temporal fuera del repositorio, y se comparan con las que publica cada CDN.
3. `tests/sri.test.js`, registrado en el ejecutor: lee `index.html` sin conexión y exige las dos huellas, el `crossorigin` y que la clave del `importmap` sea idéntica a la URL de `three`. Los valores esperados van escritos en la prueba, con su fuente.
4. `CREDITS.md`: la huella de cada recurso, con su fecha y su fuente.
5. `CLAUDE.md` 2.3, después del párrafo «Si se necesita subir la versión…», esta nota: «Excepción: `password_generator` lleva además la huella (`integrity`) de Font Awesome y de Three.js, por decisión del titular (D-14 de ese proyecto). Al subir la versión de esas librerías, su huella se calcula de nuevo y se cambia en el mismo paso.»
6. La arquitectura, `CONTEXTO.md` y este plan, al día al cerrar.

**Queda fuera.** Los otros 14 proyectos y el portal. La entrada `three/addons/` del `importmap`, que ningún proyecto usa. La CSP. Las tipografías que carga la hoja de Font Awesome. Proteger los navegadores que no admiten la clave `integrity` del `importmap`. Copiar las librerías al repositorio.

**Criterios de aceptación.**

1. Primera tarea, en un prototipo fuera del repositorio: en Chrome, las dos huellas cargan y una huella falsa bloquea el recurso.
2. Con red, en Chrome: se ven los iconos, el fondo 3D dibuja y la consola queda sin errores ni avisos.
3. Control negativo en copias, un defecto cada vez, comprobando en el registro de red que el motivo es la huella y no un fallo de red:
   - huella de Font Awesome alterada: la hoja no se aplica, y la página genera y copia;
   - huella de Three.js alterada: no hay fondo 3D ni excepciones sin capturar, y la página genera y copia;
   - sin `crossorigin`: la hoja no carga;
   - clave del `importmap` alterada, con huella falsa: Three.js carga, lo que demuestra que la clave correcta es la que vigila.
4. La huella calculada de cada archivo es igual a la que publica su CDN.
5. La suite pasa con código 0, con `tests/sri.test.js` incluido, y alterar una huella o la clave en una copia la hace caer.
6. `deno fmt` y `deno lint` sin diferencias ni advertencias.

**Si aparece un aviso de consola** por la clave `integrity` en algún navegador de los dos últimos años, se presenta al titular antes de seguir.

**Pendiente del titular tras publicar:** comprobar en Firefox y Safari reales que los iconos y el fondo 3D cargan.

### Fase 6: prueba estadística del azar

**Objetivo.** Comprobar con una prueba estadística que las contraseñas no tienen sesgo: que cada carácter sale con la misma frecuencia que los demás de su tipo, que los caracteres se reparten entre los tipos como predice el diseño (un carácter obligatorio de cada tipo activo) y que el barajado no deja los caracteres obligatorios en posiciones fijas (D-15).

**Alcance.**

1. Una prueba de chi cuadrado que genera un número grande de contraseñas con el código real de la página y mide:
   - la frecuencia de cada carácter del alfabeto;
   - la posición de los caracteres obligatorios después del barajado.
2. Configuraciones: cada tipo de carácter solo, los cuatro juntos, con y sin «evitar confusos», con longitudes 8, 16 y 64. La muestra exacta la fija la propuesta técnica.
3. Antes de ejecutar quedan escritos el tamaño de la muestra, el nivel de significación y cómo se corrige por hacer muchas pruebas a la vez.
4. Un comando documentado para ejecutarla, fuera de `python tests/run_tests.py`, con su tiempo medido.
5. Un informe con el resultado en `docs/pruebas/`, y la sección 1.7 de la arquitectura al día.

**Queda fuera.** Meter esta prueba en la suite. Cambiar cómo se generan las contraseñas. Otros proyectos. Cambiar `js/` para poder probar: si la propuesta técnica lo necesita, se presenta al titular como decisión aparte (`GUIA_PROYECTOS.md`, G.1.3). Detectar que falte el muestreo por rechazo: con números de 32 bits el sesgo sería de unas 2 partes en 100 millones, que ninguna muestra posible ve; lo vigila la suite (`docs/03-arquitectura.md`, 1.7).

**Criterios de aceptación.**

1. La prueba usa el código de producción tal como está.
2. El tamaño de la muestra, el nivel de significación y la corrección quedan fijados en la propuesta técnica aprobada, antes de la primera ejecución.
3. Control negativo: en una copia fuera del repositorio, un sesgo introducido a propósito (un barajado defectuoso o un muestreo sin rechazo) hace que la prueba falle.
4. Con el código real, la prueba pasa. Si no pasa, se presenta al titular como hallazgo, con el resultado.
5. Se ejecuta con el comando documentado, y su tiempo queda medido y anotado.
6. Si la prueba es JavaScript, `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.

### Fase 7: arquitectura completa del producto

**Objetivo.** Que `docs/03-arquitectura.md` describa también cómo está hecho el producto, no solo sus pruebas: quien retome el proyecto encuentra ahí la estructura, la generación, la fortaleza, lo que se guarda, el portapapeles, la animación y el diseño visual, sin tener que leer el código (O-01).

**Alcance.**

1. Una sección nueva en `docs/03-arquitectura.md` sobre el producto tal como está hoy: los archivos y qué hace cada uno; cómo se genera la contraseña (alfabeto, muestreo por rechazo, un carácter de cada tipo y barajado); la entropía y los niveles; lo que se guarda en `localStorage` y cómo se valida; el portapapeles; la animación 3D; y el sistema de diseño (colores, tipografía, tamaños y foco).
2. Lo que ya dicen las secciones 3.2 a 3.4 de este plan se cita, no se copia (`GUIA_PROYECTOS.md`, F.2).
3. Al cerrar: la línea 5 de la arquitectura y la sección 5 de `CONTEXTO.md` al día, y O-01 cerrada en el registro de decisiones.

**Queda fuera.** Cambiar código, estilos o pruebas. Decidir cambios de diseño: si al describir el producto aparece algo que no cumple este plan o `CLAUDE.md`, se presenta al titular como hallazgo. Otros proyectos.

**Criterios de aceptación.**

1. Cada afirmación sobre el producto coincide con el código de hoy, y nombra el archivo y la función o el selector donde se ve.
2. Ninguna cifra (colores, tamaños, límites) se escribe sin comprobarla en el código.
3. No repite lo que ya dicen este plan ni las secciones 1 a 3 de la arquitectura: lo cita.
4. Violeta contrasta el texto con el código y no encuentra afirmaciones falsas.
5. `js/`, `css/`, `index.html` y `tests/` no cambian, y la suite sigue en verde.

### Fase 8: aviso de copia, nota de privacidad, textos y consola sin WebGL

**Objetivo.** Corregir lo que salió al describir el producto en la fase 7: que el mensaje de la copia fallida se vea en pantalla (H-1, guía D.2, regla 5), que la nota de privacidad diga exactamente lo que pasa (H-2), que los textos que escribe el JavaScript vivan en `js/texts.js` (H-5, CLAUDE.md 2.5 y guía C.3) y que la consola quede sin errores cuando el equipo no tiene WebGL (E-005, CLAUDE.md 1.5).

**Alcance.**

1. Cuando la copia falla, el mensaje que dice qué pasó y qué hacer se ve en pantalla junto al botón de copiar, y los lectores de pantalla lo siguen anunciando.
2. La nota de privacidad dice exactamente lo que pasa: que ninguna contraseña se guarda ni sale del dispositivo, y que solo se recuerdan las opciones. El texto exacto lo aprueba el titular antes de escribirlo.
3. Los textos visibles que escribe el JavaScript pasan a `js/texts.js`, sin cambiar ninguna palabra salvo las que apruebe el titular en los puntos 1 y 2.
4. `js/animations.js` comprueba si hay WebGL antes de cargar Three.js; si no lo hay, la página funciona igual, sin fondo 3D y sin errores en la consola.
5. Las pruebas de cada cambio, y la arquitectura (sección 4) y la nota de E-005 de la sección 6 de este plan al día en el mismo paso.

**Queda fuera.** Pasar los valores de estilo a propiedades de `:root` (H-4: es el encargo siguiente). La prueba que vigile la sección 4 de la arquitectura. Cambiar el aspecto de la página más allá de lo que pide el punto 1. Otros proyectos.

**Criterios de aceptación.**

1. Con la copia bloqueada, el mensaje se ve en pantalla junto al botón de copiar, y `#copy_status` lo sigue anunciando a los lectores de pantalla.
2. La nota de privacidad dice el texto que aprobó el titular.
3. `js/main.js` no contiene textos visibles para la persona: todos salen de `js/texts.js`, y la página dice las mismas palabras que antes, salvo las de los criterios 1 y 2.
4. Sin WebGL, en Chrome, la consola queda sin errores y la contraseña se genera; con WebGL, el fondo 3D se ve como antes.
5. Cada cambio tiene su prueba, con control negativo; la suite pasa entera, y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
6. La sección 4 de `docs/03-arquitectura.md` describe el producto nuevo, y la nota de E-005 de la sección 6 de este plan queda resuelta.
7. Las frases de la arquitectura escritas antes de implementar (las que dicen que algo se contrasta o se comprueba al probar la fase, o que no se midió) quedan al día con el informe de Violeta.

### Fase 9: valores de estilo en `:root`

**Objetivo.** Que ningún color, tamaño, espaciado, radio, sombra ni duración se escriba suelto en las reglas de `css/styles.css`: todos salen de propiedades de `:root` (H-4; guía D.2, regla 1, y C.3), sin cambiar el aspecto de la página. De paso, el color de las partículas deja de repetirse en `js/animations.js`, y se corrige el comentario de `show_copy_result`, que dice «copy again» donde debe decir que solo una copia que sale bien quita el aviso.

**Alcance.**

1. Propiedades nuevas en `:root` para los valores que hoy están sueltos: radios, espaciados, tamaños de letra, sombra, fondo del aviso, duraciones y medidas fijas. Los nombres y la escala los propone la propuesta técnica.
2. Las reglas de `css/styles.css` usan esas propiedades en lugar de los valores.
3. El color de las partículas de `js/animations.js` sale de una sola fuente, la misma que `--color_accent`.
4. El comentario de `show_copy_result`, en `js/main.js`, dice que el aviso lo quita una copia que sale bien.
5. Las pruebas, y la arquitectura al día en el mismo paso.

**Queda fuera.** Cambiar el aspecto: colores, tamaños o espaciados distintos. Un tema claro, `prefers-color-scheme` o `color-scheme`. Cambiar código que no sea de estilo, salvo el comentario y el color de las partículas. Otros proyectos.

**Criterios de aceptación.**

1. Fuera de `:root`, `css/styles.css` no escribe a mano ningún color, tamaño, espaciado, radio, sombra ni duración. Las excepciones (por ejemplo, `0` o `100%`) quedan escritas en la propuesta técnica aprobada.
2. La página se ve exactamente igual: capturas idénticas píxel a píxel antes y después, en los cinco tamaños de la fase 8 (320 × 568, 360 × 740, 390 × 844, 768 × 1024 y 1440 × 900), con el texto al 100 % y al 200 %, en el estado inicial, con el aviso de las opciones y con el aviso de la copia fallida. En las capturas, el azar se fija desde fuera de la página, sin tocar el producto, y el fondo 3D se apaga, igual antes y después. El color de las partículas se comprueba aparte.
3. El color de las partículas se define una sola vez.
4. El comentario de `show_copy_result` dice que el aviso lo quita una copia que sale bien.
5. Una prueba vigila el criterio 1, con control negativo; la suite pasa entera, y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
6. La arquitectura describe el resultado, y las frases escritas antes de implementar quedan al día con el informe de Violeta.

### Fase 10: pruebas permanentes de la arquitectura y de la consola sin WebGL

**Objetivo.** Que dos comprobaciones que hoy solo se hacen a mano queden vigiladas por pruebas que se ejecutan siempre igual: que la sección 4 de `docs/03-arquitectura.md` sigue diciendo lo que hace el producto, para que no envejezca sin avisar (recomendación de Violeta en la fase 7), y que la página no escribe nada en la consola cuando el navegador no tiene WebGL, para que una fase futura no vuelva a traer E-005 (recomendación de Violeta en la fase 8).

**Alcance.**

1. Una prueba dentro de la suite que compara con el producto lo que dice la sección 4 de la arquitectura: como mínimo, la tabla de colores de 4.9 con las propiedades de `:root`, y las constantes que citan 4.4, 4.5 y 4.6 (topes, textos de copiar, los 2.000 ms y las claves guardadas) con la página real. Qué más compara, y cómo lee el documento, lo propone la propuesta técnica.
2. Un lanzador aparte de la suite, en `tests/`, como `tests/run_tests.py`, que abre la página en Chrome sin WebGL y termina con error si la consola recibe algún mensaje.
3. Las pruebas de cada cambio con su control negativo, y la arquitectura al día en el mismo paso.

**Queda fuera.** Cambiar el producto: `index.html`, `css/` y `js/`. Cambiar el texto de la sección 4 de la arquitectura: si una prueba nueva encuentra una frase falsa, es un hallazgo que se presenta al titular. Probar otros navegadores o un equipo real sin WebGL. Ejecutar las pruebas solas al publicar. Otros proyectos.

**Criterios de aceptación.**

1. Una prueba de la suite falla si la tabla de colores de 4.9 no coincide con `:root`, o si una de las constantes que citan 4.4, 4.5 y 4.6 no coincide con la página real. Su control negativo cambia, en copias, tanto el documento como el producto.
2. El lanzador de la consola sin WebGL termina con código 0 con la página actual, y con un código distinto de 0 con la página anterior a la fase 8, que escribía 3 errores sin WebGL (E-005), y con una copia que escribe un mensaje en la consola.
3. La arquitectura dice cómo se ejecuta el lanzador y qué deja sin cubrir.
4. La suite pasa entera, y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
5. La arquitectura describe las pruebas nuevas, y las frases escritas antes de implementar quedan al día con el informe de Violeta.

### Encargo de textos legales (2026-12-21)

Plan aprobado por el titular el 2026-12-21 («Sí, apruébalo»). Vía de este proyecto: ligera («Opción 1»). Estado: fase 1 cerrada el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`; fase 2 autorizada por el titular el 2026-12-21, en la propuesta técnica de Thiago. El texto del plan, tal como se aprobó:

#### Objetivo

Que cada web publicada del repositorio (las 15 y el portal) tenga unas condiciones del servicio (`terms.html`) y una política de privacidad (`privacy.html`), en español, que digan exactamente lo que hace esa web, enlazadas desde su pie (guía, F.7).

#### Vía (decisión del titular, 2026-12-21, «Opción 1»)

- **Ligera** (sección 5 de `agents-work/AGENTS.md`) para las 14 webs que la cumplen y el portal: `calendar`, `code_formatter`, `financial_calculator`, `generator_barcodes_qr`, `json_formatter`, `materials_calculator`, `measurement_calculator`, `password_generator`, `pdf_to_md`, `quotes_and_bills`, `random_generator`, `text_diff`, `to_do_list` y `warehouse_dashboard`.
- **Completa** para `book_life` (Supabase, login y contenido privado).

#### Decisiones ya tomadas en la entrevista (2026-12-21)

1. Archivos `terms.html` y `privacy.html` en la raíz de cada proyecto; los del portal, en la raíz del repositorio.
2. Ley 1581 de 2012 de Colombia y jurisdicción colombiana.
3. El correo de F.6, tal cual.
4. Enlaces en una línea propia bajo el copyright, dentro del mismo pie: «Términos · Privacidad».
5. Antonella redacta los textos; el titular aprueba el texto exacto; Damián los pasa a HTML; Violeta prueba.
6. Sin página de cookies: ninguna web usa cookies (comprobado en el código el 2026-12-21).
7. El portal entra en el encargo.
8. Base de las condiciones: gratuitas y sin registro; sin garantía, como la licencia MIT; resultados orientativos, no asesoría financiera, legal ni técnica (en `quotes_and_bills`, además, no es facturación electrónica); responsabilidad de quien usa la web; cambios con fecha; contacto por correo.
9. El plan queda en el plan de cada proyecto, como el del encargo 2.

#### Fase 1: reglas del repositorio y textos

**Alcance.**

1. Cambios de `CLAUDE.md` para los archivos legales: la estructura de 2.4 (portal) y de 2.5 (cada proyecto), la línea de enlaces del pie en 2.16 y en la plantilla de 2.14, un punto en el checklist de 2.11 y un paso en 2.13. Antonella muestra el texto exacto de cada cambio antes de escribirlo.
2. Comprobar en una fuente oficial el texto de la Ley 1581 de 2012 que se cite.
3. La base común de `terms.html` y de `privacy.html`, y lo propio de cada web y del portal: qué guarda en el navegador (clave de `localStorage`), a qué terceros pide recursos (jsDelivr y cdnjs; Google Fonts solo en `warehouse_dashboard`, según el código del 2026-12-21), qué no hace (no recoge datos, no usa cookies, no envía nada) y sus avisos propios (cálculos orientativos, no es facturación electrónica, lo que nunca guarda). Cada afirmación lleva el archivo del que sale. El titular aprueba el texto exacto.

**Queda fuera.** Cambiar cualquier web. Los textos de `book_life` (fase 3). La revisión legal profesional, que es del titular (F.7). Traducciones.

**Criterios de aceptación.**

1. `CLAUDE.md` dice dónde van los dos archivos, cómo se enlazan y que forman parte del checklist, con el texto aprobado.
2. La cita de la ley coincide con su fuente oficial, que se nombra.
3. Los textos de las 14 webs y del portal están aprobados por el titular, y cada afirmación sobre lo que hace una web se puede rastrear a su código.

#### Fase 2: las 14 webs y el portal (vía ligera)

**Alcance.**

1. Propuesta técnica de Thiago: cómo se construyen las dos páginas en cada proyecto (con su propia hoja de estilos, el pie de copyright y un enlace de vuelta a la web), cómo se enlazan desde el pie y cómo se prueban.
2. Damián crea `terms.html` y `privacy.html` con el texto aprobado en las 14 webs y en el portal, añade la línea de enlaces al pie de cada `index.html` y pone al día la arquitectura de cada proyecto.
3. Violeta prueba las 16 entregas.

**Queda fuera.** Cambiar lo que hace cualquier web. `book_life`. Publicar: lo hace el titular (F.7).

**Criterios de aceptación.**

1. Las 14 webs y el portal tienen `terms.html` y `privacy.html` con el texto aprobado, sin cambios.
2. El pie de cada `index.html` y de cada página legal enlaza las dos páginas con rutas relativas `./`, y cada página legal enlaza de vuelta a su web.
3. Las páginas nuevas cumplen CLAUDE.md 1.5: se leen bien desde 360 px, se recorren con teclado con el foco visible, cumplen el contraste AA medido y no dejan errores en la consola.
4. En cada proyecto, la suite pasa entera y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
5. Las arquitecturas, `CONTEXTO.md` y los planes quedan al día.

#### Fase 3: `book_life` (vía completa)

Se plantea al terminar la fase 2, con su propia entrevista y su propio plan, que el titular aprueba aparte. Este plan no la autoriza.

#### Documentos que cambiarán (regla L2 de la vía ligera)

- **Con texto exacto antes de escribirlo:** `CLAUDE.md`; los textos legales.
- **Los escribe Antonella sin mostrarlos antes, y el titular ve el diff completo al cierre** (vía ligera, 14 webs): en cada proyecto, la fila nueva de fases, la sección del encargo y el registro de cambios del plan, la decisión del encargo en `docs/02-decisiones-tecnicas.md`, el «Estado de la cadena» y la sección 2 de `CONTEXTO.md` (con la vía anotada), y la cartera.
- **En `book_life`**, solo la fila del registro de este plan, con su texto antes de escribirla, y la vía en su «Estado de la cadena».
- **Los escribe Damián en la fase 2:** en cada proyecto, `terms.html`, `privacy.html`, `index.html` (el pie), `css/styles.css` si hace falta, sus pruebas y `docs/03-arquitectura.md`; en el portal, `terms.html`, `privacy.html`, `index.html` y `css/styles.css`.

#### Riesgos

- **Un texto que no dice lo que hace la web.** Se evita sacando cada afirmación del código, con su archivo, y con la prueba de Violeta.
- **Textos que envejecen** cuando una web cambie lo que guarda o las librerías que carga. En la fase 1 se propondrá, con su texto exacto, una regla en `CLAUDE.md` para revisar los textos legales al cambiar lo que hace una web.
- **`book_life` incumple la estructura** desde que `CLAUDE.md` pida los archivos legales hasta su fase 3. Se anota en su plan como pendiente.
- **No es asesoría legal.** Sin la revisión de un abogado, los textos son una base técnica (F.7).

#### Coste y tiempo (estimación, no medida)

- Dinero: cero. Todo con lo que ya se usa.
- Fase 1: del orden de 2 a 3 horas de la cadena, más tus aprobaciones.
- Fase 2: del orden de un día de la cadena, por ser 16 entregas iguales con pruebas.

## 5. Riesgos

| Riesgo | Manejo |
|---|---|
| Contraseñas predecibles | Solo `crypto.getRandomValues`, con rechazo para no sesgar. Nunca `Math.random` |
| El portapapeles no funciona (http sin https, navegador viejo) | Se selecciona el texto y se avisa para copiar a mano. En GitHub Pages hay https, así que normalmente funciona |
| Alfabeto vacío | La última casilla activa no se puede desactivar |
| El 3D pesa en un equipo lento | Pocas partículas, tope de cuadros, y la página funciona sin 3D |
| Dejar una contraseña a la vista | No se guarda ninguna. La persona decide cuándo generar otra |

## 6. Criterios de aceptación y cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además lleva este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px. Sin desplazamiento vertical en 390×844, tablet, portátil y escritorio. En un celular de 360×740 sobran unos 34 px de scroll, y en uno de 320×568 unos 288, porque el contenido ya no cabe |
| Teclado y foco visible | Cumple: el orden de Tab es enlace de salto, contraseña, Copiar, Generar otra, longitud (número y deslizante) y las cinco casillas. Todos tienen contorno naranja de 3 px |
| Sin errores en la consola | Cumple: sin errores ni promesas rechazadas, tampoco con Three.js caído ni con el almacenamiento bloqueado |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/password_generator/` |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta, y al ocultar la pestaña el bucle se cancela |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `password_generator_options`, con lectura y escritura dentro de `try/catch` y valores corruptos descartados |
| Código en inglés, comentarios en español, snake_case | Cumple |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila actualizada en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Una sola pantalla: la contraseña arriba, Copiar al lado y las opciones debajo. Cualquier cambio genera una contraseña nueva al instante |

Nota de la migración (2026-12-04): la tabla se conserva tal como estaba en el PLAN.md original. Dos frases quedaron superadas por cambios posteriores: «sin `assets/`» (desde la actualización de favicon existe `assets/icons/favicon.ico`) y «además lleva este `PLAN.md`» (el PLAN.md se reemplazó por `CONTEXTO.md` y `docs/`).

Nota (2026-12-06): la fila «comentarios en español» describe el cierre original. Desde la fase 4 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

Nota (2026-12-19): con el deslizador de longitud a 44 px de alto (D-11), Violeta midió el desplazamiento vertical en Chrome 159 sin ventana (`scrollHeight` menos el alto de la ventana): 77 px en 360×740 y 305 px en 320×568, y ninguno en 390×844, 768×1024 y 1440×900. Con el mismo método, antes del cambio midió 65 y 293: las cifras de la fila «360 px hasta escritorio» (unos 34 y unos 288) no coinciden con su medida y no consta con qué método se tomaron. Son cifras indicativas; detalle en `docs/pruebas/2026-12-19-correccion-e-009.md`, sección 4.3.

Nota (2026-12-20): sin WebGL, Three.js escribe 3 errores en la consola (E-005, `docs/pruebas/2026-12-20-fase-7-violeta-vuelta-1.md`), así que la fila «Sin errores en la consola» tiene esa excepción hasta que se corrija, en el encargo del aviso de copia.

Nota (2026-12-20, fase 8): E-005 queda corregido. `start_scene` comprueba WebGL 2 antes de cargar Three.js y, sin él, no carga la librería. Con Chrome sin WebGL (`--disable-3d-apis`) la consola quedó sin mensajes de la página, y con la copia anterior al cambio mostraba los 3 errores; la excepción de la fila «Sin errores en la consola» deja de aplicar en Chrome. Violeta lo repitió el 2026-12-20, con WebGL apagado de dos formas, con el mismo resultado (`docs/pruebas/2026-12-20-fase-8-violeta.md`). En un equipo sin WebGL de verdad y en otros navegadores no se comprobó.

Además:
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, "Débil" en rojo, da 5,9). El foco y los bordes de campos y botones superan 3 a 1. Los segmentos vacíos de la barra de fortaleza son más tenues a propósito: el nivel también está escrito.
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas.
- **Azar:** `Math.random` solo se usa en la animación decorativa. Las contraseñas usan únicamente `crypto.getRandomValues`.

### Pruebas que solo se pueden hacer a mano
1. En **uno o dos celulares** (uno con iPhone si es posible): generar, tocar **Copiar** y pegar en otra aplicación. Debe pegarse la contraseña exacta, sin espacios ni saltos de línea. Mirar también que el fondo se vea fluido.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/password_generator/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https).
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.

### Paso fijo del cierre de cada fase

Desde la fase 10 (decisión del titular, 2026-12-21), al cerrar cada fase se ejecuta una vez, desde la carpeta del proyecto, el lanzador de la consola sin WebGL: `python tests/run_console_without_webgl.py`. Debe terminar con código 0, y el resultado se anota en el informe de cierre. Necesita Chrome e internet (sección 1.14 de `docs/03-arquitectura.md`).

## 7. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-08 | Plan inicial y fases 1 a 4 (commit 16e9251; el PLAN.md original no fecha las fases) |
| 2026-10-10 | Actualización posterior: favicon y copyright (commit 227b178). Se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes en este documento aumentan en esa medida. En 1366×768 sigue sin necesitar desplazamiento vertical |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-09) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-10) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-04 | Fase 4 del encargo 2 aprobada por el titular («Aprobado») para calendar, password_generator, random_generator y to_do_list: `tests/` con el ejecutor y el lanzador de la fase 2, pruebas de los módulos de lógica contra valores conocidos y de `main.js` por la página real en un `iframe` (método de la fase 3), con pruebas de `localStorage` y de límites y control negativo en los bordes; `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/` (otros avisos, como variables sin usar, se preguntan al titular caso por caso); comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar. En password_generator se crea `docs/03-arquitectura.md` solo con la sección de calidad (O-01 sigue abierto para el resto). Con azar, las pruebas comprueban reglas y no resultados fijos; con la fecha de hoy, Thiago propone cómo fijarla sin reorganizar el código. Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP y el resto de O-01; un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; las pruebas no dependen del día de ejecución; paquete minificado idéntico tras formatear y traducir; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide fijar «hoy» en las pruebas sustituyendo `Date` dentro del `iframe` después de cargar y lanzando `visibilitychange`, el aviso con el que la página ya vuelve a leer el día, sin tocar `js/` («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2, propuesta de Thiago: el titular decide probar el azar con reglas sobre el azar real más una fuente dirigida que vigila el rechazo: en `random_tools.js`, fuentes escritas en la prueba (ya la recibe como parámetro); en `password_generator`, `crypto.getRandomValues` sustituido dentro del `iframe` por una lista de valores («Opción 1»). La prueba estadística de la sección 5 del plan de `random_generator` entra, porque está en sus valores de comprobación |
| 2026-12-04 | Fase 4 del encargo 2: el titular decide que el hallazgo H-cal-1 de `calendar` (constante `NBSP` con un espacio normal) se pruebe tal como está hoy y se corrija en una fase futura («Opción 1») |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores («Apruebo»). Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba el texto exacto de Thiago para la arquitectura (secciones nuevas de calidad y correcciones de notas viejas, sin la línea de `CREDITS.md` del árbol, que se pregunta aparte), escrito antes de que empiece Damián («Apruebo») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto exacto de los documentos de cierre (A: pruebas y mapa de documentos en `CONTEXTO.md`; B: nota sobre los comentarios en el plan; C: H-cal-2 en el plan de `calendar`), escrito tal cual («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto para E-006 (archivos de Violeta en el árbol de `tests/` de la arquitectura) y E-007 (fechas de «Última actualización», de la nota sobre los comentarios y de la fila de H-cal-2), y dejar E-008 como en la fase 3 («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2 cerrada por el titular («Aprobado»): 50 pruebas en verde en este proyecto con `python tests/run_tests.py` (484 en los cuatro de la fase), Deno sin diferencias ni advertencias, comentarios en inglés con las mismas líneas `//` vacías, paquete minificado idéntico tras formatear y traducir, pruebas independientes del día y de la zona horaria; la vuelta 1 registró las pruebas de Violeta (E-001 a E-003) y los documentos de cierre corrigieron E-004, E-006 y E-007. Informes de Violeta en `docs/pruebas/`. Pendientes del titular: Firefox y celular real, lector de pantalla, contraste y foco a 360 px, y las pruebas con la red desconectada de verdad |
| 2026-12-19 | Corrección de E-009 autorizada por el titular («Sí, corrígelo»): el deslizador de longitud mide al menos 44 px de alto (ver D-11) |
| 2026-12-19 | Piloto 6.7 y corrección de E-009, decisiones del titular: aprueba el texto de D-11 y de la fila anterior de este registro («Sí, apruébalo»); Antonella guarda en `docs/pruebas/` el informe de Violeta de la corrección, que el control de escritura no le dejó guardar («Sí, guárdalo»); aprueba la nota del desplazamiento vertical de la sección 6 («Aprobado»); aprueba poner al día `docs/03-arquitectura.md` con las pruebas del piloto y de E-009, en dos tandas (cambios 1 a 5 y 6 a 8; «Sí, apruébalos» las dos veces); deja como están la observación O-1 de Violeta, que el `min` del HTML lo vigila una sola prueba («Déjala como está»), y el control negativo del tope 64, que solo se movió a 65 («Déjalo como está»); autoriza añadir a `CONTEXTO.md` los pendientes del cierre de la fase 4 del encargo 2 y la nota de que la suite sale hoy con código 1 por E-010 y E-011 («Sí, autorízalo» las dos veces) |
| 2026-12-19 | Arquitectura, lista «Falta comprobar al implementar» de la sección 1.13: el titular autoriza ponerla al día («Sí, autorízalo») y que antes Violeta haga el control negativo del tope 8 en una copia («Sí, autorízalo»; las 6 mutaciones hacen caer la suite, `docs/pruebas/2026-12-19-control-negativo-tope-8.md`), y aprueba el texto («Sí, apruébalo»). Después elige para once arquitecturas el criterio de tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar) y que este texto se corrija con él («Tres bloques, y corrige password_generator»), y aprueba el texto corregido («Sí, apruébalos») |
| 2026-12-19 | Corrección de E-009 cerrada por el titular («Sí, ciérrala»): el deslizador de longitud mide 44 px de alto en los cinco tamaños, con el texto al 100 % y al 200 %, sin desplazamiento horizontal nuevo; la suite pasa salvo las dos pruebas de E-010 y E-011, y `deno fmt` y `deno lint` terminan sin diferencias ni avisos (informe `docs/pruebas/2026-12-19-correccion-e-009.md`; commits `4023208` y `fc7076a`). Queda la prueba con el dedo en un celular real que recomendó Violeta, pendiente de decisión del titular |
| 2026-12-19 | Arquitectura: la línea de lo que las pruebas no cubren sobre la zona horaria dice ahora en qué siete zonas pasan, según el informe del 2026-12-04 («Sí, autorízalo») |
| 2026-12-19 | Correcciones de E-010 y E-011 autorizadas por el titular («Sí, corrígelo» en cada una): una longitud escrita con exponente vale lo mismo al salir del campo, y un valor guardado que no sea un objeto de opciones se descarta (ver D-12 y D-13) |
| 2026-12-19 | Correcciones de E-010 y E-011 cerradas por el titular («Sí, ciérralas»): una longitud escrita con exponente vale lo mismo al salir del campo (`2e1`, `1e1`, `0.5e2` y `1e2` quedan en 20, 10, 50 y 64), y un valor guardado que no sea un objeto de opciones se descarta; la suite pasa 72 de 72 con código 0, y `deno fmt` y `deno lint` terminan sin diferencias ni avisos (informe `docs/pruebas/2026-12-19-correccion-e-010-e-011.md`; commits `46a73b9` y `5aa3a45`). Quedan las pruebas en Firefox, Edge y un celular real que recomendó Violeta, pendientes de decisión del titular |
| 2026-12-19 | SRI: el titular pide la propuesta técnica de Thiago («Propuesta de Thiago»), elige aplicarlo solo en este proyecto («Opción 1»), autoriza descargar en memoria las dos URL de `CLAUDE.md` 2.3 para calcular las huellas («Sí, autoriza la descarga de esas dos URL») y añadir la prueba permanente («Sí, añade la prueba permanente»). Se planifica como fase 5 (ver D-14) |
| 2026-12-19 | Fase 5 (SRI): el titular aprueba la propuesta técnica de Thiago («Sí, apruébala»), con tres respuestas a sus dudas: los valores que publican los CDN se leen con la herramienta de lectura web, sin descargar archivos; el texto de la arquitectura se escribe antes de implementar; y si una huella calculada no coincide con la publicada, la fase se detiene y se le presenta. Aprueba también el texto de la arquitectura («Sí, apruébalos»), escrito en el commit `b9209e4` |
| 2026-12-19 | Fase 5 (SRI): el titular decide guardar la propuesta técnica aprobada en el informe de cierre («Sí, resuélvelo en el informe de cierre»), aprueba la receta nueva de Violeta (D-86 de agents-work), deja la prueba estricta de recursos externos («Sí, déjala»), acepta que, si se quita la entrada `three/addons/`, esa prueba se cambie en el mismo paso («Acéptalo como está») y aprueba el texto de cierre de la arquitectura («Sí, apruébalos»; commit `fc261f9`) |
| 2026-12-19 | Fase 5 (SRI) cerrada por el titular («Sí, ciérrala»): cumple sus seis criterios, según el informe de Violeta (`docs/pruebas/2026-12-19-fase-5-sri.md`). Informe de cierre, con la propuesta técnica aprobada en su anexo: `docs/pruebas/2026-12-19-fase-5-cierre.md`. Queda pendiente del titular comprobar Firefox y Safari tras publicar |
| 2026-12-19 | Prueba estadística del azar: el titular pide el plan del encargo («Trae el plan del encargo»), a partir de la recomendación del informe del piloto. Se planifica como fase 6 (ver D-15) |
| 2026-12-19 | Fase 6: el titular decide seguir sabiendo que la prueba no detecta la falta del muestreo por rechazo («Continuemos») y que compare las frecuencias con lo que predice el diseño, que pone un carácter obligatorio de cada tipo activo («Que compare con lo que el diseño predice»). Se ajustan el objetivo y «Queda fuera» de la fase |
| 2026-12-19 | Fase 6: el titular aprueba la propuesta técnica de Thiago («Sí, apruébala»), con seis respuestas más a sus dudas: 300.000 contraseñas por configuración («Opción 1»); nivel de significación de 0,01 para el conjunto, con Bonferroni («Opción 1»); el texto de la arquitectura se escribe antes de implementar («Opción 1»); la propuesta aprobada se guarda también, entera, como anexo del informe de cierre («Opción 2»); el comando de la prueba se añade a la sección 6 de `CONTEXTO.md` al cerrar («Si, añadelo»); y la página de la prueba queda publicada como está («Opción 1»). Aprueba también el texto de la arquitectura («Sí, apruébalos»), escrito en el commit `6f911e9` |
| 2026-12-20 | Fase 6: el titular resuelve las dudas y las pruebas recomendadas del informe de Violeta (`docs/pruebas/2026-12-20-fase-6-violeta.md`): los tres archivos de Violeta se añaden a la arquitectura («Sí, añade los tres archivos a la arquitectura»); la cifra de la suite queda como histórico y no se escribe en los documentos vivos («Opción 1»); el conteo del título con `--fail-fast` se anota en la arquitectura y el código no cambia («Opción 1»); el pie de copyright va solo en las páginas de los proyectos («Aclara CLAUDE.md, el pie solo en los proyectos»), con una línea nueva en CLAUDE.md 2.16 («Sí, apruébala»; commit `6467065`); y no se hacen la prueba en Firefox y Safari («No la hagas, solo Chrome»), la medición del sesgo mínimo («No la hagas, déjala como aproximación») ni la prueba sin rechazo («No la hagas, déjalo como cálculo») |
| 2026-12-20 | Fase 6: el titular decide anotar como limitación conocida, fuera de alcance, la observación de Thiago de que los bits que muestra la página son un tope por encima de la entropía real («Anótala en el plan como limitación conocida»). Se añade al punto 4 de la sección 3.4 |
| 2026-12-20 | Fase 6: el titular aprueba el cierre de la arquitectura, catorce cambios presentados juntos («Junto con P1 a P7, en una sola aprobación»; «Sí, apruébalos»; commit `ae5d530`); acepta que el detalle de las 15 alteraciones de la prueba de Violeta quede como no comprobado («Acéptalo como está en P6»); pide a Violeta una nota de corrección en su informe («Sí, que Violeta escriba la nota de corrección»; commit `01a2fee`); decide poner al día en el cierre la frase de `CONTEXTO.md` sobre la arquitectura («Sí, ponla al día en el cierre»); no ejecuta los bots «Destructivo» del informe del piloto («Opción 3, No hacerla. En el informe de cierre queda escrito por qué no aplica a una página estática.»); y encarga a Violeta, tras el cierre, una auditoría de solo lectura de los avisos de seguridad de Three.js 0.170.0 y Font Awesome 6.7.2 («Sí, auditoría de Violeta tras el cierre») |
| 2026-12-20 | Fase 6 (prueba estadística del azar) cerrada por el titular («Sí, ciérrala»): cumple sus seis criterios, según los informes de Damián (`docs/pruebas/2026-12-19-fase-6-prueba-del-azar.md`) y de Violeta (`docs/pruebas/2026-12-20-fase-6-violeta.md`). Informe de cierre, con la propuesta técnica aprobada en su anexo: `docs/pruebas/2026-12-20-fase-6-cierre.md` |
| 2026-12-20 | Auditorías de avisos de seguridad de las librerías por CDN, tras el cierre de la fase 6: ningún aviso afecta a las versiones de CLAUDE.md 2.3 (informes `docs/pruebas/2026-12-20-auditoria-avisos-cdn.md` y `docs/pruebas/2026-12-20-auditoria-avisos-lottie-supabase-pdfjs.md`). El titular decide repetir la consulta al subir de versión y al cerrar cada encargo («Al subir de versión y al cerrar cada encargo»), con un párrafo nuevo en CLAUDE.md 2.3 («Sí, apruébalo»; commit `c9eb864`); auditar también Lottie, Supabase y pdf.js («Sí, auditoría de Violeta ahora»); probar un PDF con JavaScript en `pdf_to_md` («Sí, encárgale a Violeta la prueba del PDF»; informe `pdf_to_md/docs/pruebas/2026-12-20-js-incrustado-en-pdf.md`, sin ejecución) y dejar esa prueba permanente en `pdf_to_md` («Sí, déjala permanente en pdf_to_md»). La huella sigue solo en este proyecto (D-14) |
| 2026-12-20 | Longitud con decimales: el titular decide que al salir del campo se corte al entero de abajo, como hace hoy el código («Cortar como hoy y escribirlo en el plan»; duda 3 del informe de Violeta `docs/pruebas/2026-12-19-correccion-e-010-e-011.md`). Se añade a la sección 3.2 |
| 2026-12-20 | Longitud con un número demasiado grande para el navegador (`1e999`): el titular decide escribir en el plan el comportamiento de hoy, que deja la longitud anterior («Escribe el comportamiento de hoy en el plan»; duda 2 del informe de Violeta `docs/pruebas/2026-12-19-correccion-e-010-e-011.md`). Se añade a la sección 3.2 y sirve de resultado esperado para la prueba a mano 10 de `CONTEXTO.md` |
| 2026-12-20 | Dudas 1 y 2 del informe del piloto (`docs/pruebas/2026-12-19-piloto-catalogo-bots.md`): el titular acepta que Violeta haya registrado `violeta_catalog.test.js` en `TEST_FILES`, como antes `violeta_extra.test.js`, y que las librerías se carguen por CDN, porque lo exige CLAUDE.md 2.3 y llevan huella desde la fase 5 (D-14) («Sí, acéptalas y apruébala») |
| 2026-12-20 | O-01: el titular encarga la arquitectura completa del producto («Encarga O-01, la arquitectura completa de password_generator») y aprueba el plan de la fase 7 («Sí, apruébalo») |
| 2026-12-20 | Fase 7: el titular decide escribir la línea 5 de la arquitectura junto con la sección 4 («Junto con la sección 4»), registrar los hallazgos solo en este registro («Solo en el registro del plan») y aprueba el texto de Thiago («Sí, apruébalos»; commit `e367aab`). Sobre los hallazgos que salieron al describir el producto: el mensaje de la copia fallida se mostrará en pantalla (H-1, guía D.2, regla 5; «Sí, autorízalo tras cerrar la fase 7»), en el mismo encargo se corrige la nota de privacidad (H-2; «Cámbiala, en el mismo encargo del aviso de copia») y los textos del JavaScript pasan a `js/texts.js` (H-5, CLAUDE.md 2.5 y guía C.3; «Sí, autorízalo en el encargo del aviso de copia»); después, en otro encargo, los valores de estilo sueltos pasan a propiedades de `:root` (H-4, guía D.2, regla 1; «Sí, autorízalo después del aviso de copia»); y Violeta comprobará la página sin WebGL (H-3; «Que Violeta lo reproduzca con WebGL apagado») y medirá en Chrome el contraste de las casillas y del deslizador (H-6; «Que Violeta mida su contraste en Chrome») |
| 2026-12-20 | Fase 7, vuelta 1 y cierre: el titular encarga a Thiago corregir los cuatro errores de Violeta («Sí, encárgale a Thiago las cuatro correcciones»), añade la frase del lienzo («Sí, añade la frase del lienzo») y aprueba las correcciones («Sí, apruébalas»; commit `1ff4aed`); aprueba la receta BotDeContraste 1.1 («Sí, apruébala»; commit `e904dbe` de agents-work); E-005, los 3 errores de consola sin WebGL, se corrige en el encargo del aviso de copia («En el encargo del aviso de copia»); encarga poner al día 4.9 y 4.10 («Sí, encárgale a Thiago esas frases»), con los dos añadidos de Thiago («Los dos añadidos opcionales») y una nota bajo la tabla de la sección 6 («Nota con fecha bajo la tabla»); deja O-1 y O-2 de Violeta como están («Déjalas como están»); la prueba que vigile la sección 4 se hará después de los encargos del aviso de copia y de los valores de estilo («Después de los dos encargos»); no se hacen ahora la prueba de E-005 en un equipo real («Opción 1») ni la medición en Firefox y Safari («No la hagas ahora, solo Chrome»); y la receta BotDeContraste no se amplía («No la amplíes por ahora») |
| 2026-12-20 | Fase 7 (arquitectura completa del producto) cerrada por el titular («Sí, ciérrala»): cumple sus cinco criterios, según los informes de Violeta (`docs/pruebas/2026-12-20-fase-7-violeta.md` y `docs/pruebas/2026-12-20-fase-7-violeta-vuelta-1.md`). O-01 queda cerrada (D-16). Informe de cierre: `docs/pruebas/2026-12-20-fase-7-cierre.md` |
| 2026-12-20 | Encargo del aviso de copia: el titular pide su plan («Sí, trae el plan del encargo del aviso de copia») y aprueba el plan de la fase 8 («Sí, apruébalo»), con H-1, H-2, H-5 y E-005 |
| 2026-12-20 | Fase 8: el titular aprueba la propuesta técnica de Thiago («Sí, apruébala»), con seis respuestas a sus dudas: el aviso nuevo de la copia fallida («Opción 2»); que se quede hasta la siguiente acción («Hasta la siguiente acción»); la nota de privacidad C («Opción C, la más estricta»); el texto de la arquitectura antes de implementar («Antes de implementar»); las muestras en la carpeta temporal («Opción 1»); y los textos legales de la guía (F.7) como encargo aparte para todo el repositorio, después de los encargos de este proyecto («Sí, autorízalo después de los encargos de password_generator»). Añade a la fase el criterio de poner al día las frases de la arquitectura escritas antes de implementar («Opción 1»). Se ajustan la sección 3.1 y el punto 2 del alcance de la fase 8 |
| 2026-12-20 | Fase 8: el titular aprueba el texto de la arquitectura de Thiago, 22 cambios escritos antes de implementar («Aprobado») |
| 2026-12-20 | Fase 8, prueba y cierre: el titular acepta los cambios de Damián en el plan y en `CONTEXTO.md` («Aceptarlos» y «Sí, acéptalas»); sobre el informe de Violeta, corrige «volver a copiar» por «copiar bien» en la sección 3.1 y en la arquitectura (O-3, «Corrígela»), deja «Ctrl + C» como está (O-1, «Dejarlo») y deja O-2 y O-4 como observaciones («Dejarlas»); aprueba la receta BotDeDetecciónDeRecursosFaltantes 1.1 («Sí, apruébala»; commit `7ecb458` de agents-work); añade a sus pruebas a mano la copia fallida en un celular real y el aviso con lectores de pantalla («Añádela», las dos); no hace la prueba en un equipo real sin WebGL («No hacerla»); suma el lanzador de la consola sin WebGL al encargo de pruebas permanente («Sumarlo al encargo»); guarda el informe de Damián en `docs/pruebas/` («Guárdalo»; commit `31bf788`); corrige el comentario de `show_copy_result` en el encargo de los valores de estilo («En el encargo siguiente»); y guarda la propuesta técnica como anexo del informe de cierre («Sí, guárdala») |
| 2026-12-20 | Fase 8 (aviso de copia, nota de privacidad, textos y consola sin WebGL) cerrada por el titular («Sí, ciérrala»): cumple sus siete criterios, según los informes de Damián (`docs/pruebas/2026-12-20-fase-8-damian.md`) y de Violeta (`docs/pruebas/2026-12-20-fase-8-violeta.md`); E-005 queda corregido. Informe de cierre, con la propuesta técnica aprobada en su anexo: `docs/pruebas/2026-12-20-fase-8-cierre.md` |
| 2026-12-20 | Encargo de los valores de estilo: el titular pide su plan («Sí, tráelo») y aprueba el plan de la fase 9 («Sí, apruébalo»), con H-4 y el comentario de `show_copy_result` |
| 2026-12-20 | Fase 9: el titular aprueba la propuesta técnica de Thiago («Sí, apruébala»), con seis respuestas a sus dudas: en las capturas del criterio 2, el azar fijo y el fondo apagado, escrito en el criterio («Azar fijo y fondo apagado»); la escala de espaciados por múltiplo de 2 px («Por múltiplo de 2 px»); capas, pesos, interlineado y escala al pulsar también en `:root` («También a :root»); los colores repetidos de `:root` se dejan («Dejarlos»); sin hoja de estilos no hay fondo 3D («Opción 1»); y el texto de la arquitectura antes de implementar («Opción 1»). Sobre ese texto, exige los tres casos de prueba del color de las partículas («Los tres casos de prueba») y guarda la propuesta como anexo del informe de cierre («Anexo del informe de cierre»). Se ajusta el criterio 2 de la fase 9 |
| 2026-12-20 | Fase 9: el titular aprueba el texto de la arquitectura de Thiago, 27 cambios escritos antes de implementar («Aprobado») |
| 2026-12-20 | Fase 9, prueba de Violeta (`docs/pruebas/2026-12-20-fase-9-violeta.md`): sobre E-012, el titular decide que Damián amplíe `tests/styles.test.js` para que vigile todas las propiedades que llevan color y los tamaños escritos con palabra, con su control negativo («Opción 1»). Cambia lo que vigila la prueba de la propuesta técnica aprobada (reglas 1 y 2; la regla 2 solo miraba `color`, `background`, `border…`, `outline`, `box-shadow` y `accent-color`) y abre la vuelta 1 de la fase 9 |
| 2026-12-20 | Fase 9, prueba de Violeta: el titular acepta la suposición 1 de Damián, el color citado en un comentario de `js/animations.js` no cuenta para la prueba, y Thiago precisa la frase de 1.4 de la arquitectura en el cierre («Opción 1»); suma a la vuelta 1 que `tests/styles.test.js` falle si `index.html` tiene atributos `style` o bloques `<style>`, con su control negativo (O-1 de Violeta, «Súmalo a la vuelta 1»); y acepta el cuarto caso de prueba del color de las partículas en `animations.test.js`, el del recorte de espacios (suposición 2 de Damián, «Opción 1») |
| 2026-12-20 | Fase 9, prueba de Violeta: el titular mantiene `tests/violeta_phase9.test.js` como prueba permanente; quien cambie el aspecto actualiza sus valores en el mismo paso, y Thiago lo escribe en la arquitectura en el cierre («Opción 1») |
| 2026-12-20 | Fase 9, prueba de la vuelta 1 de Violeta (`docs/pruebas/2026-12-20-fase-9-violeta-vuelta-1.md`): E-012 y O-1 corregidos; el titular aprueba una segunda vuelta de corrección para E-013, la regla de medidas con palabra de `tests/styles.test.js`, que distingue mayúsculas («Sí, apruébala y lanza a Damián») |
| 2026-12-20 | Fase 9, prueba de Violeta: el titular aprueba la receta BotDeComparaciónDeCapturas 1.0 («Sí, apruébala»; commit `c328644` de agents-work); añade a sus pruebas a mano la prueba recomendada 1 de Violeta, en iPhone, Android, Firefox y Safari («Añádela como punto 16»); y no hace la comparación de capturas con el fondo 3D en movimiento, que queda escrita en el informe de cierre («No hacerla, déjala escrita en el cierre») |
| 2026-12-20 | Fase 9, cierre de la arquitectura y consulta de avisos: el titular registra la receta, el punto 16 y el fondo en movimiento antes del texto de Thiago («Sí, apruébalos»; commits `aad7c23` y `d0e406a`); deja el conteo de la vuelta 2 de Violeta como lo escribió Thiago («Opción 1») y sin cifra el total de alteraciones de la primera entrega de Damián («Opción 1»); aprueba los 17 cambios de Thiago en la arquitectura («Sí, apruébalos»; commit `974e602`); y, al ver que la consulta de avisos de CLAUDE.md 2.3 no se hizo al cerrar las fases 7 y 8, autoriza hacerla antes de este cierre («Sí, lanza a Violeta con la consulta de avisos»): ningún aviso afecta a las versiones fijadas (`docs/pruebas/2026-12-20-consulta-avisos-cierre-fase-9.md`, commit `34b8398`); en lectura de hoy, el resultado vale también para los cierres de las fases 7 y 8 |
| 2026-12-20 | Fase 9 (valores de estilo en `:root`, H-4) cerrada por el titular («Sí, ciérrala»): cumple sus seis criterios, según los informes de Damián y de Violeta en `docs/pruebas/` (primera entrega y vueltas 1 y 2); E-012 y E-013 quedan corregidos. Informe de cierre, con la propuesta técnica aprobada en su anexo: `docs/pruebas/2026-12-20-fase-9-cierre.md` |
| 2026-12-20 | Tras el cierre de la fase 9, el titular añade a CLAUDE.md 2.3 que la búsqueda por paquete de la GitHub Advisory Database se cruza siempre con OSV y con la página de avisos del repositorio de la librería (duda 2 de la consulta de avisos de Violeta; «Opción 1, añade la frase a CLAUDE.md»; commit `e922cbb`) |
| 2026-12-20 | Encargo de las pruebas permanentes: el titular pide su plan («Sí, trae el plan de las pruebas permanentes») y aprueba el plan de la fase 10 («Sí, apruébalo»), con la prueba que vigila la sección 4 de la arquitectura (fase 7, «Después de los dos encargos») y el lanzador de la consola sin WebGL (fase 8, «Sumarlo al encargo») |
| 2026-12-20 | Fase 10: el titular aprueba la propuesta técnica de Thiago («Sí, apruébala»), con seis respuestas a sus dudas: la prueba de la sección 4 compara el mínimo del plan más el nivel 2, es decir, la tipografía, las claves de `TEXTS`, los nombres que existen, cuatro frases negativas y la tabla de contrastes («Opción 2»); en el lanzador cuenta como mensaje todo: `console`, los errores sin capturar y el registro del navegador («Opción 1»); sin internet, el lanzador termina con código 1 y muestra el recurso que falló («Opción 1»); de la sección 4 se pueden cambiar solo las frases que hablan de las pruebas, con un texto aprobado antes, lo que precisa el «Queda fuera» de la fase 10 («Opción 1»); el texto de la arquitectura se escribe antes de implementar («Opción 1»); y la fila del aviso de la tabla de contrastes se deja, la prueba calcula con la mezcla sin redondear y la diferencia con `#2e3134` queda como observación («Opción 1») |
| 2026-12-20 | Fase 10: el titular deja fijados en la arquitectura los 2 s de calma y el tope de 60 s del lanzador («Opción 1»), deja la propuesta técnica aprobada como anexo del informe de cierre («Opción 1») y aprueba los 15 cambios del texto de la arquitectura de Thiago («Sí, apruébalos»; commit `33f4ca4`) y el nuevo estado de la fila 10, «Propuesta técnica y arquitectura aprobadas» («Sí, apruébala»; commit `0871be7`) |
| 2026-12-21 | Fase 10, informe de Violeta (`docs/pruebas/2026-12-21-fase-10-violeta-2.md`), decisiones del titular: E-014 no se corrige y queda anotado en 1.4 de la arquitectura como límite de la prueba («Opción 2»); E-015 no se corrige y queda anotado en 1.14 entre lo que el lanzador no cubre («Opción 1»); `tests/violeta_phase10.test.js` y `tests/violeta_phase10_mutations.py` quedan permanentes («Opción 1»); la tabla de códigos de 1.14 se completa con los casos que dan código 2 y no nombra («Opción 1»); aprueba las cuatro recetas nuevas y la 1.2 de `BotDeDetecciónDeRecursosFaltantes` («Sí, apruébalas»; commit `87eaaa9` de agents-work); la prueba del lanzador sin red entra como punto 17 de las pruebas a mano («Opción 1»); el punto 16 se amplía con la consola sin WebGL en Firefox y Safari («Opción 1»); y una pasada del lanzador entra como paso fijo del cierre de cada fase en la sección 6 del plan («Opción 1») |
| 2026-12-21 | Fase 10, cierre de la arquitectura y consulta de avisos: el titular decide escribir en el mismo cierre la arquitectura y los textos que cita («Opción 1»); deja los 12 casos del código 2 dentro de la fila de 1.14 («Opción 1»); deja como está la tabla de códigos del propio lanzador («Opción 1»); mantiene las cuatro precisiones de Thiago, los cambios 7, 15, 28 y la última viñeta del 31 («Opción 1»); copia los 35 cambios como anexo del informe de cierre («Opción 1»); aprueba el punto 16 ampliado y el punto 17 de `CONTEXTO.md`, el comando del lanzador en su sección 6 y el paso fijo del cierre en la sección 6 del plan («Sí, apruébalos»), y los 35 cambios de la arquitectura («Sí, apruébalos»; commit `33220c7`). Violeta consultó los avisos de seguridad antes del cierre: ninguno afecta a las versiones fijadas (`docs/pruebas/2026-12-21-consulta-avisos-cierre-fase-10.md`, commit `7478627`) |
| 2026-12-21 | Fase 10 (pruebas permanentes de la arquitectura y de la consola sin WebGL) cerrada por el titular («Sí, ciérrala»): cumple sus cinco criterios, según los informes de Damián y de Violeta en `docs/pruebas/`; E-014 y E-015 quedan como límites escritos en la arquitectura, por decisión del titular. Informe de cierre, con la propuesta técnica aprobada y los 35 cambios del cierre de la arquitectura en sus anexos: `docs/pruebas/2026-12-21-fase-10-cierre.md` |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
| 2026-12-21 | Encargo de textos legales, fase 1: anexo «Textos legales aprobados (2026-12-21)» al final de este plan, con los dos archivos aprobados copiados tal cual, por decisión del titular («Opción 1, el anexo en cada plan») |
| 2026-12-21 | Encargo de textos legales: el titular cierra la fase 1 («Todo ok»), aprueba sus dos lecciones y que su informe de cierre se guarde en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`. Cerrar la fase 1 no autoriza la fase 2 |
| 2026-12-21 | Encargo de textos legales: el titular autoriza la fase 2 y que Thiago prepare su propuesta técnica («Sí, autorizo la fase 2 y lanza a Thiago») |
| 2026-12-21 | Encargo de textos legales, fase 2, dudas de la propuesta técnica de Thiago. El titular decide («Sí, 1a, apruebo Volver a {Nombre} y el cambio de 2.17»): la sección 1 de la política de privacidad termina sin la marca `{lo que guarda — una frase}`, que se quita del anexo (A.1); el enlace de vuelta de las páginas legales dice «Volver a {Nombre}»; y `CLAUDE.md` 2.17 incluye `terms.html` y `privacy.html` en el comando de formato de `pdf_to_md` (commit c7f335f) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores y las suposiciones de su informe («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la prueba de Violeta (`calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-prueba.md`). El titular elige lo que recomiendan los agentes («Lo que los agentes recomiendan»): la viñeta de terceros del portal queda como la escribió Damián, «**cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.»; E-001 (desborde a 320 px con el texto al 200 %) lo corrige Damián en la vuelta 1; E-002 (defecto previo de `pdf_to_md` en `rejectWhenAborted`) se anota como error Bajo en la lista de pulido |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba una segunda vuelta de corrección para E-003 (Bajo) y E-004 (Medio) de `warehouse_dashboard`, del informe de Violeta `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md` («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba los cambios de Violeta en 7 recetas del catálogo de `agents-work` (BotDeRevisiónDeDiseñoAdaptable 1.1 y una línea de uso en otras 6), commit 38565bb de `agents-work` («Sí, apruébalas») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba BotDeRevisiónDeDiseñoAdaptable 1.2 (commit 7395015 de `agents-work`) y autoriza la revisión independiente de código y de seguridad de la fase 2 (guía, H.6 y L.2; vía ligera, L7) antes del cierre, con dos revisores en solo lectura («Apruebo y autorizo») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la revisión independiente (código y seguridad, sin Críticos ni Altos). El titular decide («Lo que los agentes recomiendan y aprobado el texto»): los textos legales se corrigen antes del cierre (los Medios H-1, borrar los datos del sitio borra los de todas las webs del dominio, y M-1, el teléfono del cliente va a `wa.me`, y los Bajos de texto), con el texto exacto que el titular aprueba antes de escribirlo; Damián los aplica en la vuelta 3 junto con los dos Bajos de CSS (formato del bloque `legal_*` en 11 webs y un selector sin uso en el portal), y Violeta prueba. Además aprueba el texto de `CLAUDE.md` 2.12: `warehouse_dashboard` no recuerda la semilla (B-8) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba el texto exacto de las correcciones C-1 a C-8 de los textos legales («Sí, apruebo el texto de C-1 a C-8»), escritas en el anexo de este plan con una nota fechada. Damián las pasa a las páginas en la vuelta 3, la última |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular autoriza una corrección de E-005 (Bajo) en `pdf_to_md` fuera del tope de tres vueltas («Sí, autorizo la corrección de E-005»). Damián la corrige y Violeta prueba de nuevo solo `pdf_to_md` |

## Anexo. Textos legales aprobados (2026-12-21)

Los dos archivos que el titular aprobó el 2026-12-21 («Sí, 1,1»), copiados tal cual dentro de un bloque de código para que sus títulos no se mezclen con los de este plan. Se guardan aquí por su decisión del 2026-12-21 («Opción 1, el anexo en cada plan»). Son la fuente de `terms.html` y `privacy.html` en la fase 2.

> Corregido el 2026-12-22 tras la revisión independiente de la fase 2, con el texto que aprobó el titular el 2026-12-22 («Sí, apruebo el texto de C-1 a C-8»): cambios C-1 a C-8.

### A.1 Base común (`2026-12-21-textos-legales-base.md`)

````markdown
# Textos legales: base común (borrador de Antonella, sin aprobar)

Marcas que se cambian en cada web: `{Nombre}` (el título de la web), `{qué hace}`, `{lo que guarda}`, `{terceros}`, `{enlaces que salen}`, `{avisos propios}`. Lo propio de cada web va en el archivo de fichas.

`{fecha}`: la fecha en que Damián escribe la página en la fase 2, en formato AAAA-MM-DD.

---

## terms.html — Condiciones del servicio

# Condiciones del servicio — {Nombre}

Última actualización: {fecha}

## 1. Quién ofrece esta web

{Nombre} es una web gratuita de Andrés Felipe Olaya Cadena (en adelante, «el titular»), publicada en GitHub Pages. {qué hace}

## 2. Uso de la web

- Es gratuita y no pide registro ni cuenta.
- Al usarla aceptas estas condiciones. Si no estás de acuerdo con ellas, no la uses.
- Puedes usarla para fines personales o de trabajo, siempre de forma lícita y sin intentar dañarla ni dañar a otras personas.

## 3. Tus datos

Lo que escribes o abres en esta web se procesa en tu navegador. La [Política de privacidad](./privacy.html) explica qué se guarda, dónde y cómo borrarlo.

*Variante para `pdf_to_md`: «Lo que abres en esta web se procesa en tu navegador y no se guarda. La [Política de privacidad](./privacy.html) lo explica.» Variante para el portal: «Esta web no pide datos ni guarda nada. La [Política de privacidad](./privacy.html) lo explica.»*

## 4. Sin garantía

La web se ofrece «tal cual», sin garantía de ningún tipo, igual que su código, publicado bajo la licencia MIT. Puede tener errores, cambiar o dejar de estar disponible sin aviso.

## 5. Resultados orientativos

Lo que obtienes con esta web es orientativo y no es asesoría profesional: revísalo antes de tomar una decisión con ello. {avisos propios}

*Variante para el portal: «Esta web solo enlaza las demás. Cada una dice en sus condiciones el alcance de lo que obtienes con ella.»*

## 6. Responsabilidad

Tú eres responsable de cómo usas la web y lo que obtienes de ella. En la medida en que la ley colombiana lo permita, el titular no responde por daños que se deriven del uso de la web o de no poder usarla.

## 7. Código abierto

El código de esta web se publica bajo la licencia MIT, cuyo texto está en el archivo `LICENSE` del repositorio. Esa licencia rige el código; estas condiciones rigen el uso de la web publicada.

## 8. Cambios

El titular puede cambiar estas condiciones. La versión vigente es la publicada en esta página, con la fecha de su última actualización.

## 9. Ley aplicable

Estas condiciones se rigen por las leyes de Colombia. Cualquier controversia se resuelve ante los jueces de Colombia.

## 10. Contacto

andresfoc2020@gmail.com

---

## privacy.html — Política de privacidad

# Política de privacidad — {Nombre}

Última actualización: {fecha}

## 1. Resumen

El titular no recoge ni guarda los datos que usas en esta web, y la web no le envía ninguno. Esta web no tiene cuentas, no envía formularios, no usa analítica ni publicidad y su código no crea cookies.

## 2. Responsable

Andrés Felipe Olaya Cadena. Correo: andresfoc2020@gmail.com.

## 3. Qué se guarda y dónde

{lo que guarda}

Eso se guarda solo en el almacenamiento local de tu navegador (`localStorage`), en tu equipo. No sale de él, y el titular no tiene acceso. Se guarda sin cifrar: cualquiera que use este navegador en tu equipo puede verlo. Para borrarlo, borra los datos de este sitio en la configuración de tu navegador. Ten en cuenta que todas las webs de este sitio comparten la misma dirección, así que eso borra también lo que guardan las demás. {botón propio para borrar, si existe}

*Variante para las webs que no guardan nada (`pdf_to_md` y el portal): la sección 3 dice solo «Esta web no guarda nada en tu navegador ni en ningún otro sitio. {lo propio}», y en la sección 6 la frase «lo que la web guarda está en tu equipo y lo controlas tú» se cambia por «esta web no guarda nada».*

## 4. Servicios de terceros

Al abrir la web, tu navegador pide archivos a estos servicios:

- **GitHub Pages**, que aloja la web. Según la documentación de GitHub, registra y guarda la dirección IP de quien visita la web, por seguridad.
{terceros}

Como en cualquier visita a una web, esos servicios reciben tu dirección IP y datos técnicos de tu navegador. Cada uno se rige por su propia política de privacidad. Lo que escribes en la web no se les envía.

{enlaces que salen}

## 5. Cookies

El código de esta web no crea cookies. Por eso no tiene política de cookies.

## 6. Ley de protección de datos

Esta política sigue la Ley 1581 de 2012 de Colombia, de protección de datos personales. El titular no trata los datos que usas en esta web (artículo 3 de esa ley), así que no los tiene para consultarlos, corregirlos ni borrarlos: lo que la web guarda está en tu equipo y lo controlas tú. Si le escribes a andresfoc2020@gmail.com, recibe tu dirección de correo y lo que le escribas, y los usa solo para responderte. Si tienes una pregunta o quieres ejercer los derechos del artículo 8 de esa ley, escribe a ese mismo correo.

## 7. Cambios

El titular puede cambiar esta política. La versión vigente es la publicada en esta página, con la fecha de su última actualización.
````

### A.2 Lo propio de cada web (`2026-12-21-textos-legales-fichas.md`)

````markdown
# Textos legales: lo propio de cada web (borrador de Antonella, sin aprobar)

Cada bloque llena las marcas de la base (`2026-12-21-textos-legales-base.md`). Debajo de cada bloque va de dónde sale cada afirmación, con el archivo y la línea del 2026-12-21. Esa columna de evidencia no va en las páginas.

Terceros comunes a las 14 webs (sección 4 de la privacidad, después de GitHub Pages):

- **jsDelivr** (`cdn.jsdelivr.net`): la librería Three.js, para el fondo animado.
- **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.

Evidencia: `calendar/index.html:10` y `:15`, `calendar/js/animations.js:59`; igual en las demás webs.

---

## Portal (`index.html` de la raíz)

- `{Nombre}`: Proyectos
- `{qué hace}`: Reúne y enlaza las webs de este sitio. Cada web tiene sus propias condiciones y su propia política de privacidad.
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. Su único código pone el año actual en el pie.
- `{terceros}`: solo **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome. (No carga Three.js.)
- `{enlaces que salen}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| No guarda nada; solo pone el año | `js/main.js:1-8` |
| Solo pide Font Awesome a cdnjs | `index.html:9-12`, `:234` |
| Enlaces solo a las webs del sitio | `index.html:29-213` |

## Calendario (`calendar`)

- `{qué hace}`: Es una agenda personal: un calendario de mes con tus eventos, los festivos de Colombia y una lista de próximos eventos.
- `{lo que guarda}`: Tus eventos (título, fecha, horas, color, repetición y notas) y la última vista que abriste. Los festivos se calculan en la página; no se consultan a ningún servicio.
- `{botón propio para borrar}`: También puedes borrar cada evento desde la página. «Exportar» descarga tus eventos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `calendar_events` con `{id, title, date, all_day, start, end, color, repeat, notes}` | `js/events.js:15`, `:79-107`, `:169-176` |
| Clave `calendar_view` con la última vista | `js/main.js:39`, `:784-793` |
| Festivos calculados en el código | `js/dates.js:45-75` |
| Exportar e importar JSON local | `js/events.js:189-196`, `js/main.js:640-652`, `:692-737` |
| Borrado evento por evento | `js/main.js:576-584` |

## Formateador de código (`code_formatter`)

- `{qué hace}`: Ordena código CSS, HTML o SQL: lo formatea o lo minifica y avisa de lo que quedó sin cerrar.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `code_formatter_last` con `{language, mode, indent, uppercase_keywords, text}` | `js/main.js:7`, `:227-242` |
| Texto solo si ≤ 200 KiB | `js/main.js:15`, `:229-236` |
| «Limpiar» borra lo guardado | `index.html:53-59`, `js/main.js:492-499` |

## Calculadora financiera (`financial_calculator`)

- `{qué hace}`: Calcula la cuota de un préstamo con su tabla de amortización, el interés simple y compuesto, el ahorro con aportes mensuales y la conversión de tasas.
- `{lo que guarda}`: El último cálculo que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los cálculos usan cuota fija mensual y tasas vencidas, y no incluyen seguros, comisiones ni cambios de tasa: la cuota de tu banco puede ser mayor.

| Afirmación | Evidencia |
|---|---|
| Clave `financial_calculator_last` con `{calculation, fields}` | `js/main.js:15`, `:914-928`, `:975-986` |
| Aviso de cuota fija, seguros, comisiones y tasas vencidas | `index.html:110-113`, `:452-455` |

## Generador de códigos QR y de barras (`generator_barcodes_qr`)

- `{qué hace}`: Crea códigos QR y códigos de barras, y deja descargarlos, copiarlos o imprimirlos.
- `{lo que guarda}`: Las opciones que elegiste, y el último texto del QR de texto y el del código de barras, si cada uno tiene 2048 caracteres o menos. Nunca guarda el nombre ni la clave de una red Wi-Fi, los datos de un contacto, el número ni el mensaje de WhatsApp, ni las listas de «Varios a la vez».
- `{botón propio para borrar}`: —
- `{lo propio, después del botón}`: Al descargar un código, el nombre del archivo puede incluir el nombre de la red Wi-Fi, el del contacto o el número de WhatsApp. Ese archivo queda en tu equipo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `generator_barcodes_qr_last`: opciones, `qr_text` y `barcode_text` si ≤ 2048 | `js/main.js:31`, `:256-280` |
| No guarda Wi-Fi, contacto, WhatsApp ni lotes | `js/main.js:1-4`, `:256-275` |
| Nombre de archivo con red, contacto o número | `js/main.js:186-195`, `:340`, `:359`, `:371` |

## Formateador de JSON (`json_formatter`)

- `{qué hace}`: Ordena un JSON: lo formatea o lo minifica, ordena sus claves si lo pides y avisa de los errores.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `json_formatter_last` con `{mode, indent, sort_keys, text}` | `js/main.js:14`, `:183-198` |
| Texto solo si ≤ 200 KiB | `js/main.js:21`, `:185-191` |
| «Limpiar» | `index.html:47-49`, `js/main.js:453-459` |

## Calculadora de materiales (`materials_calculator`)

- `{qué hace}`: Calcula cuánto material comprar para obras pequeñas: muros, concreto, pañete y pintura, y pisos.
- `{lo que guarda}`: El tipo de obra que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Las cantidades son aproximadas y usan rendimientos habituales: confírmalas con el empaque de cada producto y compra un poco de más.

| Afirmación | Evidencia |
|---|---|
| Clave `materials_calculator_last` con `{job, fields}` | `js/main.js:19`, `:59-96`, `:1262-1274` |
| Aviso de cantidades aproximadas | `index.html:145-146` |

## Calculadora de medidas (`measurement_calculator`)

- `{qué hace}`: Convierte entre unidades de longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión.
- `{lo que guarda}`: Tu última conversión: la magnitud, el valor, el ingrediente y las unidades que elegiste.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los pesos de cocina son aproximados.

| Afirmación | Evidencia |
|---|---|
| Clave `measurement_calculator_last` con `{magnitude, value, ingredient, pairs}` | `js/main.js:16`, `:177-183` |
| Aviso de pesos de cocina | `index.html:106-107` |

## Generador de contraseñas (`password_generator`)

- `{qué hace}`: Genera contraseñas al azar con la longitud y los tipos de caracteres que elijas.
- `{lo que guarda}`: Solo las opciones que elegiste: la longitud, los tipos de caracteres y si se evitan los caracteres que se confunden. Nunca guarda ninguna contraseña.
- `{botón propio para borrar}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `password_generator_options` con `{length, uppercase, lowercase, numbers, symbols, avoid_confusing}` | `js/main.js:8`, `:171-189` |
| La contraseña no se guarda | `js/main.js:1-3`, `:65`, `:251` |

## Convertidor de PDF a Markdown (`pdf_to_md`)

- `{qué hace}`: Convierte un PDF con texto en un archivo Markdown (`.md`).
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. El PDF que eliges se lee en tu equipo y nunca se envía: ni al titular ni a ningún servicio.
- `{terceros}`, además de los comunes: jsDelivr también entrega la librería pdf.js, que tu navegador pide al convertir un PDF, junto con los archivos de apoyo que necesite ese PDF (tablas de caracteres, fuentes o decodificadores). Se piden archivos de la librería, nunca se envía tu PDF; el nombre de lo que se pide puede dejar ver un rasgo técnico del documento, como el alfabeto que usa.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Sin localStorage ni cookies | grep sin resultados en `js/` |
| PDF leído en local | `js/main.js:242-246`, `js/pdf_reader.js:442` |
| pdf.js pedido al convertir | `js/pdf_reader.js:87` |
| CSP sin formularios ni otros destinos | `index.html:7-8` |

## Cotizaciones y cuentas de cobro (`quotes_and_bills`)

- `{qué hace}`: Prepara cotizaciones y cuentas de cobro para un negocio pequeño o una persona independiente, y las entrega en PDF, impresas o por WhatsApp o correo.
- `{lo que guarda}`: Los datos de tu negocio (con el logo y los datos de pago que escribas), tus clientes (nombre, NIT o cédula, teléfono, correo y dirección), tus productos, tus cotizaciones y cuentas de cobro (cada una con los datos de su cliente) y los consecutivos.
- `{botón propio para borrar}`: También puedes borrar desde la página cada cliente, producto y documento. «Exportar» descarga todos tus datos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{lo propio, después del botón}`: Si guardas datos de tus clientes, tú decides sobre ellos: te corresponde tratarlos según la Ley 1581 de 2012.
- `{enlaces que salen}` (sección 4, al final): Los botones de WhatsApp y de correo solo actúan cuando los tocas. WhatsApp abre `wa.me` con el teléfono del cliente, si lo tiene, y un resumen del documento (nombre del cliente, tipo y número, nombre del negocio, total y, si la tiene, la fecha de validez o de vencimiento); el correo abre tu programa de correo dirigido al correo del cliente, si lo tiene, con el mismo resumen. Lo que pase desde ahí lo rigen WhatsApp o tu proveedor de correo.
- `{avisos propios}`: Esta web no es facturación electrónica, y los documentos que genera no son facturas electrónicas. Revisa los valores, el IVA y la retención antes de enviarlos.

| Afirmación | Evidencia |
|---|---|
| Clave `quotes_and_bills_data` con negocio, clientes, productos, documentos y consecutivos | `js/store.js:41-56`, `js/document_model.js:737-747` |
| Campos del cliente | `js/document_model.js:618-631` |
| Datos de pago y logo | `js/document_model.js:586`, `:608`; `js/view_business.js:145-207` |
| Borrado uno por uno; exportar e importar | `js/view_lists.js:77-86`, `js/view_business.js:212-289` |
| WhatsApp y correo al tocar, con el resumen | `js/view_editor.js:673-701`, `js/document_layout.js:436-475` |
| No es facturación electrónica | `index.html:566-571`, `js/document_layout.js:37` |

## Generador aleatorio (`random_generator`)

- `{qué hace}`: Saca números al azar, elige personas de una lista, la mezcla o la reparte en equipos, y tira dados y monedas.
- `{lo que guarda}`: Las opciones que elegiste, la lista que escribiste (si ocupa 50 KB o menos) y el historial de las últimas 50 tiradas, que puede incluir los nombres que salieron.
- `{botón propio para borrar}`: El botón «Borrar historial» borra el historial; la lista se borra vaciando su campo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `random_generator_last` con opciones, lista e historial | `js/main.js:18`, `:198-230` |
| Lista ≤ 50 KiB; historial de 50 | `js/main.js:24`, `:28`, `:211-213` |
| «Borrar historial» | `js/main.js:671-676` |

## Comparador de textos (`text_diff`)

- `{qué hace}`: Compara dos textos y muestra qué líneas y palabras cambiaron.
- `{lo que guarda}`: Las opciones que elegiste y los dos últimos textos, también los abiertos desde un archivo, si cada uno ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra los dos textos, también los guardados.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `text_diff_last` con `{view, only_changes, ignore_spaces, ignore_case, before, after}` | `js/main.js:7`, `:173-186` |
| Textos solo si ≤ 200 KiB | `js/main.js:17`, `:138-141` |
| Archivos leídos en local | `js/main.js:747-781` |
| «Limpiar» | `index.html:48-53`, `js/main.js:727-735` |

## Lista de tareas (`to_do_list`)

- `{qué hace}`: Es una lista de tareas personal, con fecha límite, prioridad y notas opcionales.
- `{lo que guarda}`: Tus tareas (título, nota, fecha límite, prioridad, si está hecha y sus fechas de creación y de cierre) y el filtro que elegiste.
- `{botón propio para borrar}`: También puedes borrar cada tarea desde la página, y el botón «Borrar hechas» borra todas las tareas hechas. «Exportar» descarga tus tareas en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `to_do_list_tasks` con `{id, title, note, due_date, priority, done, created_at, done_at}` | `js/main.js:20`, `:195-201` |
| Clave `to_do_list_view` con `{filter, more_open}` | `js/main.js:21`, `:215-225` |
| Borrar tarea y «Borrar hechas»; exportar e importar | `index.html:169-174`, `js/main.js:542-552`, `:604-624`, `:726-797` |

## Simulador de centro de distribución (`warehouse_dashboard`)

- `{qué hace}`: Simula en 3D un centro de distribución, con datos simulados.
- `{lo que guarda}`: La configuración de la simulación: los valores de los controles, la del patio, el catálogo de mercancía y su reparto, la velocidad y si el sonido está silenciado. No guarda datos personales.
- `{botón propio para borrar}`: El botón «Valores de fábrica» la borra.
- `{terceros}`, además de los comunes: **Google Fonts** (`fonts.googleapis.com` y `fonts.gstatic.com`): la tipografía Inter.
- `{avisos propios}`: Los datos de la simulación son simulados y no representan una operación real.

| Afirmación | Evidencia |
|---|---|
| Clave `warehouse_dashboard_settings` con `{params, yard, speed, muted, catalog, allocation}` | `js/settings.js:10`, `:39-45`; `js/main.js:109-123` |
| «Valores de fábrica» borra la clave | `index.html:185-188`, `js/settings.js:47-53` |
| Google Fonts | `index.html:9-12` |
| Datos simulados | `index.html` del portal, `:39` |
````
