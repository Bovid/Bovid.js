import { IYY } from './abstract-parser-generator';

const EOF = '';

export type LexerStateRule = [string[], string, string];
export type LexerRule = [string, string];
export type LexerRules = Array<LexerStateRule | LexerRule>;
export interface ILexerMacros {
  [name: string]: string;
}

export interface ILexerOptions {
  ranges?: boolean;
  flex?: boolean;
  backtrack_lexer?: boolean;
  rules: RegExp[];
  macros: ILexerMacros;
  actionInclude?: () => any | string;
  startConditions?: { [name: string]: number };
  ruleConditions?: Array<string[] | null>;
  eofRules?: boolean[];
  initialState?: string;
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
  begin: (condition: string) => void;
  pushState: (condition: string) => void;
  popState: () => string;
  topState: () => string;
  stateStackSize: () => number;
  input: () => string;
  unput: (text: string) => void;
  more: () => void;
  less: (length: number) => void;
  reject: () => boolean;
  generateModule?: () => string;
}

export type LexerPerformAction = (ruleIndex: number) => string | number | undefined;

interface LexerSnapshot {
  input: string | null;
  more: boolean;
  less: boolean;
  done: boolean;
  yytext: string | null;
  match: string;
  matched: string;
  yyleng: number;
  yylineno: number;
  matches: RegExpMatchArray | null;
  location: IYYLoc | null;
  offset: number;
  line: number;
  column: number;
  tokenStartOffset: number;
  tokenStartLine: number;
  tokenStartColumn: number;
  positionStack: Array<{ offset: number; line: number; column: number }>;
  conditionStack: string[];
}

export class Lexer implements ILexer {
  done: boolean = false;
  _input: string | null = null;
  _more: boolean = false;
  yytext: string | null = null;
  rules: RegExp[] = [];
  conditionStack: string[] = ['INITIAL'];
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
  private offset: number = 0;
  private line: number = 1;
  private column: number = 0;
  private tokenStartOffset: number = 0;
  private tokenStartLine: number = 1;
  private tokenStartColumn: number = 0;
  private positionStack: Array<{ offset: number; line: number; column: number }> = [];
  private rejected: boolean = false;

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
    const input = this._input || EOF;
    const atEOF = input === EOF;
    if (atEOF) this.done = true;

    if (!this._more) {
      this.yytext = '';
      this.match = '';
      this.matches = null;
      this.yyleng = 0;
      this.tokenStartOffset = this.offset;
      this.tokenStartLine = this.line;
      this.tokenStartColumn = this.column;
      this.positionStack = [];
    }

    const candidates: Array<{ index: number; match: RegExpMatchArray }> = [];
    const collectCandidates = this.options.flex || this.options.backtrack_lexer;
    for (let i = 0; i < this.rules.length; i++) {
      if (!this.ruleIsActive(i)) continue;
      if (atEOF && !this.options.eofRules?.[i]) continue;
      const match = input.match(this.rules[i]);
      if (match && match.index === 0) {
        candidates.push({ index: i, match });
        if (!collectCandidates) break;
      }
    }
    if (this.options.flex) {
      candidates.sort((left, right) => right.match[0].length - left.match[0].length || left.index - right.index);
    }

    const initialState = this.snapshot();
    for (const candidate of candidates) {
      this.restore(initialState);
      const text = candidate.match[0];
      if (!text.length && (!atEOF || !this.options.eofRules?.[candidate.index])) {
        throw new Error('Lexical error: rule matched an empty string.');
      }

      this.consume(text);
      this.matches = candidate.match;
      this._more = false;
      this.rejected = false;
      const token = this.performAction.length >= 2
        ? (this.performAction as any).call(this, this.yy, this, candidate.index)
        : this.performAction(candidate.index);
      if (this.rejected) continue;
      return token !== undefined && token !== null && token !== '' ? token : undefined;
    }

