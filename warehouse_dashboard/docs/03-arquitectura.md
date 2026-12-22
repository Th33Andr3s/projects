# Arquitectura — Simulador 3D de un centro de distribución (`warehouse_dashboard`)

Última actualización: 2026-12-22

Contenido migrado desde las secciones 4, 5, 6 y 8 del `PLAN.md` original el 2026-12-04, con su numeración. Describe el diseño del plan inicial; las rondas de ajustes del [plan](./01-plan-de-trabajo.md) (sección 7, secciones originales 13 a 29) cambian partes y dicen expresamente qué reemplazan (por ejemplo, la 13 reemplaza 4.3, 4.5 y 5 donde se contradigan, y la 21 el reparto 70/30). No se reescribió el texto original. La sección 30 (calidad) se escribió el 2026-12-07, en la fase 7 del encargo 2, y describe lo que hay hoy.

---

## 8. Estructura de archivos del proyecto

Según CLAUDE.md 2.5 (la división de `main.js` y `animations.js` en más archivos la permite 2.5):

```
warehouse_dashboard/
├── index.html             # Página de la herramienta
├── terms.html             # Condiciones del servicio (sección 31)
├── privacy.html           # Política de privacidad (sección 31)
├── README.md              # Título, descripción y ejecución local
├── CONTEXTO.md            # Estado y cómo retomar
├── CREDITS.md             # Librerías y recursos de terceros, con su licencia
├── docs/                  # Plan, decisiones y esta arquitectura
│   └── pruebas/           # Informes de prueba, uno por fecha
├── css/
│   └── styles.css         # Interfaz oscura, paneles, cajones y responsive
├── js/
│   ├── main.js            # Arranque y bucle: une reloj, simulación, escena, interfaz y audio; ajustes guardados
│   ├── config.js          # Constantes fijas y los parámetros con rangos de sliders (clase Config)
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
│   ├── active_layout.js   # Qué producto va en cada piso del activo y cuánto ocupa
│   ├── catalog.js         # Categorías y productos: caja, unidades, prioridad y precios
│   ├── colombia_map.js    # Mapa esquemático de Colombia: contorno, ciudades y rutas
│   ├── cutoffs.js         # Horas de corte de los despachos y regla de los 60 minutos
│   ├── gates.js           # Talanqueras de las garitas, estilo peaje
│   ├── inventory.js       # Inventario del CD: entradas, salidas y existencias
│   ├── sim_coordinator.js # Coordinador de recibo: pide camiones cuando un producto va a faltar
│   ├── sim_dock_fleet.js  # Montacargas de muelle a stock
│   ├── table_tools.js     # Barra de filtros, menú Descargar y escritura de CSV
│   ├── truck_schedule.js  # Camiones de recibo programados por día y franja
│   ├── ui_catalog.js      # Sección Mercancía
│   ├── ui_dispatch.js     # Sección Despachos: cortes, informe de camiones y OTD
│   ├── ui_economy.js      # Sección Economía
│   ├── ui_inventory.js    # Sección Inventario
│   ├── ui_map.js          # Sección Mapa de despachos
│   ├── ui_yard.js         # Sección Patio de recibo y muelles
│   ├── yard_config.js     # Configuración del patio y de los muelles
│   ├── audio.js           # Audio con Web Audio API
│   ├── settings.js        # Ajustes guardados en localStorage
│   └── format.js          # Números, horas, duraciones y búsqueda sin tildes
├── tests/                 # Pruebas en el navegador (sección 30)
│   ├── index.html                  # Página de resultados
│   ├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
│   ├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
│   ├── sim_harness.js              # Ayudante: arma una simulación con semilla fija y revisa sus invariantes
│   ├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
│   ├── rng.test.js                 # Azar con semilla y flujos derivados
│   ├── event_queue.test.js         # Cola de eventos
│   ├── sim_clock.test.js           # Reloj, velocidades y tope de pasos por cuadro
│   ├── state_machines.test.js      # Tablas de transiciones
│   ├── belts.test.js               # Bandas: separación, bloqueo y orden
│   ├── cutoffs.test.js             # Horas de corte y regla de los 60 minutos
│   ├── catalog.test.js             # Catálogo: topes y precio de venta mayor que el de compra
│   ├── flow.test.js                # Flujo stock → reserva → activo, conservación, repetición exacta y sin Math.random
│   ├── walls_and_cancel.test.js    # Pedido completo en el muro, atasco, cancelar y cancelar y reprocesar
│   ├── dispatch_and_otd.test.js    # Despacho por corte y OTD solo de entregas
│   ├── economy.test.js             # Economía
│   ├── orders_queue.test.js        # Tope de la cola de pedidos
│   ├── yard.test.js                # Muelles cerrados, llegadas detenidas y camiones ya
│   ├── disruptions.test.js         # Las cuatro disrupciones
│   ├── page.test.js                # La página carga sin errores, sin 3D y con el e-commerce apagado
│   ├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, texto dentro de su tarjeta, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, texto dentro de su tarjeta
│   ├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
│   ├── violeta_text_zoom.test.js     # El texto de las páginas legales dentro de su tarjeta a 320 y 360 px, al 100 % y al 200 % (de Violeta, E-003 y E-004)
│   ├── storage_and_limits.test.js  # Lo guardado en el equipo y los topes
│   ├── merchandise.test.js         # Validación de precios en Mercancía
│   └── downloads.test.js           # Descargas CSV
└── assets/
    └── icons/
        └── favicon.ico    # Favicon de la marca (CLAUDE.md 2.16)
```

