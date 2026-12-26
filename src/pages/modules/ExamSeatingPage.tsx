import React, { useState } from 'react';
import { QrCode, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { formatIstClock } from '@/lib/istDate';
import { ExamSeatingGrid3D } from '@/components/widgets/ExamSeatingGrid3D';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, Input, PageHeader, SkeletonBlock } from '@/components/ui/Primitives';

export const ExamSeatingPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [scanRoll, setScanRoll] = useState('');

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const sp = user.studentProfile ?? snapshot.accounts.find((a) => a.studentProfile)?.studentProfile;
  const studentName = user.studentProfile ? user.fullName : 'Aditya Nanda';
  const checkIns = snapshot.examHallCheckIns ?? [];

  const handleInvigilatorScan = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = scanRoll.trim().toUpperCase();
    if (!clean) return;
    const found = snapshot.accounts.find((a) => a.studentProfile?.rollNo.toUpperCase() === clean);
    if (!found?.studentProfile) {
      pushToast('Examinee Not Found', `No roll number matched "${clean}".`, 'error');
      return;
    }
    if (checkIns.some((ci) => ci.rollNo.toUpperCase() === clean)) {
      pushToast('Already Checked In', `${found.fullName} is already marked seated.`, 'info');
      return;
    }
    campusService.mutate((draft) => {
      if (!draft.examHallCheckIns) draft.examHallCheckIns = [];
      draft.examHallCheckIns.unshift({
        id: `ehc-${Date.now()}`,
        rollNo: found.studentProfile!.rollNo,
        studentName: found.fullName,
        examHall: found.studentProfile!.examHall,
        examSeat: found.studentProfile!.examSeat,
        checkedInBy: user.fullName,
        checkedInAt: `${formatIstClock()} IST`,
      });
    });
    setScanRoll('');
    pushToast('Invigilator Check-In', `${found.fullName} seated at ${found.studentProfile.examSeat}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="3D Exam Seating Locator & Invigilator Gate Scanner"
        subtitle="Visual 5x4 hall seating map with persistent invigilator check-in ledger"
        badge="Feature 18"
      />

      <ExamSeatingGrid3D
        hallName={sp?.examHall ?? 'Block A • Examination Hall 1'}
        assignedSeat={sp?.examSeat ?? 'Desk C-3'}
        studentName={studentName}
        rollNo={sp?.rollNo ?? 'HIET-CSE-2026-001'}
      />

      {!isStudent && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#0A192F]" /> Invigilator Hall Check-In Scanner
            </h2>
            <Badge tone="navy">{checkIns.length} Seated (Persisted)</Badge>
          </div>

          <form onSubmit={handleInvigilatorScan} className="flex flex-col sm:flex-row gap-2">
            <Input
              value={scanRoll}
              onChange={(e) => setScanRoll(e.target.value)}
              placeholder="Scan or enter Roll No (e.g. HIET-CSE-2026-001)"
              className="font-mono"
            />
            <Button type="submit" variant="primary">
              Verify & Mark Hall Attendance
            </Button>
          </form>

          <div className="space-y-2">
            {checkIns.map((ci) => (
              <div key={ci.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-extrabold text-[#090D16]">{ci.studentName}</span>{' '}
                  <span className="font-mono text-[#475569]">({ci.rollNo})</span>
                  <p className="text-[10px] text-[#475569]">Verified by {ci.checkedInBy}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="safe">
                    <CheckCircle2 className="w-3 h-3" /> {ci.examSeat}
                  </Badge>
                  <span className="font-mono text-[10px] text-[#475569]">{ci.checkedInAt}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
