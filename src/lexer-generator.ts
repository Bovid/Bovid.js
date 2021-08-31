import {
  ILexerOptions,
  Lexer,
  ILexerMacros,
  LexerPerformAction,
  LexerRules,
} from './lexer';

import { ITerminals } from './parser';

export class LexerGenerator {
  Lexer: typeof Lexer = Lexer;
  lexer: Lexer;
  options: ILexerOptions;
  rules: LexerRules;

  constructor(options: ILexerOptions, tokens: ITerminals) {
    this.options = options;
    this.rules = this.buildRules(this.options.rules, this.options.macros);
    this.lexer = new this.Lexer(this.buildPerformAction(tokens), {...options, rules: this.rules });
  }

  buildPerformAction(tokens: ITerminals): LexerPerformAction {
    const { actionInclude, rules, macros } = this.options || {};
    const toks: { [token: string]: string } = {};

    for (const tok in tokens) {
      if (!tokens.hasOwnProperty(tok)) continue;
      toks[tokens[tok]] = tok;
    }

    let body = [actionInclude || '', this.preparePerformActionBody(rules, macros, tokens && toks).join('\n')].join('\n');
    'yytext yyleng yylineno'.split(' ').forEach(function (yy) {
      body = body.replace(new RegExp(`(${yy})`, 'g'), 'yy_.$1');
    });

    return Function('yy', 'yy_', body) as LexerPerformAction;
  }

  buildRules(rules: LexerRules, macros: ILexerMacros): LexerRules {
    const newRules: LexerRules = [];

    if (macros) {
      macros = this.prepareMacros(macros);
    }

    for (let i = 0; i < rules.length; i++) {
      let m = rules[i][0];
      for (const k in macros) {
        if (macros.hasOwnProperty(k) && typeof m === 'string') {
          m = m.split(`{${k}}`).join(macros[k]);
        }
      }
      if (typeof m === 'string') {
        m = new RegExp("^"+m);
      }
      newRules.push(m);
      if (typeof rules[i][1] === 'function') {
        rules[i][1] = String(rules[i][1]).replace(/^\s*function \(\) \{/, '').replace(/\}\s*$/, '');
      }
    }

    return newRules;
  }

  // expand macros and convert matchers to RegExp's
  preparePerformActionBody(rules: LexerRules, macros: ILexerMacros, tokens: { [token: string]: string }): string[] {
    const actions = ['switch(arguments[2]) {'];

    for (let i = 0; i < rules.length; i++) {
      let action = rules[i][1];
      if (tokens && action.match(/return '[^']+'/)) {
        action = action.replace(/return '([^']+)'/, (str: string, pl: string) => {
          return `return ${(tokens[pl] ? tokens[pl] : `'${pl}'`)}`;
        });
      }
      actions.push(`case ${i}:${action}\n;break;`);
    }
    actions.push('}');

    return actions;
  }

  // expand macros within macros
  prepareMacros(macros: ILexerMacros): ILexerMacros {
    let cont = true;
    let m: string;
    let i: string;
    let k: string;
    let mnew: string;
    while (cont) {
      cont = false;
      for (i in macros) {
        if (!macros.hasOwnProperty(i)) continue;
        m = macros[i];
        for (k in macros) {
          if (!macros.hasOwnProperty(k)) continue;
          if (i === k) continue;
          mnew = m.split(`{${k}}`).join(macros[k]);
          if (mnew !== m) {
            cont = true;
            macros[i] = mnew;
          }
        }
      }
    }
    return macros;
  }
}
