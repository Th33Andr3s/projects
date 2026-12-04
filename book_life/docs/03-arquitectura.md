# Arquitectura — Libro de vida

Última actualización: 2026-12-04

Migrado desde `PLAN.md` el 2026-12-04 (D-16). Se conserva la numeración de secciones del PLAN.md original (4, 5.1, 5.2, 7 y 9), porque el código y el plan la citan. Las secciones de pantallas, revisión y fotos están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

## 4. Modelo de datos en Supabase

Todas las tablas con RLS activo. Nombres en snake_case.

### `profiles`
Relaciona cada cuenta con un nombre para mostrar. Sin cambios.

### `book_entries`
Cada fila es una página del libro.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | uuid | Clave primaria |
| `entry_date` | date | Fecha de la historia, o inicio de un periodo. Opcional |
| `entry_date_end` | date | Fin del periodo. Opcional. Requiere `entry_date` y debe ser posterior |
| `title` | text | Título opcional |
| `content` | text | Texto de la página |
| `order_index` | integer | Desempate entre páginas con la misma fecha, asignado en orden de llegada |
| `sort_date` | date | Fecha de orden: `entry_date` o, si no tiene, el día en que se guardó (hora de Bogotá). La calcula un disparador de la base cada vez que se guarda o cambia la fecha |
| `author_id` | uuid | Quién la escribió. La base lo completa con la sesión |
| `image_path` | text | Ruta de la foto en el almacenamiento, o nulo si no tiene |
| `created_at` | timestamptz | Momento en que se creó |

### Índice y orden
Hay un índice sobre `(sort_date, created_at, order_index)`. Con él la base ordena y entrega cualquier trozo del libro sin leer toda la tabla. Todas las consultas usan ese orden: por fecha, luego por momento de guardado y luego por `order_index`.

### `book_chapters`
Cada fila es un capítulo.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | uuid | Clave primaria |
| `title` | text | Nombre del capítulo, de 1 a 100 letras |
| `start_date` | date | Fecha en que empieza. Única: no hay dos capítulos que empiecen el mismo día |
| `created_at` | timestamptz | Momento en que se creó |

Una página pertenece al capítulo con la fecha de inicio más reciente que no pase de su `sort_date`. Las páginas anteriores al primer capítulo no tienen capítulo. RLS: cualquier usuario con sesión puede leer, crear, editar y borrar.

La función `book_chapter_list()` devuelve cada capítulo con `first_offset` (cuántas páginas hay antes de él, es decir, la posición de su primera página en el libro) y `entry_count` (cuántas páginas tiene). La usan la lectura, para saber dónde poner cada hoja de capítulo con una sola consulta y sin descargar el libro, y la pantalla Capítulos. Se ejecuta con los permisos de quien la llama, así que respeta RLS.

#### SQL para crearla (se ejecuta una vez en el editor SQL de Supabase)

```sql
create table public.book_chapters (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  start_date date not null unique,
  created_at timestamptz not null default now()
);

alter table public.book_chapters enable row level security;

create policy "chapters_select" on public.book_chapters for select to authenticated using (true);
create policy "chapters_insert" on public.book_chapters for insert to authenticated with check (true);
create policy "chapters_update" on public.book_chapters for update to authenticated using (true) with check (true);
create policy "chapters_delete" on public.book_chapters for delete to authenticated using (true);

grant select, insert, update, delete on public.book_chapters to authenticated;

create or replace function public.book_chapter_list()
returns table (id uuid, title text, start_date date, first_offset bigint, entry_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with ordered as (
    select c.id, c.title, c.start_date,
           lead(c.start_date) over (order by c.start_date) as next_start
    from public.book_chapters c
  )
  select o.id, o.title, o.start_date,
         (select count(*) from public.book_entries e where e.sort_date < o.start_date) as first_offset,
         (select count(*) from public.book_entries e
           where e.sort_date >= o.start_date and (o.next_start is null or e.sort_date < o.next_start)) as entry_count
  from ordered o
  order by o.start_date;
$$;

revoke execute on function public.book_chapter_list() from public, anon;
grant execute on function public.book_chapter_list() to authenticated;

-- Sin sesión no hay acceso ni a la tabla (igual que book_entries). Con RLS ya devolvía una lista vacía.
revoke all on public.book_chapters from anon;
```

### `book_settings`
Una sola fila con lo que lleva la portada.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | smallint | Siempre 1: solo puede existir una fila |
| `cover_names` | text | Nombres que salen en la portada, hasta 120 letras. Opcional |
| `cover_photo_path` | text | Ruta de la foto de la portada en el almacenamiento (`cover/cover-{marca_de_tiempo}.jpg`). Opcional |
| `updated_at` | timestamptz | Último cambio |

