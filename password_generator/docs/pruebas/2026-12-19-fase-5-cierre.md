# Cierre de la fase 5 — SRI en los recursos por CDN (`password_generator`)

Fecha: 2026-12-19. Autora: Antonella. Informe de punto de control (plantilla 20.6 de `GUIA_PROYECTOS.md`). Al final, en el anexo, va el texto íntegro de la propuesta técnica aprobada, que hasta hoy solo estaba fuera del repositorio (decisión del titular: «Sí, resuélvelo en el informe de cierre»).

## Punto de control — Fase 5, SRI en los recursos por CDN (2026-12-19)

**Hecho:**
- `index.html`: `integrity` y `crossorigin="anonymous"` en el `<link>` de Font Awesome, y la clave `integrity` en el `importmap` con la URL completa de `three.module.js` (commit `9531a11`, de Damián). `js/` no cambió.
- `tests/sri.test.js`, con 4 pruebas sin red (`9531a11`), y `tests/violeta_sri.test.js`, con 3 más, una de ellas estricta: ningún recurso externo fuera de los tres esperados (`47a85f3`, de Violeta).
- `CREDITS.md`, con las dos huellas, su fecha y su fuente (`897adb8`).
- La nota de excepción en `CLAUDE.md` 2.3, con el texto aprobado (`9f975ca`).
- La arquitectura: la sección 2, nueva, antes de implementar (`b9209e4`, de Thiago), y el cierre (`fc261f9`).

**Comprobado** (informe de Violeta, `docs/pruebas/2026-12-19-fase-5-sri.md`, en Chrome 159):

| Criterio de la fase 5 | Resultado | Evidencia |
|---|---|---|
| 1. Prototipo: las dos huellas cargan y una falsa bloquea | Cumple | Sección 4.1 |
| 2. Con red: iconos, fondo 3D y consola sin errores ni avisos | Cumple | Sección 4.1: 4 de 4 iconos, de 39 a 45 dibujos en 2 s, cero mensajes y cero excepciones |
| 3. Los cuatro controles con red, con la huella como motivo | Cumple | Sección 4.1: la petición recibe 200 y el navegador nombra la integridad; con la clave alterada, Three.js carga |
| 4. Huella calculada igual a la publicada por el CDN | Cumple | Sección 4.3: tres cálculos con la misma salida, iguales a las de cdnjs y jsDelivr |
| 5. Suite con código 0 y `sri.test.js` que puede caer | Cumple | Secciones 1 y 5: 79 de 79; 13 alteraciones de `sri.test.js` caen |
| 6. `deno fmt` y `deno lint` limpios | Cumple | Sección 1 |
| «Queda fuera» | Cumple | Sección 4.4: solo cambiaron los cinco archivos previstos; ningún otro proyecto lleva `integrity` |

Ninguna de las dos reglas de parada del plan se activó: las huellas coinciden y Chrome 159 no escribe ningún aviso por la clave `integrity`.

**No verificado:**
- Firefox 138 o más, Safari 18 o más y otras versiones de Chrome: solo había Chrome 159.
- La página publicada en GitHub Pages: se probó desde `127.0.0.1`.
- Los navegadores sin la clave `integrity` del `importmap`.
- El efecto de la huella en el tiempo de carga.
- Que `violeta_sri.test.js` siga en la lista del ejecutor: una prueba no puede vigilarse a sí misma.
- El prototipo de Damián consta en el mensaje de su commit `9531a11`, no en un informe de `docs/pruebas/`.

**Hallazgos:** ninguno. Observaciones de Violeta, sin error: un `integrity` en la etiqueta del `importmap` no protege nada y las pruebas no lo marcan; la prueba fija el algoritmo de cada huella; `document.fonts.check()` no sirve para saber si la hoja de iconos se aplicó.

**Suposiciones (puedes cambiarlas):**
- El algoritmo de cada huella es el que publica su CDN: SHA-512 en cdnjs y SHA-256 en jsDelivr.
- Las tipografías que carga la hoja de Font Awesome quedan sin huella, como fija «Queda fuera».

**Decisiones que conviene que confirmes:** ninguna nueva. Quedan registradas en el plan las de hoy: la prueba estricta se queda («Sí, déjala») y, si se quita la entrada `three/addons/`, la prueba se cambia en el mismo paso («Acéptalo como está»).

