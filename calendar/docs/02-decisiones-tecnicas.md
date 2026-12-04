# Decisiones técnicas — Calendario

Última actualización: 2026-12-04

Registro de decisiones y aprobaciones del titular (guía F.4, plantilla 20.3). Las decisiones D-01 a D-13 vienen del `PLAN.md` original (sección 2, «Decisiones tomadas»), con su redacción. Su fecha es la del commit que introdujo el `PLAN.md` (16e9251, 2026-10-08), porque el `PLAN.md` no fecha cada decisión. El `PLAN.md` no registraba motivo ni consecuencia por separado: donde la redacción original los daba, quedan dentro de la celda de la decisión.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-08 | **Stack:** HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-02 | 2026-10-08 | **Datos:** Solo en `localStorage`, como manda CLAUDE.md 2.9 por defecto: una agenda personal no necesita datos compartidos ni login. Si más adelante se quiere ver la misma agenda en varios equipos, el paso siguiente sería Supabase; la exportación a JSON ya deja los datos listos para migrarlos | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-03 | 2026-10-08 | **Vistas:** Dos pestañas: **Mes** (cuadrícula con el detalle del día elegido) y **Próximos** (lista de los eventos desde hoy). Sin vista de semana: en celular no aporta sobre el mes con el detalle del día | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-04 | 2026-10-08 | **Evento:** Título (obligatorio), fecha (obligatoria), hora de inicio y de fin (opcionales; sin hora es "todo el día"), color (uno de seis) y notas (opcionales) | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-05 | 2026-10-08 | **Repetición:** No, cada semana, cada mes o cada año (para cumpleaños y pagos). Se repite sin fecha de fin. Editar o borrar un evento repetido afecta a todas sus repeticiones; no hay excepciones por fecha | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-06 | 2026-10-08 | **Festivos:** Los festivos de Colombia se calculan con la regla legal (`03-arquitectura.md`, 4.2), no con una lista fija, así sirven para cualquier año. Se muestran como un día marcado con su nombre, no como eventos de la persona | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-07 | 2026-10-08 | **Semana:** Empieza en lunes. Es una constante en el código por si se quiere cambiar a domingo | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-08 | 2026-10-08 | **Fechas:** Cada fecha se maneja como texto `AAAA-MM-DD` en la zona horaria del equipo, nunca como fecha UTC: así un evento del 12 nunca aparece el 11 | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-09 | 2026-10-08 | **Edición:** Un cuadro de diálogo nativo (`<dialog>`) con el formulario del evento: lo abre, atrapa el foco y lo cierra con Escape el propio navegador, sin librerías | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-10 | 2026-10-08 | **Borrar:** Pide confirmación dentro del mismo diálogo ("¿Borrar este evento?" con botón de confirmar). Sin papelera | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-11 | 2026-10-08 | **Respaldo:** **Exportar** descarga `calendario.json` con todos los eventos. **Importar** lee un archivo igual, muestra cuántos eventos trae y, al confirmar, los agrega; si uno ya existe (mismo id) lo reemplaza | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-12 | 2026-10-08 | **Estética:** Propia, limpia y sobria, como las calculadoras, con acento azul. Animación 3D sutil de fondo | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-13 | 2026-10-08 | **Idioma:** Interfaz en español. Nombres de meses y días escritos en el código, sin depender del idioma del navegador | Sin registro en el PLAN.md original como campo aparte | Sin registro en el PLAN.md original como campo aparte | — |
| D-14 | 2026-12-04 | **Migración de la documentación.** El contenido de `PLAN.md` pasa a `CONTEXTO.md`, `docs/01-plan-de-trabajo.md`, `docs/02-decisiones-tecnicas.md` y `docs/03-arquitectura.md`, y `PLAN.md` se borra (git conserva el original). Se migran los 14 proyectos antiguos a la vez. Elección del titular el 2026-12-04: «Opcion 3». Aprobación del plan del encargo el 2026-12-04: «Sí, apruebo» | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y registro de decisiones, obligatorios según `GUIA_PROYECTOS.md` F.4 | Los comentarios de `js/dates.js` y `js/events.js` citan «PLAN.md, sección 4.4»; ese texto está en `03-arquitectura.md`, que conserva los números 4.1 a 4.4 | — |

## Decisiones abiertas

Ninguna registrada en el `PLAN.md` original.
