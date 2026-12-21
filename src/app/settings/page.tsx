'use client';

import React, { useState } from 'react';
import { Bell, Download, ShieldAlert, Upload } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  ConfirmDialog,
  LoadingState,
  PageHeader,
  ToastBanner,
  btnPrimaryCls,
  btnSecondaryCls,
  inputCls,
  labelCls,
} from '@/components/ui/Primitives';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { exportToCsv } from '@/lib/utils';

export default function SettingsPage() {
  const {
    state,
    loaded,
    supabaseEnabled,
    userId,
    userEmail,
    updateProfile,
    updateSettings,
    importState,
    resetAllData,
  } = useCommandStore();

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niteesh-command-center-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Exported JSON backup');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importState(parsed);
        setToast('Imported data successfully');
      } catch {
        setToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  };

  const requestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setToast('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    updateSettings({ browserNotifications: perm === 'granted' });
    setToast(perm === 'granted' ? 'Browser notifications enabled' : 'Notification permission declined');
  };

  if (!loaded) {
    return (
      <AppShell>
        <LoadingState />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader title="Settings" subtitle="Profile, preferences, notifications, data backup & account" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Profile</h2>
          <div>
            <label className={labelCls}>Profile Name</label>
            <input
              value={state.profile.fullName}
              onChange={(e) => updateProfile({ fullName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Profile Picture URL (Optional)</label>
            <input
              value={state.profile.avatarUrl || ''}
              onChange={(e) => updateProfile({ avatarUrl: e.target.value || undefined })}
              placeholder="https://..."
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Degree</label>
              <input
                value={state.profile.degree}
                onChange={(e) => updateProfile({ degree: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Semester</label>
              <input
                value={state.profile.semester}
                onChange={(e) => updateProfile({ semester: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        </Card>

        {/* Preferences */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Workspace Preferences</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Theme</label>
              <select
                value={state.settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value as 'dark' | 'light' })}
                className={inputCls}
              >
                <option value="dark">Dark (Red &amp; Black)</option>
                <option value="light">Light Mode</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Timezone</label>
              <input
                value={state.settings.timezone}
                onChange={(e) => updateSettings({ timezone: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Week Start Day</label>
              <select
                value={state.settings.weekStartDay}
                onChange={(e) => updateSettings({ weekStartDay: e.target.value as 'monday' | 'sunday' })}
                className={inputCls}
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Daily Study Target (hrs)</label>
              <input
                type="number"
                min={1}
                max={16}
                step={0.5}
                value={state.settings.dailyStudyTargetHours}
                onChange={(e) => updateSettings({ dailyStudyTargetHours: Math.max(1, Number(e.target.value) || 6) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Default Focus (min)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={state.settings.defaultFocusMinutes}
                onChange={(e) => updateSettings({ defaultFocusMinutes: Math.max(5, Number(e.target.value) || 25) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Time Format</label>
              <select
                value={state.settings.timeFormat}
                onChange={(e) => updateSettings({ timeFormat: e.target.value as '12h' | '24h' })}
                className={inputCls}
              >
                <option value="12h">12-hour (AM/PM)</option>
                <option value="24h">24-hour</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Notifications */}
        <Card className="space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Bell className="w-4 h-4 text-red-500" /> Notifications &amp; Reminders
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            In-app reminders appear automatically while the app is open. Browser notifications require explicit permission and only fire while the browser tab is active.
          </p>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.examReminders}
                onChange={(e) => updateSettings({ examReminders: e.target.checked })}
              />
              Upcoming exam reminders
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.taskReminders}
                onChange={(e) => updateSettings({ taskReminders: e.target.checked })}
              />
              Overdue &amp; deadline reminders
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.habitReminders}
                onChange={(e) => updateSettings({ habitReminders: e.target.checked })}
              />
              Habit reminders
            </label>
          </div>
          <button onClick={requestBrowserNotifications} className={btnSecondaryCls}>
            {state.settings.browserNotifications ? 'Browser Notifications Enabled' : 'Enable Browser Notifications'}
          </button>
        </Card>

        {/* Data Export / Import / Account */}
        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Data Backup &amp; Account</h2>
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] text-xs">
            <div>
              <strong>Supabase Status:</strong>{' '}
              {supabaseEnabled ? (userId ? `Connected (${userEmail})` : 'Configured (Not signed in)') : 'Not configured (Local-first mode)'}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={handleExportJson} className={btnPrimaryCls}>
              <Download className="w-4 h-4" /> Export Full JSON
            </button>
            <button
              onClick={() => exportToCsv('tasks.csv', state.tasks as unknown as Record<string, unknown>[])}
              className={btnSecondaryCls}
            >
              Export Tasks CSV
            </button>
            <button
              onClick={() => exportToCsv('coding-problems.csv', state.codingProblems as unknown as Record<string, unknown>[])}
              className={btnSecondaryCls}
            >
              Export Coding CSV
            </button>
            <label className={btnSecondaryCls + ' cursor-pointer'}>
              <Upload className="w-4 h-4" /> Import JSON
              <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <button
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-2 text-xs text-red-400 hover:underline"
            >
              <ShieldAlert className="w-4 h-4" /> Reset All Local Data
            </button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetAllData();
          setToast('All local data cleared');
        }}
        title="Reset All Data"
        message="This will clear all tasks, exams, notes, coding problems, and habits in your current session. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Reset Data"
      />
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
