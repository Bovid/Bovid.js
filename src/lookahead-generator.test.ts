import { LookaheadGenerator } from './lookahead-generator';
import { IGrammar } from './abstract-parser-generator';
import ebnfGrammar from './ebnf-parser/grammar.json';

class TestGenerator extends LookaheadGenerator<IGrammar> {}

describe('grammar initialization and lookahead sets', () => {
  const grammar = {
    options: { debug: true },
    bnf: {
      S: ['A B', 'a'],
      A: ['', 'a'],
      B: ['', 'b']
    }
  };

  it('initializes the grammar, symbols, productions and parser dictionary', () => {
    const generator = new TestGenerator(grammar, { debug: false });
    expect(generator.grammar).toBe(grammar);
    expect(generator.DEBUG).toBe(false);
    expect(generator.symbols_[generator.EOF]).toBe(1);
    expect(generator.symbols_.error).toBe(2);
    expect(generator.productions_[1]).toEqual([generator.symbols_.S, 2]);
    expect(generator.parser.symbols_).toEqual(generator.symbols_);
    expect(generator.terminals).toEqual(expect.arrayContaining(['$end', 'a', 'b', 'error']));
    expect(generator.terminals_[generator.symbols_.a]).toBe('a');
  });

  it('computes unique FIRST and FOLLOW sets through nullable symbols', () => {
    const generator = new TestGenerator(grammar, {});
    generator.computeLookAheads();
    expect(generator.nullable('S')).toBe(true);
    expect(generator.nullable(['A', 'B'])).toBe(true);
    expect(generator.nullable(['A', 'a'])).toBe(false);
    expect(generator.first(['A', 'B', 'c'])).toEqual(['a', 'b', 'c']);
    expect(generator.first('S')).toEqual(['a', 'b']);
    expect(generator.nonTerminals.A.follows).toEqual(['b', '$end']);
    expect(generator.nonTerminals.B.follows).toEqual(['$end']);
    expect(generator.nonTerminals.S.follows).toEqual(['$end']);
    expect(generator.productions[3].handle).toEqual([]);
  });

  it('builds semantic actions and retains error recovery and precedence', () => {
    const generator = new TestGenerator({
      bnf: { S: [['a[left] error b', 'return $left;'], 'a plus b times c'] },
      operators: [['left', 'plus'], ['left', 'times']]
    }, {});
    expect(generator.hasErrorRecovery).toBe(true);
    expect(generator.productions[2].precedence).toBe(2);
    expect(generator.symbols_['a[left]']).toBeUndefined();
    expect(generator.parser.performAction({
      yyval: {}, yytext: '', yyleng: 0, yylineno: 0, yy: {}, action: 1,
      vstack: ['value', null, null], lstack: []
    })).toBe('value');
  });

  it('rejects invalid start symbols and empty grammars', () => {
    expect(() => new TestGenerator({ bnf: {}, start: 'S' }, {})).toThrow('at least one rule');
    expect(() => new TestGenerator({ bnf: { S: 'a' }, start: 'missing' }, {})).toThrow('startSymbol');
  });

  it('initializes productions from the bundled EBNF JSON grammar', () => {
    const generator = new TestGenerator(ebnfGrammar, {});
    generator.computeLookAheads();
    expect(generator.startSymbol).toBe('production');
    expect(generator.nonTerminals.expression.productions.map(production => production.handle))
      .toEqual([['symbol'], ['(', 'handle_list', ')']]);
    expect(generator.nonTerminals.suffix.productions[0].handle).toEqual([]);
    expect(generator.nonTerminals.suffix.nullable).toBe(true);
    expect(generator.first('expression')).toEqual(expect.arrayContaining(['symbol', '(']));
    expect(generator.lexer).toBeDefined();
  });

  it('accepts a production with a pre-tokenized right-hand side', () => {
    const generator = new TestGenerator({ bnf: { S: [[['a', 'b'], 'return $1;']] } }, {});
    expect(generator.productions[1].handle).toEqual(['a', 'b']);
  });

  it('rejects malformed serialized production arrays', () => {
    expect(() => new TestGenerator({ bnf: { S: [[]] } }, {})).toThrow('Invalid production for S');
    expect(() => new TestGenerator({ bnf: { S: [['a', { prec: 'x' }, { prec: 'y' }]] } }, {}))
      .toThrow('Invalid production for S');
  });
});