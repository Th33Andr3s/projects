# Informe de pruebas: book_life, fase 6 del encargo 2

Nombre sugerido: `docs/pruebas/2026-12-07-encargo-2-fase-6.md`

Lo que no guardé: no guardé este informe en `docs/pruebas/` ni hice commits (restricción del titular). Dejé **sin commit** cuatro archivos de pruebas nuevos y un cambio en `tests/index.html` (sección 9).

## 1. Resumen

Probé los commits 9135007, 9bf45c8, e0af810 y 0a0b34e, de forma independiente, contra los 10 criterios del plan.

| Qué | Resultado |
|---|---|
| Suite de Damián en HEAD (`python tests/run_tests.py`) | 222 ejecutadas, 222 pasan, 0 fallan. Código de salida 0 |
| La misma suite en cada commit por separado (9135007, 9bf45c8, e0af810) | 222/222 en los tres, sobre copias con `config.js` falso |
| Repetición | 6 corridas seguidas 222/222, de unos 24 s (el lanzador corta a los 60 s) |
| Zonas horarias (Chrome, anulando la zona) | 222/222 en America/Bogota, UTC, Pacific/Kiritimati (+14), Pacific/Pago_Pago (−11) y Asia/Kolkata |
| Mis pruebas nuevas | 23 ejecutadas: 22 pasan, 1 FALLA (E-001) |
| Proyecto con mis pruebas | **245 ejecutadas, 244 pasan, 1 falla**, 0 bloqueadas, 0 no ejecutadas |
| Formato y análisis | `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`, sin diferencias ni avisos (Deno 2.9.8) |
| Control negativo | 110 alteraciones en copias fuera del repositorio: 96 hacen fallar la suite, 1 la deja sin terminar en 60 s (código 2), 13 pasan (detalle en 3) |

- `python -m py_compile tests/run_tests.py` compila.
- El ejecutor y el lanzador son idénticos byte a byte a los de `financial_calculator` (`cmp`).
- El paso a `globalThis` y a `peek_book_animation` sin `async` lo revisé leyendo el diff: toca solo esos sitios.
- Ninguna copia de trabajo usó el `js/config.js` real. Todas llevaban valores falsos. No leí ni creé `.env`, ni toqué Supabase.
- Busqué por programa la URL, el host y la clave del `config.js` real en todos los archivos versionados salvo el propio `config.js`, y en los mensajes de los 4 commits. Aparecen en 0 archivos. Tampoco aparecen en los archivos temporales, que ya borré.

Criterios del plan:

| # | Criterio | Estado |
|---|---|---|
| 1 | `run_tests.py` sale con 0 y `PASS n/n` | CUMPLE (comprobado) |
| 2 | Ninguna petición hacia Supabase ni otra dirección externa, con la red externa bloqueada | CUMPLE para la página; ver observación O-2 |
| 3 | Sin sesión la página no muestra ni pide datos | CUMPLE al abrir sin sesión. Tras cerrar sesión queda un resto oculto: **E-001** |
| 4 | Alterar una regla clave, también en ±1, hace fallar una prueba | CUMPLE (comprobado, con matices en 3) |
| 5 | Deno sin diferencias ni avisos | CUMPLE (comprobado) |
| 6 | Sin español en los comentarios y mismas líneas `//` vacías | CUMPLE (comprobado) |
| 7 | Paquete minificado idéntico tras formatear y traducir | Formato: CUMPLE. Traducción: **no es idéntico**, por una causa menor (O-1) |
| 8 | Ningún dato real, URL ni clave en `tests/` ni en los documentos nuevos | CUMPLE en `tests/` y en lo existente. Documentos nuevos: NO EJECUTADA, aún no existen |
| 9 | Informes en `docs/pruebas/` | Pendiente de que lo guardes tú |
| 10 | Documentos sin contradicciones | NO EJECUTADA: los documentos de la fase están pendientes |

## 2. Estado de errores anteriores

No hay informe anterior de esta fase en `docs/pruebas/` (la carpeta aún no existe).

## 3. Errores

### E-001: tras cerrar sesión queda en la página el nombre del capítulo, en un elemento oculto
- **Severidad:** Bajo. El titular puede subirla: la regla de contenido privado es central en este proyecto.
- **Dónde:** `reset_book()` en `js/book.js`, al cerrar sesión desde la lectura.
- **Cómo se encontró:** una prueba mía lee `textContent` de todo el documento. La de Damián usa `innerText`, que ignora lo oculto.
- **Pasos para reproducir:**
  1. Entra con una cuenta y crea un capítulo que tenga páginas.
  2. Abre el libro y ve a la hoja de ese capítulo (`page_slider` en 1).
  3. Vuelve al inicio y pulsa «Cerrar sesión».
  4. Mira `#page_indicator` y el atributo `aria-valuetext` de `#page_slider`.
