# CONTEXTO — Convertidor de PDF a Markdown

Última actualización: 2026-12-21

## 1. Qué es

Una web estática que convierte archivos PDF a Markdown (`.md`). Es un proyecto nuevo del repositorio `projects`, con las reglas de `../CLAUDE.md` y de `GUIA_PROYECTOS.md`. El alcance, con su «Queda fuera», está en `docs/01-plan-de-trabajo.md`.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago. Las tres fases del plan están cerradas: la 1 (D-22), la 2 (D-37) y la 3 (D-59). El pulido terminó el 2026-12-03 (D-40).
- Último paso terminado: vuelta 1 de Damián: E-001 corregido (commit 0d4fd4d) y E-002 corregido (commit 2549567); 59 de 59 pruebas en verde. Antes, Violeta probó la fase 1 (informe en `docs/pruebas/2026-12-02-fase-1.md`, commit 470be95).
- Último paso terminado (2026-12-03): nueva prueba de Violeta (informe en `docs/pruebas/2026-12-03-fase-1-vuelta-1.md`, commit c11d185). E-001 y E-002 corregidos; criterios 1 a 8 PASAN (el celular sigue pendiente del titular). Nuevo defecto E-005 (Medio): una línea de continuación que empieza por letra con punto o por guion sale como elemento de lista (muestras B y C).
- Vuelta 2 (D-17): Damián corrigió E-005 (commits 1407888 y 7c6a237, este último de formato); 61 de 61 pruebas en verde y Deno sin diferencias ni avisos.
- Último paso terminado (2026-12-03): nueva prueba de Violeta de la vuelta 2 (informe en `docs/pruebas/2026-12-03-fase-1-vuelta-2.md`, commit 71f8eb5). E-005 corregido; criterios 1 a 8 PASAN (el celular sigue pendiente del titular). Nuevo defecto E-006 (Medio): una lista con letra minúscula y punto seguida de texto en minúscula («a. una opción») sale como un solo párrafo; es el costo de la corrección de E-005 y no aparece en las muestras.
- Vuelta 3 (D-18): Damián corrigió E-006 (commit cd8bfd9); 62 de 62 pruebas en verde y Deno sin diferencias ni avisos.
- Último paso terminado (2026-12-03): prueba de Violeta de la vuelta 3 (informe en `docs/pruebas/2026-12-03-fase-1-vuelta-3.md`, commit fc7e995). E-006 corregido y E-005 se mantiene; criterios 1 a 8 PASAN (el celular sigue pendiente del titular). Nuevo defecto E-007 (Bajo): una lista con letras minúsculas de una sola palabra corta con punto («a. si.») sale como párrafos. No quedan vueltas.
- Evidencia para el cierre (2026-12-03), del responsable técnico, repetida sobre el código actual (último cambio de producto cd8bfd9, rama en 52d4fe5), servido como sitio estático: RNF-01 (red) PASA, solo GET sin cuerpo a la propia página, jsDelivr y cdnjs, con el hilo de lectura y las muestras A y C; RNF-09 (consola) PASA, cero errores y avisos; RF-07 (aviso al salir) PASA con clic real (sin resultado no avisa; con resultado editado o sin guardar, avisa). Sustituye a la de 0d4fd4d.
- Evidencia para el cierre (2026-12-03), del titular, en un celular (criterio 2 y RNF-03): con el libro de 142 páginas, «Terminó completo y la barra llegó a 100 %, fue bastante rapido, pude descargar el .md, no compare todo el texto porque es muy largo». El tiempo en el celular no se midió. Copiar mostró el aviso de que no se pudo copiar, porque la página se abrió con `http` (D-21): esa prueba queda para la web publicada, en la fase 3.
- Último paso terminado (2026-12-03): cierre de la fase 1, aprobado por el titular (D-22).
- Último paso terminado (2026-12-03): propuesta técnica y de diseño de Thiago para la fase 2, entregada en la conversación, con 6 dudas de producto. No escribió en el repositorio.
- Último paso terminado (2026-12-03): el titular respondió las dudas de la propuesta (D-25 a D-29).
- Último paso terminado (2026-12-03): Thiago amplió `docs/03-arquitectura.md` con D-24 a D-29 (commit 02bf6ca). Dejó dos dudas de producto (aviso de D-29 con una sola página; si coinciden los avisos de D-12 y D-29) y dos errores previos del documento (respuestas de D-11 y D-12 pegadas en la tabla de 8.4; falta `browser_unsupported` en la sección 2).
- Último paso terminado (2026-12-03): el titular respondió las dos dudas de la arquitectura (D-31 y D-32).
- Último paso terminado (2026-12-03): Thiago anotó D-31 y D-32 en `docs/03-arquitectura.md` y corrigió sus dos errores previos (commit 7f5f148). Dejó una duda: cómo se muestran los dos avisos de D-32, porque la página tiene un solo hueco de mensaje.
- El titular respondió esa duda (D-33): un solo recuadro con las dos frases.
- Último paso terminado (2026-12-03): Thiago anotó D-33 en `docs/03-arquitectura.md` (commit 5e57302). La arquitectura de la fase 2 está completa.
- Último paso terminado (2026-12-03): Damián implementó los pasos 2.2 a 2.5 (RF-10 a RF-15): lector con estilos, imágenes y formas; `js/inline_text.js`, `js/footnotes.js` y `js/page_regions.js`; marcas y avisos en `js/texts.js` y `js/main.js`; `white-space: pre-line` en el texto del mensaje (D-33). Pruebas: 145 de 145 en verde con `python tests/run_tests.py`; Deno sin diferencias ni avisos; las pruebas de extremo a extremo de Violeta dan 74 de 75 (falla solo la de E-007, a propósito). Al correrlas aparecieron y se corrigieron dos fallos propios: cancelar se quedaba esperando una página (commit 4bdbd09) y una entrada de índice que termina en dos puntos salía como elemento de lista (commit be0518d).
- Último paso terminado (2026-12-03): prueba de Violeta de la fase 2 (informe en `docs/pruebas/2026-12-03-fase-2.md`, commit 3985445). Criterios 1, 2, 3 y 5 PASAN; el 4 FALLA por E-008 (Medio): una URL cortada por el fin de página sale partida en dos párrafos (1 de las 14 URL de la muestra B). Aproximaciones: negrita y cursiva sin pérdidas, URL 13 de 14, guiones 11 de 12, tablas 5 de 5, notas del libro 84 de 88.
- Vuelta 1 de la fase 2 (automática): Damián corrigió E-008. La causa real no era solo el salto de página: en la muestra B la URL se corta dentro de una misma página, en una entrada con sangría francesa, y la línea que termina en punto se leía como frase cerrada (`js/markdown_converter.js`, `closesSentence`). Se corrigieron las dos vías (esa y la unión entre páginas, `tryJoinAcrossPages`) con `continuesUrl` de `js/inline_text.js`. Pruebas: 149 de 149 con `python tests/run_tests.py`; Deno sin diferencias ni avisos; las de extremo a extremo dan 121 de 122 (falla solo la de E-007, a propósito).
- Último paso terminado (2026-12-03): nueva prueba de Violeta de la vuelta 1 (informe en `docs/pruebas/2026-12-03-fase-2-vuelta-1.md`, commit f22596a). E-008 corregido; los seis criterios de la fase 2 PASAN (URL de B: 15 de 15). Nuevo defecto E-009 (Medio), efecto de la corrección: una URL completa que termina en `/` o `-` al pie de una página se pega con la primera línea de la página siguiente aunque sea otra entrada en mayúscula. No aparece en las muestras.
- Vuelta 2 de la fase 2 (D-34): Damián corrige E-009.
- Vuelta 2: Damián corrigió E-009 (commit c2306b2), cambiando `continuesUrl`, que usan la unión de líneas, el cierre de frase y la unión entre páginas; 152 de 152 pruebas en verde y Deno sin diferencias ni avisos.
- Último paso terminado (2026-12-03): nueva prueba de Violeta de la vuelta 2 (informe en `docs/pruebas/2026-12-03-fase-2-vuelta-2.md`, commit fffce5b). E-009 corregido y E-008 sigue corregido; los seis criterios de la fase 2 PASAN; salida de A, B y C idéntica antes y después; libro en escritorio 1,32 a 1,39 s, sin cambio. Dos defectos nuevos, Bajo, de la regla de URL, que no aparecen en las muestras: E-010 (una URL cortada tras `/` o `?x=` ya no sigue con una sola palabra en mayúscula sin marca de URL; efecto de la corrección) y E-011 (una entrada cuya primera palabra lleva `/` o `x.y` se pega a una URL completa al pie de página; ya pasaba antes).
- Vuelta 3 de la fase 2 (D-35), la última: Damián corrigió E-010 y E-011 (commit dc2ca79) en `continuesUrl` de `js/inline_text.js`: tras una URL que termina en `/`, `?x=` o similar, una pieza en mayúscula continúa la URL si es una palabra sola, o si su primera palabra lleva marca de URL y no le sigue otra palabra en mayúscula (`I/O Systems`, `AT&T Corp.` y `McDonald.com Inc.` quedan como entradas). Límite conocido: una línea de una sola palabra en mayúscula que sigue a una URL completa terminada en `/` o `-` (por ejemplo un título de una palabra del mismo tamaño que el cuerpo) se une a la URL. 156 de 156 pruebas en verde con `python tests/run_tests.py`; las de extremo a extremo dan 135 de 136 (falla solo la de E-007, a propósito); Deno sin diferencias ni avisos; A, B y C salen idénticas antes y después.
- Último paso terminado (2026-12-03): nueva prueba de Violeta de la vuelta 3 (informe en `docs/pruebas/2026-12-03-fase-2-vuelta-3.md`, commit 35276ca). E-010 y E-011 corregidos; E-008 y E-009 siguen corregidos; los seis criterios de la fase 2 PASAN; salida de A, B y C idéntica antes y después. Nuevo defecto E-012 (Bajo), que no aparece en las muestras: una entrada que empieza con una palabra con `&`, `/` o `x.y` y cuya segunda palabra no va en mayúscula («AT&T. (2019).») se pega a una URL completa al pie de página. O-9: una palabra sola del cuerpo (por ejemplo «Conclusiones») tras una URL terminada en `/` se une a ella; es el costo de E-010. No quedan vueltas (D-35).
- E-012 se corrige en un encargo de pulido tras el cierre (D-36).
- Evidencia para el cierre de la fase 2 (2026-12-03), del responsable técnico, sobre f429230 (último cambio de producto dc2ca79), servido como sitio estático: RNF-01 PASA (solo GET al propio sitio, jsDelivr y cdnjs con las muestras A y C, worker incluido; novedad: `qcms_bg.wasm` de jsDelivr, una descarga de pdf.js para el color de las imágenes); RNF-09 PASA (0 errores, avisos y excepciones con A y C); RF-07 PASA con clic real.
- Evidencia para el cierre de la fase 2 (2026-12-03), del titular, en un celular (criterio 5, D-30): con el libro de 142 páginas, «Fue muy rápido, menos de 5 segundos, la barra avanzo al 100». No dijo si terminó completo o mostró el aviso; el criterio se cumple con cualquiera de los dos.
- Último paso terminado (2026-12-03): cierre de la fase 2, aprobado por el titular (D-37).
- Encargo de pulido aprobado (D-38): E-012, E-003, E-004, E-007, la CSP, O-5 y el comentario largo.
- Pulido de D-38 implementado por Damián (2026-12-03), seis de siete puntos: E-012 (commit 1f6c3c6), E-003 y E-004 (f6c8cc1), E-007 (8e26790), O-5 (dff513d) y el comentario largo (90db7c3). La CSP no se tocó: sin `'unsafe-inline'` y con el hash del `importmap`, el script en línea que `../dev_server.py` agrega a cada página queda bloqueado y la consola da un error en local, así que no se cumple la condición de la sección 6 de `docs/03-arquitectura.md`. Pruebas: 171 de 171 con `python tests/run_tests.py`; 144 de 144 de extremo a extremo; Deno sin diferencias ni avisos. Las salidas de A y B cambian como se espera (título del documento, líneas centradas); la de C no cambia.
- Prueba de Violeta del pulido (2026-12-03, informe en `docs/pruebas/2026-12-03-pulido.md`, commit 3abb704): E-012, E-003, E-004, E-007 y O-5 corregidos; comentario largo partido; E-001, E-002, E-005, E-006 y E-008 a E-011 siguen corregidos; criterios de las fases 1 y 2 pasan con las tres muestras; 171 de 171 y 159 de 159 en verde. Cambios en A (3 sitios) y B (1 sitio) juzgados aceptables; C idéntica.
- Evidencia del responsable técnico tras el pulido (2026-12-03), sobre el commit 3abb704 servido como sitio estático: RNF-01 PASA (solo GET al sitio, a jsDelivr y a cdnjs; ningún POST lleva el PDF ni el resultado), RNF-09 PASA (0 mensajes de consola con A y C) y RF-07 PASA (con clic real: sin resultado sale sin preguntar; con resultado, editado o no, sale el aviso).
- Último paso terminado (2026-12-03): el titular dio por bueno el pulido (D-40).
- Fase 3 aprobada (D-41). Thiago entregó la propuesta de la fase (2026-12-03), sin escribir en el repositorio: fondo con Three.js 0.170.0, CSP sin cambios, textos exactos de la fila de 2.12 y de la tarjeta del portal, y 7 dudas para el titular.
- Dudas de la propuesta respondidas por el titular (D-42 a D-49) y propuesta aprobada (D-50).
- Thiago actualizó `docs/03-arquitectura.md` con la fase 3 (commit 5afb198, 2026-12-03).
- Último paso terminado (2026-12-03): Damián implementó los pasos 3.2 y 3.3. Fondo 3D en `js/animations.js` (Three.js 0.170.0 por `import()`, comprobación de WebGL 2 antes de cargarlo, cuatro condiciones de `shouldAnimate`, `data-animation` en el lienzo), con sus tokens en `css/styles.css`, el lienzo y el `importmap` en `index.html`, tres llamadas en `js/main.js`, `tests/animations.test.js` y la fila de Three.js en `CREDITS.md`. Fuera del proyecto, con el texto exacto aprobado: fila de 2.12 y línea del árbol de 2.4 en `../CLAUDE.md`, tarjeta en `../index.html` y `__pycache__/` en `../.gitignore`; y la descripción del `README.md`. Pruebas: 186 de 186 con `python tests/run_tests.py`; Deno sin diferencias ni avisos.
- Prueba de Violeta de la fase 3 (informe `docs/pruebas/2026-12-03-fase-3.md`, commit 4461e55): criterios 1 a 4 PASAN (criterio 1 medido según D-48 en tres corridas); textos de D-43 a D-47 literales; fases 1 y 2 siguen cumpliéndose; salidas de A, B y C idénticas; 186 de 186, 183 de 183 y 20 de 20. Un hallazgo de documentación, E-013 (Bajo), corregido por Antonella el 2026-12-04.
- Evidencia del responsable técnico tras la fase 3 (2026-12-04), sobre el commit 4461e55 servido como sitio estático: RNF-01 PASA (solo GET al sitio, a jsDelivr, incluido `three.module.js`, y a cdnjs; ningún POST lleva el PDF ni el resultado), RNF-09 PASA (0 mensajes de consola con A y C, también en el navegador de la app con tarjeta gráfica real) y RF-07 PASA (con clic real).
- El titular publicó la web (2026-12-04) e informó, en sus palabras: «ya subi los cambios y no sale ningun error en consola, y todo funciona bien». Es la evidencia de la consola de la web publicada (D-49). Después añadió: «Si funciona bien en movil sin errores». Falta que confirme en concreto Copiar (criterio 6) y el fondo quieto al convertir en el celular (D-49).
- JPEG 2000 o JBIG2 queda como límite conocido (D-55). Thiago escribió en `03-arquitectura.md` los textos aprobados en D-52 a D-54 (commit 2878c6d, 2026-12-04). Al cerrar la fase 3 hay que poner al día lo que ese documento aún da como pendiente de la web publicada (3a, X2, 8.2, 8.5 y sección 10).
- Evidencia del titular en el celular con la web publicada (2026-12-04): a «¿Confirmas que en el celular, con la web publicada, Copiar funcionó y el fondo se quedó quieto mientras convertía?» respondió «Sí, las dos». Cumple el criterio 6 de la fase 3 y la fila del fondo en el celular de D-49.
- Visto bueno del titular a los tres `.md` (2026-12-04), criterio 5: a «¿Das tu visto bueno a los tres `.md` de las muestras A, B y C?» respondió «Visto bueno».
- Textos P1 a P8 para `03-arquitectura.md` aprobados (D-56) y escritos por Thiago (commit ba155b8, 2026-12-04). Textos F1 a F4 y C1 sobre la prueba del celular de la fase 2 aprobados (D-58) y escritos por Thiago (commit a99ba09).
- Último paso terminado (2026-12-04): cierre de la fase 3, aprobado por el titular (D-59). Termina el plan aprobado.
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece.
- Nota (2026-12-02): la sesión «Agents Work», como responsable técnico por delegación (D-70 de `agents-work`), respondió «opción 1» a las carpetas y pidió lanzar a Violeta. No se tomó como «va»: solo cuenta la respuesta del titular en la conversación del proyecto. El titular respondió el 2026-12-03 (D-16).
- Evidencia para el cierre (2026-12-02), del responsable técnico, que el plan asigna (sección «Criterios que no comprueba Violeta»). Probado sobre el commit 0d4fd4d, servido como sitio estático: RNF-01 (pestaña de red) PASA, solo GET sin cuerpo a la propia página, jsDelivr y cdnjs, incluido el hilo de lectura, con las muestras A y C; RNF-09 (consola) PASA, cero errores y avisos; RF-07 (aviso al salir) PASA con clic real. Si la nueva prueba de Violeta lleva a cambiar el código, se repiten. Falta el celular (titular). Pulido propuesto: quitar `'unsafe-inline'` de `script-src` en la CSP usando el hash del importmap.

