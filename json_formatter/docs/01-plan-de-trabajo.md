# Plan de trabajo — Formateador de JSON (`json_formatter`)

Última actualización: 2026-12-22

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente.

Este plan viene del `PLAN.md` original, migrado el 2026-12-04 (D-15). El contenido conserva su redacción; las decisiones están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (el nombre de la carpeta, en D-01) y el analizador y el escritor en [03-arquitectura.md](./03-arquitectura.md).

---

## 1. Visión

Una página para pegar un JSON y dejarlo legible: lo ordena con sangría, lo comprime en una sola línea, avisa en qué línea y columna está el error cuando no es válido y deja copiar o descargar el resultado. Pensada para quien trabaja con respuestas de una API, archivos de configuración o datos exportados y necesita leerlos o arreglarlos rápido, desde el computador o el celular.

Funciona así:

1. **Pegar o escribir el JSON** en el cuadro de entrada.
2. **Ver el resultado al instante**: formateado o minificado según el modo elegido, con la sangría que se prefiera. Si el JSON no es válido, en vez del resultado aparece el error con su línea y columna y un botón para ir hasta él.
3. **Copiar o descargar** el resultado.

**No usa servidor ni cuentas.** Nada de lo que se pega sale del navegador. Lo único que se recuerda en el equipo son las opciones y el último texto (si no es muy grande).

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original de objetivos medibles aparte de la visión. El criterio de cierre que se usó fue el checklist de CLAUDE.md 2.11 (sección 7 de este documento).

## 3. Alcance

### 3.1 Pantalla

Todo vive en un solo `index.html`, en una sola pantalla.

**Entrada**
- **Cuadro de texto** grande ("Pega aquí tu JSON"), de fuente monoespaciada, que crece con el contenido hasta un máximo y luego se desplaza. Acepta pegar con Ctrl+V o con el menú del celular.
- Debajo, el **estado en vivo**: "JSON válido" en verde con un resumen corto ("2 claves · 1,2 KB"), o el error en el color de aviso: "Línea 4, columna 12: falta una coma entre las propiedades", con el botón **Ir al error**. Con el cuadro vacío no se muestra nada.
- Botón **Limpiar**, que vacía la entrada y el resultado (con el foco de vuelta en el cuadro).

**Opciones**
- **Modo:** Formateado / Minificado (dos botones con `role="tab"`, como las pestañas de las otras herramientas).
- **Sangría:** lista desplegable con 2 espacios, 4 espacios y tabulación. Solo aplica al modo formateado; en minificado queda desactivada.
- **Ordenar claves:** casilla.

**Resultado**
- Cuadro de solo lectura, monoespaciado, con el resultado. Se puede seleccionar con el dedo o el mouse. Si la entrada no es válida o está vacía, muestra un texto atenuado ("Aquí aparece el resultado").
- Botones **Copiar** y **Descargar**, desactivados cuando no hay resultado.
- **Estadísticas** en una línea: "Entrada 1,2 KB · Salida 1,6 KB · 48 líneas · 12 claves · 5 elementos · profundidad 3".

**Comportamiento común**
- Lo que se recuerda va en `localStorage` con la clave `json_formatter_last`, en `try/catch`: modo, sangría, ordenar claves y el texto de entrada si pesa 200 KB o menos. Si el almacenamiento falla, la página funciona igual.
- Teclado: Tab recorre entrada, estado, opciones, resultado y botones; en el modo, las flechas, Inicio y Fin cambian entre Formateado y Minificado. Dentro del cuadro de entrada Tab no inserta tabulaciones (sigue siendo la tecla para moverse, por accesibilidad). Foco siempre visible.
- Copiar: el botón dice "Copiado" dos segundos y vuelve a su texto; se avisa a lectores de pantalla.
- Sin `console.log` ni errores en consola.

### 3.2 Cómo se muestran los números

- Tamaños con una cifra decimal y coma ("1,2 KB"); bytes enteros ("850 B").
- Conteos enteros, con punto de miles si pasan de 999 ("1.250 claves").
- Líneas y columnas contadas desde 1, como en los editores.

### 3.3 Diseño visual y animación

