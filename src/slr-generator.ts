import { LRGenerator } from './lr-generator';
import { IGrammar } from './abstract-parser-generator';

export class SLRGenerator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  constructor(grammar: GrammarType, options?: any) {
    super(grammar, options);
    this.computeLookAheads();
    this.buildTable();
  }
  lookAheads(state: import('./lr-generator-item-set').LRGeneratorItemSet, item: import('./lr-generator-item').LRGeneratorItem): string[] {
    return this.nonTerminals[item.production.symbol].follows;
  }

}
