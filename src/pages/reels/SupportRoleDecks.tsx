import {
  ArrowRight,
  Award,
  Bell,
  Building2,
  Bus,
  Car,
  CheckCircle2,
  CheckSquare,
  Cpu,
  FileSpreadsheet,
  Library,
  MapPin,
  QrCode,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { Badge, Button, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

/* -------------------------------------------------------------------------- */
/* Admin Deck (4 Slides — Balanced Full-Height Layout, Zero Jargon)           */
/* -------------------------------------------------------------------------- */
export const useAdminReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

  const { data: liveCounts } = useQuery({
    queryKey: ['live-admin-counts'],
    enabled: isLive,
    staleTime: 30_000,
    queryFn: async () => {
      if (!supabase) return null;
      const [stuRes, profRes, deptRes, hstRes] = await Promise.all([
        supabase.from('student_profiles').select('user_id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('departments').select('id', { count: 'exact', head: true }),
        supabase.from('hostels').select('id', { count: 'exact', head: true }),
      ]);
      const studentCount = stuRes.count ?? 0;
      const totalProfiles = profRes.count ?? 0;
      return {
        students: studentCount,
        staff: Math.max(0, totalProfiles - studentCount),
        departments: deptRes.count ?? 0,
        hostels: hstRes.count ?? 0,
      };
    },
  });

  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'adm-l',
          title: 'Loading',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Settings,
          render: () => <SkeletonBlock className="h-64" />,
        },
      ],
    };
  }

  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const staff = snapshot.accounts.filter((a) => !a.studentProfile);
  const displayStudentsCount = isLive && liveCounts ? liveCounts.students : students.length;
  const displayStaffCount = isLive && liveCounts ? liveCounts.staff : staff.length;
  const displayDeptsCount = isLive && liveCounts ? liveCounts.departments : snapshot.departments.length;
  const displayHostelsCount = isLive && liveCounts ? liveCounts.hostels : snapshot.hostels.length;
  const boundDevices = students.filter((s) => Boolean(s.boundDeviceId)).length;
  const multiRoleStaff = staff.filter((s) => s.roles.length > 1).length;
  const openComplaints = snapshot.complaints.filter((c) => c.status !== 'resolved').length;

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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  System Administration
                </span>
                <Badge tone="safe">
                  <CheckCircle2 className="w-3 h-3" /> Live Synced
                </Badge>
              </div>

              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
                <div className="h-1 bg-[#0A192F] dark:bg-white/20" />
                <div className="p-5 space-y-4">
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                      HIET Campus Governance
                    </h1>
                    <p className="text-xs text-[#475569] mt-1">
                      Central overview of active rosters, academic branches, and residential hostels.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                      <p className="font-mono text-3xl font-extrabold text-[#090D16] tabular-nums">
                        {displayStudentsCount}
                      </p>
                      <p className="text-[11px] font-semibold text-[#475569] mt-0.5">Students</p>
                    </div>
                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                      <p className="font-mono text-3xl font-extrabold text-[#090D16] tabular-nums">
                        {displayStaffCount}
                      </p>
                      <p className="text-[11px] font-semibold text-[#475569] mt-0.5">Staff Accounts</p>
                    </div>
                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                      <p className="font-mono text-3xl font-extrabold text-[#090D16] tabular-nums">
                        {displayDeptsCount}
                      </p>
                      <p className="text-[11px] font-semibold text-[#475569] mt-0.5">Departments</p>
                    </div>
                    <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                      <p className="font-mono text-3xl font-extrabold text-[#090D16] tabular-nums">
                        {displayHostelsCount}
                      </p>
                      <p className="text-[11px] font-semibold text-[#475569] mt-0.5">Hostels</p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-[#475569] font-medium">Open Grievance Tickets</span>
                    <span className="font-mono font-extrabold text-[#090D16]">{openComplaints}</span>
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
              <span>Open Full Admin Console</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Access &amp; Permissions
                </span>
                <Badge tone="navy">{multiRoleStaff} Multi-Role Staff</Badge>
              </div>

              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                    Multi-Role Assignment Matrix
                  </h2>
                  <p className="text-xs text-[#475569] mt-1">
                    Assign Faculty, HOD, Class In-Charge, and Boys/Girls Hostel Warden permissions on one staff account.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-[#475569] font-medium">Total Staff Accounts</span>
                    <span className="font-mono font-extrabold text-[#090D16]">{staff.length}</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-[#475569] font-medium">Gender-Isolated Wardens</span>
                    <Badge tone="safe">Active</Badge>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-[#475569] font-medium">Admin Access Gate</span>
                    <Badge tone="navy">Principal Only</Badge>
                  </div>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup?tab=roles', 'Multi-Role Matrix')}
            >
              <span>Manage Staff Roles</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Roster &amp; Device Controls
                </span>
                <Badge tone="safe">
                  <Cpu className="w-3 h-3" /> {boundDevices} Devices Linked
                </Badge>
              </div>

              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                    Bulk CSV Import &amp; Device Reset
                  </h2>
                  <p className="text-xs text-[#475569] mt-1">
                    Upload student or faculty lists in bulk via CSV and reset device locks for lost phones.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <Smartphone className="w-4 h-4 text-[#0A192F] mb-1.5" />
                    <p className="font-mono text-2xl font-extrabold text-[#090D16]">{boundDevices}</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Locked Phones</p>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#0A192F] mb-1.5" />
                    <p className="font-mono text-2xl font-extrabold text-[#090D16]">CSV</p>
                    <p className="text-[11px] font-semibold text-[#475569]">Bulk Upload Ready</p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between">
                    <span className="text-[#475569] font-medium">Supported Imports</span>
                    <span className="font-bold text-[#090D16]">Students, Faculty, Parents</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between">
                    <span className="text-[#475569] font-medium">Reset Queue</span>
                    <Badge tone="safe">0 Pending</Badge>
                  </div>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup?tab=csv', 'Bulk CSV & Device Reset')}
            >
              <span>Launch Import &amp; Device Tools</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Master Configuration
                </span>
                <Badge tone="navy">{snapshot.campusZones.length} Campus Zones</Badge>
              </div>

              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                    Departments, Hostels &amp; Zones
                  </h2>
                  <p className="text-xs text-[#475569] mt-1">
                    Maintain academic branches, attendance perimeter zones, and separate Boys/Girls hostel capacities.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#475569] font-medium">Academic Departments</span>
                    <span className="font-mono font-extrabold text-[#090D16]">{snapshot.departments.length}</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#475569] font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> GPS Attendance Zones
                    </span>
                    <span className="font-mono font-extrabold text-[#090D16]">{snapshot.campusZones.length}</span>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-[#475569] font-medium">Registered Hostels</span>
                    <span className="font-mono font-extrabold text-[#090D16]">{snapshot.hostels.length}</span>
                  </div>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/admin-setup', 'Campus Masters Setup')}
            >
              <span>Configure Campus Masters</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ),
      },
    ],
  };
};

