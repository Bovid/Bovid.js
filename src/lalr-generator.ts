import { LRGenerator } from './lr-generator';
import { LALRGrammar } from './lalr-grammar';
import { Production } from './production';
import { NonTerminal } from './non-terminal';
import { IGrammar } from './abstract-parser-generator';
import { IParserTableRow } from './parser';

export interface IHash {
  [name: string]: string;
}

export class LALRGenerator<GrammarType extends IGrammar> extends LRGenerator<GrammarType> {
  terms_: IHash;
  newg: LALRGrammar<IGrammar>;
  inadequateStates: number[];
  onDemandLookAhead: boolean;
  
  constructor(grammar: GrammarType, options: any = {}) {
    super(grammar, options);
    options = options || {};
    this.states = this.canonicalCollection();
    this.terms_ = {};
    const newg = this.newg = new LALRGrammar(this as unknown as IGrammar);
    this.inadequateStates = [];

    // if true, only lookAheads in inadequate states are computed (faster, larger table)
    // if false, lookAheads for all reductions will be computed (slower, smaller table)
    this.onDemandLookAhead = options.onDemandLookAhead || false;

    this.buildNewGrammar();
    newg.computeLookAheads();
    this.unionLookAheads();

    this.table = this.parseTable(this.states);
    this.defaultActions = this.findDefaults(this.table);
    this.parser.table = this.toParserTable(this.table);
    this.parser.defaultActions = [];
  }

  lookAheads(state: import('./lr-generator-item-set').LRGeneratorItemSet, item: import('./lr-generator-item').LRGeneratorItem): string[] {
    return (!!this.onDemandLookAhead && !state.inadequate) ? this.terminals : item.follows;
  }

  go(p: string | number, w: string[]): number {
    let q = Number(p);
    for (let i = 0; i < w.length; i++) {
      const next = this.states.get(q).edges[w[i]];
      if (next !== undefined) q = next;
    }
    return q;
  }

  goPath(p: string | number, w: string[]): { path: string[]; endState: number } {
    let q = Number(p);
    let t: string;
    const path: string[] = [];
    for (let i = 0; i < w.length; i++) {
      t = w[i] ? `${q}:${w[i]}` : '';
      if (t) this.newg.nterms_[t] = q;
      path.push(t);
      const next = this.states.get(q).edges[w[i]];
      if (next !== undefined) q = next;
      this.terms_[t] = w[i];
    }
    return { path: path, endState: q };
  }

  // every disjoint reduction of nonTerminals becomes a production in G'
  buildNewGrammar() {
    if (typeof this.debugCB === 'function') {
      this.debugCB(this.states.length + ' states.');
      this.debugCB('Building lookahead grammar.');
    }
    const newg = this.newg;
    this.states.forEach((state, i) => {
      state.forEach((item) => {
        if (item.dotPosition === 0) {
          // new symbols are a combination of state and transition symbol
          const symbol = `${ i }:${ item.production.symbol }`;
          this.terms_[symbol] = item.production.symbol;
          newg.nterms_[symbol] = i;
          if (!newg.nonTerminals[symbol]) {
            newg.nonTerminals[symbol] = new NonTerminal(symbol);
          }
          const pathInfo = this.goPath(i, item.production.handle);
          const p = new Production(symbol, pathInfo.path, newg.productions.length);
          newg.productions.push(p);
          newg.nonTerminals[symbol].productions.push(p);

          // store the transition that get's 'backed up to' after reduction on path
          const handle = item.production.handle.join(' ');
          const goes = this.states.get(pathInfo.endState).goes;
          if (!goes[handle]) {
            goes[handle] = [];
          }
          goes[handle].push(symbol);

          //self.trace('new production:',p);
        }
      });
      if (state.inadequate) {
        this.inadequateStates.push(i);
      }
    });
  }

  unionLookAheads() {
    if (typeof this.debugCB === 'function') {
      this.debugCB('Computing lookAheads.');
    }

    const newg = this.newg,
      states = !!this.onDemandLookAhead ? this.inadequateStates : this.states;

    states.forEach((i) => {
      const state = typeof i === 'number' ? this.states.get(i) : i;
      if (state.reductions.length)
        state.reductions.forEach((item) => {
          const follows: { [symbol: string]: boolean } = {};
          for (let k = 0; k < item.follows.length; k++) {
            follows[item.follows[k]] = true;
          }
          state.goes[item.production.handle.join(' ')].forEach((symbol) => {
            newg.nonTerminals[symbol].follows.forEach((followSymbol: string) => {
              const terminal = this.terms_[followSymbol];
              if (!follows[terminal]) {
                follows[terminal]=true;
                item.follows.push(terminal);
              }
            });
          });
          //this.trace('unioned item', item);
        });
    });
  }

  private toParserTable(table: import('./lr-table').LRTable): IParserTableRow[] {
    const rows: IParserTableRow[] = [];
    Object.keys(table.states).forEach(key => {
      const state = table.states[Number(key)];
      const row: IParserTableRow = {};
      Object.keys(state).forEach(symbol => {
        if (!/^\d+$/.test(symbol)) return;
        const action = state[Number(symbol)];
        if (!action) return;
        if (action.isShift) row[Number(symbol)] = [1, action.state as number];
        else if (action.isReduce) row[Number(symbol)] = [2, (action.state as Production).id];
        else if (action.isAccept) row[Number(symbol)] = [3];
        else if (typeof action.state === 'number') row[Number(symbol)] = action.state;
      });
      rows[state.stateIndex] = row;
    });
    return rows;
  }
}
