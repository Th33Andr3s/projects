# Prueba de la vuelta 3 de la fase 2 del encargo de textos legales (2026-12-22)

Informe de Violeta. Cuarta prueba de la fase 2, la última. Cubre las correcciones C-1 a C-8 de los textos legales y los dos Bajos de CSS (B-2 y B-3), en los commits de Damián `1926afd`, `ee6c84c` y `b5af39e` (y `504fb49`, solo documentos), contra el anexo corregido de los planes (commit `70ddd73`). Sigue los informes `2026-12-22-textos-legales-fase-2-prueba.md`, `...-vuelta-1-prueba.md` y `...-vuelta-2-prueba.md`, y vive en `calendar` por la misma razón (F.1: una sola fuente). `book_life` queda fuera.

Vía ligera, sobre `main`, con el árbol limpio al empezar. El único archivo de producto que cambió entre `70ddd73` y `HEAD` son los 30 `terms.html` y `privacy.html`, 12 `css/styles.css` y 14 `CONTEXTO.md` (56 archivos; ningún `.js`, `tests/` ni documento de planes).

## 1. Resumen

**Veredicto:** las correcciones C-1 a C-8 están **bien aplicadas** (30 de 30 páginas iguales al anexo) y los dos ajustes de CSS **no cambian nada**. Pero encontré **un error nuevo, E-005 (Bajo)**, causado por el texto de C-7: en `pdf_to_md/privacy.html`, con la ventana a 320 px y la letra al 200 %, la palabra «decodificadores).» se sale de la tarjeta (llega a 305,2 px con la tarjeta terminando en 289 px). La prueba de desborde existente no lo ve. Dejé una prueba mía que lo reproduce y comprobé en una copia que una regla de CSS lo arregla. **Por eso la suite oficial de `pdf_to_md` hoy da `FAIL 1/215`** (la prueba mía); las otras 13 pasan enteras. E-002 persiste (fuera de alcance).

- **Comprobado, textos:** mi programa (independiente del de Damián) compara las 30 páginas con el anexo de los 14 planes, que es idéntico en los 14 (una sola suma de comprobación). 30 de 30 iguales, incluidas las variantes (C-1 en `pdf_to_md` y portal, C-2 en el portal, C-5 ausente donde no se guarda nada, C-6 con «esta web no guarda nada»). El mismo programa sobre el árbol de `70ddd73` (texto viejo) marca las 30 como distintas, y en una copia, al devolver cada corrección una por una, marca exactamente esa página (12 de 12).
- **Comprobado, C-8:** con el código real de `quotes_and_bills` (módulo de Deno, con datos ficticios): `wa.me` lleva el teléfono del cliente si lo tiene (y queda `wa.me/?text=` si no), el `mailto:` lleva el correo del cliente si lo tiene (y `mailto:?subject=` si no) y la fecha («Válida hasta» o «Vence») solo aparece si el documento la tiene. 4 casos, todos como dice el texto.
- **Comprobado, B-2 y B-3:** 11 hojas de las webs, ordenadas, con las mismas reglas y las mismas declaraciones antes y después, y 0 reglas de una línea. El portal solo pierde la regla `.legal_card .copyright` (que no se usa: ninguna de sus páginas lleva esa clase). Y el diseño es idéntico: 240 de 240 huellas de rectángulos iguales entre el árbol con el texto nuevo y el CSS viejo (`1926afd`) y el actual, a 320 y 360 px, con la letra al 100 % y al 200 %, en claro y oscuro.
- **Comprobado, sin regresión:** 2.025 de 2.026 pruebas de las suites pasan; 0 desbordes por `scrollWidth` en 600 combinaciones y 0 por rectángulos en 240; bots de contraste, teclado y recursos sin hallazgos.

Conteos (cada fila es un tipo de comprobación; una «ejecución» es una prueba, una página, una combinación o una alteración, según la fila):

