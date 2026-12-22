# Plan de trabajo — Simulador 3D de un centro de distribución (`warehouse_dashboard`)

Última actualización: 2026-12-22

Documento de planificación del proyecto. Se rige por las reglas de [CLAUDE.md](../../CLAUDE.md). Cada fase termina con una revisión en el navegador y la aprobación de la persona dueña antes de pasar a la siguiente. **Este plan reemplaza al del panel de bodega anterior**, que se había construido en esta misma carpeta; ver la sección 2 (en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md), D-01) para lo que se aprovecha y lo que se descarta.

Contenido migrado desde el `PLAN.md` original el 2026-12-04 (ver D-36 en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md)). El estado actual está en [CONTEXTO.md](../CONTEXTO.md).

Los números de sección que aparecen en los títulos y en el texto (3.5, 4.3, «sección 18»…) son los del `PLAN.md` original y se conservan para que las referencias internas sigan valiendo. Dónde quedó cada sección original: 1, 3, 7, 10 y 11 a 29 en este plan; 2 en [02-decisiones-tecnicas.md](./02-decisiones-tecnicas.md); 4, 5, 6 y 8 en [03-arquitectura.md](./03-arquitectura.md); 9 en [CONTEXTO.md](../CONTEXTO.md).

---

## 1. Visión

### 1. Qué es este proyecto (sección original 1)

Un simulador animado en 3D isométrico de un **centro de distribución genérico** que muestra el ciclo completo de la mercancía: llegada de tractomulas → descarga por rieles → reparto 70 % reserva / 30 % activo → montacargas y racks de reserva → picking en un multinivel de 5 pisos → bandas por piso que convergen en una banda principal → muros de consolidación → empaque → despacho → salida de camiones por horario. La prioridad es que **el flujo se entienda y se vea bien**, no la exactitud estadística.

Se puede pausar, acelerar (1×, 2×, 5×, 10×), reiniciar con una semilla (la misma semilla repite exactamente la misma corrida), mover los parámetros con sliders sin reiniciar, provocar cuatro disrupciones (banda caída, montacarga en mantenimiento, pico de pedidos, camión retrasado), tocar cualquier cosa (caja, camión, montacarga, operario) para ver su estado, **cancelar un pedido atascado** (como administrador) para que se vuelva a procesar, y oír un ambiente de bodega generado con Web Audio.

## 2. Objetivos y criterio de éxito

Sin registro en el PLAN.md original como sección propia. La sección original 1 fija la prioridad: que el flujo se entienda y se vea bien, no la exactitud estadística.

## 3. Alcance

La pantalla que sigue es la del plan inicial. Las rondas posteriores (sección 7 de este documento) la cambian; la sección original 13 dice que reemplaza a esta «donde se contradigan».

### 3. Pantalla

Un solo `index.html`: el lienzo 3D ocupa toda la ventana y los paneles flotan encima.

#### 3.1 Barra superior
Reproducir/pausar, velocidad (1×, 2×, 5×, 10× en un `radiogroup`), reloj simulado (HH:MM), semilla editable (número entero), **Reiniciar** (reconstruye con esa semilla), silencio, y rotar ◀ ▶.

#### 3.2 Panel izquierdo: parámetros en vivo
Sliders que aplican sin reiniciar (rangos y valores por defecto en la sección 5): intervalo medio de llegada de tractomulas, cajas por camión, tamaño de pallet, número de montacargas, de muelles, capacidad de reserva, umbral de reabasto, tasa de pedidos por minuto, líneas máximas por pedido, velocidad de bandas, número de muros y casillas por muro, estaciones de empaque y tiempo de empaque, puertas de despacho e intervalo de salida de camiones. Cada slider muestra su valor y es operable con flechas.

#### 3.3 Panel derecho: KPIs en vivo
Camiones recibidos, cajas recibidas, ocupación de la reserva (%), ocupación del activo por piso (5 barras), pedidos creados / en picking / en consolidación / empacados / despachados / cancelados, tiempo de ciclo promedio de un pedido (creación → despacho), cajas en bandas, utilización de montacargas y de empacadores (%), camiones despachados y salidas vacías.

#### 3.4 Panel de inspección
Aparece al elegir una entidad: tipo, id, estado actual, destino, pedido asociado y tiempo en el estado. Se elige con un clic en el 3D o desde una lista con buscador (sección 2, decisión 6).

#### 3.5 Disrupciones
Cuatro botones que se activan y desactivan (`aria-pressed`), cada uno con su banner de alerta mientras está activo: **Caída de banda principal**, **Montacarga en mantenimiento**, **Pico de pedidos** (x5 durante 2 minutos simulados, con cuenta regresiva) y **Camión retrasado** (el siguiente camión de recibo tarda el triple; el muelle queda vacío).

#### 3.5 bis Alertas y cancelación de pedidos
Un pedido se considera con problema cuando lleva más de `blocked_order_alert_s` (300 s simulados por defecto) sin avanzar: o una de sus líneas espera stock en el activo, o su caja espera casilla de muro en la banda. Eso genera:
- Un **banner de alerta** (`role="alert"`) con el motivo concreto, por ejemplo "Pedido #123 bloqueado: espera el SKU 07 (sin stock en el activo; 12 cajas en la reserva)" o "Muros llenos: la banda está atascada (pedido #131 espera casilla)", con un botón **Cancelar pedido** (y **Cancelar y reprocesar**).
- Una lista de **Pedidos con problema** en el panel de inspección, con los mismos botones, para poder cancelar sin hacer clic en el 3D.
- El botón también aparece al elegir un pedido o una de sus cajas en el panel de inspección, mientras su estado sea `CREATED`, `PICKING` o `CONSOLIDATING` (un pedido ya completo, empacado o despachado no se puede cancelar).
Hay una confirmación breve antes de cancelar. Cancelar no es una disrupción: es una acción de la persona administradora.

#### 3.6 Leyenda y FPS
Una leyenda de colores plegable y un contador de FPS opcional (tecla `F`). Si los FPS bajan de 40 de forma sostenida, se baja sola la calidad de las sombras y aparece un aviso discreto.

#### 3.7 Cámara
Zoom con la rueda (o pellizco), paneo arrastrando, giros de 90° con `Q`/`E` o los botones, con transición suave. Al acercarse mucho se ven los `order_id` sobre cajas y cubetas.

#### 3.8 Comportamiento común
- **Teclado:** Tab recorre los controles; los paneles se pliegan con sus botones; el lienzo recibe foco y se mueve con las flechas (paneo), `+`/`−` (zoom) y `Q`/`E` (giro); Escape cierra cajones y el panel de inspección. Foco siempre visible.
- **Lectores de pantalla:** las alertas y disrupciones se anuncian con `role="status"` / `role="alert"`; el lienzo tiene un resumen en `aria-label` (por ejemplo "Centro de distribución: 3 camiones en muelle, 42 pedidos en proceso"); la lista de entidades es el equivalente accesible del clic.
- **Celular (desde 360 px):** los tres paneles se convierten en cajones que se abren desde la barra inferior; el lienzo conserva el gesto de paneo y pellizco.
- Sin errores ni avisos en consola; `console.log` solo detrás de una constante `DEBUG`.

### Queda fuera (sección original 1, «Qué no es»)

- **No es un modelo estadístico ni una herramienta de planeación.** Los números son plausibles, no calibrados. No exporta datos ni compara escenarios.
- **No usa servidor, cuentas ni datos reales.** Todo es simulado en el navegador. Lo único que se recuerda en el equipo son los valores de los sliders, la semilla, la velocidad y el silencio (`localStorage`).
- **No usa modelos 3D de terceros ni archivos de sonido.** Todo se dibuja con geometría propia de Three.js y todo el audio se genera con osciladores y ruido.
- **No tiene rotación libre de cámara.** Solo zoom, paneo y giros de 90° en pasos.

Nota de la migración (2026-12-04): rondas posteriores cambiaron parte de esta lista. Las secciones originales 18, 20, 25 y 29 añaden descargas en CSV (la lista dice «No exporta datos»); la sección 24 quita la semilla de lo que se guarda; la sección 29 usa productos y precios reales tomados de la web (la lista dice «ni datos reales»). No se corrigió el texto original.

## 4. Fases

### 7. Fases de desarrollo (sección original 7)

| Fase | Contenido | Estado |
|---|---|---|
| 1 | **Cimientos.** Se reemplaza el proyecto anterior (se conservan `random.js` → `rng.js`, `motion.js` y `format.js`). `config.js`, `rng.js`, `sim_clock.js`, `event_queue.js` y la tabla de máquinas de estados, con sus pruebas en Node. `layout.js` con las zonas; escena estática con todas las zonas y letreros; cámara ortográfica con zoom, paneo y giros de 90°; cascarón de la página responsive (barra superior y cajones vacíos) y README | **Hecha** |
| 2 | **Recibo y reserva.** Camiones de recibo (llegada, cola, acople, puerta trasera), descarga por rieles, reparto 70/30 (cada caja con un solo SKU, SKU distintos entre las cajas de un camión), pallets por SKU y cubetas en recibo, montacargas con rutas por waypoints, racks de reserva con capacidad y alerta de reserva llena | **Hecha** |
| 3 | **Activo multinivel.** Estructura de 5 pisos con posiciones por SKU, stock por posición, elevador de cubetas, reposición en el piso, tareas de reabasto por umbral con prioridad sobre el guardado | **Hecha** |
| 4 | **Pedidos y picking.** Generación de pedidos y zona de clientes, pickers por piso, bandas de piso, espiral/rampa y banda principal con empalme y espaciado, etiquetas de `order_id` | **Hecha** |
| 5 | **Muros, empaque y despacho.** Casillas de muro con progreso y regla de "solo sale completo", cubetas de salida, estaciones de empaque con la caja sellada, puertas de despacho, carga y salida de camiones por horario, vía de salida y contadores, detección de pedidos bloqueados y la lógica de cancelar y reprocesar un pedido | **Hecha** |
| 6 | **Interfaz completa.** Sliders en vivo, panel de KPIs, panel de inspección (clic y lista con teclado), las cuatro disrupciones con sus banners, alertas de pedidos bloqueados con sus botones **Cancelar pedido** y **Cancelar y reprocesar**, lista de pedidos con problema, leyenda, FPS, semilla editable y reinicio, recuerdo de valores, cajones en celular | **Hecha** |
| 7 | **Audio.** Zumbido de bandas, pitido de reversa, motores de camión, "ding" y "zip", silencio y política de autoplay | **Hecha** |
| 8 | **Rendimiento y cierre.** 60 FPS con 1.000 cajas visibles (medido), baja automática de sombras, movimiento reducido, accesibilidad, checklist de CLAUDE.md 2.11, tarjeta del portal y fila de CLAUDE.md actualizadas, sección de cierre de este documento | **Hecha** |
| Encargo 2, fase 7 | **Calidad.** Pruebas de la lógica y de la página en `tests/`, ejecutadas en el navegador sin Node (sección 30 de la [arquitectura](./03-arquitectura.md)); `globalThis` en lugar de `window`; formato y análisis con Deno sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés | **Hecha** (2026-12-07; informes en [docs/pruebas/](./pruebas/)) |

Después de la fase 8 hubo rondas de ajustes (secciones originales 13 a 29), en la sección 7 de este documento.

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

## 5. Criterios de aceptación

Los valores de comprobación de la lógica están en [03-arquitectura.md](./03-arquitectura.md), sección 4.10. Cada fase y cada ronda dice cómo se probó en su propio cierre (sección 7 de este documento). Un checklist de CLAUDE.md 2.11 punto por punto: sin registro en el PLAN.md original (la fase 8 lo menciona como hecho). Desde la fase 7 del encargo 2 (2026-12-07) se cumplen además, comprobados, los puntos de pruebas en `tests/` en verde, `deno fmt --check` y `deno lint` sin diferencias ni advertencias, y comentarios en inglés (arquitectura, sección 30; informes en [docs/pruebas/](./pruebas/)).

## 6. Riesgos

### 10. Riesgos y cómo se manejan (sección original 10)

