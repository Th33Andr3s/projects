# Plan de trabajo — Generador aleatorio (`random_generator`)

Última actualización: 2026-12-22

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Este plan viene del `PLAN.md` original, migrado el 2026-12-04 (D-13). El contenido conserva su redacción; las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) y la lógica de azar en [03-arquitectura.md](./03-arquitectura.md).

---

## 1. Visión

Una página para dejar algo al azar de forma justa y rápida: sacar números en un rango, elegir a alguien de una lista, mezclar una lista o repartirla en equipos, y tirar dados o una moneda. Pensada para quien hace una rifa en la oficina, decide quién empieza un juego, arma los equipos de un partido, sortea un turno o necesita unos números al azar para una prueba, desde el computador o el celular, con un resultado grande que se pueda mostrar a los demás.

Funciona así:

1. **Elegir qué sortear** en una de tres pestañas: **Números**, **Lista** o **Dados y moneda**.
2. **Tocar el botón grande.** El resultado aparece en letras grandes, con una pequeña animación de "tirada", y se va guardando un historial de las últimas tiradas por si alguien pregunta "¿quién salió antes?".
3. **Copiar** el resultado o el historial.

**No usa servidor ni cuentas.** Nada sale del navegador. Lo único que se recuerda en el equipo son las opciones y la lista escrita, para no tener que pegarla otra vez.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. El criterio de cierre que se usó fue el checklist de CLAUDE.md 2.11 (sección 7 de este documento).

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla.

**Pestañas**
Tres botones con `role="tab"`: **Números**, **Lista**, **Dados y moneda**. Cada una muestra sus opciones y comparte el resultado y el historial de abajo.

**Opciones de cada pestaña**
- **Números:** campos Mínimo (1 por defecto) y Máximo (100), Cantidad (1); casillas Sin repetir (marcada) y Ordenar de menor a mayor (sin marcar). Botón grande **Sacar número** (o "Sacar números" si la cantidad es más de uno).
- **Lista:** cuadro de texto ("Escribe un nombre por línea"), debajo el contador "12 elementos". Campo Cuántos elegir (1) y casilla Quitar de la lista a quien salga. Tres botones: **Elegir**, **Mezclar** y **Repartir en equipos** (con un campo Equipos, 2 por defecto, al lado).
- **Dados y moneda:** campo Dados (1) y lista Caras (6); botón **Tirar dados**. Campo Monedas (1); botón **Lanzar moneda**.

**Resultado**
- Un recuadro grande con el resultado en letras grandes: un número, varios números separados, un nombre o varios, la lista mezclada numerada, los equipos en columnas, los dados con su suma ("4 + 6 = 10") o las monedas ("Cara, Sello, Cara").
- Debajo, el botón **Copiar** y una línea pequeña con qué se hizo ("Entre 1 y 100, sin repetir").
- Antes de la primera tirada el recuadro muestra un texto atenuado ("Aquí aparece el resultado").

**Historial**
- Un `<details>` plegado, "Historial (12)", con las tiradas de la sesión de la más reciente a la más vieja: hora, pestaña y resultado. Botones **Copiar historial** y **Borrar historial**.

**Comportamiento común**
- Lo que se recuerda va en `localStorage` con la clave `random_generator_last`, en `try/catch`: pestaña activa, todos los campos y casillas, el texto de la lista (si pesa 50 KB o menos) y el historial. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre pestañas, campos, casillas, botones de acción, Copiar, el historial y sus botones; en las pestañas, las flechas, Inicio y Fin cambian de pestaña; Enter en un campo dispara la acción principal de su pestaña. Foco siempre visible.
- Al tirar, el resultado se anuncia a lectores de pantalla una vez terminada la animación. Copiar dice "Copiado" dos segundos.
- Los avisos (rango vacío, lista vacía, más elegidos que elementos) salen debajo de las opciones en el color de atención y no borran el resultado anterior.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los números

- Los números del resultado salen tal cual, sin puntos de miles, para que se puedan copiar y usar (un "1.250" podría leerse como decimal). El contador de elementos y el del historial sí llevan punto de miles si pasan de 999.
- La hora del historial en formato de 24 horas, "14:05".
- Los campos numéricos son `type="number"` con `inputmode="numeric"`, para que el celular muestre el teclado de números.

