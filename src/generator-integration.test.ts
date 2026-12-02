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

  it('uses nested lexer flex settings when parsing', () => {
    const parser = generate({
      lex: {
        options: { flex: true },
        rules: [['a', "return 'SHORT';"], ['ab', "return 'LONG';"]],
      },
      bnf: { start: [['LONG', "return 'long';"]] },
    }, { type: 'slr' });

    expect(parser.parse('ab')).toBe('long');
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

  it.each(['lr0', 'slr', 'lalr', 'lr', 'll'])('forwards parse parameters to %s semantic actions', type => {
    const parser = generate({
      parseParams: ['factor'],
      lex: { rules: [['[0-9]+', "return 'NUMBER';"]] },
      bnf: { start: [['NUMBER', 'return factor + Number($1);']] },
    }, { type });

    expect((parser.parse as (...args: any[]) => unknown)('5', {}, 7)).toBe(12);
  });

  it('allows long valid sequences of nullable LL productions', () => {
    const nullableTerms = Array(150).fill('OPTIONAL').join(' ');
    const parser = generate({
      lex: { rules: [['x', "return 'X';"]] },
      bnf: {
        start: [[`${nullableTerms} X`, "return 'parsed';"]],
        OPTIONAL: [''],
      },
    }, { type: 'll' });

    expect(parser.parse('x')).toBe('parsed');
  });

  it('detects an LL expansion cycle that consumes no input', () => {
    const parser = generate({
      lex: { rules: [['x', "return 'X';"]] },
      bnf: { start: ['A'], A: ['A', 'X'] },
    }, { type: 'll' }) as any;

    parser.parseTable = { start: { X: [0] }, A: { X: [1] } };
    expect(() => parser.parse('x')).toThrow(/no input progress/);
  });

  const ambiguousArithmetic = {
    lex: { rules: [['\\s+', ''], ['[0-9]+', "return 'NUMBER';"], ['-', "return '-';"]] },
    bnf: {
      start: [['expression', 'return $1;']],
      expression: [
        ['expression - expression', '$$ = $1 - $3;'],
        ['NUMBER', '$$ = Number($1);'],
      ],
    },
  };

  it.each(['lr0', 'slr', 'lalr', 'lr'])('retains unresolved shift/reduce conflicts for %s', type => {
    const parser = generate(ambiguousArithmetic, { type, noDefaultResolve: true });

    expect(() => parser.parse('10-3-2')).toThrow(/multiple actions/);
  });

  it.each(['lr0', 'slr', 'lalr', 'lr'])('retains unresolved reduce/reduce conflicts for %s', type => {
    const parser = generate({
      lex: { rules: [['x', "return 'X';"]] },
      bnf: {
        start: [['left', 'return $1;'], ['right', 'return $1;']],
        left: [['X', "return 'left';"]],
        right: [['X', "return 'right';"]],
      },
    }, { type, noDefaultResolve: true });

    expect(() => parser.parse('x')).toThrow(/multiple actions/);
  });

  it.each(['slr', 'lalr', 'lr'])('honors explicit precedence for %s despite noDefaultResolve', type => {
    const parser = generate({
      operators: [['left', '-']],
      lex: ambiguousArithmetic.lex,
      bnf: ambiguousArithmetic.bnf,
    }, { type, noDefaultResolve: true });

    expect(parser.parse('10-3-2')).toBe(5);
  });

  it('honors explicit precedence for lr0 with default conflict resolution', () => {
    const parser = generate({
      operators: [['left', '-']],
      lex: ambiguousArithmetic.lex,
      bnf: ambiguousArithmetic.bnf,
    }, { type: 'lr0' });

    expect(parser.parse('10-3-2')).toBe(5);
  });

  it.each(['slr', 'lalr', 'lr'])('rejects repeated nonassociative operators for %s', type => {
    const parser = generate({
      operators: [['nonassoc', '-']],
      lex: ambiguousArithmetic.lex,
      bnf: ambiguousArithmetic.bnf,
    }, { type });

    expect(() => parser.parse('10-3-2')).toThrow();
  });

  it('returns the result shown by the README example', () => {
    const parser = generate({
      lex: { rules: [['\\s+', ''], ['[0-9]+', "return 'NUMBER';"], ['\\+', "return '+';"]] },
      bnf: {
        expression: [['expressions', 'return $1;']],
        expressions: [
          ['expressions + NUMBER', '$$ = $1 + Number($3);'],
          ['NUMBER', '$$ = Number($1);'],
        ],
      },
    }, { type: 'slr' });

    expect(parser.parse('12 + 30')).toBe(42);
  });

  it('does not reuse a parse-specific error handler on later calls', () => {
    const parser = generate({
      lex: { rules: [['a', "return 'A';"]] },
      bnf: { start: ['A A'] },
    }, { type: 'slr' });
    const parseError = jest.fn();

    expect(() => parser.parse('a', { parseError } as any)).toThrow();
    expect(parseError).toHaveBeenCalledTimes(1);
    expect(() => parser.parse('a')).toThrow();
    expect(parseError).toHaveBeenCalledTimes(1);
  });
});