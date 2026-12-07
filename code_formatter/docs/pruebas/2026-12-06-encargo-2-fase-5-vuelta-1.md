# Informe de pruebas — Vuelta 1 de la fase 5 del encargo 2

Proyectos: json_formatter, code_formatter, text_diff, generator_barcodes_qr · Fecha: 2026-12-06
Guárdalo como `docs/pruebas/2026-12-06-encargo-2-fase-5-vuelta-1.md` en los cuatro proyectos (no pisa el informe anterior, que es `2026-12-06-encargo-2-fase-5.md`).
Rama `main`, árbol limpio al empezar y al terminar. Escribí cero archivos en el repositorio; las alteraciones las hice en copias de mi carpeta temporal.

## 1. Resumen

**Veredicto: H-01, H-02 y H-03 quedan CORREGIDOS.** Cada alteración que antes pasaba sin que cayera ninguna prueba ahora hace caer exactamente la prueba nueva. Las cuatro suites siguen en verde y nada más cambió. No encontré errores nuevos ni regresiones.

**Suites oficiales** (`python tests/run_tests.py`, en el repositorio):

| Proyecto | Antes | Ahora | Resultado |
|---|---|---|---|
| json_formatter | 63 | 65 | `PASS 65/65`, código 0 |
| code_formatter | 111 | 113 | `PASS 113/113`, código 0 |
| text_diff | 82 | 82 | `PASS 82/82`, código 0 |
| generator_barcodes_qr | 166 | 166 | `PASS 166/166`, código 0 |
| **Total** | 422 | **426** | 426 pasan, 0 fallan |

- El aumento es de 4 pruebas: 2 en json_formatter y 2 en code_formatter, las que añadió Damián.
- Las copias sin cambios de los cuatro proyectos dieron el mismo conteo.
- `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` dan código 0 en los 4 proyectos.
- Mis comprobaciones propias de esta vuelta (alteraciones en copias): 9 ejecutadas, 9 caen como se esperaba. Detalle en la sección 2.
- Pruebas bloqueadas: 0. No ejecutadas: 0.

## 2. Estado de errores anteriores

| ID | Estado | Comprobación |
|---|---|---|
| **H-01** (json_formatter, orden de claves con escape) | **CORREGIDO** | Alterar `decode_key` para que devuelva `raw_key` hace caer 1 prueba: «al ordenar se decodifica la clave: \u007a va como z, después de b» (`FAIL 1/65`). Antes pasaba 63/63. |
| **H-02** (code_formatter, funciones SQL) | **CORREGIDO** | Quitar MIN, SUM, AVG o MAX de `SQL_FUNCTIONS` hace caer 1 prueba cada vez: «sql: las cinco funciones (MIN, MAX, SUM, AVG y COUNT) pasan a mayúscula con paréntesis». Quitar COUNT hace caer 2 (esa y la de COUNT). Antes MIN pasaba 111/111. |
| **H-03** (code_formatter, línea en blanco antes de la arroba tras una llave) | **CORREGIDO** | Quitar `if (last === "close") lines.push("")` hace caer 1 prueba: «css: una arroba sin bloque que sigue a una llave de cierre lleva una línea en blanco antes» (`FAIL 1/113`). Antes pasaba 111/111. |
| H-04 | Se mantiene como lo clasificaste (arquitectura aprobada; las tablas de QR son correctas). | Sin cambios. |
| H-05 | Se mantiene como observación para el cierre. | No lo volví a tocar. |
| H-06 | Pendiente de decisión del titular. | Sin cambios en `CREDITS.md`. |
| H-07 | Observaciones para el cierre y una fase futura. | Sin cambios. |

**Sobre el comentario de Damián de que mi dato de H-01 no distinguía la alteración en el navegador.**
- En Deno mi dato `{"b":1,"\u007a":2,"a":3}` sí daba un orden distinto con la alteración.
- La prueba nueva usa `{"\u007a":1,"b":2,"a":3}`, que da `{"a":3,"b":2,"\u007a":1}` solo si la clave se decodifica. Comprobé en el Chrome que usa el lanzador que la alteración cae. Para esta alteración, el dato nuevo funciona.

Alteraciones de control del orden de claves, también en Chrome:
- Sustituir `localeCompare("es")` por una comparación de punto de código: cae 1 prueba, la de la ñ.
- Ignorar `sort_keys`: caen 8 pruebas.

## 3. Errores

No reproduje ningún error nuevo en esta vuelta.

## 4. No cubierto

- No volví a ejecutar las 165 alteraciones de la primera vuelta. Solo las cinco relacionadas con H-01 a H-03, más las variantes de COUNT, SUM, AVG y MAX y las dos de orden de claves, que son las que podían haber cambiado.
- No cambió nada de `js/`, `css/` ni `index.html` entre 3142ce5 y HEAD: `git diff --stat` de esas rutas sale vacío. Por eso no repetí las comparaciones de paquete minificado ni de comentarios.
- Lo no cubierto en la primera vuelta sigue igual: celular real, lector de pantalla, 3D con GPU real y evento `resize`, y zona horaria.

## 5. Pruebas recomendadas

No hay pruebas nuevas que recomendar. Siguen vigentes las de la primera vuelta (celular real, GPU real y lector de pantalla).

## 6. Dudas para Antonella

Ninguna nueva. H-06 sigue pendiente del titular.

## 7. Lecciones

- Un dato de prueba para una regla de ordenación puede distinguir la alteración en Deno y no en Chrome, porque `localeCompare` depende del motor. La corrección acertó al buscar un dato más robusto, con una letra que cambia de lugar al decodificarse. Confirma siempre la alteración en el navegador que usa el lanzador, no solo en Deno.
- Para cerrar un hueco de prueba, comprueba también las variantes de la alteración (cada elemento de una lista, no solo uno), como hice con las cinco funciones de SQL.

## 8. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2006 de 2006, leída entera en la primera vuelta de esta fase. En esta vuelta no la releí.
- `docs/06-lecciones.md`: líneas 1 a 67 de 67, leídas en la primera vuelta.
- Secciones aplicadas: H.1 (las pruebas deben poder fallar; las pruebas no se aflojan), H.5 (severidades) y J.2 (solo `add` y `commit`; no escribí nada).

## 9. Archivos y commits

- Probé los commits 7e4fe2c (json_formatter), da77206 (code_formatter), 4adbf45 y 558158a (estado de la cadena). Los archivos de prueba cambiados son `json_formatter/tests/json_tools.test.js` y `code_formatter/tests/formatters.test.js`.
- Verifiqué con `git diff --stat 3435190 HEAD` que, además de esas dos pruebas y los cuatro `CONTEXTO.md`, nada cambió.
- No escribí archivos ni hice commits. Borré mi copia temporal y no quedaron procesos míos en marcha.
- Resto de la limpieza pendiente de la primera vuelta: carpetas vacías bajo `C:\tmp\claude\s\`, que no pude borrar por el control de seguridad. En esta vuelta usé una carpeta dentro de mi temporal.

— Violeta · Testing y auditoría