RLS: cualquier usuario con sesión puede leer, crear y editar. Nadie puede borrar la fila. Sin sesión no hay acceso.

#### SQL para crearla (se ejecuta una vez en el editor SQL de Supabase)

```sql
create table public.book_settings (
  id smallint primary key default 1 check (id = 1),
  cover_names text check (cover_names is null or char_length(cover_names) <= 120),
  cover_photo_path text,
  updated_at timestamptz not null default now()
);

alter table public.book_settings enable row level security;

create policy "settings_select" on public.book_settings for select to authenticated using (true);
create policy "settings_insert" on public.book_settings for insert to authenticated with check (true);
create policy "settings_update" on public.book_settings for update to authenticated using (true) with check (true);

revoke all on public.book_settings from anon;
grant select, insert, update on public.book_settings to authenticated;

insert into public.book_settings (id) values (1) on conflict (id) do nothing;
```

### Almacenamiento: contenedor `book_images`
- **Privado.** Ninguna foto tiene dirección pública.
- Solo acepta `image/jpeg` y hasta 2 MB por archivo.
- Políticas: solo usuarios con sesión pueden ver, subir, reemplazar y borrar.
- Ruta de cada foto: `pages/{id_de_la_pagina}-{marca_de_tiempo}.jpg`; la de la portada, `cover/cover-{marca_de_tiempo}.jpg`. Cada cambio de foto usa un nombre nuevo, así un enlace antiguo nunca muestra una foto vieja.

### Reglas RLS de `book_entries`
- **Lectura, inserción, edición y borrado:** cualquier usuario con sesión.
- **Sin sesión:** ninguna operación.

### Tabla de borradores
Ya no se usa. En la migración, los borradores pendientes se copiaron al libro como páginas y la tabla se renombró a `drafts_archive` para poder borrarla cuando se confirme que nada falta.

## 5. Revisión periódica del texto: formatos

El proceso de revisión está en el plan (sección 3.8).

### 5.1 Formatos JSON de intercambio

#### Descarga del libro (`book_life_export`, versión 3)

```json
{
  "format": "book_life_export",
  "version": 3,
  "exported_at": "2026-10-03T15:20:00.000Z",
  "profiles": [{ "id": "…", "display_name": "Nombre" }],
  "cover": { "names": "Nombres de la portada", "photo_path": "cover/cover-1791084419528.jpg" },
  "chapters": [{ "id": "…", "title": "Cómo nos conocimos", "start_date": "2025-03-01" }],
  "entries": [
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "entry_date": "2025-03-12",
      "entry_date_end": null,
      "title": "El día que nos conocimos",
      "content": "Texto de la página.",
      "author_name": "Nombre",
      "image_path": null,
      "order_index": 1,
      "created_at": "2025-03-12T10:00:00Z"
    }
  ]
}
```

Los capítulos van como respaldo y como pista para quien revise el libro: si no se pueden leer, la lista sale vacía. La copia de seguridad que se descarga antes de aplicar correcciones no los incluye. Las fotos no van dentro del archivo: solo su ruta. Las fotos quedan en el almacenamiento de Supabase.

#### Correcciones (`book_life_corrections`, versión 1)

```json
{
  "format": "book_life_corrections",
  "version": 1,
  "entries": [
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "content": "Texto corregido de la página, con tildes y puntuación."
    }
  ]
}
```

| Campo | Obligatorio | Regla |
|---|---|---|
| `id` | Sí | El id de una página que exista, tomado del archivo descargado |
| `content` | No | Texto nuevo, no vacío, hasta 50 000 caracteres |
| `title` | No | Título nuevo, hasta 200 caracteres. `null` o vacío lo quita |
| `entry_date` | No | Fecha real `AAAA-MM-DD`. `null` la quita |
| `entry_date_end` | No | Fin de un periodo. Requiere fecha de inicio y debe ser posterior |

Reglas:
- **Solo cambia lo que viene.** Un campo ausente no se toca.
- **Todo o nada al validar.** Si una corrección tiene un error, no se aplica ninguna y se listan los problemas con su número.
- **Solo cuenta lo que de verdad cambia.** Una corrección idéntica al texto actual se omite.
- **Vista previa y copia de seguridad obligatorias** antes de aplicar. La copia contiene las páginas que van a cambiar, tal como están antes del cambio.
- Si una corrección falla al aplicarla, se puede repetir el mismo archivo: lo ya aplicado se omite.
- Límites: hasta 500 correcciones y 2 MB.
- Las fotos no se modifican con correcciones.

### 5.2 Orden de lectura
El libro se lee ordenado por `sort_date`: la fecha de la página o, si no tiene fecha, el día en que se guardó. Un periodo se ubica por su fecha de inicio. Entre páginas con la misma fecha manda el momento en que se guardaron y, si coincide, `order_index`. Una página sin fecha queda, por tanto, en el lugar del día en que se escribió.

