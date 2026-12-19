# Informe de pruebas: password_generator con el catálogo de bots (piloto 6.7)

Fecha: 2026-12-19. Autora: Violeta. Encargo: orden del titular del 2026-12-19, paso 6.7 de la fase 6 de agents-work (D-81, D-82, D-83). No es una entrega nueva de Damián: pruebo el proyecto tal como está (último cambio de producto: `9ed86bc`, comentarios en inglés). Sin bots «Destructivo» autorizados.

Marco: comprobado = lo ejecuté y vi el resultado. Leído = lo vi en el código o los documentos. Hipótesis = sospecha sin reproducir.

## 1. Resumen

| Grupo | Ejecutadas | PASA | FALLA | BLOQUEADA | NO EJECUTADA |
|---|---|---|---|---|---|
| Suite automática del proyecto (`python tests/run_tests.py`) | 57 | 55 | 2 | 0 | 0 |
| Comprobaciones de bots (fuera de la suite) | 18 | 17 | 1 | 0 | 0 |
| Controles negativos (la prueba puede fallar) | 20 | 20 | 0 | 0 | 0 |
| Pruebas que no pude hacer | 0 | 0 | 0 | 0 | 8 |
| **Total** | **95** | **92** | **3** | **0** | **8** |

- La suite tenía 50 pruebas, todas en verde, antes de mi trabajo. Añadí 7 (`tests/violeta_catalog.test.js`): 5 pasan y 2 fallan por defectos reales del producto (E-010, E-011). Total 57; sale con código 1.
- Hay 3 errores reproducidos: E-009 (Medio), E-010 (Bajo), E-011 (Bajo). Ninguno es crítico. La generación, la entropía, los niveles, el copiado, la privacidad y el teclado funcionan.
- Los errores de las fases anteriores: ver sección 2.

### Detalle de las comprobaciones de bots

| Id | Comprobación | Estado |
|---|---|---|
| B1 | Diseño adaptable: 5 tamaños (320x568 a 1440x900) por texto al 100 % y 200 % (10 corridas) | FALLA (E-009) |
| B2 | Contraste: 37 textos y 10 bordes en 7 estados (4 niveles, aviso, Copiada, Copia a mano) | PASA |
| B3 | Teclado: recorrido con Tab real, 11 paradas, foco visible | PASA |
| B4 | Teclado: Enter y Espacio, flechas, Inicio y Fin, Enter en el campo de longitud | PASA |
| B5 | Portapapeles real con clic real, 3 configuraciones (16, 64 con símbolos, 8 solo símbolos) | PASA |
| B6 | Red y privacidad: solo GET, contraseña ausente de URL, cuerpo, almacenamiento, cookies y DOM | PASA |
| B7 | Con los CDN bloqueados la página genera y copia; sin excepciones | PASA |
| B8 | Animación: normal, movimiento reducido (0 dibujos) y pestaña oculta (0 dibujos) | PASA |
| B9 | Carga y generación: DCL 82-121 ms, LCP 96-132 ms, CLS 0, una generación 0,1 ms (mediana) | PASA |
| B10 | Memoria: más de 8.000 regeneraciones, montón plano (+15 KB), 82 nodos del DOM | PASA |
| B11 | Árbol de accesibilidad: nombres, roles, idioma, puntos de referencia | PASA |
| B12 | Secretos: archivos actuales y los 37 commits que tocan la carpeta | PASA |
| B13 | Revisión estática: sin `innerHTML`, `eval` ni `target=`; `Math.random` solo en el fondo decorativo | PASA con observaciones |
| B14 | `deno fmt --no-config --check js tests` y `deno lint --no-config js tests` | PASA |
| B15 | Versiones de Font Awesome 6.7.2 y Three.js 0.170.0 iguales en `index.html`, `CREDITS.md` y `CLAUDE.md` 2.3 | PASA |
| B16 | README: el comando `python ../dev_server.py` arranca el sitio (lo usé con puerto 8123) | PASA |
| B17 | Control de cambios: `js/`, `css/` e `index.html` sin cambios de producto desde `9ed86bc` | PASA |
| B18 | Textos visibles en español, tildes y tono (lectura de `index.html` y `main.js`) | PASA |

