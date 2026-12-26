import { z } from 'zod';

export const STUDENT_IMPORT_HEADERS = [
  'roll_no',
  'full_name',
  'email',
  'branch_code',
  'semester',
  'section',
  'residence_type',
  'gender',
  'parent_phone',
] as const;

const StudentCsvRowSchema = z.object({
  roll_no: z.string().min(3, 'Roll No must be at least 3 characters'),
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email address required'),
  branch_code: z.string().min(2, 'Branch code is required'),
  semester: z.coerce.number().int().min(1).max(8),
  section: z.string().min(1).default('A'),
  residence_type: z
    .string()
    .transform((v) => v.trim().toLowerCase().replace(/\s+/g, '_') || 'day_scholar')
    .pipe(z.enum(['day_scholar', 'hosteler'])),
  gender: z
    .string()
    .transform((v) => v.trim().toLowerCase() || 'male')
    .pipe(z.enum(['male', 'female', 'other'])),
  parent_phone: z.string().optional().default(''),
});

export type ParsedStudentCsvRow = z.infer<typeof StudentCsvRowSchema>;

export interface CsvParseSummary<T> {
  valid: T[];
  errors: { row: number; message: string }[];
}

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;

/** Generates a downloadable CSV template tailored to the chosen department. */
export function buildStudentTemplateCsv(branchCode: string = 'CSE'): string {
  const dept = (branchCode || 'CSE').trim().toUpperCase();
  const slug = dept.toLowerCase();
  const rows = [
    STUDENT_IMPORT_HEADERS.join(','),
    `HIET-${dept}-2026-019,Rohan Thakur,rohan.${slug}19@hiet.ac.in,${dept},1,A,hosteler,male,+91 94180 55119`,
    `HIET-${dept}-2026-020,Ananya Sharma,ananya.${slug}20@hiet.ac.in,${dept},1,A,day_scholar,female,+91 94180 55120`,
  ];
  return rows.join('\n');
}

/** RFC 4180-safe single CSV line splitter supporting quoted cells with commas. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function validateRowRecords(records: Record<string, unknown>[]): CsvParseSummary<ParsedStudentCsvRow> {
  const valid: ParsedStudentCsvRow[] = [];
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < records.length; i += 1) {
    const raw = records[i];
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      const cleanKey = k.trim().toLowerCase().replace(/\s+/g, '_');
      normalized[cleanKey] = String(v ?? '').trim();
    }

    // Skip fully blank spreadsheet rows
    if (Object.values(normalized).every((val) => val === '')) continue;

    const parsed = StudentCsvRowSchema.safeParse(normalized);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      errors.push({
        row: i + 2, // Row 1 is the header row
        message: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      });
    }
  }

  return { valid, errors };
}

export function parseStudentImportCsv(csvText: string): CsvParseSummary<ParsedStudentCsvRow> {
  const lines = csvText
    .replace(/^\uFEFF/, '') // strip UTF-8 BOM from Excel exports
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      valid: [],
      errors: [{ row: 1, message: 'File must include the header row and at least one student row.' }],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const records: Record<string, unknown>[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const rec: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      rec[h] = cells[idx] ?? '';
    });
    records.push(rec);
  }

  return validateRowRecords(records);
}

/** Parses uploaded .csv, .xlsx, or .xls files directly in the browser (xlsx loaded lazily). */
export async function parseStudentSpreadsheetFile(
  file: File
): Promise<CsvParseSummary<ParsedStudentCsvRow>> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    return {
      valid: [],
      errors: [{ row: 1, message: 'Please upload a .csv, .xlsx, or .xls file.' }],
    };
  }

  if (file.size > MAX_SPREADSHEET_BYTES) {
    return {
      valid: [],
      errors: [{ row: 1, message: 'File exceeds the 5 MB limit. Split large rosters into smaller files.' }],
    };
  }

  if (lowerName.endsWith('.csv')) {
    const text = await file.text();
    return parseStudentImportCsv(text);
  }

  try {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return {
        valid: [],
        errors: [{ row: 1, message: 'The uploaded Excel file has no worksheets.' }],
      };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (records.length === 0) {
      return {
        valid: [],
        errors: [{ row: 1, message: 'The first worksheet is empty. Download the sample template to verify headers.' }],
      };
    }
    return validateRowRecords(records);
  } catch {
    return {
      valid: [],
      errors: [{ row: 1, message: 'Could not read this spreadsheet. Please re-save it as CSV or XLSX and try again.' }],
    };
  }
}
