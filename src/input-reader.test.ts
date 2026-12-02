import { InputReader } from './input-reader';
import { StickyInputReader } from './sticky-input-reader';

describe.each([InputReader, StickyInputReader])('%s', Reader => {
  it('reads substrings relative to the current position', () => {
    const reader = new Reader('abcdef');
    reader.addMatch('ab');
    expect(reader.substring(0, 3)).toBe('cde');
    expect(reader.substring(1, 2)).toBe('de');
    expect(reader.substring(0, 0)).toBe('cdef');
  });

  it('matches at the current position after consuming and rewinding input', () => {
    const reader = new Reader('abac');
    const rule = /a/y;
    expect(reader.match(rule)?.[0]).toBe('a');
    reader.addMatch('ab');
    expect(reader.match(rule)?.[0]).toBe('a');
    reader.unCh(1, 'b');
    expect(reader.match(rule)).toBeNull();
    reader.addMatch('b');
    expect(reader.match(rule)?.[0]).toBe('a');
  });
});