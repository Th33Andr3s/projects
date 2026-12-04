# CONTEXTO — Libro de vida

Última actualización: 2026-12-04

## 1. Qué es

Un libro digital **privado** que cuenta la historia de una pareja, desde el día en que se conocieron hasta hoy, escrito día a día por los dos desde el celular, con título, fechas y una foto opcionales. Se lee como un libro físico con estrellas y 3D, y se revisa cada uno o dos meses. Todo el contenido vive en Supabase y solo se ve tras iniciar sesión; nada va en archivos del repositorio.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: fases 0 a 6 hechas; de la fase 7 (cierre) está hecha la revisión técnica. Después se agregaron el favicon y el pie de copyright (ver el registro de cambios del plan).
- Siguiente paso: lo pendiente del titular (sección 3). Ninguna fase nueva está aprobada.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Ninguna fase en curso |
| Vuelta | — |
| «Va» pendiente | Ninguno |
| Último agente lanzado | Sin registro en el PLAN.md original |
| Fecha | 2026-12-04: documentación migrada desde `PLAN.md` (D-16) |

## 3. Pendiente del titular

De la fase 6, según el PLAN.md original: «falta ejecutar el SQL y definir los capítulos reales». El SQL está en [docs/03-arquitectura.md](./docs/03-arquitectura.md), secciones `book_chapters` y `book_settings`.

Pruebas que solo se pueden hacer a mano (del cierre de la fase 7):

1. En **dos celulares** distintos (uno con iPhone si es posible): entrar, escribir una página con foto, leerla, cambiar de página con el dedo, abrir Capítulos y crear uno.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/book_life/`, comprobar que carga sin errores, que las tipografías y el 3D aparecen y que entrar funciona. Si algo se ve como antes, recargar con Ctrl y F5.
3. En Supabase, **Authentication → URL Configuration**: poner la dirección de GitHub Pages como Site URL.
4. Descargar el libro una vez y guardar el archivo como primera copia de seguridad.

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

## 6. Cómo retomar el trabajo

Se ejecuta con `python ../dev_server.py` desde esta carpeta (ver CLAUDE.md 2.8). Envía cada archivo sin caché, así el navegador nunca muestra una copia vieja, y las pestañas abiertas se recargan solas cuando se reinicia el servidor. En GitHub Pages no se puede controlar la caché: tras publicar, si algo se ve como antes, se recarga con Ctrl y F5.

Antes de trabajar, leer `CLAUDE.md` de la raíz, este archivo y el plan. La URL y la clave `anon` de Supabase están en `js/config.js`; nunca se escribe la clave `service_role` (CLAUDE.md 2.9).

## 7. Notas técnicas que no son obvias

- Sin sesión la página no carga ningún dato; todas las pantallas salvo Acceso exigen sesión.
- El libro nunca se descarga completo para leerlo ni para listarlo: se pide en trozos (ver la arquitectura, «Uso de recursos»).
- Los mensajes de `js/chapters.js` y `js/cover.js` que aparecen cuando falta el SQL, y un comentario de `js/pages.js`, todavía remiten al `PLAN.md`. Ese contenido está ahora en [docs/03-arquitectura.md](./docs/03-arquitectura.md).
- Tipografía Lora: excepción aprobada solo para este proyecto (D-15).
