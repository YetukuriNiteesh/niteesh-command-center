'use client';

import React, { useMemo, useState } from 'react';
import { CalendarRange, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
  ToastBanner,
  btnPrimaryCls,
  btnSecondaryCls,
  inputCls,
  labelCls,
} from '@/components/ui/Primitives';
import { GOAL_CATEGORIES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { generateId, getStudyMinutesForSessions } from '@/lib/utils';

export default function MonthlyPlannerPage() {
  const { state, loaded, todayStr, addMonthlyGoal, updateMonthlyGoal, deleteMonthlyGoal, addWeeklyTarget } =
    useCommandStore();

  const [monthKey, setMonthKey] = useState(todayStr.slice(0, 7));
  React.useEffect(() => {
    setMonthKey(todayStr.slice(0, 7));
  }, [todayStr]);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Academic');
  const [targetHours, setTargetHours] = useState('60');
  const [deadline, setDeadline] = useState('');
  const [milestoneInput, setMilestoneInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const isCurrentMonth = monthKey === todayStr.slice(0, 7);
  const currentDay = Number(todayStr.slice(8, 10));
  const daysRemaining = isCurrentMonth ? Math.max(0, daysInMonth - currentDay) : 0;

  const monthGoals = useMemo(
    () => state.monthlyGoals.filter((mg) => mg.monthKey === monthKey && mg.status !== 'archived'),
    [state.monthlyGoals, monthKey]
  );

  const completedGoals = monthGoals.filter((g) => g.progress >= 100 || g.status === 'completed').length;
  const overdueGoals = monthGoals.filter(
    (g) => g.deadline && g.deadline < todayStr && g.progress < 100 && g.status !== 'completed'
  ).length;
  const pendingGoals = monthGoals.length - completedGoals;
  const avgProgress =
    monthGoals.length > 0 ? Math.round(monthGoals.reduce((a, g) => a + g.progress, 0) / monthGoals.length) : 0;

  const monthStudyHours =
    getStudyMinutesForSessions(state.focusSessions, (s) => s.sessionDate.startsWith(monthKey)) / 60;

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const milestones = milestoneInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((t) => ({ id: generateId(), title: t, completed: false }));

    addMonthlyGoal({
      title: title.trim(),
      description: description.trim() || undefined,
      monthKey,
      category,
      targetStudyHours: Math.max(0, Number(targetHours) || 0),
      deadline: deadline || undefined,
      milestones,
      subtasks: [],
      progress: 0,
      status: 'in_progress',
    });
    setTitle('');
    setDescription('');
    setMilestoneInput('');
    setModalOpen(false);
    setToast('Monthly goal created');
  };

  const toggleMilestone = (goalId: string, milestoneId: string) => {
    const goal = state.monthlyGoals.find((g) => g.id === goalId);
    if (!goal) return;
    const nextMilestones = goal.milestones.map((ms) =>
      ms.id === milestoneId ? { ...ms, completed: !ms.completed } : ms
    );
    const done = nextMilestones.filter((ms) => ms.completed).length;
    const progress = nextMilestones.length > 0 ? Math.round((done / nextMilestones.length) * 100) : goal.progress;
    updateMonthlyGoal(goalId, {
      milestones: nextMilestones,
      progress,
      status: progress >= 100 ? 'completed' : 'in_progress',
    });
  };

  const breakdownToWeekly = (goalId: string, goalTitle: string, cat: string) => {
    addWeeklyTarget({
      monthlyGoalId: goalId,
      title: `Weekly step: ${goalTitle}`,
      category: cat,
      startDate: todayStr,
      deadline: `${monthKey}-${String(daysInMonth).padStart(2, '0')}`,
      targetQuantity: 5,
      completedQuantity: 0,
      unit: 'tasks',
      priority: 'high',
      status: 'in_progress',
    });
    setToast('Created linked Weekly Target (Monthly Goal → Weekly Target → Daily Task)');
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
        title="Monthly Planner"
        subtitle={`Monthly Goal → Weekly Target → Daily Task synchronization • ${monthKey}`}
        actions={
          <>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
              aria-label="Select month"
            />
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add Monthly Goal
            </button>
          </>
        }
      />

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Month Progress</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{avgProgress}%</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Days Remaining</div>
          <div className="text-2xl font-bold mt-1">{daysRemaining}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Completed</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{completedGoals}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Pending / Overdue</div>
          <div className="text-2xl font-bold mt-1">
            {pendingGoals} <span className="text-sm text-red-400">({overdueGoals} late)</span>
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Study Hours</div>
          <div className="text-2xl font-bold mt-1">{monthStudyHours.toFixed(1)}h</div>
        </Card>
      </div>

      {/* Monthly Goals List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {monthGoals.length === 0 ? (
            <EmptyState
              icon={<CalendarRange className="w-6 h-6" />}
              title={`No goals set for ${monthKey}`}
              description="Create monthly objectives with milestones, study hour targets, and linked weekly targets."
              action={
                <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" /> Create Monthly Goal
                </button>
              }
            />
          ) : (
            monthGoals.map((mg) => {
              const linkedTargets = state.weeklyTargets.filter((wt) => wt.monthlyGoalId === mg.id);
              return (
                <Card key={mg.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold">{mg.title}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-red-600/15 text-red-400 border border-red-500/30">
                          {mg.category}
                        </span>
                      </div>
                      {mg.description && <p className="text-xs text-[var(--text-secondary)] mt-1">{mg.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => breakdownToWeekly(mg.id, mg.title, mg.category)}
                        className={btnSecondaryCls + ' py-1 px-2.5 text-xs'}
                      >
                        + Weekly Target
                      </button>
                      <button
                        onClick={() => deleteMonthlyGoal(mg.id)}
                        className="p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                        aria-label="Delete monthly goal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                      <span>Overall Progress</span>
                      <span className="text-red-400 font-semibold">{mg.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${mg.progress}%` }} />
                    </div>
                  </div>

                  {mg.milestones.length > 0 && (
                    <div className="space-y-1.5 mb-3">
                      <div className="text-xs font-semibold text-[var(--text-secondary)]">Milestones</div>
                      {mg.milestones.map((ms) => (
                        <button
                          key={ms.id}
                          onClick={() => toggleMilestone(mg.id, ms.id)}
                          className="w-full flex items-center gap-2 text-left text-xs p-2 rounded-lg bg-[var(--bg-elevated)]"
                        >
                          {ms.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-500 shrink-0" />
                          )}
                          <span className={ms.completed ? 'line-through text-[var(--text-muted)]' : ''}>{ms.title}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {linkedTargets.length > 0 && (
                    <div className="text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                      Linked Weekly Targets: {linkedTargets.map((wt) => wt.title).join(', ')}
                    </div>
                  )}

                  <div className="mt-3">
                    <label className={labelCls}>Monthly Reflection</label>
                    <textarea
                      rows={2}
                      value={mg.reflection || ''}
                      onChange={(e) => updateMonthlyGoal(mg.id, { reflection: e.target.value })}
                      placeholder="Notes or reflection on this monthly objective..."
                      className={inputCls}
                    />
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Mini Monthly Calendar */}
        <Card className="h-fit">
          <h2 className="text-sm font-semibold mb-3">Month Overview ({monthKey})</h2>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--text-muted)] mb-1">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={i}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }, (_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const dateStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
              const hasTasks = state.tasks.some((t) => t.scheduledDate === dateStr);
              const hasExam = state.exams.some((e) => e.examDate === dateStr);
              const isToday = dateStr === todayStr;
              return (
                <div
                  key={dayNum}
                  className={`p-1.5 rounded-lg text-center text-xs border ${
                    isToday
                      ? 'border-red-500 bg-red-600/20 font-bold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div>{dayNum}</div>
                  <div className="flex justify-center gap-0.5 mt-0.5 h-1.5">
                    {hasTasks && <span className="w-1 h-1 rounded-full bg-red-400" />}
                    {hasExam && <span className="w-1 h-1 rounded-full bg-orange-400" />}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Monthly Goal">
        <form onSubmit={handleCreateGoal} className="space-y-3">
          <div>
            <label className={labelCls}>Goal Title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Target Study Hours</label>
              <input type="number" min={0} value={targetHours} onChange={(e) => setTargetHours(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Deadline</label>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Milestones (comma-separated)</label>
            <input
              value={milestoneInput}
              onChange={(e) => setMilestoneInput(e.target.value)}
              placeholder="e.g., Finish DP sheet, Solve 40 problems, Revise graphs"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Goal
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