Los controles negativos son: 16 mutaciones del producto (sección 4), los 3 archivos de prueba de las recetas, y la copia con E-010 y E-011 corregidos donde mis 7 pruebas pasan 7/7.

## 2. Estado de errores anteriores

Informe anterior: `docs/pruebas/2026-12-06-encargo-2-fase-4-vuelta-2.md`.

| Id | Estado | Cómo lo comprobé |
|---|---|---|
| E-001 a E-004 | CORREGIDO (ya lo estaban en ese informe) | No los repetí. La suite previa de 50 pruebas pasa entera. |
| E-006 | CORREGIDO | `docs/03-arquitectura.md` lista `violeta_extra.test.js` (línea 21). Ver la nota al final de esta sección. |
| E-007 | CORREGIDO | `CONTEXTO.md` y `docs/03-arquitectura.md` dicen 2026-12-19 y 2026-12-06; el plan, 2026-12-06. |
| E-008 | PERSISTE, con aprobación del titular | La sección 2 de `CONTEXTO.md` sigue diciendo «Fase en curso: ninguna» y «Siguiente paso: las pruebas a mano de la fase 4», mientras la tabla de la cadena dice otra cosa. El plan (2026-12-06) registra que el titular aprobó dejarlo así. |

(E-005 era de `calendar`; no es de este proyecto.)

Nota. `docs/03-arquitectura.md` no lista todavía `violeta_catalog.test.js`, el archivo que añado hoy. Es el mismo caso de E-006: no lo registro como error nuevo porque lo causo yo; Antonella debe pedir a Thiago que lo añada al árbol (ver dudas).

## 3. Errores

### E-009: el control deslizante de longitud mide 32 px de alto (Medio, accesibilidad táctil)
- **Pasos para reproducir:**
  1. Abrir la página en 360x740 con el texto al 100 %.
  2. Medir `#length_slider` (`getBoundingClientRect`).
  3. Repetir en 320x568, 390x844, 768x1024 y 1440x900.
- **Esperado:** objetivo táctil de al menos 44 px (guía D.3 y W-24, [O]).
- **Obtenido:** 32 px de alto en los 5 tamaños (anchos 246 a 438 px). Los demás controles táctiles pasan. Con el texto al 200 % el bot no lo marca, porque la etiqueta de al lado ya mide más.
- **Frecuencia:** siempre (5 de 5).
- **Causa:** hipótesis, no confirmada: el `height` del `input[type=range]` en `css/styles.css`.
- **Matiz:** la regla de calidad del proyecto (`CLAUDE.md` 1.5) no fija el tamaño táctil; la guía manda. Lo dejo en Medio por ser de uso con el dedo en un celular. Antonella puede bajarlo a Bajo si el titular lo acepta por escrito.
- **Prueba automática:** no la escribí; el hallazgo sale del bot BotDeRevisiónDeDiseñoAdaptable (receta nueva), que sirve de comprobación.
- **Estado:** abierto.

### E-010: una longitud escrita con exponente se corrige distinto al salir del campo (Bajo)
- **Pasos para reproducir:**
  1. Abrir la página.
  2. Escribir `2e1` en el campo «Longitud, en número» (con inserción real de texto).
  3. Pulsar Tab para salir del campo.
- **Esperado:** `2e1` vale 20 y se queda en 20.
- **Obtenido:** mientras se escribe la página usa 20; al salir cambia a 8. Igual con `1e1` (10 pasa a 8) y `0.5e2` (50 pasa a 8). `1e2` (100) pasa a 8, y debería quedar en el máximo, 64.
- **Frecuencia:** siempre (4 de 4, y la prueba automática lo repite en cada corrida).
- **Causa:** hipótesis: el evento de escritura usa `Number()` y el de salida usa `Number.parseInt` (que se detiene en la «e»). Sin confirmar en el código en ejecución.
- **Prueba:** `una longitud escrita con exponente vale lo mismo al salir del campo (E-010)` en `tests/violeta_catalog.test.js`. Falla hoy; no la aflojé. Con una corrección en una copia (usar `Math.trunc(Number(...))` al salir) pasa.
- **Estado:** abierto.