Se eliminaron en la fase 1 los archivos del panel anterior que ya no aplican (`plan_fallback.js`, `scene.js` y los de ese diseño). Sin `config.js` de Supabase (no usa Supabase), sin `lottie/` ni `img/`. El `config.js` de esta lista es el de la configuración operativa, no el de Supabase de 2.9.

Nota (2026-12-07, fase 7 del encargo 2): el árbol lista todos los archivos reales de `js/` (49) y de `tests/`. Las descripciones de `sim_receiving.js` (reparto 70/30) y de `styles.css` (interfaz oscura) son del diseño inicial: D-30 quitó el reparto y D-34 cambió el tema.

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

Nota (2026-12-07, fase 7 del encargo 2): las pruebas de Node de esta lista no están en el repositorio. Desde esa fase, las pruebas de la lógica están en `tests/` y se ejecutan en el navegador (sección 30). Esta lista quedó como lista de reglas: donde una ronda cambió un valor, vale el código actual (30.7). El reparto 70/30 ya no existe (D-30) y la cifra de rendimiento de Node no se mide (30.9).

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

## 30. Calidad: pruebas, formato y análisis

Diseño aprobado por el titular el 2026-12-07 (fase 7 del encargo 2, D-37). El método es el de las fases 2 a 6 del encargo, copiado a este proyecto (CLAUDE.md 2.6): nada se comparte con otros proyectos. Lo propio de este proyecto es que la lógica de la simulación se prueba importando sus módulos, y que en la página la prueba controla el tiempo (30.8).

### 30.1 Estructura de `tests/`

```
warehouse_dashboard/tests/
├── index.html                  # Página de resultados
├── test_runner.js              # Ejecutor propio: test(), comprobaciones y veredicto
├── run_tests.py                # Lanzador: ejecuta la página sin abrir un navegador a mano
├── sim_harness.js              # Ayudante: arma una simulación con semilla fija y revisa sus invariantes
├── page_driver.js              # Ayudante: abre la página real en un iframe y la maneja por sus id
├── rng.test.js                 # Azar con semilla y flujos derivados
├── event_queue.test.js         # Cola de eventos
├── sim_clock.test.js           # Reloj, velocidades y tope de pasos por cuadro
├── state_machines.test.js      # Tablas de transiciones
├── belts.test.js               # Bandas: separación, bloqueo y orden
├── cutoffs.test.js             # Horas de corte y regla de los 60 minutos
├── catalog.test.js             # Catálogo: topes y precio de venta mayor que el de compra
├── flow.test.js                # Flujo stock → reserva → activo, conservación de cajas y repetición exacta
├── walls_and_cancel.test.js    # Pedido completo en el muro, atasco, cancelar y cancelar y reprocesar
├── dispatch_and_otd.test.js    # Despacho por corte y OTD solo de entregas
├── economy.test.js             # Economía
├── orders_queue.test.js        # Tope de la cola de pedidos
├── yard.test.js                # Muelles cerrados, llegadas detenidas y camiones ya
├── disruptions.test.js         # Las cuatro disrupciones
├── page.test.js                # La página carga sin errores, sin 3D y con el e-commerce apagado
├── legal_pages.test.js         # Las páginas legales: forma, pie, rutas, servidores y, a 320 y 360 px, texto dentro de su tarjeta, enlaces de 44 px y contraste; a 320 px con el texto al 200 %, texto dentro de su tarjeta
├── violeta_legal_claims.test.js  # Lo que dice privacy.html contra el código (de Violeta): sin API de red ni cookies, formularios sin action, localStorage solo si la política lo dice, claves con el prefijo del proyecto y cada botón citado entre « » existe
├── violeta_text_zoom.test.js     # El texto de las páginas legales dentro de su tarjeta a 320 y 360 px, al 100 % y al 200 % (de Violeta, E-003 y E-004)
├── storage_and_limits.test.js  # Lo guardado en el equipo y los topes
├── merchandise.test.js         # Validación de precios en Mercancía
└── downloads.test.js           # Descargas CSV
```

- El ejecutor es propio y no usa ninguna librería de pruebas (CLAUDE.md 2.2). La página de pruebas no carga ninguna librería, así que `CREDITS.md` no cambia.
- `test_runner.js` y `run_tests.py` son copias de los de la fase 2 del encargo, idénticas byte a byte a las de `financial_calculator`.
- `index.html`, `js/` y `css/` no cambian para poder probarlos, y no se reorganiza código.
- Comentarios en inglés y nombres en snake_case (CLAUDE.md 1.2 y 1.3). Los nombres de las pruebas y los textos de la página de pruebas van en español, porque se ven en pantalla.
- Cada valor esperado se calcula aparte, a mano o con otra herramienta, nunca con el propio código, y cada archivo de pruebas anota de dónde sale (30.7).
- Ninguna prueba depende del día, de la zona horaria ni del azar del navegador.
- El número de pruebas no se escribe aquí: lo da el lanzador (`PASS n/n`) y queda en el informe de [docs/pruebas/](./pruebas/).

### 30.2 Contrato de la página de pruebas

`tests/index.html` carga `test_runner.js` y los archivos de su lista `TEST_FILES`. Al terminar:

