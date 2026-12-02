import { Lexer } from './lexer';
import { Parser } from './parser';

describe('Parser', () => {
  const lexer = new Lexer(() => undefined, { rules: [], macros: {} });
  const createParser = () => new Parser(() => undefined, lexer, {
    productions_: [],
    symbols_: { WORD: 3 },
    terminals_: {},
    table: [{}, { 2: [1, 2] }, {}],
  });

  it('translates named lexer tokens and maps end of input to EOF', () => {
    const parser = createParser();
    const lex = jest.spyOn(lexer, 'lex');
    lex.mockReturnValueOnce('WORD').mockReturnValueOnce('');
    expect(parser.lex()).toBe(3);
    expect(parser.lex()).toBe(1);
    lex.mockRestore();
  });

  it('finds the nearest error recovery state on the stack', () => {
    const parser = createParser();
    parser.stack = [0, 3, 1, 4, 2];
    expect(parser.locateNearestErrorRecoveryRule(2)).toBe(1);
    expect(parser.locateNearestErrorRecoveryRule(1)).toBe(0);
    parser.stack = [0];
    expect(parser.locateNearestErrorRecoveryRule(0)).toBe(Infinity);
  });
});