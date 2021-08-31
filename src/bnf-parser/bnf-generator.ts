import { AbstractParserGenerator, IGrammar } from '../abstract-generator';
import { LexerRules } from '../lexer';
import grammar from './grammar.json';

export interface IBnfGrammar extends IGrammar {
  lex: {
    rules: LexerRules;
    macros: { id: string; };
    startConditions: {
      [name: string]: number;
    };
  };
  start: string;
  moduleInclude: string;
  bnf: {
    [name: string]: string[][] | string[] | any;
  };
  parseParam?: string[];
  include?: string[];
  operators?: string[][];
}

export class BnfGenerator extends AbstractParserGenerator<string, IBnfGrammar> {
  grammar: IBnfGrammar = grammar;
  addDeclaration(decl: IBnfGrammar): void {
    const { grammar } = this;
    if (decl.start) {
      grammar.start = decl.start;
    } else if (decl.lex) {
      grammar.lex = parseLex(decl.lex);
    } else if (decl.operator) {
      if (!grammar.operators) {
        grammar.operators = [];
      }
      grammar.operators.push(decl.operator);
    } else if (decl.parseParam) {
      if (!grammar.parseParams) {
        grammar.parseParams = [];
      }
      grammar.parseParams = grammar.parseParams.concat(decl.parseParam);
    } else if (decl.include) {
      if (!grammar.moduleInclude) {
        grammar.moduleInclude = '';
      }
      grammar.moduleInclude += decl.include;
    } else if (decl.options) {
      if (!grammar.options) {
        grammar.options = {};
      }
      for (let i = 0; i < decl.options.length; i++) {
        grammar.options[decl.options[i]] = true;
      }
    }
  }
}
