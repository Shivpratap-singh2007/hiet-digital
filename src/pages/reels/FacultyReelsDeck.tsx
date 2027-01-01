import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HeartPulse,
  HelpCircle,
  MapPin,
  QrCode,
  Radio,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { QR_CONFIG } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { RotatingQrDisplay } from '@/components/widgets/RotatingQrDisplay';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, ChartSummary, SkeletonBlock } from '@/components/ui/Primitives';
import type { AttendanceSession } from '@/types';
import type { ReelSlideDef } from '@/components/reels/types';

/** Viewport-locked compact 7s rotating QR card (Pure White card + dark inner QR focus box). */
const CompactReelQrCard: React.FC<{ session: AttendanceSession }> = ({ session }) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(QR_CONFIG.rotationSeconds);
  const [token, setToken] = useState<string>(
    () => campusService.getActiveQrSecretForDisplay(session.id)?.token ?? ''
  );
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!session.isActive) return;
    const existing = campusService.getActiveQrSecretForDisplay(session.id);
    if (!existing || existing.expiresAtMs <= Date.now()) {
      const next = campusService.rotateQrToken(session.id);
      setToken(next.token);
      setSecondsLeft(QR_CONFIG.rotationSeconds);
    } else {
      setToken(existing.token);
    }
  }, [session.id, session.isActive]);

  useEffect(() => {
    if (!session.isActive) return;
    const id = window.setInterval(() => setSecondsLeft((p) => Math.max(0, p - 1)), 1000);
    return () => window.clearInterval(id);
  }, [session.id, session.isActive]);

  useEffect(() => {
    if (!session.isActive || secondsLeft > 0) return;
    const next = campusService.rotateQrToken(session.id);
    setToken(next.token);
    setSecondsLeft(QR_CONFIG.rotationSeconds);
  }, [secondsLeft, session.id, session.isActive]);

  useEffect(() => {
    if (!token) return;
    QRCode.toDataURL(JSON.stringify({ sessionId: session.id, token }), {
      width: 220,
      margin: 1,
      color: { dark: '#090D16', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [session.id, token]);

  const radius = 18;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - secondsLeft / QR_CONFIG.rotationSeconds);

  return (
    <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#059669]">
            <Radio className="w-3 h-3 animate-pulse" /> LIVE 7s ANTI-PROXY QR
          </span>
          <p className="text-sm font-extrabold text-[#090D16] truncate mt-0.5">
            {session.subjectCode} • Rm {session.roomNo}
          </p>
        </div>
        <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
          <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="#0A192F"
              strokeWidth="3.5"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute font-mono text-xs font-extrabold text-[#090D16]">{secondsLeft}s</span>
        </div>
      </div>

      {/* Dark viewfinder box strictly around the inner QR code */}
      <div className="flex justify-center">
        <div className="bg-[#090D16] p-3 rounded-2xl shadow-md">
          <div className="bg-white p-2 rounded-xl">
            {qrUrl ? (
              <img src={qrUrl} alt={`Live QR ${token}`} className="w-36 h-36 sm:w-44 sm:h-44 block" />
            ) : (
              <div className="w-36 h-36 sm:w-44 sm:h-44 bg-slate-200 animate-pulse rounded-lg" />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
        <span className="inline-flex items-center gap-1 text-[#475569]">
          <MapPin className="w-3.5 h-3.5 text-[#0A192F]" /> {session.maxRadiusMeters}m GPS
        </span>
        <span className="px-2.5 py-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#090D16] font-bold">
          {token || 'SYNCING'}
        </span>
        <span className="inline-flex items-center gap-1 text-[#059669] font-bold">
          <Users className="w-3.5 h-3.5" /> {session.scannedStudentIds.length}
        </span>
      </div>
    </div>
  );
};

export const useFacultyReelsDeck = (): { slides: ReelSlideDef[]; isLoading: boolean } => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();
  const [checkedInLocal, setCheckedInLocal] = useState(false);

  if (isLoading || !snapshot || !user) {
    return {
      isLoading: true,
      slides: [
        {
          id: 'fac-loading',
          title: 'Loading Faculty Workspace',
          shortLabel: 'Loading',
          tone: 'white',
          icon: Clock,
          render: () => <SkeletonBlock className="h-64 w-full" />,
        },
      ],
    };
  }

  const fp = snapshot.facultyPresence.find((f) => f.facultyUserId === user.id);
  const isCheckedIn = checkedInLocal || Boolean(fp?.inCollege);
  const activeSession =
    snapshot.attendanceSessions.find((s) => s.isActive && s.facultyUserId === user.id) ??
    snapshot.attendanceSessions.find((s) => s.isActive);

  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const summaryMap = campusService.getAttendanceSummaryMap(students.map((s) => s.id));
  const defaulters = students
    .map((st) => {
      const sums = summaryMap[st.id] ?? [];
      const totalSess = sums.reduce((s, x) => s + x.totalSessions, 0);
      const effPres = sums.reduce((s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures), 0);
      const pct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;
      return { student: st, pct };
    })
    .filter((d) => d.pct < 75);

  const pendingLeaves = snapshot.leaves.filter((l) => l.status === 'pending');
  const nextLeave = pendingLeaves[0];
  const openDoubts = snapshot.doubts.filter((d) => !d.isResolved).length;
  const completedUnits = snapshot.syllabusUnits.filter((u) => u.isCompleted).length;
  const syllabusPct =
    snapshot.syllabusUnits.length > 0
      ? Math.round((completedUnits / snapshot.syllabusUnits.length) * 100)
      : 0;
  const nextClass = snapshot.timetableSlots[0];

  const handleFacultyCheckIn = () => {
    campusService.mutate((draft) => {
      const existing = draft.facultyPresence.find((f) => f.facultyUserId === user.id);
      if (existing) {
        existing.inCollege = true;
        existing.checkedInAt = 'Just now (IST)';
      } else {
        draft.facultyPresence.unshift({
          facultyUserId: user.id,
          facultyName: user.fullName,
          departmentCode: user.roles[0]?.departmentCode ?? 'CSE',
          presenceDate: new Date().toISOString().slice(0, 10),
          inCollege: true,
          checkedInAt: 'Just now (IST)',
        });
      }
    });
    setCheckedInLocal(true);
    pushToast('Checked In to Campus', 'MD/Principal live teacher count updated.', 'success');
  };

  const slides: ReelSlideDef[] = [
    {
      id: 'fac-checkin',
      title: 'Today’s Schedule & Campus Check-In',
      shortLabel: 'Check-In',
      tone: 'white',
      icon: UserCheck,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone={isCheckedIn ? 'safe' : 'pending'}>
              {isCheckedIn ? 'Checked In (IST)' : 'Not Checked In'}
            </Badge>
            <span className="font-mono text-[10px] font-bold text-[#475569]">{user.employeeCode ?? 'FAC'}</span>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
            <div className="h-1.5 bg-[#0A192F]" />
            <div className="p-5 space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#475569]">Faculty &amp; Class In-Charge</p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#090D16] mt-0.5">
                  {user.fullName}
                </h1>
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">
                  Active / Next Class
                </p>
                <p className="text-sm font-extrabold text-[#090D16]">
                  {nextClass ? `${nextClass.subjectCode} • ${nextClass.subjectName}` : 'No slot assigned'}
                </p>
                {nextClass && (
                  <p className="font-mono text-[11px] text-[#475569]">
                    Room {nextClass.roomNo} • {nextClass.startTime}–{nextClass.endTime} IST
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" variant="primary" onClick={handleFacultyCheckIn} className="h-12 rounded-2xl">
              <CheckCircle2 className="w-4 h-4" /> {isCheckedIn ? 'Update Check-In' : 'Check In Now'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => ctx.openModuleSheet('/app/timetable', 'Teaching Timetable')}
              className="h-12 rounded-2xl"
            >
              <Clock className="w-4 h-4" /> Timetable
            </Button>
          </div>
        </div>
      ),
    },

    {
      id: 'fac-live-qr',
      title: 'Live 7s Rotating QR Generator',
      shortLabel: 'Live QR',
      tone: 'white',
      icon: QrCode,
      render: (ctx) => (
        <div className="space-y-3">
          {activeSession ? (
            <CompactReelQrCard session={activeSession} />
          ) : (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white shadow-sm p-6 text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#090D16] text-white flex items-center justify-center">
                <QrCode className="w-9 h-9" />
              </div>
              <h2 className="text-xl font-extrabold text-[#090D16]">Launch 7s Anti-Proxy QR Class</h2>
              <p className="text-xs text-[#475569]">
                Lock classroom GPS origin and start a 7-second rotating QR projection screen.
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 w-full">
            <Button
              type="button"
              variant="primary"
              onClick={() =>
                activeSession
                  ? ctx.openCustomSheet({
                      title: 'Full Projector QR Mode',
                      subtitle: `${activeSession.subjectCode} • Room ${activeSession.roomNo}`,
                      content: <RotatingQrDisplay session={activeSession} />,
                    })
                  : ctx.openModuleSheet('/app/attendance', 'Launch QR Class')
              }
              className="h-11 rounded-2xl"
            >
              <QrCode className="w-4 h-4" /> Projector View
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => ctx.openModuleSheet('/app/attendance', 'Manual Attendance & New Session')}
              className="h-11 rounded-2xl"
            >
              Manual Sheet
            </Button>
          </div>
        </div>
      ),
    },

    {
      id: 'fac-defaulters',
      title: 'Defaulters (<75%) & Parent Alerts',
      shortLabel: 'Defaulters',
      tone: 'white',
      icon: ShieldAlert,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Attendance Compliance
            </span>
            <Badge tone={defaulters.length > 0 ? 'critical' : 'safe'}>
              {defaulters.length} Flagged
            </Badge>
          </div>

          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 flex items-baseline justify-between">
            <div>
              <p className="font-mono text-5xl font-extrabold text-[#DC2626] tabular-nums">
                {defaulters.length}
              </p>
              <p className="text-xs font-bold text-[#090D16] mt-1">Students Below 75%</p>
            </div>
            <p className="text-[11px] text-[#475569] text-right max-w-[160px]">
              Send 1-click notice to Student App &amp; Parent WhatsApp/SMS adapter.
            </p>
          </div>

          <Button
            type="button"
            variant="danger"
            className="w-full h-12 rounded-2xl"
            onClick={() =>
              ctx.openCustomSheet({
                title: 'Send Defaulter Notices (<75%)',
                subtitle: 'Student app + Parent WhatsApp/SMS adapter',
                content: (
                  <div className="space-y-2.5">
                    {defaulters.length === 0 ? (
                      <p className="text-xs text-[#475569]">All students are compliant.</p>
                    ) : (
                      defaulters.map(({ student, pct }) => (
                        <div key={student.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold text-[#090D16]">{student.fullName}</p>
                            <p className="font-mono text-[11px] text-[#475569]">
                              {student.studentProfile?.rollNo} • {pct}%
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              campusService.sendDefaulterNotice({
                                studentUserId: student.id,
                                senderName: user.fullName,
                                attendancePercentage: pct,
                              });
                              pushToast('Defaulter Notice Sent', `Alert sent for ${student.fullName}.`, 'success');
                            }}
                          >
                            <Send className="w-3.5 h-3.5" /> Notify
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                ),
              })
            }
          >
            <Send className="w-4 h-4" /> Notify Defaulters
          </Button>
        </div>
      ),
    },

    {
      id: 'fac-bonus',
      title: 'Semester-End Bonus Attendance',
      shortLabel: 'Bonus Credits',
      tone: 'white',
      icon: Award,
      render: (ctx) => (
        <div className="space-y-4">
          <Badge tone="safe">Audit-Safe Separate Ledger</Badge>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              R&amp;D Lab, NCC &amp; Event Bonus Credits
            </h2>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex items-center justify-between">
              <div>
                <p className="font-mono text-4xl font-extrabold text-[#090D16] tabular-nums">
                  {snapshot.bonusAttendance.length}
                </p>
                <p className="text-xs text-[#475569] mt-1">Bonus Entries Awarded</p>
              </div>
              <Award className="w-10 h-10 text-[#0A192F]" />
            </div>
            <p className="text-xs text-[#475569]">
              Regular daily logs stay immutable; bonus credits apply strictly to effective semester % calculations.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            className="w-full h-12 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/attendance', 'Award Bonus Attendance')}
          >
            Award Bonus Lectures
          </Button>
        </div>
      ),
    },

    {
      id: 'fac-leaves',
      title: 'Pending Leave Approvals',
      shortLabel: 'Leave Queue',
      tone: 'white',
      icon: HeartPulse,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Normal / Medical / Duty
            </span>
            <Badge tone={pendingLeaves.length > 0 ? 'pending' : 'safe'}>
              {pendingLeaves.length} Pending
            </Badge>
          </div>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-2.5 text-xs">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#090D16] tracking-tight">
              {nextLeave ? `${nextLeave.studentName} (${nextLeave.category})` : 'Queue All Clear'}
            </h2>
            {nextLeave ? (
              <>
                <p className="font-mono font-bold text-[#0A192F]">
                  {nextLeave.rollNo} • {nextLeave.fromDate} → {nextLeave.toDate}
                </p>
                <p className="text-[#475569]">{nextLeave.reason}</p>
                {nextLeave.medicalCertName && (
                  <Badge tone="navy">Cert: {nextLeave.medicalCertName}</Badge>
                )}
              </>
            ) : (
              <p className="text-[#475569]">All student leave requests have been reviewed.</p>
            )}
          </div>
          {nextLeave && (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="primary"
                className="h-11 rounded-2xl"
                onClick={() => {
                  campusService.reviewLeaveApplication(nextLeave.id, 'approved', `Approved by ${user.fullName}`);
                  pushToast('Leave Approved', `${nextLeave.studentName} approved.`, 'success');
                }}
              >
                Approve
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-11 rounded-2xl"
                onClick={() => {
                  campusService.reviewLeaveApplication(nextLeave.id, 'rejected', `Rejected by ${user.fullName}`);
                  pushToast('Leave Rejected', `${nextLeave.studentName} declined.`, 'info');
                }}
              >
                Reject
              </Button>
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            className="w-full h-11 rounded-2xl"
            onClick={() => ctx.openModuleSheet('/app/health-leave', 'Full Leave Review Queue')}
          >
            Open Full Queue
          </Button>
        </div>
      ),
    },

    {
      id: 'fac-assignments-doubts',
      title: 'Assignments & Doubt Box',
      shortLabel: 'Grading & Doubts',
      tone: 'white',
      icon: ClipboardCheck,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-4">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              Coursework Grading &amp; Student Doubts
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-center">
                <p className="font-mono text-4xl font-extrabold text-[#090D16]">{snapshot.assignments.length}</p>
                <p className="text-[11px] font-bold text-[#475569] mt-1">Assignments</p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-center">
                <p className="font-mono text-4xl font-extrabold text-[#D97706]">{openDoubts}</p>
                <p className="text-[11px] font-bold text-[#475569] mt-1">Open Doubts</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/assignments', 'Assignments & Grading')}
            >
              <ClipboardCheck className="w-4 h-4" /> Grade Work
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/doubts', 'Student Doubt Box')}
            >
              <HelpCircle className="w-4 h-4" /> Doubt Box
            </Button>
          </div>
        </div>
      ),
    },

    {
      id: 'fac-notices-syllabus',
      title: 'Class Notices & Syllabus',
      shortLabel: 'Syllabus & News',
      tone: 'white',
      icon: BookOpen,
      render: (ctx) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
              Curriculum Coverage
            </span>
            <Badge tone="safe">{syllabusPct}% Done</Badge>
          </div>
          <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-5 space-y-3">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#090D16]">
              {completedUnits} / {snapshot.syllabusUnits.length} Syllabus Units Covered
            </h2>
            <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-300 ease-out"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, syllabusPct / 100))})` }}
              />
            </div>
            <ChartSummary
              text={`${syllabusPct}% of syllabus units are finished (${snapshot.syllabusUnits.length - completedUnits} remaining).`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="primary"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/syllabus', 'Syllabus Coverage Tracker')}
            >
              <BookOpen className="w-4 h-4" /> Update Units
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-2xl"
              onClick={() => ctx.openModuleSheet('/app/notices', 'Publish Class Notices')}
            >
              <Bell className="w-4 h-4" /> Post Notice
            </Button>
          </div>
        </div>
      ),
    },
  ];

  return { slides, isLoading: false };
};
