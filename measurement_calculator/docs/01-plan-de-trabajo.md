# Plan de trabajo — Calculadora de medidas (`measurement_calculator`)

Última actualización: 2026-12-21

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Contenido migrado desde el `PLAN.md` original el 2026-12-04 (ver [D-11](./02-decisiones-tecnicas.md)). Las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md), las unidades y el cálculo en [03-arquitectura.md](./03-arquitectura.md) y el estado actual en [CONTEXTO.md](../CONTEXTO.md).

---

## 1. Visión

Una página para convertir un valor entre unidades de medida: metros a pies, kilos a libras, grados Celsius a Fahrenheit, tazas a mililitros, gigabytes a gibibytes. Pensada para resolver la duda en el momento, desde el celular, sin leer instrucciones.

Funciona así:

1. **Elegir la magnitud** (longitud, masa, temperatura, cocina…).
2. **Escribir un valor** y elegir la unidad de origen y la de destino.
3. **Leer el resultado**, que aparece al instante y se puede copiar con un toque. Un botón intercambia las unidades.

**No usa servidor ni cuentas.** Lo único que se recuerda en el equipo es la última conversión, para seguir donde se iba.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original como sección propia. El criterio de cierre que se usó es el checklist de CLAUDE.md 2.11 (sección 6 de este documento).

## 3. Alcance

Todo vive en un solo `index.html`, en una sola pantalla. De arriba abajo:

### 3.1 Magnitud
- Pestañas desplazables en horizontal con icono y nombre: **Longitud**, **Masa**, **Volumen**, **Temperatura**, **Área**, **Tiempo**, **Cocina**, **Velocidad**, **Datos**, **Energía**, **Presión**. En celular se ven las primeras y se deslizan las demás; la activa queda siempre visible.
- Al cambiar de magnitud se cargan sus unidades, con el par más común preseleccionado (por ejemplo, metros a pies) o el último par usado en esa magnitud.

### 3.2 Conversión
- **Valor:** campo numérico grande. Acepta coma o punto como decimal y números negativos (solo tienen sentido en temperatura; en el resto se avisa).
- **De** y **A:** dos listas desplegables con las unidades de la magnitud, nombre completo y símbolo ("Kilómetro (km)").
- **Botón intercambiar** (icono de flechas) entre las dos listas: cambia las unidades y recalcula.
- **Resultado:** número grande con su símbolo, y debajo la frase completa en texto pequeño: "12,5 kilómetros equivalen a 7,77 millas" ("equivale a" cuando el valor escrito es 1). Botón **Copiar** que copia solo el número y durante dos segundos dice "Copiado".
- **Fórmula:** línea discreta con la relación usada: "1 km = 0,621371 mi". En temperatura muestra la fórmula ("°F = °C × 9/5 + 32").
- Todo recalcula al instante con cada tecla o cambio de lista. Sin botón "Convertir".

### 3.3 Cocina por ingrediente
Dentro de la magnitud **Cocina** hay una lista adicional, **Ingrediente**, con la opción "Solo volumen" al inicio. Al elegir un ingrediente (harina, azúcar, mantequilla, agua, aceite, leche, miel, arroz, sal, cacao), las listas De y A incluyen también el gramo, y la conversión entre volumen y peso usa la densidad del ingrediente. Se avisa que son valores aproximados.

### 3.4 Comportamiento
- Al abrir la página aparece la última conversión usada o, la primera vez, 1 metro a pies.
- Lo que se recuerda va en `localStorage` con la clave `measurement_calculator_last`, en `try/catch`: magnitud, unidad de origen, de destino, valor e ingrediente. Si el almacenamiento falla, la página funciona igual.
- Un valor vacío deja el resultado vacío, sin error. Un texto que no es número muestra "Escribe un número".
- Teclado: Tab recorre pestañas, valor, listas, intercambiar y copiar; en las pestañas, las flechas izquierda y derecha cambian de magnitud (al llegar a un extremo se pasa al otro) e Inicio y Fin van a la primera y a la última. Foco siempre visible.
- Sin `console.log` ni errores en consola.

