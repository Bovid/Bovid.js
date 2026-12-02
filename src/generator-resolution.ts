import { Production } from './production';
import { GeneratorAction } from './generator-action';

export class GeneratorResolution {
  production: Production;
  reduce!: GeneratorAction;
  shift!: GeneratorAction;
  state: number = -1;
  token: string;
  msg: string = '';
  action!: GeneratorAction;
  bydefault: boolean = false;

  constructor(production: Production, token: string) {
    this.production = production;
    this.token = token;
  }
}
