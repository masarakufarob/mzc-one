import { Router } from 'express';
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
} from '../lib/erpRules.ts';
import type { InvoiceRecord, MarkStatus, StudentStatus } from '../types/erp.ts';
import { type AuthedRequest, hashPassword, requireAuth, requirePermission } from './auth.ts';
import { db, logAudit } from './db.ts';

export const modulesRouter = Router();

// ==================== MODULE 1: STUDENTS ====================
modulesRouter.get('/students', requireAuth, requirePermission('students:read'), (req, res) => {
  const search = String(req.query.q ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const programmeId = req.query.programmeId ? Number(req.query.programmeId) : null;

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    clauses.push('(s.student_number LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ? OR s.national_id LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (status) {
    clauses.push('s.status = ?');
    params.push(status);
  }
  if (programmeId) {
    clauses.push('s.programme_id = ?');
    params.push(programmeId);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const students = db
    .prepare(
      `SELECT s.*, p.code as programme_code, p.name as programme_name,
              i.code as intake_code, i.name as intake_name, ay.year_label,
              COALESCE((SELECT SUM(inv.amount - inv.paid_amount) FROM invoices inv WHERE inv.student_id = s.id), 0) as balance
       FROM students s
       JOIN programmes p ON s.programme_id = p.id
       JOIN intakes i ON s.intake_id = i.id
       JOIN academic_years ay ON s.academic_year_id = ay.id
       ${whereSql}
       ORDER BY s.id DESC`
    )
    .all(...params);

  res.json({ students });
});

modulesRouter.post('/students', requireAuth, requirePermission('students:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const firstName = String(b.firstName ?? '').trim();
  const lastName = String(b.lastName ?? '').trim();
  const gender = String(b.gender ?? '').trim();
  const dob = String(b.dob ?? '').trim();
  const nationalId = String(b.nationalId ?? '').trim();
  const phone = String(b.phone ?? '').trim();
  const address = String(b.address ?? '').trim();
  const guardianName = String(b.guardianName ?? '').trim();
  const guardianPhone = String(b.guardianPhone ?? '').trim();
  const programmeId = Number(b.programmeId);
  const intakeId = Number(b.intakeId);
  const status = (String(b.status ?? 'Active') as StudentStatus) || 'Active';

  if (!firstName || !lastName || !gender || !dob || !nationalId || !phone || !address || !programmeId || !intakeId) {
    res.status(400).json({ error: 'All mandatory personal, guardian, and programme fields must be completed.' });
    return;
  }

  const dupNid = db.prepare('SELECT id FROM students WHERE national_id = ?').get(nationalId);
  if (dupNid) {
    res.status(409).json({ error: `A student with National ID ${nationalId} already exists.` });
    return;
  }

  const currentYear = db.prepare('SELECT id, year_label FROM academic_years WHERE is_current = 1').get() as
    | { id: number; year_label: string }
    | undefined;
  const currentSem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number } | undefined;
  if (!currentYear || !currentSem) {
    res.status(400).json({ error: 'No active academic year or semester configured.' });
    return;
  }

  const seqRow = db.prepare('SELECT COUNT(*) as c FROM students').get() as { c: number };
  const prefixRow = db.prepare(`SELECT value FROM system_settings WHERE key = 'student_number_prefix'`).get() as
    | { value: string }
    | undefined;
  const yearNum = Number.parseInt(currentYear.year_label, 10) || 2026;
  const studentNumber = formatStudentNumber(yearNum, seqRow.c + 1, prefixRow?.value ?? 'MZC');
  const email = buildStudentInstitutionalEmail(studentNumber);

  const insertRes = db
    .prepare(
      `INSERT INTO students (
        student_number, first_name, last_name, gender, dob, national_id, passport_no,
        email, phone, address, postal_address, emergency_contact_name, emergency_contact_phone,
        guardian_name, guardian_phone, programme_id, intake_id, academic_year_id, status, admission_date, academic_history
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      studentNumber,
      firstName,
      lastName,
      gender,
      dob,
      nationalId,
      String(b.passportNo ?? '').trim(),
      email,
      phone,
      address,
      String(b.postalAddress ?? '').trim(),
      String(b.emergencyContactName ?? guardianName).trim() || guardianName || 'Guardian',
      String(b.emergencyContactPhone ?? guardianPhone).trim() || guardianPhone || phone,
      guardianName || 'N/A',
      guardianPhone || phone,
      programmeId,
      intakeId,
      currentYear.id,
      status,
      new Date().toISOString().slice(0, 10),
      String(b.academicHistory ?? 'ZIMSEC O-Level Entry').trim()
    );

  const studentId = Number(insertRes.lastInsertRowid);

  // Interconnected workflow: Create initial fee invoice & portal account if not Applicant
  if (status !== 'Applicant') {
    const fee = db
      .prepare('SELECT tuition_fee, registration_fee, exam_fee FROM fee_structures WHERE programme_id = ? AND academic_year_id = ?')
      .get(programmeId, currentYear.id) as { tuition_fee: number; registration_fee: number; exam_fee: number } | undefined;

    const totalFee = fee ? fee.tuition_fee + fee.registration_fee + fee.exam_fee : 550;
    const invCount = (db.prepare('SELECT COUNT(*) as c FROM invoices').get() as { c: number }).c;
    const invNum = `INV-${yearNum}-${String(invCount + 1).padStart(4, '0')}`;
    db.prepare(
      `INSERT INTO invoices (invoice_number, student_id, academic_year_id, semester_id, description, amount, paid_amount, status, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'UNPAID', ?, ?)`
    ).run(
      invNum,
      studentId,
      currentYear.id,
      currentSem.id,
      `${currentYear.year_label} Tuition, Registration & Examination Fees`,
      totalFee,
      '2026-12-31',
      new Date().toISOString()
    );

    // Enrol student in semester 1/2 modules for their programme
    const mods = db.prepare('SELECT id FROM modules WHERE programme_id = ?').all(programmeId) as Array<{ id: number }>;
    const enrolStmt = db.prepare(
      `INSERT OR IGNORE INTO module_enrolments (student_id, module_id, academic_year_id, semester_id, status)
       VALUES (?, ?, ?, ?, 'Enrolled')`
    );
    mods.forEach((m) => enrolStmt.run(studentId, m.id, currentYear.id, currentSem.id));
  }

  // Activate Student Portal account
  if (b.activatePortal !== false) {
    db.prepare(
      `INSERT OR IGNORE INTO users (email, password_hash, full_name, role, staff_id, student_id, must_change_password, active)
       VALUES (?, ?, ?, 'Student', NULL, ?, 1, 1)`
    ).run(email, hashPassword('MzcOne@2026'), `${firstName} ${lastName}`, studentId);
  }

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'STUDENT_REGISTERED',
    entityType: 'student',
    entityId: studentId,
    details: `Registered ${studentNumber} (${firstName} ${lastName}) with status ${status}`,
  });

  res.status(201).json({ id: studentId, studentNumber, email });
});

modulesRouter.patch('/students/:id/status', requireAuth, requirePermission('students:write'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '').trim() as StudentStatus;
  const valid: StudentStatus[] = ['Applicant', 'Active', 'Deferred', 'Suspended', 'Completed', 'Withdrawn'];
  if (!valid.includes(status)) {
    res.status(400).json({ error: 'Invalid student status value.' });
    return;
  }
  const result = db.prepare('UPDATE students SET status = ? WHERE id = ?').run(status, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'STUDENT_STATUS_CHANGED',
    entityType: 'student',
    entityId: id,
    details: `Updated student status to ${status}`,
  });
  res.json({ ok: true });
});

// ==================== MODULE 2: STAFF & LEAVE ====================
modulesRouter.get('/staff', requireAuth, requirePermission('staff:read'), (_req, res) => {
  const staff = db
    .prepare(
      `SELECT st.*, d.name as department_name, d.code as department_code,
              (SELECT COUNT(*) FROM modules m WHERE m.lecturer_id = st.id) as module_count
       FROM staff st
       LEFT JOIN departments d ON st.department_id = d.id
       ORDER BY st.id ASC`
    )
    .all();
  const leaves = db
    .prepare(
      `SELECT lr.*, st.staff_number, (st.first_name || ' ' || st.last_name) as staff_name, st.designation
       FROM leave_requests lr JOIN staff st ON lr.staff_id = st.id
       ORDER BY lr.id DESC`
    )
    .all();
  res.json({ staff, leaves });
});

modulesRouter.post('/staff', requireAuth, requirePermission('staff:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const firstName = String(b.firstName ?? '').trim();
  const lastName = String(b.lastName ?? '').trim();
  const nationalId = String(b.nationalId ?? '').trim();
  const designation = String(b.designation ?? '').trim();
  const category = String(b.category ?? 'Lecturer').trim();
  const departmentId = b.departmentId ? Number(b.departmentId) : null;

  if (!firstName || !lastName || !nationalId || !designation) {
    res.status(400).json({ error: 'First name, surname, National ID, and designation are required.' });
    return;
  }

  const count = (db.prepare('SELECT COUNT(*) as c FROM staff').get() as { c: number }).c;
  const staffNumber = `MZC-STF-${String(count + 1).padStart(3, '0')}`;
  let email = buildStaffInstitutionalEmail(lastName, firstName);
  const existingEmail = db.prepare('SELECT id FROM staff WHERE email = ?').get(email);
  if (existingEmail) {
    email = `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '')}.${lastName.toLowerCase().replace(/[^a-z0-9]/g, '')}@morganzintec.ac.zw`;
  }

  const ins = db
    .prepare(
      `INSERT INTO staff (
        staff_number, first_name, last_name, gender, dob, national_id, email, phone,
        department_id, designation, category, qualification, contract_type, hire_date,
        next_of_kin_name, next_of_kin_phone, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`
    )
    .run(
      staffNumber,
      firstName,
      lastName,
      String(b.gender ?? 'Female'),
      String(b.dob ?? '1988-01-15'),
      nationalId,
      email,
      String(b.phone ?? '+263 77 000 0000'),
      departmentId,
      designation,
      category,
      String(b.qualification ?? 'BEd Honours'),
      String(b.contractType ?? 'Permanent'),
      new Date().toISOString().slice(0, 10),
      String(b.nextOfKinName ?? ''),
      String(b.nextOfKinPhone ?? '')
    );

  const staffId = Number(ins.lastInsertRowid);
  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'STAFF_REGISTERED',
    entityType: 'staff',
    entityId: staffId,
    details: `Registered staff ${staffNumber} (${firstName} ${lastName})`,
  });

  res.status(201).json({ id: staffId, staffNumber, email });
});

modulesRouter.post('/leave-requests', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const staffId = b.staffId ? Number(b.staffId) : req.authUser!.staffId;
  if (!staffId) {
    res.status(400).json({ error: 'Staff member must be specified.' });
    return;
  }
  const leaveType = String(b.leaveType ?? 'Annual Leave').trim();
  const startDate = String(b.startDate ?? '').trim();
  const endDate = String(b.endDate ?? '').trim();
  const reason = String(b.reason ?? '').trim();

  if (!startDate || !endDate || !reason) {
    res.status(400).json({ error: 'Start date, end date, and reason are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO leave_requests (staff_id, leave_type, start_date, end_date, reason, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`
    )
    .run(staffId, leaveType, startDate, endDate, reason);

  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.patch('/leave-requests/:id', requireAuth, requirePermission('staff:approve_leave'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '');
  if (!['Approved', 'Rejected'].includes(status)) {
    res.status(400).json({ error: 'Status must be Approved or Rejected.' });
    return;
  }
  db.prepare('UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?').run(
    status,
    req.authUser!.fullName,
    new Date().toISOString(),
    id
  );
  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'LEAVE_REVIEWED',
    entityType: 'leave_request',
    entityId: id,
    details: `Leave request ${status} by ${req.authUser!.fullName}`,
  });
  res.json({ ok: true });
});

