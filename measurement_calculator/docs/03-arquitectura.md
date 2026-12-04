# Arquitectura — Calculadora de medidas (`measurement_calculator`)

Última actualización: 2026-12-04

Contenido migrado desde la sección 4 («Unidades y cálculo») y la sección 7 («Estructura de archivos») del `PLAN.md` original el 2026-12-04.

## 1. Estructura de archivos

```
measurement_calculator/
├── index.html
├── README.md
├── CONTEXTO.md
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md
├── css/
│   └── styles.css
├── js/
│   ├── main.js              # Pantalla, conversión, formato y memoria
│   ├── units.js             # Tabla de magnitudes, unidades, factores y densidades
│   └── animations.js        # Diales 3D de fondo
└── assets/
    └── icons/
        └── favicon.ico      # Agregado el 2026-10-10
```

`units.js` es un archivo de datos importado desde `main.js`, como permite CLAUDE.md 2.5. El PLAN.md original decía «Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie»; quedó superado el 2026-10-10 con el favicon.

## 2. Unidades y cálculo

### 2.1 Cómo se calcula
Cada magnitud tiene una **unidad base** y cada unidad un **factor**: cuántas unidades base vale una de ellas. Convertir es `valor × factor_origen ÷ factor_destino`. Los factores viven en `js/units.js`, en una sola tabla, para que agregar una unidad sea agregar una línea.

La **temperatura** no es proporcional (0 °C no es 0 °F), así que sus unidades llevan dos funciones, a Kelvin y desde Kelvin, en lugar de un factor.

### 2.2 Unidades por magnitud

| Magnitud | Base | Unidades |
|---|---|---|
| Longitud | metro | milímetro, centímetro, metro, kilómetro, pulgada, pie, yarda, milla, milla náutica |
| Masa | kilogramo | miligramo, gramo, kilogramo, tonelada, onza, libra, stone |
| Volumen | litro | mililitro, litro, metro cúbico, onza líquida (EE. UU.), pinta, cuarto, galón (EE. UU.), galón imperial |
| Temperatura | kelvin | Celsius, Fahrenheit, Kelvin |
| Área | metro cuadrado | cm², m², hectárea, km², pulgada², pie², acre, milla² |
| Tiempo | segundo | milisegundo, segundo, minuto, hora, día, semana, mes (30 días), año (365 días) |
| Cocina | mililitro | cucharadita (5 ml), cucharada (15 ml), taza (240 ml), onza líquida, mililitro, litro; y gramo cuando hay ingrediente |
| Velocidad | metro por segundo | m/s, km/h, mph, nudo, pie por segundo |
| Datos | byte | bit, byte, KB, MB, GB, TB (×1000), KiB, MiB, GiB, TiB (×1024) |
| Energía | julio | julio, kilojulio, caloría, kilocaloría, vatio hora, kilovatio hora, BTU |
| Presión | pascal | pascal, kilopascal, bar, milibar, psi, atmósfera, mmHg |

### 2.3 Densidades para cocina (gramos por mililitro, aproximadas)

| Ingrediente | g/ml |
|---|---|
| Agua | 1,00 |
| Leche | 1,03 |
| Aceite | 0,92 |
| Mantequilla | 0,96 |
| Miel | 1,42 |
| Harina de trigo | 0,53 |
| Azúcar | 0,85 |
| Arroz crudo | 0,80 |
| Sal fina | 1,20 |
| Cacao en polvo | 0,50 |

Son promedios de referencia: la harina tamizada pesa menos y la compacta más. La pantalla lo advierte.

### 2.4 Cómo se muestran los números
- Hasta 6 cifras significativas y sin ceros al final: 0,621371, 12,5, 1609,34.
- Siempre con el formato español (`toLocaleString("es")`), sin depender del idioma del navegador: punto para los miles y coma decimal. Como manda la ortografía española, los números de 4 cifras no llevan separador (1234,5) y desde 5 sí (12.345,6).
- Al escribir se aceptan coma o punto como decimal. Si aparecen los dos, el último es el decimal (`1.234,5` y `1,234.5` valen lo mismo); si un mismo signo se repite, separa miles (`1.234.567`). También se entiende `1e3`.
- Un signo o un punto solos son un número a medio escribir y no dan error. Un valor negativo fuera de la temperatura, o por debajo del cero absoluto, muestra un aviso y deja el resultado vacío.
- Números muy grandes o muy pequeños (más de 15 cifras o menos de 0,000001) en notación con exponente, para que no se corten.
- Al copiar se copia el número tal como se ve.
