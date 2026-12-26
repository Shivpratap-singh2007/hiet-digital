import type { AppRole } from '@/config/constants';

export type ResidenceType = 'day_scholar' | 'hosteler';
export type GenderType = 'male' | 'female' | 'other';
export type HostelType = 'boys' | 'girls';
export type BonusCategory = 'rd_lab' | 'ncc' | 'nss' | 'hackathon' | 'sports' | 'college_event' | 'other';
export type LeaveCategory = 'normal' | 'medical' | 'duty';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'checked_out' | 'returned' | 'expired' | 'revoked';
export type RiskTier = 'Safe' | 'Medium' | 'High' | 'Critical';
export type CanteenStatus = 'placed' | 'preparing' | 'ready' | 'collected' | 'cancelled';

export interface UserRoleAssignment {
  id: string;
  userId: string;
  role: AppRole;
  departmentId?: string | null;
  departmentCode?: string | null;
  classId?: string | null;
  classLabel?: string | null;
  hostelId?: string | null;
  hostelName?: string | null;
  hostelType?: HostelType | null;
  isActive: boolean;
}

export interface StudentProfile {
  userId: string;
  rollNo: string;
  departmentId: string;
  branchCode: string;
  classId: string;
  semester: number;
  section: string;
  residenceType: ResidenceType;
  gender: GenderType;
  hostelId: string | null;
  hostelName: string | null;
  roomNo: string | null;
  parentName: string;
  parentPhone: string;
  parentUserId: string | null;
  cgpa: number;
  sgpa: number;
  backlogs: number;
  examHall: string;
  examSeat: string;
}

export interface UserAccount {
  id: string;
  email: string;
  fullName: string;
  employeeCode?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  boundDeviceId?: string | null;
  roles: UserRoleAssignment[];
  studentProfile?: StudentProfile | null;
  isDemo: boolean;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  establishedYear: number;
}

export interface CollegeClass {
  id: string;
  departmentId: string;
  branchCode: string;
  semester: number;
  section: string;
  academicYear: string;
}

export interface SubjectItem {
  id: string;
  departmentId: string;
  branchCode: string;
  code: string;
  name: string;
  semester: number;
  credits: number;
  facultyUserId: string;
  facultyName: string;
}

export interface HostelRecord {
  id: string;
  code: string;
  name: string;
  hostelType: HostelType;
  capacity: number;
}

export interface CampusZone {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  zoneType: 'academic' | 'amenity' | 'sports' | 'residential';
}

export interface StudentZonePresence {
  studentUserId: string;
  studentName: string;
  rollNo: string;
  zoneId: string;
  zoneName: string;
  onCampus: boolean;
  source: 'qr_scan' | 'hostel_roll_call' | 'gate_scan' | 'foreground_check';
  updatedAt: string;
}

export interface FacultyDailyPresence {
  facultyUserId: string;
  facultyName: string;
  departmentCode: string;
  presenceDate: string;
  inCollege: boolean;
  checkedInAt: string;
}

export interface AttendanceSession {
  id: string;
  facultyUserId: string;
  facultyName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classId: string;
  classLabel: string;
  sessionDate: string;
  roomNo: string;
  originLat: number;
  originLng: number;
  maxRadiusMeters: number;
  isActive: boolean;
  scannedStudentIds: string[];
  createdAt: string;
}

export interface SubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  totalSessions: number;
  regularPresent: number;
  bonusLectures: number;
  effectivePercentage: number;
  regularPercentage: number;
  riskTier: RiskTier;
  classesNeededFor75: number;
}

export interface BonusAttendanceEntry {
  id: string;
  studentUserId: string;
  studentName: string;
  rollNo: string;
  subjectId: string;
  subjectCode: string;
  semester: number;
  lecturesAdded: number;
  category: BonusCategory;
  remarks: string;
  proofPath?: string | null;
  awardedByName: string;
  createdAt: string;
}

export interface TimetableSlot {
  id: string;
  classId: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  dayOfWeek: number; // 1=Mon .. 6=Sat
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  roomNo: string;
  status: 'scheduled' | 'substituted' | 'cancelled';
}

