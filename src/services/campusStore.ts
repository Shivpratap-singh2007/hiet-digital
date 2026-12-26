import type {
  AcademicDoubt,
  AchievementItem,
  AlumniMentor,
  AssignmentItem,
  AttendanceSession,
  BonusAttendanceEntry,
  BusRouteTelemetry,
  CampusEventItem,
  CampusZone,
  CanteenMenuItem,
  CanteenOrder,
  CheckpointLog,
  CollegeClass,
  ComplaintRecord,
  DeliveryLogEntry,
  Department,
  ExamHallCheckIn,
  FacultyDailyPresence,
  FeeSummary,
  GalleryPhoto,
  GatePassRecord,
  HostelOutpassRecord,
  HostelRecord,
  HostelRollCallEntry,
  InterviewQuestionItem,
  LeaveApplication,
  LibraryBook,
  LibraryIssue,
  LostFoundItem,
  MaintenanceTicket,
  MessMenuDay,
  NoDuesUnit,
  NoticeItem,
  PlacementDrive,
  PyqPaper,
  SemesterResult,
  SessionalMark,
  StudentZonePresence,
  SubjectAttendanceSummary,
  SubjectItem,
  SyllabusUnit,
  TimetableSlot,
  UserAccount,
} from '@/types';
import { computeEffectiveAttendance } from '@/lib/attendanceRisk';
import { getIstDateString } from '@/lib/istDate';

export interface QrSecretRecord {
  sessionId: string;
  currentToken: string;
  previousToken: string | null;
  expiresAtMs: number;
  rotationCount: number;
}

export interface CampusStoreState {
  accounts: UserAccount[];
  departments: Department[];
  classes: CollegeClass[];
  subjects: SubjectItem[];
  hostels: HostelRecord[];
  campusZones: CampusZone[];
  studentPresence: StudentZonePresence[];
  facultyPresence: FacultyDailyPresence[];
  attendanceSessions: AttendanceSession[];
  qrSecrets: Record<string, QrSecretRecord>;
  regularAttendanceByStudentSubject: Record<string, { total: number; present: number }>;
  bonusAttendance: BonusAttendanceEntry[];
  timetableSlots: TimetableSlot[];
  syllabusUnits: SyllabusUnit[];
  pyqPapers: PyqPaper[];
  assignments: AssignmentItem[];
  sessionalMarks: SessionalMark[];
  semesterResults: Record<string, SemesterResult[]>;
  doubts: AcademicDoubt[];
  busRoutes: BusRouteTelemetry[];
  messMenu: MessMenuDay[];
  canteenMenu: CanteenMenuItem[];
  canteenOrders: CanteenOrder[];
  feesByStudent: Record<string, FeeSummary>;
  noDuesByStudent: Record<string, NoDuesUnit[]>;
  placementDrives: PlacementDrive[];
  interviewQuestions: InterviewQuestionItem[];
  alumniMentors: AlumniMentor[];
  gatePasses: GatePassRecord[];
  hostelOutpasses: HostelOutpassRecord[];
  hostelRollCall: HostelRollCallEntry[];
  leaves: LeaveApplication[];
  checkpointLogs: CheckpointLog[];
  complaints: ComplaintRecord[];
  maintenanceTickets: MaintenanceTicket[];
  lostFoundItems: LostFoundItem[];
  achievements: AchievementItem[];
  libraryBooks: LibraryBook[];
  libraryIssues: LibraryIssue[];
  events: CampusEventItem[];
  galleryPhotos: GalleryPhoto[];
  notices: NoticeItem[];
  deliveryLogs: DeliveryLogEntry[];
  examHallCheckIns?: ExamHallCheckIn[];
  parentWhatsappConsent?: Record<string, boolean>;
}

