import {
  Award,
  Bell,
  Building2,
  Bus,
  Car,
  CheckSquare,
  Cpu,
  Library,
  QrCode,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { Badge, Button, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

/* -------------------------------------------------------------------------- */
/* Admin Deck (4 Slides — Uniform #F8FAFC + #FFFFFF cards)                    */
/* -------------------------------------------------------------------------- */
export const useAdminReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [{ id: 'adm-l', title: 'Loading', shortLabel: 'Loading', tone: 'white', icon: Settings, render: () => <SkeletonBlock className="h-64" /> }],
    };
  }
  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const staff = snapshot.accounts.filter((a) => !a.studentProfile);

  return {
    isLoading: false,
    slides: [
      {
        id: 'adm-overview',
        title: 'College Overview',
        shortLabel: 'Overview',
        tone: 'white',
        icon: Building2,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone="navy">System Admin Console</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="h-1.5 bg-[#0A192F]" />
              <div className="p-5 space-y-4">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">HIET Campus Governance</h1>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <p className="font-mono text-3xl font-extrabold text-[#090D16]">{students.length}</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Students</p>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <p className="font-mono text-3xl font-extrabold text-[#090D16]">{staff.length}</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Staff Accounts</p>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <p className="font-mono text-3xl font-extrabold text-[#090D16]">{snapshot.departments.length}</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Departments</p>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <p className="font-mono text-3xl font-extrabold text-[#090D16]">{snapshot.hostels.length}</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Hostels</p>
                  </div>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup', 'Full Admin Setup Console')}
            >
              Open Full Admin Console
            </Button>
          </div>
        ),
      },
      {
        id: 'adm-roles',
        title: 'Multi-Role Assignment Matrix',
        shortLabel: 'Role Matrix',
        tone: 'white',
        icon: Users,
        render: (ctx) => (
          <div className="space-y-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">RBAC Governance</span>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                Multi-Role Assignment Matrix
              </h2>
              <p className="text-xs text-[#475569]">
                Assign Faculty + HOD + Class In-Charge + Gender-Isolated Warden permissions cleanly on one teacher credential.
              </p>
            </div>
            <Button type="button" variant="primary" className="w-full h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/admin-setup', 'Multi-Role Matrix')}>
              Manage Staff Roles
            </Button>
          </div>
        ),
      },
      {
        id: 'adm-csv-device',
        title: 'Bulk CSV & Device ID Reset',
        shortLabel: 'CSV & Devices',
        tone: 'white',
        icon: Upload,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone="safe"><Cpu className="w-3 h-3" /> Anti-Proxy Controls</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Bulk CSV Import &amp; Device Reset</h2>
              <p className="text-xs text-[#475569]">
                Zod-validated CSV roster import and lost-phone Device ID reset controls.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup', 'Bulk CSV & Device Reset')}
            >
              Launch Import &amp; Device Tools
            </Button>
          </div>
        ),
      },
      {
        id: 'adm-setup',
        title: 'Academics, Hostels & Zones',
        shortLabel: 'Campus Setup',
        tone: 'white',
        icon: Settings,
        render: (ctx) => (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Departments, Hostels &amp; Zones</h2>
              <p className="text-xs text-[#475569]">
                Configure {snapshot.campusZones.length} geofenced zones, academic branches, and Boys/Girls hostel capacity.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup', 'Campus Masters Setup')}
            >
              Configure Campus Masters
            </Button>
          </div>
        ),
      },
    ],
  };
};

