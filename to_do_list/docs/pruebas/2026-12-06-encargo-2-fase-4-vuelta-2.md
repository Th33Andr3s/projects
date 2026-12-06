# Informe de pruebas: fase 4 del encargo 2, vuelta 2 (documentos de cierre)

**No lo pude guardar.** El control de escritura bloqueó mi `Write` en `calendar/docs/pruebas/2026-12-06-encargo-2-fase-4-vuelta-2.md`. Es el mismo caso que ya decidió el titular (la sesión se abre en `projects`). No probé otra vía, como pide mi regla. No hice ningún commit. Antonella tiene que guardar este texto, igual en `docs/pruebas/2026-12-06-encargo-2-fase-4-vuelta-2.md` de los cuatro proyectos, y anotar en el commit que lo guardó ella.

Fecha: 2026-12-06. Rama `main`, árbol limpio al empezar y al terminar (HEAD `940e59f`). Revisé el commit `940e59f` contra lo que hay de verdad en `calendar`, `password_generator`, `random_generator` y `to_do_list`. Es una comprobación de documentos: no escribí pruebas nuevas ni toqué código. Desde mi vuelta 1 (`3afc557`) no cambió ningún archivo de `js/` ni de `tests/` (comprobado con `git diff 3afc557 HEAD --stat`).

## 1. Resumen

Hice 15 comprobaciones sobre los cuatro proyectos.

| Ejecutadas | Pasan | Fallan | Bloqueadas | No ejecutadas |
|---|---|---|---|---|
| 15 | 12 | 3 | 0 | 0 |

**Veredicto.** E-004 queda **CORREGIDO**. El criterio «documentos sin contradicciones» se cumple en lo que importa: estado, cómo ejecutar, mapa de documentos, referencias cruzadas y cifras. Quedan **3 desfases de severidad Baja** que no estaban en E-004 y que registro como E-006 a E-008. Según H.5 van a la lista de pulido o a un commit de documentos pequeño. No bloquean el cierre.

| N.º | Qué comprobé (todo ejecutado o contrastado con archivos) | Estado |
|---|---|---|
| C-01 | Los 4 `CONTEXTO.md` dan `python tests/run_tests.py` y los códigos 0, 1 y 2, igual que la tabla de la arquitectura (calendar 9.3, password_generator 1.3, random_generator 3.3, to_do_list 3.3) | PASA |
| C-02 | Los 4 traen la ruta de Deno. El archivo existe y `deno --version` da 2.9.8 | PASA |
| C-03 | `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` salen sin diferencias ni avisos (12/11, 8/7, 10/9 y 10/9 archivos). `py_compile` de `run_tests.py` compila en los 4 | PASA |
| C-04 | Ya no queda ninguna frase vieja («no tiene carpeta `tests/`», «no tiene esa carpeta», pruebas en `tests/` como brecha abierta) | PASA |
| C-05 | El mapa de documentos lista `docs/pruebas/` y la carpeta existe con 2 informes por proyecto | PASA |
| C-06 | Las referencias de sección entre `CONTEXTO.md` y la arquitectura apuntan a secciones que existen | PASA |
| C-07 | Cifras de las arquitecturas contra el repositorio: usos de `globalThis` (6, 7, 8 y 10), líneas `//` vacías en `js/` (4, 2, 2 y 3), `test_runner.js` y `run_tests.py` idénticos byte a byte a los de `financial_calculator` (4 de 4) | PASA |
| C-08 | Árboles de archivos de las arquitecturas contra el repositorio. `js/`, `assets/`, `CREDITS.md` y `docs/pruebas/` coinciden; el árbol de `tests/` no | FALLA (E-006) |
| C-09 | Afirmaciones de plan y `CONTEXTO.md` sobre el código: `Math.random` solo en adornos de animación (en `to_do_list`, también como último recurso del identificador, como dice su plan), sin `console.*`, `innerHTML`, `eval`, `TODO` ni `window` | PASA |
| C-10 | La nota sobre comentarios en inglés está en los 4 planes. H-cal-2 está en el plan de `calendar` | PASA |
| C-11 | La fila del 2026-12-06 («Aprobado») está en el registro de cambios de los 4 planes | PASA |
| C-12 | Las líneas «Última actualización» de los documentos que cambiaron el 2026-12-06 | FALLA (E-007) |
| C-13 | La sección 2 de `CONTEXTO.md` contra su propia tabla «Estado de la cadena» | FALLA (E-008) |
| C-14 | Los identificadores de decisión que citan las arquitecturas existen en `02-decisiones-tecnicas.md` (D-15, D-10, D-15 y D-17) | PASA |
| C-15 | `python tests/run_tests.py` sigue en verde: password_generator 50/50, to_do_list 120/120, random_generator 127/127, calendar 187/187 (484 en total) | PASA |

