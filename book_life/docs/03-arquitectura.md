# Arquitectura — Libro de vida

Última actualización: 2026-12-07

Migrado desde `PLAN.md` el 2026-12-04 (D-16). Se conserva la numeración de secciones del PLAN.md original (4, 5.1, 5.2, 7 y 9), porque el código y el plan la citan. La sección 10 (calidad) es nueva: se añadió el 2026-12-07, en la fase 6 del encargo 2 (D-17). Las secciones de pantallas, revisión y fotos están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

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
  "scope": "all",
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

`scope` dice qué contiene el archivo: `"all"` en la descarga del libro completo y `"pages_before_corrections"` en la copia de seguridad que se descarga antes de aplicar correcciones, que solo trae las páginas que van a cambiar. Los capítulos van como respaldo y como pista para quien revise el libro: si no se pueden leer, la lista sale vacía. La copia de seguridad que se descarga antes de aplicar correcciones no los incluye. Las fotos no van dentro del archivo: solo su ruta. Las fotos quedan en el almacenamiento de Supabase.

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
├── CREDITS.md               # Librerías y recursos de terceros, con su licencia
├── docs/                    # Plan, decisiones, esta arquitectura y pruebas/ (informes de prueba por fecha)
├── tests/                   # Pruebas de la lógica, en el navegador (sección 10)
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

## 10. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-07 (fase 6 del encargo 2, D-17; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de las fases 2 a 5 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos. Lo propio de este proyecto es que ninguna prueba contacta el proyecto real de Supabase (10.4 y 10.6).

### 10.1 Estructura de `tests/`

```
book_life/tests/
├── index.html                  # Página de resultados, con el mapa de importación de 10.4
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── fake_supabase.js            # Cliente de Supabase falso, en memoria y sin red
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── fake_supabase.test.js       # Que el falso ordena, filtra y trocea como se espera
├── dates.test.js               # Fechas, periodos y orden de js/utils.js
├── photos.test.js              # Recorte, tope y rutas de js/images.js
├── session.test.js             # Acceso, sin sesión y cerrar sesión, por la página
├── write.test.js               # Escribir y editar, orden al guardar y texto sin enviar
├── pages.test.js               # Lista, descarga y correcciones
├── chapters.test.js            # Capítulos
├── reading.test.js             # Lectura: entradas, hojas y hojas de capítulo
├── storage_and_limits.test.js  # Lo guardado en el equipo y los topes
├── hostile_text.test.js        # Texto hostil se muestra como texto en cada pantalla y en la descarga
├── signout_cleanup.test.js     # Al cerrar sesión no queda nada del libro, tampoco oculto
├── dates_extra.test.js         # Periodos del mismo mes en años distintos y fechas inválidas en correcciones
└── accessible_names.test.js    # Nombres accesibles de los controles de cada pantalla
```

