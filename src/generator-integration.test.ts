import { generate } from './index';

describe('parser generators', () => {
  const grammar = {
    lex: { rules: [['\\s+', ''], ['[0-9]+', "return 'NUMBER';"], ['\\+', "return '+';"]] },
    bnf: {
      start: [['expressions', 'return $1;']],
      expressions: [['expressions + NUMBER', '$$ = $1 + Number($3);'], ['NUMBER', '$$ = Number($1);']],
    },
  };

  it.each(['lr0', 'slr', 'lalr', 'lr'])('generates a %s parser with semantic actions', type => {
    const parser = generate(grammar, { type });
    expect(parser.parse('12 + 30')).toBe(42);
    expect(() => parser.parse('12 +')).toThrow();
  });

  it('uses lexer start conditions while parsing', () => {
    const parser = generate({
      lex: {
        startConditions: { STRING: 1 },
        rules: [
          ['"', "this.pushState('STRING');"],
          [['STRING'], '"', 'this.popState();'],
          [['STRING'], '[^\"]+', "return 'TEXT';"],
          ['\\s+', ''],
        ],
      },
      bnf: { start: [['TEXT', 'return $1;']] },
    }, { type: 'slr' });

    expect(parser.parse('"hello world"')).toBe('hello world');
  });

  it('parses LL grammars with nullable productions and semantic actions', () => {
    const parser = generate({
      lex: { rules: [['a', "return 'A';"], ['b', "return 'B';"]] },
      bnf: {
        start: [['optional B', 'return $1 + $2;']],
        optional: [['A', '$$ = $1;'], ['', "$$ = '';" ]],
      },
    }, { type: 'll' });

    expect(parser.parse('ab')).toBe('ab');
    expect(parser.parse('b')).toBe('b');
    expect(() => parser.parse('a')).toThrow();
  });

  it('rejects conflicting LL(1) alternatives', () => {
    const parser = generate({
      lex: { rules: [['a', "return 'A';"]] },
      bnf: { start: ['A', 'A A'] },
    }, { type: 'll' });

    expect(() => parser.parse('a')).toThrow(/LL conflict/);
  });
});