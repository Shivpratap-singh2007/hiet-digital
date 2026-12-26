import React, { useState } from 'react';
import { CheckSquare, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstDateString } from '@/lib/istDate';
import type { NoDuesUnit } from '@/types';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

const DEFAULT_UNITS: NoDuesUnit[] = [
  { unit: 'library', label: 'Central Library', status: 'approved' },
  { unit: 'sports', label: 'Sports Complex', status: 'approved' },
  { unit: 'hostel', label: 'Hostel Office', status: 'approved' },
  { unit: 'accounts', label: 'Accounts & Finance', status: 'approved' },
  { unit: 'labs', label: 'Department Labs', status: 'approved' },
];

export const NoDuesPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isPreviewMode = Boolean(user?.isDemo);

  const [selectedStudentId, setSelectedStudentId] = useState('usr-std-sahil');
  const [disputeNote, setDisputeNote] = useState<Record<string, string>>({});
  const [holdReasonDraft, setHoldReasonDraft] = useState<Record<string, string>>({});
  const [unitChoice, setUnitChoice] = useState<Record<string, 'approved' | 'hold'>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const isParent = activeRole === 'parent';
  const students = snapshot.accounts.filter((a) => a.studentProfile);
  const linkedWard = students.find((a) => a.studentProfile?.parentUserId === user.id);
  const canPickStudent = !isStudent && !isParent;

  const targetId = isStudent
    ? user.id
    : isParent
    ? linkedWard?.id ?? students[0]?.id ?? 'usr-std-aditya'
    : selectedStudentId;

  const targetAccount = students.find((s) => s.id === targetId) ?? students[0];
  const units = snapshot.noDuesByStudent[targetId] ?? DEFAULT_UNITS;

  const canActOnUnit = (unitKey: NoDuesUnit['unit']) => {
    if (isStudent || isParent) return false;
    if (['admin', 'md', 'principal'].includes(activeRole)) return true;
    if (activeRole === 'library_staff') return unitKey === 'library';
    if (activeRole === 'warden') return unitKey === 'hostel';
    return unitKey === 'labs';
  };

  const handleUpdateUnit = (unitKey: NoDuesUnit['unit'], approved: boolean): SaveResult => {
    if (!approved && !(holdReasonDraft[unitKey]?.trim())) {
      return { ok: false, error: 'Please enter a hold reason before placing this unit on hold.' };
    }
    campusService.mutate((draft) => {
      if (!draft.noDuesByStudent[targetId]) {
        draft.noDuesByStudent[targetId] = DEFAULT_UNITS.map((u) => ({ ...u }));
      }
      const item = draft.noDuesByStudent[targetId].find((u) => u.unit === unitKey);
      if (item) {
        item.status = approved ? 'approved' : 'pending';
        item.reviewedByName = user.fullName;
        item.reviewedAt = getIstDateString();
        item.holdReason = approved
          ? undefined
          : holdReasonDraft[unitKey]?.trim() || 'Placed on hold for verification';
      }
    });
    setHoldReasonDraft((p) => ({ ...p, [unitKey]: '' }));
    setUnitChoice((p) => {
      const next = { ...p };
      delete next[unitKey];
      return next;
    });
    return {
      ok: true,
      message: approved ? `${unitKey.toUpperCase()} Cleared` : `${unitKey.toUpperCase()} Placed on Hold`,
    };
  };

  const handleSubmitDispute = (unitKey: NoDuesUnit['unit']): SaveResult => {
    const note = disputeNote[unitKey]?.trim();
    if (!note) {
      return { ok: false, error: 'Enter a receipt reference or dispute note before saving.' };
    }
    campusService.mutate((draft) => {
      if (!draft.noDuesByStudent[targetId]) {
        draft.noDuesByStudent[targetId] = DEFAULT_UNITS.map((u) => ({ ...u }));
      }
      const item = draft.noDuesByStudent[targetId].find((u) => u.unit === unitKey);
      if (item) item.disputeNote = note;
    });
    setDisputeNote((p) => ({ ...p, [unitKey]: '' }));
    return { ok: true, message: 'Dispute Note Saved' };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Centralized No-Dues & Hall Ticket Clearance"
        subtitle={`Role-scoped 5-unit clearance tracker for ${targetAccount?.fullName ?? 'Student'}`}
        badge="Feature 20"
        actions={
          canPickStudent && (
            <Select
              value={targetId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-64"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.studentProfile?.rollNo})
                </option>
              ))}
            </Select>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {units.map((u) => (
          <Card key={u.unit} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#0A192F]" />
                <h3 className="text-sm font-extrabold text-[#090D16]">{u.label}</h3>
              </div>
              <Badge tone={u.status === 'approved' ? 'safe' : 'pending'}>
                {u.status === 'approved' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                {u.status.toUpperCase()}
              </Badge>
            </div>

            {u.holdReason && (
              <p className="text-xs font-semibold text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                Hold Reason: {u.holdReason}
              </p>
            )}
            {u.reviewedByName && (
              <p className="text-[11px] text-[#475569]">
                Verified by {u.reviewedByName} on {u.reviewedAt}
              </p>
            )}
            {u.disputeNote && (
              <p className="text-[11px] text-[#172A46] font-semibold">
                Student Note: {u.disputeNote}
              </p>
            )}

            {isStudent && u.status !== 'approved' && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <Input
                  value={disputeNote[u.unit] ?? ''}
                  onChange={(e) => setDisputeNote((p) => ({ ...p, [u.unit]: e.target.value }))}
                  placeholder="Add receipt ref or dispute note..."
                />
                <SaveActionBar
                  guardKey={`nodues-dispute-${u.unit}`}
                  label="Save & Submit"
                  isDirty={Boolean(disputeNote[u.unit]?.trim())}
                  disabled={!disputeNote[u.unit]?.trim()}
                  isPreviewMode={isPreviewMode}
                  onSave={() => handleSubmitDispute(u.unit)}
                />
              </div>
            )}

            {canActOnUnit(u.unit) && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={unitChoice[u.unit] === 'approved' ? 'primary' : 'outline'}
                    onClick={() => setUnitChoice((p) => ({ ...p, [u.unit]: 'approved' }))}
                  >
                    Mark Approved
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={unitChoice[u.unit] === 'hold' ? 'danger' : 'outline'}
                    onClick={() => setUnitChoice((p) => ({ ...p, [u.unit]: 'hold' }))}
                  >
                    Mark Hold
                  </Button>
                </div>
                <Input
                  value={holdReasonDraft[u.unit] ?? ''}
                  onChange={(e) => setHoldReasonDraft((p) => ({ ...p, [u.unit]: e.target.value }))}
                  placeholder="Hold reason (required when placing on hold)"
                />
                <SaveActionBar
                  guardKey={`nodues-${targetId}-${u.unit}`}
                  label="Save Clearance"
                  isDirty={Boolean(unitChoice[u.unit])}
                  disabled={!unitChoice[u.unit]}
                  externalSavedAt={u.reviewedAt ? `${u.reviewedAt}` : null}
                  isPreviewMode={isPreviewMode}
                  onSave={() => handleUpdateUnit(u.unit, unitChoice[u.unit] === 'approved')}
                />
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};
