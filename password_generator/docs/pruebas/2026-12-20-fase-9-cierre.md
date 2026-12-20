# Cierre de la fase 9 — Valores de estilo en `:root` (`password_generator`)

Fecha: 2026-12-20. Autora: Antonella. Informe de punto de control (plantilla 20.6 de `GUIA_PROYECTOS.md`). Al final, en el anexo, va el texto íntegro de la propuesta técnica aprobada, que hasta hoy solo estaba fuera del repositorio (decisión del titular: «Anexo del informe de cierre»).

## Punto de control — Fase 9, valores de estilo en `:root` (2026-12-20)

**Hecho:**
- El plan de la fase 9 (commit `8b24aa3`) y su registro, con el criterio 2 ajustado a la decisión del titular sobre las capturas (`fb11994`).
- La arquitectura de la fase, escrita antes de implementar (`7167ef7`, con el texto de Thiago).
- La implementación de Damián: el comentario de `show_copy_result` (`b7ae8df`); el color de las partículas leído de `--color_accent` (`b52fd79`); el caso del recorte de espacios en `animations.test.js` (`7f6d86f`); los valores de estilo en propiedades de `:root` y `tests/styles.test.js` (`738f5e0`); y su informe, `docs/pruebas/2026-12-20-fase-9-damian.md` (`d91f3de`).
- Las pruebas de Violeta, `tests/violeta_phase9.test.js`, y su informe, `docs/pruebas/2026-12-20-fase-9-violeta.md` (`c5eee09`).
- Vuelta 1 (E-012 y O-1): `tests/styles.test.js` vigila todas las propiedades que llevan color, las medidas escritas con palabra y que `index.html` no tenga estilos propios (`dec7202`); informes de Damián (`df42510`, `0c99479`) y de Violeta (`5239fd7`).
- Vuelta 2 (E-013): la regla de medidas con palabra no distingue mayúsculas (`5b71337`); informes de Damián (`9c09890`) y de Violeta (`f088e0c`).
- La arquitectura al día con las pruebas de la fase (criterio 6): 17 cambios de Thiago (`974e602`).
- El punto 16 de las pruebas a mano en `CONTEXTO.md` (`d0e406a`).
- La receta BotDeComparaciónDeCapturas 1.0, en `agents-work` (`c328644`).
- La consulta de avisos de seguridad de CLAUDE.md 2.3, antes de este cierre: ningún aviso afecta a las cinco versiones fijadas (informe de Violeta, `docs/pruebas/2026-12-20-consulta-avisos-cierre-fase-9.md`, commit `34b8398`).

**Comprobado** (informes de Damián y de Violeta, en Chrome 159 de escritorio):

| Criterio de la fase 9 | Resultado | Evidencia |
|---|---|---|
| 1. Fuera de `:root`, `css/styles.css` no escribe a mano colores, tamaños, espaciados, radios, sombras ni duraciones | Cumple | Violeta, primer informe: búsqueda propia y comparación de estilos. Los huecos de la prueba que lo vigila (E-012 y E-013) quedaron corregidos en las vueltas 1 y 2 |
| 2. La página se ve exactamente igual | Cumple, con una salvedad | Violeta, primer informe: 65 de 67 capturas idénticas; las otras 2 difieren en 1 píxel del botón del deslizador, la misma variación que dan dos corridas de la página de antes. Estilos calculados: 334 instantáneas, sin diferencias salvo una transición cogida a medias. 339 de 339 valores iguales en 3 tamaños |
| 3. El color de las partículas se define una sola vez | Cumple | Violeta, primer informe: `--color_accent` es la única fuente y el JavaScript lo lee; con el acento en rojo, las partículas salen rojas. `#2dd4bf` sigue en `--color_strength_very_strong` («Dejarlos») y en un comentario, que no cuenta (decisión del titular, «Opción 1») |
| 4. El comentario de `show_copy_result` dice que el aviso lo quita una copia que sale bien | Cumple | Violeta, primer informe: el texto es el de la propuesta, y su prueba nueva lo vigila |
| 5. Una prueba vigila el criterio 1, con control negativo; suite y Deno limpios | Cumple | Violeta, vuelta 2: `PASS 138/138`, código 0; Deno sin diferencias ni advertencias. Control negativo: Violeta, primer informe, 55 alteraciones, 50 cayeron, 4 no (E-012) y 1 es el límite ya escrito en 1.13; vuelta 1, 18 alteraciones, 17 cayeron y 1 no (E-013); vuelta 2, 10 aplicadas y 10 cayeron |
| 6. La arquitectura describe el resultado, y las frases escritas antes de implementar quedan al día con el informe de Violeta | Cumple con este cierre | Los 17 cambios de Thiago (`974e602`), que cubren las listas de Violeta y de Damián y las decisiones del titular |

