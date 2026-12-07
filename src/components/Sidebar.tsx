import {
  BarChart3,
  BedDouble,
  BookOpen,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  DollarSign,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Settings,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { hasPermission } from '../lib/erpRules';
import type { AuthUser, Permission } from '../types/erp';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'staff'
  | 'academics'
  | 'exams'
  | 'finance'
  | 'attendance'
  | 'library'
  | 'residence'
  | 'communication'
  | 'reports'
  | 'settings'
  | 'student-portal'
  | 'staff-portal';

interface SidebarProps {
  user: AuthUser;
  activeView: NavSection;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectView: (view: NavSection) => void;
  onSignOut: () => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
  studentOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
  { id: 'student-portal', label: 'Student Portal', icon: GraduationCap, studentOnly: true },
  { id: 'staff-portal', label: 'My Staff Portal', icon: UserCheck, permission: 'portal:staff' },
  { id: 'students', label: 'Students', icon: Users, permission: 'students:read' },
  { id: 'staff', label: 'Staff & HR', icon: UserCheck, permission: 'staff:read' },
  { id: 'academics', label: 'Academics', icon: BookOpen, permission: 'academics:read' },
  { id: 'exams', label: 'Examinations', icon: ClipboardCheck, permission: 'exams:read' },
  { id: 'finance', label: 'Finance & Fees', icon: DollarSign, permission: 'finance:read' },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck, permission: 'attendance:read' },
  { id: 'library', label: 'Library', icon: BookOpen, permission: 'library:read' },
  { id: 'residence', label: 'Accommodation', icon: BedDouble, permission: 'residence:read' },
  { id: 'communication', label: 'Notice Board', icon: Megaphone, permission: 'notices:read' },
  { id: 'reports', label: 'Reports', icon: BarChart3, permission: 'reports:view' },
  { id: 'settings', label: 'Settings & Audit', icon: Settings, permission: 'settings:manage' },
];

export function Sidebar({
  user,
  activeView,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSelectView,
  onSignOut,
}: SidebarProps) {
  const [crestFailed, setCrestFailed] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (user.role === 'Student') {
      return ['dashboard', 'student-portal', 'academics', 'exams', 'library', 'communication'].includes(item.id);
    }
    if (item.studentOnly) return false;
    if (item.id === 'staff-portal' && !user.staffId) return false;
    if (!item.permission) return true;
    return hasPermission(user.role, item.permission);
  });

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-100 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          {!crestFailed ? (
            <img
              src="/src/assets/images/mzc_crest_emblem_1796666671210.jpg"
              alt="Morgan Zintec College Crest"
              referrerPolicy="no-referrer"
              onError={() => setCrestFailed(true)}
              className="w-10 h-10 rounded-lg object-cover border border-[#D4AF37]/50 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[#13294B] border border-[#D4AF37]/60 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-[#D4AF37]" />
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">MZC ONE</p>
              <p className="text-[11px] text-[#D4AF37] font-medium truncate">Morgan Zintec College</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex items-center justify-center w-7 h-7 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden flex items-center justify-center w-8 h-8 rounded-md text-slate-300 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#D4AF37]/85'}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-white/10 bg-[#081322]/70">
        {!collapsed && (
          <div className="px-2 pb-2.5 mb-2 border-b border-white/10">
            <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-[11px] text-[#D4AF37] truncate">{user.role}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-200 transition-colors ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onCloseMobile} />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
