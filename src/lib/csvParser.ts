import { z } from 'zod';
import type { AppRole } from '@/config/constants';
import type { HostelRecord } from '@/types';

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

export const FACULTY_STAFF_IMPORT_HEADERS = [
  'employee_id',
  'full_name',
  'email',
  'phone',
  'gender',
  'roles',
  'branch_code',
  'hostel_name',
  'designation',
] as const;

export const ALLOWED_STAFF_ROLES = [
  'admin',
  'md',
  'principal',
  'hod',
  'class_incharge',
  'faculty',
  'warden',
  'security_guard',
  'library_staff',
] as const satisfies readonly AppRole[];

const ALLOWED_STAFF_ROLE_SET = new Set<string>(ALLOWED_STAFF_ROLES);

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

const StaffBaseSchema = z.object({
  employee_id: z.string().min(3, 'Employee ID must be at least 3 characters'),
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email address required'),
  phone: z.string().optional().default(''),
  gender: z
    .string()
    .transform((v) => v.trim().toLowerCase() || 'male')
    .pipe(z.enum(['male', 'female', 'other'])),
  roles: z.string().min(1, 'At least one role is required'),
  branch_code: z.string().optional().default(''),
  hostel_name: z.string().optional().default(''),
  designation: z.string().optional().default(''),
});

export type ParsedStudentCsvRow = z.infer<typeof StudentCsvRowSchema>;

export interface ParsedFacultyStaffRow {
  employee_id: string;
  full_name: string;
  email: string;
  phone: string;
  gender: 'male' | 'female' | 'other';
  roles: AppRole[];
  branch_code: string;
  hostel_name: string;
  matched_hostel_id: string | null;
  matched_hostel_type: 'boys' | 'girls' | null;
  designation: string;
}

export interface CsvParseSummary<T> {
  valid: T[];
  errors: { row: number; message: string }[];
}

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;

/** Generates a downloadable student CSV template tailored to the chosen department. */
export function buildStudentTemplateCsv(branchCode: string = 'CSE'): string {
  const dept = (branchCode || 'CSE').trim().toUpperCase();
  const slug = dept.toLowerCase();
  return [
    STUDENT_IMPORT_HEADERS.join(','),
    `HIET-${dept}-2026-019,Rohan Thakur,rohan.${slug}19@hiet.ac.in,${dept},1,A,hosteler,male,+91 94180 55119`,
    `HIET-${dept}-2026-020,Ananya Sharma,ananya.${slug}20@hiet.ac.in,${dept},1,A,day_scholar,female,+91 94180 55120`,
  ].join('\n');
}

/** Generates a downloadable faculty & staff CSV template with multi-role examples. */
export function buildFacultyStaffTemplateCsv(branchCode: string = 'CSE'): string {
  const dept = (branchCode || 'CSE').trim().toUpperCase();
  return [
    FACULTY_STAFF_IMPORT_HEADERS.join(','),
    `HIET-FAC-2026-011,Dr. Vikram Verma,vikram.verma@hiet.ac.in,+91 94180 66011,male,faculty|hod|warden,${dept},Boys Hostel A,Professor & HOD`,
    `HIET-SEC-2026-014,Ramesh Kumar,ramesh.security@hiet.ac.in,+91 94180 66014,male,security_guard,,,Main Gate Supervisor`,
  ].join('\n');
}

/** Parses pipe- or semicolon-delimited staff roles cleanly. */
export function parseStaffRoles(raw: string): { roles: AppRole[]; invalid: string[] } {
  const tokens = raw
    .split(/[|;]/)
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, '_'))
    .filter(Boolean);

  const unique: AppRole[] = [];
  const invalid: string[] = [];

  for (const token of tokens) {
    if (ALLOWED_STAFF_ROLE_SET.has(token)) {
      const role = token as AppRole;
      if (!unique.includes(role)) unique.push(role);
    } else {
      invalid.push(token);
    }
  }

  return { roles: unique, invalid };
}

