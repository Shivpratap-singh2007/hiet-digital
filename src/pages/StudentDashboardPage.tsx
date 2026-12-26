import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  CreditCard,
  ShieldAlert,
  Clock,
  Receipt,
  Award,
  Coffee,
  Bus,
  HeartPulse,
  BedDouble,
  ShieldCheck,
  MapPin,
  Download,
  CalendarDays,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { campusService } from '@/services/campusService';
import { getIstWeekdayAndMinutes, parseHhMmToMinutes } from '@/lib/istDate';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  PageHeader,
  SkeletonBlock,
  StatCard,
} from '@/components/ui/Primitives';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isHosteler, isDayScholar } = useRole();
  const { data: snapshot, isLoading, isError, refetch } = useCampusSnapshot();
  const { data: attendanceSummary = [] } = useStudentAttendanceSummary(user?.id);
  const { canInstall, installApp } = usePwaInstall();
  const { pushToast } = useToast();

  if (isLoading || !snapshot) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-44 w-full" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
        <SkeletonBlock className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !user) {
    return <ErrorState message="Unable to load student workspace." onRetry={() => refetch()} />;
  }

  const student = user.studentProfile;
  const totalRegularPresent = attendanceSummary.reduce((sum, s) => sum + s.regularPresent, 0);
  const totalBonus = attendanceSummary.reduce((sum, s) => sum + s.bonusLectures, 0);
  const totalSessions = attendanceSummary.reduce((sum, s) => sum + s.totalSessions, 0);
  const regularPct =
    totalSessions > 0 ? Math.round((totalRegularPresent / totalSessions) * 1000) / 10 : 100;
  const overallEffectivePct =
    totalSessions > 0
      ? Math.round((Math.min(totalSessions, totalRegularPresent + totalBonus) / totalSessions) * 1000) / 10
      : 100;

  const fees = snapshot.feesByStudent[user.id];
  const bus = snapshot.busRoutes[0];
  const activeOrders = snapshot.canteenOrders.filter(
    (o) => o.userId === user.id && o.status !== 'collected' && o.status !== 'cancelled'
  );
  const myPresence = snapshot.studentPresence.find((p) => p.studentUserId === user.id);

  // IST active lecture spotlight
  const { dayOfWeek, minutesFromMidnight } = getIstWeekdayAndMinutes();
  const effectiveDay = dayOfWeek >= 1 && dayOfWeek <= 6 ? dayOfWeek : 1;
  const todaysLectures = snapshot.timetableSlots.filter(
    (t) => t.classId === student?.classId && t.dayOfWeek === effectiveDay
  );
  const currentLecture =
    todaysLectures.find((t) => {
      const s = parseHhMmToMinutes(t.startTime);
      const e = parseHhMmToMinutes(t.endTime);
      return minutesFromMidnight >= s && minutesFromMidnight <= e;
    }) ?? todaysLectures[0];

  const handleForegroundZoneCheckIn = (zoneId: string) => {
    campusService.updateZonePresence(user.id, zoneId);
    const zone = snapshot.campusZones.find((z) => z.id === zoneId);
    pushToast('Zone Presence Updated', `Checked into ${zone?.name ?? 'Campus Zone'}`, 'success');
  };

  const quickShortcuts = [
    { path: '/app/risk-compliance', label: '75% Risk', icon: ShieldAlert },
    { path: '/app/timetable', label: 'Timetable', icon: CalendarDays },
    { path: '/app/canteen', label: 'Canteen', icon: Coffee },
    { path: '/app/transport', label: 'Bus ETA', icon: Bus },
    { path: '/app/fees', label: 'Fees', icon: Receipt },
    { path: '/app/exam-seating', label: 'Seat Map', icon: MapPin },
    { path: '/app/gate-pass', label: 'Gate Pass', icon: ShieldCheck },
    ...(isHosteler ? [{ path: '/app/hostel', label: 'Hostel', icon: BedDouble }] : []),
    { path: '/app/health-leave', label: 'Leave/SOS', icon: HeartPulse },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Desktop Executive Header (>= lg) */}
      <div className="hidden lg:block">
        <PageHeader
          title={`Welcome, ${user.fullName}`}
          subtitle={`${student?.rollNo ?? ''} • ${student?.branchCode ?? 'CSE'} Sem ${student?.semester ?? 1} Sec ${student?.section ?? 'A'} • ${
            isHosteler ? `${student?.hostelName ?? 'Hostel'} (Room ${student?.roomNo ?? ''})` : 'Day Scholar'
          }`}
          badge={isHosteler ? 'Residential Hosteler' : 'Day Scholar'}
          actions={
            <>
              {canInstall && (
                <Button type="button" size="sm" variant="outline" onClick={installApp}>
                  <Download className="w-3.5 h-3.5" /> Install App
                </Button>
              )}
              <Button type="button" size="sm" variant="primary" onClick={() => navigate('/app/attendance')}>
                <QrCode className="w-3.5 h-3.5" /> Scan QR Attendance
              </Button>
              <Button type="button" size="sm" variant="dark" onClick={() => navigate('/app/id-card')}>
                <CreditCard className="w-3.5 h-3.5" /> Digital ID
              </Button>
            </>
          }
        />
      </div>

      {/* Flagship Mobile & Tablet Hero Wallet Card (< lg) */}
      <div className="lg:hidden rounded-3xl bg-[#0A192F] text-white p-5 shadow-xl relative overflow-hidden border border-[#1D3B66]">
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.08] pointer-events-none"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M-20,160 Q100,80 220,140 T440,90" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M-20,190 Q120,115 240,175 T440,130" fill="none" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="350" cy="40" r="58" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
        </svg>

        <div className="relative z-10 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-300 truncate">
                Hi, {user.fullName.split(' ')[0]} • {student?.branchCode ?? 'CSE'} Sem {student?.semester ?? 1}
              </p>
              <p className="font-mono text-[10px] text-slate-400 mt-0.5 truncate">
                {student?.rollNo} • {isHosteler ? student?.hostelName : 'Day Scholar'}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                overallEffectivePct >= 75
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-red-500/20 text-red-300 border border-red-400/30'
              }`}
            >
              {overallEffectivePct >= 75 ? 'HPTU SAFE' : 'BELOW 75%'}
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">
              Effective Attendance
            </p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-mono text-4xl font-extrabold tracking-tight tabular-nums">
                {overallEffectivePct}%
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                {totalRegularPresent}/{totalSessions}
                {totalBonus > 0 && <span className="text-emerald-300 font-bold"> +{totalBonus}</span>}
              </span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-white/15 overflow-hidden flex">
              <div className="h-full bg-white rounded-l-full" style={{ width: `${Math.min(100, regularPct)}%` }} />
              {overallEffectivePct > regularPct && (
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${Math.min(100 - regularPct, overallEffectivePct - regularPct)}%` }}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/app/attendance')}
              className="h-11 rounded-2xl bg-white text-[#0A192F] font-extrabold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all shadow-sm"
            >
              <QrCode className="w-4 h-4" /> Scan Live QR
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/id-card')}
              className="h-11 rounded-2xl bg-white/15 border border-white/25 text-white font-extrabold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <CreditCard className="w-4 h-4" /> Digital ID
            </button>
          </div>
        </div>
      </div>

      {/* Swipeable Quick Actions Rail (Phones & Tablets < lg) */}
      <div className="lg:hidden -mx-3.5 px-3.5 overflow-x-auto no-scrollbar">
        <div className="flex items-start gap-3 w-max pb-1">
          {quickShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className="flex flex-col items-center gap-1.5 w-[64px] active:scale-90 transition-all shrink-0"
              >
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#0A192F]">
                  <Icon className="w-5 h-5" strokeWidth={2} />
                </div>
                <span className="text-[10px] font-bold text-[#090D16] leading-tight text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top KPI Strip (2x2 on phones, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="hidden lg:block">
          <StatCard
            label="Effective Attendance"
            value={`${overallEffectivePct}%`}
            tone={overallEffectivePct >= 75 ? 'safe' : 'critical'}
            badge={overallEffectivePct >= 75 ? 'HPTU Safe' : 'Below 75%'}
            subtext={`Regular: ${totalRegularPresent}/${totalSessions} + Bonus: +${totalBonus}`}
            icon={ShieldAlert}
            onClick={() => navigate('/app/risk-compliance')}
          />
        </div>
        <StatCard
          label="Academic CGPA"
          value={`${student?.cgpa.toFixed(2) ?? '0.00'}`}
          tone="navy"
          badge={`${student?.backlogs ?? 0} Backlogs`}
          subtext={`${student?.examSeat ?? ''}`}
          icon={Award}
          onClick={() => navigate('/app/results')}
        />
        <StatCard
          label="Fee Balance"
          value={`₹${(fees?.balanceInr ?? 0).toLocaleString('en-IN')}`}
          tone={(fees?.balanceInr ?? 0) === 0 ? 'safe' : 'pending'}
          badge={(fees?.balanceInr ?? 0) === 0 ? 'Zero Dues' : 'Due'}
          subtext={`Paid ₹${(fees?.paidFeeInr ?? 0).toLocaleString('en-IN')}`}
          icon={Receipt}
          onClick={() => navigate('/app/fees')}
        />
        <StatCard
          label={activeOrders[0] ? 'Canteen Token' : 'Bus ETA'}
          value={activeOrders[0] ? activeOrders[0].tokenCode : `${bus?.etaMinutes ?? 12}m`}
          tone="black"
          badge={activeOrders[0] ? activeOrders[0].status.toUpperCase() : bus?.routeCode}
          subtext={activeOrders[0] ? activeOrders[0].recessSlot : bus?.routeName}
          icon={activeOrders[0] ? Coffee : Bus}
          onClick={() => navigate(activeOrders[0] ? '/app/canteen' : '/app/transport')}
        />
        <div className="lg:hidden">
          <StatCard
            label="Campus Zone"
            value={myPresence?.zoneName ?? 'Unchecked'}
            tone="navy"
            subtext="Updated via QR or check-in"
            icon={MapPin}
          />
        </div>
      </div>

      {/* Attendance Regular + Bonus Breakdown & Live IST Lecture Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <Card className="lg:col-span-2 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Subject Attendance
              </h2>
              <p className="text-[11px] text-[#475569]">
                Regular lectures + semester-end bonus credits
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/attendance')}
              className="inline-flex items-center gap-0.5 text-xs font-bold text-[#172A46]"
            >
              Ledger <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {attendanceSummary.map((sub) => {
              const tone =
                sub.riskTier === 'Critical' || sub.riskTier === 'High'
                  ? 'critical'
                  : sub.riskTier === 'Medium'
                  ? 'pending'
                  : 'safe';
              return (
                <div key={sub.subjectId} className="py-3 first:pt-1 last:pb-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#090D16] truncate">
                        <span className="font-mono text-[#172A46] mr-1.5">{sub.subjectCode}</span>
                        {sub.subjectName}
                      </p>
                      <p className="font-mono text-[11px] text-[#475569] mt-0.5">
                        {sub.regularPresent}/{sub.totalSessions} ({sub.regularPercentage}%)
                        {sub.bonusLectures > 0 && (
                          <span className="text-[#059669] font-bold">
                            {' '}
                            +{sub.bonusLectures} Bonus
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-extrabold text-[#090D16] tabular-nums">
                        {sub.effectivePercentage}%
                      </span>
                      <Badge tone={tone}>{sub.riskTier}</Badge>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="h-full bg-[#172A46]"
                      style={{ width: `${Math.min(100, sub.regularPercentage)}%` }}
                    />
                    {sub.effectivePercentage > sub.regularPercentage && (
                      <div
                        className="h-full bg-[#059669]"
                        style={{
                          width: `${Math.min(
                            100 - sub.regularPercentage,
                            sub.effectivePercentage - sub.regularPercentage
                          )}%`,
                        }}
                      />
                    )}
                  </div>
                  {sub.classesNeededFor75 > 0 && (
                    <p className="text-[10px] font-bold text-[#DC2626]">
                      Attend next {sub.classesNeededFor75} consecutive lectures to reach 75%.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          {/* Active IST Lecture */}
          <Card className="p-4 sm:p-5 bg-[#0A192F] text-white border-[#172A46]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-300">
                <Clock className="w-3.5 h-3.5" /> Active Lecture (IST)
              </span>
              <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] font-bold">
                {currentLecture?.roomNo ?? 'LH-101'}
              </span>
            </div>
            {currentLecture ? (
              <>
                <p className="font-mono text-xs text-slate-300">{currentLecture.subjectCode}</p>
                <h3 className="text-base font-extrabold mt-0.5">{currentLecture.subjectName}</h3>
                <p className="text-xs text-slate-300 mt-1">{currentLecture.facultyName}</p>
                <p className="font-mono text-xs font-bold mt-3 text-white">
                  {currentLecture.startTime} – {currentLecture.endTime} IST
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-300">No active timetable lecture scheduled.</p>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => navigate('/app/timetable')}
              className="w-full mt-4 bg-white text-[#0A192F] hover:bg-slate-100 border-white"
            >
              View Weekly Timetable
            </Button>
          </Card>

          {/* Foreground Battery-Safe Zone Check-In */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#090D16] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0A192F]" /> Zone Check-In
              </h3>
              <Badge tone="neutral">{myPresence?.zoneName ?? 'Unchecked'}</Badge>
            </div>
            <p className="text-[11px] text-[#475569]">
              Battery-safe foreground check-in updates live campus presence without 24×7 GPS drain.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {snapshot.campusZones
                .filter((z) => !(isDayScholar && z.zoneType === 'residential'))
                .map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleForegroundZoneCheckIn(zone.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border active:scale-95 transition-all ${
                      myPresence?.zoneId === zone.id
                        ? 'bg-[#0A192F] text-white border-[#0A192F]'
                        : 'bg-[#F8FAFC] text-[#090D16] border-[#E2E8F0] hover:border-[#0A192F]'
                    }`}
                  >
                    {zone.name}
                  </button>
                ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Latest Official Circulars */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-3">
          <h2 className="text-sm font-extrabold text-[#090D16]">Official Notices & Alerts</h2>
          <button
            type="button"
            onClick={() => navigate('/app/notices')}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-[#172A46]"
          >
            All <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {snapshot.notices.slice(0, 4).map((notice) => (
            <div key={notice.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={notice.isEmergency ? 'critical' : notice.audienceScope === 'personal' ? 'pending' : 'navy'}>
                  {notice.isEmergency ? 'URGENT' : notice.targetLabel}
                </Badge>
                <span className="text-[10px] text-[#475569] truncate">{notice.publishedByName}</span>
              </div>
              <p className="text-xs font-extrabold text-[#090D16] mt-2">{notice.title}</p>
              <p className="text-[11px] text-[#475569] mt-1 line-clamp-2">{notice.body}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
