# Plan de trabajo — Calculadora financiera

Última actualización: 2026-12-21

Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente. Migrado desde `PLAN.md` el 2026-12-04 (D-11).

## 1. Visión

Una página para resolver las cuentas de dinero de todos los días: cuánto se paga al mes por un préstamo y cuánto se va en intereses, cuánto rinde un capital a interés simple o compuesto, cuánto se junta ahorrando una cuota mensual, y cómo pasar una tasa de efectiva anual a nominal o mensual. Pensada para usarse desde el celular, con las tasas como se publican en Colombia, sin leer instrucciones.

Funciona así:

1. **Elegir el cálculo** en una pestaña: **Préstamo**, **Interés**, **Ahorro** o **Tasas**.
2. **Escribir los datos** (monto, tasa, plazo…). El resultado aparece al instante.
3. **Leer el resultado** grande, con el detalle debajo: la tabla de amortización, la comparación de intereses, el gráfico del ahorro o las tasas equivalentes.

**No usa servidor ni cuentas.** Lo único que se recuerda en el equipo son los últimos valores escritos, para seguir donde se iba. Es una herramienta de cálculo, no asesoría: la cuota real de un banco puede incluir seguros y comisiones que aquí no entran.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original. El criterio de cierre aplicado fue el checklist de CLAUDE.md 2.11 (sección 5).

## 3. Alcance

Todo vive en un solo `index.html`, en una sola pantalla con cuatro pestañas. Cada pestaña tiene su formulario arriba y su resultado abajo; todo recalcula al instante con cada tecla.

### 3.1 Préstamo
- **Datos:** monto, y a su lado tasa E.A. (%) y plazo en meses (la tasa y el plazo van lado a lado en cualquier pantalla, incluso en 320 px). Debajo, el equivalente en años ("36 meses = 3 años").
- **Resultado:** la **cuota mensual** en grande. Debajo: total pagado, total de intereses y qué parte del total son intereses (en %).
- **Tabla de amortización** plegada ("Ver tabla mes a mes"): mes, cuota, interés, abono a capital y saldo. Hasta 480 filas. Botón **Copiar tabla** que la copia con tabulaciones, lista para pegar en una hoja de cálculo.
- Si la tasa es 0, la cuota es monto ÷ plazo.
- La tabla se dibuja solo al abrirla y se mantiene al día con los datos. Cada fila se redondea al mostrarla, así que al sumar a mano la columna de abonos puede salir 1 o 2 pesos de diferencia; el saldo final siempre es $ 0.
- Copiar cuota copia el número solo ("910464"). Copiar tabla copia columnas separadas por tabulaciones, con cifras sin símbolo, lista para pegar en una hoja de cálculo.

### 3.2 Interés
- **Datos:** capital, tasa E.A. (%) y tiempo en meses.
- **Resultado:** dos columnas lado a lado, **Simple** y **Compuesto**, cada una con los intereses ganados y el monto final. Debajo, la diferencia entre los dos y una frase que la explica, que cambia según el caso: "El compuesto gana $ 120.000 más porque los intereses también generan intereses"; a un año exacto, que dan lo mismo; con menos de un año, que el simple gana más (el compuesto solo supera al simple a partir del primer año); y con tasa 0, que no se generan intereses.

### 3.3 Ahorro
- **Datos:** aporte inicial (puede ser 0), aporte mensual, tasa E.A. (%) y años.
- **Resultado:** lo **acumulado al final** en grande. Debajo: total aportado y total de intereses ganados.
- **Gráfico** del crecimiento año a año, en SVG dibujado por la app: una curva para lo aportado y otra para el acumulado, con un globo con los datos del año al pasar el mouse, tocar o enfocar un punto con el teclado (Escape lo cierra). Hay un punto por año o, si son muchos años, unos diez repartidos por igual, para que las etiquetas no se amontonen. Sin librerías de gráficos. El aporte inicial y el mensual no pueden ser ambos 0.