| Riesgo | Manejo |
|---|---|
| Se atasca la banda principal por muros llenos (es una decisión expresa, no un error) y puede terminar en bloqueo total | Alerta roja visible con el motivo concreto; la banda se reanuda sola al liberarse una casilla; la persona administradora cancela (o cancela y reprocesa) el pedido que bloquea, o mueve sliders, o reinicia. Con los valores por defecto las pruebas de 4.10 comprueban que no hay bloqueo total; no hay salida automática: la decisión es de la persona administradora |
| El pallet no tiene dónde guardarse o el empalme de las bandas de piso se queda esperando | El pallet espera en recibo con alerta; el empalme alterna entre las bandas que esperan para que ninguna se muera de hambre. Las pruebas de la sección 4.10 recorren miles de segundos simulados buscando atascos |
| Bajan los FPS con muchas cajas | `InstancedMesh` con pooling, geometría estática unida, sombras solo en pantalla ancha y baja automática de calidad; se mide en la fase 8 con 1.000 cajas |
| El 3D no carga (CDN caída) | Mensaje claro en pantalla; el resto de la página sigue siendo usable |
| Dos corridas con la misma semilla difieren | Todo el azar pasa por `Rng`; los eventos empatan por orden de inserción; nada depende del reloj real. Se prueba comparando KPI campo por campo |
| La interfaz tapa el 3D en celular | Cajones que se abren y cierran; el lienzo ocupa toda la ventana |
| Audio molesto o bloqueado por el navegador | Volumen bajo, silencio de un toque y recordado, y arranque solo tras la primera interacción |
| Accesibilidad de una escena 3D | Lista de entidades con buscador como equivalente del clic, resumen en `aria-label`, alertas con roles, atajos de teclado |
| Se pierde el trabajo anterior | Se reemplaza **sin respaldo**, por decisión de la persona dueña; solo sobreviven los tres archivos reutilizados |

## 7. Cierres y rondas de ajustes

### 11. Cierre de la fase 1 (cimientos)

**Qué quedó hecho**
- Lógica pura: `config.js` (21 parámetros con rango y paso, `Config` con avisos), `rng.js` (mulberry32 con `fork`), `event_queue.js` (montículo, empates por orden de inserción, cancelación), `sim_clock.js` (6 s simulados por segundo real a 1×, paso de 0,25 s, tope de pasos por cuadro) y `state_machines.js` (tablas de transiciones de 17 máquinas, con etiquetas en español).
- `layout.js`: 12 zonas con letrero, 4 racks dobles de reserva (416 ubicaciones, más que el máximo de 400 del slider), multinivel de 5 pisos con el sitio de cada uno de los 20 SKU, elevador, espiral que pasa por el lado oeste exactamente a la altura de la banda de cada piso, banda principal, muros a los dos lados de la banda, estaciones, puertas y vías. Muelles, puertas, muros, casillas y estaciones se acomodan según `Config`.
- Escena estática en una sola malla con color por vértice (14 llamadas de dibujo, unos 11.000 triángulos), cámara ortográfica isométrica con zoom (rueda y pellizco, hacia el cursor), paneo (arrastre y flechas), giros de 90° con Q/E o botones (300 ms, inmediato con movimiento reducido), rótulos de zona que mantienen su tamaño en pantalla y se acomodan o se ocultan si se pisan, y sombras solo en pantallas anchas con baja automática si los FPS caen de 40 durante 3 s.
- Cascarón de la página: barra superior (reproducir/pausar, velocidad 1×/2×/5×/10×, reloj, semilla con reinicio confirmado, giros, zoom, silencio), cajones vacíos (parámetros, indicadores, inspección) que en celular suben desde abajo, leyenda de colores, diálogo de atajos, contador de FPS (F), aviso si no carga el 3D. Atajos: Espacio, 1–4, Q/E, M, F, R, ?, Esc.
- Se borró el panel anterior sin respaldo, como se decidió.

**Pruebas**: 67 pruebas de Node (fuera del repositorio) sobre `rng`, `event_queue`, `sim_clock`, `state_machines`, `config`, `layout`, `camera_rig`, `format` y `motion`, todas pasan. En el navegador: sin errores ni advertencias en consola, atajos, cajones, diálogos, rueda, arrastre, pellizco, flechas, giros, movimiento reducido, pausa con la pestaña oculta, baja de sombras, ancho de 320 a 1920 px sin desplazamiento horizontal, y contraste de colores calculado (el más bajo, el borde de controles, 3,1 a 1).

**Qué no se pudo comprobar** (el panel del navegador de la sesión no estaba visible, así que se probó con un arnés que controla `requestAnimationFrame` y el tiempo)
- FPS reales y fluidez en un equipo concreto (se mide en la fase 8).
- El evento `close` de los diálogos y las transiciones CSS en un navegador real; se probó el código que reacciona al cierre, no el evento nativo.
- El aro de foco del lienzo con Tab, el gesto táctil real y lectores de pantalla.
- Los iconos de Font Awesome cargan (la fuente está disponible), pero no se vieron en una captura.

**Notas para las fases siguientes**
- `event_queue.js`, `rng.js`, `state_machines.js`, `motion.js`, `sku_name`, `PARAMETERS` y varias constantes de `config.js` todavía no las usa la página: se conectan desde la fase 2.
- El renderer solo dibuja cuando algo cambió (`mark_dirty`); las fases con cosas en movimiento deben marcarlo en cada cuadro.
- Las bandas y los letreros ya tienen su sitio en `layout.js`; las fases 2 a 5 usan esos puntos como rutas.

---

### 12. Cierre de las fases 2 a 8

Las siete fases se hicieron seguidas, por indicación de la persona dueña ("completa todas las fases sin detenerte"), así que las revisiones de cada fase se hicieron al final y no una por una.

**Qué quedó hecho**
- **Fase 2, recibo y reserva.** Camiones de recibo que llegan (el primero a los 10 s), hacen cola visible, se acoplan de reversa con giro y abren la puerta trasera; cajas por rieles hasta una mesa; reparto 70/30 con el flujo propio de la semilla; pallets de un solo SKU que se forman en 21 puestos y cubetas de seis cajas por piso; montacargas con horquilla, ruedas y luz que llevan los pallets a 416 ubicaciones de racks por una red de troncal y pasillos (un pasillo lo usa uno a la vez).
- **Fase 3, activo.** 20 SKU en 5 pisos con 40 cajas cada uno; elevador de cubetas; reabasto por umbral con prioridad para los SKU que ya tienen pedidos esperando; un pallet de reabasto se desarma en cubetas que suben al piso del SKU.
- **Fase 4, pedidos.** Pedidos con tasa de Poisson de la semilla; un operario por piso (hasta tres) recoge cada línea y la pone en la banda del piso; las bandas bajan por la espiral y se juntan en la principal con turnos para que ninguna se quede sin pasar; etiquetas con el número de pedido al acercarse; carrito "pedido web #N" sobre la zona de clientes.
- **Fase 5, muros, empaque y despacho.** Casillas con progreso y la regla "la cubeta solo sale cuando llegaron todas las líneas"; si no hay casilla la caja espera en la banda aunque se atasque; cubetas de salida, estaciones de empaque que sueldan la cubeta en un paquete sellado, puertas con su camión y salidas por horario (también vacías), y la lógica de cancelar y reprocesar un pedido.
- **Fase 6, interfaz.** Sliders en vivo, indicadores, inspección por clic o por lista con buscador, las cuatro disrupciones con sus avisos, avisos de pedidos bloqueados con el botón de cancelar, leyenda, FPS, semilla y reinicio, valores de fábrica, ajustes guardados y cajones en celular.
- **Fase 7, audio.** Zumbido de bandas (sube con las que trabajan), pitido de reversa, motor de camión, "ding" y "zip"; silencio recordado; el contexto de audio nace en la primera interacción.
- **Fase 8, cierre.** Movimiento reducido en la cámara y los efectos, pausa con la pestaña oculta, baja automática de sombras, código muerto quitado (`motion.js`, exportaciones sin uso), tarjeta del portal y fila de CLAUDE.md actualizadas.

**Cambios frente a lo planeado**
- **Estructuras en vivo.** Muelles, puertas, muros, casillas y estaciones que se pueden abrir con sliders se dibujan siempre al máximo; las que no están en servicio se ven cerradas (cubierta oscura) en lugar de reconstruir la escena al mover el slider. Por eso por defecto se ven 3 de 6 muelles, puertas y muros, y 3 de 8 estaciones.
- **Pallets.** Con 20 SKU, cada camión trae unas 4 cajas de cada uno, así que un pallet de 12 tarda varios camiones en llenarse: hay 21 puestos de formación (uno por SKU más uno de sobra) y el pallet incompleto sale a los 600 s en vez de a los 90 s. Si no hay puesto libre, la caja espera en la mesa y el camión detiene su descarga (contrapresión), nunca se arman pallets de una sola caja.
- **Valores por defecto.** Intervalo de camiones 570 s y 5 pedidos por minuto, para que entren aproximadamente las mismas cajas que salen (12,6 contra 12,5 por minuto). Con otros valores, la reserva se llena (y la alerta lo dice) o el activo se vacía.
- **Qué se dibuja una por una.** Las cajas en bandas, mesas, casillas y estantes del activo son instancias individuales (unas 400 a 1.000); las que van en un pallet, una cubeta o un camión las dibuja su contenedor (el pallet muestra una pila cuya altura sigue a su carga). La simulación sí lleva cada caja por separado (unas 950 al empezar).
- **Paneles.** Inspección y Disrupciones comparten el centro de la pantalla y se turnan; los avisos van en una pila bajo la barra superior. Cancelar un pedido siempre pasa por un diálogo con tres salidas (volver, cancelar, cancelar y reprocesar). La reserva se llena desde la fila de adelante para que se vea.
- **Cámara y rótulos.** Los rótulos de zona se acomodan o se ocultan si se pisan; las etiquetas de pedidos solo aparecen con el zoom alto.

**Pruebas.** 112 pruebas de Node, fuera del repositorio, todas pasan: 66 de lógica base y cámara, 30 de la simulación (determinismo con la misma semilla, conservación de cajas cada 600 s durante 36.000 s, cubeta de pedido que nunca sale antes de su última caja, cinco semillas de 36.000 s sin bloqueo total, atasco de muros con 1 muro de 4 casillas y 20 pedidos por minuto, cancelar y reprocesar, rechazo de cancelar lo ya completo, determinismo de la cancelación, reabasto, cuatro disrupciones, sliders subidos y bajados en marcha, 3.600 s con unas 1.200 cajas en 200 a 400 ms) y 16 de módulos puros (caminos, formato, lista de entidades, reparto 70/30 entre 68 % y 72 %, SKU distintos por camión). Una corrida de 200.000 s simulados con los valores por defecto termina sin errores. En el navegador: sin errores ni avisos en consola, clic sobre un camión, lista con buscador, disrupciones con sus avisos y la cuenta regresiva del pico, cancelar desde el aviso de un atasco, reinicio con confirmación, valores de fábrica, ajustes recuperados al recargar, audio que arranca tras la primera interacción, anchos de 320 a 1920 px sin desplazamiento horizontal, y unos 3 a 6 ms de CPU por cuadro a 1920 × 1080 con la simulación a 1× y a 10×.

**Qué no se pudo comprobar** (el panel del navegador de la sesión no estaba visible y se probó con un arnés que controla `requestAnimationFrame` y el tiempo)
- Los FPS reales en equipos concretos (solo se midió el tiempo de CPU por cuadro, no el de la GPU) y a 60 FPS sostenidos con 1.000 cajas en pantalla en un celular.
- Que el sonido se oiga bien (volumen, tono): se comprobó que se crea y funciona sin errores, no que suene agradable.
- Gestos táctiles reales, lector de pantalla, el aro de foco del lienzo con Tab y las transiciones CSS de los cajones en un navegador real.
- Los iconos de Font Awesome en una captura (la fuente carga y el glifo existe).

**Para saber al usarlo**
- Los atascos de los muros son deliberados: no se resuelven solos, los resuelve quien administra cancelando el pedido que bloquea.
- Con los valores por defecto la reserva se llena después de unas 22 horas simuladas (unas 3,7 reales a 1×) y aparece la alerta de reserva llena.
- Con 20 SKU y pallets de 12, mover el tamaño del pallet o los SKU por camión cambia mucho lo llenos que salen.

### 13. Ronda de ajustes del patio de recibo (camiones, parqueadero, talanqueras, inventario)

Esta sección **reemplaza** lo que digan las secciones 3 (pantalla), 4.3 (recibo), 4.5 (distribución) y 5 (configuración) donde se contradigan. Lo demás sigue igual.

