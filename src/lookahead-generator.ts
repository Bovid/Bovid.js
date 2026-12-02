import { AbstractParserGenerator, IGrammar } from './abstract-parser-generator';

export abstract class LookaheadGenerator<GrammarType extends IGrammar> extends AbstractParserGenerator<any, GrammarType> {
  nterms_: { [id: string]: number } = {};
  
  computeLookAheads() {
    this.nullableSets();
    this.firstSets();
    this.followSets();
  }

  // calculate follow sets typald on first and nullable
  followSets() {
    if (typeof this.debugCB === 'function') this.debugCB('Computing Follow sets.');

    let cont = true;
    while (cont) {
      cont = false;
      this.productions.forEach(production => {
        production.handle.forEach((symbol, i) => {
          const target = this.nonTerminals[symbol];
          if (!target) return;
          const suffix = production.handle.slice(i + 1);
          const set = this.first(suffix);
          const go = (this as any).go_ as ((symbol: string, handle: string[]) => number) | undefined;
          const contextMatches = !go || go.call(this, production.symbol, production.handle.slice(0, i)) === Number(this.nterms_[symbol]);
          if (this.nullable(suffix) && contextMatches) {
            this.union(set, this.nonTerminals[production.symbol].follows);
          }
          const oldcount = target.follows.length;
          this.union(target.follows, set);
          if (target.follows.length !== oldcount) cont = true;
        });
      });
    }
  }

  // return the FIRST set of a symbol or series of symbols
  first(symbol: string | string[]): string[] {
    if (symbol === '') return [];
    if (Array.isArray(symbol)) {
      const firsts: string[] = [];
      for (const token of symbol) {
        this.union(firsts, this.first(token));
        if (!this.nullable(token)) break;
      }
      return firsts;
    }
    return this.nonTerminals[symbol] ? (this.nonTerminals[symbol].first as unknown as string[]).slice() : [symbol];
  }

  // fixed-point calculation of FIRST sets
  firstSets() {
    if (typeof this.debugCB === 'function') this.debugCB('Computing First sets.');
    let cont = true;
    while (cont) {
      cont = false;
      this.productions.forEach(production => {
        const firsts = this.first(production.handle);
        production.first = firsts as unknown as number[];
        const target = this.nonTerminals[production.symbol].first as unknown as string[];
        const oldcount = target.length;
        this.union(target, firsts);
        if (target.length !== oldcount) cont = true;
      });
    }
  }

  // fixed-point calculation of NULLABLE
  nullableSets() {
    if (this.debugCB) this.debugCB('Computing Nullable sets.');

    const nonTerminals = this.nonTerminals;
    let cont = true;

    // loop until no further changes have been made
    while(cont) {
      cont = false;

      // check if each production is nullable
      this.productions.forEach((production, k) => {
        if (!production.nullable) {
          let i = 0, n = 0, t
          for (; t = production.handle[i]; ++i) {
            if (this.nullable(t)) n++;
          }
          if (n===i) { // production is nullable if all tokens are nullable
            production.nullable = cont = true;
          }
        }
      });

      //check if each symbol is nullable
      for (let symbol in nonTerminals) if (nonTerminals.hasOwnProperty(symbol)) {
        if (!this.nullable(symbol)) {
          for (let i = 0,production; production = nonTerminals[symbol].productions[i]; i++) {
            if (production.nullable) {
              nonTerminals[symbol].nullable = cont = true;
            }
          }
        }
      }
    }
  }

  // check if a token or series of tokens is nullable
  nullable(symbol: string | string[]): boolean {
    // epsilon
    if (symbol === '') {
      return true;
      // RHS
    } else if (symbol instanceof Array) {
      for (let i = 0, t; t = symbol[i]; ++i) {
        if (!this.nullable(t))
          return false;
      }
      return true;
      // terminal
    } else if (!this.nonTerminals[symbol]) {
      return false;
      // nonterminal
    } else {
      return this.nonTerminals[symbol].nullable;
    }
  }

  union<T>(leftArray: T[], rightArray: T[]): void {
    for (const value of rightArray) {
      if (leftArray.indexOf(value) === -1) leftArray.push(value);
    }
  }

  merge<T>(leftArray: T[], rightArray: T[]): void {
    this.union(leftArray, rightArray);
  }
}
