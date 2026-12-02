import bnf from './bnf-parser/grammar.json';
import ebnf from './ebnf-parser/grammar.json';
import lex from './lex-parser/grammar.json';
import bnfLexer from '../tests/lex/fixtures/bnf.lex.json';
import lexLexer from '../tests/lex/fixtures/lex_grammar.lex.json';
import basic from '../web/jison/examples/basic2_lex.json';
import classy from '../web/jison/examples/classy.json';
import classyAst from '../web/jison/examples/classy_ast.json';
import { JsonGrammar, JsonLexerGrammar } from './json-grammar';

const grammars: JsonGrammar[] = [bnf, ebnf, lex, basic, classy, classyAst, {
  bnf: { expression: [['- expression', '$$ = -$2;', { prec: 'UMINUS' }]] },
}];
const lexers: JsonLexerGrammar[] = [bnfLexer, lexLexer];

// @ts-expect-error lexer actions must be strings
const invalidLexer: JsonLexerGrammar = { rules: [[42]] };
// @ts-expect-error precedence must be a string
const invalidGrammar: JsonGrammar = { bnf: { expression: [['x', '$$ = $1;', { prec: 42 }]] } };

export { grammars, lexers, invalidLexer, invalidGrammar };