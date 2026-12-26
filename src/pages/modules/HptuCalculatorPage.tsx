import React, { useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { calculateHptuPrediction } from '@/lib/hptuCalculator';
import { Badge, Card, Input, PageHeader, StatCard } from '@/components/ui/Primitives';

export const HptuCalculatorPage: React.FC = () => {
  const [mst1, setMst1] = useState(25);
  const [mst2, setMst2] = useState(24);
  const [assignmentMarks, setAssignmentMarks] = useState(9);
  const [attendanceMarks, setAttendanceMarks] = useState(9);
  const [internalWeightMax, setInternalWeightMax] = useState(40);
  const [externalMax, setExternalMax] = useState(60);

  const prediction = calculateHptuPrediction({
    mst1,
    mst1Max: 30,
    mst2,
    mst2Max: 30,
    assignmentMarks,
    assignmentMax: 10,
    attendanceMarks,
    attendanceMax: 10,
    internalWeightMax,
    externalMax,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="HPTU Internal Marks Calculator & Pass Predictor"
        subtitle="Configurable assessment weighting to estimate required end-semester external scores"
        badge="Advisory Tool • Feature 10"
      />

      <Card className="p-4 bg-[#F8FAFC] border-[#E2E8F0] flex items-start gap-2.5 text-xs text-[#475569]">
        <Info className="w-4 h-4 text-[#0A192F] shrink-0 mt-0.5" />
        <p>
          <span className="font-extrabold text-[#090D16]">Advisory Estimation Notice:</span> Targets
          shown below are mathematical guidance under configurable HPTU schemes. Official grades depend solely on declared HPTU Examination Controller results.
        </p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Enter Internal Assessment Inputs
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">MST-1 (out of 30)</label>
              <Input type="number" min={0} max={30} value={mst1} onChange={(e) => setMst1(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">MST-2 (out of 30)</label>
              <Input type="number" min={0} max={30} value={mst2} onChange={(e) => setMst2(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Assignments (out of 10)</label>
              <Input type="number" min={0} max={10} value={assignmentMarks} onChange={(e) => setAssignmentMarks(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Attendance Credit (out of 10)</label>
              <Input type="number" min={0} max={10} value={attendanceMarks} onChange={(e) => setAttendanceMarks(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">HPTU Internal Weight</label>
              <Input type="number" min={20} max={50} value={internalWeightMax} onChange={(e) => setInternalWeightMax(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">External Exam Max</label>
              <Input type="number" min={50} max={100} value={externalMax} onChange={(e) => setExternalMax(Number(e.target.value))} />
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard
              label="Scaled Internal Score"
              value={`${prediction.internalScore} / ${prediction.internalMax}`}
              tone="navy"
              badge="Advisory"
              icon={Calculator}
            />
            <StatCard
              label="Needed for Pass (40%)"
              value={`${prediction.neededForPass40} / ${externalMax}`}
              tone={prediction.passAchievable ? 'safe' : 'critical'}
              badge={prediction.passAchievable ? 'Achievable' : 'Tough Target'}
              icon={Calculator}
            />
            <StatCard
              label="First Division (60%)"
              value={`${prediction.neededForFirstDiv60} / ${externalMax}`}
              tone={prediction.firstDivAchievable ? 'navy' : 'pending'}
              badge={prediction.firstDivAchievable ? 'In Reach' : 'Stretch'}
              icon={Calculator}
            />
            <StatCard
              label="Distinction (75%)"
              value={`${prediction.neededForDistinction75} / ${externalMax}`}
              tone="black"
              badge="Honors Target"
              icon={Calculator}
            />
          </div>

          <Card className="p-4 border-[#0A192F]/30 bg-white">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-extrabold text-[#090D16]">Predictor Guidance</span>
              <Badge tone="neutral">Advisory Forecast</Badge>
            </div>
            <p className="text-xs text-[#475569]">{prediction.summaryNote}</p>
          </Card>
        </div>
      </div>
    </div>
  );
};