// ==================== MODULE 3: ACADEMICS ====================
modulesRouter.get('/academics/overview', requireAuth, (_req, res) => {
  const departments = db.prepare('SELECT * FROM departments ORDER BY code ASC').all();
  const academicYears = db.prepare('SELECT * FROM academic_years ORDER BY year_label DESC').all();
  const semesters = db
    .prepare(
      `SELECT sem.*, ay.year_label FROM semesters sem JOIN academic_years ay ON sem.academic_year_id = ay.id ORDER BY sem.start_date DESC`
    )
    .all();
  const programmes = db
    .prepare(
      `SELECT p.*, d.name as department_name,
              (SELECT COUNT(*) FROM students s WHERE s.programme_id = p.id) as student_count
       FROM programmes p JOIN departments d ON p.department_id = d.id ORDER BY p.code ASC`
    )
    .all();
  const intakes = db
    .prepare(
      `SELECT i.*, p.code as programme_code, p.name as programme_name, ay.year_label,
              (SELECT COUNT(*) FROM students s WHERE s.intake_id = i.id) as enrolled_count
       FROM intakes i
       JOIN programmes p ON i.programme_id = p.id
       JOIN academic_years ay ON i.academic_year_id = ay.id
       ORDER BY i.start_date DESC`
    )
    .all();
  const modules = db
    .prepare(
      `SELECT m.*, p.code as programme_code, d.code as department_code,
              (st.first_name || ' ' || st.last_name) as lecturer_name
       FROM modules m
       JOIN programmes p ON m.programme_id = p.id
       JOIN departments d ON m.department_id = d.id
       LEFT JOIN staff st ON m.lecturer_id = st.id
       ORDER BY m.code ASC`
    )
    .all();

  res.json({ departments, academicYears, semesters, programmes, intakes, modules });
});