### 3.3 Diseño visual y animación

- Fondo oscuro neutro con acento verde esmeralda (`#34d399`) para la pestaña activa y los botones principales. El color de atención para los avisos. Contraste de al menos 4,5 a 1 en textos (WCAG AA). El contorno de foco es ámbar, para no confundirse con el verde.
- Tarjeta de hasta 640 px de ancho; el resultado en una letra de hasta 3 rem que se reduce en celular (`clamp`). Los equipos en una rejilla de columnas que se parten en una sola en pantallas angostas.
- **Animación de tirada:** durante unas 600 ms el recuadro muestra valores cambiando (números al azar, nombres de la lista, caras del dado) y luego el resultado de verdad. Se hace con `requestAnimationFrame` y se omite entera con `prefers-reduced-motion`. El botón queda desactivado mientras dura, y el resultado solo se anuncia y se guarda en el historial al terminar.
- **Animación 3D (Three.js):** dados translúcidos (cubos con sus puntos dibujados en una textura) que flotan y giran despacio detrás de la tarjeta y hacen un leve destello con cada tirada. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.
- Favicon de la marca y pie de copyright según CLAUDE.md 2.16.

### 3.4 Queda fuera

- **No genera contraseñas:** para eso está `password_generator`, que ya lo hace bien y con indicador de fuerza.
- **No es una herramienta de estadística ni de simulación.** Da números enteros, elecciones y tiradas; no distribuciones, decimales con tantas cifras ni muestras de millones.
- **No guarda ganadores en ningún lado** más allá del historial de la sesión en pantalla. Si una rifa necesita constancia, se copia el historial y se pega donde corresponda.
- **No es un juego de azar con dinero.** Es una moneda y unos dados, no una ruleta ni un casino.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas (con el favicon y el pie de copyright), `index.html` estático con las tres pestañas, sus opciones, un resultado de ejemplo y el historial, `css/styles.css` responsive y README | Hecha |
| 2 | `js/random_tools.js`: fuente de azar por rechazo, números, mezcla, equipos, dados, monedas, lista y textos, con su prueba de valores conocidos y estadística. `js/main.js`: pestañas, pestaña Números en vivo con validación y avisos, resultado y Copiar | Hecha |
| 3 | Pestañas Lista (elegir, mezclar, equipos, quitar al elegido, contador) y Dados y moneda; historial con Copiar y Borrar | Hecha |
| 4 | Animación de tirada, valores recordados y animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12, prueba en celular y en GitHub Pages | Hecha |

Fechas de aprobación de cada fase: sin registro en el PLAN.md original.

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

## 5. Criterios de aceptación

Sin registro en el PLAN.md original de criterios por fase, salvo los valores de comprobación de la fase 2:

### Valores de comprobación (fase 2)

