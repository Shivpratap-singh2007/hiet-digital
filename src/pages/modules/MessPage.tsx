import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getIstDateString, getIstWeekdayAndMinutes } from '@/lib/istDate';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { Badge, Card, Input, PageHeader, SkeletonBlock } from '@/components/ui/Primitives';

export const MessPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const isPreviewMode = Boolean(user?.isDemo);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [draftBreakfast, setDraftBreakfast] = useState('');
  const [draftLunch, setDraftLunch] = useState('');
  const [draftTea, setDraftTea] = useState('');
  const [draftDinner, setDraftDinner] = useState('');

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const canManage = activeRole === 'warden' || activeRole === 'admin';
  const { dayOfWeek } = getIstWeekdayAndMinutes();

  const handleSaveMenu = (dayNum: number): SaveResult => {
    campusService.mutate((draft) => {
      const target = draft.messMenu.find((m) => m.dayOfWeek === dayNum);
      if (target) {
        if (draftBreakfast.trim()) target.breakfast = draftBreakfast.trim();
        if (draftLunch.trim()) target.lunch = draftLunch.trim();
        if (draftTea.trim()) target.eveningTea = draftTea.trim();
        if (draftDinner.trim()) target.dinner = draftDinner.trim();
        target.effectiveFrom = getIstDateString();
      }
    });
    setEditingDay(null);
    return { ok: true, message: 'Mess Menu Saved' };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Mess Weekly Meal Planner"
        subtitle="Nutritionally balanced HIET hostel weekly meal chart maintained by Warden & Mess Committee"
        badge="Feature 15"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {snapshot.messMenu.map((day) => {
          const isToday = day.dayOfWeek === dayOfWeek;
          return (
            <Card
              key={day.dayOfWeek}
              className={`p-5 space-y-3 ${isToday ? 'border-[#0A192F] ring-1 ring-[#0A192F]/20' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-[#0A192F]" />
                  <h2 className="text-sm font-extrabold text-[#090D16]">{day.dayName}</h2>
                  {isToday && <Badge tone="navy">TODAY</Badge>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {day.nutritionTags.map((tag) => (
                    <Badge key={tag} tone="safe">{tag}</Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                  <span className="font-bold text-[#172A46] uppercase text-[10px]">Breakfast (07:45 AM): </span>
                  <span className="text-[#090D16]">{day.breakfast}</span>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                  <span className="font-bold text-[#172A46] uppercase text-[10px]">Lunch (12:45 PM): </span>
                  <span className="text-[#090D16]">{day.lunch}</span>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                  <span className="font-bold text-[#172A46] uppercase text-[10px]">Evening Tea (04:30 PM): </span>
                  <span className="text-[#090D16]">{day.eveningTea}</span>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                  <span className="font-bold text-[#172A46] uppercase text-[10px]">Dinner (07:45 PM): </span>
                  <span className="text-[#090D16]">{day.dinner}</span>
                </div>
              </div>

              {canManage && editingDay === day.dayOfWeek && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <Input value={draftBreakfast} onChange={(e) => setDraftBreakfast(e.target.value)} placeholder="Breakfast..." />
                  <Input value={draftLunch} onChange={(e) => setDraftLunch(e.target.value)} placeholder="Lunch..." />
                  <Input value={draftTea} onChange={(e) => setDraftTea(e.target.value)} placeholder="Evening Tea..." />
                  <Input value={draftDinner} onChange={(e) => setDraftDinner(e.target.value)} placeholder="Dinner..." />
                  <SaveActionBar
                    guardKey={`mess-day-${day.dayOfWeek}`}
                    label="Save Mess Menu"
                    isDirty
                    isPreviewMode={isPreviewMode}
                    onSave={() => handleSaveMenu(day.dayOfWeek)}
                  />
                  <button
                    type="button"
                    onClick={() => setEditingDay(null)}
                    className="text-[11px] font-bold text-[#475569] hover:underline"
                  >
                    Cancel edit
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-[10px] text-[#475569] pt-1">
                <span>Effective: {day.effectiveFrom}</span>
                {canManage && editingDay !== day.dayOfWeek && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDay(day.dayOfWeek);
                      setDraftBreakfast(day.breakfast);
                      setDraftLunch(day.lunch);
                      setDraftTea(day.eveningTea);
                      setDraftDinner(day.dinner);
                    }}
                    className="font-bold text-[#172A46] hover:underline"
                  >
                    Edit Full Day Menu
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
