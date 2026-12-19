# Control negativo del tope mínimo de longitud (8) — password_generator

Fecha: 2026-12-19 · Autor: Violeta · Encargo de Antonella, dentro de la cadena.
Autorización del titular (2026-12-19), texto literal: «Sí, autorízalo», en respuesta a «¿Autorizas que Violeta haga el control negativo del tope mínimo de 8 en una copia de `password_generator`, antes de escribir el cambio 9 en la arquitectura?».

## 1. Resumen

- Se movió el tope mínimo de 8 a 7 y a 9, en seis mutaciones, cada una sobre una copia nueva fuera del repositorio. Cada una se ejecutó con `python tests/run_tests.py` (Chrome sin ventana, el lanzador del proyecto).
- **Las seis mutaciones hacen caer la suite** (código de salida 1). Ninguna pasó inadvertida.
- Línea base (copia sin tocar): 68 pruebas, 66 pasan y 2 fallan. Esas 2 son E-010 y E-011, ya conocidas y pendientes de decisión del titular (D-11 las nombra). La línea base se repitió dos veces con el mismo resultado.
- Para contar una mutación como detectada, miré qué pruebas caen **además** de esas 2.
- Corridas de la suite: 8 (la base dos veces y 6 mutaciones), todas con código de salida 1. Mutaciones detectadas: 6 de 6; no detectadas: 0. Bloqueadas: 0. No ejecutadas: 0.

## 2. Qué se alteró y por qué

El tope 8 está repetido en tres sitios de producto (comprobado leyendo y con `grep`):

| Sitio | Línea | Qué hace |
|---|---|---|
| `js/main.js` `MIN_LENGTH = 8` | 8 | Valida lo guardado (línea 134), lo que se escribe (301) y corrige al salir del campo (314) |
| `index.html` `#length_input` `min="8"` | 76 | Atributo del campo numérico |
| `index.html` `#length_slider` `min="8"` | 79 | Atributo del deslizador (limita lo que se puede arrastrar) |

Una mutación solo en `main.js` deja el HTML en 8, y una solo en el HTML deja `main.js` en 8: ninguna de las dos es un cambio de producto real. La representativa es la que mueve los tres a la vez (M5 y M6). Hice también las parciales para ver quién vigila cada sitio. El archivo `tests/violeta_catalog.test.js` lleva su propia copia de `MIN_LENGTH = 8` (línea 29); no la toqué, porque es el valor esperado de la prueba, escrito en ella a propósito.

## 3. Resultados por mutación

Las «pruebas nuevas que caen» excluyen E-010 y E-011 (ya caían en la base).

| # | Mutación | Total que fallan | Cae la suite |
|---|---|---|---|
| M1 | `MIN_LENGTH` 8 → 7 (solo `main.js`) | 7 de 68 | Sí (5 nuevas) |
| M2 | `MIN_LENGTH` 8 → 9 (solo `main.js`) | 6 de 68 | Sí (4 nuevas) |
| M3 | `min` del HTML 8 → 7 (campo y deslizador) | 3 de 68 | Sí (1 nueva) |
| M4 | `min` del HTML 8 → 9 (campo y deslizador) | 13 de 68 | Sí (11 nuevas) |
| M5 | Los tres sitios 8 → 7 (representativa) | 8 de 68 | Sí (6 nuevas) |
| M6 | Los tres sitios 8 → 9 (representativa) | 13 de 68 | Sí (11 nuevas) |

Pruebas nuevas que caen en cada una (nombres tal como los da el lanzador):

- **M1 (js 7):** «al salir del campo, una longitud fuera de rango se corrige»; «una longitud guardada de 7 y de 65 no se usa»; «al escribir, 8 y 64 se aplican y 7 y 65 no»; «al salir del campo, 7 sube a 8 y 65 baja a 64»; «recorrido al azar con semilla fija: las reglas se cumplen tras cada acción».
- **M2 (js 9):** «al salir del campo, una longitud fuera de rango se corrige»; «una longitud guardada de 8 y de 64 se usa»; «al escribir, 8 y 64 se aplican y 7 y 65 no»; «al salir del campo, 7 sube a 8 y 65 baja a 64».
- **M3 (html 7):** solo «el deslizante y el campo tienen los topes 8 y 64».
- **M4 (html 9):** «solo símbolos con la longitud mínima de 8»; «números y símbolos de longitud 8 llevan uno de cada tipo»; «con cuatro tipos y longitud 8, cada tipo aparece al menos una vez»; «descarta los números del sobrante y pide otro»; «fortaleza: mayúsculas y números, longitud 8»; «al salir del campo, una longitud fuera de rango se corrige»; «una longitud guardada de 8 y de 64 se usa»; «al escribir, 8 y 64 se aplican y 7 y 65 no»; «el deslizante y el campo tienen los topes 8 y 64»; «entropía y nivel correctos en las 30 combinaciones y las 57 longitudes»; «recorrido al azar con semilla fija».
- **M5 (los tres en 7):** «al salir del campo, una longitud fuera de rango se corrige»; «una longitud guardada de 7 y de 65 no se usa»; «al escribir, 8 y 64 se aplican y 7 y 65 no»; «al salir del campo, 7 sube a 8 y 65 baja a 64»; «el deslizante y el campo tienen los topes 8 y 64»; «recorrido al azar con semilla fija».
- **M6 (los tres en 9):** «solo símbolos con la longitud mínima de 8»; «números y símbolos de longitud 8 llevan uno de cada tipo»; «con cuatro tipos y longitud 8, cada tipo aparece al menos una vez»; «descarta los números del sobrante y pide otro»; «fortaleza: mayúsculas y números, longitud 8»; «al salir del campo, una longitud fuera de rango se corrige»; «una longitud guardada de 8 y de 64 se usa»; «al escribir, 8 y 64 se aplican y 7 y 65 no»; «al salir del campo, 7 sube a 8 y 65 baja a 64»; «el deslizante y el campo tienen los topes 8 y 64»; «entropía y nivel correctos en las 30 combinaciones y las 57 longitudes».

