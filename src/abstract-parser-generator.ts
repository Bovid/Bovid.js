import { ILexer, Lexer } from './lexer';
import { NonTerminal } from './non-terminal';
import { Production } from './production';
import { GeneratorAssoc, GeneratorOperator } from './generator-operator';
import { GeneratorResolution } from './generator-resolution';
import {IDictionary, IParserAction, Parser} from './parser';
import { LexerGenerator } from './lexer-generator';
import { JsonGrammar, JsonProduction } from './json-grammar';

export interface IPrecedenceSpecific extends String {
  prec?: string;
}

export interface IGrammar extends Omit<JsonGrammar, 'bnf'> {
  bnf: NonNullable<JsonGrammar['bnf']>;
  operator?: string[];
  startConditions?: { [name: string]: number };
  go?(r: string, B: string[]): number;
}

export interface IOptions {
  debug?: boolean;
  type?: string;
  noDefaultResolve?: boolean;
  moduleName?: string;
  moduleMain?: string;
  moduleType?: string;
  'token-stack'?: boolean;
  [option: string]: unknown;
}

export interface IYYOptions {
  ebnf: boolean;
  flex: boolean;
}

export interface IYY {
  depth?: number;
  options?: IYYOptions;
  parseError?: Error;
  lexer?: any;
  parser?: any;
  actionInclude?: number;
  freshLine?: boolean;
  xed?: boolean;
  ruleSection?: boolean;
  addDeclaration?: (target: any, declaration: any) => void;
  lexComment?: () => {};
  lexAction?: () => {};
  prepareString?: () => {};
}

export interface ISymbol<T> {
  $accept?: number;
  [index: number]: T | undefined;
  unshift(...value: T[]): number;
  push(...value: T[]): number;
  forEach(iterator: (value: T, index: number) => void): void;
}

export interface IObjectSymbol {
  $accept?: number;
  [index: string]: any;
}

export interface ITable<T> {
  [key: string]: T
}

export type ParserPerformAction = () => {}

export abstract class AbstractParserGenerator<OutputType, GrammarType extends IGrammar> {
  debugCB?: (msg: string) => void;
  operators: { [key: string]: GeneratorOperator } = {};
  productions: Production[] = [];
  productions_: Array<number | number[]> = [];
  conflicts: number = 0;
  resolutions: GeneratorResolution[] = [];
  options: IOptions;
  parseParams: string[] = [];
  yy: IYY;
  actionGroups: { [action: string]: string[] } = {};
  nonTerminals: { [terminal: string]: NonTerminal } = {};
  symbolId: number = 0;
  symbols: ISymbol<string> = [];
  symbols_: IObjectSymbol = {};
  hasErrorRecovery: boolean = false;
  terminals: string[] = [];
  terminals_: ITable<any> = {};
  actionInclude: string = '';
  moduleInclude: string;
  DEBUG: boolean;
  startSymbol: string = '';
  EOF: string = '$end';
  Parser: typeof Parser = Parser;
  LexerGenerator: typeof LexerGenerator = LexerGenerator;
  parser: Parser<OutputType>;
  lexer!: ILexer;
  grammar: GrammarType;
  
  constructor(grammar: GrammarType, opt: any = null, debugCB?: (msg: string) => void) {
    if (typeof debugCB === 'function') {
      this.debugCB = debugCB;
    }

    this.grammar = grammar;
    const options = { ...grammar.options, ...opt };
    this.options = options;
    if (grammar.parseParams) {
      this.parseParams = grammar.parseParams;
    }
    this.yy = {}; // accessed as yy free variable in the parser/lexer actions

    // source included in semantic action execution scope
    if (grammar.actionInclude) {
      if (typeof grammar.actionInclude === 'function') {
        this.actionInclude = String(grammar.actionInclude)
          .replace(/^\s*function \(\) \{/, '')
          .replace(/\}\s*$/, '');
      } else {
        this.actionInclude = grammar.actionInclude;
      }
    }
    this.moduleInclude = grammar.moduleInclude || '';
    this.actionInclude = [this.moduleInclude, this.actionInclude].filter(Boolean).join('\n');

    this.DEBUG = options.debug || false;
    this.parser = this.processGrammar();
  }