- Fondo oscuro neutro con un acento violeta para el modo activo, el estado "JSON válido" (en verde, el único color aparte del acento) y los botones principales. Buen contraste en todo (WCAG AA, 4,5 a 1 en textos). El contorno de foco es cian, para no confundirse con el violeta.
- Tarjeta central de hasta 720 px de ancho (más ancha que las calculadoras porque el JSON se lee mejor con líneas largas), a todo el ancho en celular. Entrada arriba, opciones en una fila que se parte en celular, resultado abajo. A partir de 1100 px de ancho la tarjeta crece a 1200 px y entrada y resultado quedan lado a lado.
- Cuadros de texto monoespaciados, de 16 px para que iOS no haga zoom, con alto mínimo de 10 líneas y máximo de 60 % del alto de la pantalla.
- **Animación 3D (Three.js):** llaves y corchetes translúcidos (`{ } [ ]`), planos y dibujados solo con su contorno (8 en pantallas pequeñas y 20 en las grandes), que flotan y giran despacio detrás de la tarjeta y hacen un leve destello cuando el texto pasa de ser un JSON válido a uno con error o al revés, y al copiar el resultado con éxito. No destellan al seguir escribiendo algo válido, al cambiar las opciones ni al limpiar. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las otras herramientas.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

### 3.4 Queda fuera

El PLAN.md original no tenía una sección «Qué no es» o «Queda fuera». Lo único que declaraba fuera de alcance estaba en su tabla de riesgos (sección 6 de este documento):

- JSON5 (comentarios o comas finales): «Fuera de alcance: el proyecto es un formateador de JSON estricto, y el error lo dice con claridad. Si más adelante se quiere un modo "reparar", se agrega como opción aparte».

## 4. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Renombrar la carpeta a `json_formatter`, estructura de carpetas, `index.html` estático con entrada, opciones, resultado y estado de ejemplo, `css/styles.css` responsive y README | Hecha |
| 2 | Analizador y escritor (`js/json_tools.js`) con su prueba de valores conocidos, y la pantalla en vivo (`js/main.js`): entrada, modo, sangría, resultado y estado de error con "Ir al error". Se adelantaron de la fase 3 el orden de las claves y el tope de 2 MB | Hecha |
| 3 | Estadísticas bajo el resultado, Copiar, Descargar, Limpiar y valores recordados (el orden de las claves y el tope de 2 MB ya están hechos) | Hecha |
| 4 | Animación 3D de fondo (`js/animations.js`) | Hecha |
| 5 | Cierre: checklist de CLAUDE.md 2.11, tarjeta en el portal, fila en CLAUDE.md 2.12, prueba en celular y en GitHub Pages | Hecha (las pruebas en celular, de copiar y descargar y en GitHub Pages quedan para la persona dueña, sección 7) |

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

La fase 2 corre una prueba automática con estos casos, calculados aparte:
- `{"a":1,"b":[true,null,"x"]}` formateado con 2 espacios es:
  ```
  {
    "a": 1,
    "b": [
      true,
      null,
      "x"
    ]
  }
  ```
  y minificado vuelve a ser `{"a":1,"b":[true,null,"x"]}`. Estadísticas: 2 claves, 3 elementos, profundidad 2.
- `{"z":1,"a":{"c":2,"b":[]}}` con ordenar claves y 4 espacios conserva `[]` en una línea y queda con las claves `a` (con `b`, `c` dentro) y luego `z`.
- `[12345678901234567890, 1.50, 1e5, "é", "café"]` minificado devuelve exactamente el mismo texto: ningún número ni texto cambia.
- `{"2":"b","1":"a"}` sin ordenar conserva `"2"` antes que `"1"` (con `JSON.parse` se invertirían).
- Errores: `{"a":1,}` → línea 1, columna 8, "Sobra una coma antes de }". `{'a':1}` → línea 1, columna 2, "Las comillas deben ser dobles". `[1 2]` → línea 1, columna 4, "Falta una coma entre los elementos". `{"a":01}` → línea 1, columna 6, "Los números no pueden empezar por 0". `{"a":"sin cerrar}` → línea 1, columna 6, "Falta cerrar el texto con comillas". `{"a":1}x` → línea 1, columna 8, "Hay texto después del final del JSON". Un error en la segunda línea de `{\n"a" 1}` → línea 2, columna 5, "Faltan los dos puntos después de la clave".
- Texto vacío o solo espacios no es un error: no hay resultado y no se muestra estado.

