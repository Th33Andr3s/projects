# Fase 10 de `password_generator`: avance del informe de Violeta (2026-12-21)

Este es un avance guardado antes de una corrida larga (control negativo de la suite, unos 12 minutos). Si el informe completo no lo reemplaza, la corrida se cortó.

Hasta aquí, comprobado el 2026-12-21 en Chrome 159, Python 3.14.7 y Deno 2.9.8:

- Suite de Damián: `PASS 160/160`, código 0. `deno fmt` y `deno lint`: sin diferencias ni advertencias. Los cinco archivos de Python compilan.
- Lanzador de la consola sin WebGL con la página actual: código 0, dos corridas, 9 peticiones, `[False, False]` en `webgl2` y `webgl`.
- Control negativo del lanzador, 24 casos propios en copias fuera del repositorio: los 24 dan lo esperado (detalle en el informe completo).
- Mis pruebas nuevas: `tests/violeta_phase10.test.js` (7 pruebas, registradas en `TEST_FILES`) y `tests/violeta_phase10_mutations.py`. Suite con ellas: `PASS 167/167`, código 0.
- Pendiente cuando se escribió este avance: control negativo de la suite (35 casos) y el informe completo.

— Violeta · Testing y auditoría

**Actualización:** el informe completo es `2026-12-21-fase-10-violeta-2.md`.