| Comprobación | Ejecutadas | PASAN | FALLAN | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Suites de las 14 webs (comando oficial `python tests/run_tests.py`), con mis 7 pruebas nuevas | 2.026 | 2.025 | 1 (E-005) | 0 | 0 |
| `deno fmt --no-config --check` (25 archivos) y `deno lint --no-config` (20) en `pdf_to_md`, con mis pruebas | 2 | 2 | 0 | 0 | 0 |
| `deno fmt` y `deno lint` en las otras 13 webs | 0 | 0 | 0 | 0 | 26 (sus `js/` y `tests/` no cambiaron; comprobado con `git diff --name-only`) |
| Texto de las 30 páginas contra el anexo (mi programa) | 30 | 30 | 0 | 0 | 0 |
| Control del programa de texto: árbol viejo (debe marcar las 30) | 30 | 30 marcadas | 0 | 0 | 0 |
| Control del programa de texto: una corrección devuelta cada vez, en una copia | 12 | 12 marcaron esa página y solo esa | 0 | 0 | 0 |
| Estructura y afirmaciones de las 30 páginas (mi programa de la fase) | 1 | 1 | 0 | 0 | 0 |
| Un solo `mailto:` por párrafo y ningún correo suelto (30 páginas) | 30 | 30 | 0 | 0 | 0 |
| C-8 contra el código de `quotes_and_bills` (4 casos de teléfono, correo y fecha) | 4 | 4 | 0 | 0 | 0 |
| Hojas de estilo, regla por regla, antes y después (14 webs y portal) | 15 | 15 (14 iguales y el portal solo sin `.legal_card .copyright`) | 0 | 0 | 0 |
| Desborde por `scrollWidth`: 30 págs × 2 esquemas × 5 anchos × 2 escalas | 600 | 600 | 0 | 0 | 0 |
| Desborde por rectángulos de texto: 30 págs × 2 esquemas × 2 anchos × 2 escalas | 240 | 240 | 0 | 0 | 0 |
| Huella de diseño, CSS viejo contra CSS actual (con el mismo texto): 30 págs × 2 esquemas × 2 anchos × 2 escalas | 240 | 240 iguales | 0 | 0 | 0 |
| Texto fuera de su tarjeta (30 págs × 3 casos) | 90 | 89 | 1 (E-005) | 0 | 0 |
| Mismo barrido sobre el árbol de antes de C-7 (`70ddd73`) | 90 | 90 | 0 | 0 | 0 |
| Bot de contraste (30 páginas × 2 esquemas) | 60 | 60 | 0 | 0 | 0 |
| Bot de teclado | 30 | 30 | 0 | 0 | 0 |
| Bot de recursos y consola | 30 | 30 | 0 | 0 | 0 |
| Bot de diseño adaptable (receta 1.2) | 30 | 27 | 3 (solo solapes, O-3) | 0 | 0 |
| Control negativo de mis pruebas nuevas, en una copia (1 sin alterar y 11 alteraciones) | 12 | 12 se comportaron como se esperaba | 0 | 0 | 0 |
| E-002 (reproducción en copia) | 1 | 1 sigue cayendo | 0 | 0 | 0 |

Notas de la tabla:
- 2.026 = 1.811 de las otras 13 webs (calendar 209, code_formatter 135, financial_calculator 68, generator_barcodes_qr 188, json_formatter 87, materials_calculator 65, measurement_calculator 71, password_generator 189, quotes_and_bills 168, random_generator 149, text_diff 104, to_do_list 142, warehouse_dashboard 236) más 215 de `pdf_to_md` (208 que había y 7 mías). Las 13 cifras coinciden con las de Damián.
- Mis 7 pruebas: 2 nuevas en `pdf_to_md/tests/violeta_legal_claims.test.js` (C-7) y 5 en `pdf_to_md/tests/violeta_text_zoom.test.js` (4 de zoom y 1 de control). Pasan 6; la de 320 px al 200 % falla por E-005.
- Las 3 fallas del bot adaptable son las de siempre (O-3): `password_generator` (5 combinaciones con solape), `pdf_to_md` (10) y `warehouse_dashboard` (5), todas en `terms.html`, el `h2` de arriba contra un enlace con relleno vertical. Hoy 20 combinaciones, antes 22. Desborde, texto cortado, fuera de ventana y objetivos pequeños: 0 en las 30 páginas.

## 2. Estado de errores anteriores

