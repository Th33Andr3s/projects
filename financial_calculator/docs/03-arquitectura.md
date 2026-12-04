# Arquitectura — Calculadora financiera

Última actualización: 2026-12-04

Migrado desde `PLAN.md` el 2026-12-04 (D-11).

## 1. Estructura de archivos

```
financial_calculator/
├── index.html
├── README.md
├── CONTEXTO.md
├── docs/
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
La fase 2 corrió una prueba automática con estos casos, calculados aparte. Se ejecuta en el navegador importando `finance.js`, y no se guarda como archivo porque CLAUDE.md 2.5 no prevé archivos de pruebas en el proyecto. Además de estos valores se comprobaron 210 combinaciones de préstamo (los abonos suman el monto, el saldo nunca sube, la tabla cierra en cero), el ahorro contra una simulación mes a mes y la ida y vuelta de todas las tasas:
- Préstamo de $ 10.000.000 al 18 % E.A. a 12 meses: tasa mensual 1,3888 %, cuota $ 910.464, total pagado $ 10.925.565 e intereses $ 925.565 (8,5 % del total), y la tabla cierra en saldo 0.
- Préstamo al 0 % de $ 1.200.000 a 12 meses: cuota $ 100.000 exactos.
- $ 1.000.000 al 10 % E.A. durante 24 meses: simple $ 200.000 de interés; compuesto $ 210.000.
- Tasa 18 % E.A. con capitalización mensual: nominal 16,67 % N.A.M.V. y mensual 1,389 %.
- Ahorro de $ 0 inicial más $ 100.000 al mes al 0 % durante 1 año: $ 1.200.000 exactos.

## 4. Cómo se muestran los números
- Dinero: `$ 1.250.000`, con punto de miles y sin decimales, siempre en formato español (`toLocaleString("es-CO")`).
- Porcentajes: hasta 2 decimales en los resultados ("16,67 %") y hasta 4 en la tasa del periodo ("1,3888 %"), con coma decimal.
- Al copiar se copia solo el número, sin símbolo ni separadores ("909661"), para pegarlo en cualquier parte.
