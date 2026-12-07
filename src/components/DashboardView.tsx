import {
  Award,
  BarChart3,
  BookOpen,
  Cake,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  DollarSign,
  GraduationCap,
  Layers,
  Megaphone,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AuthUser, DashboardStats } from '../types/erp';
import { hasPermission } from '../lib/erpRules';
import { AiAssistantPanel } from './AiAssistantPanel';
import type { NavSection } from './Sidebar';

interface DashboardViewProps {
  user: AuthUser;
  stats: DashboardStats | null;
  loading: boolean;
  yearFilter: string;
  onYearFilterChange: (year: string) => void;
  onQuickAction: (view: NavSection, actionHint?: string) => void;
}

export function DashboardView({
  user,
  stats,
  loading,
  yearFilter,
  onYearFilterChange,
  onQuickAction,
}: DashboardViewProps) {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  const canFinance = hasPermission(user.role, 'finance:read') && user.role !== 'Student';

  interface QuickActionItem {
    label: string;
    subtitle: string;
    icon: typeof DollarSign;
    colorClass: string;
    view: NavSection;
    hint?: string;
    visible: boolean;
  }

  const allQuickActions: QuickActionItem[] = [
    {
      label: 'Collect Fees',
      subtitle: 'Post receipt & allocate',
      icon: DollarSign,
      colorClass: 'bg-emerald-50 text-emerald-700',
      view: 'finance',
      hint: 'collect',
      visible: hasPermission(user.role, 'finance:write'),
    },
    {
      label: 'Add Student',
      subtitle: 'Enrol & issue ID',
      icon: UserPlus,
      colorClass: 'bg-blue-50 text-blue-700',
      view: 'students',
      hint: 'add',
      visible: hasPermission(user.role, 'students:write'),
    },
    {
      label: 'Add Staff',
      subtitle: 'Register employee',
      icon: Users,
      colorClass: 'bg-purple-50 text-purple-700',
      view: 'staff',
      hint: 'add',
      visible: hasPermission(user.role, 'staff:write'),
    },
    {
      label: 'Notice Board',
      subtitle: 'Publish announcement',
      icon: Megaphone,
      colorClass: 'bg-amber-50 text-amber-700',
      view: 'communication',
      visible: hasPermission(user.role, 'notices:read'),
    },
    {
      label: 'Exam Schedule',
      subtitle: 'Timetables & marks',
      icon: ClipboardCheck,
      colorClass: 'bg-orange-50 text-orange-700',
      view: 'exams',
      visible: hasPermission(user.role, 'exams:read'),
    },
    {
      label: 'Library',
      subtitle: 'Catalogue & loans',
      icon: BookOpen,
      colorClass: 'bg-sky-50 text-sky-700',
      view: 'library',
      visible: hasPermission(user.role, 'library:read'),
    },
    {
      label: 'Attendance',
      subtitle: 'Daily class register',
      icon: CalendarCheck,
      colorClass: 'bg-emerald-50 text-emerald-700',
      view: 'attendance',
      visible: hasPermission(user.role, 'attendance:read'),
    },
    {
      label: 'Reports',
      subtitle: 'Export & analytics',
      icon: BarChart3,
      colorClass: 'bg-slate-100 text-slate-800',
      view: 'reports',
      visible: hasPermission(user.role, 'reports:view'),
    },
  ];
  const quickActions = allQuickActions.filter((q) => q.visible);

  const maxProgCount = Math.max(1, ...stats.enrolmentByProgramme.map((p) => p.count));

  return (
    <div className="space-y-6">
      {/* Header & Academic Year Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            Executive College Overview
          </h2>
          <p className="text-sm text-slate-600">
            Live institutional metrics across academics, students, staff, and USD finance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="dash-year" className="text-xs font-medium text-slate-600">
            Academic Year:
          </label>
          <select
            id="dash-year"
            value={yearFilter}
            onChange={(e) => onYearFilterChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="">All Academic Years</option>
            <option value="2026">2026 (Current)</option>
            <option value="2025">2025</option>
          </select>
        </div>
      </div>

      {/* Main 12-Col Grid: 8 Cols Left Operations/Analytics + 4 Cols Right AI Assistant */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Primary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Total Students</p>
                <GraduationCap className="w-4 h-4 text-[#C99E2C]" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {stats.totalStudents}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {stats.activeStudents} active · {stats.currentEnrolment} enrolled
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Gender Ratio</p>
                <Users className="w-4 h-4 text-purple-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {stats.femaleStudents}F / {stats.maleStudents}M
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {stats.totalStudents > 0
                  ? `${Math.round((stats.femaleStudents / stats.totalStudents) * 100)}% female cohort`
                  : 'No records'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Active Staff</p>
                <Users className="w-4 h-4 text-blue-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {stats.totalStaff}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {stats.activeProgrammes} programmes · {stats.currentIntakes} intakes
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Attendance & Pass</p>
                <Award className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {stats.attendancePercentage}%
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Exam pass rate: {stats.examPassRate}%
              </p>
            </div>

            {canFinance && (
              <>
                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Total Fee Collections (USD)</p>
                    <TrendingUp className="w-4 h-4 text-emerald-700" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-800 mt-2 font-mono tabular-nums">
                    ${stats.totalFeeCollections.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Verified student payments allocated across invoices
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">Outstanding Fees Balance (USD)</p>
                    <Layers className="w-4 h-4 text-orange-600" />
                  </div>
                  <p className="text-2xl font-bold text-orange-700 mt-2 font-mono tabular-nums">
                    ${stats.outstandingFees.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Live receivable balance across active student accounts
                  </p>
                </div>
              </>
            )}
          </div>

          {/* 1. Quick Actions */}
          {quickActions.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
                <span className="text-xs text-slate-500">Direct module workflows</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {quickActions.map((qa) => {
                  const Icon = qa.icon;
                  return (
                    <button
                      key={qa.label}
                      type="button"
                      onClick={() => onQuickAction(qa.view, qa.hint)}
                      className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/30 transition-colors flex items-start gap-3"
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${qa.colorClass}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{qa.label}</p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{qa.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Live Charts: Programme Enrolment & Monthly Collections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Enrolment by Programme</h3>
                <span className="text-xs text-slate-500 tabular-nums">{stats.totalStudents} total</span>
              </div>
              <div className="space-y-3">
                {stats.enrolmentByProgramme.map((p) => {
                  const pct = Math.round((p.count / maxProgCount) * 100);
                  return (
                    <div key={p.code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 truncate pr-2">
                          {p.code} · {p.name}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {p.count}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0B192C]"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {canFinance ? 'Monthly Fee Collections (USD)' : 'Student Cohort Status'}
                </h3>
                <span className="text-xs text-slate-500">Live database</span>
              </div>
              {canFinance ? (
                <div className="space-y-3">
                  {stats.monthlyCollections.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">No fee payments recorded yet.</p>
                  ) : (
                    stats.monthlyCollections.map((m) => {
                      const maxAmt = Math.max(1, ...stats.monthlyCollections.map((x) => x.amount));
                      const pct = Math.round((m.amount / maxAmt) * 100);
                      return (
                        <div key={m.month} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-slate-700">{m.month}</span>
                            <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                              ${m.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#15803D]"
                              style={{ width: `${Math.max(5, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {stats.statusBreakdown.map((st) => (
                    <div key={st.status} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                      <span className="text-slate-700 font-medium">{st.status}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">{st.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 2. Upcoming Events & 3. Today's Birthdays */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#C99E2C]" />
                  <h3 className="text-sm font-bold text-slate-900">Upcoming Events</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onQuickAction('communication')}
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Calendar
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {stats.upcomingEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-xs font-semibold text-slate-900">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {ev.eventDate} · {ev.eventTime} · {ev.venue}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cake className="w-4 h-4 text-purple-700" />
                  <h3 className="text-sm font-bold text-slate-900">Today&apos;s Birthdays</h3>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {stats.todaysBirthdays.length} today
                </span>
              </div>
              {stats.todaysBirthdays.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No staff or student birthdays today.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {stats.todaysBirthdays.map((b) => (
                    <div key={`${b.personType}-${b.id}`} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{b.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{b.detail}</p>
                      </div>
                      <span className="text-[11px] font-medium text-purple-700 shrink-0">
                        {b.personType}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 4. Official Notices */}
          <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">Official Notices</h3>
              </div>
              <button
                type="button"
                onClick={() => onQuickAction('communication')}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Open Notice Board
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {stats.officialNotices.map((n) => (
                <article key={n.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-bold text-slate-900">{n.title}</h4>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {n.category} · {n.targetAudience}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Posted by {n.authorName} · {n.publishedAt.slice(0, 10)}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* 5. Right Column: AI College Assistant */}
        <div className="xl:col-span-4 xl:sticky xl:top-20">
          <AiAssistantPanel user={user} />
        </div>
      </div>
    </div>
  );
}
