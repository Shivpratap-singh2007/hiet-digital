import React, { useState } from 'react';
import { ChevronDown, MessageSquare, Search } from 'lucide-react';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { Badge, Card, Input, PageHeader, Select, SkeletonBlock } from '@/components/ui/Primitives';

export const InterviewBankPage: React.FC = () => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const [query, setQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState<string | null>('iq-1');

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const filtered = snapshot.interviewQuestions.filter((q) => {
    const matchTrack = trackFilter === 'ALL' || q.roleTrack === trackFilter;
    const text = query.trim().toLowerCase();
    const matchText =
      !text || q.question.toLowerCase().includes(text) || q.topic.toLowerCase().includes(text);
    return matchTrack && matchText;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="HIET Curated Interview Question Bank"
        subtitle="Technical, System Design & HR preparation with model answers and interview tips"
        badge="Feature 26"
      />

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search React, SQL, RLS, behavioral questions..."
            className="pl-9"
          />
        </div>
        <Select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} className="sm:w-44">
          <option value="ALL">All Tracks</option>
          <option value="Frontend">Frontend</option>
          <option value="Backend">Backend</option>
          <option value="HR">HR / Behavioral</option>
        </Select>
      </Card>

      <div className="space-y-3">
        {filtered.map((item) => {
          const open = expandedId === item.id;
          return (
            <Card key={item.id} className="p-4">
              <button
                type="button"
                onClick={() => setExpandedId(open ? null : item.id)}
                className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge tone="navy">{item.roleTrack}</Badge>
                    <Badge tone="neutral">{item.topic}</Badge>
                  </div>
                  <p className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#172A46] shrink-0" />
                    {item.question}
                  </p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#475569] transition-transform shrink-0 ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {open && (
                <div className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-2 text-xs">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <p className="text-[10px] font-bold uppercase text-[#172A46] mb-1">Model Answer</p>
                    <p className="text-[#090D16] leading-relaxed">{item.modelAnswer}</p>
                  </div>
                  <p className="text-[11px] font-semibold text-[#059669]">
                    Interviewer Tip: {item.tips}
                  </p>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
