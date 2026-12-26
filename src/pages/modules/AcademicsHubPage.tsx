import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  BookOpen,
  FileText,
  ClipboardCheck,
  Calculator,
  Award,
  HelpCircle,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import { Card, PageHeader } from '@/components/ui/Primitives';

const ACADEMIC_MODULES = [
  { path: '/app/risk-compliance', title: 'HPTU 75% Compliance & Risk', desc: 'Consecutive lecture recovery targets & alerts', icon: ShieldAlert },
  { path: '/app/timetable', title: 'Weekly Timetable & Live Slot', desc: 'IST lecture spotlight & substitution status', icon: CalendarDays },
  { path: '/app/syllabus', title: 'Syllabus Coverage Tracker', desc: 'Unit completion logs across CSE/ECE/ME', icon: BookOpen },
  { path: '/app/pyqs', title: 'Previous Year Papers (PYQs)', desc: 'HPTU question paper archive by subject', icon: FileText },
  { path: '/app/assignments', title: 'Assignments & Grading Portal', desc: 'Digital submissions & faculty feedback', icon: ClipboardCheck },
  { path: '/app/hptu-calculator', title: 'HPTU Marks & Pass Predictor', desc: 'Advisory internal-to-external target calculator', icon: Calculator },
  { path: '/app/results', title: 'Sessional Marks & SGPA/CGPA', desc: 'Verified sessional ledger & semester grades', icon: Award },
  { path: '/app/doubts', title: 'Academic Doubt Box', desc: 'Private faculty Q&A & published Class FAQs', icon: HelpCircle },
];

export const AcademicsHubPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="HPTU Academics Control Hub"
        subtitle="Complete academic toolkit for curriculum tracking, PYQs, coursework, marks prediction & doubts"
        badge="Features 05–12"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACADEMIC_MODULES.map((mod) => (
          <Card
            key={mod.path}
            onClick={() => navigate(mod.path)}
            className="p-5 cursor-pointer hover:border-[#0A192F] hover:shadow-md transition-all flex flex-col justify-between group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0A192F] text-white flex items-center justify-center shrink-0">
                <mod.icon className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0A192F]" />
            </div>
            <div className="mt-4">
              <h3 className="text-sm font-extrabold text-[#090D16]">{mod.title}</h3>
              <p className="text-xs text-[#475569] mt-1">{mod.desc}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
