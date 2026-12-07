import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import {
  checkFinancialClearance,
  getPermissionsForRole,
  hasPermission,
} from '../lib/erpRules.ts';
import type { UserRole } from '../types/erp.ts';
import {
  type AuthedRequest,
  createAuthToken,
  hashPassword,
  requireAuth,
  verifyPassword,
} from './auth.ts';
import { db, logAudit } from './db.ts';

export const coreRouter = Router();

// Simple in-memory login throttle per email
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

coreRouter.post('/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    res.status(400).json({ error: 'Institutional email and password are required.' });
    return;
  }

  const now = Date.now();
  const tracker = loginAttempts.get(email);
  if (tracker && tracker.resetAt > now && tracker.count >= 8) {
    res.status(429).json({ error: 'Too many failed login attempts. Try again in 5 minutes.' });
    return;
  }

  const user = db
    .prepare(
      `SELECT id, email, password_hash, full_name, role, staff_id, student_id, must_change_password, active
       FROM users WHERE lower(email) = ?`
    )
    .get(email) as
    | {
        id: number;
        email: string;
        password_hash: string;
        full_name: string;
        role: UserRole;
        staff_id: number | null;
        student_id: number | null;
        must_change_password: number;
        active: number;
      }
    | undefined;

  if (!user || user.active !== 1 || !verifyPassword(password, user.password_hash)) {
    const nextCount = tracker && tracker.resetAt > now ? tracker.count + 1 : 1;
    loginAttempts.set(email, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
    res.status(401).json({ error: 'Invalid institutional email or password.' });
    return;
  }

  loginAttempts.delete(email);
  db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(new Date().toISOString(), user.id);

  logAudit({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: 'Authenticated via institutional credentials',
  });

  const token = createAuthToken({ id: user.id, email: user.email, role: user.role });
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      staffId: user.staff_id,
      studentId: user.student_id,
      mustChangePassword: user.must_change_password === 1,
      permissions: getPermissionsForRole(user.role),
    },
  });
});

coreRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.authUser });
});

coreRouter.post('/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const row = db
    .prepare('SELECT id, password_hash FROM users WHERE id = ?')
    .get(req.authUser!.id) as { id: number; password_hash: string } | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(
    hashPassword(newPassword),
    row.id
  );

  logAudit({
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    userRole: req.authUser!.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'user',
    entityId: row.id,
    details: 'User updated account password',
  });

  res.json({ ok: true, message: 'Password updated successfully.' });
});

