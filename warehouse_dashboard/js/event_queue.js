// Queue of discrete events: truck arrivals, end of tasks, creation of orders,
// scheduled departures, end of disruptions. It is a binary heap ordered by
// time; at equal time the one added first comes out first, so that two runs
// with the same seed always settle ties in the same order.

export class EventQueue {
  constructor() {
    this.heap = [];
    this.next_id = 1;
    this.cancelled = new Set();
  }

  get size() {
    return this.heap.length - this.cancelled.size;
  }

  // Schedules an event for time `time` (simulated seconds). Returns its
  // identifier, which is used to cancel it.
  schedule(time, type, payload = null) {
    const event = { time, type, payload, id: this.next_id };
    this.next_id += 1;
    this.heap.push(event);
    this.sift_up(this.heap.length - 1);
    return event.id;
  }

  // Removes an event that has not been handled yet. It does nothing if it was
  // already handled or does not exist.
  cancel(event_id) {
    if (this.heap.some((event) => event.id === event_id)) {
      this.cancelled.add(event_id);
    }
  }

  // The time of the next event, or Infinity if there is none
  peek_time() {
    this.discard_cancelled();
    return this.heap.length === 0 ? Infinity : this.heap[0].time;
  }

  // Takes out and returns the next event if it is due at `time` at the latest;
  // otherwise returns null
  pop_due(time) {
    this.discard_cancelled();
    if (this.heap.length === 0 || this.heap[0].time > time) return null;
    return this.pop();
  }

  clear() {
    this.heap = [];
    this.cancelled.clear();
  }

  discard_cancelled() {
    while (this.heap.length > 0 && this.cancelled.has(this.heap[0].id)) {
      this.cancelled.delete(this.heap[0].id);
      this.pop();
    }
  }

  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.sift_down(0);
    }
    return top;
  }

  // Does `first` go before `second`? By time and, at equal time, by order of
  // arrival
  is_before(first, second) {
    return first.time < second.time ||
      (first.time === second.time && first.id < second.id);
  }

  sift_up(start) {
    let index = start;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.is_before(this.heap[index], this.heap[parent])) break;
      [this.heap[index], this.heap[parent]] = [
        this.heap[parent],
        this.heap[index],
      ];
      index = parent;
    }
  }

  sift_down(start) {
    let index = start;
    const length = this.heap.length;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (
        left < length && this.is_before(this.heap[left], this.heap[smallest])
      ) smallest = left;
      if (
        right < length && this.is_before(this.heap[right], this.heap[smallest])
      ) smallest = right;
      if (smallest === index) break;
      [this.heap[index], this.heap[smallest]] = [
        this.heap[smallest],
        this.heap[index],
      ];
      index = smallest;
    }
  }
}
