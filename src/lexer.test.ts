import { Lexer } from './lexer';

describe('Lexer', () => {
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