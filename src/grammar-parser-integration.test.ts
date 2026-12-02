import { BnfParser } from './bnf-parser';
import { EbnfParser } from './ebnf-parser';
import { LexParser } from './lex-parser';

describe('bundled grammar parsers', () => {
  it('parses BNF into a grammar object', () => {
    expect(new BnfParser().parse('%% test: foo bar | baz ;')).toEqual({
      bnf: { test: ['foo bar', 'baz'] },
    });
  });

  it('preserves duplicate and nullable BNF alternatives', () => {
    expect(new BnfParser().parse('%% test: foo | ; test: bar;')).toEqual({
      bnf: { test: ['foo', '', 'bar'] },
    });
  });

  it('records start and precedence declarations alongside actions', () => {
    expect(new BnfParser().parse('%start test\n%token foo bar\n%left PLUS\n%%\ntest: foo {return $1;} | bar %prec PLUS ;')).toEqual({
      start: 'test',
      operators: [['left', 'PLUS']],
      bnf: { test: [['foo', 'return $1;'], ['bar', { prec: 'PLUS' }]] },
    });
  });

  it('parses the bundled EBNF expression grammar', () => {
    expect(new EbnfParser().parse('word*')).toEqual([['*', ['symbol', 'word']]]);
  });

  it('parses lexer specifications using helpers from moduleInclude', () => {
    expect(new LexParser().parse('D [0-9]\n%%\n{D}"ohhai" {print(9);}\n"{" return \'{\';'))
      .toEqual({
        macros: { D: '[0-9]' },
        rules: [
          ['{D}ohhai\\b', 'print(9);'],
          ['\\{', "return '{';"],
        ],
      });
  });

  it('preserves lexer action includes and multiline action bodies', () => {
    expect(new LexParser().parse('\nRULE [0-9]\n\n%{\n hi <stuff> \n%}\n%%\n"["[^\\]]"]" %{\nreturn true;\n%}\n'))
      .toEqual({
        macros: { RULE: '[0-9]' },
        actionInclude: '\n hi <stuff> \n',
        rules: [['\\[[^\\]]\\]', '\nreturn true;\n']],
      });
  });

  it('transforms EBNF productions through the BNF parser runtime', () => {
    const result = new BnfParser().parse('%ebnf\n%%\ntop: word*;') as any;
    expect(result.bnf.top[0]).toMatch(/^top_repetition/);
    expect(result.bnf).toHaveProperty(result.bnf.top[0]);
  });

  it('transforms EBNF quantifiers, grouped alternatives, and aliases', () => {
    const result = new BnfParser().parse(
      '%ebnf\n%%\ntop: word*[items] word+[required] word?[optional] (word | other)[choice];',
    ) as any;

    expect(result.bnf).toEqual({
      top: ['items required optional choice'],
      items: [['', '$$ = [];'], ['items word', '$1.push($2);']],
      required: [['word', '$$ = [$1];'], ['required word', '$1.push($2);']],
      optional: ['', 'word'],
      choice: ['word', 'other'],
    });
  });

  it('parses embedded lexer declarations', () => {
    expect(new BnfParser().parse("%lex\n%%\n'foo' return 'foo';\n/lex\n%% test: foo;")).toEqual({
      lex: { rules: [['foo\\b', "return 'foo';"]] },
      bnf: { test: ['foo'] },
    });
  });

  it('preserves inclusive, exclusive, and wildcard lexer conditions', () => {
    expect(new LexParser().parse('%s TEST TEST2\n%x EAT\n%%\n"enter-test" {this.begin(\'TEST\');}\n<TEST,EAT>"x" {return \'T\';}\n<*>"z" {return \'Z\';}\n<TEST>"y" {this.begin(\'INITIAL\'); return \'TY\';}')).toEqual({
      startConditions: { TEST: 0, TEST2: 0, EAT: 1 },
      rules: [
        ['enter-test\\b', "this.begin('TEST');"],
        [['TEST', 'EAT'], 'x\\b', "return 'T';"],
        [['*'], 'z\\b', "return 'Z';"],
        [['TEST'], 'y\\b', "this.begin('INITIAL'); return 'TY';"],
      ],
    });
  });

  it('restores grammar state after nested action braces', () => {
    expect(new BnfParser().parse('%% test: foo { node({}); }; hello: world;')).toEqual({
      bnf: { test: [['foo', ' node({}); ']], hello: ['world'] },
    });
  });
});