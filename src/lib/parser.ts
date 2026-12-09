import Papa from 'papaparse';
import readXlsxFile from 'read-excel-file/browser';

export interface ParsedDataset {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'Excel';
  sheetName?: string;
  availableSheets?: string[];
  headers: string[];
  rows: unknown[][];
}

function normalizeHeaders(rawHeaderRow: unknown[], columnCount: number): string[] {
  const seen = new Map<string, number>();
  const headers: string[] = [];

  for (let i = 0; i < columnCount; i++) {
    const rawVal = rawHeaderRow[i];
    let base =
      rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== ''
        ? String(rawVal).trim()
        : `Column_${i + 1}`;

    base = base.replace(/\s+/g, ' ');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    headers.push(count === 0 ? base : `${base}_${count + 1}`);
  }

  return headers;
}

function cleanGrid(rawRows: unknown[][]): { headers: string[]; rows: unknown[][] } {
  const nonEmptyRows = rawRows.filter((row) =>
    Array.isArray(row) && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );

  if (nonEmptyRows.length < 2) {
    throw new Error('The uploaded file must contain a header row and at least one data row.');
  }

  const rawHeaderRow = nonEmptyRows[0];
  let maxCols = rawHeaderRow.length;
  for (let i = 1; i < Math.min(nonEmptyRows.length, 50); i++) {
    if (nonEmptyRows[i].length > maxCols) {
      maxCols = nonEmptyRows[i].length;
    }
  }

  if (maxCols === 0) {
    throw new Error('No columns were detected in the uploaded file.');
  }

  const headers = normalizeHeaders(rawHeaderRow, maxCols);
  const dataRows = nonEmptyRows.slice(1).map((row) => {
    const padded: unknown[] = new Array(maxCols);
    for (let c = 0; c < maxCols; c++) {
      padded[c] = c < row.length ? row[c] : null;
    }
    return padded;
  });

  return { headers, rows: dataRows };
}

export async function parseCsvText(
  text: string,
  fileName: string,
  fileSizeBytes: number
): Promise<ParsedDataset> {
  return new Promise((resolve, reject) => {
    Papa.parse<unknown[]>(text, {
      header: false,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      complete: (results) => {
        try {
          if (results.errors && results.errors.length > 0 && results.data.length === 0) {
            reject(new Error(`CSV parsing error: ${results.errors[0].message}`));
            return;
          }
          const { headers, rows } = cleanGrid(results.data);
          resolve({
            fileName,
            fileSizeBytes,
            fileFormat: 'CSV',
            headers,
            rows,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to parse CSV structure.'));
        }
      },
      error: (err: Error) => {
        reject(new Error(`CSV parsing failed: ${err.message}`));
      },
    });
  });
}

export async function parseDatasetFile(
  file: File,
  requestedSheetName?: string
): Promise<ParsedDataset> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
    const text = await file.text();
    return parseCsvText(text, file.name, file.size);
  }

  if (lowerName.endsWith('.xlsx')) {
    const parsedSheets = await readXlsxFile(file);
    if (!parsedSheets || parsedSheets.length === 0) {
      throw new Error('No worksheets were found inside this Excel workbook.');
    }

    const availableSheets = parsedSheets.map((s) => s.sheet);
    const chosenSheet =
      (requestedSheetName && parsedSheets.find((s) => s.sheet === requestedSheetName)) ||
      parsedSheets[0];

    const { headers, rows } = cleanGrid(chosenSheet.data);

    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      fileFormat: 'Excel',
      sheetName: chosenSheet.sheet,
      availableSheets,
      headers,
      rows,
    };
  }

  if (lowerName.endsWith('.xls')) {
    // Some business systems export tab-delimited or CSV text with an .xls extension.
    // Check if the file begins with the OLE2 binary magic bytes; if text-based, parse as delimited text.
    const buffer = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const isOle2Binary =
      bytes.length >= 4 &&
      bytes[0] === 0xd0 &&
      bytes[1] === 0xcf &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xe0;

    if (!isOle2Binary) {
      const text = await file.text();
      if (!text.trimStart().startsWith('<')) {
        const parsed = await parseCsvText(text, file.name, file.size);
        return { ...parsed, fileFormat: 'Excel' };
      }
    }

    throw new Error(
      'Legacy binary .xls (Excel 97–2003) files are not supported directly in the browser. Please re-save the workbook as .xlsx or .csv and upload again.'
    );
  }

  throw new Error('Unsupported file format. Please upload a .csv, .tsv, or .xlsx dataset.');
}
