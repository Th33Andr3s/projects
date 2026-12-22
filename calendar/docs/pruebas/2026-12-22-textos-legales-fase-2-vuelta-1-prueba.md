# Prueba de la vuelta 1 de la fase 2 del encargo de textos legales (2026-12-22)

Informe de Violeta. Segunda prueba de la fase 2. Cubre la corrección de E-001 y que nada de lo que pasaba se rompió en las 14 webs y el portal. Commits de Damián probados: `ce81495`, `a8c42fa`, `3714f20` (y `c73b272`, solo documentos). Sigue el informe anterior, `2026-12-22-textos-legales-fase-2-prueba.md`, y vive en `calendar` por la misma razón (F.1: una sola fuente). `book_life` queda fuera.

Vía ligera. Probé sobre `main`, con el árbol limpio al empezar.

## 1. Resumen

**Veredicto:** E-001 está corregido en las 7 páginas que registré, y no se rompió nada de lo que pasaba. Pero al medir de otra forma encontré que **`warehouse_dashboard` tiene el mismo defecto y mi informe anterior no lo vio**, y que **las pruebas de desborde de esa web no pueden fallar**. Son E-003 (Bajo) y E-004 (Medio), abiertos. E-002 persiste (fuera de alcance).

- **Comprobado, E-001:** con el árbol anterior (`ce81495~1`) reproduje las 14 combinaciones que fallaban (7 páginas × 2 esquemas), con las mismas cifras que en mi informe (por ejemplo `password_generator` 328 contra 305). Con el árbol actual, 0 de 600 combinaciones desbordan.
- **Comprobado, sin regresión:** a 100 % de letra el diseño es idéntico antes y después (120 de 120 huellas de rectángulos). A 200 % solo cambian las 14 combinaciones de E-001 y 4 de `pdf_to_md` a 360 px, donde el título dejaba de salirse de su caja (mejora).
- **Fallo mío anterior:** mi barrido de la vuelta anterior medía con `scrollWidth`, que no ve nada en `warehouse_dashboard` (su raíz lleva `overflow-x: clip`). Por eso E-001 se quedó sin esa web. Lo corrijo aquí.

Conteos (cada fila es un tipo de comprobación; una «ejecución» es una prueba, una página, una combinación o una alteración, según la fila):

| Comprobación | Ejecutadas | PASAN | FALLAN | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Suites de las 14 webs tal como entregó Damián | 2.013 | 2.013 | 0 | 0 | 0 |
| Suite de `warehouse_dashboard` con mi prueba nueva (3 corridas iguales) | 235 | 234 | 1 (E-003) | 0 | 0 |
| Misma suite en una copia con la corrección propuesta (3 corridas) | 235 | 235 | 0 | 0 | 0 |
| `deno fmt --check` y `deno lint` (14 webs × 2) | 28 | 28 | 0 | 0 | 0 |
| Texto de las 30 páginas contra el anexo aprobado (mi programa) | 30 | 30 | 0 | 0 | 0 |
| Estructura y afirmaciones de las 30 páginas (mi programa de la vuelta anterior) | 1 | 1 | 0 | 0 | 0 |
| Desborde por `scrollWidth`: 30 páginas × 2 esquemas × 5 anchos × 2 escalas | 600 | 600 | 0 | 0 | 0 |
| Mismo barrido sobre el árbol anterior (control: debe reproducir E-001) | 240 | 226 | 14 | 0 | 0 |
| Huella de diseño antes y después, a 100 % | 120 | 120 iguales | 0 | 0 | 0 |
| Desborde por rectángulos de texto (30 págs × 2 esquemas × 2 anchos × 2 escalas) | 240 | 238 | 2 (E-003) | 0 | 0 |
| Texto fuera de su tarjeta (30 págs × 3 casos) | 90 | 88 | 2 (E-003) | 0 | 0 |
| Bot de contraste (30 páginas × 2 esquemas) | 60 | 60 | 0 | 0 | 0 |
| Bot de teclado | 30 | 30 | 0 | 0 | 0 |
| Bot de recursos y consola | 30 | 30 | 0 | 0 | 0 |
| Bot de diseño adaptable, versión 1.2 de la receta | 30 | 27 | 3 (solo solapes, O-3) | 0 | 0 |
| Control negativo del arreglo (alteraciones en una copia) | 33 | 31 cayeron | 2 no cayeron (E-004) | 0 | 0 |
| E-002 (reproducción en copia) | 2 | 2 siguen cayendo | 0 | 0 | 0 |
| Texto al 300 % (informativo, fuera del criterio) | 120 | 20 | 100 | 0 | 0 |

