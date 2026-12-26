import React, { useEffect, useState } from 'react';
import { Download, Eye, FileText, Plus, Search } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useDebounce } from '@/hooks/useDebounce';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import type { PyqPaper } from '@/types';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const PyqsPage: React.FC = () => {
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [previewPaper, setPreviewPaper] = useState<PyqPaper | null>(null);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, branchFilter, semFilter]);

  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [uploadBranch, setUploadBranch] = useState('CSE');
  const [uploadSemester, setUploadSemester] = useState(1);
  const [examYear, setExamYear] = useState(2025);
  const [examSession, setExamSession] = useState('Nov-Dec');

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const filtered = snapshot.pyqPapers.filter((p) => {
    const matchesBranch = branchFilter === 'ALL' || p.branchCode === branchFilter;
    const matchesSem = semFilter === 'ALL' || String(p.semester) === semFilter;
    const q = debouncedQuery.trim().toLowerCase();
    const matchesQuery =
      !q || p.subjectCode.toLowerCase().includes(q) || p.subjectName.toLowerCase().includes(q);
    return matchesBranch && matchesSem && matchesQuery;
  });
  const paged = paginateArray(filtered, page, 6);

  const handleDownloadPaper = (paper: PyqPaper) => {
    const content = [
      'HIMACHAL PRADESH TECHNICAL UNIVERSITY (HPTU)',
      `HIET DIGITAL CAMPUS ARCHIVE — ${paper.examSession} ${paper.examYear}`,
      `Subject: ${paper.subjectCode} - ${paper.subjectName}`,
      `Branch: ${paper.branchCode} | Semester ${paper.semester}`,
      `Storage Bucket Ref: pyq-papers-bucket/${paper.filePath}`,
      '',
      'Section A (Compulsory Short Questions): Answer briefly.',
      'Section B & C: Attempt standard HPTU unit-wise descriptive questions.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = paper.filePath.replace(/\.pdf$/i, '.txt');
    a.click();
    URL.revokeObjectURL(url);
    pushToast('PYQ Package Downloaded', `${paper.subjectCode} (${paper.examYear}) saved.`, 'success');
  };

  const handleAddPyq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectCode.trim() || !subjectName.trim()) return;
    campusService.mutate((draft) => {
      draft.pyqPapers.unshift({
        id: `pyq-${Date.now()}`,
        subjectCode: subjectCode.toUpperCase(),
        subjectName,
        branchCode: uploadBranch,
        semester: uploadSemester,
        examYear,
        examSession,
        filePath: `hptu-${subjectCode.toLowerCase()}-${examYear}.pdf`,
      });
    });
    pushToast('PYQ Archived', `${subjectCode.toUpperCase()} (${uploadBranch} Sem ${uploadSemester}) added.`, 'success');
    setSubjectCode('');
    setSubjectName('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Previous Year Question Papers (PYQs)"
        subtitle="Search HPTU semester papers by branch, semester, year, and subject code"
        badge="Feature 08"
      />

      <Card className="p-4 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subject code or name (e.g. BTCS104, Physics)..."
            className="pl-9"
          />
        </div>
        <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="sm:w-36">
          <option value="ALL">All Branches</option>
          <option value="CSE">CSE</option>
          <option value="ECE">ECE</option>
          <option value="ME">ME</option>
          <option value="CE">CE</option>
        </Select>
        <Select value={semFilter} onChange={(e) => setSemFilter(e.target.value)} className="sm:w-36">
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
            <option key={sem} value={String(sem)}>Sem {sem}</option>
          ))}
        </Select>
      </Card>

      {!isStudent && (
        <Card className="p-4">
          <form onSubmit={handleAddPyq} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
            <Input value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} placeholder="Code (BTCS301)" required />
            <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="Subject Name" required />
            <Select value={uploadBranch} onChange={(e) => setUploadBranch(e.target.value)}>
              <option value="CSE">CSE</option>
              <option value="ECE">ECE</option>
              <option value="ME">ME</option>
              <option value="CE">CE</option>
            </Select>
            <Select value={uploadSemester} onChange={(e) => setUploadSemester(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Sem {s}</option>
              ))}
            </Select>
            <Input type="number" min={2015} max={2027} value={examYear} onChange={(e) => setExamYear(Number(e.target.value))} />
            <Select value={examSession} onChange={(e) => setExamSession(e.target.value)}>
              <option value="Nov-Dec">Nov-Dec</option>
              <option value="May-June">May-June</option>
            </Select>
            <Button type="submit" variant="primary">
              <Plus className="w-4 h-4" /> Archive
            </Button>
          </form>
        </Card>
      )}

      {paged.items.length === 0 ? (
        <EmptyState
          title="No question papers matched"
          description="Try clearing your search filter or choosing All Branches / All Semesters."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paged.items.map((paper) => (
              <Card key={paper.id} className="p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="navy" className="font-mono">{paper.subjectCode}</Badge>
                    <Badge tone="neutral">{paper.examYear}</Badge>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#090D16] mt-2.5 flex items-start gap-2">
                    <FileText className="w-4 h-4 text-[#172A46] shrink-0 mt-0.5" />
                    <span>{paper.subjectName}</span>
                  </h3>
                  <p className="text-[11px] text-[#475569] mt-1">
                    {paper.branchCode} • Sem {paper.semester} • {paper.examSession}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => setPreviewPaper(paper)}>
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                  <Button type="button" size="sm" variant="primary" className="flex-1" onClick={() => handleDownloadPaper(paper)}>
                    <Download className="w-3.5 h-3.5" /> Download
                  </Button>
                </div>
              </Card>
            ))}
          </div>
          <PaginationBar
            page={paged.page}
            totalPages={paged.totalPages}
            totalItems={paged.totalItems}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        isOpen={Boolean(previewPaper)}
        onClose={() => setPreviewPaper(null)}
        title={previewPaper ? `${previewPaper.subjectCode} — ${previewPaper.subjectName}` : ''}
        subtitle={previewPaper ? `${previewPaper.branchCode} • Sem ${previewPaper.semester} • ${previewPaper.examSession} ${previewPaper.examYear}` : ''}
      >
        {previewPaper && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 font-mono space-y-2 text-[#090D16]">
              <p className="font-bold">HIMACHAL PRADESH TECHNICAL UNIVERSITY (HPTU)</p>
              <p className="text-[#475569]">Archive File: pyq-papers-bucket/{previewPaper.filePath}</p>
              <p className="pt-2 border-t border-[#E2E8F0]">Section A: Short Compulsory Questions (10 × 2 = 20 Marks)</p>
              <p>Section B & C: Unit-wise Analytical Questions (4 × 10 = 40 Marks)</p>
            </div>
            <Button type="button" variant="primary" className="w-full" onClick={() => handleDownloadPaper(previewPaper)}>
              <Download className="w-4 h-4" /> Download Archive Sheet
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