## 6. Riesgos

| Riesgo | Manejo |
|---|---|
| Un JSON muy grande congela el celular | Tope de 2 MB con aviso, espera de 150 ms al escribir, y el analizador recorre el texto una sola vez sin expresiones regulares costosas |
| El formateador cambia el contenido (números grandes, orden de claves, escapes) | Analizador y escritor propios que conservan el texto original de cada valor; la prueba de la fase 2 lo comprueba con un caso de ida y vuelta exacta |
| El mensaje de error no ayuda a encontrar el problema | Línea y columna propias, mensaje de qué se esperaba y botón para poner el cursor en el punto exacto |
| Pegar datos sensibles (tokens, claves) | Nada sale del navegador y la página lo dice. El texto solo se recuerda en el equipo si pesa 200 KB o menos; "Limpiar" lo borra también de lo recordado |
| El portapapeles no funciona (http sin https) | Se selecciona el resultado y se avisa para copiar a mano. En GitHub Pages hay https |
| Alguien espera que se acepten comentarios o comas finales (JSON5) | Fuera de alcance: el proyecto es un formateador de JSON estricto, y el error lo dice con claridad. Si más adelante se quiere un modo "reparar", se agrega como opción aparte |
| El 3D pesa en un equipo lento | Pocas piezas, tope de cuadros, y la página funciona sin 3D |

## 7. Cierre: checklist de CLAUDE.md 2.11

Revisión técnica hecha con la aplicación corriendo, también servida desde el portal en una subcarpeta, como quedará en GitHub Pages. Fecha del cierre: sin registro en el PLAN.md original.

| Punto | Estado |
|---|---|
| Estructura como en 2.5 | Cumple. Sin `config.js` (no usa Supabase) y sin `assets/` (no hay imágenes, iconos propios ni Lottie), como permite 2.5. Además de `main.js` y `animations.js` lleva `json_tools.js` (analizador, escritor y estadísticas), que 2.5 permite al dividir la lógica, y este `PLAN.md` |
| `README.md` con título, descripción y ejecución local | Cumple, con el comando `python ../dev_server.py` |
| 360 px hasta escritorio | Cumple: sin desplazamiento horizontal desde 320 hasta 1920 px, ni con resultado, ni con error, ni con una línea de miles de caracteres. En portátil (1366×768) y en 1920×950 la página entera cabe sin desplazarse vertical, con cualquier tamaño de resultado (el contenido largo se desplaza dentro del cuadro). En celular y tableta se desplaza (ver la tabla de abajo) |
| Teclado y foco visible | Cumple: Tab recorre enlace de salto, Limpiar, entrada, modo, sangría, ordenar claves, resultado, Copiar y Descargar (los desactivados se saltan); las flechas, Inicio y Fin cambian de modo; Espacio marca la casilla; **Ir al error** se activa con Enter y deja el cursor en el carácter exacto. Dentro de la entrada, Tab sigue siendo la tecla para moverse. Todos los controles tienen contorno cian de 3 px y nombre accesible, sin ids repetidos ni referencias rotas; el modo usa `role="tablist"`, `tab` y `tabpanel`, y el estado y los avisos de copiar, descargar y limpiar se anuncian con `role="status"` |
| Sin errores en la consola | Cumple: limpia al cargar y al usar, y también con Three.js caído, con el almacenamiento bloqueado y con datos guardados dañados (JSON roto, tipos equivocados: se descarta cada campo malo por separado) |
| Rutas relativas con `./` | Cumple. Ninguna ruta absoluta; probado servido desde `/json_formatter/` y abierto desde la tarjeta del portal |
| Librerías por CDN y versiones de 2.3 | Cumple: Font Awesome 6.7.2 y Three.js 0.170.0. No se carga Lottie porque no se usa. Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el formateador |
| `prefers-reduced-motion` y pausa con pestaña oculta | Cumple: con movimiento reducido queda una imagen quieta, sin bucle y sin destello; al ocultar la pestaña el bucle se cancela y se retoma al volver. Tope de 30 cuadros por segundo comprobado y `pixelRatio` máximo 2 (lienzo de 780×1688 en una pantalla de 390×844 con ratio 2) |
| `localStorage` con prefijo y `try/catch` | Cumple: una sola clave, `json_formatter_last`, con lectura y escritura dentro de `try/catch`. El texto solo se guarda si pesa 200 KB o menos (comprobado al byte) y Limpiar lo borra |
| Código en inglés, comentarios en español, snake_case | Cumple. Sin `console.*`, TODO, `eval` ni `innerHTML`. Sin constantes, funciones ni importaciones sin uso (se dejó de exportar `MAX_DEPTH`, que solo usa `json_tools.js`). Los tres módulos pasan `node --check` |
| Agregado al portal | Cumple: tarjeta en el `index.html` de la raíz y fila nueva en la tabla 2.12 de CLAUDE.md |
| Una persona sin contexto lo entiende | Una sola pantalla con un cuadro para pegar y otro con el resultado, que aparece solo; el estado dice "JSON válido" o el error con su línea y columna y un botón que lleva hasta él; los botones desactivados dejan claro cuándo hay algo que copiar; un texto arriba explica que nada sale del navegador |