export interface SyllabusUnit {
  id: string;
  subjectId: string;
  subjectCode: string;
  unitNumber: number;
  title: string;
  topicsSummary: string;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface PyqPaper {
  id: string;
  subjectCode: string;
  subjectName: string;
  branchCode: string;
  semester: number;
  examYear: number;
  examSession: string;
  filePath: string;
}

export interface AssignmentSubmission {
  studentUserId: string;
  studentName: string;
  rollNo: string;
  submissionText: string;
  submissionFile: string;
  submittedAt: string;
  marksAwarded?: number;
  feedback?: string;
}

export interface AssignmentItem {
  id: string;
  subjectCode: string;
  subjectName: string;
  classId: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxMarks: number;
  submissionText?: string;
  submissionFile?: string;
  marksAwarded?: number;
  feedback?: string;
  submissionsByStudent?: Record<string, AssignmentSubmission>;
}

export interface SessionalMark {
  id: string;
  studentUserId: string;
  subjectCode: string;
  subjectName: string;
  examLabel: string;
  marksObtained: number;
  maxMarks: number;
  isPublished: boolean;
}

export interface SemesterResult {
  semester: number;
  sgpa: number;
  cgpa: number;
  creditsEarned: number;
  backlogs: number;
  status: 'provisional' | 'approved';
}

export interface AcademicDoubt {
  id: string;
  subjectCode: string;
  studentUserId: string;
  studentName: string;
  question: string;
  attachmentName?: string;
  isPublishedFaq: boolean;
  isResolved: boolean;
  createdAt: string;
  replies: { id: string; authorName: string; message: string; createdAt: string }[];
}

export interface BusRouteTelemetry {
  id: string;
  routeCode: string;
  routeName: string;
  driverName: string;
  driverPhone: string;
  stops: { name: string; scheduledTime: string; passed: boolean }[];
  currentLat: number;
  currentLng: number;
  speedKmh: number;
  distanceFromCampusKm: number;
  etaMinutes: number;
  hardwareStatus: 'configured_live' | 'ready_for_gps_hardware';
  lastTelemetryAt: string;
  arrivalAlertMinutes: number;
  parentAlertsEnabled: boolean;
}

export interface MessMenuDay {
  dayOfWeek: number;
  dayName: string;
  breakfast: string;
  lunch: string;
  eveningTea: string;
  dinner: string;
  nutritionTags: string[];
  effectiveFrom: string;
}

export interface CanteenMenuItem {
  id: string;
  name: string;
  category: 'Beverages' | 'Snacks' | 'Meals';
  priceInr: number;
  prepMinutes: number;
  isAvailable: boolean;
}

export interface CanteenOrder {
  id: string;
  tokenCode: string;
  userId: string;
  customerName: string;
  recessSlot: string;
  items: { itemId: string; name: string; qty: number; priceInr: number }[];
  totalInr: number;
  status: CanteenStatus;
  createdAt: string;
}

export interface FeeSummary {
  academicYear: string;
  totalFeeInr: number;
  paidFeeInr: number;
  balanceInr: number;
  receipts: {
    id: string;
    receiptNo: string;
    amountInr: number;
    paymentMode: string;
    paidAt: string;
  }[];
}

export interface NoDuesUnit {
  unit: 'library' | 'sports' | 'hostel' | 'accounts' | 'labs';
  label: string;
  status: ApprovalStatus;
  holdReason?: string;
  disputeNote?: string;
  reviewedByName?: string;
  reviewedAt?: string;
}

export interface PlacementDrive {
  id: string;
  companyName: string;
  roleTitle: string;
  ctcLpa: number;
  minCgpa: number;
  eligibleBranches: string[];
  deadline: string;
  applied: boolean;
  applicationStatus?: 'applied' | 'shortlisted' | 'interview' | 'selected' | 'rejected';
}

export interface InterviewQuestionItem {
  id: string;
  topic: string;
  roleTrack: string;
  question: string;
  modelAnswer: string;
  tips: string;
}

export interface AlumniMentor {
  id: string;
  fullName: string;
  graduationYear: number;
  company: string;
  domain: string;
  requested: boolean;
}

export interface GatePassRecord {
  id: string;
  studentUserId: string;
  studentName: string;
  rollNo: string;
  destination: string;
  reason: string;
  requestedExit: string;
  expectedReturn: string;
  status: ApprovalStatus;
  verificationToken: string;
  approvedByName?: string;
}

export interface HostelOutpassRecord {
  id: string;
  hostelId: string;
  hostelType: HostelType;
  hostelName: string;
  studentUserId: string;
  studentName: string;
  rollNo: string;
  roomNo: string;
  destination: string;
  reason: string;
  departureAt: string;
  expectedReturnAt: string;
  status: ApprovalStatus;
  verificationToken: string;
  isOverdue: boolean;
  parentAlertSent: boolean;
}

export interface HostelRollCallEntry {
  studentUserId: string;
  studentName: string;
  rollNo: string;
  roomNo: string;
  hostelId: string;
  hostelType: HostelType;
  shift: 'morning' | 'night';
  status: 'in_hostel' | 'out_pass' | 'on_leave' | 'absent';
  updatedAt: string;
}

export interface LeaveApplication {
  id: string;
  studentUserId: string;
  studentName: string;
  rollNo: string;
  classId: string;
  category: LeaveCategory;
  fromDate: string;
  toDate: string;
  reason: string;
  medicalCertName?: string | null;
  status: ApprovalStatus;
  reviewRemarks?: string;
  createdAt: string;
}

export interface CheckpointLog {
  id: string;
  passToken?: string;
  subjectName: string;
  action: 'exit' | 'entry' | 'visitor_in' | 'rejected';
  vehicleNo?: string;
  guardName: string;
  notes: string;
  createdAt: string;
}

export interface ComplaintRecord {
  id: string;
  trackingCode: string;
  isAnonymous: boolean;
  submittedBy: string | null;
  submittedByName: string | null;
  category: string;
  priority: 'low' | 'medium' | 'urgent';
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  resolutionNotes?: string;
  createdAt: string;
}

export interface MaintenanceTicket {
  id: string;
  location: string;
  description: string;
  priority: 'low' | 'medium' | 'urgent';
  status: 'open' | 'assigned' | 'resolved';
  photoName?: string;
  technicianName?: string;
  technicianNotes?: string;
  reportedByName: string;
  createdAt: string;
}

export interface LostFoundItem {
  id: string;
  itemTitle: string;
  foundLocation: string;
  hiddenVerificationHint: string;
  status: 'unclaimed' | 'claim_pending' | 'handed_over';
  claimantName?: string;
  claimProofNote?: string;
  handedOverByName?: string;
  handedOverAt?: string;
  createdAt: string;
}

export interface AchievementItem {
  id: string;
  studentUserId: string;
  studentName: string;
  title: string;
  category: string;
  certificateName?: string;
  status: ApprovalStatus;
  reviewRemarks?: string;
  createdAt: string;
}

export interface ExamHallCheckIn {
  id: string;
  rollNo: string;
  studentName: string;
  examHall: string;
  examSeat: string;
  checkedInBy: string;
  checkedInAt: string;
}

export interface LibraryBook {
  id: string;
  isbn: string;
  title: string;
  author: string;
  shelfLocation: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LibraryIssue {
  id: string;
  bookId: string;
  bookTitle: string;
  studentUserId: string;
  studentName: string;
  issuedAt: string;
  dueDate: string;
  returnedAt?: string | null;
  renewalRequested: boolean;
}

export interface CampusEventItem {
  id: string;
  title: string;
  category: string;
  eventDate: string;
  venue: string;
  description: string;
  registered: boolean;
  passToken?: string;
  checkedIn: boolean;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  category: 'Academic Blocks' | 'Computer Labs' | 'Workshops' | 'Sports Grounds' | 'Tech Events';
  imageUrl: string;
  caption: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  audienceScope: 'all' | 'department' | 'class' | 'hostel' | 'personal';
  targetLabel: string;
  isEmergency: boolean;
  expiresAt?: string;
  publishedByName: string;
  createdAt: string;
}

export interface DeliveryLogEntry {
  id: string;
  channel: 'in_app' | 'whatsapp_adapter' | 'sim_sms_adapter';
  recipient: string;
  templateKey: string;
  messagePreview: string;
  status: 'delivered' | 'ready_for_api_key' | 'suppressed_duplicate';
  createdAt: string;
}
