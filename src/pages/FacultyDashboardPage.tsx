import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  ShieldAlert,
  BedDouble,
  ShieldCheck,
  Library,
  HeartPulse,
  Send,
  Layers,
  Award,
} from 'lucide-react';
import { ROLE_LABELS } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SkeletonBlock,
  StatCard,
} from '@/components/ui/Primitives';

export const FacultyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    activeRole,
    availableRoles,
    activeDepartmentId,
    activeHostelId,
    activeHostelType,
    activeRoleAssignment,
  } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  if (isLoading || !snapshot || !user) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-20" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      </div>
    );
  }

  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const flaggedStudents = students
    .map((st) => {
      const summaries = campusService.getStudentAttendance(st.id);
      const totalSess = summaries.reduce((s, x) => s + x.totalSessions, 0);
      const effPres = summaries.reduce((s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures), 0);
      const pct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;
      return { student: st, pct };
    })
    .filter((item) => item.pct < 75);

  const pendingLeaves = snapshot.leaves.filter((l) => l.status === 'pending');
  const pendingOutpasses = snapshot.hostelOutpasses.filter(
    (o) => o.status === 'pending' && (!activeHostelId || o.hostelId === activeHostelId)
  );
  const activeSessions = snapshot.attendanceSessions.filter((s) => s.isActive);

  const scopeLabel =
    activeRoleAssignment?.hostelName ??
    activeRoleAssignment?.classLabel ??
    (activeDepartmentId ? `${activeRoleAssignment?.departmentCode ?? ''} Department` : 'Institutional Scope');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${ROLE_LABELS[activeRole]} Workspace`}
        subtitle={`${user.fullName} (${user.employeeCode ?? user.email}) • Scoped to: ${scopeLabel}`}
        badge={ROLE_LABELS[activeRole]}
        actions={
          <>
            {(activeRole === 'faculty' || activeRole === 'hod' || activeRole === 'class_incharge') && (
              <Button type="button" size="sm" variant="primary" onClick={() => navigate('/app/attendance')}>
                <QrCode className="w-3.5 h-3.5" /> Launch 7s QR Class
              </Button>
            )}
            {activeRole === 'warden' && (
              <Button type="button" size="sm" variant="primary" onClick={() => navigate('/app/hostel')}>
                <BedDouble className="w-3.5 h-3.5" /> Manage {activeHostelType === 'girls' ? 'Girls' : 'Boys'} Hostel
              </Button>
            )}
            {activeRole === 'security_guard' && (
              <Button type="button" size="sm" variant="dark" onClick={() => navigate('/app/security-gate')}>
                <ShieldCheck className="w-3.5 h-3.5" /> Open Gate QR Terminal
              </Button>
            )}
            {activeRole === 'library_staff' && (
              <Button type="button" size="sm" variant="primary" onClick={() => navigate('/app/library')}>
                <Library className="w-3.5 h-3.5" /> Library Circulation
              </Button>
            )}
          </>
        }
      />

      {availableRoles.length > 1 && (
        <Card className="p-4 bg-[#0A192F] text-white border-[#172A46] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Layers className="w-5 h-5 text-white shrink-0" />
            <div>
              <p className="text-xs font-extrabold">
                Multi-Role Credential Active ({availableRoles.length} Roles Assigned)
              </p>
              <p className="text-[11px] text-slate-300">
                Use the Top Header Role Switcher to switch between{' '}
                {availableRoles.map((r) => ROLE_LABELS[r.role]).join(', ')} without logging out.
              </p>
            </div>
          </div>
          <Badge tone="safe">Single-Sign-On Active</Badge>
        </Card>
      )}

      {/* Role-Aware KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Live QR Sessions"
          value={activeSessions.length}
          tone="navy"
          badge="7s Rotation"
          subtext="Classroom proximity protected"
          icon={QrCode}
          onClick={() => navigate('/app/attendance')}
        />
        <StatCard
          label="Below 75% Defaulters"
          value={flaggedStudents.length}
          tone={flaggedStudents.length > 0 ? 'critical' : 'safe'}
          badge={flaggedStudents.length > 0 ? 'Action Needed' : 'All Clear'}
          subtext="1-Click Parent WhatsApp & SMS Alert"
          icon={ShieldAlert}
          onClick={() => navigate('/app/risk-compliance')}
        />
        <StatCard
          label="Pending Leave Requests"
          value={pendingLeaves.length}
          tone={pendingLeaves.length > 0 ? 'pending' : 'safe'}
          badge="Normal / Medical / Duty"
          subtext="Review certificates & approve"
          icon={HeartPulse}
          onClick={() => navigate('/app/health-leave')}
        />
        <StatCard
          label={activeRole === 'warden' ? 'Hostel Pending Outpasses' : 'Campus Bonus Entries'}
          value={activeRole === 'warden' ? pendingOutpasses.length : snapshot.bonusAttendance.length}
          tone="black"
          badge={activeRole === 'warden' ? `${activeHostelType ?? ''} Hostel` : 'R&D / NCC / Events'}
          subtext={activeRole === 'warden' ? scopeLabel : 'Extra lectures awarded this semester'}
          icon={activeRole === 'warden' ? BedDouble : Award}
          onClick={() => navigate(activeRole === 'warden' ? '/app/hostel' : '/app/attendance')}
        />
      </div>

      {/* Defaulter Fast Action + Pending Leaves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Students Below 75% Attendance Compliance
              </h2>
              <p className="text-[11px] text-[#475569]">
                Trigger 1-click notice to Student App & Parent WhatsApp/SMS adapter
              </p>
            </div>
            <Badge tone="critical">{flaggedStudents.length} Flagged</Badge>
          </div>

          {flaggedStudents.length === 0 ? (
            <p className="text-xs text-[#475569] py-4">No students below 75% threshold.</p>
          ) : (
            <div className="space-y-2.5">
              {flaggedStudents.map(({ student, pct }) => (
                <div
                  key={student.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16]">{student.fullName}</p>
                    <p className="font-mono text-[11px] text-[#475569]">
                      {student.studentProfile?.rollNo} • Effective {pct}%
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
                      pushToast(
                        'Defaulter Notice Sent',
                        `Dispatched in-app alert + parent WhatsApp/SMS adapter log for ${student.fullName}.`,
                        'success'
                      );
                    }}
                  >
                    <Send className="w-3.5 h-3.5" /> 1-Click Alert
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Pending Medical & Duty Leave Queue
              </h2>
              <p className="text-[11px] text-[#475569]">Class In-Charge / HOD verification desk</p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => navigate('/app/health-leave')}>
              Open All
            </Button>
          </div>

          {pendingLeaves.length === 0 ? (
            <p className="text-xs text-[#475569] py-4">All student leave applications reviewed.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingLeaves.slice(0, 4).map((lv) => (
                <div key={lv.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#090D16]">
                      {lv.studentName} ({lv.rollNo})
                    </span>
                    <Badge tone="pending">{lv.category.toUpperCase()}</Badge>
                  </div>
                  <p className="text-[11px] text-[#475569] mt-1">
                    {lv.fromDate} → {lv.toDate}: {lv.reason}
                  </p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        campusService.reviewLeaveApplication(lv.id, 'approved', `Approved by ${user.fullName}`);
                        pushToast('Leave Approved', `${lv.studentName} leave approved.`, 'success');
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        campusService.reviewLeaveApplication(lv.id, 'rejected', `Rejected by ${user.fullName}`);
                        pushToast('Leave Rejected', `${lv.studentName} leave declined.`, 'info');
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
