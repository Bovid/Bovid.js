import { Lexer } from './lexer';
import { LexerGenerator } from './lexer-generator';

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

    it('combines consecutive matches with more and tracks the combined range', () => {
      const lexer = new LexerGenerator({
        ranges: true,
        rules: [['a', 'this.more();'], ['b', 'return yytext;']],
      }).lexer;
      lexer.setInput('ab', {});

      expect(lexer.lex()).toBe('ab');
      expect(lexer.yytext).toBe('ab');
      expect(lexer.yyleng).toBe(2);
      expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 2, range: [0, 2] });
    });

    it('supports less and re-lexes returned text with corrected locations', () => {
      const lexer = new LexerGenerator({
        ranges: true,
        rules: [['abc', 'this.less(1); return yytext;'], ['bc', 'return yytext;']],
      }).lexer;
      lexer.setInput('abc', {});

      expect(lexer.lex()).toBe('a');
      expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 1, range: [0, 1] });
      expect(lexer.lex()).toBe('bc');
      expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 1, firstColumn: 1, lastColumn: 3, range: [1, 3] });
    });

    it('supports input and unput across a newline with corrected locations', () => {
      const lexer = new LexerGenerator({
        ranges: true,
        rules: [
          ['a', "this.input(); this.unput('\\n'); return yytext;"],
          ['\\n', "return 'NL';"],
          ['b', "return 'B';"],
        ],
      }).lexer;
      lexer.setInput('a\nb', {});

      expect(lexer.lex()).toBe('a');
      expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 1, range: [0, 1] });
      expect(lexer.lex()).toBe('NL');
      expect(lexer.yylloc).toEqual({ firstLine: 1, lastLine: 2, firstColumn: 1, lastColumn: 0, range: [1, 2] });
      expect(lexer.lex()).toBe('B');
      expect(lexer.yylloc).toEqual({ firstLine: 2, lastLine: 2, firstColumn: 0, lastColumn: 1, range: [2, 3] });
    });

    it('uses the first matching rule by default and the longest match with flex', () => {
      const rules = [['a', "return 'SHORT';"], ['ab', "return 'LONG';"], ['ab', "return 'TIE';"]] as [string, string][];
      const ordered = new LexerGenerator({ rules }).lexer;
      const flex = new LexerGenerator({ rules, options: { flex: true } }).lexer;

      ordered.setInput('ab', {});
      flex.setInput('ab', {});
      expect(ordered.lex()).toBe('SHORT');
      expect(flex.lex()).toBe('LONG');
    });

    it('tries the next matching rule when a backtracking action rejects', () => {
      const lexer = new LexerGenerator({
        startConditions: { EXCLUSIVE: 1 },
        options: { backtrack_lexer: true },
        rules: [
          ['a', "this.begin('EXCLUSIVE'); this.reject();"],
          [['INITIAL'], 'a', "return 'INITIAL';"],
          [['EXCLUSIVE'], 'a', "return 'EXCLUSIVE';"],
        ],
      }).lexer;
      lexer.setInput('a', {});

      expect(lexer.lex()).toBe('INITIAL');
      expect(lexer.topState()).toBe('INITIAL');
    });

    it('tries shorter flex matches after a longer rule rejects', () => {
      const lexer = new LexerGenerator({
        options: { flex: true, backtrack_lexer: true, ranges: true },
        rules: [
          ['ab', 'this.less(0); this.reject();'],
          ['a', "return 'A';"],
          ['b', "return 'B';"],
        ],
      }).lexer;
      lexer.setInput('ab', {});

      expect(lexer.lex()).toBe('A');
      expect(lexer.yylloc.range).toEqual([0, 1]);
      expect(lexer.lex()).toBe('B');
      expect(lexer.yylloc.range).toEqual([1, 2]);
    });

    it('rejects actions using reject without backtracking enabled', () => {
      const lexer = new LexerGenerator({ rules: [['a', 'this.reject();']] }).lexer;
      lexer.setInput('a', {});

      expect(() => lexer.lex()).toThrow(/backtrack_lexer/);
    });
  });
});