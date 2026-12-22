# Plan de trabajo — Convertidor de PDF a Markdown

Última actualización: 2026-12-22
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

### Encargo de textos legales (2026-12-21)

Plan aprobado por el titular el 2026-12-21 («Sí, apruébalo»). Vía de este proyecto: ligera («Opción 1»). Estado: fase 1 cerrada el 2026-12-21 («Todo ok»), con su informe en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`; fase 2 autorizada por el titular el 2026-12-21, en la propuesta técnica de Thiago. El texto del plan, tal como se aprobó:

#### Objetivo

Que cada web publicada del repositorio (las 15 y el portal) tenga unas condiciones del servicio (`terms.html`) y una política de privacidad (`privacy.html`), en español, que digan exactamente lo que hace esa web, enlazadas desde su pie (guía, F.7).

#### Vía (decisión del titular, 2026-12-21, «Opción 1»)

- **Ligera** (sección 5 de `agents-work/AGENTS.md`) para las 14 webs que la cumplen y el portal: `calendar`, `code_formatter`, `financial_calculator`, `generator_barcodes_qr`, `json_formatter`, `materials_calculator`, `measurement_calculator`, `password_generator`, `pdf_to_md`, `quotes_and_bills`, `random_generator`, `text_diff`, `to_do_list` y `warehouse_dashboard`.
- **Completa** para `book_life` (Supabase, login y contenido privado).

#### Decisiones ya tomadas en la entrevista (2026-12-21)

1. Archivos `terms.html` y `privacy.html` en la raíz de cada proyecto; los del portal, en la raíz del repositorio.
2. Ley 1581 de 2012 de Colombia y jurisdicción colombiana.
3. El correo de F.6, tal cual.
4. Enlaces en una línea propia bajo el copyright, dentro del mismo pie: «Términos · Privacidad».
5. Antonella redacta los textos; el titular aprueba el texto exacto; Damián los pasa a HTML; Violeta prueba.
6. Sin página de cookies: ninguna web usa cookies (comprobado en el código el 2026-12-21).
7. El portal entra en el encargo.
8. Base de las condiciones: gratuitas y sin registro; sin garantía, como la licencia MIT; resultados orientativos, no asesoría financiera, legal ni técnica (en `quotes_and_bills`, además, no es facturación electrónica); responsabilidad de quien usa la web; cambios con fecha; contacto por correo.
9. El plan queda en el plan de cada proyecto, como el del encargo 2.

#### Fase 1: reglas del repositorio y textos

**Alcance.**

1. Cambios de `CLAUDE.md` para los archivos legales: la estructura de 2.4 (portal) y de 2.5 (cada proyecto), la línea de enlaces del pie en 2.16 y en la plantilla de 2.14, un punto en el checklist de 2.11 y un paso en 2.13. Antonella muestra el texto exacto de cada cambio antes de escribirlo.
2. Comprobar en una fuente oficial el texto de la Ley 1581 de 2012 que se cite.
3. La base común de `terms.html` y de `privacy.html`, y lo propio de cada web y del portal: qué guarda en el navegador (clave de `localStorage`), a qué terceros pide recursos (jsDelivr y cdnjs; Google Fonts solo en `warehouse_dashboard`, según el código del 2026-12-21), qué no hace (no recoge datos, no usa cookies, no envía nada) y sus avisos propios (cálculos orientativos, no es facturación electrónica, lo que nunca guarda). Cada afirmación lleva el archivo del que sale. El titular aprueba el texto exacto.

**Queda fuera.** Cambiar cualquier web. Los textos de `book_life` (fase 3). La revisión legal profesional, que es del titular (F.7). Traducciones.

**Criterios de aceptación.**

1. `CLAUDE.md` dice dónde van los dos archivos, cómo se enlazan y que forman parte del checklist, con el texto aprobado.
2. La cita de la ley coincide con su fuente oficial, que se nombra.
3. Los textos de las 14 webs y del portal están aprobados por el titular, y cada afirmación sobre lo que hace una web se puede rastrear a su código.

#### Fase 2: las 14 webs y el portal (vía ligera)

**Alcance.**

1. Propuesta técnica de Thiago: cómo se construyen las dos páginas en cada proyecto (con su propia hoja de estilos, el pie de copyright y un enlace de vuelta a la web), cómo se enlazan desde el pie y cómo se prueban.
2. Damián crea `terms.html` y `privacy.html` con el texto aprobado en las 14 webs y en el portal, añade la línea de enlaces al pie de cada `index.html` y pone al día la arquitectura de cada proyecto.
3. Violeta prueba las 16 entregas.

**Queda fuera.** Cambiar lo que hace cualquier web. `book_life`. Publicar: lo hace el titular (F.7).

**Criterios de aceptación.**

1. Las 14 webs y el portal tienen `terms.html` y `privacy.html` con el texto aprobado, sin cambios.
2. El pie de cada `index.html` y de cada página legal enlaza las dos páginas con rutas relativas `./`, y cada página legal enlaza de vuelta a su web.
3. Las páginas nuevas cumplen CLAUDE.md 1.5: se leen bien desde 360 px, se recorren con teclado con el foco visible, cumplen el contraste AA medido y no dejan errores en la consola.
4. En cada proyecto, la suite pasa entera y `deno fmt` y `deno lint` terminan sin diferencias ni advertencias.
5. Las arquitecturas, `CONTEXTO.md` y los planes quedan al día.

#### Fase 3: `book_life` (vía completa)

Se plantea al terminar la fase 2, con su propia entrevista y su propio plan, que el titular aprueba aparte. Este plan no la autoriza.

#### Documentos que cambiarán (regla L2 de la vía ligera)

- **Con texto exacto antes de escribirlo:** `CLAUDE.md`; los textos legales.
- **Los escribe Antonella sin mostrarlos antes, y el titular ve el diff completo al cierre** (vía ligera, 14 webs): en cada proyecto, la fila nueva de fases, la sección del encargo y el registro de cambios del plan, la decisión del encargo en `docs/02-decisiones-tecnicas.md`, el «Estado de la cadena» y la sección 2 de `CONTEXTO.md` (con la vía anotada), y la cartera.
- **En `book_life`**, solo la fila del registro de este plan, con su texto antes de escribirla, y la vía en su «Estado de la cadena».
- **Los escribe Damián en la fase 2:** en cada proyecto, `terms.html`, `privacy.html`, `index.html` (el pie), `css/styles.css` si hace falta, sus pruebas y `docs/03-arquitectura.md`; en el portal, `terms.html`, `privacy.html`, `index.html` y `css/styles.css`.

#### Riesgos

- **Un texto que no dice lo que hace la web.** Se evita sacando cada afirmación del código, con su archivo, y con la prueba de Violeta.
- **Textos que envejecen** cuando una web cambie lo que guarda o las librerías que carga. En la fase 1 se propondrá, con su texto exacto, una regla en `CLAUDE.md` para revisar los textos legales al cambiar lo que hace una web.
- **`book_life` incumple la estructura** desde que `CLAUDE.md` pida los archivos legales hasta su fase 3. Se anota en su plan como pendiente.
- **No es asesoría legal.** Sin la revisión de un abogado, los textos son una base técnica (F.7).

#### Coste y tiempo (estimación, no medida)

- Dinero: cero. Todo con lo que ya se usa.
- Fase 1: del orden de 2 a 3 horas de la cadena, más tus aprobaciones.
- Fase 2: del orden de un día de la cadena, por ser 16 entregas iguales con pruebas.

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
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales, fase 1: anexo «Textos legales aprobados (2026-12-21)» al final de este plan, con los dos archivos aprobados copiados tal cual, por decisión del titular («Opción 1, el anexo en cada plan») | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales: el titular cierra la fase 1 («Todo ok»), aprueba sus dos lecciones y que su informe de cierre se guarde en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`. Cerrar la fase 1 no autoriza la fase 2 | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales: el titular autoriza la fase 2 y que Thiago prepare su propuesta técnica («Sí, autorizo la fase 2 y lanza a Thiago») | 2026-12-21 |
| 2026-12-21 | Encargo de textos legales, fase 2, dudas de la propuesta técnica de Thiago. El titular decide («Sí, 1a, apruebo Volver a {Nombre} y el cambio de 2.17»): la sección 1 de la política de privacidad termina sin la marca `{lo que guarda — una frase}`, que se quita del anexo (A.1); el enlace de vuelta de las páginas legales dice «Volver a {Nombre}»; y `CLAUDE.md` 2.17 incluye `terms.html` y `privacy.html` en el comando de formato de `pdf_to_md` (commit c7f335f) | 2026-12-21 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores y las suposiciones de su informe («Aprobado») | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la prueba de Violeta (`calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-prueba.md`). El titular elige lo que recomiendan los agentes («Lo que los agentes recomiendan»): la viñeta de terceros del portal queda como la escribió Damián, «**cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.»; E-001 (desborde a 320 px con el texto al 200 %) lo corrige Damián en la vuelta 1; E-002 (defecto previo de `pdf_to_md` en `rejectWhenAborted`) se anota como error Bajo en la lista de pulido | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba una segunda vuelta de corrección para E-003 (Bajo) y E-004 (Medio) de `warehouse_dashboard`, del informe de Violeta `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md` («Aprobado») | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba los cambios de Violeta en 7 recetas del catálogo de `agents-work` (BotDeRevisiónDeDiseñoAdaptable 1.1 y una línea de uso en otras 6), commit 38565bb de `agents-work` («Sí, apruébalas») | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba BotDeRevisiónDeDiseñoAdaptable 1.2 (commit 7395015 de `agents-work`) y autoriza la revisión independiente de código y de seguridad de la fase 2 (guía, H.6 y L.2; vía ligera, L7) antes del cierre, con dos revisores en solo lectura («Apruebo y autorizo») | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la revisión independiente (código y seguridad, sin Críticos ni Altos). El titular decide («Lo que los agentes recomiendan y aprobado el texto»): los textos legales se corrigen antes del cierre (los Medios H-1, borrar los datos del sitio borra los de todas las webs del dominio, y M-1, el teléfono del cliente va a `wa.me`, y los Bajos de texto), con el texto exacto que el titular aprueba antes de escribirlo; Damián los aplica en la vuelta 3 junto con los dos Bajos de CSS (formato del bloque `legal_*` en 11 webs y un selector sin uso en el portal), y Violeta prueba. Además aprueba el texto de `CLAUDE.md` 2.12: `warehouse_dashboard` no recuerda la semilla (B-8) | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba el texto exacto de las correcciones C-1 a C-8 de los textos legales («Sí, apruebo el texto de C-1 a C-8»), escritas en el anexo de este plan con una nota fechada. Damián las pasa a las páginas en la vuelta 3, la última | 2026-12-22 |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular autoriza una corrección de E-005 (Bajo) en `pdf_to_md` fuera del tope de tres vueltas («Sí, autorizo la corrección de E-005»). Damián la corrige y Violeta prueba de nuevo solo `pdf_to_md` | 2026-12-22 |

