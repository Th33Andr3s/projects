# Control negativo de los topes (3.4) — json_formatter

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».

## 1. Resumen

- Los topes de la lista de 3.4 son cuatro: profundidad de 1.000 niveles, entrada de 2 MB, resultado de 20.000 líneas en pantalla y texto guardado de 200 KB.
- Cada uno se movió una unidad hacia abajo y una hacia arriba sobre una copia nueva fuera del repositorio, con `python tests/run_tests.py`. En total, 8 alteraciones.
- **Las 8 hicieron caer la suite** (código 1). Ninguna pasó inadvertida; cada una hizo caer la prueba de su borde.
- Línea base (sin tocar), dos corridas: PASS 65/65 las dos, código 0.
- Corridas: 10 (2 de base y 8 alteraciones). Detectadas 8, no detectadas 0, bloqueadas 0, no ejecutadas 0.

## 2. Qué se alteró y por qué

Cada tope es una constante de un solo sitio (comprobado con `grep`): `MAX_DEPTH` en `js/json_tools.js` (la usa la comparación `depth >= MAX_DEPTH` y el mensaje de error) y `MAX_INPUT_BYTES`, `MAX_DISPLAYED_LINES` y `MAX_SAVED_TEXT_BYTES` en `js/main.js`. No hay copia del valor en `index.html`. La alteración representativa es mover la constante, que mueve a la vez la comparación y el texto.

## 3. Resultados

| # | Alteración | Cae | Prueba(s) que cayeron |
|---|---|---|---|
| 1 | Profundidad 1000→999 | 2 de 65 | «1000 niveles de anidación se aceptan, sin agotar la pila»; «1001 niveles son un error, en el corchete que pasa del límite» |
| 2 | Profundidad 1000→1001 | 1 de 65 | «1001 niveles son un error, en el corchete que pasa del límite» |
| 3 | Entrada 2 MB −1 byte | 2 de 65 | «una entrada de 2 MB justos se procesa»; «el tope de 2 MB cuenta bytes y no caracteres» |
| 4 | Entrada 2 MB +1 byte | 1 de 65 | «una entrada de 2 MB más un byte no se procesa y lo dice» |
| 5 | Líneas 20.000→19.999 | 1 de 65 | «un resultado de 20.000 líneas se muestra completo» |
| 6 | Líneas 20.000→20.001 | 1 de 65 | «un resultado de 20.001 líneas no se muestra, pero se copia y se descarga completo» |
| 7 | Guardado 200 KB −1 byte | 3 de 65 | «el texto de 204.800 bytes se recuerda y uno más no»; «el límite de lo recordado cuenta bytes, no caracteres»; «al abrir, el texto guardado de 204.800 bytes se carga y uno más no» |
| 8 | Guardado 200 KB +1 byte | 2 de 65 | «el texto de 204.800 bytes se recuerda y uno más no»; «al abrir, el texto guardado de 204.800 bytes se carga y uno más no» |

## 4. Observaciones (no son errores)

- Los valores de los topes están escritos en las pruebas, no importados del código (lección del 2026-12-07): por eso las alteraciones caen.
- El tope de profundidad solo cae por una vía en el sentido «+1» (la prueba de 1001 niveles): la de 1000 niveles se acepta igual con 1001. Es suficiente: la prueba nombrada es la de su borde.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 10 corridas; que cada copia difiere del original solo en la línea alterada (el programa exige que el texto buscado aparezca exactamente una vez); que el original no cambió (`git status` limpio salvo este informe).
No cubierto: otros navegadores; los topes que 3.4 no lista; las demás reglas de 3.7 (reglas del analizador y escritor, lanzador con cero archivos).
Carga: otro encargo en paralelo usaba la misma máquina; los tiempos (13 a 16 s por corrida) son indicativos.

## 6. Cómo repetirlo

Copiar `projects/json_formatter` y `projects/dev_server.py` a una carpeta temporal (misma estructura), cambiar la constante en la copia y ejecutar desde ella `python tests/run_tests.py`. Sin descargas ni programas nuevos.

## 7. Dudas y recomendaciones

Ninguna. Sin pruebas nuevas: todos los topes ya tenían prueba de borde que cae.

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Aplicado: H.1 (principio 4), H.4, M.5, y las lecciones del 2026-12-04, 2026-12-06 y 2026-12-07 sobre control negativo.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Bots del catálogo: ninguno; las alteraciones se hicieron con un programa propio sobre copias.
- Procesos: todos los que lancé terminaron; no quedan servidores ni navegadores míos abiertos.

— Violeta · Testing y auditoría