**Qué cambió**
- **Parqueadero en orden.** Si todos los muelles están ocupados o bloqueados, los camiones entran al predio y se parquean en una de 20 plazas, que se llenan en orden (de la 1 en adelante). Cada vez que se libera un muelle, pasa un solo camión: el que le toque por prioridad y, entre iguales, el que llegó antes. El camión sale de su plaza en reversa, gira en el pasillo y va al muelle; los demás no se mueven, así que ya no titilan.
- **Camiones.** Todos con cabezote azul cielo y contenedor blanco con su número al centro de cada costado. El número no cambia nunca.
- **Primera pantalla = solo la bodega.** A pantalla completa (100 dvh). Los controles flotan encima. Más abajo, con scroll, hay una barra de secciones (que se queda arriba) y las secciones: Patio y muelles, Inventario, Parámetros, Indicadores, Inspección y Disrupciones. La rueda sola del mouse baja la página; Ctrl + rueda (o el pellizco) acerca la bodega. Lo que se elige con un clic sale en una tarjeta flotante con botón de cerrar (Escape también cierra). Elegir algo desde una lista de abajo sube la página a la bodega.
- **Entrada y salida con talanqueras estilo peaje.** Dos garitas, cada una con su carril de entrada y de salida; la barrera sube cuando el camión se registra y baja apenas pasa; un carril atiende a un camión a la vez.
- **Predio rectangular y sellado.** Cerca de alambre con postes alrededor; afuera hay pasto, árboles y carreteras sin fin: los camiones aparecen y desaparecen por el borde de la pantalla (el mundo se dibuja mucho más grande de lo que se ve).
- **10 muelles de recepción**, numerados (el número se ve sobre cada muelle).
- **Fecha, hora y ruta.** Cada camión tiene fecha y hora de llegada (el día 1 es hoy y arranca a las 6 a. m.) y una ruta de región a Bogotá: Caribe, Andina, Pacífica, Orinoquía o Amazonía, con ciudad y kilómetros aproximados.
- **Cajas.** Cada producto (SKU) tiene siempre el mismo tono, tamaño de caja y unidades por caja. Al hacer clic en una caja salen: SKU y producto, número de caja, lugar de procedencia, camión asociado y unidades que trae el camión.
- **Empieza desde cero.** Sin cajas ni pedidos. Cada caja se anota en el inventario cuando el camión la suelta en el riel y se descuenta cuando sale en un camión de despacho. Los pedidos solo piden productos que ya están en el inventario (en el activo, en la reserva o en camino).

**Qué se configura (sección "Patio de recibo y muelles")**
- Camiones por franja: mañana (6 a 12), tarde (12 a 18) y noche (18 a 22). El total del día es la suma. De 10 p. m. a 6 a. m. no llegan camiones. Por defecto 8, 10 y 6. Hoy y mañana siempre están programados; al cambiar una franja que no ha empezado se vuelve a sortear (con números nuevos); una franja que ya empezó se conserva.
- Habilitar o bloquear cada muelle. Bloquear uno que tiene camión lo deja terminar.
- Prioridad por categoría (Normal, Alta, Máxima): trae más camiones de esa categoría y sus camiones pasan primero a un muelle libre.
- Restricción por camión: un muelle fijo y/o la franja desde la que puede entrar a muelle. Ejemplo: camión 4, muelle 3, desde la tarde: llega en la mañana, se parquea y entra solo a ese muelle desde las 12. Un camión con restricción que no puede pasar no frena a los demás.
- Todo esto se guarda en el navegador (`warehouse_dashboard_settings`, clave `yard`).

**Categorías.** Cinco, una por piso del activo: Juguetes, Ropa de mujer, Ropa de niño, Ropa de hombre y Tecnología, con cuatro productos cada una (20 SKU). Cada camión trae una sola categoría.

**Valores por defecto nuevos.** 0,8 pedidos por minuto y camiones 8 + 10 + 6 de 120 cajas: en un día entran unas 2.880 cajas y salen unas 2.880 (2,0 por minuto en las dos direcciones). En una corrida de 3 días la reserva queda baja y no se llena.

**Archivos nuevos en `js/`:** `catalog.js` (categorías, productos, regiones), `yard_config.js` (la configuración), `truck_schedule.js` (la agenda de camiones), `gates.js` (talanqueras), `inventory.js`, `ui_yard.js` y `ui_inventory.js` (los dos paneles nuevos).

**Pruebas.** 20 de Node nuevas del patio (configuración, agenda, parqueadero en orden, prioridad, restricciones, talanqueras, inventario, selección de cajas, determinismo y 3 días de corrida) además de las anteriores ajustadas; todas pasan. Se encontró y corrigió un defecto: una caja más larga que el espacio libre del riel quedaba anotada como recibida y perdida (ahora se pide el espacio de la caja que sigue).

**Qué no se pudo comprobar.** Los FPS reales en equipos concretos; gestos táctiles reales; lector de pantalla; el aro de foco con Tab en un navegador real; que el sonido suene agradable.

### 14. Ronda de ajustes: titileo, rótulos, velocidad y llegada inmediata

**La causa del titileo.** El dibujo interpola entre la posición anterior y la actual de cada cosa usando qué tanto va del paso de la simulación (0 a 1, que se repite en cada cuadro). Pero la posición anterior solo se actualizaba cuando algo se movía: un camión ya acoplado, una caja en una banda detenida o un montacargas esperando conservaban una posición anterior vieja (a unos 0,4 m) y se dibujaban "bailando" entre las dos al repetirse la fracción. Medido en el navegador, un camión descargando saltaba entre −59,45 y −59,95 en cada cuadro. Ahora cada cosa recuerda en qué paso se movió por última vez (`step_clock` y `moved_this_step` en `entities.js`) y lo que no se movió en el último paso se dibuja quieto. Después del arreglo el camión queda fijo en −59,40 y el recuadro del camión no cambia ni un píxel entre cuadros.

**Otras causas de titileo que también se corrigieron**
- Los rótulos "Caja N" se repartían entre 36 sprites ordenados por cercanía al centro de la pantalla; al moverse las cajas cambiaba el orden y los textos saltaban de una caja a otra. Se quitaron todos los rótulos automáticos: ahora solo sale "Caja N" sobre la caja que la persona eligió con un clic (los rótulos de pedido sobre muros, cubetas y paquetes se quitaron también; la tarjeta de selección muestra esos datos).
- Con el patio lleno los camiones que esperaban en la carretera se detenían todos en el mismo punto, uno encima de otro, y sus caras coplanares parpadeaban. Ahora hacen fila (cada uno se detiene 13 m detrás del de adelante); si la fila llega al borde de la pantalla, el siguiente espera unos segundos antes de aparecer. A la talanquera de salida va un camión a la vez (los demás esperan en su muelle con la puerta abierta). Las plazas del parqueadero más cercanas a los carriles de la garita se alejaron 1 m para que el camión que pasa no roce al parqueado.
- Las ruedas de un montacargas detenido ya no giran (se calculaba el giro con la posición anterior vieja).

**Velocidad.** A 1× pasan 4 segundos simulados por segundo real (antes 6): camiones, cajas, montacargas y personas se ven un tercio más lentos y todo sigue proporcionado (el equilibrio de entradas y salidas no cambia). Los botones 2×, 5× y 10× siguen igual.

**Llegada inmediata de camiones.** Un campo con un número y el botón "Llegar" (en la barra de arriba y en la tarjeta "Hacer llegar camiones ahora" de la sección Patio y muelles; Enter también envía). Pide hasta 40 camiones: salen a la carretera uno tras otro, con 5 s entre sí, y llegan a la talanquera 30 s después. Son camiones extra: no cuentan en los camiones por franja, aparecen en la tabla con franja "Manual", llevan su número siguiente y se les puede poner muelle fijo y "entra desde" como a los demás.

**Pruebas.** 138 pruebas de Node (todas pasan), con nuevas para la llegada inmediata, la fila en la carretera, la salida de a uno y la interpolación de lo que no se mueve. Medido con una prueba de choque de rectángulos de camiones: con los valores por defecto 0 choques en 24 h; con 40 camiones de golpe y todos los muelles bloqueados, 0 choques (antes, más de 3 millones de muestras con camiones encimados).

**Qué no se pudo comprobar.** Que a 60 FPS reales en un celular ya no se vea ningún titileo (se probó con un arnés que avanza el reloj cuadro a cuadro y compara los píxeles del lienzo).

### 15. Botón "Reiniciar inventario"

En la sección Inventario hay un botón "Reiniciar inventario" (con confirmación): vuelve al inicio con la misma semilla y la misma configuración del patio, y pone en 0 los parámetros "Activo lleno al empezar" y "Reserva llena al empezar", para que el inventario empiece de verdad en cero. Hasta que llega el primer camión (a los 40 s simulados) no hay ninguna caja. El botón "Reiniciar" de siempre no cambia esos parámetros: si están por encima de 0, el inventario no empieza en cero, y ahora el diálogo de confirmación lo avisa con los porcentajes y apunta al botón nuevo.

### 16. (Reemplazada por la sección 18) Camiones de despacho sin mercancía

En esta ronda los camiones se quedaban esperando carga; después se decidió lo contrario (la hora de corte se cumple siempre). Ver sección 18.

### 17. Cancelación masiva y 10 montacargas

- **Cancelación masiva.** En la sección Inspección hay dos botones: "Cancelar los pedidos con problema (N)" y "Cancelar todos los pedidos (N)". El número se actualiza en vivo y el botón se apaga si no hay ninguno. Piden confirmación (con cuántos pedidos se cancelan). Las cajas vuelven al stock del activo y las casillas del muro quedan libres, igual que al cancelar uno solo; los pedidos ya completos, empacados o despachados no se tocan, y no se reprocesan.
- **Montacargas.** El parámetro pasa de 3 por defecto (máximo 8) a 10 por defecto (máximo 10; el slider permite bajarlo hasta 1). El taller tiene 10 puestos en cinco columnas y dos filas, que se llenan desde el fondo para que un montacarga que llega a un puesto libre no atraviese a los parqueados. Con 10 montacargas, 5 horas de trabajo con pedidos a 4 por minuto no se traban y la caja se conserva.


### 18. Hora de corte, informe de despachos y bodega de recibo

**Hora de corte (despacho).** Cada puerta tiene una hora de corte (cada `truck_departure_minutes`): a esa hora el camión acoplado sale con lo que haya cargado, aunque no lleve nada, y el corte se anota en el informe. La información del camión muestra su "Hora de corte" y la de la puerta, su "Próximo corte". Si en el momento del corte no hay camión acoplado (por ejemplo, con la entrada cerrada) también queda anotado ("Corte sin camión en la puerta"). Los paquetes nuevos solo se mandan a puertas con camión acoplado cuando las hay.

**Informe de despachos (sección Despachos).** Un renglón por corte: número, hora de corte, puerta, camión, destino (región), pedidos, cajas, unidades y resultado (salió con carga, salió sin carga porque no llegó mercancía, o corte sin camión). Resumen arriba (cortes cumplidos, con carga, sin carga, sin camión, unidades despachadas), los 100 más recientes en pantalla, y un botón para descargar todo lo que recuerda la simulación (hasta 400 cortes) en CSV. El informe empieza vacío cada vez que se reinicia la simulación.

**Entrada de camiones de despacho.** Un interruptor en la sección Despachos (se guarda con la configuración del patio). Cerrada: no entra ningún camión nuevo de despacho a las puertas; los que están acoplados salen en su corte y la puerta queda sin camión (cada corte sin camión se anota). Los camiones que ya venían por la carretera esperan sin pisarse, cada puerta en su lugar de la fila. Al abrirla, los camiones entran de nuevo.

**Bodega de recibo (stock).** Toda la mercancía que baja de los camiones por los rieles entra primero a una bodega de recibo (zona nueva al sur de la reserva, con una pila por producto: una fila por categoría y una columna por producto) y de ahí se reparte a pallets (reserva) y cubetas (activo). Así la descarga no espera a que haya puesto de pallet o cubeta libre ni hay mesas que se llenen.
- Dos parámetros nuevos en Recibo: "Capacidad de la bodega de recibo" (1.500 cajas por defecto, de 200 a 4.000) y "Reparto a reserva y activo" (90 cajas por minuto por defecto, de 10 a 300).
- Si la bodega se llena, la caja espera en el riel y el camión detiene la descarga hasta que haya lugar. Si el reparto no puede colocar una caja (sin puesto de pallet o con la cubeta de su piso llena), pasa a la siguiente.
- Cada caja tiene un estado nuevo, "En la bodega de recibo" (reemplaza al antiguo "En recibo"). En el inventario hay dos columnas nuevas ("En rieles" y "Bodega de recibo") y el indicador "Bodega de recibo" en Indicadores.
- La pila de la bodega se elige con un clic (SKU, categoría, cajas y unidades) o desde la lista de Inspección. La altura de la pila crece un piso cada 16 cajas.
- Los pedidos pueden pedir lo que ya está en la bodega de recibo (cuenta como inventario).
- Se quitaron las mesas de recibo con cajas (el bloque gris al final de cada riel queda como adorno) y el tope de "cajas esperando en recibo".