## Anexo. Textos legales aprobados (2026-12-21)

Los dos archivos que el titular aprobó el 2026-12-21 («Sí, 1,1»), copiados tal cual dentro de un bloque de código para que sus títulos no se mezclen con los de este plan. Se guardan aquí por su decisión del 2026-12-21 («Opción 1, el anexo en cada plan»). Son la fuente de `terms.html` y `privacy.html` en la fase 2.

> Corregido el 2026-12-22 tras la revisión independiente de la fase 2, con el texto que aprobó el titular el 2026-12-22 («Sí, apruebo el texto de C-1 a C-8»): cambios C-1 a C-8.

### A.1 Base común (`2026-12-21-textos-legales-base.md`)

````markdown
# Textos legales: base común (borrador de Antonella, sin aprobar)

Marcas que se cambian en cada web: `{Nombre}` (el título de la web), `{qué hace}`, `{lo que guarda}`, `{terceros}`, `{enlaces que salen}`, `{avisos propios}`. Lo propio de cada web va en el archivo de fichas.

`{fecha}`: la fecha en que Damián escribe la página en la fase 2, en formato AAAA-MM-DD.

---

## terms.html — Condiciones del servicio

# Condiciones del servicio — {Nombre}

Última actualización: {fecha}

## 1. Quién ofrece esta web

