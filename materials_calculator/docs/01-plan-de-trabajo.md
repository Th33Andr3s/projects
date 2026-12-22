# Plan de trabajo — Calculadora de materiales (`materials_calculator`)

Última actualización: 2026-12-21

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Este plan viene del `PLAN.md` original, migrado el 2026-12-04 (D-11). El contenido conserva su redacción; las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) y las fórmulas y tablas de obra en [03-arquitectura.md](./03-arquitectura.md).

---

## 1. Visión

Una página para saber cuánto material comprar para un trabajo de obra pequeño: cuántos ladrillos y cuánto mortero lleva un muro, cuántos bultos de cemento, arena y grava lleva una losa o una columna, cuánto pañete y cuánta pintura llevan unas paredes, y cuántas cajas de baldosa, pegante y boquilla lleva un piso. Pensada para usarse desde el celular, en la ferretería o en la obra, con las presentaciones que se venden en Colombia.

Funciona así:

1. **Elegir el trabajo** en una pestaña: **Muro**, **Concreto**, **Pañete y pintura** o **Piso**.
2. **Escribir las medidas** (largo, alto, espesor…) y elegir el tipo de material. El resultado aparece al instante.
3. **Leer la lista de materiales** con las cantidades ya redondeadas a lo que se compra (ladrillos enteros, bultos, galones, cajas), y copiarla para llevarla a la ferretería o enviarla por WhatsApp.

**No usa servidor ni cuentas.** Lo único que se recuerda en el equipo son los últimos valores escritos. Son cantidades aproximadas con reglas de obra habituales: cada trabajo incluye un porcentaje de desperdicio que se puede cambiar, y la pantalla lo recuerda.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. El criterio de cierre que se usó fue el checklist de CLAUDE.md 2.11 (sección 7 de este documento).

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla con cuatro pestañas. Cada pestaña tiene sus campos arriba y la lista de materiales abajo; todo recalcula al instante con cada tecla.

**Muro**
- **Datos:** largo y alto del muro (m), área a descontar por puertas y ventanas (m², puede ser 0), tipo de pieza (lista: ladrillo tolete común, bloque de arcilla n.º 4, bloque de arcilla n.º 5, bloque de concreto de 10, bloque de concreto de 15; las medidas de la pieza elegida salen en una línea de ayuda debajo de la lista, porque en celular no caben en la opción), y desperdicio (%).
- Debajo de los datos: el área neta del muro ("Área: 11,4 m²").
- **Lista:** piezas (ladrillos o bloques), bultos de cemento y m³ de arena para el mortero de pega.

**Concreto**
- **Datos:** largo, ancho y alto o espesor (m), cantidad de piezas iguales (por ejemplo, 4 columnas), dosificación (lista: 1:2:3 para losas y columnas, 1:2:4 para vigas y zapatas corrientes, 1:3:5 para pisos pobres y solados) y desperdicio (%).
- Debajo de los datos: el volumen total ("Volumen: 0,72 m³").
- **Lista:** bultos de cemento, m³ de arena, m³ de grava y litros de agua.

**Pañete y pintura**
- **Datos:** área de paredes (m²), con un atajo para calcularla: largo total de paredes × alto, menos puertas y ventanas; espesor del pañete (cm, 1,5 por defecto); manos de pintura (2 por defecto); rendimiento de la pintura (m² por galón por mano, 35 por defecto, como dice el envase); desperdicio (%).
- **Lista:** bultos de cemento y m³ de arena para el pañete, y galones de pintura (con el equivalente en cuñetes de 5 galones cuando pasa de 5).
- Una casilla permite calcular solo el pañete o solo la pintura.

**Piso**
- **Datos:** área del piso (m²), con el mismo atajo largo × ancho; tamaño de la baldosa (lista: 30×30, 33×33, 45×45, 60×60, 20×60 y "otro" con dos campos en cm); espesor de la baldosa (mm, 8 por defecto); ancho de la junta (mm, 3 por defecto); m² por caja (como dice el empaque, 1,5 por defecto); forma de instalación (recta, 10 % de desperdicio; diagonal, 15 %); el desperdicio se puede ajustar.
- **Lista:** piezas y cajas de baldosa, bultos de pegante de 25 kg y kilos de boquilla.

