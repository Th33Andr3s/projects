# Informe de pruebas: fase 4 del encargo 2 (`tests/` y `CREDITS.md`)

Proyectos: `password_generator`, `to_do_list`, `random_generator` y `calendar`. Rama `main`, árbol limpio al empezar. Fecha: 2026-12-04.

Antonella: guárdalo tal cual en `<proyecto>/docs/pruebas/2026-12-04-encargo-2-fase-4.md`. Lo que afecta a un solo proyecto lo marco. No hay informe anterior mío de esta fase, así que no hay «estado de errores anteriores».

## 1. Resumen

El producto cumple los criterios de aceptación de la fase. Encontré 3 huecos de vigilancia en las pruebas de Damián y desfases de documentación. Ningún defecto Crítico ni Alto.

**Suite de Damián, con `python tests/run_tests.py`** (exit 0 en las cuatro):

| Proyecto | Ejecutadas | PASA | FALLA | BLOQUEADA | NO EJECUTADA |
|---|---|---|---|---|---|
| password_generator | 44 | 44 | 0 | 0 | 0 |
| to_do_list | 112 | 112 | 0 | 0 | 0 |
| random_generator | 124 | 124 | 0 | 0 | 0 |
| calendar | 175 | 175 | 0 | 0 | 0 |
| **Total** | **455** | **455** | **0** | **0** | **0** |

**Mis pruebas nuevas** (29): 6 en password_generator, 8 en to_do_list, 3 en random_generator y 12 en calendar. Las ejecuté en copias de `tests/` con mis archivos registrados en `TEST_FILES`: 50/50, 120/120, 127/127 y 187/187. Los 4 archivos están en commits míos. **Siguen sin registrar en `tests/index.html`**, que es config del ejecutor y no me toca; Damián debe añadirlos a `TEST_FILES`. Con ellos, los totales oficiales suben a 50, 120, 127 y 187.

**Comprobaciones de los criterios del plan** (cada una ejecutada):

| Comprobación | Resultado |
|---|---|
| Lanzador sale con 0 y `PASS n/n` | Cumple. Ejecuté también 6 fechas desplazadas por proyecto y 7 zonas horarias por proyecto: 0 fallos |
| Alterar una regla clave hace fallar una prueba | 174 mutantes en copias: 167 caen, 7 sobreviven. Detalle en la sección 3 |
| `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` | 0 diferencias y 0 avisos en los 4 proyectos, también con mis archivos nuevos |
| `py_compile` de `run_tests.py` | Pasa en los 4 |
| Ningún comentario en español | Cumple en `js/`, `index.html` y `css/` (filtro, más lectura de los diffs). Dos líneas marcadas son comillas con texto de pantalla |
| Mismas líneas `//` vacías | Cumple: 2/0/2 en password_generator, 2/0/1 en to_do_list, 2/0/0 en random_generator y 2/1/1/0 en calendar, antes y después |
| Paquete minificado idéntico tras formatear y traducir | Idéntico byte a byte en los 4 (`main.js`, `animations.js` y, en calendar, `dates.js` y `events.js`). El control negativo cae al cambiar `MAX_LENGTH` |
| Comentarios de `index.html` y `css/` | Sin comentarios, el resto es idéntico antes y después en los 4 |
| `window` por `globalThis` | Los 4 diffs solo cambian `window` por `globalThis`. Quedan `window` solo dentro de comentarios en inglés |
| Pruebas sin depender del día | Pasan con la fecha movida a 2027-01-31, 2027-12-31, 2028-02-29, 2027-03-01, 2026-12-06 y 2030-07-15 |
| Pruebas sin depender de la zona horaria | Pasan en Bogotá, Nueva York, Londres, Auckland, Calcuta, Kiritimati y Pago Pago |
| Pruebas con los CDN bloqueados | Pasan los 4 |
| Puerta de calidad que falla | Con cero archivos de prueba: FAIL 0/0. Con un archivo inexistente, un error al cargar, una promesa rechazada, una prueba que falla o una colgada: salida 1. Con Chrome inexistente: salida 2 |
| `test_runner.js` y `run_tests.py` | Idénticos entre los 4 y a los de `financial_calculator` (md5) |
| `CREDITS.md` | Coincide con lo que cargan las páginas: Font Awesome 6.7.2 y Three.js 0.170.0 |

