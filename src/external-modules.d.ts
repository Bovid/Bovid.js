interface ILegacyAstNode {
  body?: ILegacyAstNode[] | ILegacyAstNode;
  id?: { name: string };
  consequent?: { body: ILegacyAstNode[] };
  expression?: { arguments: Array<{ properties: unknown[] }> };
}

declare module 'JSONSelect' {
  const JSONSelect: {
    match(selector: string, ast: ILegacyAstNode): ILegacyAstNode[];
  };
  export default JSONSelect;
}

declare module 'esprima' {
  const esprima: {
    parse(source: string): ILegacyAstNode;
  };
  export default esprima;
}

declare module 'escodegen' {
  const escodegen: {
    generate(ast: ILegacyAstNode): string;
  };
  export default escodegen;
}