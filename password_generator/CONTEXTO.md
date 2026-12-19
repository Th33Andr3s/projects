# CONTEXTO — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-19

## 1. Qué es

Una página que genera contraseñas seguras al azar, con la longitud y los tipos de caracteres que la persona elija, y las copia al portapapeles con un toque. Pensada para usarse desde el celular. No guarda contraseñas: solo recuerda las opciones elegidas.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: fase 4 (cierre), con la revisión técnica hecha. Después se agregaron el favicon y el pie de copyright (2026-10-10). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-09).
- Siguiente paso: las pruebas a mano de la fase 4 (sección 3). Sin registro en el PLAN.md original de otro trabajo previsto.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Ninguna fase del proyecto en curso (fase 4 del encargo 2 cerrada). Piloto del paso 6.7 de agents-work (D-81 a D-83): Violeta probó la web con el catálogo de bots, por orden del titular del 2026-12-19. Su informe (`docs/pruebas/2026-12-19-piloto-catalogo-bots.md`) y sus tres recetas nuevas se presentaron al titular |
| Vuelta | — |
| «Va» pendiente | Las decisiones sobre E-010 y E-011, las recomendaciones de los informes del piloto, de la corrección de E-009 y del control negativo del tope 8, y las dudas de Thiago que siguen abiertas. E-009 quedó corregido y cerrado por el titular el 2026-12-19 («Sí, ciérrala»). Las tres recetas quedaron aprobadas el 2026-12-19 (D-84 de agents-work) |
| Último agente lanzado | Thiago (cambió en la arquitectura la línea de la zona horaria aprobada por el titular, commit `7f43ab7`). Antes, Thiago escribió en las arquitecturas de once proyectos, esta incluida, el texto de tres bloques aprobado por el titular (commits `cd76275` a `345c079`). Antes, Thiago escribió el cambio 9 en `docs/03-arquitectura.md` (commit `6533b75`). Antes, Violeta (control negativo del tope mínimo de 8 en una copia, autorizado por el titular: 6 de 6 mutaciones detectadas, informe `docs/pruebas/2026-12-19-control-negativo-tope-8.md`, commit `f06bfa5`, presentado al titular). Antes, Thiago (escribió en `docs/03-arquitectura.md` los cambios 1 a 8 aprobados por el titular, commits `b55042f` y `b18f987`; después preparó el texto para poner al día la lista «Falta comprobar al implementar», por autorización del titular, sin escribirlo; informes presentados al titular). Antes, Violeta probó la corrección de E-009 (corregido, commit `fc7076a`) que entregó Damián (commit `4023208`) |
| Fecha | 2026-12-19 |

## 3. Pendiente del titular

De la fase 4, según el PLAN.md original («faltan las pruebas en celular y en GitHub Pages»):

1. En uno o dos celulares (uno con iPhone si es posible): generar, tocar **Copiar** y pegar en otra aplicación. Debe pegarse la contraseña exacta, sin espacios ni saltos de línea. Mirar también que el fondo se vea fluido.
2. En GitHub Pages, tras publicar: comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona.
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.

Del cierre de la fase 4 del encargo 2 (2026-12-06), según la sección 7 de [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md):

4. Probar en Firefox y en un celular real.
5. Probar con un lector de pantalla.
6. Comprobar el contraste y el foco a 360 px.
7. Ejecutar las pruebas con la red desconectada de verdad (hasta ahora solo se bloquearon los CDN desde Chrome; ver la sección 1.13 de [docs/03-arquitectura.md](./docs/03-arquitectura.md)).

## 4. Decisiones abiertas

Sin registro en el PLAN.md original. Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, riesgos, checklist de cierre y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Por ahora solo la sección de calidad: pruebas, formato y análisis (el resto es O-01) |
| [docs/pruebas/](./docs/pruebas/) | Informes de prueba, uno por fecha |

Estructura de archivos según el PLAN.md original, con los documentos al día:

```
password_generator/
├── index.html
├── README.md
├── CONTEXTO.md
├── CREDITS.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md
│   └── pruebas/             # Un informe de prueba por fecha
├── tests/                   # Pruebas (sección 1 de docs/03-arquitectura.md)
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

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 1 de `docs/03-arquitectura.md`.

Hoy (2026-12-19) termina con código 1, y es lo esperado: fallan solo las dos pruebas de E-010 y E-011, que siguen abiertos a la espera de la decisión del titular (ver `docs/pruebas/2026-12-19-piloto-catalogo-bots.md`). Si falla cualquier otra, algo se rompió.

## 7. Notas técnicas que no son obvias

- Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador.
- `Math.random` solo se usa en la animación decorativa. Las contraseñas usan únicamente `crypto.getRandomValues`.
- Los segmentos vacíos de la barra de fortaleza son más tenues a propósito: el nivel también está escrito.
