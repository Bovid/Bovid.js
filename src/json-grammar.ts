/** Types for serialized grammar definitions, separate from generator runtime state. */
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface JsonProductionOptions {
  prec?: string;
}

// JSON imports infer arrays rather than tuples, so these types describe the
// elements without enforcing the order or length of each serialized rule.
export type JsonProduction = string | (string | string[] | JsonProductionOptions)[];
export type JsonLexerRule = (string | string[])[];

export interface JsonLexerSettings {
  flex?: boolean;
  backtrack_lexer?: boolean;
  ranges?: boolean;
  [name: string]: JsonValue | undefined;
}

export interface JsonLexerGrammar {
  rules: JsonLexerRule[];
  macros?: { [name: string]: string };
  startConditions?: { [name: string]: number };
  initialState?: string;
  options?: JsonLexerSettings;
  actionInclude?: string;
  moduleInclude?: string;
}

export interface JsonGrammar {
  comment?: string;
  author?: string;
  lex?: JsonLexerGrammar;
  tokens?: string | string[];
  bnf?: { [name: string]: string | JsonProduction[] };
  ebnf?: { [name: string]: string | JsonProduction[] };
  operators?: string[][];
  start?: string;
  startSymbol?: string;
  parseParams?: string[];
  options?: { [name: string]: JsonValue };
  actionInclude?: string;
  moduleInclude?: string;
}