- La lista de archivos de prueba es la real al cerrar la fase 6 del encargo 2: 18 archivos, los 5 de apoyo y 13 de pruebas. Los cuatro últimos los escribió Violeta al probar la fase.
- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 2 del encargo, idénticas byte a byte a las de `financial_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- `index.html`, `js/` y `css/` no cambian para poder probarlos, y no se reorganiza código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Todos los datos son inventados: cuentas `ana@example.test` y `beto@example.test`, nombres «Ana» y «Beto» y textos de relleno. En `tests/` no hay ningún dato real del libro, ni la URL ni la clave de `js/config.js`.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y cada archivo de pruebas anota de dónde sale (10.7).
- Ninguna prueba depende del día ni de la zona horaria en que se ejecuta.
- El número de pruebas no se escribe en esta sección: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/). La cifra del cierre de la fase 6 del encargo 2 está en 10.14.

### 10.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 10.3 Lanzador

Un solo comando, desde la carpeta del proyecto:

```
python tests/run_tests.py
```

Lo que hace `tests/run_tests.py`, solo con la biblioteca estándar de Python:

1. Pide al sistema un puerto libre y arranca `../dev_server.py` en él.
2. Arranca Chrome sin ventana, con un perfil temporal fuera del repositorio y `--remote-debugging-port=0`, y lee el puerto de depuración en el archivo `DevToolsActivePort` de ese perfil.
3. Consulta el título de la página de pruebas por el puerto de depuración hasta que empieza por `PASS` o `FAIL`, y lo imprime.
4. Detiene Chrome y el servidor que él mismo arrancó, borra el perfil temporal y comprueba que terminaron.

| Código de salida | Significado |
|---|---|
| 0 | Todas las pruebas pasan |
| 1 | Alguna falla, o no se ejecutó ninguna |
| 2 | Tiempo agotado (60 segundos), no se encontró Chrome o un proceso no terminó |

- Los puertos se eligen en cada corrida: no hay puertos fijos.
- Chrome se busca en su ruta de instalación habitual. Se puede pasar otra ruta como primer argumento.
- El lanzador solo detiene los procesos que arrancó.
- Las pruebas no necesitan internet ni lo usan (10.6).
- El tope de 60 segundos es del lanzador y no se cambia. Las pruebas evitan las esperas fijas para caber en él.
- Para ver el detalle de un fallo en pantalla: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

### 10.4 Supabase falso

`js/auth.js` importa el cliente de Supabase desde el CDN y lo crea al cargarse, y casi todos los módulos importan `js/auth.js`. Para que ninguna prueba llegue al proyecto real, el cliente se sustituye así:

- `tests/fake_supabase.js` exporta `createClient` y devuelve un cliente en memoria, sin código de red. Implementa solo lo que el código usa: `auth` (`getSession`, `signInWithPassword`, `signOut` y `onAuthStateChange`); `from()` con `select`, `insert`, `update`, `upsert`, `delete`, `eq`, `in`, `order`, `range`, `limit`, `maybeSingle` y `abortSignal`; `rpc("book_chapter_list")`; y `storage` con `upload`, `remove` y `createSignedUrl`.
- Un mapa de importación redirige la dirección exacta del CDN (`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm`) a ese archivo. Esa dirección se escribe una sola vez, en el mapa de `tests/index.html`; el ayudante la lee de ahí.
- `js/config.js` se carga tal cual. El falso recibe la URL y la clave y las descarta: no las guarda, no las muestra y no las envía.
- El falso anota cada llamada (tabla u operación) y si había sesión. Las pruebas leen esas notas para saber qué se pidió y en qué orden.
- Cada prueba siembra sus datos y puede pedir que una operación falle, para probar los avisos.
- Sin sesión, el falso responde «permiso denegado», como la base real.
- Los enlaces de fotos que entrega son imágenes `data:` de un píxel.
- El falso imita lo que hace la base según la sección 4: la fecha de orden, el orden de las consultas, la fecha única de los capítulos y `book_chapter_list()`. Es una copia hecha a mano. Si la base real se comporta distinto, ninguna prueba lo detecta (10.14).
- Si se sube la versión de Supabase en `js/auth.js`, el mapa deja de coincidir, el muro de 10.6 bloquea la importación y las pruebas fallan hasta poner la dirección nueva en `tests/index.html`. Es a propósito: falla cerrado.

### 10.5 Pruebas por la página real

`js/main.js` no exporta nada y arranca al cargarse, y la mayor parte de la lógica es interna de cada módulo. Se prueba por la página, sin exportar ni mover ninguna función.

`tests/page_driver.js` lee `../index.html` y, **solo en memoria**, le añade tres cosas:

1. La línea del mapa de importación de 10.4.
2. Un `<base>`, para que las rutas `./` sigan apuntando a la carpeta del proyecto.
3. El muro de red de 10.6 y un registro de lo bloqueado y de los errores de la página.

Después lo abre en un `iframe` con `srcdoc`. Las pruebas escriben en los campos por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla.

- La dirección del documento es `about:srcdoc`. El código no usa `location`, así que no le afecta.
- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo, con los datos que ella misma siembra.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había y lo repone al terminar.
- Tamaños del `iframe`: 500 × 800 px para una sola página y 1000 × 800 px para la doble página.
- Como funciones sueltas se prueban solo `js/utils.js`, que no importa nada, y `js/images.js`, que la página de pruebas puede importar gracias al mapa de 10.4.

### 10.6 Muro de red

El criterio es que ninguna petición salga hacia Supabase ni hacia otra dirección externa durante las pruebas. Se cumple con tres capas:

1. **No hay camino.** El cliente falso no tiene código de red.
2. **Muro en cada corrida.** El documento de prueba lleva una política de seguridad de contenido que solo permite el servidor local. El navegador bloquea todo lo demás antes de pedirlo. Una prueba exige que lo bloqueado sean solo las direcciones de las librerías de `index.html` (la tipografía Lora, Font Awesome, Lottie y Three.js) y que algo se haya bloqueado, para saber que el muro está puesto.
3. **Comprobación independiente al cierre.** Fuera del lanzador y sobre una copia, se ejecuta la página de pruebas con Chrome sin resolución de nombres externos (`--host-resolver-rules`) y con registro de red (`--log-net-log`). Debe salir `PASS`, y en el registro no debe haber ninguna dirección de la página fuera de `127.0.0.1`.

- La política existe solo en el documento que arma el ayudante. `index.html` no la lleva: la del producto sigue fuera del alcance.
- Con el muro, la tipografía, los iconos, Lottie y el 3D no cargan. De ellos solo se comprueba que la página carga sin errores.
- El registro de red incluye peticiones del propio Chrome. Por eso se filtra por las direcciones de la página.
- El lanzador no cambia: la capa 3 se hace con un script temporal, fuera del repositorio.

### 10.7 Qué se prueba y de dónde salen los valores

| Qué | De dónde sale el valor esperado |
|---|---|
| Formato de fechas y periodos | Ejemplos escritos a mano: «12 de marzo de 2025», «1 al 3 de octubre de 2026», «1 de septiembre al 3 de octubre de 2026» y uno que cruza de año |
| Fechas opcionales (D-07) | Tabla a mano: sin fechas, solo inicio, fin sin inicio, fin anterior, fin igual al inicio (queda una sola fecha) y fin un día después |
| Orden de lectura (D-08, sección 5.2) | Datos sembrados con fecha, momento de guardado y `order_index` elegidos, con empates en cada nivel; el orden se escribe a mano |
| Recorte 4:3 | Cuentas a mano: 4000 × 3000 da 1200 × 900; 3000 × 4000 da 1200 × 900; 1600 × 600 da 800 × 600; 800 × 600 se queda en 800 × 600 |
| Recorte al centro | Imagen de franjas de colores hecha en la prueba; se lee el color de puntos calculados a mano, con tolerancia por el JPEG |
| Tope de 1200 × 900 | Bordes: ancho recortado de 1199, 1200 y 1201 |
| Rutas de las fotos | El patrón de la sección 4: `pages/{id}-{número}.jpg` y `cover/cover-{número}.jpg` |
| Descarga, versión 3 | Objeto esperado escrito a mano con la sección 5.1 y los datos sembrados |
| Correcciones, versión 1 | La tabla de reglas de 5.1, un caso por regla y sus bordes: 500 y 501 correcciones, 200 y 201 letras de título, 50 000 y 50 001 de texto, 2 MB y un byte más, y el 30 de febrero |
| Resumen de cambios | Contado a mano sobre el archivo de prueba: cuáles cambian y cuáles se omiten por ser idénticas |
| Capítulos | Datos sembrados; páginas de cada capítulo contadas a mano, antes y después de borrar uno |
| Capítulos vacíos | Tres capítulos, el del medio sin páginas: salen «Capítulo 1» y «Capítulo 2» |
| «Entrada N de M» | M es el número de páginas sembradas |
| «hoja k de n» | No es un número a mano, porque n depende de cuánto cabe en pantalla. Se comprueban propiedades: n es 2 o más con un texto largo, k va de 1 a n, ninguna palabra numerada se pierde ni se repite, y después viene la entrada siguiente |
| Lista de 10 en 10 | 12 páginas dan 10 y 2; con 10 no hay paginador; con 11 sí |
| Sin sesión | Las notas del falso: cero llamadas a tablas, funciones o almacenamiento, y solo la pantalla de acceso visible |
| Orden al guardar | Las notas del falso, en orden: subir la foto, guardar la página y borrar |

Por la página se comprueba además:

- **Acceso:** credenciales equivocadas, entrar, cerrar sesión, y que abrir una pantalla interna sin sesión vuelve al acceso.
- **Escribir:** si falla la subida o el guardado, el texto y la foto se quedan en pantalla; si falla el guardado, la foto recién subida se borra; al editar, la foto anterior se borra solo después de guardar.
- **Texto sin enviar:** se guarda en `book_life_unsent_page`, se borra al guardar y al cerrar sesión a propósito, y solo se recupera para la misma cuenta.
- **Páginas:** borrar una página borra su foto; las correcciones son todo o nada, con la copia de seguridad antes de aplicar.
- **Capítulos:** crear, editar y borrar, y el aviso cuando dos empiezan el mismo día.
- **Lectura:** una sola página y doble página, y la hoja de capítulo.
- **La conexión de los módulos con la página:** que la página usa de verdad lo que se prueba suelto.

### 10.8 Sustituciones dentro del `iframe`

Además del cliente de Supabase, el ayudante sustituye estas piezas del navegador dentro del `iframe`, después de cargar la página; `matchMedia` se sustituye antes de que la página arranque, con un script que el ayudante pone en el documento. El código las busca por su nombre en el momento de usarlas, así que no hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `Date` | Fija «hoy» para la fecha del formulario y el nombre de los archivos |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee el JSON sin descargar nada |
| Los campos de archivo | Se les pone un archivo con `DataTransfer` y se lanza `change`: la foto y el archivo de correcciones |
| `Storage.prototype.setItem` | Lanza un error, para comprobar que el texto sigue en pantalla aunque no se pueda guardar la copia |
| `matchMedia` de «movimiento reducido» | Responde «reducido» por defecto, para que las pruebas no dependan de la configuración del equipo y quepan en los 60 s del lanzador; una prueba puede pedir lo contrario |

### 10.9 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **Lista:** el tamaño de la hoja, de 10 a 9 y a 11.
- **Lectura:** el tamaño del trozo, de 20 a 19 y a 21.
- **Correcciones:** cada tope de 5.1, movido en una unidad.
- **Fotos:** 1200 y 900 movidos en una unidad, y `Math.min` por `Math.max` en el paso que impide agrandar una foto pequeña.
- **Orden al guardar:** invertir subir y guardar, y quitar el borrado de la foto cuando falla el guardado.
- **Texto sin enviar:** quitar su borrado al cerrar sesión.
- **Sin sesión:** pedir datos antes de comprobar la sesión.
- **El muro y el falso:** quitar la política, y quitar la redirección del mapa.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

Cada alteración se confirma con el lanzador real, en su navegador.

### 10.10 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis y no hay ninguna excepción de formato.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 14 usos, en `animations.js`, `auth.js`, `book.js` y `main.js`, que el análisis marcaba con 17 avisos (14 de `no-window` y 3 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis marcaba un aviso más, `require-await`, en `peek_book_animation` de `js/animations.js`: la función era `async` sin ningún `await`. Se le quita `async` y devuelve una promesa explícita. Su único uso, en `js/main.js`, la espera con `await`, así que para la página es equivalente.
- Antes de formatear, 12 de los 13 archivos de `js/` tenían diferencias de formato. Al implementar fueron los 13 (medido por Damián el 2026-12-07).

Estas cifras se midieron el 2026-12-07 sobre una copia del proyecto, antes de implementar.

### 10.11 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three --external "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm" -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- El segundo `--external` es propio de este proyecto: sin él, Deno intentaría descargar la librería de Supabase.
- El paquete contiene lo que hay en `js/config.js`. Vive solo en la carpeta temporal, se borra al terminar y no se copia a ningún informe ni documento.
- Se usa en el commit de formato. En el de traducción de comentarios no basta: 3 comentarios `//` de `js/animations.js` están dentro de plantillas de texto GLSL, que el minificado conserva porque son parte de una cadena, así que al traducirlos el paquete cambia. Para un cambio que solo toca comentarios se comparan los paquetes sin `--minify`, tras quitar los comentarios, y deben ser idénticos. El control negativo es el mismo: cambiar una constante en la copia (decisión del titular del 2026-12-07).
- No vale para el commit de `globalThis` y `require-await`, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 10.12 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`, las secciones de este documento) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 8 en `js/`: 2 en `book.js` y 1 en cada uno de `animations.js`, `cover.js`, `fireworks.js`, `home_book.js`, `images.js` y `pages.js`.
- No son comentarios y no se traducen los mensajes en español que ve la persona, que hoy están dentro de los módulos de `js/`.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 10.11. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir. El paquete minificado no lo detecta.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 10.10 siguen sin diferencias ni advertencias.

### 10.13 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis` y el arreglo de `require-await`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 10.11.

