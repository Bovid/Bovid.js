import { Production } from './production';
import { LR0GeneratorItem } from './lr0-generator-item';
import { LR1GeneratorItem } from './lr1-generator-item';

describe('LR generator items', () => {
  const production = new Production('expression', ['term'], 1);

  it('distinguishes LR(1) items by lookahead, regardless of lookahead order', () => {
    const first = new LR1GeneratorItem(production, 0, ['b', 'a']);
    const reordered = new LR1GeneratorItem(production, 0, ['a', 'b']);
    const different = new LR1GeneratorItem(production, 0, ['c']);
    expect(first.eq(reordered)).toBe(true);
    expect(first.eq(different)).toBe(false);
    expect(first.follows).toEqual(['b', 'a']);
  });

  it('keeps LR(0) identity independent of lookahead', () => {
    expect(new LR0GeneratorItem(production, 0, ['a']).eq(
      new LR0GeneratorItem(production, 0, ['b']),
    )).toBe(true);
  });
});