| Id | Estado | Comprobación |
|---|---|---|
| E-001 | **CORREGIDO** (sin regresión) | 0 de 600 combinaciones desbordan por `scrollWidth` y 0 de 240 por rectángulos, en las 30 páginas |
| E-002 | **PERSISTE** (fuera del alcance, ya en la lista de pulido como Bajo) | En una copia de `pdf_to_md`, con `legal_pages.test.js` movido después de `pdf_reader.test.js` en `tests/index.html`: `FAIL 2/216: ...; uncaught: aborted` (la segunda es E-005). `js/pdf_reader.js` no cambió |
| E-003 | **CORREGIDO** | `warehouse_dashboard`: 0 de 240 por rectángulos y 0 de 90 en el barrido de tarjeta; su suite da `PASS 236/236` |
| E-004 | **CORREGIDO** | Las pruebas de `warehouse_dashboard` siguen pasando, sin cambios en esa web en esta vuelta (comprobado con `git diff`). No repetí el control negativo de la vuelta anterior |

## 3. Errores

### E-005 — `pdf_to_md/privacy.html`: «decodificadores).» se sale de la tarjeta a 320 px con el texto al 200 %

- **Severidad:** Bajo. Mismo criterio que E-001 y E-003: 320 px está por debajo del mínimo de 360 px de `CLAUDE.md` 1.5, pero D.3 (obligatoria) pide que el texto escale al 200 % sin romper la pantalla, y aquí una palabra queda fuera de la tarjeta y toca el borde de la ventana. Es una **regresión de esta vuelta**: el árbol de antes de C-7 (`70ddd73`) da 0 en el mismo barrido.
- **Dónde:** `pdf_to_md/privacy.html`, sección 4 (terceros), viñeta de jsDelivr. El texto de C-7 añadió la palabra «decodificadores)», que mide 240,2 px a esa letra, y la viñeta tiene 199 px de ancho.
- **Cómo se encontró:** mi barrido de «texto fuera de su tarjeta» (misma medida de las vueltas anteriores). Lo reproduje con el árbol de `1926afd` (texto nuevo, CSS viejo) y con `HEAD`; con `70ddd73` no ocurre.
- **Pasos para reproducir:**
  1. Abrir `pdf_to_md/privacy.html` con la ventana a 320 px de ancho.
  2. Poner el tamaño de letra de la raíz al 200 % (por ejemplo, `document.documentElement.style.setProperty('font-size','200%','important')`).
  3. Medir el borde derecho de cada línea de texto contra el borde derecho de `article`.
- **Esperado:** todo el texto dentro de la tarjeta (borde derecho de `article` = 289 px) y de la ventana (305 px).
- **Obtenido:** la línea de «decodificadores).» llega a 305,2 px (16 px fuera de la tarjeta y 0,2 px fuera de la ventana). A 360 px con el 200 % la palabra también es más ancha que la viñeta, pero cae dentro de la tarjeta (329 px). A 100 % no ocurre.
- **Frecuencia:** siempre (2 de 2 corridas independientes, en `1926afd` y en `HEAD`; claro y oscuro tienen el mismo diseño).
- **Evidencia:** la prueba `legal pages at 320 px with the text at 200 %: no line of text leaves its card` (mía, nueva) cae con el mensaje de la línea. La prueba `legal pages at 320 px with the text at 200 %: no horizontal overflow` de Damián (la de `scrollWidth`) sigue en verde, y el bot de diseño adaptable tampoco lo marca: 305,2 px se redondea a 305 y no hay barra de desplazamiento.
- **Causa raíz:** comprobada. En una copia con `.legal_card li { overflow-wrap: anywhere; }` al final de `pdf_to_md/css/styles.css`, la medida da 0 líneas fuera de la tarjeta en las 6 combinaciones (2 páginas × 3 casos) y la suite da `PASS 215/215`. Sin esa regla, `FAIL 1/215`.
- **Corrección propuesta (no la hice, es producto):** esa regla en `pdf_to_md/css/styles.css`; o bien acortar o reformular la frase de C-7 (eso exige texto aprobado, por lo que la regla es el camino corto). El resto de las webs no tiene hoy el defecto (barrido de 90, 0 fuera), pero tampoco tienen una prueba que lo vigile (ver sección 6).
- **Prueba de regresión:** `pdf_to_md/tests/violeta_text_zoom.test.js` (4 pruebas de zoom y 1 de control), ya escrita.
- **Estado:** abierto.