  processGrammar(): Parser<OutputType> {
    if (typeof this.debugCB === 'function') {
      this.debugCB('Processing grammar.');
    }

    const { grammar } = this;
    let bnf = grammar.bnf,
      tokens = grammar.tokens;

    this.nonTerminals = {};
    this.productions = [];
    this.productions_ = [0];
    this.symbols_ = {};
    this.terminals = [];
    this.terminals_ = {};
    this.actionGroups = {};

    // TODO: move
    if (!grammar.bnf && grammar.ebnf) {
      const { transform } = require('./ebnf-parser/ebnf-transform');
      bnf = grammar.bnf = transform(grammar.ebnf);
    }

    if (tokens) {
      if (typeof tokens === 'string') {
        tokens = tokens.trim().split(' ');
      } else {
        tokens = tokens.slice(0);
      }
    }

    this.symbols = [];

    // calculate precedence of operators
    this.operators = AbstractParserGenerator.processOperators(grammar.operators);

    // build productions from cfg
    if (typeof this.debugCB === 'function') {
      if (tokens && this.terminals.length !== tokens.length) {
        this.debugCB('Warning: declared tokens differ from tokens found in rules.');
        this.debugCB(this.terminals.join(','));
        this.debugCB(JSON.stringify(tokens));
      }
    }

    const parserDictionary = this.buildParserDictionary(bnf);
    // augment the grammar
    this.augmentGrammar(grammar);
    this.lexer = new this.LexerGenerator(grammar.lex || { rules: [], macros: {} }, this.terminals_).lexer;
    const parserPerformAction = this.buildParserPerformAction(this.actionGroups);
    return new this.Parser<OutputType>(parserPerformAction, this.lexer, parserDictionary);
  }

  augmentGrammar(grammar: GrammarType) {
    if (this.productions.length === 0) {
      throw new Error('Grammar error: must have at least one rule.');
    }
    // use specified start symbol, or default to first user defined production
    this.startSymbol = grammar.start || grammar.startSymbol || this.productions[0].symbol;
    if (!this.nonTerminals[this.startSymbol]) {
      throw new Error('Grammar error: startSymbol must be a non-terminal found in your grammar.');
    }

    // augment the grammar
    const acceptProduction = new Production('$accept', [this.startSymbol, '$end'], 0);
    this.productions.unshift(acceptProduction);

    // prepend parser tokens
    this.symbols.unshift('$accept', this.EOF);
    this.symbols_.$accept = 0;
    this.symbols_[this.EOF] = 1;
    this.terminals.unshift(this.EOF);
    this.terminals_[1] = this.EOF;

    this.nonTerminals.$accept = new NonTerminal('$accept', [acceptProduction]);

    // add follow $ to start symbol
    (this.nonTerminals[this.startSymbol] as NonTerminal).follows.push(this.EOF);

    const debugCB = this.debugCB;
    if (typeof debugCB === 'function') {
      this.symbols.forEach((sym, i) => {
        debugCB(sym + '(' + i + ')');
      });
    }
  }

    // set precedence and associativity of operators
  static processOperators(ops?: string[][]): { [key: string]: GeneratorOperator } {
    if (!ops) return {};
    const operators: { [key: string]: GeneratorOperator } = {};
    for (let i = 0, k, prec; prec = ops[i]; i++) {
      for (k=1;k < prec.length;k++) {
        operators[prec[k]] = new GeneratorOperator(i+1, prec[0] as GeneratorAssoc);
      }
    }
    return operators;
  }

