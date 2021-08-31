import { BnfParser } from '../bnf-parser';
import {BnfGenerator} from "../bnf-parser/bnf-generator";

export interface ITransformOptions {
    production: string;
    repid: number;
    grammar: EbnfGrammar;
    optid: number;
    groupid: number;
}

export class EbnfTransformer {
    bnfParser: BnfParser;
    constructor() {
        this.bnfParser = new BnfGenerator().parser;
    }
    transformExpression(e: string[] | string, opts: ITransformOptions, emit: (name: string) => void) {
        let type = e[0];
        let value = e[1];
        let name = '';

        if (type === 'xalias') {
            type = e[1];
            value = e[2]
            name = e[3];
            if (type) {
                e = e.slice(1, 2);
            } else {
                e = value;
                type = e[0];
                value = e[1];
            }
        }

        if (type === 'symbol') {
            let n;
            if (e[1][0] === '\\') {
                n = e[1][1];
            } else if (e[1][0] === '\'') {
                n = e[1].substring(1, e[1].length - 1);
            } else {
                n = e[1];
            }
            emit(n + (name ? "[" + name + "]" : ""));
        } else if (type === "+") {
            if (!name) {
                name = opts.production + "_repetition_plus" + opts.repid++;
            }
            emit(name);

            opts = this.optsForProduction(name, opts.grammar);
            let list = this.transformExpressionList([value], opts);
            opts.grammar[name] = [
                [list, "$$ = [$1];"],
                [
                    name + " " + list,
                    "$1.push($2);"
                ]
            ];
        } else if (type === "*") {
            if (!name) {
                name = opts.production + "_repetition" + opts.repid++;
            }
            emit(name);

            opts = this.optsForProduction(name, opts.grammar);
            opts.grammar[name] = [
                ["", "$$ = [];"],
                [
                    name + " " + this.transformExpressionList([value], opts),
                    "$1.push($2);"
                ]
            ];
        } else if (type === "?") {
            if (!name) {
                name = opts.production + "_option" + opts.optid++;
            }
            emit(name);

            opts = this.optsForProduction(name, opts.grammar);
            opts.grammar[name] = [
                "", this.transformExpressionList([value], opts)
            ];
        } else if (type === "()") {
            if (value.length == 1 && Array.isArray(value[0])) {
                emit(this.transformExpressionList(value[0], opts));
            } else if (Array.isArray(value)) {
                if (!name) {
                    name = opts.production + "_group" + opts.groupid++;
                }
                emit(name);

                opts = this.optsForProduction(name, opts.grammar);
                opts.grammar[name] = value.map((handle) => {
                    return this.transformExpressionList(handle, opts);
                });
            }
        }
    }

    transformExpressionList(list: string[], opts: ITransformOptions) {
        return list.reduce((tot: string[], e) => {
            this.transformExpression(e, opts, (i: string) => tot.push(i));
            return tot;
        }, []).join(' ');
    }

    optsForProduction(id: string, grammar: EbnfGrammar): ITransformOptions {
        return {
            production: id,
            repid: 0,
            groupid: 0,
            optid: 0,
            grammar: grammar
        };
    }

    transformProduction(id: string, production: (string | string[])[], grammar: EbnfGrammar): (string | string[])[] {
        const transformOpts = this.optsForProduction(id, grammar);
        return production.map((handle: string | string[]) => {
            let action;
            let opts;
            if (typeof (handle) !== 'string') {
                action = handle[1];
                opts = handle[2];
                handle = handle[0];
            }
            let expressions = this.bnfParser.parse(handle);

            handle = this.transformExpressionList(expressions, transformOpts);

            let ret = [handle];
            if (action) {
                ret.push(action);
            }
            if (opts) {
                ret.push(opts);
            }
            if (ret.length == 1) {
                return ret[0];
            } else {
                return ret;
            }
        });
    }

    transformGrammar(grammar: EbnfGrammar) {
        Object.keys(grammar).forEach((id) => {
            grammar[id] = this.transformProduction(id, grammar[id], grammar);
        });
    }
}
export interface EbnfGrammar {
    [id: string]: (string | string[])[];
}

export const transform =  function(ebnf: EbnfGrammar) {
    new EbnfTransformer().transformGrammar(ebnf);
    return ebnf;
};

