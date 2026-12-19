# Control negativo de los topes (9.4) — generator_barcodes_qr

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Opción 2», en respuesta a «¿Qué hago con lo que quedó sin mención propia: 1 (topes y traducción), 2 (solo topes) o 3 (dejarlo)?». La opción 2 era: «Solo el control negativo de los topes».

## 1. Resumen

- Los topes de la lista de 9.4 son siete: 2.953 bytes del QR, de 7 a 15 dígitos del número de WhatsApp (dos bordes), 80 caracteres de Code 128 y Code 39, 200 líneas en Varios a la vez, 2.048 caracteres guardados y 30 caracteres en el nombre del archivo.
- Cada borde se movió una unidad hacia abajo y una hacia arriba sobre una copia nueva fuera del repositorio, con `python tests/run_tests.py`. En total, 20 alteraciones (19 de topes y 1 de un texto visible).
- **Los topes: los 7 caen en los dos sentidos.** 18 alteraciones terminaron con código 1 y nombran la prueba de su borde. **1 terminó con código 2 (tiempo agotado a los 60 s), no con 1**: bajar `MAX_BATCH_LINES` a 199 (ver 4, H-07 se repite). Hace caer la suite igual: con el tiempo del lanzador ampliado en una copia, el código fue 1 y las pruebas que caen son las de las 200 líneas.
- **1 alteración no hizo caer nada:** el texto «(hasta 200)» de las dos etiquetas de `index.html`. No es un tope, es una copia visible del valor (ver 5).
- Línea base (sin tocar): PASS 166/166, código 0, tres corridas (dos al inicio y una tras el tiempo agotado).
- Corridas: 26 (3 de base, 20 alteraciones, 1 repetición de la de 199 y 2 de diagnóstico con el tiempo ampliado). Detectadas: 19 de 20 (18 con código 1, 1 con código 2). No detectada: 1 (el texto). Bloqueadas 0. No ejecutadas 0.

## 2. Qué se alteró y por qué

- **2.953 bytes.** No es una constante: sale de `MAX_VERSION = 40`, de las tablas de bloques y de la comparación de `find_version`. Para moverlo exactamente un byte, en la versión 40 sumé o resté una palabra de código (8 bits) a la capacidad que compara `find_version`, solo para `version === MAX_VERSION`. Con eso el máximo pasa de 2.953 a 2.954 o 2.952 en modo byte con nivel L (cada palabra de código es un byte). Hice además una alteración gruesa, `MAX_VERSION` 40→39, que no es de una unidad.
- **WhatsApp:** `WHATSAPP_MIN_DIGITS` (7) y `WHATSAPP_MAX_DIGITS` (15) de `js/qr_encoder.js`, cada una ±1.
- **80 caracteres:** `MAX_TEXT_LENGTH` de `js/barcode_encoder.js` se usa en dos comparaciones, una en Code 128 y otra en Code 39. Moví la constante (representativa) y cada sitio por separado.
- **200 líneas, 2.048 caracteres y 30 caracteres:** `MAX_BATCH_LINES`, `MAX_SAVED_TEXT_LENGTH` y `MAX_FILE_NAME_PART` de `js/main.js`, constantes de un solo sitio, ±1. El texto «(hasta 200)» de `index.html` (dos etiquetas) lo toqué aparte.

## 3. Resultados

