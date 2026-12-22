# Arquitectura — Calculadora de materiales (`materials_calculator`)

Última actualización: 2026-12-22

Viene de las secciones «Cómo se calcula» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-11). El stack está en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-01).

## 1. Cómo se calcula

Todo el cálculo vive en `js/materials.js`, funciones puras sin tocar la pantalla, para probarlas con valores conocidos. Las tablas de este apartado son los valores iniciales; están en ese archivo como valores de referencia habituales.

### 1.1 Muro
- Área neta `= largo × alto − vanos`.
- Piezas por m² `= 1 / ((largo_pieza + junta) × (alto_pieza + junta))`, con la cara que queda a la vista y junta de 1,5 cm.
- Mortero de pega por m² `= espesor_muro − piezas_por_m² × volumen_que_ocupa_la_pieza_en_el_muro` (para las piezas huecas solo cuentan las juntas, no se rellenan las celdas).
- Totales `= área × (por m²) × (1 + desperdicio)`. El mortero se convierte a cemento y arena con la dosificación 1:4.

| Pieza | Cara a la vista (cm) | Espesor del muro (cm) | Piezas por m² (calculadas) | Mortero por m² (calculado) |
|---|---|---|---|---|
| Ladrillo tolete común | 25 × 6,5 | 12 | 47,2 | 0,028 m³ |
| Bloque de arcilla n.º 4 | 30 × 20 | 10 | 14,8 | 0,011 m³ |
| Bloque de arcilla n.º 5 | 33 × 23 | 12 | 11,8 | 0,012 m³ |
| Bloque de concreto de 10 | 40 × 20 | 10 | 11,2 | 0,010 m³ |
| Bloque de concreto de 15 | 40 × 20 | 15 | 11,2 | 0,016 m³ |

Estas cifras salen de las dos fórmulas de arriba (el mortero por m² es `espesor × (1 − piezas por m² × largo × alto de la pieza)`, es decir, las juntas en todo el espesor del muro); en `materials.js` se calculan, no se escriben a mano. Para bloques huecos eso da un poco más de mortero del que gasta una pega solo sobre las paredes de la pieza, lo que va del lado de comprar de más.

### 1.2 Mortero (pega y pañete)

Por metro cúbico de mortero:

| Dosificación | Cemento (bultos de 50 kg) | Arena (m³) |
|---|---|---|
| 1:3 | 10 | 1,00 |
| 1:4 | 8 | 1,10 |
| 1:5 | 6,5 | 1,15 |

Se usa 1:4 para la pega y el pañete, que es lo habitual. Es la única dosificación de mortero que está en `materials.js` (`MORTAR_1_4`); las filas 1:3 y 1:5 son de referencia y el código no las usa.

### 1.3 Concreto

Volumen `= largo × ancho × alto × cantidad × (1 + desperdicio)`. Por metro cúbico de concreto:

| Dosificación | Uso habitual | Cemento (bultos) | Arena (m³) | Grava (m³) | Agua (L) |
|---|---|---|---|---|---|
| 1:2:3 | Losas, columnas, vigas (≈ 21 MPa, 3000 psi) | 8,5 | 0,55 | 0,80 | 190 |
| 1:2:4 | Vigas y zapatas corrientes (≈ 17,5 MPa, 2500 psi) | 7 | 0,55 | 0,90 | 180 |
| 1:3:5 | Pisos pobres y solados (≈ 14 MPa) | 5 | 0,60 | 0,95 | 170 |

### 1.4 Pañete y pintura
- Pañete: volumen `= área × espesor × (1 + desperdicio)`, convertido a cemento y arena con 1:4.
- Pintura: galones `= área × manos / rendimiento × (1 + desperdicio)`, redondeado hacia arriba. 1 cuñete = 5 galones.

