import { BedDouble, BookOpen, CheckCircle2, DollarSign, GraduationCap, Lock, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { erpApi } from '../services/api';

export function StudentPortalView() {
  const [data, setData] = useState<any | null>(null);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [residenceId, setResidenceId] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getStudentPortal();
      setData(res);
      setPhone(res.student.phone ?? '');
      setAddress(res.student.address ?? '');
      if (res.residences?.length) setResidenceId(String(res.residences[0].id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Student Portal.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleContactUpdate(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await erpApi.updateStudentContact(phone, address);
      setMessage('Contact details updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update contact details.');
    }
  }

  async function handleApplyAccommodation(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await erpApi.submitAccommodationApp({ residenceId: Number(residenceId), notes });
      setMessage('Accommodation application submitted to Residence Office.');
      setNotes('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit accommodation request.');
    }
  }

  if (error) return <div role="alert" className="p-4 rounded-lg bg-red-50 text-xs text-red-800">{error}</div>;
  if (!data) return <div className="p-8 text-center text-sm text-slate-500">Loading your Student Portal...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-[#0B192C] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#D4AF37] font-semibold">MORGAN ZINTEC COLLEGE · STUDENT PORTAL</p>
          <h2 className="text-xl font-bold mt-1">{data.student.first_name} {data.student.last_name}</h2>
          <p className="text-xs text-slate-300 mt-0.5 font-mono">
            {data.student.student_number} · {data.student.programme_name} · {data.student.intake_name}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-slate-300">Fee Clearance ({data.clearance.paidPercentage}% paid)</p>
          <p className="text-lg font-bold font-mono text-[#D4AF37] tabular-nums">
            {data.clearance.cleared ? 'CLEARED FOR RESULTS' : `BALANCE $${data.clearance.outstandingBalance.toFixed(2)} USD`}
          </p>
        </div>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Registered Modules */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#C99E2C]" />
            <span>Registered Modules</span>
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {data.modules.map((m: any) => (
              <div key={m.module_id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#0B192C]">{m.code} — {m.name}</p>
                  <p className="text-[11px] text-slate-500">Lecturer: {m.lecturer_name ?? 'TBA'}</p>
                </div>
                <span className="font-mono text-slate-700 whitespace-nowrap shrink-0">{m.credits} cr</span>
              </div>
            ))}
          </div>
        </section>

        {/* Approved Examination Results */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-emerald-700" />
            <span>Official Approved Results</span>
          </h3>
          {!data.clearance.cleared ? (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Results access is restricted until financial clearance reaches 75%. Current paid ratio:{' '}
                <strong>{data.clearance.paidPercentage}%</strong> (Outstanding: ${data.clearance.outstandingBalance.toFixed(2)} USD).
              </p>
            </div>
          ) : data.approvedMarks.length === 0 ? (
            <p className="text-xs text-slate-500">No committee-approved results released for the current term yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.approvedMarks.map((mk: any) => (
                <div key={mk.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-[#0B192C]">{mk.module_code}</p>
                    <p className="text-[11px] text-slate-500">{mk.module_name}</p>
                  </div>
                  <div className="text-right font-mono whitespace-nowrap shrink-0">
                    <p className="font-bold text-slate-900 tabular-nums">{mk.total_mark}%</p>
                    <p className="text-[11px] text-emerald-700 font-semibold">Grade {mk.grade}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Fee Statement */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-700" />
            <span>Fee Statement & Payments</span>
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {data.invoices.map((inv: any) => (
              <div key={inv.id} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-slate-900">{inv.invoice_number}</p>
                  <p className="text-[11px] text-slate-500">{inv.description}</p>
                </div>
                <div className="text-right font-mono tabular-nums whitespace-nowrap shrink-0">
                  <p className="font-bold">${inv.paid_amount.toFixed(2)} / ${inv.amount.toFixed(2)}</p>
                  <p className="text-[11px] text-slate-500">{inv.status}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact Update & Accommodation */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs text-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-[#C99E2C]" />
            <span>Contact Details & Accommodation</span>
          </h3>

          <form onSubmit={handleContactUpdate} className="space-y-2.5 pb-4 border-b border-slate-200">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Residential Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] text-white font-semibold">
              <Save className="w-3.5 h-3.5" />
              <span>Update Contact Info</span>
            </button>
          </form>

          {data.bed ? (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-900">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Allocated Bed: <strong>{data.bed.residence_name}</strong> · Room {data.bed.room_number} ({data.bed.bed_label})</span>
            </div>
          ) : (
            <form onSubmit={handleApplyAccommodation} className="space-y-2">
              <p className="font-semibold text-slate-800">Apply for On-Campus Residence</p>
              <select value={residenceId} onChange={(e) => setResidenceId(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300">
                {data.residences.map((r: any) => <option key={r.id} value={r.id}>{r.name} ({r.gender_policy})</option>)}
              </select>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional preferences..." className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white font-semibold">
                Submit Accommodation Application
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

export function StaffPortalView() {
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    erpApi
      .getStaffPortal()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load Staff Portal.'));
  }, []);

  if (error) return <div role="alert" className="p-4 rounded-lg bg-red-50 text-xs text-red-800">{error}</div>;
  if (!data) return <div className="p-8 text-center text-sm text-slate-500">Loading your Staff Portal...</div>;

  return (
    <div className="space-y-5">
      <div className="bg-[#0B192C] text-white rounded-xl p-6">
        <p className="text-xs text-[#D4AF37] font-semibold">MORGAN ZINTEC COLLEGE · STAFF PORTAL</p>
        <h2 className="text-xl font-bold mt-1">{data.staff.first_name} {data.staff.last_name}</h2>
        <p className="text-xs text-slate-300 mt-0.5">
          {data.staff.staff_number} · {data.staff.designation} · {data.staff.department_name ?? 'Administration'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">My Assigned Modules</h3>
          {data.assignedModules.length === 0 ? (
            <p className="text-xs text-slate-500">No teaching modules assigned to your staff profile.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.assignedModules.map((m: any) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono font-bold text-[#0B192C]">{m.code} — {m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.programme_name}</p>
                  </div>
                  <span className="font-mono font-semibold text-slate-800">{m.enrolled_count} students</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">My Leave History</h3>
          {data.leaves.length === 0 ? (
            <p className="text-xs text-slate-500">No leave applications recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.leaves.map((lv: any) => (
                <div key={lv.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{lv.leave_type}</p>
                    <p className="text-[11px] font-mono text-slate-500">{lv.start_date} to {lv.end_date}</p>
                  </div>
                  <span className="font-semibold text-emerald-700">{lv.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
