'use client';

import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  LoadingState,
  Modal,
  PageHeader,
  ToastBanner,
  btnPrimaryCls,
  btnSecondaryCls,
  inputCls,
  labelCls,
} from '@/components/ui/Primitives';
import { TASK_CATEGORIES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { addDaysToDateString, getWeekBounds } from '@/lib/utils';

type CalView = 'month' | 'week' | 'day';

interface CalEvent {
  id: string;
  sourceId: string;
  kind: 'task' | 'exam' | 'goal' | 'focus';
  title: string;
  date: string;
  time?: string;
  colorClass: string;
}

export default function CalendarPage() {
  const { state, loaded, todayStr, addTask, updateTask, deleteTask } = useCommandStore();
  const [view, setView] = useState<CalView>('month');
  const [anchorDate, setAnchorDate] = useState(todayStr);
  React.useEffect(() => {
    setAnchorDate(todayStr);
  }, [todayStr]);
  const [selectedEvent, setSelectedEvent] = useState<CalEvent | null>(null);
  const [newModalDate, setNewModalDate] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Programming');
  const [newTime, setNewTime] = useState('10:00');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const events = useMemo<CalEvent[]>(() => {
    const list: CalEvent[] = [];
    state.tasks.forEach((t) => {
      if (!t.scheduledDate) return;
      list.push({
        id: `t-${t.id}`,
        sourceId: t.id,
        kind: 'task',
        title: t.title,
        date: t.scheduledDate,
        time: t.startTime,
        colorClass: t.completed
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
          : 'bg-red-600/20 text-red-300 border-red-500/30',
      });
    });
    state.exams.forEach((e) => {
      list.push({
        id: `e-${e.id}`,
        sourceId: e.id,
        kind: 'exam',
        title: `Exam: ${e.name}`,
        date: e.examDate,
        time: e.examTime,
        colorClass: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
      });
    });
    state.goals.forEach((g) => {
      if (!g.deadline) return;
      list.push({
        id: `g-${g.id}`,
        sourceId: g.id,
        kind: 'goal',
        title: `Goal: ${g.title}`,
        date: g.deadline,
        colorClass: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
      });
    });
    state.focusSessions.forEach((fs) => {
      if (fs.mode === 'short_break' || fs.mode === 'long_break') return;
      list.push({
        id: `f-${fs.id}`,
        sourceId: fs.id,
        kind: 'focus',
        title: `Focus (${fs.actualMinutes}m)`,
        date: fs.sessionDate,
        colorClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      });
    });
    return list;
  }, [state.tasks, state.exams, state.goals, state.focusSessions]);

  const monthKey = anchorDate.slice(0, 7);
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstPad = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const weekBounds = getWeekBounds(anchorDate, state.settings.weekStartDay);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newModalDate) return;
    addTask({
      title: newTitle.trim(),
      category: newCategory,
      scheduledDate: newModalDate,
      startTime: newTime || undefined,
      estimatedMinutes: 60,
      actualMinutes: 0,
      priority: 'medium',
      quadrant: 'q2',
      status: 'todo',
      completed: false,
    });
    setNewTitle('');
    setNewModalDate(null);
    setToast('Event added to calendar');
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
        title="Calendar"
        subtitle="Unified view of tasks, exams, goals, deadlines, and focus sessions"
        actions={
          <>
            <div className="flex rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-1">
              {(['day', 'week', 'month'] as CalView[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${
                    view === v ? 'bg-red-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
            />
            <button onClick={() => setNewModalDate(anchorDate)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> New Event
            </button>
          </>
        }
      />

      {view === 'month' && (
        <Card>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[var(--text-secondary)] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: firstPad }, (_, i) => (
              <div key={`p-${i}`} className="min-h-[96px]" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const dateStr = `${monthKey}-${String(i + 1).padStart(2, '0')}`;
              const dayEvents = events.filter((ev) => ev.date === dateStr);
              const isToday = dateStr === todayStr;
              return (
                <div
                  key={dateStr}
                  onClick={() => setNewModalDate(dateStr)}
                  className={`min-h-[96px] p-2 rounded-xl border cursor-pointer transition ${
                    isToday
                      ? 'border-red-500 bg-red-600/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-red-500/30'
                  }`}
                >
                  <div className="text-xs font-bold mb-1">{i + 1}</div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                          setRescheduleDate(ev.date);
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] border truncate ${ev.colorClass}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-[var(--text-muted)]">+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {Array.from({ length: 7 }, (_, i) => {
            const dateStr = addDaysToDateString(weekBounds.startDate, i);
            const dayEvents = events.filter((ev) => ev.date === dateStr);
            return (
              <Card key={dateStr} className={dateStr === todayStr ? 'border-red-500' : ''}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-bold">{dateStr}</span>
                  <button onClick={() => setNewModalDate(dateStr)} className="text-red-400 text-xs">
                    +
                  </button>
                </div>
                <div className="space-y-1.5">
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => {
                        setSelectedEvent(ev);
                        setRescheduleDate(ev.date);
                      }}
                      className={`p-2 rounded-lg text-xs border cursor-pointer ${ev.colorClass}`}
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {view === 'day' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-red-500" /> {anchorDate}
            </h2>
            <button onClick={() => setNewModalDate(anchorDate)} className={btnSecondaryCls}>
              + Add Event
            </button>
          </div>
          <div className="space-y-2">
            {events.filter((ev) => ev.date === anchorDate).length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-6 text-center">No events on this date.</p>
            ) : (
              events
                .filter((ev) => ev.date === anchorDate)
                .map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => {
                      setSelectedEvent(ev);
                      setRescheduleDate(ev.date);
                    }}
                    className={`p-3 rounded-xl border cursor-pointer flex justify-between items-center ${ev.colorClass}`}
                  >
                    <span className="text-sm font-medium">{ev.title}</span>
                    {ev.time && <span className="text-xs font-mono">{ev.time}</span>}
                  </div>
                ))
            )}
          </div>
        </Card>
      )}

      {/* Event Details / Reschedule Modal */}
      <Modal open={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} title="Event Details">
        {selectedEvent && (
          <div className="space-y-4">
            <div>
              <div className="text-base font-bold">{selectedEvent.title}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">
                Type: {selectedEvent.kind.toUpperCase()} • Date: {selectedEvent.date}
                {selectedEvent.time ? ` • Time: ${selectedEvent.time}` : ''}
              </div>
            </div>

            {selectedEvent.kind === 'task' && (
              <>
                <div>
                  <label className={labelCls}>Reschedule Date</label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className={inputCls}
                    />
                    <button
                      onClick={() => {
                        updateTask(selectedEvent.sourceId, { scheduledDate: rescheduleDate });
                        setSelectedEvent(null);
                        setToast('Task rescheduled');
                      }}
                      className={btnPrimaryCls}
                    >
                      Reschedule
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      deleteTask(selectedEvent.sourceId);
                      setSelectedEvent(null);
                      setToast('Task deleted');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-red-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Task
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Create Event Modal */}
      <Modal open={Boolean(newModalDate)} onClose={() => setNewModalDate(null)} title={`Add Event (${newModalDate})`}>
        <form onSubmit={handleCreateEvent} className="space-y-3">
          <div>
            <label className={labelCls}>Title *</label>
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={inputCls}>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Start Time</label>
              <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewModalDate(null)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Add Event
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
