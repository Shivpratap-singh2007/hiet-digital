import { BedDouble, Bell, CheckSquare, ShieldAlert, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { Badge, Button, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

export const useWardenReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { activeHostelId, activeHostelType, activeRoleAssignment } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();

  if (isLoading || !snapshot || !user) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'wrd-loading',
          title: 'Loading Hostel',
          shortLabel: 'Loading',
          tone: 'white',
          icon: BedDouble,
          render: () => <SkeletonBlock className="h-64 w-full" />,
        },
      ],
    };
  }

  const hostelLabel =
    activeRoleAssignment?.hostelName ?? (activeHostelType === 'girls' ? 'Girls Hostel' : 'Boys Hostel');
  const assignedStudents = snapshot.accounts.filter(
    (a) =>
      a.studentProfile?.residenceType === 'hosteler' &&
      (!activeHostelId || a.studentProfile.hostelId === activeHostelId) &&
      (!activeHostelType || a.studentProfile.gender === (activeHostelType === 'girls' ? 'female' : 'male'))
  );
  const hostelRoll = snapshot.hostelRollCall.filter(
    (r) =>
      (!activeHostelId || r.hostelId === activeHostelId) &&
      (!activeHostelType || r.hostelType === activeHostelType)
  );
  const hostelOutpasses = snapshot.hostelOutpasses.filter(
    (o) =>
      (!activeHostelId || o.hostelId === activeHostelId) &&
      (!activeHostelType || o.hostelType === activeHostelType)
  );

  const inHostelNow = hostelRoll.filter((r) => r.status === 'in_hostel').length;
  const onOutPass = hostelRoll.filter((r) => r.status === 'out_pass').length;
  const onLeave = hostelRoll.filter((r) => r.status === 'on_leave').length;
  const pendingOutpasses = hostelOutpasses.filter((o) => o.status === 'pending').length;
  const overdueOutpasses = hostelOutpasses.filter((o) => o.isOverdue).length;
  const todayMess = snapshot.messMenu[0];

  const slides: ReelSlideDef[] = [
    {
      id: 'wrd-summary',
      title: `${hostelLabel} Live Summary`,
      shortLabel: 'Summary',
      tone: 'white',
      icon: BedDouble,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="navy">{activeHostelType === 'girls' ? 'GIRLS ONLY' : 'BOYS ONLY'}</Badge>
            <Badge tone={overdueOutpasses > 0 ? 'critical' : 'safe'}>
              {overdueOutpasses > 0 ? `${overdueOutpasses} Overdue` : 'All Clear'}
            </Badge>
          </div>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
            <div className="h-1.5 bg-[#0A192F]" />
            <div className="p-5 space-y-4">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#090D16]">{hostelLabel}</h1>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-3xl font-extrabold text-[#090D16]">{assignedStudents.length}</p>
                  <p className="text-[11px] font-semibold text-[#475569]">Total Hostelers</p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-3xl font-extrabold text-[#059669]">{inHostelNow}</p>
                  <p className="text-[11px] font-semibold text-[#475569]">In-Hostel Now</p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-3xl font-extrabold text-[#D97706]">{onOutPass}</p>
                  <p className="text-[11px] font-semibold text-[#475569]">On Out-Pass</p>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                  <p className="font-mono text-3xl font-extrabold text-[#0A192F]">{onLeave}</p>
                  <p className="text-[11px] font-semibold text-[#475569]">On Leave</p>
                </div>
              </div>
            </div>
          </div>
          </div>
          <Button
            type="button"
            variant="primary"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/hostel', `${hostelLabel} Control`)}
          >
            Open Hostel Console
          </Button>
        </div>
      ),
    },
    {
      id: 'wrd-rollcall',
      title: 'Daily Hostel Roll Call',
      shortLabel: 'Roll Call',
      tone: 'white',
      icon: CheckSquare,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
            Morning &amp; Night Roll Call
          </span>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2">
            <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight">
              {hostelRoll.length} Entries Recorded
            </h2>
            <p className="text-xs text-[#475569]">
              Strictly isolated to {hostelLabel}. Updates MD Command Center hostel occupancy live.
            </p>
          </div>
          </div>
          <Button
            type="button"
            variant="primary"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/hostel', `${hostelLabel} Morning/Night Roll Call`)}
          >
            <CheckSquare className="w-4 h-4" /> Launch Roll-Call Sheet
          </Button>
        </div>
      ),
    },
    {
      id: 'wrd-outpasses',
      title: 'Out-Pass Tracker & Approvals',
      shortLabel: 'Out-Passes',
      tone: 'white',
      icon: ShieldAlert,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <Badge tone={overdueOutpasses > 0 ? 'critical' : pendingOutpasses > 0 ? 'pending' : 'safe'}>
            {pendingOutpasses} Pending • {overdueOutpasses} Overdue
          </Badge>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight text-[#090D16]">
              Live Out-Pass Approvals &amp; Room Lookup
            </h2>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2 text-xs">
              {hostelOutpasses.length === 0 ? (
                <p className="text-[#475569]">No active out-pass requests.</p>
              ) : (
                hostelOutpasses.slice(0, 3).map((o) => (
                  <div key={o.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-[#090D16]">{o.studentName} (Rm {o.roomNo})</span>
                    <Badge tone={o.isOverdue ? 'critical' : o.status === 'approved' ? 'safe' : 'pending'}>
                      {o.isOverdue ? 'OVERDUE' : o.status.toUpperCase()}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>
          </div>
          <Button
            type="button"
            variant="primary"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/hostel', `${hostelLabel} Out-Pass Approvals`)}
          >
            Review Out-Passes
          </Button>
        </div>
      ),
    },
    {
      id: 'wrd-mess',
      title: 'Mess Menu & Hostel Notices',
      shortLabel: 'Mess & Notices',
      tone: 'white',
      icon: UtensilsCrossed,
      render: (ctx) => (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight text-[#090D16]">Mess Planner &amp; Circulars</h2>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs space-y-1.5">
              <p className="font-bold text-[#0A192F]">{todayMess?.dayName}</p>
              <p className="text-[#090D16]"><strong>Lunch:</strong> {todayMess?.lunch}</p>
              <p className="text-[#475569]"><strong>Dinner:</strong> {todayMess?.dinner}</p>
            </div>
          </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/mess', 'Weekly Mess Menu Manager')}
            >
              <UtensilsCrossed className="w-4 h-4" /> Edit Mess
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/notices', 'Hostel Broadcasts')}
            >
              <Bell className="w-4 h-4" /> Notices
            </Button>
          </div>
        </div>
      ),
    },
  ];

  return { slides, isLoading: false };
};