**No verificado:**
- Otros navegadores y celulares: solo Chrome 159 de escritorio. Es tu prueba a mano 16 («Añádela como punto 16»).
- El fondo 3D en movimiento, fotograma a fotograma. No se hace («No hacerla, déjala escrita en el cierre»). Por qué: la fase solo cambió de dónde sale el color de las partículas, no cómo se anima el fondo. Con movimiento reducido, un cuadro antes y después de la fase sale idéntico byte a byte; con el acento en rojo, las partículas salen rojas; y las pruebas de `animations.test.js` y de `violeta_phase9.test.js` vigilan que el color se lea de `--color_accent`.
- Un equipo sin WebGL de verdad: se apagó con una opción del navegador.
- Un lector de pantalla real.
- La prueba estadística del azar: la generación no cambió, solo un comentario.
- Los estilos que el JavaScript escribe en un elemento (`element.style`): ninguna prueba los lee.
- Que la lista cerrada de propiedades sin color de `styles.test.js` cubra propiedades futuras: una propiedad nueva con una palabra hace caer la prueba hasta que se añade a la lista a sabiendas.
- El detalle está en la sección 1.13 de `docs/03-arquitectura.md`.

**Hallazgos:**
- **E-012 (bajo):** la prueba de estilos dejaba pasar un color escrito a mano en propiedades fuera de su lista y las medidas escritas con palabra. Corregido en la vuelta 1 («Opción 1»).
- **E-013 (bajo):** la regla de medidas con palabra distinguía mayúsculas. Corregido en la vuelta 2 («Sí, apruébala y lanza a Damián»).
- **La consulta de avisos de CLAUDE.md 2.3 no se hizo al cerrar las fases 7 (`6a32b19`) y 8 (`a706956`)**, posteriores a la regla (`c9eb864`). Error de Antonella, que lo vio al preparar este cierre. Se hizo antes de este cierre («Sí, lanza a Violeta con la consulta de avisos»): ningún aviso afecta a las versiones fijadas. Como las versiones no cambiaron, el resultado vale, en lectura de hoy, para los cierres de las fases 7 y 8; no comprueba qué avisos había en esas fechas.

**Observaciones de Violeta, sin error:**
- **O-1:** `styles.test.js` no leía `index.html`. Se corrigió en la vuelta 1 («Súmalo a la vuelta 1»).
- **O-2:** `#2dd4bf` está en tres sitios, por lo decidido.
- **O-3:** la prueba exige `#rrggbb` en el acento; otro formato la haría fallar aunque funcione (arquitectura, 4.7).
- **O-4:** sin hoja de estilos, la página ya no arma el fondo, por la decisión «Opción 1».
- **O-5:** las capturas tienen un ruido de 1 o 2 píxeles en el botón del deslizador en este Chrome.

**Suposiciones (puedes cambiarlas):**
- Damián añadió un cuarto caso de prueba del color de las partículas, el del recorte de espacios. Se queda («Opción 1»).
- Damián escribió las excepciones con su selector o propiedad, más estricto que la propuesta.
- En la vuelta 1, Damián cerró la regla de colores con una lista de propiedades que no llevan color; `thin` y `thick` cuentan como medidas, y un `style` en un `<svg>` de `index.html` también cuenta.
- Thiago, en el texto de la arquitectura: «113 pares»; sin cifra para la lista de propiedades sin color; «77 propiedades» y «138 de 138» en un bloque con fecha; lo comprobado por Violeta sobre la arquitectura, rotulado «leído, no ejecutado»; la remisión a la sección 3 de `CONTEXTO.md` sin número de punto; y lo que sustituyen las pruebas nuevas, en 1.6. Aprobadas con su texto («Sí, apruébalos»).

**Decisiones que conviene que confirmes:** ninguna nueva. Las de la fase están en el registro de cambios del plan.

**Pendiente de tu parte:**
- Tus pruebas a mano, entre ellas la nueva 16 (sección 3 de `CONTEXTO.md`).
- El encargo de pruebas permanentes (la sección 4 de la arquitectura y la consola sin WebGL), y luego los textos legales de todo el repositorio.
- Las lecciones de los informes de la fase, que te planteo aparte.

**Commits locales creados:** `8b24aa3`, `1a33de1`, `fb11994`, `7167ef7`, `09d628b`, `b7ae8df`, `b52fd79`, `7f6d86f`, `738f5e0`, `d91f3de`, `1e6bb75`, `c5eee09`, `3a0a25a`, `7704b61`, `a9acba9`, `dec7202`, `df42510`, `0c99479`, `8cd61ba`, `ea5baba`, `5239fd7`, `3290cba`, `d65cc20`, `5b71337`, `9c09890`, `28f384e`, `f088e0c`, `990f27a`, `aad7c23`, `d0e406a`, `974e602`, `07cd1e3` y `34b8398` en `projects`, y `572fd66`, `3f3f141`, `30833ff`, `c982c14`, `d75561a`, `c328644`, `3c49d10`, `da882b1`, `ec91eda` y `5914155` en `agents-work`, más los de este cierre — sin push.

