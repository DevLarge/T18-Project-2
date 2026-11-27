import { describe, expect, it } from 'vitest';
import { parseCsv, splitCsvLine } from './csv';

describe('splitCsvLine', () => {
  it('splits plain cells', () => {
    expect(splitCsvLine('1,2,N.V.,4.5')).toEqual(['1', '2', 'N.V.', '4.5']);
  });

  it('keeps commas inside quotes', () => {
    expect(splitCsvLine('1,"Merlot, Syrah",3')).toEqual(['1', 'Merlot, Syrah', '3']);
  });

  it('reads "" as one quote', () => {
    expect(splitCsvLine('1,"say ""hi""",3')).toEqual(['1', 'say "hi"', '3']);
  });

  it('keeps empty cells', () => {
    expect(splitCsvLine('1,,3')).toEqual(['1', '', '3']);
  });
});

describe('parseCsv rows', () => {
  it('returns no rows for an empty file or a file with only a header', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('id,name\n')).toEqual([]);
  });

  it('reads the last row when the file does not end with a newline', () => {
    expect(parseCsv('id,name\n1,Barolo')).toEqual([{ id: '1', name: 'Barolo' }]);
  });

  it('keeps an empty last cell when the file ends with a comma', () => {
    expect(parseCsv('id,name\n1,')).toEqual([{ id: '1', name: '' }]);
  });

  it('handles a byte order mark, CRLF and old Mac line endings, and skips blank lines', () => {
    expect(parseCsv('\uFEFFid,name\r\n1,Barolo\r\n\r\n2,Chablis\r3,Rioja')).toEqual([
      { id: '1', name: 'Barolo' },
      { id: '2', name: 'Chablis' },
      { id: '3', name: 'Rioja' },
    ]);
  });

  it('gives empty text for cells a short row does not have', () => {
    expect(parseCsv('id,name,type\n1\n')).toEqual([{ id: '1', name: '', type: '' }]);
  });

  it('keeps a newline inside a quoted field', () => {
    expect(parseCsv('id,note\n1,"first\nsecond"\n')).toEqual([{ id: '1', note: 'first\nsecond' }]);
  });
});