### 1.5 Piso
- Piezas `= área × (1 + desperdicio) / (largo_baldosa × ancho_baldosa)`, redondeado hacia arriba. Cajas `= área × (1 + desperdicio) / m²_por_caja`, hacia arriba.
- Pegante: 5 kg por m² para baldosas de hasta 33 cm y 6 kg por m² para más grandes, en bultos de 25 kg.
- Boquilla (kg por m²) `= (A + B) / (A × B) × espesor × junta × 1,6`, con A y B los lados de la baldosa en mm, el espesor y la junta en mm (fórmula habitual de los fabricantes), más el desperdicio.

Los valores de comprobación de estas fórmulas están en [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5.

## 2. Estructura de archivos del proyecto

```
materials_calculator/
├── index.html
├── terms.html
├── privacy.html
├── README.md
├── CONTEXTO.md              # Estado actual y cómo retomar
├── CREDITS.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   ├── 03-arquitectura.md   # Este documento
│   └── pruebas/             # Un informe de prueba por fecha
├── tests/                   # Pruebas de la lógica (sección 3)
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Pantalla, formato de números, lista de compras y memoria
│   ├── materials.js         # Tablas de obra y fórmulas de cada trabajo
│   └── animations.js        # Bloques 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Favicon de la marca (CLAUDE.md 2.16)
```

`materials.js` es un archivo de lógica importado desde `main.js`, como permite CLAUDE.md 2.5.

Nota de la migración: el árbol del `PLAN.md` original decía «Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie» y listaba `PLAN.md`. Después se agregó `assets/icons/favicon.ico` (sección «Actualización posterior» del plan) y el 2026-12-04 `CONTEXTO.md` y `docs/` reemplazaron a `PLAN.md`; el árbol de arriba muestra los archivos que hay hoy. Al migrar, el proyecto no tenía `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04). `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1) y `tests/`, en la fase 3 del mismo encargo (sección 3).

## 3. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-04 (fase 3 del encargo 2, D-12; cada decisión está en el registro de cambios de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md)). El método es el de la fase 2 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos.

### 3.1 Estructura de `tests/`

