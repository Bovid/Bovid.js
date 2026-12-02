import { IYYLoc, ILexer, ILexHash } from './lexer';
import { ParseLocation } from './parse-location';
import { IYY } from './abstract-parser-generator';

const TERROR = 2;
const EOF = 1;

export type IParserTableAction = number | IParserTableAction[];

export interface IParserTableRow {
  [symbol: number]: IParserTableAction;
}

export interface IDictionary {
  table?: IParserTableRow[];
  defaultActions?: number[][];
  productions_: Array<number| number[]>;
  symbols_: { [symbol: string]: number };
  terminals_: ITerminals;
}

export interface ITerminals {
  [id: string]: string;
}

export interface IParserYY<OutputType> extends IYY {
  [key: string]: any;
  lexer: ILexer;
  parser: Parser<OutputType>;
}

interface IParseError {
  (error: string, hash: IParseHash): void;
}

interface IParseHash {
  text: string | null;
  token: number[][] | number[] | number | null;
  line: number;
  loc: IYYLoc | null;
  expected: string[];
  recoverable: boolean;
}

interface IYYVal {
  _$?: ParseLocation;
  $?: string;
}

export interface IParserAction<OutputType> {
  yyval: IYYVal;
  yytext: string | null;
  yyleng: number;
  yylineno: number;
  yy: Partial<IParserYY<OutputType>>;
  action: number;
  vstack: (string | null)[];
  lstack: (IYYLoc | null)[];
  parseParams?: unknown[];
}

export class Parser<OutputType> {
  table?: IParserTableRow[];
  stack: number[] = [0];
  defaultActions?: number[][];
  performAction: (parserAction: IParserAction<OutputType>) => undefined | OutputType;
  productions_: Array<number| number[]>;
  symbols_: { [symbol: string]: number };
  terminals_: ITerminals;
  tstack: number[] = [];
  vstack: (string | null)[] = [null];
  lstack: (IYYLoc | null)[] = [];
  lexer: ILexer;
  yy: Partial<IParserYY<OutputType>> = {};

  constructor(performAction: (parserAction: IParserAction<OutputType>) => undefined | OutputType, lexer: ILexer, dict: IDictionary) {
    this.performAction = performAction;
    this.lexer = lexer;
    this.table = dict.table;
    this.defaultActions = dict.defaultActions;
    this.productions_ = dict.productions_;
    this.symbols_ = dict.symbols_;
    this.terminals_ = dict.terminals_;
  }

  lex(): number {
    let token: string | number | null = this.lexer.lex() || EOF;
    // if token isn't its numeric value, convert
    if (typeof token === 'string') {
      return this.symbols_[token];
    }
    return token;
  }

  // Return the rule stack depth where the nearest error rule can be found.
  // Return Infinity when no error recovery rule was found.
  locateNearestErrorRecoveryRule(state: number): number {
    const stack = this.stack;
    let stack_probe = stack.length - 1;
    let depth = 0;

    // try to recover from error
    for (; ;) {
      // check for error recovery rule in this state
      if (this.table && this.table[state] && (TERROR.toString()) in this.table[state]) {
        return depth;
      }
      if (state === 0 || stack_probe < 2) {
        return Infinity; // No suitable error recovery rule available.
      }
      stack_probe -= 2; // popStack(1): [symbol, action]
      state = stack[stack_probe] as number;
      ++depth;
    }
  }


