import { AbstractParserGenerator, IGrammar } from '../abstract-generator';
import { Lexer, LexerRules } from '../lexer';
import grammar from './grammar.json';

export interface IEbnfParserGrammar extends IGrammar {
  operator?: string[];
  operators?: string[][];
  parseParam?: string;
  parseParams?: string[];
  include?: string;

  lex: {
    rules: LexerRules;
    macros: {
      id: string;
    }
  };
  bnf: {
    production: string[][];
    handle_list: string[][];
    handle: string[][];
    expression_suffix: string[][];
    expression: string[][];
    suffix: string[]
  }
}

export class EbnfGenerator extends AbstractParserGenerator<string, IEbnfParserGrammar> {
  grammar = grammar;
}