### 3.4 Tasas
- **Datos:** una tasa (%), de qué tipo es (efectiva anual, nominal anual o efectiva del periodo) y la capitalización (mensual, bimestral, trimestral o semestral; mensual por defecto).
- **Resultado:** las tres tasas equivalentes en una lista: efectiva anual, nominal anual y efectiva del periodo, cada una con su nombre completo y la fórmula usada. La que se escribió aparece marcada.
- Solo tasas vencidas, que son las de la publicidad bancaria. Las anticipadas no entran.
- La tasa nominal se nombra como en la banca colombiana según la capitalización: "mes vencido", "bimestre vencido", "trimestre vencido" o "semestre vencido". Las fórmulas que se muestran cambian con la capitalización y con el tipo de tasa escrita.

### 3.5 Comportamiento común
- Los campos de dinero aceptan puntos y comas al escribir ("1.250.000", "1250000" o "1,250,000") y se ordenan con puntos al salir del campo. Un solo punto o coma seguido de exactamente tres cifras es separador de miles ("1.250"); seguido de otra cantidad es decimal ("1250,5"), y los centavos se descartan al salir del campo. Las tasas aceptan coma o punto decimal.
- Un campo vacío deja el resultado vacío, sin error. Un texto que no es número, un valor negativo o un plazo de 0 muestran un aviso corto bajo el campo.
- Límites: monto hasta 999.999.999.999, tasa de 0 a 500 %, plazo de 1 a 480 meses, años de 1 a 60.
- Lo que se recuerda va en `localStorage` con la clave `financial_calculator_last`, en `try/catch`: la pestaña activa y los valores de cada pestaña. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre pestañas, campos, botones y los puntos del gráfico; en las pestañas, las flechas, Inicio y Fin cambian de cálculo. Foco siempre visible.
- Cada pestaña lleva su botón **Copiar**: copia el resultado principal como número sin formato (en Interés, uno por columna; en Tasas, uno por tasa, con el número como se ve y sin el %). Si el navegador no deja copiar, deja el número seleccionado.
- Sin `console.log` ni errores en consola.

### 3.6 Diseño visual y animación

- Fondo oscuro neutro con un acento verde para la pestaña activa, el resultado y el botón de copiar. Buen contraste en todo (WCAG AA, 4,5 a 1 en textos).
- Tarjeta central de hasta 560 px de ancho, a todo el ancho en celular. La tabla de amortización se desplaza en horizontal si no cabe, sin estirar la página.
- **Animación 3D (Three.js):** barras finas y translúcidas, agrupadas como pequeños gráficos de crecimiento (cada grupo sube en escalera, con 5 o 6 barras), que ascienden despacio detrás de la tarjeta y "respiran" un poco. Hay 3 grupos en pantallas pequeñas y 6 en las grandes. Cuando cambia el resultado de la pestaña que se está usando hacen un leve destello: crecen un 40 % un instante, se iluminan y vuelven a su altura. No destellan si el resultado es el mismo ni si queda vacío. En celular se achican en proporción y quedan al fondo, casi tapadas por la tarjeta. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras calculadoras.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

### Queda fuera

Lo que el PLAN.md original excluye de forma expresa:

- Servidor y cuentas.
- Seguros, comisiones y cambios de tasa en la cuota: es una herramienta de cálculo, no asesoría.
- Tasas anticipadas: solo se manejan tasas vencidas.
- Librerías de gráficos (el gráfico es SVG propio) y Lottie.

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas, `index.html` con las cuatro pestañas completas, `css/styles.css` responsive y README | Hecha |
| 2 | Fórmulas (`js/finance.js`) con su prueba de valores conocidos, y la pestaña Préstamo con tabla de amortización (`js/main.js`) | Hecha |
| 3 | Pestañas Interés, Ahorro con gráfico SVG y Tasas; copiar y valores recordados | Hecha |
| 4 | Animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, prueba en celular y en GitHub Pages | Revisión técnica hecha; faltan las pruebas en celular y en GitHub Pages (ver [CONTEXTO.md](../CONTEXTO.md), sección 3) |

### Encargo de textos legales (2026-12-21)

Plan aprobado por el titular el 2026-12-21 («Sí, apruébalo»). Vía de este proyecto: ligera («Opción 1»). Estado: fase 1 en curso; fase 2 pendiente de la fase 1 y de su propuesta técnica. El texto del plan, tal como se aprobó:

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

