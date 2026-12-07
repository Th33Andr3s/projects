# CONTEXTO — Simulador 3D de un centro de distribución (`warehouse_dashboard`)

Última actualización: 2026-12-07

## 1. Qué es

Un simulador animado en 3D isométrico de un centro de distribución que empieza vacío: llegan camiones de recibo, la mercancía pasa por la bodega de stock, la reserva y el activo multinivel, y los pedidos de clientes (e-commerce, que arranca apagado) se recogen, consolidan, empacan y salen en camiones por hora de corte hacia ciudades de Colombia. Sirve para ver cómo se comporta un flujo logístico y qué pasa cuando algo falla. Todo corre en el navegador, sin servidor.

## 2. Estado actual

- Fase en curso: ninguna.
- Último paso terminado: las fases 1 a 8 están hechas y después hubo rondas de ajustes; la última registrada es la sección original 29 (economía, productos reales, muelles y llegadas, OTD solo de entregas), del 2026-10-12 (commit da328f7). El 2026-12-04 la documentación se migró desde `PLAN.md` (D-36).
- Siguiente paso: sin registro en el PLAN.md original.

### Estado de la cadena

| Campo | Valor |
|---|---|
| Paso actual | Fase 7 del encargo 2, vuelta 1 probada: E-001, E-002 y E-003 corregidos; quedan el flujo largo en 3 h (contra 6a), E-005 y E-006 (Bajos). Informe en `docs/pruebas/2026-12-07-encargo-2-fase-7-vuelta-1.md` |
| Vuelta | 1 |
| «Va» pendiente | Segunda vuelta de corrección de la fase 7 (flujo largo a 4 h, E-005 y E-006) |
| Último agente lanzado | Violeta (vuelta 1) |
| Fecha | 2026-12-07 |

## 3. Pendiente del titular

Sin registro en el PLAN.md original como lista. Lo que cada ronda dejó sin comprobar está en su apartado «Qué no se pudo comprobar», en [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md), sección 7.

## 4. Decisiones abiertas

A-01 a A-04 en [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md): interpretación del OTD, umbrales de reabasto del 40 % y el 75 %, política del coordinador de recibo, y costos de compra y unidades por caja estimados.

## 5. Mapa de documentos

| Documento | Para qué |
|---|---|
| [README.md](./README.md) | Qué es y cómo se ejecuta en local |
| `CONTEXTO.md` | Este archivo: estado y cómo retomar |
| [docs/01-plan-de-trabajo.md](./docs/01-plan-de-trabajo.md) | Visión, pantalla, «Queda fuera», fases, riesgos, cierres y rondas de ajustes (secciones originales 11 a 29) y registro de cambios |
| [docs/02-decisiones-tecnicas.md](./docs/02-decisiones-tecnicas.md) | Decisiones tomadas (D-01 a D-36) y abiertas (A-01 a A-04) |
| [docs/03-arquitectura.md](./docs/03-arquitectura.md) | Estructura de archivos, motor, entidades y máquinas de estados, flujo, configuración y diseño visual |

Los números de sección de esos documentos son los del `PLAN.md` original (ver la nota al inicio del plan).

## 6. Cómo retomar el trabajo

Desde esta carpeta, `python ../dev_server.py` y abrir http://localhost:8080 (ver CLAUDE.md 2.8).

Pruebas: el PLAN.md original registra pruebas de Node (203 en la sección 27, más las de `economy_tests.mjs` de la sección 29) ejecutadas «fuera del repositorio». El proyecto no tiene carpeta `tests/`: esas pruebas no están en el repositorio.

## 7. Notas técnicas que no son obvias

- El `config.js` de este proyecto es el de la configuración operativa, no el de Supabase de CLAUDE.md 2.9 (sección original 8).
- Los atascos de los muros son deliberados: no se resuelven solos, los resuelve quien administra cancelando el pedido que bloquea (sección original 12, «Para saber al usarlo»).
- La interfaz no usa semilla visible, pero la simulación sí usa semilla internamente para que las pruebas sean repetibles (sección original 24).
