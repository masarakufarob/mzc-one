import { useState, type FormEvent } from 'react';
import { GraduationCap, Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { erpApi, setAuthToken } from '../services/api';
import type { AuthUser } from '../types/erp';

interface LoginScreenProps {
  onSignedIn: (user: AuthUser) => void;
}

const QUICK_ROLE_ACCOUNTS = [
  { label: 'Super Admin', email: 'admin@morganzintec.ac.zw', roleNote: 'Full ERP Control' },
  { label: 'Finance Officer', email: 'finance@morganzintec.ac.zw', roleNote: 'Fees & Sage Sync' },
  { label: 'Lecturer', email: 'lecturer@morganzintec.ac.zw', roleNote: 'Marks & Attendance' },
  { label: 'Coordinator', email: 'coordinator@morganzintec.ac.zw', roleNote: 'Moderation & ECD' },
  { label: 'Exam Officer', email: 'exams@morganzintec.ac.zw', roleNote: 'Committee Approval' },
  { label: 'Student Portal', email: 'mzc2026-0001@student.morganzintec.ac.zw', roleNote: 'Tanaka Mupeti' },
];

export function LoginScreen({ onSignedIn }: LoginScreenProps) {
  const [email, setEmail] = useState('admin@morganzintec.ac.zw');
  const [password, setPassword] = useState('MzcOne@2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await erpApi.login(email, password);
      setAuthToken(res.token);
      onSignedIn(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function quickSignIn(targetEmail: string) {
    setEmail(targetEmail);
    setPassword('MzcOne@2026');
    setError(null);
    setLoading(true);
    try {
      const res = await erpApi.login(targetEmail, 'MzcOne@2026');
      setAuthToken(res.token);
      onSignedIn(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B192C] grid lg:grid-cols-12">
      {/* Left Architectural Hero */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between p-12 overflow-hidden bg-[#081322]">
        {!bannerFailed ? (
          <img
            src="/src/assets/images/mzc_campus_banner_1796666672000.jpg"
            alt="Morgan Zintec College Campus in Harare, Zimbabwe"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/65 to-[#0B192C]/40" />

        <div className="relative z-10 flex items-center gap-4">
          {!crestFailed ? (
            <img
              src="/src/assets/images/mzc_crest_emblem_1796666671210.jpg"
              alt="Morgan Zintec College Crest"
              referrerPolicy="no-referrer"
              onError={() => setCrestFailed(true)}
              className="w-14 h-14 rounded-xl object-cover border border-[#D4AF37]/40 shadow-md"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#0F213E] border border-[#D4AF37]/50 flex items-center justify-center">
              <GraduationCap className="w-7 h-7 text-[#D4AF37]" />
            </div>
          )}
          <div>
            <p className="text-[#D4AF37] text-xs font-semibold tracking-wider uppercase">
              Morgan Zintec College · Harare, Zimbabwe
            </p>
            <h1 className="text-white text-2xl font-bold tracking-tight">MZC ONE</h1>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <h2 className="text-4xl font-bold text-white leading-tight [text-wrap:balance]">
            Integrated College Enterprise Resource Planning
          </h2>
          <p className="text-slate-200 text-base leading-relaxed">
            Unified academic administration, student & staff records, three-stage examination moderation,
            USD fee accounting, residence allocation, library circulation, and institutional intelligence.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/15 text-slate-200 text-sm">
            <div>
              <p className="text-[#D4AF37] font-semibold">Academics</p>
              <p className="text-xs text-slate-300 mt-0.5">ECD, Junior Ed & PGDE</p>
            </div>
            <div>
              <p className="text-[#D4AF37] font-semibold">Governance</p>
              <p className="text-xs text-slate-300 mt-0.5">15 Institutional Roles</p>
            </div>
            <div>
              <p className="text-[#D4AF37] font-semibold">Finance</p>
              <p className="text-xs text-slate-300 mt-0.5">USD & Sage Evolution Ready</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-[#F1F5F2]">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="w-11 h-11 rounded-xl bg-[#0B192C] flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B192C]">MZC ONE</h1>
              <p className="text-xs text-slate-500">Morgan Zintec College</p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900">Institutional Sign In</h2>
            <p className="text-sm text-slate-600 mt-1">
              Sign in with your <span className="font-mono text-xs">@morganzintec.ac.zw</span> or student portal account.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Institutional Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="surname@morganzintec.ac.zw"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              <span>{loading ? 'Verifying Credentials...' : 'Sign In to MZC ONE'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Role Evaluation Access (Password: MzcOne@2026)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ROLE_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={loading}
                  onClick={() => quickSignIn(acct.email)}
                  className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/50 transition-colors"
                >
                  <p className="text-xs font-semibold text-slate-900">{acct.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">{acct.roleNote}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