**Pruebas.** 149 de Node, todas pasan (nuevas: corte con y sin carga, informe, entrada cerrada y abierta, camiones en fila con la entrada cerrada, bodega de recibo —entrada, descarga al ritmo del riel con reparto lento, llenado y tope, pedidos de lo que hay en bodega—).

**Qué no se pudo comprobar.** El aspecto con muchas cajas en la bodega a 60 FPS reales y las cajas que "saltan" del final del riel a la bodega (no hay un transportador dibujado entre los dos).

### 19. Dos flotas de montacargas y bodega de stock grande junto a los muelles

**Cambios de diseño** (la persona pidió separar las montacargas y poner la bodega de stock cerca de los muelles y lejos de los racks; eligió la opción "sur, pegada a los muelles 6 a 10" y que las montacargas lleven todo hasta el multinivel, sin banda).
- **Bodega de recibo (stock).** Ahora es una sala de 34 × 16,5 m (unos 560 m²) al sur de los racks, que empieza donde terminan los rieles (junto a los muelles 6 a 10) y queda separada de los racks por un pasillo de 4 m. Capacidad por defecto 5.000 cajas (de 500 a 8.000). Una pila por producto (20), más grandes (3,4 × 2,2 m, un piso cada 24 cajas, hasta 5 m). Al norte tiene la franja de armado: 10 puestos de pallet y 5 de cubeta. Al oeste, cinco andenes por donde entran las montacargas de muelle a stock.
- **Montacargas de muelle a stock (10).** Cada muelle tiene dos puestos de pallet de descarga al final de su riel (los rieles se acortaron a 8 m). Las cajas que bajan del camión se acomodan en un pallet de descarga (cajas de varios productos del mismo camión, 24 por pallet; sale incompleto a los 40 s sin cajas nuevas). Una montacarga de esta flota lo lleva por un carril pegado a los rieles hasta un andén de la bodega y las cajas pasan a la pila de su producto. Son naranja. Solo hacen este viaje.
- **Montacargas de stock a racks y multinivel (10).** Del stock salen cajas hacia los puestos de armado (pallets de un solo producto y cubetas de un piso). Esta flota, azul, lleva los pallets llenos a los racks, trae los pallets de reabasto de los racks y lleva las cubetas llenas hasta la puerta del elevador por un pasillo entre los racks y el multinivel. La banda de cubetas se quitó. Una cubeta nueva (la que llevó una montacarga o la que sale de desarmar un pallet de reabasto) espera en la puerta del elevador de a una.
- **Taller.** Una franja pegada a la pared sur con 20 puestos: 10 naranja y 10 azul.
- **Parámetros.** "Montacargas de muelle a stock" (10 por defecto, de 1 a 10) y "Montacargas de stock a racks y multinivel" (10 por defecto, de 1 a 10). La capacidad de la bodega pasa de 1.500 a 5.000 por defecto.
- **Estados nuevos.** Caja: "En un pallet de descarga" (entre el riel y la bodega). Pallet: "Entregada a la bodega". Cubeta: "Lista para llevar" y "Esperando el elevador". En el inventario la columna "En rieles" pasa a "En muelle" (rieles y pallets de descarga).

**Titileo de las pilas verdes.** Con una sola caja que llegaba y salía casi de inmediato, la pila (por ejemplo la de ropa de niño, verde azulado) aparecía y desaparecía cada segundo. Ahora la altura dibujada de cada pila va alcanzando a la real poco a poco (nunca salta de nada a una caja) y la llegada de cajas es por pallets de 24, no de a una. También se evitó que los cuadros del piso de filas vecinas se traslaparan.

**Un defecto que apareció al probar y se corrigió.** Una montacarga podía dejar una cubeta en la puerta del elevador a la vez que otra recién desarmada, y la primera se perdía con sus 6 cajas (los SKU se quedaban "sin stock" y los muros se atascaban). Ahora la puerta es de a una cubeta, con espera antes de dejarla, y dejar una segunda lanza un error en vez de perderla. Con eso, 8 semillas de 24 h con los valores por defecto terminan sin atasco de muros.

**Pruebas.** 159 de Node (todas pasan). Nuevas de las flotas y de la bodega (cada flota hace solo lo suyo y no sale de su zona, el pallet de descarga, las cubetas al elevador, sin atascos en 8 semillas de 24 h, las montacargas no se pisan, la bodega es grande, está junto a los rieles y separada de los racks), además de las anteriores ajustadas.

**Qué no se pudo comprobar.** El aspecto con 20 montacargas trabajando a 60 FPS reales; que las montacargas no se estorben cuando coinciden varias en el mismo carril de un solo sentido (se midió que casi nunca pasa, pero no hay un control de tráfico).

### 20. Despachos por hora de corte y destino, OTD, inventario con capacidades y velocidades del tiempo

Esta sección **reemplaza** lo de las secciones 16 y 18 sobre los cortes de los camiones de despacho (los camiones ya no salen "cada tantos minutos" ni salen vacíos).

**Horas de corte.** De fábrica: 03:00, 09:00, 12:00, 18:00 y 20:00. Se cambian en la sección Despachos (de 1 a 8 horas, se ordenan solas, hay botón "Horas de fábrica") y se guardan con la configuración del patio. Al cambiarlas, el corte que viene se reprograma y los pedidos sin salir toman el corte que les toca con las horas nuevas.

**Destinos.** Cada pedido lleva una ciudad de destino al azar (con más peso para las grandes): 27 ciudades de Colombia con acceso por carretera en las cinco regiones (sin islas ni ciudades sin vía), con sus kilómetros desde Bogotá. Mismos orígenes para los camiones de recibo.

**Regla de los 60 minutos.** Un pedido que cae a más de 60 minutos de un corte sale en ese corte; si cae a 60 minutos o menos, sale en el siguiente (cae a las 4:59 p. m., sale a las 6; cae a las 5:00 p. m., sale a las 8). Si a su hora de corte el pedido no está listo (no está empacado y en su pila), pierde el corte: es un **envío tardío**, queda marcado y sale en el siguiente.

**Cómo salen.** Los paquetes empacados llegan al final de la banda de despacho y esperan en una pila por ciudad, en la zona de despacho (27 pilas del color de su región; se ven y se eligen con un clic). A cada hora de corte se arma un camión por ciudad con los pedidos de ese corte (o de uno anterior, si estaban tardíos), con su capacidad (200 cajas por defecto, parámetro "Cajas por camión de despacho"); si no caben, sale otro de la misma ciudad. Salen primero las rutas más largas. Los camiones entran por la talanquera este de a uno (cada 8 s), se acoplan a una de las puertas libres (hasta 6, parámetro "Puertas de despacho"), cargan sus paquetes de a uno y salen, de a uno por la talanquera de salida. Desaparecieron los carriles de rodillos a cada puerta y el parámetro "Salida de camiones cada". La entrada de camiones de despacho se puede cerrar: los camiones esperan y los pedidos, que estaban listos, no se vuelven tardíos por eso.

**Entrega a Tiempo (OTD).** Un pedido es a tiempo si salió en el corte que le tocaba y llega al cliente antes de la hora prometida. Promesa = hora de corte + viaje a 55 km/h + 1 hora de tolerancia. Llegada = hora de salida + viaje a la velocidad promedio de ese camión (sale al azar con la semilla, entre 45 y 65 km/h; no se simula el trayecto, solo se calcula). OTD por día = pedidos a tiempo ÷ pedidos con entrega prometida ese día. Se descarga en CSV (con ";" y coma decimal, para Excel en español): KPI OTD por día (con total y notas), detalle por pedido e informe de camiones. Al reiniciar, si la corrida despachó pedidos, el diálogo ofrece (marcado) descargar el KPI OTD antes de perderlo. El indicador OTD y los envíos tardíos también salen en Indicadores. Los supuestos de velocidad son de la simulación, no datos reales.

**Inventario.** Arriba: mercancía total en el CD (cajas y unidades) y, de ese total, la bodega de stock, la reserva, el activo, lo que está en proceso (muelle, armado de pallets y cubetas y pedidos en proceso) y lo enviado (acumulado). Bodega de stock, reserva y activo muestran su capacidad en cajas (bodega: el parámetro; reserva: pallets × cajas por pallet; activo: 20 productos × 40 cajas), unas unidades aproximadas (con el promedio de unidades por caja del catálogo) y su porcentaje lleno.

**Tiempo.** Velocidades 1×, 2×, 5×, 10×, 25×, 50× y 100× (teclas 1 a 7). A 100× pasan 400 segundos simulados por segundo real: un día de 24 h en unos 3,5 minutos reales; a 50×, 7; a 25×, 14. El tope de pasos por cuadro subió a 80 para que 100× no se frene a 30 cuadros por segundo.

**Pruebas.** Nuevas (`dispatch_tests`): regla de los 60 minutos con los ejemplos de la persona, horas configurables, destinos, ola de un corte (un camión por ciudad, capacidad, solo pedidos de su corte), envío tardío, OTD (promesa, llegada, resumen por día, CSV), cambio de horas en marcha, entrada cerrada, camiones sin pisarse, resumen de inventario con capacidades, velocidades y 4 semillas de 30 h sin atasco.

**Qué no se pudo comprobar.** La sensación de 100× en un equipo real (a esa velocidad los camiones y las montacargas se ven a saltos); que Excel abra el CSV con la configuración regional de cada equipo.

### 21. Entrega 1 de la ronda de correcciones: flujo stock → reserva → activo, capacidades grandes, 8 pisos y e-commerce apagable

Esta sección **reemplaza** lo de las secciones 3, 19 y 20 sobre el reparto 70/30, las cubetas de la bodega de stock, la capacidad de cada lugar y la segunda flota. La persona pidió los cambios y respondió las dudas (capacidades como tope contable con dibujo representativo, empieza siempre vacío, una flota nueva de reserva a activo, coordinador y e-commerce que se explican en las entregas 2 y 3).

**Flujo.** Llegan los productos → bodega de stock → reserva → activo. Se quitó el reparto 70/30: toda caja del stock se arma en un pallet de su producto y va a la reserva. El activo solo se surte desde la reserva: una montacarga trae un pallet al pie del multinivel, se desarma en cubetas de 6 cajas junto al elevador y las cubetas suben al piso donde ese producto tenga más lugar. Desaparecieron los puestos de cubeta de la bodega de stock y el relleno inicial (el simulador siempre empieza vacío; los parámetros "Activo lleno al empezar" y "Reserva llena al empezar" y el botón "Reiniciar inventario" se quitaron, porque "Reiniciar" ya deja todo en cero).

**Capacidades** (parámetros, en cajas): bodega de stock 100.000 (de 5.000 a 100.000), reserva 50.000 (de 5.000 a 50.000) y activo 25.000 (de 4.000 a 25.000). Son topes contables; el dibujo es representativo: las pilas del stock crecen con la raíz de la cantidad (la pila "llena" es una cuarta parte de la capacidad, 5 m), los pallets de la reserva son uno por ubicación (1.040) y cada tramo de estante del activo muestra casillas llenas en proporción a lo que tiene. El pallet pasa a 50 cajas por defecto (de 10 a 60): 1.040 ubicaciones por 50 son unas 52.000 cajas, lo que cabe en los racks con 10 niveles.

**Estructura.** Racks de la reserva de 10 niveles (antes 4) y multinivel activo de 8 pisos (antes 5; la espiral tiene 7 vueltas). Los rótulos de las dos zonas subieron para no quedar tapados.

**Distribución del activo por piso** (`active_layout.js`). Cada piso tiene dos racks que se cuentan como un tramo seguido; cada producto del piso toma un pedazo proporcional a su porcentaje (puede haber un producto en más de un piso). Por ahora se usa la distribución de fábrica: los 20 productos, ordenados por categoría, se reparten en bloques entre los 8 pisos (cuatro pisos con 3 productos y cuatro con 2) a partes iguales. Entrega 2: se podrá editar. La capacidad del activo se reparte entre los pisos y de cada piso entre sus productos. Las líneas de pedido ya no esperan en una cola por piso sino en una sola; cada operario toma las de los productos que su piso tiene en estantes.

**Tres flotas de montacargas** (10 por defecto cada una, de 1 a 10): muelle a stock (naranja), stock a reserva (azul, solo guarda pallets) y reserva a activo (verde, solo trae pallets de reabasto). El taller tiene 30 puestos. La mesa de desarme junto al elevador es una sola, así que de la flota verde hay a lo más 2 en camino a la vez (una descarga y otra espera); más solo harían fila en el mismo punto del pasillo.

