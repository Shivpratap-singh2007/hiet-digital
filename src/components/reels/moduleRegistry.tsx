import React, { Suspense, lazy } from 'react';
import { SkeletonBlock } from '@/components/ui/Primitives';

const AdminSetupPage = lazy(() =>
  import('@/pages/AdminSetupPage').then((m) => ({ default: m.AdminSetupPage }))
);

const MODULE_MAP: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  '/app/id-card': lazy(() => import('@/pages/modules/IdCardPage').then((m) => ({ default: m.IdCardPage }))),
  '/app/attendance': lazy(() => import('@/pages/modules/AttendancePage').then((m) => ({ default: m.AttendancePage }))),
  '/app/risk-compliance': lazy(() => import('@/pages/modules/RiskCompliancePage').then((m) => ({ default: m.RiskCompliancePage }))),
  '/app/academics': lazy(() => import('@/pages/modules/AcademicsHubPage').then((m) => ({ default: m.AcademicsHubPage }))),
  '/app/timetable': lazy(() => import('@/pages/modules/TimetablePage').then((m) => ({ default: m.TimetablePage }))),
  '/app/syllabus': lazy(() => import('@/pages/modules/SyllabusPage').then((m) => ({ default: m.SyllabusPage }))),
  '/app/pyqs': lazy(() => import('@/pages/modules/PyqsPage').then((m) => ({ default: m.PyqsPage }))),
  '/app/assignments': lazy(() => import('@/pages/modules/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage }))),
  '/app/hptu-calculator': lazy(() => import('@/pages/modules/HptuCalculatorPage').then((m) => ({ default: m.HptuCalculatorPage }))),
  '/app/results': lazy(() => import('@/pages/modules/ResultsPage').then((m) => ({ default: m.ResultsPage }))),
  '/app/doubts': lazy(() => import('@/pages/modules/DoubtsPage').then((m) => ({ default: m.DoubtsPage }))),
  '/app/transport': lazy(() => import('@/pages/modules/TransportPage').then((m) => ({ default: m.TransportPage }))),
  '/app/mess': lazy(() => import('@/pages/modules/MessPage').then((m) => ({ default: m.MessPage }))),
  '/app/canteen': lazy(() => import('@/pages/modules/CanteenPage').then((m) => ({ default: m.CanteenPage }))),
  '/app/admit-card': lazy(() => import('@/pages/modules/AdmitCardPage').then((m) => ({ default: m.AdmitCardPage }))),
  '/app/exam-seating': lazy(() => import('@/pages/modules/ExamSeatingPage').then((m) => ({ default: m.ExamSeatingPage }))),
  '/app/fees': lazy(() => import('@/pages/modules/FeesPage').then((m) => ({ default: m.FeesPage }))),
  '/app/no-dues': lazy(() => import('@/pages/modules/NoDuesPage').then((m) => ({ default: m.NoDuesPage }))),
  '/app/placements': lazy(() => import('@/pages/modules/PlacementsPage').then((m) => ({ default: m.PlacementsPage }))),
  '/app/resume-ats': lazy(() => import('@/pages/modules/ResumeAtsPage').then((m) => ({ default: m.ResumeAtsPage }))),
  '/app/interview-bank': lazy(() => import('@/pages/modules/InterviewBankPage').then((m) => ({ default: m.InterviewBankPage }))),
  '/app/alumni': lazy(() => import('@/pages/modules/AlumniPage').then((m) => ({ default: m.AlumniPage }))),
  '/app/gate-pass': lazy(() => import('@/pages/modules/GatePassPage').then((m) => ({ default: m.GatePassPage }))),
  '/app/hostel': lazy(() => import('@/pages/modules/HostelPage').then((m) => ({ default: m.HostelPage }))),
  '/app/health-leave': lazy(() => import('@/pages/modules/HealthLeavePage').then((m) => ({ default: m.HealthLeavePage }))),
  '/app/security-gate': lazy(() => import('@/pages/modules/SecurityGatePage').then((m) => ({ default: m.SecurityGatePage }))),
  '/app/complaints': lazy(() => import('@/pages/modules/ComplaintsPage').then((m) => ({ default: m.ComplaintsPage }))),
  '/app/maintenance': lazy(() => import('@/pages/modules/MaintenancePage').then((m) => ({ default: m.MaintenancePage }))),
  '/app/lost-found': lazy(() => import('@/pages/modules/LostFoundPage').then((m) => ({ default: m.LostFoundPage }))),
  '/app/achievements': lazy(() => import('@/pages/modules/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))),
  '/app/library': lazy(() => import('@/pages/modules/LibraryPage').then((m) => ({ default: m.LibraryPage }))),
  '/app/events': lazy(() => import('@/pages/modules/EventsPage').then((m) => ({ default: m.EventsPage }))),
  '/app/gallery': lazy(() => import('@/pages/modules/GalleryPage').then((m) => ({ default: m.GalleryPage }))),
  '/app/notices': lazy(() => import('@/pages/modules/NoticesPage').then((m) => ({ default: m.NoticesPage }))),
  '/app/admin-setup': lazy(() => import('@/pages/AdminSetupPage').then((m) => ({ default: m.AdminSetupPage }))),
  '/app/command-center': lazy(() => import('@/pages/MdCommandCenterPage').then((m) => ({ default: m.MdCommandCenterPage }))),
  '/app/parent-portal': lazy(() => import('@/pages/ParentPortalPage').then((m) => ({ default: m.ParentPortalPage }))),
};

export const DynamicModuleSheetContent: React.FC<{ path: string }> = ({ path }) => {
  const [basePath, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr ?? '');
  const tab = params.get('tab') as 'masters' | 'roles' | 'devices' | 'csv' | 'security' | null;

  if (basePath === '/app/admin-setup') {
    return (
      <Suspense
        fallback={
          <div className="space-y-3">
            <SkeletonBlock className="h-16 w-full" />
            <SkeletonBlock className="h-32 w-full" />
          </div>
        }
      >
        <AdminSetupPage initialTab={tab ?? 'masters'} />
      </Suspense>
    );
  }

  const Component = MODULE_MAP[basePath];
  if (!Component) {
    return (
      <div className="p-6 text-center text-xs text-[#475569]">
        Module route <code className="font-mono font-bold">{path}</code> is not registered.
      </div>
    );
  }
  return (
    <Suspense
      fallback={
        <div className="space-y-3">
          <SkeletonBlock className="h-16 w-full" />
          <SkeletonBlock className="h-32 w-full" />
          <SkeletonBlock className="h-32 w-full" />
        </div>
      }
    >
      <Component />
    </Suspense>
  );
};
