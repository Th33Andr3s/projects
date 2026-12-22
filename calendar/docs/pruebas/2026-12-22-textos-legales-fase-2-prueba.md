# Prueba de la fase 2 del encargo de textos legales (2026-12-22)

Informe de Violeta. Cubre las 16 entregas del encargo: las 14 webs y el portal. Commits de Damián: de `b1de631` a `90d2698` (15). Este informe vive en `calendar` porque es el proyecto donde está el plan de referencia; los otros 13 proyectos y el portal no repiten su texto (F.1: una sola fuente).

Vía ligera. `book_life` queda fuera (fase 3, no autorizada).

## 1. Resumen

**Veredicto:** los criterios 1 a 4 de la fase 2 se cumplen, con una condición y un defecto Bajo. El criterio 5 solo lo revisé en las arquitecturas (parcialmente, ver la sección 5): `CONTEXTO.md` y los planes son de Antonella y no los revisé.

- **Condición (decisión del titular):** el criterio 1 pasa con la lectura de Damián del `{terceros}` de la ficha del portal. Ver la duda 1.
- **E-001 (Bajo):** a 320 px de ancho y con el texto al 200 %, 7 páginas desbordan hacia el lado. A 360 px no desborda ninguna.

Conteos exactos (cada fila es un tipo de comprobación; una «ejecución» es una prueba, una página, una carga o una alteración, según la fila):

| Comprobación | Ejecutadas | PASAN | FALLAN | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| Suites de las 14 webs, solo lo de Damián | 1.887 | 1.887 | 0 | 0 | 0 |
| Suites con mis 8 pruebas nuevas por web | 1.999 | 1.999 | 0 | 0 | 0 |
| `test_phase_three_outside.py` (clases estáticas, `pdf_to_md`) | 15 | 14 | 1 (previa) | 0 | 0 |
| `deno fmt --check` y `deno lint` (14 webs × 2) | 28 | 28 | 0 | 0 | 0 |
| Texto de las 30 páginas contra el anexo aprobado | 30 | 30 | 0 | 0 | 0 |
| Estructura: 30 páginas y 15 pies de `index.html` | 45 | 45 | 0 | 0 | 0 |
| Cargas con medidas (45 páginas, 2 esquemas, 4 anchos) | 360 | 360 | 0 | 0 | 0 |
| Recorridos con clic real (15 webs × 2 esquemas) | 30 | 28 | 0 | 2 | 0 |
| Recorridos con Tab y Enter reales (30 páginas × 2 esquemas) | 60 | 60 | 0 | 0 | 0 |
| Bot de contraste (30 páginas × 2 esquemas) | 60 | 60 | 0 | 0 | 0 |
| Bot de teclado | 30 | 30 | 0 | 0 | 0 |
| Bot de recursos y consola | 30 | 30 | 0 | 0 | 0 |
| Bot de diseño adaptable, versión 1.0 de la receta | 30 | 27 | 3 | 0 | 0 |
| Texto al 200 % (30 páginas × 2 esquemas × 3 anchos) | 180 | 166 | 14 (E-001) | 0 | 0 |
| Control negativo (alteraciones en una copia) | 24 | 20 cayeron | 4 no cayeron | 0 | 0 |

Notas de la tabla:
- Las 3 fallas del bot adaptable son «solapes» del área tocable de un enlace con el encabezado de arriba y, en `password_generator`, el desborde de E-001. Los solapes no son texto pisado (observación O-3).
- La 1 falla de `test_phase_three_outside.py` es `test_last_update_lines_are_current`, que ya fallaba antes de este encargo (decisión 9 del titular: va a la lista de pulido).
- Los 4 controles negativos que no cayeron están en la sección 5 y en O-5.
- Mis primeros recorridos con clic real dieron 18 de 30 en rojo. Era un fallo de mi lanzador (clic en el centro de un enlace partido en dos líneas, y un desplazamiento que no llegaba al pie de `warehouse_dashboard`). Repetidos con el clic en el primer fragmento: 28 de 30 bien. Las 2 bloqueadas son `warehouse_dashboard` (claro y oscuro): mi lanzador no llegó al pie con un solo desplazamiento (O-4). Las probé por partes: el clic real en «Términos» del pie sí llevó a `terms.html` (sonda aparte), y los otros 4 pasos del recorrido pasaron en la primera corrida. No es un defecto del producto.

## 2. Estado de errores anteriores

No hay informe mío anterior de esta fase. El informe de cierre de la fase 1 no registra errores abiertos.

