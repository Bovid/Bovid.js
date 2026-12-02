import { ILexerMacros, ILexerOptions, Lexer, LexerPerformAction } from './lexer';
import { ITerminals } from './parser';
import { JsonLexerGrammar } from './json-grammar';

export type JsonLexerRule = [string, string] | [string[], string, string];

export interface JsonLexerOptions {
  rules: JsonLexerRule[];
  macros?: ILexerMacros;
  ranges?: boolean;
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
  private yy: object = {};

  constructor(options: JsonLexerOptions | ILexerOptions | JsonLexerGrammar, tokens: ITerminals = {}) {
    // ILexerOptions currently describes runtime rules differently from JSON rules.
    this.options = options as unknown as JsonLexerOptions;
    this.rules = this.buildRules(this.options.rules, this.options.macros || {});
    const runtimeOptions = { ...options, macros: options.macros || {}, rules: this.rules } as unknown as ILexerOptions;
    this.lexer = new this.Lexer(this.buildPerformAction(tokens), runtimeOptions);
    const setInput = this.lexer.setInput.bind(this.lexer);
    this.lexer.setInput = (input, yy) => {
      this.yy = yy;
      setInput(input, yy);
    };
  }

  buildPerformAction(tokens: ITerminals): LexerPerformAction {
    const actions = this.options.rules.map((rule, i) => {
      if (rule.length !== 2 || typeof rule[0] !== 'string' || typeof rule[1] !== 'string') {
        throw new Error(`Unsupported lexer state or invalid rule at index ${i}.`);
      }
      return `case ${i}: {\n${rule[1]}\n}\nbreak;`;
    });
    // Actions are executable JavaScript supplied by the grammar, not sandboxed code.
    const perform = new Function('yy', 'yy_', 'ruleIndex',
      `with (yy_) {\n${this.options.actionInclude || ''}\nswitch (ruleIndex) {\n${actions.join('\n')}\n}\n}`) as
      (this: Lexer, yy: object, lexer: Lexer, ruleIndex: number) => string | number | undefined;
    return (ruleIndex: number) => {
      const token = perform.call(this.lexer, this.yy, this.lexer, ruleIndex);
      const result = typeof token === 'string' && Object.prototype.hasOwnProperty.call(tokens, token)
        ? tokens[token] : token;
      // LexerPerformAction currently excludes numeric parser tokens, although the runtime passes them through.
      return result as string | undefined;
    };
  }

  buildRules(rules: JsonLexerRule[], macros: ILexerMacros = {}): RegExp[] {
    const expanded = this.prepareMacros(macros);
    return rules.map((rule, i) => {
      if (rule.length !== 2 || typeof rule[0] !== 'string' || typeof rule[1] !== 'string') {
        throw new Error(`Unsupported lexer state or invalid rule at index ${i}.`);
      }
      const pattern = replaceMacros(rule[0], name =>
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
