import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstDateString } from '@/lib/istDate';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  ChartSummary,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const SyllabusPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [newSubjectId, setNewSubjectId] = useState('sub-btcs104');
  const [newTitle, setNewTitle] = useState('');
  const [newTopics, setNewTopics] = useState('');
  const [stagedUnits, setStagedUnits] = useState<Record<string, boolean>>({});
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const totalUnits = snapshot.syllabusUnits.length;
  const completedUnits = snapshot.syllabusUnits.filter(
    (u) => stagedUnits[u.id] ?? u.isCompleted
  ).length;
  const overallCoveragePct = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
  const dirtyUnitCount = Object.keys(stagedUnits).length;

  const toggleUnit = (unitId: string, currentVal: boolean) => {
    if (isStudent) return;
    setStagedUnits((prev) => ({ ...prev, [unitId]: !currentVal }));
  };

  const handleSaveSyllabus = (): SaveResult => {
    if (dirtyUnitCount === 0) return { ok: true, message: 'No changes to save' };
    campusService.mutate((draft) => {
      Object.entries(stagedUnits).forEach(([unitId, completed]) => {
        const unit = draft.syllabusUnits.find((u) => u.id === unitId);
        if (!unit) return;
        unit.isCompleted = completed;
        unit.completedAt = completed ? getIstDateString() : null;
      });
    });
    const pctNow = overallCoveragePct;
    setStagedUnits({});
    return { ok: true, message: `Syllabus Saved (${pctNow}% Completed)` };
  };

  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const subj = snapshot.subjects.find((s) => s.id === newSubjectId) ?? snapshot.subjects[0];
    const unitNum =
      snapshot.syllabusUnits.filter((u) => u.subjectId === subj.id).length + 1;
    campusService.mutate((draft) => {
      draft.syllabusUnits.push({
        id: `syl-${Date.now()}`,
        subjectId: subj.id,
        subjectCode: subj.code,
        unitNumber: unitNum,
        title: newTitle,
        topicsSummary: newTopics || 'Scheduled curriculum topics',
        isCompleted: false,
        completedAt: null,
      });
    });
    pushToast('Unit Added', `Unit ${unitNum} added to ${subj.code}.`, 'success');
    setNewTitle('');
    setNewTopics('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="HPTU Syllabus Progress Tracker"
        subtitle="Real-time unit coverage updated by faculty with HOD department overview"
        badge="Feature 07"
      />

      {/* Department-Wide Coverage Strip */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#0A192F] text-white border-[#172A46]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
            Department-Wide Curriculum Coverage
          </p>
          <p className="text-sm font-extrabold mt-0.5">
            {completedUnits} of {totalUnits} syllabus units completed across {snapshot.subjects.length} subjects
          </p>
        </div>
        <span className="font-mono text-2xl font-extrabold">{overallCoveragePct}%</span>
      </Card>

      {!isStudent && (
        <Card className="p-4">
          <form onSubmit={handleAddUnit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select value={newSubjectId} onChange={(e) => setNewSubjectId(e.target.value)}>
              {snapshot.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </Select>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New Unit Title"
              required
            />
            <Input
              value={newTopics}
              onChange={(e) => setNewTopics(e.target.value)}
              placeholder="Topics covered"
            />
            <Button type="submit" variant="primary">
              <Plus className="w-4 h-4" /> Add Unit
            </Button>
          </form>
        </Card>
      )}

      <div className="space-y-4">
        {snapshot.subjects.map((sub) => {
          const units = snapshot.syllabusUnits.filter((u) => u.subjectId === sub.id);
          const done = units.filter((u) => u.isCompleted).length;
          const pct = units.length > 0 ? Math.round((done / units.length) * 100) : 0;

          return (
            <Card key={sub.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#0A192F]" />
                    <span className="font-mono text-[#172A46]">{sub.code}</span> — {sub.name}
                  </h2>
                  <p className="text-[11px] text-[#475569] mt-0.5">Faculty: {sub.facultyName}</p>
                </div>
                <Badge tone={pct >= 75 ? 'safe' : 'navy'}>{pct}% Completed</Badge>
              </div>

              <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-300 ease-out"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})` }}
                />
              </div>
              <ChartSummary
                text={
                  units.length === 0
                    ? `No syllabus units have been added for ${sub.code} yet.`
                    : `${done} of ${units.length} units (${pct}%) are complete in ${sub.code}; ${units.length - done} remain.`
                }
              />

              {units.length === 0 ? (
                <p className="text-xs text-[#475569]">No syllabus units added yet.</p>
              ) : (
                <div className="space-y-2">
                  {units.map((unit) => {
                    const effectiveDone = stagedUnits[unit.id] ?? unit.isCompleted;
                    return (
                    <div
                      key={unit.id}
                      onClick={() => toggleUnit(unit.id, effectiveDone)}
                      className={`rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3 ${
                        !isStudent ? 'cursor-pointer hover:border-[#0A192F]' : ''
                      }`}
                    >
                      <div>
                        <p className="text-xs font-extrabold text-[#090D16]">
                          Unit {unit.unitNumber}: {unit.title}
                        </p>
                        <p className="text-[11px] text-[#475569]">{unit.topicsSummary}</p>
                      </div>
                      <Badge tone={effectiveDone ? 'safe' : 'pending'}>
                        <CheckCircle2 className="w-3 h-3" />
                        {effectiveDone ? `Done${unit.completedAt ? ` (${unit.completedAt})` : ''}` : 'In Progress'}
                      </Badge>
                    </div>
                  );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {!isStudent && (
        <SaveActionBar
          sticky
          guardKey="syllabus-progress"
          label="Save Syllabus Progress"
          isDirty={dirtyUnitCount > 0}
          disabled={dirtyUnitCount === 0}
          summary={`${overallCoveragePct}% Completed`}
          isPreviewMode={isPreviewMode}
          onSave={handleSaveSyllabus}
        />
      )}
    </div>
  );
};
