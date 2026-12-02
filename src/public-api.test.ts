describe('package entry point', () => {
  it('exposes parser generation and bundled grammar parsers', () => {
    const api = require('../index');

    expect(typeof api.generate).toBe('function');
    expect(api.LR0Generator).toBeDefined();
    expect(api.SLRGenerator).toBeDefined();
    expect(api.LALRGenerator).toBeDefined();
    expect(api.LR1Generator).toBeDefined();
    expect(api.BnfParser).toBeDefined();
    expect(api.EbnfParser).toBeDefined();
    expect(api.LexParser).toBeDefined();
  });
});