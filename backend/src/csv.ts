// Minimal CSV reader for the X-Wines files: comma separated, "quoted" fields, "" as an escaped quote.

export function parseCsv(text: string): Record<string, string>[] {
    const rows = parseRows(text.replace(/^\uFEFF/, ''));
    const [header, ...data] = rows;
    if (!header) return [];
    return data
    .filter((row) => row.some((cell) => cell !== ''))
    .map((row) => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])));
}

function parseRows(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
        } else if (char === '"') {
        quoted = false;
        } else {
        cell += char;
    }
    } else if (char === '"') {
        quoted = true;
    } else if (char === ',') {
        row.push(cell);
        cell = '';
    } else if (char === '\n' || char === '\r') {
        if (char === '\r' && text[i + 1] === '\n') i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
    } else {
        cell += char;
    }
    }
    if (cell !== '' || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }
    return rows;
}

/**
 * Splits one CSV line into cells. Used when the file is read line by line, which
 * the 21M ratings file has to be: as one string it is larger than Node allows.
 * Only safe when no field contains a newline, which is true for the ratings file.
 */
export function splitCsvLine(line: string): string[] {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
        if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
        } else if (char === '"') {
        quoted = false;
        } else {
        cell += char;
        }
    } else if (char === '"') {
        quoted = true;
    } else if (char === ',') {
        cells.push(cell);
        cell = '';
    } else {
        cell += char;
    }
    }

    cells.push(cell);
    return cells;
}