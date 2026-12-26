import React, { useState } from 'react';
import { PhoneCall, HeartPulse, CheckCircle2, XCircle, FileText, Paperclip, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import type { LeaveCategory } from '@/types';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
  Textarea,
} from '@/components/ui/Primitives';

export const HealthLeavePage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [category, setCategory] = useState<LeaveCategory>('medical');
  const [fromDate, setFromDate] = useState('2026-12-28');
  const [toDate, setToDate] = useState('2026-12-29');
  const [reason, setReason] = useState('');
  const [certName, setCertName] = useState('');
  const [remarksDraft, setRemarksDraft] = useState<Record<string, string>>({});
  const [decisionDraft, setDecisionDraft] = useState<Record<string, 'approved' | 'rejected'>>({});
  const [leaveSavedMsg, setLeaveSavedMsg] = useState<string | null>(null);
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const leaves = isStudent
    ? snapshot.leaves.filter((l) => l.studentUserId === user.id)
    : snapshot.leaves;

  const handleBroadcastSos = () => {
    campusService.publishNotice({
      title: `EMERGENCY SOS TRIGGERED by ${user.fullName}`,
      body: `${user.fullName} (${user.studentProfile?.rollNo ?? user.employeeCode ?? user.email}) triggered an immediate campus SOS alert. Security & Dispensary dispatched.`,
      audienceScope: 'all',
      targetLabel: 'SOS EMERGENCY',
      isEmergency: true,
      publishedByName: 'HIET SOS Control',
    });
    campusService.mutate((draft) => {
      draft.checkpointLogs.unshift({
        id: `chk-sos-${Date.now()}`,
        subjectName: user.fullName,
        action: 'visitor_in',
        guardName: 'SOS Control Room',
        notes: 'Emergency SOS alert raised — response team alerted',
        createdAt: 'Just now (IST)',
      });
    });
    pushToast('SOS Alert Broadcasted', 'Security Control & Medical Dispensary alerted immediately.', 'error');
  };

  const handleSubmitLeave = (): SaveResult => {
    if (!reason.trim()) {
      return { ok: false, error: 'Please explain your leave justification before submitting.' };
    }
    campusService.submitLeaveApplication({
      studentUserId: user.id,
      category,
      fromDate,
      toDate,
      reason: reason.trim(),
      medicalCertName: category === 'medical' ? certName || 'dispensary-cert.pdf' : null,
    });
    setReason('');
    setCertName('');
    setLeaveSavedMsg('Application Saved & Sent ✓');
    return { ok: true, message: 'Application Saved & Sent' };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Emergency SOS, Dispensary & Online Leave Portal"
        subtitle="1-tap institutional medical emergency dispatch + Normal, Medical & Duty Leave application tracking"
        badge="Feature 30"
      />

      {/* Emergency SOS Strip */}
      <Card className="p-5 bg-[#090D16] text-white border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#DC2626] animate-ping" />
            <h2 className="text-sm font-extrabold">24×7 HIET Campus Emergency SOS & Medical Speed-Dial</h2>
          </div>
          <Button type="button" size="sm" variant="danger" onClick={handleBroadcastSos}>
            <ShieldAlert className="w-3.5 h-3.5" /> Trigger Live SOS Alert
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { title: 'HIET Health Dispensary', sub: 'Dr. Sharma (On-Campus Nurse & First Aid)', tel: 'tel:+911892238001', display: '+91 1892 238001' },
            { title: 'Emergency Ambulance (108)', sub: 'Kangra District Rapid Medical Response', tel: 'tel:108', display: 'Dial 108' },
            { title: 'Chief Security Control Room', sub: 'Main Gate Vehicle & Escort Support', tel: 'tel:+919418000004', display: '+91 94180 00004' },
          ].map((sos) => (
            <a
              key={sos.title}
              href={sos.tel}
              className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 p-3.5 flex items-start justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-xs font-extrabold text-white">{sos.title}</p>
                <p className="text-[11px] text-slate-300 mt-0.5">{sos.sub}</p>
                <p className="font-mono text-xs font-bold text-emerald-400 mt-2">{sos.display}</p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                <PhoneCall className="w-4 h-4" />
              </div>
            </a>
          ))}
        </div>
      </Card>

      {/* Apply for Leave */}
      {isStudent && (
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            <HeartPulse className="w-4 h-4 text-[#0A192F]" /> Apply for Online Normal / Medical / Duty Leave
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Leave Type</label>
                <Select value={category} onChange={(e) => setCategory(e.target.value as LeaveCategory)}>
                  <option value="medical">Medical Leave (Dispensary / Hospital)</option>
                  <option value="normal">Normal / Personal Leave</option>
                  <option value="duty">Institutional Duty / Hackathon / NCC Leave</option>
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">From Date</label>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">To Date</label>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
            </div>

            {category === 'medical' && (
              <label className="inline-flex items-center gap-2 px-3.5 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
                <Paperclip className="w-3.5 h-3.5" />
                <span>{certName || 'Attach Private Medical Certificate (PDF/JPG)'}</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setCertName(f.name);
                  }}
                />
              </label>
            )}

            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain leave justification clearly for Class In-Charge / HOD..."
              required
            />
            <SaveActionBar
              guardKey="leave-application"
              label="Save & Submit Leave"
              savedLabel={leaveSavedMsg ?? 'Application Saved & Sent'}
              isDirty={Boolean(reason.trim() || certName)}
              disabled={!reason.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleSubmitLeave}
            />
          </div>
        </Card>
      )}

      {/* Leave Ledger */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
          Leave Applications & Faculty Approval Desk
        </h2>
        <div className="space-y-2.5">
          {leaves.map((lv) => (
            <div key={lv.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="navy">{lv.category.toUpperCase()} LEAVE</Badge>
                  <Badge tone={lv.status === 'approved' ? 'safe' : lv.status === 'rejected' ? 'critical' : 'pending'}>
                    {lv.status.toUpperCase()}
                  </Badge>
                  <span className="font-mono text-[11px] text-[#475569]">
                    {lv.fromDate} → {lv.toDate}
                  </span>
                </div>
              </div>
              <p className="text-xs font-extrabold text-[#090D16]">
                {lv.studentName} ({lv.rollNo})
              </p>
              <p className="text-xs text-[#475569]">{lv.reason}</p>
              {lv.medicalCertName && (
                <p className="text-[11px] text-[#172A46] font-mono flex items-center gap-1">
                  <FileText className="w-3 h-3" /> Attachment: {lv.medicalCertName}
                </p>
              )}
              {lv.reviewRemarks && (
                <p className="text-[11px] text-[#059669] font-semibold">
                  Decision Remarks: {lv.reviewRemarks}
                </p>
              )}

              {!isStudent && lv.status === 'pending' && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#232A3B]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDecisionDraft((p) => ({ ...p, [lv.id]: 'approved' }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors ${
                        decisionDraft[lv.id] === 'approved'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 dark:bg-[#1A202E] dark:text-slate-200 dark:border-[#2A3347]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionDraft((p) => ({ ...p, [lv.id]: 'rejected' }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors ${
                        decisionDraft[lv.id] === 'rejected'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-700 border-slate-200 dark:bg-[#1A202E] dark:text-slate-200 dark:border-[#2A3347]'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    <Input
                      value={remarksDraft[lv.id] ?? ''}
                      onChange={(e) => setRemarksDraft((p) => ({ ...p, [lv.id]: e.target.value }))}
                      placeholder="Optional approval/rejection remarks..."
                      className="flex-1 min-w-[180px]"
                    />
                  </div>
                  <SaveActionBar
                    guardKey={`leave-decision-${lv.id}`}
                    label={
                      decisionDraft[lv.id] === 'approved'
                        ? 'Save Decision (Approve)'
                        : decisionDraft[lv.id] === 'rejected'
                        ? 'Save Decision (Reject)'
                        : 'Save Decision'
                    }
                    isDirty={Boolean(decisionDraft[lv.id])}
                    disabled={!decisionDraft[lv.id]}
                    isPreviewMode={isPreviewMode}
                    onSave={(): SaveResult => {
                      const chosen = decisionDraft[lv.id];
                      if (!chosen) return { ok: false, error: 'Select Approve or Reject before saving.' };
                      campusService.reviewLeaveApplication(
                        lv.id,
                        chosen,
                        remarksDraft[lv.id]?.trim() ||
                          `${chosen === 'approved' ? 'Approved' : 'Rejected'} by ${user.fullName}`
                      );
                      return {
                        ok: true,
                        message: chosen === 'approved' ? 'Leave Approved & Saved' : 'Leave Rejected & Saved',
                      };
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