## 2. Estado de errores anteriores

- **E-004 (documentos desfasados): CORREGIDO.**
  - `CONTEXTO.md` menciona `python tests/run_tests.py` y trae la ruta de Deno y los dos comandos (4 de 4). Comprobé que la ruta existe y que los comandos funcionan (C-01 a C-03, C-15).
  - Las contradicciones «no tiene carpeta `tests/`» (calendar, password_generator) y «pruebas en `tests/` como brecha abierta» (random_generator, to_do_list) ya no están (C-04).
  - `docs/pruebas/` existe y está en el mapa de documentos (C-05).
  - Las listas «Falta comprobar al implementar» ya no cuentan como desfase, por lo que respondiste: se conservan como registro del diseño, igual que en `financial_calculator` y `materials_calculator`. Quedan como observación Informativa (abajo).
- **E-001, E-002 y E-003: siguen CORREGIDOS.** No cambió ningún `js/` ni `tests/`, y la suite oficial da 484/484.
- **E-005 (calendar, la navegación sale del rango 1900 a 2200): PERSISTE.** No lo repetí porque el código es el mismo de la vuelta 1. Ahora está escrito en el plan de `calendar` como H-cal-2, «para una fase futura», así que el desfase documental desapareció; el defecto del producto sigue. Severidad Baja: va a la lista de pulido (H.5).

## 3. Errores

### E-006: los árboles de `tests/` de las arquitecturas no listan los archivos de Violeta (Bajo, documentación)

- **Pasos para reproducir:**
  1. Abre `calendar/docs/03-arquitectura.md`, sección 9.1. El árbol de `calendar/tests/` no tiene `violeta_holidays.test.js`.
  2. Lista `calendar/tests/`: el archivo existe y `tests/index.html` lo carga desde `TEST_FILES`.
  3. Repite en `password_generator` (sección 1.1), `random_generator` (3.1) y `to_do_list` (3.1): cada árbol omite `violeta_extra.test.js`.
- **Esperado:** el árbol coincide con los archivos reales de `tests/`, como ya pasa con los árboles de `js/` y de la raíz.
- **Obtenido:** faltan 4 archivos, uno por proyecto. Ninguna sección 9.4, 1.4 o 3.4 los describe.
- **Frecuencia:** siempre (4 de 4).
- **Causa raíz:** los archivos entraron en la vuelta 1 (commits `47f657f`, `cac9eed`, `53ac068` y `3afc557`), después de escrita la arquitectura. Los documentos de cierre no los recogieron.
- **Estado:** abierto.

### E-007: «Última actualización» sigue en 2026-12-04 en documentos que cambiaron el 2026-12-06 (Bajo, documentación)

- **Pasos para reproducir:**
  1. Abre `CONTEXTO.md` y `docs/01-plan-de-trabajo.md` de cualquiera de los cuatro proyectos.
  2. Lee la línea «Última actualización».
  3. Compárala con la fila «Fecha» del «Estado de la cadena» y con la última fila del registro de cambios del plan, ambas del 2026-12-06.
- **Esperado:** «Última actualización: 2026-12-06» (guía F.2: cada documento vivo lleva la línea con fecha y se mantiene).
- **Obtenido:** 8 documentos (2 por proyecto) dicen 2026-12-04. Además, la nota que se añadió a los planes sobre los comentarios en inglés lleva el rótulo «Nota (2026-12-04)» y se escribió el 2026-12-06.
- **Frecuencia:** siempre (8 de 8).
- **Estado:** abierto.

### E-008: la sección 2 de `CONTEXTO.md` describe un estado anterior a la tabla de la cadena (Bajo, documentación)

- **Pasos para reproducir:**
  1. Abre `CONTEXTO.md` de los cuatro proyectos, sección 2.
  2. Lee «Fase en curso: ninguna» y «Último paso terminado» (la migración del 2026-12-04, o «fase 4 (cierre)» del `PLAN.md` original en `password_generator`).
  3. Lee la tabla «Estado de la cadena» justo debajo: «Paso actual: Fase 4 del encargo 2: documentos de cierre escritos…», con fecha 2026-12-06.
