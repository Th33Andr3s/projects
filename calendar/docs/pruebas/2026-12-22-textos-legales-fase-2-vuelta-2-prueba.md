# Prueba de la vuelta 2 de la fase 2 del encargo de textos legales (2026-12-22)

Informe de Violeta. Tercera prueba de la fase 2. Cubre la corrección de E-003 y E-004 en `warehouse_dashboard` y la frase de las 14 arquitecturas, y que nada de lo que pasaba se rompió en las 14 webs y el portal. Commits de Damián probados: `e990d45` y `cdddf61` (y `436f031`, solo documentos). Sigue los informes `2026-12-22-textos-legales-fase-2-prueba.md` y `2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md`, y vive en `calendar` por la misma razón (F.1: una sola fuente). `book_life` queda fuera.

Vía ligera. Probé sobre `main`, con el árbol limpio al empezar. No escribí pruebas nuevas: las de E-003 y E-004 ya existen (`warehouse_dashboard/tests/violeta_text_zoom.test.js`, de la vuelta anterior) y no encontré un caso que ni esas ni las de Damián cubran.

## 1. Resumen

**Veredicto:** E-003 y E-004 están **corregidos**, E-001 sigue corregido y no se rompió nada de lo que pasaba. No hay errores nuevos. E-002 persiste (fuera de alcance). Anoto dos observaciones informativas (O-10 y O-11).

- **Comprobado, E-003:** con el árbol anterior (`e990d45~1`) reproduje el desborde (2 combinaciones de 240, `warehouse_dashboard/terms.html`, 320 px al 200 %, el `h1` llega a 306,8 px con la ventana en 305, en claro y oscuro: las mismas cifras de mi informe anterior). Con el árbol actual, 0 de 240, y 0 de 90 en el barrido de texto fuera de su tarjeta.
- **Comprobado, E-004:** en una copia, quité la corrección entera y cada regla por separado, y añadí 8 alteraciones (cajas anchas en el título, un `h2`, un párrafo, un elemento de lista y un enlace del pie). Las 11 hicieron caer la suite de `warehouse_dashboard` y la copia sin alterar dio `PASS 236/236`. Antes, las mismas alteraciones del título y del `h2` daban `PASS 230/230`.
- **Comprobado, sin regresión:** el único archivo de producto que cambió es `warehouse_dashboard/css/styles.css` (2 líneas). A 100 % de letra el diseño es idéntico antes y después (120 de 120 huellas). A 200 % solo cambian las 4 combinaciones de `warehouse_dashboard` a 320 px, que son las del arreglo.
- **Comprobado, documentos:** las 14 arquitecturas traen la frase nueva una sola vez y ninguna conserva la vieja. La de `warehouse_dashboard` lista `violeta_text_zoom.test.js`.

Conteos (cada fila es un tipo de comprobación; una «ejecución» es una prueba, una página, una combinación o una alteración, según la fila):

