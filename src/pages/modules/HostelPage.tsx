import React, { useState } from 'react';
import { BedDouble, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { QrCodeCard } from '@/components/widgets/QrCodeCard';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const HostelPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent, isDayScholar, activeRole, activeHostelId, activeHostelType } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');
  const [departureAt, setDepartureAt] = useState('2026-12-27 09:00');
  const [expectedReturnAt, setExpectedReturnAt] = useState('2026-12-28 18:00');
  const [shift, setShift] = useState<'morning' | 'night'>('morning');
  const [execHostelFilter, setExecHostelFilter] = useState<string>('ALL');
  const [stagedRollCall, setStagedRollCall] = useState<
    Record<string, 'in_hostel' | 'out_pass' | 'on_leave' | 'absent'>
  >({});
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  // Defense-in-depth inside page in addition to ResidenceGuard
  if (isStudent && isDayScholar) {
    return (
      <EmptyState
        title="Residential Hostel Access Restricted"
        description="Day Scholars do not have access to Hostel Roll Call, Hostel Outpasses, or residential status features."
      />
    );
  }

  const canAccessHostel =
    isStudent || ['warden', 'admin', 'md', 'principal'].includes(activeRole);
  if (!canAccessHostel) {
    return (
      <EmptyState
        title="Switch to Hostel Warden Role"
        description="Only assigned Hostel Wardens, Admins, or Institutional Executives can view residential hostel rosters. Use the Role Switcher in the top header."
      />
    );
  }

  const isExec = ['admin', 'md', 'principal'].includes(activeRole);
  const scopedHostelId = isStudent
    ? user.studentProfile?.hostelId ?? null
    : activeRole === 'warden'
    ? activeHostelId
    : execHostelFilter === 'ALL'
    ? null
    : execHostelFilter;
  const scopedHostelType = isStudent
    ? user.studentProfile?.gender === 'female'
      ? 'girls'
      : 'boys'
    : activeRole === 'warden'
    ? activeHostelType
    : null;

  const visibleHostel = snapshot.hostels.find((h) => h.id === scopedHostelId);

  const visibleOutpasses = snapshot.hostelOutpasses.filter((o) => {
    if (isStudent) return o.studentUserId === user.id;
    if (scopedHostelId) return o.hostelId === scopedHostelId;
    if (scopedHostelType) return o.hostelType === scopedHostelType;
    return true;
  });

  const visibleHostelStudents = snapshot.accounts.filter((a) => {
    if (a.studentProfile?.residenceType !== 'hosteler') return false;
    if (scopedHostelId) return a.studentProfile.hostelId === scopedHostelId;
    return true;
  });

  const myLiveEntry = snapshot.hostelRollCall.find(
    (r) => r.studentUserId === user.id && r.shift === 'morning'
  );

  const handleRequestOutpass = (): SaveResult => {
    if (!destination.trim() || !reason.trim()) {
      return { ok: false, error: 'Enter both destination and reason before saving.' };
    }
    try {
      campusService.requestHostelOutpass({
        studentUserId: user.id,
        destination,
        reason,
        departureAt,
        expectedReturnAt,
      });
      setDestination('');
      setReason('');
      return { ok: true, message: 'Outpass Saved & Sent' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Action rejected.' };
    }
  };

  const handleReviewOutpass = (outpassId: string, decision: 'approved' | 'rejected') => {
    try {
      campusService.reviewHostelOutpass({
        outpassId,
        wardenHostelId: activeHostelId,
        wardenHostelType: activeHostelType,
        decision,
      });
      pushToast(
        `Outpass ${decision.toUpperCase()}`,
        decision === 'approved' ? 'Parent WhatsApp alert dispatched.' : 'Request rejected.',
        'info'
      );
    } catch (err) {
      pushToast('Isolation Guard', err instanceof Error ? err.message : 'Denied.', 'error');
    }
  };

  const handleToggleOverdue = (outpassId: string) => {
    campusService.mutate((draft) => {
      const target = draft.hostelOutpasses.find((o) => o.id === outpassId);
      if (target) target.isOverdue = !target.isOverdue;
    });
    pushToast('Overdue Flag Updated', 'Return monitoring updated live.', 'info');
  };

  const handleStageRollCall = (
    studentUserId: string,
    status: 'in_hostel' | 'out_pass' | 'on_leave' | 'absent'
  ) => {
    setStagedRollCall((prev) => ({ ...prev, [studentUserId]: status }));
  };

  const handleSaveRollCall = (): SaveResult => {
    const entries = Object.entries(stagedRollCall);
    if (entries.length === 0) {
      return { ok: false, error: 'Mark at least one student before saving roll call.' };
    }
    try {
      entries.forEach(([studentUserId, status]) => {
        campusService.updateHostelRollCall({
          studentUserId,
          wardenHostelId: activeHostelId,
          shift,
          status,
        });
      });
      const count = entries.length;
      setStagedRollCall({});
      return { ok: true, message: `Roll Call Saved (${count})` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Isolation guard rejected save.' };
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Residential Hostel Control${visibleHostel ? ` — ${visibleHostel.name}` : ''}`}
        subtitle="Gender-isolated Boys/Girls hostel roll call, live In-Hostel status & scannable QR outpasses"
        badge={scopedHostelType ? `${scopedHostelType.toUpperCase()} HOSTEL ISOLATED` : 'Feature 29'}
        actions={
          isExec && (
            <Select
              value={execHostelFilter}
              onChange={(e) => setExecHostelFilter(e.target.value)}
              className="w-56"
            >
              <option value="ALL">All Hostels (Executive)</option>
              {snapshot.hostels.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </Select>
          )
        }
      />

      {isStudent && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
                <BedDouble className="w-4 h-4 text-[#0A192F]" /> Apply for Hostel Outpass
              </h2>
              <p className="text-[11px] text-[#475569] mt-0.5">
                Room {user.studentProfile?.roomNo} • {user.studentProfile?.hostelName}
              </p>
            </div>
            <Badge
              tone={
                myLiveEntry?.status === 'in_hostel'
                  ? 'safe'
                  : myLiveEntry?.status === 'absent'
                  ? 'critical'
                  : 'pending'
              }
            >
              Live Status: {(myLiveEntry?.status ?? 'in_hostel').replace('_', '-').toUpperCase()}
            </Badge>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination" />
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
              <Input value={departureAt} onChange={(e) => setDepartureAt(e.target.value)} placeholder="Departure IST" />
              <Input value={expectedReturnAt} onChange={(e) => setExpectedReturnAt(e.target.value)} placeholder="Return IST" />
            </div>
            <SaveActionBar
              guardKey="hostel-outpass"
              label="Save & Submit Outpass"
              isDirty={Boolean(destination.trim() || reason.trim())}
              disabled={!destination.trim() || !reason.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleRequestOutpass}
            />
          </div>
        </Card>
      )}

      {!isStudent && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Daily Hostel Attendance Roll Call ({visibleHostel?.name ?? 'All Hostels'})
              </h2>
              <p className="text-[11px] text-[#475569]">
                Strict isolation active: Boys Hostel Wardens cannot view/modify Girls Hostel students and vice versa.
              </p>
            </div>
            <Select
              value={shift}
              onChange={(e) => setShift(e.target.value as 'morning' | 'night')}
              className="w-48"
            >
              <option value="morning">Morning Roll Call</option>
              <option value="night">Night 9:00 PM Roll Call</option>
            </Select>
          </div>

          <div className="space-y-2.5">
            {visibleHostelStudents.map((st) => {
              const current = snapshot.hostelRollCall.find(
                (r) => r.studentUserId === st.id && r.shift === shift
              );

              return (
                <div
                  key={st.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-extrabold text-[#090D16]">
                        {st.fullName}{' '}
                        <span className="font-mono text-[#475569]">({st.studentProfile?.roomNo})</span>
                      </p>
                      <Badge tone={current ? 'safe' : 'neutral'}>
                        {current ? current.status.replace('_', '-').toUpperCase() : 'NOT MARKED'}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-[#475569]">
                      {st.studentProfile?.rollNo} • {st.studentProfile?.hostelName}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['in_hostel', 'out_pass', 'on_leave', 'absent'] as const).map((opt) => {
                      const activeStatus = stagedRollCall[st.id] ?? current?.status;
                      return (
                        <Button
                          key={opt}
                          type="button"
                          size="sm"
                          variant={activeStatus === opt ? 'primary' : 'outline'}
                          onClick={() => handleStageRollCall(st.id, opt)}
                        >
                          {opt.replace('_', '-')}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <SaveActionBar
            sticky
            guardKey="hostel-rollcall"
            label="Save Hostel Attendance"
            isDirty={Object.keys(stagedRollCall).length > 0}
            disabled={Object.keys(stagedRollCall).length === 0}
            summary={Object.keys(stagedRollCall).length > 0 ? `${Object.keys(stagedRollCall).length} updated` : undefined}
            isPreviewMode={isPreviewMode}
            onSave={handleSaveRollCall}
          />
        </Card>
      )}

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16]">Hostel Outpass Ledger & Gate QR Tokens</h2>
          <Badge tone="neutral">{visibleOutpasses.length} Records</Badge>
        </div>

        <div className="space-y-3">
          {visibleOutpasses.map((ho) => {
            const showQr = ho.status === 'approved' || ho.status === 'checked_out';
            return (
              <div key={ho.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={ho.isOverdue ? 'critical' : ho.status === 'approved' ? 'safe' : ho.status === 'rejected' ? 'critical' : 'pending'}>
                      {ho.isOverdue ? 'OVERDUE RETURN' : ho.status.toUpperCase()}
                    </Badge>
                    <Badge tone="navy" className="font-mono">{ho.verificationToken}</Badge>
                    {ho.parentAlertSent && <Badge tone="safe">Parent WhatsApp Alerted</Badge>}
                  </div>
                  <p className="text-xs font-extrabold text-[#090D16] mt-2">
                    {ho.studentName} ({ho.hostelName} • {ho.roomNo}) → {ho.destination}
                  </p>
                  <p className="text-[11px] text-[#475569] mt-0.5">
                    {ho.reason} • Out: {ho.departureAt} • Return By: {ho.expectedReturnAt}
                  </p>

                  {!isStudent && (
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {ho.status === 'pending' && (
                        <>
                          <Button type="button" size="sm" variant="primary" onClick={() => handleReviewOutpass(ho.id, 'approved')}>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Alert Parent
                          </Button>
                          <Button type="button" size="sm" variant="danger" onClick={() => handleReviewOutpass(ho.id, 'rejected')}>
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </>
                      )}
                      {(ho.status === 'approved' || ho.status === 'checked_out') && (
                        <Button type="button" size="sm" variant="outline" onClick={() => handleToggleOverdue(ho.id)}>
                          <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                          {ho.isOverdue ? 'Clear Overdue' : 'Flag Overdue'}
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {showQr && <QrCodeCard value={ho.verificationToken} label={ho.verificationToken} size={90} />}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