**Reabasto.** Un producto entra en reabasto cuando su activo baja de "Reabasto cuando un producto baja de" (25 cajas por defecto) y sigue hasta "Reabasto hasta tener" (100 por defecto), sin pasar de lo que cabe. Con pedidos esperando un producto sin existencias en el activo, va primero. Por estos valores el activo guarda unas cajas por producto y el resto de la mercancía queda en la reserva; subiendo la meta (hasta 1.000 cajas) el activo se llena más.

**E-commerce.** Un botón en la barra de arriba lo enciende o apaga en cualquier momento. Arranca apagado, también al reiniciar. Apagado no nacen pedidos nuevos y los que están en proceso terminan. **Los pedidos que nacen solos piden solo lo que el activo ya tiene** (antes también contaban la reserva y el stock): con el reabasto más lento (un solo elevador y una sola mesa de desarme) pedir lo que aún no estaba en el activo llenaba los muros de pedidos incompletos y la banda se atascaba sin remedio (se vio con 3 pedidos por minuto). Con esto, 32 h con 80 camiones al día y 3 pedidos por minuto terminan sin atasco. Un producto sin lugar en el activo no se pide.

**Pruebas.** 172 de Node (todas pasan), ajustadas a lo nuevo: el flujo (toda caja pasa por la reserva antes del activo), el activo nunca pasa de su capacidad, la distribución por piso, las tres flotas, las 1.040 ubicaciones, empieza vacío y el e-commerce apagado/encendido. En el navegador: sin errores en consola, el botón de e-commerce y los parámetros nuevos, las tarjetas de inventario con las capacidades y los 8 pisos en indicadores.

**Qué no se pudo comprobar.** Una corrida larga con la bodega muy llena en un equipo real a 100×; el aspecto del activo y de la reserva con decenas de miles de cajas (las pruebas de lógica sí llegan, pero el dibujo solo se vio con unos miles). Una decisión que conviene revisar: con los valores por defecto la reserva guarda casi todo y el activo casi nada, porque el reabasto pide pocas cajas por producto.

### 22. Entrega 2: catálogo editable (categorías y productos) y distribución del activo por piso

**Catálogo dinámico.** `catalog.js` ya no es una lista fija: las categorías y los productos se pueden crear, editar y quitar desde la nueva sección **Mercancía**. Cada producto tiene nombre, color, categoría, unidades por caja, tamaño de caja (pequeña, mediana o grande; los de fábrica traen el suyo propio, "personalizada") y **prioridad por producto** (normal, alta o máxima). De fábrica siguen los mismos 5 categorías y 20 productos en el mismo orden. Máximo 60 productos y 20 categorías, nombres de hasta 40 caracteres. Cada producto y categoría lleva una clave interna estable (por ejemplo `dolls`) para que lo guardado no dependa del número del producto.

**Cuándo vale.** Lo que se edita es un borrador; no toca la simulación que corre. "Aplicar y reiniciar" (con confirmación) lo guarda en el navegador (`warehouse_dashboard_settings`, campos `catalog` y `allocation`) y recarga la página: la bodega, la escena y las tablas se arman con el catálogo nuevo y la simulación empieza de cero. Se eligió recargar porque el catálogo cambia el tamaño de casi todo (pilas del stock, arreglos de la reserva y del activo, tablas, escena estática). `catalog.js` lee lo guardado al cargarse y llena `CATEGORIES` y `SKUS` en el lugar, así todos los módulos ven el catálogo al día sin cambios de orden de carga. Un catálogo guardado con datos malos se corrige (lo que no sirve se descarta) o vuelve al de fábrica.

**Quitar.** Un producto solo se puede quitar si la simulación que corre no tiene mercancía suya (cajas en cualquier lugar); una categoría solo si no tiene productos; siempre queda al menos una categoría y un producto. Los productos nuevos se pueden quitar de inmediato.

**Prioridad.** Pasó de la categoría al producto (se quitó "Prioridad de mercancía" de la sección Patio y la clave `priorities` de la configuración del patio). Un camión trae una sola categoría, que se sortea con el peso de sus productos (suma de sus prioridades); las cajas del camión se sortean entre los productos de esa categoría con el peso de cada uno (antes eran tandas de cuatro sin repetir). Pasa primero a un muelle libre el camión que trae el producto de mayor prioridad.

**Distribución del activo por piso.** Tabla editable por piso: productos y porcentaje de cada uno (cada piso con productos suma exactamente 100 %; si no, no deja aplicar). El porcentaje es de la capacidad del piso (25.000 cajas entre 8 pisos); un producto puede estar en más de un piso y un producto sin piso entra a la bodega pero no al activo ni se pide. Botones: agregar un producto al piso (reparte en partes iguales), "Partes iguales", "Repartir todo automáticamente" (la distribución de fábrica del catálogo) y "Catálogo de fábrica". Cada tramo dibuja su franja de color en el rack con el largo proporcional a su porcentaje.

**Pilas de la bodega de stock.** Con más de 20 productos las pilas se achican para que quepan hasta 60 en la misma sala (8 columnas con hasta 40; 10 columnas y 6 filas con hasta 60).

**Pruebas.** 181 de Node (todas pasan): 9 nuevas del catálogo (normalización, aplicar y devolver lo aplicado, distribución guardada y cargada por clave, porcentajes, pilas hasta 60 productos, una simulación de 16 h con una categoría nueva y un producto sin piso que nunca se pide) y las anteriores ajustadas a la prioridad por producto. En el navegador: se agregó una categoría y un producto con prioridad máxima, se asignó al piso 1 (el piso se repartió 25 % cada uno), se aplicó con confirmación, la página recargó con 21 productos y 6 categorías, la tabla de inventario y la leyenda los muestran y la escena funcionó sin errores en consola.

En 360 px la distribución por piso se ve sin desbordar la página (los nombres largos se recortan en el selector).

**Qué no se pudo comprobar.** La sección Mercancía con teclado completo (se probó con clics y escritura simulados); un catálogo de 60 productos dibujado en la escena (la geometría se probó con números, no a la vista).

### 23. Entrega 3: coordinador de recibo

Un coordinador (`sim_coordinator.js`) pide camiones cuando va a faltar mercancía de un producto. Las respuestas de la persona: convive con los camiones programados por franja y por "Hacer llegar camiones ahora"; se guía solo por la **demanda de pedidos** (con el e-commerce apagado no pide nada); sus camiones urgentes llegan en una hora y hay un tope de urgentes a la vez (3).

**Qué mira.** Cada 5 minutos simulados, por producto: (1) la demanda, las líneas de pedido que clientes quisieron de ese producto en las últimas 3 horas (se anotan aunque no haya existencias: al crear un pedido el cliente "quiere" unos productos al azar, el coordinador los anota y el pedido lleva solo los que el activo tiene; los que no se pudieron se cuentan en el indicador "Líneas pedidas sin existencias"); (2) lo que hay: todas las cajas del centro de distribución de ese producto (muelle, stock, armado, reserva, activo y lo que va entre ellos; sin lo que ya está en pedidos); (3) lo que ya viene: la carga de los camiones programados, de los que ya están descargando (solo lo que les falta) y de los que él pidió.

**Cuándo pide.** Si lo que hay más lo que llega dentro de las "horas de pedidos que debe cubrir la mercancía" (8 por defecto) no alcanza para esas horas de demanda, pide camiones (a lo más 2 por producto en cada revisión) hasta cubrir el faltante, empezando por los productos que antes se acaban. Un camión pedido lleva cajas de un solo producto (las "cajas por camión" del parámetro). **Urgente** si la mercancía que hay se acaba antes de que llegue ayuda (ya sea el primer camión que viene o uno normal): llega a la talanquera una hora después de pedirlo. **Normal**: tarda lo que el viaje desde una región de Colombia sorteada (kilómetros a 55 km/h). No pide si la bodega de stock pasa del 90 % de su capacidad.

**Parámetros** (sección Coordinador de recibo): horas que debe cubrir (1 a 48, 8), camiones pedidos en camino a la vez (0 a 20, 6; con 0 el coordinador se apaga) y urgentes a la vez (0 a 10, 3).

**Interfaz.** En Patio y muelles, una tarjeta "Coordinador de recibo" con cuántos camiones pidió (y cuántos urgentes), cuántos vienen en camino y sus últimas 8 decisiones (por ejemplo: "Blusas: pidió un camión urgente (la mercancía alcanza para 2,2 h, llega …)"). En la tabla de camiones programados, la franja dice "Coordinador" o "Urgente". Indicadores: camiones pedidos, urgentes y líneas sin existencias.

**Un ajuste de la reserva.** Al probar con 10 montacargas de stock a reserva se vio que, al llenar la reserva por filas, todas hacían fila ante el mismo pasillo. Ahora se llena por nivel y, en cada hueco, rotando por las 8 caras de rack, así los pallets que llegan juntos van a pasillos distintos.

**Qué se vio con los valores por defecto** (24 camiones programados al día, 0,8 pedidos por minuto, e-commerce encendido, 3 días): el coordinador pidió unos 8 camiones al día, la mitad urgentes (con productos que alcanzaban para 7 a 8 horas pero que un camión normal desde lejos tarda más en traer), y el OTD quedó en 87 a 89 %. Es una regla sencilla y conviene ajustarla con la persona.

**Pruebas.** 189 de Node (todas pasan), 7 nuevas del coordinador: apagado sin demanda, pide un camión de un solo producto con demanda y bodega vacía y llega, urgente a la hora y normal a km / 55 h, topes (y 0 lo apaga), no pide de más si ya viene mercancía, conservación y determinismo, y las líneas sin existencias. En el navegador: la tarjeta con el resumen y las decisiones, sin errores en consola.

**Qué no se pudo comprobar.** Qué tan realista es la política con otros ritmos de pedidos; que la persona entienda sola cuándo un camión es urgente.

### 24. Entrega 4: parámetros primero, sin semilla, cortes sin tope bajo, tablas con filtros y descargas aparte

**Parámetros primero.** La sección Parámetros pasó a ser la primera debajo de la escena (el botón "Configuración" y la barra de secciones también la ponen primero).

**Sin semilla.** Se quitó el campo "Semilla" y el botón queda como "Reiniciar". Cada reinicio (y cada carga de la página) toma una semilla distinta de `crypto.getRandomValues`; ya no se guarda la semilla ni se menciona en los CSV (los archivos llevan la fecha de la corrida). Internamente la simulación sigue usando semilla (así las pruebas son repetibles).

**Horas de corte.** Hasta 24 (antes 8), las mismas para todas las ciudades; con más de 6 la tarjeta de cortes ocupa todo el ancho.

**Tablas con filtros** (`table_tools.js`: barra de filtros, menú de descargas y CSV compartidos):
- Inventario por producto: buscador (nombre, SKU o categoría), filtro de categoría y "solo lo que tiene mercancía"; las categorías sin productos a la vista se ocultan y una línea dice "Mostrando X de Y".
- Camiones programados (patio): además del filtro por día, buscador (número, ruta o mercancía) y estado (programados, en camino, en el patio o en un muelle).
- Despachos: nueva tabla del OTD por día (pedidos, a tiempo, tardíos por perder el corte, tardíos por llegar después, OTD y unidades, con total) y el informe de camiones con buscador (ciudad, región o número), "los 80 más recientes" o "todos" y "solo con pedidos tardíos" (la columna de tardíos se pinta en rojo si hay).
- Inspección: filtro por tipo (camiones, montacargas, pedidos, estantes del activo...) junto al buscador. Las montacargas dicen a qué flota pertenecen (muelle a stock, stock a reserva, reserva a activo) y los estantes del activo se pueden elegir.
- Textos: encabezados claros, las celdas largas parten línea en vez de salirse.

**Descargas.** Un solo botón pequeño "Descargar" con un menú, a la derecha del título de cada tabla y separado de ella: en Despachos (KPI OTD por día, detalle por pedido e informe de camiones) y en Inventario (inventario por producto, nuevo). Se cierra al elegir, con Escape o al tocar fuera.

**Pruebas.** 189 de Node (todas pasan; se ajustó la de las horas de corte). En el navegador: sin errores en consola con la simulación corriendo a 100× y las secciones a la vista (se leyó el OTD por día con datos, los filtros del inventario y de los camiones, el menú de descarga abierto), parámetros primero y sin el campo de semilla.

