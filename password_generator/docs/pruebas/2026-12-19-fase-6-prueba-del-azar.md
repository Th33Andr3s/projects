# Informe de implementación: fase 6, prueba estadística del azar (D-15)

Fecha: 2026-12-19. Autor: Damián. Encargo de Antonella: implementar la prueba que aprobó el titular el 2026-12-19, con los parámetros de la sección 3 de [../03-arquitectura.md](../03-arquitectura.md). Este informe es el de quien implementa; la prueba independiente es de Violeta.

Marco: **comprobado** = lo ejecuté y vi el resultado. **Leído** = lo deduje del código. Equipo: Windows 11, Chrome 159.0.8154.108 sin ventana, Python 3.14.7, Deno 2.9.8.

## 1. Qué se entregó

| Archivo | Qué es |
|---|---|
| `tests/randomness.html` | Página de la prueba. No está en `TEST_FILES`: `python tests/run_tests.py` no la ejecuta |
| `tests/randomness.js` | Configuraciones, conteo, estadísticos, valores críticos, autocomprobación y veredicto |
| `tests/run_randomness.py` | Lanzador: servidor, receptor local, Chrome sin ventana, tiempo y código de salida |

Comando, desde la carpeta del proyecto: `python tests/run_randomness.py [--fail-fast] [--counts <archivo>] [ruta de chrome.exe]`.

`js/`, `index.html`, `css/`, `tests/index.html`, `run_tests.py` y `page_driver.js` no cambiaron.

## 2. Corrida oficial

Una sola corrida, con 300.000 contraseñas por configuración, sin `--fail-fast`, con `--counts` a un archivo fuera del repositorio. Código de salida **0**, título **`PASS 60/60`**. No se repitió.

- **Tiempo medido:** 1.681,7 s (28 min 2 s) del lanzador, desde que arranca Chrome hasta el veredicto; 1.680,8 s medidos por la página. La estimación de la propuesta era de unos 27 minutos.
- Por configuración, en la página: 22,6 a 27,8 s con longitud 8, 36,0 a 41,0 s con 16 y 103,3 a 114,6 s con 64.
- Las 60 pruebas pasan. El cociente estadístico / crítico más alto es 0,7397 (`four_types/keep/64`, P de números). Cada celda es «estadístico / valor crítico»:

| Configuración | F1 | F2 | P mayúsculas | P minúsculas | P números | P símbolos |
|---|---|---|---|---|---|---|
| `four_types/avoid/8` | 77,59 / 129,60 | 4,06 / 20,04 | 9,26 / 28,66 | 3,32 / 28,66 | 6,83 / 28,66 | 2,57 / 28,66 |
| `four_types/avoid/16` | 64,81 / 129,60 | 0,64 / 20,04 | 18,82 / 42,84 | 13,31 / 42,84 | 13,45 / 42,84 | 11,84 / 42,84 |
| `four_types/avoid/64` | 81,77 / 129,60 | 5,25 / 20,04 | 63,69 / 111,36 | 70,02 / 111,36 | 56,34 / 111,36 | 78,78 / 111,36 |
| `four_types/keep/8` | 59,50 / 137,29 | 2,05 / 20,04 | 2,90 / 28,66 | 5,04 / 28,66 | 3,00 / 28,66 | 6,86 / 28,66 |
| `four_types/keep/16` | 98,61 / 137,29 | 0,54 / 20,04 | 15,59 / 42,84 | 12,99 / 42,84 | 11,96 / 42,84 | 19,32 / 42,84 |
| `four_types/keep/64` | 93,13 / 137,29 | 1,16 / 20,04 | 49,92 / 111,36 | 54,40 / 111,36 | 82,37 / 111,36 | 40,45 / 111,36 |
| `uppercase/avoid/8` | 23,12 / 55,49 | — | — | — | — | — |
| `uppercase/avoid/16` | 13,98 / 55,49 | — | — | — | — | — |
| `uppercase/avoid/64` | 23,20 / 55,49 | — | — | — | — | — |
| `uppercase/keep/8` | 29,14 / 58,52 | — | — | — | — | — |
| `uppercase/keep/16` | 23,32 / 58,52 | — | — | — | — | — |
| `uppercase/keep/64` | 16,73 / 58,52 | — | — | — | — | — |
| `lowercase/avoid/8` | 22,60 / 55,49 | — | — | — | — | — |
| `lowercase/avoid/16` | 15,24 / 55,49 | — | — | — | — | — |
| `lowercase/avoid/64` | 23,15 / 55,49 | — | — | — | — | — |
| `lowercase/keep/8` | 22,08 / 58,52 | — | — | — | — | — |
| `lowercase/keep/16` | 28,52 / 58,52 | — | — | — | — | — |
| `lowercase/keep/64` | 18,83 / 58,52 | — | — | — | — | — |
| `numbers/avoid/8` | 3,00 / 28,66 | — | — | — | — | — |
| `numbers/avoid/16` | 3,64 / 28,66 | — | — | — | — | — |
| `numbers/avoid/64` | 6,51 / 28,66 | — | — | — | — | — |
| `numbers/keep/8` | 4,82 / 32,45 | — | — | — | — | — |
| `numbers/keep/16` | 8,19 / 32,45 | — | — | — | — | — |
| `numbers/keep/64` | 18,24 / 32,45 | — | — | — | — | — |
| `symbols/avoid/8` | 18,58 / 57,01 | — | — | — | — | — |
| `symbols/avoid/16` | 32,76 / 57,01 | — | — | — | — | — |
| `symbols/avoid/64` | 17,33 / 57,01 | — | — | — | — | — |
| `symbols/keep/8` | 27,08 / 57,01 | — | — | — | — | — |
| `symbols/keep/16` | 18,51 / 57,01 | — | — | — | — | — |
| `symbols/keep/64` | 19,46 / 57,01 | — | — | — | — | — |

