import React, { useState } from 'react';
import { HelpCircle, MessageSquare, Paperclip } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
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

export const DoubtsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();
  const isPreviewMode = Boolean(user?.isDemo);

  const [subjectCode, setSubjectCode] = useState('BTCS104');
  const [question, setQuestion] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'faq' | 'unresolved'>('all');
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const visibleDoubts = snapshot.doubts
    .filter((d) => !isStudent || d.studentUserId === user.id || d.isPublishedFaq)
    .filter((d) => {
      if (filterMode === 'faq') return d.isPublishedFaq;
      if (filterMode === 'unresolved') return !d.isResolved;
      return true;
    });

  const handleSubmitDoubt = (): SaveResult => {
    if (!question.trim()) {
      return { ok: false, error: 'Please write your question before sending.' };
    }
    const trackingId = `DBT-${Date.now().toString().slice(-5)}`;
    campusService.mutate((draft) => {
      draft.doubts.unshift({
        id: trackingId,
        subjectCode,
        studentUserId: user.id,
        studentName: user.fullName,
        question: question.trim(),
        attachmentName: attachmentName || undefined,
        isPublishedFaq: false,
        isResolved: false,
        createdAt: new Date().toISOString(),
        replies: [],
      });
    });
    setQuestion('');
    setAttachmentName('');
    return { ok: true, message: `Saved • Ref ${trackingId}` };
  };

  const handleReply = (doubtId: string): SaveResult => {
    const msg = replyDraft[doubtId]?.trim();
    if (!msg) return { ok: false, error: 'Please enter a reply message.' };
    campusService.mutate((draft) => {
      const target = draft.doubts.find((d) => d.id === doubtId);
      if (target) {
        target.replies.push({
          id: `rep-${Date.now()}`,
          authorName: user.fullName,
          message: msg,
          createdAt: new Date().toISOString(),
        });
        if (!isStudent) target.isResolved = true;
      }
    });
    setReplyDraft((p) => ({ ...p, [doubtId]: '' }));
    return { ok: true, message: 'Reply Saved' };
  };

  const toggleFaq = (doubtId: string) => {
    campusService.mutate((draft) => {
      const target = draft.doubts.find((d) => d.id === doubtId);
      if (target) target.isPublishedFaq = !target.isPublishedFaq;
    });
    pushToast('Class FAQ Updated', 'Visibility updated for entire class.', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Doubt Box & Class FAQ"
        subtitle="Private subject questions to course faculty with optional attachment & Publish to Class FAQ"
        badge="Feature 12"
        actions={
          <div className="flex gap-1.5">
            {(['all', 'faq', 'unresolved'] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={filterMode === m ? 'primary' : 'outline'}
                onClick={() => setFilterMode(m)}
              >
                {m === 'all' ? 'All' : m === 'faq' ? 'Class FAQs' : 'Unresolved'}
              </Button>
            ))}
          </div>
        }
      />

      {isStudent && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#0A192F]" /> Ask a Subject Question
          </h2>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 items-center">
              <Select value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} className="sm:w-64">
                {snapshot.subjects.map((s) => (
                  <option key={s.id} value={s.code}>{s.code} — {s.name}</option>
                ))}
              </Select>
              <label className="inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
                <Paperclip className="w-3.5 h-3.5" />
                <span className="truncate max-w-[180px]">{attachmentName || 'Attach Photo/PDF'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAttachmentName(f.name);
                  }}
                />
              </label>
            </div>
            <Textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Explain your conceptual doubt or numerical step..."
              required
            />
            <SaveActionBar
              guardKey="doubt-submit"
              label="Save & Submit"
              isDirty={Boolean(question.trim() || attachmentName)}
              disabled={!question.trim()}
              isPreviewMode={isPreviewMode}
              onSave={handleSubmitDoubt}
            />
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {visibleDoubts.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[#475569]">No doubt threads match this filter.</Card>
        ) : (
          visibleDoubts.map((d) => {
            const canReply = !isStudent || d.studentUserId === user.id;
            return (
              <Card key={d.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Badge tone="navy" className="font-mono">{d.subjectCode}</Badge>
                    <span className="text-xs font-bold text-[#090D16]">Asked by {d.studentName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {d.isPublishedFaq && <Badge tone="safe">Class FAQ</Badge>}
                    <Badge tone={d.isResolved ? 'safe' : 'pending'}>
                      {d.isResolved ? 'Resolved' : 'Awaiting Reply'}
                    </Badge>
                  </div>
                </div>

                <p className="text-xs font-semibold text-[#090D16] leading-relaxed">{d.question}</p>
                {d.attachmentName && (
                  <p className="font-mono text-[11px] text-[#172A46] flex items-center gap-1">
                    <Paperclip className="w-3 h-3" /> Attachment: {d.attachmentName}
                  </p>
                )}

                {d.replies.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {d.replies.map((r) => (
                      <div key={r.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs">
                        <p className="font-extrabold text-[#172A46] flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" /> {r.authorName}
                        </p>
                        <p className="text-[#090D16] mt-1">{r.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {(canReply || !isStudent) && (
                  <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                    {canReply && (
                      <>
                        <Input
                          value={replyDraft[d.id] ?? ''}
                          onChange={(e) => setReplyDraft((p) => ({ ...p, [d.id]: e.target.value }))}
                          placeholder={isStudent ? 'Add follow-up note...' : 'Write faculty reply...'}
                        />
                        <SaveActionBar
                          guardKey={`doubt-reply-${d.id}`}
                          label="Save Reply"
                          isDirty={Boolean(replyDraft[d.id]?.trim())}
                          disabled={!replyDraft[d.id]?.trim()}
                          isPreviewMode={isPreviewMode}
                          onSave={() => handleReply(d.id)}
                        />
                      </>
                    )}
                    {!isStudent && (
                      <Button type="button" size="sm" variant="outline" onClick={() => toggleFaq(d.id)}>
                        {d.isPublishedFaq ? 'Unpublish FAQ' : 'Publish to Class FAQ'}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