**Qué no se pudo comprobar.** Las descargas reales de los CSV desde el menú (se comprobó que el menú se abre y que las funciones que arman los renglones no dan error); los filtros con el teclado completo; la vista en 360 px de las tablas nuevas (sí se comprobó que la página no desborda y que el menú de descarga queda dentro de la pantalla).

### 25. Entrega 5: mapa de despachos

Una sección nueva, **Mapa de despachos** (después de Despachos), con un mapa esquemático de Colombia dibujado en SVG propio (sin librerías de mapas ni imágenes externas, como pide el stack) y los camiones de despacho que salieron.

**Qué se ve.** El contorno de Colombia, las 27 ciudades de destino y Bogotá (el centro de distribución, en amarillo). Cada camión es un punto del color de la región de su destino que avanza por la línea de su ruta según el tiempo simulado: sale a la hora de su corte y llega a las horas que da su velocidad (45 a 65 km/h) para los kilómetros de carretera de su destino (la misma cuenta del OTD). Un anillo rojo marca los camiones con pedidos tardíos y los que ya llegaron se atenúan. Junto al mapa, una tabla con cada camión (número, destino, estado, kilómetros recorridos de los totales, hora de llegada y cuánto falta) con buscador (ciudad, región o número) y filtro (en ruta, ya llegaron). Elegir un camión en la tabla o en el mapa abre su detalle: salida y corte, velocidad, kilómetros recorridos y restantes, llegada y tiempo que falta, pedidos (con los tardíos), cajas y unidades y la mercancía por producto. Los que llegaron se siguen mostrando 6 horas simuladas.

**Rutas quebradas** (lo que se eligió): cada destino pasa por ciudades intermedias desde Bogotá (por ejemplo Cali: Bogotá, Ibagué, Armenia, Cali; Barranquilla: Bogotá, Tunja, Bucaramanga, Valledupar, Santa Marta, Barranquilla). Son líneas esquemáticas, no las carreteras reales; el contorno y las coordenadas de las ciudades son aproximados. El mapa lo dice debajo del dibujo. Los kilómetros y los tiempos son los de siempre.

**En la simulación.** Cada camión que sale deja un "viaje" (`sim.outbound.trips`, hasta 400): destino, velocidad, salida, llegada, pedidos, tardíos, cajas, unidades y mercancía por producto; se arma a partir de las entregas del OTD, así que coinciden con el informe y con el CSV. Los datos del mapa (contorno, ciudades, rutas y la posición a lo largo de una ruta) viven en `colombia_map.js` y son funciones puras.

**Pruebas.** 193 de Node (todas pasan), 4 nuevas: el contorno y las ciudades caben en el dibujo y cada destino del catálogo tiene su ciudad, toda ruta va de Bogotá a su ciudad por ciudades que existen, la posición a lo largo de la ruta empieza en Bogotá, termina en la ciudad y avanza sin saltos, y cada viaje coincide con el informe y con las entregas (llegada = salida + km / velocidad). En el navegador: con 27 camiones en ruta se dibujaron los puntos sobre las rutas, la tabla y el detalle del camión elegido, sin errores en consola.

**Qué no se pudo comprobar.** Cómo se ve con cientos de camiones a 100× (la lista corta a 60 y los puntos son pocos, pero no se midió); el parecido del contorno con el país real (es aproximado a propósito); el mapa con teclado completo (la tabla es el camino por teclado; los puntos del mapa solo responden al clic).

### 26. Ajuste: el activo se llena (sin llegar al tope) y se pide a la reserva lo que falta

La persona vio la bodega de stock al 100 %, la reserva al 94 % y el activo al 11 % con el e-commerce apagado, y aclaró lo que quería: que el activo esté lleno pero no a tope, con **todos sus productos**, y que si un pedido pide algo que el activo no tiene, se pida a la reserva que lo pase al activo y entonces se venda. Esta sección **reemplaza** lo dicho en la sección 21 sobre el reabasto y sobre qué se puede pedir.

**Reabasto en porcentaje.** "Reabasto cuando un producto baja de" (40 % por defecto) y "Reabasto hasta llenarlo al" (75 %) son porcentajes de lo que le cabe a cada producto en el activo (antes eran cajas, y con 25.000 cajas de capacidad el activo se quedaba en el 8 %). Con la reserva cargada, el activo llega a un 75 % en unas horas simuladas y ahí se queda; al vender, baja del 40 % y se vuelve a surtir.

**Pedidos de lo que está en la reserva.** Un pedido puede pedir un producto que el activo no tiene pero la reserva sí (también cuenta lo que ya va en camino al activo). El producto sin existencias en el activo va primero en el reabasto. Para que los muros no se llenen de pedidos incompletos (lo que atascó la banda en la entrega 1), **un pedido no empieza a recogerse hasta que todos sus productos están en el activo**; uno que ya empezó sigue su camino. Mientras espera no ocupa casilla del muro.

**Elevador más rápido.** Llenar 19.000 cajas por un solo elevador tardaba demasiado: ahora la cubeta lleva 10 cajas (antes 6), el elevador sube y baja a 4 m/s (antes 2,5) y descarga una caja cada 0,5 s (antes 0,8). Llenar el activo desde una reserva de 44.000 cajas toma unas 8 horas simuladas (unos 2 minutos reales a 100×).

**Pruebas.** 196 de Node (todas pasan): 3 nuevas (con la reserva cargada y sin e-commerce todos los productos quedan entre la meta y 20 puntos más, sin llegar al tope; un pedido de un producto solo en la reserva espera sin recoger sus otras líneas y se atiende; 24 h con 3 pedidos por minuto y la reserva cargada sin atasco). En un escenario de 48 h (reserva de 44.000 cajas, 3 pedidos por minuto, e-commerce encendido desde la hora 24) el activo se mantuvo entre el 40 % y el 76 % por producto, sin líneas sin existencias ni atascos.

**Qué no se pudo comprobar.** Que el 40 % y el 75 % sean los valores que la persona quiere (se ajustan en Parámetros); una corrida de varios días con el coordinador y el e-commerce a la vez.

### 27. Ronda final: optimización para días seguidos, sin scroll horizontal, operarios sin límite, mapa con zoom, rediseño visual y pruebas de estrés

**Optimización (que la página no se vuelva lenta con los días).** El problema real no eran los datos (crecen ≈1,2 MB por día simulado) sino operaciones que se hacían recorriendo todas las listas. Se cambió: sacar una caja o un pedido de su lista ahora es un intercambio con el último (cada uno guarda su `list_index`); los tramos del activo se buscan por piso y producto en una tabla; el OTD se va sumando por día en lugar de recalcularse con todas las entregas; los históricos tienen tope (informe de camiones y viajes 20.000, entregas 60.000) y el calendario de camiones descarta lo ya terminado; las alertas se recalculan cada 5 s simulados y solo recorren las bandas; y los pedidos se **sueltan** a los operarios (`release_orders`) solo si todas sus líneas están en el activo y queda lugar en los muros, revisando 150 por segundo simulado. Nuevo: **tope de 5.000 pedidos esperando turno**; al llegar no entran pedidos nuevos de clientes (se cuentan como "Rechazados por cola llena"), sale una alerta y los indicadores muestran "Esperando turno". Sin ese tope, con 8 pedidos por minuto y 3 operarios por piso la cola crecía ≈1.000 pedidos cada 6 h indefinidamente.

**Scroll horizontal.** La página solo se desplaza hacia abajo: `overflow-x: clip` en `html` y `body`, la barra de secciones se desplaza de lado sin mostrar su barra (con desvanecido en los bordes), y por debajo de 1024 px las tablas se apilan como tarjetas (cada celda lleva el título de su columna en `data-label`, que pone `enable_stacked_table` en `table_tools.js`). El menú de descargas se ancla a la cabecera de la tabla para no salirse de la pantalla.

**Operarios de picking por piso sin límite.** Es un campo numérico abierto (mínimo 1, sin máximo) con una nota de que con cifras muy altas la simulación se vuelve lenta; se probó con 200 por piso.

**Mapa.** Zoom con botones, rueda, pellizco y arrastre (los marcadores y rótulos mantienen su tamaño en pantalla), muestra solo los camiones en camino (los que llegaron salen del mapa y de la tabla), y el menú "Descargar" entrega el histórico de GPS completo en CSV (camión, momento, latitud, longitud, kilómetros recorridos y restantes), una posición cada 15 minutos simulados (30 o 60 si el archivo pasaría de 600.000 renglones), armado en trozos para no juntar un texto gigante.

**Rediseño visual (`css/styles.css`, reescrito).** Tokens (superficies, bordes, acento teal apagado, colores suaves semánticos, espaciado de 4 a 32 px, radios 8/12/16, dos sombras, transiciones de 150 ms), tipografía Inter (Google Fonts con `display=swap`) y cifras tabulares, escala de seis tamaños, jerarquía de botones (primario, secundario, fantasma en la barra flotante y peligro), barra superior de vidrio con control segmentado de velocidad que cabe en 360 px, barra de secciones fija con indicador de la activa, tablas con encabezado fijo y cifras a la derecha, muelles y disrupciones como tarjetas con estado, avisos con franja semántica, diálogos casi a todo el ancho en celular con acciones apiladas, y puntos de corte 480/768/1024/1280. Se conservaron el aro de foco ámbar, `.visually_hidden`, `prefers-reduced-motion`, los 44 px con puntero táctil y `pointer-events: none` en la barra y los avisos. Archivo ordenado en 12 bloques comentados, sin reglas duplicadas ni selectores muertos. Único cambio en HTML: el `<link>` de Inter. Clases nuevas (todas en `styles.css`, creadas por el JS del mapa y de las tablas): `map_stage`, `map_zoom_bar`, `map_zoom_button`, `is_zoomed`, `param_number`, `filter_field`/`filter_label`/`filter_input`. La sección activa de la barra de secciones se marca con `aria-current="true"` (en `ui.js`, al desplazarse, a lo más una vez por cuadro) y la barra deja visible el enlace activo en pantallas angostas.

**Pruebas finales.** Node, 203 en total (todas pasan): 66 + 18 + 29 + 34 + 9 + 9 + 7 + 17 + 3 + 5 de antes y **7 de estrés nuevas** (`stress_tests.mjs`): 3 días de carga pesada (8 pedidos por minuto, 110 camiones por día) con conservación de cajas, índices y topes revisados cada 6 h y memoria de 19 a 50 MB (118 s de CPU para 72 h simuladas); 200 operarios por piso; todos los parámetros en su mínimo y en su máximo; catálogo de 60 productos y 20 categorías; ocho semillas con repetición exacta de la misma semilla; histórico de viajes acotado; y demanda muy superior a la capacidad (la cola se detiene en el tope, avisa y rechaza). En el navegador (harness con el `requestAnimationFrame` controlado): 100× durante más de un día simulado con 8 pedidos por minuto y 30 camiones, sin errores ni advertencias, DOM estable (≈2.600 nodos), memoria ≈23 MB y 8 a 10 ms por cuadro (sin dibujar WebGL). Contraste calculado par por par (WCAG): texto y colores semánticos sobre las cuatro superficies de 5,4 a 16 a 1, sobre sus fondos suaves de 5,0 a 7,4 a 1, tinta sobre acento de 7,0 a 1, bordes de control de 3,1 a 4,1 a 1 y foco ámbar de 8,6 a 11,5 a 1. Sin desborde horizontal a 360, 480, 768, 1000, 1100, 1280 y 1920 px (se revisó que ningún elemento sobrepase el ancho de la ventana).

**Qué no se pudo comprobar.** El costo real del dibujo 3D con muchos camiones en una GPU concreta (el harness sustituye Three.js); varios días seguidos en el navegador (se llegó al día 2); Safari y Firefox (solo el navegador integrado); la lectura con lector de pantalla de las tablas apiladas y de los camiones del mapa.

**Cierre de pendientes (accesibilidad).** (a) *Sección activa:* enlace marcado con `aria-current`, con la raya de acento ya estilada; al llegar al final de la página queda activa la última sección. (b) *Mapa con teclado:* cada camión del mapa es un botón (`role="button"`, con su nombre y destino); entra un solo camión al orden de Tab (el elegido o el más reciente), con las flechas, Inicio y Fin se pasa de uno a otro en el orden de la tabla, Enter o Espacio lo eligen, el foco no se pierde cuando el mapa se redibuja, y si el mapa está acercado se centra en el camión enfocado; el aro de foco es el trazo ámbar de su punto. El mapa pasó de `role="img"` a `role="group"` para que un lector de pantalla llegue a los camiones. (c) *Tablas apiladas:* se revisaron las seis tablas con 60 camiones en el mapa, 31 en el patio y 21 productos: ninguna celda quedó sin su título de columna, ni siquiera las filas agregadas después; la única columna sin encabezado (la de quitar un producto, en Mercancía) ahora se llama "Acciones". Comprobado en el navegador con el harness (el foco nativo no se dispara allí porque la ventana no tiene foco, así que el centrado del mapa se comprobó disparando el evento a mano). No se probó con un lector de pantalla real.

