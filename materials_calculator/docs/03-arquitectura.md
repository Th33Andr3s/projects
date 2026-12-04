# Arquitectura — Calculadora de materiales (`materials_calculator`)

Última actualización: 2026-12-04

Viene de las secciones «Cómo se calcula» y «Estructura de archivos del proyecto» del `PLAN.md` original, migrado el 2026-12-04 (D-11). El stack está en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md) (D-01).

## 1. Cómo se calcula

Todo el cálculo vive en `js/materials.js`, funciones puras sin tocar la pantalla, para probarlas con valores conocidos. Las tablas de este apartado son los valores iniciales; están en ese archivo con su fuente anotada.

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

Se usa 1:4 para la pega y el pañete, que es lo habitual.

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
├── README.md
├── CONTEXTO.md              # Estado actual y cómo retomar
├── docs/
│   ├── 01-plan-de-trabajo.md
│   ├── 02-decisiones-tecnicas.md
│   └── 03-arquitectura.md   # Este documento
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

Nota de la migración: el árbol del `PLAN.md` original decía «Sin carpeta `assets/`: no hay imágenes, iconos propios ni Lottie» y listaba `PLAN.md`. Después se agregó `assets/icons/favicon.ico` (sección «Actualización posterior» del plan) y el 2026-12-04 `CONTEXTO.md` y `docs/` reemplazaron a `PLAN.md`; el árbol de arriba muestra los archivos que hay hoy. El proyecto no tiene `tests/` ni `CREDITS.md`, que 2.5 pide (auditoría del repositorio del 2026-12-04); quedan fuera de esta migración. `CREDITS.md` se agregó el 2026-12-04 (encargo 2, fase 1).
