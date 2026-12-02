import { LRGeneratorCollection } from './lr-generator-collection';
import { LRGeneratorItemSet } from './lr-generator-item-set';
import { LR0GeneratorItem } from './lr0-generator-item';
import { Production } from './production';

describe('LR item sets and collections', () => {
  const item = (id: number) => new LR0GeneratorItem(new Production('S', ['a'], id));

  it('updates its identity after items are added and records predecessors', () => {
    const set = new LRGeneratorItemSet([item(1)]);
    const original = set.valueOf();
    set.push(item(2));
    expect(set.valueOf()).not.toBe(original);
    const predecessor = new LRGeneratorItemSet();
    set.addPredecessor('a', predecessor);
    expect(set.predecessors.a).toBe(predecessor);
  });

  it('recognizes equivalent initial and subsequently added states', () => {
    const initial = new LRGeneratorItemSet([item(1)]);
    const equivalent = new LRGeneratorItemSet([item(1)]);
    const states = new LRGeneratorCollection([initial]);
    states.addItemSet(equivalent);
    expect(states.length).toBe(1);
    expect(states.hasItemSet(equivalent)).toBe(true);
    expect(states.indexOf(equivalent)).toBe(0);
  });

  it('keeps item sets unique when adding equivalent items', () => {
    const set = new LRGeneratorItemSet([item(1), item(1)]);
    set.push(item(1));
    set.concat([item(1), item(2), item(2)]);
    set.concat(set);
    expect(set._items.map(value => value.id).sort()).toEqual([item(1).id, item(2).id].sort());
    expect(set.valueOf()).toBe(new LRGeneratorItemSet([item(2), item(1)]).valueOf());
  });
});