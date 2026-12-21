'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
  PriorityBadge,
  ToastBanner,
  btnPrimaryCls,
  btnSecondaryCls,
  inputCls,
  labelCls,
} from '@/components/ui/Primitives';
import { TASK_CATEGORIES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { Priority } from '@/types';
import { addDaysToDateString, getStudyMinutesForSessions, getWeekBounds } from '@/lib/utils';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function WeeklyPlannerPage() {
  const { state, loaded, todayStr, addWeeklyTarget, updateWeeklyTarget, deleteWeeklyTarget, toggleTaskComplete } =
    useCommandStore();

  const [weekOffset, setWeekOffset] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Codeforces');
  const [subjectId, setSubjectId] = useState('');
  const [monthlyGoalId, setMonthlyGoalId] = useState('');
  const [targetQty, setTargetQty] = useState('15');
  const [unit, setUnit] = useState('problems');
  const [priority, setPriority] = useState<Priority>('high');
  const [weeklyReviewText, setWeeklyReviewText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const anchorDate = addDaysToDateString(todayStr, weekOffset * 7);
  const { startDate, endDate } = getWeekBounds(anchorDate, state.settings.weekStartDay);
  const prevBounds = getWeekBounds(addDaysToDateString(anchorDate, -7), state.settings.weekStartDay);

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = addDaysToDateString(startDate, i);
        return { date: d, label: DAY_NAMES[i] };
      }),
    [startDate]
  );

  const weekTasks = useMemo(
    () => state.tasks.filter((t) => t.scheduledDate && t.scheduledDate >= startDate && t.scheduledDate <= endDate),
    [state.tasks, startDate, endDate]
  );

  const prevWeekTasks = useMemo(
    () =>
      state.tasks.filter(
        (t) => t.scheduledDate && t.scheduledDate >= prevBounds.startDate && t.scheduledDate <= prevBounds.endDate
      ),
    [state.tasks, prevBounds]
  );

  const completionRate =
    weekTasks.length > 0 ? Math.round((weekTasks.filter((t) => t.completed).length / weekTasks.length) * 100) : 0;
  const prevCompletionRate =
    prevWeekTasks.length > 0
      ? Math.round((prevWeekTasks.filter((t) => t.completed).length / prevWeekTasks.length) * 100)
      : 0;

  const studyBySubject = useMemo(() => {
    const map = new Map<string, number>();
    state.focusSessions
      .filter((s) => s.sessionDate >= startDate && s.sessionDate <= endDate && s.mode !== 'short_break' && s.mode !== 'long_break')
      .forEach((s) => {
        const subName = state.subjects.find((sub) => sub.id === s.subjectId)?.name || 'General';
        map.set(subName, (map.get(subName) || 0) + s.actualMinutes);
      });
    return Array.from(map.entries());
  }, [state.focusSessions, state.subjects, startDate, endDate]);

  const weekStudyTotal = getStudyMinutesForSessions(
    state.focusSessions,
    (s) => s.sessionDate >= startDate && s.sessionDate <= endDate
  );

  const handleCreateTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addWeeklyTarget({
      title: title.trim(),
      category,
      subjectId: subjectId || undefined,
      monthlyGoalId: monthlyGoalId || undefined,
      startDate,
      deadline: endDate,
      targetQuantity: Math.max(1, Number(targetQty) || 1),
      completedQuantity: 0,
      unit: unit.trim() || 'tasks',
      priority,
      status: 'in_progress',
    });
    setTitle('');
    setModalOpen(false);
    setToast('Weekly target created');
  };

  const handleCarryForward = (id: string) => {
    const nextWeekStart = addDaysToDateString(startDate, 7);
    const nextWeekEnd = addDaysToDateString(endDate, 7);
    updateWeeklyTarget(id, { startDate: nextWeekStart, deadline: nextWeekEnd, status: 'carried_forward' });
    setToast('Target carried forward to next week');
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
      <PageHeader
        title="Weekly Planner"
        subtitle={`${startDate} to ${endDate}`}
        actions={
          <>
            <button onClick={() => setWeekOffset((w) => w - 1)} className={btnSecondaryCls}>
              Previous Week
            </button>
            <button onClick={() => setWeekOffset(0)} className={btnSecondaryCls}>
              This Week
            </button>
            <button onClick={() => setWeekOffset((w) => w + 1)} className={btnSecondaryCls}>
              Next Week
            </button>
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add Weekly Target
            </button>
          </>
        }
      />

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Weekly Completion Rate</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{completionRate}%</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Prev week: {prevCompletionRate}% ({completionRate - prevCompletionRate >= 0 ? '+' : ''}
            {completionRate - prevCompletionRate}%)
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Tasks This Week</div>
          <div className="text-2xl font-bold mt-1">
            {weekTasks.filter((t) => t.completed).length} / {weekTasks.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Completed / Total</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Study Hours This Week</div>
          <div className="text-2xl font-bold mt-1">{(weekStudyTotal / 60).toFixed(1)}h</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">From recorded focus sessions</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Active Weekly Targets</div>
          <div className="text-2xl font-bold mt-1">{state.weeklyTargets.length}</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">Auto-synced with linked tasks</div>
        </Card>
      </div>

      {/* 7-Day Grid (Monday - Sunday) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3 mb-6">
        {weekDays.map((day) => {
          const dayItems = weekTasks.filter((t) => t.scheduledDate === day.date);
          const isToday = day.date === todayStr;
          return (
            <Card key={day.date} className={`p-3.5 ${isToday ? 'border-red-500/50 ncc-red-glow' : ''}`}>
              <div className="flex items-center justify-between mb-2 pb-2 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-xs font-bold">{day.label}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{day.date}</div>
                </div>
                {isToday && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white font-semibold">Today</span>
                )}
              </div>
              <div className="space-y-1.5">
                {dayItems.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)] py-3 text-center">No tasks</p>
                ) : (
                  dayItems.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => toggleTaskComplete(t.id)}
                      className="p-2 rounded-lg bg-[var(--bg-elevated)] cursor-pointer flex items-start gap-1.5 text-xs"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      )}
                      <span className={t.completed ? 'line-through text-[var(--text-muted)]' : ''}>{t.title}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Weekly Targets & Study by Subject */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <h2 className="text-base font-semibold mb-4">Weekly Targets</h2>
            {state.weeklyTargets.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="w-6 h-6" />}
                title="No weekly targets yet"
                description="Add quantitative targets like 'Solve 15 Codeforces problems' or 'Complete 3 math chapters'."
                action={
                  <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
                    <Plus className="w-4 h-4" /> Create Target
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {state.weeklyTargets.map((wt) => {
                  const pct = Math.min(100, Math.round((wt.completedQuantity / Math.max(1, wt.targetQuantity)) * 100));
                  return (
                    <div key={wt.id} className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{wt.title}</span>
                          <PriorityBadge priority={wt.priority} />
                          <span className="text-xs text-[var(--text-muted)]">({wt.category})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              updateWeeklyTarget(wt.id, {
                                completedQuantity: Math.min(wt.targetQuantity, wt.completedQuantity + 1),
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-red-600/20 text-red-400 text-xs font-medium hover:bg-red-600/30"
                          >
                            +1 {wt.unit}
                          </button>
                          {pct < 100 && (
                            <button
                              onClick={() => handleCarryForward(wt.id)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              title="Carry forward to next week"
                            >
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteWeeklyTarget(wt.id)}
                            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-400"
                            aria-label="Delete target"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                        <span>
                          {wt.completedQuantity} / {wt.targetQuantity} {wt.unit}
                        </span>
                        <span>
                          {pct}% • Due {wt.deadline}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-card)] overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-semibold mb-3">Study Hours by Subject</h2>
            {studyBySubject.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-4">No focus sessions recorded this week.</p>
            ) : (
              <div className="space-y-2.5">
                {studyBySubject.map(([name, mins]) => (
                  <div key={name} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--bg-elevated)]">
                    <span className="font-medium">{name}</span>
                    <span className="text-red-400 font-semibold">{(mins / 60).toFixed(1)} hrs</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold mb-2">Weekly Review</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-3">
              Reflect on your wins, bottlenecks, and adjustments for next week.
            </p>
            <textarea
              rows={4}
              value={weeklyReviewText}
              onChange={(e) => setWeeklyReviewText(e.target.value)}
              placeholder="What went well this week? What needs adjustment?"
              className={inputCls}
            />
          </Card>
        </div>
      </div>

      {/* Add Weekly Target Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Weekly Target">
        <form onSubmit={handleCreateTarget} className="space-y-3">
          <div>
            <label className={labelCls}>Target Name *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solve 15 Codeforces problems"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Target Quantity</label>
              <input type="number" min={1} value={targetQty} onChange={(e) => setTargetQty(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Unit</label>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="problems / chapters / hrs" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Subject (Optional)</label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputCls}>
                <option value="">None</option>
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Parent Monthly Goal (Optional)</label>
              <select value={monthlyGoalId} onChange={(e) => setMonthlyGoalId(e.target.value)} className={inputCls}>
                <option value="">None</option>
                {state.monthlyGoals.map((mg) => (
                  <option key={mg.id} value={mg.id}>{mg.title}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Target
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
