# Control negativo de los topes de 9.4 — calendar

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».
Respalda el encargo: `docs/03-arquitectura.md` (sección 9.4, la sección 9.7 «Control negativo» y el bloque «Sin mención propia en los informes» de 9.12).

## 1. Resumen

- Los topes de la lista de 9.4 son 7: título de 80, notas de 500, año mínimo 1900, año máximo 2200, 5.000 eventos, 3 puntos por día y respaldo de 5 MB. Los moví en una unidad, hacia abajo y hacia arriba, sobre copias nuevas fuera del repositorio.
- Mutaciones: 28 (22 de los 7 topes, con las variantes por sitio, y 6 más sobre cada sitio donde se usa el tope de 5.000 eventos). **Las 28 hacen caer la suite** (código de salida 1). Ninguna pasó inadvertida. Bloqueadas: 0. No ejecutadas: 0.
- Línea base (`python tests/run_tests.py`): `PASS 187/187`, código 0. Se midió una vez en el repositorio y dos veces en la copia sin tocar, con el mismo resultado.
- Corridas de la suite: 31 (1 en el repositorio, 2 de base en copia y 28 mutaciones). Hice antes una primera pasada de las mismas 28 con resultado idéntico; la que cuento es la segunda, que guarda los nombres completos.
- Hallazgos sobre los topes: ninguno. Una observación (sección 4).

## 2. Qué se alteró y por qué

Dónde está repetido cada tope (comprobado leyendo y con `grep`):

| Tope | Código | `index.html` | Qué alteré |
|---|---|---|---|
| Título 80 | `js/events.js` `MAX_TITLE_LENGTH` (recorta al limpiar lo guardado o importado) | `#event_title` `maxlength="80"` | Solo código, solo HTML y los dos juntos. **Representativa: los dos juntos** |
| Notas 500 | `js/events.js` `MAX_NOTES_LENGTH` | `#event_notes` `maxlength="500"` | Igual que el título |
| Año mín. 1900 | `js/events.js` `MIN_YEAR`, exportada; la usa `is_valid_date` y `main.js` para el `min` de la fecha del diálogo | — | La constante. Es una sola fuente: mover la constante mueve los dos usos |
| Año máx. 2200 | `MAX_YEAR`, igual | — | La constante |
| 5.000 eventos | `MAX_EVENTS`, exportada; tres usos: `.slice(0, MAX_EVENTS)` al cargar, `events.length >= MAX_EVENTS` al agregar y `merged.length > MAX_EVENTS` al importar | — | La constante (representativa) y, aparte, el operador de borde de cada uno de los tres usos |
| 3 puntos por día | `js/main.js` `MAX_MARKS_PER_DAY` | — | La constante |
| Respaldo 5 MB | `js/events.js` `MAX_BACKUP_BYTES = 5 * 1024 * 1024`; un solo uso (`file.size > ...`) | — | `5 * 1024 * 1024 ∓ 1` |

No toqué los valores que las pruebas llevan escritos como esperados (los 80, 500, 5.000, etc. de `tests/`): son lo que se vigila.

## 3. Resultados por mutación

«Total que cae» es el recuento del lanzador (de 187). Las pruebas se nombran como las da el lanzador.

### Título 80 y notas 500

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| T1 | Título: código 79 | Sí, 2 | «el título se recorta a 80 caracteres y se le quitan los espacios de los bordes»; «un título de 80 caracteres se guarda entero y uno de 81 se guarda en 80» |
| T2 | Título: código 81 | Sí, 2 | las mismas dos |
| T3 | Título: HTML `maxlength` 79 | Sí, 1 | «un título de 80 caracteres se guarda entero y uno de 81 se guarda en 80» |
| T4 | Título: HTML `maxlength` 81 | Sí, 1 | la misma |
| T5 | Título: código y HTML 79 (representativa) | Sí, 2 | las dos de T1 |
| T6 | Título: código y HTML 81 (representativa) | Sí, 2 | las dos de T1 |
| N1–N6 | Notas, las mismas seis variantes con 499 y 501 | Sí (2, 2, 1, 1, 2, 2) | «las notas se recortan a 500 caracteres y las que no son texto quedan vacías» (solo con el código); «las notas de 500 caracteres se guardan enteras y las de 501 se guardan en 500» (todas) |