### E-011: un valor guardado que es un texto o una lista usa su `.length` como longitud (Bajo)
- **Pasos para reproducir:**
  1. En la consola, `localStorage.setItem("password_generator_options", JSON.stringify("a".repeat(20)))`.
  2. Recargar.
- **Esperado:** el valor guardado no es un objeto de opciones: se descarta y queda la longitud por defecto, 16 (el plan dice «valores corruptos descartados»).
- **Obtenido:** la longitud es 20. Con una lista de 30 elementos, 30. Los números, `null`, una clave `__proto__` y `{"length":"20"}` sí se descartan bien.
- **Frecuencia:** siempre (2 de 2 formas).
- **Causa:** hipótesis: `sanitize_options` lee `stored?.length` sin comprobar que `stored` sea un objeto.
- **Impacto:** casi nulo: solo ocurre si alguien edita a mano el almacenamiento. Por eso Bajo.
- **Prueba:** `un valor guardado que no es un objeto se descarta, aunque tenga longitud (E-011)`. Falla hoy. Con una corrección en una copia pasa.
- **Estado:** abierto.

### Observaciones (Informativo, sin error)
- Ctrl+A dentro del cuadro de la contraseña selecciona toda la página (370 caracteres), porque es un `div role="textbox"`, no un campo. No lo trato como error: es un efecto del diseño elegido.
- No hay `integrity` (SRI) en los dos recursos por CDN ni política CSP. La CSP está en «Queda fuera» aprobado. SRI no figura como decisión: es una duda (sección 7).
- `CREDITS.md` dice «iconos junto a los botones y los avisos», pero el aviso de «Debe quedar al menos un tipo» no tiene icono (leído). Es una imprecisión menor de redacción.
- El cuadro de la contraseña no anuncia por sí solo una contraseña nueva a un lector de pantalla; sí se anuncia «Contraseña copiada». No lo probé con un lector real.
- El plan fija que a 360x740 la página exige unos 34 px de desplazamiento vertical. Lo vi; es conocido.
- `js/texts.js` no existe aunque `CLAUDE.md` 2.5 lo pide: el plan del 2026-12-04 lo deja en «Queda fuera», aprobado por el titular. No es hallazgo.

## 4. Bots del catálogo

Seguí «Cómo elegir» de `catalogo/pruebas.md` con este perfil: producto web, estático, sin cuentas ni servidor, con portapapeles, almacenamiento local y un fondo 3D.

Secciones que aplican: «Todos» (4 a 9, 17, 26), Web (5, 6, 10, 15), accesibilidad y diseño adaptable (los de la sección 7 con «Web»), cálculos y reglas, y texto (sección 21 en lo que toca a manuales y textos).

### Bots usados

Los agrupo por receta. «Receta» dice si la creé, la pulí o no cambió (no había recetas antes: la carpeta `recetas/` no existía y la creé).