/* -------------------------------------------------------------------------- */
/* Security Guard Deck (3 Slides — Uniform #F8FAFC + #FFFFFF cards)           */
/* -------------------------------------------------------------------------- */
export const useSecurityReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [{ id: 'sec-l', title: 'Loading', shortLabel: 'Loading', tone: 'white', icon: QrCode, render: () => <SkeletonBlock className="h-64" /> }],
    };
  }
  const latestLog = snapshot.checkpointLogs[0];

  return {
    isLoading: false,
    slides: [
      {
        id: 'sec-scan',
        title: 'Live Gate Pass & ID QR Scanner',
        shortLabel: 'QR Scanner',
        tone: 'white',
        icon: QrCode,
        render: (ctx) => (
          <div className="space-y-4 text-center">
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-6 space-y-3">
              {/* Dark viewfinder frame only inside white card */}
              <div className="w-24 h-24 mx-auto rounded-3xl bg-[#090D16] text-white flex items-center justify-center shadow-md">
                <QrCode className="w-12 h-12" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Main Gate QR Terminal</h1>
              <p className="text-xs text-[#475569]">
                Verify Day Scholar Gate Passes, Hostel Out-Passes, and Digital ID cards. Rejects expired or duplicate exits.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Live Gate QR Scanner')}
            >
              Open Gate Scanner
            </Button>
          </div>
        ),
      },
      {
        id: 'sec-log',
        title: 'Checkpoint In/Out Audit Log',
        shortLabel: 'Audit Log',
        tone: 'white',
        icon: ShieldCheck,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone="navy">{snapshot.checkpointLogs.length} Logged Events</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Real-Time Audit Log</h2>
              {latestLog && (
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs space-y-1">
                  <p className="font-extrabold text-[#090D16]">{latestLog.subjectName}</p>
                  <p className="text-[#475569]">{latestLog.notes}</p>
                  <p className="font-mono text-[10px] font-bold text-[#059669]">{latestLog.action.toUpperCase()} • {latestLog.createdAt}</p>
                </div>
              )}
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Full Checkpoint Audit Log')}
            >
              View Full Audit Log
            </Button>
          </div>
        ),
      },
      {
        id: 'sec-visitor',
        title: 'Visitor & Vehicle Registration',
        shortLabel: 'Visitors',
        tone: 'white',
        icon: Car,
        render: (ctx) => (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                Visitor &amp; Vehicle Desk
              </h2>
              <p className="text-xs text-[#475569]">
                Record parent visits, delivery vehicles, and HP registration numbers cleanly at the main checkpoint.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Register Visitor & Vehicle')}
            >
              <Car className="w-4 h-4" /> Log Visitor / Vehicle
            </Button>
          </div>
        ),
      },
    ],
  };
};

/* -------------------------------------------------------------------------- */
/* Library Staff Deck (2 Slides — Uniform #F8FAFC + #FFFFFF cards)            */
/* -------------------------------------------------------------------------- */
export const useLibraryReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [{ id: 'lib-l', title: 'Loading', shortLabel: 'Loading', tone: 'white', icon: Library, render: () => <SkeletonBlock className="h-64" /> }],
    };
  }
  const renewals = snapshot.libraryIssues.filter((i) => i.renewalRequested && !i.returnedAt).length;

  return {
    isLoading: false,
    slides: [
      {
        id: 'lib-opac',
        title: 'OPAC Catalog & Issue/Return',
        shortLabel: 'OPAC Desk',
        tone: 'white',
        icon: Library,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone="navy">{snapshot.libraryBooks.length} Titles</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Library OPAC &amp; Circulation</h1>
              <p className="text-xs text-[#475569]">
                Search books by ISBN/title, check shelf availability, and issue or check-in student returns cleanly.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/library', 'Library OPAC & Circulation')}
            >
              Open Circulation Desk
            </Button>
          </div>
        ),
      },
      {
        id: 'lib-renewals',
        title: 'Renewals & No-Dues Clearance',
        shortLabel: 'No-Dues',
        tone: 'white',
        icon: CheckSquare,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone={renewals > 0 ? 'pending' : 'safe'}>{renewals} Pending Renewals</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                Renewals &amp; Library No-Dues
              </h2>
              <p className="text-xs text-[#475569]">Approve loan extensions and verify final exam library clearances.</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="primary" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/library', 'Approve Book Renewals')}>
                Renewals
              </Button>
              <Button type="button" variant="outline" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/no-dues', 'Library No-Dues Clearance')}>
                No-Dues
              </Button>
            </div>
          </div>
        ),
      },
    ],
  };
};