**Siguiente paso propuesto:** cerrar la fase 9 con este informe (espero tu aprobación).

## Anexo: propuesta técnica aprobada (texto íntegro)

Aprobada por el titular el 2026-12-20 («Sí, apruébala»), con sus respuestas a las seis dudas de la sección 6: en las capturas del criterio 2, el azar fijo y el fondo apagado («Azar fijo y fondo apagado»); la escala de espaciados por múltiplo de 2 px («Por múltiplo de 2 px»); capas, pesos, interlineado y escala al pulsar también en `:root` («También a :root»); los colores repetidos de `:root` se dejan («Dejarlos»); sin hoja de estilos no hay fondo 3D («Opción 1»); y el texto de la arquitectura antes de implementar («Opción 1»). Los archivos de prototipo que cita están fuera del repositorio y no se guardaron. Los encabezados bajan dos niveles para quedar dentro de este anexo; el texto no cambia.

### Informe de Thiago — Propuesta técnica y de diseño de la fase 9 (`password_generator`)

#### 1. Estado

**Completo.** La propuesta está lista para presentarla al titular. No escribí nada en el repositorio (`git status` sigue limpio).

Puerta de entrada comprobada: el plan de la fase 9 está aprobado y registrado en `docs/01-plan-de-trabajo.md`, sección 7, fila del 2026-12-20 («Sí, tráelo» y «Sí, apruébalo»), y H-4 en la fila de la fase 7 («Sí, autorízalo después del aviso de copia»).

Hay seis dudas con opciones (sección 6). Ninguna bloquea la propuesta, pero las dudas 1, 2 y 6 cambian su texto final.

#### 2. Propuesta

##### 2.1 Qué se propone, en corto

1. `css/styles.css`: 54 propiedades nuevas en `:root` y 1 renombrada (`--radius` pasa a `--radius_extra_large`). `:root` queda con 77 propiedades (hoy 23).
2. 100 de las 200 declaraciones de las reglas pasan a usar `var(...)`. Ningún valor cambia.
3. `js/animations.js` deja de escribir `0x2dd4bf` y lee `--color_accent` de la página.
4. Comentario de `show_copy_result` corregido.
5. Una prueba nueva, `tests/styles.test.js`, vigila los criterios 1 y 3.

**Viabilidad (C.5): VIABLE.** Coste 0: sin dependencias, sin servicios, sin instalaciones. Esfuerzo estimado, no medido: una vuelta de la cadena, parecida a la fase 8 o menor. Lo más largo es el criterio 2 (30 pares de capturas).

**Lo que hay que saber antes de aprobar (A.3, principio 11):** la persona que usa la página no gana nada. Es cumplimiento de la guía (D.2, regla 1). El archivo crece de 453 a 525 líneas, y para saber cuánto mide algo habrá que mirar `:root`. A cambio, un valor se cambia en un solo sitio y una prueba impide que vuelvan los valores sueltos.

##### 2.2 Decisión 1: cómo se nombran y se ordenan las propiedades

| Criterio | A. Una por uso | B. Solo escalas | C. Mixta |
|---|---|---|---|
| Qué es | `--card_padding`, `--button_gap`… | Todo en escalas numeradas | Escalas para lo que se repite, nombre de función para lo único |
| Ajuste al objetivo | Cumple | Cumple | Cumple |
| Complejidad | Unas 100 propiedades | Unas 45 | 77 en total |
| Rendimiento | Igual | Igual | Igual |
| Coste | 0 | 0 | 0 |
| Mantenimiento | Malo: casi una por declaración, no hay escala | Regular: `--size_7` no dice qué es | Bueno: se lee qué es cada medida |
| Escalabilidad | Crece con cada regla | Crece poco | Crece poco |
| Seguridad | No aplica | No aplica | No aplica |
| Curva de aprendizaje | Baja | Media | Baja |
| Compatibilidad | Total | Total | Total |
| Ecosistema y licencia | CSS estándar | CSS estándar | CSS estándar |
| Margen de crecimiento | Poco | Bueno | Bueno |

