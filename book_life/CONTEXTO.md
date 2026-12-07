# CONTEXTO — Libro de vida

Última actualización: 2026-12-07

## 1. Qué es

Un libro digital **privado** que cuenta la historia de una pareja, desde el día en que se conocieron hasta hoy, escrito día a día por los dos desde el celular, con título, fechas y una foto opcionales. Se lee como un libro físico con estrellas y 3D, y se revisa cada uno o dos meses. Todo el contenido vive en Supabase y solo se ve tras iniciar sesión; nada va en archivos del repositorio.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: fases 0 a 6 hechas; de la fase 7 (cierre) está hecha la revisión técnica. Después se agregaron el favicon y el pie de copyright y, en la fase 6 del encargo 2 (2026-12-07), las pruebas en `tests/`, el formato de `js/` y los comentarios en inglés (ver el registro de cambios del plan).
- Siguiente paso: lo pendiente del titular (sección 3). Ninguna fase nueva está aprobada.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 6 del encargo 2: documentos aprobados escritos (72fc821, 4d1497e); arquitectura completa (a0245aa); Violeta da los documentos sin contradicciones; documentos completos (fa2d075); informe de cierre presentado al titular |
| Vuelta | 1 |
| «Va» pendiente | Informe de cierre de la fase |
| Último agente lanzado | Thiago |
| Fecha | 2026-12-07 |

## 3. Pendiente del titular

De la fase 6, según el PLAN.md original: «falta ejecutar el SQL y definir los capítulos reales». El SQL está en [docs/03-arquitectura.md](./docs/03-arquitectura.md), secciones `book_chapters` y `book_settings`.

Pruebas que solo se pueden hacer a mano (del cierre de la fase 7):

1. En **dos celulares** distintos (uno con iPhone si es posible): entrar, escribir una página con foto, leerla, cambiar de página con el dedo, abrir Capítulos y crear uno.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/book_life/`, comprobar que carga sin errores, que las tipografías y el 3D aparecen y que entrar funciona. Si algo se ve como antes, recargar con Ctrl y F5.
3. En Supabase, **Authentication → URL Configuration**: poner la dirección de GitHub Pages como Site URL.
4. Descargar el libro una vez y guardar el archivo como primera copia de seguridad.

Lo que las pruebas automáticas no cubren ([docs/03-arquitectura.md](./docs/03-arquitectura.md), 10.14): la base de datos real (disparador de `sort_date`, restricciones, RLS, `book_chapter_list()` y políticas del almacenamiento), la librería real de Supabase y que la sesión dure solo mientras la pestaña está abierta (D-03), el aspecto del 3D, de Lottie y del giro de las hojas, la tipografía Lora, otros navegadores, el celular y el lector de pantalla.

Hallazgo para una fase futura (registro de cambios del plan, 2026-12-07): el aviso «Y 1 problemas más.» de `js/pages.js` no concuerda en singular cuando falta un solo error; se corrige junto con el paso de los textos a `js/texts.js`.

## 4. Decisiones abiertas

Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md), sección «Decisiones abiertas».

## 5. Mapa de documentos

| Documento | Para qué sirve |
|---|---|
| [README.md](./README.md) | Qué es, cómo se ejecuta en local y aviso de la pausa de Supabase |
| `CONTEXTO.md` | Este archivo: estado, pendientes y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, «Queda fuera», fases, cierre, riesgos y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Modelo de datos y SQL de Supabase, formatos JSON, uso de recursos, rendimiento, libro 3D y archivos |
| [docs/pruebas/](./docs/pruebas/) | Informes de prueba, uno por fecha |

## 6. Cómo retomar el trabajo

Se ejecuta con `python ../dev_server.py` desde esta carpeta (ver CLAUDE.md 2.8). Envía cada archivo sin caché, así el navegador nunca muestra una copia vieja, y las pestañas abiertas se recargan solas cuando se reinicia el servidor. En GitHub Pages no se puede controlar la caché: tras publicar, si algo se ve como antes, se recarga con Ctrl y F5.

Antes de trabajar, leer `CLAUDE.md` de la raíz, este archivo y el plan. La URL y la clave `anon` de Supabase están en `js/config.js`; nunca se escribe la clave `service_role` (CLAUDE.md 2.9).

Pruebas (no necesitan conexión ni tocan Supabase): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (tiempo agotado a los 60 s, sin Chrome o un proceso que no terminó). Para ver el detalle: `python ../dev_server.py` y abrir http://localhost:8080/tests/. Formato y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`; `tests/run_tests.py` se comprueba con `python -m py_compile tests/run_tests.py`. Detalle en la sección 10 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- Sin sesión la página no carga ningún dato; todas las pantallas salvo Acceso exigen sesión.
- El libro nunca se descarga completo para leerlo ni para listarlo: se pide en trozos (ver la arquitectura, «Uso de recursos»).
- Tipografía Lora: excepción aprobada solo para este proyecto (D-15).