/** Matches a requested hostel name cleanly while strictly enforcing Boys/Girls isolation. */
function matchHostelWithIsolation(
  rawName: string,
  gender: 'male' | 'female' | 'other',
  hostels: Pick<HostelRecord, 'id' | 'code' | 'name' | 'hostelType'>[]
): { hostelId: string | null; hostelType: 'boys' | 'girls' | null; error?: string } {
  const clean = rawName.trim().toLowerCase();
  if (!clean) return { hostelId: null, hostelType: null };

  const mentionsGirls = /\bgirls?\b|\bwomen\b|\bfemale\b/.test(clean);
  const mentionsBoys = /\bboys?\b|\bmen\b|\bmale\b/.test(clean);

  if (mentionsGirls && gender === 'male') {
    return {
      hostelId: null,
      hostelType: null,
      error: 'Hostel isolation violation: male warden cannot be assigned to a Girls Hostel.',
    };
  }
  if (mentionsBoys && gender === 'female') {
    return {
      hostelId: null,
      hostelType: null,
      error: 'Hostel isolation violation: female warden cannot be assigned to a Boys Hostel.',
    };
  }

  const exact = hostels.find(
    (h) => h.name.toLowerCase() === clean || h.code.toLowerCase() === clean
  );
  if (exact) {
    if (
      (exact.hostelType === 'girls' && gender === 'male') ||
      (exact.hostelType === 'boys' && gender === 'female')
    ) {
      return {
        hostelId: null,
        hostelType: null,
        error: `Hostel isolation violation: ${gender} warden cannot be assigned to ${exact.name}.`,
      };
    }
    return { hostelId: exact.id, hostelType: exact.hostelType };
  }

  const desiredType: 'boys' | 'girls' | null = mentionsGirls ? 'girls' : mentionsBoys ? 'boys' : null;
  if (desiredType) {
    const byType = hostels.find((h) => h.hostelType === desiredType);
    if (byType) return { hostelId: byType.id, hostelType: byType.hostelType };
  }

  return {
    hostelId: null,
    hostelType: desiredType,
    error: hostels.length > 0 ? `No matching hostel found for "${rawName}".` : undefined,
  };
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

function normalizeRecords(records: Record<string, unknown>[]): Record<string, string>[] {
  return records
    .map((raw) => {
      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        const cleanKey = k.trim().toLowerCase().replace(/\s+/g, '_');
        normalized[cleanKey] = String(v ?? '').trim();
      }
      return normalized;
    })
    .filter((rec) => !Object.values(rec).every((val) => val === ''));
}

async function readSpreadsheetRecords(
  file: File
): Promise<{ records?: Record<string, unknown>[]; error?: string }> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    return { error: 'Please upload a .csv, .xlsx, or .xls file.' };
  }
  if (file.size > MAX_SPREADSHEET_BYTES) {
    return { error: 'File exceeds the 5 MB limit. Split large rosters into smaller files.' };
  }

  if (lowerName.endsWith('.csv')) {
    const text = await file.text();
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return { error: 'File must include the header row and at least one data row.' };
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
    return { records };
  }

  try {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { error: 'The uploaded Excel file has no worksheets.' };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (records.length === 0) {
      return { error: 'The first worksheet is empty. Download the sample template to verify headers.' };
    }
    return { records };
  } catch {
    return { error: 'Could not read this spreadsheet. Please re-save it as CSV or XLSX and try again.' };
  }
}

function validateStudentRecords(records: Record<string, unknown>[]): CsvParseSummary<ParsedStudentCsvRow> {
  const valid: ParsedStudentCsvRow[] = [];
  const errors: { row: number; message: string }[] = [];
  const seenRolls = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const normalizedList = normalizeRecords(records);

  for (let i = 0; i < normalizedList.length; i += 1) {
    const rowNum = i + 2;
    const parsed = StudentCsvRowSchema.safeParse(normalizedList[i]);
    if (!parsed.success) {
      errors.push({
        row: rowNum,
        message: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      });
      continue;
    }

    const row = parsed.data;
    const rollKey = row.roll_no.trim().toUpperCase();
    const emailKey = row.email.trim().toLowerCase();

    if (seenRolls.has(rollKey)) {
      errors.push({
        row: rowNum,
        message: `Row ${seenRolls.get(rollKey)} and Row ${rowNum} have duplicate roll_no: ${row.roll_no.trim()}`,
      });
      continue;
    }
    if (seenEmails.has(emailKey)) {
      errors.push({
        row: rowNum,
        message: `Row ${seenEmails.get(emailKey)} and Row ${rowNum} have duplicate email: ${emailKey}`,
      });
      continue;
    }

    seenRolls.set(rollKey, rowNum);
    seenEmails.set(emailKey, rowNum);
    valid.push({
      ...row,
      roll_no: row.roll_no.trim(),
      full_name: row.full_name.trim(),
      email: emailKey,
      branch_code: row.branch_code.trim().toUpperCase(),
      section: row.section.trim().toUpperCase() || 'A',
      parent_phone: row.parent_phone.trim(),
    });
  }

  return { valid, errors };
}

