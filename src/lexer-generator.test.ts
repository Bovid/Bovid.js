import { LexerGenerator, JsonLexerOptions } from './lexer-generator';

describe('LexerGenerator', () => {
  it('compiles JSON rules and runs actions against the runtime lexer', () => {
    const options: JsonLexerOptions = {
      macros: { digit: '[0-9]', number: '{digit}+' },
      actionInclude: 'const suffix = "!";',
      rules: [
        ['\\s+', ''],
        ['{number}', 'yytext = yytext + suffix; yy.seen = yyleng; return "NUMBER";'],
        ['[a-z]+', "return 'WORD';"],
      ],
    };
    const generator = new LexerGenerator(options, { NUMBER: 3 });
    const yy: { seen?: number } = {};
    generator.lexer.setInput('  123 abc', yy);
    expect(generator.lexer.lex()).toBe(3);
    expect(generator.lexer.yytext).toBe('123!');
    expect(yy.seen).toBe(3);
    expect(generator.lexer.lex()).toBe('WORD');
    expect(generator.lexer.lex()).toBe('');
    expect(options.macros).toEqual({ digit: '[0-9]', number: '{digit}+' });
  });

  it('groups macro alternatives and detects recursive macros', () => {
    const lexer = new LexerGenerator({ macros: { choice: 'a|b' }, rules: [['{choice}c', "return 'MATCH';"]] }).lexer;
    lexer.setInput('ac', {});
    expect(lexer.lex()).toBe('MATCH');
    lexer.setInput('bc', {});
    expect(lexer.lex()).toBe('MATCH');
    expect(() => new LexerGenerator({ macros: { a: '{b}', b: '{a}' }, rules: [] })).toThrow(/recursive/i);
  });

  it('rejects lexer states which the runtime does not support', () => {
    expect(() => new LexerGenerator({ rules: [[['INITIAL'], 'a', "return 'A';"]] })).toThrow(/state/i);
  });

  it('does not expand escaped macros or references inside character classes', () => {
    const lexer = new LexerGenerator({ macros: { a: 'z' }, rules: [
      ['\\{a\\}', "return 'LITERAL';"],
      ['[{a}]+', "return 'CLASS';"],
    ] }).lexer;
    lexer.setInput('{a}aa', {});
    expect(lexer.lex()).toBe('LITERAL');
    expect(lexer.lex()).toBe('CLASS');
  });
});