Nota de la migración: la fila «Estructura como en 2.5» describe el estado al cierre. Después se agregó `assets/icons/favicon.ico` (ver «Actualización posterior» más abajo) y, el 2026-12-04, `CONTEXTO.md` y `docs/` ocuparon el lugar de `PLAN.md` (D-15).

### Cuánto hay que desplazarse (píxeles extra de alto de la página)

Medido con la entrada vacía, con un JSON de 16 líneas de resultado y con un error en ese mismo JSON. En pantallas anchas y con un resultado largo (400 valores) la página tampoco se desplaza: el cuadro llega a su máximo y el contenido se mueve dentro de él.

| Pantalla | Vacío | JSON de 16 líneas | Con error |
|---|---|---|---|
| 320×640 | 550 | 620 | 513 |
| 360×740 | 283 | 490 | 357 |
| 390×844 | 182 | 388 | 255 |
| 768×1024 | 31 | 218 | 82 |
| 1366×768 | 0 | 0 | 0 |
| 1920×950 | 0 | 0 | 0 |

En celular y tableta, con un resultado muy largo la página crece hasta el 60 % del alto de la pantalla por cuadro y el resto se desplaza dentro del cuadro.

Además:
- **Exactitud:** el analizador y el escritor pasan los valores de comprobación de la sección 5 y unas 70 variantes más (cada tipo de error con su línea y columna, saltos `\r\n` y `\r`, emojis, claves repetidas y ordenadas, ida y vuelta exacta, 1000 niveles de anidación). Un JSON de 5,5 MB se analiza en 139 ms.
- **Contenido intacto:** `12345678901234567890`, `1.50`, `1e5`, `"é"` y el orden de `{"2":..,"1":..}` salen exactamente como entraron.
- **Contraste de colores (WCAG AA):** todos los textos superan 4,5 a 1 (el más bajo, el texto atenuado sobre la pestaña, da 6,3). El foco, los bordes de los controles y el acento superan 3 a 1 (el más bajo, el borde de los controles sobre la tarjeta, da 4,0).
- **Límites:** 2 MB de entrada (probado al byte y con texto de varios bytes por carácter) y 20.000 líneas mostradas; por encima, un aviso, con Copiar y Descargar entregando el resultado completo.
- **Sin secretos ni datos personales:** el proyecto no usa claves, servidores ni cuentas. Nada de lo que se pega sale del navegador y ningún ejemplo con datos reales queda en los archivos.
- **Cuidado al probar:** si se sirve otra carpeta en el mismo puerto de `localhost`, el navegador puede mostrar archivos guardados de la carpeta anterior. `dev_server.py` no tiene este problema porque no deja guardar copias.

### Pruebas que solo se pueden hacer a mano

1. En **uno o dos celulares** (uno con iPhone si es posible): pegar un JSON desde el menú del teléfono, mirar que el teclado no tape los cuadros, usar **Ir al error**, cambiar de modo y tocar **Copiar** y pegar en otra aplicación. Mirar que el fondo se vea fluido.
2. **Copiar y descargar de verdad:** comprobar que **Copiar** deja el resultado en el portapapeles (en el navegador de pruebas el portapapeles no se pudo usar y entró el aviso "Copia a mano") y que **Descargar** guarda `resultado.json` donde esperas.
3. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/json_formatter/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https).
4. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
5. **Comparar con un JSON real tuyo:** pegar una respuesta de una API o un archivo de configuración, formatearlo y compararlo con otra herramienta; el contenido debe ser idéntico salvo los espacios.
6. Probar con un JSON de más de 1 MB en el celular: debe responder en pocos segundos o avisar que el resultado es demasiado largo para mostrarlo.

