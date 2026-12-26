import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  CreditCard,
  QrCode,
  ShieldAlert,
  CalendarDays,
  BookOpen,
  FileText,
  Calculator,
  Award,
  HelpCircle,
  Bus,
  UtensilsCrossed,
  Coffee,
  FileCheck,
  MapPin,
  Receipt,
  CheckSquare,
  Briefcase,
  Sparkles,
  MessageSquare,
  Users,
  ShieldCheck,
  BedDouble,
  HeartPulse,
  ClipboardCheck,
  AlertCircle,
  Wrench,
  PackageSearch,
  Trophy,
  Library,
  Calendar,
  Image as ImageIcon,
  Bell,
  Settings,
} from 'lucide-react';
import type { AppRole } from '@/config/constants';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  section: string;
}

export interface RoleNavigationPlan {
  primaryTabs: NavItem[]; // Shown in mobile BottomNav (4-5 items) & top of sidebar
  moreItems: NavItem[];   // Shown in desktop Sidebar & mobile "More Modules" drawer
}

export function getNavigationForActiveRole(role: AppRole, isDayScholar: boolean): RoleNavigationPlan {
  if (role === 'student') {
    const primaryTabs: NavItem[] = [
      { path: '/app/dashboard', label: 'Home', icon: LayoutDashboard, section: 'Core' },
      { path: '/app/attendance', label: 'Attendance', icon: QrCode, section: 'Academics' },
      { path: '/app/academics', label: 'Academics', icon: BookOpen, section: 'Academics' },
      { path: '/app/id-card', label: 'Digital ID', icon: CreditCard, section: 'Identity' },
    ];

    const moreItems: NavItem[] = [
      { path: '/app/risk-compliance', label: '75% Compliance & Risk', icon: ShieldAlert, section: 'Academics' },
      { path: '/app/timetable', label: 'Weekly Timetable', icon: CalendarDays, section: 'Academics' },
      { path: '/app/syllabus', label: 'Syllabus Tracker', icon: BookOpen, section: 'Academics' },
      { path: '/app/pyqs', label: 'PYQs Archive', icon: FileText, section: 'Academics' },
      { path: '/app/assignments', label: 'Assignments', icon: ClipboardCheck, section: 'Academics' },
      { path: '/app/hptu-calculator', label: 'HPTU Marks Predictor', icon: Calculator, section: 'Academics' },
      { path: '/app/results', label: 'Results (SGPA/CGPA)', icon: Award, section: 'Academics' },
      { path: '/app/doubts', label: 'Doubt Box', icon: HelpCircle, section: 'Academics' },
      { path: '/app/transport', label: 'Bus Tracker & Alerts', icon: Bus, section: 'Campus Logistics' },
      { path: '/app/mess', label: 'Mess Meal Planner', icon: UtensilsCrossed, section: 'Campus Logistics' },
      { path: '/app/canteen', label: 'Canteen Pre-Order', icon: Coffee, section: 'Campus Logistics' },
      { path: '/app/admit-card', label: 'Admit Card', icon: FileCheck, section: 'Examinations' },
      { path: '/app/exam-seating', label: '3D Exam Seating', icon: MapPin, section: 'Examinations' },
      { path: '/app/fees', label: 'Fee Receipts & Ledger', icon: Receipt, section: 'Examinations' },
      { path: '/app/no-dues', label: 'No-Dues Clearance', icon: CheckSquare, section: 'Examinations' },
      { path: '/app/placements', label: 'TPC Job Drives', icon: Briefcase, section: 'Career & Alumni' },
      { path: '/app/resume-ats', label: 'AI Resume ATS', icon: Sparkles, section: 'Career & Alumni' },
      { path: '/app/interview-bank', label: 'Interview Bank', icon: MessageSquare, section: 'Career & Alumni' },
      { path: '/app/alumni', label: 'Alumni Mentors', icon: Users, section: 'Career & Alumni' },
      { path: '/app/gate-pass', label: 'Day Gate Pass', icon: ShieldCheck, section: 'Security & Health' },
      // Strict Rule: Day Scholars NEVER see Hostel tabs
      ...(!isDayScholar
        ? [{ path: '/app/hostel', label: 'Hostel Outpass & Roll', icon: BedDouble, section: 'Security & Health' }]
        : []),
      { path: '/app/health-leave', label: 'SOS & Medical Leave', icon: HeartPulse, section: 'Security & Health' },
      { path: '/app/complaints', label: 'Complaint Box', icon: AlertCircle, section: 'Campus Life' },
      { path: '/app/maintenance', label: 'Facility Maintenance', icon: Wrench, section: 'Campus Life' },
      { path: '/app/lost-found', label: 'Lost & Found Desk', icon: PackageSearch, section: 'Campus Life' },
      { path: '/app/achievements', label: 'Achievements Vault', icon: Trophy, section: 'Campus Life' },
      { path: '/app/library', label: 'Library OPAC', icon: Library, section: 'Campus Life' },
      { path: '/app/events', label: 'Events & Tech-Fests', icon: Calendar, section: 'Campus Life' },
      { path: '/app/gallery', label: 'Campus Gallery', icon: ImageIcon, section: 'Campus Life' },
      { path: '/app/notices', label: 'Notices & Broadcasts', icon: Bell, section: 'Campus Life' },
    ];

    return { primaryTabs, moreItems };
  }

  if (role === 'md' || role === 'principal') {
    return {
      primaryTabs: [
        { path: '/app/command-center', label: 'Live Command', icon: LayoutDashboard, section: 'Executive' },
        { path: '/app/notices', label: 'Broadcasts', icon: Bell, section: 'Executive' },
        { path: '/app/complaints', label: 'Grievances', icon: AlertCircle, section: 'Governance' },
        { path: '/app/risk-compliance', label: 'Compliance', icon: ShieldAlert, section: 'Academics' },
      ],
      moreItems: [
        ...(role === 'principal'
          ? [{ path: '/app/admin-setup', label: 'System Admin Console', icon: Settings, section: 'Governance' }]
          : []),
        { path: '/app/no-dues', label: 'No-Dues Matrix', icon: CheckSquare, section: 'Examinations' },
        { path: '/app/results', label: 'Academic Results', icon: Award, section: 'Academics' },
        { path: '/app/placements', label: 'Placements Cell', icon: Briefcase, section: 'Career' },
        { path: '/app/maintenance', label: 'Maintenance Queue', icon: Wrench, section: 'Operations' },
        { path: '/app/events', label: 'Events & Certificates', icon: Calendar, section: 'Campus Life' },
        { path: '/app/gallery', label: 'Campus Gallery', icon: ImageIcon, section: 'Campus Life' },
      ],
    };
  }

  if (role === 'warden') {
    return {
      primaryTabs: [
        { path: '/app/hostel', label: 'Hostel Roll', icon: BedDouble, section: 'Hostel' },
        { path: '/app/mess', label: 'Mess Menu', icon: UtensilsCrossed, section: 'Hostel' },
        { path: '/app/notices', label: 'Notices', icon: Bell, section: 'Hostel' },
        { path: '/app/health-leave', label: 'SOS & Health', icon: HeartPulse, section: 'Hostel' },
      ],
      moreItems: [
        { path: '/app/no-dues', label: 'Hostel No-Dues', icon: CheckSquare, section: 'Clearance' },
        { path: '/app/maintenance', label: 'Hostel Repairs', icon: Wrench, section: 'Operations' },
        { path: '/app/complaints', label: 'Grievances', icon: AlertCircle, section: 'Campus Life' },
      ],
    };
  }

  if (role === 'security_guard') {
    return {
      primaryTabs: [
        { path: '/app/security-gate', label: 'Gate Scanner', icon: QrCode, section: 'Security' },
        { path: '/app/notices', label: 'Alerts', icon: Bell, section: 'Security' },
        { path: '/app/health-leave', label: 'Emergency SOS', icon: HeartPulse, section: 'Security' },
        { path: '/app/lost-found', label: 'Lost & Found', icon: PackageSearch, section: 'Security' },
      ],
      moreItems: [
        { path: '/app/transport', label: 'Bus Gate ETA', icon: Bus, section: 'Logistics' },
      ],
    };
  }

  if (role === 'library_staff') {
    return {
      primaryTabs: [
        { path: '/app/library', label: 'Circulation', icon: Library, section: 'Library' },
        { path: '/app/no-dues', label: 'No-Dues', icon: CheckSquare, section: 'Clearance' },
        { path: '/app/notices', label: 'Notices', icon: Bell, section: 'Campus' },
        { path: '/app/canteen', label: 'Canteen Queue', icon: Coffee, section: 'Amenities' },
      ],
      moreItems: [
        { path: '/app/pyqs', label: 'PYQ Archive', icon: FileText, section: 'Academics' },
      ],
    };
  }

  if (role === 'parent') {
    return {
      primaryTabs: [
        { path: '/app/parent-portal', label: 'Ward Overview', icon: Users, section: 'Parent' },
        { path: '/app/fees', label: 'Fee Ledger', icon: Receipt, section: 'Parent' },
        { path: '/app/transport', label: 'Bus Tracker', icon: Bus, section: 'Parent' },
        { path: '/app/notices', label: 'Circulars', icon: Bell, section: 'Parent' },
      ],
      moreItems: [
        { path: '/app/results', label: 'Ward Results', icon: Award, section: 'Parent' },
        { path: '/app/health-leave', label: 'Emergency SOS', icon: HeartPulse, section: 'Safety' },
      ],
    };
  }

  if (role === 'admin') {
    return {
      primaryTabs: [
        { path: '/app/admin-setup', label: 'Admin Console', icon: Settings, section: 'Admin' },
        { path: '/app/command-center', label: 'Live Command', icon: LayoutDashboard, section: 'Executive' },
        { path: '/app/canteen', label: 'Canteen Desk', icon: Coffee, section: 'Operations' },
        { path: '/app/notices', label: 'Broadcasts', icon: Bell, section: 'Governance' },
      ],
      moreItems: [
        { path: '/app/no-dues', label: 'No-Dues Clearances', icon: CheckSquare, section: 'Examinations' },
        { path: '/app/fees', label: 'Fee Accounts', icon: Receipt, section: 'Accounts' },
        { path: '/app/maintenance', label: 'Maintenance', icon: Wrench, section: 'Operations' },
        { path: '/app/complaints', label: 'Grievances', icon: AlertCircle, section: 'Governance' },
        { path: '/app/lost-found', label: 'Lost & Found', icon: PackageSearch, section: 'Operations' },
        { path: '/app/achievements', label: 'Verify Laurels', icon: Trophy, section: 'Governance' },
      ],
    };
  }

  // Faculty / HOD / Class In-Charge
  return {
    primaryTabs: [
      { path: '/app/dashboard', label: 'Workspace', icon: LayoutDashboard, section: 'Teaching' },
      { path: '/app/attendance', label: 'Live QR', icon: QrCode, section: 'Teaching' },
      { path: '/app/risk-compliance', label: 'Defaulters', icon: ShieldAlert, section: 'Compliance' },
      { path: '/app/health-leave', label: 'Approvals', icon: HeartPulse, section: 'Governance' },
    ],
    moreItems: [
      { path: '/app/timetable', label: 'Timetable', icon: CalendarDays, section: 'Academics' },
      { path: '/app/syllabus', label: 'Syllabus Coverage', icon: BookOpen, section: 'Academics' },
      { path: '/app/assignments', label: 'Assignments & Grading', icon: ClipboardCheck, section: 'Academics' },
      { path: '/app/results', label: 'Sessional Marks', icon: Award, section: 'Academics' },
      { path: '/app/doubts', label: 'Student Doubts', icon: HelpCircle, section: 'Academics' },
      { path: '/app/gate-pass', label: 'Approve Gate Pass', icon: ShieldCheck, section: 'Approvals' },
      { path: '/app/exam-seating', label: 'Invigilator Check-In', icon: MapPin, section: 'Examinations' },
      { path: '/app/no-dues', label: 'Lab No-Dues', icon: CheckSquare, section: 'Clearance' },
      { path: '/app/notices', label: 'Publish Notices', icon: Bell, section: 'Broadcasts' },
      { path: '/app/canteen', label: 'Campus Canteen', icon: Coffee, section: 'Amenities' },
    ],
  };
}