  parse(input: string, yy: Partial<IParserYY<OutputType>> = {}, ...parseParams: unknown[]): OutputType | boolean {
    let stack = this.stack = [0],
        tstack = this.tstack = [], // token stack
        vstack: (null | string)[] = this.vstack = [null], // semantic value stack
        lstack: (null | IYYLoc)[] = this.lstack = [], // location stack
        table = this.table,
        yytext: string | null = '',
        yylineno = 0,
        yyleng = 0,
        recovering = 0;

    const { lexer, } = this;
    let sharedState = {
      yy: {
        ...this.yy,
        ...yy,
        lexer,
        parser: this,
      } as IParserYY<OutputType>
    };
    // copy state
    lexer.setInput(input, sharedState.yy);

    let yyloc = lexer.yylloc;
    lstack.push(yyloc);

    let ranges = lexer?.options?.ranges;

    const parseError = typeof sharedState.yy.parseError === 'function'
      ? sharedState.yy.parseError as (error: string, hash: ILexHash) => void
      : this.parseError.bind(this);

    // _token_stack:
    let symbol: number | null = null;
    let preErrorSymbol;
    let state: number;
    let action: IParserTableAction | undefined;
    let a;
    let r;
    let yyval: IYYVal = {};
    let p;
    let len;
    let expected;
    while (true) {
      // retrieve state number from top of stack
      state = stack[stack.length - 1];

      // use default actions if available
      if (this.defaultActions && this.defaultActions[state]) {
        action = this.defaultActions[state];
      } else {
        if (symbol === null || typeof symbol === 'undefined') {
          symbol = this.lex();
        }
        // read action for current state and first input
        action = symbol && table && table[state] && table[state][symbol];
      }

      _handle_error:
        // handle parse error
          if (typeof action === 'undefined' || !Array.isArray(action) || !action.length || !action[0]) {
            let errorRuleDepth;
            let errStr = '';

            if (!recovering) {
              // first see if there's any chance at hitting an error recovery rule:
              errorRuleDepth = this.locateNearestErrorRecoveryRule(state);

              // Report error
              expected = [];
              const errorState = table && table[state];
              if (errorState) {
                for (p in errorState) {
                  if (!errorState.hasOwnProperty(p)) continue;
                  if (this.terminals_.hasOwnProperty(p) && parseInt(p) > TERROR) {
                    expected.push(`'${this.terminals_[p]}'`);
                  }
                }
              }
              errStr = 'Parse error on line ' + (yylineno + 1) + ":\n" + lexer.showPosition() + "\nExpecting " + expected.join(', ') + ", got '" + (symbol ? this.terminals_[symbol] || symbol : '') + "'";
              parseError(errStr, {
                text: lexer.match,
                token: symbol,
                line: lexer.yylineno,
                loc: lexer.yylloc,
                expected,
                recoverable: (errorRuleDepth !== Infinity)
              });
              if (errorRuleDepth === Infinity) {
                throw new Error(errStr);
              }
            } else if (preErrorSymbol !== EOF) {
              errorRuleDepth = this.locateNearestErrorRecoveryRule(state);
            }

            // just recovered from another error
            if (recovering === 3) {
              if (symbol === EOF || preErrorSymbol === EOF) {
                throw new Error(errStr || 'Parsing halted while starting to recover from another error.');
              }

              // discard current lookahead and grab another
              yyleng = lexer.yyleng;
              yytext = lexer.yytext;
              yylineno = lexer.yylineno;
              yyloc = lexer.yylloc;
              symbol = this.lex();
            }

            // try to recover from error
            if (errorRuleDepth === undefined || errorRuleDepth === Infinity) {
              throw new Error(errStr || 'Parsing halted. No suitable error recovery rule available.');
            }
            this.popStack(errorRuleDepth);

            preErrorSymbol = (symbol === TERROR ? null : symbol); // save the lookahead token
            symbol = TERROR;     // insert generic error symbol as new lookahead
            state = stack[stack.length - 1];
            action = table && table[state] && table[state][TERROR];
            recovering = 3; // allow 3 real symbols to be shifted before reporting a new error
          }

      // this shouldn't happen, unless resolve defaults are off
      if (!Array.isArray(action)) {
        throw new Error(`Parse Error: invalid action at state: ${state}, token: ${symbol}`);
      }
      if (Array.isArray(action[0]) && action.length > 1) {
        throw new Error(`Parse Error: multiple actions possible at state: ${state}, token: ${symbol}`);
      }

      switch (Array.isArray(action[0]) ? undefined : action[0]) {
        case 1: 
          // shift
          // this.shiftCount++;

          stack.push(symbol as number);
          vstack.push(lexer.yytext);
          lstack.push(lexer.yylloc);
          stack.push(Array.isArray(action) && typeof action[1] === 'number' ? action[1] : Infinity); // push state
          symbol = null;
          if (!preErrorSymbol) { // normal execution/no error
            yyleng = lexer.yyleng;
            yytext = lexer.yytext;
            yylineno = lexer.yylineno;
            yyloc = lexer.yylloc;
            if (recovering > 0) {
              recovering--;
            }
          } else {
            // error just occurred, resume old lookahead f/ before error
            symbol = preErrorSymbol;
            preErrorSymbol = null;
          }
          break;

        case 2:
          // reduce
          //this.reductionCount++;
          if (typeof action[1] !== 'number') {
            throw new Error('action in unknown state');
          }
          const productionId = action[1];
          len = (this.productions_ as number[][])[productionId][1];

          // perform semantic action
          yyval = { $: len ? vstack[vstack.length - len] ?? '' : '' }; // default to $$ = $1

          if (!lstack || !Array.isArray(lstack)) {
            throw new Error('lstack in unknown state');
          }
          // default location, uses first token for firsts, last for lasts
          yyval._$ = ParseLocation.fromStack(lstack as IYYLoc[], len);

          r = this.performAction({
            yyval,
            yytext,
            yyleng,
            yylineno,
            yy: sharedState.yy,
            action: productionId,
            vstack,
            lstack,
            parseParams,
          });

          if (typeof r !== 'undefined') {
            return r;
          }

          // pop off stack
          if (len) {
            this.popStack(len);
          }

          stack.push((this.productions_[productionId] as number[])[0]);  // push nonterminal (reduce)
          vstack.push(yyval.$ === undefined ? null : yyval.$);
          const loc = yyval._$.toLoc();
          if (yyval._$.range) loc.range = yyval._$.range;
          lstack.push(loc);
          // goto new state = table[STATE][NONTERMINAL]
          if (!table) {
            throw new Error('table undefined');
          }
          const newState = table[stack[stack.length - 2]][stack[stack.length - 1]]
          if (typeof newState === 'number') stack.push(newState);
          else if (Array.isArray(newState) && typeof newState[0] === 'number') stack.push(newState[0]);
          else throw new Error('goto state in unknown state');
          break;

        case 3:
          // accept
          return true;
      }

    }

    return true;
  }


  popStack(n: number): void {
    this.stack.length = this.stack.length - 2 * n;
    this.vstack.length = this.vstack.length - n;
    this.lstack.length = this.lstack.length - n;
  }


  parseError(str: string, hash: ILexHash): void {
    throw new Error(str + JSON.stringify(hash, null, 2));
  }

  //TODO: implement
  /*
  trace:
  null
,
  warn:
  null
,
  error:
  null*/
}
