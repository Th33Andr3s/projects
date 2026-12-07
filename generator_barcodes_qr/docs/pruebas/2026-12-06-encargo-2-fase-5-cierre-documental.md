# Informe de comprobación documental — Cierre de la fase 5 del encargo 2

Proyectos: json_formatter, code_formatter, text_diff, generator_barcodes_qr · Fecha: 2026-12-06
Guárdalo como `docs/pruebas/2026-12-06-encargo-2-fase-5-cierre-documental.md` en los cuatro proyectos. No sobrescribe nada de lo anterior.
Commits revisados: 16a7f68, a235d1f, ef91b5c y 89a1f51. Rama `main`, árbol limpio. No escribí archivos ni hice commits. No volví a correr las suites, como pediste. La última corrida es la de la vuelta 1: 65, 113, 82 y 166 pruebas en verde, y desde entonces no cambió ningún archivo de `js/`, `css/`, `tests/` ni `index.html`.

## 1. Resumen

**Veredicto: no encontré contradicciones.** Los cinco documentos de cada proyecto (`CONTEXTO.md`, `CREDITS.md`, `01-plan-de-trabajo.md`, `02-decisiones-tecnicas.md`, `03-arquitectura.md`) concuerdan entre sí y con el código y `tests/` reales. Lo escrito en ef91b5c coincide con la fila de aprobación del plan. El criterio «documentos sin contradicciones» queda cumplido para los cuatro proyectos.

Comprobaciones: 11 familias, todas PASA. Ninguna FALLA, BLOQUEADA ni NO EJECUTADA. Solo hay 3 observaciones informativas (sección 3).

## 2. Qué comprobé y cómo

| Comprobación | Resultado |
|---|---|
| **La fila de cierre del plan** («el titular aprueba los textos de cierre…») es idéntica en los cuatro `01-plan-de-trabajo.md` (comparación por hash) | PASA |
| **La nota bajo «Falta comprobar al implementar»** existe en las cuatro arquitecturas, con el mismo texto que dice la fila: remite a mis dos informes y deja la desconexión física de la red para el titular. Los dos informes citados existen en `docs/pruebas/` de cada proyecto (`2026-12-06-encargo-2-fase-5.md` y `…-vuelta-1.md`) | PASA |
| **Generador, `CREDITS.md`:** ya no tiene la fila de Thonky. Quedan las filas de Font Awesome, Three.js, ISO/IEC 18004, GS1, WhatsApp y ZXing (Apache 2.0, solo en `tests/qr_reader.js`). La fila de ZXing coincide con lo que aprobó el plan (fila del 2026-12-06 sobre ZXing) | PASA |
| **Generador, arquitectura 9.1 (línea 118):** dice que `CREDITS.md` añade ZXing y que Thonky se quitó por su licencia CC BY-NC 4.0 (decisión del 2026-12-06). Esto coincide con `CREDITS.md` y con la fila 175 del plan (quitar la fila de Thonky) | PASA |
| **Thonky solo como origen del ejemplo `HELLO WORLD`:** lo nombran la arquitectura 4.6 (línea 45) y la cabecera de `tests/qr_encoder.test.js` (línea 5), y nada más fuera del historial del plan. Eso es lo que dice la fila de cierre | PASA |
| **Cifra del lector:** `tests/qr_reader.js` tiene 612 líneas (`wc -l`). La arquitectura lo dice en la nota de la 9.7 (línea 230) y en la consecuencia de la línea 253. Conserva «unas 200» como historial, con la nota de la cifra real al lado, en lugar de reescribirlo | PASA |
| **Lista de `tests/`:** todos los archivos reales de `tests/` aparecen en el árbol de la arquitectura de su proyecto. Ningún archivo del árbol falta en el disco. La frase «Esta es la lista real de `tests/` al cerrar la fase 5…» está en las cuatro. No queda «Esta es la lista aprobada» | PASA |
| **Cifras citadas** frente al código real:<br>- usos de `window` sustituidos: 10 (6+4), 10 (6+4), 8 (6+2) y 8 (6+2), con sus avisos de Deno;<br>- líneas `//` vacías por archivo: 2 en cada archivo salvo `main.js` y, en el generador, en `code_renderer.js` también 2 (8 en total);<br>- tamaño del paquete antes de la fase: 15.195, 33.393, 24.017 y 38.434 bytes | PASA: coinciden con lo que medí en la primera vuelta |
| **Secciones citadas** existen: «sección 3» (json_formatter) y «sección 9» (los otros tres) de `docs/03-arquitectura.md` que cita `CONTEXTO.md`; 3.9, 3.10, 9.10, 9.11 y 9.7; las secciones 4.1 a 4.7 citadas por plan y por los comentarios del código (`architecture 4.1`…`4.5`) | PASA |
| **Sección 6 de `CONTEXTO.md`:** tiene en los cuatro la frase de pruebas (código 0/1/2) y Deno 2.9.8 con su ruta. Esa ruta existe en el equipo. Los comandos de formato y análisis son los de CLAUDE.md 2.17 | PASA |
| **Notas ratificadas:**<br>- json_formatter: línea de brechas actualizada (la sección 3 del `CONTEXTO.md` ya no dice que falten pruebas en `tests/`);<br>- code_formatter: nota del desfase de D-16 (línea 54), cierta frente al código, ya que los comentarios citan «architecture 4.1» a «4.5» y `02-decisiones-tecnicas.md` D-16 sigue como historial sin reescribir | PASA |
| **«Última actualización»:** 2026-12-06 en `CONTEXTO.md`, plan y arquitectura de los cuatro, y en `CREDITS.md` del generador (único `CREDITS.md` que cambió). `02-decisiones-tecnicas.md` y los demás `CREDITS.md` quedan en 2026-12-04 y no se tocaron, así que su fecha es correcta | PASA |
| **Historial no reescrito (F.1.5):** las filas anteriores del plan que hablan de Thonky (171 y 174 en el generador) se conservan. La fila 175 las reemplaza, con motivo y referencia a H-06 | PASA |