**Pendiente de tu parte:**
- Tras publicar, abrir la web en Firefox 138 o más y en Safari 18 o más, sin caché, y comprobar iconos, fondo y consola. Queda en la sección 3 de `CONTEXTO.md`.
- Las tres pruebas que recomienda Violeta (sección 8 de su informe), que te planteo como decisiones aparte.

**Commits locales creados:** `f9a0ea7`, `bf7df51`, `428846e`, `b9209e4`, `fff113f`, `9531a11`, `897adb8`, `9f975ca`, `1d45ca8`, `47a85f3`, `fe45aa7`, `dd3d4c5` y `fc261f9`, más los de este cierre — sin push.

**Siguiente paso propuesto:** cerrar la fase 5 con este informe (espero tu aprobación).

## Anexo: propuesta técnica aprobada (texto íntegro)

Aprobada por el titular el 2026-12-19 («Sí, apruébala»), con tres respuestas a las dudas de su sección 7: los valores publicados se leen con la herramienta de lectura web, sin descargar archivos; la arquitectura se escribe antes de implementar; y si una huella calculada no coincide con la publicada, la fase se detiene. Los encabezados bajan dos niveles para quedar dentro de este anexo; el texto no cambia.

### Informe de Thiago — Propuesta técnica de la fase 5: SRI en `password_generator` (ajustada)

#### 1. Estado

**Completo.** Propuesta ajustada a D-14 y al plan de la fase 5, que leí en el repositorio (commits `f9a0ea7` y `bf7df51`). No escribí en ningún documento, no descargué nada y no hice commits.

Dos avisos que siguen en pie:

- **Sigo sin haber probado nada en un navegador.** El comportamiento sale de la documentación oficial. El criterio 1 del plan lo cubre como primera tarea.
- **Las huellas de abajo están leídas, no calculadas.** Se confirman en el paso 2.2. No usé la autorización de descarga: el cálculo es tarea de la implementación.

#### 2. Propuesta

##### 2.1 Qué se cambia en cada archivo

Seis archivos. Ninguno de JavaScript de producto: `js/` no se toca.

**a) `index.html`** — dos cambios.

Línea 10, el `<link>` de Font Awesome gana dos atributos:

```html
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css" integrity="sha512-Evv84Mr4kqVGRNSgIGL/F/aIDqQb7xQ2vcrdIwxfjThSH8CSR7PBEakCr51Ck+w+/U6swU2Im1vVX0SVk9ABhg==" crossorigin="anonymous" />
```

El `importmap` gana la clave `integrity`, con la sangría que ya tiene el archivo. `imports` no cambia:

```html
    <script type="importmap">
          {
            "imports": {
              "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
              "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
            },
            "integrity": {
              "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js": "sha256-zh+kGN4WoZSVqfcklVgOMBXXdFwpbTzgSFiX+QLd7fs="
            }
          }
        </script>
```

- La clave es la URL completa, idéntica carácter a carácter a `imports["three"]`.
- La etiqueta `<script type="importmap">` no lleva atributo `integrity`: va dentro del JSON (MDN).
- `three/addons/` queda como está y sin huella («Queda fuera»).

**b) `tests/sri.test.js`** — archivo nuevo. Diseño en 2.3.

**c) `tests/index.html`** — una línea: `"./sri.test.js"` al final de `TEST_FILES`. El total de pruebas debe subir en 4.

**d) `CREDITS.md`** — «Última actualización» con la fecha real y una sección nueva al final de «Se cargan en la web publicada»:

```markdown
### Huellas (SRI)

Solo este proyecto las lleva (D-14). Calculadas el AAAA-MM-DD sobre el archivo de cada URL y comparadas con la que publica su CDN.

| Recurso | URL | Huella | Publicada en |
|---|---|---|---|
| Font Awesome Free 6.7.2 | https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css | `sha512-…` | https://api.cdnjs.com/libraries/font-awesome/6.7.2?fields=sri |
| Three.js 0.170.0 | https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js | `sha256-…` | https://data.jsdelivr.com/v1/packages/npm/three@0.170.0?structure=flat |
```

Las huellas y la fecha se escriben con los valores calculados.

