import React, { useState } from 'react';
import { Paperclip, Wrench } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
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

export const MaintenancePage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isPreviewMode = Boolean(user?.isDemo);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'open' | 'assigned' | 'resolved'>('ALL');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'urgent'>('medium');
  const [photoName, setPhotoName] = useState('');
  const [description, setDescription] = useState('');
  const [techNotesDraft, setTechNotesDraft] = useState<Record<string, string>>({});

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const filteredTickets = snapshot.maintenanceTickets.filter(
    (t) => statusFilter === 'ALL' || t.status === statusFilter
  );

  const handleSubmit = (): SaveResult => {
    if (!location.trim() || !description.trim()) {
      return { ok: false, error: 'Please specify both the location and issue description.' };
    }
    const ticketCode = `MNT-${Date.now().toString().slice(-5)}`;
    campusService.mutate((draft) => {
      draft.maintenanceTickets.unshift({
        id: ticketCode,
        location: location.trim(),
        description: description.trim(),
        priority,
        status: 'open',
        photoName: photoName || undefined,
        reportedByName: user.fullName,
        createdAt: new Date().toISOString(),
      });
    });
    setLocation('');
    setDescription('');
    setPhotoName('');
    return { ok: true, message: `Saved • Ticket ${ticketCode}` };
  };

  const advanceStatus = (id: string): SaveResult => {
    let nextStatus = 'assigned';
    campusService.mutate((draft) => {
      const target = draft.maintenanceTickets.find((m) => m.id === id);
      if (!target) return;
      target.status = target.status === 'open' ? 'assigned' : 'resolved';
      nextStatus = target.status;
      target.technicianName = user.fullName;
      if (techNotesDraft[id]?.trim()) {
        target.technicianNotes = techNotesDraft[id].trim();
      }
    });
    setTechNotesDraft((p) => ({ ...p, [id]: '' }));
    return { ok: true, message: `Ticket ${nextStatus.toUpperCase()} & Saved` };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Facility Maintenance Tickets"
        subtitle="Report electrical, lab workstation, plumbing, or classroom furniture repairs"
        badge="Feature 34"
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'open', 'assigned', 'resolved'] as const).map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? 'primary' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st.toUpperCase()}
              </Button>
            ))}
          </div>
        }
      />

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
          <Wrench className="w-4 h-4 text-[#0A192F]" /> Report Facility Issue
        </h2>
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Room / Block / Hostel Location"
              required
            />
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'urgent')}
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="urgent">Urgent Repair</option>
            </Select>
            <label className="inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#090D16] cursor-pointer hover:border-[#0A192F]">
              <Paperclip className="w-3.5 h-3.5" />
              <span className="truncate">{photoName || 'Attach Photo (Optional)'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPhotoName(f.name);
                }}
              />
            </label>
          </div>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe fault or equipment serial number..."
            required
          />
          <SaveActionBar
            guardKey="maintenance-ticket"
            label="Save & Submit"
            isDirty={Boolean(location.trim() || description.trim() || photoName)}
            disabled={!location.trim() || !description.trim()}
            isPreviewMode={isPreviewMode}
            onSave={handleSubmit}
          />
        </div>
      </Card>

      <div className="space-y-3">
        {filteredTickets.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[#475569]">No tickets match this filter.</Card>
        ) : (
          filteredTickets.map((t) => (
            <Card key={t.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={t.priority === 'urgent' ? 'critical' : 'pending'}>
                    {t.priority.toUpperCase()}
                  </Badge>
                  <Badge tone={t.status === 'resolved' ? 'safe' : 'navy'}>
                    {t.status.toUpperCase()}
                  </Badge>
                </div>
                <span className="text-[11px] text-[#475569]">Reported by {t.reportedByName}</span>
              </div>
              <p className="text-sm font-extrabold text-[#090D16]">{t.location}</p>
              <p className="text-xs text-[#475569]">
                {t.description} {t.photoName ? `• Attachment: ${t.photoName}` : ''}
              </p>
              {t.technicianNotes && (
                <p className="text-[11px] text-[#059669] font-semibold">
                  Technician ({t.technicianName}): {t.technicianNotes}
                </p>
              )}

              {!isStudent && t.status !== 'resolved' && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <Input
                    value={techNotesDraft[t.id] ?? ''}
                    onChange={(e) => setTechNotesDraft((p) => ({ ...p, [t.id]: e.target.value }))}
                    placeholder="Technician notes / parts replaced..."
                  />
                  <SaveActionBar
                    guardKey={`mnt-status-${t.id}`}
                    label={t.status === 'open' ? 'Save & Assign Technician' : 'Save & Mark Resolved'}
                    isDirty={Boolean(techNotesDraft[t.id]?.trim())}
                    isPreviewMode={isPreviewMode}
                    onSave={() => advanceStatus(t.id)}
                  />
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
