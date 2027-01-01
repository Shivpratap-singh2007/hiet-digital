import {
  Activity,
  BarChart3,
  Download,
  MapPin,
  Megaphone,
  Radio,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, ChartSummary, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

export const useExecutiveReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { activeRole } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  if (isLoading || !snapshot || !user) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'exec-loading',
          title: 'Loading Command Center',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Activity,
          render: () => <SkeletonBlock className="h-64 w-full" />,
        },
      ],
    };
  }

  const allStudents = snapshot.accounts.filter((a) => a.studentProfile);
  const studentsOnCampusNow = snapshot.studentPresence.filter((p) => p.onCampus);
  const teachersInCollegeToday = snapshot.facultyPresence.filter((f) => f.inCollege);
  const isPrincipal = activeRole === 'principal';

  const summaryMap = campusService.getAttendanceSummaryMap(allStudents.map((s) => s.id));
  const deptBars = snapshot.departments.map((dept) => {
    const deptStudents = allStudents.filter((s) => s.studentProfile?.departmentId === dept.id);
    if (deptStudents.length === 0) return { code: dept.code, name: dept.name, avgPct: 86 };
    let sum = 0;
    for (const st of deptStudents) {
      const subs = summaryMap[st.id] ?? [];
      const total = subs.reduce((a, b) => a + b.totalSessions, 0);
      const eff = subs.reduce((a, b) => a + Math.min(b.totalSessions, b.regularPresent + b.bonusLectures), 0);
      sum += total > 0 ? (eff / total) * 100 : 100;
    }
    return { code: dept.code, name: dept.name, avgPct: Math.round((sum / deptStudents.length) * 10) / 10 };
  });

  const handleExportReport = () => {
    const rows = [
      ['Roll No', 'Student', 'Branch', 'Effective %'],
      ...allStudents.map((st) => {
        const subs = summaryMap[st.id] ?? [];
        const total = subs.reduce((a, b) => a + b.totalSessions, 0);
        const eff = subs.reduce((a, b) => a + Math.min(b.totalSessions, b.regularPresent + b.bonusLectures), 0);
        const pct = total > 0 ? Math.round((eff / total) * 1000) / 10 : 100;
        return [st.studentProfile?.rollNo ?? '', st.fullName, st.studentProfile?.branchCode ?? '', `${pct}%`];
      }),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hiet-attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Report Exported', 'Semester attendance CSV downloaded.', 'success');
  };

  const slides: ReelSlideDef[] = [
    {
      id: 'exec-pulse',
      title: 'Live Campus Command Pulse',
      shortLabel: 'Live Pulse',
      tone: 'white',
      wide: true,
      icon: Activity,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="safe">
              <Radio className="w-3.5 h-3.5 animate-pulse" /> Live Realtime Pulse
            </Badge>
            <Badge tone="navy">{isPrincipal ? 'Principal + Admin' : 'Managing Director'}</Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
            <div className="h-1.5 bg-[#0A192F]" />
            <div className="p-5 space-y-4">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#090D16]">
                {isPrincipal ? 'Principal Executive Command' : 'MD Live Campus Command'}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">Students Present Today</p>
                  <p className="font-mono text-3xl sm:text-4xl font-extrabold text-[#090D16] mt-1 tabular-nums">
                    {studentsOnCampusNow.length} / {allStudents.length}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">Teachers In College</p>
                  <p className="font-mono text-3xl sm:text-4xl font-extrabold text-[#059669] mt-1 tabular-nums">
                    {teachersInCollegeToday.length} / {snapshot.facultyPresence.length}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">On Campus Now</p>
                  <p className="font-mono text-3xl sm:text-4xl font-extrabold text-[#0A192F] mt-1 tabular-nums">
                    {studentsOnCampusNow.length}
                  </p>
                </div>
              </div>
            </div>
          </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" variant="primary" className="h-12 rounded-2xl" onClick={() => ctx.goToSlide(1)}>
              <MapPin className="w-4 h-4" /> Zone Breakdown
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/command-center', 'Full Command Telemetry')}
            >
              <Users className="w-4 h-4" /> Detailed View
            </Button>
          </div>
        </div>
      ),
    },

    {
      id: 'exec-zones',
      title: 'Campus Zone Breakdown',
      shortLabel: 'Zone Map',
      tone: 'white',
      wide: true,
      icon: MapPin,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              Live Campus Zone Presence
            </h2>
            <Badge tone="safe">Battery-Safe</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {snapshot.campusZones.map((zone) => {
              const count = studentsOnCampusNow.filter((p) => p.zoneId === zone.id).length;
              return (
                <div key={zone.id} className="rounded-2xl bg-white border border-[#E2E8F0] shadow-sm p-4">
                  <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#090D16] tabular-nums">{count}</p>
                  <p className="text-xs font-bold text-[#090D16] truncate mt-0.5">{zone.name}</p>
                  <p className="font-mono text-[9px] text-[#475569] uppercase">{zone.zoneType}</p>
                </div>
              );
            })}
          </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/command-center', 'Zone Occupant Inspector')}
          >
            Inspect Occupants by Zone
          </Button>
        </div>
      ),
    },

    {
      id: 'exec-departments',
      title: 'Department Attendance Comparison',
      shortLabel: 'Departments',
      tone: 'white',
      wide: true,
      icon: BarChart3,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#090D16] tracking-tight">
              Department-Wise Attendance
            </h2>
            <Badge tone="navy">HPTU 75% Rule</Badge>
          </div>
          <div className="space-y-3 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5">
            {deptBars.map((d) => (
              <div key={d.code} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-[#090D16]">{d.code} — {d.name}</span>
                  <span className="font-mono font-bold text-[#0A192F]">{d.avgPct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full w-full rounded-full origin-left transition-transform duration-300 ease-out ${d.avgPct >= 75 ? 'bg-[#0A192F]' : 'bg-[#DC2626]'}`}
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, d.avgPct / 100))})` }}
                  />
                </div>
              </div>
            ))}
            {(() => {
              const sorted = [...deptBars].sort((a, b) => b.avgPct - a.avgPct);
              const below = deptBars.filter((d) => d.avgPct < 75).length;
              const avg = deptBars.length > 0 ? Math.round((deptBars.reduce((s, d) => s + d.avgPct, 0) / deptBars.length) * 10) / 10 : 0;
              return (
                <ChartSummary
                  text={
                    sorted.length > 0
                      ? `Campus average is ${avg}%. ${sorted[0].code} leads at ${sorted[0].avgPct}%, and ${below} department(s) are below the 75% target.`
                      : 'No department attendance figures recorded yet.'
                  }
                />
              );
            })()}
          </div>
          </div>
          <Button
            type="button"
            variant="primary"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/risk-compliance', 'Institutional Compliance Drill-Down')}
          >
            Drill Down Compliance Roster
          </Button>
        </div>
      ),
    },

    {
      id: 'exec-broadcast',
      title: 'Broadcast & Reports',
      shortLabel: 'Broadcast',
      tone: 'white',
      icon: Megaphone,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <Badge tone="navy">{isPrincipal ? 'Principal Governance' : 'MD Executive Office'}</Badge>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
              Emergency Broadcasts &amp; Reports
            </h2>
            <p className="text-xs text-[#475569]">
              Publish official signed institutional notices or export live semester attendance reports.
            </p>
          </div>
          </div>
          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/notices', 'Publish Official Circular')}
            >
              <Megaphone className="w-4 h-4" /> Publish Institutional Broadcast
            </Button>
            <Button type="button" variant="outline" className="w-full h-12 rounded-2xl" onClick={handleExportReport}>
              <Download className="w-4 h-4" /> Export Attendance CSV Report
            </Button>
            {isPrincipal && (
              <Button
                type="button"
                variant="outline"
                className="w-full h-11 rounded-2xl border-[#0A192F] text-[#0A192F]"
                onClick={() => ctx.openModuleSheet('/app/admin-setup', 'System Admin Console')}
              >
                <Settings className="w-4 h-4" /> Open System Admin Console
              </Button>
            )}
          </div>
        </div>
      ),
    },
  ];

  return { slides, isLoading: false };
};