## 3. Errores

### E-001 — Desborde horizontal a 320 px con el texto al 200 %

- **Severidad:** Bajo. El ancho de 320 px está por debajo del mínimo de 360 px de `CLAUDE.md` 1.5; a 360 y 390 px no desborda nada. Pero D.3 (obligatoria) pide que el texto escale al 200 % sin romper la pantalla.
- **Dónde:** `terms.html` y `privacy.html`, en 7 páginas: portal (`terms`), `financial_calculator` (`terms`), `materials_calculator` (`terms`), `measurement_calculator` (`terms`), `password_generator` (`terms`), `pdf_to_md` (`terms` y `privacy`). Igual en claro y en oscuro.
- **Cómo se encontró:** el bot de diseño adaptable vio el desborde de `password_generator`. En `pdf_to_md` no lo vio porque su política de contenido ignora el `<style>` que el bot inyectaba para el 200 %. Pulí la receta (versión 1.1) y barrí las 30 páginas a mano por el modelo de objetos de CSS.
- **Pasos para reproducir:**
  1. Abrir `password_generator/terms.html` con la ventana a 320 px de ancho.
  2. Poner el tamaño de letra de la raíz al 200 % (`document.documentElement.style.setProperty("font-size","200%","important")`).
  3. Medir `document.documentElement.scrollWidth` contra `clientWidth`.
- **Esperado:** `scrollWidth` igual a `clientWidth` (sin barra horizontal).
- **Obtenido (px, ancho de página contra ancho de ventana útil de 305):** `password_generator` `terms` 328; `pdf_to_md` `terms` 333 y `privacy` 330; portal, `financial_calculator`, `materials_calculator` y `measurement_calculator` `terms`, 307 cada una (2 px).
- **Frecuencia:** siempre (14 de 14 combinaciones de esas 7 páginas, en los dos esquemas).
- **Evidencia:** barrido de 180 combinaciones (`sweep200.json`) y la receta pulida: `pdf_to_md/terms.html` a 320 px y 200 % da `scroll_width=333`.
- **Causa raíz:** comprobada en `password_generator`: el `h2` «6. Responsabilidad», a 35 px en negrita, no cabe en el ancho útil de la tarjeta y no se parte (ocultar ese `h2` baja la tarjeta de 328 a 289). En `pdf_to_md` el `h1` («Condiciones…», a 51 px) es la palabra que no cabe. En las otras 4, la causa **es hipótesis** (2 px, sin elemento identificado; probablemente el mismo `h2`).
- **Corrección propuesta (para Damián, no la hice):** `overflow-wrap: anywhere` en `.legal_title` y en `.legal_card h2`, en las hojas de esas 7 webs (en `password_generator`, con un token si hace falta).
- **Prueba de regresión:** al corregir, `legal_pages.test.js` debería medir el desborde también con la letra de la raíz al 200 % a 320 px.
- **Estado:** abierto.

### E-002 — Defecto previo de producto en `pdf_to_md` (Bajo, no es de esta entrega)

Es el hallazgo 1 del informe de Damián, que reproduje. No lo causa esta entrega.

- **Dónde:** `pdf_to_md/js/pdf_reader.js`, función `rejectWhenAborted`.
- **Pasos para reproducir:** en una copia, mover `violeta_legal_claims.test.js` (o `legal_pages.test.js`) en `tests/index.html` para que corra después de `pdf_reader.test.js`, y ejecutar `python tests/run_tests.py`.
- **Esperado:** `PASS 208/208`.
- **Obtenido:** `FAIL 1/208: uncaught: aborted`, 2 de 2 veces.
- **Causa raíz:** leída: con la señal ya cancelada la función hace `onAbort(); return;` sin atender la promesa original; si esa promesa se rechaza, queda sin atender. Comprobado en copia: con `promise.catch(() => {});` antes de `onAbort()`, la misma suite da `PASS 207/207`.
- **Qué no comprobé:** si en la web real, al cancelar, esa promesa sin atender escribe un error en la consola. Es hipótesis.
- **Por qué es Bajo:** hoy solo afecta al orden de las pruebas, y Damián lo evitó poniendo su archivo antes (y yo el mío). Si en la web real da un error de consola, sería Medio.
- **Estado:** abierto, fuera del alcance del encargo.

### Observaciones (no son errores)

