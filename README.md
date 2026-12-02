Bovid.js (a fork of Jison for performance, Jison is mentioned below until Bovid.js gets its first release)
=====
* [issues](http://github.com/zaach/jison/issues)
* [discuss](mailto:jison@librelist.com)

[![build status](https://secure.travis-ci.org/zaach/jison.png)](http://travis-ci.org/zaach/jison)

An API for creating parsers in JavaScript
-----------------------------------------

The TypeScript API creates in-memory parsers from JSON grammar definitions. It supports LR(0), SLR, LR(1), LALR, and LL(1) parser algorithms.

Semantic actions are evaluated when the parser processes input. The legacy command-line and standalone source-generation workflow are not exposed by the current TypeScript entry point.

Installation
------------
Bovid.js can be installed for [Node](http://nodejs.org) using [`npm`](http://github.com/isaacs/npm/).

### Development requirements

Use Node.js 24 or newer. To install the locked dependencies, compile the public TypeScript entry point, and run the test suite:

```text
npm ci
npm run build
npm test
```

### Using the TypeScript API

The package exports an in-memory parser generator and the bundled BNF, EBNF, and lexer-spec parsers. For example:

```js
const { generate } = require('bovid');

const parser = generate({
  lex: {
    rules: [
      ['\\s+', ''],
      ['[0-9]+', "return 'NUMBER';"],
      ['\\+', "return '+';"],
    ],
  },
  bnf: {
    start: [['expression', 'return $1;']],
    expression: [
      ['expression + NUMBER', '$$ = $1 + Number($3);'],
      ['NUMBER', '$$ = Number($1);'],
    ],
  },
}, { type: 'slr' });

console.log(parser.parse('12 + 30')); // 42
```

Supported parser types are `lr0`, `slr`, `lr` (canonical LR(1)), `lalr`, and `ll` (LL(1)). The current TypeScript API returns an in-memory parser; the legacy CLI and standalone source-generation workflow are not exposed by this entry point.

Grammars may declare `parseParams` as an array of action parameter names. Supply their values after the `yy` object when parsing, for example `parser.parse(input, {}, value)`; semantic actions can then refer to `value`.

Lexer actions support `this.more()`, `this.less(length)`, `this.input()`, and `this.unput(text)` to combine, shorten, consume, or return matched text. By default, rules use first-match order; set `lex.options.flex` to `true` to choose the longest active match, keeping the earlier rule on ties. `this.reject()` retries the next matching rule and requires `lex.options.backtrack_lexer: true`; it restores lexer state but cannot undo mutations made by user actions to `yy` or other external objects. `lex.options.ranges` enables source ranges, and the legacy top-level `lex.ranges` setting remains supported.

More Documentation
------------------
For more information on creating grammars and using the generated parsers, read the [documentation](http://jison.org/docs).

How to contribute
-----------------
Fork, make your changes, run tests and/or add tests then send a pull request.

Run tests with:

    make test

Projects using Jison
------------------

View them on the [wiki](https://github.com/zaach/jison/wiki/ProjectsUsingJison), or add your own.


Contributors
------------
[Githubbers](http://github.com/zaach/jison/contributors)

Special thanks to Jarred Ligatti, Manuel E. Bermúdez 

License
-------

> Copyright (c) 2009-2014 Zachary Carter
> 
>  Permission is hereby granted, free of
> charge, to any person  obtaining a
> copy of this software and associated
> documentation  files (the "Software"),
> to deal in the Software without 
> restriction, including without
> limitation the rights to use,  copy,
> modify, merge, publish, distribute,
> sublicense, and/or sell  copies of the
> Software, and to permit persons to
> whom the  Software is furnished to do
> so, subject to the following 
> conditions:
> 
>  The above copyright notice and this
> permission notice shall be  included
> in all copies or substantial portions
> of the Software.
> 
>  THE SOFTWARE IS PROVIDED "AS IS",
> WITHOUT WARRANTY OF ANY KIND,  EXPRESS
> OR IMPLIED, INCLUDING BUT NOT LIMITED
> TO THE WARRANTIES  OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND 
> NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT  HOLDERS BE
> LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY,  WHETHER IN AN ACTION OF
> CONTRACT, TORT OR OTHERWISE, ARISING 
> FROM, OUT OF OR IN CONNECTION WITH THE
> SOFTWARE OR THE USE OR  OTHER DEALINGS
> IN THE SOFTWARE.


  [1]: http://dinosaur.compilertools.net/bison/bison_4.html