| Comprobación | Ejecutadas | PASAN | FALLAN | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Suites de las 14 webs (comando oficial `python tests/run_tests.py`) | 2.019 | 2.019 | 0 | 0 | 0 |
| `deno fmt --no-config --check` y `deno lint --no-config` (14 webs × 2) | 28 | 28 | 0 | 0 | 0 |
| Texto de las 30 páginas contra el anexo aprobado (mi programa) | 30 | 30 | 0 | 0 | 0 |
| Estructura y afirmaciones de las 30 páginas (mi programa de la fase) | 1 | 1 | 0 | 0 | 0 |
| Desborde por `scrollWidth`: 30 págs × 2 esquemas × 5 anchos × 2 escalas | 600 | 600 | 0 | 0 | 0 |
| Desborde por `scrollWidth` en el árbol anterior (control; ciego en `warehouse_dashboard`) | 240 | 240 | 0 | 0 | 0 |
| Desborde por rectángulos de texto: 30 págs × 2 esquemas × 2 anchos × 2 escalas | 240 | 240 | 0 | 0 | 0 |
| Mismo barrido en el árbol anterior (control: debe reproducir E-003) | 240 | 238 | 2 (esperado) | 0 | 0 |
| Texto fuera de su tarjeta (30 págs × 3 casos) | 90 | 90 | 0 | 0 | 0 |
| Huella de diseño antes y después, a 100 % | 120 | 120 iguales | 0 | 0 | 0 |
| Huella de diseño antes y después, a 200 % | 120 | 116 iguales | 4 distintas (esperado: el arreglo) | 0 | 0 |
| Bot de contraste (30 páginas × 2 esquemas) | 60 | 60 | 0 | 0 | 0 |
| Bot de teclado | 30 | 30 | 0 | 0 | 0 |
| Bot de recursos y consola | 30 | 30 | 0 | 0 | 0 |
| Bot de diseño adaptable (receta 1.2) | 30 | 27 | 3 (solo solapes, O-3) | 0 | 0 |
| Control negativo del arreglo, en una copia (11 alteraciones y 1 copia sin alterar) | 12 | 12 se comportaron como se esperaba | 0 | 0 | 0 |
| E-002 (reproducción en copia) | 1 | 1 sigue cayendo | 0 | 0 | 0 |
| Arquitecturas: frase nueva una vez y frase vieja ninguna (14 webs) | 14 | 14 | 0 | 0 | 0 |

Notas de la tabla:
- 2.019 es la suma de las 14 suites: calendar 209, code_formatter 135, financial_calculator 68, generator_barcodes_qr 188, json_formatter 87, materials_calculator 65, measurement_calculator 71, password_generator 189, pdf_to_md 208, quotes_and_bills 168, random_generator 149, text_diff 104, to_do_list 142, `warehouse_dashboard` 236. Coincide con lo que dice Damián (con 236 en `warehouse_dashboard`: 235 más la prueba de control que añadió).
- Las 2 filas «fallan (esperado)» son controles: están ahí para demostrar que la medida puede dar positivo. No son defectos de esta entrega.
- Las 3 fallas del bot adaptable son las mismas de la vuelta anterior (O-3): `password_generator` (5 solapes), `pdf_to_md` (12) y `warehouse_dashboard` (5), todas en `terms.html`, siempre el mismo par, el `h2` de arriba contra un enlace con relleno vertical. Desborde, texto cortado, fuera de ventana y objetivos pequeños: 0 en las 30 páginas.

## 2. Estado de errores anteriores

| Id | Estado | Comprobación |
|---|---|---|
| E-001 | **CORREGIDO** (sin regresión) | 0 de 600 combinaciones desbordan por `scrollWidth` y 0 de 240 por rectángulos, en las 30 páginas. Las 5 webs afectadas siguen pasando su suite |
| E-002 | **PERSISTE** (fuera del alcance, ya en la lista de pulido como Bajo) | En una copia de `pdf_to_md`, con `legal_pages.test.js` movido después de `pdf_reader.test.js` en `tests/index.html`: `FAIL 1/209: uncaught: aborted`. `js/pdf_reader.js` no cambió |
| E-003 | **CORREGIDO** | Antes: 2 de 240 combinaciones desbordan (reproducido en `e990d45~1`). Después: 0 de 240 y 0 de 90 en el barrido de tarjeta. La suite sin la corrección da `FAIL 2/236` (la prueba de Damián y la mía, a 320 px con el texto al 200 %) y con ella `PASS 236/236` |
| E-004 | **CORREGIDO** | Las pruebas de desborde de `warehouse_dashboard` ya pueden fallar: ver la tabla del control negativo (sección 3). Corregido también el comentario de cabecera de `legal_pages.test.js` (leído) |

Control negativo, en una copia completa del proyecto (nunca en los archivos reales), con la prueba que cayó en cada caso. «Dam. 200» es la de Damián a 320 px al 200 % (`legal pages at 320 px with the text at 200 %: no horizontal overflow`); «Mía 320/360 al 200» son las dos pruebas de línea de texto de `legal_pages.test.js` a 200 % (320 px y 360 px):

