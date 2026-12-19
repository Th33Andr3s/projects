# Decisiones técnicas — Generador de contraseñas (`password_generator`)

Última actualización: 2026-12-19

Registro de decisiones (plantilla 20.3 de `GUIA_PROYECTOS.md`). D-01 a D-08 vienen de la sección «Decisiones tomadas» del `PLAN.md` original, en su orden y con su redacción. El PLAN.md no las fecha: la fecha es la del commit que las introdujo.

## Decisiones tomadas

| ID | Fecha | Decisión | Motivo | Consecuencia | Reemplaza a |
|---|---|---|---|---|---|
| D-01 | 2026-10-08 (commit 16e9251) | Stack: HTML, CSS, JS vanilla, Three.js, Font Awesome. Todo por CDN según CLAUDE.md 2.3. Sin Lottie | No hay animación vectorial que lo justifique | Sin registro en el PLAN.md original | — |
| D-02 | 2026-10-08 (commit 16e9251) | Datos: ninguno en servidor. Solo las opciones elegidas en `localStorage` | Sin registro en el PLAN.md original | Clave única `password_generator_options` | — |
| D-03 | 2026-10-08 (commit 16e9251) | Historial: no se guarda ninguna contraseña generada | Sin registro en el PLAN.md original | Al cerrar la pestaña, la contraseña desaparece | — |
| D-04 | 2026-10-08 (commit 16e9251) | Azar: `crypto.getRandomValues`, nunca `Math.random` | `Math.random` es predecible | Generación con rechazo para no sesgar | — |
| D-05 | 2026-10-08 (commit 16e9251) | Tipos: solo contraseñas de caracteres sueltos. Sin frases de palabras ni PIN | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-06 | 2026-10-08 (commit 16e9251) | Fortaleza: se calcula la entropía en bits a partir de la longitud y el tamaño del alfabeto, y se muestra en cuatro niveles | Sin registro en el PLAN.md original | Niveles en el plan, sección 3.4 | — |
| D-07 | 2026-10-08 (commit 16e9251) | Estética: propia, limpia y sobria: fondo oscuro neutro con un acento de color. Animación 3D sutil de fondo que no distrae | Sin registro en el PLAN.md original | Detalle en el plan, sección 3.5 | — |
| D-08 | 2026-10-08 (commit 16e9251) | Idioma: interfaz en español | Sin registro en el PLAN.md original | Sin registro en el PLAN.md original | — |
| D-09 | 2026-12-04 | La documentación pasa de `PLAN.md` a `CONTEXTO.md` y `docs/` (estructura de CLAUDE.md 2.5 y guía F.4), en un solo encargo para los 14 proyectos antiguos. Textos literales del titular: «Opcion 3» (migrar los 14 a la vez) y «Sí, apruebo» (plan del encargo) | Auditoría del repositorio del 2026-12-04: faltaban `CONTEXTO.md` y el registro de decisiones, obligatorios en la guía | Se borra `PLAN.md`; su contenido está en estos documentos y el original queda en el historial de git | `PLAN.md` |
| D-10 | 2026-12-04 | **Encargo 2: pruebas en `tests/` y `CREDITS.md`.** Plan aprobado por el titular el 2026-12-04: «Sí, apruebo». Fase 1: `CREDITS.md` en los 14 proyectos. Las pruebas de la lógica de este proyecto van en la fase 4 del encargo. Cada fase se aprueba por separado | Auditoría del repositorio del 2026-12-04: pruebas fuera del repositorio y sin `CREDITS.md` (`GUIA_PROYECTOS.md` H.1.1 y F.5; `CLAUDE.md` 2.5) | Si una prueba descubre un fallo real, se presenta al titular como hallazgo; reorganizar el código para poder probarlo necesita su aprobación (guía G.1.3) | — |
| D-11 | 2026-12-19 | **Corrección de E-009.** El deslizador de longitud (`.length_slider`) mide al menos 44 px de alto, como pide `GUIA_PROYECTOS.md` (D.3 y W-24). Texto literal del titular: «Sí, corrígelo», en respuesta a «¿Autorizas corregir E-009 para que el deslizador de longitud de `password_generator` mida al menos 44 px de alto?» | E-009 del informe de Violeta del 2026-12-19 (`docs/pruebas/2026-12-19-piloto-catalogo-bots.md`, piloto 6.7 de agents-work): el deslizador mide 32 px de alto en los cinco tamaños probados | Lo implementa Damián en `css/styles.css`, sin propuesta técnica aparte porque el cambio es una medida con su criterio aquí, y lo comprueba Violeta. Criterios: el deslizador mide al menos 44 px de alto en 320×568, 360×740, 390×844, 768×1024 y 1440×900, con el texto al 100 % y al 200 %; sin desplazamiento horizontal nuevo; las 55 pruebas que hoy pasan siguen pasando (las dos de E-010 y E-011 siguen fallando hasta que el titular decida sobre ellos); `deno fmt` y `deno lint` sin diferencias ni advertencias. Si cambia el desplazamiento vertical que registra el plan (sección 6), Violeta lo mide y se pone al día al cerrar. Queda fuera: E-010, E-011 y el resto del informe del piloto | — |

## Decisiones abiertas

Sin registro en el PLAN.md original.

| ID | Fecha | Decisión abierta | Contexto |
|---|---|---|---|
| O-01 | 2026-12-04 | Escribir el documento de arquitectura completo de este proyecto (estructura de archivos, generación, entropía y niveles) | La auditoría del repositorio del 2026-12-04 vio que el proyecto no tiene `docs/03-arquitectura.md`. En la fase 4 del encargo 2 se crea solo con la sección de calidad; el resto queda abierto |
