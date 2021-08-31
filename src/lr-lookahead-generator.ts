import { LRGenerator } from './lr-generator';
import {IGrammar} from "./abstract-generator";

export abstract class LRLookAheadGenerator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  constructor(grammar, opt) {
    super();

    this.computeLookAheads();
    this.buildTable();
  }

  go_(symbol: string, handle: string[]): number {
    return -1;
  }
}
