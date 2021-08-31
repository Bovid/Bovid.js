export type GeneratorAssoc = "right" | "left" | "nonassoc" | "assoc";
export class GeneratorOperator {
  constructor(
    public precedence: number,
    public assoc: GeneratorAssoc,
  ) {}
}
