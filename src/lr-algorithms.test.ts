import { LRGenerator } from './lr-generator';
import { LR1Generator } from './lr1-generator';
import { LALRGenerator } from './lalr-generator';
import { SLRGenerator } from './slr-generator';
import { LRGeneratorCollection } from './lr-generator-collection';
import { LRGeneratorItem } from './lr-generator-item';
import { LR1GeneratorItem } from './lr1-generator-item';
import { LRGeneratorItemSet } from './lr-generator-item-set';
import { Production } from './production';

describe('LR state algorithms', () => {
  it.each([SLRGenerator, LR1Generator])('builds a working parser table for %p', Generator => {
    const grammar: any = {
      lex: { rules: [['a', "return 'a';"]] },
      bnf: { S: [['a', 'return $1;']] },
    };
    const generator = new (Generator as any)(grammar, {});
    const parser = generator.createParser();
    expect(parser.parse('a')).toBe('a');
    expect(() => parser.parse('')).toThrow();
  });
  it.each([SLRGenerator, LR1Generator])('propagates follow sets through recursive rules for %p', Generator => {
    const grammar: any = {
      lex: { rules: [['\\s+', ''], ['[0-9]+', "return 'NUMBER';"], ['\\+', "return '+';"]] },
      bnf: {
        start: [['expressions', 'return $1;']],
        expressions: [['expressions + NUMBER', '$$ = $1 + Number($3);'], ['NUMBER', '$$ = Number($1);']],
      },
    };
    const parser = new (Generator as any)(grammar, {}).createParser();
    expect(parser.parse('12 + 30')).toBe(42);
    expect(() => parser.parse('12 +')).toThrow();
  });
  it('builds unique states and numeric transitions for an LR(0) grammar', () => {
    const generator: any = Object.create(LRGenerator.prototype);
    generator.Item = LRGeneratorItem;
    generator.ItemSet = LRGeneratorItemSet;
    generator.EOF = '$end';
    const start = new Production('$accept', ['S', '$end'], 0);
    const rule = new Production('S', ['a'], 1);
    generator.productions = [start, rule];
    generator.nonTerminals = { S: { productions: [rule] } };
    const states = generator.canonicalCollection();
    expect(states.length).toBe(3);
    expect(states.get(0).edges.S).toBe(1);
    expect(states.get(0).edges.a).toBe(2);
    expect(states.get(2).reductions[0].production).toBe(rule);
  });

  it('propagates LR(1) lookaheads only when the suffix is nullable', () => {
    const generator: any = Object.create(LR1Generator.prototype);
    generator.Item = LR1GeneratorItem;
    const rule = new Production('S', ['A', 'b'], 1);
    const a = new Production('A', [], 2);
    rule.nullable = true;
    generator.nonTerminals = { A: { productions: [a] } };
    generator.first = () => ['b'];
    generator.nullable = () => false;
    const closure = generator.closureOperation(new LRGeneratorItemSet([new LR1GeneratorItem(rule, 0, ['$end'])]));
    expect(closure.reductions[0].follows).toEqual(['b']);
  });

  it('unions inherited lookaheads for a nullable suffix without duplicates', () => {
    const generator: any = Object.create(LR1Generator.prototype);
    generator.Item = LR1GeneratorItem;
    const rule = new Production('S', ['A', 'B'], 1);
    const a = new Production('A', [], 2);
    generator.nonTerminals = { A: { productions: [a] } };
    generator.first = () => ['b'];
    generator.nullable = () => true;
    const closure = generator.closureOperation(new LRGeneratorItemSet([new LR1GeneratorItem(rule, 0, ['b', '$end'])]));
    expect(closure.reductions[0].follows).toEqual(['b', '$end']);
  });

  it('follows LALR transitions back to state zero', () => {
    const generator: any = Object.create(LALRGenerator.prototype);
    const first = new LRGeneratorItemSet();
    const second = new LRGeneratorItemSet([new LRGeneratorItem(new Production('S', ['a'], 1))]);
    second.addEdge('a', 0 as any);
    generator.states = new LRGeneratorCollection([first, second]);
    generator.terms_ = {};
    generator.newg = { nterms_: {} };
    expect(generator.go('1', ['a'])).toBe(0);
    expect(generator.goPath('1', ['a'])).toEqual({ path: ['1:a'], endState: 0 });
  });
});