| Bot (catálogo) | Cómo lo hice | Receta |
|---|---|---|
| BotSelectorDeBots, BotPlanificadorDePruebas | Esta sección y la tabla del resumen | Sin receta (es método, no herramienta) |
| BotDeEjecuciónDePruebas, BotDePruebaDeRegresión, BotDeDetecciónDeRegresiones, BotDeControlDeCambios | `python tests/run_tests.py` (50 de 50 antes de mi trabajo) y `git log` de producto | Sin receta propia: usa el ejecutor del proyecto |
| BotDeValidaciónDeCálculos | 30 combinaciones de tipos y 57 longitudes contra una tabla calculada aparte con Python (`decimal`, 40 dígitos) | Sin receta: la tabla es propia del proyecto |
| BotDePruebaAleatoria, BotDePruebaBasadaEnPropiedades, BotDeValidaciónDeReglas, BotDeValidaciónDeEstados | Recorrido de 300 acciones con semilla fija 20261219 y reglas comprobadas tras cada acción | Sin receta (método propio del proyecto) |
| BotDePruebaDeCasosExtremos, BotDeValidaciónDeEntradas, BotDeValidaciónDePersistencia | Campo de longitud con valores límite y almacenamiento corrupto (E-010, E-011) | Sin receta |
| BotDePruebaWebDeExtremoAExtremo (flujo completo) | Clic real, portapapeles real, 3 configuraciones | Sin receta: el guion es de esta página |
| BotDeRevisiónDeDiseñoAdaptable, BotDePruebaDeDiseñoAdaptableWeb, BotDeDetecciónDeSolapamientos, BotDeDetecciónDeTextoCortado, BotDeDetecciónDeTextoSuperpuesto, BotDeEscaladoDeTexto | `BotDeRevisiónDeDiseñoAdaptable.ts` | **Nueva** (1.0) |
| BotDeContraste, BotDeLegibilidad, BotDeRevisiónDeColores | `BotDeContraste.ts` | **Nueva** (1.0) |
| BotDeNavegaciónPorTeclado, BotDePruebaDeAccesibilidadWeb | `BotDeNavegaciónPorTeclado.ts` y pulsaciones de Enter, Espacio y flechas | **Nueva** (1.0) para el recorrido con Tab |
| BotDeLectorDePantalla | Solo el árbol de accesibilidad (no un lector real) | Sin receta; parcial |
| BotDeAuditoríaVisual | Capturas de los 5 tamaños, vi dos | Va con la receta de diseño adaptable |
| BotDePruebaDeAnimaciones, BotDeFPS, BotDeCPU | Contadores de dibujo y de cuadros por segundo en 3 modos | Sin receta (guion de esta página; ver límites) |
| BotDeRendimiento, BotDeCargaDeRecursos, BotDeFugasDeMemoria | Métricas de carga y montón | Sin receta |
| BotDePrivacidad, BotDeProtecciónDeDatos | Registro de red y almacenamiento | Sin receta |
| BotDeDetecciónDeRecursosFaltantes | Favicon y referencias; los 2 CDN bloqueados | Sin receta |
| BotDeRevisiónDeSecretos, BotDeRevisiónDeConfiguración, BotDeAuditoríaDeSeguridad, BotDeAnálisisEstático, BotDeRevisiónDeCódigo | `grep` de patrones en archivos e historial, `deno fmt` y `deno lint`, revisión de los sumideros peligrosos | Sin receta (comandos de lectura) |
| BotDeVerificaciónDeManuales, BotDeDocumentaciónTécnica, BotDeOrtografía y textos | README, CREDITS, CONTEXTO y textos de interfaz | Sin receta |
| BotDeDependencias, BotDeLicencias | Versiones y licencias leídas en `CREDITS.md`; coherencia con `CLAUDE.md` | Sin receta; sin consulta de avisos de seguridad (ver «No cubierto») |
| BotValidadorDeResultados, BotDeReporteConsolidado, BotDeAprendizajeDeIncidentes | Controles negativos y este informe | Sin receta |

Dos pulidos de mis propias recetas, en esta misma sesión (antes de entregarlas): el bot de diseño adaptable forzaba un ancho que Chrome ensanchaba (`mobile: true`) y escondía el desborde; y el de teclado confundía dos botones distintos con el mismo nombre. Los dos quedaron corregidos en la versión 1.0 que entrego, y sus archivos de prueba lo comprueban.

### Controles negativos de las pruebas (copia en mi carpeta temporal)

Alteré una copia del proyecto, una mutación cada vez, y corrí solo mi archivo de pruebas:

| Mutación | ¿Cae? |
|---|---|
| Redondeo de la entropía: `round` a `floor` | Sí |
| Niveles: Fuerte desde 61, Aceptable desde 41, Muy fuerte desde 91 (3 mutaciones) | Sí, las 3 |
| Sin un carácter obligatorio de cada tipo | Sí |
| «Evitar confusos» ignorado | Sí |
| El «Copiada» dura 1 s, y 3 s (2 mutaciones) | Sí, las 2 |
| Las opciones guardadas incluyen la contraseña | Sí |
| El campo corrige hasta 65 | Sí |
| Sin barajar | Sí |
| El conjunto de mayúsculas pierde la Z | Sí |
| La contraseña sale con 1 carácter de más | Sí |
| El control deslizante no actualiza el campo | Sí |
| Longitud guardada aceptada hasta 164 | Mis pruebas solas, no; la suite completa sí (3 pruebas caen) |
| `Math.log2(x)` por `Math.log(x) / Math.LN2` | No cae: es equivalente (da el mismo resultado), no cuenta |