- Muestra arriba el veredicto y, debajo, primero las pruebas que fallan, con su motivo, y luego el resto, agrupadas por archivo. Cada línea dice `PASS` o `FAIL` en texto, además del color.
- Pone el veredicto en el **título de la página**: `PASS 14/14` si todas pasan, o `FAIL 2/14: nombre de la prueba; nombre de la otra` si alguna falla. Las cifras son un ejemplo del formato.
- **Cero pruebas ejecutadas es `FAIL`.** También un error sin capturar, una promesa rechazada sin capturar o un archivo de pruebas que no carga.
- Cada prueba tiene un tope de 30 segundos.
- Un archivo de pruebas nuevo solo se ejecuta si se añade a `TEST_FILES`. Al añadirlo se comprueba que el total de pruebas sube.

### 30.3 Lanzador

Un solo comando, desde la carpeta del proyecto:

```
python tests/run_tests.py
```

Lo que hace `tests/run_tests.py`, solo con la biblioteca estándar de Python:

1. Pide al sistema un puerto libre y arranca `../dev_server.py` en él.
2. Arranca Chrome sin ventana, con un perfil temporal fuera del repositorio y `--remote-debugging-port=0`, y lee el puerto de depuración en el archivo `DevToolsActivePort` de ese perfil.
3. Consulta el título de la página de pruebas por el puerto de depuración hasta que empieza por `PASS` o `FAIL`, y lo imprime.
4. Detiene Chrome y el servidor que él mismo arrancó, borra el perfil temporal y comprueba que terminaron.

| Código de salida | Significado |
|---|---|
| 0 | Todas las pruebas pasan |
| 1 | Alguna falla, o no se ejecutó ninguna |
| 2 | Tiempo agotado (60 segundos), no se encontró Chrome o un proceso no terminó |

- Los puertos se eligen en cada corrida: no hay puertos fijos.
- El lanzador solo detiene los procesos que arrancó.
- Las pruebas no necesitan internet ni lo usan (30.6).
- El tope de 60 segundos es del lanzador y no se cambia (30.9).
- Para ver el detalle de un fallo en pantalla: `python ../dev_server.py` y abrir `http://localhost:8080/tests/`.

### 30.4 Pruebas de la lógica por sus módulos

La lógica de la simulación no usa la página ni Three.js (D-09), y sus piezas se exportan: `Rng`, `EventQueue`, `SimClock`, `StateMachine`, `Belt`, las funciones de `cutoffs.js` y de `catalog.js`, `Config`, `YardConfig`, `build_layout` y `Simulation`. La página de pruebas las importa tal cual.

- `tests/sim_harness.js` arma una simulación con una semilla fija, el catálogo de fábrica y una fecha de inicio fija, la avanza paso a paso y revisa los invariantes de 30.7 mientras corre.
- El catálogo es un arreglo que se llena al cargar `js/catalog.js` con lo guardado en el equipo. Cada prueba lo repone con el de fábrica antes de empezar.
- Las constantes internas que no se exportan se vigilan por su efecto, no por su valor.
- Cuando un caso solo se puede armar entrando a una propiedad de la simulación (por ejemplo, llenar la cola de pedidos), la prueba lo dice en un comentario.
- No se guardan como valor esperado resultados sacados del propio código.

### 30.5 Pruebas por la página real

`js/main.js` no exporta nada y arranca al cargarse. Se prueba por la página, sin exportar ni mover ninguna función.

`tests/page_driver.js` lee `../index.html` y, **solo en memoria**, le añade un `<base>`, para que las rutas `./` sigan apuntando a la carpeta del proyecto, el muro de red de 30.6 con un registro de lo bloqueado, de los errores y de los avisos de consola, y las sustituciones de 30.8. Después lo abre en un `iframe` con `srcdoc`. Las pruebas usan los controles por su `id`, lanzan los mismos eventos que una persona y leen el resultado en pantalla.

- **Dependen de los `id` del HTML.** Si se renombra uno, la prueba falla con un aviso claro.
- **Comparan textos exactos de pantalla.** Un cambio de texto hecho a propósito obliga a cambiar la prueba.
- **No dependen del orden:** cada prueba abre la página de nuevo.
- **`localStorage`:** la página bajo prueba comparte el de la página de pruebas. El ayudante guarda lo que había con el prefijo `warehouse_dashboard_` y lo repone al terminar.
- Se comprueba también la conexión de los módulos con la página: con la misma semilla, la página muestra lo que da la simulación armada aparte.

### 30.6 Muro de red

El criterio es que ninguna petición salga del servidor local durante las pruebas. Se cumple con dos capas:

1. **Muro en cada corrida.** El documento de prueba lleva una política de seguridad de contenido que solo permite el servidor local. Una prueba exige que lo bloqueado sean solo las direcciones de las librerías de `index.html` (Font Awesome, la tipografía Inter y Three.js) y que algo se haya bloqueado, para saber que el muro está puesto.
2. **Comprobación independiente al cierre.** Fuera del lanzador y sobre una copia, se ejecuta la página de pruebas con Chrome sin resolución de nombres externos (`--host-resolver-rules`) y con registro de red (`--log-net-log`). Debe salir `PASS`, y en el registro no debe haber ninguna dirección de la página fuera de `127.0.0.1`.

- La política existe solo en el documento que arma el ayudante. `index.html` no la lleva: la del producto sigue fuera del alcance.
- Con el muro, los iconos, la tipografía y el 3D no cargan. De ellos solo se comprueba que la página carga sin errores y muestra el mensaje de que no hay escena 3D.
- El registro de red incluye peticiones del propio Chrome. Por eso se filtra por las direcciones de la página.

