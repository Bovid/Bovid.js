import { LRGeneratorItemSet } from './lr-generator-item-set';

export class State {
  constructor(
    public stateIndex: number,
    public itemSet: LRGeneratorItemSet) {
  }
}
