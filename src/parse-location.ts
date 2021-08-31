import {IYYLoc} from "./lexer";

export class ParseLocation {
  range: [number, number] | null;

  constructor(
    public firstLine: number,
    public lastLine: number,
    public firstColumn: number,
    public lastColumn: number,
    public range0?: number,
    public range1?: number,
  ) {
    if (typeof range0 !== 'undefined' && typeof range1 !== 'undefined') {
      this.range = [range0, range1];
    } else {
      this.range = null;
    }
  }

  static fromStack(stack: IYYLoc[], len: number): ParseLocation {
    const startIndex = stack.length - (len || 1);
    const endIndex = stack.length - 1;
    const startRange = stack[startIndex].range;
    const endRange = stack[endIndex].range;
    return new ParseLocation(
      stack[startIndex].firstLine,
      stack[endIndex].lastLine,
      stack[startIndex].firstColumn,
      stack[endIndex].lastColumn,
      startRange ? startRange[0] : undefined,
      endRange ? endRange[1] : undefined,
    );
  }

  toLoc(): IYYLoc {
    return {
      firstLine: this.firstLine,
      lastLine: this.lastLine,
      firstColumn: this.firstColumn,
      lastColumn: this.lastColumn,
    };
  }
}