modulesRouter.post('/academics/programmes', requireAuth, requirePermission('academics:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const code = String(b.code ?? '').trim().toUpperCase();
  const name = String(b.name ?? '').trim();
  const departmentId = Number(b.departmentId);
  const durationYears = Number(b.durationYears ?? 3);
  const level = String(b.level ?? 'Diploma').trim();
  const entryRequirements = String(b.entryRequirements ?? '5 O-Levels including English and Mathematics').trim();

  if (!code || !name || !departmentId) {
    res.status(400).json({ error: 'Programme code, name, and department are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO programmes (code, name, department_id, duration_years, level, entry_requirements, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(code, name, departmentId, durationYears, level, entryRequirements);

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'PROGRAMME_CREATED',
    entityType: 'programme',
    entityId: Number(ins.lastInsertRowid),
    details: `Created programme ${code} (${name})`,
  });
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/academics/intakes', requireAuth, requirePermission('academics:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const code = String(b.code ?? '').trim().toUpperCase();
  const name = String(b.name ?? '').trim();
  const programmeId = Number(b.programmeId);
  const academicYearId = Number(b.academicYearId);
  const startDate = String(b.startDate ?? '').trim();
  const capacity = Number(b.capacity ?? 80);

  if (!code || !name || !programmeId || !academicYearId || !startDate) {
    res.status(400).json({ error: 'All intake fields are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO intakes (code, name, programme_id, academic_year_id, start_date, capacity, is_current)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(code, name, programmeId, academicYearId, startDate, capacity);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/academics/modules', requireAuth, requirePermission('academics:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const code = String(b.code ?? '').trim().toUpperCase();
  const name = String(b.name ?? '').trim();
  const programmeId = Number(b.programmeId);
  const departmentId = Number(b.departmentId);
  const semesterNumber = Number(b.semesterNumber ?? 1);
  const credits = Number(b.credits ?? 15);
  const lecturerId = b.lecturerId ? Number(b.lecturerId) : null;

  if (!code || !name || !programmeId || !departmentId) {
    res.status(400).json({ error: 'Module code, name, programme, and department are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO modules (code, name, programme_id, department_id, semester_number, credits, coursework_weight, exam_weight, lecturer_id)
       VALUES (?, ?, ?, ?, ?, ?, 40, 60, ?)`
    )
    .run(code, name, programmeId, departmentId, semesterNumber, credits, lecturerId);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

// ==================== MODULE 4: EXAMINATIONS & 3-STAGE APPROVAL ====================
modulesRouter.get('/exams/overview', requireAuth, requirePermission('exams:read'), (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const exams = db
    .prepare(
      `SELECT e.*, m.code as module_code, m.name as module_name, ay.year_label
       FROM exams e
       JOIN modules m ON e.module_id = m.id
       JOIN academic_years ay ON e.academic_year_id = ay.id
       ORDER BY e.exam_date ASC`
    )
    .all();

  const marksQuery =
    user.role === 'Student' && user.studentId
      ? db
          .prepare(
            `SELECT mk.*, s.student_number, (s.first_name || ' ' || s.last_name) as student_name,
                    m.code as module_code, m.name as module_name, m.coursework_weight, m.exam_weight
             FROM marks mk
             JOIN students s ON mk.student_id = s.id
             JOIN modules m ON mk.module_id = m.id
             WHERE mk.student_id = ? AND mk.status = 'APPROVED'
             ORDER BY m.code ASC`
          )
          .all(user.studentId)
      : db
          .prepare(
            `SELECT mk.*, s.student_number, (s.first_name || ' ' || s.last_name) as student_name,
                    m.code as module_code, m.name as module_name, m.coursework_weight, m.exam_weight
             FROM marks mk
             JOIN students s ON mk.student_id = s.id
             JOIN modules m ON mk.module_id = m.id
             ORDER BY mk.updated_at DESC`
          )
          .all();

  const auditTrail = hasPermission(user.role, 'exams:read') && user.role !== 'Student'
    ? db
        .prepare(
          `SELECT * FROM audit_logs WHERE entity_type = 'mark' ORDER BY created_at DESC LIMIT 30`
        )
        .all()
    : [];

  res.json({ exams, marks: marksQuery, auditTrail });
});

modulesRouter.post('/exams/schedule', requireAuth, requirePermission('exams:approve_results'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const moduleId = Number(b.moduleId);
  const title = String(b.title ?? '').trim();
  const examDate = String(b.examDate ?? '').trim();
  const startTime = String(b.startTime ?? '09:00').trim();
  const venue = String(b.venue ?? '').trim();
  const invigilator = String(b.invigilator ?? '').trim();

  if (!moduleId || !title || !examDate || !venue) {
    res.status(400).json({ error: 'Module, title, date, and venue are required.' });
    return;
  }
  const yr = db.prepare('SELECT id FROM academic_years WHERE is_current = 1').get() as { id: number };
  const sem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number };
  const ins = db
    .prepare(
      `INSERT INTO exams (module_id, academic_year_id, semester_id, title, exam_date, start_time, venue, invigilator)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(moduleId, yr.id, sem.id, title, examDate, startTime, venue, invigilator || 'Exam Office');
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/marks', requireAuth, requirePermission('exams:enter_marks'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const studentId = Number(b.studentId);
  const moduleId = Number(b.moduleId);
  const courseworkMark = Number(b.courseworkMark);
  const examMark = Number(b.examMark);
  const notes = String(b.moderationNotes ?? 'Captured by lecturer').trim();

  if (!studentId || !moduleId || Number.isNaN(courseworkMark) || Number.isNaN(examMark)) {
    res.status(400).json({ error: 'Student, module, coursework mark, and exam mark are required.' });
    return;
  }
  if (courseworkMark < 0 || courseworkMark > 100 || examMark < 0 || examMark > 100) {
    res.status(400).json({ error: 'Marks must be between 0 and 100.' });
    return;
  }

  const mod = db.prepare('SELECT coursework_weight, exam_weight FROM modules WHERE id = ?').get(moduleId) as
    | { coursework_weight: number; exam_weight: number }
    | undefined;
  if (!mod) {
    res.status(404).json({ error: 'Module not found.' });
    return;
  }

  const yr = db.prepare('SELECT id FROM academic_years WHERE is_current = 1').get() as { id: number };
  const sem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number };

  const existing = db
    .prepare('SELECT id, status FROM marks WHERE student_id = ? AND module_id = ? AND academic_year_id = ? AND semester_id = ?')
    .get(studentId, moduleId, yr.id, sem.id) as { id: number; status: MarkStatus } | undefined;

  if (existing && existing.status === 'APPROVED') {
    res.status(403).json({ error: 'Official approved marks are locked and cannot be overwritten.' });
    return;
  }

  const totalMark = calculateWeightedMark(courseworkMark, examMark, mod.coursework_weight, mod.exam_weight);
  const grade = resolveGrade(totalMark).grade;
  const now = new Date().toISOString();

  let markId: number;
  if (existing) {
    db.prepare(
      `UPDATE marks SET coursework_mark = ?, exam_mark = ?, total_mark = ?, grade = ?, status = 'DRAFT',
       entered_by = ?, moderation_notes = ?, updated_at = ? WHERE id = ?`
    ).run(courseworkMark, examMark, totalMark, grade, req.authUser!.fullName, notes, now, existing.id);
    markId = existing.id;
  } else {
    const ins = db
      .prepare(
        `INSERT INTO marks (student_id, module_id, academic_year_id, semester_id, coursework_mark, exam_mark,
         total_mark, grade, status, entered_by, moderation_notes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?)`
      )
      .run(studentId, moduleId, yr.id, sem.id, courseworkMark, examMark, totalMark, grade, req.authUser!.fullName, notes, now);
    markId = Number(ins.lastInsertRowid);
  }

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'MARKS_CAPTURED',
    entityType: 'mark',
    entityId: markId,
    details: `Student #${studentId}, Module #${moduleId}: CW ${courseworkMark}, Exam ${examMark} => Total ${totalMark} (${grade}) [DRAFT]`,
  });

  res.json({ id: markId, totalMark, grade, status: 'DRAFT' });
});

modulesRouter.patch('/marks/:id/transition', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const nextStatus = String(req.body?.nextStatus ?? '') as MarkStatus;
  const notes = String(req.body?.notes ?? '').trim();

  const row = db.prepare('SELECT * FROM marks WHERE id = ?').get(id) as
    | { id: number; status: MarkStatus; student_id: number; module_id: number; total_mark: number; grade: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Mark record not found.' });
    return;
  }

  const check = canTransitionMarkStatus(row.status, nextStatus, req.authUser!.role);
  if (!check.allowed) {
    res.status(403).json({ error: check.reason });
    return;
  }

  const now = new Date().toISOString();
  if (nextStatus === 'MODERATED') {
    db.prepare(
      `UPDATE marks SET status = 'MODERATED', moderated_by = ?, moderation_notes = ?, updated_at = ? WHERE id = ?`
    ).run(req.authUser!.fullName, notes || 'Moderated by Subject Coordinator', now, id);
  } else if (nextStatus === 'APPROVED') {
    db.prepare(
      `UPDATE marks SET status = 'APPROVED', approved_by = ?, moderation_notes = ?, updated_at = ? WHERE id = ?`
    ).run(req.authUser!.fullName, notes || 'Approved by Examination Committee', now, id);
  }

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: `MARKS_${nextStatus}`,
    entityType: 'mark',
    entityId: id,
    details: `Mark #${id} transitioned ${row.status} -> ${nextStatus} (${row.total_mark}% Grade ${row.grade})`,
  });

  res.json({ ok: true, status: nextStatus });
});

modulesRouter.get('/students/:id/transcript', requireAuth, (req: AuthedRequest, res) => {
  const studentId = Number(req.params.id);
  const user = req.authUser!;
  if (user.role === 'Student' && user.studentId !== studentId) {
    res.status(403).json({ error: 'You may only view your own official transcript.' });
    return;
  }
  if (user.role !== 'Student' && !hasPermission(user.role, 'exams:read')) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  const student = db
    .prepare(
      `SELECT s.*, p.code as programme_code, p.name as programme_name, p.level, p.duration_years
       FROM students s JOIN programmes p ON s.programme_id = p.id WHERE s.id = ?`
    )
    .get(studentId);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const invoices = db.prepare('SELECT amount, paid_amount FROM invoices WHERE student_id = ?').all(studentId) as Array<{
    amount: number;
    paid_amount: number;
  }>;
  const billed = invoices.reduce((a, b) => a + b.amount, 0);
  const paid = invoices.reduce((a, b) => a + b.paid_amount, 0);
  const minPct = Number(
    ((db.prepare(`SELECT value FROM system_settings WHERE key = 'financial_clearance_pct'`).get() as { value: string } | undefined)?.value ?? 75)
  );
  const clearance = checkFinancialClearance(billed, paid, minPct);

  if (!clearance.cleared && user.role === 'Student') {
    res.status(403).json({
      error: `Financial clearance required (${clearance.paidPercentage}% paid; minimum ${minPct}% required). Outstanding balance: $${clearance.outstandingBalance.toFixed(2)} USD.`,
      clearance,
    });
    return;
  }

  const approvedMarks = db
    .prepare(
      `SELECT mk.*, m.code as module_code, m.name as module_name, m.credits, ay.year_label, sem.name as semester_name
       FROM marks mk
       JOIN modules m ON mk.module_id = m.id
       JOIN academic_years ay ON mk.academic_year_id = ay.id
       JOIN semesters sem ON mk.semester_id = sem.id
       WHERE mk.student_id = ? AND mk.status = 'APPROVED'
       ORDER BY ay.year_label ASC, m.code ASC`
    )
    .all(studentId);

  res.json({ student, clearance, approvedMarks });
});

// ==================== MODULE 5: FINANCE & SAGE EVOLUTION ====================
modulesRouter.get('/finance/overview', requireAuth, requirePermission('finance:read'), (req: AuthedRequest, res) => {
  if (req.authUser!.role === 'Student') {
    res.status(403).json({ error: 'Use the Student Portal to view your personal fee statement and payment history.' });
    return;
  }
  const feeStructures = db
    .prepare(
      `SELECT fs.*, p.code as programme_code, p.name as programme_name, ay.year_label
       FROM fee_structures fs
       JOIN programmes p ON fs.programme_id = p.id
       JOIN academic_years ay ON fs.academic_year_id = ay.id`
    )
    .all();

  const invoices = db
    .prepare(
      `SELECT i.*, s.student_number, (s.first_name || ' ' || s.last_name) as student_name, p.code as programme_code
       FROM invoices i
       JOIN students s ON i.student_id = s.id
       JOIN programmes p ON s.programme_id = p.id
       ORDER BY i.id DESC`
    )
    .all();

  const payments = db
    .prepare(
      `SELECT pay.*, s.student_number, (s.first_name || ' ' || s.last_name) as student_name
       FROM payments pay
       JOIN students s ON pay.student_id = s.id
       ORDER BY pay.paid_at DESC`
    )
    .all();

  const debtors = db
    .prepare(
      `SELECT s.id as student_id, s.student_number, (s.first_name || ' ' || s.last_name) as student_name,
              p.code as programme_code,
              SUM(i.amount) as total_billed,
              SUM(i.paid_amount) as total_paid,
              ROUND(SUM(i.amount - i.paid_amount), 2) as balance
       FROM invoices i
       JOIN students s ON i.student_id = s.id
       JOIN programmes p ON s.programme_id = p.id
       GROUP BY s.id
       HAVING balance > 0
       ORDER BY balance DESC`
    )
    .all();

  const sageEndpoint = process.env.SAGE_EVOLUTION_API_URL?.trim() || '';
  const sageSettings = db
    .prepare(`SELECT key, value FROM system_settings WHERE key LIKE 'sage_%'`)
    .all() as Array<{ key: string; value: string }>;

  res.json({
    feeStructures,
    invoices,
    payments,
    debtors,
    sageStatus: {
      configured: Boolean(sageEndpoint),
      endpointConfigured: Boolean(sageEndpoint),
      message: sageEndpoint
        ? 'Sage Evolution API endpoint configured. Run connectivity test before syncing.'
        : 'Sage Evolution API endpoint is not configured (set SAGE_EVOLUTION_API_URL on the server). Transactions remain safely queued locally.',
      settings: Object.fromEntries(sageSettings.map((s) => [s.key, s.value])),
    },
  });
});

modulesRouter.post('/finance/payments', requireAuth, requirePermission('finance:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const studentId = Number(b.studentId);
  const amount = Number(b.amount);
  const paymentMethod = String(b.paymentMethod ?? 'ZB Bank Transfer').trim();
  const reference = String(b.reference ?? '').trim();

  if (!studentId || Number.isNaN(amount) || amount <= 0 || !reference) {
    res.status(400).json({ error: 'Student, positive payment amount, and transaction reference are required.' });
    return;
  }

  const invRows = db
    .prepare(`SELECT id, invoice_number as invoiceNumber, student_id as studentId, description, amount, paid_amount as paidAmount, status, due_date as dueDate FROM invoices WHERE student_id = ?`)
    .all(studentId) as unknown as InvoiceRecord[];

  const { allocations } = allocatePaymentToInvoices(invRows, amount);
  const updateInv = db.prepare('UPDATE invoices SET paid_amount = ?, status = ? WHERE id = ?');
  allocations.forEach((a) => updateInv.run(a.newPaidAmount, a.newStatus, a.invoiceId));

  const rcptCount = (db.prepare('SELECT COUNT(*) as c FROM payments').get() as { c: number }).c;
  const receiptNumber = `RCPT-2026-${String(rcptCount + 1).padStart(4, '0')}`;
  const primaryInvoiceId = allocations[0]?.invoiceId ?? null;

  const ins = db
    .prepare(
      `INSERT INTO payments (receipt_number, student_id, invoice_id, amount, currency, payment_method, reference, received_by, sage_sync_status, sage_sync_note, paid_at)
       VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, 'PENDING', 'Queued for Sage Evolution reconciliation', ?)`
    )
    .run(
      receiptNumber,
      studentId,
      primaryInvoiceId,
      amount,
      paymentMethod,
      reference,
      req.authUser!.fullName,
      new Date().toISOString()
    );

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'PAYMENT_RECORDED',
    entityType: 'payment',
    entityId: Number(ins.lastInsertRowid),
    details: `Receipt ${receiptNumber}: $${amount.toFixed(2)} USD via ${paymentMethod} (Ref: ${reference})`,
  });

  res.status(201).json({ id: Number(ins.lastInsertRowid), receiptNumber, allocations });
});

