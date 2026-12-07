import { CheckCircle2, ClipboardCheck, FileText, Plus, Printer, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

interface ExaminationsModuleProps {
  user: AuthUser;
  onDataChanged: () => void;
}

export function ExaminationsModule({ user, onDataChanged }: ExaminationsModuleProps) {
  const [exams, setExams] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [auditTrail, setAuditTrail] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [tab, setTab] = useState<'marks' | 'timetable' | 'audit' | 'transcript'>('marks');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Capture Marks Form
  const [showEnterMarks, setShowEnterMarks] = useState(false);
  const [markStudentId, setMarkStudentId] = useState('');
  const [markModuleId, setMarkModuleId] = useState('');
  const [courseworkMark, setCourseworkMark] = useState('72');
  const [examMark, setExamMark] = useState('68');
  const [markNotes, setMarkNotes] = useState('');

  // Schedule Exam Form
  const [showSchedule, setShowSchedule] = useState(false);
  const [exTitle, setExTitle] = useState('');
  const [exModuleId, setExModuleId] = useState('');
  const [exDate, setExDate] = useState('2026-12-18');
  const [exTime, setExTime] = useState('09:00');
  const [exVenue, setExVenue] = useState('Main Assembly Hall');
  const [exInvig, setExInvig] = useState('');

  // Transcript Viewer
  const [transcriptStudentId, setTranscriptStudentId] = useState('');
  const [transcriptData, setTranscriptData] = useState<any | null>(null);

  const canEnter = hasPermission(user.role, 'exams:enter_marks');
  const canModerate = hasPermission(user.role, 'exams:moderate_marks');
  const canApprove = hasPermission(user.role, 'exams:approve_results');

  async function loadData() {
    setError(null);
    try {
      const exRes = await erpApi.getExamsOverview();
      setExams(exRes.exams);
      setMarks(exRes.marks);
      setAuditTrail(exRes.auditTrail);

      if (user.role !== 'Student') {
        const [stuRes, acadRes] = await Promise.all([erpApi.getStudents(), erpApi.getAcademics()]);
        setStudents(stuRes.students);
        setModules(acadRes.modules);
        if (!markStudentId && stuRes.students.length) {
          setMarkStudentId(String(stuRes.students[0].id));
          setTranscriptStudentId(String(stuRes.students[0].id));
        }
        if (!markModuleId && acadRes.modules.length) {
          setMarkModuleId(String(acadRes.modules[0].id));
          setExModuleId(String(acadRes.modules[0].id));
        }
      } else if (user.studentId) {
        setTranscriptStudentId(String(user.studentId));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load examination records.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveMarks(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      const res = await erpApi.enterMarks({
        studentId: Number(markStudentId),
        moduleId: Number(markModuleId),
        courseworkMark: Number(courseworkMark),
        examMark: Number(examMark),
        moderationNotes: markNotes || 'Captured by lecturer',
      });
      setShowEnterMarks(false);
      setInfo(`Captured mark (${res.totalMark}% · Grade ${res.grade}) in DRAFT state awaiting Subject Coordinator moderation.`);
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save marks.');
    }
  }

  async function handleTransition(id: number, nextStatus: 'MODERATED' | 'APPROVED') {
    setError(null);
    setInfo(null);
    try {
      await erpApi.transitionMarkStatus(
        id,
        nextStatus,
        nextStatus === 'MODERATED' ? 'Checked and moderated by Subject Coordinator' : 'Approved by Examination Committee'
      );
      setInfo(`Mark #${id} transitioned to ${nextStatus}.`);
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow transition blocked.');
    }
  }

  async function handleScheduleExam(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await erpApi.scheduleExam({
        moduleId: Number(exModuleId),
        title: exTitle,
        examDate: exDate,
        startTime: exTime,
        venue: exVenue,
        invigilator: exInvig,
      });
      setShowSchedule(false);
      setExTitle('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule examination.');
    }
  }

  async function loadTranscript(targetId: string) {
    if (!targetId) return;
    setError(null);
    setTranscriptData(null);
    try {
      const res = await erpApi.getStudentTranscript(Number(targetId));
      setTranscriptData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate transcript.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Examinations & Results Workflow</h2>
          <p className="text-sm text-slate-600">
            Three-stage results pipeline: Lecturer Capture → Coordinator Moderation → Committee Approval
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEnter && (
            <button
              type="button"
              onClick={() => setShowEnterMarks(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Enter Marks</span>
            </button>
          )}
          {canApprove && (
            <button
              type="button"
              onClick={() => setShowSchedule(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Schedule Exam</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 no-print">
          {error}
        </div>
      )}
      {info && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 no-print">
          {info}
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex p-1 bg-slate-200/70 rounded-lg gap-1 no-print">
        <button type="button" onClick={() => setTab('marks')} className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${tab === 'marks' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
          Marks & Approval
        </button>
        <button type="button" onClick={() => setTab('timetable')} className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${tab === 'timetable' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
          Exam Timetable
        </button>
        <button type="button" onClick={() => setTab('transcript')} className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${tab === 'transcript' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
          Official Transcript
        </button>
        {user.role !== 'Student' && (
          <button type="button" onClick={() => setTab('audit')} className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${tab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
            Marks Audit Trail
          </button>
        )}
      </div>

      {tab === 'marks' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4 text-right">CW</th>
                  <th className="py-3 px-4 text-right">Exam</th>
                  <th className="py-3 px-4 text-right">Final %</th>
                  <th className="py-3 px-4">Grade</th>
                  <th className="py-3 px-4">Workflow Stage</th>
                  <th className="py-3 px-4 text-right">Governance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {marks.map((mk) => (
                  <tr key={mk.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{mk.student_name}</p>
                      <p className="text-[11px] font-mono text-slate-500">{mk.student_number}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-[#0B192C]">{mk.module_code}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{mk.module_name}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{mk.coursework_mark}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{mk.exam_mark}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{mk.total_mark}%</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">{mk.grade}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          mk.status === 'APPROVED'
                            ? 'text-emerald-700'
                            : mk.status === 'MODERATED'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {mk.status}
                      </span>
                      <p className="text-[11px] text-slate-400 truncate max-w-[160px]">
                        {mk.approved_by || mk.moderated_by || mk.entered_by}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {mk.status === 'DRAFT' && canModerate && (
                        <button
                          type="button"
                          onClick={() => handleTransition(mk.id, 'MODERATED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-700 text-white text-xs font-medium hover:bg-blue-800"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Moderate</span>
                        </button>
                      )}
                      {mk.status === 'MODERATED' && canApprove && (
                        <button
                          type="button"
                          onClick={() => handleTransition(mk.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {mk.status === 'APPROVED' && (
                        <span className="text-[11px] text-slate-400">Official · Locked</span>
                      )}
                      {((mk.status === 'DRAFT' && !canModerate) || (mk.status === 'MODERATED' && !canApprove)) && (
                        <span className="text-[11px] text-slate-400">Awaiting next role</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'timetable' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Examination Title</th>
                <th className="py-3 px-4">Venue</th>
                <th className="py-3 px-4">Invigilator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-900">{ex.exam_date} · {ex.start_time}</td>
                  <td className="py-3 px-4 font-mono font-bold text-[#0B192C]">{ex.module_code}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{ex.title}</td>
                  <td className="py-3 px-4 text-slate-700">{ex.venue}</td>
                  <td className="py-3 px-4 text-slate-700">{ex.invigilator}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'transcript' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3">
              {user.role !== 'Student' && (
                <select
                  value={transcriptStudentId}
                  onChange={(e) => setTranscriptStudentId(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => loadTranscript(transcriptStudentId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold"
              >
                <FileText className="w-4 h-4" />
                <span>Generate Official Transcript</span>
              </button>
            </div>
            {transcriptData && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800"
              >
                <Printer className="w-4 h-4" />
                <span>Print Transcript</span>
              </button>
            )}
          </div>

          {transcriptData && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-6 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-[#0B192C]">MORGAN ZINTEC COLLEGE — OFFICIAL ACADEMIC TRANSCRIPT</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Student: <strong>{transcriptData.student.first_name} {transcriptData.student.last_name}</strong> ({transcriptData.student.student_number}) · {transcriptData.student.programme_name}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-slate-800">
                    Financial Clearance: {transcriptData.clearance.cleared ? 'CLEARED' : 'HOLD'}
                  </p>
                  <p className="text-slate-500 font-mono">Paid: {transcriptData.clearance.paidPercentage}%</p>
                </div>
              </div>

              {transcriptData.approvedMarks.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No Committee-Approved examination results are available for this student yet.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2">Year / Term</th>
                      <th className="py-2">Module Code</th>
                      <th className="py-2">Module Title</th>
                      <th className="py-2 text-right">Credits</th>
                      <th className="py-2 text-right">Final %</th>
                      <th className="py-2 text-right">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transcriptData.approvedMarks.map((m: any) => (
                      <tr key={m.id}>
                        <td className="py-2.5 text-slate-600">{m.semester_name}</td>
                        <td className="py-2.5 font-mono font-bold text-[#0B192C]">{m.module_code}</td>
                        <td className="py-2.5 text-slate-900">{m.module_name}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{m.credits}</td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums">{m.total_mark}%</td>
                        <td className="py-2.5 text-right font-mono font-bold">{m.grade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor & Role</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Audit Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditTrail.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">{a.created_at.slice(0, 19).replace('T', ' ')}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{a.user_email} ({a.user_role})</td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0B192C]">{a.action}</td>
                  <td className="py-2.5 px-4 text-slate-700">{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Enter Marks Modal */}
      {showEnterMarks && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Capture Assessment Marks</h3>
              <button type="button" onClick={() => setShowEnterMarks(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMarks} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Student</label>
                <select value={markStudentId} onChange={(e) => setMarkStudentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {students.map((s) => <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Module</label>
                <select value={markModuleId} onChange={(e) => setMarkModuleId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Coursework (0–100)</label>
                  <input type="number" min={0} max={100} required value={courseworkMark} onChange={(e) => setCourseworkMark(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Exam Mark (0–100)</label>
                  <input type="number" min={0} max={100} required value={examMark} onChange={(e) => setExamMark(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Lecturer Notes</label>
                <input value={markNotes} onChange={(e) => setMarkNotes(e.target.value)} placeholder="Continuous assessment & exam verified" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEnterMarks(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Save Draft Marks</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Exam Modal */}
      {showSchedule && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Schedule Examination Paper</h3>
              <button type="button" onClick={() => setShowSchedule(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleScheduleExam} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Module</label>
                <select value={exModuleId} onChange={(e) => setExModuleId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Examination Title *</label>
                <input required value={exTitle} onChange={(e) => setExTitle(e.target.value)} placeholder="e.g. ECD102 Final Written Paper" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Date</label>
                  <input type="date" required value={exDate} onChange={(e) => setExDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Start Time</label>
                  <input type="time" required value={exTime} onChange={(e) => setExTime(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Venue *</label>
                <input required value={exVenue} onChange={(e) => setExVenue(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Invigilator</label>
                <input value={exInvig} onChange={(e) => setExInvig(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowSchedule(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Publish to Timetable</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