La fase 2 corre una prueba automática con una fuente fija (una lista de valores que se van devolviendo en orden) y otra estadística con la fuente real:
- Con una fuente que devuelve siempre 0: `random_integers(5, 9, 3, { unique: false })` → `[5, 5, 5]`; `roll_dice(2, 6)` → `[1, 1]`, suma 2; `flip_coins(3)` → `["Cara", "Cara", "Cara"]`; `shuffle(["a", "b", "c"])` → la permutación que sale de intercambiar cada posición con la 0: `["b", "c", "a"]`.
- Con la fuente real: 10.000 números entre 1 y 100 sin repetir en grupos de 100 → cada grupo es exactamente `1..100` ordenado; `random_integers(1, 1, 1)` → `[1]`; 1.000 sin repetir entre 1 y 1.000 → los mil, cada uno una vez.
- `parse_list("Ana\n\n Luis \nAna")` → `["Ana", "Luis", "Ana"]`; `parse_list("a, b; c")` → `["a", "b", "c"]`; `parse_list("a\nb, c")` → `["a", "b, c"]` (hay saltos de línea, así que la coma es parte del nombre).
- `split_into_teams` de 7 elementos en 3 equipos → tamaños `[3, 2, 2]`, y todos los elementos aparecen una sola vez; 2 elementos en 3 equipos → aviso.
- Validación: cantidad 10 sin repetir entre 1 y 5 → aviso "solo hay 5 números en el rango"; mínimo 20 y máximo 10 → se intercambian; `maximum − minimum + 1` igual a 2.000.000.001 funciona sin desbordar.
- Estadística (fuente real): 60.000 tiradas de un dado de 6 → cada cara sale entre 9.000 y 11.000 veces; 100.000 `random_below(3)` → cada valor entre 31.000 y 35.600; 20.000 mezclas de `["a", "b", "c"]` → cada una de las 6 permutaciones entre 2.900 y 3.800 veces. Se ejecuta con la fuente de Node (`crypto.getRandomValues` existe ahí también).
- `format_result` de dados `[4, 6]` → `"4 + 6 = 10"`; de un dado `[4]` → `"4"`; de equipos → `"Equipo 1: Ana, Luis\nEquipo 2: Sara"`.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Unos números salen más que otros (sesgo del módulo) | Fuente por rechazo sobre 32 bits y prueba estadística automática en la fase 2 |
| Pedir muchos números sin repetir en un rango justo (1.000 de 1.000) se queda dando vueltas | Si el rango tiene 2.000 valores o menos se mezcla el rango entero en vez de sacar y descartar (`MAX_SHUFFLED_RANGE` en `js/random_tools.js`) |
| Un rango enorme (mil millones) con Sin repetir y mezcla del rango entero agotaría la memoria | La mezcla del rango entero solo se usa cuando el rango tiene como mucho 2.000 valores; con rangos grandes la cantidad (máximo 1.000) siempre es pequeña respecto al rango y se saca y descarta |
| Alguien pega una lista con comas dentro de los nombres | Solo se parte por comas cuando no hay ningún salto de línea; con saltos, la coma es parte del nombre. El contador de elementos deja ver enseguida cuántos entendió la página |
| Se recarga la página en mitad de una rifa y se pierde quién salió | El historial se guarda en el equipo y vuelve al recargar; la lista también (con los elegidos ya quitados, si se marcó esa casilla) |
| La animación de tirada confunde a un lector de pantalla o marea | Se anuncia solo el resultado final; con movimiento reducido no hay animación |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

Corrección del 2026-12-04: hasta la migración, esta fila decía «si la cantidad pasa de la mitad del rango», que no coincidía con [03-arquitectura.md](./03-arquitectura.md), sección 1.2, ni con el código. Se ajustó al criterio real por decisión del titular.

## 7. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, servida desde el portal en una subcarpeta (`/random_generator/`), como quedará en GitHub Pages. Fecha del cierre: sin registro en el PLAN.md original.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple: `index.html`, `README.md`, `css/styles.css`, `js/main.js`, `js/animations.js` y `assets/icons/favicon.ico`. Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). Además de `main.js` y `animations.js` lleva `js/random_tools.js` (fuente de azar, números, lista, dados, monedas y textos), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px, en las tres pestañas, con 1 resultado, con 300 números, con equipos de nombres larguísimos (80 letras sin espacios), con 10 dados y con el historial abierto. En 1366×768 y 1920×950 la página cabe entera sin desplazarse con un número, dos dados o la pestaña vacía (ver la tabla de abajo) |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, pestaña activa, campos, casillas, botones de la pestaña, Copiar (si hay resultado) y el historial con sus botones; las flechas, Inicio y Fin cambian de pestaña; Enter en un campo dispara la acción principal de su pestaña. Todos los controles tienen contorno ámbar de 3 px y nombre accesible, sin ids repetidos ni referencias rotas; las pestañas usan `role="tablist"`, `tab` y `tabpanel`, el aviso de opciones usa `role="alert"`, y el resultado final, copiar y borrar el historial se anuncian con `role="status"` (durante la animación el texto que cambia va con `aria-hidden`) |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado, con datos guardados dañados (JSON roto, tipos equivocados, números en vez de texto: se descarta cada campo malo por separado) y con movimiento reducido |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/random_generator/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0 (con importmap). No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple por construcción en el fondo: mismo esquema de `animations.js` de las otras herramientas (quieto con movimiento reducido, bucle cancelado con la pestaña oculta, 30 cuadros por segundo como máximo, `pixelRatio` máximo 2). La animación de tirada se omite con movimiento reducido (comprobado simulando la preferencia: el resultado aparece al instante). En el navegador de pruebas la ventana está oculta, así que no se pudo mirar el dibujo de los dados ni la animación de tirada; solo se comprobó que la escena se crea, el lienzo toma el tamaño de la ventana y el contexto no se pierde |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `random_generator_last`, con lectura y escritura dentro de `try/catch`. La lista solo se guarda si pesa 50 KB o menos (una de 20.000 líneas no se guarda) y el historial se limita a 50 tiradas |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML` (todo el texto entra con `textContent`). `Math.random` solo aparece en los valores de adorno de la animación y está dicho en un comentario; el resultado sale siempre de `crypto`. Sin constantes, funciones ni ids sin uso. Los tres módulos pasan la revisión de sintaxis |
| Favicon y copyright (2.16) | Cumple: `assets/icons/favicon.ico` enlazado en el `<head>` (responde 200 servido desde la subcarpeta) y pie `© 2026 Andres Felipe Olaya - Dev Layer` al final de la tarjeta |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz (abre `./random_generator/`), fila nueva en la tabla 2.12 de CLAUDE.md y carpeta en el árbol de 2.4 |
| Una persona sin contexto lo entiende | Tres pestañas con nombres claros, cada una con un botón grande que dice qué hace ("Sacar número", "Elegir", "Tirar dados"), el resultado en letras grandes debajo, un texto atenuado antes de la primera tirada, los avisos en palabras ("Sin repetir, en ese rango solo hay 10 números…") y un texto arriba que explica que nada sale del navegador |

