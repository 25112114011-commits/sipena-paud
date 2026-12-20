import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Home,
  Info,
  LogOut,
  Menu,
  MessageSquare,
  NotebookPen,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  NotificationItem,
  ParentMenu,
  SchoolSettings,
  TeacherMenu,
} from '../types/sipena.ts';
import { formatIndonesianDate } from '../utils/api.ts';
import { SipenaLogo, UserAvatar } from './SipenaLogo.tsx';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TEACHER_NAV: NavItem[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'data-anak', label: 'Data Anak', icon: Users },
  { id: 'penilaian', label: 'Penilaian', icon: ClipboardCheck },
  { id: 'hasil-penilaian', label: 'Hasil Penilaian', icon: FileCheck2 },
  { id: 'grafik', label: 'Grafik Perkembangan', icon: BarChart3 },
  { id: 'stimulasi', label: 'Kegiatan Stimulasi', icon: Sparkles },
  { id: 'anekdot', label: 'Catatan Anekdot', icon: NotebookPen },
  { id: 'dokumentasi', label: 'Dokumentasi Foto', icon: Camera },
  { id: 'laporan', label: 'Laporan', icon: FileText },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  { id: 'tentang', label: 'Tentang Aplikasi', icon: Info },
];

const PARENT_NAV: NavItem[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'profil-anak', label: 'Profil Anak', icon: UserCheck },
  { id: 'hasil-penilaian', label: 'Hasil Penilaian', icon: FileCheck2 },
  { id: 'grafik', label: 'Grafik Perkembangan', icon: BarChart3 },
  { id: 'anekdot', label: 'Catatan Anekdot', icon: NotebookPen },
  { id: 'dokumentasi', label: 'Dokumentasi Foto', icon: Camera },
  { id: 'stimulasi', label: 'Kegiatan Stimulasi', icon: BookOpen },
  { id: 'laporan', label: 'Laporan', icon: FileText },
  { id: 'feedback', label: 'Saran dan Feedback', icon: MessageSquare },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  { id: 'tentang', label: 'Tentang Aplikasi', icon: Info },
];

interface LayoutShellProps {
  user: AuthUser;
  schoolSettings: SchoolSettings;
  activeMenu: TeacherMenu | ParentMenu;
  onSelectMenu: (menu: TeacherMenu | ParentMenu) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  user,
  schoolSettings,
  activeMenu,
  onSelectMenu,
  notifications,
  onMarkNotificationRead,
  onLogout,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifPopover, setNotifPopover] = useState(false);

  const navItems = user.role === 'teacher' ? TEACHER_NAV : PARENT_NAV;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeLabel = navItems.find((i) => i.id === activeMenu)?.label || 'Beranda';
  const todayFormatted = formatIndonesianDate(new Date().toISOString());

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = activeMenu === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={collapsed && !isMobile ? item.label : undefined}
            onClick={() => {
              onSelectMenu(item.id as TeacherMenu | ParentMenu);
              if (isMobile) setMobileOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-white/15 text-white'
                : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
            } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <span className="truncate flex-1 text-left">{item.label}</span>
            )}
            {item.id === 'notifikasi' && unreadCount > 0 && (!collapsed || isMobile) && (
              <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[#EA580C] text-white rounded-md tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col bg-[#0F2744] text-white border-r border-[#16325B] shrink-0 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <SipenaLogo compact={collapsed} light />
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={collapsed ? 'Perbesar sidebar' : 'Perkecil sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks(false)}

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? 'Keluar' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-sky-100/80 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-[#0F2744] text-white flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <SipenaLogo light />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-sky-200 hover:bg-white/10"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-sky-100 hover:bg-white/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{schoolSettings.schoolName}</span>
                <span aria-hidden="true">·</span>
                <span className="hidden sm:inline whitespace-nowrap">{todayFormatted}</span>
              </div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#0F2744] truncate">
                {activeLabel}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifPopover(!notifPopover)}
                className="relative p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                aria-label="Buka notifikasi"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifPopover && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifPopover(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-2xl shadow-lg z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="font-display font-semibold text-sm text-[#0F2744]">
                        Notifikasi ({unreadCount} belum dibaca)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifPopover(false);
                          onSelectMenu('notifikasi');
                        }}
                        className="text-xs font-medium text-[#0F2744] hover:underline"
                      >
                        Lihat semua
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-xs text-slate-500 text-center">
                          Belum ada notifikasi.
                        </div>
                      ) : (
                        notifications.slice(0, 5).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) onMarkNotificationRead(n.id);
                              setNotifPopover(false);
                              if (n.linkMenu) {
                                onSelectMenu(n.linkMenu as TeacherMenu | ParentMenu);
                              }
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                              n.isRead ? 'opacity-70' : 'bg-[#E8F2FC]/40'
                            }`}
                          >
                            <CheckCircle2
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                n.isRead ? 'text-slate-300' : 'text-[#EA580C]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {n.title}
                              </div>
                              <div className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                                {n.message}
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifPopover(false);
                          onSelectMenu('notifikasi');
                        }}
                        className="text-xs font-semibold text-[#0F2744] hover:underline"
                      >
                        Buka Notifikasi & Feedback
                      </button>
                      {user.role === 'parent' && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifPopover(false);
                            onSelectMenu('feedback');
                          }}
                          className="text-xs font-semibold text-[#EA580C] hover:underline"
                        >
                          Kirim Feedback
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User profile summary */}
            <button
              type="button"
              onClick={() => onSelectMenu('pengaturan')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-50 transition-colors text-left"
            >
              <UserAvatar name={user.name} src={user.avatarUrl} size="sm" />
              <div className="hidden sm:block min-w-0">
                <div className="text-xs font-semibold text-[#0F2744] truncate max-w-[150px]">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 truncate max-w-[150px]">
                  {user.role === 'teacher' ? user.title || 'Guru Kelompok B' : 'Orang Tua / Wali'}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
