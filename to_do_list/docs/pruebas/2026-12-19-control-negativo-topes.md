# Control negativo de los topes de 3.4 — to_do_list

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».
Respalda el encargo: `docs/03-arquitectura.md` (sección 3.4, la sección 3.7 «Control negativo» y el bloque «Sin mención propia en los informes» de 3.12).

## 1. Resumen

- Los topes de la lista de 3.4 son 3: título de 200, nota de 2.000 y respaldo de 5 MB. Los moví en una unidad, hacia abajo y hacia arriba, sobre copias nuevas fuera del repositorio.
- Mutaciones: 22. **10 hacen caer la suite** (código 1) y **12 no hacen caer ninguna prueba**. Bloqueadas: 0. No ejecutadas: 0.
- Las 12 que pasan son todas «solo el HTML»: el `maxlength` de los cuatro campos de texto (título y nota, al agregar y al editar). **Las mutaciones representativas (código, o código y HTML juntos) caen todas**: los 3 topes están vigilados en el código. Lo que ninguna prueba vigila es el `maxlength` del HTML (hallazgo C-1, sección 4).
- Línea base (`python tests/run_tests.py`): `PASS 120/120`, código 0, dos veces en la copia sin tocar con el mismo resultado.
- Corridas de la suite: 24 (2 de base y 22 mutaciones).

## 2. Qué se alteró y por qué

Dónde está repetido cada tope (comprobado leyendo y con `grep`):

| Tope | Código | `index.html` | Qué alteré |
|---|---|---|---|
| Título 200 | `js/task_tools.js` `MAX_TITLE_LENGTH`; dos usos: `create_task` (rechaza más de 200) y `sanitize_task` (descarta lo guardado o importado con más de 200) | `#title_input` (alta) y `#edit_title_input` (edición), los dos con `maxlength="200"` | Solo código; solo HTML (los dos campos); solo el de alta; solo el de edición; y código más los dos de HTML. **Representativa: código y los dos campos** |
| Nota 2.000 | `task_tools.js` `MAX_NOTE_LENGTH`; usos en `create_task` y `sanitize_task` (esta recorta) | `#note_input` y `#edit_note_input`, los dos con `maxlength="2000"` | Igual que el título |
| Respaldo 5 MB | `js/main.js` `MAX_IMPORT_BYTES = 5 * 1024 * 1024`; un solo uso (`file.size > ...`) | — | `5 * 1024 * 1024 ∓ 1` |

No toqué los valores esperados que llevan las pruebas.

## 3. Resultados por mutación

«Cae» es el recuento del lanzador (de 120). Los nombres son los que da el lanzador.

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| T1 | Título: código 199 | Sí, 4 | «create_task: el título de 200 caracteres sirve y el de 201 no»; «sanitize_task acepta los topes: título de 200 e id de 64»; «un título de 200 caracteres se agrega y uno de 201 no»; «al editar, el título de 200 caracteres sirve y el de 201 no» |
| T2 | Título: código 201 | Sí, 4 | las de T1, cambiando la segunda por «sanitize_task descarta lo que no se puede salvar» |
| T3 | Título: HTML 199 en los dos campos | **No (ninguna)** | — |
| T4 | Título: HTML 201 en los dos campos | **No (ninguna)** | — |
| T5 / T6 | Título: HTML 199 / 201 solo en `#title_input` | **No (ninguna)** | — |
| T7 / T8 | Título: HTML 199 / 201 solo en `#edit_title_input` | **No (ninguna)** | — |
| T9 | Título: código y los dos HTML 199 (representativa) | Sí, 4 | las de T1 |
| T10 | Título: código y los dos HTML 201 (representativa) | Sí, 4 | las de T2 |
| N1 | Nota: código 1.999 | Sí, 4 | «create_task: la nota de 2.000 caracteres sirve y la de 2.001 no»; «sanitize_task recorta la nota a 2.000 caracteres»; «una nota de 2.000 caracteres se agrega y una de 2.001 no»; «al editar, la nota de 2.001 caracteres no se guarda» |
| N2 | Nota: código 2.001 | Sí, 4 | las mismas cuatro |
| N3–N8 | Nota: solo HTML (los dos campos, solo alta, solo edición) con 1.999 y 2.001 | **No (ninguna)** | — |
| N9 / N10 | Nota: código y los dos HTML 1.999 / 2.001 (representativas) | Sí, 4 | las de N1 |
| B1 | Respaldo `5 * 1024 * 1024 - 1` | Sí, 1 | «un archivo de 5 MB se lee y uno de 5 MB más un byte es muy grande» |
| B2 | Respaldo `5 * 1024 * 1024 + 1` | Sí, 1 | la misma |

