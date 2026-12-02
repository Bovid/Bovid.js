import { IYY } from './abstract-parser-generator';

const EOF = '';

export type LexerStateRule = [string[], string, string];
export type LexerRule = [string, string];
export type LexerRules = /*any[][] | */Array<(LexerStateRule | LexerRule)[]>;
export interface ILexerMacros {
  [name: string]: string;
}

export interface ILexerOptions {
  ranges?: boolean;
  rules: LexerRules;
  macros: ILexerMacros;
  actionInclude?: () => any | string;
}

export interface ILexer {
  lex: () => string | number;
  setInput: (input: string, yy: IYY) => void;
  options: ILexerOptions;
  match: string | null;
  yylloc: IYYLoc | null;
  yylineno: number;
  yyleng: number;
  yytext: string | null;
  showPosition: () => string;
}

export type LexerPerformAction = (ruleIndex: number) => string | number | undefined;

export class Lexer implements ILexer {
  done: boolean = false;
  _input: string | null = null;
  _more: boolean = false;
  yytext: string | null = null;
  rules: RegExp[] = [];
  match: string = '';
  yylineno: number = -1;
  matches: RegExpMatchArray | null = null;
  yyleng: number = -1;
  matched: string = '';
  _less: boolean = false;
  _yylloc: IYYLoc | null = null;
  options: ILexerOptions;
  performAction: LexerPerformAction;
  yy: IYY = {};

  get yylloc(): IYYLoc {
    if (!this._yylloc) {
      this._yylloc = {
        firstColumn: -1,
        firstLine: -1,
        lastColumn: -1,
        lastLine: -1,
      };
    }
    return this._yylloc;
  }
  constructor(performAction: LexerPerformAction, options: ILexerOptions) {
    this.options = options;
    this.rules = options.rules as unknown as RegExp[];
    // this.performAction = new Function('yy', 'yy_', '$avoiding_name_collisions', 'YY_START'); //TODO finish
    this.performAction = performAction;
  }

  // return next match that has a token
  lex(): string | number {
    let r: string | number | undefined;
    do {
      r = this.next();
    } while (typeof r === 'undefined');
    return r;
  }

  // return next match in input
  next(): string | number | undefined {
    if (this.done) {
        return EOF;
    }
    if (!this._input) this.done = true;

    let token,
        match,
        lines;
    if (!this._more) {
        this.yytext = '';
        this.match = '';
    }
    for (let i = 0; i < this.rules.length; i++) {
      if (!this._input) {
        return EOF;
      }
      match = this._input.match(this.rules[i]);
      if (match && match.index === 0) {
          if (!match[0].length) {
            throw new Error('Lexical error: rule matched an empty string.');
          }
          lines = match[0].match(/\n/g);
          if (lines) {
            this.yylineno += lines.length;
          }
          this.yytext += match[0];
          this.match += match[0];
          this.matches = match;
          this.yyleng = this.yytext?.length || 0;
          const previous = this.yylloc;
          const lastNewline = match[0].lastIndexOf('\n');
          this._yylloc = {
            firstLine: previous.lastLine,
            firstColumn: previous.lastColumn,
            lastLine: previous.lastLine + (lines ? lines.length : 0),
            lastColumn: lastNewline < 0 ? previous.lastColumn + match[0].length : match[0].length - lastNewline - 1,
          };
          if (this.options.ranges) {
            this._yylloc.range = [this.matched.length, this.matched.length + match[0].length];
          }
          this._more = false;
          this._input = this._input.slice(match[0].length);
          this.matched += match[0];
          token = this.performAction.length >= 2
            ? (this.performAction as any).call(this, this.yy, this, i, 'INITIAL')
            : this.performAction(i);
          if (token !== undefined && token !== null && token !== '') {
            return token;
          }
          else {
            return undefined;
          }
        }
    }
    if (this._input === EOF) {
        return EOF;
    } else {
        this.parseError('Lexical error on line '+(this.yylineno+1)+'. Unrecognized text.\n'+this.showPosition(), 
                {text: "", token: null, line: this.yylineno, loc: this.yylloc, expected: [], recoverable: false});
    }
    return EOF;
  }

  parseError(str: string, hash: ILexHash) {
    throw new Error(str);
  }

  showPosition(): string {
    const pre = this.pastInput();
    const c = new Array(pre.length + 1).join("-");
    return pre + this.upcomingInput() + "\n" + c+"^";
  }

  // displays upcoming input, i.e. for error messages
  pastInput(): string {
    const { matched, match } = this;
    const past = matched.substr(0, matched.length - (match.length ?? 0));
    return (past.length > 20 ? '...' : '') + past.substr(-20).replace(/\n/g, "");
  }

  // displays upcoming input, i.e. for error messages
  upcomingInput(): string {
    let next = this.match || '';
    if (next.length < 20) {
        next += this._input?.substr(0, 20-next.length) || '';
    }
    return (next.substr(0,20)+(next.length > 20 ? '...':'')).replace(/\n/g, "");
  }

  // resets the lexer, sets new input 
  setInput(input: string, yy: any): void {
    this._input = input;
    this.yy = yy || {};
    this._more = this._less = this.done = false;
    this.yylineno = this.yyleng = 0;
    this.yytext = this.matched = this.match = '';
    this.matches = null;
    this._yylloc = { firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 0 };
    if (this.options.ranges) this._yylloc.range = [0, 0];
  }
}

export interface ILexHash {
  text: string | null;
  token: number | null;
  line: number;
  loc: IYYLoc | null;
  expected: string[];
  recoverable: boolean;
}

export interface IYYLoc {
  firstLine: number;
  firstColumn: number;
  lastLine: number;
  lastColumn: number;
  range?: [number, number];
}
