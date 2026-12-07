import { Check, Plus, UserCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

interface StaffModuleProps {
  user: AuthUser;
  openCreateInitially?: boolean;
  onDataChanged: () => void;
}

export function StaffModule({ user, openCreateInitially, onDataChanged }: StaffModuleProps) {
  const [staff, setStaff] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddStaff, setShowAddStaff] = useState(Boolean(openCreateInitially));
  const [showAddLeave, setShowAddLeave] = useState(false);

  // Add staff form
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [designation, setDesignation] = useState('Lecturer');
  const [category, setCategory] = useState('Lecturer');
  const [departmentId, setDepartmentId] = useState('');
  const [qualification, setQualification] = useState('MEd Education');
  const [phone, setPhone] = useState('+263 77 ');

  // Leave form
  const [leaveStaffId, setLeaveStaffId] = useState('');
  const [leaveType, setLeaveType] = useState('Annual Leave');
  const [startDate, setStartDate] = useState('2026-12-15');
  const [endDate, setEndDate] = useState('2026-12-18');
  const [reason, setReason] = useState('');

  const canWrite = hasPermission(user.role, 'staff:write');
  const canApproveLeave = hasPermission(user.role, 'staff:approve_leave');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [stRes, acRes] = await Promise.all([erpApi.getStaff(), erpApi.getAcademics()]);
      setStaff(stRes.staff);
      setLeaves(stRes.leaves);
      setDepartments(acRes.departments);
      if (!departmentId && acRes.departments.length > 0) {
        setDepartmentId(String(acRes.departments[0].id));
      }
      if (!leaveStaffId && stRes.staff.length > 0) {
        setLeaveStaffId(String(stRes.staff[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await erpApi.createStaff({
        firstName,
        lastName,
        nationalId,
        designation,
        category,
        departmentId: Number(departmentId),
        qualification,
        phone,
      });
      setShowAddStaff(false);
      setFirstName('');
      setLastName('');
      setNationalId('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register staff.');
    }
  }

  async function handleCreateLeave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await erpApi.createLeaveRequest({
        staffId: Number(leaveStaffId),
        leaveType,
        startDate,
        endDate,
        reason,
      });
      setShowAddLeave(false);
      setReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave request.');
    }
  }

  async function handleLeaveDecision(id: number, status: 'Approved' | 'Rejected') {
    try {
      await erpApi.reviewLeaveRequest(id, status);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review leave request.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Staff & Human Resources</h2>
          <p className="text-sm text-slate-600">
            Academic lecturers, administrators, teaching workload, and leave management
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddLeave(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Plus className="w-4 h-4" />
            <span>Apply Leave</span>
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowAddStaff(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534]"
            >
              <UserCheck className="w-4 h-4" />
              <span>Add Staff</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Staff Directory */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Employee Directory</h3>
          <span className="text-xs text-slate-500 tabular-nums">{staff.length} staff</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Staff No.</th>
                <th className="py-3 px-4">Name & Email</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Designation & Category</th>
                <th className="py-3 px-4">Qualification</th>
                <th className="py-3 px-4 text-right">Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">Loading staff...</td>
                </tr>
              ) : (
                staff.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0B192C]">{st.staff_number}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{st.first_name} {st.last_name}</p>
                      <p className="text-[11px] text-slate-500">{st.email}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{st.department_name ?? 'Administration'}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{st.designation}</p>
                      <p className="text-[11px] text-slate-500">{st.category} · {st.contract_type}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{st.qualification}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {st.module_count}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Leave Applications */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Leave Applications & Approvals</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Leave Type</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {leaves.map((lv) => (
                <tr key={lv.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{lv.staff_name}</p>
                    <p className="text-[11px] text-slate-500">{lv.designation}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-800">{lv.leave_type}</td>
                  <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                    {lv.start_date} to {lv.end_date}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{lv.reason}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold ${
                        lv.status === 'Approved'
                          ? 'text-emerald-700'
                          : lv.status === 'Rejected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {lv.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {lv.status === 'Pending' && canApproveLeave ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, 'Approved')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white font-medium hover:bg-emerald-800"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, 'Rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 font-medium"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">{lv.reviewed_by ?? '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {showAddStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Register Staff Member</h3>
              <button type="button" onClick={() => setShowAddStaff(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateStaff} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">First Name *</label>
                <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Surname *</label>
                <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">National ID *</label>
                <input required value={nationalId} onChange={(e) => setNationalId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Category *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  <option value="Lecturer">Lecturer</option>
                  <option value="Administration">Administration</option>
                  <option value="Finance">Finance</option>
                  <option value="Management">Management</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Department</label>
                <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Designation *</label>
                <input required value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Qualification</label>
                <input value={qualification} onChange={(e) => setQualification(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddStaff(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Save Staff</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      {showAddLeave && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Submit Leave Application</h3>
              <button type="button" onClick={() => setShowAddLeave(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateLeave} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Staff Member</label>
                <select value={leaveStaffId} onChange={(e) => setLeaveStaffId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>{st.first_name} {st.last_name} ({st.staff_number})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Leave Type</label>
                <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Academic Conference">Academic Conference</option>
                  <option value="Compassionate Leave">Compassionate Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Start Date</label>
                  <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">End Date</label>
                  <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Reason *</label>
                <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddLeave(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Submit Leave</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
