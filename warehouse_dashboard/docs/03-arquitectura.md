# Arquitectura — Simulador 3D de un centro de distribución (`warehouse_dashboard`)

Última actualización: 2026-12-04

Contenido migrado desde las secciones 4, 5, 6 y 8 del `PLAN.md` original el 2026-12-04, con su numeración. Describe el diseño del plan inicial; las rondas de ajustes del [plan](./01-plan-de-trabajo.md) (sección 7, secciones originales 13 a 29) cambian partes y dicen expresamente qué reemplazan (por ejemplo, la 13 reemplaza 4.3, 4.5 y 5 donde se contradigan, y la 21 el reparto 70/30). No se reescribió el texto original.

---

## 8. Estructura de archivos del proyecto

Según CLAUDE.md 2.5 (la división de `main.js` y `animations.js` en más archivos la permite 2.5):

```
warehouse_dashboard/
├── index.html             # Única página
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar
├── docs/                  # Plan, decisiones y esta arquitectura
├── css/
│   └── styles.css         # Interfaz oscura, paneles, cajones y responsive
├── js/
│   ├── main.js            # Arranque y bucle: une reloj, simulación, escena, interfaz y audio; ajustes guardados
│   ├── config.js          # Constantes fijas y los 21 parámetros con rangos de sliders (clase Config)
│   ├── rng.js             # Rng con semilla (mulberry32) y flujos derivados
│   ├── sim_clock.js       # SimClock: tiempo simulado, velocidad y pausa
│   ├── event_queue.js     # EventQueue: montículo de eventos discretos
│   ├── state_machines.js  # Tablas de estados y transiciones válidas de cada entidad
│   ├── path_tools.js      # Caminos de segmentos: largo, muestreo, punto más cercano
│   ├── belts.js           # Belt: bandas con espaciado, bloqueo y compuertas
│   ├── entities.js        # Box, Pallet, Tote, Parcel, Truck, Forklift, Worker, Order, casillas, estaciones, puertas, elevador
│   ├── layout.js          # La tabla de la bodega: zonas, muelles, racks, pisos, bandas, red de montacargas
│   ├── simulation.js      # El motor: eventos + paso continuo, relleno inicial, alertas y KPI
│   ├── sim_receiving.js   # Camiones de recibo, rieles, mesas, reparto 70/30, pallets y cubetas en formación
│   ├── sim_storage.js     # Reserva, activo, montacargas, elevador y reabasto
│   ├── sim_orders.js      # Pedidos, operarios de picking, bandas de piso, muros y cancelación
│   ├── sim_outbound.js    # Operarios de muro, empaque, despacho y camiones de salida
│   ├── disruptions.js     # Las cuatro disrupciones
│   ├── camera_rig.js      # Matemática pura de la cámara isométrica: zoom, paneo, giros de 90°
│   ├── camera_controls.js # Gestos y teclas que mueven la cámara y elegir con un clic
│   ├── geometry_parts.js  # PartCollector: junta cajas, barras y cilindros en una sola geometría
│   ├── static_scene.js    # Todo lo que no se mueve: terreno, edificio, racks, estructura, bandas, letreros
│   ├── scene_entities.js  # Todo lo que se mueve: pools de InstancedMesh, avisos, carritos, etiquetas, elección
│   ├── renderer.js        # Escena 3D, luces, cámara, rótulos y dibujo
│   ├── animations.js      # Carga de Three.js, bucle de dibujo, tope de cuadros y pausa
│   ├── ui.js              # Barra, cajones, atajos, diálogos; arma los paneles
│   ├── ui_params.js       # Panel de parámetros (sliders)
│   ├── ui_kpis.js         # Panel de indicadores
│   ├── ui_inspector.js    # Panel de inspección: detalle, pedidos con problema, lista con buscador
│   ├── ui_alerts.js       # Avisos sobre la escena y botones de disrupciones
│   ├── entity_index.js    # Lista de todo lo inspeccionable y su búsqueda
│   ├── audio.js           # Audio con Web Audio API
│   ├── settings.js        # Ajustes guardados en localStorage
│   └── format.js          # Números, horas, duraciones y búsqueda sin tildes
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Se eliminaron en la fase 1 los archivos del panel anterior que ya no aplican (`plan_fallback.js`, `scene.js` y los de ese diseño). Sin `config.js` de Supabase (no usa Supabase), sin `lottie/` ni `img/`. El `config.js` de esta lista es el de la configuración operativa, no el de Supabase de 2.9.

Nota de la migración (2026-12-04): en `js/` hay archivos que este árbol no lista. Las rondas mencionan `active_layout.js`, `catalog.js`, `colombia_map.js`, `gates.js`, `inventory.js`, `sim_coordinator.js`, `table_tools.js`, `truck_schedule.js`, `ui_catalog.js`, `ui_economy.js`, `ui_inventory.js`, `ui_yard.js` y `yard_config.js`; el PLAN.md original no menciona `cutoffs.js`, `sim_dock_fleet.js`, `ui_dispatch.js` ni `ui_map.js`.

## 4. Cómo funciona por dentro

### 4.1 Reloj y motor
- `SimClock`: segundos simulados acumulados, factor de velocidad (1, 2, 5, 10), pausa y `base_time_scale` (6). Entrega cuántos pasos de 0,25 s simulados toca avanzar en cada cuadro (con un tope por cuadro para no congelar la página a 10×).
- `EventQueue`: montículo binario ordenado por tiempo (y, a igual tiempo, por orden de inserción, para que sea determinista). Eventos: llegada de camión, fin de descarga, fin de tarea de montacarga, creación de pedido, fin de empaque, salida de camión por horario, fin de disrupción.
- Cada paso: se atienden los eventos que ya tocan y luego se actualiza lo continuo (bandas, rieles, montacargas, operarios) con `dt`. El render guarda la posición anterior y la actual de cada entidad móvil e interpola entre ambas.
- `Rng`: mulberry32 con `fork(nombre)` que deriva un flujo propio por subsistema. La semilla visible en pantalla es la raíz.

### 4.2 Entidades y máquinas de estados
Cada entidad es una clase con una **tabla explícita de transiciones válidas** (una transición fuera de la tabla es un error que las pruebas detectan) y un método `get_info()` que devuelve lo que muestra el panel de inspección.

| Entidad | Estados |
|---|---|
| `Truck` (recibo) | `ARRIVING → QUEUED → DOCKING → UNLOADING → LEAVING_EMPTY` |
| `Truck` (despacho) | `WAITING_AT_DOOR → LOADING → DEPARTING → GONE` |
| `Box` | `IN_TRUCK → ON_RAIL → AT_RECEIVING → ON_PALLET → IN_RESERVE → IN_TOTE → IN_ACTIVE → PICKED → ON_FLOOR_BELT → ON_MAIN_BELT → IN_WALL_SLOT → IN_ORDER_TOTE → PACKING → PACKED → ON_DISPATCH_BELT → LOADED → SHIPPED`; al cancelar un pedido, sus cajas pasan de `PICKED`, `ON_FLOOR_BELT`, `ON_MAIN_BELT` o `IN_WALL_SLOT` a `IN_ACTIVE` (vuelven al stock) (las cajas del 30 % pasan de `AT_RECEIVING` a `IN_TOTE`; las del 70 %, a `ON_PALLET`) |
| `Pallet` | `FORMING → READY → CARRIED → IN_RESERVE → CARRIED_TO_REPLENISH → UNPACKED` |
| `Tote` (cubeta) | `FILLING → ON_CONVEYOR → IN_ELEVATOR → AT_FLOOR → EMPTY` (entrada) y `FILLING_ORDER → ON_OUT_BELT → AT_PACK → CONSUMED` (salida) |
| `Forklift` | `IDLE → GOING_TO_PICKUP → CARRYING → UNLOADING → RETURNING` (más `MAINTENANCE` en la disrupción) |
| `Worker` | picker de piso: `IDLE → WALKING_TO_SLOT → PICKING → PLACING_ON_BELT`; operario de muro: `IDLE → EMPTYING_SLOT`; empacador: `IDLE → PACKING` |
| `Order` | `CREATED → PICKING → CONSOLIDATING → COMPLETE → PACKED → DISPATCHED` (pasa a `CONSOLIDATING` cuando su primera caja toma casilla en un muro) y, desde `CREATED`, `PICKING` o `CONSOLIDATING`, `CANCELLED`. Cada línea del pedido tiene además su estado: `PENDING → WAITING_STOCK → PICKED → AT_WALL` |
| `Belt`, `Wall`, `PackStation`, `DispatchDoor` | con su propio estado (`RUNNING`/`STOPPED`, casillas libres u ocupadas, ocupada/libre, camión asignado) |

### 4.3 El flujo, paso a paso
1. **Llegada.** Cada tractomula llega con un intervalo aleatorio (media y varianza configurables; la primera, a los 10 s simulados). Si hay un muelle libre se acopla; si no, hace **cola visible en el patio**.
2. **Descarga por rieles.** Se abre la puerta trasera y las cajas (cada una con `sku_id` y color por SKU) bajan **una detrás de otra** por un riel inclinado hasta la zona de recibo.
3. **Reparto 70/30 por unidades**, con el flujo aleatorio de la semilla: cada caja va a reserva (70 %) o a activo (30 %). En recibo las de reserva se agrupan en pallets del mismo SKU (tamaño configurable) y las de activo en cubetas.
4. **Reserva.** Los montacargas toman pallets en recibo y los llevan a una posición libre de los racks (varios niveles, ubicaciones discretas) por pasillos definidos como **grafo de waypoints**, con evitación simple de colisiones (un tramo de pasillo lo usa un montacarga a la vez). Con la reserva llena, el pallet espera en recibo y se muestra una alerta.
5. **Activo multinivel de 5 pisos.** Una estructura 3D completa y visible, con pasillos y posiciones de picking por SKU en cada piso. Las cubetas del 30 % suben por un **elevador** al piso de su SKU, donde se reponen en su posición.
6. **Reabasto por umbral.** Cuando el stock de un SKU en activo baja del porcentaje configurado se crea una tarea: un montacarga lleva un pallet de ese SKU desde la reserva al pie del multinivel, se desarma en cubetas y estas suben por el elevador. **Las tareas de reabasto tienen prioridad sobre el guardado de pallets** cuando hay pedidos esperando ese SKU.
7. **Pedidos.** Se generan con una tasa configurable (flujo propio de la semilla), con 1 a N líneas de SKU distintos. Al crearse aparece un ícono flotante "🛒 pedido web #123" sobre la zona "Clientes / e-commerce", fuera de la bodega, con una línea punteada breve hacia el centro. El pedido no necesita casilla para empezar a pickearse: la toma su primera caja al llegar al muro (paso 9).
8. **Picking.** Por cada línea, el operario del piso correspondiente va a la posición del SKU, toma la caja y la pone en la **banda de su piso**. Cada banda de piso corre a lo largo del multinivel y baja por una **espiral o rampa** hasta unirse (merge) a la **banda principal** a nivel de piso. Las cajas llevan el `order_id` como etiqueta pequeña, visible al acercarse. **Si el SKU no tiene stock en el activo, la línea queda en `WAITING_STOCK`** (el pedido sigue en `PICKING`) y se crea de inmediato una tarea de reabasto de ese SKU con prioridad (paso 6); si en la reserva tampoco hay, la alerta lo dice. La línea se pickea sola cuando llega la reposición, o se va con el pedido si la administradora lo cancela.
9. **Muros de consolidación.** La banda principal pasa por M muros de casillas. Cuando llega al muro la primera caja de un pedido, el pedido toma una casilla libre (la de un muro con espacio; si hay varias, la del muro más cercano) y todas sus demás cajas van a esa casilla. **Si no hay casilla libre, la caja se queda esperando en la banda y las que vienen detrás se acumulan** (se atasca a la vista, con alerta). Cada casilla muestra el progreso del pedido (por ejemplo 2/4) con color. **La cubeta del pedido solo sale cuando han llegado todas sus líneas**: entonces un operario del muro vacía la casilla en una cubeta que sale por banda a empaque, y la casilla queda libre para el siguiente pedido que espera.
10. **Empaque.** K estaciones. La cubeta llega, un empacador la procesa durante el tiempo configurado (la cubeta se convierte en una **caja sellada con cinta**) y la caja sale por banda a despacho.
11. **Despacho.** Cada puerta tiene su zona de staging y un camión asignado. Las cajas se cargan al camión apenas llegan a la puerta. **Los camiones salen por horario**: cada X minutos simulados el camión cierra y sale, y uno nuevo toma su lugar. Si sale sin cajas se registra como "salida vacía".
12. **Salida.** El camión recorre la vía de salida, cruza el borde del mapa y desaparece. Sube el contador de pedidos despachados cuando todas las cajas de un pedido están cargadas en un camión que ya salió.

### 4.4 Bandas
Una banda es un camino de segmentos (con tramos inclinados, la espiral y el elevador) con una velocidad y un **espaciado mínimo entre cajas**. Cada paso, las cajas avanzan sin pasar al anterior; si algo bloquea (banda caída, salida llena), se acumulan visiblemente hacia atrás. La banda principal puede quedar **detenida por delante** de un muro cuando la caja que va primero es de un pedido sin casilla: no se desvía, no da la vuelta y no se retira; espera a que se libere una. En el empalme con la banda principal una caja entra solo cuando hay hueco (se alterna entre las bandas de piso que esperan, para que ninguna se muera de hambre). El zumbido del audio y el LED de la banda dependen de si está corriendo.

### 4.5 Distribución (de izquierda a derecha)
`Patio de recibo y muelles` → `Recibo (rieles)` → `Racks de reserva` (al fondo) y `Multinivel activo` (centro) → `Muros de consolidación` → `Empaque` → `Despacho y puertas` → `Patio de salida`. Afuera del rectángulo: vía de acceso a la izquierda, zona "Clientes" arriba, vía de salida a la derecha. Cada zona lleva un letrero 3D con su nombre en español. Las medidas y posiciones viven en una tabla (`layout.js`), no repartidas por el código; las cantidades de muelles, puertas, muros y estaciones salen de `Config` y el diseño las acomoda.

### 4.6 Render
- Geometría estática (piso con cuadrícula sutil, paredes, racks, estructura del multinivel, bandas, muros, estaciones, letreros) unida en pocas mallas; lo que se mueve o cambia de cantidad, en `InstancedMesh` con pool: cajas (hasta 2.000 instancias), pallets, cubetas y partes de operarios. Camiones y montacargas son grupos de pocas mallas (hay pocos).
- Cajas coloreadas por SKU; pedidos completos en verde, parciales en ámbar, bloqueos en rojo (en las casillas de muro, los LED de banda y los íconos de alerta).
- Selección por **raycasting**: instancias (`instanceId` → entidad) y grupos; la entidad elegida se resalta con emisión y se abre su panel.
- Las sombras se activan solo en pantallas anchas y bajan solas si los FPS caen.
- Un solo `requestAnimationFrame`, tope de 60 cuadros por segundo, `pixelRatio` máximo 2, pausa con la pestaña oculta, tamaño del lienzo que sigue a la ventana.

### 4.7 Audio
Zumbido grave continuo de bandas (su volumen depende de cuántas están activas); pitido intermitente de reversa cuando un montacarga retrocede; motor de camión al llegar y al salir (ruido filtrado con envolvente); "ding" suave al completar un pedido en el muro y "zip" de cinta en empaque. Volumen general bajo, botón de silencio, inicio tras la primera interacción.

### 4.8 Disrupciones
Activas o no, las cuatro leen y escriben el mismo estado de la simulación (no hay caminos aparte):
- **Caída de banda principal:** la banda pasa a `STOPPED`, las cajas se acumulan, el LED se pone rojo; al desactivar se reanuda sola.
- **Montacarga en mantenimiento:** el montacarga con menos trabajo termina lo que lleva, va a la zona de taller y se detiene con un ícono de llave; al desactivar vuelve a `IDLE`.
- **Pico de pedidos:** multiplica por 5 la tasa durante 2 minutos simulados y cuenta hacia atrás; vuelve a la tasa normal al terminar (o al desactivar).
- **Camión retrasado:** el siguiente camión de recibo tarda el triple en llegar y el muelle queda vacío ese rato.

### 4.9 Atasco de muros
Se detecta cuando hay cajas esperando casilla y no se ha liberado ninguna en 120 s simulados: aparece, con el botón **Cancelar pedido** del pedido que va a la cabeza de la banda, el banner "Muros llenos: la banda está atascada" (`role="alert"`), la banda principal muestra su LED en rojo y el KPI "cajas en bandas" sube. Al liberarse una casilla (o al subir los muros o las casillas desde los sliders) la banda se reanuda sola y el banner se va.

**Qué hace cancelar un pedido.** En un solo paso, sin dejar nada a medias:
1. El pedido pasa a `CANCELLED` (o, con "Cancelar y reprocesar", se crea además un pedido nuevo con las mismas líneas, que entra al final de la fila de pedidos).
2. Sus cajas que están en el piso (recién tomadas), en las bandas de piso, en la principal o en una casilla de muro desaparecen de ahí (con un destello breve) y **vuelven al stock del activo** de su SKU.
3. Si tenía casilla de muro, queda libre y se le da a la siguiente caja que espera en la banda; la banda se reanuda sola si estaba detenida por eso.
4. Si el pedido tenía una línea esperando stock, esa espera se cancela (la tarea de reabasto ya creada sigue: la reposición sirve igual).
5. Los KPI cuentan el pedido como cancelado y no como despachado ni creado dos veces (el reprocesado es un pedido nuevo con su propio número).

### 4.10 Valores de comprobación
La fase 1 y las siguientes corren pruebas de la lógica en Node (scripts fuera del repositorio) sobre `rng`, `event_queue`, `sim_clock` y las máquinas de estados:
- Dos `Rng` con la misma semilla dan la misma secuencia; `fork("pedidos")` no cambia lo que da `fork("camiones")` aunque se consuman números de uno.
- El montículo entrega los eventos en orden de tiempo y, a igual tiempo, de inserción, con 10.000 eventos al azar.
- Repartir 10.000 cajas da entre 68 % y 72 % a reserva.
- Una banda con espaciado 0,6 m nunca tiene dos cajas a menos de 0,6 m; con la salida bloqueada las cajas se acumulan y nunca se pierden ni se pisan; al desbloquear, salen todas en orden.
- Un `Box` no acepta ninguna transición fuera de su tabla; lo mismo con `Order`, `Truck`, `Forklift` y `Tote`.
- Un pedido con 4 líneas **nunca** libera su cubeta antes de la cuarta caja (se revisa a lo largo de 10.000 s simulados).
- Con 2 casillas en total y 6 pedidos que llegan juntos, la caja que pide una tercera casilla se queda en la banda, las demás se acumulan detrás sin pisarse y, cuando se libera una casilla, se atiende primero la caja que lleva más tiempo esperando.
- Con los valores por defecto, 36.000 s simulados con cinco semillas distintas no terminan en bloqueo total (nada se mueve durante más de 600 s con pedidos pendientes).
- Con parámetros extremos que sí provocan bloqueo total (1 muro de 4 casillas y 20 pedidos por minuto), la alerta roja aparece y no se pierde ni se duplica ninguna caja.
- Cancelar el pedido que bloquea la banda libera su casilla, devuelve sus cajas al stock del activo (la suma de stock más cajas vivas no cambia), reanuda la banda y la alerta desaparece; "Cancelar y reprocesar" crea un pedido nuevo con las mismas líneas y otro número, y ese pedido se completa después de que llegue la reposición.
- Un pedido sin stock en el activo pero con pallets en la reserva dispara un reabasto prioritario y su línea se pickea cuando llega; un pedido de un SKU sin stock en ninguna parte queda esperando y la alerta lo dice.
- Un pedido en `COMPLETE`, `PACKED` o `DISPATCHED` no se puede cancelar (la acción se rechaza sin cambiar nada).
- Cancelar y reiniciar con la misma semilla y la misma secuencia de acciones da los mismos KPI (la cancelación es determinista).
- Con la misma semilla y los mismos parámetros, dos corridas de 3.600 s simulados terminan con los mismos KPI (comparados campo por campo); con otra semilla, distintos.
- La primera tractomula llega antes de los 30 s simulados; con 12 minutos de intervalo, los camiones de despacho salen en 720 s, 1.440 s, 2.160 s… exactos.
- Conservación: en cualquier instante, cajas recibidas = cajas en cada estado sumadas; pedidos despachados ≤ pedidos creados.
- Cada disrupción, activada y desactivada, deja los KPI sin tocar la conservación y la simulación en marcha; un pico de pedidos dura exactamente 120 s simulados.
- Rendimiento de la lógica: 3.600 s simulados con 1.000 cajas vivas en menos de 1.500 ms (Node).

La escena se comprueba en el navegador: número de instancias esperado, clic en cada tipo de entidad, giros de 90°, y FPS con 1.000 cajas visibles.

## 5. Configuración (`config.js`)

Todo valor operativo vive en un único objeto `Config` con su valor por defecto y el rango de su slider. `Config` guarda también las constantes que no tienen slider (paso de simulación, escala de tiempo, SKU, pisos).

| Parámetro | Por defecto | Rango |
|---|---|---|
| Intervalo medio de llegada de tractomulas (s simulados) | 570 | 60–900 |
| Variación del intervalo (± s) | 60 | 0–300 |
| Cajas por camión | 120 | 20–300 |
| Tamaño de pallet (cajas) | 12 | 4–24 |
| Montacargas | 3 | 1–8 |
| Muelles de recibo | 3 | 1–6 |
| Capacidad de la reserva (pallets) | 160 | 40–400 |
| Umbral de reabasto (% del stock máximo de un SKU) | 30 | 5–80 |
| Pedidos por minuto | 5 | 0,5–20 |
| Líneas máximas por pedido | 4 | 1–8 |
| Velocidad de bandas (m/s simulado) | 0,6 | 0,2–1,5 |
| Muros | 3 | 1–6 |
| Casillas por muro | 10 | 4–20 |
| Estaciones de empaque | 3 | 1–8 |
| Tiempo de empaque (s simulados) | 25 | 5–90 |
| Puertas de despacho | 3 | 1–6 |
| Intervalo de salida de camiones (min simulados) | 12 | 3–60 |
| Pickers por piso | 1 | 1–3 |
| Relleno inicial del activo / de la reserva (%) | 60 / 25 | 0–100 |
| Segundos sin avanzar para alertar de un pedido bloqueado (s simulados) | 300 | 60–1.800 |

Constantes fijas: 20 SKU, 5 pisos (4 SKU por piso), 12 colores, 70 % / 30 % de reparto, `base_time_scale` 6, paso 0,25 s, flush de pallet incompleto a los 600 s, 40 cajas por SKU en el activo (más un tercer estante para las que vuelven al cancelar un pedido), cubetas de entrada de 6 cajas.

## 6. Diseño visual y animación

- **Interfaz:** tema oscuro minimal (fondo casi negro azulado, paneles de vidrio oscuro, un acento cian para lo activo, ámbar y rojo para alertas, verde para completo), con contraste WCAG AA de 4,5 a 1 en textos y de 3 a 1 en bordes y foco; el foco usa un color distinto del acento para no confundirse.
- **Bodega:** maqueta low-poly clara (suelo gris con cuadrícula sutil, paredes y racks en tonos neutros, estructuras de bandas en azul grisáceo, montacargas ámbar, camiones blancos con cabina de color), cajas con una paleta de 12 colores bien separados (los SKU 12 a 19 repiten color con los SKU 0 a 7, en otros pisos).
- **Movimiento:** velocidad constante en bandas y rieles; montacargas con peso (se reutiliza `motion.js`), ruedas que giran, horquilla que sube y baja y luz giratoria ámbar; camiones que frenan, maniobran en arco y abren la puerta trasera.
- **Cámara:** transición suave de 300 ms al girar; sin transición con movimiento reducido.
- Según CLAUDE.md 2.10: `requestAnimationFrame`, `pixelRatio` máximo 2, ajuste al cambiar el tamaño, pausa con la pestaña oculta y toda la lógica de animación en `animations.js`. Favicon y pie de copyright según CLAUDE.md 2.16.
