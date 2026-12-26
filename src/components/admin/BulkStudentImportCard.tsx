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
import {
  STUDENT_IMPORT_HEADERS,
  buildStudentTemplateCsv,
  parseStudentImportCsv,
  parseStudentSpreadsheetFile,
  type CsvParseSummary,
  type ParsedStudentCsvRow,
} from '@/lib/csvParser';
import { AdvancedDisclosure } from '@/components/ui/AdvancedDisclosure';
import { Badge, Button, Card, Select, Textarea } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

interface BulkStudentImportCardProps {
  departments: { id: string; code: string; name: string }[];
  onImportValidRows: (rows: ParsedStudentCsvRow[], targetDeptId: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BulkStudentImportCard: React.FC<BulkStudentImportCardProps> = ({
  departments,
  onImportValidRows,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [targetDeptId, setTargetDeptId] = useState<string>(departments[0]?.id ?? 'dept-cse');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [result, setResult] = useState<CsvParseSummary<ParsedStudentCsvRow> | null>(null);

  const selectedDept = departments.find((d) => d.id === targetDeptId) ?? departments[0];
  const deptCode = selectedDept?.code ?? 'CSE';

  const handleDownloadTemplate = () => {
    const csv = buildStudentTemplateCsv(deptCode);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hiet_student_import_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const processFile = async (file: File) => {
    setSelectedFile(file);
    setParsing(true);
    const summary = await parseStudentSpreadsheetFile(file);
    setParsing(false);
    setResult(summary);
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

  const handleClearFile = () => {
    setSelectedFile(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePasteChange = (next: string) => {
    setPasteText(next);
    if (!next.trim()) {
      setResult(null);
      return;
    }
    setResult(parseStudentImportCsv(next));
  };

  const handleImport = () => {
    if (!result || result.valid.length === 0) return;
    onImportValidRows(result.valid, targetDeptId);
    handleClearFile();
    setPasteText('');
  };

  const validCount = result?.valid.length ?? 0;
  const errorCount = result?.errors.length ?? 0;

  return (
    <Card className="p-5 space-y-4 dark:bg-[#121620] dark:border-[#232A3B] dark:text-slate-100">
      {/* Top Header + 1-Click Template Download */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#232A3B] pb-4">
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-extrabold text-[#090D16] dark:text-slate-100">
            Bulk Student Import
          </h2>
          <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF]">
            Download the template, fill student rows in Excel or Google Sheets, and upload directly.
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

      {/* Mode Switcher + Target Department */}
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
              setResult(null);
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
              setResult(pasteText.trim() ? parseStudentImportCsv(pasteText) : null);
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
              Target: {d.code} Dept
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
            aria-label="Upload student CSV or Excel file"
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
                  onClick={handleClearFile}
                  aria-label="Remove selected file"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Mode 2: Optional Paste CSV Fallback */
        <div className="space-y-2">
          <Textarea
            value={pasteText}
            onChange={(e) => handlePasteChange(e.target.value)}
            placeholder="Paste CSV text including the header row..."
            className="font-mono min-h-[140px] dark:bg-[#1A202E] dark:border-[#2A3347] dark:text-slate-100"
          />
          <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF]">
            Rows are validated automatically as you paste.
          </p>
        </div>
      )}

      <AdvancedDisclosure label="Required columns & allowed values">
        <p className="font-mono text-[11px] text-[#475569] dark:text-[#A1AEBF] leading-relaxed break-all">
          {STUDENT_IMPORT_HEADERS.join(', ')}
        </p>
        <p className="text-[11px] text-[#475569] dark:text-[#A1AEBF] mt-1.5">
          <strong>residence_type:</strong> day_scholar or hosteler • <strong>gender:</strong> male, female, or other •{' '}
          <strong>semester:</strong> 1 to 8
        </p>
      </AdvancedDisclosure>

      {/* Validation Summary & Compact Preview (shown only after file/text is entered) */}
      {result && (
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

          {validCount > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2A3347] overflow-hidden">
              <div className="bg-[#F8FAFC] dark:bg-[#1A202E] px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#2A3347] flex items-center justify-between">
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
                    {result.valid.slice(0, 5).map((row) => (
                      <tr
                        key={row.roll_no}
                        className="border-b last:border-b-0 border-[#E2E8F0] dark:border-[#232A3B]"
                      >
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

          {errorCount > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626] space-y-1">
              {result.errors.slice(0, 8).map((err) => (
                <p key={`${err.row}-${err.message}`}>
                  <strong>Row {err.row}:</strong> {err.message}
                </p>
              ))}
              {result.errors.length > 8 && (
                <p className="font-semibold">+{result.errors.length - 8} more row errors found.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Primary Import Action */}
      <Button
        type="button"
        variant="primary"
        className="w-full h-11 rounded-xl"
        disabled={validCount === 0 || parsing}
        onClick={handleImport}
      >
        <Upload className="w-4 h-4" />
        <span>
          {validCount === 0
            ? 'Import Valid Students'
            : `Import ${validCount} Valid ${validCount === 1 ? 'Student' : 'Students'}`}
        </span>
      </Button>
    </Card>
  );
};