`avoid` es «evitar confusos» activado y `keep` desactivado. Los conteos de esta corrida (41 KB) quedaron fuera del repositorio, en la carpeta temporal del agente, y no se versionan: la prueba no guarda contraseñas y el repositorio no lleva evidencias pesadas.

## 3. Comprobaciones

| Qué | Resultado |
|---|---|
| Valores críticos | Recalculados aparte (Python, fórmula cerrada de la cola de chi cuadrado, y la integración numérica de la densidad): los 10 coinciden con los de 3.5 en los cuatro decimales |
| Autocomprobación de la página | Dos casos fijos (8 contraseñas de los cuatro tipos y 6 de números), con sus 7 estadísticos calculados aparte con fracciones exactas. Pasa en cada corrida |
| Estadísticos de la corrida oficial | Recalculados desde el archivo de conteos con un programa aparte (Python, fracciones exactas, sin el código de la prueba): las 60 pruebas, con una diferencia relativa máxima de 1,6 × 10⁻¹³. Además, cada configuración suma `contraseñas × longitud` caracteres y cada histograma y cada fila de posiciones suma lo que debe |
| Ensayo de mecánica (`TRIAL`) | 2.000 contraseñas por configuración: título `TRIAL 60/60`, código 2, procesos detenidos |
| Argumentos mal escritos | `--bogus`: imprime el uso y sale con código 2 |
| `deno fmt --no-config --check js tests` | 14 archivos, sin diferencias |
| `deno lint --no-config js tests` | 12 archivos, 0 avisos |
| `python -m py_compile tests/run_tests.py tests/run_randomness.py` | Compila |
| Suite (`python tests/run_tests.py`) | `PASS 79/79`, código 0: no cambió |
| Procesos | Tras cada corrida: 0 de Chrome y 0 de Python (`tasklist`) |

## 4. Control negativo

En copias fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez en `js/main.js`, localizado por un texto que aparece una sola vez y con el diff revisado antes de ejecutar. Muestra oficial y `--fail-fast`, salvo la última fila.

| Defecto | Cambio exacto | Código | Pruebas que cayeron (primera configuración, `four_types/avoid/8`) |
|---|---|---|---|
| Sin barajar | `index > 0` por `index > characters.length` en el bucle | 1 | P de los cuatro tipos: 37.251, 37.243, 52.624 y 36.870 veces su crítico |
| Barajado con error de uno | `random_index(index + 1)` por `random_index(index)` | 1 | P de los cuatro tipos: 760, 773, 1.064 y 744 veces |
| Barajado ingenuo | `random_index(index + 1)` por `random_index(characters.length)` | 1 | P de los cuatro tipos: 3.456, 554, 447 y 461 veces |
| Muestreo sin rechazo sobre un byte | `new Uint32Array(1)` por `new Uint8Array(1)` | 1 | F1: 55,2 veces; F2: 368,8 veces. P no cae |
| Barajado ingenuo, sin `--fail-fast` (30 configuraciones) | el mismo | 1 | `FAIL 36/60`: cayeron 24 pruebas, todas P y ninguna F1 ni F2. Con longitud 16: 2.359, 367, 227 y 367 veces. Con longitud 64: 875, 150, 54 y 156 veces |

- En el barajado ingenuo las tres longitudes caen, también la de 64. La propuesta lo daba en el límite con simulaciones de su propia versión del defecto; la mía es otra variante (cambia siempre con cualquiera de las posiciones, recorriendo de atrás hacia delante) y cae con más margen.
- No ejecutado: **quitar solo el rechazo con 32 bits** (`while (false)`). La arquitectura (3.7) dice que no cae y por qué; la copia está preparada pero no corrí 28 minutos para mostrar un resultado que sale por construcción.
- Un barajado defectuoso no hizo caer F1 ni F2, y el muestreo sin rechazo no hizo caer P: cada familia dice qué falló.

## 5. Lo que no se comprobó

- **Otros navegadores.** Solo Chrome 159 de escritorio.
- **Una segunda corrida oficial.** Por la regla de 3.2, la corrida oficial no se repite; el control negativo no es la corrida oficial.
- **Que una corrida correcta pueda fallar por puro azar** (1 de cada 100). Se declara en 3.2; no se midió.
- **La corrida en el servidor publicado** (`tests/randomness.html` en GitHub Pages): no se probó. La página rechaza cualquier receptor que no sea `127.0.0.1`, así que publicada solo muestra el detalle en pantalla.
- **La potencia** de la prueba (6,5 % a 0,5 % de sesgo de un carácter): sigue siendo la aproximación calculada de la propuesta; la corrida no la midió.
