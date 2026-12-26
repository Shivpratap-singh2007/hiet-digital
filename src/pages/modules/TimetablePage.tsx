import React, { useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstWeekdayAndMinutes, parseHhMmToMinutes } from '@/lib/istDate';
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

const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const TimetablePage: React.FC = () => {
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [newDay, setNewDay] = useState(1);
  const [newSubjectId, setNewSubjectId] = useState('sub-btcs104');
  const [newStart, setNewStart] = useState('14:00');
  const [newEnd, setNewEnd] = useState('15:00');
  const [newRoom, setNewRoom] = useState('AB-204');

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const { dayOfWeek, minutesFromMidnight } = getIstWeekdayAndMinutes();
  const todaySlots = snapshot.timetableSlots
    .filter((t) => t.dayOfWeek === dayOfWeek)
    .sort((a, b) => parseHhMmToMinutes(a.startTime) - parseHhMmToMinutes(b.startTime));
  const nextLecture = todaySlots.find((t) => parseHhMmToMinutes(t.startTime) > minutesFromMidnight);

  const cycleStatus = (slotId: string) => {
    campusService.mutate((draft) => {
      const slot = draft.timetableSlots.find((t) => t.id === slotId);
      if (!slot) return;
      slot.status =
        slot.status === 'scheduled'
          ? 'substituted'
          : slot.status === 'substituted'
          ? 'cancelled'
          : 'scheduled';
    });
    pushToast('Timetable Updated', 'Lecture slot status updated for class view.', 'success');
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const subj = snapshot.subjects.find((s) => s.id === newSubjectId) ?? snapshot.subjects[0];
    campusService.mutate((draft) => {
      draft.timetableSlots.push({
        id: `tt-${Date.now()}`,
        classId: 'cls-cse-1a',
        subjectCode: subj.code,
        subjectName: subj.name,
        facultyName: subj.facultyName,
        dayOfWeek: newDay,
        startTime: newStart,
        endTime: newEnd,
        roomNo: newRoom,
        status: 'scheduled',
      });
    });
    pushToast('Lecture Added', `${subj.code} added to ${DAY_NAMES[newDay]}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly Timetable & Active IST Spotlight"
        subtitle="Real-time Asia/Kolkata lecture schedule highlighting Live Now, Next Lecture & substitutions"
        badge="Feature 06"
      />

      {nextLecture && (
        <Card className="p-4 bg-[#0A192F] text-white border-[#172A46] flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
              Next Upcoming Lecture Today (IST)
            </p>
            <p className="text-sm font-extrabold mt-0.5">
              {nextLecture.subjectCode} — {nextLecture.subjectName} ({nextLecture.facultyName})
            </p>
          </div>
          <Badge tone="safe" className="font-mono">
            {nextLecture.startTime} – {nextLecture.endTime} • {nextLecture.roomNo}
          </Badge>
        </Card>
      )}

      {!isStudent && (
        <Card className="p-4">
          <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <Select value={newDay} onChange={(e) => setNewDay(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>{DAY_NAMES[d]}</option>
              ))}
            </Select>
            <Select value={newSubjectId} onChange={(e) => setNewSubjectId(e.target.value)}>
              {snapshot.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.code}</option>
              ))}
            </Select>
            <Input type="time" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            <Input type="time" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
            <Input value={newRoom} onChange={(e) => setNewRoom(e.target.value)} placeholder="Room" />
            <Button type="submit" variant="primary">
              <Plus className="w-4 h-4" /> Add Slot
            </Button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((dayNum) => {
          const slots = snapshot.timetableSlots
            .filter((t) => t.dayOfWeek === dayNum)
            .sort((a, b) => parseHhMmToMinutes(a.startTime) - parseHhMmToMinutes(b.startTime));
          const isToday = dayOfWeek === dayNum;
          return (
            <Card
              key={dayNum}
              className={`p-4 space-y-3 ${isToday ? 'border-[#0A192F] ring-1 ring-[#0A192F]/20' : ''}`}
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <h2 className="text-sm font-extrabold text-[#090D16]">{DAY_NAMES[dayNum]}</h2>
                {isToday && <Badge tone="navy">TODAY (IST)</Badge>}
              </div>

              {slots.length === 0 ? (
                <p className="text-xs text-[#475569] py-2">No lectures scheduled.</p>
              ) : (
                <div className="space-y-2.5">
                  {slots.map((slot) => {
                    const isLiveNow =
                      isToday &&
                      minutesFromMidnight >= parseHhMmToMinutes(slot.startTime) &&
                      minutesFromMidnight <= parseHhMmToMinutes(slot.endTime);
                    const isNext = nextLecture?.id === slot.id;

                    return (
                      <div
                        key={slot.id}
                        className={`rounded-xl p-3 border ${
                          isLiveNow
                            ? 'bg-[#0A192F] text-white border-[#0A192F]'
                            : 'bg-[#F8FAFC] text-[#090D16] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {slot.startTime}–{slot.endTime}
                          </span>
                          <Badge
                            tone={
                              slot.status === 'cancelled'
                                ? 'critical'
                                : slot.status === 'substituted'
                                ? 'pending'
                                : isNext
                                ? 'navy'
                                : 'safe'
                            }
                          >
                            {isLiveNow ? 'LIVE NOW' : isNext ? 'NEXT' : slot.status.toUpperCase()}
                          </Badge>
                        </div>
                        <p className="text-xs font-extrabold mt-1.5">
                          {slot.subjectCode} • {slot.subjectName}
                        </p>
                        <p className={`text-[11px] mt-0.5 ${isLiveNow ? 'text-slate-300' : 'text-[#475569]'}`}>
                          {slot.facultyName} • Room {slot.roomNo}
                        </p>
                        {!isStudent && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => cycleStatus(slot.id)}
                            className="mt-2 h-7 text-[10px]"
                          >
                            Toggle Sub / Cancel
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
