import { LRLookAheadGenerator } from './lr-lookahead-generator';
import { IGrammar } from './abstract-generator';

export abstract class SLRGenerator<GrammarType extends IGrammar> extends LRLookAheadGenerator<GrammarType> {
  lookAheads(state, item) {
    return this.nonTerminals[item.production.symbol].follows;
  }

  go_(symbol: string, handle: string[]): number {
    return -1;
  }
}
