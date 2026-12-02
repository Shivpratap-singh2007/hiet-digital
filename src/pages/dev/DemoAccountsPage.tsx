// =============================================================================
// HIET DIGITAL CAMPUS — DEVELOPMENT DEMO ACCOUNTS SWITCHER
// Himachal Institute of Engineering & Technology, Shahpur (H.P.)
// Visible STRICTLY in development mode (import.meta.env.DEV === true)
// =============================================================================

import React, { useState, useMemo } from 'react';
import { 
  Users, 
  Copy, 
  Check, 
  LogIn, 
  ArrowRight, 
  ShieldCheck, 
  ShieldAlert,
  GraduationCap,
  Briefcase,
  Building,
  Key,
  BookOpen,
  Wrench,
  HelpCircle,
  Search,
  Bed,
  UserCheck,
  Sparkles,
  School
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '../../components/ui/table';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { useAuth } from '../../context/AuthContext';
import { navigateTo } from '../../lib/appNavigation';
import { 
  DEMO_COMMON_PASSWORD,
  DEMO_FACULTY_LIST, 
  DEMO_STUDENTS_LIST, 
  ALL_DEMO_STAFF_PROFILES 
} from '../../lib/mockDemoUsers';

export type DemoCategory = 'all' | 'faculty' | 'students-cse' | 'students-ece' | 'staff';

export interface DisplayDemoAccount {
  category: 'faculty' | 'students-cse' | 'students-ece' | 'staff';
  name: string;
  email: string;
  identifier: string; // Employee Code or Roll Number
  password: string;
  roles: string[];
  department: string;
  semesterSection?: string;
  hostelInfo?: string;
  attendanceCgpa?: string;
  expectedWorkspace: string;
  initialRoute: string;
  highlights: string;
  testCase?: string;
  icon: any;
}

export const DemoAccountsPage: React.FC = () => {
  const { login } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<DemoCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loggingInEmail, setLoggingInEmail] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Construct master display accounts array
  const allAccounts: DisplayDemoAccount[] = useMemo(() => {
    const list: DisplayDemoAccount[] = [];

    // 1. Faculty + Administrative Roles (5 Faculty)
    DEMO_FACULTY_LIST.forEach((fac) => {
      let workspaceLabel = 'Faculty Workspace';
      let route = '/app/faculty';
      if (fac.isHod) {
        workspaceLabel = `Faculty Workspace (Switchable to HOD ${fac.department})`;
        route = '/app/faculty';
      } else if (fac.isClassIncharge) {
        workspaceLabel = 'Faculty Workspace (Switchable to Class In-Charge CSE 1-A)';
        route = '/app/faculty';
      } else if (fac.isWarden) {
        workspaceLabel = `Faculty Workspace (Switchable to Hostel Warden ${fac.hostelCode})`;
        route = '/app/faculty';
      }

      list.push({
        category: 'faculty',
        name: fac.name,
        email: fac.email,
        identifier: fac.employeeCode,
        password: DEMO_COMMON_PASSWORD,
        roles: fac.activeRoles,
        department: fac.department,
        expectedWorkspace: workspaceLabel,
        initialRoute: route,
        highlights: fac.responsibilities.join(' • '),
        icon: fac.isHod ? Building : (fac.isWarden ? Bed : (fac.isClassIncharge ? UserCheck : Briefcase))
      });
    });

    // 2. Students — CSE (15 Students)
    DEMO_STUDENTS_LIST.filter(s => s.department === 'CSE').forEach((std) => {
      list.push({
        category: 'students-cse',
        name: std.name,
        email: std.email,
        identifier: std.rollNo,
        password: DEMO_COMMON_PASSWORD,
        roles: ['student'],
        department: 'CSE',
        semesterSection: 'Semester 1 • Section A',
        hostelInfo: std.hostel === 'Day Scholar' ? 'Day Scholar' : (std.hostel === 'GIRLS-HOSTEL-A' ? 'Girls Hostel Block A' : 'Boys Hostel Block B'),
        attendanceCgpa: `${std.attendance}% Attendance | ${std.cgpa.toFixed(2)} CGPA`,
        expectedWorkspace: 'Student Workspace (CSE)',
        initialRoute: '/app/student',
        highlights: `Test case: ${std.testCase} • ${std.gender}`,
        testCase: std.testCase,
        icon: GraduationCap
      });
    });

    // 3. Students — ECE (15 Students)
    DEMO_STUDENTS_LIST.filter(s => s.department === 'ECE').forEach((std) => {
      list.push({
        category: 'students-ece',
        name: std.name,
        email: std.email,
        identifier: std.rollNo,
        password: DEMO_COMMON_PASSWORD,
        roles: ['student'],
        department: 'ECE',
        semesterSection: 'Semester 1 • Section A',
        hostelInfo: std.hostel === 'Day Scholar' ? 'Day Scholar' : (std.hostel === 'GIRLS-HOSTEL-A' ? 'Girls Hostel Block A' : 'Boys Hostel Block B'),
        attendanceCgpa: `${std.attendance}% Attendance | ${std.cgpa.toFixed(2)} CGPA`,
        expectedWorkspace: 'Student Workspace (ECE)',
        initialRoute: '/app/student',
        highlights: `Test case: ${std.testCase} • ${std.gender}`,
        testCase: std.testCase,
        icon: GraduationCap
      });
    });

    // 4. Principal / Security / Staff (6 Staff Accounts)
    ALL_DEMO_STAFF_PROFILES.forEach((staff) => {
      let icon = ShieldCheck;
      let workspace = 'Administrative Portal';
      let route = '/app/admin';
      let dept = 'Administration';

      if (staff.role === 'principal') {
        workspace = 'Principal / Executive Director';
        route = '/app/admin';
        dept = 'Institutional Executive';
        icon = School;
      } else if (staff.role === 'managing_director') {
        workspace = 'Managing Director Audit Suite';
        route = '/app/md';
        dept = 'Board of Governance';
        icon = ShieldCheck;
      } else if (staff.role === 'security') {
        workspace = 'Campus Main Gate Security';
        route = '/app/security';
        dept = 'Campus Security & Gate';
        icon = ShieldAlert;
      } else if (staff.role === 'library_staff') {
        workspace = 'Central Library Desk';
        route = '/app/library';
        dept = 'Central Library';
        icon = BookOpen;
      } else if (staff.role === 'lab_staff') {
        workspace = 'Computer & Hardware Labs';
        route = '/app/lab';
        dept = 'Laboratories & Workshops';
        icon = Wrench;
      } else if (staff.role === 'it_staff') {
        workspace = 'IT Infrastructure & Network Helpdesk';
        route = '/app/it';
        dept = 'IT Infrastructure';
        icon = HelpCircle;
      }

      list.push({
        category: 'staff',
        name: staff.name,
        email: staff.email,
        identifier: staff.identifier,
        password: DEMO_COMMON_PASSWORD,
        roles: staff.activeRoles || [staff.role],
        department: dept,
        expectedWorkspace: workspace,
        initialRoute: route,
        highlights: `Institutional role: ${staff.role}`,
        icon
      });
    });

    return list;
  }, []);

  // Filter accounts by tab and search query
  const filteredAccounts = useMemo(() => {
    return allAccounts.filter((acc) => {
      // Category filter
      if (selectedCategory !== 'all' && acc.category !== selectedCategory) {
        return false;
      }
      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.identifier.toLowerCase().includes(q) ||
        acc.roles.some(r => r.toLowerCase().includes(q)) ||
        acc.department.toLowerCase().includes(q) ||
        (acc.testCase && acc.testCase.toLowerCase().includes(q))
      );
    });
  }, [allAccounts, selectedCategory, searchQuery]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyCredentials = (acc: DisplayDemoAccount) => {
    const payload = `Email: ${acc.email}\nPassword: ${acc.password}\nIdentifier: ${acc.identifier}\nRole: ${acc.roles.join(', ')}`;
    navigator.clipboard.writeText(payload);
    setCopiedKey(`creds-${acc.email}`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleQuickLogin = async (acc: DisplayDemoAccount) => {
    setLoggingInEmail(acc.email);
    setStatusMessage(`Authenticating as ${acc.name} (${acc.identifier})...`);
    try {
      const res = await login(acc.email, acc.password);
      if (res.success) {
        setStatusMessage(`Successfully signed in as ${acc.name}. Redirecting to ${acc.expectedWorkspace}...`);
        setTimeout(() => {
          navigateTo(acc.initialRoute || '/');
        }, 150);
      } else {
        setStatusMessage(res.error || 'Authentication error.');
      }
    } catch (err: any) {
      setStatusMessage(err.message || 'Error occurred during login.');
    } finally {
      setLoggingInEmail(null);
    }
  };

  const facultyCount = allAccounts.filter(a => a.category === 'faculty').length;
  const cseStudentsCount = allAccounts.filter(a => a.category === 'students-cse').length;
  const eceStudentsCount = allAccounts.filter(a => a.category === 'students-ece').length;
  const staffCount = allAccounts.filter(a => a.category === 'staff').length;

  // Security barrier: Render strictly in development mode
  if (!import.meta.env.DEV) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div className="bg-white border border-slate-200 p-8 rounded-xl max-w-md text-center shadow-sm">
          <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-slate-800">Route Disabled in Production</h2>
          <p className="text-sm text-slate-500 mt-2">
            Demo switcher accounts are restricted strictly to local engineering environments.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 p-4 sm:p-6 lg:p-8 font-sans selection:bg-[#0f2942] selection:text-white w-full max-w-full min-w-0">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* MANDATORY WARNING BANNER */}
        <Alert variant="warning" className="border-2 border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-200/70 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <AlertTitle className="text-xs uppercase tracking-wider text-amber-800">
                Security Policy &amp; Development Guardrail
              </AlertTitle>
              <AlertDescription className="text-sm font-semibold text-amber-950 mt-0.5">
                Development-only demo accounts. Never use these credentials in production.
              </AlertDescription>
              <div className="text-xs text-amber-700 mt-0.5">
                Enabled solely via <code className="bg-amber-100 px-1 py-0.5 rounded text-[11px] font-mono">DEMO_SEED_ENABLED=true</code> and restricted to local development environments.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Badge variant="success" className="py-1 px-2.5 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Dev Seed Active</span>
            </Badge>
          </div>
        </Alert>

        {/* Top Header Card */}
        <Card className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Badge variant="info" className="mb-2.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>HIET Digital Campus — Multi-Role Demo Directory</span>
            </Badge>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f2942] tracking-tight">
              Institutional Demo Credentials Switcher
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Complete evaluation suite with 35 connected demo personas: 5 Multi-Role Faculty (2 HODs, 1 Class In-Charge, 2 Wardens), 30 B.Tech Students (15 CSE + 15 ECE), and 6 Administrative Officers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" onClick={() => navigateTo('/login')}>
              <LogIn className="w-4 h-4" />
              <span>Standard Login</span>
            </Button>
            <Button type="button" onClick={() => navigateTo('/')}>
              <span>Back to Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>

        {/* Status Message */}
        {statusMessage && (
          <Alert variant="info" className="flex items-center justify-between">
            <AlertDescription className="font-medium">{statusMessage}</AlertDescription>
            <button type="button" onClick={() => setStatusMessage(null)} className="text-xs font-bold underline text-[#0f2942] cursor-pointer">
              Dismiss
            </button>
          </Alert>
        )}

        {/* Universal Credentials Card & Search Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-1 bg-[#0f2942] border-[#183B56] text-white p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <Key className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs text-slate-300 font-medium">Common Demo Password</div>
                  <div className="text-lg font-mono font-bold tracking-wider text-amber-300">
                    {DEMO_COMMON_PASSWORD}
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleCopy(DEMO_COMMON_PASSWORD, 'global-pwd')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/15"
              >
                {copiedKey === 'global-pwd' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'global-pwd' ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
            <div className="text-xs text-slate-300 border-t border-white/15 pt-2.5">
              Valid across all 35 institutional demo personas. Supports login via Email or Identifier (Roll No / Employee Code).
            </div>
          </Card>

          <Card className="lg:col-span-2 p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#0f2942]">Persona Lookup &amp; Instant Filter</span>
              <Badge variant="secondary">{filteredAccounts.length} of {allAccounts.length} Accounts</Badge>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search by name, email, roll number (e.g. HIET-CSE-2026-001), role, or test case..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-slate-50"
              />
            </div>
          </Card>
        </div>

        {/* Category Tabs */}
        <Tabs value={selectedCategory} onValueChange={(v) => setSelectedCategory(v as DemoCategory)}>
          <TabsList className="flex flex-wrap h-auto gap-1.5 bg-slate-100 p-1.5 w-full justify-start">
            <TabsTrigger value="all" className="py-2 px-3">
              <Users className="w-3.5 h-3.5" />
              <span>All Demo Accounts ({allAccounts.length})</span>
            </TabsTrigger>
            <TabsTrigger value="faculty" className="py-2 px-3">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Faculty + Administrative Roles ({facultyCount})</span>
            </TabsTrigger>
            <TabsTrigger value="students-cse" className="py-2 px-3">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Students — CSE ({cseStudentsCount})</span>
            </TabsTrigger>
            <TabsTrigger value="students-ece" className="py-2 px-3">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Students — ECE ({eceStudentsCount})</span>
            </TabsTrigger>
            <TabsTrigger value="staff" className="py-2 px-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Principal / Security / Staff ({staffCount})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Master Accounts Table */}
        <Card className="overflow-hidden border-slate-200">
          <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#0f2942] uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0f2942]" />
              <span>
                {selectedCategory === 'all' && `Complete Demo Persona Directory (${filteredAccounts.length})`}
                {selectedCategory === 'faculty' && `Faculty & Administrative Leaders (${filteredAccounts.length})`}
                {selectedCategory === 'students-cse' && `B.Tech CSE Students — Semester 1 (${filteredAccounts.length})`}
                {selectedCategory === 'students-ece' && `B.Tech ECE Students — Semester 1 (${filteredAccounts.length})`}
                {selectedCategory === 'staff' && `Executive & Operational Staff (${filteredAccounts.length})`}
              </span>
            </h2>
            <div className="text-xs text-slate-500 font-mono">
              Password for all accounts: <strong className="text-[#0f2942]">{DEMO_COMMON_PASSWORD}</strong>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto w-full">
            <Table className="min-w-[850px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[160px]">Persona &amp; Name</TableHead>
                  <TableHead className="min-w-[150px]">Login Email</TableHead>
                  <TableHead className="min-w-[140px]">Employee Code / Roll No</TableHead>
                  <TableHead className="min-w-[140px]">Roles &amp; Department</TableHead>
                  <TableHead className="min-w-[180px]">Scope / Academic Allocation</TableHead>
                  <TableHead className="min-w-[120px]">Expected Dashboard</TableHead>
                  <TableHead className="min-w-[110px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAccounts.map((acc) => {
                  const Icon = acc.icon;
                  const isLoggingIn = loggingInEmail === acc.email;

                  return (
                    <TableRow key={`${acc.email}-${acc.identifier}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            acc.category === 'faculty' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                            acc.category === 'students-cse' ? 'bg-blue-50 text-[#0f2942] border border-blue-200' :
                            acc.category === 'students-ece' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                            'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{acc.name}</span>
                              {acc.roles.includes('hod') && (
                                <Badge variant="info" className="px-1.5 py-0.5 text-[10px]">HOD</Badge>
                              )}
                              {acc.roles.includes('class_incharge') && (
                                <Badge variant="warning" className="px-1.5 py-0.5 text-[10px]">In-Charge</Badge>
                              )}
                              {acc.roles.includes('warden') && (
                                <Badge variant="success" className="px-1.5 py-0.5 text-[10px]">Warden</Badge>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {acc.department} {acc.semesterSection ? `• ${acc.semesterSection}` : ''}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <span>{acc.email}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(acc.email, `email-${acc.email}`)}
                            title="Copy email"
                            className="p-1 text-slate-400 hover:text-[#0f2942] rounded transition-colors cursor-pointer"
                          >
                            {copiedKey === `email-${acc.email}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {acc.identifier}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(acc.identifier, `id-${acc.identifier}`)}
                            title="Copy identifier"
                            className="p-1 text-slate-400 hover:text-[#0f2942] rounded transition-colors cursor-pointer"
                          >
                            {copiedKey === `id-${acc.identifier}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {acc.roles.map((r) => (
                            <Badge
                              key={r}
                              variant={
                                r === 'hod' ? 'info' :
                                r === 'class_incharge' ? 'warning' :
                                r === 'warden' || r === 'faculty' ? 'success' :
                                'secondary'
                              }
                              className="text-[10px] uppercase px-2 py-0"
                            >
                              {r}
                            </Badge>
                          ))}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 font-medium">
                          {acc.department}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-slate-600 max-w-xs">
                        {acc.attendanceCgpa && (
                          <div className="font-medium text-slate-800 mb-0.5">
                            {acc.attendanceCgpa}
                          </div>
                        )}
                        {acc.hostelInfo && (
                          <div className="text-slate-500 flex items-center gap-1">
                            <Bed className="w-3 h-3 text-slate-400" />
                            <span>{acc.hostelInfo}</span>
                          </div>
                        )}
                        <div className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">
                          {acc.highlights}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs font-medium text-slate-700">
                        <div className="text-[#0f2942] font-semibold">
                          {acc.expectedWorkspace}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {acc.initialRoute}
                        </div>
                      </TableCell>

                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handleCopyCredentials(acc)}
                            title="Copy Email & Password"
                          >
                            {copiedKey === `creds-${acc.email}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span className="hidden sm:inline">{copiedKey === `creds-${acc.email}` ? 'Copied' : 'Copy'}</span>
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleQuickLogin(acc)}
                            disabled={loggingInEmail !== null}
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>{isLoggingIn ? 'Logging In...' : 'Quick Login'}</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Persona Cards */}
          <div className="md:hidden space-y-3 p-3">
            {filteredAccounts.map((acc) => {
              const Icon = acc.icon;
              const isLoggingIn = loggingInEmail === acc.email;

              return (
                <Card key={`${acc.email}-${acc.identifier}`} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        acc.category === 'faculty' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        acc.category === 'students-cse' ? 'bg-blue-50 text-[#0f2942] border border-blue-200' :
                        acc.category === 'students-ece' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                        'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-slate-900 text-sm truncate">{acc.name}</h4>
                        <p className="text-xs text-slate-500">{acc.department} {acc.semesterSection ? `• ${acc.semesterSection}` : ''}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {acc.expectedWorkspace}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {acc.roles.map((r) => (
                      <Badge key={r} variant="secondary" className="text-[10px] uppercase">
                        {r}
                      </Badge>
                    ))}
                    <span className="text-[10px] text-slate-500 self-center ml-1">
                      {acc.department}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100 font-mono">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400 text-[10px] uppercase font-sans">Email:</span>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-800 text-[11px] truncate max-w-[200px]">{acc.email}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(acc.email, `email-${acc.email}`)}
                          className="p-1 text-slate-400 hover:text-[#0f2942] cursor-pointer"
                        >
                          {copiedKey === `email-${acc.email}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400 text-[10px] uppercase font-sans">Code/Roll:</span>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-800 text-[11px]">{acc.identifier}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(acc.identifier, `id-${acc.identifier}`)}
                          className="p-1 text-slate-400 hover:text-[#0f2942] cursor-pointer"
                        >
                          {copiedKey === `id-${acc.identifier}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {acc.highlights && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 pt-1 border-t border-slate-100">
                      {acc.highlights}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleCopyCredentials(acc)}
                      className="shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedKey === `creds-${acc.email}` ? 'Copied' : 'Copy'}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleQuickLogin(acc)}
                      disabled={loggingInEmail !== null}
                      className="flex-1"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{isLoggingIn ? 'Logging In...' : 'Quick Login'}</span>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>

      </div>
    </div>
  );
};