## 3. Observaciones (informativas, no son contradicciones)

1. **Bloque «Estado de la cadena».** Los cuatro `CONTEXTO.md` tienen «Va pendiente: Decisión sobre la cita de Thonky en `CREDITS.md` del generador (H-06)». Ya está decidida (Opción 1). Lo actualizas tú al cerrar, como dijiste, y no lo cuento como contradicción.
2. **Pendientes anotados que no son errores:**
   - H-05 (el desplazamiento de «Ir al error» sin prueba) y H-07 (el lanzador da «tiempo agotado» en vez de FAIL y no avisa de un archivo sin registrar) son observaciones para el cierre o una fase futura. Siguen en mis informes y no están escritas en la documentación de los proyectos.
   - H-gen-1 (D-03 dice «2 KB» y el código cuenta 2.048 caracteres) sigue como hallazgo para una fase futura en el plan del generador, como se aprobó.
3. **Historial legítimo que puede parecer contradictorio:** la arquitectura 9.7 del generador conserva «de unas 200 líneas» junto a «tiene 612 líneas» (por el punto 5 de la guía F.1: el historial no se reescribe).

## 4. No cubierto

- No leí otra vez cada frase de los documentos, solo las cifras, rutas, secciones, fechas, listas y textos que el encargo nombró.
- No comprobé documentos de otros proyectos del repositorio ni el `README.md` (que no lleva «Última actualización» y no cambió).
- No comprobé el portal de la raíz ni CLAUDE.md.

## 5. Pruebas recomendadas

Ninguna nueva. Siguen vigentes las de la primera vuelta: celular real, GPU real con el 3D y lector de pantalla.

## 6. Dudas para Antonella

Ninguna.

## 7. Lecciones

- Al quitar un recurso de `CREDITS.md`, busca su nombre en todo el repositorio (`grep -rn`) y deja cada mención con un motivo: aquí quedaron tres menciones legítimas y cuatro en el bloque de estado.
- Una nota con fecha al lado de la cifra vieja («unas 200 líneas / son 612») evita reescribir el historial y mantiene los documentos coherentes.

## 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, leída entera en la primera vuelta de esta fase. En esta comprobación no la releí.
- `docs/06-lecciones.md`: líneas 1 a 67 de 67, leídas en la primera vuelta.
- Secciones aplicadas: F.1 (la documentación es la memoria; el historial no se reescribe), F.2 (documentos desactualizados y «Última actualización»), F.5 (créditos) y C.2 (licencias permitidas).

## 9. Archivos y commits

- No escribí archivos ni hice commits. Revisé los commits 16a7f68, a235d1f, ef91b5c y 89a1f51.
- La limpieza pendiente de la primera vuelta sigue igual: carpetas vacías bajo `C:\tmp\claude\s\`, fuera del repositorio, que el control de seguridad no me dejó borrar.

— Violeta · Testing y auditoría
