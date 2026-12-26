import React, { useState } from 'react';
import { ShieldAlert, Send, MessageSquare, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getExternalAdapterStatuses } from '@/services/adapters/externalAdapters';
import { classifyAttendanceRisk } from '@/lib/attendanceRisk';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const RiskCompliancePage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { data: mySummary = [] } = useStudentAttendanceSummary(user?.id);
  const { pushToast } = useToast();

  const [tierFilter, setTierFilter] = useState<'ALL' | 'Critical' | 'High' | 'Medium' | 'Safe'>('ALL');

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const adapters = getExternalAdapterStatuses().filter(
    (a) => a.id === 'whatsapp' || a.id === 'sim_sms'
  );

  const studentAccounts = snapshot.accounts.filter((a) => a.studentProfile);
  const attendanceByStudent = campusService.getAttendanceSummaryMap(
    studentAccounts.map((acc) => acc.id)
  );

  const studentRows = studentAccounts
    .map((acc) => {
      const summaries = attendanceByStudent[acc.id] ?? [];
      const totalSess = summaries.reduce((s, x) => s + x.totalSessions, 0);
      const effPres = summaries.reduce(
        (s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures),
        0
      );
      const pct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;
      const needed = pct < 75 ? Math.max(0, Math.ceil(3 * totalSess - 4 * effPres)) : 0;
      const lowSubjects = summaries.filter((s) => s.effectivePercentage < 75);
      const riskTier = lowSubjects.some((s) => s.effectivePercentage < 65)
        ? 'Critical'
        : lowSubjects.length > 0
        ? 'High'
        : classifyAttendanceRisk(pct, totalSess);
      return { acc, pct, needed, lowSubjects, riskTier };
    })
    .filter((row) => tierFilter === 'ALL' || row.riskTier === tierFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="HPTU 75% Attendance Compliance & Defaulter Alerts"
        subtitle="Flags overall and per-subject detention risk + 1-click WhatsApp & Telecom SIM SMS alerts"
        badge="Features 05, 22, 23"
      />

      {isStudent && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#0A192F]" /> Personal Subject Risk Matrix
            </h2>
            <Badge tone="neutral">Advisory HPTU Forecast</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mySummary.map((sub) => (
              <div key={sub.subjectId} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#090D16]">
                    {sub.subjectCode}
                  </span>
                  <Badge
                    tone={
                      sub.riskTier === 'Critical' || sub.riskTier === 'High'
                        ? 'critical'
                        : sub.riskTier === 'Medium'
                        ? 'pending'
                        : 'safe'
                    }
                  >
                    {sub.riskTier} ({sub.effectivePercentage}%)
                  </Badge>
                </div>
                <p className="text-xs font-bold text-[#090D16] mt-1">{sub.subjectName}</p>
                <p className="text-[11px] text-[#475569] mt-1">
                  {sub.classesNeededFor75 > 0
                    ? `Advisory: Attend next ${sub.classesNeededFor75} consecutive lectures to cross 75%.`
                    : 'Compliant with 75% HPTU exam eligibility rule.'}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Institutional Defaulter Roster */}
      {!isStudent && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16]">
              Class & Department Attendance Compliance Roster
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'Critical', 'High', 'Medium', 'Safe'] as const).map((tier) => (
                <Button
                  key={tier}
                  type="button"
                  size="sm"
                  variant={tierFilter === tier ? 'primary' : 'outline'}
                  onClick={() => setTierFilter(tier)}
                >
                  {tier}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-2.5">
            {studentRows.length === 0 ? (
              <p className="text-xs text-[#475569] py-3">No students match the selected risk tier.</p>
            ) : (
              studentRows.map(({ acc, pct, needed, lowSubjects, riskTier }) => (
                <div
                  key={acc.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-extrabold text-[#090D16]">
                        {acc.fullName}{' '}
                        <span className="font-mono text-[#475569] font-normal">
                          ({acc.studentProfile?.rollNo})
                        </span>
                      </p>
                      <Badge
                        tone={
                          riskTier === 'Critical' || riskTier === 'High'
                            ? 'critical'
                            : riskTier === 'Medium'
                            ? 'pending'
                            : 'safe'
                        }
                      >
                        {riskTier}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      Effective Overall: <span className="font-mono font-bold text-[#090D16]">{pct}%</span>
                      {lowSubjects.length > 0 && (
                        <span className="text-[#DC2626] font-semibold">
                          {' '}
                          • Flagged Subjects: {lowSubjects.map((s) => `${s.subjectCode} (${s.effectivePercentage}%)`).join(', ')}
                        </span>
                      )}
                      {needed > 0 && (
                        <span className="text-[#DC2626] font-semibold">
                          {' '}
                          • Needs {needed} overall lectures (Advisory)
                        </span>
                      )}
                    </p>
                  </div>
                  {lowSubjects.length > 0 || pct < 75 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        campusService.sendDefaulterNotice({
                          studentUserId: acc.id,
                          senderName: user.fullName,
                          attendancePercentage: pct,
                        });
                        pushToast(
                          'Defaulter Notice Sent',
                          `Alert queued for ${acc.fullName} & parent ${acc.studentProfile?.parentPhone} (duplicate SMS auto-suppressed).`,
                          'success'
                        );
                      }}
                    >
                      <Send className="w-3.5 h-3.5" /> 1-Click Defaulter Notice
                    </Button>
                  ) : (
                    <Badge tone="safe">
                      <CheckCircle2 className="w-3 h-3" /> Compliant
                    </Badge>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* Multi-Channel Adapter & Delivery Log */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-[#0A192F]" /> Parent WhatsApp & SIM SMS Delivery Audit
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {adapters.map((a) => (
              <Badge key={a.id} tone={a.status === 'configured_live' ? 'safe' : 'pending'}>
                {a.name}: {a.statusLabel}
              </Badge>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          {snapshot.deliveryLogs.slice(0, 8).map((log) => (
            <div key={log.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#172A46]">
                  {log.channel} → {log.recipient}
                </span>
                <Badge
                  tone={
                    log.status === 'delivered'
                      ? 'safe'
                      : log.status === 'suppressed_duplicate'
                      ? 'critical'
                      : 'pending'
                  }
                >
                  {log.status}
                </Badge>
              </div>
              <p className="text-[11px] text-[#475569] mt-1">{log.messagePreview}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
