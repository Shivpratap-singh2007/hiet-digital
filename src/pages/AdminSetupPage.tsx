import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckSquare,
  Cpu,
  Upload,
  RotateCcw,
  Square,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { ROLE_LABELS, type AppRole } from '@/config/constants';
import {
  FEATURE_FLAGS_META,
  getAllFeatureFlags,
  setFeatureFlag,
  subscribeFeatureFlags,
  type FeatureFlagKey,
} from '@/config/featureFlags';
import { getCapturedErrors } from '@/lib/errorTracker';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import type { ParsedFacultyStaffRow, ParsedStudentCsvRow } from '@/lib/csvParser';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useStepUpAuth } from '@/context/StepUpAuthContext';
import { revokeAllSessionsForUserByAdmin } from '@/services/sessionTracker';
import {
  BulkStudentImportCard,
  type BulkImportOutcome,
  type DuplicateImportMode,
} from '@/components/admin/BulkStudentImportCard';
import { TwoFactorSetupCard } from '@/components/auth/TwoFactorSetupCard';
import { ActiveDevicesCard } from '@/components/auth/ActiveDevicesCard';
import { AuditLogViewerCard } from '@/components/auth/AuditLogViewerCard';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  SkeletonBlock,
} from '@/components/ui/Primitives';

export type AdminSetupTab = 'masters' | 'roles' | 'devices' | 'csv' | 'security';

