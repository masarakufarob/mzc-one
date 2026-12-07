export const USER_ROLES = [
  'Super Administrator',
  'College Administrator',
  'Registrar',
  'Deputy Registrar',
  'Head of Department',
  'Lecturer',
  'Subject Coordinator',
  'Examination Officer',
  'Finance Officer',
  'Accounts Clerk',
  'Residence Officer',
  'Librarian',
  'Human Resources Officer',
  'Student',
  'Management / Principal',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type StudentStatus =
  | 'Applicant'
  | 'Active'
  | 'Deferred'
  | 'Suspended'
  | 'Completed'
  | 'Withdrawn';

export type MarkStatus = 'DRAFT' | 'MODERATED' | 'APPROVED';

export type Permission =
  | 'dashboard:view'
  | 'students:read'
  | 'students:write'
  | 'staff:read'
  | 'staff:write'
  | 'staff:approve_leave'
  | 'academics:read'
  | 'academics:write'
  | 'exams:read'
  | 'exams:enter_marks'
  | 'exams:moderate_marks'
  | 'exams:approve_results'
  | 'finance:read'
  | 'finance:write'
  | 'finance:sage_sync'
  | 'attendance:read'
  | 'attendance:write'
  | 'library:read'
  | 'library:write'
  | 'residence:read'
  | 'residence:write'
  | 'notices:read'
  | 'notices:write'
  | 'reports:view'
  | 'settings:manage'
  | 'audit:view'
  | 'ai:use'
  | 'portal:student'
  | 'portal:staff';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  staffId: number | null;
  studentId: number | null;
  mustChangePassword: boolean;
  permissions: Permission[];
}

export interface GradeBand {
  grade: string;
  label: string;
  minScore: number;
  maxScore: number;
  passed: boolean;
}

export interface InvoiceRecord {
  id: number;
  invoiceNumber: string;
  studentId: number;
  description: string;
  amount: number;
  paidAmount: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  dueDate: string;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  currentEnrolment: number;
  maleStudents: number;
  femaleStudents: number;
  totalStaff: number;
  activeProgrammes: number;
  currentIntakes: number;
  outstandingFees: number;
  totalFeeCollections: number;
  attendancePercentage: number;
  examPassRate: number;
  enrolmentByProgramme: Array<{ code: string; name: string; count: number }>;
  monthlyCollections: Array<{ month: string; amount: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
  upcomingEvents: Array<{
    id: number;
    title: string;
    eventDate: string;
    eventTime: string;
    venue: string;
    category: string;
  }>;
  todaysBirthdays: Array<{
    id: number;
    fullName: string;
    personType: 'Student' | 'Staff';
    detail: string;
  }>;
  officialNotices: Array<{
    id: number;
    title: string;
    category: string;
    targetAudience: string;
    body: string;
    authorName: string;
    pinned: number;
    publishedAt: string;
  }>;
}