### 28. Rediseño visual: tema claro tipo panel de control, barra lateral y distribución del activo por piso

La persona vio la interfaz oscura "desordenada": tarjetas de tamaños distintos con espacios sobrantes, listas desplegables sin alinear, texto cortado en las tablas, el texto sin ocupar el ancho y la distribución del activo difícil de entender. Pidió tomar como referencia un video de diseño (un dashboard claro: fondo gris muy suave, tarjetas blancas con borde fino, azul como color principal, botones y controles redondeados). El video es de baja resolución, así que los colores exactos son una aproximación mía y se pueden ajustar en los tokens de `styles.css`.

**Decisiones de la persona** (preguntadas antes de empezar): tema claro como el video (se acaba el oscuro), barra lateral izquierda en escritorio, rediseñar la distribución por piso, y permitir Inter (anotado en `CLAUDE.md` 2.2 y 2.3).

**Tema.** Fondo `#f4f6fa`, tarjetas blancas, texto `#101828`, azul `#3b5bdb` (hover `#2b47b8`, suave `#e7edff`), verde, ámbar y rojo suaves para lo semántico. El foco pasó de ámbar claro a ámbar oscuro `#b45309` con un halo claro, porque el ámbar claro no se ve sobre blanco. Contraste calculado: texto de 4,5 a 16 a 1 sobre cada superficie, bordes de control de 3 a 3,7 a 1, foco de 5 a 1. Los controles tienen un solo alto, las listas desplegables una flecha propia (se ven iguales en todos los navegadores) y los filtros llevan su etiqueta pequeña encima y están alineados por abajo.

**Barra lateral.** De 1024 px en adelante la barra de secciones es una barra lateral fija de 248 px con icono por sección, la marca arriba y, abajo, pausa, hora simulada y avisos; la bodega en 3D y las secciones se corren a su derecha (el lienzo se ajusta solo al nuevo ancho). Por debajo de 1024 px vuelve a ser la banda de arriba que se desplaza de lado. La sección activa se marca con fondo azul suave (lateral) o raya azul (arriba).

**Tarjetas y tablas.** Las secciones ya no son una tarjeta grande: el fondo es gris y lo que agrupa son tarjetas blancas del mismo relleno, y dentro de una fila de la cuadrícula miden lo mismo. Parámetros e indicadores son una tarjeta de ancho completo por grupo, con los controles repartidos en columnas (el texto ocupa todo el ancho). Las tablas dejaron el modo de tarjetas apiladas: ahora se desplazan de lado dentro de su caja, con una sola línea por fila, el encabezado fijo y la primera columna fija; se quitó el código que apilaba (`enable_stacked_table`). La página en sí sigue sin desplazarse de lado.

**Distribución del activo por piso (`ui_catalog.js`).** Tres pasos numerados explican qué hacer. Cada piso es una tarjeta con una barra de colores (un tramo por producto, con su porcentaje; el color del texto se adapta a si el color del producto es claro u oscuro), un aviso "Suma 100 %" en verde o "Suma 126 %: sobran 26 %" en rojo, y una fila por producto con su nombre, un deslizador y el campo del porcentaje (cambian juntos). Botones por piso: Agregar producto, Partes iguales, **Ajustar a 100 %** (nuevo: reescala sin cambiar proporciones) y **Copiar a todos los pisos** (nuevo). La lógica de guardado y los datos no cambian.

**Pruebas.** En el navegador (harness): sin errores en consola; sin desborde horizontal a 360, 480, 768, 1023, 1024, 1280 y 1920 px; comprobado a mano en el navegador el deslizador, el campo, el aviso rojo y verde, Ajustar a 100 %, Copiar a todos los pisos y quitar un producto (el aviso general de problemas y el botón Aplicar reaccionan); revisión visual de parámetros, patio, inventario, mercancía, el mapa con 60 camiones, tabla de camiones, indicadores y la bodega con la leyenda a 1440 px, y de la distribución a 390 px. Las pruebas de Node no cambian (no tocan la interfaz).

**Qué no se pudo comprobar.** El parecido exacto con el video (no se pudo extraer el color de un video tan pequeño); con teclado real y lector de pantalla; Firefox y Safari.

### 29. Economía, productos reales, muelles y llegadas, OTD solo de entregas y promedio de ventas

La persona pidió seis cosas. Antes de empezar se le preguntó lo ambiguo: el OTD (no tuvo preferencia, se tomó la opción recomendada), si el dinero debe limitar algo (solo seguimiento) y el tamaño del catálogo (mantener 20 productos).

**1. Economía** (sección nueva, enlace "Economía" en la barra lateral, `ui_economy.js`). Todo en pesos colombianos y solo como seguimiento: el dinero no limita la simulación. Seis tarjetas iguales: gastado en compras, valor del inventario en el CD (a precio de compra), vendido, costo de lo vendido, utilidad bruta (con el margen) y ventas promedio por día; una tabla de dónde está el dinero del inventario (bodega de stock, reserva, activo y en proceso); y una tabla por producto y categoría con precios, margen, comprado, inventario, vendido, costo de lo vendido y utilidad, con descarga en CSV. **Reglas:** lo comprado se cuenta cuando la caja baja del camión, a precio de compra al proveedor (sin IVA); el inventario vale lo mismo; lo vendido se cuenta cuando la caja sale en un camión de despacho, a precio de venta al cliente (con IVA 19 %); la utilidad bruta es lo vendido sin IVA menos el costo de lo vendido. Siempre se cumple comprado = lo que vale lo que hay + costo de lo vendido (hay prueba). Cada producto tiene `cost` y `price` (COP por unidad) en el catálogo (`catalog.js`); en Mercancía se editan (columnas "Precio de compra", "Precio de venta" y "Margen"), y **el precio de venta tiene que ser mayor al de compra**: si no, el campo se marca, aparece el problema y no se puede aplicar. Un catálogo guardado antes de que hubiera precios se completa con los de fábrica del mismo producto.