### Años, 5.000 eventos, 3 puntos y 5 MB

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| Y1 | `MIN_YEAR` 1899 | Sí, 6 | «los topes públicos: 5.000 eventos, años de 1900 a 2200 y un respaldo de 5 MB»; «la fecha debe existir y estar entre los años 1900 y 2200»; «sanitize_event rechaza fechas que no existen o fuera de 1900 a 2200»; «Agregar evento abre el diálogo vacío, con la fecha del día elegido y el foco en el título»; «las fechas fuera de 1900 a 2200 no se guardan»; «los años de 1900 y 2200 sirven y los de 1899 y 2201 no» |
| Y2 | `MIN_YEAR` 1901 | Sí, 6 | las mismas seis |
| Y3 | `MAX_YEAR` 2199 | Sí, 5 | las mismas, salvo «las fechas fuera de 1900 a 2200 no se guardan» |
| Y4 | `MAX_YEAR` 2201 | Sí, 5 | las mismas cinco |
| E1 | `MAX_EVENTS` 4.999 | Sí, 5 | «los topes públicos…»; «con 4.999 eventos se puede agregar el 5.000 y con 5.000 ya no»; «con 5.000 eventos, editar uno sigue sirviendo y borrar deja agregar otro»; «de 5.001 eventos guardados se abren 5.000»; «importar hasta 5.000 eventos se puede y pasarse de 5.000 no» |
| E2 | `MAX_EVENTS` 5.001 | Sí, 4 | las mismas, salvo «con 5.000 eventos, editar uno…» |
| E3 | Cargar: `slice(0, MAX_EVENTS - 1)` | Sí, 3 | «se cargan como mucho 5.000 eventos»; «con 5.000 eventos, editar uno sigue sirviendo y borrar deja agregar otro»; «de 5.001 eventos guardados se abren 5.000» |
| E4 | Cargar: `slice(0, MAX_EVENTS + 1)` | Sí, 1 | «se cargan como mucho 5.000 eventos» |
| E5 | Agregar: `>= MAX_EVENTS - 1` | Sí, 2 | «con 4.999 eventos se puede agregar el 5.000 y con 5.000 ya no»; «con 5.000 eventos, editar uno sigue sirviendo y borrar deja agregar otro» |
| E6 | Agregar: `>= MAX_EVENTS + 1` | Sí, 2 | «con 4.999 eventos…»; «de 5.001 eventos guardados se abren 5.000» |
| E7 | Importar: `> MAX_EVENTS - 1` | Sí, 1 | «importar hasta 5.000 eventos se puede y pasarse de 5.000 no» |
| E8 | Importar: `> MAX_EVENTS + 1` | Sí, 1 | la misma |
| P1 | `MAX_MARKS_PER_DAY` 2 | Sí, 3 | «hasta 3 puntos por día y, si hay más, un +N»; «el anillo del festivo y 3 puntos dejan el +N en 1 más»; «cada color del diálogo se guarda y se ve en el punto» |
| P2 | `MAX_MARKS_PER_DAY` 4 | Sí, 3 | las mismas tres |
| B1 | Respaldo `5 * 1024 * 1024 - 1` | Sí, 2 | «los topes públicos…»; «un archivo de 5 MB se lee y uno de 5 MB más un byte es muy grande» |
| B2 | Respaldo `5 * 1024 * 1024 + 1` | Sí, 2 | las mismas dos |

Anotación final, tope por tope: título 80 → caen pruebas; notas 500 → caen; año 1900 → caen; año 2200 → caen; 5.000 eventos → caen; 3 puntos → caen; 5 MB → caen. Ninguno con «ninguna».

## 4. Observaciones (no son errores)

- **O-1. Los dos `maxlength` del HTML los vigila una sola prueba cada uno** (la de «se guarda entero… y uno de 81 se guarda en 80», y la de las notas). Es suficiente, porque esa prueba lee el atributo con `page.attribute` (`tests/storage_and_limits.test.js`, comprobado leyendo y confirmado por T3, T4 y sus equivalentes de notas, que caen solo con ella). Si esa prueba se aflojara, el HTML no tendría otra red.
- **O-2. Los años y los 5.000 eventos son una sola constante con varios usos.** Mover la constante cae en varias pruebas a la vez, pero no separa cuál uso cae. Para los 5.000 eventos lo separé (E3 a E8: cada uso lo vigila una prueba distinta). Para los años no lo separé: los dos usos (`is_valid_date` y el `min`/`max` de la fecha del diálogo) comparten constante, y al moverla caen las pruebas de ambos (el diálogo y `sanitize_event`), lo que muestra que los dos usos tienen prueba, pero no lo comprobé aislando cada uno.
- **O-3. No está en la lista de 9.4 y no lo probé:** `MAX_ID_LENGTH = 64` de `js/events.js`.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 31 corridas; que cada mutación cambió exactamente lo previsto (el script exige el número exacto de apariciones del texto antes de reemplazar y aborta si no coincide); que `git status` del repositorio quedó sin cambios de producto antes de escribir este informe.
No cubierto: otros navegadores; otras zonas horarias; el tope `MAX_ID_LENGTH`; mutaciones de más de una unidad; que cada prueba caiga por la razón correcta más allá de su nombre (leí los nombres, no el detalle de cada aserción).

## 6. Cómo repetirlo

Copiar `projects/calendar` y `projects/dev_server.py` a una carpeta temporal con la misma estructura, cambiar el texto indicado en la tabla de la sección 2 y ejecutar desde la copia `python tests/run_tests.py`. Todo se hizo con copias fuera del repositorio, un script en mi carpeta temporal y un solo proceso a la vez; Python y Chrome ya estaban instalados, sin descargas.

## 7. Dudas, recomendaciones y lecciones

- Para la sección 9.7 de la arquitectura: el control negativo de los topes queda hecho con este informe, 28 de 28 detectadas. Antonella puede reemplazar el punto «Control negativo de cada tope de 9.4» de 9.12 por lo comprobado aquí.
- No recomiendo pruebas nuevas para calendar.
- **Lección propuesta:** al mover un tope que tiene varios usos con una sola constante, mueve también cada uso por separado; así se ve qué prueba vigila cuál.

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Secciones aplicadas: H.1 (principio 4), H.4, M.5 (copia fuera del repositorio), J.4. Catálogo: leí `README.md` y «Cómo elegir» de `pruebas.md`; no hay ficha de mutación ni de control negativo (búsqueda sin resultados), así que no usé ningún bot ni receta. La regresión se comparó a mano con la línea base.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Ningún bot «Destructivo».
- Temporales (fuera del repositorio): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/mut2/calendar/` y el script en `.../scratchpad/harness/mutate.py`.
- Procesos: el lanzador cerró los suyos en cada corrida (habría salido con código 2 si no); no dejé ninguno.

— Violeta · Testing y auditoría