/* -------------------------------------------------------------------------- */
/* Security Guard Deck (3 Slides — Balanced Full-Height Layout)               */
/* -------------------------------------------------------------------------- */
export const useSecurityReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'sec-l',
          title: 'Loading',
          shortLabel: 'Loading',
          tone: 'white',
          icon: QrCode,
          render: () => <SkeletonBlock className="h-64" />,
        },
      ],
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Main Checkpoint
                </span>
                <Badge tone="safe">Scanner Ready</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-6 text-center space-y-3.5">
                <div className="w-24 h-24 mx-auto rounded-3xl bg-[#090D16] text-white flex items-center justify-center shadow-md border border-slate-700">
                  <QrCode className="w-12 h-12" />
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Main Gate QR Terminal</h1>
                <p className="text-xs text-[#475569] max-w-xs mx-auto">
                  Verify Day Scholar Gate Passes, Hostel Out-Passes, and Digital ID cards. Expired or duplicate passes are automatically rejected.
                </p>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Logged Today</span>
                  <span className="font-mono font-extrabold text-[#090D16]">{snapshot.checkpointLogs.length}</span>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Live Gate QR Scanner')}
            >
              <span>Open Gate Scanner</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Movement Log
                </span>
                <Badge tone="navy">{snapshot.checkpointLogs.length} Logged Events</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
                <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">Real-Time Audit Log</h2>
                {latestLog ? (
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs space-y-1">
                    <p className="font-extrabold text-[#090D16]">{latestLog.subjectName}</p>
                    <p className="text-[#475569]">{latestLog.notes}</p>
                    <p className="font-mono text-[10px] font-bold text-[#059669]">
                      {latestLog.action.toUpperCase()} • {latestLog.createdAt}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#475569]">No gate movements recorded yet today.</p>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Full Checkpoint Audit Log')}
            >
              <span>View Full Audit Log</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Gate Entry Desk
                </span>
                <Badge tone="navy">HP Vehicles</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
                <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                  Visitor &amp; Vehicle Desk
                </h2>
                <p className="text-xs text-[#475569]">
                  Record parent visits, delivery vehicles, and registration numbers at the main checkpoint.
                </p>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Quick Entry</span>
                  <span className="font-bold text-[#090D16]">Name, Purpose &amp; Vehicle No.</span>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/security-gate', 'Register Visitor & Vehicle')}
            >
              <Car className="w-4 h-4" />
              <span>Log Visitor / Vehicle</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ),
      },
    ],
  };
};

