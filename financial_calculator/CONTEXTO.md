# CONTEXTO — Calculadora financiera

Última actualización: 2026-12-21

## 1. Qué es

Una página para resolver las cuentas de dinero de todos los días: la cuota de un préstamo con su tabla de amortización, el interés simple y compuesto, el ahorro con aportes mensuales y la conversión de tasas, con las tasas como se publican en Colombia (efectivas anuales) y los valores en pesos colombianos. No usa servidor ni cuentas; solo recuerda en el equipo los últimos valores escritos.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago.
- Último paso terminado: fases 1 a 4 hechas; de la fase 5 (cierre) está hecha la revisión técnica. Después se agregaron el favicon y el pie de copyright (ver el registro de cambios del plan).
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

Pruebas que solo se pueden hacer a mano (del cierre de la fase 5):

1. En **uno o dos celulares** (uno con iPhone si es posible): recorrer las cuatro pestañas, escribir montos con puntos y con comas, tocar **Copiar** y pegar en otra aplicación, tocar los puntos del gráfico y abrir la tabla mes a mes. Mirar que el fondo se vea fluido.
2. En **GitHub Pages**, tras publicar: abrir `https://<usuario>.github.io/projects/financial_calculator/` y comprobar que carga sin errores, con iconos y fondo, y que Copiar funciona (el portapapeles solo funciona con https).
3. Activar "reducir movimiento" en el sistema y comprobar que el fondo queda quieto.
4. **Comparar con tu banco:** calcular un crédito real tuyo y comparar la cuota. Debe coincidir salvo seguros y comisiones; si la diferencia es mayor, suele deberse a que el banco publica la tasa nominal o a que cobra cuota de manejo.

## 4. Decisiones abiertas

Ver [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md), sección «Decisiones abiertas».

## 5. Mapa de documentos

| Documento | Para qué sirve |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, alcance, fases, criterios de cierre, riesgos y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas y abiertas |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Archivos, fórmulas y formato de números |
| [docs/pruebas/](./docs/pruebas/) | Informes de prueba, uno por fecha |

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8). Antes de trabajar, leer `CLAUDE.md` de la raíz, este archivo y el plan.

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (no pudo ejecutarse). Formateador y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`. Detalle en la sección 5 de `docs/03-arquitectura.md`.

## 7. Notas técnicas que no son obvias

- Todo el cálculo vive en `js/finance.js`, en funciones puras; ver [docs/03-arquitectura.md](./docs/03-arquitectura.md).
- Las pruebas están en `tests/` desde la fase 3 del encargo 2: `finance.js` se importa tal cual y `main.js` se prueba por la página real, dentro de un `iframe` (sección 5 de la arquitectura). La prueba original de la fase 2 no se guardó como archivo.
- Three.js se importa con `import()` dentro de `animations.js`, para que su caída no rompa la calculadora.
- Tras agregar el pie de copyright, los píxeles de desplazamiento medidos en el cierre aumentan unos 30 px; en 1366×768 la pestaña Préstamo necesita 24 px de desplazamiento.
