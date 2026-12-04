# Plan de trabajo — Convertidor de PDF a Markdown

Última actualización: 2026-12-04
Estado: aprobado el 2026-12-02 (D-06). Fases 1, 2 y 3 cerradas (D-22, D-37 y D-59).

Fuente: entrevista del 2026-12-02 (respuestas literales en `../CONTEXTO.md`) y resumen de entendimiento confirmado (D-05 en `02-decisiones-tecnicas.md`).

## 1. Visión

Una web que convierte un PDF en un archivo Markdown (`.md`) listo para dárselo a una IA, sin que el PDF salga nunca del navegador. La puede usar cualquiera que entre a la página, sin instrucciones.

## 2. Objetivos y criterio de éxito

- O-1. Convertir las tres muestras del titular en `.md` que una IA pueda leer en orden y sin ruido.
- O-2. Que ningún dato del PDF salga del equipo de la persona.

Criterio de éxito (respuesta del titular: «Opción 3»): primero la lista de comprobación de la sección 6 con las tres muestras, que revisa Violeta en el equipo del titular; después el visto bueno del titular sobre los tres `.md`.

## 3. Alcance

### Requisitos funcionales

| ID | Requisito | Tipo | Fase |
|---|---|---|---|
| RF-01 | Elegir o soltar un PDF. Se convierte uno a la vez | Estricto | 1 |
| RF-02 | Barra de carga de 0 a 100 % durante la conversión, con botón para cancelar | Estricto | 1 |
| RF-03 | Sin tope fijo de tamaño. Si el equipo no alcanza, aviso claro en lugar de quedarse colgada | Estricto | 1 |
| RF-04 | Detectar un PDF escaneado (sin texto) y avisar que no se puede convertir | Estricto | 1 |
| RF-05 | Ver el `.md` en pantalla y editarlo como texto plano en la misma página | Estricto | 1 |
| RF-06 | Copiar el `.md` con un botón y descargarlo como archivo `.md` | Estricto | 1 |
| RF-07 | Al cerrar o salir, avisar si hay un resultado que no se descargó ni se copió | Estricto | 1 |
| RF-08 | Títulos como títulos de Markdown (`#`), párrafos y listas como listas | Estricto | 1 |
| RF-09 | Quitar números de página y encabezados o pies repetidos en cada página, y unir el párrafo cortado entre páginas | Estricto | 1 |
| RF-10 | Conservar negritas y cursivas | Aproximación (D-05) | 2 |
| RF-11 | Unir URL y palabras partidas entre líneas | Aproximación (D-05) | 2 |
| RF-12 | Quitar los puntos guía del índice | Estricto | 2 |
| RF-13 | Cada imagen deja una marca con su pie de figura si lo tiene: `[Imagen: …]` | Estricto | 2 |
| RF-14 | Tablas como tabla de Markdown cuando se reconocen las columnas; si no, texto en orden de lectura con la marca `[Tabla: no se pudo reconstruir]` | Aproximación | 2 |
| RF-15 | Notas al pie como notas de Markdown (`[^1]`), al final de su sección | Aproximación | 2 |
| RF-16 | Estilo de la colección: tarjeta central y fondo 3D sutil que se detiene mientras convierte | Estricto | 3 |

«Aproximación» quiere decir que funciona con PDF ordenados y puede fallar en otros; no es un requisito estricto.

### Requisitos no funcionales

| ID | Requisito | Meta medible |
|---|---|---|
| RNF-01 | Privacidad | Ninguna petición de red lleva datos del PDF. Se comprueba en la pestaña de red del navegador |
| RNF-02 | No guarda el documento | Al recargar no queda nada del PDF ni del `.md`, ni en `localStorage` ni en otro almacenamiento |
| RNF-03 | Rendimiento | En escritorio y en un celular, el libro de 142 páginas se convierte completo, con la barra avanzando, o muestra el aviso de que el equipo no alcanza. El tiempo se mide; no hay meta fija |
| RNF-04 | Responsive | Usable desde 360 px de ancho hasta escritorio |
| RNF-05 | Teclado y foco | Todo se hace con teclado y el foco siempre se ve |
| RNF-06 | Contraste | WCAG AA medido en modo claro y oscuro |
| RNF-07 | Modo oscuro | Sigue el modo del equipo, sin botón |
| RNF-08 | Idioma | Interfaz solo en español, con los textos en `js/texts.js` |
| RNF-09 | Consola | Sin errores ni advertencias |
| RNF-10 | Animación | El fondo 3D respeta `prefers-reduced-motion` y se pausa con la pestaña oculta |

