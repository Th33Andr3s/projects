# Arquitectura — Calculadora financiera

Última actualización: 2026-12-22

Migrado desde `PLAN.md` el 2026-12-04 (D-11).

## 1. Estructura de archivos

```
financial_calculator/
├── index.html
├── terms.html
├── privacy.html
├── README.md
├── CONTEXTO.md
├── CREDITS.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md
│   └── pruebas/             # Un informe de prueba por fecha
├── tests/                   # Pruebas de la lógica (sección 5)
├── assets/
│   └── icons/
│       └── favicon.ico
├── css/
│   └── styles.css
└── js/
    ├── main.js              # Pantalla, formato de números, gráfico y memoria
    ├── finance.js           # Fórmulas: tasas, cuota, amortización, interés y ahorro
    └── animations.js        # Barras 3D de fondo
```

`finance.js` es un archivo de lógica importado desde `main.js`, como permite CLAUDE.md 2.5. El árbol del PLAN.md original no tenía `assets/` («no hay imágenes, iconos propios ni Lottie»); `assets/icons/favicon.ico` se agregó después del cierre (ver el registro de cambios del plan). Los documentos sustituyen al `PLAN.md` desde el 2026-12-04.

## 2. Ejecución local

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

## 3. Fórmulas

Todo el cálculo vive en `js/finance.js`, funciones puras sin tocar la pantalla, para poder probarlas con valores conocidos. Las tasas se manejan como fracción (18 % es 0,18).

### 3.1 De efectiva anual a la tasa del periodo
Con `m` periodos por año (12 para meses): `i = (1 + EA)^(1/m) − 1`. Nominal anual: `NA = i × m`. Al revés: `EA = (1 + NA/m)^m − 1`.

### 3.2 Cuota fija (sistema francés)
Con monto `P`, tasa mensual `i` y `n` meses: `A = P × i / (1 − (1 + i)^−n)`. Si `i = 0`, `A = P / n`.

Tabla: cada mes, `interés = saldo × i`, `abono = A − interés`, `saldo = saldo − abono`. Total pagado `= A × n`; total de intereses `= A × n − P`.

### 3.3 Interés simple y compuesto
Con capital `P`, tasa E.A. `r` y `t` años (`meses / 12`):
- Simple: `I = P × r × t`, monto final `P + I`.
- Compuesto: monto final `M = P × (1 + r)^t`, intereses `M − P`.

### 3.4 Ahorro con aporte mensual
Con aporte inicial `P0`, aporte mensual `C` al final de cada mes, tasa mensual `i` y `n` meses:
`FV = P0 × (1 + i)^n + C × ((1 + i)^n − 1) / i`. Si `i = 0`, `FV = P0 + C × n`. Aportado `= P0 + C × n`; intereses `= FV − aportado`. Para el gráfico se evalúa en cada año (`n = 12, 24, …`).

### 3.5 Valores de comprobación
Desde la fase 3 del encargo 2 (2026-12-04), estos casos se prueban en `tests/` (sección 5).

Historial: la fase 2 original corrió una prueba automática con estos casos, calculados aparte, en el navegador e importando `finance.js`. No se guardó como archivo y no está en el repositorio. Según el `PLAN.md` original comprobó además 210 combinaciones de préstamo (los abonos suman el monto, el saldo nunca sube, la tabla cierra en cero), el ahorro contra una simulación mes a mes y la ida y vuelta de todas las tasas; esa cifra no se puede reproducir.

Los casos:
- Préstamo de $ 10.000.000 al 18 % E.A. a 12 meses: tasa mensual 1,3888 %, cuota $ 910.464, total pagado $ 10.925.565 e intereses $ 925.565 (8,5 % del total), y la tabla cierra en saldo 0.
- Préstamo al 0 % de $ 1.200.000 a 12 meses: cuota $ 100.000 exactos.
- $ 1.000.000 al 10 % E.A. durante 24 meses: simple $ 200.000 de interés; compuesto $ 210.000.
- Tasa 18 % E.A. con capitalización mensual: nominal 16,67 % N.A.M.V. y mensual 1,389 %.
- Ahorro de $ 0 inicial más $ 100.000 al mes al 0 % durante 1 año: $ 1.200.000 exactos.

## 4. Cómo se muestran los números
- Dinero: `$ 1.250.000`, con punto de miles y sin decimales. Los puntos se arman a mano en `main.js` (`group_thousands`), para no depender del idioma ni de la versión del navegador.
- Porcentajes: hasta 2 decimales en los resultados ("16,67 %") y hasta 4 en la tasa del periodo ("1,3888 %"), con coma decimal.
- Al copiar se copia solo el número, sin símbolo ni separadores ("910464"), para pegarlo en cualquier parte.

## 5. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 3 del encargo 2, D-12; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de la fase 2 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 5.1 Estructura de `tests/`

