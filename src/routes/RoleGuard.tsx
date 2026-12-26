import React from 'react';
import { Navigate } from 'react-router-dom';
import type { AppRole } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { SkeletonBlock } from '@/components/ui/Primitives';

interface RoleGuardProps {
  allowedRoles?: AppRole[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { user, isLoading } = useAuth();
  const { activeRole } = useRole();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-6">
        <SkeletonBlock className="h-24 w-full max-w-4xl mx-auto" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(activeRole)) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return <>{children}</>;
};
