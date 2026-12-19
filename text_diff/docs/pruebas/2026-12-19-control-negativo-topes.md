# Control negativo de los topes (9.4) — text_diff

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».

## 1. Resumen

- Los topes de la lista de 9.4 son nueve: 3.000 ediciones, 40 % de parecido, 3 líneas de contexto, tramos de 6 líneas sin plegar, 2.000 caracteres por línea para comparar por palabras, 1 MB por cuadro, 20.000 líneas por cuadro, 5.000 renglones dibujados y texto guardado de 200 KB.
- Cada uno se movió una unidad hacia abajo y una hacia arriba sobre una copia nueva fuera del repositorio, con `python tests/run_tests.py`. En total, 30 alteraciones: 18 representativas (el tope entero) y 12 por sitio (ver 2).
- **Los 9 topes caen, en los dos sentidos** (código 1, con la prueba de su borde). 28 de las 30 alteraciones hicieron caer la suite.
- **2 alteraciones no hicieron caer nada:** bajar en 0,01 el 40 % de parecido solo en uno de sus dos sitios (el filtro previo o la comprobación final). No son huecos del tope (el tope entero sí cae, alteración 7), pero lo anoto como hallazgo menor en 4.
- Línea base (sin tocar), dos corridas: PASS 82/82 las dos, código 0.
- Corridas: 32 (2 de base y 30 alteraciones). Detectadas 28, no detectadas 2, bloqueadas 0, no ejecutadas 0. Ninguna terminó en tiempo agotado.

## 2. Qué se alteró y por qué

- **Constantes de `js/diff_tools.js`:** `MAX_LINE_EDITS` (3000), `MAX_HIGHLIGHT_CHARS` (2000), `MIN_SIMILARITY` (0,4: ±0,01, «en un punto»), `CONTEXT_LINES` (3) y `MAX_UNFOLDED_RUN` (6), cada una ±1. Son constantes de un solo sitio, y la alteración representativa es mover la constante.
- **`MIN_SIMILARITY` se usa en dos sitios** (el filtro previo por solapamiento y la comprobación final tras comparar por palabras): moví la constante y, aparte, cada sitio.
- **`CONTEXT_LINES` se usa en dos funciones:** plegar (cabeza y cola de un pliegue) y el `diff` unificado (inicio y fin del bloque). Moví la constante y, aparte, cada función con sus dos líneas.
- **Constantes de `js/main.js`:** `MAX_INPUT_BYTES` (1 MB), `MAX_INPUT_LINES` (20.000), `MAX_DRAWN_ITEMS` (5.000) y `MAX_SAVED_TEXT_BYTES` (200 KB), cada una ±1. `MAX_INPUT_BYTES` se usa en el texto escrito y en el tamaño del archivo que se abre, así que moví la constante y, aparte, cada vía.
- Ninguno de los valores de la lista está repetido en `index.html` ni en otro archivo (comprobado con `grep`).

## 3. Resultados

Cada fila: alteración, cuántas pruebas caen y cuáles.