Cómo repetirlo: desde cada carpeta de proyecto, `python tests/run_tests.py`.

## 2. Estado de errores anteriores

No aplica.

## 3. Errores y hallazgos (plantilla 20.5)

### E-001: ninguna prueba vigila que `random_generator` sortee con `crypto` (Medio, de cobertura; corregido por mi prueba)

- **Dónde:** `random_generator/js/main.js`, línea 80, `random_below = create_random_source(globalThis.crypto)`.
- **Pasos:**
  1. Copia el proyecto.
  2. Sustituye esa línea por `random_below = ((l) => Math.floor(Math.random() * l));`.
  3. Ejecuta `python tests/run_tests.py`.
- **Esperado:** FAIL. La regla del proyecto es «nunca `Math.random`» y el criterio dice que alterar una regla clave hace caer una prueba.
- **Obtenido:** `PASS 124/124`.
- **Causa:** la suite prueba `random_tools.js` con fuentes propias y la página con el azar real, pero no la conexión entre ambas. El diseño aprobado no la incluía.
- **Prueba de regresión:** `random_generator/tests/violeta_extra.test.js`, 3 pruebas. Dan valores dirigidos a `crypto.getRandomValues` dentro del `iframe` y comprueban lo que muestra la página: 123.456.789 da 123.456.790, el 4 en un dado de 6 da 5, y 0 y 1 dan Cara y Sello. Con la mutación caen las 3.
- **Estado:** corregido en pruebas; falta registrar el archivo.

### E-002: el redondeo de la entropía no tenía prueba (Bajo; corregido por mi prueba)

- **Dónde:** `password_generator/js/main.js`, `Math.round(options.length * Math.log2(...))`.
- **Pasos:** cambia `Math.round` por `Math.floor` en una copia y ejecuta el lanzador.
- **Obtenido:** `PASS 44/44`. Ningún valor de la tabla de 1.4 tiene decimales ≥ 0,5.
- **Esperado:** FAIL.
- **Prueba de regresión:** en `password_generator/tests/violeta_extra.test.js`. 11 caracteres con los cuatro tipos son 11 × log2(81) = 69,74, así que debe dar «70 bits». Con `floor` cae.
- **Estado:** corregido en pruebas; falta registrar.

### E-003: la fórmula de la Pascua no estaba vigilada para el 1 de abril (Bajo; corregido por mi prueba)

- **Dónde:** `calendar/js/dates.js`, `Math.floor((h + l - 7 * m + 114) / 31)`.
- **Pasos:** cambia 114 por 113 en una copia y ejecuta el lanzador.
- **Obtenido:** `PASS 175/175`.
- **Causa:** ningún año de las pruebas tiene la Pascua el 1 de abril. Con 113 los festivos de 2018 y 2029 saldrían en marzo.
- **Prueba de regresión:** `calendar/tests/violeta_holidays.test.js`, 12 pruebas con 1900, 2018, 2024, 2028, 2029 y 2200. Las listas salen de un programa aparte (Python, algoritmo de Oudin) que coincidió con `dates.js` en las 5.367 fechas festivas de 1900 a 2200. Con la mutación caen 2 pruebas.
- **Estado:** corregido en pruebas; falta registrar.

### E-004: documentos desfasados (Medio, de documentación)

- **Los 4 `CONTEXTO.md`:**
  - No mencionan `python tests/run_tests.py`.
  - No traen la ruta de Deno, que exige CLAUDE.md 2.17 (`C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`; la tiene `financial_calculator`).
