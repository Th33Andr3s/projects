# Informe de pruebas: fase 4 del encargo 2, vuelta 1

Guárdalo como `<proyecto>/docs/pruebas/2026-12-04-encargo-2-fase-4-vuelta-1.md`. Rama `main`, árbol limpio. Los commits de Damián son 47f657f, cac9eed, 53ac068 y 3afc557. Cada uno añade una sola línea a `tests/index.html`: `./violeta_extra.test.js`, o `./violeta_holidays.test.js` en calendar. No tocan nada más.

## 1. Resumen
Ejecuté el lanzador oficial, `python tests/run_tests.py`, en los cuatro proyectos. Los cuatro salen con 0 y sin fallos.

| Proyecto | Ejecutadas | Pasan | Fallan | Bloqueadas | No ejecutadas |
|---|---|---|---|---|---|
| password_generator | 50 | 50 | 0 | 0 | 0 |
| to_do_list | 120 | 120 | 0 | 0 | 0 |
| random_generator | 127 | 127 | 0 | 0 | 0 |
| calendar | 187 | 187 | 0 | 0 | 0 |
| **Total** | **484** | **484** | **0** | **0** | **0** |

Los totales coinciden con lo que informa Damián. Con Deno 2.9.8, `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` salen sin diferencias ni avisos en los cuatro.

## 2. Estado de errores anteriores
- **E-001 (random_generator, `main.js` podía usar `Math.random` sin que cayera ninguna prueba): CORREGIDO.** Con la suite oficial, la mutación da exit 1.
- **E-002 (password_generator, `Math.round` cambiado por `Math.floor`): CORREGIDO.** La mutación da exit 1 con la suite oficial.
- **E-003 (calendar, fórmula de la Pascua con 113 en vez de 114): CORREGIDO.** La mutación da exit 1 con la suite oficial.
- **E-004 (documentos desfasados): PERSISTE.** No es de Damián: el coordinador lo cierra al poner al día los documentos de cierre. No lo he vuelto a revisar.
- **E-005 (calendar, la navegación deja salir del rango 1900 a 2200): PERSISTE.** El coordinador lo declara fuera de alcance y lo anota para una fase futura.

## 3. Errores nuevos
Ninguno. No hay regresiones.

## 4. No cubierto
Igual que en el informe anterior: otros navegadores, celular, lector de pantalla, contraste, foco, consola y el mediodía de `to_date`. Esta vuelta no repetí las fechas movidas ni las zonas horarias porque el cambio solo registra archivos ya probados en copia.

## 5. Pruebas recomendadas
Las mismas del informe anterior.

## 6. Dudas para Antonella
Ninguna.

## 7. Lecciones
Ninguna nueva.

## 8. Guía leída
Los mismos 1 a 2007 de 2007 del informe anterior. No volví a leerla entera en esta vuelta.

## 9. Archivos y commits
No escribí nada nuevo en esta vuelta. Mis commits anteriores siguen siendo `a90361f`, `85bc2ff`, `b366cdf` y `139a824`.

— Violeta · Testing y auditoría
