import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, XCircle, Ban } from 'lucide-react';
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
  Input,
  PageHeader,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const GatePassPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('03:30 PM');
  const isPreviewMode = Boolean(user?.isDemo);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const passes = isStudent
    ? snapshot.gatePasses.filter((g) => g.studentUserId === user.id)
    : snapshot.gatePasses;

  const handleRequestPass = (): SaveResult => {
    if (!destination.trim() || !reason.trim()) {
      return { ok: false, error: 'Please fill in both destination and exit reason.' };
    }
    const trackingToken = `GP-${Date.now().toString().slice(-6)}`;
    campusService.mutate((draft) => {
      draft.gatePasses.unshift({
        id: `gp-${Date.now()}`,
        studentUserId: user.id,
        studentName: user.fullName,
        rollNo: user.studentProfile?.rollNo ?? 'HIET-STU',
        destination: destination.trim(),
        reason: reason.trim(),
        requestedExit: 'Now (IST)',
        expectedReturn,
        status: 'pending',
        verificationToken: trackingToken,
      });
    });
    setDestination('');
    setReason('');
    return { ok: true, message: `Saved • Token ${trackingToken}` };
  };

  const reviewPass = (id: string, status: 'approved' | 'rejected' | 'revoked') => {
    campusService.mutate((draft) => {
      const target = draft.gatePasses.find((g) => g.id === id);
      if (target) {
        target.status = status;
        target.approvedByName = user.fullName;
      }
    });
    pushToast(`Gate Pass ${status.toUpperCase()}`, 'Security gate terminal updated live.', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Day Scholar Gate Pass"
        subtitle="Exit authorization workflow with faculty approval, revocable QR code & Main Gate audit"
        badge="Feature 28"
      />

      {isStudent && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0A192F]" /> Request Gate Exit Pass
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                name="destination"
                autoComplete="street-address"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Destination (e.g. Shahpur Bank)"
                required
              />
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leaving campus"
                required
              />
              <Input
                name="expected-return"
                autoComplete="off"
                value={expectedReturn}
                onChange={(e) => setExpectedReturn(e.target.value)}
                placeholder="Expected Return Time"
              />
            </div>
            <SaveActionBar
              guardKey="gate-pass-request"
              label="Save & Submit"
              isDirty={Boolean(destination.trim() || reason.trim())}
              disabled={!destination.trim() || !reason.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleRequestPass}
            />
          </div>
        </Card>
      )}

      <div className="space-y-3">
        {passes.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[#475569]">No gate passes requested yet.</Card>
        ) : (
          passes.map((gp) => {
            const showQr = gp.status === 'approved' || gp.status === 'checked_out';
            return (
              <Card key={gp.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        gp.status === 'approved' || gp.status === 'checked_out' || gp.status === 'returned'
                          ? 'safe'
                          : gp.status === 'rejected' || gp.status === 'revoked' || gp.status === 'expired'
                          ? 'critical'
                          : 'pending'
                      }
                    >
                      {gp.status.toUpperCase()}
                    </Badge>
                    <span className="font-mono text-xs font-extrabold text-[#0A192F]">
                      {gp.verificationToken}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-[#090D16] mt-1.5">
                    {gp.studentName} <span className="font-mono text-xs text-[#475569]">({gp.rollNo})</span> → {gp.destination}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Reason: {gp.reason} • Exit: {gp.requestedExit} • Return: {gp.expectedReturn}
                  </p>
                  {gp.approvedByName && (
                    <p className="text-[11px] text-[#172A46] font-semibold mt-1">
                      Reviewed by: {gp.approvedByName}
                    </p>
                  )}

                  {!isStudent && (
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {gp.status === 'pending' && (
                        <>
                          <Button type="button" size="sm" variant="primary" onClick={() => reviewPass(gp.id, 'approved')}>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </Button>
                          <Button type="button" size="sm" variant="danger" onClick={() => reviewPass(gp.id, 'rejected')}>
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </>
                      )}
                      {gp.status === 'approved' && (
                        <Button type="button" size="sm" variant="outline" onClick={() => reviewPass(gp.id, 'revoked')}>
                          <Ban className="w-3.5 h-3.5 text-[#DC2626]" /> Revoke Pass
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {showQr && <QrCodeCard value={gp.verificationToken} label={gp.verificationToken} size={92} />}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
