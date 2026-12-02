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

  it('matches unqualified rules in INITIAL and inclusive states, but not exclusive states', () => {
    const lexer = new LexerGenerator({
      startConditions: { inclusive: 0, exclusive: 1 },
      rules: [
        ['[a-z]+', "return 'WORD';"],
        [['exclusive'], '[a-z]+', "return 'EXCLUSIVE_WORD';"],
      ],
    }).lexer;

    lexer.setInput('hello', {});
    expect(lexer.lex()).toBe('WORD');
    lexer.setInput('hello', {});
    lexer.begin('inclusive');
    expect(lexer.stateStackSize()).toBe(2);
    expect(lexer.popState()).toBe('inclusive');
    lexer.begin('inclusive');
    expect(lexer.lex()).toBe('WORD');
    lexer.setInput('hello', {});
    lexer.begin('exclusive');
    expect(lexer.lex()).toBe('EXCLUSIVE_WORD');
  });

  it('supports wildcard rules, nested states, and reset on new input', () => {
    const lexer = new LexerGenerator({
      startConditions: { exclusive: 1 },
      rules: [
        [['*'], '\\+', "return 'PLUS';"],
        [['exclusive'], '[a-z]+', "return 'WORD';"],
      ],
    }).lexer;

    lexer.setInput('+', {});
    lexer.pushState('exclusive');
    expect(lexer.topState()).toBe('exclusive');
    expect(lexer.lex()).toBe('PLUS');
    expect(lexer.popState()).toBe('exclusive');
    expect(lexer.topState()).toBe('INITIAL');

    lexer.pushState('exclusive');
    lexer.setInput('?', {});
    expect(lexer.topState()).toBe('INITIAL');
    expect(() => lexer.begin('missing')).toThrow(/unknown.*state/i);
    expect(() => lexer.popState()).toThrow(/initial lexer state/i);
  });

  it('rejects rules referencing undeclared lexer states', () => {
    expect(() => new LexerGenerator({ rules: [[['missing'], 'a', "return 'A';"]] })).toThrow(/unknown.*state/i);
  });

  it('runs explicit end-of-input rules once', () => {
    const lexer = new LexerGenerator({ rules: [['$', "return 'EOF';"]] }).lexer;
    lexer.setInput('', {});
    expect(lexer.lex()).toBe('EOF');
    expect(lexer.lex()).toBe('');
  });

  it('propagates nested runtime settings while preserving top-level ranges', () => {
    const lexer = new LexerGenerator({
      ranges: false,
      options: { ranges: true, flex: true },
      rules: [['a', "return 'A';"]],
    }).lexer;
    lexer.setInput('a', {});

    expect(lexer.options.flex).toBe(true);
    expect(lexer.lex()).toBe('A');
    expect(lexer.yylloc.range).toBeUndefined();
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