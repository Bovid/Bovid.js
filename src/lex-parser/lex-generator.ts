import { AbstractParserGenerator, IGrammar } from '../abstract-generator';
import grammar from './grammar.json';

export class LexGenerator extends AbstractParserGenerator<string, IGrammar> {
  grammar = grammar;
}
