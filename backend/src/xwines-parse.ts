// Helpers for reading the X-Wines CSV files.
// List columns are stored as Python list text, e.g. "['Merlot', 'Syrah']" or "[2020, 2019, 'N.V.']".

/** Parses Python list text into strings. Handles both 'single' and "double" quoted items. */
export function parseTextList(value: string | undefined): string[] {
    if (!value) return [];
    const items: string[] = [];
    const pattern = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
    for (const match of value.matchAll(pattern)) {
    const item = (match[1] ?? match[2]).replace(/\\(.)/g, '$1').trim();
    if (item) items.push(item);
    }
    return items;
}

/** Parses "[2020, 2019, 'N.V.']" into [2020, 2019]. Non-vintage ("N.V.") is skipped. */
export function parseYearList(value: string | undefined): number[] {
    if (!value) return [];
    return (value.match(/\d{4}/g) ?? []).map(Number);
}

/** Returns a number, or null for empty or invalid values. */
export function parseNumber(value: string | undefined): number | null {
    if (value === undefined || value.trim() === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

/** Lowercase text without accents, used for searching ("Rosé" -> "rose"). */
export function toSearchText(...parts: (string | null | undefined)[]): string {
    return parts
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}