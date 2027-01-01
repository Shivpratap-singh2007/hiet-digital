import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { getOrCreateDeviceId } from '@/lib/deviceId';
import { GENERIC_AUTH_ERROR } from '@/lib/securityGuards';
import { detectDeviceLabel } from '@/components/auth/ActiveDevicesCard';
import {
  formatAuthError,
  registerCurrentDeviceSession,
  revokeCurrentDeviceSession,
  startSessionRevocationGuard,
} from '@/services/sessionTracker';
import { campusService } from '@/services/campusService';
import type { AppRole } from '@/config/constants';
import type { HostelType, StudentProfile, UserAccount, UserRoleAssignment } from '@/types';

const SESSION_KEY = 'hiet_erp_v2_session_user_id';
const ACTIVE_ROLE_KEY = 'hiet_erp_v2_active_role_id';
const DEMO_ENABLED = !isSupabaseConfigured || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

interface AuthContextValue {
  user: UserAccount | null;
  isLoading: boolean;
  isDemoMode: boolean;
  isDemoAllowed: boolean;
  demoAccounts: UserAccount[];
  login: (
    identifier: string,
    password: string
  ) => Promise<{ success: boolean; error?: string; mfaRequired?: boolean; factorId?: string }>;
  verifyMfaChallenge: (
    factorId: string,
    code: string
  ) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: (userId: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function hydrateSupabaseAccount(authUserId: string, fallbackEmail: string): Promise<UserAccount | null> {
  if (!supabase) return null;
  // Execute profile, role assignments, and student profile queries in parallel (eliminates waterfall)
  const [profileRes, rolesRes, studentRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, employee_code, phone, avatar_url, bound_device_id')
      .eq('id', authUserId)
      .maybeSingle(),
    supabase
      .from('user_roles')
      .select('id, user_id, role, department_id, class_id, hostel_id, is_active')
      .eq('user_id', authUserId)
      .eq('is_active', true),
    supabase
      .from('student_profiles')
      .select('*')
      .eq('user_id', authUserId)
      .maybeSingle(),
  ]);

  const profile = profileRes.data;
  const rolesData = rolesRes.data;
  const studentData = studentRes.data;

  if (!profile && (!rolesData || rolesData.length === 0)) {
    return null;
  }

  const roles: UserRoleAssignment[] = (rolesData ?? []).map((r) => ({
    id: String(r.id),
    userId: authUserId,
    role: r.role as AppRole,
    departmentId: r.department_id as string | null,
    classId: r.class_id as string | null,
    hostelId: r.hostel_id as string | null,
    hostelType: null as HostelType | null,
    isActive: Boolean(r.is_active),
  }));

  if (roles.length === 0) {
    roles.push({ id: `r-default-${authUserId}`, userId: authUserId, role: 'student', isActive: true });
  }

  const studentProfile: StudentProfile | null = studentData
    ? {
        userId: authUserId,
        rollNo: String(studentData.roll_no ?? ''),
        departmentId: String(studentData.department_id ?? ''),
        branchCode: String(studentData.branch_code ?? 'CSE'),
        classId: String(studentData.class_id ?? ''),
        semester: Number(studentData.semester ?? 1),
        section: String(studentData.section ?? 'A'),
        residenceType: studentData.residence_type === 'hosteler' ? 'hosteler' : 'day_scholar',
        gender: studentData.gender === 'female' ? 'female' : studentData.gender === 'other' ? 'other' : 'male',
        hostelId: (studentData.hostel_id as string | null) ?? null,
        hostelName: null,
        roomNo: (studentData.room_no as string | null) ?? null,
        parentName: String(studentData.parent_name ?? ''),
        parentPhone: String(studentData.parent_phone ?? ''),
        parentUserId: (studentData.parent_user_id as string | null) ?? null,
        cgpa: Number(studentData.cgpa ?? 0),
        sgpa: Number(studentData.sgpa ?? 0),
        backlogs: Number(studentData.backlogs ?? 0),
        examHall: String(studentData.exam_hall ?? 'TBD'),
        examSeat: String(studentData.exam_seat ?? 'TBD'),
      }
    : null;

  return {
    id: authUserId,
    email: String(profile?.email ?? fallbackEmail),
    fullName: String(profile?.full_name ?? fallbackEmail.split('@')[0]),
    employeeCode: (profile?.employee_code as string | null) ?? null,
    phone: (profile?.phone as string | null) ?? null,
    avatarUrl: (profile?.avatar_url as string | null) ?? null,
    boundDeviceId: (profile?.bound_device_id as string | null) ?? null,
    roles,
    studentProfile,
    isDemo: false,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncFromStore = useCallback((userId: string | null) => {
    if (!userId) {
      setUser(null);
      return;
    }
    const found = campusService.getDemoAccounts().find((a) => a.id === userId) ?? null;
    if (found) setUser(found);
  }, []);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const liveAccount = await hydrateSupabaseAccount(
            data.session.user.id,
            data.session.user.email ?? ''
          );
          if (active && liveAccount) {
            void registerCurrentDeviceSession(liveAccount.id);
            campusService.setLiveSession(true, liveAccount.id);
            setUser(liveAccount);
            setIsLoading(false);
            return;
          }
        }
      }

