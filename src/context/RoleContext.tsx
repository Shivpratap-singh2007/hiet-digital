import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AppRole } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import type { HostelType, UserRoleAssignment } from '@/types';

const ACTIVE_ROLE_KEY = 'hiet_erp_v2_active_role_id';

interface RoleContextValue {
  availableRoles: UserRoleAssignment[];
  activeRoleAssignment: UserRoleAssignment | null;
  activeRole: AppRole;
  switchActiveRole: (roleId: string) => void;
  activeDepartmentId: string | null;
  activeClassId: string | null;
  activeHostelId: string | null;
  activeHostelType: HostelType | null;
  isStudent: boolean;
  isHosteler: boolean;
  isDayScholar: boolean;
}

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

export const RoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(() => {
    return typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_ROLE_KEY) : null;
  });

  const availableRoles = useMemo(
    () => (user?.roles ?? []).filter((r) => r.isActive),
    [user]
  );

  const activeRoleAssignment = useMemo(() => {
    if (availableRoles.length === 0) return null;
    const match = availableRoles.find((r) => r.id === selectedRoleId);
    return match ?? availableRoles[0];
  }, [availableRoles, selectedRoleId]);

  useEffect(() => {
    if (activeRoleAssignment && typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_ROLE_KEY, activeRoleAssignment.id);
    }
  }, [activeRoleAssignment]);

  const switchActiveRole = (roleId: string) => {
    setSelectedRoleId(roleId);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_ROLE_KEY, roleId);
    }
  };

  const activeRole: AppRole = activeRoleAssignment?.role ?? 'student';
  const isStudent = activeRole === 'student';
  const isHosteler = Boolean(
    isStudent && user?.studentProfile?.residenceType === 'hosteler' && user.studentProfile.hostelId
  );
  const isDayScholar = Boolean(isStudent && !isHosteler);

  return (
    <RoleContext.Provider
      value={{
        availableRoles,
        activeRoleAssignment,
        activeRole,
        switchActiveRole,
        activeDepartmentId: activeRoleAssignment?.departmentId ?? user?.studentProfile?.departmentId ?? null,
        activeClassId: activeRoleAssignment?.classId ?? user?.studentProfile?.classId ?? null,
        activeHostelId: activeRoleAssignment?.hostelId ?? user?.studentProfile?.hostelId ?? null,
        activeHostelType: activeRoleAssignment?.hostelType ?? null,
        isStudent,
        isHosteler,
        isDayScholar,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
};

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside RoleProvider');
  return ctx;
}
