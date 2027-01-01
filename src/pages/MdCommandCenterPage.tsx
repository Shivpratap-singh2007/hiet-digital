import React, { useState } from 'react';
import {
  Activity,
  Users,
  UserCheck,
  MapPin,
  Radio,
  Megaphone,
  Cpu,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { campusService } from '@/services/campusService';
import { getExternalAdapterStatuses } from '@/services/adapters/externalAdapters';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  ChartSummary,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonBlock,
  StatCard,
  Textarea,
} from '@/components/ui/Primitives';

export const MdCommandCenterPage: React.FC = () => {
  const { user } = useAuth();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeUrgent, setNoticeUrgent] = useState(true);
  const [noticeScope, setNoticeScope] = useState<'all' | 'department' | 'hostel'>('all');

  if (isLoading || !snapshot) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-20" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      </div>
    );
  }

  const allStudents = snapshot.accounts.filter((a) => a.studentProfile);
  const studentsOnCampusNow = snapshot.studentPresence.filter((p) => p.onCampus);
  const teachersInCollegeToday = snapshot.facultyPresence.filter((f) => f.inCollege);
  const overdueHostelCount = snapshot.hostelOutpasses.filter((o) => o.isOverdue).length;
  const openUrgentComplaints = snapshot.complaints.filter(
    (c) => c.status !== 'resolved' && c.priority === 'urgent'
  ).length;
  const adapters = getExternalAdapterStatuses();

  const handlePublishBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;

    campusService.publishNotice({
      title: noticeTitle,
      body: noticeBody,
      audienceScope: noticeScope,
      targetLabel: noticeScope === 'all' ? 'All HIET Campus' : noticeScope.toUpperCase(),
      isEmergency: noticeUrgent,
      publishedByName: user?.fullName ?? 'Executive Office',
    });
    pushToast('Institutional Broadcast Published', noticeTitle, 'success');
    setNoticeTitle('');
    setNoticeBody('');
    setBroadcastOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="MD & Principal Live Command Center"
        subtitle="Real-time institutional telemetry: student zone occupancy, faculty attendance, & compliance"
        badge="LIVE REALTIME"
        actions={
          <Button type="button" variant="dark" onClick={() => setBroadcastOpen(true)}>
            <Megaphone className="w-4 h-4" /> Issue Institutional Broadcast
          </Button>
        }
      />

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Students Present Today"
          value={`${studentsOnCampusNow.length} / ${allStudents.length}`}
          tone="navy"
          badge="QR + Gate Verified"
          subtext="Battery-safe zone check-ins active"
          icon={Users}
        />
        <StatCard
          label="Teachers In College Today"
          value={`${teachersInCollegeToday.length} / ${snapshot.facultyPresence.length}`}
          tone="safe"
          badge="IST Marked"
          subtext="Departmental teaching strength live"
          icon={UserCheck}
        />
        <StatCard
          label="Students On Campus Now"
          value={studentsOnCampusNow.length}
          tone="black"
          badge="6 Campus Zones"
          subtext="Academic, Library, Canteen, Ground, Hostels"
          icon={Activity}
        />
        <StatCard
          label="Urgent Flags"
          value={overdueHostelCount + openUrgentComplaints}
          tone={overdueHostelCount + openUrgentComplaints > 0 ? 'critical' : 'safe'}
          badge={`${overdueHostelCount} Overdue Pass`}
          subtext={`${openUrgentComplaints} urgent grievance tickets`}
          icon={AlertCircle}
        />
      </div>

      {/* Live Zone Occupancy & Compliance Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Live Zone Occupancy Distribution
          </h2>
          <div className="space-y-3">
            {snapshot.campusZones.map((zone) => {
              const count = studentsOnCampusNow.filter((p) => p.zoneId === zone.id).length;
              const pct =
                studentsOnCampusNow.length > 0
                  ? Math.round((count / studentsOnCampusNow.length) * 100)
                  : 0;
              return (
                <div key={zone.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#090D16]">{zone.name}</span>
                    <span className="font-mono text-[#475569]">
                      {count} students ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 border border-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {(() => {
            const ranked = snapshot.campusZones
              .map((z) => ({
                name: z.name,
                count: studentsOnCampusNow.filter((p) => p.zoneId === z.id).length,
              }))
              .sort((a, b) => b.count - a.count);
            const top = ranked[0];
            const summaryText =
              studentsOnCampusNow.length === 0
                ? 'No students are checked into campus zones yet today.'
                : `${studentsOnCampusNow.length} student(s) are currently checked in across ${ranked.filter((r) => r.count > 0).length} zone(s); ${top.name} holds the largest group (${top.count}).`;
            return <ChartSummary text={summaryText} />;
          })()}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Attendance Compliance Health Breakdown
          </h2>
          {(() => {
            const buckets = { safe: 0, risk: 0 };
            allStudents.forEach((st) => {
              const sums = campusService.getStudentAttendance(st.id);
              const anyLow = sums.some((s) => s.effectivePercentage < 75);
              if (anyLow) buckets.risk += 1;
              else buckets.safe += 1;
            });
            const total = Math.max(1, allStudents.length);
            const safePct = Math.round((buckets.safe / total) * 100);
            const riskPct = Math.round((buckets.risk / total) * 100);
            return (
              <div className="space-y-4 pt-1">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-[#090D16]">All Subjects ≥ 75% (HPTU Compliant)</span>
                    <span className="font-mono font-bold text-[#059669]">
                      {buckets.safe} ({safePct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full w-full bg-[#059669] rounded-full origin-left transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, safePct / 100))})` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-[#090D16]">At-Risk (≥1 Subject Below 75%)</span>
                    <span className="font-mono font-bold text-[#DC2626]">
                      {buckets.risk} ({riskPct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full w-full bg-[#DC2626] rounded-full origin-left transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, riskPct / 100))})` }}
                    />
                  </div>
                </div>
                <ChartSummary
                  text={`${safePct}% of tracked students meet the 75% threshold in every subject; ${buckets.risk} student(s) need follow-up in at least one course.`}
                />
              </div>
            );
          })()}
        </Card>
      </div>

      {/* Campus Zone Presence Grid */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#059669] animate-pulse" />
              <h2 className="text-sm font-extrabold text-[#090D16]">
                Battery-Safe Campus Zone Live Presence
              </h2>
            </div>
            <p className="text-[11px] text-[#475569] mt-0.5">
              Updated automatically from classroom QR scans, hostel roll calls, gate passes & foreground zone check-ins
            </p>
          </div>
          <Badge tone="navy">Asia/Kolkata IST</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {snapshot.campusZones.map((zone) => {
            const occupants = studentsOnCampusNow.filter((p) => p.zoneId === zone.id);
            return (
              <div
                key={zone.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0A192F]" />
                      <h3 className="text-xs font-extrabold text-[#090D16]">{zone.name}</h3>
                    </div>
                    <p className="font-mono text-[10px] text-[#475569] mt-0.5">
                      Radius {zone.radiusMeters}m • {zone.zoneType.toUpperCase()}
                    </p>
                  </div>
                  <span className="font-mono text-lg font-extrabold text-[#0A192F]">
                    {occupants.length}
                  </span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200/80 space-y-1">
                  {occupants.length === 0 ? (
                    <p className="text-[11px] text-slate-400">No active occupants checked in.</p>
                  ) : (
                    occupants.slice(0, 3).map((occ) => (
                      <div key={occ.studentUserId} className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#090D16] truncate">{occ.studentName}</span>
                        <span className="font-mono text-[10px] text-[#475569] shrink-0">
                          {occ.source}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Faculty Presence & External Adapter Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5">
            Faculty Daily Campus Presence
          </h2>
          <div className="space-y-2.5">
            {snapshot.facultyPresence.map((fp) => (
              <div
                key={fp.facultyUserId}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-extrabold text-[#090D16]">{fp.facultyName}</p>
                  <p className="font-mono text-[11px] text-[#475569]">
                    Dept: {fp.departmentCode} • Check-In: {fp.checkedInAt}
                  </p>
                </div>
                <Badge tone={fp.inCollege ? 'safe' : 'critical'}>
                  {fp.inCollege ? 'In College' : 'Off Campus'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-[#0A192F]" /> External Adapter & Telemetry Readiness
            </h2>
            <Badge tone="neutral">Honest Integration Status</Badge>
          </div>
          <div className="space-y-2">
            {adapters.map((adp) => (
              <div
                key={adp.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-bold text-[#090D16]">{adp.name}</p>
                  <p className="font-mono text-[10px] text-[#475569]">{adp.endpointHint}</p>
                </div>
                <Badge tone={adp.status === 'configured_live' ? 'safe' : 'pending'}>
                  {adp.statusLabel}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Broadcast Modal */}
      <Modal
        isOpen={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        title="Publish Official Institutional Circular"
        subtitle="Delivers immediately across all campus dashboards & notice boards"
      >
        <form onSubmit={handlePublishBroadcast} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold text-[#090D16] mb-1">Circular Title</label>
            <Input
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="e.g. Heavy Rain Holiday Declaration / End-Sem Notice"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#090D16] mb-1">Audience Scope</label>
            <Select
              value={noticeScope}
              onChange={(e) => setNoticeScope(e.target.value as 'all' | 'department' | 'hostel')}
            >
              <option value="all">All HIET Students, Faculty & Parents</option>
              <option value="department">CSE Department</option>
              <option value="hostel">Residential Hostels Only</option>
            </Select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#090D16] mb-1">Notice Details</label>
            <Textarea
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder="Enter official circular instructions..."
              required
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-[#090D16]">
            <input
              type="checkbox"
              checked={noticeUrgent}
              onChange={(e) => setNoticeUrgent(e.target.checked)}
              className="rounded border-slate-300"
            />
            Mark as Emergency Priority Broadcast
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBroadcastOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="dark">
              Publish Broadcast
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