Si estas pruebas a mano se hicieron y con qué resultado: sin registro en el PLAN.md original.

### Actualización posterior: favicon y copyright

Se agregó el favicon de la marca (`assets/icons/favicon.ico`, enlazado en el `<head>`) y el pie de copyright con el texto de CLAUDE.md 2.16. El pie suma unos 30 px de alto (el doble de línea en pantallas muy angostas, donde el texto se parte en dos), así que los píxeles de desplazamiento medidos antes en este documento aumentan en esa medida. En 1366×768 y 1920×950 la página sigue cabiendo entera sin desplazarse.

## 8. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-09 | Proyecto agregado al repositorio con su `PLAN.md` (commit `6eab36e`) |
| 2026-10-10 | Cambios en el proyecto y en su `PLAN.md` (commit `227b178`); sin registro en el PLAN.md original de qué cambió ese día. La «Actualización posterior: favicon y copyright» no tiene fecha propia |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-15) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-16) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-06 | Fase 5 del encargo 2 aprobada por el titular («Aprobado») para code_formatter, generator_barcodes_qr, json_formatter y text_diff: `tests/` con el ejecutor y el lanzador de la fase 2 idénticos byte a byte; pruebas de los módulos de lógica contra los valores de comprobación ya documentados (code_formatter y generator_barcodes_qr, arquitectura 4.6; json_formatter, valores de la fase 2 del plan; text_diff, arquitectura 4.7) y de `main.js` por la página real en un `iframe` (método de las fases 3 y 4), con `localStorage`, límites y control negativo en los bordes. Además: en generator_barcodes_qr, que nunca se guardan la clave del Wi-Fi, los datos del contacto ni el número de WhatsApp, y el QR contra el ejemplo público de referencia y las tablas (versiones 1, 7, 10, 27 y 40); en code_formatter, cadenas, comentarios, atributos y contenido de `pre`, `script` y `style` intactos, y formatear dos veces no cambia nada; en json_formatter, números grandes, orden de claves y escapes conservados, y errores con línea y columna; en text_diff, texto mostrado tal cual y formato `diff` unificado. `globalThis` en lugar de `window` y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías; informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar, la lista real de `tests/` y «Última actualización» al día; lecciones de la fase 4 (constantes alteradas en ±1, conexión de los módulos con la página, total que sube al registrar archivos). Queda fuera: cambiar el comportamiento, `js/texts.js`, CSP, la lectura con celular real (del titular) y librerías nuevas (Thiago propone cómo comprobar el QR dentro del stack, CLAUDE.md 2.2); un fallo real es un hallazgo y reorganizar código para probarlo necesita aprobación (G.1.3). Criterios: `run_tests.py` sale con 0 y `PASS n/n`; alterar una regla clave, también en ±1, hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; paquete minificado idéntico tras formatear y traducir; privacidad del generador probada; informes en `docs/pruebas/`; documentos sin contradicciones |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba la propuesta técnica de Thiago con sus recomendaciones en las cinco dudas («Aprobado»): (1a) `// deno-fmt-ignore` sobre `ECC_CODEWORDS_PER_BLOCK`, `BLOCK_COUNTS` y `CODE128_PATTERNS` de generator_barcodes_qr; (2a) el parámetro sin usar de `qr_encoder.js` (línea 414) pasa a llamarse `_x`, en el commit de `globalThis`; (3a) la prueba fija que el último contenido del generador se guarda con 2.048 caracteres o menos, como hace hoy el código, y la diferencia con «2 KB» de D-03 queda como H-gen-1 para una fase futura; (4a) `CREDITS.md` del generador añade el tutorial de Thonky como referencia de los valores de prueba; (5a) la cabecera `@@ -1,1 +1,1 @@` de text_diff queda como observación. El QR se comprueba con valores fijos y un lector propio en `tests/` (opción B). Tareas de la implementación, que la propuesta dejó sin verificar: las pruebas completas, los casos grandes de text_diff y sus tiempos (límite de un segundo, mejor de tres corridas; si falla, es un hallazgo), el PNG módulo por módulo, los topes con su ±1, la traducción de comentarios y el control negativo de la comparación de paquetes. Thiago prepara el texto exacto de la sección de calidad de la arquitectura, que se aprueba antes de escribirse |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba el texto exacto de Thiago para la sección de calidad de las cuatro arquitecturas (`docs/03-arquitectura.md`), con sus recomendaciones en las cuatro dudas («Apruebo»): (1a) el control negativo nombra las reglas que se rompen; (2a) la ruta de Deno se añade a la sección 6 de `CONTEXTO.md` en el commit de documentos de la fase; (3a) la consecuencia de D-16 de code_formatter, que dice que los comentarios citan «PLAN» cuando ya citan `03-arquitectura.md`, se anota como desfase para el cierre; (4a) la cabecera `@@ -1,1 +1,1 @@` queda como está escrita. Thiago escribe ese texto antes de que empiece Damián |
| 2026-12-06 | Fase 5 del encargo 2: el titular aprueba los textos de cierre de los documentos («Aprobado»): en las cuatro arquitecturas, una nota bajo «Falta comprobar al implementar» que remite a los informes de Violeta y deja la desconexión física de la red para el titular; en la del generador, además, la frase de `CREDITS.md` (ZXing, y Thonky quitado por su licencia CC BY-NC 4.0) y la cifra real del lector de QR (612 líneas). Thonky sigue nombrado solo como origen del ejemplo `HELLO WORLD` (sección 4.6 y cabecera de `tests/qr_encoder.test.js`). Ratifica los textos que Damián escribió: la frase de pruebas y Deno en la sección 6 de los cuatro `CONTEXTO.md`, la línea de brechas de json_formatter, la frase de la lista real de `tests/` en las cuatro arquitecturas y la nota del desfase de D-16 en el `CONTEXTO.md` de code_formatter |
| 2026-12-06 | Fase 5 del encargo 2 cerrada por el titular («Aprobado»): 426 pruebas en verde en los cuatro proyectos (json_formatter 65, code_formatter 113, text_diff 82, generator_barcodes_qr 166), una sola vuelta de corrección (H-01 a H-03 de Violeta, pruebas nuevas) y cada criterio de aceptación con evidencia en los informes de `docs/pruebas/` del 2026-12-06 (fase 5, vuelta 1 y cierre documental). Para una fase futura (se decide al plantearla): H-05, el desplazamiento de «Ir al error» de json_formatter y code_formatter no se ejecuta en ninguna prueba; H-07, el lanzador termina con «tiempo agotado» y sin el nombre de la prueba cuando una prueba se queda esperando, y un archivo de prueba sin registrar no se ejecuta sin aviso; el comentario de la primera línea de `code_formatter/css/styles.css` dice «JSON válido», resto de json_formatter; los sobrevivientes del control negativo aceptados como equivalentes o declarados en la arquitectura; H-gen-1 sigue abierto en el generador. Pendiente del titular, con equipo real: celular real, GPU real con el 3D, lector de pantalla y la red desconectada de verdad |
| 2026-12-19 | Arquitectura (`docs/03-arquitectura.md`): la lista «Falta comprobar al implementar» se sustituye por tres bloques (comprobado con frase propia en un informe; sin mención propia en los informes; sigue sin comprobar), y la nota del 2026-12-06 se marca «REEMPLAZADO (2026-12-19)», como pide `GUIA_PROYECTOS.md` (F.1.5). El titular autoriza ponerla al día («Sí, autorízalo»), elige ese criterio para once arquitecturas («Tres bloques, y corrige password_generator»), autoriza marcar la nota («Sí, autorízalo») y aprueba el texto («Sí, apruébalos») |
| 2026-12-19 | El titular encarga el control negativo de cada tope de 3.4, hecho después del cierre en copias («Opción 2»): las 8 alteraciones de los 4 topes hacen caer la suite (`docs/pruebas/2026-12-19-control-negativo-topes.md`). Autoriza preparar el texto para pasarlo a «Comprobado» en la arquitectura («Sí, autorízalo») y lo aprueba («Aprobado») |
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
