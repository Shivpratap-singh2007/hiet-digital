export const APP_META = {
  name: 'HIET Digital Campus',
  shortName: 'HIET Campus',
  institution: 'Himachal Institute of Engineering & Technology',
  location: 'Vidyanagar, Shahpur, Distt. Kangra (H.P.)',
  university: 'HPTU Hamirpur • AICTE Approved',
  vendor: 'Engineered by Orbinq',
  timezone: 'Asia/Kolkata',
} as const;

export const THEME_COLORS = {
  navyDeep: '#0A192F',
  navyInteractive: '#172A46',
  navyHover: '#1D3B66',
  richBlack: '#090D16',
  charcoalSlate: '#475569',
  pureWhite: '#FFFFFF',
  canvasOffWhite: '#F8FAFC',
  borderLight: '#E2E8F0',
  safeGreen: '#059669',
  pendingAmber: '#D97706',
  criticalRed: '#DC2626',
} as const;

export type AppRole =
  | 'admin'
  | 'md'
  | 'principal'
  | 'hod'
  | 'class_incharge'
  | 'faculty'
  | 'warden'
  | 'security_guard'
  | 'library_staff'
  | 'student'
  | 'parent';

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'System Admin',
  md: 'Managing Director',
  principal: 'Principal',
  hod: 'Head of Department',
  class_incharge: 'Class In-Charge',
  faculty: 'Faculty',
  warden: 'Hostel Warden',
  security_guard: 'Security Guard',
  library_staff: 'Library Staff',
  student: 'Student',
  parent: 'Parent / Guardian',
};

export const QR_CONFIG = {
  rotationSeconds: 7,
  expirySeconds: 12,
  defaultRadiusMeters: 15,
  minRadiusMeters: 10,
  maxRadiusMeters: 30,
} as const;

export const ALLOWED_CANTEEN_SLOTS = [
  '10:30 AM – 10:45 AM (Short Break)',
  '01:00 PM – 01:45 PM (Lunch Recess)',
  '03:30 PM – 04:00 PM (Evening Break)',
] as const;