**Comportamiento común**
- Los campos aceptan coma o punto decimal. Un campo vacío deja la lista vacía, sin error. Un valor que no es número, negativo o fuera de rango muestra un aviso corto bajo los campos y marca el campo.
- Cada cantidad de la lista muestra el número exacto redondeado hacia arriba y, entre paréntesis, el cálculo sin redondear cuando difiere ("4 bultos (3,2)"), para que se entienda el redondeo.
- Bajo cada lista hay una nota fija: "Cantidades aproximadas con rendimientos habituales. Confirma con el empaque y compra un poco de más."
- **Copiar lista:** copia un texto con el nombre del trabajo, las medidas y una línea por material ("Cemento: 4 bultos de 50 kg"). Si el navegador no deja copiar, deja el texto seleccionado.
- Lo que se recuerda va en `localStorage` con la clave `materials_calculator_last`, en `try/catch`: la pestaña activa y los valores de cada pestaña. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre pestañas, campos y botones; en las pestañas, las flechas, Inicio y Fin cambian de trabajo. Foco siempre visible.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los números

- Áreas y volúmenes con hasta dos decimales y coma decimal ("11,4 m²", "0,72 m³").
- Cantidades que se compran por unidad, como enteros redondeados hacia arriba, con el valor sin redondear entre paréntesis cuando difiere.
- La lista copiada va como texto plano, una línea por material, sin símbolos raros, para que se lea bien en cualquier chat.

### 3.3 Diseño visual y animación

- Fondo oscuro neutro con un acento naranja para la pestaña activa, las cantidades y el botón de copiar. Buen contraste de texto en todo (WCAG AA, 4,5 a 1 en textos).
- Tarjeta central de hasta 560 px de ancho, a todo el ancho en celular. Los campos van en pares lado a lado (largo y alto, manos y rendimiento) y se alinean aunque una etiqueta se parta en dos líneas. El contorno de foco es azul claro, para no confundirse con el naranja del acento.
- **Animación 3D (Three.js):** bloques translúcidos, como ladrillos, que flotan y giran despacio detrás de la tarjeta y hacen un leve destello cuando cambia el resultado. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras calculadoras.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

### 3.4 Queda fuera

Sin registro en el PLAN.md original de una sección «Qué no es» o «Queda fuera».

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Estructura de carpetas, `index.html` con las cuatro pestañas completas, `css/styles.css` responsive y README | Hecha |
| 2 | Tablas y fórmulas (`js/materials.js`) con su prueba de valores conocidos, y las pestañas Muro y Concreto (`js/main.js`), con copiar lista y valores recordados ya conectados para esas dos | Hecha |
| 3 | Pestañas Pañete y pintura y Piso (con su copiar lista y sus valores recordados, sobre lo ya hecho para Muro y Concreto) | Hecha |
| 4 | Animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, prueba en celular y en GitHub Pages | Hecha (las pruebas en celular y en GitHub Pages quedan para la persona dueña, sección 7) |

Fechas de aprobación de cada fase: sin registro en el PLAN.md original.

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

## 5. Criterios de aceptación

Sin registro en el PLAN.md original de criterios por fase, salvo los valores de comprobación de la fase 2:

### Valores de comprobación (fase 2)

La fase 2 corre una prueba automática con estos casos, calculados aparte:
- Muro de 5 × 2,4 m sin vanos, ladrillo tolete, 5 % de desperdicio: 12 m², 595 ladrillos (594,3), 0,35 m³ de mortero → 3 bultos (2,8) y 0,39 m³ de arena.
- Columna de 0,3 × 0,3 × 3 m, 4 piezas, 1:2:3, 5 %: 1,13 m³ → 10 bultos, 0,62 m³ de arena, 0,91 m³ de grava.
- Pañete de 40 m² a 1,5 cm, 10 %: 0,66 m³ → 6 bultos y 0,73 m³ de arena. Pintura de 40 m², 2 manos, 35 m²/galón, 10 %: 3 galones (2,51).
- Piso de 20 m², baldosa 33×33, 8 mm, junta 3 mm, 1,5 m²/caja, recto 10 %: 203 piezas, 15 cajas, 5 bultos de pegante (4,4), boquilla 5,2 kg (5,12; 0,23 kg por m² más 10 % de desperdicio).

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Los rendimientos reales varían con el material, la mano de obra y el proveedor | Son valores de referencia habituales y la pantalla lo dice siempre. El desperdicio es editable y las tablas están en un solo archivo para ajustarlas |
| Medidas de ladrillo o bloque distintas a las de la tabla | La lista de piezas cubre las comunes en Colombia; si hace falta otra, se agrega una línea en la tabla |
| Confundir bultos de 50 kg con otras presentaciones | Cada cantidad lleva la presentación en el nombre ("bultos de 50 kg", "bultos de 25 kg", "galones") |
| Quedarse corto por el redondeo | Todo lo que se compra por unidad se redondea hacia arriba, y la nota recomienda comprar un poco de más |
| El portapapeles no funciona (http sin https) | Se selecciona la lista y se avisa para copiar a mano. En GitHub Pages hay https |
| El 3D pesa en un equipo lento | Pocos bloques, tope de cuadros, y la página funciona sin 3D |