**e) `CLAUDE.md` 2.3** — la nota que fija el plan, tal cual, después del párrafo «Si se necesita subir la versión…»:

> Excepción: `password_generator` lleva además la huella (`integrity`) de Font Awesome y de Three.js, por decisión del titular (D-14 de ese proyecto). Al subir la versión de esas librerías, su huella se calcula de nuevo y se cambia en el mismo paso.

Los fragmentos de 2.3 y la plantilla de 2.14 no cambian. Este archivo está fuera de la carpeta del proyecto; lo cubre el punto 5 del alcance aprobado.

**f) `docs/03-arquitectura.md`** — texto en la sección 4 de este informe. `CONTEXTO.md` y el plan se ponen al día al cerrar.

##### 2.2 Cómo se calculan y se contrastan las huellas

1. **Script temporal.** Python, solo biblioteca estándar, en la carpeta temporal y fuera del repositorio. Se ejecuta con `python -I`.
2. **Pide solo las dos URL de `CLAUDE.md` 2.3**, escritas como constantes. Lee la respuesta en memoria. No escribe ningún archivo.
3. **Imprime por cada URL:** tamaño en bytes, SHA-256, SHA-384 y SHA-512 en base64, y la cabecera `Access-Control-Allow-Origin`. Esa cabecera cierra un punto que no pude verificar.
4. **Se ejecuta dos veces.** Las dos salidas deben ser idénticas.
5. **Contraste con el CDN (criterio 4).** La autorización cubre dos URL, así que el script **no** consulta las API de los CDN. Los valores publicados se leen con la herramienta de lectura web, o los abre el titular en su navegador:

| Recurso | Publicado (leído el 2026-12-19) | Dónde |
|---|---|---|
| Font Awesome | `sha512-Evv84Mr4kqVGRNSgIGL/F/aIDqQb7xQ2vcrdIwxfjThSH8CSR7PBEakCr51Ck+w+/U6swU2Im1vVX0SVk9ABhg==` | API de cdnjs, campo `sri` |
| Three.js | `zh+kGN4WoZSVqfcklVgOMBXXdFwpbTzgSFiX+QLd7fs=`, 1.314.681 bytes | API de jsDelivr, campo `hash` |

6. **Regla de decisión.** Si lo calculado es igual a lo leído, queda confirmado: un error de transcripción no puede coincidir en 44 u 88 caracteres. Si difiere, se vuelve a leer la fuente antes de concluir nada y se presenta a Antonella.
7. **Contraste extra, sin coste.** Al bloquear con una huella falsa, Chrome escribe en la consola la huella que calculó (de memoria; se confirma en el prototipo). Si aparece, debe ser la misma.

Algoritmo: el que publica cada CDN (SHA-512 en cdnjs, SHA-256 en jsDelivr), para comparar el repositorio con la fuente a simple vista.

##### 2.3 La prueba permanente: `tests/sri.test.js`

- Pide `../index.html` con `fetch`, al mismo servidor local. Sin internet.
- Lo analiza con `DOMParser`. No compara el texto entero, porque `dev_server.py` añade su aviso de recarga a las páginas.
- Las dos URL y las dos huellas esperadas van escritas en la prueba, con su fuente y su fecha en un comentario. No se importan de ningún sitio (lección del 2026-12-07).
- Comentarios en inglés, nombres de prueba en español, como el resto de `tests/`.

Cuatro pruebas:

| # | Exige |
|---|---|
| 1 | El `<link>` con la URL de Font Awesome tiene `integrity` igual a la huella esperada |
| 2 | Ese `<link>` tiene `crossorigin="anonymous"` |
| 3 | `integrity` del `importmap` tiene una sola clave, igual a la URL esperada e idéntica a `imports["three"]` |
| 4 | El valor de esa clave es la huella esperada de Three.js |

Lo que esta prueba **no** hace: no comprueba que el navegador bloquee. Eso necesita red y lo cubren los controles de 2.4.

##### 2.4 Pruebas y controles negativos

**Prototipo (criterio 1, primera tarea).** Copia del proyecto y de `dev_server.py` en la carpeta temporal. Chrome sin ventana por su puerto de depuración, con la caché apagada (`Network.setCacheDisabled`). Chrome instalado: 159 según el informe de Violeta; hace falta 127 o más. Se comprueba que las dos huellas cargan y que una falsa bloquea. Si falla, la fase se detiene ahí.