| # | Alteración | Código | Cae | Prueba(s) que cayeron |
|---|---|---|---|---|
| 1 | QR v40, −1 palabra (máx. 2.952) | 1 | 6 de 166 | «selección de versión: 2.953 bytes en L dan la versión 40 y 2.954 no caben»; «el aviso de que no cabe lleva el nivel, el modo, lo escrito y lo máximo»; «capacidades de la norma, por modo, en las versiones 1 y 40…»; «lectura de vuelta: la capacidad máxima de las versiones 1, 2, 7, 10, 27 y 40…»; «lectura de vuelta: la capacidad máxima numérica y alfanumérica de la versión 40 (L)»; «el texto de 2.953 bytes cabe con la corrección L y es el máximo» |
| 2 | QR v40, +1 palabra (máx. 2.954) | 1 | 6 de 166 | las mismas, salvo la de numérica y alfanumérica, más «fitting_level da el nivel más alto, por debajo del pedido, en el que sí cabe» |
| 3 | `MAX_VERSION` 40→39 (gruesa) | 1 | 9 de 166 | las de 1, más «un texto que no cabe avisa con las cifras y atenúa el código anterior»; «el botón de corrección menor deja caber el texto y quita el aviso»; «si ni la corrección más baja alcanza, pide acortar y no ofrece botón» |
| 4 | WhatsApp mínimo 7→6 | 1 | 2 de 166 | «WhatsApp: de 7 a 15 dígitos con el indicativo, en el borde y uno más allá»; «WhatsApp: avisa si falta el número, el indicativo o el largo no sirve» |
| 5 | WhatsApp mínimo 7→8 | 1 | 2 de 166 | las mismas dos |
| 6 | WhatsApp máximo 15→14 | 1 | 2 de 166 | las mismas dos |
| 7 | WhatsApp máximo 15→16 | 1 | 2 de 166 | las mismas dos |
| 8 | 80 caracteres →79 (los dos códigos) | 1 | 2 de 166 | «Code 128: 80 caracteres se dibujan y 81 no (el tope)»; «Code 39: 80 caracteres se dibujan y 81 no, también si eran minúsculas» |
| 9 | 80 caracteres →81 (los dos) | 1 | 2 de 166 | las mismas dos |
| 10 | Solo Code 128, −1 | 1 | 1 de 166 | la de Code 128 |
| 11 | Solo Code 128, +1 | 1 | 1 de 166 | la de Code 128 |
| 12 | Solo Code 39, −1 | 1 | 1 de 166 | la de Code 39 |
| 13 | Solo Code 39, +1 | 1 | 1 de 166 | la de Code 39 |
| 14 | Líneas 200→199 | **2** | **tiempo agotado** | ver 4 |
| 15 | Líneas 200→201 | 1 | 1 de 166 | «Varios a la vez: con 201 líneas se dibujan 200 y se avisa de la de más» |
| 16 | Guardado 2.048→2.047 | 1 | 3 de 166 | «con 2.048 caracteres el texto libre se guarda; con 2.049, no»; «con 2.048 caracteres el contenido de barras se guarda; con 2.049, no»; «H-gen-1: se cuentan caracteres, no bytes: 2.048 letras con tilde se guardan» |
| 17 | Guardado 2.048→2.049 | 1 | 3 de 166 | «un texto guardado de más de 2.048 caracteres no se restaura»; y las dos de «con 2.048 caracteres… se guarda; con 2.049, no» (texto libre y barras) |
| 18 | Nombre de archivo 30→29 | 1 | 1 de 166 | «el nombre del archivo no lleva tildes, símbolos ni más de 30 letras» |
| 19 | Nombre de archivo 30→31 | 1 | 1 de 166 | la misma |
| 20 | Etiquetas «(hasta 200)» →«(hasta 199)» | 0 | ninguna | PASS 166/166 |

## 4. Tiempo agotado al bajar `MAX_BATCH_LINES` a 199 (H-07)

Anoto lo que pasó, tal cual: con 199 el lanzador terminó con **código 2**, «Tiempo agotado (60 s). Último título: 'RUNNING'». Se repitió una segunda vez, sola, con el mismo resultado. Para ver qué pasa debajo, en una copia aparte subí `TIMEOUT_SECONDS` de 60 a 400 en su `tests/run_tests.py` (solo la copia) y repetí: terminó en unos 67 s con código 1 y **2 pruebas que caen**: «Varios a la vez: 200 líneas se dibujan todas, aunque haya líneas vacías entre ellas» y «Varios a la vez: con 201 líneas se dibujan 200 y se avisa de la de más». Es decir, la prueba de su borde sí cae.