| # | Alteración | Cae | Prueba(s) que cayeron |
|---|---|---|---|
| 1 | Ediciones 3000→2999 | 1 de 82 | «tope de 3.000 ediciones: 1.500 contra 1.500 distintas se alinean, 1.500 contra 1.501 no» |
| 2 | Ediciones 3000→3001 | 2 de 82 | la anterior y «textos tan distintos que no se alinean dan un aviso, y siguen mostrándose» |
| 3 | Caracteres 2000→1999 | 2 de 82 | «una línea de 2.000 caracteres se compara por palabras y una de 2.001 no»; «tope de 400.000 trozos por comparación: con 400.000 todas se resaltan, con 400.001 la última no» |
| 4 | Caracteres 2000→2001 | 1 de 82 | «una línea de 2.000 caracteres se compara por palabras y una de 2.001 no» |
| 5 | Parecido 0,40→0,39 (los dos sitios) | 1 de 82 | «parecido mínimo de 40 %: con 40 % se resalta y con 39 % no» |
| 6 | Parecido 0,40→0,41 (los dos) | 1 de 82 | la misma |
| 7 | Contexto 3→2 (fold y unificado) | 10 de 82 | «el diff de a..h contra a..E..h: un bloque @@ -2,7 +2,7 @@ con tres líneas de contexto»; «dos cambios con 6 líneas iguales entre ellos van en un bloque; con 7, en dos» (un solo nombre que contiene un punto y coma); «el diff con dos bloques numera el segundo…»; «plegar: tres líneas de contexto junto a cada cambio…»; «plegar: un tramo de 6 o menos no se pliega y uno de 7 sí…»; «plegar: al inicio o al final, un tramo de 6 no se pliega…»; «plegar: un pliegue abierto…»; «Solo cambios pliega los tramos largos y Mostrar los abre»; «un pliegue de una sola línea habla en singular»; «Copiar deja el diff exacto en el portapapeles y avisa» |
| 8 | Contexto 3→4 (fold y unificado) | 10 de 82 | las mismas |
| 9 | Sin plegar 6→5 | 2 de 82 | «plegar: un tramo de 6 o menos no se pliega y uno de 7 sí, entre dos cambios»; «plegar: al inicio o al final, un tramo de 6 no se pliega y uno de 7 deja 3» |
| 10 | Sin plegar 6→7 | 3 de 82 | las dos anteriores y «un pliegue de una sola línea habla en singular» |
| 11 | Contexto, solo plegar, −1 | 6 de 82 | «plegar: tres líneas de contexto…»; «plegar: un tramo de 6 o menos…»; «plegar: al inicio o al final…»; «plegar: un pliegue abierto…»; «Solo cambios pliega los tramos largos…»; «un pliegue de una sola línea habla en singular» |
| 12 | Contexto, solo plegar, +1 | 6 de 82 | las mismas seis |
| 13 | Contexto, solo `diff` unificado, −1 | 4 de 82 | «el diff de a..h contra a..E..h…»; «dos cambios con 6 líneas iguales entre ellos van en un bloque; con 7, en dos»; «el diff con dos bloques numera el segundo…»; «Copiar deja el diff exacto…» |
| 14 | Contexto, solo `diff` unificado, +1 | 4 de 82 | las mismas |
| 15 | Parecido, solo filtro previo, −0,01 | 0 | **ninguna** (PASS 82/82) |
| 16 | Parecido, solo filtro previo, +0,01 | 1 de 82 | «parecido mínimo de 40 %: con 40 % se resalta y con 39 % no» |
| 17 | Parecido, solo comprobación final, −0,01 | 0 | **ninguna** (PASS 82/82) |
| 18 | Parecido, solo comprobación final, +0,01 | 1 de 82 | la misma de 16 |
| 19 | Entrada 1 MB −1 byte | 5 de 82 | «un archivo que no es de texto o es demasiado grande no se abre y se avisa»; «un texto de 1 MB justo se compara»; «un texto de 1 MB más un byte no se compara y lo dice, en cada cuadro»; «el tope de 1 MB cuenta bytes y no caracteres»; «un archivo de 1 MB justo se abre y uno de un byte más no» |
| 20 | Entrada 1 MB +1 byte | 3 de 82 | «un archivo que no es de texto o es demasiado grande no se abre y se avisa»; «un texto de 1 MB más un byte no se compara y lo dice, en cada cuadro»; «un archivo de 1 MB justo se abre y uno de un byte más no» |
| 21 | Entrada 1 MB, solo texto escrito, −1 | 2 de 82 | «un texto de 1 MB justo se compara»; «el tope de 1 MB cuenta bytes y no caracteres» |
| 22 | Entrada 1 MB, solo texto escrito, +1 | 1 de 82 | «un texto de 1 MB más un byte no se compara y lo dice, en cada cuadro» |
| 23 | Entrada 1 MB, solo archivo, −1 | 1 de 82 | «un archivo de 1 MB justo se abre y uno de un byte más no» |
| 24 | Entrada 1 MB, solo archivo, +1 | 2 de 82 | «un archivo que no es de texto o es demasiado grande no se abre y se avisa»; «un archivo de 1 MB justo se abre y uno de un byte más no» |
| 25 | Líneas 20.000→19.999 | 1 de 82 | «un texto de 20.000 líneas se compara y uno de 20.001 no» |
| 26 | Líneas 20.000→20.001 | 1 de 82 | la misma |
| 27 | Renglones 5.000→4.999 | 1 de 82 | «5.000 renglones se dibujan completos y con 5.001 se avisa y se dibujan 5.000» |
| 28 | Renglones 5.000→5.001 | 2 de 82 | la anterior y «con Solo cambios, 5.001 renglones de cambio siguen mostrando el aviso» |
| 29 | Guardado 200 KB −1 byte | 3 de 82 | «el texto de 204.800 bytes se recuerda y uno más no, en cada cuadro»; «el límite de lo recordado cuenta bytes, no caracteres»; «al abrir, el texto guardado de 204.800 bytes se carga y uno más no» |
| 30 | Guardado 200 KB +1 byte | 2 de 82 | la primera y la tercera |

