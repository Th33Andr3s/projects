# Control negativo de los topes de 3.4 — random_generator

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».
Respalda el encargo: `docs/03-arquitectura.md` (sección 3.4, la sección 3.8 «Control negativo» y el bloque «Sin mención propia en los informes» de 3.13).

## 1. Resumen

- Los topes de la lista de 3.4 son 10: ±1.000.000.000 (dos), cantidad de 1.000, rango de 2.000 y de 2.001 valores sin repetir, equipos de 2 a 20 (dos), 10 dados o monedas, historial de 50, texto de 300 y lista de 50 KB. Los moví en una unidad, hacia abajo y hacia arriba, sobre copias nuevas fuera del repositorio.
- Mutaciones: 42 en total. **34 hacen caer la suite** (código 1) y **8 no hacen caer ninguna prueba**. Bloqueadas: 0. No ejecutadas: 0.
- Las 8 que pasan son todas «solo el HTML»: los atributos `min`/`max` de `#list_teams`, `#dice_count` y `#coin_count`, cuando se mueven sin mover el código. **Las mutaciones representativas (código, o código y HTML juntos) caen todas**: los 10 topes están vigilados. Lo que ninguna prueba vigila es la copia del tope que vive en el HTML (hallazgo C-1, sección 4).
- Línea base (`python tests/run_tests.py`): `PASS 127/127`, código 0, dos veces en la copia sin tocar con el mismo resultado.
- Corridas de la suite: 44 (2 de base y 42 mutaciones). Es la única pasada de este proyecto.

## 2. Qué se alteró y por qué

Dónde está repetido cada tope (comprobado leyendo y con `grep`):

| Tope | Código | `index.html` | Qué alteré |
|---|---|---|---|
| −1.000.000.000 / +1.000.000.000 | `js/random_tools.js` `MIN_NUMBER`, `MAX_NUMBER` (un solo uso cada una, en `validate_numbers`) | — (los campos no llevan `min` ni `max`) | La constante |
| Cantidad 1.000 | `random_tools.js` `MAX_COUNT` | — | La constante |
| Rango 2.000 / 2.001 | `random_tools.js` `MAX_SHUFFLED_RANGE` (decide entre mezclar el rango o sacar uno a uno) | — | La constante |
| Equipos mínimo 2 | `js/main.js` `MIN_TEAMS` | `#list_teams` `min="2"` | Solo código, solo HTML y los dos juntos. **Representativa: los dos juntos** |
| Equipos máximo 20 | `main.js` `MAX_TEAMS` | `#list_teams` `max="20"` | Igual |
| 10 dados o monedas | `main.js` `MAX_DICE_OR_COINS` (una constante para los dos, usada en `roll_dice` y `flip_coins`) | `#dice_count` `max="10"` y `#coin_count` `max="10"` | Solo código; solo el campo de dados; solo el de monedas; y los tres juntos. **Representativa: los tres juntos** |
| Historial 50 | `main.js` `MAX_HISTORY`; dos usos (al cargar y al anotar) | — | La constante y, aparte, cada uso |
| Texto 300 | `main.js` `MAX_HISTORY_TEXT`; dos usos (al cargar, `<= MAX_HISTORY_TEXT + 1`, y al anotar) | — | La constante y, aparte, cada uso |
| Lista 50 KB | `main.js` `MAX_SAVED_LIST_BYTES = 50 * 1024`; dos usos (al cargar y al guardar) | — | `50 * 1024 ∓ 1` |

Nota: el HTML tiene otros `max`/`min` con valores 10 y 20 (`<option value="10">` y `value="20"` de las caras del dado): no son topes, son caras, y no los toqué. No toqué los valores esperados escritos en las pruebas.

## 3. Resultados por mutación

«Cae» es el recuento del lanzador (de 127). Los nombres son los que da el lanzador.

### Constantes de `random_tools.js`

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| R1 | `MIN_NUMBER` −1.000.000.001 | Sí, 3 | «validate_numbers: los números llegan hasta ±1.000.000.000 y ni uno más»; «los avisos de Números dicen qué corregir y no se sortea»; «1.000 números y ±1.000.000.000 sirven. Un paso más allá, no» |
| R2 | `MIN_NUMBER` −999.999.999 | Sí, 5 | las tres de R1 y además «validate_numbers: sin repetir en el rango de 2.000.000.001 valores»; «los extremos de los límites sí se sortean: ±1.000.000.000 y mil números» |
| R3 | `MAX_NUMBER` 999.999.999 | Sí, 8 | las cinco de R2 y además «sin repetir en un rango grande: los números son distintos y están dentro»; «un resultado muy largo se acorta a 300 caracteres y termina en puntos suspensivos»; «los números salen de crypto.getRandomValues: 123.456.789 da 123.456.790» |
| R4 | `MAX_NUMBER` 1.000.000.001 | Sí, 3 | las tres de R1 |
| R5 | `MAX_COUNT` 999 | Sí, 9 | entre otras: «validate_numbers: la cantidad va de 1 a 1.000»; «validate_numbers escribe los miles con punto en el aviso»; «mil números sin repetir sirven en rangos de 2.000 y de 2.001»; «los avisos de Números…»; «los extremos de los límites…» |
| R6 | `MAX_COUNT` 1.001 | Sí, 3 | «validate_numbers: la cantidad va de 1 a 1.000»; «los avisos de Números…»; «1.000 números y ±1.000.000.000 sirven. Un paso más allá, no» |
| R7 | `MAX_SHUFFLED_RANGE` 1.999 | Sí, 1 | «el rango de 2.000 se mezcla y el de 2.001 se saca de uno en uno» |
| R8 | `MAX_SHUFFLED_RANGE` 2.001 | Sí, 1 | la misma |

