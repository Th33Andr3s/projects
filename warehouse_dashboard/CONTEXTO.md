# CONTEXTO — Simulador 3D de un centro de distribución (`warehouse_dashboard`)

Última actualización: 2026-12-21

## 1. Qué es

Un simulador animado en 3D isométrico de un centro de distribución que empieza vacío: llegan camiones de recibo, la mercancía pasa por la bodega de stock, la reserva y el activo multinivel, y los pedidos de clientes (e-commerce, que arranca apagado) se recogen, consolidan, empacan y salen en camiones por hora de corte hacia ciudades de Colombia. Sirve para ver cómo se comporta un flujo logístico y qué pasa cuando algo falla. Todo corre en el navegador, sin servidor.

## 2. Estado actual

- Fase en curso: encargo de textos legales, con el plan aprobado por el titular el 2026-12-21; la fase 1 (reglas del repositorio y textos) se cerró el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`, y la fase 2 está autorizada desde el 2026-12-21, empezando por la propuesta técnica de Thiago.
- Último paso terminado: las fases 1 a 8 están hechas y después hubo rondas de ajustes; la última registrada es la sección original 29 (economía, productos reales, muelles y llegadas, OTD solo de entregas), del 2026-10-12 (commit da328f7). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-36). El 2026-12-07, en la fase 7 del encargo 2, se añadieron las pruebas en `tests/`, `globalThis` en lugar de `window`, el formato y el análisis con Deno y los comentarios en inglés (sección 30 de [docs/03-arquitectura.md](./docs/03-arquitectura.md)).
- Siguiente paso: la fase 2 del encargo de textos legales (`terms.html` y `privacy.html` de este proyecto): la propuesta técnica de Thiago, que el titular aprueba antes de que Damián empiece.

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

Sin registro en el PLAN.md original como lista. Lo que cada ronda dejó sin comprobar está en su apartado «Qué no se pudo comprobar», en [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7.

Hallazgos de la fase 7 del encargo 2 que quedan para una fase futura (los dos primeros, del registro de cambios del plan del 2026-12-07; el tercero, de la arquitectura 30.15): el pallet listo muestra el texto de la cubeta, «Lista para llevar» (3a); los CSV no neutralizan fórmulas (guía I.4) (4a); y mover `DOCK_PALLET_FLUSH_SECONDS` en 1 no hace caer ninguna prueba.

## 4. Decisiones abiertas

A-01 a A-04 en [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md): interpretación del OTD, umbrales de reabasto del 40 % y el 75 %, política del coordinador de recibo, y costos de compra y unidades por caja estimados.

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, pantalla, «Queda fuera», fases, riesgos, cierres y rondas de ajustes (secciones originales 11 a 29) y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas (D-01 a D-37) y abiertas (A-01 a A-04) |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Estructura de archivos, motor, entidades y máquinas de estados, flujo, configuración y diseño visual |
| [docs/pruebas/](./docs/pruebas/) | Informes de prueba, uno por fecha |

Los números de sección de esos documentos son los del `PLAN.md` original (ver la nota al inicio del plan).

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas (no necesitan conexión): desde esta carpeta, `python tests/run_tests.py`. Termina con código 0 (todo en verde), 1 (alguna falla o no se ejecutó ninguna) o 2 (tiempo agotado a los 60 s, sin Chrome o un proceso que no terminó). Para ver el detalle: `python ../dev_server.py` y abrir http://localhost:8080/tests/. Formato y análisis (CLAUDE.md 2.17): Deno 2.9.8, solo como herramienta de desarrollo, en `C:/Users/ServidorTh3Andr3s/dev_tools/deno-2.9.8/deno.exe`: `deno fmt --no-config --check js tests` y `deno lint --no-config js tests`; `tests/run_tests.py` se comprueba con `python -m py_compile tests/run_tests.py`. Detalle en la sección 30 de `docs/03-arquitectura.md`. Las pruebas de Node que registra el PLAN.md original (203 en la sección 27, más las de `economy_tests.mjs` de la sección 29) se ejecutaron fuera del repositorio y no están en él.

## 7. Notas técnicas que no son obvias

- El `config.js` de este proyecto es el de la configuración operativa, no el de Supabase de CLAUDE.md 2.9 (sección original 8).
- Los atascos de los muros son deliberados: no se resuelven solos, los resuelve quien administra cancelando el pedido que bloquea (sección original 12, «Para saber al usarlo»).
- La interfaz no usa semilla visible, pero la simulación sí usa semilla internamente para que las pruebas sean repetibles (sección original 24).
