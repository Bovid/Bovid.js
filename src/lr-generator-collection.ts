import { LRGeneratorItemSet } from './lr-generator-item-set';

export class LRGeneratorCollection {
  itemSetStates: LRGeneratorItemSet[];

  constructor(itemSetStates: LRGeneratorItemSet[]) {
    this.itemSetStates = [];
    itemSetStates.forEach(itemSet => this.addItemSet(itemSet));
  }

  get length(): number {
    return this.itemSetStates.length;
  }

  get(index: number): LRGeneratorItemSet {
    return this.itemSetStates[index];
  }

  addItemSet(itemSet: LRGeneratorItemSet): void {
    if (this.hasItemSet(itemSet)) return;
    this.itemSetStates.push(itemSet);
  }

  hasItemSet(itemSet: LRGeneratorItemSet): boolean {
    return this.indexOf(itemSet) !== -1;
  }

  indexOf(itemSet: LRGeneratorItemSet): number {
    const value = itemSet.valueOf();
    return this.itemSetStates.findIndex(state => state.valueOf() === value);
  }

  forEach(fn: (state: LRGeneratorItemSet, index: number) => void): void {
    this.itemSetStates.forEach(fn);
  }
}
