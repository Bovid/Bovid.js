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
  });
});