- **Esperado:** vacíos. El comentario de `reset_book` dice: «nothing of the book may remain on screen».
- **Obtenido:** `Capítulo 1: <nombre del capítulo>` en el texto de `#page_indicator` y en `aria-valuetext` de `#page_slider`, dentro de la pantalla oculta, hasta recargar la página. Si el libro se deja en una entrada, no queda nada.
- **Frecuencia:** siempre (4 de 4).
- **Evidencia:** prueba `cerrar sesión desde una hoja de capítulo: el indicador de página no conserva el nombre del capítulo` (`tests/signout_cleanup.test.js`).
- **Causa raíz:** comprobada. `reset_book` vacía `#spread` y `#leaf_layer`, pero no `page_indicator` ni `aria-valuetext`.
- **Corrección posible (para Damián, no la apliqué):** en `reset_book()`, añadir `dom.page_indicator.textContent = "";` y `dom.page_slider.removeAttribute("aria-valuetext");`. En una copia fuera del repositorio con esas dos líneas la suite dio 245/245.
- **Estado:** abierto. La prueba queda en rojo a propósito hasta que se corrija.

### Observaciones (no son errores)
- **O-1. Minificado tras traducir:** el paquete de `deno bundle --minify` de e0af810 y el de 0a0b34e **no son idénticos**. Mi comparación fue sobre copias con `config.js` falso.
  - Diferencia: 80 145 contra 80 146 bytes. Son solo 3 líneas `//` dentro de plantillas de texto GLSL en `js/animations.js`. El minificador no las quita porque son parte de una cadena.
  - Sin minificar, ninguna línea que no sea comentario cambia entre e0af810 y 0a0b34e. Comparando sin comentarios, los 13 archivos de `js/`, `index.html` y `css/styles.css` son idénticos.
  - Damián dice en el commit que el minificado cambia «de nombres». En mi corrida no pasó eso: cambian esas 3 líneas, y se pueden verificar con ese comando.
  - Formato: el paquete minificado de 9bf45c8 y el de e0af810 son idénticos (sha256 `f40cb2e3…`). El control cae: el paquete previo a `globalThis` difiere.
- **O-2. Tráfico propio de Chrome:** con `--host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"` y `--log-net-log` la suite dio 222/222.
  - De las peticiones que inicia la página, 3 156 fueron a 127.0.0.1 y 0 a otra dirección.
  - Aparecen peticiones sin origen de página (`initiator: "not an origin"`) a dominios de Google, sobre todo `content-autofill.googleapis.com` (219 por corrida), más `clients2`, `accounts`, `update`, etc. Son de Chrome, no de la página.
  - Según la arquitectura 10.14 eran 4 direcciones de Google; ahora veo más, y las atribuyo a Chrome (hipótesis de la arquitectura, confirmada por el origen vacío).
  - Quitar el muro hace caer 2 pruebas del muro.
  - Si el titular quiere el criterio 2 en sentido estricto, habría que desactivar el autofill de Chrome en el lanzador. Eso cambia un archivo idéntico al de otros proyectos, así que no lo toqué.
- **O-3. Corrida no repetible:** una vez, durante el control negativo, una corrida dio 145 fallos con una alteración que debía dar 1 o 2. Al repetirla sola dio 3/245, y en 6 corridas limpias dio 222/222. Atribuyo lo ocurrido a carga de máquina (**hipótesis**). La suite tiene un margen de 2,4 veces frente a los 60 s del lanzador.
  - Antes de eso, durante unos 8 minutos, lancé dos cargas a la vez por error. Los fallos de 7 alteraciones salieron inflados. Las repetí una a una y todas siguen detectadas, con 1 a 3 fallos cada una.
- **O-4. `peek_book_animation` sin `async`:** hay una diferencia teórica. Si `peek_book` lanzara de forma síncrona, antes era un rechazo y ahora una excepción. No es alcanzable en el código actual: **leído, no probado**.
- **O-5. Commit 0a0b34e:** usa tipo `docs`, aunque toca comentarios en archivos de código. Es discutible, no un fallo.

### Alteraciones que NO hacen fallar la suite de Damián (13)
Hice cada alteración en una copia y ejecuté el lanzador real.

- **Con hueco real, ya cubiertas por mis pruebas (4):** vuelven a fallar con mis pruebas.
  - No vaciar el libro (`reset_book`) al cerrar sesión.
  - No vaciar los capítulos (`reset_chapters`) al cerrar sesión.
  - Un periodo del mismo mes de dos años distintos que omite el año.
  - La fecha `AAAA-MM-D` de un solo dígito aceptada en correcciones.
- **Con hueco sin cubrir (2):**
  - `MIN_MEASURABLE_PAGE_SIZE` ±1, en `js/book.js`: ninguna prueba cae en ese borde.
  - Guardar la sesión en `localStorage` en vez de `sessionStorage` (D-03): el falso descarta las opciones del cliente. La arquitectura 10.14 ya lo declara como no cubierto.
