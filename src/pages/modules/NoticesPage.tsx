import React, { useEffect, useState } from 'react';
import { Bell, CheckSquare, Megaphone, Search, Square, Trash2, Zap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useDebounce } from '@/hooks/useDebounce';
import { useDraftAutosave } from '@/hooks/useDraftAutosave';
import { paginateArray } from '@/lib/pagination';
import { campusService } from '@/services/campusService';
import { supabaseRepository } from '@/services/supabaseRepository';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { FilterChips } from '@/components/ui/FilterChips';
import { AdvancedDisclosure } from '@/components/ui/AdvancedDisclosure';
import { Tooltip } from '@/components/ui/Tooltip';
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

interface NoticeDraft {
  title: string;
  body: string;
  audienceScope: 'all' | 'department' | 'class' | 'hostel';
  expiresAt: string;
  isEmergency: boolean;
}

const EMPTY_NOTICE_DRAFT: NoticeDraft = {
  title: '',
  body: '',
  audienceScope: 'all',
  expiresAt: '2027-01-31',
  isEmergency: false,
};

export const NoticesPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const {
    value: draft,
    setValue: setDraft,
    restoredAt,
    lastSavedAt,
    clearDraft,
    dismissRestoreBanner,
  } = useDraftAutosave<NoticeDraft>('notice_composer', EMPTY_NOTICE_DRAFT);

  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [debouncedSearch, scopeFilter]);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const canPublish =
    !isStudent && ['md', 'principal', 'hod', 'class_incharge', 'admin', 'warden'].includes(activeRole);

  const scopedBase = snapshot.notices.filter((n) => {
    if (n.audienceScope === 'personal' && isStudent) {
      return n.targetLabel === user.studentProfile?.rollNo;
    }
    return true;
  });

  const visibleNotices = scopedBase
    .filter((n) => scopeFilter === 'ALL' || n.audienceScope === scopeFilter)
    .filter((n) => {
      const q = debouncedSearch.trim().toLowerCase();
      return !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    });
  const pagedNotices = paginateArray(visibleNotices, page, 5);

  const handlePublish = async (): Promise<SaveResult> => {
    if (!draft.title.trim() || !draft.body.trim()) {
      return { ok: false, error: 'Please enter both a circular heading and message before saving.' };
    }
    const cleanTitle = draft.title.trim();
    const cleanBody = draft.body.trim();
    const isLive = !user.isDemo && campusService.isLiveSessionActive();
    if (isLive) {
      try {
        await supabaseRepository.publishNoticeLive({
          title: cleanTitle,
          body: cleanBody,
          audienceScope: draft.audienceScope,
          isEmergency: draft.isEmergency,
          expiresAt: draft.expiresAt,
          publishedByUserId: user.id,
        });
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Database rejected this notice. Please verify permissions and retry.',
        };
      }
    }
    campusService.publishNotice({
      title: cleanTitle,
      body: cleanBody,
      audienceScope: draft.audienceScope,
      targetLabel: draft.audienceScope === 'all' ? 'All Campus' : draft.audienceScope.toUpperCase(),
      isEmergency: draft.isEmergency,
      expiresAt: draft.expiresAt,
      publishedByName: user.fullName,
      skipLiveSync: isLive,
    });
    clearDraft();
    return { ok: true, message: `Published "${cleanTitle}"` };
  };

  const isExecutive = activeRole === 'md' || activeRole === 'principal';
  const isNoticeDirty = Boolean(draft.title.trim() || draft.body.trim());

  const handleDelete = (id: string) => {
    const idx = snapshot.notices.findIndex((n) => n.id === id);
    const removed = idx >= 0 ? snapshot.notices[idx] : null;
    campusService.mutate((d) => {
      d.notices = d.notices.filter((n) => n.id !== id);
    });
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    pushToast(
      'Notice Archived',
      'Circular removed from active board.',
      'info',
      removed
        ? {
            label: 'Undo',
            onClick: () => {
              campusService.mutate((d) => {
                if (!d.notices.some((n) => n.id === removed.id)) {
                  d.notices.splice(Math.min(idx, d.notices.length), 0, removed);
                }
              });
              pushToast('Restored', `"${removed.title}" put back.`, 'success');
            },
          }
        : undefined
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pageIds = pagedNotices.items.map((n) => n.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllPage = () => {
    setSelectedIds((prev) =>
      allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))
    );
  };

  const handleBulkArchive = () => {
    if (selectedIds.length === 0) return;
    const removedRows = snapshot.notices.filter((n) => selectedIds.includes(n.id));
    campusService.mutate((d) => {
      d.notices = d.notices.filter((n) => !selectedIds.includes(n.id));
    });
    const count = removedRows.length;
    setSelectedIds([]);
    pushToast(
      `${count} Notices Archived`,
      'Bulk archive completed.',
      'info',
      {
        label: 'Undo',
        onClick: () => {
          campusService.mutate((d) => {
            for (const row of removedRows) {
              if (!d.notices.some((n) => n.id === row.id)) d.notices.unshift(row);
            }
          });
          pushToast('Restored', `${count} notices restored.`, 'success');
        },
      }
    );
  };

  const handleBulkEmergency = () => {
    if (selectedIds.length === 0) return;
    campusService.mutate((d) => {
      for (const n of d.notices) {
        if (selectedIds.includes(n.id)) n.isEmergency = true;
      }
    });
    pushToast('Bulk Updated', `Marked ${selectedIds.length} notices as urgent.`, 'success');
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Official Institutional Notice Board & Broadcasts"
        subtitle="Verified Principal, MD, HOD, Class In-Charge circulars & scoped personal alerts"
        badge="Feature 40"
      />

      <Card className="p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search circulars by keyword..."
            className="pl-9"
          />
        </div>
        <FilterChips
          ariaLabel="Notice audience filters"
          value={scopeFilter}
          onChange={setScopeFilter}
          options={[
            { value: 'ALL', label: 'All', count: scopedBase.length },
            { value: 'all', label: 'Campus-Wide', count: scopedBase.filter((n) => n.audienceScope === 'all').length },
            { value: 'department', label: 'Departmental', count: scopedBase.filter((n) => n.audienceScope === 'department').length },
            { value: 'hostel', label: 'Hostel', count: scopedBase.filter((n) => n.audienceScope === 'hostel').length },
            { value: 'personal', label: 'Personal', count: scopedBase.filter((n) => n.audienceScope === 'personal').length },
          ]}
        />
      </Card>

      {canPublish && (
        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <Megaphone className="w-4 h-4 text-[#0A192F]" /> Publish Official Circular
            </h2>
            {lastSavedAt && (
              <span className="font-mono text-[10px] text-[#475569]">Draft autosaved</span>
            )}
          </div>

          {restoredAt && (draft.title || draft.body) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#D97706]">Unsaved notice draft restored.</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={dismissRestoreBanner} className="font-bold text-[#0A192F] hover:underline cursor-pointer">
                  Keep
                </button>
                <button type="button" onClick={clearDraft} className="font-bold text-[#DC2626] hover:underline cursor-pointer">
                  Discard
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <Input
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder="Circular Heading"
              required
            />
            <Textarea
              value={draft.body}
              onChange={(e) => setDraft((p) => ({ ...p, body: e.target.value }))}
              placeholder="Write circular message (autosaves automatically)..."
              required
            />
            <AdvancedDisclosure
              label="Advanced publishing options"
              summary={`${draft.audienceScope.toUpperCase()} • Exp ${draft.expiresAt}`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <Select
                  value={draft.audienceScope}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      audienceScope: e.target.value as NoticeDraft['audienceScope'],
                    }))
                  }
                >
                  <option value="all">All HIET Campus</option>
                  <option value="department">CSE Department</option>
                  <option value="class">CSE Sem 1 Sec A</option>
                  <option value="hostel">Hostel Residents</option>
                </Select>
                <Input
                  type="date"
                  value={draft.expiresAt}
                  onChange={(e) => setDraft((p) => ({ ...p, expiresAt: e.target.value }))}
                />
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#090D16] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isEmergency}
                    onChange={(e) => setDraft((p) => ({ ...p, isEmergency: e.target.checked }))}
                  />
                  Mark Urgent Emergency
                </label>
              </div>
            </AdvancedDisclosure>

            <SaveActionBar
              guardKey="notice-composer"
              label={isExecutive ? 'Save & Broadcast' : 'Save & Publish Notice'}
              isDirty={isNoticeDirty}
              disabled={!draft.title.trim() || !draft.body.trim()}
              isPreviewMode={Boolean(user.isDemo)}
              onSave={handlePublish}
            />
          </div>
        </Card>
      )}

      {canPublish && pagedNotices.items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
          <button
            type="button"
            onClick={toggleSelectAllPage}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#090D16] cursor-pointer"
          >
            {allPageSelected ? <CheckSquare className="w-4 h-4 text-[#0A192F]" /> : <Square className="w-4 h-4 text-slate-400" />}
            <span>{allPageSelected ? 'Deselect page' : `Select page (${pageIds.length})`}</span>
          </button>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="navy">{selectedIds.length} Selected</Badge>
              <Button type="button" size="sm" variant="outline" onClick={handleBulkEmergency}>
                <Zap className="w-3.5 h-3.5" /> Mark Urgent
              </Button>
              <Button type="button" size="sm" variant="danger" onClick={handleBulkArchive}>
                <Trash2 className="w-3.5 h-3.5" /> Archive Selected
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        {pagedNotices.items.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[#475569]">No notices match your current filter.</Card>
        ) : (
          pagedNotices.items.map((n) => {
            const isSelected = selectedIds.includes(n.id);
            return (
              <Card key={n.id} className={isSelected ? 'p-4 space-y-2 border-[#0A192F] ring-1 ring-[#0A192F]/15' : 'p-4 space-y-2'}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {canPublish && (
                      <button
                        type="button"
                        onClick={() => toggleSelect(n.id)}
                        className="text-[#0A192F] cursor-pointer"
                        aria-label={`Select ${n.title}`}
                      >
                        {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                      </button>
                    )}
                    <Bell className="w-4 h-4 text-[#0A192F]" />
                    <Badge tone={n.isEmergency ? 'critical' : n.audienceScope === 'personal' ? 'pending' : 'navy'}>
                      {n.isEmergency ? 'EMERGENCY' : n.targetLabel}
                    </Badge>
                    {n.expiresAt && (
                      <span className="font-mono text-[10px] text-[#475569]">Exp: {n.expiresAt}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#475569]">{n.publishedByName}</span>
                    {canPublish && (
                      <Tooltip label="Archive notice">
                        <button
                          type="button"
                          onClick={() => handleDelete(n.id)}
                          className="text-slate-400 hover:text-[#DC2626] p-1 cursor-pointer"
                          aria-label="Archive notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    )}
                  </div>
                </div>
                <h3 className="text-sm font-extrabold text-[#090D16]">{n.title}</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{n.body}</p>
              </Card>
            );
          })
        )}
        <PaginationBar
          page={pagedNotices.page}
          totalPages={pagedNotices.totalPages}
          totalItems={pagedNotices.totalItems}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};