function validateStaffRecords(
  records: Record<string, unknown>[],
  hostels: Pick<HostelRecord, 'id' | 'code' | 'name' | 'hostelType'>[] = []
): CsvParseSummary<ParsedFacultyStaffRow> {
  const valid: ParsedFacultyStaffRow[] = [];
  const errors: { row: number; message: string }[] = [];
  const seenIds = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const normalizedList = normalizeRecords(records);

  for (let i = 0; i < normalizedList.length; i += 1) {
    const rowNum = i + 2;
    const base = StaffBaseSchema.safeParse(normalizedList[i]);
    if (!base.success) {
      errors.push({
        row: rowNum,
        message: base.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      });
      continue;
    }

    const row = base.data;
    const empKey = row.employee_id.trim().toUpperCase();
    const emailKey = row.email.trim().toLowerCase();
    if (seenIds.has(empKey)) {
      errors.push({
        row: rowNum,
        message: `Row ${seenIds.get(empKey)} and Row ${rowNum} have duplicate employee_id: ${row.employee_id.trim()}`,
      });
      continue;
    }
    if (seenEmails.has(emailKey)) {
      errors.push({
        row: rowNum,
        message: `Row ${seenEmails.get(emailKey)} and Row ${rowNum} have duplicate email: ${emailKey}`,
      });
      continue;
    }

    const roleCheck = parseStaffRoles(row.roles);
    if (roleCheck.invalid.length > 0) {
      errors.push({
        row: rowNum,
        message: `Invalid role(s): ${roleCheck.invalid.join(', ')}. Allowed: ${ALLOWED_STAFF_ROLES.join(', ')}.`,
      });
      continue;
    }
    if (roleCheck.roles.length === 0) {
      errors.push({ row: rowNum, message: 'At least one valid role is required.' });
      continue;
    }

    let matchedHostelId: string | null = null;
    let matchedHostelType: 'boys' | 'girls' | null = null;
    if (roleCheck.roles.includes('warden') && row.hostel_name.trim()) {
      const hMatch = matchHostelWithIsolation(row.hostel_name, row.gender, hostels);
      if (hMatch.error) {
        errors.push({ row: rowNum, message: hMatch.error });
        continue;
      }
      matchedHostelId = hMatch.hostelId;
      matchedHostelType = hMatch.hostelType;
    }

    seenIds.set(empKey, rowNum);
    seenEmails.set(emailKey, rowNum);
    valid.push({
      employee_id: row.employee_id.trim(),
      full_name: row.full_name.trim(),
      email: emailKey,
      phone: row.phone.trim(),
      gender: row.gender,
      roles: roleCheck.roles,
      branch_code: row.branch_code.trim().toUpperCase(),
      hostel_name: row.hostel_name.trim(),
      matched_hostel_id: matchedHostelId,
      matched_hostel_type: matchedHostelType,
      designation: row.designation.trim(),
    });
  }

  return { valid, errors };
}

export function parseStudentImportCsv(csvText: string): CsvParseSummary<ParsedStudentCsvRow> {
  const lines = csvText
    .replace(/^\uFEFF/, '')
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

  return validateStudentRecords(records);
}

export function parseFacultyStaffCsv(
  csvText: string,
  hostels: Pick<HostelRecord, 'id' | 'code' | 'name' | 'hostelType'>[] = []
): CsvParseSummary<ParsedFacultyStaffRow> {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      valid: [],
      errors: [{ row: 1, message: 'File must include the header row and at least one staff row.' }],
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

  return validateStaffRecords(records, hostels);
}

export async function parseStudentSpreadsheetFile(
  file: File
): Promise<CsvParseSummary<ParsedStudentCsvRow>> {
  const read = await readSpreadsheetRecords(file);
  if (read.error || !read.records) {
    return { valid: [], errors: [{ row: 1, message: read.error ?? 'Failed to read file.' }] };
  }
  return validateStudentRecords(read.records);
}

export async function parseFacultyStaffSpreadsheetFile(
  file: File,
  hostels: Pick<HostelRecord, 'id' | 'code' | 'name' | 'hostelType'>[] = []
): Promise<CsvParseSummary<ParsedFacultyStaffRow>> {
  const read = await readSpreadsheetRecords(file);
  if (read.error || !read.records) {
    return { valid: [], errors: [{ row: 1, message: read.error ?? 'Failed to read file.' }] };
  }
  return validateStaffRecords(read.records, hostels);
}