### Queda fuera

- Servidor propio, cuentas, login, Supabase y cualquier envío del PDF fuera del navegador.
- Guardar documentos entre visitas.
- Recuperar lo que el PDF no trae (por ejemplo, tablas cortadas por el borde en el propio PDF).
- Copiar las muestras del titular al repositorio.

### Después (fases futuras, solo si el titular las aprueba)

OCR para PDF escaneados, varios PDF a la vez, imágenes como archivos aparte en un `.zip`, marcas de cambio de página, interfaz en inglés.

## 4. Fases

Cada fase se aprueba por separado. Cerrar una fase no autoriza la siguiente. La última pieza de cada fase es de pruebas y cierre.

### Fase 1 — Conversión de texto y manejo del resultado

**Objetivo:** convertir un PDF con texto a un `.md` con títulos, párrafos y listas, sin números de página, y poder verlo, editarlo, copiarlo y descargarlo.
**Aprobada el:** 2026-12-02 — «Confirmo el resumen, incluido lo que marcaste como lectura mía, con un ajuste: las negritas, cursivas y palabras partidas son una aproximación, como las tablas, no un requisito estricto. En el plan incluye una estimación de tiempo rotulada como tal, con supuestos y margen. Aprobado» (respuesta a «¿Apruebas el plan de trabajo, con sus tres fases y la estimación?»)
**Cerrada el:** 2026-12-03 — «Apruebo el cierre» (D-22)

| Paso | Tarea | Estado |
|---|---|---|
| 1.1 | Propuesta técnica y de diseño de Thiago, incluida la librería para leer PDF (A-05) y el formateador (A-04). Aprobación del titular | [x] |
| 1.2 | Estructura del proyecto según 2.5 de `../CLAUDE.md`, `README.md`, `CREDITS.md`, favicon y pie de copyright | [x] |
| 1.3 | Carga del PDF, barra de 0 a 100 %, cancelar, aviso de equipo sin capacidad y de PDF escaneado (RF-01 a RF-04) | [x] |
| 1.4 | Títulos, párrafos, listas y limpieza de lo repetido en cada página (RF-08, RF-09) | [x] |
| 1.5 | Ver, editar, copiar, descargar y aviso al cerrar (RF-05 a RF-07) | [x] |
| 1.6 | Pruebas en `tests/` con PDF de prueba hechos para el proyecto, prueba de Violeta y cierre | [x] |

**Criterios de aceptación**
1. Con la muestra A, el `.md` tiene sus títulos con `#`, sus listas como listas y ningún número de página.
2. Con el libro de 142 páginas, en escritorio y en un celular, la conversión termina completa o muestra el aviso de que el equipo no alcanza. Mientras convierte, la barra avanza de 0 a 100 %.
3. Cancelar detiene la conversión y deja la web lista para otro PDF.
4. Un PDF sin texto muestra el aviso de escaneado y no deja un `.md` vacío.
5. Copiar pone el `.md` en el portapapeles y descargar entrega un archivo `.md`, ambos con lo editado en pantalla.
6. Con un resultado sin copiar ni descargar, salir de la página muestra un aviso.
7. RNF-01, RNF-02, RNF-04 a RNF-09 cumplidos y comprobados.
8. Todas las pruebas de `tests/` en verde.

**Queda fuera de esta fase:** RF-10 a RF-16.

### Fase 2 — Estructura del documento

**Objetivo:** que imágenes, tablas, notas al pie, formato e índice lleguen bien a la IA.
**Aprobada el:** 2026-12-03 — «Arrancar fase 2» (D-23)
**Cerrada el:** 2026-12-03 — «Apruebo» (D-37)

| Paso | Tarea | Estado |
|---|---|---|
| 2.1 | Propuesta técnica de Thiago para la fase. Aprobación del titular | [x] |
| 2.2 | Negritas, cursivas, URL y palabras partidas, puntos guía del índice (RF-10 a RF-12) | [x] |
| 2.3 | Marcas de imagen con su pie de figura (RF-13) | [x] |
| 2.4 | Tablas (RF-14) | [x] |
| 2.5 | Notas al pie (RF-15) | [x] |
| 2.6 | Pruebas, prueba de Violeta y cierre | [x] |