**Recomendación: C.**
**Motivo:** el plan pide «nombres y escala». Los espaciados de hoy ya forman una escala exacta: 4, 6, 8… 24 px, de 2 en 2, 11 pasos. Las medidas únicas (ancho de la tarjeta, casilla) se entienden mejor por su función.
**Consecuencias negativas:** dos formas de nombrar en el mismo archivo. La escala de espaciado tiene 11 pasos, más de lo habitual, porque no se puede cambiar el aspecto: los pasos 14, 18 y 22 px existen hoy.
**Versión verificada:** no aplica, no hay librería.

Grupos de la opción C:

| Grupo | Propiedades | Nombre |
|---|---|---|
| Espaciado | 11 | `--space_2` (4 px) a `--space_12` (24 px): N veces 2 px |
| Radios | 5 | `--radius_extra_small` (4) a `--radius_extra_large` (16) |
| Tamaño de letra | 7 | Por función: `title`, `password`, `input`, `label`, `status`, `note`, `legal` |
| Interlineado, peso, espaciado de letra | 7 | `--line_height_*`, `--font_weight_*`, `--letter_spacing_password` |
| Bordes y foco | 5 | `--border_width_*`, `--focus_outline_*` |
| Medidas fijas | 9 | `--size_*`, `--offset_skip_link_hidden` |
| Sombra, aviso, degradado | 4 | `--shadow_card`, `--color_notice_background`, `--background_glow_*` |
| Movimiento | 4 | `--duration_*`, `--scale_pressed` |
| Capas | 3 | `--layer_scene`, `--layer_page`, `--layer_skip_link` |

**Texto literal del bloque `:root` propuesto** (lo de arriba hasta `--font_code` es lo de hoy, salvo las tres líneas marcadas):

```css
:root {
  --color_background: #0f1720;
  --color_background_glow: #14303a;
  --color_card: #17212c;
  --color_card_edge: #263443;
  /* Border of the controls (fields and buttons): lighter than the card's so they stand out well */
  --color_control_edge: #6a8094;
  --color_field: #0f1720;
  --color_text: #e8eef4;
  --color_text_muted: #9fb0c0;
  /* Also the color of the 3D particles: js/animations.js reads it from here */   (nueva)
  --color_accent: #2dd4bf;
  --color_accent_strong: #5eead4;
  --color_on_accent: #04201c;
  --color_focus: #ffb020;
  --color_digit: #7dd3fc;
  --color_symbol: #fbbf77;
  --color_notice: #fbbf77;
  /* --color_notice at 10 % */                                                     (nueva)
  --color_notice_background: rgba(251, 191, 119, 0.1);                             (nueva)
  --color_strength_empty: #2b3a4a;
  --color_strength_weak: #f87171;
  --color_strength_fair: #fbbf24;
  --color_strength_strong: #4ade80;
  --color_strength_very_strong: #2dd4bf;
  --font_ui: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font_code: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace;

  /* Font sizes by role, line heights and weights */
  --font_size_title: clamp(1.15rem, 5.2vw, 1.7rem);
  --font_size_password: clamp(1.15rem, 5.4vw, 1.5rem);
  --font_size_input: 1rem;
  --font_size_label: 0.95rem;
  --font_size_status: 0.9rem;
  --font_size_note: 0.85rem;
  --font_size_legal: 0.8rem;
  --line_height_text: 1.5;
  --line_height_title: 1.25;
  --line_height_legal: 1.4;
  --font_weight_regular: 400;
  --font_weight_semibold: 600;
  --font_weight_bold: 700;
  --letter_spacing_password: 0.04em;

  /* Spacing scale: --space_N is N times 2 px */
  --space_2: 4px;
  --space_3: 6px;
  --space_4: 8px;
  --space_5: 10px;
  --space_6: 12px;
  --space_7: 14px;
  --space_8: 16px;
  --space_9: 18px;
  --space_10: 20px;
  --space_11: 22px;
  --space_12: 24px;

  /* Corner radii */
  --radius_extra_small: 4px;
  --radius_small: 8px;
  --radius_medium: 10px;
  --radius_large: 12px;
  --radius_extra_large: 16px;

  /* Borders and focus outline */
  --border_width_thin: 1px;
  --border_width_control: 1.5px;
  --border_width_notice: 4px;
  --focus_outline_width: 3px;
  --focus_outline_offset: 2px;

  /* Fixed measures */
  --size_card_max_width: 480px;
  --size_touch_target: 48px;
  --size_touch_target_minimum: 44px;
  --size_button_basis: 130px;
  --size_length_input_width: 84px;
  --size_checkbox: 22px;
  --size_strength_segment_height: 8px;
  --size_password_min_height: 3.2em;
  --offset_skip_link_hidden: -100px;

  /* Shadow and background glow */
  --shadow_card: 0 20px 50px rgba(0, 0, 0, 0.35);
  --background_glow_position: 20% 10%;
  --background_glow_reach: 45%;

  /* Motion */
  --duration_press: 0.1s;
  --duration_hover: 0.2s;
  --duration_strength: 0.25s;
  --scale_pressed: 0.98;

  /* Stacking order */
  --layer_scene: 0;
  --layer_page: 1;
  --layer_skip_link: 20;
}
```

