# Control negativo de los topes (9.4) — code_formatter

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».

## 1. Resumen

- Los topes de la lista de 9.4 son cuatro: sangría de 40 niveles, entrada de 2 MB, resultado de 20.000 líneas en pantalla y texto guardado de 200 KB.
- Cada uno se movió una unidad hacia abajo y una hacia arriba, sobre una copia nueva fuera del repositorio, y se ejecutó `python tests/run_tests.py`. En total, 14 alteraciones (8 representativas y 6 por sitio, ver 2).
- **Las 14 hicieron caer la suite** (código 1). Ninguna pasó inadvertida. Cada tope tiene su prueba de borde: cayó la que lo nombra.
- Línea base (copia sin tocar), dos corridas: PASS 113/113 las dos, código 0.
- Corridas: 16 (2 de base y 14 alteraciones). Detectadas 14, no detectadas 0, bloqueadas 0, no ejecutadas 0.

## 2. Qué se alteró y por qué

Todos los topes son constantes de un solo sitio (comprobado con `grep`): no hay copia en `index.html` ni en textos. La mutación representativa es cambiar la constante.

- `MAX_INDENT_DEPTH` (`js/formatters.js`) se usa en tres sitios, uno por lenguaje: `write_formatted_css`, `write_formatted_html` y `format_sql`. Además de mover la constante, moví cada sitio por separado (`MAX_INDENT_DEPTH - 1` y `+ 1` solo allí) para ver si cada lenguaje tiene su propia prueba.
- `MAX_INPUT_BYTES`, `MAX_DISPLAYED_LINES` y `MAX_SAVED_TEXT_BYTES` (`js/main.js`) tienen una sola definición y la usan los dos sentidos del borde: se movió la constante.

## 3. Resultados

Pruebas que caen, tal como las nombra el lanzador:

| # | Alteración | Cae | Prueba(s) que cayeron |
|---|---|---|---|
| 1 | Sangría 40→39 (los tres lenguajes) | 5 de 113 | «tope de sangría en CSS: 41 niveles (el borde)…»; «…en CSS: 39 y 40 niveles no se tocan»; «…en HTML: 41 niveles llegan a 80 espacios…»; «…en SQL: 41 niveles…»; «…con tabulación: más allá de 40 niveles…» |
| 2 | Sangría 40→41 (los tres) | 4 de 113 | CSS 41/42; HTML 41/42; SQL 41/42; tabulación |
| 3 | Solo CSS, −1 | 3 de 113 | CSS 41/42; CSS 39 y 40; tabulación |
| 4 | Solo CSS, +1 | 2 de 113 | CSS 41/42; tabulación |
| 5 | Solo HTML, −1 | 1 de 113 | HTML 41/42 |
| 6 | Solo HTML, +1 | 1 de 113 | HTML 41/42 |
| 7 | Solo SQL, −1 | 1 de 113 | SQL 41/42 |
| 8 | Solo SQL, +1 | 1 de 113 | SQL 41/42 |
| 9 | Entrada 2 MB −1 byte | 2 de 113 | «entrada de 2 MB justos (2.097.152 bytes): se procesa»; «entrada de 2 MB contada en bytes: 1.048.576 é caben y 1.048.577 no» |
| 10 | Entrada 2 MB +1 byte | 1 de 113 | «entrada de 2 MB más un byte: no se procesa, se avisa y no hay resultado» |
| 11 | Líneas 20.000→19.999 | 1 de 113 | «resultado de 20.000 líneas: se muestra completo» |
| 12 | Líneas 20.000→20.001 | 1 de 113 | «resultado de 20.001 líneas: se muestra un aviso en su lugar y Copiar y Descargar dan el resultado completo» |
| 13 | Guardado 200 KB −1 byte | 3 de 113 | «texto guardado: 204.800 bytes se guardan y 204.801 no»; «texto guardado: se cuentan bytes, no letras (102.400 é caben, 102.401 no)»; «al abrir, un texto guardado de 204.800 bytes se carga y uno de 204.801 se descarta» |
| 14 | Guardado 200 KB +1 byte | 2 de 113 | «texto guardado: 204.800 bytes se guardan y 204.801 no»; «al abrir, un texto guardado de 204.800 bytes se carga y uno de 204.801 se descarta» |

## 4. Observaciones (no son errores)

- **O-1. Una prueba de borde por lenguaje.** HTML y SQL tienen cada uno una sola prueba de sangría (41 y 42 niveles). Con la prueba de borde, cada sitio cae por separado. Basta, pero si alguna se aflojara, la mutación de ese lenguaje pasaría. No es un defecto.
- **O-2. La prueba «con tabulación» solo vigila el sitio de CSS.** Con la alteración de solo HTML o solo SQL no cae. No importa: esos sitios tienen su prueba.
- Los valores de los topes están escritos en las pruebas (por ejemplo `MAX_INDENT_LEVELS = 40`), no importados del código: por eso las alteraciones caen (lección del 2026-12-07).

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 16 corridas; que cada copia difiere del original solo en la línea alterada (el programa que aplica la alteración exige que el texto buscado aparezca exactamente el número de veces esperado, y si no aborta); que el original no cambió (`git status` limpio salvo este informe).
No cubierto: otros navegadores; los topes que 9.4 no lista; las demás constantes numéricas de `formatters.js` (eso es la otra línea del control negativo de 9.7).
Carga: durante las corridas, otro encargo en paralelo usaba la misma máquina; los tiempos (17 a 20 s por corrida) son indicativos. Ningún resultado de caer o no caer dependía del tiempo.

## 6. Cómo repetirlo

Copiar `projects/code_formatter` y `projects/dev_server.py` a una carpeta temporal (misma estructura), cambiar la constante en la copia y ejecutar desde la copia `python tests/run_tests.py`. Sin descargas ni programas nuevos (Python y Chrome ya instalados).

## 7. Dudas y recomendaciones

Ninguna duda. Sin pruebas nuevas: todos los topes ya tenían prueba de borde que cae.

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Aplicado: H.1 (principio 4), H.4, M.5 (copia fuera del repositorio), lecciones del 2026-12-04 (decir cuánto se mueve), 2026-12-06 (borde de cada fórmula) y 2026-12-07 (valor esperado escrito en la prueba; repetir a solas).

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Bots del catálogo: ninguno; las alteraciones se hicieron con un programa propio sobre copias (en mi carpeta temporal).
- Procesos: todos los que lancé terminaron; no quedan servidores ni navegadores míos abiertos.

— Violeta · Testing y auditoría
