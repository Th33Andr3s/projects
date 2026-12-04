# Arquitectura — Lista de tareas (`to_do_list`)

Última actualización: 2026-12-04

Viene de las secciones «Cómo funciona por dentro» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-16). El stack y el modelo de una tarea están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-01 a D-03).

## 1. Cómo funciona por dentro

Toda la lógica que no toca la pantalla vive en `js/task_tools.js` como funciones puras, para probarla con valores conocidos. Las que dependen de "hoy" lo reciben como parámetro.

### 1.1 Fechas
- `today_key(date)`: `"AAAA-MM-DD"` de una fecha local. `add_days(key, days)`: suma días a una clave. `end_of_week(key)`: la clave del domingo de esa semana (la semana empieza en lunes, como en Colombia).
- `format_due_date(key, today_key)`: "hoy", "mañana", "ayer" o "mié 15 oct" (con ", 2027" si el año no es el de hoy). Los nombres de días y meses son listas propias.
- `group_of(task, today_key)`: `"overdue"` (fecha anterior a hoy), `"today"`, `"tomorrow"`, `"this_week"` (hasta el domingo de esta semana, sin incluir hoy ni mañana), `"later"` o `"no_date"`. Una tarea hecha no tiene grupo de fecha: va a `"done"`.

### 1.2 Orden y grupos
- `sort_tasks(tasks)`: prioridad (alta, normal, baja), luego fecha (sin fecha al final), luego `created_at`. Devuelve una lista nueva.
- `group_tasks(tasks, today_key)`: `{ overdue: [...], today: [...], tomorrow: [...], this_week: [...], later: [...], no_date: [...], done: [...] }`, cada grupo ya ordenado; `done` va por `done_at` descendente.
- `summarize(tasks, today_key)`: `{ pending, overdue, done }`.

### 1.3 Búsqueda
- `normalize_text(text)`: minúsculas y sin tildes ni diéresis (`"Canción"` → `"cancion"`), con `normalize("NFD")` y quitando las marcas.
- `matches(task, query)`: la consulta normalizada está en el título o la nota normalizados. Consulta vacía: todas coinciden.

### 1.4 Tareas
- `create_task(fields, now, id)`: recorta y valida; título obligatorio (1 a 200 caracteres), nota hasta 2.000, fecha `"AAAA-MM-DD"` válida o `null`, prioridad de las tres o `"normal"`. Devuelve `{ task }` o `{ error }`.
- `update_task(task, fields, now)`: lo mismo sobre una existente; marcar hecha pone `done_at`, desmarcar lo quita.
- `sanitize_task(value, now)`: recibe cualquier cosa (de `localStorage` o de un archivo) y devuelve una tarea válida o `null`: id de texto, título válido, nota recortada a su máximo, fecha válida o `null`, prioridad válida o `"normal"`, `done` booleano, `created_at` ISO o la hora actual (`now`), y `done_at` ISO si está hecha (si falta, la fecha de creación). Una lista guardada con tareas dañadas pierde solo las dañadas.

### 1.5 Respaldo
- `export_backup(tasks)`: el JSON `{ app: "to_do_list", version: 1, exported_at, tasks }` con sangría de 2 espacios.
- `parse_backup(text, now)`: `{ tasks }` o `{ error }` con el motivo ("no es un archivo JSON", "no es un respaldo de la lista de tareas", "es de otra versión", "no trae ninguna tarea válida"). Las tareas pasan por `sanitize_task`.
- `merge_tasks(current, imported)`: las importadas reemplazan a las que tienen el mismo id y se agregan las demás; devuelve `{ tasks, added, replaced }`.

Los valores de comprobación de estas funciones están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5.

## 2. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
to_do_list/
├── index.html             # Única página
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado actual y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md # Este documento
├── css/
│   └── styles.css         # Todos los estilos
├── js/
│   ├── main.js            # Pantalla: agregar, lista por grupos, edición, búsqueda, deshacer, respaldo, guardado
│   ├── task_tools.js      # Fechas, grupos, orden, búsqueda, validación, limpieza y respaldo. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `task_tools.js` es la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.

Nota de la migración: en el árbol original, el lugar de `CONTEXTO.md` y `docs/` lo ocupaba `PLAN.md`. Hoy el proyecto no tiene `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04); quedan fuera de esta migración. `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).
