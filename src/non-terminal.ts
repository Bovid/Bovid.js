import { Production } from './production';

export class NonTerminal {
  symbol: string;
  productions: Production[];
  first: string[];
  follows: string[];
  nullable: boolean;

  constructor(symbol: string, productions: Production[] = []) {
    this.symbol = symbol;
    this.productions = productions;
    this.first = [];
    this.follows = [];
    this.nullable = false;
  }

  toString(){
    var str = `${this.symbol}\n`;
    str += (this.nullable ? 'nullable' : 'not nullable');
    str += `\nFirsts: ${this.first.join(', ')}`;
    str += `\nFollows: ${this.first.join(', ')}`;
    str += `\nProductions:\n ${this.productions.join('\n  ')}`;
    return str;
  }
}
