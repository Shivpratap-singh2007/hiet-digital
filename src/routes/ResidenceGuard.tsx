import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { Button, Card } from '@/components/ui/Primitives';

interface ResidenceGuardProps {
  children: React.ReactNode;
}

export const ResidenceGuard: React.FC<ResidenceGuardProps> = ({ children }) => {
  const navigate = useNavigate();
  const { isStudent, isDayScholar } = useRole();

  if (isStudent && isDayScholar) {
    return (
      <Card className="p-8 max-w-lg mx-auto my-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#0A192F] text-white flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-[#090D16]">
            Hostel Module Restricted for Day Scholars
          </h2>
          <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
            Your student profile is classified as <strong>Day Scholar</strong>. Residential Hostel
            Attendance, Room Allocation, and Hostel Outpass controls are hidden and blocked.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={() => navigate('/app/dashboard')}>
          <ArrowLeft className="w-4 h-4" /> Return to Student Home
        </Button>
      </Card>
    );
  }

  return <>{children}</>;
};
