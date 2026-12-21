'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  CalendarRange,
  Calendar as CalendarIcon,
  GraduationCap,
  BookOpen,
  Timer,
  Code2,
  Target,
  Flame,
  FileText,
  Sprout,
  BarChart3,
  BookCheck,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  Plus,
  Sun,
  Moon,
  Menu,
  X,
  Cloud,
  CloudOff,
  Loader2,
  AlertCircle,
  LogOut,
  LogIn,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { createClient } from '@/lib/supabase/client';
import { GlobalSearchModal } from './GlobalSearchModal';
import { QuickAddModal } from './QuickAddModal';
import { OnboardingModal } from './OnboardingModal';
import { ToastBanner } from '@/components/ui/Primitives';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/today', label: 'Today', icon: CheckSquare },
  { href: '/weekly', label: 'Weekly Planner', icon: CalendarDays },
  { href: '/monthly', label: 'Monthly Planner', icon: CalendarRange },
  { href: '/calendar', label: 'Calendar', icon: CalendarIcon },
  { href: '/exams', label: 'Exams', icon: GraduationCap },
  { href: '/subjects', label: 'Subjects', icon: BookOpen },
  { href: '/focus', label: 'Focus Mode', icon: Timer },
  { href: '/coding', label: 'Coding Practice', icon: Code2 },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/habits', label: 'Habits', icon: Flame },
  { href: '/notes', label: 'Notes', icon: FileText },
  { href: '/research', label: 'Research', icon: Sprout },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/review', label: 'Daily Review', icon: BookCheck },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    saveStatus,
    saveError,
    supabaseEnabled,
    userId,
    userEmail,
    retrySync,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  } = useCommandStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    }
  };

  const renderSidebarLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all',
              active
                ? 'bg-gradient-to-r from-red-600/20 to-red-900/10 text-red-400 border border-red-500/30 ncc-red-glow'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 border border-transparent'
            )}
          >
            <Icon className={cn('w-4 h-4 shrink-0', active && 'text-red-500')} />
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] transition-all duration-200 sticky top-0 h-screen',
          collapsed ? 'w-[70px]' : 'w-60'
        )}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-red-600 to-red-900 flex items-center justify-center text-white font-bold text-xs shadow-md shadow-red-950/50">
                NC
              </div>
              <div className="truncate">
                <div className="text-sm font-bold tracking-tight leading-none">Niteesh</div>
                <div className="text-[10px] text-red-400 font-medium tracking-wider uppercase mt-0.5">
                  Command Center
                </div>
              </div>
            </Link>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 transition"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        {renderSidebarLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] flex flex-col z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]">
              <span className="font-bold text-sm">Niteesh Command Center</span>
              <button onClick={() => setMobileOpen(false)} aria-label="Close navigation menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarLinks(true)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/85 backdrop-blur-md px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:border-red-500/40 transition w-44 sm:w-64"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="flex-1 text-left truncate">Search everything...</span>
              <kbd className="hidden sm:inline px-1.5 py-0.5 text-[10px] rounded bg-black/20 border border-[var(--border-subtle)]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Save Status */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              title={saveError || (supabaseEnabled && userId ? 'Synced with Supabase' : 'Saved locally')}
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-yellow-400" />
                  <span className="text-[var(--text-secondary)]">Saving</span>
                </>
              ) : saveStatus === 'error' ? (
                <button onClick={retrySync} className="flex items-center gap-1 text-red-400 hover:underline">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Error saving • Retry</span>
                </button>
              ) : supabaseEnabled && userId ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[var(--text-secondary)]">Saved</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-[var(--text-secondary)]">Local</span>
                </>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={() =>
                updateSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
              aria-label="Toggle dark or light mode"
              title="Toggle theme"
            >
              {state.settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Center */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                    <span className="text-xs font-semibold">Notifications</span>
                    <div className="flex gap-2 text-[11px]">
                      <button onClick={markAllNotificationsRead} className="text-red-400 hover:underline">
                        Mark all read
                      </button>
                      <button onClick={clearNotifications} className="text-[var(--text-muted)] hover:underline">
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                    {state.notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[var(--text-muted)] text-center">No notifications right now.</p>
                    ) : (
                      state.notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.actionHref) router.push(n.actionHref);
                            setNotifOpen(false);
                          }}
                          className={cn(
                            'p-3 cursor-pointer hover:bg-white/5 transition',
                            !n.read && 'bg-red-600/5'
                          )}
                        >
                          <div className="text-xs font-medium text-[var(--text-primary)]">{n.title}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Auth Button */}
            {supabaseEnabled && (
              userId ? (
                <button
                  onClick={handleSignOut}
                  title={`Signed in as ${userEmail || 'user'}`}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)] hover:text-red-400 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-medium"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
              )
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1500px] w-full mx-auto">{children}</main>
      </div>

      {/* Floating Quick Add Button */}
      <button
        onClick={() => setQuickAddOpen(true)}
        aria-label="Quick add item"
        className="fixed bottom-6 right-6 z-40 w-13 h-13 rounded-2xl bg-gradient-to-br from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white shadow-xl shadow-red-950/60 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
      >
        <Plus className="w-6 h-6" />
      </button>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <QuickAddModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} onNotify={(m) => setToast(m)} />
      <OnboardingModal />
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
