import { Parser } from '../parser';
import { EbnfGenerator } from './ebnf-generator';

export class EbnfParser extends Parser<string> {
  constructor(options: any = {}) {
    const generated = new EbnfGenerator(options).parser;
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

export const ebnfParser = new EbnfParser();