### Respuestas de la entrevista

| Fecha | Pregunta | Respuesta literal |
|---|---|---|
| 2026-12-02 | ¿Para qué vas a usar el `.md`? | «Para una IA» |
| 2026-12-02 | ¿Quién va a usar la web? (1 solo tú, 2 personas conocidas, 3 cualquiera) | «Opción 3, cualquiera» |
| 2026-12-02 | ¿Qué quieres que este haga mejor que los convertidores existentes? (1 privacidad, 2 calidad, 3 costo, 4 proyecto propio) | «Privacidad» |
| 2026-12-02 | ¿Qué quieres poder hacer con el `.md`? (1 descargar, 2 copiar, 3 ver en pantalla, 4 editar en la página) | «Las cuatro» |
| 2026-12-02 | ¿Qué hago con las imágenes del PDF? (1 marca con su pie de figura, 2 archivos aparte en `.zip`, 3 dentro del `.md`, 4 quitarlas) | «Opción 1» |
| 2026-12-02 | ¿Qué hago con las tablas? (1 tabla de Markdown si se reconocen las columnas y si no texto en orden con marca, 2 siempre tabla, 3 siempre texto, 4 solo marca) | «Opción 1» |
| 2026-12-02 | ¿Qué hago con las notas al pie? (1 notas al pie de Markdown al final de su sección, 2 entre paréntesis, 3 todas al final sin enlace, 4 quitarlas) | «Opción 1» |
| 2026-12-02 | ¿Qué hago con un PDF escaneado? (1 detectarlo y avisar, OCR en fase posterior; 2 OCR desde la primera versión; 3 no detectarlo) | «Opción 1» |
| 2026-12-02 | ¿Qué hago con los números de página y lo que se repite en cada página? (1 quitarlos y unir el párrafo cortado, 2 quitarlos con marca de página, 3 dejarlos) | «Opción 1» |
| 2026-12-02 | ¿Cuántos PDF se convierten a la vez? (1 uno a la vez, 2 varios con su `.md` cada uno, 3 varios en un solo `.md`) | «Opción 1» |
| 2026-12-02 | ¿Qué hago con el tamaño de los PDF? (1 sin tope fijo, con avance, cancelar y aviso si el equipo no alcanza; 2 tope fijo; 3 que decida Thiago) | «Opción 1, con una barra de carga  de 0 a 100%» |
| 2026-12-02 | ¿Qué estilo visual quieres? (1 el de la colección, tarjeta y fondo 3D sutil que se detiene al convertir; 2 sobrio sin animación; 3 estilo propio) | «Opción 1» |
| 2026-12-02 | ¿La web tiene modo oscuro? (1 sigue el modo del equipo, 2 lo sigue y tiene botón, 3 solo claro, 4 solo oscuro) | «Opción 1» |
| 2026-12-02 | ¿La web recuerda algo entre visitas? (1 nada del documento, con aviso antes de cerrar si hay un resultado sin descargar ni copiar; 2 guarda el último `.md`; 3 nada y sin aviso) | «Opción 1» |
| 2026-12-02 | ¿Qué autorizas para leer el PDF? (1 que Thiago proponga una librería por CDN con versión fija, que se aprueba con su propuesta; 2 lector propio; 3 ninguna librería) | «Opción 1» (enviada dos veces por una interrupción) |
| 2026-12-02 | ¿En qué idioma está la interfaz? (W-5; 1 solo español, 2 español e inglés) | «1» |
| 2026-12-02 | ¿Cómo sabremos que la conversión quedó bien? (1 lista medible con las tres muestras, 2 revisión a ojo del titular, 3 las dos: lista que revisa Violeta y luego visto bueno del titular) | «Opción 3» |