### 30.7 Qué se prueba y de dónde salen los valores

La lista de reglas parte de los valores de comprobación de 4.10. Los números de 4.10 son del diseño inicial; donde una ronda posterior los cambió, vale el código actual y la ronda que lo cambió.

| Qué | De dónde sale el valor esperado |
|---|---|
| Azar con semilla | Una implementación aparte de mulberry32, en Python y fuera del repositorio. Semilla 1: 0,6270739405881613; 0,002735721180215478; 0,5274470399599522 |
| Flujos derivados | La misma implementación aparte, con la mezcla del nombre; consumir un flujo no cambia otro |
| Cola de eventos | 10.000 eventos con tiempos de la semilla de pruebas; el orden esperado es el de ordenarlos aparte por tiempo y, a igual tiempo, por inserción |
| Reloj y velocidades | Cuentas a mano: a 1×, 1 s real da 4 s simulados y 16 pasos de 0,25 s; a 100×, el tope de 80 pasos por cuadro; las 7 velocidades y ninguna otra |
| Máquinas de estados | Las tablas de 4.2 y de las rondas: cada transición de la tabla pasa y cualquier otra lanza error |
| Bandas | Propiedades en cada paso: dos elementos nunca quedan a menos de la mitad de sus largos más 0,12 m; con la salida bloqueada se acumulan sin perderse ni pisarse; al desbloquear salen todos en orden |
| Flujo stock → reserva → activo (D-30) | Propiedad: una caja solo llega al activo pasando por la reserva |
| Pedido completo en el muro | Propiedad a lo largo de la corrida: la cubeta de un pedido no sale antes de su última caja |
| Atasco de muros | Con 1 muro de 4 casillas y más pedidos que casillas: la caja espera en la banda, sale la alerta y ninguna caja se pierde ni se duplica. El aviso «muros llenos» sale a los 120 s simulados sin liberar ninguna casilla: ese valor está escrito en la prueba y sale de 4.9, no de `js/config.js` |
| Cancelar y cancelar y reprocesar | Cuentas a mano sobre el escenario: la casilla queda libre, las cajas vuelven al activo y el total no cambia; el reprocesado tiene las mismas líneas y otro número; un pedido completo, empacado o despachado no se cancela |
| Conservación de cajas | Invariante en cada hora simulada: cajas creadas = cajas vivas + cajas enviadas; pedidos despachados ≤ pedidos creados |
| Repetición exacta | Dos corridas con la misma semilla y las mismas acciones dan los mismos indicadores, campo por campo; con otra semilla, distintos |
| Sin `Math.random` | Se leen todos los archivos de `js/`: la lista que da el servidor y los `import` desde `main.js` y `simulation.js`, con nombres en minúscula, dígitos y guion bajo. No aparece `Math.random`, `Math["random"]` ni sacar `random` de `Math`, con o sin espacios ni `globalThis`. Además, un vigilante cuenta cero llamadas durante las pruebas. No reconoce `Math?.random`, un alias (`const m = Math; m.random()`) ni `Reflect.get(Math, "random")`, ni nombres de archivo con guion o mayúsculas, que el proyecto no usa (E-005, aceptado por el titular el 2026-12-07) |
| Horas de corte | Tabla a mano con los cortes de fábrica (03:00, 09:00, 12:00, 18:00 y 20:00), de minutos del día a segundos desde las 06:00 del día 1 |
| Regla de los 60 minutos | Bordes a mano: un pedido a 3.601 s del corte sale en él; a 3.600 s y a 3.599 s, en el siguiente |
| OTD solo de entregas | Escenario con entregas contadas a mano: a tiempo entre entregados; sin entregas, sin valor |
| Economía | Escenario con cajas, unidades y precios elegidos: comprado = inventario + costo de lo vendido, y la venta con el IVA del 19 % |
| Catálogo | Tabla a mano: 60 y 61 productos, 20 y 21 categorías, 40 y 41 letras, y un precio de venta igual o menor al de compra |
| Tope de la cola | Bordes: con 4.999 pedidos en espera entra uno más; con 5.000 se rechaza y se cuenta |
| Primer camión y disrupciones | El primer camión llega a la talanquera a los 40 s simulados; el pico de pedidos dura 120 s simulados |

Por la página se comprueba además:

- **Carga:** sin errores ni avisos de consola con el muro puesto, con WebGL y sin WebGL.
- **Arranque:** e-commerce apagado, reloj en las 06:00 del día 1 e inventario en cero.
- **Ajustes:** se guardan en `warehouse_dashboard_settings`, se recuperan al abrir de nuevo, y la página funciona igual si `localStorage` falla al leer o al escribir.
- **Mercancía:** un precio de venta igual o menor al de compra se avisa y no se puede aplicar.
- **Descargas CSV:** el texto del archivo, comparado con uno escrito a mano.
- **Patio:** con todos los muelles cerrados ningún camión acopla, y con las llegadas detenidas ninguno llega.

### 30.8 Sustituciones dentro del `iframe`

El ayudante sustituye estas piezas del navegador dentro del `iframe`. Las cinco primeras, antes de que la página arranque, con un script que pone en el documento. No hace falta tocar `js/`. Cada `iframe` es nuevo: nada pasa de una prueba a otra.

