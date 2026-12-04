# Arquitectura — Formateador de JSON (`json_formatter`)

Última actualización: 2026-12-04

Viene de las secciones «Análisis y escritura del JSON» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-15). El stack y el motivo del analizador propio están en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-02 y D-04).

## 1. Análisis y escritura del JSON

Toda la lógica vive en `js/json_tools.js` como funciones puras, sin tocar la pantalla, para probarlas con valores conocidos.

### 1.1 Analizador
- Recorre el texto carácter por carácter siguiendo la gramática de RFC 8259 y produce un árbol: objetos (lista de pares clave-valor, en el orden del texto), arreglos, y valores hoja que guardan el **texto original**: `"é"` sigue siendo `"é"`, `1.50` sigue siendo `1.50`, `1e5` sigue siendo `1e5`.
- Lleva la cuenta de línea y columna. Al primer error se detiene y devuelve `{ line, column, message }`. La columna cuenta caracteres desde 1; un tabulador cuenta como un carácter.
- Mensajes (los más comunes): "Falta una coma entre las propiedades", "Falta una coma entre los elementos", "Sobra una coma antes de }" (o de `]`), "Las comillas deben ser dobles", "Falta cerrar el texto con comillas", "Faltan los dos puntos después de la clave", "Se esperaba un valor", "Los números no pueden empezar por 0", "Hay texto después del final del JSON", "Falta cerrar el objeto con }" (o el arreglo con `]`), "Carácter no permitido dentro del texto" (saltos de línea o controles sin escapar), "Escape no válido".
- Acepta `true`, `false` y `null`; cualquier otra palabra ("undefined", "True", "NaN") es "Se esperaba un valor".

### 1.2 Escritor
- **Formateado:** cada par o elemento en su propia línea, con la sangría elegida por nivel, `"clave": valor` con un espacio tras los dos puntos, y `[]` y `{}` para los vacíos. Termina sin salto de línea final.
- **Minificado:** sin ningún espacio fuera de los textos.
- **Ordenar claves:** orden alfabético por el texto de la clave con `localeCompare` en español, estable, aplicado a todos los niveles.

### 1.3 Estadísticas
- Tamaño en bytes UTF-8 de entrada y salida, mostrado como "850 B", "1,2 KB" o "3,4 MB" (con coma decimal).
- Claves: total de pares en todos los objetos. Elementos: total de valores en todos los arreglos. Profundidad: niveles de anidación (un valor suelto es 0; `{"a":[1]}` es 2).

Los valores de comprobación de estas funciones están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5.

## 2. Estructura de archivos del proyecto

```
json_formatter/
├── index.html
├── README.md
├── CONTEXTO.md              # Estado actual y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md   # Este documento
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Pantalla: entrada, opciones, resultado, estado, copiar, descargar y memoria
│   ├── json_tools.js        # Analizador, escritor y estadísticas del JSON
│   └── animations.js        # Llaves y corchetes 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Favicon de la marca (CLAUDE.md 2.16)
```

`json_tools.js` es un archivo de lógica importado desde `main.js`, como permite CLAUDE.md 2.5.

Nota de la migración: el árbol del `PLAN.md` original decía «Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie» y listaba `PLAN.md`. Después se agregó `assets/icons/favicon.ico` (sección «Actualización posterior» del plan) y el 2026-12-04 `CONTEXTO.md` y `docs/` reemplazaron a `PLAN.md`; el árbol de arriba muestra los archivos que hay hoy. El proyecto no tiene `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04); quedan fuera de esta migración. `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).