```
financial_calculator/tests/
├── index.html           # Página de resultados
├── test_runner.js       # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py         # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js       # Ayudante: abre la página real en un iframe y la maneja por sus id
├── finance.test.js      # Fórmulas de js/finance.js
├── page.test.js         # Lo que hace js/main.js: leer lo escrito, formato, avisos y copiar
├── legal_pages.test.js  # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
└── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 2 del encargo. Los dos son idénticos byte a byte en `financial_calculator`, `materials_calculator` y `measurement_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/finance.js` tal como está: son funciones puras que no tocan la pantalla.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (5.5), sin reorganizar el código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Ninguna prueba usa azar, ni depende del día ni de la zona horaria.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale (5.4). Los decimales se comparan con tolerancia relativa.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

### 5.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 5.3 Lanzador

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
- Las pruebas no necesitan internet: no cargan ninguna librería y no dependen de las que carga la página.
- Para ver el detalle de un fallo en pantalla: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

### 5.4 Qué se prueba y de dónde salen los valores

Los casos son los de la sección 3.5. Sus valores con todos los decimales, calculados aparte el 2026-12-04 con aritmética decimal de 40 cifras (Python, fuera del repositorio):

| Caso | Valor |
|---|---|
| Tasa mensual de 18 % E.A. | 0,013888430348410033 |
| Cuota de $ 10.000.000 al 18 % E.A. a 12 meses | 910.463,7672846577 |
| Total pagado | 10.925.565,207415893 |
| Total de intereses | 925.565,207415893 (8,4716 % del total) |
| Nominal anual de 18 % E.A., mes vencido | 0,1666611641809204 |
| Compuesto: $ 1.000.000 al 10 % E.A., 24 meses | 1.210.000 exactos |
| Ahorro: $ 1.000.000 inicial y $ 200.000 al mes, 12 % E.A., 5 años | 17.830.595,853265402 |

`tests/finance.test.js` comprueba además:

- **Casos exactos:** préstamo al 0 % ($ 1.200.000 a 12 meses da $ 100.000) y ahorro al 0 % ($ 100.000 al mes durante 1 año da $ 1.200.000).
- **Invariantes del préstamo,** sobre una rejilla fija de montos, tasas y plazos escrita en el archivo: los abonos suman el monto, el saldo nunca sube y la última fila cierra en 0 exacto.
- **Ahorro** contra una simulación mes a mes escrita en la prueba, que no usa la fórmula.
- **Tasas:** ida y vuelta de los tres tipos con las cuatro capitalizaciones.
- **Interés simple** con un tiempo que no es un año entero, para que la prueba solo pase si el tiempo entra en la cuenta.

`tests/page.test.js` comprueba, por la página:

- Montos escritos como `10.000.000`, `1,250,000`, `1.250` (miles) y `1250,5` (decimal), y que al salir del campo se ordenan con puntos y sin centavos.
- Avisos por valor negativo, texto que no es número, plazo 0 y topes; con un campo vacío, el resultado queda vacío y sin aviso.
- El formato de lo que se muestra: `$ 910.464`, `8,5 %`, `16,67 %` y `1,3888 %`.
- Lo que se copia: la cuota como `910464` y la tabla con columnas separadas por tabulaciones.

### 5.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan el evento `input` o `change` y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de formato hecho a propósito obliga a cambiar la prueba.
- **No dependen de lo guardado:** cada prueba escribe todos los campos que usa.
- **`localStorage`:** la página bajo prueba escribe su clave. El ayudante guarda el valor que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 5.6 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **`finance.js`:** en la cuota, `** -months` por `** -(months + 1)`; en el interés simple, quitar `* years`.
- **`main.js`:** en `parse_money`, `fraction.length === 3` por `fraction.length === 2`.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

### 5.7 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 7 usos (6 en `animations.js` y 1 en `main.js`), que el análisis marcaba con 8 avisos (7 de `no-window` y 1 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- No hay ninguna excepción de formato.

### 5.8 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis` y de las variables sin usar, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 5.9 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- No son comentarios y no se traducen: los mensajes y etiquetas en español de `main.js`. Tampoco se toca el espacio duro de la constante `NBSP`.

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 5.8. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
4. El formato y el análisis de 5.7 siguen sin diferencias ni advertencias.

### 5.10 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 5.8.

### 5.11 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 5.4 y el control negativo de 5.6.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- La página real se deja manejar dentro de un `iframe` y el lanzador da código 0 con todo en verde.
- Los tres defectos de 5.6 hacen salir al lanzador con código 1, uno cada vez.
- El paquete minificado es idéntico antes y después de formatear.
- Con `globalThis` y lo que indica 5.7, el análisis termina sin advertencias.
- Sustituir el portapapeles dentro del `iframe` permite leer lo que se copia: la cuota y la tabla.
- Con los nombres de los CDN desviados en Chrome, las pruebas pasan igual.

Comprobado al implementar (fase 3 del encargo 2, cerrada el 2026-12-04). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **La traducción de los comentarios, en tres de las cuatro comprobaciones de 5.9** (informe del 2026-12-04 y su vuelta 1): el paquete minificado idéntico, con su control negativo, y el `index.html` y el `css/` iguales sin comentarios; ningún comentario en español; y el formato y el análisis sin diferencias ni advertencias.

Sin mención propia en los informes. No se da por comprobado:

- Ningún punto de la lista.

Sigue sin comprobar:

- **La fidelidad de la traducción** (comprobación 3 de 5.9). En este proyecto el diff de comentarios se leyó por muestreo, no completo (informe del 2026-12-04, sección 4, y su vuelta 1).
- **Las pruebas sin conexión real, desconectando la red.** Solo se ejecutaron con los nombres externos bloqueados en Chrome, y pasan (informe del 2026-12-04). Es un pendiente del titular: ver el cierre de la fase 3 del encargo 2 en la sección 7 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).

## 6. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 6.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Calculadora financiera», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 6.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 6.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 8,46 | 8,89 |

### 6.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 5.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 6.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión y las páginas usan los colores oscuros de la web: sin fondos, el papel podría salir con texto claro. Es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