/* -------------------------------------------------------------------------- */
/* Library Staff Deck (2 Slides — Balanced Full-Height Layout)                */
/* -------------------------------------------------------------------------- */
export const useLibraryReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  if (isLoading || !snapshot) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'lib-l',
          title: 'Loading',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Library,
          render: () => <SkeletonBlock className="h-64" />,
        },
      ],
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Central Library
                </span>
                <Badge tone="navy">{snapshot.libraryBooks.length} Titles</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                  Library Catalog &amp; Circulation
                </h1>
                <p className="text-xs text-[#475569]">
                  Search books by ISBN or title, check shelf availability, and issue or return student books.
                </p>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs">
                  <span className="text-[#475569]">Pending Renewals</span>
                  <span className="font-mono font-extrabold text-[#090D16]">{renewals}</span>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/library', 'Library OPAC & Circulation')}
            >
              <span>Open Circulation Desk</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Clearance Desk
                </span>
                <Badge tone={renewals > 0 ? 'pending' : 'safe'}>{renewals} Pending Renewals</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
                <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
                  Renewals &amp; Library No-Dues
                </h2>
                <p className="text-xs text-[#475569]">
                  Approve loan extensions and verify final exam library clearances.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="primary"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/library', 'Approve Book Renewals')}
              >
                Renewals
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/no-dues', 'Library No-Dues Clearance')}
              >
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
/* Parent Deck (3 Slides — Balanced Full-Height Layout)                       */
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
      slides: [
        {
          id: 'par-l',
          title: 'Loading',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Users,
          render: () => <SkeletonBlock className="h-64" />,
        },
      ],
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Parent Portal
                </span>
                <Badge tone={pct >= 75 ? 'safe' : 'critical'}>{pct >= 75 ? 'HPTU Safe' : 'Below 75%'}</Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
                <div className="h-1 bg-[#0A192F] dark:bg-white/20" />
                <div className="p-5 space-y-2">
                  <p className="text-xs font-semibold text-[#475569]">
                    Ward: {child.fullName} (<span className="font-mono">{child.studentProfile?.rollNo}</span>)
                  </p>
                  <p className="font-mono text-5xl font-extrabold text-[#090D16] tabular-nums">{pct}%</p>
                  <p className="text-xs text-[#475569]">
                    Effective attendance across regular and bonus lectures.
                  </p>
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/parent-portal', 'Ward Full Attendance & Alerts')}
            >
              <span>Inspect Subject Breakdown</span>
              <ArrowRight className="w-4 h-4" />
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                Academics &amp; Accounts
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5">
                  <Award className="w-4 h-4 text-[#0A192F] mb-1.5" />
                  <p className="font-mono text-3xl font-extrabold text-[#090D16]">
                    {child.studentProfile?.cgpa.toFixed(2)}
                  </p>
                  <p className="text-[11px] font-bold text-[#475569]">Latest CGPA</p>
                </div>
                <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5">
                  <Receipt className="w-4 h-4 text-[#0A192F] mb-1.5" />
                  <p className="font-mono text-2xl font-extrabold text-[#090D16]">
                    ₹{(fees?.balanceInr ?? 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] font-bold text-[#475569]">Fee Balance</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="primary"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/fees', 'Ward Fee Receipts')}
              >
                Fee Ledger
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/results', 'Ward Results')}
              >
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
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                  Transport &amp; Circulars
                </span>
                <Badge tone="navy">
                  {bus?.routeCode ?? 'BUS'} • {bus?.etaMinutes ?? 12}m ETA
                </Badge>
              </div>
              <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
                <h2 className="text-2xl font-extrabold tracking-tight text-[#090D16]">
                  {bus?.routeName ?? 'College Bus Route'}
                </h2>
                <p className="text-xs text-[#475569]">
                  Latest circular: {snapshot.notices[0]?.title ?? 'No new notices.'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="primary"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/transport', 'Live Bus Tracker & Alerts')}
              >
                <Bus className="w-4 h-4" /> Bus GPS
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-2xl"
                onClick={() => ctx.openModuleSheet('/app/notices', 'Official Circulars')}
              >
                <Bell className="w-4 h-4" /> Notices
              </Button>
            </div>
          </div>
        ),
      },
    ],
  };
};