Nota de la migración: la fila «Estructura como en 2.5» describe el estado al cierre, cuando el proyecto tenía `PLAN.md`. Desde el 2026-12-04 su lugar lo ocupan `CONTEXTO.md` y `docs/` (D-13).

Nota (2026-12-06): la fila «comentarios en español» describe el cierre original. Desde la fase 4 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con la pestaña Números vacía, con un número, con el reparto de 4 personas en 2 equipos y con 2 dados.

| Pantalla | Números vacío | Un número | Equipos | Dos dados |
|---|---|---|---|---|
| 320×640 | 249 | 278 | 623 | 274 |
| 360×740 | 150 | 179 | 490 | 180 |
| 390×844 | 36 | 66 | 376 | 70 |
| 768×1024 | 0 | 0 | 107 | 0 |
| 1366×768 | 0 | 0 | 302 | 142 |
| 1920×950 | 0 | 0 | 181 | 4 |

Además:
- **Azar:** 56 comprobaciones automáticas, entre ellas las de la sección 5. Con la fuente real (`crypto`): 60.000 tiradas de un dado de 6 dan cada cara entre 9.000 y 11.000 veces; 100.000 sorteos entre 3 valores, entre 31.000 y 35.600; 20.000 mezclas de tres elementos dan las 6 permutaciones entre 2.900 y 3.800 veces cada una; 70.000 sorteos entre 7 valores (un límite que no divide a 2³²) quedan entre 9.400 y 10.600; 40.000 monedas, entre 19.000 y 21.000 caras; y con el límite máximo (2.000.000.001) la mitad inferior sale entre 19.000 y 21.000 de 40.000. El rechazo se probó con una fuente falsa: un valor del sobrante se descarta y se pide otro, y el último valor aceptado se acepta. En el navegador, 20 sacadas seguidas de 1 a 100 salieron repartidas (87, 78, 11, 47, 87, 86…).
- **Rangos:** 1 a 1.000 sin repetir en 1.000 números da el rango entero; 1.000 números sin repetir entre 1 y mil millones dan 1.000 distintos; el rango máximo de −1.000.000.000 a 1.000.000.000 funciona sin desbordar.
- **Velocidad:** 200 sorteos de 1.000 números sin repetir, 0,5 s en total; mezclar 100.000 elementos, 0,25 s; repartir 20.000 personas en 5 equipos, 0,3 s en el navegador; dibujar 1.000 números, menos de 0,2 s.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre las fichas, da 6,3). El foco, los bordes de los controles y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Nada de lo que se escribe sale del navegador. La lista de nombres, si la hay, queda solo en el equipo (si pesa 50 KB o menos).