Notas de la tabla:
- Las 3 fallas del bot adaptable son «solapes» del área tocable de un enlace con el `h2` de arriba (`password_generator` y `pdf_to_md`, `terms.html`; `warehouse_dashboard`, `terms.html`). Desborde, texto cortado, fuera de ventana y objetivos pequeños: 0 en las 30 páginas. Con la versión 1.1 de mi receta, las dos páginas de `warehouse_dashboard` dieron un error del propio bot (falsa alarma por una transición); la pulí a 1.2 y corren.
- Las 2 combinaciones que reportan «fallan» en los barridos de rectángulos y de tarjeta son `warehouse_dashboard` (E-003).
- Las 14 que fallan en el barrido de control son las 14 de E-001: es el resultado esperado, no un fallo de esta entrega.
- El 300 % no es criterio (D.3 pide 200 %): lo midí para saber dónde está el límite (O-8).

## 2. Estado de errores anteriores

| Id | Estado | Comprobación |
|---|---|---|
| E-001 | **CORREGIDO** en las 7 páginas registradas, con una ampliación: ver E-003 | Antes: 14 de 14 combinaciones desbordan (reproducido). Después: 0 de 600. La prueba nueva de Damián cae en las 5 webs con `tests/` afectadas al devolver el CSS anterior (5 de 5 con `FAIL 1`), y pasa con el CSS actual |
| E-002 | **PERSISTE** (fuera del alcance, ya anotado como Bajo en la lista de pulido) | En copia, con `violeta_legal_claims.test.js` después de `pdf_reader.test.js`: `FAIL 1/209: uncaught: aborted`, 2 de 2. `js/pdf_reader.js` no cambió |

## 3. Errores

### E-003 — `warehouse_dashboard`: el título y un `h2` se salen de la tarjeta a 320 px con el texto al 200 %

- **Severidad:** Bajo. Mismo criterio que E-001: 320 px está por debajo del mínimo de 360 px de `CLAUDE.md` 1.5, y D.3 (obligatoria) pide que el texto escale al 200 % sin romper la pantalla. Aquí el texto se sale de la tarjeta y la ventana lo recorta.
- **Dónde:** `warehouse_dashboard/terms.html` y `privacy.html`. Solo a 320 px con el texto al 200 %. A 360 px y a 100 % no pasa.
- **Cómo se encontró:** al correr el control negativo del arreglo, una alteración que desborda en las otras 13 webs dejó `warehouse_dashboard` en `PASS 230/230`. La raíz lleva `overflow-x: clip`; medí por rectángulos de texto.
- **Pasos para reproducir:**
  1. Abrir `warehouse_dashboard/terms.html` con la ventana a 320 px de ancho.
  2. Poner la letra de la raíz al 200 % (`document.documentElement.style.setProperty("font-size","200%","important")`).
  3. Esperar a que el texto de la página tenga el tamaño nuevo (menos de 400 ms: ver E-004).
  4. Medir con `Range.getClientRects()` el borde derecho de las líneas del `h1`.
- **Esperado:** cada línea termina dentro de la tarjeta (borde derecho de su contenido: 272 px) y, desde luego, dentro de la ventana (305 px).
- **Obtenido:** el `h1` llega a **306,8 px** (la ventana mide 305: 1,8 px recortados) en `terms.html`, y a 302,9 px en `privacy.html` (fuera de la tarjeta, 289, pero dentro de la ventana). El `h2` «6. Responsabilidad» llega a 293,9 px. En la captura se ve «Condiciones» saliéndose de la tarjeta hasta el borde. `overflow-wrap` de `.legal_title` es `normal` en esa hoja: Damián no la tocó, porque su prueba no veía el desborde.
- **Frecuencia:** siempre (2 de 2 páginas en claro; `terms.html` también en oscuro, 2 de 2 corridas; `privacy.html` no la medí en oscuro).
- **Evidencia:** `rect_after.json`, `card_after.json` y la captura `shot_wh.png` en `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/violeta_v2/`.
- **Causa raíz:** comprobada: es la misma de E-001. En una copia, `.legal_title, .legal_card h2 { overflow-wrap: anywhere; }` al final de `warehouse_dashboard/css/styles.css` deja 0 desbordes de rectángulo en 16 combinaciones (2 páginas × 2 esquemas × 2 anchos × 2 escalas) y la suite en `PASS 235/235`.
- **Corrección propuesta (para Damián, no la hice):** esa regla, en `warehouse_dashboard/css/styles.css`, junto a las demás de `.legal_*`.
- **Prueba de regresión:** la que dejé escrita, `warehouse_dashboard/tests/violeta_text_zoom.test.js`. Hoy cae (`FAIL 1/235: legal pages at 320 px with the text at 200 %: no line of text leaves its card`, 3 de 3 corridas); con la corrección en copia, pasa (3 de 3).
- **Estado:** abierto.