**Positiva, con red (criterio 2).**
- La hoja de Font Awesome queda cargada y los iconos se ven.
- El fondo dibuja: el conteo de dibujos de B8 del piloto.
- Consola sin errores ni avisos.

**Controles con red, en copias, un defecto cada vez (criterio 3).**

| Alteración | Debe pasar |
|---|---|
| Un carácter de la huella de Font Awesome | Hoja no aplicada; la página genera y copia |
| Un carácter de la huella de Three.js | Cero dibujos, sin excepción sin capturar; la página genera y copia |
| Quitar `crossorigin` | La hoja no carga |
| Un carácter de la clave del `importmap`, con huella falsa | Three.js carga y el fondo dibuja |

Cómo se demuestra que el motivo es la huella: en el registro de red la petición recibe respuesta 200, y la consola trae el mensaje del navegador que nombra la integridad. Una petición que no llegó a salir o que no respondió no cuenta.

**Controles de la prueba permanente, sin red (criterio 5).** En copias, uno cada vez; la suite debe salir con código 1:

1. Un carácter de la huella de Font Awesome.
2. Quitar el atributo `integrity` del `<link>`.
3. Quitar `crossorigin`, y aparte cambiarlo a `use-credentials`.
4. Un carácter de la huella de Three.js.
5. Un carácter de la clave del `importmap`.
6. Quitar el bloque `integrity` entero.
7. Cambiar la URL de `imports["three"]` sin cambiar la clave.

Los puntos 2, 3 y 6 son las otras formas de escribir el mismo defecto (lección del 2026-12-04).

