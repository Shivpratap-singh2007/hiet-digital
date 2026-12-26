import React, { useState } from 'react';
import { ClipboardCheck, Plus, CheckCircle2, Paperclip } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstDateString } from '@/lib/istDate';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import {
  Badge,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
  Textarea,
} from '@/components/ui/Primitives';

export const AssignmentsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isPreviewMode = Boolean(user?.isDemo);

  const [newTitle, setNewTitle] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('sub-btcs104');
  const [newDue, setNewDue] = useState('2027-01-12');
  const [newMaxMarks, setNewMaxMarks] = useState(10);
  const [newInstructions, setNewInstructions] = useState('');

  const [submissionDraft, setSubmissionDraft] = useState<Record<string, string>>({});
  const [fileDraft, setFileDraft] = useState<Record<string, string>>({});
  const [gradeDraft, setGradeDraft] = useState<Record<string, string>>({});
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const handleCreateAssignment = (): SaveResult => {
    if (!newTitle.trim()) {
      return { ok: false, error: 'Please enter an assignment title before saving.' };
    }
    const subj = snapshot.subjects.find((s) => s.id === newSubjectId) ?? snapshot.subjects[0];
    campusService.mutate((draft) => {
      draft.assignments.unshift({
        id: `asg-${Date.now()}`,
        subjectCode: subj.code,
        subjectName: subj.name,
        classId: 'cls-cse-1a',
        title: newTitle.trim(),
        instructions: newInstructions.trim() || 'Complete and upload PDF solution before deadline.',
        dueDate: newDue,
        maxMarks: newMaxMarks,
        submissionsByStudent: {},
      });
    });
    const savedTitle = newTitle.trim();
    setNewTitle('');
    setNewInstructions('');
    return { ok: true, message: `Assignment Posted: ${savedTitle}` };
  };

  const handleSubmitWork = (asgId: string): SaveResult => {
    const text = submissionDraft[asgId]?.trim();
    if (!text) {
      return { ok: false, error: 'Please write your solution summary or attach your notes before submitting.' };
    }
    campusService.mutate((draft) => {
      const target = draft.assignments.find((a) => a.id === asgId);
      if (!target) return;
      if (!target.submissionsByStudent) target.submissionsByStudent = {};
      target.submissionsByStudent[user.id] = {
        studentUserId: user.id,
        studentName: user.fullName,
        rollNo: user.studentProfile?.rollNo ?? 'HIET-STU',
        submissionText: text,
        submissionFile: fileDraft[asgId]?.trim() || 'solution-upload.pdf',
        submittedAt: getIstDateString(),
      };
    });
    setSubmissionDraft((p) => ({ ...p, [asgId]: '' }));
    return { ok: true, message: 'Submitted & Saved' };
  };

  const handleGradeStudentSubmission = (asgId: string, studentUserId: string, maxMarks: number): SaveResult => {
    const draftKey = `${asgId}:${studentUserId}`;
    const raw = gradeDraft[draftKey] ?? String(maxMarks);
    const marks = Number(raw);
    if (Number.isNaN(marks) || marks < 0 || marks > maxMarks) {
      return { ok: false, error: `Marks must be between 0 and ${maxMarks}.` };
    }
    campusService.mutate((draft) => {
      const target = draft.assignments.find((a) => a.id === asgId);
      const sub = target?.submissionsByStudent?.[studentUserId];
      if (sub) {
        sub.marksAwarded = Math.min(maxMarks, Math.max(0, marks));
        sub.feedback = feedbackDraft[draftKey]?.trim() || 'Evaluated and recorded.';
      } else if (target) {
        target.marksAwarded = Math.min(maxMarks, Math.max(0, marks));
        target.feedback = feedbackDraft[draftKey]?.trim() || 'Evaluated and recorded.';
      }
    });
    return { ok: true, message: `Saved ${marks}/${maxMarks} Marks` };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Coursework & Assignment Portal"
        subtitle="Isolated per-student submissions, file attachments, deadlines & faculty grading remarks"
        badge="Feature 09"
      />

      {!isStudent && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Post New Assignment
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Select value={newSubjectId} onChange={(e) => setNewSubjectId(e.target.value)}>
                {snapshot.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
                ))}
              </Select>
              <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Assignment Title" required />
              <Input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
              <Input type="number" min={5} max={50} value={newMaxMarks} onChange={(e) => setNewMaxMarks(Number(e.target.value))} placeholder="Max Marks" />
            </div>
            <Textarea
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              placeholder="Assignment prompt & submission instructions..."
            />
            <SaveActionBar
              guardKey="assignment-create"
              label="Save & Post Assignment"
              isDirty={Boolean(newTitle.trim() || newInstructions.trim())}
              disabled={!newTitle.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleCreateAssignment}
            />
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {snapshot.assignments.map((asg) => {
          const mySubmission = asg.submissionsByStudent?.[user.id];
          const allSubmissions = Object.values(asg.submissionsByStudent ?? {});
          const legacyVisible =
            asg.submissionText && (!asg.submissionsByStudent || allSubmissions.length === 0) &&
            (user.id === 'usr-std-aditya' || !isStudent);

          return (
            <Card key={asg.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="navy" className="font-mono">{asg.subjectCode}</Badge>
                    <span className="font-mono text-[11px] text-[#475569]">Due: {asg.dueDate}</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#090D16] mt-1.5 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-[#0A192F]" /> {asg.title}
                  </h3>
                </div>
                <Badge
                  tone={
                    isStudent
                      ? mySubmission?.marksAwarded !== undefined || (legacyVisible && asg.marksAwarded !== undefined)
                        ? 'safe'
                        : mySubmission || legacyVisible
                        ? 'pending'
                        : 'neutral'
                      : 'navy'
                  }
                >
                  {isStudent
                    ? mySubmission?.marksAwarded !== undefined
                      ? `Graded: ${mySubmission.marksAwarded}/${asg.maxMarks}`
                      : mySubmission
                      ? 'Submitted & Saved ✓'
                      : legacyVisible && asg.marksAwarded !== undefined
                      ? `Graded: ${asg.marksAwarded}/${asg.maxMarks}`
                      : `Max ${asg.maxMarks} Marks`
                    : `${allSubmissions.length + (legacyVisible ? 1 : 0)} Submissions`}
                </Badge>
              </div>

              <p className="text-xs text-[#475569]">{asg.instructions}</p>

              {/* Student view of their own submission */}
              {isStudent && mySubmission && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                  <p className="font-bold text-[#090D16] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" /> Submitted & Saved ({mySubmission.submittedAt}) • {mySubmission.submissionFile}
                  </p>
                  <p className="text-[#475569]">{mySubmission.submissionText}</p>
                  {mySubmission.feedback && (
                    <p className="text-[#172A46] font-semibold pt-1">
                      Faculty Remarks: {mySubmission.feedback}
                    </p>
                  )}
                </div>
              )}

              {legacyVisible && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                  <p className="font-bold text-[#090D16] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" /> Aditya Nanda ({asg.submissionFile})
                  </p>
                  <p className="text-[#475569]">{asg.submissionText}</p>
                  {asg.feedback && (
                    <p className="text-[#172A46] font-semibold pt-1">Faculty Remarks: {asg.feedback}</p>
                  )}
                </div>
              )}

              {isStudent && !mySubmission && !legacyVisible && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <Textarea
                    value={submissionDraft[asg.id] ?? ''}
                    onChange={(e) => setSubmissionDraft((p) => ({ ...p, [asg.id]: e.target.value }))}
                    placeholder="Write solution summary or notes..."
                  />
                  <div className="flex flex-wrap gap-2 items-center">
                    <label className="w-full sm:w-auto inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span className="truncate max-w-[180px]">
                        {fileDraft[asg.id] || 'Attach PDF/File'}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setFileDraft((p) => ({ ...p, [asg.id]: file.name }));
                        }}
                      />
                    </label>
                  </div>
                  <SaveActionBar
                    guardKey={`asg-submit-${asg.id}`}
                    label="Save & Submit Assignment"
                    isDirty={Boolean(submissionDraft[asg.id]?.trim() || fileDraft[asg.id])}
                    disabled={!submissionDraft[asg.id]?.trim()}
                    isPreviewMode={isPreviewMode}
                    onSave={() => handleSubmitWork(asg.id)}
                  />
                </div>
              )}

              {/* Faculty view of all per-student submissions */}
              {!isStudent && allSubmissions.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  {allSubmissions.map((sub) => {
                    const draftKey = `${asg.id}:${sub.studentUserId}`;
                    return (
                      <div key={sub.studentUserId} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-[#090D16]">
                            {sub.studentName} <span className="font-mono text-[#475569]">({sub.rollNo})</span>
                          </span>
                          <Badge tone={sub.marksAwarded !== undefined ? 'safe' : 'pending'}>
                            {sub.marksAwarded !== undefined ? `${sub.marksAwarded}/${asg.maxMarks}` : 'Needs Grading'}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#475569]">{sub.submissionText} • File: {sub.submissionFile}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2">
                          <Input
                            type="number"
                            min={0}
                            max={asg.maxMarks}
                            value={gradeDraft[draftKey] ?? String(sub.marksAwarded ?? asg.maxMarks)}
                            onChange={(e) => setGradeDraft((p) => ({ ...p, [draftKey]: e.target.value }))}
                          />
                          <Input
                            value={feedbackDraft[draftKey] ?? sub.feedback ?? ''}
                            onChange={(e) => setFeedbackDraft((p) => ({ ...p, [draftKey]: e.target.value }))}
                            placeholder="Faculty remarks..."
                          />
                        </div>
                        <SaveActionBar
                          guardKey={`asg-grade-${draftKey}`}
                          label="Save Marks & Feedback"
                          isDirty={draftKey in gradeDraft || draftKey in feedbackDraft}
                          externalSavedAt={sub.marksAwarded !== undefined ? 'Recorded' : null}
                          isPreviewMode={isPreviewMode}
                          onSave={() => handleGradeStudentSubmission(asg.id, sub.studentUserId, asg.maxMarks)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
