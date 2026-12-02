import { LRGeneratorItem } from './lr-generator-item';
import { Production } from './production';

export class LR1GeneratorItem extends LRGeneratorItem {
  constructor(production: Production, dot: number = 0, follows: (number | string)[] = [], predecessor?: number) {
    super(production, dot, follows, predecessor);
    this.id = JSON.stringify([production.id, dot, follows.map(value => JSON.stringify(value)).sort()]);
  }
}
