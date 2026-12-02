import { LRGeneratorItem } from './lr-generator-item';
import { LRGeneratorCollection } from './lr-generator-collection';

export interface IHash {
  [id: string]: boolean;
}

export interface IHashArray {
  [id: string]: string[];
}

export class LRGeneratorItemSet<T extends LRGeneratorItem = LRGeneratorItem> {
  predecessors: { [symbol: string]: LRGeneratorItemSet<T> } = {};
  reductions: LRGeneratorItem[];
  goes: IHashArray;
  edges: { [symbol: string]: LRGeneratorCollection } = {};
  shifts: boolean;
  inadequate: boolean;
  hash_: IHash;
  _items: T[];

  constructor(items: T[] = []) {
    this._items = [];
    this.reductions = [];
    this.goes = {};
    this.shifts = false;
    this.inadequate = false;
    this.hash_ = {};
    items.forEach(item => this.push(item));
  }

  concat(_set: LRGeneratorItemSet<T> | T[]): this {
    const a = _set instanceof LRGeneratorItemSet ? _set._items : _set;
    a.forEach(item => this.push(item));
    return this;
  }

  addEdge(symbol: string, state: LRGeneratorCollection) {
    this.edges[symbol] = state;
  }

  getEdge(symbol: string): LRGeneratorCollection {
    return this.edges[symbol];
  }

  addPredecessor(symbol: string, state: LRGeneratorItemSet<T>) {
    this.predecessors[symbol] = state;
  }

  push(item: T) {
    if (this.contains(item)) return this._items.length;
    this.hash_[item.id] = true;
    return this._items.push(item);
  }

  forEach(callbackFn: (item: T, index: number) => void) {
    this._items.forEach(callbackFn);
  }

  contains(item: T) {
    return this.hash_[item.id];
  }

  valueOf() {
    return this._items
      .map((a: T) => a.id)
      .sort()
      .join('|');
  }

  isEmpty(): boolean {
    return this._items.length === 0;
  }
}
