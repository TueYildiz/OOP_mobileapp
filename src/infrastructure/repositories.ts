import { Repository } from '../application/ports';

export class InMemoryRepository<T extends { readonly id: string }> implements Repository<T, string> {
  private readonly values = new Map<string, T>();
  findById(id: string): T | undefined {
    const value = this.values.get(id);
    return value === undefined ? undefined : structuredClone(value);
  }
  findAll(): readonly T[] { return [...this.values.values()].map(value => structuredClone(value)); }
  save(entity: T): void { this.values.set(entity.id, structuredClone(entity)); }
  delete(id: string): void { this.values.delete(id); }
}
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export class BrowserRepository<T extends { readonly id: string }> implements Repository<T, string> {
  constructor(
    private readonly storage: StoragePort,
    private readonly key: string,
    private readonly decode: (value: unknown) => T,
  ) {}
  findAll(): readonly T[] {
    const raw = this.storage.getItem(this.key);
    if (raw === null) return [];
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values)) throw new Error('Stored collection is invalid');
    return values.map(value => this.decode(value));
  }
  findById(id: string): T | undefined { return this.findAll().find(value => value.id === id); }
  save(entity: T): void {
    const values = this.findAll().filter(value => value.id !== entity.id);
    this.storage.setItem(this.key, JSON.stringify([...values, entity]));
  }
  delete(id: string): void {
    this.storage.setItem(this.key, JSON.stringify(this.findAll().filter(value => value.id !== id)));
  }
}