- **Comprobado:** con 199, la suite tarda unos 67 s; la base, unos 29 s. Con 201 tarda unos 48 s.
- **Hipótesis (no comprobada):** las pruebas que fallan esperan su tiempo máximo antes de rendirse, y esos segundos sumados superan los 60 s del lanzador.
- **Consecuencia:** una caída de esa prueba se ve como «tiempo agotado» (código 2) y no como «FAIL con nombres» (código 1). La puerta sigue cayendo (código distinto de 0), pero no dice cuál prueba. Con 201 sí lo dice.

## 5. Observaciones (no son errores)

- **O-1. El texto «(hasta 200)» de `index.html` no lo vigila ninguna prueba** (alteración 20). Es una copia visible del tope, en dos etiquetas (`batch_input_qr`, `batch_input_barcode`). Si el tope cambia y el texto no, la página dice un número y hace otro, y la suite sigue en verde. Gravedad: Bajo. Propuesta (no la escribí; el encargo es de prueba sin cambios): una prueba por la página que lea las dos etiquetas y compruebe que nombran 200, el mismo valor que la prueba del borde. No es un tope: no cuenta para el control negativo.
- **O-2. El tope de 2.953 no es una constante** y por eso se movió por la comparación de `find_version`. Las 6 pruebas que caen son varias y todas nombran la capacidad; el tope está bien vigilado.
- **O-3. WhatsApp:** una sola prueba de borde vigila los dos extremos (7 y 15) y otra, los avisos. Con cualquiera de las cuatro alteraciones caen las mismas dos. Cada extremo cae; si se quiere saber cuál se movió hay que leer el detalle.
- Los valores de los topes están escritos en las pruebas (lección del 2026-12-07).

## 6. Lo que comprobé y lo que no

Comprobado (ejecutado): las 26 corridas (la primera de diagnóstico se quedó sin leer el texto por un error al imprimir; la repetí); que cada copia difiere del original solo en las líneas alteradas (el programa exige que cada texto buscado aparezca el número de veces esperado); que el original no cambió (`git status` limpio salvo este informe).
No cubierto: otros navegadores; los demás límites que 9.4 no lista (por ejemplo `MAX_LABEL_TEXT` de 80 y `MAX_CAPTION_TEXT` de 60 de las etiquetas); las demás reglas de 9.8.
Carga: otro encargo en paralelo usaba la misma máquina; los tiempos (28 a 30 s por corrida) son indicativos. Tuve además un tropiezo propio al lanzar el programa de alteraciones (dos copias a la vez y un error al imprimir): detuve mis procesos, borré lo que habían dejado y lancé una sola corrida limpia. Los resultados de esta tabla salen de esa corrida limpia (y de la repetición de la alteración 14, y de la base repetida, hechas a solas).

## 7. Cómo repetirlo

Copiar `projects/generator_barcodes_qr` y `projects/dev_server.py` a una carpeta temporal, cambiar la línea en la copia y ejecutar desde ella `python tests/run_tests.py`. Sin descargas ni programas nuevos.

## 8. Dudas y recomendaciones

- **Para Damián, si Antonella lo ve conveniente:** subir `TIMEOUT_SECONDS` de `tests/run_tests.py` (hoy 60 s; la base tarda 29 s), para que una caída de Varios a la vez salga con nombres y código 1, o dejar el tiempo y aceptar que salga con código 2. Es configuración del ejecutor: no la toqué.
- Sin pruebas nuevas escritas: cada tope ya tiene prueba de borde que cae. La del texto «(hasta 200)» está propuesta en O-1.

## 9. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Aplicado: H.1 (principio 4), H.4 (la puerta debe fallar si se agota el tiempo), M.5, y las lecciones del 2026-12-04, 2026-12-06 y 2026-12-07.

## 10. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-topes.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Bots del catálogo: ninguno; las alteraciones se hicieron con un programa propio sobre copias.
- Procesos: todos los que lancé terminaron; no quedan servidores ni navegadores míos abiertos.

— Violeta · Testing y auditoría