Resultado: 15 de 15 mutaciones reales caen con la suite completa; 14 de 15 con mi archivo solo. Una mutación es equivalente y no cuenta.

### Bots descartados (con su motivo)

| Bots | Motivo |
|---|---|
| Sección 4 (videojuegos) | El producto no es un juego. |
| Sección 11 (móvil nativo) | No es una app nativa; no hay emulador ni dispositivo en este equipo. Lo que se puede mirar de celular se hizo en el navegador, con tamaños de pantalla. |
| BotDePruebaDeCompatibilidadDeNavegadores | La ficha dice «No hoy»: solo hay Chrome. Lo recomiendo (sección 6). |
| BotDePruebaDeRecuperación, BotDePruebaDeInterrupciones, BotDePruebaDeLímites, BotDePruebaDeCargaWeb, BotDePruebaDeEstrés | Riesgo «Destructivo», el plan no los prevé. Además no hay servidor ni cola que saturar. |
| Cuentas, sesiones, roles, formularios con servidor, pagos, correo, subida y descarga de archivos, cookies, caché, SEO, enlaces rotos (secciones 5, 6 y 10 en lo que toca) | No aplica: una sola página estática, sin cuentas ni servidor; no hay enlaces, formularios que envíen ni cookies. Lo de cookies y almacenamiento sí se miró dentro de B6. |
| Secciones 13 y 14 (backend y datos), 16 (multijugador), 20 (tienda), 24 (panel de administración), 25 (.NET) | Sin señal en el producto: no hay backend, datos, analítica ni .NET. |
| BotDeComparaciónDeCapturas | No hay capturas de referencia aprobadas. |
| BotDeDetecciónDeElementosDesalineados, BotDeRevisiónDeTipografía | No hay cuadrícula ni escala tipográfica definidas contra las que medir; el valor sería bajo. |
| BotDePresupuestoDeRendimiento | El proyecto no define un presupuesto; medí y lo dejo como dato. |
| BotDeGPU, BotDeRendimientoPorDispositivo | «No hoy» en las fichas. |
| BotDeActualizaciones, localización y traducción | Un solo idioma y una sola versión de formato. |
| BotDeAnálisisDeComplejidad, BotDeCódigoDuplicado, BotDeGeneraciónDePruebas | 351 líneas en `main.js`: poco valor; las pruebas las escribí a mano. |
| BotDeGestiónDeConfiguración, BotDePruebaDeConfiguración, BotDeObservabilidad | Sin entornos ni servicio en producción. |
| BotDeResoluciónDeConflictos | Ningún bot se contradijo con otro. |

Los bots que dependen de herramientas que no hay (cobertura de código, escáner de vulnerabilidades, lector de pantalla real) están en «No cubierto».

## 5. No cubierto

1. **Avisos de seguridad de las dependencias** (Three.js 0.170.0, Font Awesome 6.7.2): no consulté bases de vulnerabilidades. Solo comprobé versión, licencia y coherencia entre documentos. NO EJECUTADA.
2. **Cobertura de código:** sin herramienta instalada para medirla en el navegador. NO EJECUTADA. Las mutaciones dan una idea indirecta (15 de 15 reales caen), no un porcentaje.
3. **Tope de 30 cuadros por segundo del fondo:** el Chrome sin pantalla ya corre a unos 30,3 cuadros por segundo, así que no se distingue el tope del ritmo de la plataforma. NO EJECUTADA. La pausa con pestaña oculta la hace también el navegador, así que no aísla que la página cancele por sí misma.
4. **Lector de pantalla real** (NVDA, VoiceOver, TalkBack): solo el árbol de accesibilidad. NO EJECUTADA.
5. **Otros navegadores** (Firefox, Safari, Edge) y **celulares reales:** solo Chrome 159 de escritorio. NO EJECUTADA.
6. **Los 5 bots «Destructivo»**, por la razón de arriba. NO EJECUTADA.
7. **Uniformidad estadística** del generador con muchas muestras. NO EJECUTADA. Probé las reglas (alfabeto, uno de cada tipo, longitud, rechazo de sesgo leído en el código), no la distribución.
8. **Publicación real en GitHub Pages:** solo local. NO EJECUTADA.