| Alteración (en `css/styles.css` de la copia) | Resultado | Pruebas que cayeron |
|---|---|---|
| Quitar las dos reglas `overflow-wrap` (el arreglo entero) | `FAIL 2/236` | Dam. 200 (320 px); línea de texto a 320 px al 200 % |
| Quitar solo la del `h1` | `FAIL 2/236` | las mismas 2 |
| Quitar solo la del `h2` | `FAIL 2/236` | las mismas 2 |
| `.legal_title { min-width: 12rem }` (la de Damián) | `FAIL 3/236` | las 2 anteriores y línea de texto a 360 px al 200 % |
| `.legal_card h2 { min-width: 12rem }` (la de Damián) | `FAIL 3/236` | las mismas 3 |
| `.legal_title { min-width: 14rem }` | `FAIL 3/236` | las mismas 3 |
| `.legal_title { min-width: 40rem }` | `FAIL 9/236` | 320 y 360 px al 100 %, 320 y 360 px al 200 %, las pruebas de 320 y 360 px de `legal_pages.test.js`, y las 2 de detector (el detector ve la fuga propia y no ve la del control) |
| `.legal_card h2 { min-width: 40rem }` | `FAIL 3/236` | las mismas 3 de 200 % (ver O-11) |
| `.legal_card p { min-width: 40rem }` | `FAIL 9/236` | las mismas 9 que el título |
| `.legal_card li { min-width: 40rem }` | `FAIL 9/236` | las mismas 9 |
| `.legal_links a { min-width: 40rem }` (enlace del pie) | `FAIL 9/236` | las mismas 9 |
| Ninguna (copia sin alterar) | `PASS 236/236` | — |

Quitar una sola regla basta para que caigan las pruebas: cada una de las dos reglas del arreglo tiene vigilancia propia. Lo que no hice: no alteré el código de las pruebas de Damián (el detector); lo comprobé por sus efectos con alteraciones del producto.

## 3. Errores

**Ninguno nuevo.** No reproduje ningún defecto del producto ni de las pruebas en esta vuelta.

### Observaciones (no son errores)

- **O-10. Nombres de prueba que ya no dicen lo que miden (Informativo).** En `warehouse_dashboard/tests/legal_pages.test.js`, las pruebas a 320 px, 360 px y 320 px al 200 % siguen llamándose «no horizontal overflow», pero ahora comprueban `scrollWidth` y además que ninguna línea de texto salga de su tarjeta. El comentario de cabecera y la arquitectura sí lo dicen bien. En el informe de una caída, el nombre despista: por eso mi tabla los cita con ese nombre. Va a la lista de pulido.
- **O-11. El detector mide texto, no cajas (Informativo).** Una caja ancha cuyo texto queda dentro de la tarjeta no se detecta: `.legal_card h2 { min-width: 40rem }` solo cae al 200 %, donde el texto sí llega al borde. Es coherente con lo que la arquitectura dice que mide («línea a línea del texto»), y lo que importa a la persona es el texto cortado. Lo anoto para que no se lea como cobertura de bordes y fondos.
- **O-3 (persiste).** Los 22 solapes del bot adaptable: mismo par `h2` contra enlace con relleno vertical (área tocable, no texto pisado).
- **O-7 (sin cambios, ya decidido a «Posterior»).** El título se parte en medio de la palabra por `overflow-wrap: anywhere`.
- **O-8 (sin cambios).** Al 300 % el texto desborda en muchas combinaciones; no es criterio (D.3 pide 200 %). No lo remedí esta vuelta.
- Las observaciones O-1, O-2, O-4, O-5, O-6 y O-9 de las vueltas anteriores no las volví a comprobar, salvo O-9: ya no aplica, la frase de las arquitecturas quedó corregida y la arquitectura de `warehouse_dashboard` lista mi archivo.

### Lo que dice el informe de Damián, contra lo que medí

