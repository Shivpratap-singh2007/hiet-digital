import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useDraftAutosave } from '@/hooks/useDraftAutosave';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { StepWizard } from '@/components/ui/StepWizard';
import { AdvancedDisclosure } from '@/components/ui/AdvancedDisclosure';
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

interface ComplaintDraft {
  isAnonymous: boolean;
  category: string;
  priority: 'low' | 'medium' | 'urgent';
  description: string;
}

const EMPTY_DRAFT: ComplaintDraft = {
  isAnonymous: true,
  category: 'Infrastructure',
  priority: 'medium',
  description: '',
};

const WIZARD_STEPS = [
  { id: 'type', label: 'Type & Privacy' },
  { id: 'details', label: 'Description' },
  { id: 'review', label: 'Review' },
] as const;

export const ComplaintsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const {
    value: draft,
    setValue: setDraft,
    restoredAt,
    lastSavedAt,
    clearDraft,
    dismissRestoreBanner,
  } = useDraftAutosave<ComplaintDraft>('complaint_wizard', EMPTY_DRAFT);

  const [step, setStep] = useState(0);
  const [page, setPage] = useState(1);
  const [resolutionDraft, setResolutionDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const visibleComplaints = snapshot.complaints.filter(
    (cmp) => !isStudent || cmp.isAnonymous || cmp.submittedBy === user.id
  );
  const pagedComplaints = paginateArray(visibleComplaints, page, 5);

  const handleSubmitComplaint = () => {
    if (draft.description.trim().length < 10) {
      pushToast('Add More Detail', 'Please write at least 10 characters.', 'error');
      setStep(1);
      return;
    }
    campusService.submitComplaint({
      isAnonymous: draft.isAnonymous,
      submittedBy: user.id,
      submittedByName: user.fullName,
      category: draft.category,
      priority: draft.priority,
      description: draft.description,
    });
    pushToast(
      'Grievance Logged',
      draft.isAnonymous
        ? 'Submitted with ZERO identity stored (submitted_by = NULL).'
        : 'Submitted under your institutional profile.',
      'success'
    );
    clearDraft();
    setStep(0);
  };

  const handleUpdateStatus = (id: string, status: 'in_progress' | 'resolved') => {
    campusService.mutate((d) => {
      const target = d.complaints.find((c) => c.id === id);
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

  const canProceed = step === 1 ? draft.description.trim().length >= 10 : true;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Complaint Box & Grievance Redressal"
        subtitle="3-step guided grievance form with autosaved drafts (anonymous stores submitted_by = NULL)"
        badge="Feature 33"
      />

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-[#0A192F]" /> Submit New Grievance
          </h2>
          <div className="flex items-center gap-2">
            {lastSavedAt && <span className="font-mono text-[10px] text-[#475569]">Saved</span>}
            <Badge tone={draft.isAnonymous ? 'safe' : 'navy'}>
              <Lock className="w-3 h-3" /> {draft.isAnonymous ? 'Anonymous Vault' : 'Identified'}
            </Badge>
          </div>
        </div>

        {restoredAt && draft.description && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#D97706]">Draft restored from your previous session.</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={dismissRestoreBanner} className="font-bold text-[#0A192F] hover:underline cursor-pointer">
                Keep
              </button>
              <button type="button" onClick={() => { clearDraft(); setStep(0); }} className="font-bold text-[#DC2626] hover:underline cursor-pointer">
                Discard
              </button>
            </div>
          </div>
        )}

        <StepWizard
          steps={WIZARD_STEPS}
          currentStep={step}
          onStepChange={setStep}
          canProceed={canProceed}
          onSubmit={handleSubmitComplaint}
          submitLabel="Submit Grievance Ticket"
        >
          {step === 0 && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#090D16] mb-1">Category</label>
                <Select
                  value={draft.category}
                  onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                >
                  <option value="Infrastructure">Infrastructure & Hygiene</option>
                  <option value="Academic">Academic / Timetable</option>
                  <option value="Hostel & Mess">Hostel & Mess Quality</option>
                  <option value="Anti-Ragging">Anti-Ragging / Harassment Cell</option>
                </Select>
              </div>
              <label className="flex items-center gap-2 px-3 py-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isAnonymous}
                  onChange={(e) => setDraft((p) => ({ ...p, isAnonymous: e.target.checked }))}
                />
                Hide My Identity (Anonymous — stores submitted_by = NULL)
              </label>
              <AdvancedDisclosure
                label="Priority & routing options"
                summary={`Priority: ${draft.priority.toUpperCase()}`}
              >
                <Select
                  value={draft.priority}
                  onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value as ComplaintDraft['priority'] }))}
                >
                  <option value="low">Priority: Low</option>
                  <option value="medium">Priority: Medium</option>
                  <option value="urgent">Priority: Urgent</option>
                </Select>
              </AdvancedDisclosure>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-[#090D16]">
                Describe your concern factually (minimum 10 characters)
              </label>
              <Textarea
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                placeholder="Write clearly so the Grievance Officer can resolve it quickly (autosaves automatically)..."
              />
              <p className="font-mono text-[10px] text-[#475569]">
                {draft.description.trim().length} / 2000 characters
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <Badge tone="navy">{draft.category}</Badge>
                <Badge tone={draft.priority === 'urgent' ? 'critical' : draft.priority === 'medium' ? 'pending' : 'neutral'}>
                  {draft.priority.toUpperCase()}
                </Badge>
                <Badge tone={draft.isAnonymous ? 'safe' : 'neutral'}>
                  {draft.isAnonymous ? 'Anonymous (NULL)' : user.fullName}
                </Badge>
              </div>
              <p className="text-[#090D16] leading-relaxed whitespace-pre-wrap">{draft.description}</p>
            </div>
          )}
        </StepWizard>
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
