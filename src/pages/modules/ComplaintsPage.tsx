import React, { useState } from 'react';
import { AlertCircle, Lock, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import { PaginationBar } from '@/components/ui/PaginationBar';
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

export const ComplaintsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [isAnonymous, setIsAnonymous] = useState(true);
  const [category, setCategory] = useState('Infrastructure');
  const [priority, setPriority] = useState<'low' | 'medium' | 'urgent'>('medium');
  const [description, setDescription] = useState('');
  const [page, setPage] = useState(1);
  const [resolutionDraft, setResolutionDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  // Privacy: Students only see their own complaints + anonymous status entries (never other students' named records)
  const visibleComplaints = snapshot.complaints.filter(
    (cmp) => !isStudent || cmp.isAnonymous || cmp.submittedBy === user.id
  );
  const pagedComplaints = paginateArray(visibleComplaints, page, 5);

  const handleSubmitComplaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    campusService.submitComplaint({
      isAnonymous,
      submittedBy: user.id,
      submittedByName: user.fullName,
      category,
      priority,
      description,
    });
    pushToast(
      'Grievance Logged',
      isAnonymous
        ? 'Submitted with ZERO identity stored (submitted_by = NULL).'
        : 'Submitted under your institutional profile.',
      'success'
    );
    setDescription('');
  };

  const handleUpdateStatus = (id: string, status: 'in_progress' | 'resolved') => {
    campusService.mutate((draft) => {
      const target = draft.complaints.find((c) => c.id === id);
      if (target) {
        target.status = status;
        target.resolutionNotes =
          resolutionDraft[id]?.trim() ||
          (status === 'in_progress'
            ? 'Assigned to Grievance Officer for review.'
            : 'Resolved by Grievance Redressal Officer.');
      }
    });
    pushToast('Grievance Updated', `Ticket marked ${status.replace('_', ' ').toUpperCase()}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Complaint Box & Grievance Redressal"
        subtitle="Submit identified or strictly anonymous grievances (anonymous stores submitted_by = NULL)"
        badge="Feature 33"
      />

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-[#0A192F]" /> Submit New Grievance
          </h2>
          <Badge tone={isAnonymous ? 'safe' : 'navy'}>
            <Lock className="w-3 h-3" /> {isAnonymous ? 'Anonymous Vault (NULL Identity)' : 'Identified Submission'}
          </Badge>
        </div>

        <form onSubmit={handleSubmitComplaint} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Infrastructure">Infrastructure & Hygiene</option>
              <option value="Academic">Academic / Timetable</option>
              <option value="Hostel & Mess">Hostel & Mess Quality</option>
              <option value="Anti-Ragging">Anti-Ragging / Harassment Cell</option>
            </Select>
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'urgent')}
            >
              <option value="low">Priority: Low</option>
              <option value="medium">Priority: Medium</option>
              <option value="urgent">Priority: Urgent</option>
            </Select>
            <label className="flex items-center gap-2 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
              />
              Hide My Identity (Anonymous)
            </label>
          </div>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your concern factually..."
            required
          />
          <Button type="submit" variant="dark">
            Submit Grievance Ticket
          </Button>
        </form>
      </Card>

      <div className="space-y-3">
        {pagedComplaints.items.map((cmp) => (
          <Card key={cmp.id} className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone="navy" className="font-mono">{cmp.trackingCode}</Badge>
                <Badge tone={cmp.priority === 'urgent' ? 'critical' : cmp.priority === 'medium' ? 'pending' : 'neutral'}>
                  {cmp.priority.toUpperCase()}
                </Badge>
                <Badge tone="neutral">{cmp.category}</Badge>
              </div>
              <Badge tone={cmp.status === 'resolved' ? 'safe' : cmp.status === 'in_progress' ? 'navy' : 'pending'}>
                {cmp.status.replace('_', ' ').toUpperCase()}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-[#090D16]">{cmp.description}</p>
            <p className="font-mono text-[10px] text-[#475569]">
              Reporter: {cmp.isAnonymous || !cmp.submittedByName ? 'Anonymous (submitted_by: NULL)' : cmp.submittedByName}
            </p>
            {cmp.resolutionNotes && (
              <p className="text-xs text-[#059669] font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Officer Note: {cmp.resolutionNotes}
              </p>
            )}
            {!isStudent && cmp.status !== 'resolved' && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
                <Input
                  value={resolutionDraft[cmp.id] ?? ''}
                  onChange={(e) => setResolutionDraft((p) => ({ ...p, [cmp.id]: e.target.value }))}
                  placeholder="Action taken / officer remarks..."
                  className="flex-1 min-w-[200px]"
                />
                {cmp.status === 'open' && (
                  <Button type="button" size="sm" variant="outline" onClick={() => handleUpdateStatus(cmp.id, 'in_progress')}>
                    Start Review
                  </Button>
                )}
                <Button type="button" size="sm" variant="primary" onClick={() => handleUpdateStatus(cmp.id, 'resolved')}>
                  Mark Resolved
                </Button>
              </div>
            )}
          </Card>
        ))}
        <PaginationBar
          page={pagedComplaints.page}
          totalPages={pagedComplaints.totalPages}
          totalItems={pagedComplaints.totalItems}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};