Al probar la fase se añadieron, después del 4, la corrección de E-001 (e48dc3e) y la de Reintentar (9845d9c), cada una con su prueba en el mismo commit, y las pruebas de Violeta (7921d0e). El paso 5, los documentos, se hizo al final, con los textos aprobados por el titular.

### 10.14 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Lo que vive en la base de datos.** El disparador que calcula `sort_date`, la restricción que impide dos capítulos el mismo día, el SQL de `book_chapter_list()`, las reglas RLS y las políticas del almacenamiento no se ejecutan en ninguna prueba: el proyecto real de Supabase queda fuera del alcance. El falso los imita a mano según la sección 4.
- **La librería real de Supabase.** Cómo arma las peticiones, la caducidad de la sesión y que la sesión dure solo mientras la pestaña esté abierta (D-03).
- **El aspecto del 3D, Lottie y el giro de las hojas.** Solo se comprueba que la página carga sin errores.
- **La tipografía Lora.** En las pruebas no carga y se mide con la de respaldo. Por eso «hoja k de n» se comprueba por propiedades y no con un número.
- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La cobertura.** No se mide; la suplen la lista de 10.7 y el control negativo de 10.9.
- **La zona horaria en cada corrida.** El lanzador usa la del equipo. Al cerrar la fase 6 del encargo 2, Violeta ejecutó la suite en cinco zonas, de −11 a +14 horas, y pasó en todas.