| Qué se sustituye | Para qué |
|---|---|
| `requestAnimationFrame` y `performance.now` | La prueba mueve los cuadros a mano: el tiempo simulado avanza lo que la prueba decide y no depende del equipo |
| `crypto.getRandomValues` | Da una semilla fija, para que la corrida de la página se pueda repetir |
| `Date` | Fija «hoy», para las fechas de los camiones y de los archivos |
| `matchMedia` de «movimiento reducido» | Responde «reducido» por defecto; una prueba puede pedir lo contrario |
| `Math.random` | Cuenta las llamadas: deben ser cero |
| El enlace de descarga | Se guarda el archivo que la página crea y se cancela el clic: se lee el CSV sin descargar nada |
| `Storage.prototype.getItem` y `setItem` | Lanzan un error, para comprobar el `try/catch` |
| `getContext` del lienzo | Responde que no hay WebGL, para probar ese camino |

### 30.9 Reparto de los 60 s

Medido el 2026-12-07 con el lanzador real, en Chrome 158 sin ventana, con los valores de fábrica y una sola corrida: 1 h simulada tarda 0,3 s; 4 h, 0,7 s; 24 h, 3,2 s. Abrir la página en el `iframe` tarda unos 0,25 s, y una hora simulada por la página, a 100×, 0,2 s.

- La meta es que la suite completa termine en 30 s o menos, la mitad del tope.
- Los escenarios de simulación duran 4 h simuladas como máximo. La prueba de que la bodega no se bloquea usa 3 semillas de 4 h.
- En la página no hay esperas de tiempo real: la prueba mueve los cuadros.
- Quedan fuera las corridas de varios días simulados y la cifra de rendimiento de 4.10, que era de Node. Ninguna prueba da veredicto por lo que tarda.
- Si la suite pasa de 30 s, se acortan primero los escenarios largos. El tope del lanzador no se toca.
- Medido el 2026-12-07 al cerrar la fase: la suite completa tarda de 20,5 a 23,1 s (6 corridas). Para quedar bajo los 30 s se acortaron las esperas de existencias, de la página y de las descargas, y la economía llega a 3,5 h simuladas; el flujo largo sigue en 3 semillas de 4 h.

### 30.10 Control negativo

Para comprobar que las pruebas vigilan algo, se rompe la lógica a propósito sobre una copia fuera del repositorio (la carpeta del proyecto y `dev_server.py`), un defecto cada vez, y el lanzador debe salir con un código distinto de 0 (1 si falla una prueba):

- **Azar:** la constante de mulberry32 movida en 1, y `fork` sin el nombre.
- **Cola:** quitar el desempate por orden de inserción.
- **Reloj:** la escala de 4 a 3 y a 5, y el tope de 80 a 79 y a 81.
- **Bandas:** el hueco de 0,12 a 0,11 y a 0,13, y dejar pasar con la salida bloqueada (vaciar el fin de banda aunque nadie tome la caja, o tratar «retener» como «pasar» en la compuerta).
- **Máquinas de estados:** añadir una transición que no está en la tabla y quitar una que sí.
- **Cortes:** el margen de 3.600 a 3.599 y a 3.601, `>` por `>=`, y un corte de fábrica movido un minuto.
- **Muro:** soltar la cubeta con una caja menos.
- **Atasco de muros:** el aviso de 120 s a 119 y a 121.
- **Cancelar:** no devolver las cajas al activo, y permitir cancelar un pedido completo.
- **OTD:** contar los despachados en lugar de los entregados.
- **Economía:** el IVA de 0,19 a 0,18 y a 0,20, y el costo de lo vendido con el precio de venta.
- **Catálogo:** 60 a 59 y a 61, y aceptar un precio de venta igual al de compra.
- **Cola de pedidos:** 5.000 a 4.999 y a 5.001.
- **Primer camión y pico:** 40 a 39 y a 41, y 120 a 119 y a 121.
- **Flujo largo:** congelar la simulación pasadas las 3 h simuladas.
- **Página:** el e-commerce encendido al arrancar, la clave sin prefijo y quitar un `try/catch` de `settings.js`.
- **Azar del navegador:** una llamada a `Math.random` en un módulo de la simulación, en `unlock()` de `audio.js` (que las pruebas no ejecutan) y en un archivo nuevo de `js/` que nadie importa, también con un dígito en el nombre.
- **El muro de red:** quitar la política.
- **El propio lanzador:** con cero archivos de prueba debe salir con código 1.

Cada alteración se confirma con el lanzador real, en su navegador, sola y sin otras cargas en el equipo.

`>` por `>=` en los cortes cuelga la simulación: el lanzador sale con código 2 por tiempo agotado (unos 62 s), no con 1. Se acepta porque la alteración se detecta igual y el lanzador sigue idéntico al de `financial_calculator` (decisión del titular del 2026-12-07).

### 30.11 Formato y análisis estático

Las reglas y los comandos están en CLAUDE.md 2.17 (Deno 2.9.8, solo como herramienta de desarrollo, sin archivo de configuración). La ruta donde está instalado va en la sección 6 de [CONTEXTO.md](../CONTEXTO.md). Lo propio de este proyecto:

