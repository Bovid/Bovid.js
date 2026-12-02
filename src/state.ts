import { LRGeneratorItemSet } from './lr-generator-item-set';
import { GeneratorAction } from './generator-action';

export class State {
  [symbol: number]: GeneratorAction | GeneratorAction[] | undefined;
  constructor(
    public stateIndex: number,
    public itemSet: LRGeneratorItemSet) {
  }
}
