import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { RoleGuard } from '@/routes/RoleGuard';
import { ResidenceGuard } from '@/routes/ResidenceGuard';
import { AdminAccessGateway } from '@/components/auth/AdminAccessGateway';
import { SkeletonBlock } from '@/components/ui/Primitives';
import { lazyWithRetry } from '@/utils/lazyWithRetry';

import { LoginPage } from '@/pages/LoginPage';

// Lazy-loaded role dashboards and modules with loop-safe chunk recovery
const DashboardRouterPage = lazyWithRetry(() =>
  import('@/pages/DashboardRouterPage').then((m) => ({ default: m.DashboardRouterPage }))
);
const MdCommandCenterPage = lazyWithRetry(() =>
  import('@/pages/MdCommandCenterPage').then((m) => ({ default: m.MdCommandCenterPage }))
);
const AdminSetupPage = lazyWithRetry(() =>
  import('@/pages/AdminSetupPage').then((m) => ({ default: m.default ?? m.AdminSetupPage }))
);
const ResetPasswordPage = lazyWithRetry(() =>
  import('@/pages/ResetPasswordPage').then((m) => ({ default: m.default ?? m.ResetPasswordPage }))
);
const ParentPortalPage = lazyWithRetry(() =>
  import('@/pages/ParentPortalPage').then((m) => ({ default: m.ParentPortalPage }))
);
const IdCardPage = lazyWithRetry(() =>
  import('@/pages/modules/IdCardPage').then((m) => ({ default: m.IdCardPage }))
);
const AttendancePage = lazyWithRetry(() =>
  import('@/pages/modules/AttendancePage').then((m) => ({ default: m.AttendancePage }))
);
const RiskCompliancePage = lazyWithRetry(() =>
  import('@/pages/modules/RiskCompliancePage').then((m) => ({ default: m.RiskCompliancePage }))
);
const AcademicsHubPage = lazyWithRetry(() =>
  import('@/pages/modules/AcademicsHubPage').then((m) => ({ default: m.AcademicsHubPage }))
);
const TimetablePage = lazyWithRetry(() =>
  import('@/pages/modules/TimetablePage').then((m) => ({ default: m.TimetablePage }))
);
const SyllabusPage = lazyWithRetry(() =>
  import('@/pages/modules/SyllabusPage').then((m) => ({ default: m.SyllabusPage }))
);
const PyqsPage = lazyWithRetry(() =>
  import('@/pages/modules/PyqsPage').then((m) => ({ default: m.PyqsPage }))
);
const AssignmentsPage = lazyWithRetry(() =>
  import('@/pages/modules/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage }))
);
const HptuCalculatorPage = lazyWithRetry(() =>
  import('@/pages/modules/HptuCalculatorPage').then((m) => ({ default: m.HptuCalculatorPage }))
);
const ResultsPage = lazyWithRetry(() =>
  import('@/pages/modules/ResultsPage').then((m) => ({ default: m.ResultsPage }))
);
const DoubtsPage = lazyWithRetry(() =>
  import('@/pages/modules/DoubtsPage').then((m) => ({ default: m.DoubtsPage }))
);
const TransportPage = lazyWithRetry(() =>
  import('@/pages/modules/TransportPage').then((m) => ({ default: m.TransportPage }))
);
const MessPage = lazyWithRetry(() =>
  import('@/pages/modules/MessPage').then((m) => ({ default: m.MessPage }))
);
const CanteenPage = lazyWithRetry(() =>
  import('@/pages/modules/CanteenPage').then((m) => ({ default: m.CanteenPage }))
);
const AdmitCardPage = lazyWithRetry(() =>
  import('@/pages/modules/AdmitCardPage').then((m) => ({ default: m.AdmitCardPage }))
);
const ExamSeatingPage = lazyWithRetry(() =>
  import('@/pages/modules/ExamSeatingPage').then((m) => ({ default: m.ExamSeatingPage }))
);
const FeesPage = lazyWithRetry(() =>
  import('@/pages/modules/FeesPage').then((m) => ({ default: m.FeesPage }))
);
const NoDuesPage = lazyWithRetry(() =>
  import('@/pages/modules/NoDuesPage').then((m) => ({ default: m.NoDuesPage }))
);
const PlacementsPage = lazyWithRetry(() =>
  import('@/pages/modules/PlacementsPage').then((m) => ({ default: m.PlacementsPage }))
);
const ResumeAtsPage = lazyWithRetry(() =>
  import('@/pages/modules/ResumeAtsPage').then((m) => ({ default: m.ResumeAtsPage }))
);
const InterviewBankPage = lazyWithRetry(() =>
  import('@/pages/modules/InterviewBankPage').then((m) => ({ default: m.InterviewBankPage }))
);
const AlumniPage = lazyWithRetry(() =>
  import('@/pages/modules/AlumniPage').then((m) => ({ default: m.AlumniPage }))
);
const GatePassPage = lazyWithRetry(() =>
  import('@/pages/modules/GatePassPage').then((m) => ({ default: m.GatePassPage }))
);
const HostelPage = lazyWithRetry(() =>
  import('@/pages/modules/HostelPage').then((m) => ({ default: m.HostelPage }))
);
const HealthLeavePage = lazyWithRetry(() =>
  import('@/pages/modules/HealthLeavePage').then((m) => ({ default: m.HealthLeavePage }))
);
const SecurityGatePage = lazyWithRetry(() =>
  import('@/pages/modules/SecurityGatePage').then((m) => ({ default: m.SecurityGatePage }))
);
const ComplaintsPage = lazyWithRetry(() =>
  import('@/pages/modules/ComplaintsPage').then((m) => ({ default: m.ComplaintsPage }))
);
const MaintenancePage = lazyWithRetry(() =>
  import('@/pages/modules/MaintenancePage').then((m) => ({ default: m.MaintenancePage }))
);
const LostFoundPage = lazyWithRetry(() =>
  import('@/pages/modules/LostFoundPage').then((m) => ({ default: m.LostFoundPage }))
);
const AchievementsPage = lazyWithRetry(() =>
  import('@/pages/modules/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const LibraryPage = lazyWithRetry(() =>
  import('@/pages/modules/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const EventsPage = lazyWithRetry(() =>
  import('@/pages/modules/EventsPage').then((m) => ({ default: m.EventsPage }))
);
const GalleryPage = lazyWithRetry(() =>
  import('@/pages/modules/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const NoticesPage = lazyWithRetry(() =>
  import('@/pages/modules/NoticesPage').then((m) => ({ default: m.NoticesPage }))
);

const PageFallback: React.FC = () => (
  <div className="space-y-4">
    <SkeletonBlock className="h-16 w-full" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <SkeletonBlock className="h-28" />
      <SkeletonBlock className="h-28" />
      <SkeletonBlock className="h-28" />
    </div>
  </div>
);

const LoginRedirectGate: React.FC = () => {
  const { user } = useAuth();
  if (user) return <Navigate to="/app/dashboard" replace />;
  return <LoginPage />;
};

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginRedirectGate />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route
            path="/app"
            element={
              <RoleGuard>
                <AppShell />
              </RoleGuard>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardRouterPage />} />

            {/* Governance & Role Portals */}
            <Route
              path="command-center"
              element={
                <RoleGuard allowedRoles={['md', 'principal', 'admin']}>
                  <MdCommandCenterPage />
                </RoleGuard>
              }
            />
            <Route
              path="admin-setup"
              element={
                <RoleGuard allowedRoles={['admin', 'principal']}>
                  <AdminAccessGateway>
                    <AdminSetupPage />
                  </AdminAccessGateway>
                </RoleGuard>
              }
            />
            <Route
              path="parent-portal"
              element={
                <RoleGuard allowedRoles={['parent', 'admin', 'md', 'principal']}>
                  <ParentPortalPage />
                </RoleGuard>
              }
            />

            {/* Core Identity & Academics (01, 04-12) */}
            <Route path="id-card" element={<IdCardPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="risk-compliance" element={<RiskCompliancePage />} />
            <Route path="academics" element={<AcademicsHubPage />} />
            <Route path="timetable" element={<TimetablePage />} />
            <Route path="syllabus" element={<SyllabusPage />} />
            <Route path="pyqs" element={<PyqsPage />} />
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="hptu-calculator" element={<HptuCalculatorPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="doubts" element={<DoubtsPage />} />

            {/* Logistics & Exams (13-20) */}
            <Route path="transport" element={<TransportPage />} />
            <Route path="mess" element={<MessPage />} />
            <Route path="canteen" element={<CanteenPage />} />
            <Route path="admit-card" element={<AdmitCardPage />} />
            <Route path="exam-seating" element={<ExamSeatingPage />} />
            <Route path="fees" element={<FeesPage />} />
            <Route path="no-dues" element={<NoDuesPage />} />

            {/* Career, Security, Hostel & Health (24-31) */}
            <Route path="placements" element={<PlacementsPage />} />
            <Route path="resume-ats" element={<ResumeAtsPage />} />
            <Route path="interview-bank" element={<InterviewBankPage />} />
            <Route path="alumni" element={<AlumniPage />} />
            <Route path="gate-pass" element={<GatePassPage />} />
            <Route
              path="hostel"
              element={
                <ResidenceGuard>
                  <HostelPage />
                </ResidenceGuard>
              }
            />
            <Route path="health-leave" element={<HealthLeavePage />} />
            <Route path="security-gate" element={<SecurityGatePage />} />

            {/* Campus Life (33-40) */}
            <Route path="complaints" element={<ComplaintsPage />} />
            <Route path="maintenance" element={<MaintenancePage />} />
            <Route path="lost-found" element={<LostFoundPage />} />
            <Route path="achievements" element={<AchievementsPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="gallery" element={<GalleryPage />} />
            <Route path="notices" element={<NoticesPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