### Estado de la cadena

| Campo | Valor |
|---|---|
| Vía | Ligera (encargo de textos legales; decisión del titular del 2026-12-21, «Opción 1») |
| Paso actual | Encargo de textos legales, fase 2 (autorizada por el titular el 2026-12-21; propuesta técnica de Thiago aprobada el 2026-12-22): nueva prueba de Violeta de la vuelta 3 terminada, con E-005 (Bajo) en `pdf_to_md`. El titular autorizó el 2026-12-22 su corrección fuera del tope de tres vueltas: toca la corrección de Damián y después una nueva prueba de Violeta solo de `pdf_to_md` |
| Vuelta | 3, la última, más una corrección de E-005 fuera del tope (autorizada por el titular el 2026-12-22, «Sí, autorizo la corrección de E-005») |
| «va» pendiente | Ninguno hasta el informe de Violeta |
| Último agente lanzado | Violeta (aw:violeta), nueva prueba de la vuelta 3 de la fase 2 del encargo de textos legales, 2026-12-22; terminado, commits d497468 y 8152ff2, informe en `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-3-prueba.md`. Informe presentado al titular |
| Fecha | 2026-12-22 |

## 3. Pendiente del titular

- Nada pendiente.

## 4. Decisiones abiertas

Ver `docs/02-decisiones-tecnicas.md`.