### Pruebas que solo se pueden hacer a mano

1. En **uno o dos celulares** (uno con iPhone si es posible): usar las tres pestañas con el teclado del teléfono (que los campos de número muestren el teclado numérico y que el teclado no tape el botón), pegar una lista de nombres, elegir, mezclar y repartir en equipos, tirar dados y moneda, y tocar **Copiar** y pegar en otra aplicación. Mirar que la animación de tirada y el fondo se vean fluidos.
2. **Mirar el fondo y la animación a simple vista** en un monitor: dados verdes translúcidos que flotan detrás de la tarjeta, sin tapar el texto, con un destello en cada tirada, y la animación de tirada (valores que cambian unas décimas de segundo antes de quedarse quietos).
3. **Copiar de verdad:** comprobar que **Copiar** y **Copiar historial** dejan el texto en el portapapeles (en el navegador de pruebas el portapapeles no se pudo usar y entró el aviso "Copia a mano" y "No se pudo copiar").
4. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/random_generator/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https). Si se ve una versión vieja, recargar con Ctrl y F5.
5. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto y que las tiradas muestran el resultado al instante.
6. **Una rifa de verdad:** pegar una lista de participantes, marcar "Quitar de la lista a quien salga", elegir uno por uno, recargar la página a mitad y comprobar que la lista (sin los ya elegidos) y el historial siguen ahí.

Si estas pruebas a mano se hicieron y con qué resultado: sin registro en el PLAN.md original.

## 8. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-10 | Proyecto agregado al repositorio con su `PLAN.md` (commit `227b178`). Fases 1 a 5 hechas; sin registro en el PLAN.md original de la fecha de cada una |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-13) |
| 2026-12-04 | Fila 2 de riesgos ajustada al criterio real del código (2.000 valores o menos), por decisión del titular |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-15) |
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
| 2026-12-04 | Fase 4 del encargo 2: el titular aprueba añadir `CREDITS.md` al árbol de archivos de `docs/03-arquitectura.md` (punto 7.4 de Thiago), escrito tras la entrega de Damián («Apruebo») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto exacto de los documentos de cierre (A: pruebas y mapa de documentos en `CONTEXTO.md`; B: nota sobre los comentarios en el plan; C: H-cal-2 en el plan de `calendar`), escrito tal cual («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2: el titular aprueba el texto para E-006 (archivos de Violeta en el árbol de `tests/` de la arquitectura) y E-007 (fechas de «Última actualización», de la nota sobre los comentarios y de la fila de H-cal-2), y dejar E-008 como en la fase 3 («Aprobado») |
| 2026-12-06 | Fase 4 del encargo 2 cerrada por el titular («Aprobado»): 127 pruebas en verde en este proyecto con `python tests/run_tests.py` (484 en los cuatro de la fase), Deno sin diferencias ni advertencias, comentarios en inglés con las mismas líneas `//` vacías, paquete minificado idéntico tras formatear y traducir, pruebas independientes del día y de la zona horaria; la vuelta 1 registró las pruebas de Violeta (E-001 a E-003) y los documentos de cierre corrigieron E-004, E-006 y E-007. Informes de Violeta en `docs/pruebas/`. Pendientes del titular: Firefox y celular real, lector de pantalla, contraste y foco a 360 px, y las pruebas con la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | Arquitectura: la línea de lo que las pruebas no cubren sobre la zona horaria dice ahora en qué siete zonas pasan, según el informe del 2026-12-04 («Sí, autorízalo»). El titular encarga el control negativo de cada tope de 3.4, hecho después del cierre en copias («Opción 2»): todas las alteraciones del código hacen caer la suite; las 8 que mueven solo el `min` o el `max` del HTML de equipos, dados y monedas no hacen caer ninguna prueba (`docs/pruebas/2026-12-19-control-negativo-topes.md`, hallazgo C-1). Autoriza preparar el texto para la arquitectura, con lo del código en «Comprobado» y lo del HTML en «Sigue sin comprobar» («Sí, autorízalo»), y lo aprueba («Aprobado») |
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
