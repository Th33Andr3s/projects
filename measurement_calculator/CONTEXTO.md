# CONTEXTO — Calculadora de medidas (`measurement_calculator`)

Última actualización: 2026-12-21

## 1. Qué es

Una página para convertir un valor entre unidades de medida (longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión), con resultado al instante y copia con un toque. Pensada para el celular. No usa servidor ni cuentas: solo recuerda la última conversión.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago.
- Último paso terminado: fase 4 (cierre), con la revisión técnica hecha. Después se agregaron el favicon y el pie de copyright (2026-10-10). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-11).
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece. Siguen pendientes las pruebas a mano de la sección 3.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Vía | Ligera (encargo de textos legales; decisión del titular del 2026-12-21, «Opción 1») |
| Paso actual | Encargo de textos legales, fase 2 (autorizada por el titular el 2026-12-21; propuesta técnica de Thiago aprobada el 2026-12-22): nueva prueba de Violeta de la vuelta 3 terminada, con E-005 (Bajo) en `pdf_to_md`. El titular autorizó el 2026-12-22 su corrección fuera del tope de tres vueltas: toca la corrección de Damián y después una nueva prueba de Violeta solo de `pdf_to_md` |
| Vuelta | 3, la última, más una corrección de E-005 fuera del tope (autorizada por el titular el 2026-12-22, «Sí, autorizo la corrección de E-005») |
| «Va» pendiente | Ninguno hasta el informe de Violeta |
| Último agente lanzado | Violeta (aw:violeta), nueva prueba de la vuelta 3 de la fase 2 del encargo de textos legales, 2026-12-22; terminado, commits d497468 y 8152ff2, informe en `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-3-prueba.md`. Informe presentado al titular |
| Fecha | 2026-12-22 |

## 3. Pendiente del titular

De la fase 4, según el PLAN.md original («faltan las pruebas en celular y en GitHub Pages»):

1. En uno o dos celulares (uno con iPhone si es posible): convertir en varias magnitudes, tocar **Copiar resultado** y pegar en otra aplicación. Mirar que las listas desplegables se vean bien y que el fondo se vea fluido.
2. En GitHub Pages, tras publicar: comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona.
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
4. Comparar unas cuantas conversiones de uso diario (por ejemplo, una receta en tazas y gramos) y ajustar las densidades si alguna se aleja de tus ingredientes.

## 4. Decisiones abiertas

Sin registro en el PLAN.md original. Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, riesgos, checklist de cierre y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Estructura de archivos, unidades, densidades, cálculo y formato de números |
| [docs/pruebas/](./docs/pruebas/) | Informes de prueba, uno por fecha |

## 6. Cómo retomar el trabajo

Desde la carpeta del proyecto, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 3 de `docs/03-arquitectura.md`.

Historial: el PLAN.md original dice que la fase 2 incluía «una prueba automática de ida y vuelta» y que «5400 conversiones de ida y vuelta devuelven el valor original». Esa prueba no está en el repositorio y su cifra no se puede reproducir.

## 7. Notas técnicas que no son obvias

- La temperatura no usa factor: sus unidades llevan dos funciones, a Kelvin y desde Kelvin.
- El formato de números usa siempre `toLocaleString("es")`, sin depender del idioma del navegador; los números de 4 cifras no llevan separador de miles.
- Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa la calculadora.