const today = getIstDateString();

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-faculty-anuj',
    email: 'anuj.sharma@hiet.ac.in',
    fullName: 'Dr. Anuj Sharma',
    employeeCode: 'HIET-FAC-001',
    phone: '+91 94180 10001',
    isDemo: true,
    roles: [
      { id: 'r-anuj-fac', userId: 'usr-faculty-anuj', role: 'faculty', departmentId: 'dept-cse', departmentCode: 'CSE', isActive: true },
      { id: 'r-anuj-hod', userId: 'usr-faculty-anuj', role: 'hod', departmentId: 'dept-cse', departmentCode: 'CSE', isActive: true },
      { id: 'r-anuj-ci', userId: 'usr-faculty-anuj', role: 'class_incharge', departmentId: 'dept-cse', departmentCode: 'CSE', classId: 'cls-cse-1a', classLabel: 'CSE Sem 1 Sec A', isActive: true },
      { id: 'r-anuj-war', userId: 'usr-faculty-anuj', role: 'warden', hostelId: 'hst-boys-b', hostelName: 'Boys Hostel Block B', hostelType: 'boys', isActive: true },
    ],
  },
  {
    id: 'usr-warden-neha',
    email: 'neha.kapoor@hiet.ac.in',
    fullName: 'Ms. Neha Kapoor',
    employeeCode: 'HIET-FAC-003',
    phone: '+91 94180 10003',
    isDemo: true,
    roles: [
      { id: 'r-neha-fac', userId: 'usr-warden-neha', role: 'faculty', departmentId: 'dept-cse', departmentCode: 'CSE', isActive: true },
      { id: 'r-neha-war', userId: 'usr-warden-neha', role: 'warden', hostelId: 'hst-girls-a', hostelName: 'Girls Hostel Block A', hostelType: 'girls', isActive: true },
    ],
  },
  {
    id: 'usr-std-aditya',
    email: 'aditya.cse01@hiet.ac.in',
    fullName: 'Aditya Nanda',
    phone: '+91 94180 20001',
    boundDeviceId: null,
    isDemo: true,
    roles: [{ id: 'r-aditya-std', userId: 'usr-std-aditya', role: 'student', departmentId: 'dept-cse', departmentCode: 'CSE', classId: 'cls-cse-1a', isActive: true }],
    studentProfile: {
      userId: 'usr-std-aditya',
      rollNo: 'HIET-CSE-2026-001',
      departmentId: 'dept-cse',
      branchCode: 'CSE',
      classId: 'cls-cse-1a',
      semester: 1,
      section: 'A',
      residenceType: 'hosteler',
      gender: 'male',
      hostelId: 'hst-boys-b',
      hostelName: 'Boys Hostel Block B',
      roomNo: 'B-101',
      parentName: 'Rajesh Nanda',
      parentPhone: '+91 94180 99001',
      parentUserId: 'usr-parent-rajesh',
      cgpa: 8.34,
      sgpa: 8.34,
      backlogs: 0,
      examHall: 'Block A • Examination Hall 1',
      examSeat: 'Desk C-3',
    },
  },
  {
    id: 'usr-std-simran',
    email: 'simran.cse08@hiet.ac.in',
    fullName: 'Simran Kaur',
    phone: '+91 94180 20008',
    boundDeviceId: null,
    isDemo: true,
    roles: [{ id: 'r-simran-std', userId: 'usr-std-simran', role: 'student', departmentId: 'dept-cse', departmentCode: 'CSE', classId: 'cls-cse-1a', isActive: true }],
    studentProfile: {
      userId: 'usr-std-simran',
      rollNo: 'HIET-CSE-2026-008',
      departmentId: 'dept-cse',
      branchCode: 'CSE',
      classId: 'cls-cse-1a',
      semester: 1,
      section: 'A',
      residenceType: 'day_scholar',
      gender: 'female',
      hostelId: null,
      hostelName: null,
      roomNo: null,
      parentName: 'Harpreet Singh',
      parentPhone: '+91 94180 99008',
      parentUserId: null,
      cgpa: 8.62,
      sgpa: 8.62,
      backlogs: 0,
      examHall: 'Block A • Examination Hall 1',
      examSeat: 'Desk A-4',
    },
  },
  {
    id: 'usr-std-sahil',
    email: 'sahil.cse04@hiet.ac.in',
    fullName: 'Sahil Katoch',
    phone: '+91 94180 20004',
    boundDeviceId: 'DEV-LOCKED-SAHIL-99',
    isDemo: true,
    roles: [{ id: 'r-sahil-std', userId: 'usr-std-sahil', role: 'student', departmentId: 'dept-cse', departmentCode: 'CSE', classId: 'cls-cse-1a', isActive: true }],
    studentProfile: {
      userId: 'usr-std-sahil',
      rollNo: 'HIET-CSE-2026-004',
      departmentId: 'dept-cse',
      branchCode: 'CSE',
      classId: 'cls-cse-1a',
      semester: 1,
      section: 'A',
      residenceType: 'day_scholar',
      gender: 'male',
      hostelId: null,
      hostelName: null,
      roomNo: null,
      parentName: 'Virender Katoch',
      parentPhone: '+91 94180 99004',
      parentUserId: null,
      cgpa: 6.45,
      sgpa: 6.45,
      backlogs: 1,
      examHall: 'Block B • Examination Hall 2',
      examSeat: 'Desk B-2',
    },
  },
  {
    id: 'usr-std-priya',
    email: 'priya.cse03@hiet.ac.in',
    fullName: 'Priya Verma',
    phone: '+91 94180 20003',
    boundDeviceId: null,
    isDemo: true,
    roles: [{ id: 'r-priya-std', userId: 'usr-std-priya', role: 'student', departmentId: 'dept-cse', departmentCode: 'CSE', classId: 'cls-cse-1a', isActive: true }],
    studentProfile: {
      userId: 'usr-std-priya',
      rollNo: 'HIET-CSE-2026-003',
      departmentId: 'dept-cse',
      branchCode: 'CSE',
      classId: 'cls-cse-1a',
      semester: 1,
      section: 'A',
      residenceType: 'hosteler',
      gender: 'female',
      hostelId: 'hst-girls-a',
      hostelName: 'Girls Hostel Block A',
      roomNo: 'A-204',
      parentName: 'Suresh Verma',
      parentPhone: '+91 94180 99003',
      parentUserId: null,
      cgpa: 8.95,
      sgpa: 8.95,
      backlogs: 0,
      examHall: 'Block A • Examination Hall 1',
      examSeat: 'Desk D-1',
    },
  },
  {
    id: 'usr-md-dushyant',
    email: 'md@hiet.ac.in',
    fullName: 'Mr. Dushyant Kaistha',
    employeeCode: 'HIET-MD-001',
    phone: '+91 94180 00001',
    isDemo: true,
    roles: [
      { id: 'r-md', userId: 'usr-md-dushyant', role: 'md', isActive: true },
    ],
  },
  {
    id: 'usr-principal-arjun',
    email: 'principal@hiet.ac.in',
    fullName: 'Dr. Arjun Kumar',
    employeeCode: 'HIET-PRI-001',
    phone: '+91 94180 00002',
    isDemo: true,
    roles: [
      { id: 'r-pri', userId: 'usr-principal-arjun', role: 'principal', isActive: true },
      { id: 'r-pri-adm', userId: 'usr-principal-arjun', role: 'admin', isActive: true },
    ],
  },
  {
    id: 'usr-admin-ctrl',
    email: 'admin@hiet.ac.in',
    fullName: 'Er. Vikram Singh (Admin)',
    employeeCode: 'HIET-ADM-001',
    phone: '+91 94180 00003',
    isDemo: true,
    roles: [{ id: 'r-adm', userId: 'usr-admin-ctrl', role: 'admin', isActive: true }],
  },
  {
    id: 'usr-security-ramesh',
    email: 'security@hiet.ac.in',
    fullName: 'Ramesh Thakur',
    employeeCode: 'HIET-SEC-001',
    phone: '+91 94180 00004',
    isDemo: true,
    roles: [{ id: 'r-sec', userId: 'usr-security-ramesh', role: 'security_guard', isActive: true }],
  },
  {
    id: 'usr-library-sunita',
    email: 'library@hiet.ac.in',
    fullName: 'Sunita Devi',
    employeeCode: 'HIET-LIB-001',
    phone: '+91 94180 00005',
    isDemo: true,
    roles: [{ id: 'r-lib', userId: 'usr-library-sunita', role: 'library_staff', isActive: true }],
  },
  {
    id: 'usr-parent-rajesh',
    email: 'rajesh.parent@hiet.ac.in',
    fullName: 'Rajesh Nanda',
    phone: '+91 94180 99001',
    isDemo: true,
    roles: [{ id: 'r-par', userId: 'usr-parent-rajesh', role: 'parent', isActive: true }],
  },
];