- **O-1. Impresión (decidida, punto 8 del titular), ahora comprobada.** Con el medio de impresión emulado, `quotes_and_bills` deja el contenido legal con `visibility: hidden` (sale en blanco). 10 webs oscuras, `pdf_to_md` y el portal dejan texto claro (por ejemplo, `rgb(232,238,244)`) sobre papel blanco, que Chrome imprime sin fondos por defecto. `generator_barcodes_qr` y `warehouse_dashboard` imprimen texto negro u oscuro. Solo emulé el medio de impresión; no imprimí ni abrí la vista previa.
- **O-2. Fuera de lo entregado, preexistente:** el enlace «Ir al contenido» del portal mide 40 px de alto, y los 12 enlaces de la barra de `warehouse_dashboard` miden entre 37 y 42 px. Los enlaces nuevos de los pies miden 44 px o más.
- **O-3. Solape de área tocable.** El enlace del correo (sección 10 de las condiciones) y el de la sección 3 llevan 12 px de relleno vertical que sube bajo el `h2` anterior. Es el área tocable, no texto pisado: lo vi en las capturas de `warehouse_dashboard` y `pdf_to_md`.
- **O-4. `warehouse_dashboard`:** el `index.html` mide 23.738 px a 360 px de ancho, y el pie no se alcanza con un único desplazamiento: el primer salto al final queda 480 px corto y el segundo llega. Es de la página, no de la entrega, y el enlace funciona una vez llegado al pie (comprobado con clic real).
- **O-5. Controles que no cayeron** (ver la sección 5): ningún archivo de pruebas permanente vigila el texto (a propósito, decisión de Thiago), que el enlace `mailto:` de la sección 2 exista, el nivel de los encabezados, ni los servidores que `index.html` no nombra (`wa.me` en `quotes_and_bills`).
- **O-6. Cosmético:** `code` lleva relleno lateral y deja un espacio visible dentro del paréntesis de «jsDelivr ( cdn.jsdelivr.net )». Se ve en las 14 webs.

## 4. Bots del catálogo

Según «Cómo elegir» de `pruebas.md` (tipo Web: secciones 5, 6, 10 y 15; señal «documentación», sección 21). Leí `README.md` del catálogo y esa parte de `pruebas.md`; no leí las fichas de cada bot, y me guié por sus recetas.

| Bot | Receta | Resultado |
|---|---|---|
| BotDeContraste | Sin cambios (anotado el uso y un límite sobre el esquema de color) | 60 ejecuciones, 1.115 textos por esquema, 0 fallos; mínimo 4,96 (portal, oscuro) |
| BotDeNavegaciónPorTeclado | Sin cambios | 30 páginas, 5 paradas cada una, 0 hallazgos |
| BotDeDetecciónDeRecursosFaltantes | Sin cambios | 30 páginas, 0 hallazgos |
| BotDeRevisiónDeDiseñoAdaptable | **Pulida a 1.1** | Ver E-001 y O-3 |
| BotDeAnálisisEstático | Sin cambios (anotado el uso) | 28 comprobaciones sin diferencias ni advertencias |
| BotDeEjecuciónDePruebas | Sin cambios (anotado el uso) | 14 suites, 1.999 de 1.999 |
| BotDePruebaDeRegresión | Sin cambios (anotado el uso) | Cada suite sube 13 pruebas; ningún `js/` cambió |

Los 4 bots con fixture dieron código 1 sobre su fixture, como pide su receta (control negativo, hoy).

**Pulido de la receta del diseño adaptable (1.0 a 1.1):** el 200 % se aplicaba inyectando un `<style>`, y una página con política de contenido estricta (como `pdf_to_md`) lo ignora sin avisar. Ahora se aplica por el modelo de objetos de CSS y el script falla si el tamaño de la raíz no se duplicó.

**Descartados.** Sección 5, comparación de capturas: no hay referencia aprobada. Sección 6, rendimiento: páginas sin script y sin metas en el plan. Sección 10, otros navegadores, SEO y enlaces en la red real: no hay Firefox ni páginas publicadas a mano (probé en local). Sección 15: idioma `es` y un solo `h1` los cubrí con mi comprobación de estructura. Sección 21: no aplica a una página legal. Seguridad y dependencias: la entrega no añade código ni dependencias.

## 5. No cubierto