También sin cubrir: cambios del tamaño de la ventana en vivo, rotación de pantalla y la pestaña que se oculta mientras se copia.

## 6. Pruebas recomendadas

Recomiendo esta prueba: revisar en un celular iPhone y en uno Android real, con VoiceOver y con TalkBack, el flujo de generar, copiar y pegar en otra aplicación, y el arrastre del control deslizante con el dedo. Puede tomar 1 a 2 horas (estimado, no medido). Sirve para cubrir lo que el navegador de escritorio no muestra: portapapeles móvil, tamaño real del objetivo táctil (E-009) y lectura de la contraseña por un lector.

Recomiendo esta prueba: abrir la página en Firefox, Safari y Edge y repetir la suite y el recorrido por teclado. Puede tomar 1 hora (estimado, no medido). Sirve para cubrir diferencias del portapapeles, del campo numérico (E-010) y del almacenamiento.

Recomiendo esta prueba: una consulta de avisos de seguridad de Three.js 0.170.0 y Font Awesome 6.7.2 en sus páginas oficiales, y la decisión sobre SRI. Puede tomar 30 minutos (estimado, no medido). Sirve para cubrir el riesgo de cargar código de un tercero sin firma.

Recomiendo esta prueba: una prueba estadística del azar (chi cuadrado sobre un millón de contraseñas por conjunto de caracteres) fuera de la suite. Puede tomar 1 hora para escribirla y minutos para correrla (estimado, no medido). Sirve para confirmar que el muestreo por rechazo no deja sesgo.

Recomiendo esta prueba: medir en un celular de gama baja el costo del fondo 3D con la pestaña a 60 Hz, para ver el tope de 30 cuadros. Puede tomar 30 minutos (estimado, no medido). Sirve para el riesgo de gastar batería.

Recomiendo esta prueba: ejecutar con autorización, sobre una copia, los 5 bots «Destructivo» de la lista. Puede tomar 2 horas (estimado, no medido). Sirve para la prueba de interrupciones, recuperación y límites, que hoy no se hace.

## 7. Dudas para Antonella

1. **Los CDN.** Al cargar la página, Chrome pide Font Awesome (cdnjs) y Three.js (jsDelivr). No viaja ningún dato ni hay coste, pero el reglamento dice «sin servicios externos». Lo traté como comportamiento normal del producto y lo anoto. Opciones: (a) aceptarlo como parte de «la página tal como es»; (b) exigir una copia de las librerías, lo que el proyecto prohíbe (`CLAUDE.md` 2.3).
2. **Registrar mi archivo en `tests/index.html`.** Añadí `violeta_catalog.test.js` a `TEST_FILES`, como hizo en su día `47f657f` para `violeta_extra.test.js`. Puede leerse como «configuración del ejecutor». Opciones: (a) aceptarlo con ese precedente; (b) deshacerlo: sin esa línea mi archivo no corre en la suite. Dependo de tu decisión; lo dejé hecho.
3. **E-009.** Opciones: (a) que Damián suba el control deslizante a 44 px; (b) aceptarlo por escrito en el registro de decisiones del proyecto, con el motivo.
4. **E-010 y E-011.** Cambian el producto (`js/main.js`), así que necesitan aprobación del titular antes de que Damián los toque. Mis dos pruebas fallan hasta entonces. Opciones: (a) corregir los dos, cambios de pocas líneas; (b) aceptarlos y retirar mis dos pruebas a un archivo aparte (sería aflojar: no lo hago yo).
5. **Árbol de `docs/03-arquitectura.md`.** Debe listar `violeta_catalog.test.js`. Pasárselo a Thiago.
6. **Recetas.** Las tres recetas nuevas están fuera del proyecto, en `agents-work/catalogo/recetas/`, sin commit: las presentas tú al titular (D-82).
7. **SRI.** No hay decisión sobre `integrity` en los recursos de los CDN. Opciones: (a) añadirlo; (b) dejarlo por escrito como fuera de alcance, igual que la CSP.