{Nombre} es una web gratuita de Andrés Felipe Olaya Cadena (en adelante, «el titular»), publicada en GitHub Pages. {qué hace}

## 2. Uso de la web

- Es gratuita y no pide registro ni cuenta.
- Al usarla aceptas estas condiciones. Si no estás de acuerdo con ellas, no la uses.
- Puedes usarla para fines personales o de trabajo, siempre de forma lícita y sin intentar dañarla ni dañar a otras personas.

## 3. Tus datos

Lo que escribes o abres en esta web se procesa en tu navegador. La [Política de privacidad](./privacy.html) explica qué se guarda, dónde y cómo borrarlo.

*Variante para `pdf_to_md`: «Lo que abres en esta web se procesa en tu navegador y no se guarda. La [Política de privacidad](./privacy.html) lo explica.» Variante para el portal: «Esta web no pide datos ni guarda nada. La [Política de privacidad](./privacy.html) lo explica.»*

## 4. Sin garantía

La web se ofrece «tal cual», sin garantía de ningún tipo, igual que su código, publicado bajo la licencia MIT. Puede tener errores, cambiar o dejar de estar disponible sin aviso.

## 5. Resultados orientativos

Lo que obtienes con esta web es orientativo y no es asesoría profesional: revísalo antes de tomar una decisión con ello. {avisos propios}

