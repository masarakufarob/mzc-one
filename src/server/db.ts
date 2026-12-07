import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'mzc_one.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initializeSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      head_name TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year_label TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS programmes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      department_id INTEGER NOT NULL REFERENCES departments(id),
      duration_years INTEGER NOT NULL DEFAULT 3,
      level TEXT NOT NULL DEFAULT 'Diploma',
      entry_requirements TEXT NOT NULL DEFAULT '5 O-Levels including English and Mathematics',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS intakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      programme_id INTEGER NOT NULL REFERENCES programmes(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      start_date TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 60,
      is_current INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_number TEXT NOT NULL UNIQUE,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      gender TEXT NOT NULL,
      dob TEXT NOT NULL,
      national_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      department_id INTEGER REFERENCES departments(id),
      designation TEXT NOT NULL,
      category TEXT NOT NULL,
      qualification TEXT NOT NULL,
      contract_type TEXT NOT NULL DEFAULT 'Permanent',
      hire_date TEXT NOT NULL,
      next_of_kin_name TEXT NOT NULL DEFAULT '',
      next_of_kin_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      programme_id INTEGER NOT NULL REFERENCES programmes(id),
      department_id INTEGER NOT NULL REFERENCES departments(id),
      semester_number INTEGER NOT NULL DEFAULT 1,
      credits INTEGER NOT NULL DEFAULT 12,
      coursework_weight INTEGER NOT NULL DEFAULT 40,
      exam_weight INTEGER NOT NULL DEFAULT 60,
      lecturer_id INTEGER REFERENCES staff(id)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_number TEXT NOT NULL UNIQUE,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      gender TEXT NOT NULL,
      dob TEXT NOT NULL,
      national_id TEXT NOT NULL UNIQUE,
      passport_no TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      postal_address TEXT NOT NULL DEFAULT '',
      emergency_contact_name TEXT NOT NULL,
      emergency_contact_phone TEXT NOT NULL,
      guardian_name TEXT NOT NULL,
      guardian_phone TEXT NOT NULL,
      programme_id INTEGER NOT NULL REFERENCES programmes(id),
      intake_id INTEGER NOT NULL REFERENCES intakes(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      status TEXT NOT NULL DEFAULT 'Active',
      admission_date TEXT NOT NULL,
      academic_history TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      staff_id INTEGER REFERENCES staff(id),
      student_id INTEGER REFERENCES students(id),
      must_change_password INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      last_login TEXT
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER NOT NULL REFERENCES staff(id),
      leave_type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      reviewed_by TEXT,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS module_enrolments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id),
      module_id INTEGER NOT NULL REFERENCES modules(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id),
      status TEXT NOT NULL DEFAULT 'Enrolled',
      UNIQUE(student_id, module_id, academic_year_id, semester_id)
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL REFERENCES modules(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id),
      title TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      invigilator TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id),
      module_id INTEGER NOT NULL REFERENCES modules(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id),
      coursework_mark REAL NOT NULL DEFAULT 0,
      exam_mark REAL NOT NULL DEFAULT 0,
      total_mark REAL NOT NULL DEFAULT 0,
      grade TEXT NOT NULL DEFAULT 'FAIL',
      status TEXT NOT NULL DEFAULT 'DRAFT',
      entered_by TEXT NOT NULL,
      moderated_by TEXT,
      approved_by TEXT,
      moderation_notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(student_id, module_id, academic_year_id, semester_id)
    );

    CREATE TABLE IF NOT EXISTS fee_structures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      programme_id INTEGER NOT NULL REFERENCES programmes(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      tuition_fee REAL NOT NULL,
      registration_fee REAL NOT NULL,
      exam_fee REAL NOT NULL,
      accommodation_fee REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      UNIQUE(programme_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      student_id INTEGER NOT NULL REFERENCES students(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id),
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'UNPAID',
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      student_id INTEGER NOT NULL REFERENCES students(id),
      invoice_id INTEGER REFERENCES invoices(id),
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      payment_method TEXT NOT NULL,
      reference TEXT NOT NULL,
      received_by TEXT NOT NULL,
      sage_sync_status TEXT NOT NULL DEFAULT 'PENDING',
      sage_sync_note TEXT NOT NULL DEFAULT 'Queued for Sage Evolution reconciliation',
      paid_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_type TEXT NOT NULL,
      person_id INTEGER NOT NULL,
      module_id INTEGER REFERENCES modules(id),
      attendance_date TEXT NOT NULL,
      status TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      isbn TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      publisher TEXT NOT NULL,
      category TEXT NOT NULL,
      total_copies INTEGER NOT NULL DEFAULT 1,
      available_copies INTEGER NOT NULL DEFAULT 1,
      shelf_location TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES library_books(id),
      borrower_type TEXT NOT NULL,
      borrower_id INTEGER NOT NULL,
      borrower_name TEXT NOT NULL,
      borrowed_at TEXT NOT NULL,
      due_date TEXT NOT NULL,
      returned_at TEXT,
      fine_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'BORROWED'
    );

    CREATE TABLE IF NOT EXISTS residences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      block TEXT NOT NULL,
      floor_count INTEGER NOT NULL DEFAULT 2,
      gender_policy TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      residence_id INTEGER NOT NULL REFERENCES residences(id),
      room_number TEXT NOT NULL,
      floor INTEGER NOT NULL DEFAULT 1,
      capacity INTEGER NOT NULL DEFAULT 2,
      monthly_fee REAL NOT NULL DEFAULT 85,
      UNIQUE(residence_id, room_number)
    );

    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL REFERENCES rooms(id),
      bed_label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'AVAILABLE',
      student_id INTEGER REFERENCES students(id),
      UNIQUE(room_id, bed_label)
    );

    CREATE TABLE IF NOT EXISTS accommodation_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id),
      residence_id INTEGER NOT NULL REFERENCES residences(id),
      requested_term TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      assigned_bed_id INTEGER REFERENCES beds(id),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      target_audience TEXT NOT NULL,
      body TEXT NOT NULL,
      author_name TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_email TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_students_number ON students(student_number);
    CREATE INDEX IF NOT EXISTS idx_students_programme ON students(programme_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_student ON invoices(student_id);
    CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
    CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(attendance_date);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);
}

export function logAudit(params: {
  userId: number | null;
  userEmail: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  details: string;
}): void {
  const stmt = db.prepare(`
    INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    params.userId,
    params.userEmail,
    params.userRole,
    params.action,
    params.entityType,
    String(params.entityId),
    params.details,
    new Date().toISOString()
  );
}