- **Texto aprobado «sin cambios» (criterio 1):** lo comprobé con un programa mío distinto del de Damián. Arma el texto esperado desde el anexo (idéntico en los 14 planes, una sola huella) y lo compara bloque por bloque con las 30 páginas: 30 de 30 iguales. Control: 4 alteraciones (una palabra, una tilde, una negación, una frase) cayeron las 4. **No** lo dejé como prueba permanente (Thiago lo descartó para no volver rígido el plan). Programa y registros: `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/violeta/violeta_text_check.py` y `violeta_struct_check.py`.
- **Mis pruebas nuevas (8 por web, `tests/violeta_legal_claims.test.js`):** comprueban las afirmaciones de `privacy.html` contra el código: que no hay API de red, ni cookies, ni `action` en formularios, que se usa `localStorage` solo si la página lo dice (en `pdf_to_md`, nada), que la clave lleva el prefijo del proyecto y que cada botón entre «» existe. Alteraciones: 9 de 9 cayeron (red, cookie, formulario, localStorage quitado de la página, botón renombrado, `localStorage` añadido a `pdf_to_md`, `sessionStorage`, `WebSocket`, `sendBeacon`).
- **Control negativo de lo de Damián** (15 alteraciones, una por regla distinta, sobre una copia entera del repositorio): cayeron 11 (servidores sin `fonts.googleapis.com` en `warehouse_dashboard`; falta `aria-current` en `pdf_to_md`; contraste del enlace; enlace de vuelta `/`; `title` distinto del `h1`; falta la línea del pie en `text_diff`; `script` en `measurement_calculator`; ancho en `financial_calculator`; `lang="en"`; enlace a 30 px en `password_generator`; tarjeta sin `legal_card` en `calendar`). **No cayeron 4** (O-5): quitar el enlace `mailto:` de la sección 2 en `materials_calculator`; pasar un `h2` a `h3` en `code_formatter`; cambiar una frase aprobada en `measurement_calculator`; quitar `wa.me` de `privacy.html` en `quotes_and_bills` (`index.html` no lo nombra). Con permanentes no los vigila nadie. Mi comprobación de estructura vigila el nivel de los encabezados, y mi programa de texto vigila la frase; el `mailto:` de la sección 2 y el `wa.me` no los vigila nadie.
- **No ejecuté** `pdf_to_md/tests/e2e/test_acceptance.py` (necesita las muestras del titular), ni las pruebas con conexión cortada.
- **No probé:** lector de pantalla real, Firefox, Safari, celular real, impresión real (solo el medio emulado, O-1), Lighthouse, ni las páginas publicadas en GitHub Pages (probé en local con `http.server`, sin el script del servidor de desarrollo).
- **Arquitecturas:** leí entera la de `calendar` (su diff) y busqué en las otras 13 las frases «única página», las fechas y la sección nueva. **No** leí las 13 restantes enteras, ni comparé uno por uno los contrastes de su tabla 10.2 con mis medidas (solo comprobé que todo texto sale ≥ 4,5 y el mínimo es 4,96).
- **`CONTEXTO.md`, planes y registros de decisiones:** son de Antonella y no los revisé (el criterio 5 los nombra; lo único que sé es que `pdf_to_md/CONTEXTO.md` ya tiene la fecha del 2026-12-21).
- **Nota de `calendar` (28 px de desplazamiento):** medida de Thiago, sin releer.

## 6. Pruebas recomendadas

> Recomiendo esta prueba: revisión de las páginas legales con un lector de pantalla real (NVDA o TalkBack) en las tres variantes de contenedor (familia, `pdf_to_md` y `warehouse_dashboard`). Puede tomar unas 2 horas (estimado, no medido). Sirve para el criterio D.3 de nombres accesibles y orden de lectura, que solo probé con el árbol de teclado.

> Recomiendo esta prueba: abrir las páginas publicadas en GitHub Pages, desde un celular real, con los enlaces del pie, el de vuelta y el correo. Puede tomar unos 45 minutos (estimado, no medido). Sirve para comprobar rutas relativas con `/projects/`, el portal y que las páginas se vean bien en una pantalla real.

> Recomiendo esta prueba: imprimir o guardar en PDF una página legal de `quotes_and_bills` y de una web oscura, con fondos apagados. Puede tomar unos 15 minutos (estimado, no medido). Sirve para confirmar O-1 antes de decidir si se arregla.

> Recomiendo esta prueba: revisión legal profesional de los dos textos. La hace el titular (F.7). Sin ella, siguen siendo una base técnica.

## 7. Dudas para Antonella