**Criterios de aceptación**
1. Con la muestra B, cada imagen deja su marca con su pie de figura, y cada tabla sale armada o con la marca `[Tabla: no se pudo reconstruir]`.
2. Con el libro, las llamadas de nota salen como `[^n]` y cada nota queda al final de su sección, enlazada.
3. El índice del libro sale sin puntos guía.
4. Las URL de las referencias de la muestra B salen enteras. En las aproximaciones (RF-10, RF-11, RF-14, RF-15) se cuentan los aciertos y los fallos, y se informan.
5. Lo comprobado en la fase 1 sigue cumpliéndose.
6. Todas las pruebas de `tests/` en verde.

**Queda fuera de esta fase:** RF-16 y todo lo de «Después».

### Fase 3 — Aspecto final y entrega

**Objetivo:** dejar la web con el estilo de la colección, publicada en el portal y validada por el titular.
**Aprobada el:** 2026-12-03 — «Iniciemos fase 3» (D-41)
**Cerrada el:** 2026-12-04 — «Apruebo el cierre» (D-59)

| Paso | Tarea | Estado |
|---|---|---|
| 3.1 | Propuesta de Thiago para la fase. Aprobación del titular | [x] |
| 3.2 | Fondo 3D sutil que se detiene al convertir (RF-16, RNF-10) | [x] |
| 3.3 | Fila en la tabla 2.12 de `../CLAUDE.md` y tarjeta en el portal `../index.html` (2.13). Requiere el visto bueno del titular sobre el texto exacto | [x] |
| 3.4 | Checklist 2.11 completo, prueba de Violeta con las tres muestras y visto bueno del titular sobre los tres `.md` | [x] |

**Criterios de aceptación**
1. El fondo 3D no se mueve mientras convierte y la conversión del libro no es más lenta que sin él. Se mide con 7 conversiones del libro con fondo y 7 sin él, alternadas: pasa si la mediana con fondo queda dentro del rango de las conversiones sin fondo, de la más rápida a la más lenta.
2. Con `prefers-reduced-motion` activo, el fondo queda quieto.
3. Checklist 2.11 de `../CLAUDE.md` cumplido, punto por punto, con evidencia.
4. La lista de la sección 6 cumplida con las tres muestras.
5. Visto bueno del titular sobre los tres `.md`.
6. En un celular, con la web publicada en `https`, Copiar pone el `.md` en el portapapeles (D-21).

### Criterios que no comprueba Violeta

Violeta prueba sin abrir un navegador a mano y no tiene un celular. Estos criterios los comprueba el titular o el responsable técnico, y Violeta los marca en su informe como no comprobados por ella.

| Criterio | Qué hace falta | Quién lo comprueba |
|---|---|---|
| Fase 1, criterio 2, y RNF-03: la parte del celular | Un celular real | El titular o el responsable técnico |
| Fase 1, criterio 6: RF-07, aviso al salir | Una persona que intente salir de la página con un resultado sin copiar ni descargar | El titular o el responsable técnico |
| Fase 1, criterio 7: RNF-01, privacidad | Revisar la pestaña de red de un navegador abierto a mano durante una conversión | El titular o el responsable técnico |
| Fase 1, criterio 7: RNF-09, consola de la página real | Abrir la página real en un navegador y revisar su consola | El titular o el responsable técnico |
| Fase 3, criterio 6: Copiar en un celular | Un celular real y la web publicada en `https` | El titular o el responsable técnico |
| Fase 2, criterio 5: el libro de 142 páginas en un celular, como en la fase 1 | Un celular real | El titular o el responsable técnico |
| Fase 3: RNF-09, consola de la web publicada, con la política de seguridad (CSP) | Abrir la web publicada en un navegador, convertir una muestra y revisar la consola | El titular o el responsable técnico |
| Fase 3, criterios 1 y 2: el fondo en un celular | Un celular real con la web publicada: el fondo se ve y se queda quieto mientras convierte | El titular o el responsable técnico |

## 5. Estimación de tiempo (estimación, no dato)