### E-004 — `warehouse_dashboard`: las pruebas de desborde no pueden fallar (Medio)

- **Severidad:** Medio. H.1 punto 4 es obligatorio: una prueba que no cae al romper el código no vigila nada. Afecta a una web de 14, pero el informe de Damián afirma que la prueba nueva «cae sin el CSS» y eso solo se comprobó en 5 webs.
- **Dónde:** `warehouse_dashboard/tests/legal_pages.test.js`: la prueba nueva del 200 % y las dos de 320 y 360 px de antes, que miden `root.scrollWidth <= root.clientWidth`. El comentario de cabecera dice «nothing overflows sideways».
- **Pasos para reproducir:**
  1. Copiar el proyecto entero a una carpeta temporal.
  2. Añadir al final de `warehouse_dashboard/css/styles.css`: `.legal_title { min-width: 12rem; }`.
  3. Ejecutar `python tests/run_tests.py` en `warehouse_dashboard`.
- **Esperado:** la prueba del 200 % cae (en las otras 13 webs, con esa misma alteración, cae: 13 de 13).
- **Obtenido:** `PASS 230/230`. Igual con `.legal_card h2 { min-width: 12rem; }`.
- **Frecuencia:** siempre (2 de 2 alteraciones).
- **Causa raíz:** comprobada, dos causas que se suman. (1) `html` y `body` llevan `overflow-x: clip`: con la alteración, el título mide 384 px de ancho y llega a 417 px en una ventana de 305, y `scrollWidth` sigue en 305. (2) El tamaño del texto de la página no sigue al de la raíz al instante: justo después de esperar las transiciones de la raíz, el `h1` seguía en 24 px (debía estar en 48), seguía igual un fotograma después y estaba en 48 px a los 400 ms. La espera que Damián puso mide con el tamaño viejo.
- **Corrección propuesta:** mi prueba nueva ya mide por rectángulos de texto y espera a que un párrafo tenga el tamaño esperado (no solo la raíz). Con ella, el control negativo cae en `warehouse_dashboard`. Falta que Damián decida qué hace con las dos pruebas de `legal_pages.test.js` de esa web (quitarlas, dejarlas o hacer que midan igual) y que corrija el comentario de cabecera, que ya no es cierto.
- **Prueba de regresión:** `violeta_text_zoom.test.js` (5 pruebas): 4 de medida y 1 de control que comprueba que el detector ve un texto puesto fuera. La primera versión que escribí esperaba solo a la raíz y pasaba en vacío en el producto con defecto (`PASS 235/235`): por eso añadí la espera.
- **Estado:** abierto.

### Observaciones (no son errores)

- **O-3 (persiste).** Los 22 solapes del bot adaptable (17 en la primera corrida y 5 en `warehouse_dashboard` con la receta 1.2) son siempre el mismo par: el `h2` de arriba contra un enlace con relleno vertical (área tocable, no texto pisado).
- **O-7. El título se parte en medio de la palabra.** Es el efecto de `overflow-wrap: anywhere`: a 360 px con el texto al 200 %, el `h1` de `pdf_to_md` se lee «Condicion / es del servicio». Antes se salía de su caja (la punta de «Condiciones» llegaba a 333 px, con la caja en 304), pero seguía dentro de la ventana. Se lee, no está cortado. Hay una alternativa más suave (`hyphens: auto` con `lang="es"`) que no probé. Informativo.
- **O-8. Texto al 300 %.** 100 de 120 combinaciones (320 y 360 px) desbordan o se salen. No es criterio (D.3 pide 200 %). Lo anoto como límite medido, no como defecto.
- **O-9. Documento a corregir.** La arquitectura de las 14 webs sigue diciendo que la comparación del texto aprobado «está prevista como un programa aparte del tester». Esa comparación ya se hizo (30 de 30 iguales, dos veces); el programa vive en una carpeta temporal y no se versiona. Damián ya lo avisó y lo dejó como estaba (es de Thiago y mía). Y la arquitectura de `warehouse_dashboard` no lista mi archivo nuevo.
- Las observaciones O-1, O-2, O-4, O-5 y O-6 de la vuelta anterior no las volví a comprobar.

