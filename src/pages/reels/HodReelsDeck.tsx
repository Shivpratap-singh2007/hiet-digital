import { Bell, BookOpen, Building2, QrCode, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { Badge, Button, ChartSummary, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

export const useHodReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { activeDepartmentId, activeRoleAssignment } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();

  if (isLoading || !snapshot || !user) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'hod-loading',
          title: 'Loading Department',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Building2,
          render: () => <SkeletonBlock className="h-64 w-full" />,
        },
      ],
    };
  }

  const deptCode = activeRoleAssignment?.departmentCode ?? 'CSE';
  const deptStudents = snapshot.accounts.filter(
    (a) => a.studentProfile && (!activeDepartmentId || a.studentProfile.departmentId === activeDepartmentId)
  );
  const deptClasses = snapshot.classes.filter(
    (c) => !activeDepartmentId || c.departmentId === activeDepartmentId
  );
  const deptFaculty = snapshot.facultyPresence.filter((f) => f.departmentCode === deptCode);
  const summaryMap = campusService.getAttendanceSummaryMap(deptStudents.map((s) => s.id));

  let sumPct = 0;
  let criticalCount = 0;
  for (const st of deptStudents) {
    const subs = summaryMap[st.id] ?? [];
    const total = subs.reduce((s, x) => s + x.totalSessions, 0);
    const eff = subs.reduce((s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures), 0);
    const pct = total > 0 ? (eff / total) * 100 : 100;
    sumPct += pct;
    if (pct < 75) criticalCount += 1;
  }
  const deptAvgPct = deptStudents.length > 0 ? Math.round((sumPct / deptStudents.length) * 10) / 10 : 100;
  const runningSessions = snapshot.attendanceSessions.filter((s) => s.isActive).length;
  const completedUnits = snapshot.syllabusUnits.filter((u) => u.isCompleted).length;
  const syllabusPct =
    snapshot.syllabusUnits.length > 0
      ? Math.round((completedUnits / snapshot.syllabusUnits.length) * 100)
      : 0;

  const slides: ReelSlideDef[] = [
    {
      id: 'hod-pulse',
      title: `${deptCode} Department Live Pulse`,
      shortLabel: 'Dept Pulse',
      tone: 'white',
      icon: Building2,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="navy">{deptCode} Department</Badge>
            <Badge tone="safe">{runningSessions} Running Classes</Badge>
          </div>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
            <div className="h-1.5 bg-[#0A192F]" />
            <div className="p-5 space-y-4">
              <div>
                <p className="font-mono text-5xl font-extrabold text-[#090D16] tabular-nums">{deptAvgPct}%</p>
                <p className="text-sm font-bold text-[#475569] mt-1">Department Average Attendance</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-2xl font-extrabold text-[#090D16]">
                    {deptFaculty.filter((f) => f.inCollege).length}/{Math.max(1, deptFaculty.length)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#475569]">Faculty Present</p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-2xl font-extrabold text-[#090D16]">{deptStudents.length}</p>
                  <p className="text-[11px] font-semibold text-[#475569]">Enrolled Students</p>
                </div>
              </div>
            </div>
          </div>
          </div>
          <Button type="button" variant="primary" className="w-full h-12 rounded-2xl" onClick={() => ctx.goToSlide(1)}>
            Inspect Dept Classes
          </Button>
        </div>
      ),
    },
    {
      id: 'hod-classes',
      title: 'Department Classes & QR Control',
      shortLabel: 'Dept Classes',
      tone: 'white',
      icon: QrCode,
      render: (ctx) => (
        <div className="space-y-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Direct Attendance Control</h2>
          <div className="space-y-2.5">
            {deptClasses.map((cls) => (
              <div key={cls.id} className="rounded-2xl bg-white border border-[#E2E8F0] shadow-sm p-4 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#090D16]">{cls.branchCode} Sem {cls.semester} Sec {cls.section}</p>
                  <p className="font-mono text-[10px] text-[#475569]">AY {cls.academicYear}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => ctx.openModuleSheet('/app/attendance', `QR Attendance • ${cls.branchCode}`)}
                >
                  <QrCode className="w-3.5 h-3.5" /> Launch QR
                </Button>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'hod-defaulters',
      title: 'Department Defaulters (<75%)',
      shortLabel: 'Defaulters',
      tone: 'white',
      icon: ShieldAlert,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <Badge tone={criticalCount > 0 ? 'critical' : 'safe'}>{criticalCount} Critical</Badge>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
            <h2 className="text-xl font-extrabold text-[#090D16] tracking-tight">
              {deptCode} Compliance Interventions
            </h2>
            <p className="font-mono text-5xl font-extrabold text-[#DC2626] tabular-nums">{criticalCount}</p>
            <p className="text-xs font-bold text-[#475569]">Students requiring parent alert</p>
          </div>
          </div>
          <Button
            type="button"
            variant="danger"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/risk-compliance', `${deptCode} Defaulter Interventions`)}
          >
            Open Compliance &amp; Alerts
          </Button>
        </div>
      ),
    },
    {
      id: 'hod-syllabus-notices',
      title: 'Syllabus Coverage & Broadcasts',
      shortLabel: 'Coverage & News',
      tone: 'white',
      icon: BookOpen,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <Badge tone="safe">{syllabusPct}% Dept Syllabus</Badge>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight text-[#090D16]">
              Faculty, Coverage &amp; {deptCode} Broadcasts
            </h2>
            <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-300 ease-out"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, syllabusPct / 100))})` }}
              />
            </div>
            <ChartSummary
              text={`${completedUnits} of ${snapshot.syllabusUnits.length} units (${syllabusPct}%) are complete in ${deptCode}. ${Math.max(0, snapshot.syllabusUnits.length - completedUnits)} unit(s) remain in progress.`}
            />
          </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/syllabus', `${deptCode} Syllabus Coverage`)}
            >
              <BookOpen className="w-4 h-4" /> Syllabus
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/notices', `${deptCode} Broadcasts`)}
            >
              <Bell className="w-4 h-4" /> Broadcast
            </Button>
          </div>
        </div>
      ),
    },
  ];

  return { slides, isLoading: false };
};
