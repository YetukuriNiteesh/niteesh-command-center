'use client';

import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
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
import { useCommandStore } from '@/lib/store/useCommandStore';
import { calculateStreakFromDates } from '@/lib/utils';

export default function HabitsPage() {
  const { state, loaded, todayStr, addHabit, updateHabit, deleteHabit, setHabitEntry } = useCommandStore();
  const [monthKey, setMonthKey] = useState(todayStr.slice(0, 7));
  React.useEffect(() => {
    setMonthKey(todayStr.slice(0, 7));
  }, [todayStr]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [habitType, setHabitType] = useState<'boolean' | 'quantity'>('boolean');
  const [targetValue, setTargetValue] = useState('1');
  const [unit, setUnit] = useState('times');
  const [toast, setToast] = useState<string | null>(null);

  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const activeHabits = useMemo(() => state.habits.filter((h) => !h.archived), [state.habits]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addHabit({
      name: name.trim(),
      habitType,
      targetValue: habitType === 'boolean' ? 1 : Math.max(1, Number(targetValue) || 1),
      unit: habitType === 'boolean' ? 'times' : unit.trim() || 'units',
      category: 'Personal',
      archived: false,
    });
    setName('');
    setModalOpen(false);
    setToast('Habit added');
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
        title="Habit Tracker"
        subtitle={`Monthly habit grid with streaks and consistency tracking • ${monthKey}`}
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
              <Plus className="w-4 h-4" /> Add Habit
            </button>
          </>
        }
      />

      {activeHabits.length === 0 ? (
        <EmptyState
          icon={<Flame className="w-6 h-6" />}
          title="No habits tracked yet"
          description="Create daily yes/no or quantity-based habits like 'Wake up on time', 'Solve coding problems', or 'Exercise'."
          action={
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Create First Habit
            </button>
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="text-left py-2 pr-4 font-semibold sticky left-0 bg-[var(--bg-card)] z-10 min-w-[180px]">
                  Habit
                </th>
                <th className="px-2 py-2 text-center">Streak</th>
                <th className="px-2 py-2 text-center">Best</th>
                <th className="px-2 py-2 text-center">Month %</th>
                {dayNumbers.map((d) => (
                  <th key={d} className="px-1 py-2 text-center font-mono text-[10px]">
                    {d}
                  </th>
                ))}
                <th className="pl-2 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {activeHabits.map((habit) => {
                const doneDates = new Set(
                  state.habitEntries
                    .filter((e) => e.habitId === habit.id && e.completed)
                    .map((e) => e.entryDate)
                );
                const streak = calculateStreakFromDates(doneDates, todayStr);
                const monthDoneCount = dayNumbers.filter((d) => {
                  const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
                  return doneDates.has(dateStr);
                }).length;
                const monthPct = Math.round((monthDoneCount / daysInMonth) * 100);

                return (
                  <tr key={habit.id}>
                    <td className="py-3 pr-4 sticky left-0 bg-[var(--bg-card)] z-10">
                      <div className="font-semibold text-[var(--text-primary)]">{habit.name}</div>
                      {habit.habitType === 'quantity' && (
                        <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                          Target:
                          <input
                            type="number"
                            min={1}
                            value={habit.targetValue}
                            onChange={(e) =>
                              updateHabit(habit.id, { targetValue: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-12 bg-[var(--bg-elevated)] rounded px-1 py-0.5 text-center"
                          />
                          {habit.unit}
                        </div>
                      )}
                    </td>
                    <td className="px-2 text-center font-bold text-red-400">{streak.current}d</td>
                    <td className="px-2 text-center text-[var(--text-secondary)]">{streak.best}d</td>
                    <td className="px-2 text-center font-semibold">{monthPct}%</td>
                    {dayNumbers.map((d) => {
                      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
                      const entry = state.habitEntries.find(
                        (e) => e.habitId === habit.id && e.entryDate === dateStr
                      );
                      const isDone = Boolean(entry?.completed);
                      return (
                        <td key={d} className="p-0.5 text-center">
                          {habit.habitType === 'boolean' ? (
                            <button
                              onClick={() => setHabitEntry(habit.id, dateStr, isDone ? 0 : 1, !isDone)}
                              aria-label={`${habit.name} on ${dateStr}`}
                              className={`w-6 h-6 rounded-md flex items-center justify-center transition ${
                                isDone
                                  ? 'bg-red-600 text-white'
                                  : 'bg-[var(--bg-elevated)] text-transparent hover:border hover:border-red-500/40'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              value={entry?.value ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setHabitEntry(habit.id, dateStr, val, val >= habit.targetValue);
                              }}
                              className={`w-8 h-6 rounded text-center text-[10px] border ${
                                isDone
                                  ? 'bg-red-600/25 border-red-500/50 text-red-200'
                                  : 'bg-[var(--bg-elevated)] border-transparent'
                              }`}
                            />
                          )}
                        </td>
                      );
                    })}
                    <td className="pl-2 text-right">
                      <button
                        onClick={() => deleteHabit(habit.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-red-400"
                        aria-label={`Delete ${habit.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Habit">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className={labelCls}>Habit Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Wake up on time" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Habit Type</label>
            <select value={habitType} onChange={(e) => setHabitType(e.target.value as 'boolean' | 'quantity')} className={inputCls}>
              <option value="boolean">Yes / No Check-in</option>
              <option value="quantity">Quantity-based (e.g., problems, pages, minutes)</option>
            </select>
          </div>
          {habitType === 'quantity' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Daily Target</label>
                <input type="number" min={1} value={targetValue} onChange={(e) => setTargetValue(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Unit</label>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pages / problems" className={inputCls} />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Habit
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