### 3.5 Unidades y cálculo

Las magnitudes, sus unidades, las densidades de cocina, el método de cálculo y el formato de los números están en [03-arquitectura.md](./03-arquitectura.md), sección «Unidades y cálculo».

### 3.6 Diseño visual y animación

- Fondo oscuro neutro con un acento azul para el botón de copiar, la pestaña activa y el resultado. Buen contraste de texto en todo (WCAG AA, 4,5 a 1 en textos).
- Tarjeta central de hasta 520 px de ancho, a todo el ancho en celular.
- **Animación 3D (Three.js):** diales de medición (anillos con marcas finas, como el borde de una regla o un transportador) que giran y suben despacio detrás de la tarjeta, con 4 en pantallas pequeñas y 7 en las grandes. Al cambiar el resultado hacen un leve destello: se iluminan, giran más rápido un instante y vuelven a su ritmo. No destellan si el resultado es el mismo ni si queda vacío. El suavizado de bordes solo se activa en pantallas de densidad normal. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en el generador de contraseñas, para que su caída no rompe nada.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

### Queda fuera

Sin registro en el PLAN.md original. Solo consta, en las decisiones, que no se usa Lottie ni servidor (D-01 y D-02).

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas, `index.html` con la pantalla completa, `css/styles.css` responsive y README | Hecha |
| 2 | Tabla de unidades (`js/units.js`), conversión, formato de números, cocina por ingrediente, copiar y última conversión recordada (`js/main.js`) | Hecha |
| 3 | Animación 3D de fondo (`js/animations.js`) | Hecha |
| 4 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, prueba en celular y en GitHub Pages | Revisión técnica hecha; faltan las pruebas en celular y en GitHub Pages (sección 6) |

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

## 5. Riesgos

| Riesgo | Manejo |
|---|---|
| Un factor mal escrito da resultados equivocados | Cada factor se toma de la definición oficial de la unidad y se anota. La fase 2 incluye una prueba automática de ida y vuelta: convertir y volver debe dar el valor original |
| Errores de redondeo en decimales (0,1 + 0,2) | Se calcula en doble precisión y se redondea solo al mostrar, a 6 cifras significativas |
| Las densidades de cocina no son exactas | Se avisa en pantalla y se marcan como aproximadas |
| Confusión entre GB y GiB | Las dos aparecen con su nombre completo: "Gigabyte (GB, ×1000)" y "Gibibyte (GiB, ×1024)" |
| El portapapeles no funciona (http sin https) | Se selecciona el resultado y se avisa para copiar a mano. En GitHub Pages hay https |
| El 3D pesa en un equipo lento | Pocas formas, tope de cuadros, y la página funciona sin 3D |

