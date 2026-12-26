import React, { useState } from 'react';
import { Award, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const ResultsPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [selectedStudentId, setSelectedStudentId] = useState('usr-std-aditya');
  const [newSubjectCode, setNewSubjectCode] = useState('BTEE103');
  const [newExamLabel, setNewExamLabel] = useState('MST-2');
  const [newMarks, setNewMarks] = useState(25);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const isParent = activeRole === 'parent';
  const linkedWard = snapshot.accounts.find((a) => a.studentProfile?.parentUserId === user.id);
  const canPickAnyStudent = !isStudent && !isParent;

  const targetStudentId = isStudent
    ? user.id
    : isParent
    ? linkedWard?.id ?? 'usr-std-aditya'
    : selectedStudentId;

  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const targetAccount = students.find((s) => s.id === targetStudentId);
  const sessional = snapshot.sessionalMarks.filter((m) => m.studentUserId === targetStudentId);
  const semResults = snapshot.semesterResults[targetStudentId] ?? [];

  const handlePublishMark = (e: React.FormEvent) => {
    e.preventDefault();
    const subj = snapshot.subjects.find((s) => s.code === newSubjectCode) ?? snapshot.subjects[0];
    campusService.mutate((draft) => {
      draft.sessionalMarks.unshift({
        id: `sm-${Date.now()}`,
        studentUserId: targetStudentId,
        subjectCode: subj.code,
        subjectName: subj.name,
        examLabel: newExamLabel,
        marksObtained: Math.min(30, Math.max(0, newMarks)),
        maxMarks: 30,
        isPublished: true,
      });
    });
    pushToast('Sessional Marks Published', `${subj.code} ${newExamLabel} saved.`, 'success');
  };

  const toggleResultStatus = (semester: number) => {
    campusService.mutate((draft) => {
      const list = draft.semesterResults[targetStudentId];
      const item = list?.find((r) => r.semester === semester);
      if (item) {
        item.status = item.status === 'approved' ? 'provisional' : 'approved';
      }
    });
    pushToast('Result Status Updated', `Semester ${semester} status toggled.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sessional Marks & Semester Results (SGPA / CGPA)"
        subtitle={`Verified MST sessional ledger & semester grades for ${targetAccount?.fullName ?? 'Student'}`}
        badge="Feature 11"
        actions={
          canPickAnyStudent && (
            <Select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-60"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.studentProfile?.rollNo})
                </option>
              ))}
            </Select>
          )
        }
      />

      {canPickAnyStudent && (
        <Card className="p-4">
          <form onSubmit={handlePublishMark} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select value={newSubjectCode} onChange={(e) => setNewSubjectCode(e.target.value)}>
              {snapshot.subjects.map((s) => (
                <option key={s.id} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </Select>
            <Select value={newExamLabel} onChange={(e) => setNewExamLabel(e.target.value)}>
              <option value="MST-1">MST-1</option>
              <option value="MST-2">MST-2</option>
              <option value="Lab Practical">Lab Practical</option>
              <option value="Quiz Assessment">Quiz Assessment</option>
            </Select>
            <Input
              type="number"
              min={0}
              max={30}
              value={newMarks}
              onChange={(e) => setNewMarks(Number(e.target.value))}
            />
            <Button type="submit" variant="primary">Publish Mark</Button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Sessional MST Breakdown
          </h2>
          {sessional.length === 0 ? (
            <p className="text-xs text-[#475569]">No sessional scores published yet.</p>
          ) : (
            sessional.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-extrabold text-[#090D16]">
                    {m.subjectCode} • {m.subjectName}
                  </p>
                  <p className="font-mono text-[11px] text-[#475569]">{m.examLabel}</p>
                </div>
                <span className="font-mono text-sm font-extrabold text-[#0A192F]">
                  {m.marksObtained} / {m.maxMarks}
                </span>
              </div>
            ))
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#0A192F]" /> Semester SGPA / CGPA Ledger
          </h2>
          {semResults.length === 0 ? (
            <p className="text-xs text-[#475569]">No semester results published yet.</p>
          ) : (
            semResults.map((res) => (
              <div
                key={res.semester}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-extrabold text-[#090D16]">Semester {res.semester}</p>
                  <p className="font-mono text-[11px] text-[#475569] mt-0.5">
                    Credits Earned: {res.creditsEarned} • Backlogs: {res.backlogs}
                  </p>
                </div>
                <div className="text-right space-y-1.5">
                  <p className="font-mono text-base font-extrabold text-[#0A192F]">
                    SGPA {res.sgpa.toFixed(2)} • CGPA {res.cgpa.toFixed(2)}
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <Badge tone={res.status === 'approved' ? 'safe' : 'pending'}>
                      <CheckCircle2 className="w-3 h-3" /> {res.status.toUpperCase()}
                    </Badge>
                    {canPickAnyStudent && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => toggleResultStatus(res.semester)}
                      >
                        {res.status === 'approved' ? 'Set Provisional' : 'Approve'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};