**3. Productos reales.** Los 20 productos de fábrica son ahora productos concretos que se venden en Colombia (por ejemplo Muñeca Barbie Fashionista, LEGO Classic 10696, Jean Levi's 721, Camisa business Arturo Calle, Celular Motorola Moto G06, Tablet Samsung Galaxy Tab A11), con unidades por caja más realistas. Las cinco categorías se mantienen (son departamentos reales de Falabella y Éxito y las pidió la propia persona). **De dónde salen los datos:** una investigación en la web el 12 de octubre de 2026. Los **precios de venta** son los publicados ese día por Falabella.com.co, Studio F y Arturo Calle, con IVA (dos se comprobaron aparte contra la página: la camisa business de Arturo Calle y la blusa tank top de Studio F); varios tienen descuento vigente. Los **costos de compra son estimados**: no hay precios mayoristas públicos, así que se derivaron del precio sin IVA con márgenes brutos típicos de cada categoría (juguetes 30–45 %, ropa 42–60 %, celulares y tablets 10–12 %, accesorios 28–30 %), tomados de informes de Inditex, Mattel, Damodaran y Best Buy, no de datos colombianos (no se encontró margen por categoría publicado para Colombia). Las **unidades por caja** también son estimadas. Mercado Libre, Alkosto, Ktronix, Samsung, Koaj, Offcorss, Totto, Homecenter y Jumbo no se pudieron leer. Para la demanda online, la CCCE reporta que Tecnología es la categoría con más peso (23,8 % en 2024).

**2 y 6. Inventario.** En las tarjetas de Bodega de stock, Reserva y Activo el porcentaje lleno va solo en su línea (negrita) debajo de la capacidad. Nueva tarjeta ancha "Promedio de ventas por día": cajas, unidades y pesos por día (lo enviado hasta ahora entre los días simulados; aparece cuando lleva una hora).

**4. Muelles y llegadas.** En la tarjeta de muelles hay dos botones: **Cerrar todos los muelles** (y Abrir todos) y **Detener llegada de camiones** (y Reanudar). Con las llegadas detenidas ningún camión de recibo sale a la carretera: los programados se saltan (quedan como "No llegó (llegadas detenidas)") y al reanudar no llegan de golpe; el coordinador no pide camiones y "Llegar ahora" se apaga; los que ya venían siguen su camino. Ambas cosas se guardan con la configuración del patio.

**5. OTD solo de entregas** (interpretación recomendada, la persona no eligió). Un pedido cuenta para el OTD cuando su camión **llega al cliente**, no cuando sale: OTD % = pedidos a tiempo / pedidos ya entregados. Un pedido en camino no cuenta ni a favor ni en contra. La tabla por día y el KPI usan solo entregados (columna "Entregados"), hay un KPI nuevo "Entregados al cliente" y el CSV de detalle marca cada pedido como Entregado o En camino. Se conservan las columnas de tarde (perdió su corte / llegó tarde) para ver el porqué. Si la persona quería otra cosa (por ejemplo quitar las columnas de tarde), es un cambio pequeño.

**Pruebas.** Node: 8 nuevas en `economy_tests.mjs` (catálogo de fábrica con venta mayor a compra incluso sin IVA, normalización de precios, guardado, formato de dinero, identidad comprado = inventario + costo de lo vendido, promedio por día, todos los muelles cerrados y llegadas detenidas con guardado y carga) y 2 de OTD actualizadas; las demás suites siguen pasando. En el navegador (harness): sección Economía, tarjetas de inventario, tarjeta de promedio, botones de muelles con su aviso, y la validación del precio en Mercancía, sin errores en consola.

**Qué no se pudo comprobar.** Los costos de compra y las unidades por caja reales (son estimaciones, y la persona los puede cambiar en Mercancía); precios de otros comercios; que las cifras de dinero (miles de millones por día con 25 camiones) se vean razonables para su caso (el simulador mueve miles de unidades por camión); la interpretación del OTD.


## 8. Registro de cambios

| Fecha | Cambio |
|---|---|
| 2026-10-11 | Plan inicial y cierres de las fases 1 a 8, secciones originales 1 a 12 (commit 240b97e) |
| 2026-10-11 | Rondas de ajustes, secciones originales 13 a 20 (commit 234e73d) |
| 2026-10-12 | Entregas y rondas, secciones originales 21 a 29 (commit da328f7) |
| 2026-12-04 | Documentación migrada desde PLAN.md por encargo del titular (ver D-36) |
| 2026-12-04 | Plan del encargo 2 aprobado: pruebas en `tests/` y `CREDITS.md` (ver D-37) |
| 2026-12-04 | Encargo 2: el titular decide que los comentarios del código van en inglés, como pide `GUIA_PROYECTOS.md` (G.2) («Usar el idioma que indica la guia»), y que la fase de cada proyecto traduce también los comentarios en español que ya existen («En cada fase»). Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto aplica también el formateador y el análisis estático, con cero advertencias (`GUIA_PROYECTOS.md` G.3), a `tests/` y a `js/` («Opción 2, también js/»). Solo cambia el formato, no el comportamiento. Amplía el plan del encargo 2 |
| 2026-12-04 | Encargo 2: el titular decide que la fase de cada proyecto traduce al inglés también los comentarios de `index.html` y de `css/`, con el mismo método que los de `js/` («Opción 1»). El formateador y el análisis siguen solo en `js/` y `tests/` |
| 2026-12-04 | Encargo 2: el titular decide que todo proyecto con pruebas en `tests/` tenga `docs/pruebas/`, con un informe de prueba por fecha, y cambia `CLAUDE.md` 2.5 («Opción 2»). Cada fase guarda ahí los informes de Violeta |
| 2026-12-04 | Encargo 2: el control de escritura de la empresa no deja a Violeta escribir en las carpetas de los proyectos mientras la sesión se abra en `projects`. El titular decide seguir trabajando desde `projects` y que Antonella guarde en `docs/pruebas/` cada informe de Violeta con su texto exacto, firmado por ella, anotando en el commit quién lo guardó («Opción 2») |
| 2026-12-07 | Fase 7 del encargo 2 aprobada por el titular («Aprobado») para warehouse_dashboard. Requisito central: probar la lógica de la simulación en el navegador, dentro del stack y sin Node, sin cambiar lo que hace la página; Thiago propone cómo, y reorganizar código para probarlo necesita aprobación (G.1.3). Alcance: `tests/` con el ejecutor y el lanzador de la fase 2 idénticos byte a byte, con la suite completa dentro de sus 60 s; pruebas de la lógica contra valores calculados aparte, con su origen anotado, tomando como base los valores de comprobación de la arquitectura 4.10 (las pruebas de Node del PLAN.md original no están en el repositorio y no se reconstruyen de memoria): azar con semilla y flujos derivados, cola de eventos, reloj y velocidades, máquinas de estados, bandas (espaciado y bloqueo sin perder ni pisar cajas), reparto 70/30, regla de pedido completo en el muro, cancelar y cancelar y reprocesar, conservación de cajas, repetición exacta con la misma semilla, horas de corte y regla de los 60 minutos, OTD solo de entregas, economía (comprado = inventario + costo de lo vendido, venta mayor que compra), catálogo y tope de la cola; pruebas de la página real en un `iframe`: carga sin errores aunque el 3D no cargue, ajustes en `localStorage` con prefijo `warehouse_dashboard_` y `try/catch`, validación de precios en Mercancía, descargas CSV, e-commerce apagado al arrancar, muelles cerrados y llegadas detenidas; control negativo en los bordes (constantes en ±1). `globalThis` en lugar de `window` (hoy en 9 archivos) y `deno fmt`/`deno lint` sin diferencias ni advertencias en `js/` y `tests/`; comentarios de `js/`, `index.html` y `css/` en inglés conservando las líneas `//` vacías, con el código sin cambios comprobado como se aprobó en la fase 6 de book_life (sin minificar y sin comentarios cuando solo cambian comentarios); informes de Violeta en `docs/pruebas/` (los guarda Antonella); `CONTEXTO.md`, plan y arquitectura al día, con la sección de calidad escrita por Thiago antes de implementar y aprobada por el titular, el árbol de archivos de la sección 8 con la lista real de `js/` y de `tests/`, y «Última actualización» al día; lecciones de las fases 4 a 6; al lanzar a Damián se nombran los textos de documentos pendientes de aprobación y quién los escribe. Queda fuera: cambiar el comportamiento (un fallo real es un hallazgo para el titular), el aspecto y el rendimiento del 3D y del audio (solo se comprueba que la página carga sin errores), las pruebas de estrés de varios días simulados que no caben en los 60 s del lanzador, las decisiones abiertas A-01 a A-04, `js/texts.js`, CSP, librerías nuevas (CLAUDE.md 2.2) y las pruebas a mano del titular. Criterios: `run_tests.py` sale con 0 y `PASS n/n`; ninguna petición sale del servidor local durante las pruebas, comprobado con la red externa bloqueada; la misma semilla da el mismo resultado y nada de `js/` usa `Math.random`; alterar una regla clave, también en ±1, hace fallar al menos una prueba; Deno sin diferencias ni advertencias; ningún comentario en español y las mismas líneas `//` vacías; el código sin cambios tras formatear y traducir; informes en `docs/pruebas/`; documentos sin contradicciones, comprobado por Violeta al cierre |
| 2026-12-07 | Propuesta técnica de Thiago para la fase 7 del encargo 2 aprobada por el titular («Aprobado»): opción A, la página de pruebas importa los módulos de la simulación tal cual y la página real se prueba en un `iframe` con el tiempo movido por la prueba; `js/` no se reorganiza (no aplica G.1.3; si apareciera una regla que no se puede observar, Damián se detiene y se presenta como hallazgo). Con las recomendaciones: 1a, el «reparto 70/30» del alcance se sustituye por la regla actual stock → reserva → activo, porque D-30 lo quitó del código; 2a, las pruebas siguen el código actual y las rondas, y la arquitectura 4.10 queda como lista de reglas; 3a, en `state_machines.js` se quita la clave `READY` repetida que no tiene efecto, sin cambiar lo que se ve, y el texto del pallet listo («Lista para llevar», el de la cubeta) queda como hallazgo para una fase futura; 4a, los CSV que no neutralizan fórmulas (guía I.4) quedan como hallazgo para una fase futura; 5a, formato sin excepciones; 6a, la prueba de que la bodega no se bloquea en versión reducida, 3 semillas de 4 h simuladas; 7a, los 16 avisos del análisis que no son de `window` se arreglan sin cambiar el comportamiento en el commit de `globalThis`. `window` se sustituye en los 7 archivos que usan el objeto global; en `sim_coordinator.js` y `truck_schedule.js` es una variable local y no se toca. Thiago escribe la sección 30 de `docs/03-arquitectura.md` con un texto que se presenta antes al titular |
| 2026-12-07 | El titular aprueba («Aprobado») el texto exacto de Thiago para la sección 30 nueva de `docs/03-arquitectura.md` en la fase 7 del encargo 2 (calidad: pruebas, formato y análisis, apartados 30.1 a 30.15), con la fecha 2026-12-07 en lugar de «[fecha]». La escribe Thiago ahora, antes de lanzar a Damián. La nota al final de 4.10 y el árbol real de la sección 8 se presentan como texto exacto al cierre de la fase |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») E-004 de la fase 7 del encargo 2: la alteración de 30.10 que cambia `>` por `>=` en los cortes cuelga la simulación y el lanzador sale con código 2 (tiempo agotado), no con código 1; se acepta porque la alteración se detecta igual y el lanzador sigue idéntico al de `financial_calculator`. Al cierre de la fase, 30.10 dirá «código distinto de 0» y anotará este caso, con texto exacto que se presenta antes al titular |
| 2026-12-07 | El titular aprueba («Aprobado, opción 1») la segunda vuelta de corrección de la fase 7 del encargo 2, corta: Damián devuelve el flujo largo a 3 semillas de 4 h (se mantiene la decisión 6a; Violeta midió que 4 h no alarga la suite) y corrige E-006 (la búsqueda de `Math.random` no lee archivos de `js/` con dígitos en el nombre). E-005 (tres formas raras de llamar a `Math.random` que la búsqueda no ve, y que hoy no existen en `js/`) se acepta como límite conocido y se escribe en 30.7 al cierre, con texto exacto que se presenta antes al titular. Violeta vuelve a probar |
| 2026-12-07 | El titular aprueba («Opción 1») los textos exactos de documentos del cierre de la fase 7 del encargo 2: `CONTEXTO.md` (último paso, hallazgos para una fase futura, mapa con D-37 y `docs/pruebas/`, pruebas y Deno), el plan (fila de la fase y criterios), D-04 en las decisiones y la arquitectura (frase de encabezado, árbol real de la sección 8, nota de 4.10, y 30.7, 30.9, 30.10, 30.11, 30.14 y 30.15 con lo medido y lo aceptado: E-004 con código 2 y E-005) |
| 2026-12-07 | El titular aprueba («Opcion 1») la corrección de dos hallazgos de la comprobación documental de Violeta en el cierre de la fase 7 del encargo 2: D-01, `CONTEXTO.md` §3 dice de dónde sale cada hallazgo para una fase futura (los dos primeros, del registro de cambios del plan; el tercero, de la arquitectura 30.15); D-02, la descripción de `config.js` en el árbol de la sección 8 de la arquitectura dice «los parámetros» en lugar de «los 21 parámetros». D-03 se resuelve con el informe de cierre |
| 2026-12-07 | El titular aprueba («Opción 1») el cierre de la fase 7 del encargo 2 (warehouse_dashboard), con el informe de cierre de Antonella: los 9 criterios de aceptación con evidencia en los informes de `docs/pruebas/`. Quedan para una fase futura los hallazgos 3a y 4a, `DOCK_PALLET_FLUSH_SECONDS` sin prueba que lo vigile y los textos preexistentes que la fase no tocó (4.1 con `base_time_scale` 6 frente a D-27, la tabla de 21 parámetros de la sección 5, y D-09 y el plan con «pruebas en Node»). Cerrar esta fase no autoriza otra |
| 2026-12-21 | Encargo de textos legales: el titular aprueba el plan («Sí, apruébalo»), con la vía ligera para este proyecto («Opción 1») y las nueve decisiones de la entrevista; el plan está en la sección 4, «Encargo de textos legales (2026-12-21)» |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los siete cambios de `CLAUDE.md` («Sí, apruébalos»): la sección 2.18 nueva y sus menciones en 2.4, 2.5, 2.11, 2.13, 2.14 y 2.16 (commit 53fead6) |
| 2026-12-21 | Encargo de textos legales, fase 1: el titular aprueba los textos legales de las 14 webs y del portal («Sí, 1,1»): la base común de las condiciones del servicio y de la política de privacidad, y lo propio de cada web, con su evidencia en el código |
| 2026-12-21 | Encargo de textos legales, fase 1: anexo «Textos legales aprobados (2026-12-21)» al final de este plan, con los dos archivos aprobados copiados tal cual, por decisión del titular («Opción 1, el anexo en cada plan») |
| 2026-12-21 | Encargo de textos legales: el titular cierra la fase 1 («Todo ok»), aprueba sus dos lecciones y que su informe de cierre se guarde en `docs/pruebas/2026-12-21-textos-legales-fase-1-cierre.md`. Cerrar la fase 1 no autoriza la fase 2 |
| 2026-12-21 | Encargo de textos legales: el titular autoriza la fase 2 y que Thiago prepare su propuesta técnica («Sí, autorizo la fase 2 y lanza a Thiago») |
| 2026-12-21 | Encargo de textos legales, fase 2, dudas de la propuesta técnica de Thiago. El titular decide («Sí, 1a, apruebo Volver a {Nombre} y el cambio de 2.17»): la sección 1 de la política de privacidad termina sin la marca `{lo que guarda — una frase}`, que se quita del anexo (A.1); el enlace de vuelta de las páginas legales dice «Volver a {Nombre}»; y `CLAUDE.md` 2.17 incluye `terms.html` y `privacy.html` en el comando de formato de `pdf_to_md` (commit c7f335f) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba la propuesta técnica de Thiago, con las tres decisiones anteriores y las suposiciones de su informe («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la prueba de Violeta (`calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-prueba.md`). El titular elige lo que recomiendan los agentes («Lo que los agentes recomiendan»): la viñeta de terceros del portal queda como la escribió Damián, «**cdnjs** (`cdnjs.cloudflare.com`): los iconos de Font Awesome.»; E-001 (desborde a 320 px con el texto al 200 %) lo corrige Damián en la vuelta 1; E-002 (defecto previo de `pdf_to_md` en `rejectWhenAborted`) se anota como error Bajo en la lista de pulido |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba una segunda vuelta de corrección para E-003 (Bajo) y E-004 (Medio) de `warehouse_dashboard`, del informe de Violeta `calendar/docs/pruebas/2026-12-22-textos-legales-fase-2-vuelta-1-prueba.md` («Aprobado») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba los cambios de Violeta en 7 recetas del catálogo de `agents-work` (BotDeRevisiónDeDiseñoAdaptable 1.1 y una línea de uso en otras 6), commit 38565bb de `agents-work` («Sí, apruébalas») |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba BotDeRevisiónDeDiseñoAdaptable 1.2 (commit 7395015 de `agents-work`) y autoriza la revisión independiente de código y de seguridad de la fase 2 (guía, H.6 y L.2; vía ligera, L7) antes del cierre, con dos revisores en solo lectura («Apruebo y autorizo») |
| 2026-12-22 | Encargo de textos legales, fase 2, hallazgos de la revisión independiente (código y seguridad, sin Críticos ni Altos). El titular decide («Lo que los agentes recomiendan y aprobado el texto»): los textos legales se corrigen antes del cierre (los Medios H-1, borrar los datos del sitio borra los de todas las webs del dominio, y M-1, el teléfono del cliente va a `wa.me`, y los Bajos de texto), con el texto exacto que el titular aprueba antes de escribirlo; Damián los aplica en la vuelta 3 junto con los dos Bajos de CSS (formato del bloque `legal_*` en 11 webs y un selector sin uso en el portal), y Violeta prueba. Además aprueba el texto de `CLAUDE.md` 2.12: `warehouse_dashboard` no recuerda la semilla (B-8) |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular aprueba el texto exacto de las correcciones C-1 a C-8 de los textos legales («Sí, apruebo el texto de C-1 a C-8»), escritas en el anexo de este plan con una nota fechada. Damián las pasa a las páginas en la vuelta 3, la última |
| 2026-12-22 | Encargo de textos legales, fase 2: el titular autoriza una corrección de E-005 (Bajo) en `pdf_to_md` fuera del tope de tres vueltas («Sí, autorizo la corrección de E-005»). Damián la corrige y Violeta prueba de nuevo solo `pdf_to_md` |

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
