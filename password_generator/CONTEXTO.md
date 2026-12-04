# CONTEXTO — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-04

## 1. Qué es

Una página que genera contraseñas seguras al azar, con la longitud y los tipos de caracteres que la persona elija, y las copia al portapapeles con un toque. Pensada para usarse desde el celular. No guarda contraseñas: solo recuerda las opciones elegidas.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: fase 4 (cierre), con la revisión técnica hecha. Después se agregaron el favicon y el pie de copyright (2026-10-10). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-09).
- Siguiente paso: las pruebas a mano de la fase 4 (sección 3). Sin registro en el PLAN.md original de otro trabajo previsto.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 4 del encargo 2: Damián implementa (arquitectura escrita por Thiago, commits 98590d5, d9a04a3, a964954 y 3bc4220) |
| Vuelta | — |
| «Va» pendiente | Ninguno de la cadena; aparte, la línea de `CREDITS.md` del árbol de la arquitectura |
| Último agente lanzado | Damián |
| Fecha | 2026-12-04 |

## 3. Pendiente del titular

De la fase 4, según el PLAN.md original («faltan las pruebas en celular y en GitHub Pages»):

1. En uno o dos celulares (uno con iPhone si es posible): generar, tocar **Copiar** y pegar en otra aplicación. Debe pegarse la contraseña exacta, sin espacios ni saltos de línea. Mirar también que el fondo se vea fluido.
2. En GitHub Pages, tras publicar: comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona.
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.

## 4. Decisiones abiertas

Sin registro en el PLAN.md original. Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, riesgos, checklist de cierre y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |

Estructura de archivos según el PLAN.md original, con los documentos al día:

```
password_generator/
├── index.html
├── README.md
├── CONTEXTO.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   └── 02-decisiones-tecnicas.md
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Opciones, generación, fortaleza y copiar
│   └── animations.js        # Partículas 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Agregado el 2026-10-10
```

## 6. Cómo retomar el trabajo

Desde la carpeta del proyecto, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas de la lógica en `tests/`: sin registro en el PLAN.md original; el proyecto no tiene esa carpeta.

## 7. Notas técnicas que no son obvias

- Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador.
- `Math.random` solo se usa en la animación decorativa. Las contraseñas usan únicamente `crypto.getRandomValues`.
- Los segmentos vacíos de la barra de fortaleza son más tenues a propósito: el nivel también está escrito.
