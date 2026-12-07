// Feature B: Suggested files. Array-based max-heap with a position index (id -> array slot)
// so a score can change without scanning.
//   build O(n) · insert O(log n) · extractMax O(log n) · update / remove O(log n) · peek O(1)
export class MaxHeap {
  constructor() { this.a = []; this.pos = new Map(); }
  get size() { return this.a.length; }

  static build(items) {
    const h = new MaxHeap();
    h.a = items.slice();
    h.a.forEach((x, i) => h.pos.set(x.id, i));
    for (let i = (h.a.length >> 1) - 1; i >= 0; i--) h._down(i);
    return h;
  }
  peek() { return this.a[0]; }
  insert(item) {
    this.a.push(item);
    this.pos.set(item.id, this.a.length - 1);
    this._up(this.a.length - 1);
  }
  extractMax() {
    if (!this.a.length) return undefined;
    const top = this.a[0];
    this._removeAt(0);
    return top;
  }
  update(id, score) {
    const i = this.pos.get(id);
    if (i === undefined) return;
    const old = this.a[i].score;
    this.a[i].score = score;
    score > old ? this._up(i) : this._down(i);
  }
  boost(id, delta) {                       // "touch": file was opened
    const i = this.pos.get(id);
    if (i !== undefined) this.update(id, this.a[i].score + delta);
  }
  remove(id) {                             // e.g. file moved to trash
    const i = this.pos.get(id);
    if (i === undefined) return false;
    this._removeAt(i);
    return true;
  }
  _removeAt(i) {
    const removed = this.a[i];
    const last = this.a.pop();
    this.pos.delete(removed.id);
    if (i < this.a.length) {
      this.a[i] = last;
      this.pos.set(last.id, i);
      this._up(i);
      this._down(this.pos.get(last.id));
    }
  }
  _swap(i, j) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    this.pos.set(this.a[i].id, i);
    this.pos.set(this.a[j].id, j);
  }
  _up(i) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.a[p].score >= this.a[i].score) break;
      this._swap(i, p);
      i = p;
    }
  }
  _down(i) {
    const n = this.a.length;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < n && this.a[l].score > this.a[m].score) m = l;
      if (r < n && this.a[r].score > this.a[m].score) m = r;
      if (m === i) break;
      this._swap(i, m);
      i = m;
    }
  }
}

// Algorithm 2: top-K without sorting every candidate -> O(n + K log n)
export function topK(items, K) {
  const heap = MaxHeap.build(items);
  const out = [];
  for (let i = 0; i < K && heap.size; i++) out.push(heap.extractMax());
  return out;
}
