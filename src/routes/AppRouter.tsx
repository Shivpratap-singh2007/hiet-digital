import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { RoleGuard } from '@/routes/RoleGuard';
import { ResidenceGuard } from '@/routes/ResidenceGuard';
import { AdminAccessGateway } from '@/components/auth/AdminAccessGateway';
import { SkeletonBlock } from '@/components/ui/Primitives';

import { LoginPage } from '@/pages/LoginPage';

// Lazy-loaded role dashboards and modules for fast mobile 4G loads
const DashboardRouterPage = lazy(() =>
  import('@/pages/DashboardRouterPage').then((m) => ({ default: m.DashboardRouterPage }))
);
const MdCommandCenterPage = lazy(() =>
  import('@/pages/MdCommandCenterPage').then((m) => ({ default: m.MdCommandCenterPage }))
);
const AdminSetupPage = lazy(() =>
  import('@/pages/AdminSetupPage').then((m) => ({ default: m.AdminSetupPage }))
);
const ParentPortalPage = lazy(() =>
  import('@/pages/ParentPortalPage').then((m) => ({ default: m.ParentPortalPage }))
);
const IdCardPage = lazy(() =>
  import('@/pages/modules/IdCardPage').then((m) => ({ default: m.IdCardPage }))
);
const AttendancePage = lazy(() =>
  import('@/pages/modules/AttendancePage').then((m) => ({ default: m.AttendancePage }))
);
const RiskCompliancePage = lazy(() =>
  import('@/pages/modules/RiskCompliancePage').then((m) => ({ default: m.RiskCompliancePage }))
);
const AcademicsHubPage = lazy(() =>
  import('@/pages/modules/AcademicsHubPage').then((m) => ({ default: m.AcademicsHubPage }))
);
const TimetablePage = lazy(() =>
  import('@/pages/modules/TimetablePage').then((m) => ({ default: m.TimetablePage }))
);
const SyllabusPage = lazy(() =>
  import('@/pages/modules/SyllabusPage').then((m) => ({ default: m.SyllabusPage }))
);
const PyqsPage = lazy(() =>
  import('@/pages/modules/PyqsPage').then((m) => ({ default: m.PyqsPage }))
);
const AssignmentsPage = lazy(() =>
  import('@/pages/modules/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage }))
);
const HptuCalculatorPage = lazy(() =>
  import('@/pages/modules/HptuCalculatorPage').then((m) => ({ default: m.HptuCalculatorPage }))
);
const ResultsPage = lazy(() =>
  import('@/pages/modules/ResultsPage').then((m) => ({ default: m.ResultsPage }))
);
const DoubtsPage = lazy(() =>
  import('@/pages/modules/DoubtsPage').then((m) => ({ default: m.DoubtsPage }))
);
const TransportPage = lazy(() =>
  import('@/pages/modules/TransportPage').then((m) => ({ default: m.TransportPage }))
);
const MessPage = lazy(() =>
  import('@/pages/modules/MessPage').then((m) => ({ default: m.MessPage }))
);
const CanteenPage = lazy(() =>
  import('@/pages/modules/CanteenPage').then((m) => ({ default: m.CanteenPage }))
);
const AdmitCardPage = lazy(() =>
  import('@/pages/modules/AdmitCardPage').then((m) => ({ default: m.AdmitCardPage }))
);
const ExamSeatingPage = lazy(() =>
  import('@/pages/modules/ExamSeatingPage').then((m) => ({ default: m.ExamSeatingPage }))
);
const FeesPage = lazy(() =>
  import('@/pages/modules/FeesPage').then((m) => ({ default: m.FeesPage }))
);
const NoDuesPage = lazy(() =>
  import('@/pages/modules/NoDuesPage').then((m) => ({ default: m.NoDuesPage }))
);
const PlacementsPage = lazy(() =>
  import('@/pages/modules/PlacementsPage').then((m) => ({ default: m.PlacementsPage }))
);
const ResumeAtsPage = lazy(() =>
  import('@/pages/modules/ResumeAtsPage').then((m) => ({ default: m.ResumeAtsPage }))
);
const InterviewBankPage = lazy(() =>
  import('@/pages/modules/InterviewBankPage').then((m) => ({ default: m.InterviewBankPage }))
);
const AlumniPage = lazy(() =>
  import('@/pages/modules/AlumniPage').then((m) => ({ default: m.AlumniPage }))
);
const GatePassPage = lazy(() =>
  import('@/pages/modules/GatePassPage').then((m) => ({ default: m.GatePassPage }))
);
const HostelPage = lazy(() =>
  import('@/pages/modules/HostelPage').then((m) => ({ default: m.HostelPage }))
);
const HealthLeavePage = lazy(() =>
  import('@/pages/modules/HealthLeavePage').then((m) => ({ default: m.HealthLeavePage }))
);
const SecurityGatePage = lazy(() =>
  import('@/pages/modules/SecurityGatePage').then((m) => ({ default: m.SecurityGatePage }))
);
const ComplaintsPage = lazy(() =>
  import('@/pages/modules/ComplaintsPage').then((m) => ({ default: m.ComplaintsPage }))
);
const MaintenancePage = lazy(() =>
  import('@/pages/modules/MaintenancePage').then((m) => ({ default: m.MaintenancePage }))
);
const LostFoundPage = lazy(() =>
  import('@/pages/modules/LostFoundPage').then((m) => ({ default: m.LostFoundPage }))
);
const AchievementsPage = lazy(() =>
  import('@/pages/modules/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const LibraryPage = lazy(() =>
  import('@/pages/modules/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const EventsPage = lazy(() =>
  import('@/pages/modules/EventsPage').then((m) => ({ default: m.EventsPage }))
);
const GalleryPage = lazy(() =>
  import('@/pages/modules/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const NoticesPage = lazy(() =>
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