coreRouter.get('/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const yearFilter = req.query.year ? String(req.query.year) : '';

  const yearCondition = yearFilter ? 'AND ay.year_label = ?' : '';
  const yearParams = yearFilter ? [yearFilter] : [];

  const totalStudents = (
    db.prepare(
      `SELECT COUNT(*) as c FROM students s JOIN academic_years ay ON s.academic_year_id = ay.id WHERE 1=1 ${yearCondition}`
    ).get(...yearParams) as { c: number }
  ).c;

  const activeStudents = (
    db.prepare(
      `SELECT COUNT(*) as c FROM students s JOIN academic_years ay ON s.academic_year_id = ay.id WHERE s.status = 'Active' ${yearCondition}`
    ).get(...yearParams) as { c: number }
  ).c;

  const currentEnrolment = (
    db.prepare(
      `SELECT COUNT(DISTINCT me.student_id) as c FROM module_enrolments me JOIN academic_years ay ON me.academic_year_id = ay.id WHERE 1=1 ${yearCondition}`
    ).get(...yearParams) as { c: number }
  ).c;

  const maleStudents = (
    db.prepare(
      `SELECT COUNT(*) as c FROM students s JOIN academic_years ay ON s.academic_year_id = ay.id WHERE s.gender = 'Male' ${yearCondition}`
    ).get(...yearParams) as { c: number }
  ).c;

  const femaleStudents = (
    db.prepare(
      `SELECT COUNT(*) as c FROM students s JOIN academic_years ay ON s.academic_year_id = ay.id WHERE s.gender = 'Female' ${yearCondition}`
    ).get(...yearParams) as { c: number }
  ).c;

  const totalStaff = (db.prepare(`SELECT COUNT(*) as c FROM staff WHERE status = 'Active'`).get() as { c: number }).c;
  const activeProgrammes = (db.prepare(`SELECT COUNT(*) as c FROM programmes WHERE active = 1`).get() as { c: number }).c;
  const currentIntakes = (db.prepare(`SELECT COUNT(*) as c FROM intakes WHERE is_current = 1`).get() as { c: number }).c;

  const feeTotals = db
    .prepare(
      `SELECT COALESCE(SUM(i.amount), 0) as billed, COALESCE(SUM(i.paid_amount), 0) as collected
       FROM invoices i JOIN academic_years ay ON i.academic_year_id = ay.id WHERE 1=1 ${yearCondition}`
    )
    .get(...yearParams) as { billed: number; collected: number };

  const canSeeFinance = hasPermission(user.role, 'finance:read') && user.role !== 'Student';
  const totalFeeCollections = canSeeFinance ? Math.round(feeTotals.collected * 100) / 100 : 0;
  const outstandingFees = canSeeFinance
    ? Math.max(0, Math.round((feeTotals.billed - feeTotals.collected) * 100) / 100)
    : 0;

  const attStats = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present
       FROM attendance_records WHERE subject_type = 'Student'`
    )
    .get() as { total: number; present: number | null };
  const attendancePercentage =
    attStats.total > 0 ? Math.round(((attStats.present ?? 0) / attStats.total) * 1000) / 10 : 0;

  const examStats = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN total_mark >= 50 THEN 1 ELSE 0 END) as passed
       FROM marks WHERE status = 'APPROVED'`
    )
    .get() as { total: number; passed: number | null };
  const examPassRate =
    examStats.total > 0 ? Math.round(((examStats.passed ?? 0) / examStats.total) * 1000) / 10 : 0;

  const enrolmentByProgramme = db
    .prepare(
      `SELECT p.code, p.name, COUNT(s.id) as count
       FROM programmes p
       LEFT JOIN students s ON s.programme_id = p.id
       GROUP BY p.id
       ORDER BY count DESC`
    )
    .all() as Array<{ code: string; name: string; count: number }>;

  const monthlyRaw = db
    .prepare(
      `SELECT substr(paid_at, 1, 7) as ym, SUM(amount) as amount
       FROM payments
       GROUP BY ym
       ORDER BY ym ASC`
    )
    .all() as Array<{ ym: string; amount: number }>;

  const monthlyCollections = canSeeFinance
    ? monthlyRaw.map((m) => ({ month: m.ym, amount: Math.round(m.amount * 100) / 100 }))
    : [];

  const statusBreakdown = db
    .prepare(`SELECT status, COUNT(*) as count FROM students GROUP BY status ORDER BY count DESC`)
    .all() as Array<{ status: string; count: number }>;

  const upcomingEvents = db
    .prepare(
      `SELECT id, title, event_date as eventDate, event_time as eventTime, venue, category
       FROM events ORDER BY event_date ASC LIMIT 5`
    )
    .all();

  const now = new Date();
  const mmDd = `${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  const studentBirthdays = db
    .prepare(
      `SELECT s.id, (s.first_name || ' ' || s.last_name) as fullName, 'Student' as personType, p.code as detail
       FROM students s JOIN programmes p ON s.programme_id = p.id
       WHERE substr(s.dob, 6, 5) = ?`
    )
    .all(mmDd) as Array<{ id: number; fullName: string; personType: 'Student' | 'Staff'; detail: string }>;

  const staffBirthdays = db
    .prepare(
      `SELECT id, (first_name || ' ' || last_name) as fullName, 'Staff' as personType, designation as detail
       FROM staff WHERE substr(dob, 6, 5) = ?`
    )
    .all(mmDd) as Array<{ id: number; fullName: string; personType: 'Student' | 'Staff'; detail: string }>;

  const officialNotices = db
    .prepare(
      `SELECT id, title, category, target_audience as targetAudience, body, author_name as authorName, pinned, published_at as publishedAt
       FROM notices ORDER BY pinned DESC, published_at DESC LIMIT 5`
    )
    .all();

  res.json({
    totalStudents,
    activeStudents,
    currentEnrolment,
    maleStudents,
    femaleStudents,
    totalStaff,
    activeProgrammes,
    currentIntakes,
    outstandingFees,
    totalFeeCollections,
    attendancePercentage,
    examPassRate,
    enrolmentByProgramme,
    monthlyCollections,
    statusBreakdown,
    upcomingEvents,
    todaysBirthdays: [...staffBirthdays, ...studentBirthdays],
    officialNotices,
  });
});

coreRouter.get('/search', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }
  const like = `%${q}%`;
  const results: Array<{ type: string; id: number; title: string; subtitle: string; targetView: string }> = [];

  if (hasPermission(user.role, 'students:read') && user.role !== 'Student') {
    const rows = db
      .prepare(
        `SELECT s.id, s.student_number, s.first_name, s.last_name, s.national_id, p.code
         FROM students s JOIN programmes p ON s.programme_id = p.id
         WHERE s.student_number LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ? OR s.national_id LIKE ?
         LIMIT 6`
      )
      .all(like, like, like, like) as Array<{
      id: number;
      student_number: string;
      first_name: string;
      last_name: string;
      national_id: string;
      code: string;
    }>;
    rows.forEach((r) =>
      results.push({
        type: 'Student',
        id: r.id,
        title: `${r.first_name} ${r.last_name} (${r.student_number})`,
        subtitle: `${r.code} · ID ${r.national_id}`,
        targetView: 'students',
      })
    );
  }

  if (hasPermission(user.role, 'staff:read')) {
    const rows = db
      .prepare(
        `SELECT id, staff_number, first_name, last_name, designation
         FROM staff WHERE staff_number LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR designation LIKE ?
         LIMIT 5`
      )
      .all(like, like, like, like) as Array<{
      id: number;
      staff_number: string;
      first_name: string;
      last_name: string;
      designation: string;
    }>;
    rows.forEach((r) =>
      results.push({
        type: 'Staff',
        id: r.id,
        title: `${r.first_name} ${r.last_name} (${r.staff_number})`,
        subtitle: r.designation,
        targetView: 'staff',
      })
    );
  }

  if (hasPermission(user.role, 'academics:read')) {
    const progs = db
      .prepare(`SELECT id, code, name FROM programmes WHERE code LIKE ? OR name LIKE ? LIMIT 4`)
      .all(like, like) as Array<{ id: number; code: string; name: string }>;
    progs.forEach((p) =>
      results.push({
        type: 'Programme',
        id: p.id,
        title: `${p.code} — ${p.name}`,
        subtitle: 'Academic Programme',
        targetView: 'academics',
      })
    );

    const mods = db
      .prepare(`SELECT id, code, name FROM modules WHERE code LIKE ? OR name LIKE ? LIMIT 4`)
      .all(like, like) as Array<{ id: number; code: string; name: string }>;
    mods.forEach((m) =>
      results.push({
        type: 'Module',
        id: m.id,
        title: `${m.code} — ${m.name}`,
        subtitle: 'Curriculum Module',
        targetView: 'academics',
      })
    );
  }

  if (hasPermission(user.role, 'finance:read') && user.role !== 'Student') {
    const invs = db
      .prepare(
        `SELECT i.id, i.invoice_number, i.amount, i.paid_amount, s.first_name, s.last_name
         FROM invoices i JOIN students s ON i.student_id = s.id
         WHERE i.invoice_number LIKE ? OR s.first_name LIKE ? OR s.last_name LIKE ?
         LIMIT 4`
      )
      .all(like, like, like) as Array<{
      id: number;
      invoice_number: string;
      amount: number;
      paid_amount: number;
      first_name: string;
      last_name: string;
    }>;
    invs.forEach((i) =>
      results.push({
        type: 'Invoice',
        id: i.id,
        title: `${i.invoice_number} · ${i.first_name} ${i.last_name}`,
        subtitle: `$${i.paid_amount.toFixed(2)} / $${i.amount.toFixed(2)} USD`,
        targetView: 'finance',
      })
    );
  }

  const notices = db
    .prepare(`SELECT id, title, category FROM notices WHERE title LIKE ? OR body LIKE ? LIMIT 4`)
    .all(like, like) as Array<{ id: number; title: string; category: string }>;
  notices.forEach((n) =>
    results.push({
      type: 'Notice',
      id: n.id,
      title: n.title,
      subtitle: `${n.category} Notice`,
      targetView: 'communication',
    })
  );

  res.json({ results });
});

coreRouter.get('/portal/student', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (!user.studentId) {
    res.status(403).json({ error: 'Student profile is not linked to this account.' });
    return;
  }

  const student = db
    .prepare(
      `SELECT s.*, p.code as programme_code, p.name as programme_name, p.duration_years,
              i.code as intake_code, i.name as intake_name, ay.year_label
       FROM students s
       JOIN programmes p ON s.programme_id = p.id
       JOIN intakes i ON s.intake_id = i.id
       JOIN academic_years ay ON s.academic_year_id = ay.id
       WHERE s.id = ?`
    )
    .get(user.studentId) as Record<string, unknown> | undefined;

  if (!student) {
    res.status(404).json({ error: 'Student record not found.' });
    return;
  }

  const invoices = db
    .prepare(`SELECT * FROM invoices WHERE student_id = ? ORDER BY due_date ASC`)
    .all(user.studentId) as Array<{ amount: number; paid_amount: number }>;

  const payments = db
    .prepare(`SELECT * FROM payments WHERE student_id = ? ORDER BY paid_at DESC`)
    .all(user.studentId);

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.paid_amount, 0);
  const minPctRow = db
    .prepare(`SELECT value FROM system_settings WHERE key = 'financial_clearance_pct'`)
    .get() as { value: string } | undefined;
  const clearance = checkFinancialClearance(totalBilled, totalPaid, Number(minPctRow?.value ?? 75));

  const modules = db
    .prepare(
      `SELECT me.id as enrolment_id, m.id as module_id, m.code, m.name, m.credits, m.semester_number,
              st.first_name || ' ' || st.last_name as lecturer_name
       FROM module_enrolments me
       JOIN modules m ON me.module_id = m.id
       LEFT JOIN staff st ON m.lecturer_id = st.id
       WHERE me.student_id = ?`
    )
    .all(user.studentId);

  const approvedMarks = clearance.cleared
    ? db
        .prepare(
          `SELECT mk.*, m.code as module_code, m.name as module_name, m.credits
           FROM marks mk JOIN modules m ON mk.module_id = m.id
           WHERE mk.student_id = ? AND mk.status = 'APPROVED'`
        )
        .all(user.studentId)
    : [];

  const exams = db
    .prepare(
      `SELECT e.*, m.code as module_code, m.name as module_name
       FROM exams e
       JOIN modules m ON e.module_id = m.id
       JOIN module_enrolments me ON me.module_id = m.id
       WHERE me.student_id = ?
       ORDER BY e.exam_date ASC`
    )
    .all(user.studentId);

  const attendance = db
    .prepare(
      `SELECT ar.*, m.code as module_code
       FROM attendance_records ar LEFT JOIN modules m ON ar.module_id = m.id
       WHERE ar.subject_type = 'Student' AND ar.person_id = ?
       ORDER BY ar.attendance_date DESC`
    )
    .all(user.studentId);

  const bed = db
    .prepare(
      `SELECT b.bed_label, r.room_number, r.floor, res.name as residence_name, res.block
       FROM beds b
       JOIN rooms r ON b.room_id = r.id
       JOIN residences res ON r.residence_id = res.id
       WHERE b.student_id = ?`
    )
    .get(user.studentId);

  const accommodationApps = db
    .prepare(
      `SELECT aa.*, res.name as residence_name
       FROM accommodation_applications aa
       JOIN residences res ON aa.residence_id = res.id
       WHERE aa.student_id = ? ORDER BY aa.created_at DESC`
    )
    .all(user.studentId);

  const residences = db.prepare(`SELECT id, name, block, gender_policy FROM residences`).all();

  res.json({
    student,
    clearance,
    invoices,
    payments,
    modules,
    approvedMarks,
    exams,
    attendance,
    bed,
    accommodationApps,
    residences,
  });
});

coreRouter.patch('/portal/student/contact', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (!user.studentId) {
    res.status(403).json({ error: 'Only linked student accounts can update their contact details.' });
    return;
  }
  const phone = String(req.body?.phone ?? '').trim();
  const address = String(req.body?.address ?? '').trim();
  if (!phone || !address) {
    res.status(400).json({ error: 'Phone number and residential address are required.' });
    return;
  }
  db.prepare('UPDATE students SET phone = ?, address = ? WHERE id = ?').run(phone, address, user.studentId);
  logAudit({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    action: 'STUDENT_CONTACT_UPDATED',
    entityType: 'student',
    entityId: user.studentId,
    details: 'Student updated contact details via Student Portal',
  });
  res.json({ ok: true });
});

coreRouter.get('/portal/staff', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (!user.staffId) {
    res.status(403).json({ error: 'Staff profile is not linked to this account.' });
    return;
  }
  const staff = db
    .prepare(
      `SELECT st.*, d.name as department_name, d.code as department_code
       FROM staff st LEFT JOIN departments d ON st.department_id = d.id
       WHERE st.id = ?`
    )
    .get(user.staffId);
  const assignedModules = db
    .prepare(
      `SELECT m.*, p.code as programme_code, p.name as programme_name,
              (SELECT COUNT(*) FROM module_enrolments me WHERE me.module_id = m.id) as enrolled_count
       FROM modules m JOIN programmes p ON m.programme_id = p.id
       WHERE m.lecturer_id = ?`
    )
    .all(user.staffId);
  const leaves = db
    .prepare(`SELECT * FROM leave_requests WHERE staff_id = ? ORDER BY start_date DESC`)
    .all(user.staffId);

  res.json({ staff, assignedModules, leaves });
});

// AI College Assistant (Server-side Gemini + RBAC-filtered SQLite Context)
coreRouter.post('/ai/assistant', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    res.status(400).json({ error: 'Please enter a question for the AI College Assistant.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the AI College Assistant.',
    });
    return;
  }

  // Build strict RBAC-scoped context from live SQLite records
  const contextParts: Record<string, unknown> = {
    authenticatedUser: {
      fullName: user.fullName,
      role: user.role,
      email: user.email,
    },
    institution: 'Morgan Zintec College (Harare, Zimbabwe)',
    currency: 'USD',
  };

  if (user.role === 'Student' && user.studentId) {
    const stu = db
      .prepare(
        `SELECT s.student_number, s.first_name, s.last_name, s.status, p.code as programme, i.name as intake
         FROM students s JOIN programmes p ON s.programme_id = p.id JOIN intakes i ON s.intake_id = i.id
         WHERE s.id = ?`
      )
      .get(user.studentId);
    const invs = db
      .prepare(`SELECT invoice_number, description, amount, paid_amount, status, due_date FROM invoices WHERE student_id = ?`)
      .all(user.studentId);
    const marks = db
      .prepare(
        `SELECT m.code, m.name, mk.total_mark, mk.grade, mk.status
         FROM marks mk JOIN modules m ON mk.module_id = m.id
         WHERE mk.student_id = ? AND mk.status = 'APPROVED'`
      )
      .all(user.studentId);
    contextParts.myStudentRecord = stu;
    contextParts.myInvoices = invs;
    contextParts.myApprovedResults = marks;
  } else {
    if (hasPermission(user.role, 'students:read')) {
      contextParts.studentSummary = {
        total: (db.prepare(`SELECT COUNT(*) as c FROM students`).get() as { c: number }).c,
        byStatus: db.prepare(`SELECT status, COUNT(*) as count FROM students GROUP BY status`).all(),
        byGender: db.prepare(`SELECT gender, COUNT(*) as count FROM students GROUP BY gender`).all(),
        byProgramme: db
          .prepare(
            `SELECT p.code, p.name, COUNT(s.id) as count FROM programmes p LEFT JOIN students s ON s.programme_id = p.id GROUP BY p.id`
          )
          .all(),
        completedStudents: db
          .prepare(`SELECT student_number, first_name, last_name FROM students WHERE status = 'Completed'`)
          .all(),
        unregisteredForExams: db
          .prepare(
            `SELECT s.student_number, s.first_name, s.last_name
             FROM students s
             WHERE s.status = 'Active' AND s.id NOT IN (SELECT DISTINCT student_id FROM module_enrolments)`
          )
          .all(),
      };
    }

    if (hasPermission(user.role, 'finance:read')) {
      contextParts.financeSummary = {
        totals: db
          .prepare(`SELECT COALESCE(SUM(amount),0) as totalBilled, COALESCE(SUM(paid_amount),0) as totalCollected FROM invoices`)
          .get(),
        studentsWithOutstandingFees: db
          .prepare(
            `SELECT s.student_number, (s.first_name || ' ' || s.last_name) as name,
                    SUM(i.amount) as billed, SUM(i.paid_amount) as paid,
                    ROUND(SUM(i.amount - i.paid_amount), 2) as balance
             FROM invoices i JOIN students s ON i.student_id = s.id
             GROUP BY s.id HAVING balance > 0 ORDER BY balance DESC`
          )
          .all(),
      };
    }

    if (hasPermission(user.role, 'staff:read')) {
      contextParts.staffSummary = {
        activeStaffCount: (db.prepare(`SELECT COUNT(*) as c FROM staff WHERE status = 'Active'`).get() as { c: number }).c,
        approvedLeaves: db
          .prepare(
            `SELECT st.staff_number, (st.first_name || ' ' || st.last_name) as name, l.leave_type, l.start_date, l.end_date, l.status
             FROM leave_requests l JOIN staff st ON l.staff_id = st.id`
          )
          .all(),
      };
    }

    if (hasPermission(user.role, 'attendance:read')) {
      contextParts.attendanceTrends = db
        .prepare(
          `SELECT attendance_date as date,
                  COUNT(*) as totalRecords,
                  SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as presentCount
           FROM attendance_records
           WHERE subject_type = 'Student'
           GROUP BY attendance_date ORDER BY attendance_date DESC LIMIT 10`
        )
        .all();
    }

    if (hasPermission(user.role, 'exams:read')) {
      contextParts.examinationSummary = db
        .prepare(
          `SELECT status, COUNT(*) as count,
                  ROUND(AVG(total_mark), 1) as avgMark,
                  SUM(CASE WHEN total_mark >= 50 THEN 1 ELSE 0 END) as passCount
           FROM marks GROUP BY status`
        )
        .all();
    }

    if (hasPermission(user.role, 'residence:read')) {
      contextParts.residenceOccupancy = db
        .prepare(
          `SELECT res.name, res.gender_policy,
                  COUNT(b.id) as totalBeds,
                  SUM(CASE WHEN b.status = 'OCCUPIED' THEN 1 ELSE 0 END) as occupiedBeds,
                  SUM(CASE WHEN b.status = 'AVAILABLE' THEN 1 ELSE 0 END) as availableBeds
           FROM residences res
           JOIN rooms rm ON rm.residence_id = res.id
           JOIN beds b ON b.room_id = rm.id
           GROUP BY res.id`
        )
        .all();
    }
  }

  contextParts.upcomingEvents = db
    .prepare(`SELECT title, event_date, event_time, venue FROM events ORDER BY event_date ASC LIMIT 5`)
    .all();

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = [
      'You are the MZC ONE AI College Assistant for Morgan Zintec College in Harare, Zimbabwe.',
      'Rules:',
      '1. Answer ONLY using the authorized live JSON database snapshot provided in the prompt.',
      '2. NEVER invent, estimate, or hallucinate student numbers, balances, staff names, or statistics.',
      '3. If the user asks for information outside their role permissions (not present in the authorized snapshot), politely state that their role does not have access to that record.',
      '4. Format currency in USD (e.g. $450.00 USD) and use concise Markdown tables or bullet points where appropriate.',
      '5. If the user requests a consequential action (e.g. approving marks, recording payments, deleting records), explain that they must confirm and execute it inside the dedicated module for audit-trail compliance.',
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Authorized College Database Snapshot:\n${JSON.stringify(contextParts, null, 2)}\n\nUser Question:\n${question}`,
      config: {
        systemInstruction,
      },
    });

    const answer = response.text?.trim() || 'No response generated from the assistant.';
    logAudit({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: 'AI_ASSISTANT_QUERY',
      entityType: 'ai_assistant',
      entityId: user.id,
      details: `Asked: ${question.slice(0, 120)}`,
    });

    res.json({ answer });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service request failed';
    console.error('AI Assistant error:', err);
    res.status(502).json({ error: `AI College Assistant could not complete the request: ${message}` });
  }
});