### Observaciones (no son errores)

- **O-12. La viñeta se comporta igual de rara con «documentación» (Informativo).** En la misma página y combinación, la palabra «documentación» (219,4 px) también es más ancha que la viñeta (199 px), pero llega a 284,4 px, dentro de la tarjeta (289 px): invade el relleno de la tarjeta, no la sobrepasa. Mi prueba no lo marca por su criterio (borde de la tarjeta, no de la viñeta); lo anoto por si Antonella quiere el criterio más estricto (el de `warehouse_dashboard`, que mide contra el área de contenido). Con la regla de E-005 también desaparece.
- **O-13. El bot de diseño adaptable no mide contra la tarjeta (Informativo).** Marca «fuera de ventana» pero no «fuera de tarjeta»; por eso E-005 le pasa. No cambio la receta: no es un defecto suyo, es su alcance.
- **O-3 (persiste), O-7 y O-8 (sin cambios):** los solapes del bot adaptable (ahora 20), el título partido por `overflow-wrap: anywhere` y el desborde al 300 %.
- **O-10 (sin cambios):** nombres de las pruebas de `warehouse_dashboard` que dicen «no horizontal overflow». Pulido.
- **Frases de C-7 y de C-5 leídas, no comprobadas.** C-7 dice que el navegador pide a jsDelivr las tablas de caracteres, las fuentes y el decodificador de pdf.js: lo leí en `pdf_reader.js` (opciones `cMapUrl`, `standardFontDataUrl` y `wasmUrl` de `getDocument`) y mi prueba nueva vigila que el código y la página sigan diciéndolo, pero no lo comprobé en un navegador con red ni con un PDF de otro alfabeto. C-5 («todas las webs de este sitio comparten la misma dirección») es cierta por la regla 2.7 de `CLAUDE.md` (todas bajo `https://<usuario>.github.io/projects/`); no la probé en la web publicada.

### Lo que dice el informe de Damián, contra lo que medí

| Afirmación de Damián | Lo que comprobé |
|---|---|
| 30 archivos con C-1 a C-8; las frases están en el anexo, salvo 4 que difieren a propósito | Igual: 30 de 30 iguales al anexo con mi propio programa, incluidas las 4 variantes |
| Un solo `mailto` por párrafo | Igual (30 de 30) |
| `exit=0` y las cifras de las 14 suites | Igual en las 14 (`pdf_to_md` 208 sin mis pruebas) |
| 11 hojas con 0 reglas de una línea y las mismas reglas | Igual (14 de 14 iguales, más el portal sin la regla quitada) |
| «No verificado: cómo se ven las páginas en el navegador» | Lo verifiqué: aquí salió E-005 |
| «Pasé `deno fmt` en `pdf_to_md` (24 archivos)» | Con mis dos archivos de prueba son 25 y siguen sin diferencias |
| «Sin choque entre `CLAUDE.md` del proyecto y la guía» | Igual: no vi ninguno |

## 4. Bots del catálogo

Misma selección que en las vueltas anteriores (tipo Web: secciones 5, 6, 10 y 15; señal «documentación»). Leí «Cómo elegir» de `pruebas.md` y me guié por las recetas de la vuelta anterior; no releí el `README.md` del catálogo ni las fichas. Ninguna receta cambió.

| Bot | Receta | Resultado |
|---|---|---|
| BotDeContraste | Sin cambios | 60 ejecuciones, 0 fallos |
| BotDeNavegaciónPorTeclado | Sin cambios | 30 páginas, 0 hallazgos |
| BotDeDetecciónDeRecursosFaltantes | Sin cambios | 30 páginas, 0 hallazgos (2 páginas ven 3 peticiones y las otras 28, 2) |
| BotDeRevisiónDeDiseñoAdaptable | Sin cambios (1.2) | 27 de 30; las 3 con solapes de área tocable (O-3) |
| BotDeAnálisisEstático | Sin cambios | Solo en `pdf_to_md` (donde escribí pruebas): 0 diferencias y 0 advertencias |
| BotDeEjecuciónDePruebas | Sin cambios | 14 suites, 2.025 de 2.026 (E-005) |
| BotDePruebaDeRegresión | Sin cambios | Reglas de las hojas y huellas de diseño antes y después |