## 7. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages. Fecha del cierre: sin registro en el PLAN.md original.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además de `main.js` y `animations.js` lleva `materials.js` (tablas y fórmulas), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal en ninguna pestaña desde 320 hasta 1920 px. El formulario es largo, así que se desplaza en vertical casi siempre (ver la tabla de abajo); solo Muro cabe sin desplazarse en tableta (768×1024) y en 1920×950 |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, pestaña activa, casillas, campos, ayudas plegables y botones; las flechas, Inicio y Fin cambian de pestaña; Espacio marca las casillas y Enter abre las ayudas y usa el área. Todos los controles tienen contorno azul claro de 3 px (en los campos con unidad rodea el campo completo). Los 44 controles tienen nombre accesible, sin ids repetidos; pestañas con `role="tablist"`, `tab` y `tabpanel` |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado y con datos guardados dañados (JSON roto, `null`, tipos equivocados) |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/materials_calculator/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa la calculadora |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta, sin bucle y sin destello; al ocultar la pestaña el bucle se cancela y se retoma al volver. Tope de 30 cuadros por segundo comprobado y `pixelRatio` máximo 2 en el código |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `materials_calculator_last`, con lectura y escritura dentro de `try/catch`, y valores dañados descartados campo por campo |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin constantes, funciones ni importaciones sin uso (se dejó de exportar `MORTAR_1_4`, que solo usa `materials.js`) |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila actualizada en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Cuatro pestañas con nombre e icono; cada una con sus campos arriba y la lista de materiales debajo, que aparece al instante, con la presentación en cada cantidad ("bultos de 50 kg"), avisos cortos si un valor no sirve y una nota que pide comprar un poco de más |

Nota (2026-12-04): la fila «comentarios en español» describe el cierre original. Desde la fase 3 del encargo 2 los comentarios van en inglés (CLAUDE.md 1.2).

Nota de la migración: la fila «Estructura como en 2.5» describe el estado al cierre. Después se agregó `assets/icons/favicon.ico` (ver «Actualización posterior» más abajo) y, el 2026-12-04, `CONTEXTO.md` y `docs/` ocuparon el lugar de `PLAN.md` (D-11).

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con el caso más largo de cada pestaña (en Pañete y pintura, 200 m², que muestra la línea de cuñetes).

| Pantalla | Muro | Concreto | Pañete y pintura | Piso |
|---|---|---|---|---|
| 320×640 | 346 | 485 | 565 | 535 |
| 360×740 | 185 | 301 | 378 | 373 |
| 390×844 | 82 | 198 | 255 | 270 |
| 768×1024 | 0 | 48 | 114 | 142 |
| 1366×768 | 78 | 218 | 294 | 310 |
| 1920×950 | 0 | 122 | 188 | 216 |

Además:
- **Exactitud:** las fórmulas coinciden con los valores de comprobación de la sección 5 (muro, columna, pañete, pintura y piso) y con la tabla de piezas por m² de [03-arquitectura.md](./03-arquitectura.md), sección 1.1; los textos copiados de las cuatro listas se revisaron a mano.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre la pestaña, da 6,3). El foco, los bordes de campos y botones y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Lo único que guarda en el equipo son los últimos valores escritos.
- **Cuidado al probar:** si se sirve otra carpeta en el mismo puerto de `localhost`, el navegador puede mostrar archivos guardados de la carpeta anterior (el portal se vio sin estilos por eso). `dev_server.py` no tiene este problema porque no deja guardar copias.

