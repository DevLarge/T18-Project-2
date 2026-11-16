import { describe, expect, it } from 'vitest';
import { splitCsvLine } from './csv';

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