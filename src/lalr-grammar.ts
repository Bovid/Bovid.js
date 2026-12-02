import { LookaheadGenerator } from './lookahead-generator';
import { NonTerminal } from './non-terminal';
import {IGrammar} from './abstract-parser-generator';

export class LALRGrammar<GrammarType extends IGrammar> extends LookaheadGenerator<GrammarType> {
  originalGrammar: GrammarType;
  nonTerminals_: any;
  constructor(originalGrammar: GrammarType) {
    super((originalGrammar as unknown as { grammar: GrammarType }).grammar, originalGrammar.options);
    this.nonTerminals_ = [];
    this.originalGrammar = originalGrammar;
    this.nonTerminals = {};
    this.productions = [];
  }

  go_(r: string, B: string[]) {
    r = r.split(':')[0]; // grab state #
    B = B.map((b) => {
      return b.slice(b.indexOf(':') + 1);
    });

    return this.originalGrammar.go ? this.originalGrammar.go(r, B) : -1;
  }
}
