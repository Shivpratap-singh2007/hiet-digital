import React, { useState } from 'react';
import { FileCheck, Printer, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { APP_META } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { QrCodeCard } from '@/components/widgets/QrCodeCard';
import { Badge, Button, Card, ErrorState, PageHeader, Select, SkeletonBlock } from '@/components/ui/Primitives';

export const AdmitCardPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const [selectedStudentId, setSelectedStudentId] = useState('usr-std-aditya');

  const isParent = activeRole === 'parent';
  const students = snapshot?.accounts.filter((a) => a.studentProfile) ?? [];
  const linkedWard = students.find((a) => a.studentProfile?.parentUserId === user?.id);
  const canPickStudent = !isStudent && !isParent;

  const targetStudent = isStudent
    ? user
    : isParent
    ? linkedWard ?? students[0]
    : students.find((a) => a.id === selectedStudentId) ?? students[0];

  const { data: summary = [] } = useStudentAttendanceSummary(targetStudent?.id);

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  if (!targetStudent?.studentProfile) {
    return <ErrorState message="No student record available for Hall Ticket generation." />;
  }

  const sp = targetStudent.studentProfile;
  const totalSess = summary.reduce((s, x) => s + x.totalSessions, 0);
  const effPres = summary.reduce(
    (s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures),
    0
  );
  const attendancePct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;
  const feeBalance = snapshot.feesByStudent[targetStudent.id]?.balanceInr ?? 0;
  const noDuesUnits = snapshot.noDuesByStudent[targetStudent.id] ?? [];
  const noDuesCleared = noDuesUnits.every((u) => u.status === 'approved');

  const blockers: string[] = [];
  if (attendancePct < 75) blockers.push(`Effective attendance is ${attendancePct}% (minimum 75% required).`);
  if (feeBalance > 0) blockers.push(`Pending fee dues of Rs. ${feeBalance.toLocaleString('en-IN')}.`);
  if (!noDuesCleared) blockers.push('One or more No-Dues Clearance units are pending approval.');

  const isEligible = blockers.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Examination Admit Card (Hall Ticket)"
        subtitle="Automatically gated by Attendance (>=75%), Fee Zero-Dues, and 5-Department Clearance"
        badge="Feature 17"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canPickStudent && (
              <Select
                value={targetStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-60"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.studentProfile?.rollNo})
                  </option>
                ))}
              </Select>
            )}
            {isEligible && (
              <Button type="button" size="sm" variant="primary" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Print Hall Ticket
              </Button>
            )}
          </div>
        }
      />

      {!isEligible && (
        <Card className="p-5 border-red-200 bg-white space-y-2.5">
          <div className="flex items-center gap-2 text-[#DC2626]">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-sm font-extrabold">
              Hall Ticket Hold Active for {targetStudent.fullName} — Eligibility Gate
            </h2>
          </div>
          <ul className="list-disc pl-5 text-xs text-[#090D16] space-y-1">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Card>
      )}

      {isEligible && (
        <Card className="p-6 max-w-3xl mx-auto border-[#0A192F] shadow-lg space-y-5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#0A192F] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#172A46]">
                {APP_META.university}
              </p>
              <h2 className="text-lg font-extrabold text-[#090D16]">{APP_META.institution}</h2>
              <p className="text-xs text-[#475569]">END-SEMESTER EXAMINATION ADMIT CARD • SESSION DEC 2026</p>
            </div>
            <Badge tone="safe">
              <CheckCircle2 className="w-3.5 h-3.5" /> CLEARED & ELIGIBLE
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase text-[#475569] font-bold">Candidate Name</p>
                <p className="font-extrabold text-[#090D16]">{targetStudent.fullName}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#475569] font-bold">University Roll No</p>
                <p className="font-mono font-extrabold text-[#0A192F]">{sp.rollNo}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#475569] font-bold">Programme / Sem</p>
                <p className="font-bold text-[#090D16]">B.Tech {sp.branchCode} • Sem {sp.semester}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#475569] font-bold">Assigned Hall & Desk</p>
                <p className="font-mono font-bold text-[#090D16]">{sp.examHall} ({sp.examSeat})</p>
              </div>
            </div>
            <QrCodeCard
              value={`HIET-HALLTICKET:${sp.rollNo}:2026`}
              label={sp.rollNo}
              size={96}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase text-[#475569]">Registered Examination Papers</p>
            {snapshot.subjects.map((sub) => (
              <div key={sub.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#090D16]">
                  <span className="font-mono text-[#172A46] mr-2">{sub.code}</span> {sub.name}
                </span>
                <span className="font-mono text-[11px] text-[#059669] font-bold flex items-center gap-1">
                  <FileCheck className="w-3.5 h-3.5" /> Cleared
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
