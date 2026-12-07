// Foundation: file_id -> metadata. h(k) = hash(k) mod M, collisions chained, resized when n/M > 0.75.
// get / set / delete: O(1) average, O(n) worst case.
function hash(key) {
  let h = 5381;
  const s = String(key);
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

export class HashIndex {
  constructor(buckets = 64) {
    this.M = buckets;
    this.n = 0;
    this.table = Array.from({ length: this.M }, () => []);
  }
  _chain(key) { return this.table[hash(key) % this.M]; }
  get(key) {
    for (const e of this._chain(key)) if (e[0] === key) return e[1];
    return undefined;
  }
  has(key) { return this.get(key) !== undefined; }
  set(key, value) {
    const chain = this._chain(key);
    for (const e of chain) if (e[0] === key) { e[1] = value; return this; }
    chain.push([key, value]);
    this.n++;
    if (this.n / this.M > 0.75) this._resize();
    return this;
  }
  delete(key) {
    const chain = this._chain(key);
    const i = chain.findIndex((e) => e[0] === key);
    if (i < 0) return false;
    chain.splice(i, 1);
    this.n--;
    return true;
  }
  _resize() {
    const old = this.table;
    this.M *= 2;
    this.table = Array.from({ length: this.M }, () => []);
    for (const chain of old) for (const [k, v] of chain) this.table[hash(k) % this.M].push([k, v]);
  }
  values() { return this.table.flatMap((c) => c.map((e) => e[1])); }
  get size() { return this.n; }
}