- **Contradicen la realidad:**
  - `password_generator/CONTEXTO.md` línea 70: «el proyecto no tiene esa carpeta» (`tests/`).
  - `calendar/CONTEXTO.md` línea 49: «no tiene carpeta `tests/`».
  - `to_do_list` y `random_generator`, línea 28: siguen listando «pruebas en `tests/`» como brecha abierta.
- **Las 4 `03-arquitectura.md`:** conservan «Falta comprobar al implementar» (password_generator 217, to_do_list 271, random_generator 275, calendar 283). Esas comprobaciones ya se hicieron.
- **No existe `docs/pruebas/` en ninguno.** Este informe lo crea.
- **Esperado:** documentos «al día y sin contradicciones», según el criterio de la fase.
- **Estado:** abierto. Probablemente es el paso de documentos que el orden de commits (1.12) deja al final; no lo he visto hecho.

### E-005: el calendario deja navegar fuera de 1900 a 2200, y a partir del año 99 dibuja otro año (Bajo, producto, anterior a esta fase)

- **Pasos:**
  1. Abre `calendar/index.html`.
  2. Pulsa «Mes anterior» (`#month_prev`) 1.524 veces: el título dice «Diciembre de 1899», fuera del rango que acepta el diálogo.
  3. Sigue 21.600 veces más: el título dice «Diciembre de 99», pero la cuadrícula va de 1999-11-29 a 2000-01-09.
- **Causa:** `new Date(year, …)` trata los años 0 a 99 como 1900 a 1999 (visto en `to_date` y `days_in_month`).
- **Esperado:** el mes se detiene en 1900, o la cuadrícula coincide con el título.
- **No es regresión de Damián.** Lo anoto para el titular: puede aceptarlo o corregirlo en otra fase.

### Observaciones (no son errores)

- **H-cal-1 persiste tal como decidió el titular.** `NBSP` en `dates.js` vale U+0020 (comprobado). La prueba lo refleja.
- **Mutantes equivalentes (3), no son huecos:**
  - Quitar `|` de `CONFUSING_CHARACTERS`: ningún alfabeto lo contiene.
  - `monthly` con `slice(DAY_START - 1)`: compara lo mismo con el guion.
  - «Sin fecha primero» en `sort_tasks`: nunca comparten grupo.
- **Sin demostrar (1):** quitar el mediodía en `to_date` de `calendar` no hace caer nada, tampoco en Havana, Beirut y Nueva York. No puedo probar que esa protección se vigile.
- **Resultado de los mutantes:**

| Proyecto | Mutantes | Caen | Sobreviven |
|---|---|---|---|
| password_generator | 29 | 27 | 2 |
| to_do_list | 44 | 43 | 1 |
| random_generator | 44 | 43 | 1 |
| calendar | 57 | 54 | 3 |

  Con mis pruebas, E-001, E-002 y E-003 dejan de sobrevivir. Otros 19 mutantes que apunté a mis propias pruebas caen. Sobrevive uno equivalente, `Date.getUTCDate() <= 31` en `to_do_list`: el control de mes ya lo atrapa.
- **Aleatoriedad de las pruebas:** las pruebas de azar no son frágiles. Los márgenes de la prueba estadística equivalen a 8 o más desviaciones típicas.

## 4. No cubierto

- Otros navegadores, celular, iPhone y GitHub Pages: no se probó nada. Siguen pendientes del titular, según `CONTEXTO.md`.
- Lector de pantalla real: no probado.
- Contraste, foco visible, 360 px y el fondo 3D: no medidos. Esta fase no los pedía.
- Consola de la página: la suite no revisa errores, y yo tampoco lo hice aparte.
- Uniformidad estricta del azar: mi prueba de frecuencias en password_generator es holgada. Las de random_generator ya traen sus márgenes.
- Red desconectada de verdad: solo bloqueé los CDN por CDP. No comprobé con un control que la página los pidiera.
- Almacenamiento bloqueado al cargar: ya declarado como fuera de alcance en la arquitectura.
- La fecha movida y las zonas horarias las probé con mis archivos registrados en una copia (2 de las 3 comprobaciones de fecha corrieron solo en copia, no en el árbol).
- Las 7 zonas horarias no incluyen horario de verano a medianoche en la parte de la suite de Damián: ahí el mutante del mediodía sobrevive.
- Revisión legal, publicación y `texts.js`: fuera de alcance.