Las reglas cambian de forma mecánica: cada valor suelto por su `var(...)`. Ejemplo: `padding: 24px 20px 20px;` pasa a `padding: var(--space_12) var(--space_10) var(--space_10);`. Los comentarios de las reglas se conservan. El archivo completo del prototipo está en la ruta de la sección 9.

**Excepciones que quedan escritas a mano fuera de `:root`** (criterio 1; se aprueban con esta propuesta):

| Excepción | Dónde | Por qué |
|---|---|---|
| `0` sin unidad | Reinicio de márgenes, `inset`, `border: 0` | No es una medida de diseño |
| `100%`, `100vh`, `100dvh` | Lienzo, tarjeta, `body`, `.page`, deslizador | «Todo el contenedor» o «toda la ventana» |
| `repeat(4, 1fr)` | `.strength_bar` | Son los cuatro segmentos del HTML |
| Los dos factores de `flex` (`1 1`, `0 0`) | `.button`, `.option input` | Reparto, no medida; la base sí va en propiedad |
| `1px`, `1px` e `inset(50%)` | `.visually_hidden` | Técnica estándar para ocultar sin quitar del lector de pantalla |
| `(max-height: 880px)` | La consulta de medios | CSS no admite `var()` en una consulta de medios |
| Números dentro de selectores | `nth-child(-n + 2)`, `data-level="1"` | No son valores |
| Palabras clave | `transparent`, `solid`, `dashed`, `ease`, `inherit`, `none`… | No son valores sueltos |

`--strength_color` se sigue definiendo en `.strength`, fuera de `:root`: su valor es solo un `var(...)`, y cambia con el nivel.

##### 2.3 Decisión 2: de dónde sale el color de las partículas

| Criterio | A. El JS lee `--color_accent` | B. El JS es la fuente y lo escribe en el CSS | C. Dos copias y una prueba que las compara |
|---|---|---|---|
| Ajuste al objetivo | Cumple el criterio 3 | Lo cumple | No: sigue definido dos veces |
| Complejidad | Unas 10 líneas | Más: el CSS depende del JS | Mínima |
| Rendimiento | Una lectura de estilo al crear la escena (sin medir) | Parecido | Ninguno |
| Coste | 0 | 0 | 0 |
| Mantenimiento | Un solo sitio | Un solo sitio, pero raro | Dos sitios |
| Escalabilidad | No aplica | No aplica | No aplica |
| Seguridad | Sin efecto | Sin efecto | Sin efecto |
| Curva de aprendizaje | Baja | Media | Baja |
| Compatibilidad | Total | Sin JS, la página pierde el acento | Total |
| Ecosistema y licencia | API estándar | API estándar | — |
| Margen de crecimiento | Otros colores podrían leerse igual | Malo | Ninguno |

**Recomendación: A.**
**Motivo:** el plan dice «una sola fuente, la misma que `--color_accent`». El CSS manda sobre el aspecto, y la página sigue viéndose bien aunque el JS falle.
**Consecuencias negativas:**
- `js/animations.js` pasa a depender de la hoja de estilos.
- `--color_accent` debe seguir escrito como `#rrggbb` (o `rgb()`, `hsl()` o un nombre): Three.js no entiende otros formatos y escribiría un aviso en la consola. La prueba nueva exige `#rrggbb`.
- Si la hoja de estilos no carga, no hay fondo 3D (hoy sí lo habría, sobre una página sin estilos). Ver la duda 5.

**Texto literal del cambio en `js/animations.js`:**

```js
// The particles take the accent color of the page. It is defined once, in
// css/styles.css, and read from there (GUIA_PROYECTOS.md C.3).
const PARTICLE_COLOR_PROPERTY = "--color_accent";
```
(reemplaza a `const PARTICLE_COLOR = 0x2dd4bf;`)

```js
    const THREE = await load_library();
    const particle_color = read_particle_color();
    if (!particle_color) return;
    scene_state = build_scene(THREE, canvas, particle_color);
```

```js
// The accent color as the style sheet writes it (for example "#2dd4bf"). It is
// empty if the style sheet did not load: then there is no background.
function read_particle_color() {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(PARTICLE_COLOR_PROPERTY)
    .trim();
}
```

Y en `build_scene(THREE, canvas, particle_color)`: `new THREE.Color(particle_color)` y `color: particle_color`.

El color se lee **después** de cargar la librería, a propósito: la página de pruebas no tiene `--color_accent`, y leerlo antes rompería la prueba «con el detector en verdadero, la carga se llama una vez» de `animations.test.js`.