*Variante para el portal: «Esta web solo enlaza las demás. Cada una dice en sus condiciones el alcance de lo que obtienes con ella.»*

## 6. Responsabilidad

Tú eres responsable de cómo usas la web y lo que obtienes de ella. En la medida en que la ley colombiana lo permita, el titular no responde por daños que se deriven del uso de la web o de no poder usarla.

## 7. Código abierto

El código de esta web se publica bajo la licencia MIT, cuyo texto está en el archivo `LICENSE` del repositorio. Esa licencia rige el código; estas condiciones rigen el uso de la web publicada.

## 8. Cambios

El titular puede cambiar estas condiciones. La versión vigente es la publicada en esta página, con la fecha de su última actualización.

## 9. Ley aplicable

Estas condiciones se rigen por las leyes de Colombia. Cualquier controversia se resuelve ante los jueces de Colombia.

## 10. Contacto

andresfoc2020@gmail.com

---

## privacy.html — Política de privacidad

# Política de privacidad — {Nombre}

Última actualización: {fecha}

## 1. Resumen

El titular no recoge ni guarda los datos que usas en esta web, y la web no le envía ninguno. Esta web no tiene cuentas, no envía formularios, no usa analítica ni publicidad y su código no crea cookies.

## 2. Responsable

Andrés Felipe Olaya Cadena. Correo: andresfoc2020@gmail.com.

## 3. Qué se guarda y dónde

{lo que guarda}

Eso se guarda solo en el almacenamiento local de tu navegador (`localStorage`), en tu equipo. No sale de él, y el titular no tiene acceso. Se guarda sin cifrar: cualquiera que use este navegador en tu equipo puede verlo. Para borrarlo, borra los datos de este sitio en la configuración de tu navegador. Ten en cuenta que todas las webs de este sitio comparten la misma dirección, así que eso borra también lo que guardan las demás. {botón propio para borrar, si existe}

