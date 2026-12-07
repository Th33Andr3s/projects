// The list of everything that can be inspected: it is the accessible equivalent
// of clicking on the scene (for the keyboard and screen readers) and what the
// search box looks through. Pure functions over the simulation.

import { normalize_search_text } from "./format.js";
import { sku_label, sku_name } from "./catalog.js";

// How many results are shown at most: a list of thousands of boxes is of no use
// to anyone
export const MAX_LIST_ITEMS = 120;

function item(group, entity, label, state) {
  return {
    group,
    entity,
    label,
    state,
    search_text: normalize_search_text(`${group} ${label} ${state}`),
  };
}

// All the entities of the simulation, grouped by type. Loose boxes are not
// listed: they are reached through their order.
export function list_entities(sim) {
  const items = [];
  sim.receiving.trucks.forEach((truck) =>
    items.push(
      item(
        "Camiones",
        truck,
        `Camión de recibo ${truck.id}`,
        truck.machine.label,
      ),
    )
  );
  sim.outbound.trucks.forEach((truck) =>
    items.push(
      item(
        "Camiones",
        truck,
        `Camión de despacho ${truck.id}`,
        truck.machine.label,
      ),
    )
  );
  sim.forklifts.forEach((forklift) => {
    const fleet = {
      dock: "muelle a stock",
      stock: "stock a reserva",
      replen: "reserva a activo",
    }[forklift.fleet];
    items.push(
      item(
        "Montacargas",
        forklift,
        `Montacargas ${forklift.id} (${fleet})`,
        forklift.machine.label,
      ),
    );
  });
  sim.orders.pickers.flat().forEach((worker) =>
    items.push(
      item(
        "Personas",
        worker,
        `Operario de picking ${worker.id} (piso ${worker.floor + 1})`,
        worker.machine.label,
      ),
    )
  );
  sim.outbound.operators.forEach((worker) =>
    items.push(
      item(
        "Personas",
        worker,
        `Operario de muro ${worker.id}`,
        worker.machine.label,
      ),
    )
  );
  sim.outbound.packers.forEach((worker) =>
    items.push(
      item("Personas", worker, `Empacador ${worker.id}`, worker.machine.label),
    )
  );
  // The list of orders changes its order when one is removed (see
  // OrdersSystem.remove_order): they are shown by number
  [...sim.orders.orders].sort((first, second) => first.id - second.id).forEach((
    order,
  ) =>
    items.push(
      item("Pedidos", order, `Pedido #${order.id}`, order.machine.label),
    )
  );
  sim.pallets.forEach((pallet) => {
    // The pallets stored in the reserve are many; only those that are moving or
    // being formed are listed
    if (pallet.machine.state !== "IN_RESERVE") {
      items.push(
        item(
          "Pallets",
          pallet,
          `Pallet ${pallet.id} (${sku_name(pallet.sku_id)})`,
          pallet.machine.label,
        ),
      );
    }
  });
  sim.totes.forEach((tote) =>
    items.push(
      item(
        "Cubetas",
        tote,
        `${
          tote.variant === "in" ? "Cubeta de entrada" : "Cubeta de pedido"
        } ${tote.id}`,
        tote.machine.label,
      ),
    )
  );
  sim.parcels.forEach((parcel) =>
    items.push(
      item(
        "Paquetes",
        parcel,
        `Paquete ${parcel.id} (pedido #${parcel.order.id})`,
        "Rumbo a despacho",
      ),
    )
  );
  sim.belts.forEach((belt) =>
    items.push(
      item("Bandas", belt, belt.get_info(sim.now).id_text, belt.machine.label),
    )
  );
  sim.receiving.docks.forEach((dock) =>
    items.push(
      item(
        "Muelles y puertas",
        dock,
        `Muelle ${dock.index + 1}`,
        dock.enabled ? dock.machine.label : "Cerrado",
      ),
    )
  );
  sim.outbound.doors.forEach((door) =>
    items.push(
      item(
        "Muelles y puertas",
        door,
        `Puerta ${door.index + 1}`,
        door.enabled ? door.machine.label : "Cerrada",
      ),
    )
  );
  sim.orders.walls.forEach((wall) => {
    items.push(
      item(
        "Muros",
        wall,
        `Muro ${wall.index + 1}`,
        wall.enabled ? "En servicio" : "Cerrado",
      ),
    );
    wall.slots.forEach((slot) => {
      if (slot.enabled && slot.machine.state !== "FREE") {
        items.push(
          item("Muros", slot, `Casilla ${slot.label}`, slot.machine.label),
        );
      }
    });
  });
  sim.outbound.stations.forEach((station) =>
    items.push(
      item(
        "Empaque",
        station,
        `Estación ${station.index + 1}`,
        station.enabled ? station.machine.label : "Cerrada",
      ),
    )
  );
  sim.receiving.stacks.forEach((stack) => {
    if (stack.boxes > 0) {
      items.push(
        item(
          "Bodega de stock",
          stack,
          `Pila de ${sku_label(stack.sku_id)}`,
          `${stack.boxes} cajas`,
        ),
      );
    }
  });
  sim.storage.segments.forEach((segment) => {
    if (segment.boxes.length > 0) {
      items.push(
        item(
          "Activo",
          segment.shelf,
          `Estante del piso ${segment.floor + 1}: ${sku_label(segment.sku_id)}`,
          `${segment.boxes.length} cajas`,
        ),
      );
    }
  });
  sim.outbound.bins.forEach((bin) => {
    if (bin.parcels.length > 0) {
      items.push(
        item(
          "Despacho por destino",
          bin,
          `Pila de ${bin.destination.text}`,
          `${bin.parcels.length} pedidos`,
        ),
      );
    }
  });
  items.push(
    item(
      "Elevador",
      sim.storage.elevator,
      "Elevador de cubetas",
      sim.storage.elevator.machine.label,
    ),
  );
  return items;
}

// Filters by a text (ignoring accents and capitals); every word must appear.
// Returns the first `limit` and how many there were.
export function filter_entities(items, query, limit = MAX_LIST_ITEMS) {
  const words = normalize_search_text(query).split(/\s+/).filter(Boolean);
  const matches = words.length === 0
    ? items
    : items.filter((entry) =>
      words.every((word) => entry.search_text.includes(word))
    );
  return { shown: matches.slice(0, limit), total: matches.length };
}