## 6. Criterios de aceptación y cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además de `main.js` y `animations.js` lleva `units.js` (la tabla de unidades), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px. La pantalla normal no necesita desplazamiento vertical desde 360×740 hasta escritorio. Cocina con ingrediente, la más alta, cabe sin desplazamiento en tablet y escritorio, y en un celular de 360×740 sobran 71 px. En uno de 320×568 sobran 110 px |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, la pestaña activa, ingrediente (en Cocina), valor, De, intercambiar, A y Copiar. Las flechas, Inicio y Fin cambian de pestaña. Todos los controles tienen contorno naranja de 3 px y nombre accesible. Pestañas con `role="tablist"`, `tab` y `tabpanel` |
| Sin errores en la consola | Cumple: sin errores ni promesas rechazadas, tampoco con Three.js caído ni con el almacenamiento bloqueado |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/measurement_calculator/` |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa la calculadora |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta y sin bucle; al ocultar la pestaña el bucle se cancela |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `measurement_calculator_last`, con lectura y escritura dentro de `try/catch` y valores dañados descartados |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin clases, ids ni exports sin uso |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila actualizada en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Una sola pantalla: elegir magnitud, escribir el valor y leer el resultado, que aparece al instante, con la frase completa y la fórmula |

Nota (2026-12-04): la fila «comentarios en español» describe el cierre original. Desde la fase 3 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

Nota de la migración (2026-12-04): la tabla se conserva tal como estaba en el PLAN.md original. Dos frases quedaron superadas por cambios posteriores: «sin `assets/`» (desde la actualización de favicon existe `assets/icons/favicon.ico`) y «y este `PLAN.md`» (el PLAN.md se reemplazó por `CONTEXTO.md` y `docs/`).

Además:
- **Exactitud:** 45 valores de referencia (longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión) coinciden con su definición, y 5400 conversiones de ida y vuelta devuelven el valor original.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado, da 7,3). El foco y los bordes de campos y botones superan 3 a 1.
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas.

### Pruebas que solo se pueden hacer a mano
1. En **uno o dos celulares** (uno con iPhone si es posible): convertir en varias magnitudes, tocar **Copiar resultado** y pegar en otra aplicación. Mirar que las listas desplegables se vean bien y que el fondo se vea fluido.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/measurement_calculator/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https).
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
4. Comparar unas cuantas conversiones que uses a diario (por ejemplo, tu receta favorita en tazas y gramos) con lo que ya conoces, y ajustar las densidades de la tabla de densidades (03-arquitectura.md) si alguna se aleja de tus ingredientes.

## 7. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-08 | Plan inicial y fases 1 a 4 (commit 16e9251; el PLAN.md original no fecha las fases) |
| 2026-10-10 | Actualización posterior: favicon y copyright (commit 227b178). Se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes en este documento aumentan en esa medida. En 1366×768 sigue sin necesitar desplazamiento vertical |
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
| 2026-12-04 | Fase 3 del encargo 2: el titular aprueba el texto exacto de Thiago para `docs/03-arquitectura.md` (sección nueva «Calidad: pruebas, formato y análisis» y correcciones de desfases) y para `CONTEXTO.md`; lo de `CONTEXTO.md` se escribe en el commit de documentos del final de la fase, cuando ya sea cierto («Aprobado»). Tareas de comprobación al implementar y probar (lección del 2026-12-04): cada factor de `units.js` contra su fuente oficial (primera tarea); que el fondo 3D se ve igual tras quitar el parámetro `time`; pruebas sin conexión; sustituir el portapapeles para leer lo que se copia; traducción de los comentarios con las cuatro comprobaciones de la sección 3.9 de la arquitectura |
| 2026-12-04 | Fase 3 del encargo 2: el titular decide añadir, debajo de la tabla del checklist de cierre, una nota que aclara que la fila «comentarios en español» describe el cierre original y que desde esta fase los comentarios van en inglés; la tabla no se reescribe (F.1.5) («Opción 1») |
| 2026-12-04 | Fase 3 del encargo 2 cerrada por el titular («Si»): 138 pruebas en verde con `python tests/run_tests.py` (46 + 43 + 49), Deno sin diferencias ni advertencias, comentarios en inglés, paquete minificado idéntico tras formatear y traducir; vuelta 1 corrigió E-002. Informes de Violeta en `docs/pruebas/`. Quedan para otra fase los hallazgos de producto H-fin, H-mat-1, H-mat-2, E-001 y los de contenido de `units.js`; pendientes del titular: pruebas con la red desconectada y en celular, Firefox o Safari |
| 2026-12-04 | Para una fase futura (fuera del encargo 2; se decide al plantearla), contenido de `units.js` señalado por Damián en la fase 3 del encargo 2: el acre es el internacional y NIST solo lista el de agrimensor; la onza líquida de cocina es la de EE. UU.; el símbolo oficial del kilobyte es «kB» y el código dice «KB»; la densidad del cacao (0,5 g/mL) no tiene fuente consultada |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
