import { LookaheadGenerator } from './lookahead-generator';
import { Production } from './production';
import { IGrammar } from './abstract-parser-generator';
import { Parser, IParserYY } from './parser';
import { ParseLocation } from './parse-location';
import { IYYLoc } from './lexer';

export interface IParseTable {
  [symbol: string]: { [token: string]: number[] };
}

export class LLGenerator<GrammarType extends IGrammar> extends LookaheadGenerator<GrammarType> {
  table: IParseTable;

  constructor(g: GrammarType, opt: any = {}) {
    super(g, opt);
    this.computeLookAheads();
    this.table = this.parseTable(this.productions);
    this.parser = new LLParser(this.parser, this.table, this.productions, this.startSymbol);
  }

  createParser(): Parser<any> {
    return this.parser;
  }

  parseTable(productions: Production[]): IParseTable {
    const table: IParseTable = {};
    productions.forEach((production, i) => {
      const symbol = production.symbol;
      const row = table[symbol] || {};
      let tokens = production.first.slice();
      if (this.nullable(production.handle)) {
        tokens = tokens.concat(this.nonTerminals[symbol].follows);
      }
      tokens.forEach((token) => {
        if (row[token]) {
          row[token].push(i);
          this.conflicts++;
        } else {
          row[token] = [i];
        }
      });
      table[production.symbol] = row;
    });
    return table;
  }
}

type LLTask =
  | { kind: 'symbol'; symbol: string; root?: boolean }
  | { kind: 'reduce'; production: Production; root: boolean };

class LLParser<OutputType> extends Parser<OutputType> {
  constructor(
    parser: Parser<OutputType>,
    private readonly parseTable: IParseTable,
    private readonly productions: Production[],
    private readonly startSymbol: string,
  ) {
    super(parser.performAction, parser.lexer, {
      productions_: parser.productions_,
      symbols_: parser.symbols_,
      terminals_: parser.terminals_,
    });
    this.yy = parser.yy;
  }

  parse(input: string, yy: Partial<IParserYY<OutputType>> = {}, ...parseParams: unknown[]): OutputType | boolean {
    const lexer = this.lexer;
    const sharedYY = { ...this.yy, ...yy, lexer, parser: this } as IParserYY<OutputType>;
    lexer.setInput(input, sharedYY);

    const valueStack: (string | null)[] = this.vstack = [null];
    const locationStack: (IYYLoc | null)[] = this.lstack = [lexer.yylloc];
    const tasks: LLTask[] = [{ kind: 'symbol', symbol: this.startSymbol, root: true }];
    let lookahead: number | undefined;
    let inputProgress = 0;
    const activeExpansions: Array<{ symbol: string; inputProgress: number }> = [];
    let yytext: string | null = '';
    let yyleng = 0;
    let yylineno = 0;

    const tokenName = (): string | undefined => {
      if (lookahead === undefined) lookahead = this.lex();
      return this.terminals_[lookahead];
    };

    while (tasks.length) {
      const task = tasks.pop() as LLTask;
      if (task.kind === 'reduce') {
        const production = task.production;
        const length = production.handle.length;
        if (task.root && tokenName() !== '$end') {
          throw new Error(`Parse error: unexpected '${tokenName() || 'unknown token'}' after ${this.startSymbol}.`);
        }

        const yyval: { $?: string; _$: ParseLocation } = {
          $: length ? valueStack[valueStack.length - length] ?? '' : '',
          _$: ParseLocation.fromStack(locationStack as IYYLoc[], length),
        };
        const result = this.performAction({
          yyval,
          yytext,
          yyleng,
          yylineno,
          yy: sharedYY,
          action: production.id,
          vstack: valueStack,
          lstack: locationStack,
          parseParams,
        });
        if (typeof result !== 'undefined') return result;

        activeExpansions.pop();

        if (length) {
          valueStack.length -= length;
          locationStack.length -= length;
        }
        valueStack.push(yyval.$ === undefined ? null : yyval.$);
        const location = yyval._$.toLoc();
        if (yyval._$.range) location.range = yyval._$.range;
        locationStack.push(location);
        continue;
      }

      const nextToken = tokenName();
      if (this.parseTable[task.symbol]) {
        const productionIds = this.parseTable[task.symbol][nextToken || ''];
        if (!productionIds || productionIds.length === 0) {
          const expected = Object.keys(this.parseTable[task.symbol]).map(token => `'${token}'`);
          throw new Error(`Parse error: unexpected '${nextToken || 'unknown token'}', expecting ${expected.join(', ')}.`);
        }
        if (productionIds.length > 1) {
          throw new Error(`LL conflict for non-terminal '${task.symbol}' and lookahead '${nextToken}'.`);
        }

        const production = this.productions[productionIds[0]];
        if (!production) throw new Error(`Invalid LL production: ${productionIds[0]}.`);
        if (activeExpansions.some(expansion =>
          expansion.symbol === task.symbol && expansion.inputProgress === inputProgress)) {
          throw new Error(`LL parser made no input progress while expanding '${task.symbol}'.`);
        }
        activeExpansions.push({ symbol: task.symbol, inputProgress });
        tasks.push({ kind: 'reduce', production, root: !!task.root });
        for (let i = production.handle.length - 1; i >= 0; i--) {
          tasks.push({ kind: 'symbol', symbol: production.handle[i] });
        }
      } else {
        if (task.symbol !== nextToken) {
          throw new Error(`Parse error: expected '${task.symbol}', got '${nextToken || 'unknown token'}'.`);
        }
        valueStack.push(lexer.yytext);
        locationStack.push(lexer.yylloc);
        yytext = lexer.yytext;
        yyleng = lexer.yyleng;
        yylineno = lexer.yylineno;
        lookahead = undefined;
        inputProgress++;
      }
    }

    if (tokenName() !== '$end') {
      throw new Error(`Parse error: unexpected '${tokenName() || 'unknown token'}' after ${this.startSymbol}.`);
    }
    return (valueStack[1] ?? '') as OutputType;
  }
}