- Se aplican a `js/` y a `tests/`. El `index.html` y el `css/` del proyecto quedan fuera.
- El ancho de línea es el de fábrica, 80 caracteres. No se desactiva ninguna regla de análisis y no hay ninguna excepción de formato.
- `tests/run_tests.py` queda fuera de Deno. Solo se comprueba que compila, con `python -m py_compile tests/run_tests.py`.
- En el código se escribe `globalThis` en lugar de `window`. Eran 24 líneas en 7 archivos (`audio.js`, `main.js`, `renderer.js`, `settings.js`, `table_tools.js`, `ui.js` y `ui_map.js`), que el análisis marcaba con 36 avisos. En `sim_coordinator.js` y `truck_schedule.js`, `window` es el nombre de una variable local y no se cambia.
- El análisis marcaba 16 avisos más. 14 de `no-unused-vars`: a los parámetros sin uso se les pone un guion bajo delante y se quita una variable sin uso de `sim_outbound.js`. 1 de `prefer-const`, en `ui_catalog.js`: `let` por `const`. 1 de `no-dupe-keys`, en `state_machines.js`: la clave `READY` estaba dos veces en `STATE_LABELS`; se quita la primera, que no tenía efecto, así que en pantalla se ve lo mismo que antes.
- Antes de formatear, los 49 archivos de `js/` tenían diferencias de formato. Al formatear, `js/` pasa de 13.599 a 19.238 líneas. Tras traducir los comentarios, partidos a 80 caracteres (30.13), mide 19.932 líneas (contado el 2026-12-07 al cerrar la fase).

Estas cifras se midieron el 2026-12-07 sobre una copia del proyecto, antes de implementar.

### 30.12 Comprobar que un cambio de formato o de comentarios no cambió el código

Antes y después del cambio se genera, en una carpeta temporal fuera del repositorio, el paquete minificado de la página:

```
deno bundle --no-config --minify --platform browser --external three -o <carpeta temporal>/antes.min.js js/main.js
```

Los dos archivos deben ser idénticos byte a byte. El minificado quita los comentarios y el formato, así que solo queda el código.

- Se usa en el commit de formato.
- En el de traducción de comentarios se comparan los paquetes sin `--minify`, tras quitar los comentarios, y deben ser idénticos (decisión del titular del 2026-12-07 en `book_life`). En `index.html` y `css/` se quitan los comentarios de la copia de antes y de la de después: lo que queda debe ser idéntico.
- No vale para el commit de `globalThis` y de los avisos del análisis, que sí altera el código: ese se revisa leyendo su diff, que debe tocar solo esos sitios, y con las pruebas.
- La comprobación tiene su control negativo: al cambiar una constante en la copia, el paquete deja de ser idéntico.
- `deno bundle` solo se usa para esta comprobación. Nada de lo que genera entra al repositorio ni se publica (CLAUDE.md 2.7).

### 30.13 Traducción de los comentarios al inglés

Los comentarios de `js/`, de `index.html` y de `css/` se traducen al inglés (CLAUDE.md 1.2). Reemplaza la parte de D-04 que decía que los comentarios van en español.

- Solo cambia el texto de los comentarios: ni el código ni los textos en español que ve la persona, que hoy están dentro de los módulos de `js/`.
- Se conserva el porqué de cada comentario. Los nombres de la interfaz se citan tal cual y las referencias (`CLAUDE.md 2.10`, las secciones de este documento) se conservan.
- En `js/`, las líneas de comentario se parten a 80 caracteres, porque el formateador no las reparte.
- Las líneas `//` vacías que separan párrafos se conservan. Hoy suman 25 en 22 archivos de `js/`: 2 en cada uno de `animations.js`, `belts.js` y `layout.js`, y 1 en cada uno de otros 19.

Cómo se verifica:

1. **El código no cambió**, con la comprobación de 30.12.
2. **No queda español en los comentarios.** Se extraen las líneas de comentario y se buscan tildes, `ñ`, `¿`, `¡` y una lista corta de palabras frecuentes. Es un filtro, no una prueba.
3. **No se perdió ninguna línea `//` vacía.** Se cuentan por archivo antes y después: deben coincidir.
4. **La traducción es fiel.** Quien prueba lee el diff del commit, que solo tiene comentarios.
5. El formato y el análisis de 30.11 siguen sin diferencias ni advertencias.

### 30.14 Orden de los commits de la fase

Un cambio lógico por commit, para que cada uno se pueda revisar y comprobar por separado:

1. Las pruebas de `tests/`, en verde sobre el `js/` sin tocar.
2. `window` por `globalThis` y los 16 avisos del análisis.
3. El formato de `js/`.
4. La traducción de los comentarios.
5. Los documentos.

Después de cada uno se ejecutan las pruebas. En el 3 y en el 4 se hace además la comprobación de 30.12.

Así se hizo: fb9570d y 0760cfd (pruebas), b6cbb78 (`globalThis` y avisos), ed357e0 (formato), d256290 (pruebas: la carga de la página se pide una vez y se reintenta) y 39b050d (traducción). Las vueltas de corrección añadieron 97b5855, 120f05f, ab0d1eb y 269c06b, solo en `tests/`. Los documentos van en los commits de cierre.

### 30.15 Lo que esta vía no cubre y lo que se comprobó

No cubre:

- **El aspecto y el rendimiento del 3D y del audio.** Con el muro, Three.js no carga. Solo se comprueba que la página carga sin errores.
- **Las corridas de varios días simulados.** No caben en los 60 s del lanzador.
- **Las decisiones abiertas A-01 a A-04.** Las pruebas comprueban lo que el código hace hoy.
- **Otros navegadores y el celular.** Las pruebas solo se ejecutan en Chrome de escritorio.
- **La cobertura.** No se mide; la suplen la lista de 30.7 y el control negativo de 30.10.
- **Los valores de constantes internas.** Se vigilan por su efecto.