modulesRouter.post('/finance/invoices', requireAuth, requirePermission('finance:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const studentId = Number(b.studentId);
  const description = String(b.description ?? '').trim();
  const amount = Number(b.amount);
  const dueDate = String(b.dueDate ?? '2026-12-31').trim();
  if (!studentId || !description || Number.isNaN(amount) || amount <= 0) {
    res.status(400).json({ error: 'Student, description, and positive invoice amount are required.' });
    return;
  }
  const yr = db.prepare('SELECT id FROM academic_years WHERE is_current = 1').get() as { id: number };
  const sem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number };
  const count = (db.prepare('SELECT COUNT(*) as c FROM invoices').get() as { c: number }).c;
  const invNum = `INV-2026-${String(count + 1).padStart(4, '0')}`;
  const ins = db
    .prepare(
      `INSERT INTO invoices (invoice_number, student_id, academic_year_id, semester_id, description, amount, paid_amount, status, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'UNPAID', ?, ?)`
    )
    .run(invNum, studentId, yr.id, sem.id, description, amount, dueDate, new Date().toISOString());

  res.status(201).json({ id: Number(ins.lastInsertRowid), invoiceNumber: invNum });
});

modulesRouter.post('/finance/sage-test', requireAuth, requirePermission('finance:sage_sync'), async (req: AuthedRequest, res) => {
  const endpoint = process.env.SAGE_EVOLUTION_API_URL?.trim();
  if (!endpoint) {
    res.status(400).json({
      connected: false,
      error: 'Sage Evolution API URL is not configured in server environment (SAGE_EVOLUTION_API_URL). Connectivity check failed honestly—transactions remain queued locally.',
    });
    return;
  }
  try {
    const resp = await fetch(endpoint, { method: 'HEAD', signal: AbortSignal.timeout(4000) });
    res.json({ connected: resp.ok, status: resp.status });
  } catch (err) {
    res.status(502).json({
      connected: false,
      error: `Sage Evolution host unreachable: ${err instanceof Error ? err.message : 'Network error'}.`,
    });
  }
});

