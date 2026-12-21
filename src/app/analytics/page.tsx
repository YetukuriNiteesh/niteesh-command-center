'use client';

import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, PageHeader } from '@/components/ui/Primitives';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { addDaysToDateString, getExamPrepPercentage, getStudyMinutesForSessions } from '@/lib/utils';

type RangeKey = 'today' | '7d' | '30d' | 'month' | 'custom';

const COLORS = ['#dc2626', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];

export default function AnalyticsPage() {
  const { state, loaded, todayStr } = useCommandStore();
  const [range, setRange] = useState<RangeKey>('7d');
  const [customStart, setCustomStart] = useState(addDaysToDateString(todayStr, -14));
  const [customEnd, setCustomEnd] = useState(todayStr);

  const { startDate, endDate } = useMemo(() => {
    if (range === 'today') return { startDate: todayStr, endDate: todayStr };
    if (range === '7d') return { startDate: addDaysToDateString(todayStr, -6), endDate: todayStr };
    if (range === '30d') return { startDate: addDaysToDateString(todayStr, -29), endDate: todayStr };
    if (range === 'month') return { startDate: `${todayStr.slice(0, 7)}-01`, endDate: todayStr };
    return { startDate: customStart || todayStr, endDate: customEnd || todayStr };
  }, [range, todayStr, customStart, customEnd]);

  const filteredSessions = useMemo(
    () =>
      state.focusSessions.filter(
        (s) => s.sessionDate >= startDate && s.sessionDate <= endDate && s.mode !== 'short_break' && s.mode !== 'long_break'
      ),
    [state.focusSessions, startDate, endDate]
  );

  const filteredTasks = useMemo(
    () => state.tasks.filter((t) => t.scheduledDate && t.scheduledDate >= startDate && t.scheduledDate <= endDate),
    [state.tasks, startDate, endDate]
  );

  const filteredCoding = useMemo(
    () => state.codingProblems.filter((c) => c.dateSolved >= startDate && c.dateSolved <= endDate),
    [state.codingProblems, startDate, endDate]
  );

  // Daily study hours + tasks completed trend
  const dailyTrend = useMemo(() => {
    const days: Array<{ date: string; hours: number; tasksDone: number }> = [];
    let cur = startDate;
    let guard = 0;
    while (cur <= endDate && guard < 90) {
      const mins = getStudyMinutesForSessions(filteredSessions, (s) => s.sessionDate === cur);
      const tasksDone = filteredTasks.filter((t) => t.scheduledDate === cur && t.completed).length;
      days.push({ date: cur.slice(5), hours: Number((mins / 60).toFixed(2)), tasksDone });
      cur = addDaysToDateString(cur, 1);
      guard++;
    }
    return days;
  }, [startDate, endDate, filteredSessions, filteredTasks]);

  // Subject-wise study distribution
  const subjectDist = useMemo(() => {
    const map = new Map<string, number>();
    filteredSessions.forEach((s) => {
      const name = state.subjects.find((sub) => sub.id === s.subjectId)?.name || 'General';
      map.set(name, (map.get(name) || 0) + s.actualMinutes);
    });
    return Array.from(map.entries()).map(([name, mins]) => ({
      name,
      hours: Number((mins / 60).toFixed(2)),
    }));
  }, [filteredSessions, state.subjects]);

  const totalStudyHours = filteredSessions.reduce((a, s) => a + s.actualMinutes, 0) / 60;
  const taskCompletionRate =
    filteredTasks.length > 0
      ? Math.round((filteredTasks.filter((t) => t.completed).length / filteredTasks.length) * 100)
      : 0;

  const habitEntriesInRange = state.habitEntries.filter(
    (e) => e.entryDate >= startDate && e.entryDate <= endDate && e.completed
  ).length;

  const hasAnyData =
    filteredSessions.length > 0 ||
    filteredTasks.length > 0 ||
    filteredCoding.length > 0 ||
    habitEntriesInRange > 0 ||
    state.exams.length > 0;

  if (!loaded) {
    return (
      <AppShell>
        <LoadingState />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        title="Analytics"
        subtitle={`Real-data metrics from ${startDate} to ${endDate}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(['today', '7d', '30d', 'month', 'custom'] as RangeKey[]).map((k) => (
              <button
                key={k}
                onClick={() => setRange(k)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                  range === k
                    ? 'bg-red-600 text-white'
                    : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {k === 'today' ? 'Today' : k === '7d' ? 'Last 7 Days' : k === '30d' ? 'Last 30 Days' : k === 'month' ? 'This Month' : 'Custom'}
              </button>
            ))}
            {range === 'custom' && (
              <>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs"
                />
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs"
                />
              </>
            )}
          </div>
        }
      />

      {!hasAnyData ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="No recorded data in this range yet"
          description="Complete tasks, run Focus Mode sessions, log coding problems, or check in habits to see real analytics here."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Study Hours</div>
              <div className="text-2xl font-bold text-red-400 mt-1">{totalStudyHours.toFixed(1)}h</div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Task Completion</div>
              <div className="text-2xl font-bold mt-1">{taskCompletionRate}%</div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Coding Solved</div>
              <div className="text-2xl font-bold mt-1">{filteredCoding.length}</div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Habit Check-ins</div>
              <div className="text-2xl font-bold mt-1">{habitEntriesInRange}</div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card>
              <h2 className="text-sm font-semibold mb-4">Daily Study Hours Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                    <YAxis stroke="#71717a" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#121217', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    />
                    <Line type="monotone" dataKey="hours" stroke="#dc2626" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold mb-4">Tasks Completed Per Day</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                    <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#121217', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    />
                    <Bar dataKey="tasksDone" fill="#ef4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <h2 className="text-sm font-semibold mb-4">Subject-Wise Study Distribution</h2>
              {subjectDist.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-10 text-center">No focus sessions recorded in this range.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={subjectDist} dataKey="hours" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                        {subjectDist.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#121217', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="text-sm font-semibold mb-4">Exam Preparation Progress</h2>
              {state.exams.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-10 text-center">No exams added yet.</p>
              ) : (
                <div className="space-y-3">
                  {state.exams.map((e) => {
                    const pct = getExamPrepPercentage(state.examTopics, e.id);
                    return (
                      <div key={e.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium">{e.name}</span>
                          <span className="text-red-400">{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                          <div className="h-full bg-red-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