## 5. Pruebas recomendadas

> Recomiendo esta prueba: pasar la suite en Firefox y en un Chrome de celular real. Puede tomar 1 hora (estimado, no medido). Sirve para cubrir la brecha de «otros navegadores y celular» de la arquitectura.

> Recomiendo esta prueba: una revisión con lector de pantalla (NVDA o TalkBack) de las 4 páginas. Puede tomar 2 horas (estimado, no medido). Sirve para respaldar lo que D.3 de la guía pide: lo no probado con lector real se declara como no probado.

> Recomiendo esta prueba: medir el contraste y el foco en claro y oscuro, a 360 px y a 200 % de zoom. Puede tomar 1 hora (estimado, no medido). Sirve para el criterio 2.11 de CLAUDE.md, que hoy nadie ha medido en esta fase.

## 6. Dudas para Antonella

1. **Mis 4 archivos nuevos no están en `TEST_FILES`.** Opciones:
   - a) Que Damián los registre (una línea por proyecto y un total que sube; es lo que recomiendo).
   - b) Dejarlos fuera.
2. **E-004:** ¿lo cierra Damián en un commit de documentos? Hasta entonces el criterio de «documentos al día» no se cumple.
3. **E-005:** ¿se lo planteamos al titular como hallazgo para otra fase o se descarta?

## 7. Lecciones

- Para ver si una prueba vigila una fórmula con constantes, mutarlas ±1 destapa huecos que el «control negativo» de reglas grandes no ve (Pascua el 1 de abril, redondeo).
- Si una página recibe la fuente de azar de un módulo, probar el módulo con fuentes propias no prueba la conexión: hay que alimentar `crypto` dentro del `iframe`.
- `Emulation.setTimezoneOverride` por CDP prueba zonas horarias con el Chrome de siempre. Para mover la fecha basta inyectar una clase `Date` desplazada antes del módulo.
- El `heredoc` de la herramienta de shell se comió las barras invertidas de un JSON de mutaciones. Usar un marcador como `@BS@` o escribir con Python.

## 8. Guía leída

`GUIA_PROYECTOS.md` entera, líneas 1 a 2007 de 2007, en tres lecturas. `docs/06-lecciones.md` entera. Apliqué:

- Secciones 1, 2, 11 (H.1 a H.7) y 13 (J).
- Secciones 9 (F.2, F.4, F.5), 16 (M.5) y 18.5.
- Plantilla 20.5.

Reglas del proyecto contrastadas: CLAUDE.md 1.2, 1.5, 2.3, 2.5, 2.6, 2.11 y 2.17. Entre las reglas del proyecto y la guía no vi choques que me impidieran hacer algo.

## 9. Archivos y commits

Escribí 4 archivos de pruebas, uno por proyecto, en 4 commits locales en `main`, sin `push`:

- `password_generator/tests/violeta_extra.test.js`: commit `a90361f`.
- `to_do_list/tests/violeta_extra.test.js`: commit `85bc2ff`.
- `random_generator/tests/violeta_extra.test.js`: commit `b366cdf`.
- `calendar/tests/violeta_holidays.test.js`: commit `139a824`.

Los scripts (mutaciones, fechas, zonas horarias) quedaron en mi carpeta temporal, fuera del proyecto. No toqué código de producto ni documentos. Este informe no está guardado en `docs/pruebas/`: lo guardas tú.

— Violeta · Testing y auditoría