/* -------------------------------------------------------------------------- */
/* Parent Deck (3 Slides — Uniform #F8FAFC + #FFFFFF cards)                   */
/* -------------------------------------------------------------------------- */
export const useParentReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const child =
    snapshot?.accounts.find((a) => a.studentProfile?.parentUserId === user?.id) ??
    snapshot?.accounts.find((a) => a.studentProfile);
  const { data: summary = [] } = useStudentAttendanceSummary(child?.id);

  if (isLoading || !snapshot || !child?.studentProfile) {
    return {
      isLoading: true,
      slides: [{ id: 'par-l', title: 'Loading', shortLabel: 'Loading', tone: 'white', icon: Users, render: () => <SkeletonBlock className="h-64" /> }],
    };
  }

  const totalSess = summary.reduce((s, x) => s + x.totalSessions, 0);
  const effPres = summary.reduce((s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures), 0);
  const pct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;
  const fees = snapshot.feesByStudent[child.id];
  const bus = snapshot.busRoutes[0];

  return {
    isLoading: false,
    slides: [
      {
        id: 'par-attendance',
        title: 'Ward Attendance & 75% Risk',
        shortLabel: 'Attendance',
        tone: 'white',
        icon: ShieldAlert,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone={pct >= 75 ? 'safe' : 'critical'}>{pct >= 75 ? 'HPTU Safe' : 'Below 75%'}</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="h-1.5 bg-[#0A192F]" />
              <div className="p-5 space-y-2">
                <p className="text-xs font-semibold text-[#475569]">
                  Ward: {child.fullName} (<span className="font-mono">{child.studentProfile?.rollNo}</span>)
                </p>
                <p className="font-mono text-5xl font-extrabold text-[#090D16] tabular-nums">{pct}%</p>
                <p className="text-xs text-[#475569]">Effective attendance across regular &amp; bonus lectures.</p>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/parent-portal', 'Ward Full Attendance & Alerts')}
            >
              Inspect Subject Breakdown
            </Button>
          </div>
        ),
      },
      {
        id: 'par-fees-marks',
        title: 'Sessional Marks & Fee Clearance',
        shortLabel: 'Marks & Fees',
        tone: 'white',
        icon: Receipt,
        render: (ctx) => (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5">
                <Award className="w-4 h-4 text-[#0A192F] mb-1.5" />
                <p className="font-mono text-3xl font-extrabold text-[#090D16]">{child.studentProfile?.cgpa.toFixed(2)}</p>
                <p className="text-[11px] font-bold text-[#475569]">Latest CGPA</p>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5">
                <Receipt className="w-4 h-4 text-[#0A192F] mb-1.5" />
                <p className="font-mono text-2xl font-extrabold text-[#090D16]">₹{(fees?.balanceInr ?? 0).toLocaleString('en-IN')}</p>
                <p className="text-[11px] font-bold text-[#475569]">Fee Balance</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="primary" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/fees', 'Ward Fee Receipts')}>
                Fee Ledger
              </Button>
              <Button type="button" variant="outline" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/results', 'Ward Results')}>
                Results
              </Button>
            </div>
          </div>
        ),
      },
      {
        id: 'par-bus-notices',
        title: 'Live Bus ETA & Official Notices',
        shortLabel: 'Bus & Notices',
        tone: 'white',
        icon: Bus,
        render: (ctx) => (
          <div className="space-y-4">
            <Badge tone="navy">{bus?.routeCode ?? 'BUS'} • {bus?.etaMinutes ?? 12}m ETA</Badge>
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                {bus?.routeName ?? 'College Bus Route'}
              </h2>
              <p className="text-xs text-[#475569]">
                Latest circular: {snapshot.notices[0]?.title ?? 'No new notices.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="primary" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/transport', 'Live Bus Tracker & Alerts')}>
                <Bus className="w-4 h-4" /> Bus GPS
              </Button>
              <Button type="button" variant="outline" className="h-12 rounded-2xl" onClick={() => ctx.openModuleSheet('/app/notices', 'Official Circulars')}>
                <Bell className="w-4 h-4" /> Notices
              </Button>
            </div>
          </div>
        ),
      },
    ],
  };
};
