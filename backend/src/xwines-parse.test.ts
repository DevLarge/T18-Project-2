import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv';
import { parseNumber, parseTextList, parseYearList, toSearchText } from './xwines-parse';

describe('parseTextList', () => {
    it('reads a Python list of strings', () => {
    expect(parseTextList("['Merlot', 'Syrah']")).toEqual(['Merlot', 'Syrah']);
    });

    it('reads double-quoted items that contain an apostrophe', () => {
    expect(parseTextList(`["Nero d'Avola", 'Syrah']`)).toEqual(["Nero d'Avola", 'Syrah']);
    });

    it('returns an empty list for empty input', () => {
    expect(parseTextList('')).toEqual([]);
    expect(parseTextList('[]')).toEqual([]);
    });
});

describe('parseYearList', () => {
    it('keeps years and skips non-vintage', () => {
    expect(parseYearList("[2020, 2019, 'N.V.']")).toEqual([2020, 2019]);
    });
});

describe('parseNumber', () => {
    it('returns null for empty or invalid values', () => {
    expect(parseNumber('13.5')).toBe(13.5);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('N.V.')).toBeNull();
    });
});

describe('toSearchText', () => {
    it('lowercases, removes accents and joins the parts', () => {
    expect(toSearchText('Rosé', '  Domaine  Drouhin ', null)).toBe('rose domaine drouhin');
    });
});

describe('parseCsv', () => {
    it('handles quoted fields with commas and escaped quotes', () => {
    const csv = 'id,grapes,note\n1,"[\'Merlot\', \'Syrah\']","say ""hi"""\n';
    expect(parseCsv(csv)).toEqual([{ id: '1', grapes: "['Merlot', 'Syrah']", note: 'say "hi"' }]);
    });
});