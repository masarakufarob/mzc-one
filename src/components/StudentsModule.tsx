import { Eye, Plus, Printer, Search, UserPlus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser, StudentStatus } from '../types/erp';

interface StudentsModuleProps {
  user: AuthUser;
  openCreateInitially?: boolean;
  onDataChanged: () => void;
}

const STATUSES: StudentStatus[] = ['Applicant', 'Active', 'Deferred', 'Suspended', 'Completed', 'Withdrawn'];

export function StudentsModule({ user, openCreateInitially, onDataChanged }: StudentsModuleProps) {
  const [students, setStudents] = useState<any[]>([]);
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [intakes, setIntakes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(Boolean(openCreateInitially));
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [printMode, setPrintMode] = useState<'idcard' | 'form' | null>(null);

  // Registration Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('Female');
  const [dob, setDob] = useState('2004-06-15');
  const [nationalId, setNationalId] = useState('');
  const [passportNo, setPassportNo] = useState('');
  const [phone, setPhone] = useState('+263 77 ');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [intakeId, setIntakeId] = useState('');
  const [status, setStatus] = useState<StudentStatus>('Active');
  const [academicHistory, setAcademicHistory] = useState('5 O-Level passes (ZIMSEC)');
  const [submitting, setSubmitting] = useState(false);

  const canWrite = hasPermission(user.role, 'students:write');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [stuRes, acadRes] = await Promise.all([
        erpApi.getStudents({ q: search, status: statusFilter }),
        erpApi.getAcademics(),
      ]);
      setStudents(stuRes.students);
      setProgrammes(acadRes.programmes);
      setIntakes(acadRes.intakes);
      if (!programmeId && acadRes.programmes.length > 0) {
        setProgrammeId(String(acadRes.programmes[0].id));
      }
      if (!intakeId && acadRes.intakes.length > 0) {
        setIntakeId(String(acadRes.intakes[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student directory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await erpApi.createStudent({
        firstName,
        lastName,
        gender,
        dob,
        nationalId,
        passportNo,
        phone,
        address,
        guardianName,
        guardianPhone,
        programmeId: Number(programmeId),
        intakeId: Number(intakeId),
        status,
        academicHistory,
        activatePortal: true,
      });
      setShowCreate(false);
      setFirstName('');
      setLastName('');
      setNationalId('');
      setPassportNo('');
      setAddress('');
      setGuardianName('');
      setGuardianPhone('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id: number, newStatus: StudentStatus) {
    try {
      await erpApi.updateStudentStatus(id, newStatus);
      await loadData();
      if (selectedStudent?.id === id) {
        setSelectedStudent((prev: any) => (prev ? { ...prev, status: newStatus } : null));
      }
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  const filteredIntakes = intakes.filter(
    (i) => !programmeId || String(i.programme_id) === String(programmeId)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
          <p className="text-sm text-slate-600">
            Enrolment registry, institutional numbering, fee account linking, and student IDs
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register Student</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="relative flex-1 flex items-center gap-2"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3" />
          <input
            type="text"
            aria-label="Filter students"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student number, surname, or National ID..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold shrink-0"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setStatusFilter('')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              statusFilter === '' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            All
          </button>
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Student No.</th>
                <th className="py-3 px-4">Full Name</th>
                <th className="py-3 px-4">Programme & Intake</th>
                <th className="py-3 px-4">National ID</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Fee Balance (USD)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No student records matched your criteria.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0B192C] tabular-nums">
                      {s.student_number}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">
                        {s.first_name} {s.last_name}
                      </p>
                      <p className="text-[11px] text-slate-500">{s.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{s.programme_code}</p>
                      <p className="text-[11px] text-slate-500">{s.intake_code}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{s.national_id}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          s.status === 'Active'
                            ? 'text-emerald-700'
                            : s.status === 'Suspended' || s.status === 'Withdrawn'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      ${Number(s.balance ?? 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudent(s);
                          setPrintMode(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Profile</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registration Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Register New Student</h3>
              <button
                type="button"
                aria-label="Close registration form"
                onClick={() => setShowCreate(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="stu-fn" className="block font-medium text-slate-700 mb-1">First Name *</label>
                <input id="stu-fn" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-ln" className="block font-medium text-slate-700 mb-1">Surname *</label>
                <input id="stu-ln" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-gender" className="block font-medium text-slate-700 mb-1">Gender *</label>
                <select id="stu-gender" value={gender} onChange={(e) => setGender(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label htmlFor="stu-dob" className="block font-medium text-slate-700 mb-1">Date of Birth *</label>
                <input id="stu-dob" type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-nid" className="block font-medium text-slate-700 mb-1">National ID *</label>
                <input id="stu-nid" required placeholder="63-2948101-A-42" value={nationalId} onChange={(e) => setNationalId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-pass" className="block font-medium text-slate-700 mb-1">Passport Number</label>
                <input id="stu-pass" value={passportNo} onChange={(e) => setPassportNo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-phone" className="block font-medium text-slate-700 mb-1">Phone Number *</label>
                <input id="stu-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-status" className="block font-medium text-slate-700 mb-1">Initial Status *</label>
                <select id="stu-status" value={status} onChange={(e) => setStatus(e.target.value as StudentStatus)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="stu-addr" className="block font-medium text-slate-700 mb-1">Residential Address *</label>
                <input id="stu-addr" required value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-gname" className="block font-medium text-slate-700 mb-1">Guardian / Next of Kin *</label>
                <input id="stu-gname" required value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-gphone" className="block font-medium text-slate-700 mb-1">Guardian Phone *</label>
                <input id="stu-gphone" required value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="stu-prog" className="block font-medium text-slate-700 mb-1">Programme *</label>
                <select
                  id="stu-prog"
                  value={programmeId}
                  onChange={(e) => {
                    const nextProg = e.target.value;
                    setProgrammeId(nextProg);
                    const match = intakes.find((i) => String(i.programme_id) === nextProg);
                    if (match) setIntakeId(String(match.id));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  {programmes.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-intake" className="block font-medium text-slate-700 mb-1">Intake Cohort *</label>
                <select id="stu-intake" value={intakeId} onChange={(e) => setIntakeId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {(filteredIntakes.length > 0 ? filteredIntakes : intakes).map((i) => (
                    <option key={i.id} value={i.id}>{i.code} — {i.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="stu-hist" className="block font-medium text-slate-700 mb-1">Academic History</label>
                <input id="stu-hist" value={academicHistory} onChange={(e) => setAcademicHistory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold hover:bg-[#166534] disabled:opacity-60">
                  <Plus className="w-4 h-4" />
                  <span>{submitting ? 'Creating Record...' : 'Complete Registration'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Profile & Printable ID / Form Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedStudent.first_name} {selectedStudent.last_name}
                </h3>
                <p className="text-xs font-mono text-slate-500">
                  {selectedStudent.student_number} · {selectedStudent.email}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrintMode(printMode === 'idcard' ? null : 'idcard')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Student ID Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  aria-label="Close student profile"
                  onClick={() => setSelectedStudent(null)}
                  className="text-slate-400 hover:text-slate-700 ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {printMode === 'idcard' ? (
              <div className="max-w-sm mx-auto rounded-xl border-2 border-[#0B192C] overflow-hidden shadow-md">
                <div className="bg-[#0B192C] text-white px-4 py-3 flex items-center gap-3">
                  <img
                    src="/src/assets/images/mzc_crest_emblem_1796666671210.jpg"
                    alt="MZC Crest"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-md object-cover border border-[#D4AF37]"
                  />
                  <div>
                    <p className="text-xs font-bold text-[#D4AF37]">MORGAN ZINTEC COLLEGE</p>
                    <p className="text-[10px] text-slate-200">OFFICIAL STUDENT IDENTITY CARD</p>
                  </div>
                </div>
                <div className="p-4 bg-white space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Name:</span>
                    <span className="font-bold text-slate-900">{selectedStudent.first_name} {selectedStudent.last_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Student No:</span>
                    <span className="font-mono font-bold text-[#0B192C]">{selectedStudent.student_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Programme:</span>
                    <span className="font-semibold text-slate-800">{selectedStudent.programme_code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">National ID:</span>
                    <span className="font-mono text-slate-800">{selectedStudent.national_id}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-100">
                    <span className="text-slate-500">Status:</span>
                    <span className="font-bold text-emerald-700">{selectedStudent.status}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Programme & Intake</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedStudent.programme_name}</p>
                  <p className="text-slate-600">{selectedStudent.intake_name}</p>
                </div>
                <div>
                  <p className="text-slate-500">National ID & DOB</p>
                  <p className="font-mono font-semibold text-slate-900 mt-0.5">{selectedStudent.national_id}</p>
                  <p className="text-slate-600">DOB: {selectedStudent.dob} · {selectedStudent.gender}</p>
                </div>
                <div>
                  <p className="text-slate-500">Contact & Address</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedStudent.phone}</p>
                  <p className="text-slate-600">{selectedStudent.address}</p>
                </div>
                <div>
                  <p className="text-slate-500">Guardian / Emergency</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedStudent.guardian_name}</p>
                  <p className="text-slate-600">{selectedStudent.guardian_phone}</p>
                </div>
                <div>
                  <p className="text-slate-500">Academic History</p>
                  <p className="font-medium text-slate-800 mt-0.5">{selectedStudent.academic_history}</p>
                </div>
                <div>
                  <p className="text-slate-500">Fee Balance</p>
                  <p className="font-mono font-bold text-slate-900 mt-0.5">${Number(selectedStudent.balance ?? 0).toFixed(2)} USD</p>
                </div>
                {canWrite && (
                  <div className="sm:col-span-2 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
                    <span className="font-medium text-slate-700">Update Student Status:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(selectedStudent.id, st)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                            selectedStudent.status === st
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
