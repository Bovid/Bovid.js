import { LRGenerator } from './lr-generator';
import { IGrammar } from './abstract-parser-generator';
import { LR0GeneratorItem } from './lr0-generator-item';

export class LR0Generator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  Item: typeof LR0GeneratorItem = LR0GeneratorItem;
  constructor(g: GrammarType, opt?: any) {
    super(g, opt);
    this.buildTable();
  }

  go_(symbol: string, handle: string): number {
    return -1;
  }
}
