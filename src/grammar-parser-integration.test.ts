import { BnfParser } from './bnf-parser';
import { EbnfParser } from './ebnf-parser';
import { LexParser } from './lex-parser';

describe('bundled grammar parsers', () => {
  it('parses BNF into a grammar object', () => {
    expect(new BnfParser().parse('%% test: foo bar | baz ;')).toEqual({
      bnf: { test: ['foo bar', 'baz'] },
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

  it('transforms EBNF productions through the BNF parser runtime', () => {
    const result = new BnfParser().parse('%ebnf\n%%\ntop: word*;') as any;
    expect(result.bnf.top[0]).toMatch(/^top_repetition/);
    expect(result.bnf).toHaveProperty(result.bnf.top[0]);
  });

  it('parses embedded lexer declarations', () => {
    expect(new BnfParser().parse("%lex\n%%\n'foo' return 'foo';\n/lex\n%% test: foo;")).toEqual({
      lex: { rules: [['foo\\b', "return 'foo';"]] },
      bnf: { test: ['foo'] },
    });
  });

  it('restores grammar state after nested action braces', () => {
    expect(new BnfParser().parse('%% test: foo { node({}); }; hello: world;')).toEqual({
      bnf: { test: [['foo', ' node({}); ']], hello: ['world'] },
    });
  });
});