Comprobado el 2026-12-07, antes de implementar, con un prototipo temporal fuera del repositorio (Chrome 158, Python 3.14.7, Deno 2.9.8):

- Con el ejecutor y el lanzador sin modificar, el lanzador da código 0 con todo en verde, importando `Simulation` y sus módulos sin tocar `js/`.
- Los tres primeros números de la semilla 1 coinciden con los de la implementación aparte en Python.
- Dos corridas de 7.200 s simulados con la misma semilla dan los mismos indicadores; con otra semilla, distintos.
- Los tiempos de 30.9.
- La página, con el muro, no anota errores ni avisos de consola, bloquea exactamente tres direcciones (Font Awesome, Inter y Three.js) y muestra el mensaje de que no hay escena 3D.
- Con los cuadros movidos por la prueba, el reloj pasa de «06:00 · Día 1» a «07:00 · Día 1» tras 180 cuadros a 100×, y queda guardada la clave `warehouse_dashboard_settings`.
- El paquete minificado es idéntico antes y después de formatear una copia.

Comprobado al implementar y al probar, el 2026-12-07 (informes en [docs/pruebas/](./pruebas/)):

- La suite completa en verde, con código 0, dentro de la meta de 30 s de 30.9.
- El muro de red independiente de 30.6: `PASS` y todas las peticiones de la página a `127.0.0.1`. Las externas del registro son del propio Chrome.
- La zona horaria: la suite pasa en cinco zonas, de −11 a +14 horas, con la zona cambiada en Chrome.
- El control negativo de 30.10: todas las alteraciones de la lista salen con código distinto de 0.
- 30.12 y 30.13: el paquete minificado es idéntico tras formatear; tras traducir, la comparación sin minificar y sin comentarios dio idéntico en `js/`, y `index.html` y `css/` sin comentarios también; las 25 líneas `//` vacías se conservan y no quedó español en los comentarios.

Queda sin vigilar, aceptado o para una fase futura:

- Las formas de `Math.random` que 30.7 dice que la búsqueda no reconoce (E-005). Hoy `js/` no usa ninguna.
- Mover `DOCK_PALLET_FLUSH_SECONDS` en 1 no hace caer ninguna prueba.
- La economía se vigila hasta las 3,5 h simuladas.

## 31. Páginas legales

Encargo de textos legales, fase 2 (2026-12-22). `terms.html` (condiciones del servicio) y `privacy.html` (política de privacidad) están en la raíz del proyecto, como piden `../../CLAUDE.md` 2.5 y 2.18 y la guía (F.7). El texto es el que el titular aprobó el 2026-12-21; está copiado en el anexo de [01-plan-de-trabajo.md](./01-plan-de-trabajo.md) y no se repite aquí. Esta sección dice cómo están hechas las páginas, no qué dicen.

### 31.1 Cómo están hechas

- Son dos páginas HTML estáticas. No cargan JavaScript ni nada de terceros (ni Font Awesome, ni Three.js, ni Inter): solo piden `./css/styles.css` y `./assets/icons/favicon.ico`, del propio proyecto. La tipografía de las páginas legales es la de respaldo del sistema, no Inter.
- Marcado: `main` con la clase `legal_page` y dentro un `article` con la clase `legal_card`. Este proyecto no tiene `page` ni `card`: `legal_page` (una columna centrada) y `legal_card` (superficie blanca con borde suave) son clases nuevas.
- Orden dentro de la tarjeta: el enlace de vuelta («Volver a Simulador de centro de distribución», `href="./"`), el `h1`, la fecha de la última actualización en un `time`, los `h2` numerados del texto y el pie, igual al de `index.html` (el copyright y, debajo, «Términos · Privacidad»), con `aria-current="page"` en el enlace de la página abierta. No hay enlace de salto ni `meta description`.
- El `title` es igual al `h1`, y los dos terminan en el `title` de `index.html`.
- Los estilos son un bloque de clases `legal_*` al final de `css/styles.css`: `legal_links` y `legal_back` (enlaces de 44 × 44 px como mínimo), `legal_card` (ancho de lectura de 680 px como máximo), `legal_title`, `legal_updated` y las reglas de `h2`, listas y `code` dentro de la tarjeta. Los enlaces dentro del texto (el correo y el de la política) llevan un relleno vertical que alarga el área tocable sin mover las líneas (14 px arriba y abajo: aquí el texto mide 14 px y con 12 px el correo medía 43 px de alto). `legal_title` y los `h2` de la tarjeta llevan `overflow-wrap: anywhere`: con el texto al 200 % y 320 px de ancho, una palabra del título o de un `h2` («Responsabilidad», «Condiciones») no cabía y empujaba la tarjeta hacia el lado (E-001).
- El pie de `index.html` lleva, bajo el copyright, `<p class="legal_links">` con los dos enlaces (`./terms.html` y `./privacy.html`, misma pestaña). Con la altura de 44 px de cada enlace, el pie de `index.html` es más alto que antes.

### 31.2 Contrastes medidos