*Variante para las webs que no guardan nada (`pdf_to_md` y el portal): la sección 3 dice solo «Esta web no guarda nada en tu navegador ni en ningún otro sitio. {lo propio}», y en la sección 6 la frase «lo que la web guarda está en tu equipo y lo controlas tú» se cambia por «esta web no guarda nada».*

## 4. Servicios de terceros

Al abrir la web, tu navegador pide archivos a estos servicios:

- **GitHub Pages**, que aloja la web. Según la documentación de GitHub, registra y guarda la dirección IP de quien visita la web, por seguridad.
{terceros}

Como en cualquier visita a una web, esos servicios reciben tu dirección IP y datos técnicos de tu navegador. Cada uno se rige por su propia política de privacidad. Lo que escribes en la web no se les envía.

{enlaces que salen}

## 5. Cookies

El código de esta web no crea cookies. Por eso no tiene política de cookies.

## 6. Ley de protección de datos

Esta política sigue la Ley 1581 de 2012 de Colombia, de protección de datos personales. El titular no trata los datos que usas en esta web (artículo 3 de esa ley), así que no los tiene para consultarlos, corregirlos ni borrarlos: lo que la web guarda está en tu equipo y lo controlas tú. Si le escribes a andresfoc2020@gmail.com, recibe tu dirección de correo y lo que le escribas, y los usa solo para responderte. Si tienes una pregunta o quieres ejercer los derechos del artículo 8 de esa ley, escribe a ese mismo correo.

## 7. Cambios

El titular puede cambiar esta política. La versión vigente es la publicada en esta página, con la fecha de su última actualización.
````

### A.2 Lo propio de cada web (`2026-12-21-textos-legales-fichas.md`)

````markdown
# Textos legales: lo propio de cada web (borrador de Antonella, sin aprobar)

Cada bloque llena las marcas de la base (`2026-12-21-textos-legales-base.md`). Debajo de cada bloque va de dónde sale cada afirmación, con el archivo y la línea del 2026-12-21. Esa columna de evidencia no va en las páginas.

Terceros comunes a las 14 webs (sección 4 de la privacidad, después de GitHub Pages):

- **jsDelivr** (`cdn.jsdelivr.net`): la librería Three.js, para el fondo animado.
- **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.

Evidencia: `calendar/index.html:10` y `:15`, `calendar/js/animations.js:59`; igual en las demás webs.

---

## Portal (`index.html` de la raíz)