Ninguna. La CSP se resolvió el 2026-12-03: se deja con `'unsafe-inline'` (D-39).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| `docs/02-decisiones-tecnicas.md` | Decisiones y aprobaciones del titular |
| `docs/03-arquitectura.md` | Stack, componentes, modelo de datos, sistema de diseño, pruebas sin abrir un navegador a mano (8.4) y lo que no cubren (8.5) |
| `docs/01-plan-de-trabajo.md` | Visión, alcance, «Queda fuera», fases, criterios, estimación y registro de cambios |

## 6. Cómo retomar el trabajo

Leer `GUIA_PROYECTOS.md`, `../CLAUDE.md`, este archivo y `docs/02-decisiones-tecnicas.md`. Seguir desde «Siguiente paso».

Pruebas (necesitan conexión, porque pdf.js se carga por CDN; sin ella fallan con aviso, D-10): desde esta carpeta, `python tests/run_tests.py`. Lanza `../dev_server.py` en el puerto 8137 y Chrome sin ventana, y termina con código 0 (todo en verde), 1 (alguna falla) o 2 (no pudo ejecutarse). Formateador y análisis: Deno 2.9.8, solo como herramienta de desarrollo en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config index.html css js tests` y `deno lint --no-config js tests`.

Pruebas de extremo a extremo de Violeta (D-16), también con conexión y con las tres muestras del titular en su equipo: `python tests/e2e/test_acceptance.py`, en los puertos 8138 y 9238. Forman parte del cierre de cada fase. Con el pulido de D-38 pasan todas, incluidas las de E-007 y E-012, que fallaban a propósito. Las de lo que la fase 3 cambia fuera del proyecto (`../CLAUDE.md`, `../index.html`, `../.gitignore` y el `README.md`) están en `python tests/e2e/test_phase_three_outside.py`.

Prueba de un PDF con JavaScript incrustado (D-60), también con conexión: `python tests/e2e/test_embedded_javascript.py`, en los puertos 8138 y 9238. Tarda unos 11 segundos. Se ejecuta en cada cierre de encargo y al subir la versión de pdf.js.

## 7. Notas técnicas que no son obvias

### Material de guía (2026-12-02)

El titular entregó tres PDF de muestra. Están en su equipo, fuera del repositorio, y **no se copian a él**: dos traen el nombre de una persona y el tercero es un libro con derechos de terceros (2.9 de `../CLAUDE.md`).

| Muestra | Páginas | Lo que trae |
|---|---|---|
| A. Propuesta académica | 2 | Encabezados, cursivas, lista numerada con negrita inicial, viñetas, número de página |
| B. Ensayo académico | 9 | Lo de A, más dos tablas, tres fotos, un diagrama de cajas, una gráfica de líneas, pies de figura y referencias con URL partidas en dos líneas |
| C. Libro | 142 | Portada en imagen, índice con puntos guía y vínculos, notas al pie en cada página, tablas anchas cortadas por el borde en el propio PDF, diagramas con texto |

Comprobado al leerlos: los tres tienen capa de texto (ninguno es escaneado). Al extraer el texto aparecieron estos problemas: las celdas de las tablas salen como líneas sueltas, los números de los ejes de la gráfica y el texto de las cajas del diagrama salen mezclados con el texto, la llamada de una nota al pie queda pegada a la palabra (`calentó1`), las URL quedan partidas y se cuelan los números de página.

### Notas de la fase 2 (2026-12-03)

- El lector pide a pdf.js `fontExtraProperties` y `disableFontFace`; el nombre real de la fuente sale de `page.commonObjs.get(fontId).name` después de `getOperatorList()`. Las rutas de la lista de operaciones usan los códigos 0 (moveTo), 1 (lineTo) y 4 (cerrar), que son los observados en las muestras; los códigos 2 y 3 (curvas) se tratan por inferencia, sin muestra que los use.
- Un fragmento derecho de una sola letra tras un guion («casa- y») se trata como raya y conserva el espacio. Es una suposición de Damián que va más allá de lo medido en la arquitectura.
- Una llamada de nota puede quedar sola, entre dos líneas: `buildLines` la une a la línea de abajo si es pequeña, numérica y está elevada hasta 0,7 veces el tamaño de la línea.
- Los módulos nuevos son `js/inline_text.js` (guiones, URL, índice y negrita o cursiva), `js/footnotes.js` y `js/page_regions.js` (tablas, imágenes y figuras). Sus pruebas están en `tests/`.