Medidos el 2026-12-22 en la página real abierta a 360 px (Chrome 159 sin ventana), con la fórmula de WCAG 2 y cortados a dos decimales. El mínimo es 4,5 para el texto y 3 para el anillo de foco. Las pruebas de 31.3 vuelven a comprobar el del texto en cada corrida; los demás valores son de esta medición.

| Modo | Texto sobre la tarjeta | Atenuado sobre la tarjeta | Enlace sobre la tarjeta | Foco sobre la tarjeta |
|---|---|---|---|---|
| Único | 17,74 | 7,68 | 5,66 | 5,02 |

### 31.3 Pruebas

`tests/legal_pages.test.js`, registrado en `tests/index.html` (la lista de `tests/` está en 30.1). Lee las páginas como archivos y las abre en un `iframe`; no necesita red. Comprueba:

- Que las dos páginas existen, tienen `lang="es"`, un solo `h1` y un `title` igual al `h1`, y que el `h1` termina en el `title` de `index.html`.
- El enlace de vuelta (`href="./"`, «Volver a …») y que la sección 3 de las condiciones enlaza `./privacy.html`.
- El pie de `index.html` y de las dos páginas: copyright exacto, los dos enlaces con sus rutas `./` y `aria-current="page"` solo en el de la página abierta. Compara el DOM, no el texto del marcado.
- Que las páginas no llevan `script` (se ignora el que `../dev_server.py` añade en local), ni `style` ni atributo `style`, que cada ruta es `./` o `mailto:` y que no hay ninguna dirección con esquema escrita.
- Que cada servidor que `index.html` nombra en un enlace, un script, su `importmap` o su política de contenido aparece en `privacy.html`: si la web empieza a pedir algo a otro sitio, la política deja de coincidir y la prueba cae.
- A 320 y 360 px: ninguna línea de texto sale de su tarjeta ni de la ventana, cada enlace de 44 × 44 px o más, y contraste AA de cada texto contra su fondo real (colores calculados por el navegador). El desborde se mide línea a línea (`Range.getClientRects()` contra el borde derecho del contenido de la tarjeta) además de con `scrollWidth`, porque `html` y `body` de esta web llevan `overflow-x: clip` y `scrollWidth` nunca ve un desborde (E-004). Una prueba aparte pone un texto fuera a propósito para comprobar que el detector lo ve.
- A 320 px con la letra de la raíz al 200 % (D.3 de la guía; E-001, E-003): ninguna línea de texto sale de su tarjeta. El tamaño se pone por el objeto de estilo de la raíz y no con un `<style>`, porque una política de contenido estricta lo ignora. La prueba espera a que un párrafo de la tarjeta tenga el tamaño duplicado, y no solo la raíz, porque en esta web el texto sigue a la raíz con retraso (a los 400 ms, no al instante); y comprueba que la letra se duplicó, para no medir en vacío (E-004).
- Que la fórmula de contraste de la propia prueba da 21 para negro sobre blanco y 1 para un color sobre sí mismo.

`tests/violeta_text_zoom.test.js` (5 pruebas, de Violeta, registrado en `tests/index.html`) mide, a 320 y 360 px y con la letra al 100 % y al 200 %, que el borde derecho de cada línea de texto de las dos páginas queda dentro del contenido de la tarjeta y de la ventana (cuatro pruebas), y una quinta de control que pone un texto fuera y comprueba que el detector lo ve. No mide otros anchos ni texto fuera de la tarjeta.

`tests/violeta_legal_claims.test.js` (8 pruebas, de Violeta, registrado en `tests/index.html`) compara lo que dice `privacy.html` con el código de la web: que no hay ninguna API de red, que no se crean cookies, que ningún formulario de `index.html` tiene `action`, que `localStorage` solo aparece si la política lo dice, que cada clave guardada empieza por el nombre del proyecto y que cada botón que la política cita entre « » existe. Lee `index.html` y los módulos que importa `js/main.js` como texto; no ejecuta la web ni necesita red. No comprueba que el texto entero diga lo que hace la web, ni lo que hacen por su cuenta las librerías que se cargan por CDN.

### 31.4 Lo que no cubre

- **Que el texto diga lo que aprobó el titular.** Esa comparación la hizo Violeta, en sus dos pruebas de la fase 2, con un programa suyo fuera del repositorio: las 30 páginas legales (las de las 14 webs y las del portal) salieron iguales al anexo del plan, en las dos. Ese programa no se versiona, así que no es una vigilancia permanente: un cambio de texto en las páginas no hace caer esta suite.
- **Que el texto diga lo que hace la web hoy.** Lo vigilan la prueba de los servidores y `violeta_legal_claims.test.js`. Si la web cambia lo que guarda, `CLAUDE.md` 2.18 pide revisar las dos páginas en el mismo paso.
- **Impresión: no está preparada.** La hoja no trae reglas de impresión. La web es clara y las páginas legales no deberían tener problemas en papel, pero no se probó. Queda en «Posterior» del plan.
- **El teclado.** El foco visible sale de las reglas `:focus-visible` de la hoja (la regla global); la suite no pulsa teclas.
- **La medida de 44 px de los enlaces dentro del texto depende de la letra del navegador.** Se midió con Chrome en Windows; con otra tipografía el alto de la línea podría ser menor y la prueba lo diría.
- **Lector de pantalla, Firefox y celular real.** No se probaron. El texto al 200 % se probó solo a 320 px de ancho y poniendo el tamaño de la letra de la raíz; un navegador real con el zoom del texto o de la página no se probó.