- **Esperado:** una sola descripción del estado. Hoy «fase 4» significa dos cosas (la del plan original y la del encargo 2) y el último paso terminado es posterior a la migración (guía M.2.3: actualizar `CONTEXTO.md` al terminar cada paso).
- **Obtenido:** el texto de arriba y la tabla de abajo dicen cosas distintas. El mismo patrón está en `financial_calculator` desde el cierre de la fase 3, que ya se aprobó así. Por eso lo dejo en Bajo.
- **Frecuencia:** siempre (4 de 4).
- **Estado:** abierto.

### Observación (Informativo): «Falta comprobar al implementar»

Las 4 arquitecturas conservan esa lista (calendar 9.12, password_generator 1.13, random_generator 3.13, to_do_list 3.12). Todo eso se comprobó en esta fase. La acepto como registro del diseño por tu decisión. El encabezado, solo, parece decir que aún falta algo, pero no pido cambio.

## 4. No cubierto

- **Código y comportamiento de las páginas.** Esta vuelta es solo de documentos; el código es el mismo de la vuelta 1.
- **Frases de «cumple» del cierre original de cada plan** (360 px, contraste, teclado, consola). Son registro histórico (guía F.1.5) y no las repetí.
- **`README.md` y `CREDITS.md`.** No cambiaron en el commit revisado. Solo busqué menciones a `PLAN.md` y no hay.
- **Otros navegadores, celular, lector de pantalla y otra zona horaria.** Igual que en las vueltas anteriores.
- **Pruebas automáticas nuevas.** No escribí ninguna: una comprobación de documentos no cabe en el ejecutor de `tests/` sin cambiar su configuración, y eso no me corresponde.

## 5. Pruebas recomendadas

Recomiendo esta prueba: una comprobación automática de documentos que compare el árbol de `tests/` de la arquitectura con los archivos reales y con `TEST_FILES`. Puede tomar media jornada de Damián (estimado, no medido). Sirve para que E-006 no vuelva cada vez que se añada un archivo de pruebas.

## 6. Dudas para Antonella

1. **E-006 a E-008:** ¿los llevas a la lista de pulido o los cierras ahora? Recomiendo un commit corto de documentos, con texto exacto aprobado por el titular: añadir el archivo de Violeta a cada árbol, poner 2026-12-06 en los 8 documentos y alinear la sección 2 de `CONTEXTO.md` con la tabla. No bloquea el cierre.
2. **El patrón de E-008 está también en `financial_calculator` (fase 3).** ¿Lo incluimos en ese commit o lo dejamos, por haberse aprobado así?
3. **Guardado del informe:** el control bloqueó mi escritura en `docs/pruebas/`. Como en las vueltas anteriores, necesito que lo guardes tú en los cuatro proyectos.

## 7. Lecciones

- Los archivos de prueba que añade Violeta en una vuelta quedan fuera de los árboles de la arquitectura si los documentos de cierre se escribieron antes. En el encargo de documentos de cierre, pasa a Damián la lista real de `tests/` en ese momento (`ls tests`), no solo la de la arquitectura.
- Cuando se cambia el contenido de un documento, se cambia también su línea «Última actualización». Se comprueba en 10 segundos con `git diff`.

## 8. Guía leída

`GUIA_PROYECTOS.md`, líneas 1 a 2006 de 2006, entera, en tres lecturas. `docs/06-lecciones.md`, 1 a 63 de 63. Los informes anteriores decían 2007 líneas; es el mismo documento, versión 1.5. Apliqué:

- Secciones 1 (documentos que se contradicen), 2, 9 (F.1, F.2, F.3, F.4), 11 (H.1, H.5, H.7), 13 (J), 14 (K.4) y 16 (M.2).
- Plantilla 20.5.

Reglas de `CLAUDE.md` contrastadas: 1.2, 1.3, 2.5, 2.11 y 2.17. No vi choques entre la guía y las reglas del proyecto.

## 9. Archivos y commits

No escribí ningún archivo en el proyecto y no hice commits (escritura bloqueada, ver arriba). Mis commits anteriores siguen siendo `a90361f`, `85bc2ff`, `b366cdf` y `139a824`. `git status` limpio al terminar.

Lo que sí toqué: al ejecutar `py_compile` sobre `tests/run_tests.py` borré los `.pyc` de `tests/__pycache__/` de los cuatro proyectos. Es una carpeta ignorada por git y se regenera sola. Los lanzadores de pruebas terminaron por sí solos.

— Violeta · Testing y auditoría