Anotación final, tope por tope (con la mutación representativa): título 200 → caen pruebas; nota 2.000 → caen; respaldo 5 MB → caen. Las copias del HTML (título y nota, alta y edición): **ninguna**.

## 4. Hallazgos y observaciones

### C-1. El `maxlength` del HTML de título y nota no lo vigila ninguna prueba (Bajo; hueco de cobertura, no error del producto)

- **Cómo lo reproduje:** copia de `to_do_list`, cambiar `maxlength="200"` por `199` o `201` (o `2000` por `1999` o `2001`) en `#title_input`, `#edit_title_input`, `#note_input` o `#edit_note_input`, ejecutar `python tests/run_tests.py`.
- **Esperado:** que alguna prueba cayera, como pasa al mover el mismo tope en el código.
- **Obtenido:** `PASS 120/120`, código 0, en las 12 variantes (cada campo solo, los dos de cada tipo, hacia abajo y hacia arriba).
- **Por qué pasa (comprobado leyendo):** las pruebas ponen el texto asignando `value` por código, y asignar `value` no aplica `maxlength` (hipótesis del navegador, no la comprobé aparte). Ninguna prueba consulta el atributo: `tests/page_driver.js` tiene el ayudante `attribute` (línea 140) y no se usa para esto. El código sí corta o rechaza lo largo (por eso T1 y T2 caen), pero el HTML es lo que ve la persona al escribir.
- **Efecto sobre la persona (hipótesis, no comprobada en navegador):** con `maxlength` en 199, no se podría escribir el carácter 200 del título; con 201, se podría escribir uno de más y la página lo rechazaría con su aviso («El título es muy largo…»). Ninguna prueba lo notaría.
- **Contraste:** en `calendar`, la prueba de borde sí lee `maxlength` con `page.attribute`, y ahí las mismas mutaciones del HTML caen.
- **Mi propuesta (no la escribí: el encargo es sin cambios en el proyecto):** una prueba que lea con `page.attribute` `maxlength` de `title_input` y `edit_title_input` (200) y de `note_input` y `edit_note_input` (2000). Si Antonella prefiere no vigilarlo, queda como aceptado con motivo (H.5, Bajo).

### Observaciones

- **O-1. El respaldo de 5 MB lo vigila una sola prueba**, pero cae en los dos sentidos (B1 y B2).
- **O-2. `MAX_ID_LENGTH = 64`** no está en la lista de 3.4 y no lo probé; la prueba «sanitize_task acepta los topes: título de 200 e id de 64» lo nombra.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 24 corridas; que cada mutación cambió exactamente lo previsto (el script exige el número exacto de apariciones antes de reemplazar y aborta si no coincide); que el repositorio no cambió.
No cubierto: otros navegadores; el efecto real del `maxlength` al escribir (hipótesis de C-1); mutaciones de más de una unidad; que cada prueba caiga por la razón correcta más allá de su nombre (leí los nombres, no cada aserción).

## 6. Cómo repetirlo

Copiar `projects/to_do_list` y `projects/dev_server.py` a una carpeta temporal con la misma estructura, cambiar el texto indicado en la tabla de la sección 2 y ejecutar desde la copia `python tests/run_tests.py`. Todo con copias fuera del repositorio, un script en mi carpeta temporal y un solo proceso a la vez; Python y Chrome ya estaban instalados, sin descargas.

## 7. Dudas, recomendaciones y lecciones

- **Duda para Antonella:** C-1. ¿Se escribe la prueba del `maxlength` (la propongo, es chica y no añade dependencias) o se acepta el hueco con motivo?
- Para la sección 3.7 de la arquitectura: el control negativo de los topes queda hecho: 3 de 3 topes vigilados en el código; las copias del HTML, no.
- **Lección propuesta:** una prueba que fija el texto asignando `value` no vigila el `maxlength`; el tope del HTML se vigila leyendo el atributo.

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Secciones aplicadas: H.1 (principio 4, y regla 7: el hueco se reprodujo), H.4, H.5, M.5, J.4. Catálogo: leí `README.md` y «Cómo elegir» de `pruebas.md`; no hay ficha de mutación ni de control negativo, así que no usé ningún bot ni receta.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna. Ningún bot «Destructivo».
- Temporales (fuera del repositorio): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/mut2/to_do_list/` y el script en `.../scratchpad/harness/mutate.py`.
- Procesos: el lanzador cerró los suyos en cada corrida; no dejé ninguno.

— Violeta · Testing y auditoría