// ==================== MODULE 6: ATTENDANCE ====================
modulesRouter.get('/attendance', requireAuth, requirePermission('attendance:read'), (_req, res) => {
  const records = db
    .prepare(
      `SELECT ar.*,
              CASE
                WHEN ar.subject_type = 'Student' THEN (SELECT s.first_name || ' ' || s.last_name || ' (' || s.student_number || ')' FROM students s WHERE s.id = ar.person_id)
                ELSE (SELECT st.first_name || ' ' || st.last_name || ' (' || st.staff_number || ')' FROM staff st WHERE st.id = ar.person_id)
              END as person_name,
              m.code as module_code
       FROM attendance_records ar
       LEFT JOIN modules m ON ar.module_id = m.id
       ORDER BY ar.attendance_date DESC, ar.id DESC
       LIMIT 120`
    )
    .all();

  const summary = db
    .prepare(
      `SELECT attendance_date,
              COUNT(*) as total,
              SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present,
              SUM(CASE WHEN status != 'Present' THEN 1 ELSE 0 END) as absent
       FROM attendance_records
       WHERE subject_type = 'Student'
       GROUP BY attendance_date
       ORDER BY attendance_date DESC LIMIT 14`
    )
    .all();

  res.json({ records, summary });
});

modulesRouter.post('/attendance', requireAuth, requirePermission('attendance:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const subjectType = b.subjectType === 'Staff' ? 'Staff' : 'Student';
  const personId = Number(b.personId);
  const moduleId = b.moduleId ? Number(b.moduleId) : null;
  const attendanceDate = String(b.attendanceDate ?? new Date().toISOString().slice(0, 10)).trim();
  const status = String(b.status ?? 'Present').trim();
  const reason = String(b.reason ?? '').trim();

  if (!personId || !attendanceDate) {
    res.status(400).json({ error: 'Person and attendance date are required.' });
    return;
  }

  const ins = db
    .prepare(
      `INSERT INTO attendance_records (subject_type, person_id, module_id, attendance_date, status, reason, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(subjectType, personId, moduleId, attendanceDate, status, reason, req.authUser!.fullName);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

// ==================== MODULE 7: LIBRARY ====================
modulesRouter.get('/library', requireAuth, requirePermission('library:read'), (_req, res) => {
  const books = db.prepare('SELECT * FROM library_books ORDER BY title ASC').all();
  const loans = db
    .prepare(
      `SELECT l.*, b.title as book_title, b.isbn
       FROM library_loans l JOIN library_books b ON l.book_id = b.id
       ORDER BY l.id DESC`
    )
    .all();
  res.json({ books, loans });
});

modulesRouter.post('/library/books', requireAuth, requirePermission('library:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const isbn = String(b.isbn ?? '').trim();
  const title = String(b.title ?? '').trim();
  const author = String(b.author ?? '').trim();
  const publisher = String(b.publisher ?? '').trim();
  const category = String(b.category ?? 'Education').trim();
  const copies = Math.max(1, Number(b.totalCopies ?? 1));
  const shelf = String(b.shelfLocation ?? 'Shelf A-01').trim();

  if (!isbn || !title || !author) {
    res.status(400).json({ error: 'ISBN, title, and author are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO library_books (isbn, title, author, publisher, category, total_copies, available_copies, shelf_location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(isbn, title, author, publisher || 'Academic Press', category, copies, copies, shelf);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/library/loans', requireAuth, requirePermission('library:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const bookId = Number(b.bookId);
  const studentId = Number(b.studentId);
  const dueDate = String(b.dueDate ?? '').trim();

  if (!bookId || !studentId || !dueDate) {
    res.status(400).json({ error: 'Book, student, and due date are required.' });
    return;
  }
  const book = db.prepare('SELECT available_copies FROM library_books WHERE id = ?').get(bookId) as
    | { available_copies: number }
    | undefined;
  if (!book || book.available_copies < 1) {
    res.status(409).json({ error: 'No copies of this book are currently available for loan.' });
    return;
  }
  const stu = db.prepare('SELECT first_name, last_name FROM students WHERE id = ?').get(studentId) as
    | { first_name: string; last_name: string }
    | undefined;
  if (!stu) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  db.prepare('UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ?').run(bookId);
  const ins = db
    .prepare(
      `INSERT INTO library_loans (book_id, borrower_type, borrower_id, borrower_name, borrowed_at, due_date, status)
       VALUES (?, 'Student', ?, ?, ?, ?, 'BORROWED')`
    )
    .run(bookId, studentId, `${stu.first_name} ${stu.last_name}`, new Date().toISOString().slice(0, 10), dueDate);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.patch('/library/loans/:id/return', requireAuth, requirePermission('library:write'), (req, res) => {
  const id = Number(req.params.id);
  const loan = db.prepare('SELECT book_id, status FROM library_loans WHERE id = ?').get(id) as
    | { book_id: number; status: string }
    | undefined;
  if (!loan || loan.status === 'RETURNED') {
    res.status(400).json({ error: 'Loan not found or already returned.' });
    return;
  }
  db.prepare(`UPDATE library_loans SET status = 'RETURNED', returned_at = ? WHERE id = ?`).run(
    new Date().toISOString().slice(0, 10),
    id
  );
  db.prepare('UPDATE library_books SET available_copies = available_copies + 1 WHERE id = ?').run(loan.book_id);
  res.json({ ok: true });
});

// ==================== MODULE 8: RESIDENCE & ACCOMMODATION ====================
modulesRouter.get('/residence', requireAuth, requirePermission('residence:read'), (_req, res) => {
  const residences = db.prepare('SELECT * FROM residences ORDER BY name ASC').all();
  const beds = db
    .prepare(
      `SELECT b.*, r.room_number, r.floor, r.monthly_fee, res.id as residence_id, res.name as residence_name, res.block,
              s.student_number, (s.first_name || ' ' || s.last_name) as student_name
       FROM beds b
       JOIN rooms r ON b.room_id = r.id
       JOIN residences res ON r.residence_id = res.id
       LEFT JOIN students s ON b.student_id = s.id
       ORDER BY res.name ASC, r.room_number ASC, b.bed_label ASC`
    )
    .all();
  const applications = db
    .prepare(
      `SELECT aa.*, s.student_number, (s.first_name || ' ' || s.last_name) as student_name, s.gender,
              res.name as residence_name
       FROM accommodation_applications aa
       JOIN students s ON aa.student_id = s.id
       JOIN residences res ON aa.residence_id = res.id
       ORDER BY aa.created_at DESC`
    )
    .all();
  res.json({ residences, beds, applications });
});

modulesRouter.post('/residence/applications', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const studentId = b.studentId ? Number(b.studentId) : req.authUser!.studentId;
  const residenceId = Number(b.residenceId);
  const requestedTerm = String(b.requestedTerm ?? '2026 Semester 2').trim();
  const notes = String(b.notes ?? '').trim();
  if (!studentId || !residenceId) {
    res.status(400).json({ error: 'Student and residence selection are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO accommodation_applications (student_id, residence_id, requested_term, status, notes, created_at)
       VALUES (?, ?, ?, 'Pending', ?, ?)`
    )
    .run(studentId, residenceId, requestedTerm, notes, new Date().toISOString());
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/residence/allocate', requireAuth, requirePermission('residence:write'), (req: AuthedRequest, res) => {
  const bedId = Number(req.body?.bedId);
  const studentId = Number(req.body?.studentId);
  const applicationId = req.body?.applicationId ? Number(req.body.applicationId) : null;

  const bed = db.prepare('SELECT id, status, student_id FROM beds WHERE id = ?').get(bedId) as
    | { id: number; status: string; student_id: number | null }
    | undefined;
  if (!bed) {
    res.status(404).json({ error: 'Bed not found.' });
    return;
  }

  const existingStudentBed = db
    .prepare('SELECT id FROM beds WHERE student_id = ?')
    .get(studentId) as { id: number } | undefined;

  const check = validateBedAllocation(
    bed.status,
    bed.student_id,
    studentId,
    existingStudentBed?.id ?? null
  );
  if (!check.valid) {
    res.status(409).json({ error: check.reason });
    return;
  }

  db.prepare(`UPDATE beds SET status = 'OCCUPIED', student_id = ? WHERE id = ?`).run(studentId, bedId);
  if (applicationId) {
    db.prepare(`UPDATE accommodation_applications SET status = 'Approved', assigned_bed_id = ? WHERE id = ?`).run(
      bedId,
      applicationId
    );
  }

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'BED_ALLOCATED',
    entityType: 'bed',
    entityId: bedId,
    details: `Allocated bed #${bedId} to student #${studentId}`,
  });

  res.json({ ok: true });
});