  // Was buildProductions
  buildParserPerformAction(actionGroups: { [action: string]: string[] }): (parserAction: IParserAction<OutputType>) => OutputType | undefined {
    let actions = [
      '/* this == yyval */',
      this.actionInclude || '',
      'var $0 = $$.length - 1;',
      'switch (yystate) {'
    ];

    for (let action in actionGroups) {
      if (actionGroups.hasOwnProperty(action)) {
        actions.push(actionGroups[action].join(' '), action, 'break;');
      }
    }
    actions.push('}');

    const parameters = [
      'yytext',
      'yyleng',
      'yylineno',
      'yy',
      'yystate' /* action[1] */,
      '$$' /* vstack */,
      '_$' /* lstack */
    ];
    if (this.parseParams) {
      this.parseParams.forEach((param: string) => parameters.push(param));
    }

    const actionsBody = actions.join('\n')
      .replace(/YYABORT/g, 'return false')
      .replace(/YYACCEPT/g, 'return true');
    const performAction = new Function(...parameters, actionsBody);
    return (action: IParserAction<OutputType>) => performAction.call(
      action.yyval,
      action.yytext,
      action.yyleng,
      action.yylineno,
      action.yy,
      action.action,
      action.vstack,
      action.lstack,
      ...(action.parseParams || []),
    );
  }

  buildParserDictionary(bnf: NonNullable<JsonGrammar['bnf']>): IDictionary {
    this.symbolId = 1;

    this.hasErrorRecovery = false; // has error recovery

    // add error symbol; will be third symbol, or '2' ($accept, $end, error)
    this.addSymbol('error');

    for (const symbol in bnf) {
      if (!bnf.hasOwnProperty(symbol)) continue;

      this.addSymbol(symbol);
      this.nonTerminals[symbol] = new NonTerminal(symbol);
    }

    for (const symbol in bnf) {
      if (!bnf.hasOwnProperty(symbol)) continue;

      const unparsedProds = bnf[symbol];
      let prods: JsonProduction[];
      if (typeof unparsedProds === 'string') {
        prods = unparsedProds.split(/\s*\|\s*/g);
      } else {
        prods = unparsedProds.slice(0);
      }

      for (let i = 0; i < prods.length; i++) {
        this.buildProduction(symbol, prods[i]);
      }
    }

    for (const symbol in this.symbols_) {
      if (!this.symbols_.hasOwnProperty(symbol)) continue;
      if (!this.nonTerminals[symbol]) {
        this.terminals.push(symbol);
        this.terminals_[this.symbols_[symbol]] = symbol;
      }
    }
    return {
      symbols_: this.symbols_,
      productions_: this.productions_,
      terminals_: this.terminals_
    };
  }