## 5. Criterios de aceptación y cierre (checklist de CLAUDE.md 2.11)

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages. Estado registrado en el PLAN.md original (antes de la migración).

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además de `main.js` y `animations.js` lleva `finance.js` (las fórmulas), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal en ninguna pestaña desde 320 hasta 1920 px. Préstamo, Interés y Tasas no necesitan desplazamiento vertical desde 390×844 hasta escritorio; en un celular de 360×740 sobran entre 55 y 62 px. Ahorro, por el gráfico, necesita desplazarse (94 px en 390×844 y 253 en 1366×768) |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, pestaña activa, campos, copiar y la tabla plegada; las flechas, Inicio y Fin cambian de pestaña; los puntos del gráfico se recorren con Tab y Escape cierra el globo. Todos los controles tienen contorno naranja de 3 px (en los campos con símbolo rodea el campo completo) y nombre accesible. Pestañas con `role="tablist"`, `tab` y `tabpanel`; tabla con encabezados y título; gráfico con descripción y cada punto con su dato |
| Sin errores en la consola | Cumple: sin errores ni promesas rechazadas, tampoco con Three.js caído, con el almacenamiento bloqueado ni con datos guardados dañados |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/financial_calculator/` |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa la calculadora |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta y sin bucle; al ocultar la pestaña el bucle se cancela. Tope de 30 fps y `pixelRatio` máximo 2 comprobados |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `financial_calculator_last`, con lectura y escritura dentro de `try/catch`, y valores dañados descartados campo por campo |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin clases ni funciones sin uso; dos funciones de `finance.js` que solo usa el propio archivo ya no se exportan |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila actualizada en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Cuatro pestañas con nombre e icono; cada una con sus campos arriba y el resultado grande debajo, que aparece al instante, con avisos cortos si un valor no sirve |

Nota (2026-12-04): la fila «comentarios en español» describe el cierre original. Desde la fase 3 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

Además:
- **Exactitud:** las fórmulas coinciden con los valores del PLAN (cuota $ 910.464 para $ 10.000.000 al 18 % E.A. a 12 meses, ahorro $ 17.830.596, tasas, interés simple y compuesto), con 210 combinaciones de préstamo que cumplen sus invariantes y con cálculos hechos a mano o simulados mes a mes.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado, da 7,3). El foco, los bordes de campos y botones y las curvas del gráfico superan 3 a 1.
- **Gráfico:** las etiquetas del eje no se pisan en ninguno de los 60 posibles valores de años, ni a 320 px de ancho.
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Lo único que guarda en el equipo son los últimos valores escritos.

Las pruebas que solo se pueden hacer a mano están en [CONTEXTO.md](../CONTEXTO.md), sección 3.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Una fórmula mal escrita da cuotas equivocadas | Cada fórmula se toma de su definición y se comprueba con los valores de la sección 3.5 de la arquitectura en una prueba automática |
| Confundir tasa nominal con efectiva | Toda tasa que se escribe es E.A. y así se etiqueta. La pestaña Tasas muestra las equivalencias con nombre completo |
| Errores de redondeo que descuadran la tabla | Se calcula con decimales; el último abono se ajusta y el saldo final queda en cero exacto |
| Creer que la cuota es la del banco | Aviso fijo bajo el resultado: no incluye seguros, comisiones ni cambios de tasa |
| Una tabla de 480 filas pesa en celular | Va plegada y solo se dibuja al abrirla |
| El portapapeles no funciona (http sin https) | Se selecciona el número y se avisa para copiar a mano. En GitHub Pages hay https |
| El 3D pesa en un equipo lento | Pocas barras, tope de cuadros, y la página funciona sin 3D |

## 7. Registro de cambios

| Fecha | Cambio |
|---|---|
| Sin fecha en el PLAN.md | Actualización posterior al cierre: se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes aumentan en esa medida. En 1366×768 la pestaña Préstamo, que antes cabía justa, ahora necesita 24 px de desplazamiento |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-11) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-12) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-04 | Fase 3 del encargo 2 aprobada por el titular («Aprobado») para financial_calculator, materials_calculator y measurement_calculator: `tests/` con el método de la fase 2 (`test_runner.js`, `index.html` y `run_tests.py` copiados a cada proyecto) y pruebas de la lógica de cálculo contra valores conocidos; comentarios de `js/`, `index.html` y `css/` en inglés; `deno fmt` y `deno lint` sin diferencias ni advertencias en `js/` y `tests/`, con `globalThis` en lugar de `window`; `docs/pruebas/` con el informe de Violeta; `CONTEXTO.md`, plan y arquitectura al día. Queda fuera: cambiar el comportamiento, `js/texts.js` y CSP; un fallo real que descubra una prueba se presenta como hallazgo, y reorganizar el código para probarlo necesita aprobación (G.1.3). Criterios: `python tests/run_tests.py` sale con 0 y `PASS n/n`; alterar a propósito una fórmula clave hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español en `js/`, `index.html` ni `css/`; paquete minificado idéntico byte a byte antes y después de formatear y traducir; informe en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-04 | Fase 3 del encargo 2, propuesta de Thiago: el titular decide probar la lógica de `main.js` por la página real abierta en un `iframe` desde `tests/`, manejándola por sus `id`, sin tocar `js/` («Opción 1»). Sacar parseo y formato a un módulo propio queda para un encargo aparte |
| 2026-12-04 | Fase 3 del encargo 2, propuesta de Thiago: para dejar `deno lint` en cero, el titular decide quitar `piece_key` de la desestructuración de la línea 327 de `materials_calculator/js/main.js` (sin tocar `wall_result`, línea 322) y quitar el parámetro `time`, que no se usa, de las cinco líneas de `measurement_calculator/js/animations.js` donde aparece; Violeta comprueba en pantalla que la animación se ve igual («Opción 1») |
| 2026-12-04 | Fase 3 del encargo 2, propuesta de Thiago: el titular decide conservar una línea por unidad en la tabla `MAGNITUDES` de `measurement_calculator/js/units.js` con un comentario `// deno-fmt-ignore` sobre ella, la excepción de `CLAUDE.md` 2.17 («Opción 1») |
| 2026-12-04 | Fase 3 del encargo 2: el titular aprueba la propuesta técnica de Thiago con las tres decisiones anteriores («Aprobado»): `tests/` con el ejecutor y el lanzador de la fase 2, `page_driver.js` para probar `main.js` por la página, control negativo, cinco commits por proyecto (pruebas; `globalThis` y variables sin usar; formato; traducción; documentos), sección de calidad nueva en cada arquitectura, corrección de los desfases de documentos que encontró Thiago y cifras antiguas conservadas como historial (F.1.5). Tarea: en `measurement_calculator`, Damián contrasta primero cada factor de `units.js` con su fuente oficial y la anota |
| 2026-12-04 | Fase 3 del encargo 2: el titular aprueba el texto exacto de Thiago para `docs/03-arquitectura.md` (sección nueva «Calidad: pruebas, formato y análisis» y correcciones de desfases) y para `CONTEXTO.md`; lo de `CONTEXTO.md` se escribe en el commit de documentos del final de la fase, cuando ya sea cierto («Aprobado»). Tareas de comprobación al implementar y probar (lección del 2026-12-04): pruebas sin conexión real, desconectando la red; traducción de los comentarios con las cuatro comprobaciones de la sección 5.9 de la arquitectura |
| 2026-12-04 | Fase 3 del encargo 2: el titular decide añadir, debajo de la tabla del checklist de cierre, una nota que aclara que la fila «comentarios en español» describe el cierre original y que desde esta fase los comentarios van en inglés; la tabla no se reescribe (F.1.5) («Opción 1») |
| 2026-12-04 | Fase 3 del encargo 2 cerrada por el titular («Si»): 138 pruebas en verde con `python tests/run_tests.py` (46 + 43 + 49), Deno sin diferencias ni advertencias, comentarios en inglés, paquete minificado idéntico tras formatear y traducir; vuelta 1 corrigió E-002. Informes de Violeta en `docs/pruebas/`. Quedan para otra fase los hallazgos de producto H-fin, H-mat-1, H-mat-2, E-001 y los de contenido de `units.js`; pendientes del titular: pruebas con la red desconectada y en celular, Firefox o Safari |
| 2026-12-04 | Para una fase futura (fuera del encargo 2; se decide al plantearla): H-fin, con tasas de 100 % E.A. o más y plazos de 30 años o más la última cuota de la tabla sale errónea por el redondeo del saldo mes a mes (hallazgo de Damián, fase 3 del encargo 2) |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