## 8. Lecciones

- El bot de diseño adaptable no debe emular `mobile: true` en Chrome: ensancha la pantalla para que quepa el contenido y esconde el desborde horizontal. Se fija el ancho y se mide.
- `Network.setBlockedURLs` no bloqueó nada en este Chrome (159): para simular un CDN caído, `Fetch.enable` con `Fetch.failRequest` sí lo bloquea.
- Un identificador de parada de teclado como «button» no distingue dos botones: hay que usar la posición en el documento.
- Medir el tope de cuadros por segundo con un Chrome sin pantalla no sirve: el navegador ya corre al mismo ritmo.
- Una mutación equivalente (`log2` contra `log/LN2`) no cuenta como prueba débil: conviene anotarla para no perseguirla.
- Si una prueba nueva debe fallar hoy por un defecto real, comprobar en una copia corregida que pasa 7/7, para demostrar que el fallo es del producto y no de la prueba.

## 9. Guía leída

- `GUIA_PROYECTOS.md`: líneas 1 a 2007 de 2007 (en dos tandas: 1 a 1352 y 1353 a 2007). Secciones aplicadas: 1, 2, 7 (D.3), 11 (H.1 a H.7), 12 (I), 13 (J), 18.2.1 (W-1 a W-62) y 20.5.
- `docs/06-lecciones.md`: líneas 1 a 87 de 87.
- Catálogo: `catalogo/README.md`, `pruebas.md` (secciones 4 a 11, 15, 17, 21 y 26 completas, y los encabezados y fichas «Todos» del resto).
- Proyecto: `CLAUDE.md`, `CONTEXTO.md`, `README.md`, `CREDITS.md`, plan, decisiones, arquitectura, el informe anterior y el código de `js/`, `css/` e `index.html`.
- Sin choque entre las reglas del proyecto y la guía (E-009 muestra una regla que la guía fija y el proyecto no repite; no es un choque).

Programas usados: Deno 2.9.8 (herramienta de desarrollo del proyecto), Chrome 159 y Python (ya instalados). Sin descargas. Cierre de procesos: ver sección 10.

## 10. Archivos y commits

**Proyecto** (con commit):
- `tests/violeta_catalog.test.js` (nuevo, 7 pruebas).
- `tests/index.html` (una línea en `TEST_FILES`, ver duda 2).
- `docs/pruebas/2026-12-19-piloto-catalogo-bots.md` (este informe).

**Recetas** (fuera del proyecto, sin commit; las presenta Antonella), en `D:/Proyectos Andres/Aws Dev Layer/agents-work/catalogo/recetas/`:
- `BotDeContraste.md`, `BotDeContraste.ts`, `BotDeContraste.fixture.html` (nueva, 1.0)
- `BotDeRevisiónDeDiseñoAdaptable.md`, `BotDeRevisiónDeDiseñoAdaptable.ts`, `BotDeRevisiónDeDiseñoAdaptable.fixture.html` (nueva, 1.0)
- `BotDeNavegaciónPorTeclado.md`, `BotDeNavegaciónPorTeclado.ts`, `BotDeNavegaciónPorTeclado.fixture.html` (nueva, 1.0)

Creé la carpeta `recetas/` porque no existía; está en el README del catálogo.

**Temporales:** mis guiones, las copias para mutar y las capturas están en mi carpeta temporal, no en el proyecto.

**Procesos:** el servidor de desarrollo (`dev_server.py`, puerto 8123) y el Chrome sin pantalla (puerto 9333) los lancé yo y los cierro por su identificador al terminar, y lo confirmo en el mensaje final.

— Violeta · Testing y auditoría