### Constantes de `main.js` sin HTML

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| H1 | `MAX_HISTORY` 49 | Sí, 2 | «el historial guarda las últimas 50 tiradas»; «del historial guardado se conservan las 50 más recientes» |
| H2 | `MAX_HISTORY` 51 | Sí, 2 | las mismas |
| H3 / H4 | Solo el uso al cargar, 49 / 51 | Sí, 1 | «del historial guardado se conservan las 50 más recientes» |
| H5 / H6 | Solo el uso al anotar, 49 / 51 | Sí, 1 | «el historial guarda las últimas 50 tiradas» |
| X1 | `MAX_HISTORY_TEXT` 299 | Sí, 3 | «un resultado muy largo se acorta a 300 caracteres y termina en puntos suspensivos»; «un resultado de 300 caracteres no se acorta y uno de 301 sí»; «del historial guardado solo se dibujan las líneas válidas» |
| X2 | `MAX_HISTORY_TEXT` 301 | Sí, 3 | las mismas |
| X3 / X4 | Solo el uso al cargar (`+ 1` → `+ 0` / `+ 2`) | Sí, 1 | «del historial guardado solo se dibujan las líneas válidas» |
| X5 / X6 | Solo el uso al anotar (`> 299` / `> 301`) | Sí, 1 | «un resultado de 300 caracteres no se acorta y uno de 301 sí» |
| L1 | Lista `50 * 1024 - 1` | Sí, 3 | «una lista de 50 KB se recuerda y una de 50 KB más un byte no»; «el tope de la lista cuenta bytes, no caracteres»; «al guardar, una lista de 50 KB se guarda y una más grande se guarda vacía, sin perderla en pantalla» |
| L2 | Lista `50 * 1024 + 1` | Sí, 2 | la primera y la tercera de L1 |

### Equipos, dados y monedas (código y HTML)

| # | Mutación | Cae | Pruebas que caen |
|---|---|---|---|
| Q1 | `MIN_TEAMS` 1, solo código | Sí, 1 | «los avisos de Lista dicen qué corregir y no sortean» |
| Q2 | `min="1"` de `#list_teams`, solo HTML | **No (ninguna)** | — |
| Q3 | `MIN_TEAMS` 1 y `min="1"` (representativa) | Sí, 1 | la de Q1 |
| Q4 | `MIN_TEAMS` 3, solo código | Sí, 6 | «Enter en un campo sortea»; «equipos: todos los elementos reparten con tamaños que difieren en uno como máximo»; «los avisos de Lista…»; «equipos: 20 equipos es el máximo que se sortea»; «en el historial los saltos de línea del resultado van como ' / '»; «Copiar con una lista mezclada o con equipos copia el texto numerado» |
| Q5 | `min="3"`, solo HTML | **No (ninguna)** | — |
| Q6 | `MIN_TEAMS` 3 y `min="3"` (representativa) | Sí, 6 | las de Q4 |
| Q7 | `MAX_TEAMS` 19, solo código | Sí, 2 | «los avisos de Lista…»; «equipos: 20 equipos es el máximo que se sortea» |
| Q8 | `max="19"` de `#list_teams`, solo HTML | **No (ninguna)** | — |
| Q9 | `MAX_TEAMS` 19 y `max="19"` (representativa) | Sí, 2 | las de Q7 |
| Q10 | `MAX_TEAMS` 21, solo código | Sí, 1 | «los avisos de Lista…» |
| Q11 | `max="21"`, solo HTML | **No (ninguna)** | — |
| Q12 | `MAX_TEAMS` 21 y `max="21"` (representativa) | Sí, 1 | la de Q10 |
| D1 | `MAX_DICE_OR_COINS` 9, solo código | Sí, 3 | «dados: cada cara entre 1 y las caras del dado, con la suma cuando son varios»; «moneda: solo Cara o Sello, tantas como se piden»; «los avisos de Dados y Moneda dicen qué corregir» |
| D2 | `max="9"` de `#dice_count`, solo HTML | **No (ninguna)** | — |
| D3 | `max="9"` de `#coin_count`, solo HTML | **No (ninguna)** | — |
| D4 | Código y los dos `max="9"` (representativa) | Sí, 3 | las de D1 |
| D5 | `MAX_DICE_OR_COINS` 11, solo código | Sí, 1 | «los avisos de Dados y Moneda dicen qué corregir» |
| D6 / D7 | `max="11"` de `#dice_count` / de `#coin_count`, solo HTML | **No (ninguna)** | — |
| D8 | Código y los dos `max="11"` (representativa) | Sí, 1 | la de D5 |

