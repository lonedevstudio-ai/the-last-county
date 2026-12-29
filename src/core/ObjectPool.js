/** Simple object pool to avoid per-frame allocations in hot paths. */
export class ObjectPool {
  constructor(factory, reset, initial = 8) {
    this.factory = factory;
    this.reset = reset;
    this.free = [];
    this.used = new Set();
    for (let i = 0; i < initial; i++) this.free.push(factory());
  }

  acquire() {
    const item = this.free.pop() || this.factory();
    this.used.add(item);
    return item;
  }

  release(item) {
    if (!this.used.has(item)) return;
    this.used.delete(item);
    if (this.reset) this.reset(item);
    this.free.push(item);
  }

  releaseAll() {
    for (const item of this.used) {
      if (this.reset) this.reset(item);
      this.free.push(item);
    }
    this.used.clear();
  }
}