**Descartados.** Los mismos de las vueltas anteriores: comparación de capturas (no hay referencia aprobada), rendimiento, otros navegadores, SEO, seguridad y dependencias (la entrega no añade código de producto ni dependencias; solo texto y formato de CSS).

## 5. No cubierto

- **Zoom real del navegador** (página o texto al 200 % y 400 %), Firefox, Safari, celular real, lector de pantalla, impresión, Lighthouse y las páginas publicadas: no los probé. Simulé el 200 % con la letra de la raíz.
- **Pruebas de extremo a extremo de `pdf_to_md` (`tests/e2e`):** no las ejecuté; no leen estos textos.
- **Que el navegador pida de verdad a jsDelivr los archivos de apoyo de pdf.js (C-7):** no lo comprobé con red ni con un PDF de otro alfabeto; solo el código y el texto, y que sigan alineados.
- **Revisión legal de los textos:** es del titular.
- **`CONTEXTO.md`, planes y arquitecturas:** los leí solo lo necesario. Doy abajo (dudas) lo que mis pruebas nuevas dejan desactualizado en `pdf_to_md/docs/03-arquitectura.md`.
- **Las otras 13 webs frente al defecto de E-005:** hoy no lo tienen (0 de 90), pero solo `warehouse_dashboard` y ahora `pdf_to_md` tienen una prueba permanente que mire el borde del texto. El portal no tiene `tests/`.
- **Anchos entre 320 y 360 px con el barrido de rectángulos:** solo 320 y 360.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: poner en las otras 12 webs con `tests/` (todas menos `pdf_to_md` y `warehouse_dashboard`) la prueba de «ninguna línea de texto sale de su tarjeta» a 320 y 360 px, con la letra al 100 % y al 200 %, copiando `pdf_to_md/tests/violeta_text_zoom.test.js`. Puede tomar unos 40 minutos (estimado, no medido). Sirve para que un texto legal o una frase nueva con una palabra larga no vuelva a salirse de la tarjeta sin que ninguna suite caiga (hoy solo las dos webs citadas la vigilan; el barrido que corrí es un programa mío, no permanente).

> Recomiendo esta prueba: revisión de las páginas legales en un celular real y con el zoom del navegador al 200 % y al 400 %, en Chrome y en Firefox. Puede tomar unos 30 minutos (estimado, no medido). Sirve para confirmar D.3 y W-25 con un navegador real.

> Recomiendo esta prueba: conversión real en `pdf_to_md` de un PDF con otro alfabeto (por ejemplo, con texto en cirílico o en chino) mirando la red del navegador. Puede tomar unos 20 minutos (estimado, no medido). Sirve para comprobar la frase de C-7 («el nombre de lo que se pide puede dejar ver un rasgo técnico del documento»), que yo solo leí en el código.

> Recomiendo esta prueba: abrir las páginas publicadas desde un celular real con los enlaces del pie, y revisión con lector de pantalla real (NVDA o TalkBack). Puede tomar unas 2 horas (estimado, no medido). Sirve para rutas relativas con `/projects/` en la web real y para nombres accesibles.

## 7. Dudas para Antonella

1. **E-005.** Con un Bajo abierto causado por C-7, ¿se corrige antes de cerrar la fase (una regla de CSS en `pdf_to_md/css/styles.css`, comprobada en una copia) o va a la lista de pulido? Si se corrige, es un encargo corto de Damián y una prueba mía de comprobación (la prueba ya existe y pasa con la regla). Recomiendo corregirlo: D.3 es obligatoria y la regla no cambia ningún texto aprobado.
2. **La suite de `pdf_to_md` hoy da `FAIL 1/215`.** Es a propósito: la prueba mía documenta E-005. Hasta que se corrija (o hasta que decidas dejar la prueba fuera), el comando de cierre de esa web no queda en verde.
3. **Documentos que mis pruebas nuevas dejan desactualizados** (son tuyos y de Thiago; no los toqué): `pdf_to_md/docs/03-arquitectura.md`, línea 1107 («`violeta_legal_claims.test.js` (8 pruebas …)» ahora son 10, y la prueba nueva compara además lo que dice la privacidad de los archivos de apoyo de pdf.js con `pdf_reader.js`); la línea 1105 sobre el orden de `TEST_FILES` ahora tiene un archivo más (`violeta_text_zoom.test.js`, después de `violeta_legal_claims.test.js`); y cualquier cifra de pruebas de `pdf_to_md` (208 pasa a 215) en `CONTEXTO.md` y en los planes.
4. **Cierre de la fase 2.** Con E-001, E-003 y E-004 corregidos, E-002 en pulido y E-005 por decidir, la puerta L.2 ya tiene revisión independiente de código y de seguridad hecha antes de esta vuelta. Falta la verificación manual en un navegador real, que es del titular.

