import React, { useState } from 'react';
import { Briefcase, CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import type { PlacementDrive } from '@/types';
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

const APP_STAGES: NonNullable<PlacementDrive['applicationStatus']>[] = [
  'applied',
  'shortlisted',
  'interview',
  'selected',
  'rejected',
];

export const PlacementsPage: React.FC = () => {
  const { user } = useAuth();
  const { isStudent } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [ctcLpa, setCtcLpa] = useState(6.0);
  const [minCgpa, setMinCgpa] = useState(6.5);
  const [deadline, setDeadline] = useState('2027-02-15');
  const [branches, setBranches] = useState<string[]>(['CSE', 'ECE']);

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const sp = user?.studentProfile;

  const toggleBranch = (code: string) => {
    setBranches((prev) =>
      prev.includes(code) ? prev.filter((b) => b !== code) : [...prev, code]
    );
  };

  const handleApply = (driveId: string, company: string) => {
    campusService.mutate((draft) => {
      const target = draft.placementDrives.find((p) => p.id === driveId);
      if (target) {
        target.applied = true;
        target.applicationStatus = 'applied';
      }
    });
    pushToast('Application Submitted', `Registered for ${company} campus drive.`, 'success');
  };

  const handleUpdateStage = (
    driveId: string,
    stage: NonNullable<PlacementDrive['applicationStatus']>
  ) => {
    campusService.mutate((draft) => {
      const target = draft.placementDrives.find((p) => p.id === driveId);
      if (target) {
        target.applied = true;
        target.applicationStatus = stage;
      }
    });
    pushToast('Drive Stage Updated', `Application moved to ${stage.toUpperCase()}.`, 'info');
  };

  const handleCreateDrive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim() || branches.length === 0) return;
    campusService.mutate((draft) => {
      draft.placementDrives.unshift({
        id: `plc-${Date.now()}`,
        companyName,
        roleTitle,
        ctcLpa,
        minCgpa,
        eligibleBranches: branches,
        deadline,
        applied: false,
      });
    });
    pushToast('Placement Drive Published', `${companyName} open for registration.`, 'success');
    setCompanyName('');
    setRoleTitle('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training & Placement Cell (TPC) Job Drives"
        subtitle="Automatic CGPA & branch eligibility screening, 1-click apply & stage tracking"
        badge="Feature 24"
      />

      {!isStudent && (
        <Card className="p-4 space-y-3">
          <form onSubmit={handleCreateDrive} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company Name" required />
              <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Job Role" required />
              <Input type="number" step="0.1" value={ctcLpa} onChange={(e) => setCtcLpa(Number(e.target.value))} placeholder="CTC LPA" />
              <Input type="number" step="0.1" value={minCgpa} onChange={(e) => setMinCgpa(Number(e.target.value))} placeholder="Min CGPA" />
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#475569]">Eligible Branches:</span>
                {['CSE', 'ECE', 'ME', 'CE'].map((b) => (
                  <label key={b} className="inline-flex items-center gap-1 font-bold text-[#090D16] cursor-pointer">
                    <input type="checkbox" checked={branches.includes(b)} onChange={() => toggleBranch(b)} />
                    {b}
                  </label>
                ))}
              </div>
              <Button type="submit" variant="primary">
                <Plus className="w-4 h-4" /> Publish Drive
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {snapshot.placementDrives.map((drive) => {
          const cgpaOk = !sp || sp.cgpa >= drive.minCgpa;
          const branchOk = !sp || drive.eligibleBranches.includes(sp.branchCode);
          const eligible = cgpaOk && branchOk;
          const stage = drive.applicationStatus ?? (drive.applied ? 'applied' : undefined);

          return (
            <Card key={drive.id} className="p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="navy" className="font-mono">{drive.ctcLpa.toFixed(1)} LPA</Badge>
                  <Badge tone={eligible ? 'safe' : 'critical'}>
                    {eligible ? 'Eligible' : `Min ${drive.minCgpa} CGPA`}
                  </Badge>
                </div>
                <h3 className="text-base font-extrabold text-[#090D16] mt-2.5 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-[#0A192F]" /> {drive.companyName}
                </h3>
                <p className="text-xs font-bold text-[#172A46] mt-0.5">{drive.roleTitle}</p>
                <p className="text-[11px] text-[#475569] mt-2">
                  Branches: {drive.eligibleBranches.join(', ')} • Deadline: {drive.deadline}
                </p>
                {stage && (
                  <Badge
                    tone={stage === 'selected' ? 'safe' : stage === 'rejected' ? 'critical' : 'pending'}
                    className="mt-2"
                  >
                    Stage: {stage.toUpperCase()}
                  </Badge>
                )}
              </div>

              {isStudent ? (
                <Button
                  type="button"
                  size="sm"
                  variant={drive.applied ? 'outline' : 'primary'}
                  disabled={drive.applied || !eligible}
                  onClick={() => handleApply(drive.id, drive.companyName)}
                >
                  {drive.applied ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" /> {stage?.toUpperCase() ?? 'APPLIED'}
                    </>
                  ) : eligible ? (
                    '1-Click Apply'
                  ) : (
                    'Not Eligible'
                  )}
                </Button>
              ) : (
                <Select
                  value={stage ?? 'applied'}
                  onChange={(e) =>
                    handleUpdateStage(drive.id, e.target.value as NonNullable<PlacementDrive['applicationStatus']>)
                  }
                >
                  {APP_STAGES.map((st) => (
                    <option key={st} value={st}>
                      Candidate Stage: {st.toUpperCase()}
                    </option>
                  ))}
                </Select>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
