import { LRGenerator } from './lr-generator';
import { IGrammar } from './abstract-generator';
import { LR0GeneratorItem } from './lr0-generator-item';

export abstract class LR0Generator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  Item: typeof LR0GeneratorItem
  constructor(g, opt) {
    super();
    this.buildTable();
  }

  go_(symbol: string, handle: string): number {
    return -1;
  }
}
