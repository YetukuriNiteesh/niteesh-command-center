'use client';

import React, { useState } from 'react';
import { Archive, CheckCircle2, Circle, Plus, Target, Trash2 } from 'lucide-react';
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
import { GOAL_CATEGORIES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { GoalHorizon, Priority } from '@/types';
import { generateId } from '@/lib/utils';

const HORIZONS: Array<{ id: GoalHorizon | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'semester', label: 'Semester' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'long_term', label: 'Long-term' },
];

export default function GoalsPage() {
  const { state, loaded, addGoal, updateGoal, deleteGoal } = useCommandStore();
  const [horizonFilter, setHorizonFilter] = useState<GoalHorizon | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Academic');
  const [horizon, setHorizon] = useState<GoalHorizon>('semester');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<Priority>('high');
  const [milestonesInput, setMilestonesInput] = useState('');

  const filtered = state.goals.filter((g) => {
    if (!showArchived && g.status === 'archived') return false;
    if (showArchived && g.status !== 'archived') return false;
    if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
    return true;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const milestones = milestonesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((t) => ({ id: generateId(), title: t, completed: false }));

    addGoal({
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      horizon,
      deadline: deadline || undefined,
      milestones,
      priority,
      progress: 0,
      status: 'active',
      relatedTaskIds: [],
    });
    setTitle('');
    setDescription('');
    setMilestonesInput('');
    setModalOpen(false);
    setToast('Goal created');
  };

  const toggleMilestone = (goalId: string, msId: string) => {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    const nextMs = goal.milestones.map((m) => (m.id === msId ? { ...m, completed: !m.completed } : m));
    const done = nextMs.filter((m) => m.completed).length;
    const progress = nextMs.length > 0 ? Math.round((done / nextMs.length) * 100) : goal.progress;
    updateGoal(goalId, {
      milestones: nextMs,
      progress,
      status: progress >= 100 ? 'completed' : 'active',
    });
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
        title="Goal Management"
        subtitle="Hierarchical goals from daily objectives to long-term life & career vision"
        actions={
          <>
            <button onClick={() => setShowArchived((s) => !s)} className={btnSecondaryCls}>
              <Archive className="w-4 h-4" /> {showArchived ? 'Active Goals' : 'Archived'}
            </button>
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add Goal
            </button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 mb-6">
        {HORIZONS.map((h) => (
          <button
            key={h.id}
            onClick={() => setHorizonFilter(h.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
              horizonFilter === h.id
                ? 'bg-red-600 text-white'
                : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {h.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title={showArchived ? 'No archived goals' : 'No goals in this view'}
          description="Set clear academic, coding, career, health, or farming goals with milestones and deadlines."
          action={
            !showArchived ? (
              <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
                <Plus className="w-4 h-4" /> Add Goal
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((g) => (
            <Card key={g.id}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base">{g.title}</h3>
                    <PriorityBadge priority={g.priority} />
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {g.category} • {g.horizon.replace('_', '-')}
                    {g.deadline ? ` • Due ${g.deadline}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {g.status !== 'archived' && (
                    <button
                      onClick={() => {
                        updateGoal(g.id, { status: 'archived' });
                        setToast('Goal archived');
                      }}
                      className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      title="Archive goal"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => deleteGoal(g.id)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-red-400"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {g.description && <p className="text-xs text-[var(--text-secondary)] mb-3">{g.description}</p>}

              <div className="mb-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--text-secondary)]">Progress</span>
                  <span className="text-red-400 font-semibold">{g.progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${g.progress}%` }} />
                </div>
              </div>

              {g.milestones.length > 0 ? (
                <div className="space-y-1.5">
                  {g.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      onClick={() => toggleMilestone(g.id, ms.id)}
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
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={g.progress}
                    onChange={(e) =>
                      updateGoal(g.id, {
                        progress: Number(e.target.value),
                        status: Number(e.target.value) >= 100 ? 'completed' : 'active',
                      })
                    }
                    className="flex-1 accent-red-600"
                  />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Goal">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className={labelCls}>Title *</label>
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
              <label className={labelCls}>Horizon</label>
              <select value={horizon} onChange={(e) => setHorizon(e.target.value as GoalHorizon)} className={inputCls}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="semester">Semester</option>
                <option value="yearly">Yearly</option>
                <option value="long_term">Long-term</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Deadline</label>
              <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} />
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
          <div>
            <label className={labelCls}>Milestones (comma-separated)</label>
            <input value={milestonesInput} onChange={(e) => setMilestonesInput(e.target.value)} className={inputCls} />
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