Quedan en el JS, fuera de alcance: el blanco del destello (`0xffffff`), el color de borrado (`0x000000`) y el degradado blanco del punto. No son el color de las partículas.

##### 2.4 Comentario de `show_copy_result` (texto literal)

Hoy:
```js
  // A failure stays until the next action (generate, change an option or copy
  // again): two seconds are not enough to read what to do and then do it.
```
Propuesto:
```js
  // A failure stays until an action clears it: generating, changing an option
  // or a copy that succeeds. Another failed copy leaves it in place. Two
  // seconds are not enough to read what to do and then do it.
```

##### 2.5 Decisiones menores (una línea cada una)

- **Fondo del aviso:** se escribe `rgba(251, 191, 119, 0.1)` en `:root`, junto a `--color_notice`. Descarté `color-mix()`, que lo derivaría solo, porque podría cambiar un píxel por redondeo y el criterio 2 exige cero.
- **`--radius` se renombra** a `--radius_extra_large`, para que los cinco radios se llamen igual. Ninguna prueba lo lee.
- **Unidades `em` dentro de propiedades** (`3.2em`, `0.04em`): se resuelven donde se usan, así que miden lo mismo.
- **Nombre de la prueba:** `tests/styles.test.js`, registrada en `TEST_FILES`. Quien implementa debe seguir este nombre.

##### 2.6 La prueba nueva (criterios 1, 3 y 5)

`tests/styles.test.js` lee `../css/styles.css` y `../js/animations.js` como texto, sin conexión:

1. **Ningún valor suelto fuera de `:root`.** Quita los comentarios y los `var(--…)`. En los valores de las declaraciones no puede quedar ningún color hexadecimal, ninguna función de color (`rgb(`, `rgba(`, `hsl(`, `color-mix(`…) ni ningún dígito, salvo las excepciones de 2.2, escritas en la prueba.
2. **Colores con nombre.** En las propiedades que llevan color (`color`, `background`, `border…`, `outline`, `box-shadow`, `accent-color`), toda palabra que no sea un `var()` debe estar en una lista corta escrita en la prueba (`solid`, `dashed`, `transparent`, `none`, `circle`, `at`, `radial-gradient`, `inherit`). Así `red` no pasa.
3. **Propiedades sanas.** Todo `var(--x)` usado está definido; ninguna se define dos veces; ninguna se refiere a sí misma (lección del 2026-12-02: queda sin valor y sin aviso); ninguna queda sin usar.
4. **La propia regla.** Un caso le da valores que debe marcar y valores que debe dejar pasar.
5. **Partículas.** `js/animations.js` no contiene `2dd4bf` y sí lee `--color_accent`; y `--color_accent` está escrito como `#rrggbb`.
6. **Recomendada, en `animations.test.js`:** un caso con una librería falsa que anota el color recibido. Pone `--color_accent` a un valor conocido en la página de pruebas, llama a `start_scene` y comprueba que el material recibe ese valor. Con `matchMedia` sustituido a «movimiento reducido», para no dejar un bucle corriendo. Es la única prueba que cae si el JS vuelve a llevar su propio color con otro nombre.

**Control negativo**, un defecto cada vez, en copias: devolver a una regla un hexadecimal, un `rgba`, un color con nombre, un `px`, un `rem`, una duración y un radio; usar una propiedad sin definir; una que se refiere a sí misma; una duplicada; una sin usar; y devolver `0x2dd4bf` al JS. Cada uno debe dar código 1.

**Lo que esta prueba no ve:** que el valor de una propiedad sea el correcto (lo ve el criterio 2), y el propio archivo fuera de `TEST_FILES`.

##### 2.7 Cómo se cumple el criterio 2 (capturas idénticas)

Tal como está escrito, **no se puede cumplir sin fijar dos cosas**: la contraseña es al azar y las partículas se colocan con `Math.random`. Dos capturas de la misma página nunca salen iguales. Propongo (duda 6):

- Azar fijo: `crypto.getRandomValues` sustituido antes de cargar, por el puerto de depuración (`Page.addScriptToEvaluateOnNewDocument`), sin tocar el producto.
- Fondo 3D apagado en las capturas (`--disable-3d-apis`), igual antes y después.
- Mismo método antes y después, medir antes de capturar y ancho fijado sin `mobile: true` (lecciones del 2026-12-19 y 2026-12-20).
- El color de las partículas se comprueba aparte: en una copia con `--color_accent` en rojo, las partículas salen rojas.

Comprobación adicional que recomiendo, porque las capturas no ven los estados con el puntero encima, con el foco, al pulsar ni los niveles de fortaleza: resolver los `var()` de las dos hojas y compararlas declaración por declaración. Ya lo hice sobre el prototipo (sección 3).

