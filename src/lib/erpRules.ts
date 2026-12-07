import type { GradeBand, InvoiceRecord, MarkStatus, Permission, UserRole } from '../types/erp';

export const DEFAULT_GRADE_BANDS: GradeBand[] = [
  { grade: '1', label: 'Distinction', minScore: 75, maxScore: 100, passed: true },
  { grade: '2.1', label: 'Merit', minScore: 65, maxScore: 74, passed: true },
  { grade: '2.2', label: 'Credit', minScore: 60, maxScore: 64, passed: true },
  { grade: '3', label: 'Pass', minScore: 50, maxScore: 59, passed: true },
  { grade: 'SUPP', label: 'Supplementary', minScore: 40, maxScore: 49, passed: false },
  { grade: 'FAIL', label: 'Fail', minScore: 0, maxScore: 39, passed: false },
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  'Super Administrator': [
    'dashboard:view', 'students:read', 'students:write', 'staff:read', 'staff:write', 'staff:approve_leave',
    'academics:read', 'academics:write', 'exams:read', 'exams:enter_marks', 'exams:moderate_marks',
    'exams:approve_results', 'finance:read', 'finance:write', 'finance:sage_sync', 'attendance:read',
    'attendance:write', 'library:read', 'library:write', 'residence:read', 'residence:write',
    'notices:read', 'notices:write', 'reports:view', 'settings:manage', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'College Administrator': [
    'dashboard:view', 'students:read', 'students:write', 'staff:read', 'staff:write', 'staff:approve_leave',
    'academics:read', 'academics:write', 'exams:read', 'finance:read', 'attendance:read', 'attendance:write',
    'library:read', 'residence:read', 'residence:write', 'notices:read', 'notices:write', 'reports:view',
    'settings:manage', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'Registrar': [
    'dashboard:view', 'students:read', 'students:write', 'academics:read', 'academics:write',
    'exams:read', 'exams:approve_results', 'attendance:read', 'notices:read', 'notices:write',
    'reports:view', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'Deputy Registrar': [
    'dashboard:view', 'students:read', 'students:write', 'academics:read', 'academics:write',
    'exams:read', 'attendance:read', 'notices:read', 'notices:write', 'reports:view', 'ai:use', 'portal:staff',
  ],
  'Head of Department': [
    'dashboard:view', 'students:read', 'staff:read', 'staff:approve_leave', 'academics:read', 'academics:write',
    'exams:read', 'exams:moderate_marks', 'attendance:read', 'attendance:write', 'notices:read', 'notices:write',
    'reports:view', 'ai:use', 'portal:staff',
  ],
  'Lecturer': [
    'dashboard:view', 'students:read', 'academics:read', 'exams:read', 'exams:enter_marks',
    'attendance:read', 'attendance:write', 'notices:read', 'ai:use', 'portal:staff',
  ],
  'Subject Coordinator': [
    'dashboard:view', 'students:read', 'academics:read', 'exams:read', 'exams:enter_marks',
    'exams:moderate_marks', 'attendance:read', 'notices:read', 'reports:view', 'ai:use', 'portal:staff',
  ],
  'Examination Officer': [
    'dashboard:view', 'students:read', 'academics:read', 'exams:read', 'exams:approve_results',
    'notices:read', 'notices:write', 'reports:view', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'Finance Officer': [
    'dashboard:view', 'students:read', 'finance:read', 'finance:write', 'finance:sage_sync',
    'notices:read', 'notices:write', 'reports:view', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'Accounts Clerk': [
    'dashboard:view', 'students:read', 'finance:read', 'finance:write', 'notices:read', 'reports:view',
    'ai:use', 'portal:staff',
  ],
  'Residence Officer': [
    'dashboard:view', 'students:read', 'residence:read', 'residence:write', 'notices:read', 'notices:write',
    'reports:view', 'ai:use', 'portal:staff',
  ],
  'Librarian': [
    'dashboard:view', 'students:read', 'library:read', 'library:write', 'notices:read', 'reports:view',
    'ai:use', 'portal:staff',
  ],
  'Human Resources Officer': [
    'dashboard:view', 'staff:read', 'staff:write', 'staff:approve_leave', 'attendance:read', 'attendance:write',
    'notices:read', 'notices:write', 'reports:view', 'ai:use', 'portal:staff',
  ],
  'Management / Principal': [
    'dashboard:view', 'students:read', 'staff:read', 'staff:approve_leave', 'academics:read',
    'exams:read', 'exams:approve_results', 'finance:read', 'attendance:read', 'library:read',
    'residence:read', 'notices:read', 'notices:write', 'reports:view', 'audit:view', 'ai:use', 'portal:staff',
  ],
  'Student': [
    'dashboard:view', 'academics:read', 'exams:read', 'finance:read', 'attendance:read',
    'library:read', 'residence:read', 'notices:read', 'ai:use', 'portal:student',
  ],
};

export function getPermissionsForRole(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return getPermissionsForRole(role).includes(permission);
}

export function formatStudentNumber(year: number, sequence: number, prefix = 'MZC'): string {
  const cleanPrefix = prefix.trim().toUpperCase() || 'MZC';
  const padded = String(Math.max(1, sequence)).padStart(4, '0');
  return `${cleanPrefix}${year}-${padded}`;
}

export function buildStudentInstitutionalEmail(studentNumber: string): string {
  return `${studentNumber.trim().toLowerCase()}@student.morganzintec.ac.zw`;
}

export function buildStaffInstitutionalEmail(surname: string, firstName?: string): string {
  const cleanSurname = surname.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanFirst = (firstName ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!cleanSurname) {
    return 'staff@morganzintec.ac.zw';
  }
  return cleanFirst && cleanFirst.length > 0 && cleanSurname.length < 3
    ? `${cleanFirst}.${cleanSurname}@morganzintec.ac.zw`
    : `${cleanSurname}@morganzintec.ac.zw`;
}

export function calculateWeightedMark(
  courseworkMark: number,
  examMark: number,
  courseworkWeight = 40,
  examWeight = 60
): number {
  const cw = Math.max(0, Math.min(100, courseworkMark));
  const ex = Math.max(0, Math.min(100, examMark));
  const totalWeight = courseworkWeight + examWeight;
  if (totalWeight <= 0) {
    return 0;
  }
  const weighted = (cw * courseworkWeight + ex * examWeight) / totalWeight;
  return Math.round(weighted * 10) / 10;
}

export function resolveGrade(
  totalMark: number,
  bands: GradeBand[] = DEFAULT_GRADE_BANDS
): GradeBand {
  const rounded = Math.round(totalMark);
  const sorted = [...bands].sort((a, b) => b.minScore - a.minScore);
  const match = sorted.find((b) => rounded >= b.minScore && rounded <= b.maxScore);
  return match ?? sorted[sorted.length - 1];
}

export function canTransitionMarkStatus(
  currentStatus: MarkStatus,
  nextStatus: MarkStatus,
  role: UserRole
): { allowed: boolean; reason?: string } {
  if (nextStatus === 'DRAFT' && currentStatus === 'DRAFT') {
    if (!hasPermission(role, 'exams:enter_marks')) {
      return { allowed: false, reason: 'Only authorized lecturers or coordinators can capture marks.' };
    }
    return { allowed: true };
  }
  if (currentStatus === 'DRAFT' && nextStatus === 'MODERATED') {
    if (!hasPermission(role, 'exams:moderate_marks')) {
      return { allowed: false, reason: 'Only a Subject Coordinator, HoD, or Super Admin can moderate marks.' };
    }
    return { allowed: true };
  }
  if (currentStatus === 'MODERATED' && nextStatus === 'APPROVED') {
    if (!hasPermission(role, 'exams:approve_results')) {
      return { allowed: false, reason: 'Only the Examination Officer, Registrar, Principal, or Super Admin can approve official results.' };
    }
    return { allowed: true };
  }
  if (currentStatus === 'DRAFT' && nextStatus === 'APPROVED') {
    return { allowed: false, reason: 'Marks must be moderated by a Subject Coordinator before Examination Committee approval.' };
  }
  if (currentStatus === 'APPROVED') {
    return { allowed: false, reason: 'Approved official results are locked and cannot be reverted directly.' };
  }
  return { allowed: false, reason: `Invalid mark status transition from ${currentStatus} to ${nextStatus}.` };
}

export function checkFinancialClearance(
  totalBilled: number,
  totalPaid: number,
  minPaidPercentage = 75
): {
  cleared: boolean;
  outstandingBalance: number;
  paidPercentage: number;
  requiredAmount: number;
} {
  const billed = Math.max(0, totalBilled);
  const paid = Math.max(0, totalPaid);
  const outstandingBalance = Math.max(0, Math.round((billed - paid) * 100) / 100);
  if (billed === 0) {
    return { cleared: true, outstandingBalance: 0, paidPercentage: 100, requiredAmount: 0 };
  }
  const paidPercentage = Math.min(100, Math.round((paid / billed) * 1000) / 10);
  const threshold = Math.max(0, Math.min(100, minPaidPercentage));
  const requiredAmount = Math.round(((billed * threshold) / 100) * 100) / 100;
  return {
    cleared: paidPercentage >= threshold || outstandingBalance <= 0,
    outstandingBalance,
    paidPercentage,
    requiredAmount,
  };
}

export function allocatePaymentToInvoices(
  invoices: InvoiceRecord[],
  paymentAmount: number
): {
  allocations: Array<{ invoiceId: number; applied: number; newPaidAmount: number; newStatus: 'UNPAID' | 'PARTIAL' | 'PAID' }>;
  unallocatedCredit: number;
} {
  let remaining = Math.max(0, Math.round(paymentAmount * 100) / 100);
  const sorted = [...invoices]
    .filter((inv) => inv.status !== 'PAID' && inv.amount > inv.paidAmount)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id);

  const allocations: Array<{
    invoiceId: number;
    applied: number;
    newPaidAmount: number;
    newStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  }> = [];

  for (const inv of sorted) {
    if (remaining <= 0) break;
    const due = Math.round((inv.amount - inv.paidAmount) * 100) / 100;
    const applied = Math.min(due, remaining);
    const newPaidAmount = Math.round((inv.paidAmount + applied) * 100) / 100;
    const newStatus: 'UNPAID' | 'PARTIAL' | 'PAID' =
      newPaidAmount >= inv.amount ? 'PAID' : newPaidAmount > 0 ? 'PARTIAL' : 'UNPAID';

    allocations.push({
      invoiceId: inv.id,
      applied,
      newPaidAmount,
      newStatus,
    });
    remaining = Math.round((remaining - applied) * 100) / 100;
  }

  return {
    allocations,
    unallocatedCredit: remaining,
  };
}

export function validateBedAllocation(
  bedStatus: string,
  assignedStudentId: number | null,
  targetStudentId: number,
  studentExistingBedId: number | null
): { valid: boolean; reason?: string } {
  if (bedStatus === 'MAINTENANCE') {
    return { valid: false, reason: 'Selected bed is currently under maintenance.' };
  }
  if (assignedStudentId !== null && assignedStudentId !== targetStudentId) {
    return { valid: false, reason: 'Bed is already occupied by another student (double allocation prevented).' };
  }
  if (studentExistingBedId !== null) {
    return { valid: false, reason: 'Student already has an active bed allocation. Use Room Transfer or Check-Out first.' };
  }
  return { valid: true };
}