Comprobado el 2026-12-07, antes de implementar, con un prototipo temporal fuera del repositorio y con `js/config.js` sustituido por valores de mentira (Chrome 158, Python 3.14.7, Deno 2.9.8):

- Con el ejecutor y el lanzador sin modificar, el lanzador da código 0 con todo en verde.
- Sin sesión solo se ve la pantalla de acceso y el falso no anota ninguna llamada de datos.
- Entrar con una cuenta inventada; la lista con 12 páginas muestra 10, de la más reciente a la más antigua; la lectura muestra «Entrada 1 de 3».
- Si falla el guardado, el texto se queda en pantalla, la copia en el equipo existe y se borra al cerrar sesión.
- Como funciones sueltas: un periodo dentro de un mes, y una foto de 1600 × 600 que sale de 800 × 600.
- El muro bloquea exactamente cuatro direcciones (Lora, Font Awesome, Lottie y Three.js) y la página no anota errores.
- Con la resolución de nombres bloqueada, las pruebas pasan y el registro de red no tiene ninguna dirección de la página fuera de `127.0.0.1`. Sin el muro, el registro sí muestra los cuatro intentos y la prueba del muro falla.
- Sin la redirección del mapa, las pruebas por la página fallan y ninguna petición sale.
- Cuatro defectos de 10.9 hacen fallar una prueba, uno cada vez: la lista de 10 a 11, pedir datos antes de la sesión, no borrar la copia al cerrar sesión y `Math.max` en el recorte.
- El paquete minificado se genera con los dos `--external` sin descargar nada.

