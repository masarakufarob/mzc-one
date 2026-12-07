import {
  buildStaffInstitutionalEmail,
  buildStudentInstitutionalEmail,
  calculateWeightedMark,
  DEFAULT_GRADE_BANDS,
  formatStudentNumber,
  resolveGrade,
} from '../lib/erpRules.ts';
import { hashPassword } from './auth.ts';
import { db } from './db.ts';

function getTodayMonthDay(): string {
  const now = new Date();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

export function seedDatabaseIfEmpty(): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existingUsers.cnt > 0) {
    return;
  }

  const todayMmDd = getTodayMonthDay();

  // 1. Departments
  const insertDept = db.prepare('INSERT INTO departments (code, name, head_name) VALUES (?, ?, ?)');
  const deptEcd = Number(insertDept.run('ECD', 'Early Childhood Development', 'Dr. R. Chidyausiku').lastInsertRowid);
  const deptJun = Number(insertDept.run('JUN', 'Junior & Primary Education', 'Mrs. T. Mupfumira').lastInsertRowid);
  const deptSci = Number(insertDept.run('SCI', 'Mathematics, Science & ICT', 'Mr. K. Nyamande').lastInsertRowid);
  const deptHum = Number(insertDept.run('HUM', 'Languages, Humanities & Heritage', 'Mr. P. Zvobgo').lastInsertRowid);
  const deptAdm = Number(insertDept.run('ADM', 'Finance & College Administration', 'Mrs. N. Makoni').lastInsertRowid);

  // 2. Academic Years & Semesters
  const insertYear = db.prepare('INSERT INTO academic_years (year_label, start_date, end_date, is_current) VALUES (?, ?, ?, ?)');
  const yr2025 = Number(insertYear.run('2025', '2025-01-13', '2025-11-28', 0).lastInsertRowid);
  const yr2026 = Number(insertYear.run('2026', '2026-01-12', '2026-12-04', 1).lastInsertRowid);

  const insertSem = db.prepare('INSERT INTO semesters (academic_year_id, name, start_date, end_date, is_current) VALUES (?, ?, ?, ?, ?)');
  insertSem.run(yr2025, '2025 Semester 1', '2025-01-13', '2025-06-13', 0);
  insertSem.run(yr2025, '2025 Semester 2', '2025-07-07', '2025-11-28', 0);
  insertSem.run(yr2026, '2026 Semester 1', '2026-01-12', '2026-06-12', 0);
  const sem2026S2 = Number(insertSem.run(yr2026, '2026 Semester 2', '2026-07-13', '2026-12-04', 1).lastInsertRowid);

  // 3. Programmes
  const insertProg = db.prepare(`
    INSERT INTO programmes (code, name, department_id, duration_years, level, entry_requirements, active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  const progEcd = Number(insertProg.run('DIP-ECD', 'Diploma in Early Childhood Development (ECD)', deptEcd, 3, 'Diploma', '5 O-Levels including English Language and Mathematics').lastInsertRowid);
  const progJun = Number(insertProg.run('DIP-JUN', 'Diploma in Junior Education (General Course)', deptJun, 3, 'Diploma', '5 O-Levels including English, Mathematics, and Science').lastInsertRowid);
  const progSci = Number(insertProg.run('DIP-MSE', 'Diploma in Mathematics & Science Education', deptSci, 3, 'Diploma', '5 O-Levels including Mathematics B+ and Combined Science').lastInsertRowid);
  const progPed = Number(insertProg.run('PGDE-PRI', 'Post-Graduate Diploma in Primary Pedagogy', deptHum, 1, 'Post-Graduate Diploma', 'Recognized Bachelors Degree in Education or Humanities').lastInsertRowid);

  // 4. Intakes
  const insertIntake = db.prepare(`
    INSERT INTO intakes (code, name, programme_id, academic_year_id, start_date, capacity, is_current)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  const intEcd26 = Number(insertIntake.run('ECD-2026-JAN', 'January 2026 ECD Cohort', progEcd, yr2026, '2026-01-12', 120).lastInsertRowid);
  const intJun26 = Number(insertIntake.run('JUN-2026-JAN', 'January 2026 Junior Ed Cohort', progJun, yr2026, '2026-01-12', 150).lastInsertRowid);
  const intSci26 = Number(insertIntake.run('MSE-2026-MAY', 'May 2026 Maths & Science Cohort', progSci, yr2026, '2026-05-04', 80).lastInsertRowid);
  const intPed26 = Number(insertIntake.run('PGDE-2026-SEP', 'September 2026 PGDE Cohort', progPed, yr2026, '2026-09-01', 60).lastInsertRowid);

  // 5. Staff
  const insertStaff = db.prepare(`
    INSERT INTO staff (
      staff_number, first_name, last_name, gender, dob, national_id, email, phone,
      department_id, designation, category, qualification, contract_type, hire_date,
      next_of_kin_name, next_of_kin_phone, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
  `);
  const stAdmin = Number(insertStaff.run('MZC-STF-001', 'Robert', 'Masarakufa', 'Male', '1980-04-18', '63-112233-A-42', 'admin@morganzintec.ac.zw', '+263 77 210 4401', deptAdm, 'Systems & ERP Administrator', 'Management', 'MSc Information Systems', 'Permanent', '2019-02-01', 'Grace Masarakufa', '+263 77 210 4402').lastInsertRowid);
  const stPrincipal = Number(insertStaff.run('MZC-STF-002', 'Tendai', 'Mushonga', 'Female', `1972-${todayMmDd}`, '63-094412-B-18', 'mushonga@morganzintec.ac.zw', '+263 77 311 2201', deptAdm, 'College Principal', 'Management', 'PhD Educational Leadership', 'Permanent', '2016-01-15', 'Farai Mushonga', '+263 77 311 2202').lastInsertRowid);
  const stFinance = Number(insertStaff.run('MZC-STF-003', 'Nyasha', 'Makoni', 'Female', '1985-08-22', '63-204511-C-24', 'finance@morganzintec.ac.zw', '+263 77 412 8890', deptAdm, 'Senior Finance Officer', 'Finance', 'BAcc Hons, ACCA', 'Permanent', '2020-03-01', 'Tawanda Makoni', '+263 77 412 8891').lastInsertRowid);
  const stLect = Number(insertStaff.run('MZC-STF-004', 'Kudzai', 'Nyamande', 'Male', '1983-06-14', '63-198821-D-47', 'lecturer@morganzintec.ac.zw', '+263 77 522 1030', deptSci, 'Senior Lecturer (Mathematics)', 'Lecturer', 'MEd Mathematics Education', 'Permanent', '2021-01-10', 'Rudo Nyamande', '+263 77 522 1031').lastInsertRowid);
  const stCoord = Number(insertStaff.run('MZC-STF-005', 'Rumbidzai', 'Chidyausiku', 'Female', '1978-09-05', '63-145520-E-71', 'coordinator@morganzintec.ac.zw', '+263 77 630 5541', deptEcd, 'Subject Coordinator & HoD (ECD)', 'Lecturer', 'PhD Early Childhood Studies', 'Permanent', '2018-05-01', 'Simba Chidyausiku', '+263 77 630 5542').lastInsertRowid);
  const stExams = Number(insertStaff.run('MZC-STF-006', 'Tatenda', 'Mupfumira', 'Female', '1982-11-19', '63-172304-F-33', 'exams@morganzintec.ac.zw', '+263 77 744 9021', deptJun, 'Examination Officer', 'Administration', 'MEd Curriculum & Assessment', 'Permanent', '2019-09-01', 'Brian Mupfumira', '+263 77 744 9022').lastInsertRowid);
  const stLibrarian = Number(insertStaff.run('MZC-STF-007', 'Chipo', 'Gumbo', 'Female', '1989-02-27', '63-258911-G-12', buildStaffInstitutionalEmail('Gumbo', 'Chipo'), '+263 77 812 3309', deptHum, 'Chief College Librarian', 'Administration', 'MSc Library & Information Science', 'Permanent', '2022-02-14', 'Kundai Gumbo', '+263 77 812 3310').lastInsertRowid);
  const stRes = Number(insertStaff.run('MZC-STF-008', 'Farai', 'Mapfumo', 'Male', '1987-07-03', '63-224498-H-66', buildStaffInstitutionalEmail('Mapfumo', 'Farai'), '+263 77 901 6670', deptAdm, 'Dean of Residence & Welfare', 'Administration', 'BSc Sociology & Admin', 'Permanent', '2021-08-01', 'Vimbai Mapfumo', '+263 77 901 6671').lastInsertRowid);

  // 6. Modules
  const insertMod = db.prepare(`
    INSERT INTO modules (code, name, programme_id, department_id, semester_number, credits, coursework_weight, exam_weight, lecturer_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const modEcd101 = Number(insertMod.run('ECD101', 'Child Growth, Play & Early Learning', progEcd, deptEcd, 1, 15, 40, 60, stCoord).lastInsertRowid);
  const modEcd102 = Number(insertMod.run('ECD102', 'Inclusive Early Childhood Pedagogy', progEcd, deptEcd, 2, 15, 40, 60, stCoord).lastInsertRowid);
  const modJun101 = Number(insertMod.run('JUN101', 'Primary Curriculum Theory & Practice', progJun, deptJun, 1, 15, 40, 60, stExams).lastInsertRowid);
  const modJun102 = Number(insertMod.run('JUN102', 'Teaching Practice & Classroom Management', progJun, deptJun, 2, 20, 50, 50, stExams).lastInsertRowid);
  const modSci101 = Number(insertMod.run('MSE101', 'Foundations of Primary Mathematics', progSci, deptSci, 1, 15, 40, 60, stLect).lastInsertRowid);
  const modSci102 = Number(insertMod.run('MSE102', 'Integrated Science & Educational Technology', progSci, deptSci, 2, 15, 40, 60, stLect).lastInsertRowid);
  const modHum101 = Number(insertMod.run('PED201', 'Heritage-Based Curriculum & Assessment', progPed, deptHum, 1, 15, 40, 60, stCoord).lastInsertRowid);

  // 7. Fee Structures (USD)
  const insertFee = db.prepare(`
    INSERT INTO fee_structures (programme_id, academic_year_id, tuition_fee, registration_fee, exam_fee, accommodation_fee, currency)
    VALUES (?, ?, ?, ?, ?, ?, 'USD')
  `);
  insertFee.run(progEcd, yr2026, 480, 45, 75, 255);
  insertFee.run(progJun, yr2026, 460, 45, 75, 255);
  insertFee.run(progSci, yr2026, 510, 45, 85, 255);
  insertFee.run(progPed, yr2026, 550, 50, 90, 255);

  // 8. Students (12 comprehensive Zimbabwean college records)
  const seedStudents = [
    { first: 'Tanaka', last: 'Mupeti', gender: 'Female', dob: `2004-${todayMmDd}`, nid: '63-2948101-A-42', phone: '+263 77 301 1101', addr: '14 Samora Machel Ave, Eastlea, Harare', gName: 'Joseph Mupeti', gPhone: '+263 77 201 1101', prog: progEcd, intake: intEcd26, status: 'Active', adm: '2026-01-12', paidPct: 1.0 },
    { first: 'Tadiwanashe', last: 'Chikwanda', gender: 'Male', dob: '2003-05-19', nid: '63-2890112-B-18', phone: '+263 77 302 2204', addr: '88 Seke Road, Hatfield, Harare', gName: 'Memory Chikwanda', gPhone: '+263 77 202 2204', prog: progJun, intake: intJun26, status: 'Active', adm: '2026-01-12', paidPct: 0.85 },
    { first: 'Rutendo', last: 'Ndlovu', gender: 'Female', dob: '2004-08-11', nid: '08-2910443-C-21', phone: '+263 71 403 3312', addr: '22 Churchill Ave, Alexandra Park, Harare', gName: 'Sibongile Ndlovu', gPhone: '+263 71 203 3312', prog: progEcd, intake: intEcd26, status: 'Active', adm: '2026-01-12', paidPct: 0.4 },
    { first: 'Panashe', last: 'Mukarati', gender: 'Male', dob: '2002-11-24', nid: '63-2711904-D-47', phone: '+263 77 504 4419', addr: '4112 Warren Park 1, Harare', gName: 'Gift Mukarati', gPhone: '+263 77 204 4419', prog: progSci, intake: intSci26, status: 'Active', adm: '2026-05-04', paidPct: 1.0 },
    { first: 'Tariro', last: 'Sibanda', gender: 'Female', dob: `2003-${todayMmDd}`, nid: '08-2812335-E-09', phone: '+263 77 605 5520', addr: '19 Rhodesville Ave, Greendale, Harare', gName: 'Nomsa Sibanda', gPhone: '+263 77 205 5520', prog: progJun, intake: intJun26, status: 'Active', adm: '2026-01-12', paidPct: 0.78 },
    { first: 'Munashe', last: 'Gonese', gender: 'Male', dob: '2003-03-14', nid: '63-2844551-F-71', phone: '+263 78 706 6610', addr: '7532 Kuwadzana 5, Harare', gName: 'Elias Gonese', gPhone: '+263 78 206 6610', prog: progSci, intake: intSci26, status: 'Active', adm: '2026-05-04', paidPct: 0.5 },
    { first: 'Anesu', last: 'Chiweshe', gender: 'Female', dob: '2004-01-29', nid: '63-2955110-G-14', phone: '+263 77 807 7731', addr: '304 Budiriro 2, Harare', gName: 'Grace Chiweshe', gPhone: '+263 77 207 7731', prog: progEcd, intake: intEcd26, status: 'Active', adm: '2026-01-12', paidPct: 1.0 },
    { first: 'Kudakwashe', last: 'Zvavamwe', gender: 'Male', dob: '2001-09-08', nid: '27-2633098-H-33', phone: '+263 71 908 8842', addr: '1256 Dangamvura, Mutare', gName: 'Peter Zvavamwe', gPhone: '+263 71 208 8842', prog: progPed, intake: intPed26, status: 'Active', adm: '2026-09-01', paidPct: 0.9 },
    { first: 'Vimbai', last: 'Mutasa', gender: 'Female', dob: '2003-07-17', nid: '63-2800129-J-12', phone: '+263 77 919 9951', addr: '56 Waterfalls Ave, Parktown, Harare', gName: 'Esther Mutasa', gPhone: '+263 77 219 9951', prog: progJun, intake: intJun26, status: 'Deferred', adm: '2026-01-12', paidPct: 0.3 },
    { first: 'Simbarashe', last: 'Dzvairo', gender: 'Male', dob: '2000-06-22', nid: '63-2501442-K-88', phone: '+263 77 920 1122', addr: '92 Chitungwiza Unit K', gName: 'Martha Dzvairo', gPhone: '+263 77 220 1122', prog: progJun, intake: intJun26, status: 'Completed', adm: '2024-01-15', paidPct: 1.0 },
    { first: 'Ropafadzo', last: 'Katsande', gender: 'Female', dob: '2004-10-03', nid: '63-2998001-L-45', phone: '+263 77 930 4455', addr: '17 Mabelreign Drive, Harare', gName: 'David Katsande', gPhone: '+263 77 230 4455', prog: progPed, intake: intPed26, status: 'Active', adm: '2026-09-01', paidPct: 1.0 },
    { first: 'Blessing', last: 'Mavhunga', gender: 'Female', dob: '2005-02-15', nid: '63-3011223-M-19', phone: '+263 78 940 7788', addr: '814 Glen Norah B, Harare', gName: 'Rose Mavhunga', gPhone: '+263 78 240 7788', prog: progEcd, intake: intEcd26, status: 'Applicant', adm: '2026-11-20', paidPct: 0.0 },
  ];

  const insertStudent = db.prepare(`
    INSERT INTO students (
      student_number, first_name, last_name, gender, dob, national_id, passport_no,
      email, phone, address, postal_address, emergency_contact_name, emergency_contact_phone,
      guardian_name, guardian_phone, programme_id, intake_id, academic_year_id, status, admission_date, academic_history
    ) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertInvoice = db.prepare(`
    INSERT INTO invoices (invoice_number, student_id, academic_year_id, semester_id, description, amount, paid_amount, status, due_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPayment = db.prepare(`
    INSERT INTO payments (receipt_number, student_id, invoice_id, amount, currency, payment_method, reference, received_by, sage_sync_status, sage_sync_note, paid_at)
    VALUES (?, ?, ?, ?, 'USD', ?, ?, 'Nyasha Makoni', ?, ?, ?)
  `);

  const studentIds: number[] = [];
  seedStudents.forEach((s, idx) => {
    const stuNum = formatStudentNumber(2026, idx + 1);
    const email = buildStudentInstitutionalEmail(stuNum);
    const sid = Number(
      insertStudent.run(
        stuNum, s.first, s.last, s.gender, s.dob, s.nid, email, s.phone, s.addr,
        s.gName, s.gPhone, s.gName, s.gPhone, s.prog, s.intake, yr2026, s.status, s.adm,
        '5 O-Level passes (ZIMSEC)'
      ).lastInsertRowid
    );
    studentIds.push(sid);

    if (s.status !== 'Applicant') {
      const feeRow = db
        .prepare('SELECT tuition_fee, registration_fee, exam_fee FROM fee_structures WHERE programme_id = ? AND academic_year_id = ?')
        .get(s.prog, yr2026) as { tuition_fee: number; registration_fee: number; exam_fee: number };
      const total = feeRow.tuition_fee + feeRow.registration_fee + feeRow.exam_fee;
      const paid = Math.round(total * s.paidPct * 100) / 100;
      const invStatus = paid >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';
      const invId = Number(
        insertInvoice.run(
          `INV-2026-${String(idx + 1).padStart(4, '0')}`,
          sid,
          yr2026,
          sem2026S2,
          '2026 Semester Tuition, Registration & Exam Fees',
          total,
          paid,
          invStatus,
          '2026-09-30',
          '2026-07-15T08:30:00.000Z'
        ).lastInsertRowid
      );

      if (paid > 0) {
        const payDate = idx % 2 === 0 ? '2026-08-14T10:15:00.000Z' : '2026-10-05T14:20:00.000Z';
        const sageStatus = idx < 6 ? 'SYNCED' : 'PENDING';
        insertPayment.run(
          `RCPT-2026-${String(idx + 1).padStart(4, '0')}`,
          sid,
          invId,
          paid,
          idx % 3 === 0 ? 'EcoCash USD' : idx % 3 === 1 ? 'ZB Bank Transfer' : 'Cash USD',
          `REF-${202600 + idx}`,
          sageStatus,
          sageStatus === 'SYNCED' ? 'Posted to Sage Evolution GL-4010' : 'Queued for Sage Evolution batch reconciliation',
          payDate
        );
      }
    }
  });

  // 9. Module Enrolments & Marks (Demonstrating DRAFT, MODERATED, APPROVED stages)
  const insertEnrol = db.prepare(`
    INSERT INTO module_enrolments (student_id, module_id, academic_year_id, semester_id, status)
    VALUES (?, ?, ?, ?, 'Enrolled')
  `);
  const insertMark = db.prepare(`
    INSERT INTO marks (
      student_id, module_id, academic_year_id, semester_id, coursework_mark, exam_mark,
      total_mark, grade, status, entered_by, moderated_by, approved_by, moderation_notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const modMap = new Map<number, number[]>([
    [progEcd, [modEcd101, modEcd102]],
    [progJun, [modJun101, modJun102]],
    [progSci, [modSci101, modSci102]],
    [progPed, [modHum101]],
  ]);

  seedStudents.forEach((s, idx) => {
    if (s.status === 'Applicant') return;
    const sid = studentIds[idx];
    const mods = modMap.get(s.prog) ?? [modEcd101];
    mods.forEach((mid, mIdx) => {
      insertEnrol.run(sid, mid, yr2026, sem2026S2);
      const cw = 62 + ((idx * 7 + mIdx * 5) % 28);
      const ex = 55 + ((idx * 11 + mIdx * 9) % 34);
      const total = calculateWeightedMark(cw, ex, 40, 60);
      const band = resolveGrade(total, DEFAULT_GRADE_BANDS);

      let status: 'DRAFT' | 'MODERATED' | 'APPROVED' = 'APPROVED';
      let modBy: string | null = 'Dr. Rumbidzai Chidyausiku';
      let appBy: string | null = 'Tatenda Mupfumira (Exam Committee)';
      let notes = 'Verified against continuous assessment portfolio.';

      if (mIdx === 1 && idx % 3 === 1) {
        status = 'MODERATED';
        appBy = null;
        notes = 'Moderated by Subject Coordinator; awaiting Exam Committee sign-off.';
      } else if (mIdx === 1 && idx % 3 === 2) {
        status = 'DRAFT';
        modBy = null;
        appBy = null;
        notes = 'Initial coursework and exam marks captured by lecturer.';
      }

      insertMark.run(
        sid, mid, yr2026, sem2026S2, cw, ex, total, band.grade, status,
        'Kudzai Nyamande', modBy, appBy, notes, '2026-11-28T11:00:00.000Z'
      );
    });
  });

  // 10. Exams Schedule
  const insertExam = db.prepare(`
    INSERT INTO exams (module_id, academic_year_id, semester_id, title, exam_date, start_time, venue, invigilator)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertExam.run(modEcd101, yr2026, sem2026S2, 'ECD101 End of Semester Examination', '2026-12-10', '09:00', 'Main Assembly Hall', 'Dr. R. Chidyausiku');
  insertExam.run(modJun101, yr2026, sem2026S2, 'JUN101 Curriculum Theory Final Paper', '2026-12-11', '09:00', 'Lecture Theatre B', 'Mrs. T. Mupfumira');
  insertExam.run(modSci101, yr2026, sem2026S2, 'MSE101 Primary Mathematics Paper 1', '2026-12-12', '14:00', 'Science Lab Wing 2', 'Mr. K. Nyamande');
  insertExam.run(modHum101, yr2026, sem2026S2, 'PED201 Heritage Pedagogy Oral & Written', '2026-12-14', '09:00', 'Seminar Room 4', 'Ms. C. Gumbo');

  // 11. Attendance Records (Recent 7 days)
  const insertAtt = db.prepare(`
    INSERT INTO attendance_records (subject_type, person_id, module_id, attendance_date, status, reason, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const attDays = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07'];
  attDays.forEach((d, dIdx) => {
    studentIds.slice(0, 8).forEach((sid, sIdx) => {
      const present = (sIdx + dIdx) % 9 !== 0;
      insertAtt.run(
        'Student',
        sid,
        modEcd101,
        d,
        present ? 'Present' : 'Excused',
        present ? '' : 'Teaching practice observation visit',
        'Kudzai Nyamande'
      );
    });
    [stLect, stCoord, stExams, stLibrarian].forEach((staffId, stIdx) => {
      insertAtt.run('Staff', staffId, null, d, stIdx === 3 && dIdx === 2 ? 'Leave' : 'Present', '', 'College Principal');
    });
  });

  // 12. Leave Requests
  const insertLeave = db.prepare(`
    INSERT INTO leave_requests (staff_id, leave_type, start_date, end_date, reason, status, reviewed_by, reviewed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertLeave.run(stLibrarian, 'Annual Leave', '2026-12-08', '2026-12-12', 'Family commitment in Masvingo', 'Approved', 'Dr. Tendai Mushonga', '2026-12-04T09:00:00.000Z');
  insertLeave.run(stLect, 'Academic Conference', '2026-12-15', '2026-12-17', 'ZIMSEC Mathematics Syllabus Review Workshop', 'Pending', null, null);

  // 13. Library Books & Loans
  const insertBook = db.prepare(`
    INSERT INTO library_books (isbn, title, author, publisher, category, total_copies, available_copies, shelf_location)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const bk1 = Number(insertBook.run('978-0-19-839012-1', 'Foundations of Early Childhood Pedagogy in Africa', 'Prof. J. Mararike', 'Zimbabwe Publishing House', 'ECD', 12, 10, 'Shelf A-04').lastInsertRowid);
  const bk2 = Number(insertBook.run('978-1-4082-9912-4', 'Teaching Primary Mathematics with Confidence', 'D. Haylock', 'Pearson Education', 'Mathematics', 8, 7, 'Shelf C-11').lastInsertRowid);
  const bk3 = Number(insertBook.run('978-0-521-72881-2', 'Heritage-Based Education & Curriculum Design', 'Dr. R. Chidyausiku', 'Mambo Press', 'Curriculum', 10, 9, 'Shelf B-02').lastInsertRowid);
  insertBook.run('978-0-415-82411-8', 'Inclusive Classroom Practice in Southern Africa', 'E. Mpofu', 'Routledge', 'Special Education', 6, 6, 'Shelf D-07');

  const insertLoan = db.prepare(`
    INSERT INTO library_loans (book_id, borrower_type, borrower_id, borrower_name, borrowed_at, due_date, returned_at, fine_amount, status)
    VALUES (?, 'Student', ?, ?, ?, ?, ?, ?, ?)
  `);
  insertLoan.run(bk1, studentIds[0], 'Tanaka Mupeti', '2026-11-24', '2026-12-08', null, 0, 'BORROWED');
  insertLoan.run(bk2, studentIds[2], 'Rutendo Ndlovu', '2026-11-10', '2026-11-24', null, 6.5, 'OVERDUE');
  insertLoan.run(bk3, studentIds[1], 'Tadiwanashe Chikwanda', '2026-11-18', '2026-12-02', '2026-12-01', 0, 'RETURNED');

  // 14. Residences, Rooms & Beds
  const insertRes = db.prepare('INSERT INTO residences (name, block, floor_count, gender_policy) VALUES (?, ?, ?, ?)');
  const resFemale = Number(insertRes.run('Jacaranda Ladies Hostel', 'Block A', 2, 'Female').lastInsertRowid);
  const resMale = Number(insertRes.run('Msasa Men Hostel', 'Block B', 2, 'Male').lastInsertRowid);

  const insertRoom = db.prepare('INSERT INTO rooms (residence_id, room_number, floor, capacity, monthly_fee) VALUES (?, ?, ?, ?, ?)');
  const rmA101 = Number(insertRoom.run(resFemale, 'A-101', 1, 2, 85).lastInsertRowid);
  const rmA102 = Number(insertRoom.run(resFemale, 'A-102', 1, 2, 85).lastInsertRowid);
  const rmB101 = Number(insertRoom.run(resMale, 'B-101', 1, 2, 85).lastInsertRowid);
  const rmB102 = Number(insertRoom.run(resMale, 'B-102', 1, 2, 85).lastInsertRowid);

  const insertBed = db.prepare('INSERT INTO beds (room_id, bed_label, status, student_id) VALUES (?, ?, ?, ?)');
  const bedA1 = Number(insertBed.run(rmA101, 'A-101-1', 'OCCUPIED', studentIds[0]).lastInsertRowid);
  insertBed.run(rmA101, 'A-101-2', 'OCCUPIED', studentIds[2]);
  insertBed.run(rmA102, 'A-102-1', 'OCCUPIED', studentIds[4]);
  insertBed.run(rmA102, 'A-102-2', 'AVAILABLE', null);
  insertBed.run(rmB101, 'B-101-1', 'OCCUPIED', studentIds[1]);
  insertBed.run(rmB101, 'B-101-2', 'AVAILABLE', null);
  insertBed.run(rmB102, 'B-102-1', 'OCCUPIED', studentIds[3]);
  insertBed.run(rmB102, 'B-102-2', 'MAINTENANCE', null);

  db.prepare(`
    INSERT INTO accommodation_applications (student_id, residence_id, requested_term, status, assigned_bed_id, notes, created_at)
    VALUES (?, ?, '2026 Semester 2', 'Approved', ?, 'Confirmed bed allocation', '2026-07-10T09:00:00.000Z')
  `).run(studentIds[0], resFemale, bedA1);
  db.prepare(`
    INSERT INTO accommodation_applications (student_id, residence_id, requested_term, status, assigned_bed_id, notes, created_at)
    VALUES (?, ?, '2026 Semester 2', 'Pending', NULL, 'Requesting ground floor room near library', '2026-12-03T11:30:00.000Z')
  `).run(studentIds[6], resFemale);

  // 15. Notices & Events
  const insertNotice = db.prepare(`
    INSERT INTO notices (title, category, target_audience, body, author_name, pinned, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotice.run(
    '2026 Semester 2 Examination Clearance Deadline',
    'Financial',
    'All Students',
    'Students must clear at least 75% of Semester 2 tuition and examination fees before 9 December 2026 to access examination dockets and official results.',
    'Mrs. Nyasha Makoni (Finance)',
    1,
    '2026-12-01T08:00:00.000Z'
  );
  insertNotice.run(
    'Marks Moderation & Exam Committee Sitting',
    'Academic',
    'Lecturers & Coordinators',
    'All continuous assessment and semester examination marks must be submitted by lecturers for Subject Coordinator moderation prior to the 16 December Committee sitting.',
    'Mrs. Tatenda Mupfumira (Exams)',
    1,
    '2026-12-04T10:30:00.000Z'
  );
  insertNotice.run(
    'Teaching Practice School Placement Briefings',
    'Departmental',
    'DIP-JUN & DIP-ECD',
    'Year 2 students proceeding to Teaching Practice in January 2027 must collect provincial placement letters from the Academic Registry.',
    'Dr. Rumbidzai Chidyausiku',
    0,
    '2026-12-05T14:00:00.000Z'
  );

  const insertEvent = db.prepare(`
    INSERT INTO events (title, event_date, event_time, venue, category, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run('Semester 2 Final Examinations Commence', '2026-12-10', '09:00', 'Main Assembly Hall', 'Examination', 'Opening papers for ECD101 and JUN101.');
  insertEvent.run('Examination Board & Moderation Sitting', '2026-12-16', '10:00', 'Senate Boardroom', 'Academic', 'Final approval of 2026 Semester 2 official results.');
  insertEvent.run('2026 Graduation Rehearsal & Clearance', '2026-12-19', '08:30', 'College Quadrangle', 'Ceremony', 'Mandatory gown collection and rehearsal for completing cohort.');
  insertEvent.run('January 2027 Intake Orientation', '2027-01-11', '08:00', 'Great Hall', 'Admissions', 'Welcome address by Principal and ICT onboarding.');

  // 16. Users (RBAC accounts covering Admin, Principal, Finance, Lecturer, Coordinator, Exam Officer, Student)
  const defaultPassHash = hashPassword('MzcOne@2026');
  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, staff_id, student_id, must_change_password, active)
    VALUES (?, ?, ?, ?, ?, ?, 0, 1)
  `);
  insertUser.run('admin@morganzintec.ac.zw', defaultPassHash, 'Robert Masarakufa', 'Super Administrator', stAdmin, null);
  insertUser.run('mushonga@morganzintec.ac.zw', defaultPassHash, 'Dr. Tendai Mushonga', 'Management / Principal', stPrincipal, null);
  insertUser.run('finance@morganzintec.ac.zw', defaultPassHash, 'Nyasha Makoni', 'Finance Officer', stFinance, null);
  insertUser.run('lecturer@morganzintec.ac.zw', defaultPassHash, 'Kudzai Nyamande', 'Lecturer', stLect, null);
  insertUser.run('coordinator@morganzintec.ac.zw', defaultPassHash, 'Dr. Rumbidzai Chidyausiku', 'Subject Coordinator', stCoord, null);
  insertUser.run('exams@morganzintec.ac.zw', defaultPassHash, 'Tatenda Mupfumira', 'Examination Officer', stExams, null);
  insertUser.run('gumbo@morganzintec.ac.zw', defaultPassHash, 'Chipo Gumbo', 'Librarian', stLibrarian, null);
  insertUser.run('mapfumo@morganzintec.ac.zw', defaultPassHash, 'Farai Mapfumo', 'Residence Officer', stRes, null);
  insertUser.run(
    buildStudentInstitutionalEmail('MZC2026-0001'),
    defaultPassHash,
    'Tanaka Mupeti',
    'Student',
    null,
    studentIds[0]
  );
  insertUser.run(
    buildStudentInstitutionalEmail('MZC2026-0003'),
    defaultPassHash,
    'Rutendo Ndlovu',
    'Student',
    null,
    studentIds[2]
  );

  // 17. System Settings
  const insertSetting = db.prepare('INSERT INTO system_settings (key, value) VALUES (?, ?)');
  insertSetting.run('institution_name', 'Morgan Zintec College');
  insertSetting.run('system_name', 'MZC ONE – College Management System');
  insertSetting.run('timezone', 'Africa/Harare');
  insertSetting.run('currency', 'USD');
  insertSetting.run('student_number_prefix', 'MZC');
  insertSetting.run('financial_clearance_pct', '75');
  insertSetting.run('sage_integration_mode', 'Disconnected (Awaiting Sage Evolution API Credentials)');
  insertSetting.run('sage_gl_tuition_account', '4010-TUITION-USD');
  insertSetting.run('sage_gl_bank_account', '1100-ZB-BANK-USD');
  insertSetting.run('last_backup_at', '2026-12-07T06:00:00.000Z');
}