export const AdminSetupPage: React.FC<{ initialTab?: AdminSetupTab }> = ({ initialTab = 'masters' }) => {
  const { user } = useAuth();
  const { ensureStepUp } = useStepUpAuth();
  const queryClient = useQueryClient();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminSetupTab>(initialTab);
  const [flagsState, setFlagsState] = useState<Record<string, boolean>>(() => getAllFeatureFlags());
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [selectedDevices, setSelectedDevices] = useState<string[]>([]);
  const [stagedRoles, setStagedRoles] = useState<Record<string, AppRole[]>>({});
  const [stagedDeviceResets, setStagedDeviceResets] = useState<string[]>([]);
  const isPreviewMode = !isSupabaseConfigured || Boolean(user?.isDemo);

  React.useEffect(() => {
    return subscribeFeatureFlags(() => setFlagsState(getAllFeatureFlags()));
  }, []);

  const handleToggleFlag = async (key: FeatureFlagKey, nextEnabled: boolean) => {
    const res = await setFeatureFlag(key, nextEnabled);
    if (!res.ok) {
      pushToast('Flag Update Failed', res.error ?? 'Permission denied.', 'error');
      return;
    }
    pushToast(
      nextEnabled ? 'Feature Enabled' : 'Feature Turned Off',
      `${key} is now ${nextEnabled ? 'ON' : 'OFF'}.`,
      nextEnabled ? 'success' : 'info'
    );
  };

  if (isLoading || !snapshot) {
    return <SkeletonBlock className="h-72" />;
  }

  const staffAccounts = snapshot.accounts.filter((a) => !a.studentProfile);
  const studentAccounts = snapshot.accounts.filter((a) => a.studentProfile);

  const handleAddDepartment = (): SaveResult => {
    if (!newDeptCode.trim() || !newDeptName.trim()) {
      return { ok: false, error: 'Enter both Department Code and Full Name before saving.' };
    }
    campusService.mutate((draft) => {
      draft.departments.push({
        id: `dept-${newDeptCode.toLowerCase()}`,
        code: newDeptCode.toUpperCase(),
        name: newDeptName,
        establishedYear: 2026,
      });
    });
    const code = newDeptCode.toUpperCase();
    setNewDeptCode('');
    setNewDeptName('');
    return { ok: true, message: `${code} Saved` };
  };

  const toggleStaffRole = (userId: string, role: AppRole) => {
    const target = snapshot.accounts.find((a) => a.id === userId);
    if (!target) return;
    const currentRoles = stagedRoles[userId] ?? target.roles.map((r) => r.role);
    let nextRoles: AppRole[];
    if (currentRoles.includes(role)) {
      if (currentRoles.length === 1) return;
      nextRoles = currentRoles.filter((r) => r !== role);
    } else {
      nextRoles = [...currentRoles, role];
    }
    setStagedRoles((prev) => ({ ...prev, [userId]: nextRoles }));
  };

  const handleSaveRoles = async (): Promise<SaveResult> => {
    const entries = Object.entries(stagedRoles);
    if (entries.length === 0) return { ok: true, message: 'No role changes to save' };
    const ok = await ensureStepUp(`Save role changes for ${entries.length} staff member(s)`);
    if (!ok) return { ok: false, error: 'Identity verification cancelled. Role changes were not saved.' };
    campusService.mutate((draft) => {
      entries.forEach(([userId, rolesList]) => {
        const target = draft.accounts.find((a) => a.id === userId);
        if (!target) return;
        target.roles = rolesList.map((role, idx) => ({
          id: `r-${userId}-${role}-${idx}`,
          userId,
          role,
          departmentId: role === 'faculty' || role === 'hod' || role === 'class_incharge' ? 'dept-cse' : null,
          departmentCode: role === 'faculty' || role === 'hod' || role === 'class_incharge' ? 'CSE' : null,
          hostelId: role === 'warden' ? 'hst-boys-b' : null,
          hostelName: role === 'warden' ? 'Boys Hostel Block B' : null,
          hostelType: role === 'warden' ? 'boys' : null,
          isActive: true,
        }));
      });
    });
    setStagedRoles({});
    return { ok: true, message: `Saved Roles (${entries.length} Staff)` };
  };

  const handleSaveDeviceResets = async (): Promise<SaveResult> => {
    if (stagedDeviceResets.length === 0) return { ok: false, error: 'Select at least one device to reset.' };
    const ok = await ensureStepUp(`Reset bound phone locks for ${stagedDeviceResets.length} account(s)`);
    if (!ok) return { ok: false, error: 'Identity verification cancelled. Device locks remain unchanged.' };
    stagedDeviceResets.forEach((uid) => {
      campusService.resetBoundDeviceId(uid);
      if (user && !user.isDemo) {
        void revokeAllSessionsForUserByAdmin(uid);
      }
    });
    const count = stagedDeviceResets.length;
    setStagedDeviceResets([]);
    setSelectedDevices([]);
    return { ok: true, message: `Reset ${count} ${count === 1 ? 'Device' : 'Devices'}` };
  };

  const getAccessTokenWithTimeout = async (): Promise<string | null> => {
    const readFallbackLocalToken = (): string | null => {
      if (typeof window === 'undefined') return null;
      try {
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i);
          if (k && /^sb-.+-auth-token$/.test(k)) {
            const raw = window.localStorage.getItem(k);
            if (!raw) continue;
            const parsed = JSON.parse(raw) as { access_token?: string; currentSession?: { access_token?: string } };
            const tok = parsed.access_token ?? parsed.currentSession?.access_token;
            if (tok && typeof tok === 'string') return tok;
          }
        }
      } catch {
        // Ignore storage read issues
      }
      return null;
    };

    if (!supabase) return readFallbackLocalToken();

    try {
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), 3_000);
      });
      const result = await Promise.race([sessionPromise, timeoutPromise]);
      const liveToken = result?.data?.session?.access_token ?? null;
      return liveToken ?? readFallbackLocalToken();
    } catch {
      return readFallbackLocalToken();
    }
  };

  const callProvisionEdgeFunction = async (
    payload: {
      duplicateMode: DuplicateImportMode;
      defaultBranchCode: string;
      users: Record<string, unknown>[];
    },
    onStep: (label: string) => void
  ): Promise<{ ok: true; outcome: BulkImportOutcome } | { ok: false; error: string }> => {
    const baseUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
    const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '');
    if (!baseUrl || !anonKey) {
      return { ok: false, error: 'Failed at Step 1/4: Backend URL or public key is not configured.' };
    }

    onStep('Step 1/4: Checking admin session...');
    const token = await getAccessTokenWithTimeout();
    if (!token) {
      return {
        ok: false,
        error: 'Failed at Step 1/4: Admin session token missing or expired. Please sign out and sign in again.',
      };
    }

    onStep(`Step 2/4: Sending ${payload.users.length} row(s) to server...`);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(`${baseUrl}/functions/v1/provision-campus-users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      onStep('Step 3/4: Saving accounts & profiles...');
      const rawText = await response.text();
      type ProvisionResponse = Partial<BulkImportOutcome> & { ok?: boolean; error?: string };
      let parsed: ProvisionResponse | null = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText) as ProvisionResponse;
        } catch {
          parsed = null;
        }
      }
      const data = parsed as ProvisionResponse | null;

      if (!response.ok || data?.ok === false) {
        const detail = data?.error || rawText.slice(0, 200) || response.statusText || 'Unknown error';
        return {
          ok: false,
          error: `Failed at Step 3/4 (HTTP ${response.status}): ${detail}`,
        };
      }

      onStep('Step 4/4: Refreshing dashboard counts...');
      await queryClient.invalidateQueries({ queryKey: ['live-admin-counts'] });

      return {
        ok: true,
        outcome: {
          addedCount: Number(data?.addedCount ?? 0),
          updatedCount: Number(data?.updatedCount ?? 0),
          skippedCount: Number(data?.skippedCount ?? 0),
          failedRows: Array.isArray(data?.failedRows) ? data.failedRows : [],
          defaultPassword: data?.defaultPassword ?? 'Hiet@2026',
        },
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          ok: false,
          error: 'Failed at Step 2/4: Request timed out after 15 seconds — server did not respond. Please retry.',
        };
      }
      return {
        ok: false,
        error: `Failed at Step 2/4: ${err instanceof Error ? err.message : 'Network error calling import endpoint.'}`,
      };
    } finally {
      window.clearTimeout(timer);
    }
  };

  const handleImportValidStudents = async (
    rows: ParsedStudentCsvRow[],
    targetDeptId: string,
    duplicateMode: DuplicateImportMode,
    onStep: (label: string) => void
  ): Promise<SaveResult & { outcome?: BulkImportOutcome }> => {
    const targetDept = snapshot.departments.find((d) => d.id === targetDeptId) ?? snapshot.departments[0];
    const defaultBranchCode = targetDept?.code ?? 'CSE';
    const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

    let outcome: BulkImportOutcome = {
      addedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      failedRows: [],
      defaultPassword: isLive ? 'Hiet@2026' : undefined,
    };

    if (isLive) {
      const payloadUsers = rows.map((row) => ({
        entity_type: 'students' as const,
        roll_no: row.roll_no,
        full_name: row.full_name,
        email: row.email,
        branch_code: row.branch_code || defaultBranchCode,
        semester: row.semester,
        section: row.section,
        residence_type: row.residence_type,
        gender: row.gender,
        parent_phone: row.parent_phone || null,
        roles: ['student'],
      }));
      const res = await callProvisionEdgeFunction(
        { duplicateMode, defaultBranchCode, users: payloadUsers },
        onStep
      );
      if (!res.ok) return { ok: false, error: res.error };
      outcome = res.outcome;
    } else {
      onStep('Step 4/4: Updating preview roster...');
    }

    campusService.mutate((draft) => {
      rows.forEach((row) => {
        const existing = draft.accounts.find(
          (a) =>
            a.studentProfile?.rollNo.toLowerCase() === row.roll_no.toLowerCase() ||
            a.email.toLowerCase() === row.email.toLowerCase()
        );
        const hst =
          row.residence_type === 'hosteler'
            ? draft.hostels.find((h) => h.hostelType === (row.gender === 'female' ? 'girls' : 'boys'))
            : null;

        if (!existing) {
          const uid = `usr-csv-${row.roll_no.toLowerCase()}`;
          draft.accounts.push({
            id: uid,
            email: row.email,
            fullName: row.full_name,
            phone: row.parent_phone,
            boundDeviceId: null,
            isDemo: true,
            roles: [{ id: `r-${uid}`, userId: uid, role: 'student', isActive: true }],
            studentProfile: {
              userId: uid,
              rollNo: row.roll_no,
              departmentId: targetDept?.id ?? 'dept-cse',
              branchCode: row.branch_code || defaultBranchCode,
              classId: 'cls-cse-1a',
              semester: row.semester,
              section: row.section,
              residenceType: row.residence_type,
              gender: row.gender,
              hostelId: hst?.id ?? null,
              hostelName: hst?.name ?? null,
              roomNo: hst ? 'TBD-101' : null,
              parentName: `Guardian of ${row.full_name}`,
              parentPhone: row.parent_phone || '+91 94180 00000',
              parentUserId: null,
              cgpa: 7.5,
              sgpa: 7.5,
              backlogs: 0,
              examHall: 'TBD',
              examSeat: 'TBD',
            },
          });
          if (!isLive) outcome.addedCount += 1;
        } else if (duplicateMode === 'update' && existing.studentProfile) {
          existing.fullName = row.full_name;
          existing.phone = row.parent_phone || existing.phone;
          existing.studentProfile.branchCode = row.branch_code || defaultBranchCode;
          existing.studentProfile.semester = row.semester;
          existing.studentProfile.section = row.section;
          existing.studentProfile.residenceType = row.residence_type;
          existing.studentProfile.gender = row.gender;
          existing.studentProfile.hostelId = hst?.id ?? null;
          existing.studentProfile.hostelName = hst?.name ?? null;
          existing.studentProfile.parentPhone = row.parent_phone || existing.studentProfile.parentPhone;
          if (!isLive) outcome.updatedCount += 1;
        } else if (!isLive) {
          outcome.skippedCount += 1;
        }
      });
    });

    if (isLive && outcome.addedCount === 0 && outcome.updatedCount === 0 && outcome.skippedCount === 0 && outcome.failedRows.length > 0) {
      return { ok: false, error: outcome.failedRows[0].message };
    }

    return {
      ok: true,
      outcome,
      message: `${outcome.addedCount} Added • ${outcome.updatedCount} Updated • ${outcome.skippedCount} Skipped`,
    };
  };

  const handleImportValidStaff = async (
    rows: ParsedFacultyStaffRow[],
    targetDeptId: string,
    duplicateMode: DuplicateImportMode,
    onStep: (label: string) => void
  ): Promise<SaveResult & { outcome?: BulkImportOutcome }> => {
    const defaultDept = snapshot.departments.find((d) => d.id === targetDeptId) ?? snapshot.departments[0];
    const defaultBranchCode = defaultDept?.code ?? 'CSE';
    const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

    let outcome: BulkImportOutcome = {
      addedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      failedRows: [],
      defaultPassword: isLive ? 'Hiet@2026' : undefined,
    };

    if (isLive) {
      const payloadUsers = rows.map((row) => ({
        entity_type: 'staff' as const,
        employee_code: row.employee_id,
        full_name: row.full_name,
        email: row.email,
        phone: row.phone || null,
        gender: row.gender,
        roles: row.roles,
        branch_code: row.branch_code || defaultBranchCode,
        hostel_name: row.hostel_name || null,
        designation: row.designation || null,
      }));
      const res = await callProvisionEdgeFunction(
        { duplicateMode, defaultBranchCode, users: payloadUsers },
        onStep
      );
      if (!res.ok) return { ok: false, error: res.error };
      outcome = res.outcome;
    } else {
      onStep('Step 4/4: Updating preview roster...');
    }

    campusService.mutate((draft) => {
      rows.forEach((row) => {
        const matchedDept = row.branch_code
          ? draft.departments.find((d) => d.code.toLowerCase() === row.branch_code.toLowerCase()) ?? defaultDept
          : defaultDept;

        const existing = draft.accounts.find(
          (a) =>
            a.email.toLowerCase() === row.email.toLowerCase() ||
            (a.employeeCode && a.employeeCode.toLowerCase() === row.employee_id.toLowerCase())
        );

        const userId = existing?.id ?? `usr-stf-${row.employee_id.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
        const builtRoles = row.roles.map((role, idx) => {
          const needsDept = role === 'faculty' || role === 'hod' || role === 'class_incharge';
          const needsHostel = role === 'warden' && Boolean(row.matched_hostel_id);
          const hostelObj = needsHostel
            ? draft.hostels.find((h) => h.id === row.matched_hostel_id) ?? null
            : null;
          return {
            id: `r-${userId}-${role}-${idx}`,
            userId,
            role,
            departmentId: needsDept ? matchedDept?.id ?? null : null,
            departmentCode: needsDept ? matchedDept?.code ?? null : null,
            hostelId: hostelObj?.id ?? null,
            hostelName: hostelObj?.name ?? null,
            hostelType: hostelObj?.hostelType ?? null,
            isActive: true,
          };
        });

        if (!existing) {
          draft.accounts.push({
            id: userId,
            email: row.email,
            fullName: row.full_name,
            employeeCode: row.employee_id,
            phone: row.phone || '+91 94180 00000',
            boundDeviceId: null,
            isDemo: true,
            roles: builtRoles,
            studentProfile: null,
          });
          if (!isLive) outcome.addedCount += 1;
        } else if (duplicateMode === 'update') {
          existing.fullName = row.full_name;
          existing.employeeCode = row.employee_id;
          existing.phone = row.phone || existing.phone;
          existing.roles = builtRoles;
          if (!isLive) outcome.updatedCount += 1;
        } else if (!isLive) {
          outcome.skippedCount += 1;
        }
      });
    });

    if (isLive && outcome.addedCount === 0 && outcome.updatedCount === 0 && outcome.skippedCount === 0 && outcome.failedRows.length > 0) {
      return { ok: false, error: outcome.failedRows[0].message };
    }

    return {
      ok: true,
      outcome,
      message: `${outcome.addedCount} Added • ${outcome.updatedCount} Updated • ${outcome.skippedCount} Skipped`,
    };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Admin Governance Console"
        subtitle="Manage Departments, Boys/Girls Hostels, Campus Zones, Multi-Role Matrix, Device Reset & Bulk CSV"
        badge="ADMIN SETUP"
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              campusService.resetDemoStore();
              pushToast('Seed Data Restored', 'Reset campus data to clean institutional defaults.', 'info');
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Seed Snapshot
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'masters', label: 'Departments, Hostels & Zones', icon: Building2 },
          { id: 'roles', label: 'Multi-Role Assignment Matrix', icon: Users },
          { id: 'devices', label: 'Lost Phone Device ID Reset', icon: Cpu },
          { id: 'csv', label: 'Bulk CSV Student Import', icon: Upload },
          { id: 'security', label: '2FA, Flags & Error Health', icon: ShieldCheck },
        ].map((tab) => (
          <Button
            key={tab.id}
            type="button"
            size="sm"
            variant={activeTab === tab.id ? 'primary' : 'outline'}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
          >
            <tab.icon className="w-3.5 h-3.5" /> {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'masters' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
              Departments & Hostels (Gender-Isolated)
            </h2>
            <div className="space-y-2">
              {snapshot.departments.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16]">
                      <span className="font-mono text-[#172A46] mr-2">{d.code}</span>
                      {d.name}
                    </p>
                  </div>
                  <Badge tone="navy">Est. {d.establishedYear}</Badge>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2">
                <Input
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  placeholder="Code (IT)"
                />
                <Input
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Full Department Name"
                />
              </div>
              <SaveActionBar
                guardKey="admin-setup"
                label="Save Setup"
                isDirty={Boolean(newDeptCode.trim() || newDeptName.trim())}
                disabled={!newDeptCode.trim() || !newDeptName.trim()}
                isPreviewMode={isPreviewMode}
                onSave={handleAddDepartment}
              />
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <p className="text-[11px] font-bold uppercase text-[#475569]">Registered Hostels</p>
              {snapshot.hostels.map((h) => (
                <div key={h.id} className="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16]">{h.name}</p>
                    <p className="font-mono text-[10px] text-[#475569]">
                      Code: {h.code} • Capacity: {h.capacity}
                    </p>
                  </div>
                  <Badge tone={h.hostelType === 'girls' ? 'navy' : 'black'}>
                    {h.hostelType.toUpperCase()} ONLY
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
              Geofenced Campus Zones (Lat/Lng/Radius)
            </h2>
            {snapshot.campusZones.map((z) => (
              <div key={z.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#090D16]">{z.name}</p>
                  <p className="font-mono text-[10px] text-[#475569]">
                    {z.latitude.toFixed(5)}, {z.longitude.toFixed(5)} • Radius {z.radiusMeters}m
                  </p>
                </div>
                <Badge tone="neutral">{z.zoneType}</Badge>
              </div>
            ))}
          </Card>
        </div>
      )}

      {activeTab === 'roles' && (
        <Card className="p-5 space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-[#090D16]">
              Staff Multi-Role Assignment Matrix
            </h2>
            <p className="text-[11px] text-[#475569]">
              A single teacher can simultaneously hold Faculty + HOD + Class In-Charge + Boys/Girls Warden permissions.
            </p>
          </div>
          <div className="space-y-3">
            {staffAccounts.map((staff) => (
              <div key={staff.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16]">{staff.fullName}</p>
                    <p className="font-mono text-[11px] text-[#475569]">
                      {staff.employeeCode} • {staff.email}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {staff.roles.map((r) => (
                      <Badge key={r.id} tone="navy">
                        {ROLE_LABELS[r.role]}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80">
                  {(['faculty', 'hod', 'class_incharge', 'warden', 'admin'] as AppRole[]).map((roleOption) => {
                    const effectiveRoles = stagedRoles[staff.id] ?? staff.roles.map((r) => r.role);
                    const hasIt = effectiveRoles.includes(roleOption);
                    return (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => toggleStaffRole(staff.id, roleOption)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          hasIt
                            ? 'bg-[#0A192F] text-white border-[#0A192F] dark:bg-white dark:text-[#090B10] dark:border-white'
                            : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#0A192F]'
                        }`}
                      >
                        {hasIt ? '✓ ' : '+ '}
                        {ROLE_LABELS[roleOption]}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <SaveActionBar
            sticky
            guardKey="admin-roles"
            label="Save Roles"
            isDirty={Object.keys(stagedRoles).length > 0}
            disabled={Object.keys(stagedRoles).length === 0}
            summary={Object.keys(stagedRoles).length > 0 ? `${Object.keys(stagedRoles).length} staff updated` : undefined}
            isPreviewMode={isPreviewMode}
            onSave={handleSaveRoles}
          />
        </Card>
      )}

      {activeTab === 'devices' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Student Single-Device Anti-Proxy Lock Registry
              </h2>
              <p className="text-[11px] text-[#475569]">
                Reset a student's bound Device ID only after verifying a lost or replaced smartphone.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedDevices.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    selectedDevices.forEach((uid) => campusService.resetBoundDeviceId(uid));
                    pushToast('Bulk Device Reset', `Cleared bound devices for ${selectedDevices.length} students.`, 'success');
                    setSelectedDevices([]);
                  }}
                >
                  Reset Selected ({selectedDevices.length})
                </Button>
              )}
              <Badge tone="navy">
                <ShieldCheck className="w-3 h-3" /> 1 Student / Phone Policy
              </Badge>
            </div>
          </div>
          <div className="space-y-2.5">
            {studentAccounts.map((st) => {
              const checked = selectedDevices.includes(st.id);
              return (
                <div
                  key={st.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    {st.boundDeviceId && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedDevices((prev) =>
                            prev.includes(st.id) ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                          )
                        }
                        className="text-[#0A192F] cursor-pointer"
                        aria-label={`Select ${st.fullName}`}
                      >
                        {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                      </button>
                    )}
                    <div>
                      <p className="text-xs font-extrabold text-[#090D16]">{st.fullName}</p>
                      <p className="font-mono text-[11px] text-[#475569]">
                        {st.studentProfile?.rollNo} • Device:{' '}
                        <span className="font-bold text-[#090D16]">
                          {st.boundDeviceId ?? 'Unbound (Ready for first scan)'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={stagedDeviceResets.includes(st.id) ? 'danger' : st.boundDeviceId ? 'outline' : 'ghost'}
                    disabled={!st.boundDeviceId}
                    onClick={() => {
                      setStagedDeviceResets((prev) =>
                        prev.includes(st.id) ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                      );
                    }}
                  >
                    {stagedDeviceResets.includes(st.id) ? 'Queued for Reset' : 'Mark for Reset'}
                  </Button>
                </div>
              );
            })}
          </div>
          <SaveActionBar
            sticky
            guardKey="device-resets"
            label={
              stagedDeviceResets.length > 0
                ? `Confirm & Save Reset (${stagedDeviceResets.length})`
                : 'Confirm & Save Reset'
            }
            isDirty={stagedDeviceResets.length > 0}
            disabled={stagedDeviceResets.length === 0}
            isPreviewMode={isPreviewMode}
            onSave={handleSaveDeviceResets}
          />
        </Card>
      )}

      {activeTab === 'csv' && (
        <BulkStudentImportCard
          departments={snapshot.departments}
          hostels={snapshot.hostels}
          isPreviewMode={isPreviewMode}
          onEnsureAuthorized={(actionLabel) => ensureStepUp(actionLabel)}
          onImportValidRows={handleImportValidStudents}
          onImportStaffRows={handleImportValidStaff}
        />
      )}

      {activeTab === 'security' && (
        <div className="space-y-5">
          <TwoFactorSetupCard />
          <ActiveDevicesCard />
          <AuditLogViewerCard />

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <div>
                <h2 className="text-sm font-extrabold text-[#090D16]">Feature Flags (Instant Kill-Switch)</h2>
                <p className="text-[11px] text-[#475569]">
                  Instant switches to turn individual campus modules on or off safely.
                </p>
              </div>
              <Badge tone="navy">{Object.values(flagsState).filter(Boolean).length} Active</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FEATURE_FLAGS_META.map((flag) => {
                const enabled = flagsState[flag.key] ?? flag.defaultEnabled;
                return (
                  <div
                    key={flag.key}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#090D16]">{flag.label}</p>
                      <p className="text-[10px] text-[#475569] mt-0.5">{flag.description}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={enabled ? 'primary' : 'outline'}
                      onClick={() => void handleToggleFlag(flag.key, !enabled)}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <h2 className="text-sm font-extrabold text-[#090D16]">Recent Error Tracker Buffer</h2>
              <Badge tone={getCapturedErrors().length === 0 ? 'safe' : 'pending'}>
                {getCapturedErrors().length} Events
              </Badge>
            </div>
            {getCapturedErrors().length === 0 ? (
              <p className="text-xs text-[#475569]">No runtime errors captured in this session.</p>
            ) : (
              getCapturedErrors().slice(0, 6).map((err) => (
                <div key={err.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                  <p className="font-mono text-[10px] font-bold text-[#DC2626]">
                    {err.source} • {err.route} • {err.id}
                  </p>
                  <p className="text-[#090D16] mt-0.5">{err.message}</p>
                </div>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminSetupPage;
