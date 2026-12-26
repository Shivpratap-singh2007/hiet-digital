import React, { useState } from 'react';
import { Award, CheckCircle2, Play, QrCode, Trash2, UserCheck } from 'lucide-react';
import { QR_CONFIG } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import type { BonusCategory } from '@/types';
import { RotatingQrDisplay } from '@/components/widgets/RotatingQrDisplay';
import { QrGpsScanner } from '@/components/widgets/QrGpsScanner';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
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

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { data: studentSummary = [] } = useStudentAttendanceSummary(user?.id);
  const { pushToast } = useToast();

  // Faculty New QR Session State
  const [selectedSubjectId, setSelectedSubjectId] = useState('sub-btcs104');
  const [selectedClassId, setSelectedClassId] = useState('cls-cse-1a');
  const [roomNo, setRoomNo] = useState('AB-204');
  const [radiusMeters, setRadiusMeters] = useState<number>(QR_CONFIG.defaultRadiusMeters);
  const [activeSessionIndex, setActiveSessionIndex] = useState(0);

  // Bonus Attendance Form State
  const [bonusStudentId, setBonusStudentId] = useState('usr-std-aditya');
  const [bonusSubjectId, setBonusSubjectId] = useState('sub-btcs104');
  const [bonusLectures, setBonusLectures] = useState(2);
  const [bonusCategory, setBonusCategory] = useState<BonusCategory>('rd_lab');
  const [bonusRemarks, setBonusRemarks] = useState('');
  const [bonusProof, setBonusProof] = useState('');
  // Staged Manual Attendance (explicit Save required — never silently commits single clicks)
  const [stagedMarks, setStagedMarks] = useState<Record<string, boolean>>({});
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-80" />;
  }

  const allStudents = snapshot.accounts.filter((a) => a.studentProfile);
  const classStudents = allStudents.filter((a) => a.studentProfile?.classId === selectedClassId);
  const activeSessions = snapshot.attendanceSessions.filter((s) => s.isActive);

  if (isStudent) {
    const classActiveSessions = activeSessions.filter(
      (s) => s.classId === user.studentProfile?.classId
    );
    const myBonusHistory = snapshot.bonusAttendance.filter((b) => b.studentUserId === user.id);

    return (
      <div className="space-y-6">
        <PageHeader
          title="Attendance & Anti-Proxy QR Check-In"
          subtitle="Scan classroom 7s rotating QR within GPS fence or review regular vs semester-end bonus ledger"
          badge="Feature 04"
        />

        <QrGpsScanner activeSessions={classActiveSessions} studentUserId={user.id} />

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Subject-Wise Breakdown (Regular vs Bonus)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {studentSummary.map((sub) => (
              <div key={sub.subjectId} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#0A192F]">
                    {sub.subjectCode}
                  </span>
                  <Badge tone={sub.effectivePercentage >= 75 ? 'safe' : 'critical'}>
                    {sub.effectivePercentage}% Effective
                  </Badge>
                </div>
                <p className="text-xs font-bold text-[#090D16] mt-1">{sub.subjectName}</p>
                <p className="font-mono text-[11px] text-[#475569] mt-1">
                  Regular: {sub.regularPresent}/{sub.totalSessions} ({sub.regularPercentage}%) + Bonus: +{sub.bonusLectures}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#059669]" /> Semester-End Bonus Attendance Ledger
          </h2>
          {myBonusHistory.length === 0 ? (
            <p className="text-xs text-[#475569]">No bonus attendance credits awarded yet.</p>
          ) : (
            <div className="space-y-2">
              {myBonusHistory.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-[#090D16]">
                      {b.subjectCode} • +{b.lecturesAdded} Lectures ({b.category.toUpperCase()})
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      {b.remarks} • Awarded by {b.awardedByName}
                    </p>
                  </div>
                  <Badge tone="safe">+{b.lecturesAdded} Bonus</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // Faculty / HOD / Class In-Charge View
  const safeSession = activeSessions[Math.min(activeSessionIndex, Math.max(0, activeSessions.length - 1))];
  const scannedNames = (safeSession?.scannedStudentIds ?? []).map(
    (id) => allStudents.find((s) => s.id === id)?.fullName ?? id
  );

  const handleLaunchQrSession = (e: React.FormEvent) => {
    e.preventDefault();
    const session = campusService.createAttendanceSession({
      facultyUserId: user.id,
      facultyName: user.fullName,
      subjectId: selectedSubjectId,
      classId: selectedClassId,
      roomNo,
      originLat: 32.2191,
      originLng: 76.1912,
      maxRadiusMeters: radiusMeters,
    });
    setActiveSessionIndex(0);
    pushToast(
      'Live QR Started',
      `Rotating 7s QR launched for ${session.subjectCode} in ${session.roomNo}.`,
      'success'
    );
  };

  const handleStopSession = (sessionId: string) => {
    campusService.mutate((draft) => {
      const target = draft.attendanceSessions.find((s) => s.id === sessionId);
      if (target) target.isActive = false;
    });
    setActiveSessionIndex(0);
    pushToast('Session Closed', 'Live QR token rotation stopped.', 'info');
  };

  const handleToggleManualMark = (studentId: string, present: boolean) => {
    setStagedMarks((prev) => ({ ...prev, [studentId]: present }));
  };

  const stagedEntries = Object.entries(stagedMarks);
  const presentCount = stagedEntries.filter(([, p]) => p).length;
  const absentCount = stagedEntries.length - presentCount;

  const handleSaveManualAttendance = (): SaveResult => {
    if (stagedEntries.length === 0) {
      return { ok: false, error: 'Mark at least one student Present or Absent before saving.' };
    }
    campusService.mutate((draft) => {
      stagedEntries.forEach(([studentId, present]) => {
        const key = `${studentId}:${selectedSubjectId}`;
        const prev = draft.regularAttendanceByStudentSubject[key] ?? { total: 20, present: 16 };
        draft.regularAttendanceByStudentSubject[key] = {
          total: prev.total + 1,
          present: prev.present + (present ? 1 : 0),
        };
      });
    });
    const totalMarked = stagedEntries.length;
    setStagedMarks({});
    return {
      ok: true,
      message: `Attendance Saved (${totalMarked}/${classStudents.length})`,
    };
  };

  const handleAwardBonus = (): SaveResult => {
    if (!bonusRemarks.trim()) {
      return { ok: false, error: 'Enter remarks describing the R&D / NCC / Event activity.' };
    }
    campusService.awardBonusAttendance({
      studentUserId: bonusStudentId,
      subjectId: bonusSubjectId,
      lecturesAdded: bonusLectures,
      category: bonusCategory,
      remarks: bonusRemarks,
      proofPath: bonusProof || undefined,
      awardedByName: user.fullName,
    });
    const count = bonusLectures;
    setBonusRemarks('');
    setBonusProof('');
    return { ok: true, message: `Bonus Saved (+${count} Lectures)` };
  };

  const handleDeleteBonus = (bonusId: string) => {
    campusService.mutate((draft) => {
      draft.bonusAttendance = draft.bonusAttendance.filter((b) => b.id !== bonusId);
    });
    pushToast('Bonus Entry Removed', 'Effective attendance recalculated cleanly.', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty Attendance Control & 7s Rotating QR"
        subtitle="Launch anti-proxy classroom QR projector, mark manual overrides, or manage R&D/NCC/Event bonus credits"
        badge="Feature 04"
      />

      {/* Launch QR Session Form */}
      <Card className="p-5">
        <form onSubmit={handleLaunchQrSession} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">Subject</label>
            <Select value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(e.target.value)}>
              {snapshot.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">Class</label>
            <Select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
              {snapshot.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.branchCode} Sem {c.semester} Sec {c.section}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">Room / Lab</label>
            <Input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">
              GPS Radius ({radiusMeters}m)
            </label>
            <Select value={radiusMeters} onChange={(e) => setRadiusMeters(Number(e.target.value))}>
              <option value={10}>10m Strict Proximity</option>
              <option value={15}>15m Standard Classroom</option>
              <option value={25}>25m Large Seminar Hall</option>
              <option value={30}>30m Max Drift Allowance</option>
            </Select>
          </div>
          <Button type="submit" variant="dark" className="h-10">
            <Play className="w-4 h-4" /> Start Live 7s QR
          </Button>
        </form>
      </Card>

      {/* Active Rotating QR Session Switcher + Display */}
      {safeSession && (
        <div className="space-y-3">
          {activeSessions.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {activeSessions.map((sess, idx) => (
                <Button
                  key={sess.id}
                  type="button"
                  size="sm"
                  variant={idx === activeSessionIndex ? 'primary' : 'outline'}
                  onClick={() => setActiveSessionIndex(idx)}
                >
                  {sess.subjectCode} • {sess.roomNo} ({sess.scannedStudentIds.length})
                </Button>
              ))}
            </div>
          )}
          <RotatingQrDisplay
            key={safeSession.id}
            session={safeSession}
            scannedNames={scannedNames}
            onStopSession={handleStopSession}
          />
        </div>
      )}

      {/* Manual Register & Bonus Attendance Award Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#0A192F]" /> Manual Roll-Call Register
            </h2>
            <span className="font-mono text-[11px] text-[#475569]">
              {snapshot.subjects.find((s) => s.id === selectedSubjectId)?.code} • {classStudents.length} students
            </span>
          </div>
          {classStudents.length === 0 ? (
            <p className="text-xs text-[#475569] py-4">No students enrolled in the selected class.</p>
          ) : (
            <div className="space-y-2">
              {classStudents.map((st) => {
                const subMetrics = campusService
                  .getStudentAttendance(st.id)
                  .find((m) => m.subjectId === selectedSubjectId);

                return (
                  <div
                    key={st.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#090D16]">{st.fullName}</p>
                      <p className="font-mono text-[10px] text-[#475569]">
                        {st.studentProfile?.rollNo} • {subMetrics ? `${subMetrics.effectivePercentage}% (${subMetrics.regularPresent}/${subMetrics.totalSessions}${subMetrics.bonusLectures > 0 ? ` +${subMetrics.bonusLectures}` : ''})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={stagedMarks[st.id] === true ? 'primary' : 'outline'}
                        onClick={() => handleToggleManualMark(st.id, true)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> P
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={stagedMarks[st.id] === false ? 'danger' : 'outline'}
                        onClick={() => handleToggleManualMark(st.id, false)}
                      >
                        A
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <SaveActionBar
            sticky
            guardKey="manual-attendance"
            label="Save Attendance"
            isDirty={stagedEntries.length > 0}
            disabled={stagedEntries.length === 0}
            summary={stagedEntries.length > 0 ? `${presentCount} Present • ${absentCount} Absent` : undefined}
            isPreviewMode={isPreviewMode}
            onSave={handleSaveManualAttendance}
          />
        </Card>

        <Card className="p-5 space-y-4">
          <div className="border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#059669]" /> Award Semester-End Bonus Attendance
            </h2>
            <p className="text-[11px] text-[#475569] mt-0.5">
              Extra lectures for R&D Lab, NCC, NSS, Hackathons, Sports, or College Events without altering daily logs.
            </p>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Student</label>
                <Select value={bonusStudentId} onChange={(e) => setBonusStudentId(e.target.value)}>
                  {allStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.studentProfile?.rollNo})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Subject</label>
                <Select value={bonusSubjectId} onChange={(e) => setBonusSubjectId(e.target.value)}>
                  {snapshot.subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Category</label>
                <Select
                  value={bonusCategory}
                  onChange={(e) => setBonusCategory(e.target.value as BonusCategory)}
                >
                  <option value="rd_lab">R&D Lab Project</option>
                  <option value="ncc">NCC Parade / Camp</option>
                  <option value="nss">NSS Social Drive</option>
                  <option value="hackathon">Hackathon Representation</option>
                  <option value="sports">Inter-College Sports</option>
                  <option value="college_event">Institutional Event Duty</option>
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Bonus Lectures Added
                </label>
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={bonusLectures}
                  onChange={(e) => setBonusLectures(Number(e.target.value))}
                />
              </div>
            </div>

            <Input
              value={bonusRemarks}
              onChange={(e) => setBonusRemarks(e.target.value)}
              placeholder="Remarks (e.g. SIH Hackathon Finalist Duty)"
            />
            <Input
              value={bonusProof}
              onChange={(e) => setBonusProof(e.target.value)}
              placeholder="Proof filename or reference (optional, e.g. ncc-cert.pdf)"
            />

            <SaveActionBar
              guardKey="bonus-attendance"
              label="Save Bonus Attendance"
              isDirty={Boolean(bonusRemarks.trim())}
              disabled={!bonusRemarks.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleAwardBonus}
            />
          </div>
        </Card>
      </div>

      {/* Faculty Bonus Credit Audit Ledger */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#059669]" /> Awarded Bonus Attendance Ledger
          </h2>
          <Badge tone="navy">{snapshot.bonusAttendance.length} Entries</Badge>
        </div>
        {snapshot.bonusAttendance.length === 0 ? (
          <p className="text-xs text-[#475569]">No bonus attendance entries recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {snapshot.bonusAttendance.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#090D16]">
                    {b.studentName} <span className="font-mono text-[#475569]">({b.rollNo})</span> • {b.subjectCode}
                  </p>
                  <p className="text-[11px] text-[#475569]">
                    +{b.lecturesAdded} ({b.category.toUpperCase()}) • {b.remarks} {b.proofPath ? `• Proof: ${b.proofPath}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="safe">+{b.lecturesAdded}</Badge>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleDeleteBonus(b.id)}>
                    <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