```
materials_calculator/tests/
├── index.html           # Página de resultados
├── test_runner.js       # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py         # Lanzador: ejecuta la página sin abrir un navegador a mano
├── page_driver.js       # Ayudante: abre la página real en un iframe y la maneja por sus id
├── materials.test.js    # Tablas y fórmulas de js/materials.js
├── page.test.js         # Lo que hace js/main.js: leer lo escrito, redondeo hacia arriba, avisos y copiar
├── legal_pages.test.js  # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, desborde, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, desborde
└── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 2 del encargo. Los dos son idénticos byte a byte en `financial_calculator`, `materials_calculator` y `measurement_calculator`. El lanzador toma el nombre del proyecto de su carpeta, sin llevarlo escrito.
- Las pruebas importan `../js/materials.js` tal como está: son funciones puras que no tocan la pantalla.
- `js/main.js` no exporta nada y arranca al cargarse, así que no se puede importar. Se prueba por la página real (3.5), sin reorganizar el código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Ninguna prueba usa azar, ni depende del día ni de la zona horaria.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y se anota de dónde sale (3.4). Los decimales se comparan con tolerancia relativa.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

### 3.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 3.3 Lanzador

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

### 3.4 Qué se prueba y de dónde salen los valores

Los casos son los valores de comprobación de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md), sección 5, y la tabla de la sección 1.1. Sus valores sin redondear, calculados aparte el 2026-12-04 con fracciones exactas (Python, fuera del repositorio):

| Caso | Valores |
|---|---|
| Muro de 5 × 2,4 m, tolete, 5 % | 12 m²; 594,3396 piezas; 0,353038 m³ de mortero; 2,824302 bultos; 0,388342 m³ de arena |
| Columna de 0,3 × 0,3 × 3 m, 4 piezas, 1:2:3, 5 % | 1,134 m³; 9,639 bultos; 0,6237 m³ de arena; 0,9072 m³ de grava; 215,46 L de agua |
| Pañete de 40 m² a 1,5 cm, 10 % | 0,66 m³; 5,28 bultos; 0,726 m³ de arena |
| Pintura de 40 m², 2 manos, 35 m² por galón, 10 % | 2,514286 galones |
| Piso de 20 m², baldosa 33 × 33, 8 mm, junta 3 mm, 1,5 m² por caja, 10 % | 202,0202 piezas; 14,6667 cajas; 4,4 bultos de pegante; 5,12 kg de boquilla (0,232727 kg por m²) |

Piezas y mortero por m², con más decimales que la tabla de 1.1:

| Pieza | Piezas por m² | Mortero por m² (m³) |
|---|---|---|
| Ladrillo tolete común | 47,169811 | 0,028019 |
| Bloque de arcilla n.º 4 | 14,765596 | 0,011406 |
| Bloque de arcilla n.º 5 | 11,830819 | 0,012245 |
| Bloque de concreto de 10 | 11,207621 | 0,010339 |
| Bloque de concreto de 15 | 11,207621 | 0,015509 |

`tests/materials.test.js` comprueba además:

- **Pegante:** una baldosa de 33 cm usa 5 kg por m²; una de 45 y una de 20 × 60 usan 6.
- **Vanos:** restan del área del muro. **Desperdicio 0:** da la cantidad justa.
- Las tres dosificaciones de concreto contra la tabla de 1.3.

`tests/page.test.js` comprueba, por la página:

- **Redondeo hacia arriba:** 594,3 piezas se muestran como 595 y 2,8 bultos como 3, con el cálculo sin redondear entre paréntesis.
- **Un entero no sube:** un caso en que la cuenta en coma flotante da un entero más un residuo (por ejemplo, `12 × 1,05 / 0,63` da `20,000000000000004`) se muestra como ese entero.
- Singular y plural de cada presentación, la boquilla a décimas y la arena con dos decimales.
- Avisos por valor que no sirve y por vanos mayores que el muro.
- La lista de compras que se copia, en las cuatro pestañas.

### 3.5 Pruebas por la página real

`tests/page_driver.js` abre `../index.html` en un `iframe` dentro de la página de pruebas. Las pruebas escriben en los campos por su `id`, lanzan el evento `input` o `change` y leen el resultado en pantalla. Así se prueba `js/main.js` por lo que la persona ve, sin exportar ni mover ninguna función.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de formato hecho a propósito obliga a cambiar la prueba.
- **No dependen de lo guardado:** cada prueba escribe todos los campos que usa.
- **`localStorage`:** la página bajo prueba escribe su clave. El ayudante guarda el valor que había antes de abrir el `iframe` y lo repone al terminar. Con el lanzador no hace falta: usa un perfil temporal y un puerto distinto en cada corrida.
- **Portapapeles:** `element.click()` no cuenta como gesto de la persona. La prueba sustituye `navigator.clipboard.writeText` dentro del `iframe` por una función que guarda el texto, y comprueba qué se copia.
- El `iframe` carga también Font Awesome y Three.js, como la página real. Las pruebas no los usan y pasan aunque no carguen.

### 3.6 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con código 1:

- **`materials.js`:** la junta `WALL_JOINT_CM` de 1,5 a 1; la densidad de la boquilla `GROUT_DENSITY_KG_PER_LITER` de 1,6 a 1,5.
- **`main.js`:** en `round_up`, `Math.ceil` por `Math.round`.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

### 3.7 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres.
- No se desactiva ninguna regla de análisis.
- `tests/run_tests.py` queda fuera de Deno, que no trata Python. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 7 usos (6 en `animations.js` y 1 en `main.js`), que el análisis marcaba con 8 avisos (7 de `no-window` y 1 de `no-window-prefix`). En una página los dos nombres son el mismo objeto.
- El análisis marcaba además una variable sin usar (`no-unused-vars`): `piece_key`, en la desestructuración de `get_wall_text` de `main.js` (línea 327 antes del formato). Se quita de esa línea. `wall_result` la sigue guardando: no se toca (decisión del titular, 2026-12-04).
- No hay ninguna excepción de formato.

### 3.8 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato y en el de traducción de comentarios de `js/`.
- No vale para el commit de `globalThis` y de las variables sin usar, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas y la página.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 3.9 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2).

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- No son comentarios y no se traducen: los textos `usage` de `CONCRETE_MIXES` en `materials.js` y los mensajes y etiquetas en español de `main.js`. Tampoco se toca la constante `NBSP`: su nombre anuncia un espacio duro, pero hoy guarda un espacio normal (hallazgo H-mat-2, que se corregirá en otra fase).

Cómo se verifica:

1. **El código no cambió.** En `js/`, con la comprobación de 3.8. En `index.html` y `css/`, quitando los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
4. El formato y el análisis de 3.7 siguen sin diferencias ni advertencias.

### 3.10 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis`, y la variable sin usar de `main.js`.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 3.8.

