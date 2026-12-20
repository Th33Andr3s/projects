# Informe de Damián — Fase 9, vuelta 1 (E-012 y O-1)

Fecha: 2026-12-20. Proyecto: `password_generator`. Rama `main`, sin push.

## 1. Errores corregidos

| Error | Estado | Commit | Prueba que lo cubre |
|---|---|---|---|
| E-012: `text-shadow`, `caret-color`, `fill` con `red` y `font-size: large` no hacían caer la suite | Corregido | ver sección 6 | Las reglas de colores y de palabras de tamaño de `tests/styles.test.js` y su aplicación al CSS real |
| O-1 (decidida por el titular): `index.html` no se leía | Corregido | ver sección 6 | «index.html no tiene atributos style ni bloques style» y su regla |

Cambios en `tests/styles.test.js`:
- **Colores:** la regla pasa de «estas propiedades llevan color» a «estas propiedades no llevan color» (`NON_COLOR_PROPERTIES`, 45 propiedades). Cualquier otra propiedad solo puede escribir `var(--…)` y las palabras permitidas (`solid`, `dashed`, `transparent`, `none`, `circle`, `at`, `radial-gradient`, `inherit`). Una propiedad nueva con palabra clave obliga a añadirla a la lista a sabiendas. Incluye las propiedades personalizadas fuera de `:root`.
- **Tamaños con palabra:** regla nueva con `xx-small` a `xxx-large`, `smaller`, `larger`, `thin` y `thick` (`medium` y `large` incluidas), en cualquier propiedad fuera de `:root`.
- **`index.html`:** lo lee como texto, con `DOMParser`, y exige cero elementos con atributo `style` y cero bloques `<style>`; exige también que enlace `./css/styles.css`, para que la regla no lea una página vacía.
- Cada regla lleva casos que debe marcar y casos que debe dejar pasar (por ejemplo `data-style`, `class="style"`, `font-variant: small-caps`).

## 2. Comprobado

- Suite: `PASS 138/138` (4 pruebas nuevas en `styles.test.js`, que pasa de 7 a 11; no medí el total anterior, Violeta anotó 133). `deno fmt --check` 21 archivos y `deno lint` 19 archivos, sin diferencias ni advertencias.
- Control negativo, una alteración cada vez, en copia completa fuera del repositorio, con el lanzador. Sin alterar: código 0, `PASS 138/138`. Las 14 alteraciones dieron código 1:

| Alteración | Prueba que cayó (además de las que el cambio visual hizo caer) |
|---|---|
| `text-shadow: 0 0 var(--space_2) red` en `.card_header` | palabras de color en el CSS |
| `text-shadow: var(--shadow_card) red` (sin dígitos) | palabras de color |
| `caret-color: red` en `.length_input` | palabras de color |
| `fill: red` en `.fa-lock` | palabras de color |
| `stroke: red` | palabras de color |
| `text-decoration-color: red` | palabras de color |
| `font-size: large` en `.page_subtitle` | medidas con palabra (y 3 pruebas de Violeta de la página real) |
| `font-size: medium` en `.privacy_note` | medidas con palabra (y las de Violeta) |
| `border: thick solid …` en `.card` | medidas con palabra; palabras de color (y las de Violeta) |
| `font-variant: small-caps` (propiedad nueva con palabra) | palabras de color |
| `style="margin-top: var(--space_2)"` en el subtítulo, sin cambiar el aspecto | `index.html` sin style |
| `style=""` en el `h1` | `index.html` sin style |
| `<style></style>` vacío en `<head>` | `index.html` sin style |
| `<style>` con una regla que repite la vigente | `index.html` sin style |

Las cuatro alteraciones de Violeta (`text-shadow`, `caret-color`, `fill`, `font-size: large`) están entre ellas y ahora dan código 1.

## 3. No verificado

- Que `NON_COLOR_PROPERTIES` sea completa para propiedades futuras: es una lista cerrada a propósito; una propiedad nueva con palabra clave hará caer la prueba hasta que se añada.
- Estilos que escribe el JavaScript sobre un elemento (`element.style`): no se leen, ni antes ni ahora.
- Solo Chrome sin ventana.

## 4. Suposiciones

1. Elegí la lista cerrada de propiedades sin color (fallar si no está) y no la abierta de propiedades con color, porque es la que Violeta recomendó («mirar todas las propiedades salvo una lista corta»). El coste es que una propiedad nueva con una palabra obliga a tocar la lista.
2. `thin` y `thick` cuentan como palabras de tamaño (anchos de borde), aunque la orden nombraba solo «tamaños escritos con palabra».
3. Un `style` en un `<svg>` de `index.html` también cuenta como atributo style.

## 5. Para poner al día en la arquitectura (no la toqué)

1.4: la viñeta de colores con nombre (ahora «todas las propiedades salvo las de una lista sin color»), una viñeta nueva de palabras de tamaño y otra de `index.html`, y el final «Tampoco lee `index.html`», que ya no es cierto. 1.8: las alteraciones de arriba. 1.13: las pruebas de `styles.test.js` son 11, no 7.

## 6. Commits locales

| Hash | Mensaje |
|---|---|
| `dec7202` | test(password_generator): styles.test.js vigila todas las propiedades con color, las medidas con palabra y los estilos de index.html (e-012, o-1, fase 9) |

Procesos: ninguno abierto; el programa del control negativo terminó (`DONE`) y borró su copia. Guía leída: la entera (1 a 2006) en la primera entrega de esta sesión; no la releí.

— Damián · Desarrollo
