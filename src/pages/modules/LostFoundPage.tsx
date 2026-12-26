import React, { useState } from 'react';
import { PackageSearch } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { formatIstDateTime } from '@/lib/istDate';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import {
  Badge,
  Card,
  Input,
  PageHeader,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const LostFoundPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isPreviewMode = Boolean(user?.isDemo);

  const [itemTitle, setItemTitle] = useState('');
  const [foundLocation, setFoundLocation] = useState('');
  const [hiddenHint, setHiddenHint] = useState('');
  const [proofDraft, setProofDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const handlePostItem = (): SaveResult => {
    if (!itemTitle.trim() || !foundLocation.trim()) {
      return { ok: false, error: 'Item name and location found are required.' };
    }
    const trackingId = `LF-${Date.now().toString().slice(-5)}`;
    campusService.mutate((draft) => {
      draft.lostFoundItems.unshift({
        id: trackingId,
        itemTitle: itemTitle.trim(),
        foundLocation: foundLocation.trim(),
        hiddenVerificationHint: hiddenHint.trim() || 'Owner must identify unique mark or contents.',
        status: 'unclaimed',
        createdAt: new Date().toISOString(),
      });
    });
    setItemTitle('');
    setFoundLocation('');
    setHiddenHint('');
    return { ok: true, message: `Saved • Ref ${trackingId}` };
  };

  const handleClaim = (id: string): SaveResult => {
    const proof = proofDraft[id]?.trim();
    if (!proof) {
      return { ok: false, error: 'Describe a unique mark or sticker to verify ownership.' };
    }
    campusService.mutate((draft) => {
      const item = draft.lostFoundItems.find((i) => i.id === id);
      if (item) {
        item.status = 'claim_pending';
        item.claimantName = user.fullName;
        item.claimProofNote = proof;
      }
    });
    setProofDraft((p) => ({ ...p, [id]: '' }));
    return { ok: true, message: 'Claim Saved' };
  };

  const handleHandover = (id: string): SaveResult => {
    campusService.mutate((draft) => {
      const item = draft.lostFoundItems.find((i) => i.id === id);
      if (item) {
        item.status = 'handed_over';
        item.handedOverByName = user.fullName;
        item.handedOverAt = formatIstDateTime(new Date());
      }
    });
    return { ok: true, message: 'Handover Saved' };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lost & Found Digital Claim Desk"
        subtitle="Hidden verification secrets protect rightful ownership until audited Security/Admin handover"
        badge="Feature 35"
      />

      {!isStudent && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <PackageSearch className="w-4 h-4 text-[#0A192F]" /> Log Found Item
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="Item Name" required />
              <Input value={foundLocation} onChange={(e) => setFoundLocation(e.target.value)} placeholder="Where Found" required />
              <Input value={hiddenHint} onChange={(e) => setHiddenHint(e.target.value)} placeholder="Staff-Only Verification Secret" />
            </div>
            <SaveActionBar
              guardKey="lostfound-post"
              label="Save & Submit"
              isDirty={Boolean(itemTitle.trim() || foundLocation.trim() || hiddenHint.trim())}
              disabled={!itemTitle.trim() || !foundLocation.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handlePostItem}
            />
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {snapshot.lostFoundItems.map((item) => (
          <Card key={item.id} className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Badge tone={item.status === 'handed_over' ? 'safe' : item.status === 'claim_pending' ? 'pending' : 'navy'}>
                {item.status.replace('_', ' ').toUpperCase()}
              </Badge>
              <span className="text-[11px] text-[#475569]">{item.foundLocation}</span>
            </div>
            <h3 className="text-sm font-extrabold text-[#090D16]">{item.itemTitle}</h3>
            {!isStudent && (
              <p className="text-[11px] font-semibold text-[#172A46] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 py-1.5">
                Staff-Only Secret: {item.hiddenVerificationHint}
              </p>
            )}
            {item.claimantName && (
              <p className="text-xs text-[#475569]">
                Claimant: <span className="font-bold text-[#090D16]">{item.claimantName}</span>
                {item.claimProofNote ? ` • Proof: "${item.claimProofNote}"` : ''}
              </p>
            )}
            {item.handedOverByName && (
              <p className="font-mono text-[10px] text-[#059669] font-bold">
                Handed over by {item.handedOverByName} on {item.handedOverAt}
              </p>
            )}
            {item.status === 'unclaimed' && (
              <div className="space-y-2 pt-1">
                <Input
                  value={proofDraft[item.id] ?? ''}
                  onChange={(e) => setProofDraft((p) => ({ ...p, [item.id]: e.target.value }))}
                  placeholder="Describe identifying mark/proof to claim..."
                />
                <SaveActionBar
                  guardKey={`lf-claim-${item.id}`}
                  label="Save & Submit"
                  isDirty={Boolean(proofDraft[item.id]?.trim())}
                  disabled={!proofDraft[item.id]?.trim()}
                  isPreviewMode={isPreviewMode}
                  onSave={() => handleClaim(item.id)}
                />
              </div>
            )}
            {!isStudent && item.status !== 'handed_over' && (
              <div className="pt-1">
                <SaveActionBar
                  guardKey={`lf-handover-${item.id}`}
                  label="Save Handover"
                  isPreviewMode={isPreviewMode}
                  onSave={() => handleHandover(item.id)}
                />
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};
