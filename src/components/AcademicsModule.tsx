import { BookOpen, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

interface AcademicsModuleProps {
  user: AuthUser;
  onDataChanged: () => void;
}

export function AcademicsModule({ user, onDataChanged }: AcademicsModuleProps) {
  const [data, setData] = useState<any | null>(null);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [tab, setTab] = useState<'programmes' | 'intakes' | 'modules' | 'calendars'>('programmes');
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<'programme' | 'intake' | 'module' | null>(null);

  // Forms
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [deptId, setDeptId] = useState('1');
  const [progId, setProgId] = useState('1');
  const [yearId, setYearId] = useState('2');
  const [duration, setDuration] = useState('3');
  const [level, setLevel] = useState('Diploma');
  const [entryReq, setEntryReq] = useState('5 O-Levels including English and Mathematics');
  const [startDate, setStartDate] = useState('2027-01-11');
  const [capacity, setCapacity] = useState('80');
  const [credits, setCredits] = useState('15');
  const [semesterNumber, setSemesterNumber] = useState('1');
  const [lecturerId, setLecturerId] = useState('');

  const canWrite = hasPermission(user.role, 'academics:write');

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getAcademics();
      setData(res);
      if (res.departments?.length) setDeptId(String(res.departments[0].id));
      if (res.programmes?.length) setProgId(String(res.programmes[0].id));
      if (res.academicYears?.length) setYearId(String(res.academicYears[0].id));
      if (hasPermission(user.role, 'staff:read')) {
        const st = await erpApi.getStaff();
        setStaffList(st.staff);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load academic data.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveProgramme(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createProgramme({
        code,
        name,
        departmentId: Number(deptId),
        durationYears: Number(duration),
        level,
        entryRequirements: entryReq,
      });
      setModal(null);
      setCode('');
      setName('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create programme.');
    }
  }

  async function handleSaveIntake(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createIntake({
        code,
        name,
        programmeId: Number(progId),
        academicYearId: Number(yearId),
        startDate,
        capacity: Number(capacity),
      });
      setModal(null);
      setCode('');
      setName('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create intake.');
    }
  }

  async function handleSaveModule(e: FormEvent) {
    e.preventDefault();
    try {
      await erpApi.createModule({
        code,
        name,
        programmeId: Number(progId),
        departmentId: Number(deptId),
        semesterNumber: Number(semesterNumber),
        credits: Number(credits),
        lecturerId: lecturerId ? Number(lecturerId) : null,
      });
      setModal(null);
      setCode('');
      setName('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create module.');
    }
  }

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading academic catalog...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Academic Management</h2>
          <p className="text-sm text-slate-600">
            Departments, ECD & Junior Education programmes, intakes, modules, and academic calendars
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModal('programme')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Programme</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('intake')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Intake</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('module')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Module</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {/* Segmented Tabs */}
      <div className="inline-flex p-1 bg-slate-200/70 rounded-lg gap-1">
        {(['programmes', 'intakes', 'modules', 'calendars'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
              tab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'programmes' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Programme Title</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Duration & Level</th>
                <th className="py-3 px-4">Entry Requirements</th>
                <th className="py-3 px-4 text-right">Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.programmes.map((p: any) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#0B192C]">{p.code}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                  <td className="py-3 px-4 text-slate-700">{p.department_name}</td>
                  <td className="py-3 px-4 text-slate-700">{p.duration_years} yrs · {p.level}</td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{p.entry_requirements}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{p.student_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'intakes' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Intake Code</th>
                <th className="py-3 px-4">Cohort Name</th>
                <th className="py-3 px-4">Programme</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4 text-right">Enrolled / Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.intakes.map((i: any) => (
                <tr key={i.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#0B192C]">{i.code}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{i.name}</td>
                  <td className="py-3 px-4 text-slate-700">{i.programme_code} · {i.year_label}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{i.start_date}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                    {i.enrolled_count} / {i.capacity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'modules' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Programme & Dept</th>
                <th className="py-3 px-4">Semester & Credits</th>
                <th className="py-3 px-4">Assessment Split</th>
                <th className="py-3 px-4">Assigned Lecturer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.modules.map((m: any) => (
                <tr key={m.id}>
                  <td className="py-3 px-4">
                    <p className="font-mono font-bold text-[#0B192C]">{m.code}</p>
                    <p className="text-slate-800 font-medium">{m.name}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{m.programme_code} · {m.department_code}</td>
                  <td className="py-3 px-4 tabular-nums text-slate-700">Sem {m.semester_number} · {m.credits} credits</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{m.coursework_weight}% CW / {m.exam_weight}% Exam</td>
                  <td className="py-3 px-4 text-slate-800">{m.lecturer_name ?? 'Unassigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'calendars' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#C99E2C]" />
              <span>Academic Years & Semesters</span>
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {data.semesters.map((s: any) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{s.start_date} to {s.end_date}</p>
                  </div>
                  <span className={`font-semibold ${s.is_current ? 'text-emerald-700' : 'text-slate-400'}`}>
                    {s.is_current ? 'Current Term' : 'Archived'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Academic Departments</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {data.departments.map((d: any) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{d.code} — {d.name}</p>
                    <p className="text-[11px] text-slate-500">Head: {d.head_name}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Creation Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 capitalize">Create {modal}</h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={
                modal === 'programme' ? handleSaveProgramme : modal === 'intake' ? handleSaveIntake : handleSaveModule
              }
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-medium text-slate-700 mb-1">Code *</label>
                <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. ECD201" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>

              {modal === 'programme' && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Department</label>
                    <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                      {data.departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Duration (Years)</label>
                      <input type="number" min={1} max={5} value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Level</label>
                      <input value={level} onChange={(e) => setLevel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Entry Requirements</label>
                    <input value={entryReq} onChange={(e) => setEntryReq(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                </>
              )}

              {modal === 'intake' && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Programme</label>
                    <select value={progId} onChange={(e) => setProgId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                      {data.programmes.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Start Date</label>
                      <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Capacity</label>
                      <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                </>
              )}

              {modal === 'module' && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Programme</label>
                    <select value={progId} onChange={(e) => setProgId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                      {data.programmes.map((p: any) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Semester No.</label>
                      <input type="number" min={1} max={6} value={semesterNumber} onChange={(e) => setSemesterNumber(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Credits</label>
                      <input type="number" value={credits} onChange={(e) => setCredits(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Assign Lecturer</label>
                    <select value={lecturerId} onChange={(e) => setLecturerId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                      <option value="">Unassigned</option>
                      {staffList.map((s) => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
                    </select>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
