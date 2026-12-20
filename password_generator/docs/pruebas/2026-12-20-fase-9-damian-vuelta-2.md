# Informe de Damián — Fase 9, vuelta 2 (E-013)

Fecha: 2026-12-20. Proyecto: `password_generator`. Rama `main`, sin push.

## Errores corregidos
- **E-013: corregido.** Commit `5b71337`. En `tests/styles.test.js`, `find_size_words` compara cada palabra en minúscula (`word.toLowerCase()`) con `SIZE_WORDS`. Lo cubre la prueba «la regla de las palabras de tamaño marca una medida escrita con palabra», que gana cuatro casos: `font-size: LARGE`, `Large`, `border-width: Thick` y `FONT-SIZE: X-Large`.

## Comprobado
- Suite `PASS 138/138` (el total no cambia: los casos son nuevos dentro de una prueba existente). `deno fmt --check` (21 archivos) y `deno lint` (19 archivos) sin diferencias ni advertencias.
- Control negativo, en copia completa fuera del repositorio, con el lanzador. Sin alterar: código 0. Cinco alteraciones, todas código 1:
  - `font-size: LARGE` en `.page_subtitle`: cae «css/styles.css no escribe ninguna medida con palabra fuera de :root» (y pruebas de Violeta de la página real).
  - `font-size: Large` en `.privacy_note`: la misma.
  - `font-size: X-Large` en `.page_title`: la misma.
  - `border: Thick` en `.card`: cae la de medidas con palabra, además de la de colores (que ya la veía).
  - Quitar `.toLowerCase()` de la regla: cae «la regla de las palabras de tamaño marca una medida escrita con palabra».

## No verificado
- Las palabras de color permitidas (`solid`, `none`...) siguen comparándose en minúscula: una en mayúscula se marca. Es más estricto, no un hueco.
- Solo Chrome sin ventana.

## Para la arquitectura
Nada nuevo respecto a la vuelta 1 (1.4, 1.8 y 1.13); en 1.8 puede añadirse la alteración con mayúsculas.

— Damián · Desarrollo
