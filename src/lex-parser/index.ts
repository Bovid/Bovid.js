import { Parser } from '../parser';
import { LexGenerator } from './lex-generator';

export class LexParser extends Parser<any> {
  constructor(options: any = {}) {
    const generated = new LexGenerator(options).parser;
    super(generated.performAction, generated.lexer, {
      table: generated.table,
      defaultActions: generated.defaultActions,
      productions_: generated.productions_,
      symbols_: generated.symbols_,
      terminals_: generated.terminals_,
    });
    this.yy = generated.yy;
  }
}

export const lexParser = new LexParser();
