import { LookaheadGenerator } from './lookahead-generator';
import { Production } from './production';
import { IGrammar } from "./abstract-parser-generator";

export interface IParseTable {
  [symbol: string]: { [token: string]: number[] };
}

export abstract class LLGenerator<GrammarType extends IGrammar> extends LookaheadGenerator<GrammarType> {
  table: IParseTable;

  constructor(g: GrammarType, opt: any = {}) {
    super(g, opt);
    this.computeLookAheads();
    this.table = this.parseTable(this.productions);
  }

  go_(symbol: string, handle: string): number {
    return -1;
  }

  parseTable(productions: Production[]): IParseTable {
    const table: IParseTable = {};
    productions.forEach((production, i) => {
      const symbol = production.symbol;
      const row = table[symbol] || {};
      let tokens = production.first.slice();
      if (this.nullable(production.handle)) {
        tokens = tokens.concat(this.nonTerminals[symbol].follows);
      }
      tokens.forEach((token) => {
        if (row[token]) {
          row[token].push(i);
          this.conflicts++;
        } else {
          row[token] = [i];
        }
      });
      table[production.symbol] = row;
    });
    return table;
  }
}
