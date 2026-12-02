import { ILexerMacros, ILexerOptions, Lexer, LexerPerformAction } from './lexer';
import { ITerminals } from './parser';
import { JsonLexerGrammar, JsonLexerSettings } from './json-grammar';

export type JsonLexerRule = [string, string] | [string[], string, string];

export interface JsonLexerOptions {
  rules: JsonLexerRule[];
  macros?: ILexerMacros;
  startConditions?: { [name: string]: number };
  initialState?: string;
  ranges?: boolean;
  options?: JsonLexerSettings;
  actionInclude?: string;
}

function replaceMacros(pattern: string, resolve: (name: string) => string | undefined): string {
  let result = '';
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === '\\' && i + 1 < pattern.length) {
      result += char + pattern[++i];
    } else if (char === '[' && !inClass) {
      inClass = true;
      result += char;
    } else if (char === ']' && inClass) {
      inClass = false;
      result += char;
    } else if (char === '{' && !inClass) {
      const match = /^\{([a-zA-Z_][a-zA-Z0-9_]*)\}/.exec(pattern.slice(i));
      const value = match && resolve(match[1]);
      if (match && value !== undefined) {
        result += `(?:${value})`;
        i += match[0].length - 1;
      } else {
        result += char;
      }
    } else {
      result += char;
    }
  }
  return result;
}

export class LexerGenerator {
  Lexer: typeof Lexer = Lexer;
  lexer: Lexer;
  options: JsonLexerOptions;
  rules: RegExp[];
  private ruleConditions: Array<string[] | null> = [];
  private eofRules: boolean[] = [];
  private yy: object = {};

  constructor(options: JsonLexerOptions | ILexerOptions | JsonLexerGrammar, tokens: ITerminals = {}) {
    // ILexerOptions currently describes runtime rules differently from JSON rules.
    const lexerOptions = options as unknown as JsonLexerOptions;
    const startConditions = { ...(lexerOptions.startConditions || {}) };
    if (!Object.prototype.hasOwnProperty.call(startConditions, 'INITIAL')) startConditions.INITIAL = 0;
    Object.keys(startConditions).forEach(name => {
      if (startConditions[name] !== 0 && startConditions[name] !== 1) {
        throw new Error(`Invalid lexer state flag for ${name}.`);
      }
    });
    if (lexerOptions.initialState && !Object.prototype.hasOwnProperty.call(startConditions, lexerOptions.initialState)) {
      throw new Error(`Unknown initial lexer state: ${lexerOptions.initialState}`);
    }
    this.options = { ...lexerOptions, startConditions };
    this.rules = this.buildRules(this.options.rules, this.options.macros || {}, startConditions);
    const { options: runtimeSettings, ...lexerRuntimeOptions } = this.options;
    const runtimeOptions = {
      ...runtimeSettings,
      ...lexerRuntimeOptions,
      ranges: this.options.ranges ?? this.options.options?.ranges,
      macros: this.options.macros || {},
      rules: this.rules,
      ruleConditions: this.ruleConditions,
      eofRules: this.eofRules,
    } as unknown as ILexerOptions;
    this.lexer = new this.Lexer(this.buildPerformAction(tokens), runtimeOptions);
    const setInput = this.lexer.setInput.bind(this.lexer);
    this.lexer.setInput = (input, yy) => {
      this.yy = yy;
      setInput(input, yy);
    };
  }

  buildPerformAction(tokens: ITerminals): LexerPerformAction {
    const actions = this.options.rules.map((rule, i) => {
      const action = rule.length === 2 ? rule[1] : rule.length === 3 ? rule[2] : undefined;
      if (typeof action !== 'string') throw new Error(`Invalid lexer rule at index ${i}.`);
      return `case ${i}: {\n${action}\n}\nbreak;`;
    });
    // Actions are executable JavaScript supplied by the grammar, not sandboxed code.
    const perform = new Function('yy', 'yy_', 'ruleIndex',
      `with (yy_) {\n${this.options.actionInclude || ''}\nswitch (ruleIndex) {\n${actions.join('\n')}\n}\n}`) as
      (this: Lexer, yy: object, lexer: Lexer, ruleIndex: number) => string | number | undefined;
    return (ruleIndex: number) => {
      const token = perform.call(this.lexer, this.yy, this.lexer, ruleIndex);
      const result = typeof token === 'string' && Object.prototype.hasOwnProperty.call(tokens, token)
        ? tokens[token] : token;
      return result as string | number | undefined;
    };
  }

  buildRules(
    rules: JsonLexerRule[],
    macros: ILexerMacros = {},
    startConditions: { [name: string]: number } = this.options.startConditions || { INITIAL: 0 },
  ): RegExp[] {
    const expanded = this.prepareMacros(macros);
    this.ruleConditions = [];
    this.eofRules = [];
    return rules.map((rule, i) => {
      let conditions: string[] | null = null;
      let sourcePattern: string;
      if (rule.length === 2 && typeof rule[0] === 'string' && typeof rule[1] === 'string') {
        sourcePattern = rule[0];
      } else if (rule.length === 3 && Array.isArray(rule[0]) && rule[0].every(state => typeof state === 'string') &&
          typeof rule[1] === 'string' && typeof rule[2] === 'string') {
        const names = rule[0] as string[];
        if (names.includes('*')) {
          conditions = Object.keys(startConditions);
        } else {
          conditions = names.slice();
          conditions.forEach(name => {
            if (!Object.prototype.hasOwnProperty.call(startConditions, name)) {
              throw new Error(`Unknown lexer state in rule ${i}: ${name}`);
            }
          });
        }
        sourcePattern = rule[1] as string;
      } else {
        throw new Error(`Invalid lexer rule at index ${i}.`);
      }
      this.ruleConditions.push(conditions);
      this.eofRules.push(sourcePattern === '$');
      const pattern = replaceMacros(sourcePattern, name =>
        Object.prototype.hasOwnProperty.call(expanded, name) ? expanded[name] : undefined);
      return new RegExp(`^(?:${pattern})`);
    });
  }

  prepareMacros(macros: ILexerMacros): ILexerMacros {
    const expanded: ILexerMacros = Object.create(null);
    const visiting = new Set<string>();
    const expand = (name: string): string => {
      if (Object.prototype.hasOwnProperty.call(expanded, name)) return expanded[name];
      if (visiting.has(name)) throw new Error(`Recursive lexer macro: ${name}`);
      visiting.add(name);
      const value = replaceMacros(macros[name], dependency =>
        Object.prototype.hasOwnProperty.call(macros, dependency) ? expand(dependency) : undefined);
      visiting.delete(name);
      expanded[name] = value;
      return value;
    };
    Object.keys(macros).forEach(expand);
    return expanded;
  }
}