    if (this._input === EOF) {
      return EOF;
    } else {
      this.parseError('Lexical error on line ' + (this.yylineno + 1) + '. Unrecognized text.\n' + this.showPosition(),
        { text: '', token: null, line: this.yylineno, loc: this.yylloc, expected: [], recoverable: false });
    }
    return EOF;
  }

  input(): string {
    const input = this._input || EOF;
    if (!input.length) return EOF;
    const text = input.charAt(0);
    this.consume(text);
    this._more = false;
    return text;
  }

  unput(text: string): void {
    const value = this.yytext || '';
    if (text.length > value.length) throw new RangeError('Cannot unput more text than the current match.');
    if (!text.length) return;
    this._input = text + (this._input || EOF);
    this.yytext = value.slice(0, value.length - text.length);
    this.match = this.match.slice(0, this.match.length - text.length);
    this.matched = this.matched.slice(0, this.matched.length - text.length);
    this.rewind(text.length);
    this.yyleng = this.yytext.length;
    this.updateLocation();
  }

  more(): void {
    this._more = true;
  }

  less(length: number): void {
    if (!Number.isInteger(length) || length < 0) throw new RangeError('less() requires a non-negative integer.');
    const value = this.yytext || '';
    const keep = Math.min(length, value.length);
    const removed = value.slice(keep);
    if (!removed.length) return;
    this._input = removed + (this._input || EOF);
    this.yytext = value.slice(0, keep);
    this.match = this.match.slice(0, this.match.length - removed.length);
    this.matched = this.matched.slice(0, this.matched.length - removed.length);
    this.rewind(removed.length);
    this.yyleng = this.yytext.length;
    this.updateLocation();
  }

  reject(): boolean {
    if (!this.options.backtrack_lexer) {
      throw new Error('reject() requires the backtrack_lexer option.');
    }
    this.rejected = true;
    return false;
  }

  private consume(text: string): void {
    this._input = (this._input || EOF).slice(text.length);
    this.yytext = (this.yytext || '') + text;
    this.match += text;
    this.matched += text;
    this.yyleng = this.yytext.length;
    for (let i = 0; i < text.length; i++) {
      this.positionStack.push({ offset: this.offset, line: this.line, column: this.column });
      this.offset++;
      if (text[i] === '\n') {
        this.line++;
        this.column = 0;
      } else {
        this.column++;
      }
    }
    this.yylineno = this.line - 1;
    this.updateLocation();
  }

  private rewind(length: number): void {
    for (let i = 0; i < length; i++) {
      const position = this.positionStack.pop();
      if (!position) throw new Error('Cannot rewind before the start of lexer input.');
      this.offset = position.offset;
      this.line = position.line;
      this.column = position.column;
    }
    this.yylineno = this.line - 1;
  }

  private updateLocation(): void {
    this._yylloc = {
      firstLine: this.tokenStartLine,
      firstColumn: this.tokenStartColumn,
      lastLine: this.line,
      lastColumn: this.column,
    };
    if (this.options.ranges) this._yylloc.range = [this.tokenStartOffset, this.offset];
  }

  private snapshot(): LexerSnapshot {
    return {
      input: this._input,
      more: this._more,
      less: this._less,
      done: this.done,
      yytext: this.yytext,
      match: this.match,
      matched: this.matched,
      yyleng: this.yyleng,
      yylineno: this.yylineno,
      matches: this.matches,
      location: this._yylloc ? { ...this._yylloc, range: this._yylloc.range && [...this._yylloc.range] as [number, number] } : null,
      offset: this.offset,
      line: this.line,
      column: this.column,
      tokenStartOffset: this.tokenStartOffset,
      tokenStartLine: this.tokenStartLine,
      tokenStartColumn: this.tokenStartColumn,
      positionStack: this.positionStack.slice(),
      conditionStack: this.conditionStack.slice(),
    };
  }

  private restore(snapshot: LexerSnapshot): void {
    this._input = snapshot.input;
    this._more = snapshot.more;
    this._less = snapshot.less;
    this.done = snapshot.done;
    this.yytext = snapshot.yytext;
    this.match = snapshot.match;
    this.matched = snapshot.matched;
    this.yyleng = snapshot.yyleng;
    this.yylineno = snapshot.yylineno;
    this.matches = snapshot.matches;
    this._yylloc = snapshot.location ? { ...snapshot.location, range: snapshot.location.range && [...snapshot.location.range] as [number, number] } : null;
    this.offset = snapshot.offset;
    this.line = snapshot.line;
    this.column = snapshot.column;
    this.tokenStartOffset = snapshot.tokenStartOffset;
    this.tokenStartLine = snapshot.tokenStartLine;
    this.tokenStartColumn = snapshot.tokenStartColumn;
    this.positionStack = snapshot.positionStack.slice();
    this.conditionStack = snapshot.conditionStack.slice();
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
    this.offset = 0;
    this.line = 1;
    this.column = 0;
    this.tokenStartOffset = 0;
    this.tokenStartLine = 1;
    this.tokenStartColumn = 0;
    this.positionStack = [];
    this.rejected = false;
    this._yylloc = { firstLine: 1, lastLine: 1, firstColumn: 0, lastColumn: 0 };
    if (this.options.ranges) this._yylloc.range = [0, 0];
    const initialState = this.options.initialState || 'INITIAL';
    this.validateCondition(initialState);
    this.conditionStack = [initialState];
  }

  begin(condition: string): void {
    this.validateCondition(condition);
    this.conditionStack.push(condition);
  }

  pushState(condition: string): void {
    this.begin(condition);
  }

  popState(): string {
    if (this.conditionStack.length <= 1) {
      throw new Error('Cannot pop the initial lexer state.');
    }
    return this.conditionStack.pop() as string;
  }

  topState(): string {
    return this.conditionStack[this.conditionStack.length - 1] || 'INITIAL';
  }

  stateStackSize(): number {
    return this.conditionStack.length;
  }

  private validateCondition(condition: string): void {
    if (condition !== 'INITIAL' && !Object.prototype.hasOwnProperty.call(this.options.startConditions || {}, condition)) {
      throw new Error(`Unknown lexer state: ${condition}`);
    }
  }

  private ruleIsActive(ruleIndex: number): boolean {
    const state = this.topState();
    const conditions = this.options.ruleConditions?.[ruleIndex];
    if (conditions) return conditions.includes(state);
    return state === 'INITIAL' || !(this.options.startConditions || {})[state];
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
