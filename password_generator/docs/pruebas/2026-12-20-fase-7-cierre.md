# Cierre de la fase 7 — Arquitectura completa del producto (`password_generator`)

Fecha: 2026-12-20. Autora: Antonella. Informe de punto de control (plantilla 20.6 de `GUIA_PROYECTOS.md`). No lleva anexo: el texto aprobado está escrito en `docs/03-arquitectura.md`, sección 4 y línea 5.

## Punto de control — Fase 7, arquitectura completa del producto (2026-12-20)

**Hecho:**
- El plan de la fase 7 (commit `f4ae188`).
- La sección 4 nueva de `docs/03-arquitectura.md`, «El producto», y su línea 5 (`e367aab`, con el texto de Thiago).
- La vuelta 1: las cuatro correcciones de E-001 a E-004, con una frase más sobre el lienzo `#scene_canvas` (`1ff4aed`, con el texto de Thiago).
- En este cierre: las frases de 4.7, 4.9 y 4.10 que la vuelta 1 dejó superadas, con el texto de Thiago, y una nota bajo la tabla de la sección 6 del plan por E-005.
- Los informes de Violeta: `docs/pruebas/2026-12-20-fase-7-violeta.md` (`b5dd364`) y `docs/pruebas/2026-12-20-fase-7-violeta-vuelta-1.md` (`9bde2f2`).
- La receta BotDeContraste 1.1, en `agents-work` (`e904dbe`).
- `js/`, `css/`, `index.html` y `tests/` no cambiaron.

**Comprobado** (informes de Violeta, en Chrome 159):

| Criterio de la fase 7 | Resultado | Evidencia |
|---|---|---|
| 1. Cada afirmación coincide con el código y nombra su archivo y su función o selector | Cumple | Primer informe, secciones 1 y 4: 36 comprobaciones contra la página real, todas pasan; control negativo, 14 de 14 alteraciones caen. Las cuatro imprecisiones que encontró, corregidas en la vuelta 1 (sección 2 de su segundo informe) |
| 2. Ninguna cifra sin comprobar en el código | Cumple | Primer informe, sección 1: las cifras de CSS y de comportamiento, comprobadas en el navegador; las de la animación, leídas; los contrastes de 4.9, recalculados, y el del aviso, medido (8,01) |
| 3. No repite lo que ya dicen el plan ni las secciones 1 a 3 | Cumple | Primer informe, sección 1, con la observación O-2, que el titular deja como está |
| 4. Violeta no encuentra afirmaciones falsas | Cumple | E-001 a E-004, corregidos (segundo informe, sección 2). Las frases que la vuelta 1 dejó superadas se ponen al día en este cierre |
| 5. `js/`, `css/`, `index.html` y `tests/` no cambian, y la suite sigue en verde | Cumple | Los dos informes: sin cambios entre `e367aab` y el último commit, y `PASS 85/85` con código 0. Lo comprobé yo también tras escribir cada texto |

**No verificado:**
- El diagrama Mermaid de 4.1: revisado a ojo, sin dibujarlo.
- El foco dibujado en pantalla, las transiciones con movimiento real y el almacenamiento bloqueado al cargar.
- Las casillas y el deslizador en otros navegadores: solo Chrome 159 (decisión del titular: «No la hagas ahora, solo Chrome»).
- E-005 en un equipo real sin WebGL: se reprodujo con una opción del navegador (decisión del titular: «Opción 1», no hacerla ahora).
- Otros navegadores, celular real y lectores de pantalla: siguen en la sección 3 de `CONTEXTO.md`.
- El detalle está en la sección 4.10 de `docs/03-arquitectura.md`.

**Hallazgos:**
- **E-005 (Bajo, abierto):** sin WebGL, Three.js escribe 3 errores en la consola, aunque la página sigue funcionando. Incumple CLAUDE.md 1.5. Se corrige en el encargo del aviso de copia.
- **Al describir el producto** salieron seis hallazgos de Thiago (H-1 a H-6), ya decididos: H-1, H-2 y H-5 van al encargo del aviso de copia; H-4, al de los valores de estilo; H-3 se confirmó como E-005; y H-6 se midió (las casillas y la línea del carril superan 3:1 en Chrome).
- **Observaciones de Violeta sin error:** O-1 y O-2 se quedan como están («Déjalas como están»).

**Suposiciones (puedes cambiarlas):**
- La sección 4 describe el producto del 2026-12-20, y cambia en el mismo paso que el código que describe. Ninguna prueba la vigila todavía.

**Decisiones que conviene que confirmes:** ninguna nueva. Las de la fase están en el registro de cambios del plan.

**Pendiente de tu parte:**
- El plan del encargo del aviso de copia: mensaje visible (H-1), nota de privacidad (H-2), `js/texts.js` (H-5) y E-005.
- Después, el encargo de los valores de estilo en `:root` (H-4), y luego la prueba que vigile la sección 4 («Después de los dos encargos»).
- Las lecciones de los informes de la fase, que te planteo aparte.

**Commits locales creados:** `f4ae188`, `8156199`, `d0af2a7` y `5e2c64e` (cartera), `e367aab`, `f79a517`, `d4cfc81`, `b5dd364`, `e904dbe` (receta), `1ff4aed`, `2fdf3d6`, `869527f` (cartera) y `9bde2f2`, más los de este cierre — sin push.

**Siguiente paso propuesto:** cerrar la fase 7 con este informe (espero tu aprobación).