- `{Nombre}`: Proyectos
- `{qué hace}`: Reúne y enlaza las webs de este sitio. Cada web tiene sus propias condiciones y su propia política de privacidad.
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. Su único código pone el año actual en el pie.
- `{terceros}`: solo **cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome. (No carga Three.js.)
- `{enlaces que salen}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| No guarda nada; solo pone el año | `js/main.js:1-8` |
| Solo pide Font Awesome a cdnjs | `index.html:9-12`, `:234` |
| Enlaces solo a las webs del sitio | `index.html:29-213` |

## Calendario (`calendar`)

- `{qué hace}`: Es una agenda personal: un calendario de mes con tus eventos, los festivos de Colombia y una lista de próximos eventos.
- `{lo que guarda}`: Tus eventos (título, fecha, horas, color, repetición y notas) y la última vista que abriste. Los festivos se calculan en la página; no se consultan a ningún servicio.
- `{botón propio para borrar}`: También puedes borrar cada evento desde la página. «Exportar» descarga tus eventos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `calendar_events` con `{id, title, date, all_day, start, end, color, repeat, notes}` | `js/events.js:15`, `:79-107`, `:169-176` |
| Clave `calendar_view` con la última vista | `js/main.js:39`, `:784-793` |
| Festivos calculados en el código | `js/dates.js:45-75` |
| Exportar e importar JSON local | `js/events.js:189-196`, `js/main.js:640-652`, `:692-737` |
| Borrado evento por evento | `js/main.js:576-584` |

## Formateador de código (`code_formatter`)

- `{qué hace}`: Ordena código CSS, HTML o SQL: lo formatea o lo minifica y avisa de lo que quedó sin cerrar.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `code_formatter_last` con `{language, mode, indent, uppercase_keywords, text}` | `js/main.js:7`, `:227-242` |
| Texto solo si ≤ 200 KiB | `js/main.js:15`, `:229-236` |
| «Limpiar» borra lo guardado | `index.html:53-59`, `js/main.js:492-499` |

## Calculadora financiera (`financial_calculator`)

- `{qué hace}`: Calcula la cuota de un préstamo con su tabla de amortización, el interés simple y compuesto, el ahorro con aportes mensuales y la conversión de tasas.
- `{lo que guarda}`: El último cálculo que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los cálculos usan cuota fija mensual y tasas vencidas, y no incluyen seguros, comisiones ni cambios de tasa: la cuota de tu banco puede ser mayor.

| Afirmación | Evidencia |
|---|---|
| Clave `financial_calculator_last` con `{calculation, fields}` | `js/main.js:15`, `:914-928`, `:975-986` |
| Aviso de cuota fija, seguros, comisiones y tasas vencidas | `index.html:110-113`, `:452-455` |

## Generador de códigos QR y de barras (`generator_barcodes_qr`)

- `{qué hace}`: Crea códigos QR y códigos de barras, y deja descargarlos, copiarlos o imprimirlos.
- `{lo que guarda}`: Las opciones que elegiste, y el último texto del QR de texto y el del código de barras, si cada uno tiene 2048 caracteres o menos. Nunca guarda el nombre ni la clave de una red Wi-Fi, los datos de un contacto, el número ni el mensaje de WhatsApp, ni las listas de «Varios a la vez».
- `{botón propio para borrar}`: —
- `{lo propio, después del botón}`: Al descargar un código, el nombre del archivo puede incluir el nombre de la red Wi-Fi, el del contacto o el número de WhatsApp. Ese archivo queda en tu equipo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `generator_barcodes_qr_last`: opciones, `qr_text` y `barcode_text` si ≤ 2048 | `js/main.js:31`, `:256-280` |
| No guarda Wi-Fi, contacto, WhatsApp ni lotes | `js/main.js:1-4`, `:256-275` |
| Nombre de archivo con red, contacto o número | `js/main.js:186-195`, `:340`, `:359`, `:371` |

## Formateador de JSON (`json_formatter`)

- `{qué hace}`: Ordena un JSON: lo formatea o lo minifica, ordena sus claves si lo pides y avisa de los errores.
- `{lo que guarda}`: Las opciones que elegiste y el último texto que pegaste, si ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra el texto, también el guardado.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `json_formatter_last` con `{mode, indent, sort_keys, text}` | `js/main.js:14`, `:183-198` |
| Texto solo si ≤ 200 KiB | `js/main.js:21`, `:185-191` |
| «Limpiar» | `index.html:47-49`, `js/main.js:453-459` |

## Calculadora de materiales (`materials_calculator`)

- `{qué hace}`: Calcula cuánto material comprar para obras pequeñas: muros, concreto, pañete y pintura, y pisos.
- `{lo que guarda}`: El tipo de obra que elegiste y los valores que escribiste en sus campos.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Las cantidades son aproximadas y usan rendimientos habituales: confírmalas con el empaque de cada producto y compra un poco de más.

| Afirmación | Evidencia |
|---|---|
| Clave `materials_calculator_last` con `{job, fields}` | `js/main.js:19`, `:59-96`, `:1262-1274` |
| Aviso de cantidades aproximadas | `index.html:145-146` |

## Calculadora de medidas (`measurement_calculator`)

- `{qué hace}`: Convierte entre unidades de longitud, masa, volumen, temperatura, área, tiempo, cocina, velocidad, datos, energía y presión.
- `{lo que guarda}`: Tu última conversión: la magnitud, el valor, el ingrediente y las unidades que elegiste.
- `{botón propio para borrar}`: —
- `{avisos propios}`: Los pesos de cocina son aproximados.

| Afirmación | Evidencia |
|---|---|
| Clave `measurement_calculator_last` con `{magnitude, value, ingredient, pairs}` | `js/main.js:16`, `:177-183` |
| Aviso de pesos de cocina | `index.html:106-107` |

## Generador de contraseñas (`password_generator`)

- `{qué hace}`: Genera contraseñas al azar con la longitud y los tipos de caracteres que elijas.
- `{lo que guarda}`: Solo las opciones que elegiste: la longitud, los tipos de caracteres y si se evitan los caracteres que se confunden. Nunca guarda ninguna contraseña.
- `{botón propio para borrar}`: —
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `password_generator_options` con `{length, uppercase, lowercase, numbers, symbols, avoid_confusing}` | `js/main.js:8`, `:171-189` |
| La contraseña no se guarda | `js/main.js:1-3`, `:65`, `:251` |

## Convertidor de PDF a Markdown (`pdf_to_md`)

- `{qué hace}`: Convierte un PDF con texto en un archivo Markdown (`.md`).
- `{lo que guarda}` (variante sin almacenamiento): Esta web no guarda nada en tu navegador ni en ningún otro sitio. El PDF que eliges se lee en tu equipo y nunca se envía: ni al titular ni a ningún servicio.
- `{terceros}`, además de los comunes: jsDelivr también entrega la librería pdf.js, que tu navegador pide al convertir un PDF, junto con los archivos de apoyo que necesite ese PDF (tablas de caracteres, fuentes o decodificadores). Se piden archivos de la librería, nunca se envía tu PDF; el nombre de lo que se pide puede dejar ver un rasgo técnico del documento, como el alfabeto que usa.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Sin localStorage ni cookies | grep sin resultados en `js/` |
| PDF leído en local | `js/main.js:242-246`, `js/pdf_reader.js:442` |
| pdf.js pedido al convertir | `js/pdf_reader.js:87` |
| CSP sin formularios ni otros destinos | `index.html:7-8` |

## Cotizaciones y cuentas de cobro (`quotes_and_bills`)

- `{qué hace}`: Prepara cotizaciones y cuentas de cobro para un negocio pequeño o una persona independiente, y las entrega en PDF, impresas o por WhatsApp o correo.
- `{lo que guarda}`: Los datos de tu negocio (con el logo y los datos de pago que escribas), tus clientes (nombre, NIT o cédula, teléfono, correo y dirección), tus productos, tus cotizaciones y cuentas de cobro (cada una con los datos de su cliente) y los consecutivos.
- `{botón propio para borrar}`: También puedes borrar desde la página cada cliente, producto y documento. «Exportar» descarga todos tus datos en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{lo propio, después del botón}`: Si guardas datos de tus clientes, tú decides sobre ellos: te corresponde tratarlos según la Ley 1581 de 2012.
- `{enlaces que salen}` (sección 4, al final): Los botones de WhatsApp y de correo solo actúan cuando los tocas. WhatsApp abre `wa.me` con el teléfono del cliente, si lo tiene, y un resumen del documento (nombre del cliente, tipo y número, nombre del negocio, total y, si la tiene, la fecha de validez o de vencimiento); el correo abre tu programa de correo dirigido al correo del cliente, si lo tiene, con el mismo resumen. Lo que pase desde ahí lo rigen WhatsApp o tu proveedor de correo.
- `{avisos propios}`: Esta web no es facturación electrónica, y los documentos que genera no son facturas electrónicas. Revisa los valores, el IVA y la retención antes de enviarlos.

