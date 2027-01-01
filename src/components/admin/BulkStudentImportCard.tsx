import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { ROLE_LABELS } from '@/config/constants';
import {
  ALLOWED_STAFF_ROLES,
  FACULTY_STAFF_IMPORT_HEADERS,
  STUDENT_IMPORT_HEADERS,
  buildFacultyStaffTemplateCsv,
  buildStudentTemplateCsv,
  parseFacultyStaffCsv,
  parseFacultyStaffSpreadsheetFile,
  parseStudentImportCsv,
  parseStudentSpreadsheetFile,
  type CsvParseSummary,
  type ParsedFacultyStaffRow,
  type ParsedStudentCsvRow,
} from '@/lib/csvParser';
import type { HostelRecord } from '@/types';
import { AdvancedDisclosure } from '@/components/ui/AdvancedDisclosure';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { Badge, Button, Card, Select, Textarea } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

export type DuplicateImportMode = 'skip' | 'update';

export interface BulkImportOutcome {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedRows: { row?: number; email?: string; message: string }[];
  defaultPassword?: string;
}

interface BulkStudentImportCardProps {
  departments: { id: string; code: string; name: string }[];
  hostels: HostelRecord[];
  isPreviewMode?: boolean;
  onEnsureAuthorized?: (actionLabel: string) => Promise<boolean>;
  onImportValidRows: (
    rows: ParsedStudentCsvRow[],
    targetDeptId: string,
    duplicateMode: DuplicateImportMode,
    onStep: (label: string) => void
  ) => (SaveResult & { outcome?: BulkImportOutcome }) | Promise<SaveResult & { outcome?: BulkImportOutcome }>;
  onImportStaffRows: (
    rows: ParsedFacultyStaffRow[],
    targetDeptId: string,
    duplicateMode: DuplicateImportMode,
    onStep: (label: string) => void
  ) => (SaveResult & { outcome?: BulkImportOutcome }) | Promise<SaveResult & { outcome?: BulkImportOutcome }>;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BulkStudentImportCard: React.FC<BulkStudentImportCardProps> = ({
  departments,
  hostels,
  isPreviewMode = false,
  onEnsureAuthorized,
  onImportValidRows,
  onImportStaffRows,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [entityType, setEntityType] = useState<'students' | 'staff'>('students');
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [targetDeptId, setTargetDeptId] = useState<string>(departments[0]?.id ?? 'dept-cse');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [studentResult, setStudentResult] = useState<CsvParseSummary<ParsedStudentCsvRow> | null>(null);
  const [staffResult, setStaffResult] = useState<CsvParseSummary<ParsedFacultyStaffRow> | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateImportMode>('skip');
  const [liveStep, setLiveStep] = useState<string | null>(null);
  const [lastOutcome, setLastOutcome] = useState<(BulkImportOutcome & { savedAt: string; kind: 'students' | 'staff' }) | null>(null);

  const selectedDept = departments.find((d) => d.id === targetDeptId) ?? departments[0];
  const deptCode = selectedDept?.code ?? 'CSE';
  const isStaff = entityType === 'staff';

  const resetInputs = () => {
    setSelectedFile(null);
    setPasteText('');
    setStudentResult(null);
    setStaffResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleEntitySwitch = (next: 'students' | 'staff') => {
    if (next === entityType) return;
    setEntityType(next);
    resetInputs();
  };

  const handleDownloadTemplate = () => {
    const csv = isStaff ? buildFacultyStaffTemplateCsv(deptCode) : buildStudentTemplateCsv(deptCode);
    const filename = isStaff ? 'hiet_faculty_staff_template.csv' : 'hiet_student_import_template.csv';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const processFile = async (file: File) => {
    setSelectedFile(file);
    setParsing(true);
    if (isStaff) {
      const summary = await parseFacultyStaffSpreadsheetFile(file, hostels);
      setStaffResult(summary);
    } else {
      const summary = await parseStudentSpreadsheetFile(file);
      setStudentResult(summary);
    }
    setParsing(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handlePasteChange = (next: string) => {
    setPasteText(next);
    if (!next.trim()) {
      setStudentResult(null);
      setStaffResult(null);
      return;
    }
    if (isStaff) {
      setStaffResult(parseFacultyStaffCsv(next, hostels));
    } else {
      setStudentResult(parseStudentImportCsv(next));
    }
  };

  const handleImport = async (): Promise<SaveResult> => {
    setLiveStep('Step 1/4: Checking admin session...');
    try {
      if (isStaff) {
        if (!staffResult || staffResult.valid.length === 0) {
          return { ok: false, error: 'No valid staff rows ready to save.' };
        }
        const res = await onImportStaffRows(staffResult.valid, targetDeptId, duplicateMode, setLiveStep);
        if (res.ok) {
          if (res.outcome) {
            setLastOutcome({
              ...res.outcome,
              kind: 'staff',
              savedAt: new Date().toLocaleTimeString('en-IN', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              }).toUpperCase(),
            });
          }
          resetInputs();
        }
        return res;
      }
      if (!studentResult || studentResult.valid.length === 0) {
        return { ok: false, error: 'No valid student rows ready to save.' };
      }
      const res = await onImportValidRows(studentResult.valid, targetDeptId, duplicateMode, setLiveStep);
      if (res.ok) {
        if (res.outcome) {
          setLastOutcome({
            ...res.outcome,
            kind: 'students',
            savedAt: new Date().toLocaleTimeString('en-IN', {
              timeZone: 'Asia/Kolkata',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            }).toUpperCase(),
          });
        }
        resetInputs();
      }
      return res;
    } finally {
      setLiveStep(null);
    }
  };

  const validCount = isStaff ? staffResult?.valid.length ?? 0 : studentResult?.valid.length ?? 0;
  const errors = isStaff ? staffResult?.errors ?? [] : studentResult?.errors ?? [];
  const errorCount = errors.length;
  const hasResult = Boolean(isStaff ? staffResult : studentResult);

  return (
    <Card className="p-5 space-y-4 dark:bg-[#121620] dark:border-[#232A3B] dark:text-slate-100">
      {/* Top Import Type Switcher: Students | Faculty & Staff */}
      <div
        role="tablist"
        aria-label="Bulk import record type"
        className="grid grid-cols-2 p-1 rounded-2xl bg-[#F8FAFC] dark:bg-[#1A202E] border border-[#E2E8F0] dark:border-[#2A3347]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isStaff}
          onClick={() => handleEntitySwitch('students')}
          className={cn(
            'py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer',
            !isStaff
              ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10] shadow-sm'
              : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
          )}
        >
          Students
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isStaff}
          onClick={() => handleEntitySwitch('staff')}
          className={cn(
            'py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer',
            isStaff
              ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10] shadow-sm'
              : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
          )}
        >
          Faculty &amp; Staff
        </button>
      </div>

      {/* Header + 1-Click Template Download */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#232A3B] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-extrabold text-[#090D16] dark:text-slate-100">
              {isStaff ? 'Bulk Faculty & Staff Import' : 'Bulk Student Import'}
            </h2>
            <Badge tone="navy" className="font-mono text-[10px]">
              Sync v2.5
            </Badge>
          </div>
          <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF]">
            {isStaff
              ? 'Import teachers, HODs, wardens, security guards, and library staff with multi-role assignments.'
              : 'Download the template, fill student rows in Excel or Google Sheets, and upload directly.'}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleDownloadTemplate}
          className="shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Sample CSV Template</span>
        </Button>
      </div>

      {/* Input Mode Switcher + Default Department */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Import input method"
          className="inline-flex p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#1A202E] border border-[#E2E8F0] dark:border-[#2A3347] self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'upload'}
            onClick={() => {
              setMode('upload');
              setStudentResult(null);
              setStaffResult(null);
            }}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
              mode === 'upload'
                ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10] shadow-sm'
                : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
            )}
          >
            Upload File
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'paste'}
            onClick={() => {
              setMode('paste');
              if (!pasteText.trim()) {
                setStudentResult(null);
                setStaffResult(null);
              } else if (isStaff) {
                setStaffResult(parseFacultyStaffCsv(pasteText, hostels));
              } else {
                setStudentResult(parseStudentImportCsv(pasteText));
              }
            }}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
              mode === 'paste'
                ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10] shadow-sm'
                : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
            )}
          >
            Paste CSV
          </button>
        </div>

        <Select
          aria-label="Target Department"
          value={targetDeptId}
          onChange={(e) => setTargetDeptId(e.target.value)}
          className="sm:w-52 dark:bg-[#1A202E] dark:border-[#2A3347] dark:text-slate-100"
        >
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              Default: {d.code} Dept
            </option>
          ))}
        </Select>
      </div>

      {/* Mode 1: Direct File Upload (.csv / .xlsx / .xls) */}
      {mode === 'upload' ? (
        <div className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={handleFileChange}
            className="hidden"
            aria-label={isStaff ? 'Upload faculty or staff CSV or Excel file' : 'Upload student CSV or Excel file'}
          />

          {!selectedFile ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all cursor-pointer select-none',
                isDragging
                  ? 'border-[#0A192F] bg-slate-100 dark:border-white dark:bg-[#232B3D]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0A192F] dark:bg-[#1A202E] dark:border-[#2A3347] dark:hover:border-slate-400'
              )}
            >
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#121620] border border-[#E2E8F0] dark:border-[#2A3347] text-[#0A192F] dark:text-slate-100 flex items-center justify-center mx-auto mb-3 shadow-sm">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-extrabold text-[#090D16] dark:text-slate-100">
                Tap to browse or drop CSV / Excel file
              </p>
              <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF] mt-1">
                Supports <span className="font-mono">.csv</span>, <span className="font-mono">.xlsx</span>, and{' '}
                <span className="font-mono">.xls</span> (max 5 MB). Validation runs automatically.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2A3347] bg-[#F8FAFC] dark:bg-[#1A202E] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#121620] border border-[#E2E8F0] dark:border-[#2A3347] text-[#0A192F] dark:text-slate-100 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#090D16] dark:text-slate-100 truncate">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono text-[10px] text-[#475569] dark:text-[#A1AEBF]">
                    {formatFileSize(selectedFile.size)} {parsing ? '• Validating rows...' : '• Ready'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Change File
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={resetInputs}
                  aria-label="Remove selected file"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <Textarea
            value={pasteText}
            onChange={(e) => handlePasteChange(e.target.value)}
            placeholder={
              isStaff
                ? 'Paste staff CSV text including the header row...'
                : 'Paste student CSV text including the header row...'
            }
            className="font-mono min-h-[140px] dark:bg-[#1A202E] dark:border-[#2A3347] dark:text-slate-100"
          />
          <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF]">
            Rows are validated automatically as you paste.
          </p>
        </div>
      )}

      {/* Required Columns & Allowed Values */}
      <AdvancedDisclosure label="Required columns & allowed values" defaultOpen={isStaff}>
        {isStaff ? (
          <div className="space-y-1.5 text-[11px] text-[#475569] dark:text-[#A1AEBF] leading-relaxed">
            <p className="font-mono break-all">
              {FACULTY_STAFF_IMPORT_HEADERS.join(', ')}
            </p>
            <p>
              <strong>Allowed roles</strong> (separate multiple roles with <code className="font-mono">|</code> or{' '}
              <code className="font-mono">;</code>, e.g. <code className="font-mono">faculty|hod|warden</code>):{' '}
              <span className="font-mono">{ALLOWED_STAFF_ROLES.join(', ')}</span>
            </p>
            <p>
              <strong>gender:</strong> male, female, or other • <strong>branch_code</strong> and{' '}
              <strong>hostel_name</strong> are optional (used when faculty, HOD, or warden scopes apply).
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 text-[11px] text-[#475569] dark:text-[#A1AEBF] leading-relaxed">
            <p className="font-mono break-all">{STUDENT_IMPORT_HEADERS.join(', ')}</p>
            <p>
              <strong>residence_type:</strong> day_scholar or hosteler • <strong>gender:</strong> male, female, or
              other • <strong>semester:</strong> 1 to 8
            </p>
          </div>
        )}
      </AdvancedDisclosure>

      {/* Validation Summary & Compact Preview */}
      {hasResult && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="safe">
              <CheckCircle2 className="w-3 h-3" /> {validCount} Valid
            </Badge>
            {errorCount > 0 && (
              <Badge tone="critical">
                <AlertTriangle className="w-3 h-3" /> {errorCount} {errorCount === 1 ? 'Error' : 'Errors'}
              </Badge>
            )}
          </div>

          {!isStaff && studentResult && studentResult.valid.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2A3347] overflow-hidden">
              <div className="bg-[#F8FAFC] dark:bg-[#1A202E] px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#2A3347]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#A1AEBF]">
                  Preview ({Math.min(5, validCount)} of {validCount} valid students)
                </span>
              </div>
              <div className="overflow-x-auto bg-white dark:bg-[#121620]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#232A3B] text-[10px] uppercase tracking-wider text-[#475569] dark:text-[#A1AEBF]">
                      <th className="py-2 px-3.5 font-bold">Roll No</th>
                      <th className="py-2 px-3.5 font-bold">Name</th>
                      <th className="py-2 px-3.5 font-bold">Residence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentResult.valid.slice(0, 5).map((row) => (
                      <tr key={row.roll_no} className="border-b last:border-b-0 border-[#E2E8F0] dark:border-[#232A3B]">
                        <td className="py-2.5 px-3.5 font-mono text-[11px] font-bold text-[#090D16] dark:text-slate-100 whitespace-nowrap">
                          {row.roll_no}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#090D16] dark:text-slate-100 font-semibold">
                          {row.full_name}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <Badge tone={row.residence_type === 'hosteler' ? 'navy' : 'neutral'}>
                            {row.residence_type === 'hosteler' ? 'Hosteler' : 'Day Scholar'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {isStaff && staffResult && staffResult.valid.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2A3347] overflow-hidden">
              <div className="bg-[#F8FAFC] dark:bg-[#1A202E] px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#2A3347]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#A1AEBF]">
                  Preview ({Math.min(5, validCount)} of {validCount} valid staff accounts)
                </span>
              </div>
              <div className="overflow-x-auto bg-white dark:bg-[#121620]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#232A3B] text-[10px] uppercase tracking-wider text-[#475569] dark:text-[#A1AEBF]">
                      <th className="py-2 px-3.5 font-bold">Employee ID</th>
                      <th className="py-2 px-3.5 font-bold">Name</th>
                      <th className="py-2 px-3.5 font-bold">Roles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffResult.valid.slice(0, 5).map((row) => (
                      <tr key={row.employee_id} className="border-b last:border-b-0 border-[#E2E8F0] dark:border-[#232A3B]">
                        <td className="py-2.5 px-3.5 font-mono text-[11px] font-bold text-[#090D16] dark:text-slate-100 whitespace-nowrap">
                          {row.employee_id}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#090D16] dark:text-slate-100 font-semibold">
                          {row.full_name}
                          {row.designation && (
                            <span className="block text-[10px] font-normal text-[#475569] dark:text-[#A1AEBF]">
                              {row.designation}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="flex flex-wrap gap-1">
                            {row.roles.map((r) => (
                              <Badge key={r} tone="navy">
                                {ROLE_LABELS[r]}
                              </Badge>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {errorCount > 0 && (
            <div className="rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-3 text-xs text-[#DC2626] dark:text-red-300 space-y-1">
              {errors.slice(0, 8).map((err) => (
                <p key={`${err.row}-${err.message}`}>
                  <strong>Row {err.row}:</strong> {err.message}
                </p>
              ))}
              {errors.length > 8 && (
                <p className="font-semibold">+{errors.length - 8} more row errors found.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Last Completed Import Breakdown Banner */}
      {lastOutcome && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 p-3.5 space-y-1.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-[#059669] dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {lastOutcome.addedCount} Added • {lastOutcome.updatedCount} Updated •{' '}
              {lastOutcome.skippedCount} {lastOutcome.skippedCount === 1 ? 'Already Exists (Skipped)' : 'Already Exist (Skipped)'} ✓
            </span>
            <span className="font-mono text-[10px] text-[#475569] dark:text-[#A1AEBF]">
              {lastOutcome.savedAt} IST
            </span>
          </div>
          {lastOutcome.defaultPassword && lastOutcome.addedCount > 0 && (
            <p className="text-[11px] text-[#090D16] dark:text-slate-200">
              Temporary login password for newly created accounts:{' '}
              <code className="font-mono font-bold px-1.5 py-0.5 rounded bg-white dark:bg-[#1A202E] border border-[#E2E8F0] dark:border-[#2A3347]">
                {lastOutcome.defaultPassword}
              </code>
              . Ask users to change it under <strong>Account &amp; Security</strong>.
            </p>
          )}
          {lastOutcome.failedRows.length > 0 && (
            <div className="text-[11px] text-[#DC2626] dark:text-red-300 space-y-0.5 pt-1">
              {lastOutcome.failedRows.slice(0, 5).map((f, idx) => (
                <p key={`${f.email ?? idx}-${f.message}`}>
                  {f.email ? `${f.email}: ` : ''}{f.message}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Duplicate Handling Mode Toggle */}
      <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#1A202E] border border-[#E2E8F0] dark:border-[#2A3347] gap-1">
        <button
          type="button"
          onClick={() => setDuplicateMode('skip')}
          className={cn(
            'py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
            duplicateMode === 'skip'
              ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10]'
              : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
          )}
        >
          Skip Existing (Safe)
        </button>
        <button
          type="button"
          onClick={() => setDuplicateMode('update')}
          className={cn(
            'py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
            duplicateMode === 'update'
              ? 'bg-[#0A192F] text-white dark:bg-white dark:text-[#090B10]'
              : 'text-[#475569] dark:text-[#A1AEBF] hover:text-[#090D16] dark:hover:text-white'
          )}
        >
          Update Existing Records
        </button>
      </div>

      {/* Explicit Save & Import Confirmation Bar */}
      <SaveActionBar
        guardKey="bulk-import"
        label={
          validCount === 0
            ? 'Save & Import Records'
            : `Save & Import ${validCount} ${isStaff ? 'Staff' : validCount === 1 ? 'Student' : 'Students'}`
        }
        isDirty={validCount > 0}
        disabled={validCount === 0 || parsing}
        isPreviewMode={isPreviewMode}
        stepText={liveStep}
        summary={
          validCount > 0
            ? `${validCount} valid ${isStaff ? 'staff' : 'student'} ${validCount === 1 ? 'row' : 'rows'} staged • ${duplicateMode === 'skip' ? 'Skip duplicates' : 'Update existing'}`
            : undefined
        }
        onBeforeSave={
          onEnsureAuthorized && validCount > 0
            ? () => onEnsureAuthorized(`Import ${validCount} ${isStaff ? 'staff' : 'student'} record(s)`)
            : undefined
        }
        onSave={handleImport}
      />
    </Card>
  );
};
