import { version } from '../package.json';
import { LR0Generator } from './lr0-generator';
import { SLRGenerator } from './slr-generator';
import { LR1Generator } from './lr1-generator';
import { LLGenerator } from './ll-generator';
import { LALRGenerator } from './lalr-generator';
import { IGrammar, IOptions } from './abstract-parser-generator';
import { LRGenerator } from './lr-generator';

function generate(g: IGrammar, options: IOptions = {}) {
  const opt: IOptions = { ...g.options, ...options };
  let generator: LRGenerator<IGrammar>;
  switch (opt.type) {
    case 'lr0':
      generator = new LR0Generator(g, opt);
      break;
    case 'slr':
      generator = new SLRGenerator(g, opt);
      break;
    case 'lr':
      generator = new LR1Generator(g, opt);
      break;
    case 'll':
      throw new Error('The LL parser generator is not implemented.');
    default:
      generator = new LALRGenerator(g, opt);
  }

  return generator.createParser();
}

export {
  version,
  generate,
  LR0Generator,
  LALRGenerator,
  SLRGenerator,
  LR1Generator,
  LLGenerator
};