Los nombres abreviados con «…» son los del lanzador, recortados. «Cae» es la cifra que imprime el lanzador.

## 4. Hallazgos y observaciones

- **H-1. Dos alteraciones de un solo sitio no hacen caer nada** (filas 15 y 17: bajar `MIN_SIMILARITY` en 0,01 solo en el filtro previo o solo en la comprobación final). Es el caso de dos vías para la misma regla (lección del 2026-12-03). El tope entero, con las dos vías a la vez, sí cae (filas 5 y 6), y subirlo en cualquiera de las dos también (16 y 18). Gravedad: **Informativo / Bajo**. Hipótesis, no comprobada: las dos comparaciones se aplican una detrás de otra y la final es la más estricta, así que bajar solo el filtro previo no cambia nada; y bajar solo la final solo se nota con un par de líneas cuyo solapamiento llegue a 0,40 y cuya coincidencia real quede entre 0,39 y 0,40, que ninguna prueba usa. **Propuesta (no la escribí; el encargo es de prueba):** si Antonella quiere cerrarlo, una prueba con un par de líneas de esas características, que se resalte con 0,39 y no con 0,40; el valor exacto habría que calcularlo aparte. No es necesaria para decir que el tope 40 % está vigilado.
- **O-1. `MAX_INPUT_BYTES` se vigila por las dos vías** (texto escrito y archivo): cada una cae por su lado (filas 21 a 24).
- **O-2. `CONTEXT_LINES` se vigila por las dos funciones** (plegar y `diff` unificado): cada una cae por su lado (filas 11 a 14).
- **O-3. Margen de tiempo:** con +1 byte en el tope de 1 MB, las pruebas de archivo tardaron 52 s de los 60 s que da el lanzador (la base, 33 s; en la máquina había otro encargo en paralelo). No se pasó, pero es el margen más estrecho que vi. Si una carga mayor lo empuja, saldría con código 2 (tiempo agotado) en vez de 1, como pasó en `generator_barcodes_qr` con las 199 líneas.
- **O-4. Constantes que existen pero no están en la lista de 9.4:** `MAX_WORD_EDITS` (300) y `MAX_HIGHLIGHT_TOKENS_TOTAL` (400.000). Hay una prueba con el nombre «tope de 400.000 trozos…» y cayó con la alteración 3, pero no las moví a propósito (no estaban en el encargo). Propongo a Antonella decidir si 9.4 las lista y se hace su control.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 32 corridas; que cada copia difiere del original solo en las líneas alteradas (el programa exige que cada texto buscado aparezca el número de veces esperado); que el original no cambió (`git status` limpio salvo este informe).
No cubierto: otros navegadores; los topes que 9.4 no lista (O-4); las demás reglas de 9.8 (deslizar, emparejar, cabecera, comprobadores de 9.7, lanzador con cero archivos).
Carga: otro encargo en paralelo usaba la misma máquina; los tiempos (30 a 52 s por corrida) son indicativos. Tuve además un tropiezo propio al lanzar el programa de alteraciones (dos copias a la vez y un error al imprimir): detuve mis procesos, borré lo que habían dejado y lancé una sola corrida limpia. Los resultados de esta tabla salen de esa corrida limpia.

## 6. Cómo repetirlo

Copiar `projects/text_diff` y `projects/dev_server.py` a una carpeta temporal, cambiar la línea en la copia y ejecutar desde ella `python tests/run_tests.py`. Sin descargas ni programas nuevos.

## 7. Dudas y recomendaciones

- Duda para Antonella: ¿se pone la prueba de H-1 en una fase futura, o se deja como está? Mi recomendación: dejarlo, porque el tope entero cae.
- Duda para Antonella: ¿se añaden `MAX_WORD_EDITS` y `MAX_HIGHLIGHT_TOKENS_TOTAL` a la lista de 9.4? (O-4)

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Aplicado: H.1 (principio 4), H.4, M.5, y las lecciones del 2026-12-03 (vías redundantes), 2026-12-04, 2026-12-06 y 2026-12-07.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Bots del catálogo: ninguno; las alteraciones se hicieron con un programa propio sobre copias.
- Procesos: todos los que lancé terminaron; no quedan servidores ni navegadores míos abiertos.

— Violeta · Testing y auditoría
