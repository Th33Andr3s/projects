# Arquitectura — Generador aleatorio (`random_generator`)

Última actualización: 2026-12-04

Viene de las secciones «Cómo se sortea» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-13). El stack y la fuente de azar están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-01 y D-03).

## 1. Cómo se sortea

Toda la lógica vive en `js/random_tools.js` como funciones puras que reciben la **fuente de azar** como parámetro (una función que devuelve un entero al azar entre 0 y un máximo, excluido), para probarlas con una fuente fija y para que `main.js` les pase la de `crypto`.

### 1.1 Fuente de azar
- `random_below(limit)`: entero entre 0 y `limit − 1` con la misma probabilidad para cada uno. Se piden 32 bits a `crypto.getRandomValues`; si el valor cae en el "sobrante" que haría el reparto desigual (los últimos `2^32 mod limit` valores), se descarta y se pide otro. Para `limit` hasta 2.000.000.001 (el rango máximo de Números) el descarte ocurre menos de la mitad de las veces, así que no se nota.
- Si `crypto.getRandomValues` no existe (navegador muy viejo), se avisa en pantalla y no se sortea. No se cae a `Math.random` sin decirlo.

### 1.2 Números
- `random_integers(minimum, maximum, count, { unique, sorted }, random_below)`: cada número es `minimum + random_below(maximum − minimum + 1)`.
- Sin repetir: si el rango tiene 2.000 valores o menos, se construye la lista del rango, se mezcla (1.3) y se toman los primeros, así nunca se queda dando vueltas aunque se pida el rango entero; con rangos más grandes la cantidad (máximo 1.000) es siempre menos de la mitad del rango, y se van sacando y descartando los repetidos.
- Validación antes de sortear: mínimo y máximo enteros dentro de los límites, mínimo no mayor que máximo (si lo es, se intercambian solos), cantidad de 1 a 1.000, y con Sin repetir la cantidad no mayor que el tamaño del rango.

### 1.3 Lista
- `parse_list(text)`: parte por saltos de línea; si no hay ninguno y sí comas o puntos y coma, parte por esos. Recorta espacios y descarta vacíos. Conserva repetidos.
- `shuffle(items, random_below)`: mezcla de Fisher-Yates (desde el final, cada elemento se intercambia con uno al azar entre los que quedan), que da todas las permutaciones con la misma probabilidad.
- Elegir N: se mezcla y se toman los primeros N, en el orden en que salieron.
- `split_into_teams(items, teams, random_below)`: se mezcla y se reparte en orden (el primero al equipo 1, el segundo al 2…). Los equipos quedan con tamaños que difieren a lo sumo en uno; los primeros son los que tienen uno más.
- Quitar al elegido: `main.js` elimina de la lista la primera aparición de cada elegido y vuelve a escribir el cuadro.

### 1.4 Dados y moneda
- `roll_dice(count, faces, random_below)`: cada dado es `1 + random_below(faces)`; se devuelve la lista y la suma.
- `flip_coins(count, random_below)`: cada moneda es `random_below(2)`, 0 = Cara, 1 = Sello.

### 1.5 Textos
- `format_result(result)`: números separados por coma y espacio; nombres igual; mezcla numerada "1. Ana"; equipos "Equipo 1: Ana, Luis"; dados "4 + 6 = 10" (un solo dado: "4"); monedas "Cara, Sello". Es lo que se muestra, se copia y va al historial.

Los valores de comprobación de estas funciones están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5.

## 2. Estructura de archivos del proyecto

Según CLAUDE.md 2.5:

```
random_generator/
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
│   ├── main.js            # Pantalla: pestañas, opciones, resultado, historial, copiar, memoria
│   ├── random_tools.js    # Azar: fuente por rechazo, números, mezcla, equipos, dados, monedas, lista y textos. Funciones puras
│   └── animations.js      # Fondo 3D con Three.js
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Sin `config.js` (no usa Supabase) y sin `lottie/` ni `img/` (no los necesita). `random_tools.js` es la división de `main.js` que permite 2.5: toda la lógica que se puede probar sin pantalla va ahí.

Nota de la migración: en el árbol original, el lugar de `CONTEXTO.md` y `docs/` lo ocupaba `PLAN.md`. Hoy el proyecto no tiene `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04); quedan fuera de esta migración. `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).