## 7. Diseño visual: uso de recursos, rendimiento y libro 3D

Lo que se ve (animaciones hechas y cómo se abre el libro) está en el plan (sección 3.10).

### Uso de recursos
- **Lectura:** el libro se pide a la base en trozos de 20 entradas, ya ordenadas. Al abrirlo se descargan solo el primer trozo y un resumen mínimo (cuántas entradas hay, primera y última fecha, nombres). En memoria viven como máximo 3 trozos (el actual y sus vecinos); los demás se sueltan.
- **Adelantarse:** el trozo vecino se pide cuando se está a 5 entradas del borde, para que pasar de hoja no espere.
- **Cancelar:** los pedidos que dejan de servir (por saltar lejos o cambiar de hoja rápido) se cancelan y no gastan conexión.
- **Lista de páginas:** la base entrega solo las 10 que se ven.
- **Descarga completa:** se hace en trozos de 200 y solo cuando la persona la pide.
- **Correcciones:** se consultan únicamente las páginas que el archivo menciona, de 100 en 100.
- **Conexiones:** la aplicación usa solo pedidos HTTP que terminan al responder. No abre conexiones permanentes (no usa tiempo real) y las fotos se piden con enlaces temporales, una por página visible.

### Rendimiento
- El cielo se dibuja a 30 cuadros por segundo como máximo.
- Si el equipo va lento, la calidad baja sola: primero la resolución y las partículas, y si sigue lento el cielo se queda quieto.
- Si el navegador pierde el contexto gráfico, el cielo se pausa y se retoma al volver.
- Las tarjetas no usan desenfoque de fondo ni bordes animados, que obligaban a repintar la pantalla en cada cuadro.
- Los destellos alrededor de las tarjetas se colocan a una distancia fija en píxeles, nunca como porcentaje de la altura. En una tarjeta muy alta, un porcentaje los sacaba cientos de píxeles y la página se estiraba y encogía cada vez que uno cambiaba de lugar, con un tirón y una franja del fondo visible al final del scroll.
- Las pantallas recortan lo que sobresalga, para que nada pueda alargar la página.

### Cómo se dibuja el libro 3D
- Vive en la misma escena del cielo, no en un segundo lienzo: un segundo contexto gráfico costaría memoria justo en los equipos justos.
- Se dibuja en el sitio que ocupa el botón del inicio y lo sigue cada cuadro, así acompaña a la pantalla cuando aparece o se desplaza.
- Se coloca delante de los corazones y los pétalos para que no los tape.
- Solo existe mientras se ve el inicio.
- El lomo sobresale un poco de las tapas. Si compartieran el mismo plano, la tarjeta gráfica elegiría una u otra en cada cuadro y el costado izquierdo titilaría entre morado claro y oscuro.
- Los fuegos artificiales son un solo conjunto de puntos (`js/fireworks.js`) que se dibuja de una vez; se limpian al salir del inicio.
- Si la página está oculta, la animación de apertura se omite y se pasa directo a la lectura.

## 9. Estructura de archivos del proyecto

```
book_life/
├── index.html
├── README.md
├── CONTEXTO.md              # Estado y cómo retomar (desde el 2026-12-04, en lugar de PLAN.md)
├── docs/                    # Plan, decisiones y esta arquitectura
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Arranque y navegación entre pantallas
│   ├── config.js            # URL y clave anon de Supabase
│   ├── auth.js              # Sesión: entrar, salir, comprobar
│   ├── utils.js             # Fechas, errores, elementos del DOM y diálogo de confirmación
│   ├── write.js             # Escribir y editar una página, con foto
│   ├── pages.js             # Lista de páginas, descarga y correcciones
│   ├── chapters.js          # Crear, editar y borrar capítulos
│   ├── cover.js             # Foto y nombres de la portada: panel, guardado y libro 3D
│   ├── images.js            # Preparar, subir y mostrar fotos
│   ├── book.js              # Lectura: reparto del texto y paso de página
│   ├── home_book.js         # Libro 3D del inicio: modelo, portada y animaciones de la tapa
│   ├── fireworks.js         # Fuegos artificiales al mostrar la primera página
│   └── animations.js        # Cielo 3D, estrellas fugaces, giro de hoja, destellos y celebraciones
└── assets/
    └── lottie/
        ├── save_heart.json      # Confirmación al guardar
        ├── loading_heart.json   # Corazón que late mientras carga
        └── end_hearts.json      # Lluvia de corazones al final del libro
```

El árbol del PLAN.md original no incluía `assets/icons/`, que hoy contiene `favicon.ico` (agregado después del cierre). El cierre mencionaba además una carpeta `assets/img` vacía, que hoy no existe.
