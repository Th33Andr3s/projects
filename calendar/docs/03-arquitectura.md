# Arquitectura — Calendario

Última actualización: 2026-12-04

Contenido tomado del `PLAN.md` original (secciones 4, 6 y 8), con su redacción. Las secciones conservan su número original para que las referencias del código (`js/dates.js` y `js/events.js` citan «PLAN.md, sección 4.4») sigan encontrando su texto aquí.

## 4. Reglas de fechas

Toda la lógica de fechas vive en `js/dates.js` como funciones puras, y la de eventos (guardar, repetir, exportar) en `js/events.js`. Ninguna toca la pantalla, para poder probarlas con valores conocidos.

### 4.1 Cuadrícula del mes
- Con la semana en lunes, el primer día de la cuadrícula es el lunes anterior o igual al día 1 del mes; siempre se generan 42 días (seis semanas).
- La fecha es un texto `AAAA-MM-DD`. Sumar días, comparar y saber el día de la semana se hace con `Date` construido con año, mes y día por separado (hora local), nunca con `new Date("AAAA-MM-DD")`, que lo interpreta en UTC.
- "Hoy" se calcula con la fecha local del equipo al cargar y se vuelve a leer al volver a la pestaña (`visibilitychange`), por si la página quedó abierta de un día para otro.

### 4.2 Festivos de Colombia (Ley 51 de 1983)
- **Fijos:** 1 de enero (Año Nuevo), 1 de mayo (Día del Trabajo), 20 de julio (Independencia), 7 de agosto (Batalla de Boyacá), 8 de diciembre (Inmaculada Concepción), 25 de diciembre (Navidad).
- **Se pasan al lunes siguiente** si no caen en lunes: 6 de enero (Reyes Magos), 19 de marzo (San José), 29 de junio (San Pedro y San Pablo), 15 de agosto (Asunción de la Virgen), 12 de octubre (Día de la Raza), 1 de noviembre (Todos los Santos), 11 de noviembre (Independencia de Cartagena).
- **Según la Pascua** (domingo de Pascua calculado con el algoritmo de Meeus): Jueves Santo (Pascua − 3), Viernes Santo (Pascua − 2), Ascensión (Pascua + 43, ya en lunes), Corpus Christi (Pascua + 64, lunes) y Sagrado Corazón (Pascua + 71, lunes).
- Son 18 festivos al año. En los años en que el Sagrado Corazón cae el mismo lunes que San Pedro y San Pablo (20 de los 111 años entre 1990 y 2100, por ejemplo 2025 y 2030) quedan 17 días distintos y el día muestra los dos nombres juntos. La tabla está en un solo lugar por si cambia la ley.

### 4.3 Repeticiones
- Un evento con repetición aparece en su fecha original y en cada semana, mes o año siguiente. Cada mes: el mismo día del mes; si el mes no tiene ese día (31), ese mes no aparece. Cada año: la misma fecha; un 29 de febrero solo aparece en años bisiestos.
- Para dibujar un mes o la lista de próximos se piden las apariciones de cada evento dentro de un rango de fechas; no se guardan copias.

### 4.4 Valores de comprobación
La fase 2 corre una prueba automática con estos casos, calculados aparte:
- Octubre de 2026 empieza en jueves: la cuadrícula arranca el lunes 28 de septiembre y termina el domingo 8 de noviembre (42 días).
- Festivos de 2026 (Pascua el 5 de abril): 1 y 12 de enero, 23 de marzo, 2 y 3 de abril, 1 y 18 de mayo, 8, 15 y 29 de junio, 20 de julio, 7 y 17 de agosto, 12 de octubre, 2 y 16 de noviembre, 8 y 25 de diciembre. Dieciocho en total.
- Pascua de otros años: 20 de abril de 2025, 28 de marzo de 2027.
- Un evento mensual el 31 de enero aparece el 31 de marzo y no aparece en febrero ni en abril. Uno anual el 29 de febrero de 2024 aparece en 2028 y no en 2026. Uno semanal el lunes 5 de octubre de 2026 aparece el 12, el 19 y el 26.

## 6. Diseño visual y animación

- Fondo oscuro neutro con un acento azul para la pestaña activa, el día de hoy, el botón principal y el contorno del día elegido. Buen contraste en todo (WCAG AA, 4,5 a 1 en textos; 3 a 1 en puntos, bordes y foco). El contorno de foco es ámbar, para no confundirse con el azul del acento.
- Tarjeta central de hasta 560 px de ancho en celular y tableta. **A partir de 900 px de ancho**, la tarjeta crece hasta 960 px y la vista Mes pone la cuadrícula a la izquierda y el detalle del día a la derecha, para que el calendario entero quepa sin desplazarse en un portátil.
- Celdas de la cuadrícula de al menos 44 px de alto en celular, para tocarlas con el dedo. Los seis colores de evento se eligen para distinguirse entre sí sobre el fondo oscuro y para que ninguno se confunda con el del festivo ni con el acento.
- **Animación 3D (Three.js):** hojas finas y translúcidas azules, con una franja arriba y una cuadrícula de días, como páginas sueltas de un calendario, que flotan y giran despacio detrás de la tarjeta (9 en pantallas pequeñas y 20 en las grandes) y hacen un leve destello cuando se guarda o se borra un evento o se importa un respaldo. No destellan al cancelar, al cambiar de mes o de pestaña, ni si el guardado falla por errores en el formulario. Decorativa: la página funciona igual si no carga. Three.js se importa con `import()` dentro de `animations.js`, como en las calculadoras.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, tope de 30 cuadros por segundo, `pixelRatio` máximo 2, se ajusta al cambiar el tamaño, se pausa con la pestaña oculta y con `prefers-reduced-motion` se queda quieta.

## 8. Estructura de archivos del proyecto

```
calendar/
├── index.html
├── README.md
├── CONTEXTO.md              # Estado y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md   # Este documento
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Pantalla: pestañas, cuadrícula, detalle, diálogo, lista, respaldo
│   ├── dates.js             # Cuadrícula del mes, festivos de Colombia y formato de fechas
│   ├── events.js            # Guardar y cargar eventos, repeticiones, exportar e importar
│   └── animations.js        # Hojas 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Favicon de la marca (CLAUDE.md 2.16)
```

El árbol original listaba `PLAN.md` y no tenía `assets/`. Se actualizó en la migración del 2026-12-04 (D-14): `CONTEXTO.md` y `docs/` sustituyen a `PLAN.md`, y `assets/icons/favicon.ico` existe desde la «Actualización posterior: favicon y copyright» que el propio `PLAN.md` registró (`01-plan-de-trabajo.md`, sección 6).

El `PLAN.md` decía: «`dates.js` y `events.js` son archivos de lógica importados desde `main.js`, como permite CLAUDE.md 2.5. Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie.» La segunda frase quedó superada al agregar el favicon.