Anotación final, tope por tope (con la mutación representativa): ±1.000.000.000 → caen pruebas; cantidad 1.000 → caen; rango 2.000/2.001 → caen; equipos 2 → caen; equipos 20 → caen; 10 dados o monedas → caen; historial 50 → caen; texto 300 → caen; lista 50 KB → caen. Las copias del HTML de equipos (min y max) y de dados y monedas (max): **ninguna**.

## 4. Hallazgos y observaciones

### C-1. Los atributos `min` y `max` del HTML de equipos, dados y monedas no los vigila ninguna prueba (Bajo; hueco de cobertura, no error del producto)

- **Cómo lo reproduje:** copia de `random_generator`, cambiar `max="20"` por `max="19"` en `#list_teams` (y el resto de Q2, Q5, Q8, Q11, D2, D3, D6, D7), ejecutar `python tests/run_tests.py`.
- **Esperado:** que alguna prueba cayera, como pasa al mover el mismo tope en el código.
- **Obtenido:** `PASS 127/127`, código 0, en las 8 variantes.
- **Por qué pasa (comprobado leyendo):** `main.js` no lee esos atributos (no hay `.min`/`.max` en el código ni `:invalid` en el CSS) y las pruebas no los consultan, aunque `tests/page_driver.js` ya tiene el ayudante `attribute` (línea 135). Los avisos salen de `MIN_TEAMS`, `MAX_TEAMS` y `MAX_DICE_OR_COINS` del código.
- **Efecto sobre la persona (hipótesis, no comprobada en navegador):** los atributos solo mandan en las flechas del campo numérico del navegador, que se detendrían en otro valor que el que acepta el código. El aviso de la página sigue funcionando.
- **Mi propuesta (no la escribí: el encargo es sin cambios en el proyecto):** una prueba que lea con `page.attribute` `min="2"` y `max="20"` de `list_teams` y `max="10"` de `dice_count` y de `coin_count`. Cada comprobación cae si el atributo se mueve en cualquiera de los dos sentidos. Si Antonella prefiere no vigilarlos, queda como aceptado con motivo (H.5, Bajo).

### Observaciones

- **O-1. `MAX_SHUFFLED_RANGE` lo vigila una sola prueba**, la de «el rango de 2.000 se mezcla y el de 2.001 se saca de uno en uno», pero cae en los dos sentidos.
- **O-2. El texto del historial y el historial de 50 tienen dos usos** y cada uso tiene su prueba propia (H3 a H6, X3 a X6), que cae sola.
- **O-3. Q1 y Q10 caen por una sola prueba** («los avisos de Lista…», «los avisos de Dados y Moneda…»). Basta, pero si se aflojara, esos topes quedarían sin vigilancia.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 44 corridas; que cada mutación cambió exactamente lo previsto (el script exige el número exacto de apariciones antes de reemplazar y aborta si no coincide); que el repositorio no cambió.
No cubierto: otros navegadores; el efecto real del HTML en las flechas del campo (hipótesis de C-1); mutaciones de más de una unidad; que cada prueba caiga por la razón correcta más allá de su nombre (leí los nombres, no cada aserción). Los topes de 2.000 y 2.001 valores y de 1.000 se movieron por constante; no probé mover los valores de las pruebas.

## 6. Cómo repetirlo

Copiar `projects/random_generator` y `projects/dev_server.py` a una carpeta temporal con la misma estructura, cambiar el texto indicado en la tabla de la sección 2 y ejecutar desde la copia `python tests/run_tests.py`. Todo con copias fuera del repositorio, un script en mi carpeta temporal y un solo proceso a la vez; Python y Chrome ya estaban instalados, sin descargas.

## 7. Dudas, recomendaciones y lecciones

- **Duda para Antonella:** C-1. ¿Se escribe la prueba de los atributos del HTML (la propongo, es chica y no añade dependencias) o se acepta el hueco con motivo?
- Para la sección 3.8 de la arquitectura: el control negativo de los topes queda hecho: 10 de 10 topes vigilados en código; las copias del HTML, no.
- **Lección propuesta:** cuando un tope vive en el código y en un atributo del HTML, la prueba que lo mueve «en conjunto» puede ocultar que el atributo no lo vigila nadie: en el control negativo mueve cada sitio solo y todos juntos (propuesta ya hecha en el informe del tope 8 de `password_generator`).

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Secciones aplicadas: H.1 (principio 4, y regla 7: el hueco se reprodujo), H.4, H.5, M.5, J.4. Catálogo: leí `README.md` y «Cómo elegir» de `pruebas.md`; no hay ficha de mutación ni de control negativo, así que no usé ningún bot ni receta.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna. Ningún bot «Destructivo».
- Temporales (fuera del repositorio): `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/mut2/random_generator/` y el script en `.../scratchpad/harness/mutate.py`.
- Procesos: el lanzador cerró los suyos en cada corrida; no dejé ninguno.

— Violeta · Testing y auditoría