Comprobado al implementar y al probar, el 2026-12-07 (Chrome 158 sin ventana en Windows, Python 3.14, Deno 2.9.8; informes en [docs/pruebas/](./pruebas/)):

- Las pruebas completas: 246, con `PASS 246/246` y código 0, en unos 24 s de los 60 del lanzador. Son 222 de Damián, 23 de Violeta y 1 de la corrección de E-001.
- La subida de fotos por la página, la descarga, las correcciones, los capítulos y la doble página.
- El control negativo de 10.9: las 42 alteraciones de Damián salen con código 1. Violeta hizo 110 más; las que no detectaban las pruebas de Damián las detectan ahora las suyas o no cambian el resultado, salvo dos que quedan sin prueba: `MIN_MEASURABLE_PAGE_SIZE` ±1 en `js/book.js` y guardar la sesión en `localStorage` en lugar de `sessionStorage` (D-03).
- El formato y el análisis terminan sin diferencias ni advertencias en `js/` y `tests/`, también con el `js/config.js` real.
- El paquete minificado es idéntico tras formatear. Tras traducir los comentarios no lo es, por la causa de 10.11; la comparación sin minificar y sin comentarios dio idéntico en `js/`, `index.html` y `css/`.
- La traducción, con las comprobaciones de 10.12: sin español en los comentarios, las 8 líneas `//` vacías antes y después, y ninguna línea de comentario de más de 80 caracteres.
- La comprobación independiente de 10.6 sobre la suite completa: pasa, y ninguna petición de la página sale de `127.0.0.1`. Las peticiones a dominios de Google del registro (más de cuatro, sobre todo `content-autofill.googleapis.com`) no tienen origen de página, así que son del propio Chrome.

Las pruebas encontraron dos fallos reales del código, que se corrigieron en la fase con aprobación del titular: al cerrar sesión desde una hoja de capítulo quedaba su nombre en `#page_indicator` y en `aria-valuetext` de `#page_slider` (E-001, e48dc3e), y el botón Reintentar de capítulos pasaba el evento del clic como aviso (9845d9c).
