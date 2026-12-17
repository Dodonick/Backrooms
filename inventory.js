// Unique finds retain their place in the archive after use. Definitions
// contain behaviour, save files only reference stable, allow-listed keys.
export class Inventory {
  constructor(catalog) {
    this.catalog = catalog;
    this.found = new Set();
    this.spent = new Set();
  }
  collect(id) {
    if (!Object.hasOwn(this.catalog, id) || this.found.has(id)) return false;
    this.found.add(id);
    return true;
  }
  has(id) {
    return this.found.has(id) && !this.spent.has(id);
  }
  apply(id, run) {
    const item = this.catalog[id];
    if (!this.has(id) || !item.use?.(run)) return false;
    if (item.consumable) this.spent.add(id);
    return true;
  }
  save() {
    return { found: [...this.found], spent: [...this.spent] };
  }
  restore(data) {
    this.found.clear();
    this.spent.clear();
    for (const id of data?.found ?? []) this.collect(id);
    for (const id of data?.spent ?? [])
      if (this.has(id) && this.catalog[id].consumable) this.spent.add(id);
  }
  static valid(data, catalog) {
    const list = (a) =>
      Array.isArray(a) &&
      a.length <= Object.keys(catalog).length &&
      new Set(a).size === a.length &&
      a.every((id) => typeof id === 'string' && Object.hasOwn(catalog, id));
    return (
      list(data?.found) &&
      list(data.spent) &&
      data.spent.every((id) => data.found.includes(id) && catalog[id].consumable)
    );
  }
}