**Formato (criterio 6).** `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. `index.html` queda fuera del formateador en este proyecto.

##### 2.5 Cobertura de los criterios de aceptación

| Criterio de la fase 5 | Dónde lo cubre la propuesta |
|---|---|
| 1. Prototipo en Chrome | 2.4, prototipo |
| 2. Iconos, fondo y consola limpia | 2.4, positiva |
| 3. Cuatro controles con motivo comprobado | 2.4, controles con red |
| 4. Huella calculada igual a la publicada | 2.2, pasos 5 y 6 |
| 5. Suite en 0 con `sri.test.js`; alterar la hace caer | 2.3 y 2.4, controles sin red |
| 6. Deno sin diferencias ni avisos | 2.4, formato |
| Aviso de consola en navegador reciente | No se espera en Chrome 159. Si aparece, se presenta al titular, como dice el plan |

**Contra «Queda fuera»:** la propuesta no toca los otros 14 proyectos ni el portal, no da huella a `three/addons/`, no añade CSP, no cubre las tipografías de la hoja, no añade código para navegadores sin soporte y no copia librerías. Tampoco cambia los fragmentos de `CLAUDE.md` 2.3 ni la plantilla 2.14.

##### 2.6 Consecuencias

- Al subir una versión hay que cambiar tres sitios del proyecto en el mismo paso: `index.html`, `tests/sri.test.js` y `CREDITS.md`.
- Si se olvida la huella, la prueba permanente cae antes de publicar.
- Un fallo de huella en producción deja la página sin iconos o sin fondo, sin aviso a nadie.
- Sigue sin probarse en Firefox y Safari hasta que lo haga el titular.

Coste estimado, no medido: 2 a 3 horas de trabajo de agentes, 0 pesos, unos 250 bytes más en el HTML. Viabilidad (C.5): **VIABLE**.

Orden de commits sugerido: (1) `index.html`, `tests/sri.test.js` y `tests/index.html`; (2) `CREDITS.md`; (3) `CLAUDE.md`; (4) documentos de cierre.

Pregunta de aprobación sugerida: «¿Apruebas la propuesta técnica de la fase 5, SRI en `password_generator`?»

#### 3. Verificado

Sin cambios respecto al informe anterior (todo consultado el 2026-12-19): clave `integrity` del `importmap` en MDN y en la norma de HTML; Chrome 127, Firefox 138 y Safari 18 en los datos de compatibilidad de MDN y en las notas de Chrome y Firefox; CORS obligatorio en MDN; SRI solo con archivo único y versión exacta en jsDelivr.

Nuevo en esta vuelta, leído en el repositorio:

- D-14 y la fase 5 del plan, con su alcance, «Queda fuera» y criterios.
- El punto exacto de `CLAUDE.md` 2.3 para la nota (línea 150).
- La interfaz de `tests/test_runner.js` y la lista `TEST_FILES` de `tests/index.html`.

La propuesta no añade ni cambia ninguna librería ni licencia.

#### 4. Cambios en `docs/03-arquitectura.md`

Sí los hay. Texto propuesto, línea a línea. Necesita aprobación del titular antes de escribirse.

**Cambio 1. «Última actualización».** La fecha real del día en que se escriba.

**Cambio 2. Párrafo de entrada.** Donde dice:

> Este documento tiene solo la sección de calidad, creada en la fase 4 del encargo 2. El resto de la arquitectura

Diría:

> Este documento tiene la sección de calidad, creada en la fase 4 del encargo 2, y la de integridad de los recursos por CDN, de la fase 5. El resto de la arquitectura

**Cambio 3. Árbol de 1.1.** La línea de `touch_targets.test.js` pasa de `└──` a `├──`, y debajo se añade:

```
└── sri.test.js                 # Fase 5 (D-14): huellas de Font Awesome y de Three.js, crossorigin y clave del importmap, leídas de index.html
```

**Cambio 4. Final de 1.4.** Párrafo nuevo:

> `tests/sri.test.js` (fase 5, D-14) lee `../index.html` y lo analiza, sin conexión. Exige que el `<link>` de Font Awesome lleve su huella y `crossorigin="anonymous"`, que la única clave de `integrity` en el `importmap` sea idéntica a la URL de `three` y que su valor sea la huella de Three.js. Las URL y las huellas esperadas están escritas en la prueba, con su fuente; no se leen de ningún otro archivo. No comprueba que el navegador bloquee: eso necesita red (2.3).

**Cambio 5. Final de la lista de 1.8.** Viñeta nueva:

> - **Las huellas (D-14):** alterar un carácter de cada huella o de la clave del `importmap`, quitar `integrity` del `<link>` o del `importmap`, quitar o cambiar `crossorigin`, o cambiar la URL de `three` sin cambiar la clave, debe hacer caer `sri.test.js`.

**Cambio 6. Lista «No cubre» de 1.13.** Viñeta nueva:

> - **El bloqueo por huella.** La suite no usa internet, así que no ve si el navegador rechaza un archivo alterado. Se comprueba aparte, con red (2.3).

**Cambio 7. Sección nueva al final.**

> ## 2. Integridad de los recursos por CDN (SRI)
>
> Decisión D-14, fase 5. Solo este proyecto lleva huellas; `CLAUDE.md` 2.3 marca la excepción.
>
> ### 2.1 Dónde va cada huella
>
> | Recurso | Dónde | Algoritmo |
> |---|---|---|
> | Font Awesome 6.7.2 | Atributos `integrity` y `crossorigin="anonymous"` del `<link>` | SHA-512, el que publica cdnjs |
> | Three.js 0.170.0 | Clave `integrity` del `importmap`, con la URL completa de `three.module.js` | SHA-256, el que publica jsDelivr |
>
> - La clave del `importmap` debe ser idéntica a la URL de `imports["three"]`. Si difiere en un carácter no hay error: el módulo carga sin comprobarse.
> - `js/` no cambia. La huella se aplica al `import("three")` de `js/animations.js`.
> - Las huellas, su fecha y su fuente están en `CREDITS.md`.
>
> ### 2.2 Si la huella no coincide
>
> - **Font Awesome:** el navegador no aplica la hoja y faltan los iconos. Los botones conservan su texto.
> - **Three.js:** el `import()` se rechaza y `start_scene` lo absorbe. No hay fondo 3D.
> - En los dos casos la página genera y copia (CLAUDE.md 2.10), y el navegador escribe un error en la consola que no se puede silenciar.
>
> ### 2.3 Cómo se comprueba
>
> - Siempre y sin red: `tests/sri.test.js` (1.4).
> - Con red, al cambiar una huella o una versión: en una copia fuera del repositorio, con Chrome y la caché apagada, la página carga iconos y fondo sin errores, y un carácter cambiado en cada huella bloquea su recurso. Se confirma que el motivo es la huella: la petición responde y la consola nombra la integridad.
>
> ### 2.4 Al subir de versión
>
> La huella nueva se calcula sobre el archivo de la URL nueva, se compara con la que publica el CDN y se cambia en el mismo paso en `index.html`, `tests/sri.test.js` y `CREDITS.md`.
>
> ### 2.5 Lo que no cubre
>
> - Los navegadores con `importmap` pero sin su clave `integrity` (antes de Chrome 127, Firefox 138 y Safari 18): cargan Three.js sin comprobar.
> - Las tipografías que carga la hoja de Font Awesome.
> - La entrada `three/addons/`, que nadie usa.
> - Un archivo ya alterado el día en que se fijó la huella.
> - Firefox y Safari reales: pendiente del titular (sección 3 de [CONTEXTO.md](../CONTEXTO.md)).

**Al cerrar la fase**, y no antes: las líneas de 1.13 con lo comprobado al implementar, con el resultado real y su informe (lección del 2026-12-04). No las redacto ahora porque todavía no hay resultados.

#### 5. No verificado

- Comportamiento real en navegador. Lo cubre el criterio 1.
- Las dos huellas, hasta calcularlas.
- Algoritmo del campo `hash` de jsDelivr: deduzco SHA-256 por su longitud. El cálculo lo confirma o lo desmiente.
- Cabeceras CORS de los dos CDN. El script las imprime.
- Texto exacto de los mensajes de consola de Chrome ante una huella falsa. Por eso los controles piden «un mensaje que nombre la integridad» y no un texto fijo.
- Que `three.module.js` no importe otros archivos: deducido del listado de jsDelivr. Se confirma en el prototipo mirando que solo sale una petición a jsDelivr.
- Aviso de consola en navegadores sin soporte: no se puede probar con lo instalado.

#### 6. Suposiciones

- Cuatro pruebas en `sri.test.js`; el número puede cambiar sin afectar al diseño.
- La sección de `CREDITS.md` va como tabla aparte y no como columna nueva, para no ensanchar la tabla actual.
- El prototipo y los controles con red los hacen Damián y Violeta con el Chrome ya instalado.
- La sección nueva de la arquitectura lleva el número 2. O-01 sigue abierto para el resto.

#### 7. Dudas para Antonella

1. **Lectura de los valores publicados.** La autorización de descarga cubre dos URL y el criterio 4 pide comparar con lo que publica cada CDN. Opciones: (a) leer las dos API con la herramienta de lectura web, que es lo que propongo; (b) que el titular las abra en su navegador y dicte el valor; (c) dar por buenos los que leí el 2026-12-19.
2. **Texto de la arquitectura.** Opciones: (a) aprobar los siete cambios y escribirlos antes de implementar, salvo las líneas de cierre; (b) escribirlos todos al cerrar la fase.
3. **Si la huella calculada no coincide con la publicada.** Opciones: (a) detener la fase y presentarlo al titular, que es lo que propongo; (b) usar la calculada y anotarlo.

#### 8. Lecciones

- Una autorización de descarga por URL no cubre las consultas de contraste a otras URL. Cómo aplicarla: al pedir permiso para calcular una huella, pedir también cómo se leerá el valor publicado.

#### 9. Guía leída

`GUIA_PROYECTOS.md`: líneas 1 a 2007 de 2007, leída entera en la vuelta anterior de esta misma conversación; no la releí. Apliqué la sección 2 (punto 7), A.3 (principios 6 y 12), C.1, C.4, C.5, F.2, H.1 (punto 4), I.5, M.1 y M.3.

#### 10. Archivos y commits

Ninguno. Rutas que la propuesta toca al implementarse:

- `D:\Proyectos Andres\Aws Dev Layer\projects\password_generator\index.html`
- `D:\Proyectos Andres\Aws Dev Layer\projects\password_generator\tests\sri.test.js` (nuevo)
- `D:\Proyectos Andres\Aws Dev Layer\projects\password_generator\tests\index.html`
- `D:\Proyectos Andres\Aws Dev Layer\projects\password_generator\CREDITS.md`
- `D:\Proyectos Andres\Aws Dev Layer\projects\password_generator\docs\03-arquitectura.md`
- `D:\Proyectos Andres\Aws Dev Layer\projects\CLAUDE.md`

— Thiago · Arquitectura y diseño
