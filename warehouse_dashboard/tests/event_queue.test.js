// Tests of js/event_queue.js: the binary heap of discrete events.
//
// Where the expected values come from: the order of 10,000 events is the one
// a plain stable sort gives (by time and, at the same time, by insertion
// order), computed apart from the heap. The times come from a small generator
// of the test itself, not from js/rng.js (docs/03-arquitectura.md, 30.7).

import { EventQueue } from "../js/event_queue.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

// A linear congruential generator (Numerical Recipes constants): enough to
// make a long list of integer times with many ties.
function make_times(count, distinct_values, seed) {
  let state = seed >>> 0;
  return Array.from({ length: count }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % distinct_values;
  });
}

function drain(queue, until = Infinity) {
  const served = [];
  let event;
  while ((event = queue.pop_due(until))) served.push(event);
  return served;
}

test("10.000 eventos salen por tiempo y, a igual tiempo, por orden de inserción", () => {
  // 400 distinct times for 10,000 events: about 25 events share each time.
  const times = make_times(10000, 400, 20261207);
  const queue = new EventQueue();
  const ids = times.map((time, index) =>
    queue.schedule(time, "evento", { index })
  );

  // Array.prototype.sort is stable, so sorting by time alone keeps the
  // insertion order among equal times.
  const expected = times
    .map((time, index) => ({ time, index }))
    .sort((first, second) => first.time - second.time)
    .map((item) => item.index);

  const served = drain(queue);
  assert_equal(served.length, 10000);
  assert_deep_equal(served.map((event) => event.payload.index), expected);
  assert_deep_equal(
    served.map((event) => event.id),
    expected.map((index) => ids[index]),
  );
});

test("pop_due solo entrega lo que toca a más tardar en el tiempo dado", () => {
  const queue = new EventQueue();
  queue.schedule(10, "a");
  queue.schedule(20, "b");
  assert_equal(queue.pop_due(9.999), null);
  assert_equal(queue.pop_due(10).type, "a");
  assert_equal(queue.pop_due(19.999), null);
  assert_equal(queue.pop_due(20).type, "b");
  assert_equal(queue.pop_due(Infinity), null);
});

test("peek_time da el tiempo del próximo evento o Infinity", () => {
  const queue = new EventQueue();
  assert_equal(queue.peek_time(), Infinity);
  queue.schedule(30, "late");
  queue.schedule(5, "early");
  assert_equal(queue.peek_time(), 5);
  queue.pop_due(5);
  assert_equal(queue.peek_time(), 30);
});

test("un evento cancelado no sale, no cuenta en size y deja pasar al siguiente", () => {
  const queue = new EventQueue();
  const first = queue.schedule(1, "first");
  const second = queue.schedule(2, "second");
  queue.schedule(3, "third");
  assert_equal(queue.size, 3);
  queue.cancel(first);
  assert_equal(queue.size, 2);
  assert_equal(queue.peek_time(), 2);
  queue.cancel(second);
  assert_equal(queue.size, 1);
  assert_deep_equal(drain(queue).map((event) => event.type), ["third"]);
  assert_equal(queue.size, 0);
});

test("cancelar un evento que ya salió o que no existe no cambia nada", () => {
  const queue = new EventQueue();
  const served = queue.schedule(1, "served");
  queue.schedule(2, "waiting");
  assert_equal(queue.pop_due(1).type, "served");
  queue.cancel(served);
  queue.cancel(9999);
  assert_equal(queue.size, 1);
  assert_deep_equal(drain(queue).map((event) => event.type), ["waiting"]);
});

test("los identificadores son consecutivos y clear() vacía la cola", () => {
  const queue = new EventQueue();
  assert_deep_equal(
    [queue.schedule(5, "a"), queue.schedule(4, "b"), queue.schedule(3, "c")],
    [1, 2, 3],
  );
  queue.clear();
  assert_equal(queue.size, 0);
  assert_equal(queue.pop_due(Infinity), null);
});

test("los eventos agendados mientras se atiende la cola se ordenan igual", () => {
  const queue = new EventQueue();
  queue.schedule(10, "a");
  queue.schedule(30, "c");
  assert_equal(queue.pop_due(10).type, "a");
  queue.schedule(20, "b");
  queue.schedule(30, "d");
  assert_deep_equal(drain(queue).map((event) => event.type), ["b", "c", "d"]);
});
