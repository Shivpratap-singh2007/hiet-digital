import React from 'react';
import { CheckCircle2, Users } from 'lucide-react';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, PageHeader, SkeletonBlock } from '@/components/ui/Primitives';

export const AlumniPage: React.FC = () => {
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const handleRequestMentor = (mentorId: string, name: string) => {
    campusService.mutate((draft) => {
      const target = draft.alumniMentors.find((m) => m.id === mentorId);
      if (target) target.requested = true;
    });
    pushToast('Mentorship Requested', `Sent consent-based referral intro to ${name}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alumni Mentorship & Professional Referral Directory"
        subtitle="Consent-verified HIET Shahpur graduates offering career & referral mentorship"
        badge="Feature 27"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {snapshot.alumniMentors.map((alm) => (
          <Card key={alm.id} className="p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge tone="navy" className="font-mono">Batch {alm.graduationYear}</Badge>
                <Badge tone="safe">Verified Alumni</Badge>
              </div>
              <h3 className="text-base font-extrabold text-[#090D16] mt-2.5 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0A192F]" /> {alm.fullName}
              </h3>
              <p className="text-xs font-bold text-[#172A46] mt-0.5">{alm.company}</p>
              <p className="text-[11px] text-[#475569] mt-1">{alm.domain}</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={alm.requested ? 'outline' : 'primary'}
              disabled={alm.requested}
              onClick={() => handleRequestMentor(alm.id, alm.fullName)}
            >
              {alm.requested ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" /> Intro Requested
                </>
              ) : (
                'Request Mentorship'
              )}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};
