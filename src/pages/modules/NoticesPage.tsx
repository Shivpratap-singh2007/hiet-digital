import React, { useEffect, useState } from 'react';
import { Bell, Megaphone, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useDebounce } from '@/hooks/useDebounce';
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

export const NoticesPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole, isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, scopeFilter]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audienceScope, setAudienceScope] = useState<'all' | 'department' | 'class' | 'hostel'>('all');
  const [expiresAt, setExpiresAt] = useState('2027-01-31');
  const [isEmergency, setIsEmergency] = useState(false);

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const canPublish =
    !isStudent && ['md', 'principal', 'hod', 'class_incharge', 'admin', 'warden'].includes(activeRole);

  // Privacy: Personal alerts only appear to the intended student (targetLabel === rollNo)
  const visibleNotices = snapshot.notices
    .filter((n) => {
      if (n.audienceScope === 'personal' && isStudent) {
        return n.targetLabel === user.studentProfile?.rollNo;
      }
      return true;
    })
    .filter((n) => scopeFilter === 'ALL' || n.audienceScope === scopeFilter)
    .filter((n) => {
      const q = debouncedSearch.trim().toLowerCase();
      return !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    });
  const pagedNotices = paginateArray(visibleNotices, page, 5);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    campusService.publishNotice({
      title,
      body,
      audienceScope,
      targetLabel: audienceScope === 'all' ? 'All Campus' : audienceScope.toUpperCase(),
      isEmergency,
      expiresAt,
      publishedByName: user.fullName,
    });
    pushToast('Notice Published', title, 'success');
    setTitle('');
    setBody('');
    setIsEmergency(false);
  };

  const handleDelete = (id: string) => {
    const idx = snapshot.notices.findIndex((n) => n.id === id);
    const removed = idx >= 0 ? snapshot.notices[idx] : null;
    campusService.mutate((draft) => {
      draft.notices = draft.notices.filter((n) => n.id !== id);
    });
    pushToast(
      'Notice Archived',
      'Circular removed from active board.',
      'info',
      removed
        ? {
            label: 'Undo',
            onClick: () => {
              campusService.mutate((draft) => {
                if (!draft.notices.some((n) => n.id === removed.id)) {
                  draft.notices.splice(Math.min(idx, draft.notices.length), 0, removed);
                }
              });
              pushToast('Restored', `"${removed.title}" put back.`, 'success');
            },
          }
        : undefined
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Official Institutional Notice Board & Broadcasts"
        subtitle="Verified Principal, MD, HOD, Class In-Charge circulars & scoped personal alerts"
        badge="Feature 40"
      />

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search circulars by keyword..."
            className="pl-9"
          />
        </div>
        <Select value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)} className="sm:w-44">
          <option value="ALL">All Notices</option>
          <option value="all">Campus-Wide</option>
          <option value="department">Departmental</option>
          <option value="hostel">Hostel</option>
          <option value="personal">Personal Alerts</option>
        </Select>
      </Card>

      {canPublish && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-[#0A192F]" /> Publish Official Circular
          </h2>
          <form onSubmit={handlePublish} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Circular Heading"
                className="sm:col-span-2"
                required
              />
              <Select
                value={audienceScope}
                onChange={(e) =>
                  setAudienceScope(e.target.value as 'all' | 'department' | 'class' | 'hostel')
                }
              >
                <option value="all">All HIET Campus</option>
                <option value="department">CSE Department</option>
                <option value="class">CSE Sem 1 Sec A</option>
                <option value="hostel">Hostel Residents</option>
              </Select>
              <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Circular body..."
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#090D16]">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                Mark Urgent Emergency Broadcast
              </label>
              <Button type="submit" variant="dark">
                Publish Circular
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="space-y-3">
        {pagedNotices.items.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[#475569]">No notices match your current filter.</Card>
        ) : (
          pagedNotices.items.map((n) => (
            <Card key={n.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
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
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="text-slate-400 hover:text-[#DC2626] p-1"
                      aria-label="Archive notice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <h3 className="text-sm font-extrabold text-[#090D16]">{n.title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{n.body}</p>
            </Card>
          ))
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