1. **Portal, `{terceros}`.** La ficha dice «solo **cdnjs**… (No carga Three.js.)». Damián y yo tomamos «solo» y la nota entre paréntesis como instrucciones y no como texto de la página. Si el titular quiere el texto literal, hay que cambiar el portal y repetir mi comparación. Opciones: (a) dejarlo como está, que es lo que recomiendo; (b) texto literal de la ficha.
2. **E-001.** (a) Que Damián lo corrija en este encargo (una regla de CSS en 7 hojas y una prueba más) o (b) anotarlo como «Posterior» y dejarlo abierto. Recomiendo (a): es de pocas líneas y el criterio D.3 es obligatorio.
3. **E-002.** Abrir un error aparte de gravedad Baja para `pdf_to_md`, con la corrección de una línea que comprobé en una copia. Antes, comprobar en la web real si la cancelación escribe algo en la consola.
4. **Mis 14 archivos de pruebas** hacen que el árbol de `tests/` de cada `docs/03-arquitectura.md` quede corto (no listan `violeta_legal_claims.test.js`) y suben el total de cada suite en 8. ¿Lo pone al día Damián con el cierre?
5. **Mis programas de texto y estructura** están en la carpeta temporal y no entran al repositorio (aislamiento entre proyectos, `CLAUDE.md` 2.6). ¿Los quieres como receta del catálogo? Tendría que ser una receta aparte, porque dependen del anexo de este encargo.
6. **O-1.** ¿Se acepta la impresión en blanco de `quotes_and_bills` hasta «Posterior», ahora que está comprobada?

## 8. Lecciones

- Un bot que inyecta un `<style>` para simular el 200 % no sirve en una página con política de contenido estricta: ignora el estilo sin avisar y el bot da por buena una página que no probó. Aplícalo por el modelo de objetos de CSS y comprueba que el tamaño de la raíz cambió.
- Para hacer clic con el ratón emulado en un enlace que se parte en dos líneas, hay que hacer clic en el primer fragmento (`getClientRects()[0]`), no en el centro del rectángulo total, que cae en el hueco.
- `element.scrollIntoView` en una página con `content-visibility` no llega al pie en un salto: la altura crece al avanzar. Para llegar al final, repite el desplazamiento.
- Con `--blink-settings=preferredColorScheme=1`, el Chrome 159 de esta máquina da el esquema claro y sin la bandera da el oscuro. Comprueba con `matchMedia` cuál es cuál.

## 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, entera, en tres lecturas, por la ruta exacta con `..`. `docs/06-lecciones.md`: 1 a 179. Catálogo: `README.md` entero y «Cómo elegir» de `pruebas.md` (líneas 9 a 37), más las recetas de los 7 bots que usé.

Aplicadas: 0, 2, A.3, F.1, F.2, F.4, F.7, G.2, G.4, H.1 a H.7, I.2, I.4, J.2 a J.4, M.1, M.3, M.5, 18.2.1 (W-12, W-13, W-17, W-19 a W-26, W-43 a W-45, W-54, W-55, W-57, W-59) y la plantilla 20.5.

`CLAUDE.md` de la raíz: leído entero (me lo entregó el encargo). Choque entre una regla del proyecto y la guía: ninguno.

Documentos del encargo: el plan de `calendar` (sección del encargo y anexo entero), la propuesta de Thiago entera y el informe de Damián entero.

## 10. Archivos y commits

**Pruebas nuevas (14), commit `test(legal)`:**
- `<web>/tests/violeta_legal_claims.test.js`, para cada una de las 14 webs.
- `<web>/tests/index.html` (14): registran el archivo nuevo (en `pdf_to_md`, antes de `pdf_reader.test.js`, por E-002).

**Informe:** este archivo, `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-prueba.md`.

**Recetas (en `agents-work`, sin commit; las presenta Antonella):**
- `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/BotDeRevisiónDeDiseñoAdaptable.md` y `.ts` — **pulida a 1.1**.
- `BotDeContraste.md`, `BotDeNavegaciónPorTeclado.md`, `BotDeDetecciónDeRecursosFaltantes.md`, `BotDeAnálisisEstático.md`, `BotDeEjecuciónDePruebas.md` y `BotDePruebaDeRegresión.md` — solo una línea de uso en cada una (la de contraste, además, un límite sobre el esquema de color).

**Procesos:** lancé un servidor local (`http.server`, puertos 8431 a 8433) y dos Chrome sin ventana (9333 y 9334), y los cerré todos; comprobé por línea de comandos que no queda ninguno y borré sus perfiles temporales. Usé Deno 2.9.8 y Python del equipo (los del proyecto), Chrome 159 sin ventana y el cliente `cdp.py` de `pdf_to_md` copiado a mi carpeta temporal. No descargué nada.

— Violeta · Testing y auditoría
