# CONTEXTO — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-21

## 1. Qué es

Una página que genera contraseñas seguras al azar, con la longitud y los tipos de caracteres que la persona elija, y las copia al portapapeles con un toque. Pensada para usarse desde el celular. No guarda contraseñas: solo recuerda las opciones elegidas.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago. La fase 10, pruebas permanentes de la arquitectura y de la consola sin WebGL, quedó cerrada el 2026-12-21.
- Último paso terminado: el cierre de la fase 10, pruebas permanentes de la arquitectura y de la consola sin WebGL (2026-12-21). La fase 4 cerró con la revisión técnica hecha; después se agregaron el favicon y el pie de copyright (2026-10-10). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-09).
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece. Siguen pendientes las pruebas a mano de la sección 3.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Vía | Ligera (encargo de textos legales; decisión del titular del 2026-12-21, «Opción 1») |
| Paso actual | Encargo de textos legales, fase 2 (autorizada por el titular el 2026-12-21; propuesta técnica de Thiago aprobada el 2026-12-22): nueva prueba de Violeta de la vuelta 3 terminada, con E-005 (Bajo) en `pdf_to_md`. El titular autorizó el 2026-12-22 su corrección fuera del tope de tres vueltas: toca la corrección de Damián y después una nueva prueba de Violeta solo de `pdf_to_md` |
| Vuelta | 3, la última, más una corrección de E-005 fuera del tope (autorizada por el titular el 2026-12-22, «Sí, autorizo la corrección de E-005») |
| «Va» pendiente | Ninguno hasta el informe de Violeta |
| Último agente lanzado | Violeta (aw:violeta), nueva prueba de la vuelta 3 de la fase 2 del encargo de textos legales, 2026-12-22; terminado, commits d497468 y 8152ff2, informe en `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-3-prueba.md`. Informe presentado al titular |
| Fecha | 2026-12-22 |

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

Del cierre de la fase 5 (SRI, 2026-12-19):

8. Tras publicar, abrir la web en Firefox 138 o más y en Safari 18 o más, sin caché, y comprobar que se ven los iconos y el fondo 3D y que la consola queda sin errores (ver la sección 2.5 de [docs/03-arquitectura.md](./docs/03-arquitectura.md)).

De los informes del 2026-12-19 (piloto, correcciones de E-009 y E-010):

9. En un iPhone y en un Android, arrastrar el deslizador de longitud con el dedo, con el texto al 100 % y al 200 % (E-009).
10. En Firefox, Safari y Edge: abrir `tests/index.html` con el servidor local y ver la suite en verde; recorrer la página con Tab; y escribir en la longitud `2e1`, `1e2`, `12.7`, `1e999` y un texto con letras, saliendo del campo cada vez (piloto y E-010).
11. En un celular, escribir una longitud con el teclado numérico y ver si deja escribir la «e» (E-010).
12. Con VoiceOver en un iPhone y con TalkBack en un Android: generar, copiar y pegar en otra aplicación (piloto).
13. En un celular de gama baja, comprobar que el fondo 3D va fluido y que el equipo no se calienta (piloto).

Del cierre de la fase 8 (2026-12-20):

14. En un iPhone y en un Android, con la página abierta por `http` desde la red local, tocar **Copiar**: la copia debe fallar, la contraseña quedar seleccionada, el aviso leerse a 360 px y «mantén pulsado → Copiar» funcionar.
15. Con VoiceOver, TalkBack y NVDA, provocar la copia fallida y comprobar que el aviso se anuncia, también al repetir el fallo.

De la prueba de la fase 9 (2026-12-20):

16. En un iPhone y en un Android reales, y en Firefox y Safari de escritorio, abrir la web y comprobar que el fondo 3D sale con el color del acento (verde azulado), que la consola queda sin errores y que la página se ve como antes de la fase 9. Después, en Firefox y Safari de escritorio, repetirlo con WebGL desactivado y comprobar que la consola sigue sin mensajes. En Firefox: escribir `about:config` en la barra de direcciones, buscar `webgl.disabled` y ponerlo en `true`; al terminar, devolverlo a `false`. En Safari: mirar en el menú Desarrollo, en Feature Flags, si hay un interruptor de WebGL; si no lo hay, anotar que en Safari no se pudo comprobar. (Ampliado al cerrar la fase 10, decisión del titular del 2026-12-21.)

Del cierre de la fase 10 (2026-12-21):

17. Con la red apagada de verdad (Wi-Fi y cable desconectados), desde la carpeta del proyecto, ejecutar `python tests/run_console_without_webgl.py` y comprobar que termina con código 1 y muestra el recurso del CDN que no cargó (sección 1.14 de [docs/03-arquitectura.md](./docs/03-arquitectura.md)).

## 4. Decisiones abiertas

Sin registro en el PLAN.md original. Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md).

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, riesgos, checklist de cierre y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Calidad: pruebas, formato y análisis (sección 1); integridad de los recursos por CDN (sección 2); prueba estadística del azar (sección 3); el producto (sección 4) |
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
│   ├── texts.js             # Textos que escribe el JavaScript (objeto TEXTS)
│   └── animations.js        # Partículas 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Agregado el 2026-10-10
```

## 6. Cómo retomar el trabajo

Desde la carpeta del proyecto, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 1 de `docs/03-arquitectura.md`.

Prueba estadística del azar (D-15), fuera de la suite: desde esta carpeta, `python tests/run_randomness.py`. Tarda unos 28 minutos y termina con código 0 (las 60 pruebas pasan), 1 (alguna falla) o 2 (no pudo ejecutarse, o fue un ensayo). Detalle en la sección 3 de `docs/03-arquitectura.md`.

Lanzador de la consola sin WebGL, fuera de la suite: desde esta carpeta, `python tests/run_console_without_webgl.py`. Necesita Chrome e internet, tarda unos 5 segundos y termina con código 0 (la consola quedó sin mensajes), 1 (hubo algún mensaje) o 2 (no pudo ejecutarse). Se ejecuta una vez al cerrar cada fase (plan, sección 6). Detalle en la sección 1.14 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- Three.js se importa con `import()` dentro de `animations.js` para que su caída no rompa el generador.
- `Math.random` solo se usa en la animación decorativa. Las contraseñas usan únicamente `crypto.getRandomValues`.
- Los segmentos vacíos de la barra de fortaleza son más tenues a propósito: el nivel también está escrito.