Las pruebas de `tests/storage_and_limits.test.js` (borde de 8 y 7, 64 y 65, atributos) son las que vigilan el tope en los dos sentidos; ese archivo es el que cae siempre.

## 4. Observaciones (no son errores)

- **O-1. El atributo `min` del HTML lo vigila una sola prueba.** Con M3 (`min="7"` en el HTML y `MIN_LENGTH` en 8) cae solo «el deslizante y el campo tienen los topes 8 y 64». Ninguna prueba de comportamiento lo nota, porque `main.js` corrige igual. Es suficiente para que la suite caiga, pero si esa prueba se aflojara, un `min` distinto en el HTML pasaría. No es un defecto. Si Antonella quiere más margen, propongo una prueba de comportamiento: dejar el deslizador en su mínimo (`page.slide("length_slider", "7")` y leer `value`; hipótesis, no comprobada: el navegador lo recorta al `min`) y comprobar que queda en 8. No la escribí: el encargo es de prueba sin cambios en el proyecto, y no hay un criterio aprobado que la pida.
- **O-2. Los valores de tope están repetidos en las pruebas** (`violeta_catalog.test.js` define `MIN_LENGTH = 8` y `MAX_LENGTH = 64`). Es lo que pide la lección del 2026-12-07 («escribe el valor esperado en la prueba, no lo importes»), y por eso las mutaciones caen.
- **O-3. La base ya falla con 2 pruebas (E-010 y E-011).** El lanzador sale con 1 aunque nada del tope falle. El control negativo se midió restando esas dos. Mientras sigan abiertas, el código de salida 1 no distingue «tope roto» de «base», y hay que leer los nombres.

## 5. Lo que comprobé y lo que no

Comprobado (ejecutado): las 8 corridas anteriores; que el original no cambió (`git status` limpio antes de escribir este informe) y que cada copia difiere del original solo en `js/main.js` y/o `index.html` (`diff -rq`); que no quedan procesos de Python abiertos.
No cubierto: el tope máximo 64 (no era parte del encargo); otros navegadores; cambios en la longitud inicial de 16.

## 6. Cómo repetirlo

Copiar `projects/password_generator` y `projects/dev_server.py` a una carpeta temporal (misma estructura), cambiar con `sed` `const MIN_LENGTH = 8;` de `js/main.js` y/o `min="8"` de `index.html`, y ejecutar desde la copia `python tests/run_tests.py`. Todo se hizo con la copia fuera del repositorio; sin descargas ni programas nuevos (Python y Chrome ya instalados).

## 7. Dudas, recomendaciones y lecciones

- **Para el cambio 9 de la arquitectura (1.13):** el control negativo de los topes en el borde, para el mínimo 8, queda comprobado con este informe: 6 mutaciones, 6 detectadas. Falta, si Antonella lo quiere, hacer lo mismo con el máximo 64 (63 y 65); no lo hice porque no estaba en el encargo.
- **Lección propuesta:** cuando un tope está repetido en código y en HTML, el control negativo debe mover cada sitio por separado y todos juntos; así se ve quién vigila cada uno (aquí, el HTML solo lo vigila una prueba).

## 8. Guía leída

Guía 1 a 2006 de 2006 (entera) y lecciones 1 a 87 (entera). Secciones aplicadas: H.1 (principio 4, control negativo), H.4, M.5 (copia fuera del repositorio), J.4.

## 9. Archivos y commits

- Informe: `docs/pruebas/2026-12-19-control-negativo-tope-8.md` (este archivo).
- Pruebas escritas: ninguna. Recetas: ninguna creada ni cambiada. Bots del catálogo: ninguno de riesgo «Destructivo»; las mutaciones se hicieron a mano, sobre copias.
- Temporales: `C:/Users/ServidorTh3Andr3s/AppData/Local/Temp/claude/s/120839910916/scratchpad/mut/` (carpetas `base`, `m1` a `m6`), fuera del repositorio.

— Violeta · Testing y auditoría
