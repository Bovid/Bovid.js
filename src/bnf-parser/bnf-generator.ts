import { IGrammar } from '../abstract-parser-generator';
import { JsonLexerGrammar } from '../json-grammar';
import { LexGenerator } from '../lex-parser/lex-generator';
import { LR1Generator } from '../lr1-generator';
import grammar from './grammar.json';

export type IBnfGrammar = IGrammar;

interface IBnfDeclaration {
  start?: string;
  lex?: string | JsonLexerGrammar;
  operator?: string[];
  parseParam?: string[];
  include?: string;
  options?: string[];
}

export class BnfGenerator extends LR1Generator<IBnfGrammar> {
  constructor(options: any = {}) {
    const runtimeGrammar = JSON.parse(JSON.stringify(grammar)) as IBnfGrammar;
    if (runtimeGrammar.lex) {
      runtimeGrammar.lex.actionInclude = 'var ebnf = !!(yy.options && yy.options.ebnf);';
      const whitespace = runtimeGrammar.lex.rules.find(rule => rule[0] === 's+' && rule[1] === '/* skip whitespace */');
      if (whitespace) whitespace[0] = '\\s+';
      const lexBlock = runtimeGrammar.lex.rules.find(rule => rule[1] === "return 'LEX_BLOCK';");
      if (lexBlock && lexBlock[0] === '%lex[wW]*?[/]lex\\b') lexBlock[0] = '%lex[\\s\\S]*?[/]lex\\b';
    }
    runtimeGrammar.actionInclude = 'var transform = yy.transform; var ebnf = !!(yy.options && yy.options.ebnf);';
    super(runtimeGrammar, options);

    const { transform } = require('../ebnf-parser/ebnf-transform') as { transform: (grammar: any) => any };
    this.parser.yy = {
      transform,
      addDeclaration: (target: IBnfGrammar, declaration: IBnfDeclaration) =>
        this.addDeclaration(target, declaration),
    };
  }

  addDeclaration(target: IBnfGrammar, decl: IBnfDeclaration): void {
    if (decl.start) {
      target.start = decl.start;
    } else if (decl.lex) {
      target.lex = typeof decl.lex === 'string'
        ? new LexGenerator().parser.parse(decl.lex.replace(/^%lex\b/, '').replace(/\/lex\s*$/, '')) as unknown as JsonLexerGrammar
        : decl.lex;
    } else if (decl.operator) {
      target.operators = [...(target.operators || []), decl.operator];
    } else if (decl.parseParam) {
      target.parseParams = [...(target.parseParams || []), ...decl.parseParam];
    } else if (decl.include) {
      target.moduleInclude = (target.moduleInclude || '') + decl.include;
    } else if (decl.options) {
      target.options = { ...(target.options || {}) };
      for (let i = 0; i < decl.options.length; i++) {
        target.options[decl.options[i]] = true;
      }
    }
  }
}
