import React, { useState } from 'react';
import { Calendar, QrCode, Award, CheckCircle2, Plus, Printer } from 'lucide-react';
import { APP_META } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { useOptimisticToggle } from '@/hooks/useOptimisticToggle';
import { campusService } from '@/services/campusService';
import type { CampusEventItem } from '@/types';
import { QrCodeCard } from '@/components/widgets/QrCodeCard';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, Input, Modal, PageHeader, SkeletonBlock } from '@/components/ui/Primitives';

export const EventsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();
  const optimisticReg = useOptimisticToggle();

  const [checkInToken, setCheckInToken] = useState('');
  const [certEvent, setCertEvent] = useState<CampusEventItem | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Technical');
  const [newDate, setNewDate] = useState('2027-02-20');
  const [newVenue, setNewVenue] = useState('Main Auditorium');

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    campusService.mutate((draft) => {
      draft.events.unshift({
        id: `evt-${Date.now()}`,
        title: newTitle,
        category: newCategory,
        eventDate: newDate,
        venue: newVenue,
        description: `Official HIET ${newCategory} event open for student QR pass registration.`,
        registered: false,
        checkedIn: false,
      });
    });
    pushToast('Event Published', `${newTitle} is open for registration.`, 'success');
    setNewTitle('');
  };

  const handleRegister = (eventId: string, title: string) => {
    void optimisticReg.toggle(
      eventId,
      true,
      () => {
        campusService.mutate((draft) => {
          const target = draft.events.find((e) => e.id === eventId);
          if (target) {
            target.registered = true;
            target.passToken = `EVT-${Date.now().toString().slice(-6)}`;
          }
        });
        pushToast('Event Registered', `QR Entrance Pass generated for ${title}.`, 'success');
      },
      () => {
        pushToast('Registration Failed', `Could not register for ${title}. Rolled back.`, 'error');
      }
    );
  };

  const handleOrganizerCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = checkInToken.trim().toUpperCase();
    if (!clean) return;
    let found = false;
    campusService.mutate((draft) => {
      const target = draft.events.find((ev) => ev.passToken?.toUpperCase() === clean);
      if (target) {
        target.checkedIn = true;
        found = true;
      }
    });
    if (found) {
      pushToast('Event Check-In Verified', `Token ${clean} checked in.`, 'success');
      setCheckInToken('');
    } else {
      pushToast('Invalid Event Pass', `No pass matched ${clean}.`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="College Events, Tech-Fests & QR Entrance Passes"
        subtitle="Discover campus events, generate scannable QR passes & print participation certificates"
        badge="Feature 38"
      />

      {!isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4">
            <form onSubmit={handleOrganizerCheckIn} className="flex flex-col sm:flex-row gap-2">
              <Input
                value={checkInToken}
                onChange={(e) => setCheckInToken(e.target.value.toUpperCase())}
                placeholder="Organizer Scanner: Token (EVT-TS-ADITYA-01)"
                className="font-mono"
              />
              <Button type="submit" variant="dark" className="shrink-0">
                <QrCode className="w-4 h-4" /> Verify Check-In
              </Button>
            </form>
          </Card>

          <Card className="p-4">
            <form onSubmit={handleCreateEvent} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Event Title" required />
              <Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Category" />
              <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
              <Button type="submit" variant="primary">
                <Plus className="w-4 h-4" /> Add
              </Button>
            </form>
            <Input
              value={newVenue}
              onChange={(e) => setNewVenue(e.target.value)}
              placeholder="Venue"
              className="mt-2"
            />
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {snapshot.events.map((ev) => {
          const isRegistered = optimisticReg.getValue(ev.id, ev.registered);
          return (
          <Card key={ev.id} className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center gap-2">
                  <Badge tone="navy">{ev.category}</Badge>
                  <Badge tone={ev.checkedIn ? 'safe' : isRegistered ? 'pending' : 'neutral'}>
                    {ev.checkedIn ? 'Checked In • Cert Ready' : isRegistered ? 'Pass Active' : ev.eventDate}
                  </Badge>
                </div>
                <h3 className="text-base font-extrabold text-[#090D16] mt-2.5 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#0A192F]" /> {ev.title}
                </h3>
                <p className="text-xs font-bold text-[#172A46] mt-0.5">{ev.venue} • {ev.eventDate}</p>
                <p className="text-xs text-[#475569] mt-2">{ev.description}</p>
              </div>
              {ev.passToken && (
                <QrCodeCard value={ev.passToken} label={ev.passToken} size={84} />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isRegistered ? (
                <Button type="button" size="sm" variant="primary" onClick={() => handleRegister(ev.id, ev.title)}>
                  Register & Generate QR Pass
                </Button>
              ) : (
                <Badge tone="safe">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Registered
                </Badge>
              )}
              {ev.checkedIn && (
                <Button type="button" size="sm" variant="outline" onClick={() => setCertEvent(ev)}>
                  <Award className="w-3.5 h-3.5 text-[#0A192F]" /> View Participation Certificate
                </Button>
              )}
            </div>
          </Card>
          );
        })}
      </div>

      <Modal
        isOpen={Boolean(certEvent)}
        onClose={() => setCertEvent(null)}
        title="Official Participation Certificate"
        subtitle={certEvent?.title}
      >
        {certEvent && (
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#0A192F] bg-[#F8FAFC] p-6 text-center space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#172A46]">
                {APP_META.institution}
              </p>
              <h3 className="text-lg font-extrabold text-[#090D16]">Certificate of Participation</h3>
              <p className="text-xs text-[#475569]">This certifies that</p>
              <p className="text-xl font-extrabold text-[#0A192F]">{user.fullName}</p>
              <p className="text-xs text-[#090D16]">
                actively participated in <strong>{certEvent.title}</strong> held on {certEvent.eventDate} at {certEvent.venue}.
              </p>
              <p className="font-mono text-[10px] text-[#475569] pt-2">
                Verification Token: {certEvent.passToken}
              </p>
            </div>
            <Button type="button" variant="primary" className="w-full" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print / Save PDF Certificate
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