export function createInitialStoreState(): CampusStoreState {
  return {
    accounts: DEMO_ACCOUNTS,
    departments: [
      { id: 'dept-cse', code: 'CSE', name: 'Computer Science & Engineering', establishedYear: 2008 },
      { id: 'dept-ece', code: 'ECE', name: 'Electronics & Communication Engineering', establishedYear: 2008 },
      { id: 'dept-me', code: 'ME', name: 'Mechanical Engineering', establishedYear: 2009 },
      { id: 'dept-ce', code: 'CE', name: 'Civil Engineering', establishedYear: 2010 },
    ],
    classes: [
      { id: 'cls-cse-1a', departmentId: 'dept-cse', branchCode: 'CSE', semester: 1, section: 'A', academicYear: '2026-27' },
      { id: 'cls-ece-1a', departmentId: 'dept-ece', branchCode: 'ECE', semester: 1, section: 'A', academicYear: '2026-27' },
    ],
    subjects: [
      { id: 'sub-btcs104', departmentId: 'dept-cse', branchCode: 'CSE', code: 'BTCS104', name: 'Programming for Problem Solving', semester: 1, credits: 4, facultyUserId: 'usr-faculty-anuj', facultyName: 'Dr. Anuj Sharma' },
      { id: 'sub-btph101', departmentId: 'dept-cse', branchCode: 'CSE', code: 'BTPH101', name: 'Applied Physics', semester: 1, credits: 4, facultyUserId: 'usr-faculty-anuj', facultyName: 'Dr. Anuj Sharma' },
      { id: 'sub-btma102', departmentId: 'dept-cse', branchCode: 'CSE', code: 'BTMA102', name: 'Engineering Mathematics-I', semester: 1, credits: 4, facultyUserId: 'usr-warden-neha', facultyName: 'Ms. Neha Kapoor' },
      { id: 'sub-btee103', departmentId: 'dept-cse', branchCode: 'CSE', code: 'BTEE103', name: 'Basic Electrical Engineering', semester: 1, credits: 3, facultyUserId: 'usr-faculty-anuj', facultyName: 'Dr. Anuj Sharma' },
    ],
    hostels: [
      { id: 'hst-boys-b', code: 'BOYS-HOSTEL-B', name: 'Boys Hostel Block B', hostelType: 'boys', capacity: 180 },
      { id: 'hst-girls-a', code: 'GIRLS-HOSTEL-A', name: 'Girls Hostel Block A', hostelType: 'girls', capacity: 160 },
    ],
    campusZones: [
      { id: 'zn-acad', code: 'ACADEMIC_BLOCK', name: 'Academic Block', latitude: 32.2191, longitude: 76.1912, radiusMeters: 65, zoneType: 'academic' },
      { id: 'zn-lib', code: 'CENTRAL_LIBRARY', name: 'Library', latitude: 32.21932, longitude: 76.19155, radiusMeters: 40, zoneType: 'academic' },
      { id: 'zn-can', code: 'CAMPUS_CANTEEN', name: 'Canteen', latitude: 32.21895, longitude: 76.19085, radiusMeters: 35, zoneType: 'amenity' },
      { id: 'zn-gnd', code: 'SPORTS_GROUND', name: 'Ground', latitude: 32.2186, longitude: 76.1919, radiusMeters: 90, zoneType: 'sports' },
      { id: 'zn-boys', code: 'BOYS_HOSTEL', name: 'Boys Hostel', latitude: 32.2197, longitude: 76.1904, radiusMeters: 70, zoneType: 'residential' },
      { id: 'zn-girls', code: 'GIRLS_HOSTEL', name: 'Girls Hostel', latitude: 32.21995, longitude: 76.1921, radiusMeters: 70, zoneType: 'residential' },
    ],
    studentPresence: [
      { studentUserId: 'usr-std-aditya', studentName: 'Aditya Nanda', rollNo: 'HIET-CSE-2026-001', zoneId: 'zn-acad', zoneName: 'Academic Block', onCampus: true, source: 'qr_scan', updatedAt: new Date().toISOString() },
      { studentUserId: 'usr-std-simran', studentName: 'Simran Kaur', rollNo: 'HIET-CSE-2026-008', zoneId: 'zn-lib', zoneName: 'Library', onCampus: true, source: 'foreground_check', updatedAt: new Date().toISOString() },
      { studentUserId: 'usr-std-priya', studentName: 'Priya Verma', rollNo: 'HIET-CSE-2026-003', zoneId: 'zn-girls', zoneName: 'Girls Hostel', onCampus: true, source: 'hostel_roll_call', updatedAt: new Date().toISOString() },
      { studentUserId: 'usr-std-sahil', studentName: 'Sahil Katoch', rollNo: 'HIET-CSE-2026-004', zoneId: 'zn-can', zoneName: 'Canteen', onCampus: true, source: 'foreground_check', updatedAt: new Date().toISOString() },
    ],
    facultyPresence: [
      { facultyUserId: 'usr-faculty-anuj', facultyName: 'Dr. Anuj Sharma', departmentCode: 'CSE', presenceDate: today, inCollege: true, checkedInAt: '08:52 AM IST' },
      { facultyUserId: 'usr-warden-neha', facultyName: 'Ms. Neha Kapoor', departmentCode: 'CSE', presenceDate: today, inCollege: true, checkedInAt: '08:58 AM IST' },
      { facultyUserId: 'usr-principal-arjun', facultyName: 'Dr. Arjun Kumar', departmentCode: 'ADMIN', presenceDate: today, inCollege: true, checkedInAt: '08:45 AM IST' },
    ],
    attendanceSessions: [
      {
        id: 'sess-live-001',
        facultyUserId: 'usr-faculty-anuj',
        facultyName: 'Dr. Anuj Sharma',
        subjectId: 'sub-btcs104',
        subjectCode: 'BTCS104',
        subjectName: 'Programming for Problem Solving',
        classId: 'cls-cse-1a',
        classLabel: 'CSE Sem 1 Sec A',
        sessionDate: today,
        roomNo: 'AB-204',
        originLat: 32.2191,
        originLng: 76.1912,
        maxRadiusMeters: 15,
        isActive: true,
        scannedStudentIds: ['usr-std-simran', 'usr-std-priya'],
        createdAt: new Date().toISOString(),
      },
    ],
    qrSecrets: {
      'sess-live-001': {
        sessionId: 'sess-live-001',
        currentToken: 'HIET-QR-77219A',
        previousToken: null,
        expiresAtMs: Date.now() + 120_000,
        rotationCount: 1,
      },
    },
    regularAttendanceByStudentSubject: {
      'usr-std-aditya:sub-btcs104': { total: 24, present: 20 },
      'usr-std-aditya:sub-btph101': { total: 20, present: 15 },
      'usr-std-aditya:sub-btma102': { total: 22, present: 18 },
      'usr-std-aditya:sub-btee103': { total: 18, present: 14 },
      'usr-std-simran:sub-btcs104': { total: 24, present: 22 },
      'usr-std-simran:sub-btph101': { total: 20, present: 17 },
      'usr-std-simran:sub-btma102': { total: 22, present: 19 },
      'usr-std-simran:sub-btee103': { total: 18, present: 16 },
      'usr-std-sahil:sub-btcs104': { total: 24, present: 14 },
      'usr-std-sahil:sub-btph101': { total: 20, present: 13 },
      'usr-std-sahil:sub-btma102': { total: 22, present: 15 },
      'usr-std-sahil:sub-btee103': { total: 18, present: 11 },
      'usr-std-priya:sub-btcs104': { total: 24, present: 22 },
      'usr-std-priya:sub-btph101': { total: 20, present: 18 },
      'usr-std-priya:sub-btma102': { total: 22, present: 20 },
      'usr-std-priya:sub-btee103': { total: 18, present: 16 },
    },
    bonusAttendance: [
      {
        id: 'bon-01',
        studentUserId: 'usr-std-aditya',
        studentName: 'Aditya Nanda',
        rollNo: 'HIET-CSE-2026-001',
        subjectId: 'sub-btph101',
        subjectCode: 'BTPH101',
        semester: 1,
        lecturesAdded: 2,
        category: 'rd_lab',
        remarks: 'IoT Campus Sensor Prototype at R&D Lab',
        proofPath: 'rd-lab-cert-01.pdf',
        awardedByName: 'Dr. Anuj Sharma',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
    ],
    timetableSlots: [
      { id: 'tt-1', classId: 'cls-cse-1a', subjectCode: 'BTCS104', subjectName: 'Programming for Problem Solving', facultyName: 'Dr. Anuj Sharma', dayOfWeek: 1, startTime: '09:15', endTime: '10:15', roomNo: 'AB-204', status: 'scheduled' },
      { id: 'tt-2', classId: 'cls-cse-1a', subjectCode: 'BTMA102', subjectName: 'Engineering Mathematics-I', facultyName: 'Ms. Neha Kapoor', dayOfWeek: 1, startTime: '10:15', endTime: '11:15', roomNo: 'AB-204', status: 'scheduled' },
      { id: 'tt-3', classId: 'cls-cse-1a', subjectCode: 'BTPH101', subjectName: 'Applied Physics', facultyName: 'Dr. Anuj Sharma', dayOfWeek: 2, startTime: '11:30', endTime: '12:30', roomNo: 'AB-102', status: 'substituted' },
      { id: 'tt-4', classId: 'cls-cse-1a', subjectCode: 'BTEE103', subjectName: 'Basic Electrical Engineering', facultyName: 'Dr. Anuj Sharma', dayOfWeek: 3, startTime: '14:00', endTime: '15:00', roomNo: 'EE-Lab-1', status: 'scheduled' },
      { id: 'tt-5', classId: 'cls-cse-1a', subjectCode: 'BTCS104', subjectName: 'Programming Lab', facultyName: 'Dr. Anuj Sharma', dayOfWeek: 4, startTime: '10:15', endTime: '12:15', roomNo: 'CSE-Lab-2', status: 'scheduled' },
      { id: 'tt-6', classId: 'cls-cse-1a', subjectCode: 'BTMA102', subjectName: 'Engineering Mathematics-I', facultyName: 'Ms. Neha Kapoor', dayOfWeek: 5, startTime: '09:15', endTime: '10:15', roomNo: 'AB-204', status: 'scheduled' },
      { id: 'tt-7', classId: 'cls-cse-1a', subjectCode: 'BTPH101', subjectName: 'Applied Physics Tutorial', facultyName: 'Dr. Anuj Sharma', dayOfWeek: 6, startTime: '10:15', endTime: '11:15', roomNo: 'AB-102', status: 'scheduled' },
    ],
    syllabusUnits: [
      { id: 'syl-1', subjectId: 'sub-btcs104', subjectCode: 'BTCS104', unitNumber: 1, title: 'C Fundamentals & Control Flow', topicsSummary: 'Variables, loops, branching, recursion', isCompleted: true, completedAt: '2026-09-12' },
      { id: 'syl-2', subjectId: 'sub-btcs104', subjectCode: 'BTCS104', unitNumber: 2, title: 'Arrays, Pointers & Structures', topicsSummary: 'Memory layout, pointer arithmetic, structs', isCompleted: true, completedAt: '2026-10-05' },
      { id: 'syl-3', subjectId: 'sub-btcs104', subjectCode: 'BTCS104', unitNumber: 3, title: 'Dynamic Memory & File I/O', topicsSummary: 'malloc/free, binary & text file streams', isCompleted: false, completedAt: null },
      { id: 'syl-4', subjectId: 'sub-btph101', subjectCode: 'BTPH101', unitNumber: 1, title: 'Wave Optics & Lasers', topicsSummary: 'Interference, diffraction, He-Ne & Ruby lasers', isCompleted: true, completedAt: '2026-09-20' },
      { id: 'syl-5', subjectId: 'sub-btma102', subjectCode: 'BTMA102', unitNumber: 1, title: 'Matrices & Linear Systems', topicsSummary: 'Rank, eigenvalues, Cayley-Hamilton theorem', isCompleted: true, completedAt: '2026-09-25' },
      { id: 'syl-6', subjectId: 'sub-btma102', subjectCode: 'BTMA102', unitNumber: 2, title: 'Multivariable Calculus', topicsSummary: 'Partial derivatives, Jacobians, Taylor series', isCompleted: false, completedAt: null },
      { id: 'syl-7', subjectId: 'sub-btee103', subjectCode: 'BTEE103', unitNumber: 1, title: 'DC Circuits & Network Theorems', topicsSummary: 'Thevenin, Norton, Superposition, Kirchhoff laws', isCompleted: true, completedAt: '2026-09-28' },
      { id: 'syl-8', subjectId: 'sub-btee103', subjectCode: 'BTEE103', unitNumber: 2, title: 'AC Single-Phase & Three-Phase', topicsSummary: 'Phasors, resonance, star-delta transformations', isCompleted: false, completedAt: null },
    ],
    pyqPapers: [
      { id: 'pyq-1', subjectCode: 'BTCS104', subjectName: 'Programming for Problem Solving', branchCode: 'CSE', semester: 1, examYear: 2025, examSession: 'Nov-Dec', filePath: 'hptu-btcs104-2025.pdf' },
      { id: 'pyq-2', subjectCode: 'BTMA102', subjectName: 'Engineering Mathematics-I', branchCode: 'CSE', semester: 1, examYear: 2025, examSession: 'Nov-Dec', filePath: 'hptu-btma102-2025.pdf' },
      { id: 'pyq-3', subjectCode: 'BTPH101', subjectName: 'Applied Physics', branchCode: 'CSE', semester: 1, examYear: 2024, examSession: 'May-June', filePath: 'hptu-btph101-2024.pdf' },
    ],
    assignments: [
      {
        id: 'asg-1',
        subjectCode: 'BTCS104',
        subjectName: 'Programming for Problem Solving',
        classId: 'cls-cse-1a',
        title: 'Pointer-Based Linked List Implementation in C',
        instructions: 'Submit well-commented C source code and dry-run memory diagram PDF.',
        dueDate: '2026-12-30',
        maxMarks: 10,
      },
      {
        id: 'asg-2',
        subjectCode: 'BTPH101',
        subjectName: 'Applied Physics',
        classId: 'cls-cse-1a',
        title: 'Optical Fiber Attenuation Numerical Set',
        instructions: 'Solve all 8 HPTU numerical questions and upload PDF scan.',
        dueDate: '2027-01-04',
        maxMarks: 10,
        submissionText: 'Completed solutions 1-8 with step-by-step derivations.',
        submissionFile: 'optical-fiber-aditya.pdf',
        marksAwarded: 9,
        feedback: 'Clean derivations and accurate unit conversions.',
      },
    ],
    sessionalMarks: [
      { id: 'sm-1', studentUserId: 'usr-std-aditya', subjectCode: 'BTCS104', subjectName: 'Programming for Problem Solving', examLabel: 'MST-1', marksObtained: 26, maxMarks: 30, isPublished: true },
      { id: 'sm-2', studentUserId: 'usr-std-aditya', subjectCode: 'BTPH101', subjectName: 'Applied Physics', examLabel: 'MST-1', marksObtained: 24, maxMarks: 30, isPublished: true },
      { id: 'sm-3', studentUserId: 'usr-std-aditya', subjectCode: 'BTMA102', subjectName: 'Engineering Mathematics-I', examLabel: 'MST-1', marksObtained: 27, maxMarks: 30, isPublished: true },
    ],
    semesterResults: {
      'usr-std-aditya': [{ semester: 1, sgpa: 8.34, cgpa: 8.34, creditsEarned: 22, backlogs: 0, status: 'provisional' }],
      'usr-std-simran': [{ semester: 1, sgpa: 8.62, cgpa: 8.62, creditsEarned: 22, backlogs: 0, status: 'approved' }],
      'usr-std-sahil': [{ semester: 1, sgpa: 6.45, cgpa: 6.45, creditsEarned: 18, backlogs: 1, status: 'provisional' }],
      'usr-std-priya': [{ semester: 1, sgpa: 8.95, cgpa: 8.95, creditsEarned: 22, backlogs: 0, status: 'approved' }],
    },
    doubts: [
      {
        id: 'dbt-1',
        subjectCode: 'BTCS104',
        studentUserId: 'usr-std-aditya',
        studentName: 'Aditya Nanda',
        question: 'When passing a 2D array to a C function, why must column size be specified?',
        isPublishedFaq: true,
        isResolved: true,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        replies: [
          {
            id: 'rep-1',
            authorName: 'Dr. Anuj Sharma',
            message: 'The compiler needs the row stride (column count) to compute address offsets: base + (row * COLS + col) * sizeof(type).',
            createdAt: new Date(Date.now() - 82000000).toISOString(),
          },
        ],
      },
    ],
    busRoutes: [
      {
        id: 'bus-1',
        routeCode: 'HIET-BUS-01',
        routeName: 'Dharamshala → Gaggal → Shahpur Campus',
        driverName: 'Baldev Kumar',
        driverPhone: '+91 98160 44101',
        stops: [
          { name: 'Dharamshala Bus Stand', scheduledTime: '07:50 AM', passed: true },
          { name: 'Gaggal Chowk', scheduledTime: '08:15 AM', passed: true },
          { name: 'Rait Bazaar', scheduledTime: '08:30 AM', passed: false },
          { name: 'HIET Vidyanagar Gate', scheduledTime: '08:45 AM', passed: false },
        ],
        currentLat: 32.196,
        currentLng: 76.228,
        speedKmh: 38,
        distanceFromCampusKm: 4.8,
        etaMinutes: 9,
        hardwareStatus: 'ready_for_gps_hardware',
        lastTelemetryAt: new Date().toISOString(),
        arrivalAlertMinutes: 8,
        parentAlertsEnabled: true,
      },
      {
        id: 'bus-2',
        routeCode: 'HIET-BUS-02',
        routeName: 'Nurpur → Kotla → Shahpur Campus',
        driverName: 'Sukhdev Singh',
        driverPhone: '+91 98160 44102',
        stops: [
          { name: 'Nurpur Chowgan', scheduledTime: '07:45 AM', passed: true },
          { name: 'Kotla Bridge', scheduledTime: '08:20 AM', passed: false },
          { name: 'HIET Vidyanagar Gate', scheduledTime: '08:50 AM', passed: false },
        ],
        currentLat: 32.238,
        currentLng: 76.091,
        speedKmh: 42,
        distanceFromCampusKm: 11.2,
        etaMinutes: 18,
        hardwareStatus: 'ready_for_gps_hardware',
        lastTelemetryAt: new Date().toISOString(),
        arrivalAlertMinutes: 8,
        parentAlertsEnabled: true,
      },
    ],
    messMenu: [
      { dayOfWeek: 1, dayName: 'Monday', breakfast: 'Aloo Paratha, Curd & Tea', lunch: 'Rajma Chawal, Mix Veg & Roti', eveningTea: 'Samosa & Masala Chai', dinner: 'Dal Tadka, Paneer Bhurji & Rice', nutritionTags: ['High Protein', 'Balanced'], effectiveFrom: today },
      { dayOfWeek: 2, dayName: 'Tuesday', breakfast: 'Poha, Sprouts & Milk', lunch: 'Kadhi Pakora, Jeera Rice & Salad', eveningTea: 'Veg Sandwich & Coffee', dinner: 'Chana Masala, Aloo Jeera & Roti', nutritionTags: ['Fiber Rich'], effectiveFrom: today },
      { dayOfWeek: 3, dayName: 'Wednesday', breakfast: 'Chole Bhature & Lassi', lunch: 'Dal Makhani, Pulao & Raita', eveningTea: 'Bread Pakora & Tea', dinner: 'Soyabean Curry, Mix Dal & Roti', nutritionTags: ['Energy Boost'], effectiveFrom: today },
      { dayOfWeek: 4, dayName: 'Thursday', breakfast: 'Idli Sambar & Chutney', lunch: 'Kala Chana, Lauki Sabzi & Rice', eveningTea: 'Biscuits & Ginger Tea', dinner: 'Matar Paneer, Dal Fry & Chapati', nutritionTags: ['Light & Gut Safe'], effectiveFrom: today },
      { dayOfWeek: 5, dayName: 'Friday', breakfast: 'Paneer Paratha & Curd', lunch: 'Yellow Dal, Bhindi Masala & Roti', eveningTea: 'Noodles & Lemon Tea', dinner: 'Veg Biryani, Raita & Gulab Jamun', nutritionTags: ['Chef Special'], effectiveFrom: today },
      { dayOfWeek: 6, dayName: 'Saturday', breakfast: 'Masala Oats & Banana', lunch: 'Aloo Gobhi, Arhar Dal & Rice', eveningTea: 'Pakora Platter & Chai', dinner: 'Shahi Paneer, Dal & Tandoori Roti', nutritionTags: ['Weekend Feast'], effectiveFrom: today },
      { dayOfWeek: 7, dayName: 'Sunday', breakfast: 'Poori Sabzi & Halwa', lunch: 'Special Thali (Paneer, Dal, Pulao)', eveningTea: 'Cold Coffee & Cookies', dinner: 'Moong Khichdi & Warm Milk', nutritionTags: ['Sunday Special'], effectiveFrom: today },
    ],
    canteenMenu: [
      { id: 'cm-1', name: 'Masala Chai', category: 'Beverages', priceInr: 15, prepMinutes: 3, isAvailable: true },
      { id: 'cm-2', name: 'Cold Coffee', category: 'Beverages', priceInr: 45, prepMinutes: 4, isAvailable: true },
      { id: 'cm-3', name: 'Veg Grilled Sandwich', category: 'Snacks', priceInr: 50, prepMinutes: 7, isAvailable: true },
      { id: 'cm-4', name: 'Paneer Kathi Roll', category: 'Meals', priceInr: 80, prepMinutes: 10, isAvailable: true },
      { id: 'cm-5', name: 'Samosa Plate (2 pcs)', category: 'Snacks', priceInr: 30, prepMinutes: 3, isAvailable: true },
      { id: 'cm-6', name: 'Rajma Rice Bowl', category: 'Meals', priceInr: 70, prepMinutes: 6, isAvailable: true },
    ],
    canteenOrders: [
      {
        id: 'co-1',
        tokenCode: '#CAN-1042',
        userId: 'usr-std-aditya',
        customerName: 'Aditya Nanda',
        recessSlot: '01:00 PM – 01:45 PM (Lunch Recess)',
        items: [{ itemId: 'cm-4', name: 'Paneer Kathi Roll', qty: 1, priceInr: 80 }],
        totalInr: 80,
        status: 'ready',
        createdAt: new Date(Date.now() - 600000).toISOString(),
      },
    ],
    feesByStudent: {
      'usr-std-aditya': {
        academicYear: '2026-27',
        totalFeeInr: 92000,
        paidFeeInr: 92000,
        balanceInr: 0,
        receipts: [
          { id: 'rcp-1', receiptNo: 'HIET-FEE-2026-881', amountInr: 50000, paymentMode: 'UPI / NetBanking', paidAt: '2026-08-05' },
          { id: 'rcp-2', receiptNo: 'HIET-FEE-2026-994', amountInr: 42000, paymentMode: 'NEFT Institutional', paidAt: '2026-10-14' },
        ],
      },
      'usr-std-sahil': {
        academicYear: '2026-27',
        totalFeeInr: 80000,
        paidFeeInr: 65000,
        balanceInr: 15000,
        receipts: [
          { id: 'rcp-3', receiptNo: 'HIET-FEE-2026-712', amountInr: 65000, paymentMode: 'Bank Challan', paidAt: '2026-08-10' },
        ],
      },
      'usr-std-simran': {
        academicYear: '2026-27',
        totalFeeInr: 80000,
        paidFeeInr: 80000,
        balanceInr: 0,
        receipts: [
          { id: 'rcp-4', receiptNo: 'HIET-FEE-2026-845', amountInr: 80000, paymentMode: 'UPI / NetBanking', paidAt: '2026-08-06' },
        ],
      },
      'usr-std-priya': {
        academicYear: '2026-27',
        totalFeeInr: 92000,
        paidFeeInr: 92000,
        balanceInr: 0,
        receipts: [
          { id: 'rcp-5', receiptNo: 'HIET-FEE-2026-862', amountInr: 92000, paymentMode: 'NEFT Institutional', paidAt: '2026-08-07' },
        ],
      },
    },
    noDuesByStudent: {
      'usr-std-aditya': [
        { unit: 'library', label: 'Central Library', status: 'approved', reviewedByName: 'Sunita Devi', reviewedAt: '2026-12-01' },
        { unit: 'sports', label: 'Sports Complex', status: 'approved', reviewedByName: 'Sports Officer', reviewedAt: '2026-12-01' },
        { unit: 'hostel', label: 'Hostel Office', status: 'approved', reviewedByName: 'Dr. Anuj Sharma', reviewedAt: '2026-12-02' },
        { unit: 'accounts', label: 'Accounts & Finance', status: 'approved', reviewedByName: 'Accounts Desk', reviewedAt: '2026-12-02' },
        { unit: 'labs', label: 'Department Labs', status: 'approved', reviewedByName: 'Lab In-Charge', reviewedAt: '2026-12-02' },
      ],
      'usr-std-sahil': [
        { unit: 'library', label: 'Central Library', status: 'approved', reviewedByName: 'Sunita Devi', reviewedAt: '2026-12-01' },
        { unit: 'sports', label: 'Sports Complex', status: 'approved', reviewedByName: 'Sports Officer', reviewedAt: '2026-12-01' },
        { unit: 'hostel', label: 'Hostel Office', status: 'approved', reviewedByName: 'Day Scholar Exempt', reviewedAt: '2026-12-01' },
        { unit: 'accounts', label: 'Accounts & Finance', status: 'pending', holdReason: 'Balance semester fee Rs. 15,000 pending' },
        { unit: 'labs', label: 'Department Labs', status: 'approved', reviewedByName: 'Lab In-Charge', reviewedAt: '2026-12-02' },
      ],
      'usr-std-simran': [
        { unit: 'library', label: 'Central Library', status: 'approved', reviewedByName: 'Sunita Devi', reviewedAt: '2026-12-01' },
        { unit: 'sports', label: 'Sports Complex', status: 'approved', reviewedByName: 'Sports Officer', reviewedAt: '2026-12-01' },
        { unit: 'hostel', label: 'Hostel Office', status: 'approved', reviewedByName: 'Day Scholar Exempt', reviewedAt: '2026-12-01' },
        { unit: 'accounts', label: 'Accounts & Finance', status: 'approved', reviewedByName: 'Accounts Desk', reviewedAt: '2026-12-02' },
        { unit: 'labs', label: 'Department Labs', status: 'approved', reviewedByName: 'Lab In-Charge', reviewedAt: '2026-12-02' },
      ],
      'usr-std-priya': [
        { unit: 'library', label: 'Central Library', status: 'approved', reviewedByName: 'Sunita Devi', reviewedAt: '2026-12-01' },
        { unit: 'sports', label: 'Sports Complex', status: 'approved', reviewedByName: 'Sports Officer', reviewedAt: '2026-12-01' },
        { unit: 'hostel', label: 'Hostel Office', status: 'approved', reviewedByName: 'Ms. Neha Kapoor', reviewedAt: '2026-12-02' },
        { unit: 'accounts', label: 'Accounts & Finance', status: 'approved', reviewedByName: 'Accounts Desk', reviewedAt: '2026-12-02' },
        { unit: 'labs', label: 'Department Labs', status: 'approved', reviewedByName: 'Lab In-Charge', reviewedAt: '2026-12-02' },
      ],
    },
    placementDrives: [
      { id: 'plc-1', companyName: 'Infosys Finacle', roleTitle: 'Systems Engineer', ctcLpa: 5.5, minCgpa: 6.5, eligibleBranches: ['CSE', 'ECE'], deadline: '2027-01-18', applied: false },
      { id: 'plc-2', companyName: 'Orbinq Cloud Labs', roleTitle: 'Full-Stack Developer Intern', ctcLpa: 7.2, minCgpa: 7.5, eligibleBranches: ['CSE'], deadline: '2027-01-25', applied: true },
      { id: 'plc-3', companyName: 'Larsen & Toubro Tech', roleTitle: 'Embedded Engineer', ctcLpa: 6.0, minCgpa: 7.0, eligibleBranches: ['ECE', 'ME'], deadline: '2027-02-02', applied: false },
    ],
    interviewQuestions: [
      { id: 'iq-1', topic: 'React & TypeScript', roleTrack: 'Frontend', question: 'How does TanStack Query improve ERP dashboard performance over raw useEffect?', modelAnswer: 'It deduplicates concurrent requests, caches query keys, supports background refetching, and decouples server state from React Context.', tips: 'Explain query invalidation after mutations.' },
      { id: 'iq-2', topic: 'PostgreSQL Security', roleTrack: 'Backend', question: 'Why enforce Row-Level Security (RLS) instead of relying on frontend role checks?', modelAnswer: 'Client requests can be forged outside the browser; RLS evaluates auth.uid() and helper policies inside Postgres for every row.', tips: 'Mention SECURITY DEFINER helper functions.' },
      { id: 'iq-3', topic: 'Behavioral', roleTrack: 'HR', question: 'How did you eliminate proxy attendance in your campus ERP?', modelAnswer: 'Combined 7s rotating DB-isolated QR tokens with Haversine GPS radius checks and single-device ID locking.', tips: 'Mention edge cases like GPS drift and phone replacement.' },
    ],
    alumniMentors: [
      { id: 'alm-1', fullName: 'Rohan Thakur', graduationYear: 2021, company: 'Microsoft India', domain: 'Cloud & Distributed Systems', requested: false },
      { id: 'alm-2', fullName: 'Aakriti Sharma', graduationYear: 2022, company: 'Atlassian', domain: 'Frontend Architecture', requested: false },
    ],
    gatePasses: [
      { id: 'gp-1', studentUserId: 'usr-std-simran', studentName: 'Simran Kaur', rollNo: 'HIET-CSE-2026-008', destination: 'Shahpur Medical Store', reason: 'Prescription pickup during lunch recess', requestedExit: '01:10 PM', expectedReturn: '01:45 PM', status: 'approved', verificationToken: 'GP-SIMRAN-2026', approvedByName: 'Dr. Anuj Sharma' },
    ],
    hostelOutpasses: [
      { id: 'ho-boys-1', hostelId: 'hst-boys-b', hostelType: 'boys', hostelName: 'Boys Hostel Block B', studentUserId: 'usr-std-aditya', studentName: 'Aditya Nanda', rollNo: 'HIET-CSE-2026-001', roomNo: 'B-101', destination: 'Kangra Home Visit', reason: 'Weekend family function', departureAt: '2026-12-26 16:00', expectedReturnAt: '2026-12-27 19:00', status: 'pending', verificationToken: 'HO-ADITYA-881', isOverdue: false, parentAlertSent: false },
      { id: 'ho-girls-1', hostelId: 'hst-girls-a', hostelType: 'girls', hostelName: 'Girls Hostel Block A', studentUserId: 'usr-std-priya', studentName: 'Priya Verma', rollNo: 'HIET-CSE-2026-003', roomNo: 'A-204', destination: 'Dharamshala Library', reason: 'Hackathon prep books', departureAt: '2026-12-26 10:00', expectedReturnAt: '2026-12-26 17:30', status: 'approved', verificationToken: 'HO-PRIYA-304', isOverdue: false, parentAlertSent: true },
    ],
    hostelRollCall: [
      { studentUserId: 'usr-std-aditya', studentName: 'Aditya Nanda', rollNo: 'HIET-CSE-2026-001', roomNo: 'B-101', hostelId: 'hst-boys-b', hostelType: 'boys', shift: 'morning', status: 'in_hostel', updatedAt: '07:15 AM IST' },
      { studentUserId: 'usr-std-priya', studentName: 'Priya Verma', rollNo: 'HIET-CSE-2026-003', roomNo: 'A-204', hostelId: 'hst-girls-a', hostelType: 'girls', shift: 'morning', status: 'out_pass', updatedAt: '07:20 AM IST' },
    ],
    leaves: [
      { id: 'lv-1', studentUserId: 'usr-std-aditya', studentName: 'Aditya Nanda', rollNo: 'HIET-CSE-2026-001', classId: 'cls-cse-1a', category: 'medical', fromDate: '2026-12-28', toDate: '2026-12-29', reason: 'Viral fever recovery prescribed by Campus Dispensary', medicalCertName: 'dispensary-slip-101.pdf', status: 'pending', createdAt: new Date(Date.now() - 3600000).toISOString() },
    ],
    checkpointLogs: [
      { id: 'chk-1', passToken: 'HO-PRIYA-304', subjectName: 'Priya Verma (HIET-CSE-2026-003)', action: 'exit', guardName: 'Ramesh Thakur', notes: 'Girls Hostel Outpass verified at Main Gate', createdAt: '10:04 AM IST' },
    ],
    complaints: [
      { id: 'cmp-1', trackingCode: 'GRV-2026-104', isAnonymous: true, submittedBy: null, submittedByName: null, category: 'Infrastructure', priority: 'medium', description: 'Water cooler filter on Academic Block 2nd floor needs cartridge replacement.', status: 'open', createdAt: new Date(Date.now() - 7200000).toISOString() },
    ],
    maintenanceTickets: [
      { id: 'mnt-1', location: 'CSE Lab 2 • Workstation 14', description: 'Ethernet port intermittent link drop during practical exam.', priority: 'urgent', status: 'assigned', reportedByName: 'Dr. Anuj Sharma', createdAt: new Date(Date.now() - 14400000).toISOString() },
    ],
    lostFoundItems: [
      { id: 'lf-1', itemTitle: 'Casio fx-991EX Scientific Calculator', foundLocation: 'Examination Hall 1', hiddenVerificationHint: 'Sticker with initials on back cover', status: 'unclaimed', createdAt: new Date(Date.now() - 86400000).toISOString() },
    ],
    achievements: [
      { id: 'ach-1', studentUserId: 'usr-std-priya', studentName: 'Priya Verma', title: 'Smart India Hackathon Regional Finalist', category: 'Hackathon', certificateName: 'sih-2026-finalist.pdf', status: 'approved', createdAt: '2026-11-18' },
    ],
    libraryBooks: [
      { id: 'lib-1', isbn: '978-0262046305', title: 'Introduction to Algorithms (CLRS)', author: 'Cormen, Leiserson, Rivest', shelfLocation: 'CS-A-12', totalCopies: 6, availableCopies: 4 },
      { id: 'lib-2', isbn: '978-0132350884', title: 'Clean Code', author: 'Robert C. Martin', shelfLocation: 'CS-B-04', totalCopies: 4, availableCopies: 3 },
      { id: 'lib-3', isbn: '978-0131103627', title: 'The C Programming Language', author: 'Kernighan & Ritchie', shelfLocation: 'CS-A-01', totalCopies: 8, availableCopies: 6 },
    ],
    libraryIssues: [
      { id: 'iss-1', bookId: 'lib-1', bookTitle: 'Introduction to Algorithms (CLRS)', studentUserId: 'usr-std-aditya', studentName: 'Aditya Nanda', issuedAt: '2026-12-10', dueDate: '2026-12-28', returnedAt: null, renewalRequested: false },
    ],
    events: [
      { id: 'evt-1', title: 'HIET TechSprint Hackathon 2027', category: 'Technical', eventDate: '2027-01-20', venue: 'Main Auditorium', description: '24-hour institutional innovation challenge powered by Orbinq.', registered: true, passToken: 'EVT-TS-ADITYA-01', checkedIn: false },
      { id: 'evt-2', title: 'HPTU Annual Athletics Meet', category: 'Sports', eventDate: '2027-02-12', venue: 'HIET Sports Ground', description: 'Inter-departmental track & field championship.', registered: false, checkedIn: false },
    ],
    galleryPhotos: [
      { id: 'gal-1', title: 'Main Academic Block', category: 'Academic Blocks', imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fm=webp&fit=crop&w=900&h=506&q=80', caption: 'HIET Shahpur Central Academic Wing overlooking Dhauladhar ranges' },
      { id: 'gal-2', title: 'High-Performance Computing Lab', category: 'Computer Labs', imageUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fm=webp&fit=crop&w=900&h=506&q=80', caption: 'CSE R&D and Systems Programming Laboratory' },
      { id: 'gal-3', title: 'Mechanical Engineering Workshop', category: 'Workshops', imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fm=webp&fit=crop&w=900&h=506&q=80', caption: 'CAD/CAM and CNC Machining Workshop' },
      { id: 'gal-4', title: 'Campus Sports Ground', category: 'Sports Grounds', imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fm=webp&fit=crop&w=900&h=506&q=80', caption: 'Multi-sport athletics & cricket arena' },
      { id: 'gal-5', title: 'Annual Tech-Fest Showcase', category: 'Tech Events', imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fm=webp&fit=crop&w=900&h=506&q=80', caption: 'Student engineering expo & keynote stage' },
    ],
    notices: [
      { id: 'not-1', title: 'HPTU End-Semester No-Dues Clearance Window Open', body: 'All students must obtain digital clearance from Library, Accounts, Labs, Sports, and Hostel before generating their Hall Ticket.', audienceScope: 'all', targetLabel: 'All Campus', isEmergency: false, expiresAt: '2027-01-15', publishedByName: 'Dr. Arjun Kumar (Principal)', createdAt: new Date(Date.now() - 3600000 * 6).toISOString() },
      { id: 'not-2', title: 'CSE Sem 1 R&D Bonus Attendance Submissions', body: 'Students participating in approved R&D Lab or Hackathon tracks may submit proof to Dr. Anuj Sharma for semester-end bonus lecture credit.', audienceScope: 'department', targetLabel: 'CSE Department', isEmergency: false, expiresAt: '2027-01-10', publishedByName: 'Dr. Anuj Sharma (HOD CSE)', createdAt: new Date(Date.now() - 3600000 * 2).toISOString() },
    ],
    deliveryLogs: [
      { id: 'dl-seed-1', channel: 'whatsapp_adapter', recipient: '+91 94180 99003', templateKey: 'hostel_outpass_approved', messagePreview: 'HIET Alert: Priya Verma outpass approved for Dharamshala Library.', status: 'ready_for_api_key', createdAt: new Date(Date.now() - 7200000).toISOString() },
    ],
    examHallCheckIns: [
      { id: 'ehc-1', rollNo: 'HIET-CSE-2026-008', studentName: 'Simran Kaur', examHall: 'Block A • Examination Hall 1', examSeat: 'Desk A-4', checkedInBy: 'Dr. Anuj Sharma', checkedInAt: '09:14 AM IST' },
    ],
    parentWhatsappConsent: {
      'usr-std-aditya': true,
      'usr-std-simran': true,
      'usr-std-sahil': true,
      'usr-std-priya': true,
    },
  };
}

export function computeStudentSubjectsAttendance(
  store: CampusStoreState,
  studentUserId: string
): SubjectAttendanceSummary[] {
  return store.subjects.map((sub) => {
    const key = `${studentUserId}:${sub.id}`;
    const reg = store.regularAttendanceByStudentSubject[key] ?? { total: 18, present: 15 };
    const bonus = store.bonusAttendance
      .filter((b) => b.studentUserId === studentUserId && b.subjectId === sub.id)
      .reduce((acc, item) => acc + item.lecturesAdded, 0);
    const metrics = computeEffectiveAttendance(reg.total, reg.present, bonus);
    return {
      subjectId: sub.id,
      subjectCode: sub.code,
      subjectName: sub.name,
      totalSessions: metrics.totalSessions,
      regularPresent: metrics.regularPresent,
      bonusLectures: metrics.bonusLectures,
      effectivePercentage: metrics.effectivePercentage,
      regularPercentage: metrics.regularPercentage,
      riskTier: metrics.riskTier,
      classesNeededFor75: metrics.classesNeededFor75,
    };
  });
}