## 4. Bots del catálogo

Misma selección que en la vuelta anterior (tipo Web: secciones 5, 6, 10 y 15; señal «documentación»). Leí `README.md` del catálogo y «Cómo elegir» de `pruebas.md`; no releí las fichas, me guié por las recetas.

| Bot | Receta | Resultado |
|---|---|---|
| BotDeContraste | Sin cambios | 60 ejecuciones, 0 fallos |
| BotDeNavegaciónPorTeclado | Sin cambios | 30 páginas, 0 hallazgos |
| BotDeDetecciónDeRecursosFaltantes | Sin cambios | 30 páginas, 0 hallazgos |
| BotDeRevisiónDeDiseñoAdaptable | **Pulida a 1.2** | 27 de 30; las 3 con solapes de área tocable (O-3). No vio E-003 (límite nuevo anotado) |
| BotDeAnálisisEstático | Sin cambios | 28 comprobaciones sin diferencias ni advertencias |
| BotDeEjecuciónDePruebas | Sin cambios | 14 suites, 2.013 de 2.013, y la de `warehouse_dashboard` con mi prueba |
| BotDePruebaDeRegresión | Sin cambios | Ningún `js/` ni `html` de producto cambió entre `ce81495~1` y `HEAD` (solo CSS, pruebas y documentos); huella de diseño a 100 %: 120 de 120 iguales |

**Pulido de la receta adaptable (1.1 a 1.2):** la comprobación del 200 % leía el tamaño de la raíz sin esperar a las transiciones y daba una falsa alarma en `warehouse_dashboard`. Ahora espera a que terminen. Añadí a «Límites conocidos» que el bot no ve texto que se sale de su caja si la caja sigue dentro de la ventana, ni el desborde en una página con `overflow-x: clip`.

**Descartados.** Los mismos de la vuelta anterior: comparación de capturas (no hay referencia aprobada), rendimiento, otros navegadores, SEO, seguridad y dependencias (la entrega no añade código ni dependencias).

## 5. No cubierto

- **Zoom real del navegador** (texto o página al 200 % y 400 %), como en el informe de Damián: simulé el 200 % cambiando la letra de la raíz, igual que él. El zoom de página a 1280 px (equivale a 320 px de ancho al 400 %) no lo probé.
- **Anchos entre 320 y 360 px con barrido de rectángulos:** el barrido por `scrollWidth` incluyó 330 y 340 px (0 desbordes); el de rectángulos solo 320 y 360.
- **La corrección propuesta en `warehouse_dashboard`:** la verifiqué con el barrido de rectángulos y con la suite, no con el barrido de tarjeta de las 30 páginas.
- **Mi prueba nueva en oscuro:** en la suite, el esquema lo toma el navegador. El barrido de rectángulos sí cubrió los dos esquemas en las 30 páginas (solo `terms.html` de `warehouse_dashboard` dio positivo, en los dos).
- **El portal no tiene `tests/`** (`CLAUDE.md` 2.4 no lo prevé); su corrección la vigila solo mi barrido, que no es permanente. Lo medí en claro y oscuro: 0 desbordes en 40 combinaciones (2 páginas × 2 esquemas × 5 anchos × 2 escalas).
- **No probé:** lector de pantalla real, Firefox, Safari, celular real, impresión, Lighthouse, ni las páginas publicadas. `CONTEXTO.md` y los planes los revisó solo lo necesario para leer los criterios (son de Antonella).
- **Arquitecturas:** leí el diff completo de `calendar` y de `pdf_to_md`, y comprobé con `grep` que las 14 nombran `violeta_legal_claims.test.js` y dicen «8 pruebas, de Violeta» (mi archivo tiene 8 en cada web) y que el orden de `TEST_FILES` de `pdf_to_md` es el que describe. No leí las otras 12 enteras.
- **E-002:** solo comprobé que sigue cayendo; no comprobé el efecto en la web real.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: revisión de las páginas legales en un celular real y con el zoom del navegador al 200 % y al 400 %, en Chrome y en Firefox. Puede tomar unos 30 minutos (estimado, no medido). Sirve para confirmar D.3 y W-25 con un navegador real, que aquí solo simulé con el tamaño de la letra de la raíz.

> Recomiendo esta prueba: revisión con lector de pantalla real (NVDA o TalkBack) de las tres variantes de página legal. Puede tomar unas 2 horas (estimado, no medido). Sirve para nombres accesibles y orden de lectura, que solo probé con el árbol de teclado.

