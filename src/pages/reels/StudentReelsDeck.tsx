import {
  BedDouble,
  CalendarDays,
  ClipboardCheck,
  Clock,
  CreditCard,
  HeartPulse,
  HelpCircle,
  MapPin,
  QrCode,
  ShieldAlert,
  Smartphone,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { getIstWeekdayAndMinutes, parseHhMmToMinutes } from '@/lib/istDate';
import { getOrCreateDeviceId } from '@/lib/deviceId';
import { DigitalIdCard3D } from '@/components/widgets/DigitalIdCard3D';
import { QrGpsScanner } from '@/components/widgets/QrGpsScanner';
import { Badge, Button, ChartSummary, SkeletonBlock } from '@/components/ui/Primitives';
import type { ReelSlideDef } from '@/components/reels/types';

export const useStudentReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { isHosteler } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { data: attendanceSummary = [] } = useStudentAttendanceSummary(user?.id);

  if (isLoading || !snapshot || !user) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'std-loading',
          title: 'Loading Campus',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Clock,
          render: () => <SkeletonBlock className="h-64 w-full" />,
        },
      ],
    };
  }

  const sp = user.studentProfile;
  const totalRegularPresent = attendanceSummary.reduce((sum, s) => sum + s.regularPresent, 0);
  const totalBonus = attendanceSummary.reduce((sum, s) => sum + s.bonusLectures, 0);
  const totalSessions = attendanceSummary.reduce((sum, s) => sum + s.totalSessions, 0);
  const regularPct =
    totalSessions > 0 ? Math.round((totalRegularPresent / totalSessions) * 1000) / 10 : 100;
  const overallEffectivePct =
    totalSessions > 0
      ? Math.round((Math.min(totalSessions, totalRegularPresent + totalBonus) / totalSessions) * 1000) / 10
      : 100;
  const totalNeededFor75 =
    overallEffectivePct < 75 ? Math.max(0, Math.ceil(3 * totalSessions - 4 * (totalRegularPresent + totalBonus))) : 0;

  const { dayOfWeek, minutesFromMidnight } = getIstWeekdayAndMinutes();
  const effectiveDay = dayOfWeek >= 1 && dayOfWeek <= 6 ? dayOfWeek : 1;
  const todaysLectures = snapshot.timetableSlots.filter(
    (t) => t.classId === sp?.classId && t.dayOfWeek === effectiveDay
  );
  const currentLecture =
    todaysLectures.find((t) => {
      const s = parseHhMmToMinutes(t.startTime);
      const e = parseHhMmToMinutes(t.endTime);
      return minutesFromMidnight >= s && minutesFromMidnight <= e;
    }) ?? todaysLectures[0];
  const nextLecture = todaysLectures.find((t) => t.id !== currentLecture?.id);

  const activeSessions = snapshot.attendanceSessions.filter(
    (s) => s.isActive && (!sp?.classId || s.classId === sp.classId)
  );
  const deviceId = getOrCreateDeviceId();

  const myAssignments = snapshot.assignments.filter((a) => !sp?.classId || a.classId === sp.classId);
  const pendingAssignments = myAssignments.filter((a) => !a.submissionsByStudent?.[user.id] && !a.submissionText);
  const nextAssignment = pendingAssignments[0] ?? myAssignments[0];

  const myLeaves = snapshot.leaves.filter((l) => l.studentUserId === user.id);
  const latestLeave = myLeaves[0];

  const myOutpass = snapshot.hostelOutpasses.find((o) => o.studentUserId === user.id);
  const myRollCall = snapshot.hostelRollCall.find((r) => r.studentUserId === user.id);
  const todayMess =
    snapshot.messMenu.find((m) => m.dayOfWeek === effectiveDay) ?? snapshot.messMenu[0];

  const slides: ReelSlideDef[] = [
    // Slide 1: Live Lecture Spotlight (Uniform #F8FAFC canvas + #FFFFFF card)
    {
      id: 'student-pulse',
      title: 'Live Pulse & Active Lecture',
      shortLabel: 'Live Lecture',
      tone: 'white',
      icon: Clock,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              <Clock className="w-3.5 h-3.5 text-[#0A192F]" /> Active Lecture (IST)
            </span>
            <Badge tone={overallEffectivePct >= 75 ? 'safe' : 'critical'}>
              {overallEffectivePct}% Overall
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
            <div className="h-1.5 bg-[#0A192F]" />
            <div className="p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#475569]">
                  {user.fullName} • <span className="font-mono">{sp?.rollNo}</span>
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#090D16] mt-1 leading-tight">
                  {currentLecture ? currentLecture.subjectName : 'No Live Lecture Now'}
                </h1>
                <p className="font-mono text-xs text-[#475569] mt-1">
                  {currentLecture
                    ? `${currentLecture.subjectCode} • Room ${currentLecture.roomNo} • ${currentLecture.startTime}–${currentLecture.endTime} IST`
                    : `${sp?.branchCode ?? 'CSE'} Sem ${sp?.semester ?? 1} Sec ${sp?.section ?? 'A'}`}
                </p>
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#475569] font-semibold">Faculty</span>
                  <span className="font-extrabold text-[#090D16]">{currentLecture?.facultyName ?? '—'}</span>
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                  <span className="text-[#475569] font-semibold">Up Next</span>
                  <span className="font-mono text-[11px] font-bold text-[#0A192F] truncate max-w-[180px]">
                    {nextLecture ? `${nextLecture.subjectCode} @ ${nextLecture.startTime}` : 'End of Day'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                  <span className="text-[#475569] font-semibold">Residence</span>
                  <span className="font-bold text-[#090D16]">
                    {isHosteler ? `${sp?.hostelName ?? 'Hostel'} (${sp?.roomNo ?? ''})` : 'Day Scholar'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              onClick={() => ctx.goToSlide(1)}
              className="h-12 rounded-2xl"
            >
              <QrCode className="w-4 h-4" /> Scan QR Now
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => ctx.openModuleSheet('/app/timetable', 'Weekly Timetable')}
              className="h-12 rounded-2xl"
            >
              <CalendarDays className="w-4 h-4" /> Timetable
            </Button>
          </div>
        </div>
      ),
    },

    // Slide 2: Anti-Proxy QR Attendance Scanner (Uniform #F8FAFC + #FFFFFF card, dark inner viewfinder frame only)
    {
      id: 'student-qr-scan',
      title: 'Anti-Proxy QR Scanner',
      shortLabel: 'QR Scanner',
      tone: 'white',
      icon: QrCode,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              <MapPin className="w-3.5 h-3.5 text-[#0A192F]" /> 10m–15m GPS Fence
            </span>
            <Badge tone={activeSessions.length > 0 ? 'safe' : 'pending'}>
              {activeSessions.length > 0 ? `${activeSessions.length} Live Session` : 'Standby'}
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-6 text-center space-y-3.5">
            {/* Dark viewfinder frame box inside a crisp Pure White card */}
            <div className="w-28 h-28 mx-auto rounded-3xl bg-[#090D16] text-white flex items-center justify-center shadow-md border-4 border-[#F8FAFC]">
              <QrCode className="w-14 h-14" strokeWidth={1.7} />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              Anti-Proxy QR Check-In
            </h2>
            <p className="text-xs text-[#475569] max-w-xs mx-auto">
              Verifies rotating 7s projector token, classroom GPS proximity, and single-device binding before marking present.
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[10px] text-[#090D16]">
              <Smartphone className="w-3.5 h-3.5 text-[#059669]" />
              Bound: {user.boundDeviceId ? user.boundDeviceId.slice(0, 14) : `${deviceId.slice(0, 14)} (new)`}
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            onClick={() =>
              ctx.openCustomSheet({
                title: 'Scan Live Classroom QR + GPS',
                subtitle: '7-second rotating token & GPS proximity check',
                content: (
                  <QrGpsScanner
                    activeSessions={activeSessions}
                    studentUserId={user.id}
                    onSuccess={() => ctx.closeSheet()}
                  />
                ),
              })
            }
            className="w-full h-12 rounded-2xl"
          >
            <QrCode className="w-4 h-4" /> Open QR + GPS Scanner
          </Button>

          <button
            type="button"
            onClick={() => ctx.openModuleSheet('/app/attendance', 'Full Attendance Ledger')}
            className="w-full text-center text-xs font-bold text-[#172A46] hover:underline"
          >
            View complete attendance &amp; bonus history →
          </button>
        </div>
      ),
    },

    // Slide 3: Attendance & HPTU 75% Risk Intelligence
    {
      id: 'student-attendance-risk',
      title: 'Attendance & HPTU 75% Risk',
      shortLabel: '75% Risk',
      tone: 'white',
      icon: ShieldAlert,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              HPTU Compliance Intelligence
            </span>
            <Badge tone={overallEffectivePct >= 75 ? 'safe' : 'critical'}>
              {overallEffectivePct >= 75 ? 'Exam Safe' : 'Detention Risk'}
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-5xl sm:text-6xl font-extrabold tracking-tight text-[#090D16] tabular-nums">
                {overallEffectivePct}%
              </span>
              <span className="text-right font-mono text-[11px] text-[#475569]">
                Effective<br />({regularPct}% reg.)
              </span>
            </div>

            <div className="h-3 rounded-full bg-slate-200 overflow-hidden relative">
              <div
                className="h-full w-full bg-[#0A192F] origin-left transition-transform duration-300 ease-out"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, regularPct / 100))})` }}
              />
              {overallEffectivePct > regularPct && (
                <div
                  className="absolute inset-y-0 left-0 w-full bg-[#059669] origin-left transition-transform duration-300 ease-out"
                  style={{
                    transform: `translateX(${Math.min(100, regularPct)}%) scaleX(${Math.max(
                      0,
                      Math.min(1, (overallEffectivePct - regularPct) / 100)
                    )})`,
                  }}
                />
              )}
            </div>
            <ChartSummary
              text={
                totalNeededFor75 > 0
                  ? `You are at ${overallEffectivePct}% (${regularPct}% regular + ${totalBonus} bonus lecture(s)) and need ${totalNeededFor75} consecutive class(es) to reach 75%.`
                  : `You are safely above 75% at ${overallEffectivePct}%, including ${totalBonus} approved bonus lecture(s).`
              }
            />

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <p className="font-mono text-sm font-extrabold text-[#090D16]">{totalRegularPresent}/{totalSessions}</p>
                <p className="text-[10px] font-bold text-[#475569]">Regular</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <p className="font-mono text-sm font-extrabold text-[#059669]">+{totalBonus}</p>
                <p className="text-[10px] font-bold text-[#475569]">Bonus</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <p className="font-mono text-sm font-extrabold text-[#DC2626]">{totalNeededFor75}</p>
                <p className="text-[10px] font-bold text-[#475569]">To 75%</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#475569]">
            {totalNeededFor75 > 0
              ? `Advisory: Attend the next ${totalNeededFor75} consecutive lectures to reach 75% HPTU exam eligibility.`
              : 'Compliant across overall regular + NCC / R&D Lab / Event bonus credits.'}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-11 rounded-2xl"
              onClick={() =>
                ctx.openCustomSheet({
                  title: 'All Subject Attendance Breakdown',
                  subtitle: 'Regular lectures vs. semester-end bonus credits',
                  content: (
                    <div className="space-y-3">
                      {attendanceSummary.map((sub) => (
                        <div key={sub.subjectId} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-mono text-[10px] font-bold text-[#172A46]">{sub.subjectCode}</p>
                              <p className="text-xs font-extrabold text-[#090D16]">{sub.subjectName}</p>
                            </div>
                            <Badge tone={sub.effectivePercentage >= 75 ? 'safe' : 'critical'}>
                              {sub.effectivePercentage}%
                            </Badge>
                          </div>
                          <p className="font-mono text-[11px] text-[#475569]">
                            Regular: {sub.regularPresent}/{sub.totalSessions} ({sub.regularPercentage}%) • Bonus: +{sub.bonusLectures}
                          </p>
                          {sub.classesNeededFor75 > 0 && (
                            <p className="text-[11px] font-bold text-[#DC2626]">
                              Needs {sub.classesNeededFor75} consecutive lectures to hit 75%.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ),
                })
              }
            >
              View All Subjects
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/risk-compliance', 'HPTU 75% Risk Matrix')}
            >
              Risk Details
            </Button>
          </div>
        </div>
      ),
    },

    // Slide 4: 3D Smart Digital Student ID Card (Navy card rectangle inside crisp #F8FAFC slide!)
    {
      id: 'student-digital-id',
      title: '3D Digital Student ID Card',
      shortLabel: 'Digital ID',
      tone: 'white',
      icon: CreditCard,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="text-center space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#475569]">
              Verified Institutional Credential
            </span>
            <h2 className="text-lg font-extrabold tracking-tight text-[#090D16]">
              Tap Card to Flip (QR on Back)
            </h2>
          </div>

          <div className="scale-[0.96] sm:scale-100 origin-center">
            <DigitalIdCard3D account={user} />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => ctx.openModuleSheet('/app/id-card', 'Digital ID & Verification')}
            className="w-full h-11 rounded-2xl"
          >
            Open Print / Full ID View
          </Button>
        </div>
      ),
    },

    // Slide 5: Assignments & Coursework
    {
      id: 'student-assignments',
      title: 'Assignments & Coursework',
      shortLabel: 'Assignments',
      tone: 'white',
      icon: ClipboardCheck,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Digital Coursework Portal
            </span>
            <Badge tone={pendingAssignments.length > 0 ? 'pending' : 'safe'}>
              {pendingAssignments.length} Pending
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16] leading-tight">
              {nextAssignment ? nextAssignment.title : 'All Caught Up!'}
            </h2>
            {nextAssignment ? (
              <>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E2E8F0]">
                  <span className="font-mono font-bold text-[#0A192F]">{nextAssignment.subjectCode}</span>
                  <span className="font-mono text-[11px] font-bold text-[#D97706]">Due {nextAssignment.dueDate}</span>
                </div>
                <p className="text-xs text-[#475569] line-clamp-3">{nextAssignment.instructions}</p>
                <p className="font-mono text-[10px] text-[#475569]">
                  Max Marks: {nextAssignment.maxMarks}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#475569]">No pending coursework deadlines right now.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              onClick={() => ctx.openModuleSheet('/app/assignments', 'Assignments & Submissions')}
              className="h-12 rounded-2xl"
            >
              Open &amp; Submit
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => ctx.openModuleSheet('/app/doubts', 'Academic Doubt Box')}
              className="h-12 rounded-2xl"
            >
              <HelpCircle className="w-4 h-4" /> Ask Doubt
            </Button>
          </div>
        </div>
      ),
    },

    // Slide 6: Online Leave & Medical Application
    {
      id: 'student-leave',
      title: 'Online & Medical Leave',
      shortLabel: 'Leave / SOS',
      tone: 'white',
      icon: HeartPulse,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Leave, Medical &amp; Dispensary
            </span>
            <Badge
              tone={
                latestLeave?.status === 'approved'
                  ? 'safe'
                  : latestLeave?.status === 'rejected'
                  ? 'critical'
                  : 'pending'
              }
            >
              {latestLeave ? latestLeave.status.toUpperCase() : 'No Active Leave'}
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2.5">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              {latestLeave ? `${latestLeave.category.toUpperCase()} Leave` : 'Need Time Off Campus?'}
            </h2>
            {latestLeave ? (
              <>
                <p className="font-mono text-xs font-bold text-[#0A192F]">
                  {latestLeave.fromDate} → {latestLeave.toDate}
                </p>
                <p className="text-xs text-[#475569]">{latestLeave.reason}</p>
                {latestLeave.reviewRemarks && (
                  <p className="text-[11px] font-semibold text-[#059669]">{latestLeave.reviewRemarks}</p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#475569]">
                Submit Normal, Medical (with certificate upload), or Duty leave directly to your Class In-Charge and HOD.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/health-leave', 'Apply Leave & Emergency SOS')}
            >
              Apply Leave
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/gate-pass', 'Day Scholar Gate Pass')}
            >
              Gate Pass
            </Button>
          </div>
        </div>
      ),
    },
  ];

  // Slide 7: STRICTLY HOSTELER ONLY — NEVER rendered for day_scholar (NO "All Services" trailing slide!)
  if (isHosteler) {
    slides.push({
      id: 'student-hostel',
      title: 'Hostel Status, Mess & Out-Pass',
      shortLabel: 'Hostel & Mess',
      tone: 'white',
      icon: BedDouble,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              <BedDouble className="w-3.5 h-3.5 text-[#0A192F]" /> {sp?.hostelName ?? 'Hostel'}
            </span>
            <Badge
              tone={
                myRollCall?.status === 'in_hostel'
                  ? 'safe'
                  : myRollCall?.status === 'out_pass'
                  ? 'pending'
                  : 'neutral'
              }
            >
              {myRollCall ? myRollCall.status.replace('_', ' ').toUpperCase() : 'IN HOSTEL'}
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <div>
              <p className="font-mono text-xs font-bold text-[#172A46]">Room {sp?.roomNo ?? 'N/A'}</p>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16] mt-0.5">
                Residential Status &amp; Mess
              </h2>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#475569] font-bold">Today&apos;s Mess ({todayMess?.dayName})</span>
                <UtensilsCrossed className="w-3.5 h-3.5 text-[#0A192F]" />
              </div>
              <p className="text-[#090D16] font-semibold">Lunch: {todayMess?.lunch ?? 'Standard Meal'}</p>
              <p className="text-[#475569]">Dinner: {todayMess?.dinner ?? 'Standard Meal'}</p>
              {myOutpass && (
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-[#475569] font-semibold">Latest Out-Pass</span>
                  <Badge tone={myOutpass.isOverdue ? 'critical' : myOutpass.status === 'approved' ? 'safe' : 'pending'}>
                    {myOutpass.isOverdue ? 'OVERDUE' : myOutpass.status.toUpperCase()}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              onClick={() => ctx.openModuleSheet('/app/hostel', 'Hostel Outpass & Roll Call')}
              className="h-12 rounded-2xl"
            >
              Out-Pass Request
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => ctx.openModuleSheet('/app/mess', 'Weekly Hostel Mess Menu')}
              className="h-12 rounded-2xl"
            >
              Weekly Mess
            </Button>
          </div>
        </div>
      ),
    });
  }

  return { slides, isLoading: false };
};