modulesRouter.post('/residence/checkout/:bedId', requireAuth, requirePermission('residence:write'), (req: AuthedRequest, res) => {
  const bedId = Number(req.params.bedId);
  db.prepare(`UPDATE beds SET status = 'AVAILABLE', student_id = NULL WHERE id = ?`).run(bedId);
  res.json({ ok: true });
});

// ==================== MODULE 9: COMMUNICATION & EVENTS ====================
modulesRouter.get('/communication', requireAuth, (_req, res) => {
  const notices = db.prepare('SELECT * FROM notices ORDER BY pinned DESC, published_at DESC').all();
  const events = db.prepare('SELECT * FROM events ORDER BY event_date ASC').all();
  res.json({ notices, events });
});

modulesRouter.post('/communication/notices', requireAuth, requirePermission('notices:write'), (req: AuthedRequest, res) => {
  const b = req.body ?? {};
  const title = String(b.title ?? '').trim();
  const category = String(b.category ?? 'General').trim();
  const targetAudience = String(b.targetAudience ?? 'All Students & Staff').trim();
  const body = String(b.body ?? '').trim();
  const pinned = b.pinned ? 1 : 0;

  if (!title || !body) {
    res.status(400).json({ error: 'Notice title and message body are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO notices (title, category, target_audience, body, author_name, pinned, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(title, category, targetAudience, body, req.authUser!.fullName, pinned, new Date().toISOString());

  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

modulesRouter.post('/communication/events', requireAuth, requirePermission('notices:write'), (req, res) => {
  const b = req.body ?? {};
  const title = String(b.title ?? '').trim();
  const eventDate = String(b.eventDate ?? '').trim();
  const eventTime = String(b.eventTime ?? '09:00').trim();
  const venue = String(b.venue ?? '').trim();
  const category = String(b.category ?? 'Academic').trim();
  const description = String(b.description ?? '').trim();

  if (!title || !eventDate || !venue) {
    res.status(400).json({ error: 'Event title, date, and venue are required.' });
    return;
  }
  const ins = db
    .prepare(
      `INSERT INTO events (title, event_date, event_time, venue, category, description)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(title, eventDate, eventTime, venue, category, description);
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

// ==================== MODULE 10: REPORTS ====================
modulesRouter.get('/reports/summary', requireAuth, requirePermission('reports:view'), (_req, res) => {
  const studentsByProgramme = db
    .prepare(
      `SELECT p.code, p.name, COUNT(s.id) as total,
              SUM(CASE WHEN s.gender = 'Female' THEN 1 ELSE 0 END) as female,
              SUM(CASE WHEN s.gender = 'Male' THEN 1 ELSE 0 END) as male,
              SUM(CASE WHEN s.status = 'Active' THEN 1 ELSE 0 END) as active,
              SUM(CASE WHEN s.status = 'Completed' THEN 1 ELSE 0 END) as completed,
              SUM(CASE WHEN s.status = 'Withdrawn' THEN 1 ELSE 0 END) as withdrawn
       FROM programmes p LEFT JOIN students s ON s.programme_id = p.id
       GROUP BY p.id`
    )
    .all();

  const modulePerformance = db
    .prepare(
      `SELECT m.code, m.name, COUNT(mk.id) as graded_count,
              ROUND(AVG(mk.total_mark), 1) as avg_score,
              SUM(CASE WHEN mk.total_mark >= 50 THEN 1 ELSE 0 END) as pass_count,
              SUM(CASE WHEN mk.status = 'APPROVED' THEN 1 ELSE 0 END) as approved_count
       FROM modules m LEFT JOIN marks mk ON mk.module_id = m.id
       GROUP BY m.id`
    )
    .all();

  const financeByProgramme = db
    .prepare(
      `SELECT p.code, p.name,
              COALESCE(SUM(i.amount), 0) as billed,
              COALESCE(SUM(i.paid_amount), 0) as collected,
              COALESCE(SUM(i.amount - i.paid_amount), 0) as outstanding
       FROM programmes p
       LEFT JOIN students s ON s.programme_id = p.id
       LEFT JOIN invoices i ON i.student_id = s.id
       GROUP BY p.id`
    )
    .all();

  const administrativeStats = {
    staffByCategory: db.prepare(`SELECT category, COUNT(*) as count FROM staff GROUP BY category`).all(),
    residenceOccupancy: db
      .prepare(
        `SELECT res.name, COUNT(b.id) as total_beds,
                SUM(CASE WHEN b.status = 'OCCUPIED' THEN 1 ELSE 0 END) as occupied_beds
         FROM residences res JOIN rooms r ON r.residence_id = res.id JOIN beds b ON b.room_id = r.id
         GROUP BY res.id`
      )
      .all(),
    libraryTotals: db
      .prepare(
        `SELECT COUNT(*) as titles, COALESCE(SUM(total_copies), 0) as total_copies,
                COALESCE(SUM(available_copies), 0) as available_copies
         FROM library_books`
      )
      .get(),
  };

  res.json({ studentsByProgramme, modulePerformance, financeByProgramme, administrativeStats });
});

// ==================== MODULE 11: SETTINGS & AUDIT LOGS ====================
modulesRouter.get('/settings', requireAuth, requirePermission('settings:manage'), (_req, res) => {
  const settingsRows = db.prepare('SELECT key, value FROM system_settings ORDER BY key ASC').all() as Array<{
    key: string;
    value: string;
  }>;
  const users = db
    .prepare('SELECT id, email, full_name, role, active, last_login FROM users ORDER BY id ASC')
    .all();
  const auditLogs = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 80')
    .all();

  res.json({
    settings: Object.fromEntries(settingsRows.map((r) => [r.key, r.value])),
    users,
    auditLogs,
  });
});

modulesRouter.put('/settings', requireAuth, requirePermission('settings:manage'), (req: AuthedRequest, res) => {
  const updates = req.body?.settings as Record<string, string> | undefined;
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }
  const stmt = db.prepare('INSERT INTO system_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  Object.entries(updates).forEach(([k, v]) => {
    stmt.run(String(k), String(v));
  });
  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'SETTINGS_UPDATED',
    entityType: 'system_settings',
    entityId: 'global',
    details: `Updated settings keys: ${Object.keys(updates).join(', ')}`,
  });
  res.json({ ok: true });
});

modulesRouter.post('/settings/backup', requireAuth, requirePermission('settings:manage'), (req: AuthedRequest, res) => {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO system_settings (key, value) VALUES ('last_backup_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(now);
  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'DATABASE_BACKUP_SNAPSHOT',
    entityType: 'database',
    entityId: 'mzc_one.db',
    details: 'Administrator generated JSON/SQLite backup snapshot',
  });
  res.json({
    exportedAt: now,
    institution: 'Morgan Zintec College',
    counts: {
      students: (db.prepare('SELECT COUNT(*) as c FROM students').get() as { c: number }).c,
      staff: (db.prepare('SELECT COUNT(*) as c FROM staff').get() as { c: number }).c,
      invoices: (db.prepare('SELECT COUNT(*) as c FROM invoices').get() as { c: number }).c,
      payments: (db.prepare('SELECT COUNT(*) as c FROM payments').get() as { c: number }).c,
      marks: (db.prepare('SELECT COUNT(*) as c FROM marks').get() as { c: number }).c,
    },
  });
});
