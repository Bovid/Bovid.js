import { Parser } from '../parser';
import { BnfGenerator } from './bnf-generator';

export class BnfParser extends Parser<any> {
  constructor(options: any = {}) {
    const generated = new BnfGenerator(options).parser;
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

export const bnfParser = new BnfParser();