| Afirmación de Damián | Lo que comprobé |
|---|---|
| `PASS 236/236` en `warehouse_dashboard` | Igual (comprobado) |
| Las otras 13 webs en `PASS` con el total completo | Igual, las 13 cifras coinciden (comprobado) |
| `deno fmt`: 74 archivos; `deno lint`: 73 | Igual en `warehouse_dashboard` (comprobado); las otras 13, sin diferencias ni advertencias |
| Sin el CSS, `FAIL 2/236` | Igual (comprobado) |
| Con `min-width: 12rem` en el título o el `h2`, `FAIL 3/236`, y las tres que caen son las de 200 % | Igual: 3 de 3 son de 200 % (comprobado) |
| Cada arquitectura tenía la frase una sola vez; `book_life` no se tocó | Igual: 14 con la frase nueva una vez, 0 con la vieja; `book_life` no la tiene (comprobado) |
| Mis dos pruebas dijeron «30 páginas iguales al anexo» | Cierto en las dos anteriores y ahora una tercera vez: 30 de 30 (comprobado) |
| «No verificado: zoom real, otros anchos, Firefox, celular» | Sin cambios: yo tampoco los probé (sección 5) |

## 4. Bots del catálogo

Misma selección que en las vueltas anteriores (tipo Web: secciones 5, 6, 10 y 15; señal «documentación»). Leí «Cómo elegir» de `pruebas.md`; no releí el `README.md` del catálogo ni las fichas (lo hice en la primera vuelta) y me guié por las recetas. Ninguna receta cambió.

| Bot | Receta | Resultado |
|---|---|---|
| BotDeContraste | Sin cambios | 60 ejecuciones, 0 fallos |
| BotDeNavegaciónPorTeclado | Sin cambios | 30 páginas, 0 hallazgos |
| BotDeDetecciónDeRecursosFaltantes | Sin cambios | 30 páginas, 0 hallazgos (el portal ve 3 peticiones, las otras 28 páginas, 2) |
| BotDeRevisiónDeDiseñoAdaptable | Sin cambios (1.2) | 27 de 30; las 3 con solapes de área tocable (O-3) |
| BotDeAnálisisEstático | Sin cambios | 28 comprobaciones sin diferencias ni advertencias |
| BotDeEjecuciónDePruebas | Sin cambios | 14 suites, 2.019 de 2.019 |
| BotDePruebaDeRegresión | Sin cambios | Un solo archivo de producto cambió entre `e990d45~1` y `HEAD` (`warehouse_dashboard/css/styles.css`); huella de diseño: 120 de 120 iguales a 100 % |

**Descartados.** Los mismos de las vueltas anteriores: comparación de capturas (no hay referencia aprobada), rendimiento, otros navegadores, SEO, seguridad y dependencias (la entrega no añade código de producto nuevo ni dependencias; solo dos líneas de CSS).

## 5. No cubierto

- **Zoom real del navegador** (texto o página al 200 % y 400 %), como Damián: simulé el 200 % cambiando la letra de la raíz. El zoom de página a 1280 px (equivale a 320 px al 400 %) no lo probé.
- **Anchos entre 320 y 360 px con el barrido de rectángulos:** el de `scrollWidth` incluyó 330 y 340 px (sin sentido en `warehouse_dashboard`, por `overflow-x: clip`); el de rectángulos solo 320 y 360.
- **Las 13 webs distintas de `warehouse_dashboard`:** no repetí el control negativo de la vuelta anterior; sus archivos de pruebas y de estilos no cambiaron (comprobado con `git diff e990d45~1 HEAD`), así que su resultado se mantiene.
- **El portal no tiene `tests/`:** sus páginas las vigilan solo mis barridos, que no son permanentes. Quedaron en 0 desbordes.
- **No probé:** lector de pantalla real, Firefox, Safari, celular real, impresión, Lighthouse, ni las páginas publicadas.
- **`CONTEXTO.md` y planes:** los leí solo lo necesario para ver criterios y buscar cifras de pruebas que se hubieran quedado viejas (no hay ninguna). Son de Antonella.
- **E-002:** reproducido en `pdf_to_md` con la suite; no comprobé el efecto en la web real.
- **Las dos pruebas de Damián que repiten el detector con código propio** (no con el mío): las vigilé por sus efectos (sección 2), no leí línea a línea todo `legal_pages.test.js`; leí el diff entero del commit `e990d45`.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: revisión de las páginas legales en un celular real y con el zoom del navegador al 200 % y al 400 %, en Chrome y en Firefox. Puede tomar unos 30 minutos (estimado, no medido). Sirve para confirmar D.3 y W-25 con un navegador real, que aquí solo simulé con el tamaño de la letra de la raíz.

