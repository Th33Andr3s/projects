# CONTEXTO — Convertidor de PDF a Markdown

Última actualización: 2026-12-02

## 1. Qué es

Una web estática que convierte archivos PDF a Markdown (`.md`). Es un proyecto nuevo del repositorio `projects`, con las reglas de `../CLAUDE.md` y de `GUIA_PROYECTOS.md`. El alcance se define en la entrevista.

## 2. Estado actual

- Fase en curso: fase 1, paso 1.1 (propuesta técnica y de diseño de Thiago).
- Último paso terminado: `docs/03-arquitectura.md` escrito por Thiago (commit 6d96511), con la condición de D-07.
- Siguiente paso: «va» del titular a los ajustes del plan (texto exacto revisado con los cuatro puntos de 8.5 de la arquitectura). Después, dos dudas de Thiago sobre la arquitectura (lanzador `tests/run_tests.py`, pruebas con internet) y cinco dudas de producto, una por mensaje. Luego se lanza a Damián.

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
| Paso actual | 2. Propuesta y arquitectura de la fase 1 terminadas; faltan respuestas del titular antes de lanzar a Damián |
| Vuelta | — |
| «va» pendiente | Ajustes al plan (texto exacto); dudas A y B de Thiago; cinco dudas de producto |
| Último agente lanzado | Thiago (aw:thiago), 2026-12-02 |
| Fecha | 2026-12-02 |

## 3. Pendiente del titular

- Aprobar el texto exacto de los ajustes al plan, y responder dos dudas de arquitectura y cinco de producto.

## 4. Decisiones abiertas

Ver `docs/02-decisiones-tecnicas.md`.

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| `docs/02-decisiones-tecnicas.md` | Decisiones y aprobaciones del titular |
| `docs/03-arquitectura.md` | Stack, componentes, modelo de datos, sistema de diseño, pruebas sin abrir un navegador a mano (8.4) y lo que no cubren (8.5) |
| `docs/01-plan-de-trabajo.md` | Visión, alcance, «Queda fuera», fases, criterios, estimación y registro de cambios |

## 6. Cómo retomar el trabajo

Leer `GUIA_PROYECTOS.md`, `../CLAUDE.md`, este archivo y `docs/02-decisiones-tecnicas.md`. Seguir desde «Siguiente paso».

## 7. Notas técnicas que no son obvias

### Material de guía (2026-12-02)

El titular entregó tres PDF de muestra. Están en su equipo, fuera del repositorio, y **no se copian a él**: dos traen el nombre de una persona y el tercero es un libro con derechos de terceros (2.9 de `../CLAUDE.md`).

| Muestra | Páginas | Lo que trae |
|---|---|---|
| A. Propuesta académica | 2 | Encabezados, cursivas, lista numerada con negrita inicial, viñetas, número de página |
| B. Ensayo académico | 9 | Lo de A, más dos tablas, tres fotos, un diagrama de cajas, una gráfica de líneas, pies de figura y referencias con URL partidas en dos líneas |
| C. Libro | 142 | Portada en imagen, índice con puntos guía y vínculos, notas al pie en cada página, tablas anchas cortadas por el borde en el propio PDF, diagramas con texto |

Comprobado al leerlos: los tres tienen capa de texto (ninguno es escaneado). Al extraer el texto aparecieron estos problemas: las celdas de las tablas salen como líneas sueltas, los números de los ejes de la gráfica y el texto de las cajas del diagrama salen mezclados con el texto, la llamada de una nota al pie queda pegada a la palabra (`calentó1`), las URL quedan partidas y se cuelan los números de página.