| Afirmación | Evidencia |
|---|---|
| Clave `quotes_and_bills_data` con negocio, clientes, productos, documentos y consecutivos | `js/store.js:41-56`, `js/document_model.js:737-747` |
| Campos del cliente | `js/document_model.js:618-631` |
| Datos de pago y logo | `js/document_model.js:586`, `:608`; `js/view_business.js:145-207` |
| Borrado uno por uno; exportar e importar | `js/view_lists.js:77-86`, `js/view_business.js:212-289` |
| WhatsApp y correo al tocar, con el resumen | `js/view_editor.js:673-701`, `js/document_layout.js:436-475` |
| No es facturación electrónica | `index.html:566-571`, `js/document_layout.js:37` |

## Generador aleatorio (`random_generator`)

- `{qué hace}`: Saca números al azar, elige personas de una lista, la mezcla o la reparte en equipos, y tira dados y monedas.
- `{lo que guarda}`: Las opciones que elegiste, la lista que escribiste (si ocupa 50 KB o menos) y el historial de las últimas 50 tiradas, que puede incluir los nombres que salieron.
- `{botón propio para borrar}`: El botón «Borrar historial» borra el historial; la lista se borra vaciando su campo.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `random_generator_last` con opciones, lista e historial | `js/main.js:18`, `:198-230` |
| Lista ≤ 50 KiB; historial de 50 | `js/main.js:24`, `:28`, `:211-213` |
| «Borrar historial» | `js/main.js:671-676` |

