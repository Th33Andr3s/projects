# Informe de pruebas, fase 9, vuelta 2 (E-013)

Proyecto: `password_generator`. Fecha: 2026-12-20. Pruebas de Violeta sobre `5b71337` y `9c09890` de Damián. Informe anterior mío: `2026-12-20-fase-9-violeta-vuelta-1.md`. Chrome 159 de escritorio, sin ventana. No cambié código del producto ni pruebas: solo este informe.

## 1. Resumen

| Concepto | Resultado |
|---|---|
| Suite oficial (`python tests/run_tests.py`) | **138 ejecutadas, 138 `PASA`, 0 `FALLA`, 0 `BLOQUEADA`, 0 `NO EJECUTADA`**, código 0 |
| `deno fmt --no-config --check` y `deno lint --no-config` (`js`, `tests`) | Sin diferencias ni advertencias (21 y 19 archivos) |
| Control negativo | **11 alteraciones** válidas en copias: 10 hicieron caer la suite (la copia sin alterar dio `PASS 138/138`); 1 (K02) no se pudo aplicar, ver sección 3 |
| Errores anteriores | E-013 **CORREGIDO** |
| Errores nuevos | 0 |
| Regresiones | 0 |

## 2. Estado de errores anteriores

| ID | Estado | Cómo lo comprobé |
|---|---|---|
| E-013 (`font-size: LARGE` no caía) | **CORREGIDO** | Mi alteración de la vuelta 1 da ahora `FAIL 1/138`, con la prueba «css/styles.css no escribe ninguna medida con palabra fuera de :root». Antes daba `PASS 138/138` |
| E-012, O-1 | Siguen **CORREGIDOS** | `text-shadow … red`, `font-size: large` y `style='…'` en `index.html` siguen dando código 1 |

## 3. Qué comprobé

Copias fuera del repositorio, una alteración cada vez, con el lanzador y la suite entera.

| Alteración | Resultado | Prueba que cayó |
|---|---|---|
| `font-size: LARGE` (la de E-013) | Cae | medidas con palabra en el CSS |
| `border-bottom: Thick …` | Cae | medidas con palabra y palabras de color |
| `border-bottom-width: Medium` (nueva) | Cae | medidas con palabra y palabras de color |
| `font-size: SMALLER !important` (nueva) | Cae | medidas con palabra (y 3 mías de la página real) |
| Quitar `.toLowerCase()` de la regla | Cae | «la regla de las palabras de tamaño marca una medida escrita con palabra» (la lista de casos nuevos de Damián) |
| `font-size: large` y `text-shadow … red` (E-012) | Caen | medidas con palabra; palabras de color |
| `style='…'` en `index.html` (O-1) | Cae | `index.html` sin style (y mías) |
| Acento `#2dd4c0` y comentario viejo de `show_copy_result` | Caen | mis pruebas de valores y la del comentario |

K02 (`font-size: XX-SMALL`) no se aplicó: el texto a cambiar aparecía dos veces en el CSS y mi programa se detuvo antes de ejecutar. No la repetí; la cubren `LARGE`, `Medium` y `SMALLER`, que son la misma regla.

### Regresión de los seis criterios

`git diff 5239fd7 HEAD` solo cambia `tests/styles.test.js` (9 líneas) y documentos: ningún cambio en `css/`, `js/`, `index.html` ni `assets/` (leído en `git diff --stat`). Por eso no repetí capturas, estilos calculados, partículas ni consola: lo medido en mi primer informe sigue valiendo.

## 4. Errores

Ninguno nuevo.

Observación: la comparación de palabras de color permitidas (`solid`, `none`…) sigue en minúscula, así que una en mayúscula se marca. Es más estricto, no un hueco (lo dice Damián y lo comprobé: `RED` y `Red` caen).

## 5. Bots del catálogo

Usados, sin receta: `BotDeEjecuciónDePruebas`, `BotDeAnálisisEstático`, `BotDePruebaDeRegresión`. Sin recetas nuevas ni cambiadas. Descartados los de navegador y capturas: el producto no cambió.

## 6. No cubierto

Capturas, estilos calculados y consola (producto sin cambios); estilos que escribe el JavaScript; otros navegadores y celulares.

## 7. Pruebas recomendadas

Las dos de mis informes anteriores están decididas por el titular (la 1 como punto 16 de las pruebas a mano; la 2, no hacerla y dejarla escrita en el cierre). Ninguna nueva.

## 8. Dudas para Antonella

Ninguna que bloquee el cierre. Siguen pendientes las frases de la arquitectura (las de mis informes y las de Damián; en 1.8 puede añadirse la alteración con mayúsculas).

## 9. Lecciones

- Un programa de alteraciones debe fallar en voz alta si el texto a cambiar no es único; el mío lo hizo, pero me costó una alteración. Elige un trozo con el selector delante.

## 10. Guía leída y archivos

`GUIA_PROYECTOS.md` 1 a 2006 y `docs/06-lecciones.md` 1 a 150, en la primera entrega de la sesión; no las releí. Choques con las reglas del proyecto: ninguno. Escribí solo este informe. Procesos: el programa de alteraciones cerró su lanzador y su Chrome en cada copia; no queda ninguno mío.

— Violeta · Testing y auditoría
