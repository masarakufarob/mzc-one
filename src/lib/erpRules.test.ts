import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocatePaymentToInvoices,
  buildStaffInstitutionalEmail,
  buildStudentInstitutionalEmail,
  calculateWeightedMark,
  canTransitionMarkStatus,
  checkFinancialClearance,
  formatStudentNumber,
  hasPermission,
  resolveGrade,
  validateBedAllocation,
} from './erpRules';

test('student and staff institutional formatting rules', () => {
  assert.equal(formatStudentNumber(2026, 7), 'MZC2026-0007');
  assert.equal(
    buildStudentInstitutionalEmail('MZC2026-0007'),
    'mzc2026-0007@student.morganzintec.ac.zw'
  );
  assert.equal(
    buildStaffInstitutionalEmail('Moyo', 'Tendai'),
    'moyo@morganzintec.ac.zw'
  );
});

test('weighted mark and Zimbabwe teachers college grade calculation', () => {
  const total = calculateWeightedMark(80, 75, 40, 60);
  assert.equal(total, 77);
  const band = resolveGrade(total);
  assert.equal(band.grade, '1');
  assert.equal(band.label, 'Distinction');
  assert.equal(band.passed, true);

  const supp = resolveGrade(45);
  assert.equal(supp.grade, 'SUPP');
  assert.equal(supp.passed, false);
});

test('mandatory 3-stage marks approval workflow enforces role gates', () => {
  const skipModeration = canTransitionMarkStatus('DRAFT', 'APPROVED', 'Examination Officer');
  assert.equal(skipModeration.allowed, false);

  const lecturerModerate = canTransitionMarkStatus('DRAFT', 'MODERATED', 'Lecturer');
  assert.equal(lecturerModerate.allowed, false);

  const coordModerate = canTransitionMarkStatus('DRAFT', 'MODERATED', 'Subject Coordinator');
  assert.equal(coordModerate.allowed, true);

  const examOfficerApprove = canTransitionMarkStatus('MODERATED', 'APPROVED', 'Examination Officer');
  assert.equal(examOfficerApprove.allowed, true);

  const revertApproved = canTransitionMarkStatus('APPROVED', 'DRAFT', 'Super Administrator');
  assert.equal(revertApproved.allowed, false);
});

test('payment allocation settles oldest unpaid invoices first', () => {
  const result = allocatePaymentToInvoices(
    [
      { id: 2, invoiceNumber: 'INV-002', studentId: 1, description: 'Exam Fee', amount: 150, paidAmount: 0, status: 'UNPAID', dueDate: '2026-03-01' },
      { id: 1, invoiceNumber: 'INV-001', studentId: 1, description: 'Tuition', amount: 450, paidAmount: 200, status: 'PARTIAL', dueDate: '2026-02-01' },
    ],
    300
  );

  assert.equal(result.allocations.length, 2);
  assert.equal(result.allocations[0].invoiceId, 1);
  assert.equal(result.allocations[0].applied, 250);
  assert.equal(result.allocations[0].newStatus, 'PAID');
  assert.equal(result.allocations[1].invoiceId, 2);
  assert.equal(result.allocations[1].applied, 50);
  assert.equal(result.allocations[1].newStatus, 'PARTIAL');
  assert.equal(result.unallocatedCredit, 0);
});

test('financial clearance and bed double-allocation prevention', () => {
  const blocked = checkFinancialClearance(600, 300, 75);
  assert.equal(blocked.cleared, false);
  assert.equal(blocked.outstandingBalance, 300);

  const cleared = checkFinancialClearance(600, 450, 75);
  assert.equal(cleared.cleared, true);

  const doubleBed = validateBedAllocation('OCCUPIED', 12, 14, null);
  assert.equal(doubleBed.valid, false);

  const duplicateStudent = validateBedAllocation('AVAILABLE', null, 14, 5);
  assert.equal(duplicateStudent.valid, false);

  const validBed = validateBedAllocation('AVAILABLE', null, 14, null);
  assert.equal(validBed.valid, true);
});

test('RBAC prevents unauthorized access across roles', () => {
  assert.equal(hasPermission('Student', 'finance:write'), false);
  assert.equal(hasPermission('Student', 'portal:student'), true);
  assert.equal(hasPermission('Finance Officer', 'finance:sage_sync'), true);
  assert.equal(hasPermission('Librarian', 'exams:approve_results'), false);
});