      if (DEMO_ENABLED) {
        const storedId = typeof window !== 'undefined' ? window.localStorage.getItem(SESSION_KEY) : null;
        if (active) syncFromStore(storedId);
      }
      if (active) setIsLoading(false);
    };

    bootstrap();

    const unsubscribeLocal = campusService.subscribe(() => {
      const activeId = typeof window !== 'undefined' ? window.localStorage.getItem(SESSION_KEY) : null;
      if (activeId) syncFromStore(activeId);
    });

    return () => {
      active = false;
      unsubscribeLocal();
    };
  }, [syncFromStore]);

  // Enforce instant remote logout if this device token is revoked from another session or by Admin
  useEffect(() => {
    if (!user || user.isDemo || !isSupabaseConfigured || !supabase) return;
    const stopGuard = startSessionRevocationGuard(user.id, () => {
      void supabase?.auth.signOut({ scope: 'local' }).catch(() => undefined);
      campusService.setLiveSession(false, null);
      window.localStorage.removeItem(ACTIVE_ROLE_KEY);
      window.localStorage.removeItem(SESSION_KEY);
      setUser(null);
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login?reason=revoked';
      }
    });
    return () => stopGuard();
  }, [user]);

  const login = useCallback(async (identifier: string, password: string) => {
    const clean = identifier.trim().toLowerCase();
    if (!clean || !password) {
      return { success: false, error: 'Please enter your Roll No / Employee Code / Email and password.' };
    }

    // Attempt live Supabase Auth first whenever configured and identifier is an email
    if (isSupabaseConfigured && supabase && clean.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password });
      if (!error && data.user) {
        // Check if account enforces verified TOTP 2FA before hydrating session
        const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null);
        if (aal?.data?.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') {
          const factorsRes = await supabase.auth.mfa.listFactors().catch(() => null);
          const verifiedTotp = factorsRes?.data?.totp?.find((f) => f.status === 'verified');
          if (verifiedTotp) {
            return {
              success: false,
              mfaRequired: true,
              factorId: verifiedTotp.id,
              error: 'Two-factor verification required. Enter your 6-digit authenticator code.',
            };
          }
        }

        const liveAccount = await hydrateSupabaseAccount(data.user.id, data.user.email ?? clean);
        if (liveAccount) {
          void registerCurrentDeviceSession(liveAccount.id);
          // Track legacy user_devices record asynchronously
          void supabase
            .from('user_devices')
            .upsert(
              {
                user_id: data.user.id,
                device_id: getOrCreateDeviceId(),
                device_label: detectDeviceLabel(),
                user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : null,
                last_active_at: new Date().toISOString(),
                is_revoked: false,
              },
              { onConflict: 'user_id,device_id' }
            )
            .then(() => undefined, () => undefined);
          window.localStorage.removeItem(ACTIVE_ROLE_KEY);
          window.localStorage.removeItem(SESSION_KEY);
          campusService.setLiveSession(true, liveAccount.id);
          setUser(liveAccount);
          return { success: true };
        }
      }
      if (!DEMO_ENABLED) {
        return {
          success: false,
          error: error ? formatAuthError(error.message) : GENERIC_AUTH_ERROR,
        };
      }
    }

    if (!DEMO_ENABLED) {
      return { success: false, error: GENERIC_AUTH_ERROR };
    }

    // Match Demo Seeded Persona (password: Hiet@12345 or demo)
    const demoAccount = campusService.getDemoAccounts().find(
      (a) =>
        a.email.toLowerCase() === clean ||
        (a.employeeCode && a.employeeCode.toLowerCase() === clean) ||
        (a.studentProfile?.rollNo && a.studentProfile.rollNo.toLowerCase() === clean)
    );

    if (!demoAccount || (password !== 'Hiet@12345' && password !== 'demo')) {
      return { success: false, error: GENERIC_AUTH_ERROR };
    }

    window.localStorage.removeItem(ACTIVE_ROLE_KEY);
    window.localStorage.setItem(SESSION_KEY, demoAccount.id);
    setUser(demoAccount);
    return { success: true };
  }, []);

  const verifyMfaChallenge = useCallback(async (factorId: string, code: string) => {
    if (!supabase) return { success: false, error: 'Auth client unavailable.' };
    const cleanCode = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      return { success: false, error: 'Enter a valid 6-digit authenticator code.' };
    }
    const ch = await supabase.auth.mfa.challenge({ factorId });
    if (ch.error) return { success: false, error: ch.error.message };
    const vf = await supabase.auth.mfa.verify({ factorId, challengeId: ch.data.id, code: cleanCode });
    if (vf.error) return { success: false, error: vf.error.message };

    const sessionRes = await supabase.auth.getUser();
    const authUser = sessionRes.data.user;
    if (!authUser) return { success: false, error: 'Session missing after MFA verification.' };
    const liveAccount = await hydrateSupabaseAccount(authUser.id, authUser.email ?? '');
    if (!liveAccount) return { success: false, error: 'No campus profile linked to this account.' };

    void registerCurrentDeviceSession(liveAccount.id);
    window.localStorage.removeItem(ACTIVE_ROLE_KEY);
    window.localStorage.removeItem(SESSION_KEY);
    campusService.setLiveSession(true, liveAccount.id);
    setUser(liveAccount);
    return { success: true };
  }, []);

  const loginAsDemo = useCallback((userId: string) => {
    if (!DEMO_ENABLED) return;
    const found = campusService.getDemoAccounts().find((a) => a.id === userId) ?? null;
    if (found) {
      campusService.setLiveSession(false, null);
      window.localStorage.removeItem(ACTIVE_ROLE_KEY);
      window.localStorage.setItem(SESSION_KEY, found.id);
      setUser(found);
    }
  }, []);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      if (user && !user.isDemo) {
        await revokeCurrentDeviceSession(user.id);
      }
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
    campusService.setLiveSession(false, null);
    window.localStorage.removeItem(ACTIVE_ROLE_KEY);
    window.localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, [user]);

  const refreshUser = useCallback(() => {
    const activeId = typeof window !== 'undefined' ? window.localStorage.getItem(SESSION_KEY) : null;
    if (activeId) syncFromStore(activeId);
  }, [syncFromStore]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isDemoMode: !isSupabaseConfigured || Boolean(user?.isDemo),
        isDemoAllowed: DEMO_ENABLED,
        demoAccounts: DEMO_ENABLED ? campusService.getDemoAccounts() : [],
        login,
        verifyMfaChallenge,
        loginAsDemo,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