> Recomiendo esta prueba: revisión con lector de pantalla real (NVDA o TalkBack) de las tres variantes de página legal. Puede tomar unas 2 horas (estimado, no medido). Sirve para nombres accesibles y orden de lectura, que solo probé con el árbol de teclado.

> Recomiendo esta prueba: abrir las páginas publicadas desde un celular real con los enlaces del pie. Puede tomar unos 45 minutos (estimado, no medido). Sirve para comprobar rutas relativas con `/projects/` en la web real.

## 7. Dudas para Antonella

1. **O-10.** ¿Va a la lista de pulido renombrar las 3 pruebas de `warehouse_dashboard` que dicen «no horizontal overflow»? Es un cambio de nombre en un archivo de Damián; no lo hice yo porque no es mío ni es un defecto.
2. **Cierre de la fase 2.** Con E-001, E-003 y E-004 corregidos y E-002 en pulido, no me queda ningún error abierto de la fase. La puerta L.2 pide además revisión de código y de seguridad independientes (H.6) y la verificación manual en un navegador real: esa parte no es mía.

## 8. Lecciones

- Un control negativo con una alteración sola no dice qué prueba vigila qué. Aplicar el arreglo quitado regla por regla (aquí, el `h1` por un lado y el `h2` por otro) y alteraciones que muerden a 100 % y a 200 % muestra si cada regla tiene su vigilancia y a qué escala.
- Un detector que mide texto no ve cajas anchas con texto corto: la medida elegida decide lo que la prueba cubre, y conviene escribirlo en el documento (aquí ya está: «línea a línea»).
- Cuando una prueba cambia de método (de `scrollWidth` a líneas de texto), también cambia lo que dice; si su nombre no se actualiza, el informe de un fallo despista.

## 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2007 de 2007, entera, en tres lecturas, por la ruta exacta con `..`. `docs/06-lecciones.md`: 1 a 179 de 179. Catálogo: «Cómo elegir» de `pruebas.md` (el `README.md` del catálogo no lo releí; no cambia nada para esta vuelta).

Aplicadas: 0, 1, 2, A.3, F.1, F.2, H.1 a H.7, D.3, W-12, W-13, W-25, J.2 a J.4, M.3, M.5 y la plantilla 20.5.

`CLAUDE.md` de la raíz: leído entero. Choque entre una regla del proyecto y la guía: ninguno.

Documentos del encargo: el informe de Damián entero, mis dos informes anteriores enteros, el diff completo de `e990d45` y de `cdddf61` en `calendar` y `warehouse_dashboard`. No releí la propuesta de Thiago ni los planes de las 14 webs (el programa de texto compara contra el anexo de cada plan).

## 10. Archivos y commits

**Pruebas nuevas:** ninguna (las de E-003 y E-004 ya estaban: `warehouse_dashboard/tests/violeta_text_zoom.test.js`).

**Informe:** este archivo, `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-2-prueba.md`, con su commit `docs(legal)`.

**Recetas:** ninguna creada ni cambiada.

**Programas y registros** (carpeta temporal, no versionados): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/violeta_v3/` (`mut_v3.py`, `sweep_v2.py`, `sweep_rect.py`, `sweep_card.py`, `run_bots.sh`, y `logs/` y `bots/`).

**Procesos:** lancé las 14 suites con su lanzador, un servidor local (`http.server`, puertos 8431 y 8432) y Chrome sin ventana (9333, 9334 y los de los barridos). Los cerré y comprobé por línea de comandos que no queda ninguno; borré los perfiles y las copias temporales. Usé Python, Chrome 159 y Deno 2.9.8 del equipo (los del proyecto). No descargué nada.

— Violeta · Testing y auditoría
