import React from 'react';
import {
  ShieldCheck,
  Receipt,
  Bus,
  Award,
  MessageSquare,
  Bell,
  BedDouble,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot, useStudentAttendanceSummary } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getExternalAdapterStatuses } from '@/services/adapters/externalAdapters';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Card,
  PageHeader,
  SkeletonBlock,
  StatCard,
} from '@/components/ui/Primitives';

export const ParentPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const child =
    snapshot?.accounts.find((a) => a.studentProfile?.parentUserId === user?.id) ??
    snapshot?.accounts.find((a) => a.studentProfile);

  const { data: attendanceSummary = [] } = useStudentAttendanceSummary(child?.id);

  if (isLoading || !snapshot || !child?.studentProfile) {
    return <SkeletonBlock className="h-72" />;
  }

  const sp = child.studentProfile;
  const fees = snapshot.feesByStudent[child.id];
  const bus = snapshot.busRoutes[0];
  const childMarks = snapshot.sessionalMarks.filter((m) => m.studentUserId === child.id);
  const childOutpasses = snapshot.hostelOutpasses.filter((o) => o.studentUserId === child.id);
  const childNoDues = snapshot.noDuesByStudent[child.id] ?? [];
  const allCleared = childNoDues.every((u) => u.status === 'approved');
  const whatsappConsent = snapshot.parentWhatsappConsent?.[child.id] ?? true;
  const adapters = getExternalAdapterStatuses();

  const totalSess = attendanceSummary.reduce((s, x) => s + x.totalSessions, 0);
  const effPres = attendanceSummary.reduce(
    (s, x) => s + Math.min(x.totalSessions, x.regularPresent + x.bonusLectures),
    0
  );
  const overallPct = totalSess > 0 ? Math.round((effPres / totalSess) * 1000) / 10 : 100;

  const toggleConsent = (next: boolean) => {
    campusService.mutate((draft) => {
      if (!draft.parentWhatsappConsent) draft.parentWhatsappConsent = {};
      draft.parentWhatsappConsent[child.id] = next;
    });
    pushToast(
      'Alert Preference Saved',
      next ? 'WhatsApp & SMS alerts enabled for ward.' : 'Non-emergency alerts muted.',
      'success'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified Parent & Guardian Portal"
        subtitle={`Ward: ${child.fullName} (${sp.rollNo}) • ${sp.branchCode} Sem ${sp.semester} Sec ${sp.section}`}
        badge={sp.residenceType === 'hosteler' ? sp.hostelName ?? 'Hosteler' : 'Day Scholar'}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Ward Effective Attendance"
          value={`${overallPct}%`}
          tone={overallPct >= 75 ? 'safe' : 'critical'}
          badge={overallPct >= 75 ? 'HPTU Safe' : 'Low Attendance Alert'}
          subtext="Includes faculty-approved bonus lectures"
          icon={ShieldCheck}
        />
        <StatCard
          label="Institutional Fee Balance"
          value={`Rs. ${(fees?.balanceInr ?? 0).toLocaleString('en-IN')}`}
          tone={(fees?.balanceInr ?? 0) === 0 ? 'safe' : 'pending'}
          badge={allCleared ? 'No-Dues Cleared' : 'Hold Active'}
          subtext={`Paid Rs. ${(fees?.paidFeeInr ?? 0).toLocaleString('en-IN')}`}
          icon={Receipt}
        />
        <StatCard
          label="Latest Sessional CGPA"
          value={sp.cgpa.toFixed(2)}
          tone="navy"
          badge={`${sp.backlogs} Backlogs`}
          subtext={`${childMarks.length} sessional records`}
          icon={Award}
        />
        <StatCard
          label="College Bus Route"
          value={`${bus?.etaMinutes ?? 12} min ETA`}
          tone="black"
          badge={bus?.routeCode ?? 'BUS'}
          subtext={bus?.routeName}
          icon={Bus}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Subject Attendance & HPTU 75% Compliance
          </h2>
          {attendanceSummary.map((sub) => (
            <div
              key={sub.subjectId}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-xs font-extrabold text-[#090D16]">
                  {sub.subjectCode} • {sub.subjectName}
                </p>
                <p className="font-mono text-[11px] text-[#475569]">
                  Regular {sub.regularPresent}/{sub.totalSessions} • Bonus +{sub.bonusLectures}
                </p>
              </div>
              <Badge tone={sub.effectivePercentage >= 75 ? 'safe' : 'critical'}>
                {sub.effectivePercentage}%
              </Badge>
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Published Sessional Marks & Fee Receipts
          </h2>
          {childMarks.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-extrabold text-[#090D16]">{m.subjectName}</p>
                <p className="font-mono text-[11px] text-[#475569]">
                  {m.subjectCode} • {m.examLabel}
                </p>
              </div>
              <span className="font-mono text-sm font-extrabold text-[#0A192F]">
                {m.marksObtained} / {m.maxMarks}
              </span>
            </div>
          ))}

          {fees?.receipts.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-mono font-bold text-[#090D16]">{rec.receiptNo}</p>
                <p className="text-[11px] text-[#475569]">
                  {rec.paymentMode} • {rec.paidAt}
                </p>
              </div>
              <Badge tone="safe">Rs. {rec.amountInr.toLocaleString('en-IN')}</Badge>
            </div>
          ))}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#0A192F]" /> Parent WhatsApp & Telecom SMS Alerts
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#090D16] cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappConsent}
                onChange={(e) => toggleConsent(e.target.checked)}
              />
              {whatsappConsent ? 'Opted In' : 'Opted Out'}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {adapters
              .filter((a) => a.id === 'whatsapp' || a.id === 'sim_sms')
              .map((a) => (
                <Badge key={a.id} tone={a.status === 'configured_live' ? 'safe' : 'pending'}>
                  {a.name}: {a.statusLabel}
                </Badge>
              ))}
          </div>
          <div className="space-y-2">
            {snapshot.deliveryLogs.slice(0, 4).map((log) => (
              <div key={log.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#172A46]">{log.channel}</span>
                  <Badge tone={log.status === 'delivered' ? 'safe' : 'pending'}>{log.status}</Badge>
                </div>
                <p className="text-[11px] text-[#475569] mt-1">{log.messagePreview}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            {sp.residenceType === 'hosteler' ? <BedDouble className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            {sp.residenceType === 'hosteler' ? 'Hostel Outpass & Gate Alerts' : 'Recent Institutional Circulars'}
          </h2>
          {sp.residenceType === 'hosteler' && childOutpasses.length > 0 ? (
            childOutpasses.map((ho) => (
              <div key={ho.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#090D16]">{ho.destination}</span>
                  <Badge tone={ho.isOverdue ? 'critical' : ho.status === 'approved' ? 'safe' : 'pending'}>
                    {ho.isOverdue ? 'OVERDUE' : ho.status.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#475569] mt-1">
                  Return By: {ho.expectedReturnAt} • {ho.reason}
                </p>
              </div>
            ))
          ) : (
            snapshot.notices.slice(0, 3).map((n) => (
              <div key={n.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <p className="font-extrabold text-[#090D16]">{n.title}</p>
                <p className="text-[11px] text-[#475569] mt-1">{n.body}</p>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};