| Fase | Trabajo del equipo | Revisión del titular |
|---|---|---|
| 1 | 6 a 12 horas | 1 a 2 horas |
| 2 | 8 a 20 horas | 1 a 2 horas |
| 3 | 3 a 6 horas | 1 a 2 horas |
| **Total** | **17 a 38 horas** | **3 a 6 horas** |

**Supuestos:**
- La librería para leer PDF que proponga Thiago se aprueba sin cambiarla de nuevo.
- Cada fase necesita como mucho una vuelta de corrección.
- El trabajo del equipo es el tiempo de los agentes en la cadena; el calendario real depende de cuándo el titular revisa y aprueba.
- No hay historial medido de un proyecto parecido en este repositorio, por eso el margen es ancho.

**Margen:** la fase 2 es la más incierta, porque reconocer tablas y notas al pie depende de cada PDF. Si hace falta una vuelta extra en una fase, se suma entre un tercio y la mitad del tiempo de esa fase.

## 6. Lista de comprobación con las muestras

Las muestras están en el equipo del titular y no entran al repositorio.

| Muestra | Se comprueba |
|---|---|
| A. Propuesta (2 páginas) | Títulos con `#`, listas numeradas y con viñetas, cursivas, sin número de página |
| B. Ensayo (9 páginas) | Lo de A, más tablas armadas o marcadas, marca por cada imagen con su pie, URL enteras |
| C. Libro (142 páginas) | Conversión completa con barra, índice sin puntos guía, notas al pie enlazadas, sin números de página ni encabezados repetidos |

## 7. Dependencias

- Fase 1 dependía de que el titular aprobara la librería para leer PDF (A-05); resuelto el 2026-12-02 (D-07).
- La prueba con las muestras depende de que estén en el equipo del titular, en la ruta que indique el titular.

## 8. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Tablas y notas al pie mal reconocidas en algunos PDF | Alta | Medio | Marcas que avisan del fallo; se miden aciertos con las muestras |
| El libro largo traba un celular | Media | Alto | Barra, cancelar y aviso si el equipo no alcanza; se mide en la fase 1 |
| La librería no sirve o pesa demasiado | Baja | Alto | Thiago compara alternativas antes de proponer |

## 9. Decisiones pendientes

| ID | Tema | Cuándo |
|---|---|---|
| A-04 | RESUELTA el 2026-12-02: ver D-07 | — |
| A-05 | RESUELTA el 2026-12-02: ver D-07 | — |

## 10. Registro de cambios

| Fecha | Cambio | Aprobado |
|---|---|---|
| 2026-12-02 | Primera versión del plan | 2026-12-02, D-06 |
| 2026-12-02 | Criterio 2 de la fase 1 y RNF-03: el libro termina completo o muestra el aviso de que el equipo no alcanza. Nueva sección «Criterios que no comprueba Violeta» | 2026-12-02, D-08 |
| 2026-12-02 | Pasos 1.1 a 1.5 implementados y pruebas de 1.6 escritas (Damián); pendiente la prueba de Violeta | Sin cambio de alcance |
| 2026-12-03 | Fase 3, criterio 6: Copiar en un celular con la web publicada (D-21) | 2026-12-03, D-21 |
| 2026-12-03 | «Criterios que no comprueba Violeta»: fase 2, criterio 5, el libro en un celular | 2026-12-03, D-30 |
| 2026-12-03 | Pasos 2.2 a 2.5 implementados (Damián); pendiente la prueba de Violeta (2.6) | Sin cambio de alcance |
| 2026-12-03 | Fase 3, criterio 1: cómo se mide «no es más lenta» (7 conversiones con fondo y 7 sin él, alternadas) | 2026-12-03, D-48 |
| 2026-12-03 | «Criterios que no comprueba Violeta»: consola de la web publicada con la CSP y el fondo en un celular | 2026-12-03, D-49 |
| 2026-12-03 | Pasos 3.2 y 3.3 implementados (Damián); pendiente la prueba de Violeta y el paso 3.4 | Sin cambio de alcance |
| 2026-12-04 | Prueba de Violeta de la fase 3: criterios 1 a 4 pasan; faltan los criterios 5 y 6 y D-49, del titular | Sin cambio de alcance |
| 2026-12-04 | Cierre de la fase 3 | 2026-12-04, D-59 |