  buildProduction(symbol: string, handle: JsonProduction) {
    let r: Production | null = null, rhs: string[], i;
    if (Array.isArray(handle)) {
      if ((typeof handle[0] !== 'string' &&
            (!Array.isArray(handle[0]) || !handle[0].every(part => typeof part === 'string'))) ||
          handle.length > 3 ||
          (handle[1] !== undefined && typeof handle[1] !== 'string' &&
            (typeof handle[1] !== 'object' || handle[1] === null || Array.isArray(handle[1]))) ||
          (handle[2] !== undefined && (typeof handle[1] !== 'string' ||
            typeof handle[2] !== 'object' || handle[2] === null || Array.isArray(handle[2])))) {
        throw new Error(`Invalid production for ${symbol}.`);
      }
      rhs = typeof handle[0] === 'string' ?
        (handle[0].trim() ? handle[0].trim().split(/\s+/) : []) : handle[0].slice();

      for (i=0; i<rhs.length; i++) {
        if (rhs[i] === 'error') this.hasErrorRecovery = true;
        const name = rhs[i].replace(/\[[a-zA-Z_][a-zA-Z0-9_-]*\]/g, '');
        if (!this.symbols_[name]) {
          this.addSymbol(name);
        }
      }

      if (typeof handle[1] === 'string' || handle.length === 3) {
        // semantic action specified
        const label = `case ${this.productions.length + 1}:`;
        let action = handle[1] as string;

        // replace named semantic values ($nonterminal)
        if (action.match(/[$@][a-zA-Z][a-zA-Z0-9_]*/)) {
          const count: { [key: string]: number } = {};
          const names: { [key: string]: number } = {};
          for (i = 0; i < rhs.length; i++) {
            // check for aliased names, e.g., id[alias]
            const match = rhs[i].match(/\[[a-zA-Z][a-zA-Z0-9_-]*\]/);
            let rhs_i:string;
            if (match) {
              rhs_i = match[0].substr(1, match[0].length-2);
              rhs[i] = rhs[i].substr(0, rhs[i].indexOf('['));
            } else {
              rhs_i = rhs[i];
            }

            if (names[rhs_i]) {
              names[rhs_i + (++count[rhs_i]).toString()] = i+1;
            } else {
              names[rhs_i] = i + 1;
              names[rhs_i + '1'] = i + 1;
              count[rhs_i] = 1;
            }
          }
          action = action
            .replace(/\$([a-zA-Z][a-zA-Z0-9_]*)/g, (str, pl) => {
              return names[pl] ? '$'+names[pl] : str;
            })
            .replace(/@([a-zA-Z][a-zA-Z0-9_]*)/g, (str, pl) => {
              return names[pl] ? '@'+names[pl] : str;
            });
        }
        action = action
        // replace references to $$ with this.$, and @$ with this._$
          .replace(/([^'"])\$\$|^\$\$/g, '$1this.$')
          .replace(/@[0$]/g, 'this._$')

          // replace semantic value references ($n) with stack value (stack[n])
          .replace(/\$(-?\d+)/g, (_, n) => {
            return '$$[$0' + (parseInt(n, 10) - rhs.length || '') + ']';
          })
          // same as above for location references (@n)
          .replace(/@(-?\d+)/g, (_, n) => {
            return '_$[$0' + (n - rhs.length || '') + ']';
          });
        if (action in this.actionGroups) {
          this.actionGroups[action].push(label);
        } else {
          this.actionGroups[action] = [label];
        }

        // done with aliases; strip them.
        rhs = rhs.map((e, i) => { return e.replace(/\[[a-zA-Z_][a-zA-Z0-9_-]*\]/g, '') });
        r = new Production(symbol, rhs, this.productions.length + 1);
        // precedence specified also
        const pSpec = handle[2];
        if (pSpec && typeof pSpec !== 'string' && !Array.isArray(pSpec) && pSpec.prec && this.operators[pSpec.prec]) {
          r.precedence = this.operators[pSpec.prec].precedence;
        }
      } else {
        // no action -> don't care about aliases; strip them.
        rhs = rhs.map((e, i) => { return e.replace(/\[[a-zA-Z_][a-zA-Z0-9_-]*\]/g, '') });
        // only precedence specified
        r = new Production(symbol, rhs, this.productions.length + 1);
        const pSpec = handle[1];
        if (pSpec && typeof pSpec !== 'string' && !Array.isArray(pSpec) && pSpec.prec && this.operators[pSpec.prec]) {
          r.precedence = this.operators[pSpec.prec].precedence;
        }
      }
    } else if (typeof handle === 'string') {
      // no action -> don't care about aliases; strip them.
      handle = handle.replace(/\[[a-zA-Z_][a-zA-Z0-9_-]*\]/g, '');
      rhs = handle.trim() ? handle.trim().split(/\s+/) : [];
      for (i=0; i<rhs.length; i++) {
        if (rhs[i] === 'error') this.hasErrorRecovery = true;
        if (!this.symbols_[rhs[i]]) {
          this.addSymbol(rhs[i]);
        }
      }
      r = new Production(symbol, rhs, this.productions.length + 1);
    }
    if (!r) {
      throw new Error('Production not set');
    }
    if (r.precedence === 0) {
      // set precedence
      for (i = r.handle.length-1; i >= 0; i--) {
        if (!(r.handle[i] in this.nonTerminals) && r.handle[i] in this.operators) {
          r.precedence = this.operators[r.handle[i]].precedence;
          break;
        }
      }
    }

    this.productions.push(r);
    this.productions_.push(
      [
        this.symbols_[r.symbol],
        r.handle[0] === '' ? 0 : r.handle.length
      ]
    );
    const nonTerminal = this.nonTerminals[symbol] as NonTerminal;
    nonTerminal.productions.push(r);

    return {
      nonTerminal,
      productions: this.productions,
      productions_: this.productions_,
    };
  }

  addSymbol(s: string | number) {
    if (typeof s === 'number') {
      s = s.toString();
    }
    if (typeof s !== 'undefined' && !this.symbols_[s]) {
      this.symbols_[s] = ++this.symbolId;
      this.symbols.push(s);
    }
  }
}
