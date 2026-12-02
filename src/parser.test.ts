import { Lexer } from './lexer';
import { Parser } from './parser';

describe('Parser', () => {
  it('reduces through numeric goto states and preserves values and ranges', () => {
    const lex = new Lexer(() => 'WORD', { rules: [/^a/] as any, macros: {}, ranges: true });
    const parser = new Parser<string>(action => {
      if (action.action === 1) action.yyval.$ = action.vstack[action.vstack.length - 1] || '';
      if (action.action === 2) {
        expect(action.lstack[action.lstack.length - 1]?.range).toEqual([0, 1]);
        return action.vstack[action.vstack.length - 1] || '';
      }
    }, lex, {
      productions_: [0, [4, 1], [5, 1]], symbols_: { WORD: 3 }, terminals_: {},
      table: [{ 3: [1, 1], 4: 2, 5: 3 }, { 1: [2, 1] }, { 1: [2, 2] }, { 1: [3] }],
    });
    expect(parser.parse('a')).toBe('a');
  });

  it('recovers after a reduction using the current stacks', () => {
    const lex = new Lexer(i => i === 0 ? 'A' : 'BAD', { rules: [/^a/, /^b/] as any, macros: {} });
    const parser = new Parser(() => undefined, lex, {
      productions_: [0, [4, 1]], symbols_: { A: 3, BAD: 5 }, terminals_: {},
      table: [{ 3: [1, 1], 4: 2, 2: [1, 3] }, { 5: [2, 1] }, {}, { 5: [1, 4] }, { 1: [3] }],
    });
    parser.parseError = () => {};
    expect(parser.parse('ab')).toBe(true);
  });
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