### Pruebas que solo se pueden hacer a mano

1. En **uno o dos celulares** (uno con iPhone si es posible): recorrer las cuatro pestañas, escribir con coma y con punto, usar las ayudas para calcular el área, tocar **Copiar lista** y pegar en WhatsApp. Mirar que el fondo se vea fluido.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/materials_calculator/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar lista funciona (el portapapeles solo funciona con https).
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
4. **Comparar con la ferretería o con un maestro de obra:** calcular un muro, una losa o un piso reales tuyos y comparar las cantidades. Los rendimientos son de referencia: si en tu zona se usa otra dosificación o rinde distinto el pegante, se ajusta en un solo lugar, `js/materials.js`.

Si estas pruebas a mano se hicieron y con qué resultado: sin registro en el PLAN.md original.

### Actualización posterior: favicon y copyright

Se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes en este documento aumentan en esa medida. En 1366×768 la pestaña Muro, que ya necesitaba 78 px de desplazamiento, ahora necesita 107 px.

## 8. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-08 | Proyecto agregado al repositorio con su `PLAN.md` (commit `16e9251`) |
| 2026-10-10 | Cambios en el proyecto y en su `PLAN.md` (commit `227b178`); sin registro en el PLAN.md original de qué cambió ese día. La «Actualización posterior: favicon y copyright» no tiene fecha propia |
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
| 2026-12-04 | Fase 3 del encargo 2: el titular aprueba el texto exacto de Thiago para `docs/03-arquitectura.md` (sección nueva «Calidad: pruebas, formato y análisis» y correcciones de desfases) y para `CONTEXTO.md`; lo de `CONTEXTO.md` se escribe en el commit de documentos del final de la fase, cuando ya sea cierto («Aprobado»). Tareas de comprobación al implementar y probar (lección del 2026-12-04): pruebas sin conexión; sustituir el portapapeles para leer la lista de compras que se copia; traducción de los comentarios con las cuatro comprobaciones de la sección 3.9 de la arquitectura |
| 2026-12-04 | Fase 3 del encargo 2: la línea 9 de `docs/03-arquitectura.md` decía que las tablas están en `materials.js` «con su fuente anotada», pero el archivo no cita ninguna fuente. El titular decide cambiar el texto a «como valores de referencia habituales» («Cambiar el texto a «como valores de referencia habituales»») |
| 2026-12-04 | Fase 3 del encargo 2: el titular decide añadir, debajo de la tabla del checklist de cierre, una nota que aclara que la fila «comentarios en español» describe el cierre original y que desde esta fase los comentarios van en inglés; la tabla no se reescribe (F.1.5) («Opción 1») |
| 2026-12-04 | Fase 3 del encargo 2, H-mat-2: la constante `NBSP` de `js/main.js` guarda un espacio normal (ya antes de esta fase) y la sección 3.9 de la arquitectura la llamaba «espacio duro». El titular decide corregir el texto de la arquitectura en esta fase, con el texto exacto mostrado («Opción 1», «Aprobado»), y dejar el cambio del código para otra fase |
| 2026-12-04 | Fase 3 del encargo 2 cerrada por el titular («Si»): 138 pruebas en verde con `python tests/run_tests.py` (46 + 43 + 49), Deno sin diferencias ni advertencias, comentarios en inglés, paquete minificado idéntico tras formatear y traducir; vuelta 1 corrigió E-002. Informes de Violeta en `docs/pruebas/`. Quedan para otra fase los hallazgos de producto H-fin, H-mat-1, H-mat-2, E-001 y los de contenido de `units.js`; pendientes del titular: pruebas con la red desconectada y en celular, Firefox o Safari |
| 2026-12-04 | Para una fase futura (fuera del encargo 2; se decide al plantearla): H-mat-1, al copiar la lista del muro y del concreto entran espacios y saltos del HTML; H-mat-2, `NBSP` guarda un espacio normal en lugar de uno duro; E-001, la cifra sin redondear puede verse como «3 galones (2)» por el tope de 3 decimales (hallazgos de Damián y Violeta, fase 3 del encargo 2) |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator») y aprueba el texto («Sí, apruébalos») |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
