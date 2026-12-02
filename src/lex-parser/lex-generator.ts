import { IGrammar } from '../abstract-parser-generator';
import { LR1Generator } from '../lr1-generator';
import grammar from './grammar.json';

export class LexGenerator extends LR1Generator<IGrammar> {
  constructor(options: any = {}) {
    super(JSON.parse(JSON.stringify(grammar)) as IGrammar, options);
  }
}