## 8. Lecciones

- Una prueba de «no hay barra de desplazamiento» no ve una palabra que se sale por 0,2 px: la página se redondea a píxeles enteros. Para vigilar «el texto cabe», mide el borde derecho de cada línea de texto contra el de su tarjeta, no `scrollWidth`.
- Un texto nuevo que añade una palabra larga y sin guiones («decodificadores)») puede romper una página que antes cabía. Tras cambiar un texto legal, repite el barrido de texto fuera de la tarjeta a 320 px con la letra al 200 %.
- Cuando una receta o una prueba mide contra la ventana pero no contra su contenedor (aquí, el bot de diseño adaptable), el resultado limpio no dice nada de la tarjeta; hay que decirlo en lo que «no cubre».
- Comparar texto aprobado con las páginas con un programa propio (que lee el anexo y arma lo esperado) y comprobar que ese programa falla en el árbol viejo y al devolver cada corrección sola es más rápido y más fiable que leer 30 diffs a ojo.

## 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, en tres lecturas, por la ruta exacta con `..`. `docs/06-lecciones.md`: 1 a 179 de 179. Catálogo: «Cómo elegir» de `pruebas.md` (el `README.md` del catálogo y las fichas no los releí; no cambia nada para esta vuelta).

Aplicadas: 0, 1, 2, A.3, F.1, F.2, F.7, H.1 a H.7, D.3, W-12, W-13, W-25, W-54, J.2 a J.4, M.3, M.5 y la plantilla 20.5.

`CLAUDE.md` de la raíz: leído entero. Choque entre una regla del proyecto y la guía: ninguno.

Documentos del encargo: el informe de Damián entero, mi informe de la vuelta 2 entero, el documento de correcciones C-1 a C-8 entero, los diffs de `1926afd` (30 archivos), de `ee6c84c` y de `b5af39e` (estadísticas y las diferencias de texto de `calendar`, `pdf_to_md`, `quotes_and_bills` y el portal), y el diff del plan de `calendar` de `70ddd73`. No releí los informes de la revisión independiente: me bastó el documento de correcciones, que cita su evidencia.

## 10. Archivos y commits

**Pruebas nuevas o cambiadas (dentro de `pdf_to_md/tests/`):**
- `pdf_to_md/tests/violeta_text_zoom.test.js` (nuevo, 5 pruebas: E-005).
- `pdf_to_md/tests/violeta_legal_claims.test.js` (2 pruebas más: C-7).
- `pdf_to_md/tests/index.html` (registra el archivo nuevo, después de `violeta_legal_claims.test.js`; el orden importa por E-002).

**Informe:** este archivo, `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-3-prueba.md`.

**Recetas:** ninguna creada ni cambiada.

**Programas y registros** (carpeta temporal, no versionados): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/violeta_v4/` (`violeta_text_check4.py`, `mut_text.py`, `mut_pdf.py`, `css_equiv.py`, `c8_probe.ts`, `probe_words.py`, `probe_li.py`, `sweep_*.py`, `run_all1.sh`, `run_bots.sh`, y `logs/` y `bots/`).

**Procesos:** lancé las 14 suites con su lanzador, un servidor local (`http.server`, puerto 8432), dos Chrome sin ventana (9333 y 9334) y los de los barridos y de las copias de control. Los cerré por su identificador y comprobé por línea de comandos que no queda ninguno; borré los perfiles y las copias temporales. Usé Python, Chrome 159 y Deno 2.9.8 del equipo (los del proyecto). No descargué nada. Los procesos de Chrome y Deno que ya había al empezar no son míos y no los toqué.

— Violeta · Testing y auditoría
