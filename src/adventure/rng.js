export function hashSeed(value) {
  let hash = 2166136261;
  const text = String(value);
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export class Rng {
  constructor(seed) {
    this.seed = hashSeed(seed);
    this.state = [this.seed, this.seed ^ 0x9e3779b9, this.seed ^ 0x243f6a88, this.seed ^ 0xb7e15162];
    this.counters = {};
    for (let index = 0; index < 12; index++) this.next();
  }

  static restore(data) {
    const rng = Object.create(Rng.prototype);
    rng.seed = Number(data?.seed) >>> 0;
    rng.state = Array.isArray(data?.state) && data.state.length === 4
      ? data.state.map((value) => Number(value) >>> 0)
      : [rng.seed, rng.seed ^ 0x9e3779b9, rng.seed ^ 0x243f6a88, rng.seed ^ 0xb7e15162];
    rng.counters = data?.counters && typeof data.counters === 'object' ? { ...data.counters } : {};
    return rng;
  }

  next(stream = 'main') {
    this.counters[stream] = (this.counters[stream] || 0) + 1;
    let [a, b, c, d] = this.state;
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    const result = (t + d) | 0;
    c = (c + result) | 0;
    this.state = [a, b, c, d];
    return (result >>> 0) / 4294967296;
  }

  int(min, max, stream = 'main') {
    return Math.floor(this.next(stream) * (max - min + 1)) + min;
  }

  pick(items, stream = 'main') {
    return items[this.int(0, items.length - 1, stream)];
  }

  weighted(entries, stream = 'main') {
    const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = this.next(stream) * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll < 0) return entry.value;
    }
    return entries.at(-1)?.value ?? null;
  }

  shuffle(items, stream = 'main') {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const swap = this.int(0, index, stream);
      [result[index], result[swap]] = [result[swap], result[index]];
    }
    return result;
  }

  toJSON() {
    return { algorithm: 'sfc32-v1', seed: this.seed, state: [...this.state], counters: { ...this.counters } };
  }
}

export function createRunSeed() {
  const values = new Uint32Array(2);
  crypto.getRandomValues(values);
  return `${values[0].toString(36)}-${values[1].toString(36)}`;
}
