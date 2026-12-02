import { Lexer } from './lexer';

describe('Lexer', () => {
  it('runs generated actions with shared state and the lexer', () => {
    const action = Function('yy', 'yy_', "switch (arguments[2]) { case 0: yy.seen = yy_.yytext; return 'A'; }");
    const lexer = new Lexer(action as any, { rules: [/^a/] as any, macros: {} });
    const yy = {} as any;
    lexer.setInput('a', yy);
    expect(lexer.lex()).toBe('A');
    expect(yy.seen).toBe('a');
  });

  it('tracks locations and resets them for new input', () => {
    const lexer = new Lexer(() => 'TOKEN', { rules: [/^[\s\S]/] as any, macros: {}, ranges: true });
    lexer.setInput('a\nb', {});
    lexer.lex();
    expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 1, range: [0, 1] });
    lexer.lex();
    lexer.lex();
    expect(lexer.yylloc).toEqual({ firstLine: 2, lastLine: 2, firstColumn: 0, lastColumn: 1, range: [2, 3] });
    lexer.setInput('z', {});
    lexer.lex();
    expect(lexer.yylloc.firstLine).toBe(1);
    expect(lexer.yylloc.range).toEqual([0, 1]);
  });

  it('returns numeric token identifiers from actions', () => {
    const lexer = new Lexer(() => 3, { rules: [/^a/] as any, macros: {} });
    lexer.setInput('a', {});
    expect(lexer.lex()).toBe(3);
  });
  describe('lex()', () => {
    it('returns from calling .next() if it is defined', () => {
      class TestLexer extends Lexer {
        next(): string {
          return 'called next';
        }
      }

      expect(new TestLexer(() => undefined, { rules: [], macros: {} }).lex()).toBe('called next');
    });

    it('uses compiled rules and skips actions without tokens', () => {
      const rules = [/^\s+/, /^[a-z]+/];
      const lexer = new Lexer(i => i === 1 ? 'WORD' : undefined, {
        rules: rules as any, macros: {},
      });
      lexer.setInput('  hello world', {});

      expect(lexer.lex()).toBe('WORD');
      expect(lexer.yytext).toBe('hello');
      expect(lexer.lex()).toBe('WORD');
      expect(lexer.yytext).toBe('world');
      expect(lexer.lex()).toBe('');
    });

    it('rejects zero-length matches', () => {
      const lexer = new Lexer(() => undefined, { rules: [/^a*/] as any, macros: {} });
      lexer.setInput('!', {});
      expect(() => lexer.lex()).toThrow('rule matched an empty string');
    });

    it('reports unmatched input rather than matching later text', () => {
      const lexer = new Lexer(() => 'A', { rules: [/a/] as any, macros: {} });
      lexer.setInput('!a', {});
      expect(() => lexer.lex()).toThrow('Unrecognized text');
    });

    it('handles many skipped matches without recursion', () => {
      const lexer = new Lexer(() => undefined, { rules: [/^ /] as any, macros: {} });
      lexer.setInput(' '.repeat(20000), {});
      expect(lexer.lex()).toBe('');
    });
  });
});