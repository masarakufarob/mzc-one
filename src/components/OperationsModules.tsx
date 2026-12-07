import { BedDouble, BookOpen, Calendar, CalendarCheck, Megaphone, Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

// ==================== ATTENDANCE MODULE ====================
export function AttendanceModule({ user, onDataChanged }: { user: AuthUser; onDataChanged: () => void }) {
  const [records, setRecords] = useState<any[]>([]);
  const [summary, setSummary] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [showCapture, setShowCapture] = useState(false);
  const [personId, setPersonId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [attDate, setAttDate] = useState('2026-12-07');
  const [status, setStatus] = useState('Present');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canWrite = hasPermission(user.role, 'attendance:write');

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getAttendance();
      setRecords(res.records);
      setSummary(res.summary);
      if (canWrite) {
        const [stuRes, acRes] = await Promise.all([erpApi.getStudents(), erpApi.getAcademics()]);
        setStudents(stuRes.students);
        setModules(acRes.modules);
        if (!personId && stuRes.students.length) setPersonId(String(stuRes.students[0].id));
        if (!moduleId && acRes.modules.length) setModuleId(String(acRes.modules[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.recordAttendance({
        subjectType: 'Student',
        personId: Number(personId),
        moduleId: moduleId ? Number(moduleId) : null,
        attendanceDate: attDate,
        status,
        reason,
      });
      setShowCapture(false);
      setReason('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Attendance Management</h2>
          <p className="text-sm text-slate-600">Daily class & staff attendance registers and absence monitoring</p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowCapture(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Capture Attendance</span>
          </button>
        )}
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Daily Student Attendance Summary</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {summary.map((s) => {
              const pct = s.total > 0 ? Math.round((s.present / s.total) * 100) : 0;
              return (
                <div key={s.attendance_date} className="py-2.5 flex items-center justify-between">
                  <span className="font-mono text-slate-700">{s.attendance_date}</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {s.present}/{s.total} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type & Person</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4 font-mono tabular-nums">{r.attendance_date}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.person_name}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{r.module_code ?? r.subject_type}</td>
                  <td className="py-2.5 px-4 font-semibold text-emerald-700">{r.status}</td>
                  <td className="py-2.5 px-4 text-slate-600">{r.recorded_by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCapture && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Record Class Attendance</h3>
              <button type="button" onClick={() => setShowCapture(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Student</label>
                <select value={personId} onChange={(e) => setPersonId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {students.map((s) => <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Module</label>
                <select value={moduleId} onChange={(e) => setModuleId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Date</label>
                  <input type="date" required value={attDate} onChange={(e) => setAttDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Excused">Excused</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Reason (if absent/excused)</label>
                <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCapture(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Save Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== LIBRARY MODULE ====================
export function LibraryModule({ user }: { user: AuthUser }) {
  const [books, setBooks] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [showBookModal, setShowBookModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Education');
  const [copies, setCopies] = useState('5');
  const [loanBookId, setLoanBookId] = useState('');
  const [loanStudentId, setLoanStudentId] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-21');

  const canWrite = hasPermission(user.role, 'library:write');

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getLibrary();
      setBooks(res.books);
      setLoans(res.loans);
      if (!loanBookId && res.books.length) setLoanBookId(String(res.books[0].id));
      if (canWrite) {
        const stuRes = await erpApi.getStudents();
        setStudents(stuRes.students);
        if (!loanStudentId && stuRes.students.length) setLoanStudentId(String(stuRes.students[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load library.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAddBook(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createBook({ isbn, title, author, category, totalCopies: Number(copies) });
      setShowBookModal(false);
      setIsbn('');
      setTitle('');
      setAuthor('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add book.');
    }
  }

  async function handleIssueLoan(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.issueLoan({
        bookId: Number(loanBookId),
        studentId: Number(loanStudentId),
        dueDate,
      });
      setShowLoanModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue loan.');
    }
  }

  async function handleReturn(id: number) {
    try {
      await erpApi.returnLoan(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process return.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Library Management</h2>
          <p className="text-sm text-slate-600">Book catalogue, ISBN inventory, loans, returns, and overdue tracking</p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowBookModal(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold">
              <Plus className="w-4 h-4" />
              <span>Add Book</span>
            </button>
            <button type="button" onClick={() => setShowLoanModal(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold">
              <BookOpen className="w-4 h-4" />
              <span>Issue Loan</span>
            </button>
          </div>
        )}
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Book Catalogue</div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4">ISBN</th>
              <th className="py-3 px-4">Title & Author</th>
              <th className="py-3 px-4">Category & Shelf</th>
              <th className="py-3 px-4 text-right">Available / Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {books.map((b) => (
              <tr key={b.id}>
                <td className="py-3 px-4 font-mono text-slate-700">{b.isbn}</td>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-900">{b.title}</p>
                  <p className="text-[11px] text-slate-500">{b.author} · {b.publisher}</p>
                </td>
                <td className="py-3 px-4 text-slate-700">{b.category} · {b.shelf_location}</td>
                <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{b.available_copies} / {b.total_copies}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Circulation & Overdue Loans</div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4">Book</th>
              <th className="py-3 px-4">Borrower</th>
              <th className="py-3 px-4">Borrowed / Due</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Fine (USD)</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loans.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-semibold text-slate-900">{l.book_title}</td>
                <td className="py-3 px-4 text-slate-700">{l.borrower_name}</td>
                <td className="py-3 px-4 font-mono text-slate-600">{l.borrowed_at} → {l.due_date}</td>
                <td className="py-3 px-4 font-semibold">{l.status}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">${Number(l.fine_amount ?? 0).toFixed(2)}</td>
                <td className="py-3 px-4 text-right">
                  {canWrite && l.status !== 'RETURNED' ? (
                    <button type="button" onClick={() => handleReturn(l.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-slate-800 hover:bg-slate-50">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Return</span>
                    </button>
                  ) : (
                    <span className="text-slate-400">{l.returned_at ?? '—'}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Catalogue New Book</h3>
              <button type="button" onClick={() => setShowBookModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleAddBook} className="space-y-3 text-xs">
              <div><label className="block font-medium mb-1">ISBN *</label><input required value={isbn} onChange={(e) => setIsbn(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div><label className="block font-medium mb-1">Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div><label className="block font-medium mb-1">Author *</label><input required value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-medium mb-1">Category</label><input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
                <div><label className="block font-medium mb-1">Copies</label><input type="number" min={1} value={copies} onChange={(e) => setCopies(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBookModal(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Save Book</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLoanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Issue Book Loan</h3>
              <button type="button" onClick={() => setShowLoanModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleIssueLoan} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Book</label>
                <select value={loanBookId} onChange={(e) => setLoanBookId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {books.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.available_copies} avail.)</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Student</label>
                <select value={loanStudentId} onChange={(e) => setLoanStudentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {students.map((s) => <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Due Date</label>
                <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLoanModal(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Issue Loan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== RESIDENCE & ACCOMMODATION MODULE ====================
export function ResidenceModule({ user }: { user: AuthUser }) {
  const [data, setData] = useState<{ residences: any[]; beds: any[]; applications: any[] } | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const canWrite = hasPermission(user.role, 'residence:write');

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getResidence();
      setData(res);
      if (canWrite) {
        const stuRes = await erpApi.getStudents();
        setStudents(stuRes.students);
        if (!selectedStudentId && stuRes.students.length) setSelectedStudentId(String(stuRes.students[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load residence data.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAllocate(bedId: number, stuId?: number, appId?: number) {
    setError(null);
    setInfo(null);
    try {
      await erpApi.allocateBed({
        bedId,
        studentId: stuId ?? Number(selectedStudentId),
        applicationId: appId ?? null,
      });
      setInfo('Bed allocated successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bed allocation failed.');
    }
  }

  async function handleCheckout(bedId: number) {
    setError(null);
    try {
      await erpApi.checkoutBed(bedId);
      setInfo('Student checked out; bed is now available.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-out failed.');
    }
  }

  if (!data) return <div className="p-8 text-center text-sm text-slate-500">Loading residence occupancy...</div>;

  const occupiedCount = data.beds.filter((b) => b.status === 'OCCUPIED').length;
  const availableCount = data.beds.filter((b) => b.status === 'AVAILABLE').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Residence & Accommodation</h2>
          <p className="text-sm text-slate-600">
            Hostel occupancy ({occupiedCount} occupied · {availableCount} available), check-in/out, and double-allocation prevention
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Allocate to:</label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}
      {info && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{info}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900 flex items-center gap-2">
          <BedDouble className="w-4 h-4 text-[#C99E2C]" />
          <span>Hostel Rooms & Bed Allocations</span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4">Residence & Block</th>
              <th className="py-3 px-4">Room / Bed</th>
              <th className="py-3 px-4">Monthly Fee</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Occupant</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.beds.map((b) => (
              <tr key={b.id}>
                <td className="py-3 px-4 font-medium text-slate-900">{b.residence_name} ({b.block})</td>
                <td className="py-3 px-4 font-mono">{b.room_number} · {b.bed_label}</td>
                <td className="py-3 px-4 font-mono tabular-nums">${b.monthly_fee} USD</td>
                <td className="py-3 px-4 font-semibold">{b.status}</td>
                <td className="py-3 px-4 text-slate-700">
                  {b.student_name ? `${b.student_name} (${b.student_number})` : '—'}
                </td>
                <td className="py-3 px-4 text-right">
                  {canWrite && b.status === 'AVAILABLE' && (
                    <button
                      type="button"
                      onClick={() => handleAllocate(b.id)}
                      className="px-2.5 py-1 rounded-md bg-[#15803D] text-white font-medium hover:bg-[#166534]"
                    >
                      Allocate Bed
                    </button>
                  )}
                  {canWrite && b.status === 'OCCUPIED' && (
                    <button
                      type="button"
                      onClick={() => handleCheckout(b.id)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
                    >
                      Check Out
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==================== COMMUNICATION & NOTICE BOARD MODULE ====================
export function CommunicationModule({ user, onDataChanged }: { user: AuthUser; onDataChanged: () => void }) {
  const [notices, setNotices] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [showNotice, setShowNotice] = useState(false);
  const [showEvent, setShowEvent] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Academic');
  const [target, setTarget] = useState('All Students & Staff');
  const [body, setBody] = useState('');
  const [evDate, setEvDate] = useState('2026-12-22');
  const [evTime, setEvTime] = useState('09:00');
  const [evVenue, setEvVenue] = useState('Main Hall');
  const [error, setError] = useState<string | null>(null);

  const canWrite = hasPermission(user.role, 'notices:write');

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getCommunication();
      setNotices(res.notices);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notices.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handlePublishNotice(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createNotice({ title, category, targetAudience: target, body, pinned: true });
      setShowNotice(false);
      setTitle('');
      setBody('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish notice.');
    }
  }

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createEvent({ title, eventDate: evDate, eventTime: evTime, venue: evVenue, category });
      setShowEvent(false);
      setTitle('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create event.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Communication & Notice Board</h2>
          <p className="text-sm text-slate-600">Official college announcements, departmental circulars, and events calendar</p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowEvent(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold">
              <Calendar className="w-4 h-4" />
              <span>Add Event</span>
            </button>
            <button type="button" onClick={() => setShowNotice(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold">
              <Megaphone className="w-4 h-4" />
              <span>Publish Notice</span>
            </button>
          </div>
        )}
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-3">
          {notices.map((n) => (
            <article key={n.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                <span className="text-xs text-slate-500 shrink-0">{n.category} · {n.target_audience}</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{n.body}</p>
              <p className="text-[11px] text-slate-400">Issued by {n.author_name} · {n.published_at.slice(0, 10)}</p>
            </article>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3 h-fit">
          <h3 className="text-sm font-bold text-slate-900">College Events Calendar</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {events.map((ev) => (
              <div key={ev.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold text-slate-900">{ev.title}</p>
                <p className="text-[11px] font-mono text-emerald-700 mt-0.5">{ev.event_date} · {ev.event_time}</p>
                <p className="text-[11px] text-slate-500">{ev.venue} · {ev.category}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showNotice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Publish Official Notice</h3>
              <button type="button" onClick={() => setShowNotice(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handlePublishNotice} className="space-y-3 text-xs">
              <div><label className="block font-medium mb-1">Notice Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                    <option value="Academic">Academic</option>
                    <option value="Financial">Financial</option>
                    <option value="Examination">Examination</option>
                    <option value="Departmental">Departmental</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Target Audience</label>
                  <input value={target} onChange={(e) => setTarget(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div><label className="block font-medium mb-1">Message Body *</label><textarea required rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowNotice(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Publish Notice</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Schedule College Event</h3>
              <button type="button" onClick={() => setShowEvent(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
              <div><label className="block font-medium mb-1">Event Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-medium mb-1">Date</label><input type="date" required value={evDate} onChange={(e) => setEvDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
                <div><label className="block font-medium mb-1">Time</label><input type="time" required value={evTime} onChange={(e) => setEvTime(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              </div>
              <div><label className="block font-medium mb-1">Venue *</label><input required value={evVenue} onChange={(e) => setEvVenue(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEvent(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Add Event</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
