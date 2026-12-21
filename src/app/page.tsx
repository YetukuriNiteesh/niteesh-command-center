'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  GraduationCap,
  Play,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, LoadingState, PriorityBadge, btnPrimaryCls, btnSecondaryCls } from '@/components/ui/Primitives';
import { MOTIVATIONAL_QUOTES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import {
  calculateProductivityScore,
  calculateStreakFromDates,
  daysBetweenDateStrings,
  formatTimeDisplay,
  getExamPrepPercentage,
  getExamUrgency,
  getStudyMinutesForSessions,
  getWeekBounds,
} from '@/lib/utils';

export default function DashboardPage() {
  const { state, loaded, todayStr, toggleTaskComplete } = useCommandStore();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const tz = state.settings.timezone || 'Asia/Kolkata';

  const greeting = useMemo(() => {
    if (!now) return 'Welcome';
    const hour = Number(
      new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(now)
    );
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  }, [now, tz]);

  const dateLabel = useMemo(
    () =>
      now
        ? new Intl.DateTimeFormat('en-IN', {
            timeZone: tz,
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }).format(now)
        : '',
    [now, tz]
  );

  const dayOfWeek = useMemo(
    () => (now ? new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(now) : ''),
    [now, tz]
  );

  const liveTime = useMemo(
    () =>
      now
        ? new Intl.DateTimeFormat('en-IN', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: state.settings.timeFormat === '12h',
          }).format(now)
        : '--:--:--',
    [now, tz, state.settings.timeFormat]
  );

  const quote = useMemo(() => {
    const dayNum = Number(todayStr.replace(/-/g, '')) || 0;
    return MOTIVATIONAL_QUOTES[dayNum % MOTIVATIONAL_QUOTES.length];
  }, [todayStr]);

  const todayTasks = useMemo(
    () =>
      state.tasks
        .filter((t) => t.scheduledDate === todayStr)
        .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99') || a.sortOrder - b.sortOrder),
    [state.tasks, todayStr]
  );

  const completedToday = todayTasks.filter((t) => t.completed).length;
  const remainingToday = todayTasks.length - completedToday;
  const todayPct = todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;

  // Study hours
  const weekBounds = getWeekBounds(todayStr, state.settings.weekStartDay);
  const monthPrefix = todayStr.slice(0, 7);

  const todayStudyMins = getStudyMinutesForSessions(state.focusSessions, (s) => s.sessionDate === todayStr);
  const weeklyStudyMins = getStudyMinutesForSessions(
    state.focusSessions,
    (s) => s.sessionDate >= weekBounds.startDate && s.sessionDate <= weekBounds.endDate
  );
  const monthlyStudyMins = getStudyMinutesForSessions(state.focusSessions, (s) =>
    s.sessionDate.startsWith(monthPrefix)
  );

  // Upcoming exam
  const nextExam = useMemo(() => {
    return state.exams
      .filter((e) => !e.completed && e.examDate >= todayStr)
      .sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  }, [state.exams, todayStr]);

  // Streaks
  const studyStreak = useMemo(() => {
    const dates = new Set(
      state.focusSessions.filter((s) => s.mode !== 'short_break' && s.mode !== 'long_break').map((s) => s.sessionDate)
    );
    return calculateStreakFromDates(dates, todayStr);
  }, [state.focusSessions, todayStr]);

  const habitStreak = useMemo(() => {
    const dates = new Set(state.habitEntries.filter((e) => e.completed).map((e) => e.entryDate));
    return calculateStreakFromDates(dates, todayStr);
  }, [state.habitEntries, todayStr]);

  const bestOverallStreak = Math.max(studyStreak.best, habitStreak.best);

  // Productivity score
  const productivity = useMemo(
    () =>
      calculateProductivityScore({
        todayTasks,
        todayStudyMinutes: todayStudyMins,
        dailyTargetHours: state.settings.dailyStudyTargetHours,
        habits: state.habits,
        habitEntries: state.habitEntries,
        todayStr,
      }),
    [todayTasks, todayStudyMins, state.settings.dailyStudyTargetHours, state.habits, state.habitEntries, todayStr]
  );

  // Priority tasks (urgent/important first)
  const priorityTasks = useMemo(() => {
    const weight = { critical: 4, high: 3, medium: 2, low: 1 };
    const qWeight = { q1: 4, q2: 3, q3: 2, q4: 1 };
    return state.tasks
      .filter((t) => !t.completed)
      .sort((a, b) => qWeight[b.quadrant] - qWeight[a.quadrant] || weight[b.priority] - weight[a.priority])
      .slice(0, 5);
  }, [state.tasks]);

  // Monthly remaining days
  const [y, m, d] = todayStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daysRemainingInMonth = Math.max(0, daysInMonth - d);
  const activeMonthlyGoals = state.monthlyGoals.filter((mg) => mg.monthKey === monthPrefix && mg.status !== 'archived');
  const activeWeeklyTargets = state.weeklyTargets.slice(0, 4);

  if (!loaded) {
    return (
      <AppShell>
        <LoadingState />
      </AppShell>
    );
  }

  const circleCircumference = 2 * Math.PI * 36;
  const strokeDashoffset = circleCircumference - (todayPct / 100) * circleCircumference;

  return (
    <AppShell>
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="ncc-glass rounded-2xl p-5 sm:p-6 mb-6 ncc-red-glow"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-red-400 font-medium mb-1">
              <span>{dayOfWeek}</span>
              <span>•</span>
              <span>{dateLabel}</span>
              <span>•</span>
              <span className="font-mono">{liveTime}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {greeting}, {state.profile.fullName || 'Niteesh'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 italic">&ldquo;{quote}&rdquo;</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center">
              <div className="text-[11px] text-[var(--text-secondary)]">Daily Progress</div>
              <div className="text-lg font-bold text-red-400">{todayPct}%</div>
            </div>
            <Link href="/focus" className={btnPrimaryCls + ' py-3 px-5 text-sm'}>
              <Play className="w-4 h-4 fill-current" />
              Start Focus Session
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Top Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        {/* Today's Progress */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Today&apos;s Progress</h2>
            <Link href="/today" className="text-xs text-red-400 hover:underline flex items-center gap-1">
              Planner <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex items-center gap-5">
            <div className="relative w-22 h-22 shrink-0 flex items-center justify-center">
              <svg className="w-22 h-22 -rotate-90" viewBox="0 0 88 88">
                <circle cx="44" cy="44" r="36" stroke="currentColor" strokeWidth="7" fill="none" className="text-white/10" />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  stroke="#dc2626"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circleCircumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="absolute text-base font-bold">{todayPct}%</span>
            </div>
            <div className="grid grid-cols-3 gap-2 flex-1 text-center">
              <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
                <div className="text-lg font-bold">{todayTasks.length}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Total</div>
              </div>
              <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
                <div className="text-lg font-bold text-emerald-400">{completedToday}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Done</div>
              </div>
              <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
                <div className="text-lg font-bold text-red-400">{remainingToday}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">Left</div>
              </div>
            </div>
          </div>
        </Card>

        {/* Study Hours */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-500" /> Study Hours
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Target: {state.settings.dailyStudyTargetHours}h/day
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 mb-3">
            <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-lg font-bold">{(todayStudyMins / 60).toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Today</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-lg font-bold">{(weeklyStudyMins / 60).toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--text-secondary)]">This Week</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-lg font-bold">{(monthlyStudyMins / 60).toFixed(1)}h</div>
              <div className="text-[11px] text-[var(--text-secondary)]">This Month</div>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mb-1">
              <span>Today vs Target</span>
              <span>
                {(todayStudyMins / 60).toFixed(1)} / {state.settings.dailyStudyTargetHours} hrs
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-red-400 rounded-full transition-all"
                style={{
                  width: `${Math.min(100, (todayStudyMins / Math.max(1, state.settings.dailyStudyTargetHours * 60)) * 100)}%`,
                }}
              />
            </div>
          </div>
        </Card>

        {/* Upcoming Exam */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-red-500" /> Upcoming Exam
            </h2>
            <Link href="/exams" className="text-xs text-red-400 hover:underline flex items-center gap-1">
              All Exams <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {nextExam ? (
            (() => {
              const urgency = getExamUrgency(nextExam, todayStr);
              const prep = getExamPrepPercentage(state.examTopics, nextExam.id);
              return (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">{nextExam.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {nextExam.subjectName} • {nextExam.examDate}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${urgency.badgeClass}`}>
                      {urgency.label}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                      <span>Preparation</span>
                      <span>{prep}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${prep}%` }} />
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="text-xs text-[var(--text-secondary)] py-4">
              No upcoming exams scheduled.{' '}
              <Link href="/exams" className="text-red-400 underline">
                Add an exam
              </Link>
              .
            </div>
          )}
        </Card>

        {/* Current Streak */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Flame className="w-4 h-4 text-red-500" /> Current Streaks
            </h2>
            <Link href="/habits" className="text-xs text-red-400 hover:underline">
              Habits
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-xl font-bold text-red-400">{studyStreak.current}d</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Study</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-xl font-bold text-orange-400">{habitStreak.current}d</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Habit</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-xl font-bold text-emerald-400">{bestOverallStreak}d</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Best</div>
            </div>
          </div>
        </Card>

        {/* Productivity Score */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Zap className="w-4 h-4 text-red-500" /> Productivity Score
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">Real-time formula</span>
          </div>
          {productivity.hasData ? (
            <div className="space-y-2.5">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-red-400">{productivity.score}</span>
                <span className="text-xs text-[var(--text-secondary)]">/ 100 today</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--text-secondary)]">
                <div className="p-2 rounded-lg bg-[var(--bg-elevated)]">
                  Tasks: <strong className="text-[var(--text-primary)]">{productivity.taskComponent}%</strong>
                </div>
                <div className="p-2 rounded-lg bg-[var(--bg-elevated)]">
                  Study: <strong className="text-[var(--text-primary)]">{productivity.studyComponent}%</strong>
                </div>
                <div className="p-2 rounded-lg bg-[var(--bg-elevated)]">
                  Habits: <strong className="text-[var(--text-primary)]">{productivity.habitComponent}%</strong>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] py-3">
              Add today&apos;s tasks, log a focus session, or check in a habit to compute your live score.
            </p>
          )}
        </Card>

        {/* Monthly Targets Summary */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-500" /> Monthly Targets
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">{daysRemainingInMonth}d left in month</span>
          </div>
          {activeMonthlyGoals.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-3">
              No monthly objectives for {monthPrefix}.{' '}
              <Link href="/monthly" className="text-red-400 underline">
                Set monthly goals
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeMonthlyGoals.slice(0, 3).map((mg) => (
                <div key={mg.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="truncate font-medium">{mg.title}</span>
                    <span className="text-red-400">{mg.progress}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${mg.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Two Columns: Today's Schedule + Priority Tasks & Weekly Targets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Today&apos;s Schedule</h2>
            <Link href="/today" className={btnSecondaryCls + ' py-1.5 px-3 text-xs'}>
              Open Today Planner
            </Link>
          </div>
          {todayTasks.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
              Nothing scheduled for today yet. Add tasks in Today Planner or use Smart Plan.
            </p>
          ) : (
            <div className="space-y-2">
              {todayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <button
                    onClick={() => toggleTaskComplete(t.id)}
                    aria-label={`Toggle ${t.title}`}
                    className="text-red-500 shrink-0"
                  >
                    {t.completed ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5 text-zinc-500" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium truncate ${t.completed ? 'line-through text-[var(--text-muted)]' : ''}`}>
                      {t.title}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                      <span>{t.category}</span>
                      {t.startTime && (
                        <span>
                          • {formatTimeDisplay(t.startTime, state.settings.timeFormat)}
                          {t.endTime ? ` - ${formatTimeDisplay(t.endTime, state.settings.timeFormat)}` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <PriorityBadge priority={t.priority} />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Priority Tasks + Weekly Targets */}
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Priority Tasks (Urgent &amp; Important)</h2>
              <Link href="/today" className="text-xs text-red-400 hover:underline">
                View Matrix
              </Link>
            </div>
            {priorityTasks.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] py-4 text-center">No pending priority tasks.</p>
            ) : (
              <div className="space-y-2">
                {priorityTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg-elevated)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button onClick={() => toggleTaskComplete(t.id)} aria-label={`Complete ${t.title}`}>
                        <Circle className="w-4 h-4 text-zinc-500 hover:text-red-400" />
                      </button>
                      <span className="text-sm truncate">{t.title}</span>
                    </div>
                    <PriorityBadge priority={t.priority} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Target className="w-4 h-4 text-red-500" /> Weekly Targets
              </h2>
              <Link href="/weekly" className="text-xs text-red-400 hover:underline">
                Manage
              </Link>
            </div>
            {activeWeeklyTargets.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] py-4 text-center">
                No weekly targets yet.{' '}
                <Link href="/weekly" className="text-red-400 underline">
                  Create one
                </Link>
                .
              </p>
            ) : (
              <div className="space-y-3">
                {activeWeeklyTargets.map((wt) => {
                  const pct = Math.min(100, Math.round((wt.completedQuantity / Math.max(1, wt.targetQuantity)) * 100));
                  return (
                    <div key={wt.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium truncate">{wt.title}</span>
                        <span className="text-[var(--text-secondary)]">
                          {wt.completedQuantity}/{wt.targetQuantity} {wt.unit} ({pct}%) • Due {wt.deadline}
                        </span>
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
      </div>
    </AppShell>
  );
}