##### 2.8 Orden de commits sugerido

1. Comentario de `main.js` (el paquete minificado debe salir idéntico, arquitectura 1.10).
2. `css/styles.css` y `tests/styles.test.js`.
3. `js/animations.js` y su prueba.
4. Documentos.

##### 2.9 Catálogo de bots de producto

Ninguno. La fase no añade ninguna función, y el catálogo no añade alcance (regla 5 de «Cómo elegir»).

##### 2.10 Sitios de la arquitectura que quedarán viejos

Para el encargo del documento: el árbol de 1.1; 1.4; 1.8; 1.13; la entrada de la sección 4; la fila de `css/styles.css` en 4.1; en 4.7, «Aspecto» («escrito aparte, en el JavaScript») y la fila «La página funciona sin el 3D»; en 4.9, la nota de `--color_notice`, la frase «hay dos colores escritos en su regla», las tablas de tipografía y de tamaños, «Radios», «Transiciones» y «Espaciado: no hay escala con nombre»; y 4.10.

#### 3. Verificado

Todo el 2026-12-20, en copias dentro de la carpeta temporal, con Chrome 159.0.8154.108 sin ventana, Python 3.14.7 y Deno 2.9.8 (herramientas que el proyecto ya usa).

| Qué | Resultado |
|---|---|
| Hoja del prototipo contra la de hoy, con los `var()` resueltos | 200 declaraciones en cada una, 0 diferencias |
| Declaraciones que cambian de texto | 100 de 200 |
| La regla del criterio 1 sobre la hoja de hoy | Marca 98 declaraciones |
| La misma regla sobre el prototipo | Marca 0 |
| Propiedades sin definir, sin usar o que se refieren a sí mismas | 0 en el prototipo |
| Suite sobre el prototipo completo (CSS y JS) | `PASS 115/115`, código 0 |
| `deno fmt` y `deno lint` sobre el prototipo | Sin diferencias ni avisos |
| Estilos calculados y cajas de todos los elementos, hoy contra prototipo | 30 casos (5 tamaños × texto al 100 % y 200 % × 3 estados), 3.112.590 valores, 0 diferencias |
| Control de esa comparación (un radio de 8 a 9 px) | Da `FAIL`: la comparación sí ve un cambio |
| La escena 3D se crea en el prototipo | Sí: el lienzo queda en 900 × 700, igual que hoy |
| Cómo se lee `--color_accent` en Chrome | `#2dd4bf`, sin espacios |

**Lo que dice la suite en verde:** que nada se rompe, y también que hoy **ninguna prueba vigila** los criterios 1 y 3. Por eso hace falta la prueba nueva.

**Three.js 0.170.0, `src/math/Color.js`** (leído el 2026-12-20 en `raw.githubusercontent.com/mrdoob/three.js/r170/src/math/Color.js`, con la herramienta de lectura web, que resume): un texto `#rrggbb` llega a `setHex` con el mismo espacio de color que un número, así que `"#2dd4bf"` da el mismo color que `0x2dd4bf`. Un texto vacío no cambia nada y no avisa; un formato desconocido escribe un aviso en la consola.

Versiones y licencias: no hay ninguna nueva. La propuesta no añade dependencias.

#### 4. No verificado

- **Las capturas píxel a píxel** del criterio 2. Mi comparación es de estilos calculados, no de píxeles, y usa `iframe` con el tamaño de letra de la raíz, como `page_driver.js`. Es indicativa.
- **El color de las partículas en pantalla.** Solo comprobé que la escena se crea y qué texto se lee. Que el color sea idéntico se apoya en la lectura del código de Three.js.
- **Que la hoja de estilos esté siempre aplicada cuando arranca el módulo.** En Chrome 159 lo estaba. Que sea así en todos los navegadores es lo que dice el estándar; no lo probé.
- **Otros navegadores y celulares.** Solo Chrome de escritorio.
- **Las pruebas nuevas.** No existen todavía: la regla la ejecuté en un script de Python temporal, no en JavaScript.
- **El coste de leer el estilo al crear la escena.** Sin medir; es una sola lectura.
- **Los estados con el puntero encima, con el foco y al pulsar**, en el navegador. Los cubre solo la comparación de declaraciones.
- Del catálogo leí «Cómo elegir» y las secciones 10 y 15; de las 22 y 24, solo los títulos.

#### 5. Suposiciones (el titular puede cambiarlas)

1. El color se lee después de cargar Three.js, para no cambiar las pruebas de la fase 8.
2. Sin hoja de estilos no hay fondo 3D (duda 5).
3. `--radius` se renombra.
4. Los comentarios de las reglas se quedan donde están; en `:root` solo hay un comentario por grupo.
5. `z-index` 0 del lienzo también pasa a propiedad, aunque `0` es una excepción, para que las tres capas se lean juntas.
6. Dejé el prototipo en la carpeta temporal como evidencia, sin limpiarlo.

