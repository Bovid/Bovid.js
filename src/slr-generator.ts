import { LRGenerator } from './lr-generator';
import { IGrammar } from './abstract-parser-generator';

export class SLRGenerator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  constructor(grammar: GrammarType, options?: any) {
    super(grammar, options);
    this.computeLookAheads();
    this.buildTable();
  }
  lookAheads(state, item) {
    return this.nonTerminals[item.production.symbol].follows;
  }

}
