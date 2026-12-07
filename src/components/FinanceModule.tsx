import { AlertCircle, DollarSign, Plus, Printer, RefreshCw, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { hasPermission } from '../lib/erpRules';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';

interface FinanceModuleProps {
  user: AuthUser;
  openCollectInitially?: boolean;
  onDataChanged: () => void;
}

export function FinanceModule({ user, openCollectInitially, onDataChanged }: FinanceModuleProps) {
  const [data, setData] = useState<any | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [tab, setTab] = useState<'debtors' | 'invoices' | 'payments' | 'structures' | 'sage'>('debtors');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [showCollect, setShowCollect] = useState(Boolean(openCollectInitially));
  const [showInvoice, setShowInvoice] = useState(false);

  // Payment Form
  const [payStudentId, setPayStudentId] = useState('');
  const [payAmount, setPayAmount] = useState('150');
  const [payMethod, setPayMethod] = useState('ZB Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [lastReceipt, setLastReceipt] = useState<any | null>(null);

  // Invoice Form
  const [invStudentId, setInvStudentId] = useState('');
  const [invDesc, setInvDesc] = useState('Supplementary Examination / Accommodation Charge');
  const [invAmount, setInvAmount] = useState('85');

  const canWrite = hasPermission(user.role, 'finance:write');
  const canSage = hasPermission(user.role, 'finance:sage_sync');

  async function loadData() {
    setError(null);
    try {
      const [finRes, stuRes] = await Promise.all([erpApi.getFinanceOverview(), erpApi.getStudents()]);
      setData(finRes);
      setStudents(stuRes.students);
      if (!payStudentId && stuRes.students.length) {
        setPayStudentId(String(stuRes.students[0].id));
        setInvStudentId(String(stuRes.students[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load finance records.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCollectPayment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      const res = await erpApi.recordPayment({
        studentId: Number(payStudentId),
        amount: Number(payAmount),
        paymentMethod: payMethod,
        reference: payRef,
      });
      setShowCollect(false);
      setPayRef('');
      setLastReceipt({
        receiptNumber: res.receiptNumber,
        amount: Number(payAmount),
        method: payMethod,
        student: students.find((s) => String(s.id) === String(payStudentId)),
      });
      setInfo(`Payment receipt ${res.receiptNumber} recorded and allocated across student invoices.`);
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    }
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await erpApi.createInvoice({
        studentId: Number(invStudentId),
        description: invDesc,
        amount: Number(invAmount),
      });
      setShowInvoice(false);
      setInfo(`Invoice ${res.invoiceNumber} issued.`);
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create invoice.');
    }
  }

  async function handleTestSage() {
    setError(null);
    setInfo(null);
    try {
      const res = await erpApi.testSageConnection();
      if (res.connected) {
        setInfo('Sage Evolution endpoint connectivity verified.');
      } else {
        setError(res.error || 'Sage Evolution connectivity verification failed.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sage Evolution connectivity check failed.');
    }
  }

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading financial ledger...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Finance, Fees & Sage Evolution</h2>
          <p className="text-sm text-slate-600">
            USD tuition invoicing, receipt allocation, debtors management, and Sage Evolution reconciliation
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCollect(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold"
            >
              <DollarSign className="w-4 h-4" />
              <span>Collect Fees</span>
            </button>
          </div>
        )}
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

      {lastReceipt && (
        <div className="bg-white rounded-xl border border-emerald-200 p-5 flex items-center justify-between gap-4">
          <div className="text-xs space-y-1">
            <p className="font-bold text-emerald-800">Official Receipt Generated: {lastReceipt.receiptNumber}</p>
            <p className="text-slate-700">
              Student: {lastReceipt.student?.first_name} {lastReceipt.student?.last_name} ({lastReceipt.student?.student_number}) · Amount:{' '}
              <strong className="font-mono">${lastReceipt.amount.toFixed(2)} USD</strong> via {lastReceipt.method}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-lg gap-1 no-print">
        {(
          [
            ['debtors', 'Debtors & Balances'],
            ['invoices', 'Student Invoices'],
            ['payments', 'Receipts & Payments'],
            ['structures', 'Fee Structures'],
            ['sage', 'Sage Evolution Sync'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${
              tab === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'debtors' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Student No.</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Programme</th>
                <th className="py-3 px-4 text-right">Total Billed</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Outstanding (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.debtors.map((d: any) => (
                <tr key={d.student_id}>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0B192C]">{d.student_number}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{d.student_name}</td>
                  <td className="py-3 px-4 text-slate-700">{d.programme_code}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${Number(d.total_billed).toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">${Number(d.total_paid).toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-orange-700">
                    ${Number(d.balance).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Invoice No.</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.invoices.map((inv: any) => (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0B192C]">{inv.invoice_number}</td>
                  <td className="py-3 px-4">{inv.student_name} ({inv.student_number})</td>
                  <td className="py-3 px-4 text-slate-600">{inv.description}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${Number(inv.amount).toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${Number(inv.paid_amount).toFixed(2)}</td>
                  <td className="py-3 px-4 font-semibold">{inv.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Receipt No.</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Method & Reference</th>
                <th className="py-3 px-4 text-right">Amount (USD)</th>
                <th className="py-3 px-4">Sage Sync</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.payments.map((p: any) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0B192C]">{p.receipt_number}</td>
                  <td className="py-3 px-4">{p.student_name} ({p.student_number})</td>
                  <td className="py-3 px-4 text-slate-700">{p.payment_method} · {p.reference}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                    ${Number(p.amount).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{p.sage_sync_status}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{p.paid_at.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'structures' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Programme</th>
                <th className="py-3 px-4">Year</th>
                <th className="py-3 px-4 text-right">Tuition</th>
                <th className="py-3 px-4 text-right">Registration</th>
                <th className="py-3 px-4 text-right">Exam Fee</th>
                <th className="py-3 px-4 text-right">Semester Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.feeStructures.map((f: any) => (
                <tr key={f.id}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{f.programme_code} — {f.programme_name}</td>
                  <td className="py-3 px-4 font-mono">{f.year_label}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${f.tuition_fee.toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${f.registration_fee.toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">${f.exam_fee.toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                    ${(f.tuition_fee + f.registration_fee + f.exam_fee).toFixed(2)} USD
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sage' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-xs text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sage Evolution Accounting Integration</h3>
              <p className="text-slate-600 mt-1">{data.sageStatus.message}</p>
            </div>
            {canSage && (
              <button
                type="button"
                onClick={handleTestSage}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] text-white font-semibold shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Test Sage Connectivity</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">GL Tuition Mapping</p>
              <p className="font-mono font-semibold text-slate-900 mt-1">
                {data.sageStatus.settings?.sage_gl_tuition_account ?? '4010-TUITION-USD'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">GL Bank Account</p>
              <p className="font-mono font-semibold text-slate-900 mt-1">
                {data.sageStatus.settings?.sage_gl_bank_account ?? '1100-ZB-BANK-USD'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900">Honest Sync Policy</p>
                <p className="text-amber-800 mt-0.5">
                  Sync status remains PENDING until live Sage Evolution API connectivity succeeds.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collect Payment Modal */}
      {showCollect && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Collect Student Fees (USD)</h3>
              <button type="button" onClick={() => setShowCollect(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCollectPayment} className="space-y-3 text-xs">
              <div>
                <label htmlFor="pay-stu" className="block font-medium text-slate-700 mb-1">Student Account *</label>
                <select id="pay-stu" value={payStudentId} onChange={(e) => setPayStudentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.student_number} — {s.first_name} {s.last_name} (Bal: ${Number(s.balance ?? 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pay-amt" className="block font-medium text-slate-700 mb-1">Amount Paid (USD) *</label>
                <input id="pay-amt" type="number" step="0.01" min={1} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="pay-method" className="block font-medium text-slate-700 mb-1">Payment Method *</label>
                <select id="pay-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  <option value="ZB Bank Transfer">ZB Bank Transfer</option>
                  <option value="EcoCash USD">EcoCash USD</option>
                  <option value="Cash USD">Cash USD</option>
                  <option value="CBZ Direct Deposit">CBZ Direct Deposit</option>
                </select>
              </div>
              <div>
                <label htmlFor="pay-ref" className="block font-medium text-slate-700 mb-1">Bank / EcoCash Reference *</label>
                <input id="pay-ref" required placeholder="e.g. ZB-20261207-991" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCollect(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Post Payment & Issue Receipt</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Invoice Modal */}
      {showInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Issue Student Invoice</h3>
              <button type="button" onClick={() => setShowInvoice(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Student</label>
                <select value={invStudentId} onChange={(e) => setInvStudentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300">
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.student_number} — {s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Charge Description *</label>
                <input required value={invDesc} onChange={(e) => setInvDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Amount (USD) *</label>
                <input type="number" step="0.01" min={1} required value={invAmount} onChange={(e) => setInvAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowInvoice(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#15803D] text-white font-semibold">Create Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