#### 6. Dudas para Antonella

1. **Nombre de la escala de espaciado.** Opción 1 (recomendada): por múltiplo de 2 px, `--space_8` es 16 px. Opción 2: por su valor, `--space_16` es 16 px; se lee más fácil, pero el nombre miente si el valor cambia. Opción 3: por tallas en palabras; son 11 pasos, demasiados.
2. **Propiedades para lo que el criterio 1 no nombra** (capas `z-index`, pesos de letra, interlineado, escala al pulsar): Opción 1 (recomendada): también van a `:root`, así la prueba es simple, «ningún dígito». Opción 2: se quedan en las reglas como excepciones, y `:root` baja de 77 a 67 propiedades.
3. **Colores repetidos dentro de `:root`** (`--color_strength_very_strong` es igual a `--color_accent`; `--color_field` a `--color_background`; `--color_symbol` a `--color_notice`): Opción 1 (recomendada): se dejan, son funciones distintas y el plan no los nombra. Opción 2: se escriben como `var(...)` del otro; no cambia el aspecto, pero amplía el alcance.
4. **Texto de la arquitectura:** Opción 1: antes de implementar, como en las fases 5, 6 y 8. Opción 2: después, con el informe de Violeta. Recomiendo la 1, por coherencia; exige que quien implementa siga los nombres de esta propuesta.
5. **Sin hoja de estilos, no hay fondo 3D.** Opción 1 (recomendada): aceptarlo; una página sin estilos ya se ve rota. Opción 2: dejar un color de reserva en el JS; el color quedaría escrito dos veces y no se cumple el criterio 3.
6. **Cómo se leen las capturas del criterio 2.** Opción 1 (recomendada): con el azar fijado por el puerto de depuración y el fondo 3D apagado, y el color de las partículas comprobado aparte. Opción 2: además, intentar una captura con el fondo encendido, con movimiento reducido y `Math.random` fijado; si no sale estable, vale la opción 1. Opción 3: cambiar el texto del criterio 2 en el plan para que diga cómo se fijan el azar y el fondo.

#### 7. Lecciones

- Un criterio de «capturas idénticas» en una página con azar o animación no se puede cumplir tal cual. Al planificarlo, hay que escribir cómo se fijan el azar y la animación.
- Para un cambio que no debe alterar el aspecto, dos comprobaciones baratas antes de proponer: resolver los `var()` y comparar las hojas declaración por declaración, y comparar los estilos calculados de las dos versiones en dos `iframe`, con el lanzador del proyecto.
- La página de pruebas no carga la hoja de la página real: lo que el JS lea del CSS llega vacío ahí. Hay que mirar dónde se pone esa lectura para no romper pruebas que importan el módulo.

#### 8. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006. Apliqué las secciones 1 y 2; A.3 (principios 4, 6, 11 y 12); C.1, C.2, C.3 y C.5; D.1, D.2 (regla 1) y D.3; F.2; G.1, G.2 y G.3; H.1; J.2; K.3; M.1, M.3 y M.5; W-14; y la plantilla 20.2.

También leí enteros `docs/06-lecciones.md` (150 líneas), `CONTEXTO.md`, el plan, el registro de decisiones, `css/styles.css`, `js/animations.js`, `js/texts.js` e `index.html`; de la arquitectura, las secciones 1 y 4 (líneas 1 a 406 y 575 a 895); y de `js/main.js`, las líneas 1 a 70 y 225 a 372.

#### 9. Archivos y commits

Ningún archivo del repositorio y ningún commit.

Temporales, fuera del repositorio:

- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thi_f9\thi_f9_styles_new.css` — la hoja de estilos completa del prototipo.
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thi_f9\thi_f9_equiv.py` — comparación de declaraciones y regla del criterio 1.
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thi_f9\thi_f9_patch.py` — los cambios de JS aplicados al prototipo.
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thi_f9\cmp\tests\compare_page.html` — comparación de estilos calculados.
- `C:\Users\ServidorTh3Andr3s\AppData\Local\Temp\claude\s\120839910916\scratchpad\thi_f9\proto\password_generator\` — el proyecto con el prototipo aplicado.

Esa carpeta puede borrarse al reiniciar. Si el titular aprueba, conviene copiar la hoja del prototipo a un documento del proyecto en el mismo paso, o adjuntar este informe entero al encargo de implementación.

No quedó ningún proceso mío de Chrome ni del servidor (comprobado por línea de comandos).

— Thiago · Arquitectura y diseño
