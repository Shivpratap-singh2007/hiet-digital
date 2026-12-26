import React, { useState } from 'react';
import {
  Building2,
  CheckSquare,
  Cpu,
  Upload,
  Plus,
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
import { BulkStudentImportCard } from '@/components/admin/BulkStudentImportCard';
import { TwoFactorSetupCard } from '@/components/auth/TwoFactorSetupCard';
import { ActiveDevicesCard } from '@/components/auth/ActiveDevicesCard';
import { AuditLogViewerCard } from '@/components/auth/AuditLogViewerCard';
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
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminSetupTab>(initialTab);
  const [flagsState, setFlagsState] = useState<Record<string, boolean>>(() => getAllFeatureFlags());
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [selectedDevices, setSelectedDevices] = useState<string[]>([]);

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

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptCode.trim() || !newDeptName.trim()) return;
    campusService.mutate((draft) => {
      draft.departments.push({
        id: `dept-${newDeptCode.toLowerCase()}`,
        code: newDeptCode.toUpperCase(),
        name: newDeptName,
        establishedYear: 2026,
      });
    });
    pushToast('Department Added', `${newDeptCode.toUpperCase()} added to Master Registry.`, 'success');
    setNewDeptCode('');
    setNewDeptName('');
  };

  const toggleStaffRole = (userId: string, role: AppRole) => {
    campusService.mutate((draft) => {
      const target = draft.accounts.find((a) => a.id === userId);
      if (!target) return;
      const existing = target.roles.find((r) => r.role === role);
      if (existing) {
        if (target.roles.length === 1) return; // keep minimum 1 role
        target.roles = target.roles.filter((r) => r.role !== role);
      } else {
        target.roles.push({
          id: `r-${Date.now()}`,
          userId,
          role,
          departmentId: 'dept-cse',
          departmentCode: 'CSE',
          hostelId: role === 'warden' ? 'hst-boys-b' : null,
          hostelName: role === 'warden' ? 'Boys Hostel Block B' : null,
          hostelType: role === 'warden' ? 'boys' : null,
          isActive: true,
        });
      }
    });
    pushToast('Role Matrix Updated', `Updated ${ROLE_LABELS[role]} assignment.`, 'success');
  };

  const handleImportValidStudents = (rows: ParsedStudentCsvRow[], targetDeptId: string) => {
    const targetDept = snapshot.departments.find((d) => d.id === targetDeptId) ?? snapshot.departments[0];
    campusService.mutate((draft) => {
      rows.forEach((row) => {
        const exists = draft.accounts.some(
          (a) => a.studentProfile?.rollNo.toLowerCase() === row.roll_no.toLowerCase()
        );
        if (!exists) {
          const uid = `usr-csv-${row.roll_no.toLowerCase()}`;
          const hst =
            row.residence_type === 'hosteler'
              ? draft.hostels.find((h) => h.hostelType === (row.gender === 'female' ? 'girls' : 'boys'))
              : null;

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
              branchCode: row.branch_code || targetDept?.code || 'CSE',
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
              examHall: 'Block A • Examination Hall 1',
              examSeat: 'Desk D-4',
            },
          });
        }
      });
    });

    pushToast(
      'Bulk Student Import Complete',
      `Imported ${rows.length} valid ${rows.length === 1 ? 'student' : 'students'} into ${targetDept?.code ?? 'CSE'}.`,
      'success'
    );
  };

  const handleImportValidStaff = async (rows: ParsedFacultyStaffRow[], targetDeptId: string) => {
    const defaultDept = snapshot.departments.find((d) => d.id === targetDeptId) ?? snapshot.departments[0];
    let liveSynced = 0;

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

        if (existing) {
          existing.fullName = row.full_name;
          existing.email = row.email;
          existing.employeeCode = row.employee_id;
          existing.phone = row.phone || existing.phone;
          existing.roles = builtRoles;
        } else {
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
        }
      });
    });

    // When signed in live, sync matching existing profiles & multi-role grants into Supabase
    if (isSupabaseConfigured && supabase && user && !user.isDemo) {
      for (const row of rows) {
        const { data: matchedProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', row.email)
          .maybeSingle();
        if (!matchedProfile?.id) continue;

        const targetUserId = String(matchedProfile.id);
        await supabase
          .from('profiles')
          .update({
            full_name: row.full_name,
            employee_code: row.employee_id,
            phone: row.phone || null,
          })
          .eq('id', targetUserId);

        const matchedDept = row.branch_code
          ? snapshot.departments.find((d) => d.code.toLowerCase() === row.branch_code.toLowerCase()) ?? defaultDept
          : defaultDept;

        const roleInserts = row.roles.map((role) => ({
          user_id: targetUserId,
          role,
          department_id: role === 'faculty' || role === 'hod' || role === 'class_incharge' ? matchedDept?.id ?? null : null,
          class_id: null,
          hostel_id: role === 'warden' ? row.matched_hostel_id : null,
          is_active: true,
        }));

        await supabase.from('user_roles').upsert(roleInserts, {
          onConflict: 'user_id,role,department_id,class_id,hostel_id',
          ignoreDuplicates: true,
        });
        liveSynced += 1;
      }
    }

    pushToast(
      'Faculty & Staff Imported',
      liveSynced > 0
        ? `Updated ${rows.length} staff accounts (${liveSynced} synced live to database).`
        : `Added ${rows.length} valid staff ${rows.length === 1 ? 'account' : 'accounts'} to campus roster.`,
      'success'
    );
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

            <form onSubmit={handleAddDepartment} className="grid grid-cols-1 sm:grid-cols-[110px_1fr_auto] gap-2 pt-2 border-t border-[#E2E8F0]">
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
              <Button type="submit" variant="primary" size="md">
                <Plus className="w-4 h-4" /> Add
              </Button>
            </form>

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
                    const hasIt = staff.roles.some((r) => r.role === roleOption);
                    return (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => toggleStaffRole(staff.id, roleOption)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          hasIt
                            ? 'bg-[#0A192F] text-white border-[#0A192F]'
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
                    variant={st.boundDeviceId ? 'danger' : 'outline'}
                    disabled={!st.boundDeviceId}
                    onClick={() => {
                      campusService.resetBoundDeviceId(st.id);
                      pushToast('Device ID Reset', `Cleared bound device for ${st.fullName}.`, 'success');
                    }}
                  >
                    Reset Bound Device
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {activeTab === 'csv' && (
        <BulkStudentImportCard
          departments={snapshot.departments}
          hostels={snapshot.hostels}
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
