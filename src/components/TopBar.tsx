import { Bell, Clock, KeyRound, Menu, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { erpApi } from '../services/api';
import type { AuthUser } from '../types/erp';
import type { NavSection } from './Sidebar';

interface TopBarProps {
  user: AuthUser;
  notices: Array<{ id: number; title: string; category: string; publishedAt: string }>;
  onOpenMobileMenu: () => void;
  onNavigate: (view: NavSection) => void;
}

export function TopBar({ user, notices, onOpenMobileMenu, onNavigate }: TopBarProps) {
  const [now, setNow] = useState(() => new Date());
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ type: string; id: number; title: string; subtitle: string; targetView: string }>
  >([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await erpApi.globalSearch(trimmed);
        setSearchResults(res.results);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(handle);
  }, [searchTerm]);

  const harareTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Harare',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const harareDate = new Intl.DateTimeFormat('en-ZW', {
    timeZone: 'Africa/Harare',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwMessage(null);
    try {
      const res = await erpApi.changePassword(currentPw, newPw);
      setPwMessage(res.message);
      setCurrentPw('');
      setNewPw('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to update password.');
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Institution Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0B192C] truncate">
                Morgan Zintec College
              </h1>
              <p className="text-xs text-slate-500 truncate">
                MZC ONE · College Management System
              </p>
            </div>
          </div>

          {/* Center: Global Search */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Global ERP search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              placeholder="Search student, staff, ID, invoice, or module..."
              className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchTerm('');
                  setSearchResults([]);
                  setSearchOpen(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {searchOpen && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg max-h-80 overflow-y-auto z-50">
                {searchResults.map((r) => (
                  <button
                    key={`${r.type}-${r.id}`}
                    type="button"
                    onClick={() => {
                      onNavigate(r.targetView as NavSection);
                      setSearchOpen(false);
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{r.title}</p>
                      <p className="text-xs text-slate-500 truncate">{r.subtitle}</p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 shrink-0">{r.type}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Live Harare Clock, Notifications, Profile */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="hidden xl:flex items-center gap-2 text-right pr-2 border-r border-slate-200">
              <Clock className="w-4 h-4 text-[#C99E2C]" />
              <div>
                <p className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                  {harareTime} CAT
                </p>
                <p className="text-[11px] text-slate-500">{harareDate}</p>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={`Notifications (${notices.length} unread)`}
                className="relative p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {notices.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {notices.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 p-3 space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-900">Institutional Notices</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('communication');
                      }}
                      className="text-xs text-emerald-700 font-medium hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  {notices.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3 text-center">No recent notices.</p>
                  ) : (
                    notices.slice(0, 4).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('communication');
                        }}
                        className="w-full text-left p-2 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <p className="text-xs font-semibold text-slate-900 line-clamp-1">{n.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {n.category} · {n.publishedAt.slice(0, 10)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              aria-label="Account and password settings"
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <div className="w-7 h-7 rounded-md bg-[#0B192C] text-[#D4AF37] text-xs font-bold flex items-center justify-center">
                {user.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-900 leading-tight">{user.fullName}</p>
                <p className="text-[11px] text-slate-500 leading-tight">{user.role}</p>
              </div>
            </button>
          </div>
        </div>
      </header>

      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-700" />
                <h2 className="text-base font-bold text-slate-900">Account Security</h2>
              </div>
              <button
                type="button"
                aria-label="Close account modal"
                onClick={() => setPasswordModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Signed in as <span className="font-semibold text-slate-900">{user.email}</span> ({user.role})
            </p>
            {pwMessage && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {pwMessage}
              </div>
            )}
            {pwError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {pwError}
              </div>
            )}
            <form onSubmit={handlePasswordSave} className="space-y-3">
              <div>
                <label htmlFor="cur-pw" className="block text-xs font-medium text-slate-700 mb-1">
                  Current Password
                </label>
                <input
                  id="cur-pw"
                  type="password"
                  required
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label htmlFor="new-pw" className="block text-xs font-medium text-slate-700 mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#15803D] text-white hover:bg-[#166534]"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