> Recomiendo esta prueba: abrir las páginas publicadas desde un celular real con los enlaces del pie. Puede tomar unos 45 minutos (estimado, no medido). Sirve para comprobar rutas relativas con `/projects/` en la web real.

## 7. Dudas para Antonella

1. **E-003 y E-004.** (a) Que Damián los corrija en una vuelta 2: la regla de una línea en `warehouse_dashboard/css/styles.css`, decidir qué hace con las dos pruebas ciegas de `legal_pages.test.js`, corregir su comentario de cabecera y poner mi archivo en la arquitectura de esa web. (b) Anotarlos como «Posterior». Recomiendo (a): es pequeño y la prueba ya está escrita.
2. **Mi prueba entra en rojo.** El commit deja la suite de `warehouse_dashboard` con `FAIL 1/235` hasta que se corrija E-003, y el mensaje del commit lo dice (J.4). Es el orden que pide H.1: reproducir, prueba que falla, arreglar. Si prefieres que no haya un commit en rojo, dímelo y la dejo sin registrar en `tests/index.html` hasta la vuelta 2.
3. **Frase de las arquitecturas** («está prevista como un programa aparte del tester», O-9). ¿La reescribe Damián con el cierre?
4. **O-7.** ¿Se acepta el corte en medio de la palabra del título (opción actual) o se prueba `hyphens: auto`?
5. **Mis programas** (texto, estructura, barridos, control negativo) están en la carpeta temporal y no entran al repositorio. ¿Los quieres como receta del catálogo? Serían recetas aparte; las de texto dependen del anexo de este encargo.

## 8. Lecciones

- Con `overflow-x: clip` en la raíz, `scrollWidth` no ve ningún desborde. Para vigilar «nada se sale», mide el borde derecho de cada línea de texto con `Range.getClientRects()` contra la caja de contenido de la tarjeta.
- Un control negativo con una alteración que sí desborda en 13 de 14 webs y no en la 14.ª fue lo que destapó una prueba ciega y un defecto que mi propio barrido había dejado pasar. Si una alteración no hace caer una prueba, mira primero si la alteración cambia algo en esa web.
- Esperar a las transiciones de la raíz no basta para medir un texto que cambia de tamaño: el tamaño de los descendientes puede ir con retraso. Espera a que un elemento descendiente tenga el tamaño esperado.
- Para demostrar que una regla de CSS no movió nada, compara la huella de los rectángulos de todos los elementos antes y después, y comprueba que el barrido ve la diferencia en el árbol anterior.
- Mi barrido de la vuelta anterior era ciego en una web y yo declaré «14 de 180» sin saberlo: comprueba que cada medida puede dar positivo en cada web antes de fiarte de un cero.

## 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, en tres lecturas, por la ruta exacta con `..`. `docs/06-lecciones.md`: 1 a 179 de 179. Catálogo: `README.md` entero y «Cómo elegir» de `pruebas.md`.

Aplicadas: 0, 2, A.3, F.1, F.2, H.1 a H.7, D.3, W-12, W-13, W-24, W-25, J.2 a J.4, M.3, M.5 y la plantilla 20.5.

`CLAUDE.md` de la raíz: leído entero. Choque entre una regla del proyecto y la guía: ninguno.

Documentos del encargo: el informe de Damián entero, mi informe anterior entero, el plan de `calendar` (criterios de la fase 2), el diff de `3714f20` en `calendar` y `pdf_to_md`.

## 10. Archivos y commits

**Pruebas nuevas, commit `test(legal)`:**
- `warehouse_dashboard/tests/violeta_text_zoom.test.js` (5 pruebas).
- `warehouse_dashboard/tests/index.html` (registro del archivo nuevo).

**Informe:** este archivo, `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md`.

**Recetas (en `agents-work`, sin commit; las presenta Antonella):**
- `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/BotDeRevisiónDeDiseñoAdaptable.md` y `.ts`: **pulida a 1.2**.

**Programas y registros** (carpeta temporal, no versionados): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/violeta_v2/` (`sweep_v2.py`, `sweep_rect.py`, `sweep_card.py`, `mut_v2.py`, y `logs/`, `bots/`).

**Procesos:** lancé servidores locales (`http.server`, puertos 8431 y 8432), Chrome sin ventana (9333, 9334 y 9431) y las suites con su propio lanzador. Los cerré y comprobé por línea de comandos que no queda ninguno; borré los perfiles y las copias temporales. Usé Python, Chrome 159 y Deno 2.9.8 del equipo (los del proyecto). No descargué nada.

— Violeta · Testing y auditoría
