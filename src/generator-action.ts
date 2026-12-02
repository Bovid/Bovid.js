import { Production } from "./production";


export class GeneratorAction {
  isShift: boolean = false;
  isAccept: boolean = false;
  isReduce: boolean = false;
  isNonAssociative: boolean = false;

  constructor(
    public state: number | Production | null
    ) {
  }

  get isEndOfProduction() {
    return this.state === null;
  }

  shift(): this {
    this.isShift = true;
    return this;
  }

  accept(): this {
    this.isAccept = true;
    return this;
  }

  reduce(): this {
    this.isReduce = true;
    return this;
  }

  nonAssociative(): this {
    this.isNonAssociative = true;
    return this;
  }
}