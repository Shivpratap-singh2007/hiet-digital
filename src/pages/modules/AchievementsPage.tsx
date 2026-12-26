import React, { useState } from 'react';
import { Trophy, CheckCircle2, Paperclip, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstDateString } from '@/lib/istDate';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export const AchievementsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Hackathon');
  const [certName, setCertName] = useState('');
  const [filterCat, setFilterCat] = useState('ALL');
  const [remarksDraft, setRemarksDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const filtered = snapshot.achievements.filter(
    (a) => filterCat === 'ALL' || a.category === filterCat
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    campusService.mutate((draft) => {
      draft.achievements.unshift({
        id: `ach-${Date.now()}`,
        studentUserId: user.id,
        studentName: user.fullName,
        title,
        category,
        certificateName: certName || 'certificate-scan.pdf',
        status: 'pending',
        createdAt: getIstDateString(),
      });
    });
    pushToast('Achievement Submitted', 'Queued for SWO / Dean verification.', 'success');
    setTitle('');
    setCertName('');
  };

  const handleReview = (id: string, status: 'approved' | 'rejected') => {
    campusService.mutate((draft) => {
      const target = draft.achievements.find((a) => a.id === id);
      if (target) {
        target.status = status;
        target.reviewRemarks =
          remarksDraft[id]?.trim() ||
          (status === 'approved' ? `Verified by ${user.fullName}` : `Returned by ${user.fullName}`);
      }
    });
    pushToast(
      status === 'approved' ? 'Achievement Verified' : 'Achievement Returned',
      'Laurels Vault updated cleanly.',
      status === 'approved' ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified Student Achievements & Laurels Vault"
        subtitle="Dean / SWO verified academic, hackathon, NCC, and sports honors portfolio"
        badge="Feature 36"
        actions={
          <Select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="w-44">
            <option value="ALL">All Categories</option>
            <option value="Hackathon">Hackathon</option>
            <option value="Research">Research Paper</option>
            <option value="Sports">Sports</option>
            <option value="NCC/NSS">NCC / NSS</option>
          </Select>
        }
      />

      {isStudent && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#0A192F]" /> Submit Certificate for Verification
          </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Honor / Competition Title" required />
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Hackathon">Hackathon</option>
              <option value="Research">Research Paper</option>
              <option value="Sports">Sports</option>
              <option value="NCC/NSS">NCC / NSS</option>
            </Select>
            <label className="inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
              <Paperclip className="w-3.5 h-3.5" />
              <span className="truncate">{certName || 'Attach Certificate'}</span>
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
            <Button type="submit" variant="primary">Submit Honor</Button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((ach) => (
          <Card key={ach.id} className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="navy">{ach.category}</Badge>
              <Badge tone={ach.status === 'approved' ? 'safe' : ach.status === 'rejected' ? 'critical' : 'pending'}>
                {ach.status === 'approved' ? 'Verified Honor' : ach.status === 'rejected' ? 'Returned' : 'Pending Verification'}
              </Badge>
            </div>
            <h3 className="text-sm font-extrabold text-[#090D16]">{ach.title}</h3>
            <p className="text-xs text-[#475569]">
              {ach.studentName} • {ach.createdAt} • {ach.certificateName}
            </p>
            {ach.reviewRemarks && (
              <p className="text-[11px] text-[#172A46] font-semibold">Remarks: {ach.reviewRemarks}</p>
            )}
            {!isStudent && ach.status === 'pending' && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
                <Input
                  value={remarksDraft[ach.id] ?? ''}
                  onChange={(e) => setRemarksDraft((p) => ({ ...p, [ach.id]: e.target.value }))}
                  placeholder="Verification remarks..."
                  className="flex-1 min-w-[160px]"
                />
                <Button type="button" size="sm" variant="primary" onClick={() => handleReview(ach.id, 'approved')}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                </Button>
                <Button type="button" size="sm" variant="danger" onClick={() => handleReview(ach.id, 'rejected')}>
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};
