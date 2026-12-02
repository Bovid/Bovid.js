
import { IGrammar } from '../abstract-parser-generator';
import { Lexer, LexerRules } from '../lexer';
import { LR1Generator } from '../lr1-generator';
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

export class EbnfGenerator extends LR1Generator<IEbnfParserGrammar> {
  constructor(options: any = {}) {
    const runtimeGrammar = JSON.parse(JSON.stringify(grammar)) as IEbnfParserGrammar;
    const whitespace = runtimeGrammar.lex.rules.find(rule => rule[0] === 's+' && rule[1] === '/* skip whitespace */');
    if (whitespace) whitespace[0] = '\\s+';
    super(runtimeGrammar, options);
  }
}