- **Equivalentes o redundantes (7):**
  - `>` frente a `>=` en el recorte 4:3, que da el mismo resultado.
  - No limpiar la caché de fotos en `handle_logout`, porque `apply_session(null)` ya la limpia.
  - Escape sin sesión, porque lo frena `go_to`.
  - Quitar solo la comprobación del mes o solo la del año en `is_real_iso_date`: se cubren entre sí y con la del día.
  - Quitar la comprobación de capítulos con el mismo `first_offset`: no alcanzable con datos válidos de la base.
  - Una alteración (`total_entries + 1` en el pie «Entrada N de M») que deja la suite sin terminar en 60 s (código 2): cuenta como detectada.

## 4. No cubierto
- El proyecto real de Supabase (RLS, disparador de `sort_date`, función `book_chapter_list`, políticas de almacenamiento) y la librería real: fuera de alcance por orden del titular. Declarado en la arquitectura 10.14.
- Navegadores distintos de Chrome 158 de escritorio, celular real, iPhone, lector de pantalla real.
- Contraste medido, tamaños táctiles de 44 px y de 360 px de ancho, texto al 200 %, rendimiento. Mis pruebas de accesibilidad miran solo el DOM, no el árbol de accesibilidad real.
- 3D, Lottie, giro de hojas y tipografía Lora: bloqueados por el muro en las pruebas.
- Documentos de la fase (criterios 8, 9 y 10): no existen aún.
- Cobertura de código: no se mide.

## 5. Pruebas recomendadas
> Recomiendo esta prueba: el cliente falso de Supabase debería anotar las opciones con que se crea (almacenamiento de sesión). Puede tomar 1 hora (estimado, no medido). Sirve para vigilar D-03 (sesión solo mientras la pestaña está abierta), hoy sin prueba.

> Recomiendo esta prueba: un recorrido con lector de pantalla real y con el celular del titular, sobre la página publicada. Puede tomar 1 o 2 horas (estimado, no medido). Sirve para accesibilidad y 3D, que esta vía no ve.

> Recomiendo esta prueba: lanzar el lanzador con una opción que desactive el autofill de Chrome. Puede tomar 30 minutos (estimado, no medido). Sirve para que el criterio 2 sea cierto también para el tráfico propio del navegador.

## 6. Dudas para Antonella
1. **E-001**: ¿se corrige en esta fase (opción recomendada, son 2 líneas para Damián) o se acepta por escrito? Mientras tanto, mis pruebas dejan la suite en rojo (244/245).
2. **O-1**: ¿se da por cumplido el criterio 7 con la explicación de los comentarios dentro de cadenas GLSL, o se prefiere que Damián deje esas 3 líneas sin traducir?
3. **Mis pruebas sin commit:** ¿las commitea Antonella en esta fase, o las dejo fuera hasta que se corrija E-001?

## 7. Lecciones
- Comprobar «no queda nada tras cerrar sesión» con `textContent` y con atributos, no con `innerText`, que oculta lo oculto.
- Para una alteración que parece trivial, repetirla sola antes de creer un recuento enorme de fallos: una carga extra de la máquina infló siete resultados.
- Al comparar el paquete minificado, los comentarios dentro de cadenas de código (GLSL) sí entran en el paquete.

## 8. Guía leída
Guía leída: líneas 1 a 2007 de 2007, entera. También `docs/06-lecciones.md` (1 a 75). Secciones aplicadas: 1, 2, 11 (H.1 a H.7), 12, 13, 16 y 20.5, además de `CLAUDE.md` 1.2, 1.3, 2.5, 2.6, 2.9, 2.17 y la arquitectura 10.1 a 10.14. La regla del proyecto de no hacer commits en este encargo (orden del titular) no choca con la guía.

## 9. Archivos y commits
Commits: ninguno, por orden del titular.

Archivos que escribí en `book_life/tests/` (sin commit):
- `hostile_text.test.js` (6 pruebas: texto hostil como texto en lista, lectura, capítulos, saludo, correcciones y descarga).
- `signout_cleanup.test.js` (2 pruebas; la segunda es la de E-001).
- `dates_extra.test.js` (9 pruebas: periodo del mismo mes de años distintos y fechas inválidas en correcciones).
- `accessible_names.test.js` (6 pruebas de nombres accesibles por pantalla).
- `index.html`: añadí los 4 archivos a `TEST_FILES`.

Las cuatro pruebas pasan `deno fmt` y `deno lint`. Comprobé que pueden fallar:
- Cambiar `textContent` por `innerHTML` en `create_element` hace fallar 4 pruebas hostiles.
- Quitar los tres `aria-label` de `index.html` que alteré uno a uno hace fallar las de nombres accesibles.
- Las alteraciones de `reset_book`, `reset_chapters`, el periodo y la fecha de un dígito hacen fallar sus pruebas.

Copias temporales con valores falsos, perfiles de Chrome y paquetes: borrados. Sin procesos míos vivos.

— Violeta · Testing y auditoría