### 3.11 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio. Las pruebas a mano siguen en la sección 3 de [CONTEXTO.md](../CONTEXTO.md).
- **La consola de la página y el fondo 3D.** Se revisan aparte, al probar la fase.
- **La cobertura.** No se mide; la suplen la lista de 3.4 y el control negativo de 3.6.

Comprobado el 2026-12-04, antes de implementar, con prototipos temporales fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- La página real se deja manejar dentro de un `iframe` y el lanzador da código 0 con todo en verde.
- Los tres defectos de 3.6 hacen salir al lanzador con código 1, uno cada vez.
- El paquete minificado es idéntico antes y después de formatear.
- Con `globalThis` y lo que indica 3.7, el análisis termina sin advertencias.

Comprobado al implementar (fase 3 del encargo 2, cerrada el 2026-12-04). El detalle está en los informes de [docs/pruebas/](./pruebas/):

- **Las pruebas con la red emulada.** Con Chrome sin resolver nombres externos, salvo `localhost`, pasaron las 123 pruebas que tenían entonces los tres proyectos de la fase (informe del 2026-12-04, secciones 1 y 4). Las 6 pruebas que este proyecto ganó después no se repitieron así.
- **La traducción de los comentarios: comprobaciones 1, 2 y 4 de 3.9.** El paquete minificado es idéntico tras traducir, y `index.html` y `css/styles.css` sin comentarios también; no queda español en los comentarios; el formato y el análisis terminan con código 0 (informe del 2026-12-04, sección 1, y su vuelta 1).

Sin mención propia en los informes. No se da por comprobado:

- **Sustituir el portapapeles para leer la lista de compras que se copia.** `tests/page.test.js` tiene una prueba por pestaña y la suite pasa (43 de 43, vuelta 1), pero ningún informe nombra esta comprobación.

Sigue sin comprobar:

- **Las pruebas con la red desconectada de verdad.** Es un pendiente del titular: ver el cierre de la fase 3 del encargo 2 en la sección 8 de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md).
- **La comprobación 3 de 3.9: leer completa la traducción.** El diff de este proyecto se leyó por muestreo (informe del 2026-12-04, sección 4, y su vuelta 1, sección 4).

## 4. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 4.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto.
- Marcado: `main` con la clase `page` y dentro un `article` con las clases `card` y `legal_card`, las que ya trae la hoja.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Calculadora de materiales», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas. `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 4.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 4.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 13,92 | 7,32 | 7,19 | 8,46 |

### 4.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 3.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: sin desborde horizontal, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador).
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001): sin desborde horizontal. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora; la prueba espera a que terminen las transiciones y comprueba que la letra se duplicó, para no medir en vacío.
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 4.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión y las páginas usan los colores oscuros de la web: sin fondos, el papel podría salir con texto claro. Es una hipótesis leída en el CSS, no probada. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (`.legal_links a` y `.legal_card a`); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
