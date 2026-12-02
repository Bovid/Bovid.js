import { LRGenerator } from './lr-generator';
import { LRGeneratorItemSet } from './lr-generator-item-set';
import { LR1GeneratorItem } from './lr1-generator-item';
import { IGrammar } from './abstract-parser-generator';

export class LR1Generator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  Item: typeof LR1GeneratorItem = LR1GeneratorItem;

  constructor(g: GrammarType, opt?: any) {
    super(g, opt);
    this.computeLookAheads();
    this.buildTable();
  }

  closureOperation(itemSet: LRGeneratorItemSet<LR1GeneratorItem> /*, closureSet*/ ) {
    const closureSet = new LRGeneratorItemSet<LR1GeneratorItem>();

    let _set: LRGeneratorItemSet<LR1GeneratorItem> | LR1GeneratorItem[] = itemSet;
    let itemQueue: LR1GeneratorItem[];

    do {
      itemQueue = [];
      closureSet.concat(_set);
      _set.forEach((item) => {
        const symbol = item.markedSymbol;
        let b: string[], r: string[];

        // if token is a nonterminal, recursively add closures
        if (symbol && this.nonTerminals[symbol]) {
          r = item.remainingHandle();
          b = this.first(item.remainingHandle());
          if (this.nullable(r)) {
            b = Array.from(new Set(b.concat(item.follows)));
          }
          this.nonTerminals[symbol].productions.forEach((production) => {
            const newItem = new this.Item(production, 0, b);
            if (!closureSet.contains(newItem) && !itemQueue.some(queued => queued.id === newItem.id)) {
              itemQueue.push(newItem);
            }
          });
        } else if (!symbol) {
          // reduction
          closureSet.reductions.push(item);
        }
      });

      _set = itemQueue;
    } while (itemQueue.length > 0);

    return closureSet;
  }

  lookAheads(_state: LRGeneratorItemSet<LR1GeneratorItem>, item: LR1GeneratorItem): string[] {
    return item.follows;
  }

}
