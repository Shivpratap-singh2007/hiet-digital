import { z } from 'zod';

const StudentCsvRowSchema = z.object({
  roll_no: z.string().min(3),
  full_name: z.string().min(2),
  email: z.string().email(),
  branch_code: z.string().min(2),
  semester: z.coerce.number().int().min(1).max(8),
  section: z.string().min(1).default('A'),
  residence_type: z.enum(['day_scholar', 'hosteler']).default('day_scholar'),
  gender: z.enum(['male', 'female', 'other']).default('male'),
  parent_phone: z.string().optional().default(''),
});

export type ParsedStudentCsvRow = z.infer<typeof StudentCsvRowSchema>;

export interface CsvParseSummary<T> {
  valid: T[];
  errors: { row: number; message: string }[];
}

export function parseStudentImportCsv(csvText: string): CsvParseSummary<ParsedStudentCsvRow> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { valid: [], errors: [{ row: 1, message: 'CSV requires a header row and at least one student row.' }] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const valid: ParsedStudentCsvRow[] = [];
  const errors: { row: number; message: string }[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = lines[i].split(',').map((c) => c.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cells[idx] ?? '';
    });

    const parsed = StudentCsvRowSchema.safeParse(record);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      errors.push({
        row: i + 1,
        message: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      });
    }
  }

  return { valid, errors };
}