## Comparador de textos (`text_diff`)

- `{qué hace}`: Compara dos textos y muestra qué líneas y palabras cambiaron.
- `{lo que guarda}`: Las opciones que elegiste y los dos últimos textos, también los abiertos desde un archivo, si cada uno ocupa 200 KB o menos.
- `{botón propio para borrar}`: El botón «Limpiar» borra los dos textos, también los guardados.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `text_diff_last` con `{view, only_changes, ignore_spaces, ignore_case, before, after}` | `js/main.js:7`, `:173-186` |
| Textos solo si ≤ 200 KiB | `js/main.js:17`, `:138-141` |
| Archivos leídos en local | `js/main.js:747-781` |
| «Limpiar» | `index.html:48-53`, `js/main.js:727-735` |

## Lista de tareas (`to_do_list`)

- `{qué hace}`: Es una lista de tareas personal, con fecha límite, prioridad y notas opcionales.
- `{lo que guarda}`: Tus tareas (título, nota, fecha límite, prioridad, si está hecha y sus fechas de creación y de cierre) y el filtro que elegiste.
- `{botón propio para borrar}`: También puedes borrar cada tarea desde la página, y el botón «Borrar hechas» borra todas las tareas hechas. «Exportar» descarga tus tareas en un archivo JSON en tu equipo, y «Importar» lee uno que elijas; ninguno de los dos envía nada.
- `{avisos propios}`: —

| Afirmación | Evidencia |
|---|---|
| Clave `to_do_list_tasks` con `{id, title, note, due_date, priority, done, created_at, done_at}` | `js/main.js:20`, `:195-201` |
| Clave `to_do_list_view` con `{filter, more_open}` | `js/main.js:21`, `:215-225` |
| Borrar tarea y «Borrar hechas»; exportar e importar | `index.html:169-174`, `js/main.js:542-552`, `:604-624`, `:726-797` |

## Simulador de centro de distribución (`warehouse_dashboard`)

- `{qué hace}`: Simula en 3D un centro de distribución, con datos simulados.
- `{lo que guarda}`: La configuración de la simulación: los valores de los controles, la del patio, el catálogo de mercancía y su reparto, la velocidad y si el sonido está silenciado. No guarda datos personales.
- `{botón propio para borrar}`: El botón «Valores de fábrica» la borra.
- `{terceros}`, además de los comunes: **Google Fonts** (`fonts.googleapis.com` y `fonts.gstatic.com`): la tipografía Inter.
- `{avisos propios}`: Los datos de la simulación son simulados y no representan una operación real.

| Afirmación | Evidencia |
|---|---|
| Clave `warehouse_dashboard_settings` con `{params, yard, speed, muted, catalog, allocation}` | `js/settings.js:10`, `:39-45`; `js/main.js:109-123` |
| «Valores de fábrica» borra la clave | `index.html:185-188`, `js/settings.js:47-53` |
| Google Fonts | `index.html:9-12` |
| Datos simulados | `index.html` del portal, `:39` |
````
