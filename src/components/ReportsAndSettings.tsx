import { Download, Printer, Save, Shield } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { DEFAULT_GRADE_BANDS } from '../lib/erpRules';
import { erpApi } from '../services/api';

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ==================== REPORTS MODULE ====================
export function ReportsModule() {
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'students' | 'academic' | 'finance' | 'admin'>('students');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    erpApi
      .getReports()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load reports.'));
  }, []);

  if (error) return <div role="alert" className="p-4 rounded-lg bg-red-50 text-xs text-red-800">{error}</div>;
  if (!data) return <div className="p-8 text-center text-sm text-slate-500">Generating live institutional reports...</div>;

  function handleExportCsv() {
    if (!data) return;
    if (tab === 'students') downloadCsv('mzc_student_enrolment_report.csv', data.studentsByProgramme);
    if (tab === 'academic') downloadCsv('mzc_academic_performance_report.csv', data.modulePerformance);
    if (tab === 'finance') downloadCsv('mzc_finance_programme_report.csv', data.financeByProgramme);
    if (tab === 'admin') downloadCsv('mzc_staff_summary_report.csv', data.administrativeStats.staffByCategory);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reporting & Analytics Centre</h2>
          <p className="text-sm text-slate-600">Live student, academic, financial, and administrative institutional reports</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold">
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold">
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 bg-slate-200/70 rounded-lg gap-1 no-print">
        {(
          [
            ['students', 'Student Reports'],
            ['academic', 'Academic Reports'],
            ['finance', 'Financial Reports'],
            ['admin', 'Administrative'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${tab === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Programme</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Female</th>
                <th className="py-3 px-4 text-right">Male</th>
                <th className="py-3 px-4 text-right">Active</th>
                <th className="py-3 px-4 text-right">Completed</th>
                <th className="py-3 px-4 text-right">Withdrawn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.studentsByProgramme.map((r: any) => (
                <tr key={r.code}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{r.code} — {r.name}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{r.total}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.female}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.male}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">{r.active}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{r.completed}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">{r.withdrawn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'academic' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4 text-right">Graded Students</th>
                <th className="py-3 px-4 text-right">Average %</th>
                <th className="py-3 px-4 text-right">Passes</th>
                <th className="py-3 px-4 text-right">Approved Official</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.modulePerformance.map((m: any) => (
                <tr key={m.code}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{m.code} — {m.name}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{m.graded_count}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{m.avg_score ?? 0}%</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">{m.pass_count ?? 0}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{m.approved_count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'finance' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Programme</th>
                <th className="py-3 px-4 text-right">Billed (USD)</th>
                <th className="py-3 px-4 text-right">Collected (USD)</th>
                <th className="py-3 px-4 text-right">Outstanding (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.financeByProgramme.map((f: any) => (
                <tr key={f.code}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{f.code} — {f.name}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${Number(f.billed).toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums">${Number(f.collected).toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-orange-700 tabular-nums">${Number(f.outstanding).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">Staff Breakdown by Category</h3>
            {data.administrativeStats.staffByCategory.map((s: any) => (
              <div key={s.category} className="flex justify-between py-1.5 border-b border-slate-100 last:border-0">
                <span className="font-medium text-slate-700">{s.category}</span>
                <span className="font-mono font-bold tabular-nums">{s.count}</span>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">Residence & Library Summary</h3>
            {data.administrativeStats.residenceOccupancy.map((r: any) => (
              <div key={r.name} className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-medium text-slate-700">{r.name}</span>
                <span className="font-mono font-bold tabular-nums">{r.occupied_beds} / {r.total_beds} beds</span>
              </div>
            ))}
            <div className="flex justify-between pt-2">
              <span className="font-medium text-slate-700">Library Collection</span>
              <span className="font-mono font-bold tabular-nums">
                {data.administrativeStats.libraryTotals.titles} titles · {data.administrativeStats.libraryTotals.available_copies}/{data.administrativeStats.libraryTotals.total_copies} avail.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== SYSTEM SETTINGS & AUDIT MODULE ====================
export function SettingsModule() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    setError(null);
    try {
      const res = await erpApi.getSettings();
      setSettings(res.settings);
      setUsers(res.users);
      setAuditLogs(res.auditLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setInfo(null);
    try {
      await erpApi.updateSettings(settings);
      setInfo('Institutional settings saved and recorded in audit trail.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  }

  async function handleBackup() {
    setInfo(null);
    try {
      const res = await erpApi.triggerBackup();
      setInfo(`Backup snapshot verified (${res.counts.students} students, ${res.counts.payments} receipts) at ${res.exportedAt.slice(0, 19)}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup snapshot failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">System Settings, RBAC & Audit Trail</h2>
          <p className="text-sm text-slate-600">Institutional parameters, financial clearance thresholds, grading scale, and security logs</p>
        </div>
        <button type="button" onClick={handleBackup} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold">
          <Shield className="w-4 h-4 text-[#D4AF37]" />
          <span>Run Backup Snapshot</span>
        </button>
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}
      {info && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{info}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs text-xs">
          <h3 className="text-sm font-bold text-slate-900">Institutional & Clearance Configuration</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Institution Name</label>
              <input value={settings.institution_name ?? ''} onChange={(e) => setSettings({ ...settings, institution_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Student Number Prefix</label>
              <input value={settings.student_number_prefix ?? 'MZC'} onChange={(e) => setSettings({ ...settings, student_number_prefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Minimum Fee Clearance (%)</label>
              <input type="number" min={0} max={100} value={settings.financial_clearance_pct ?? '75'} onChange={(e) => setSettings({ ...settings, financial_clearance_pct: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Primary Time Zone</label>
              <input value={settings.timezone ?? 'Africa/Harare'} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
          </div>
          <div className="pt-2 flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">
              <Save className="w-3.5 h-3.5" />
              <span>Save Configuration</span>
            </button>
          </div>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs text-xs">
          <h3 className="text-sm font-bold text-slate-900">Configured Grading Scale (Zimbabwe Teachers College)</h3>
          <div className="divide-y divide-slate-100">
            {DEFAULT_GRADE_BANDS.map((b) => (
              <div key={b.grade} className="py-2 flex items-center justify-between">
                <span className="font-mono font-bold text-[#0B192C]">Grade {b.grade} · {b.label}</span>
                <span className="font-mono text-slate-700 tabular-nums">{b.minScore}% – {b.maxScore}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Users & Audit Log */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Institutional User Accounts & Roles</div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-2.5 px-4">Full Name</th>
              <th className="py-2.5 px-4">Email</th>
              <th className="py-2.5 px-4">Assigned Role</th>
              <th className="py-2.5 px-4">Last Login</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 px-4 font-semibold text-slate-900">{u.full_name}</td>
                <td className="py-2.5 px-4 font-mono text-slate-700">{u.email}</td>
                <td className="py-2.5 px-4 text-emerald-800 font-medium">{u.role}</td>
                <td className="py-2.5 px-4 font-mono text-slate-500">{u.last_login ? u.last_login.slice(0, 19).replace('T', ' ') : 'Never'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Security & Activity Audit Trail</div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-2.5 px-4">Timestamp</th>
              <th className="py-2.5 px-4">User & Role</th>
              <th className="py-2.5 px-4">Action</th>
              <th className="py-2.5 px-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {auditLogs.map((a) => (
              <tr key={a.id}>
                <td className="py-2 px-4 font-mono text-[11px] text-slate-500">{a.created_at.slice(0, 19).replace('T', ' ')}</td>
                <td className="py-2 px-4">{a.user_email} · {a.user_role}</td>
                <td className="py-2 px-4 font-mono font-semibold text-[#0B192C]">{a.action}</td>
                <td className="py-2 px-4 text-slate-700">{a.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
