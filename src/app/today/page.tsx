'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  GripVertical,
  LayoutGrid,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  ConfirmDialog,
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
import { generateSmartDailyPlan, SuggestedTaskBlock } from '@/lib/planner';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { Priority, Quadrant, Task } from '@/types';
import { addDaysToDateString, detectScheduleOverlap, formatTimeDisplay, timeToMinutes } from '@/lib/utils';

type TabView = 'schedule' | 'matrix' | 'smart';

const QUADRANTS: Array<{ id: Quadrant; title: string; subtitle: string; border: string }> = [
  { id: 'q1', title: '1. Urgent & Important', subtitle: 'Do first', border: 'border-red-500/40' },
  { id: 'q2', title: '2. Important, Not Urgent', subtitle: 'Schedule & focus', border: 'border-orange-500/30' },
  { id: 'q3', title: '3. Urgent, Not Important', subtitle: 'Delegate / minimize', border: 'border-yellow-500/30' },
  { id: 'q4', title: '4. Neither Urgent nor Important', subtitle: 'Eliminate / defer', border: 'border-zinc-500/30' },
];

export default function TodayPlannerPage() {
  const {
    state,
    loaded,
    todayStr,
    addTask,
    addTasksBulk,
    updateTask,
    deleteTask,
    duplicateTask,
    toggleTaskComplete,
    reorderTasks,
    moveUnfinishedToTomorrow,
  } = useCommandStore();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  React.useEffect(() => {
    setSelectedDate(todayStr);
  }, [todayStr]);
  const [tab, setTab] = useState<TabView>('schedule');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [overlapWarning, setOverlapWarning] = useState<Task | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Task form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Programming');
  const [subjectId, setSubjectId] = useState<string>('');
  const [weeklyTargetId, setWeeklyTargetId] = useState<string>('');
  const [monthlyGoalId, setMonthlyGoalId] = useState<string>('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [estimatedMinutes, setEstimatedMinutes] = useState('60');
  const [actualMinutes, setActualMinutes] = useState('0');
  const [priority, setPriority] = useState<Priority>('medium');
  const [quadrant, setQuadrant] = useState<Quadrant>('q2');
  const [notes, setNotes] = useState('');

  // Smart Planner state
  const [availHours, setAvailHours] = useState('6');
  const [prefStart, setPrefStart] = useState('08:00');
  const [prefEnd, setPrefEnd] = useState('22:00');
  const [suggestions, setSuggestions] = useState<SuggestedTaskBlock[]>([]);

  const dayTasks = useMemo(
    () =>
      state.tasks
        .filter((t) => t.scheduledDate === selectedDate)
        .sort((a, b) => a.sortOrder - b.sortOrder || (a.startTime || '99:99').localeCompare(b.startTime || '99:99')),
    [state.tasks, selectedDate]
  );

  const openNewModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setCategory('Programming');
    setSubjectId('');
    setWeeklyTargetId('');
    setMonthlyGoalId('');
    setStartTime('09:00');
    setEndTime('10:00');
    setEstimatedMinutes('60');
    setActualMinutes('0');
    setPriority('medium');
    setQuadrant('q2');
    setNotes('');
    setOverlapWarning(null);
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setCategory(task.category);
    setSubjectId(task.subjectId || '');
    setWeeklyTargetId(task.weeklyTargetId || '');
    setMonthlyGoalId(task.monthlyGoalId || '');
    setStartTime(task.startTime || '');
    setEndTime(task.endTime || '');
    setEstimatedMinutes(String(task.estimatedMinutes));
    setActualMinutes(String(task.actualMinutes));
    setPriority(task.priority);
    setQuadrant(task.quadrant);
    setNotes(task.notes || '');
    setOverlapWarning(null);
    setModalOpen(true);
  };

  const saveTaskForm = (ignoreOverlap = false) => {
    if (!title.trim()) return;
    const conflict = detectScheduleOverlap(state.tasks, {
      id: editingTask?.id,
      scheduledDate: selectedDate,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
    });
    if (conflict && !ignoreOverlap) {
      setOverlapWarning(conflict);
      return;
    }

    const subj = state.subjects.find((s) => s.id === subjectId);
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      subjectId: subjectId || undefined,
      subjectName: subj?.name,
      weeklyTargetId: weeklyTargetId || undefined,
      monthlyGoalId: monthlyGoalId || undefined,
      scheduledDate: selectedDate,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      estimatedMinutes: Math.max(5, Number(estimatedMinutes) || 60),
      actualMinutes: Math.max(0, Number(actualMinutes) || 0),
      priority,
      quadrant,
      status: editingTask?.completed ? ('completed' as const) : ('todo' as const),
      completed: editingTask?.completed ?? false,
      notes: notes.trim() || undefined,
    };

    if (editingTask) {
      updateTask(editingTask.id, payload);
      setToast('Task updated');
    } else {
      addTask(payload);
      setToast('Task added');
    }
    setOverlapWarning(null);
    setModalOpen(false);
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = state.scheduleTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    addTasksBulk(
      tpl.blocks.map((b) => ({
        title: b.title,
        description: b.description,
        category: b.category,
        scheduledDate: selectedDate,
        startTime: b.startTime,
        endTime: b.endTime,
        estimatedMinutes: Math.max(15, (timeToMinutes(b.endTime) ?? 60) - (timeToMinutes(b.startTime) ?? 0)),
        actualMinutes: 0,
        priority: b.priority,
        quadrant: b.priority === 'critical' || b.priority === 'high' ? 'q1' : 'q2',
        status: 'todo',
        completed: false,
      }))
    );
    setToast(`Applied "${tpl.name}" template to ${selectedDate}`);
  };

  const handleDropOnTask = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = dayTasks.map((t) => t.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    reorderTasks(ids);
    setDraggedId(null);
  };

  const handleGenerateSmartPlan = () => {
    const generated = generateSmartDailyPlan({
      targetDate: selectedDate,
      availableHours: Number(availHours) || 6,
      preferredStartTime: prefStart,
      preferredEndTime: prefEnd,
      existingTasks: dayTasks,
      allTasks: state.tasks,
      exams: state.exams,
      examTopics: state.examTopics,
      weeklyTargets: state.weeklyTargets,
    });
    setSuggestions(generated);
    if (generated.length === 0) {
      setToast('No pending tasks, exams, or targets found to schedule.');
    }
  };

  const handleApproveSmartPlan = () => {
    if (suggestions.length === 0) return;
    addTasksBulk(
      suggestions.map((s) => ({
        title: s.title,
        category: s.category,
        subjectId: s.subjectId,
        subjectName: s.subjectName,
        examId: s.examId,
        weeklyTargetId: s.weeklyTargetId,
        scheduledDate: s.scheduledDate,
        startTime: s.startTime,
        endTime: s.endTime,
        estimatedMinutes: s.estimatedMinutes,
        actualMinutes: 0,
        priority: s.priority,
        quadrant: s.priority === 'critical' || s.priority === 'high' ? 'q1' : 'q2',
        status: 'todo',
        completed: false,
      }))
    );
    setToast(`Added ${suggestions.length} smart-planned blocks to ${selectedDate}`);
    setSuggestions([]);
    setTab('schedule');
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
        title="Today Planner"
        subtitle={`Plan your day chronologically from wake-up to sleep • ${selectedDate}`}
        actions={
          <>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
              aria-label="Select date"
            />
            <button
              onClick={() => setSelectedDate(addDaysToDateString(todayStr, 1))}
              className={btnSecondaryCls}
            >
              <CalendarPlus className="w-4 h-4 text-red-400" />
              Plan Tomorrow
            </button>
            <button
              onClick={() => {
                const moved = moveUnfinishedToTomorrow(selectedDate);
                setToast(moved > 0 ? `Moved ${moved} unfinished task(s) to tomorrow` : 'No unfinished tasks to move');
              }}
              className={btnSecondaryCls}
            >
              <ArrowRight className="w-4 h-4" />
              Move Unfinished
            </button>
            <button onClick={openNewModal} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </>
        }
      />

      {/* View Tabs + Templates */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <button
            onClick={() => setTab('schedule')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              tab === 'schedule' ? 'bg-red-600 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" /> Daily Timeline
          </button>
          <button
            onClick={() => setTab('matrix')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              tab === 'matrix' ? 'bg-red-600 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Priority Matrix
          </button>
          <button
            onClick={() => setTab('smart')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              tab === 'smart' ? 'bg-red-600 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Smart Planner
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                handleApplyTemplate(e.target.value);
                e.target.value = '';
              }
            }}
            className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
            aria-label="Apply daily template"
          >
            <option value="" disabled>
              Apply Daily Template...
            </option>
            {state.scheduleTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: DAILY TIMELINE & TASKS */}
      {tab === 'schedule' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-3">
            {dayTasks.length === 0 ? (
              <EmptyState
                icon={<ListChecks className="w-6 h-6" />}
                title="No tasks scheduled for this day"
                description="Add a time-blocked task, apply a daily template, or run the Smart Planner."
                action={
                  <button onClick={openNewModal} className={btnPrimaryCls}>
                    <Plus className="w-4 h-4" /> Add First Task
                  </button>
                }
              />
            ) : (
              dayTasks.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setDraggedId(t.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnTask(t.id)}
                  className="ncc-card p-4 flex items-start gap-3"
                >
                  <div className="mt-1 cursor-grab text-[var(--text-muted)] hover:text-[var(--text-primary)]" title="Drag to reorder">
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <button
                    onClick={() => toggleTaskComplete(t.id)}
                    className="mt-0.5 text-red-500 shrink-0"
                    aria-label={`Toggle ${t.title}`}
                  >
                    {t.completed ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5 text-zinc-500" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-semibold text-sm ${t.completed ? 'line-through text-[var(--text-muted)]' : ''}`}>
                        {t.title}
                      </span>
                      <PriorityBadge priority={t.priority} />
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                        {t.category}
                      </span>
                    </div>
                    {t.description && (
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{t.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mt-2">
                      {t.startTime && (
                        <span>
                          {formatTimeDisplay(t.startTime, state.settings.timeFormat)}
                          {t.endTime ? ` – ${formatTimeDisplay(t.endTime, state.settings.timeFormat)}` : ''}
                        </span>
                      )}
                      <span>Est: {t.estimatedMinutes}m</span>
                      <span>Actual: {t.actualMinutes}m</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => duplicateTask(t.id)}
                      className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5"
                      title="Duplicate task"
                      aria-label="Duplicate task"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditModal(t)}
                      className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5"
                      title="Edit task"
                      aria-label="Edit task"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteId(t.id)}
                      className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-400 hover:bg-red-500/10"
                      title="Delete task"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Visual Daily Timeline */}
          <Card className="h-fit">
            <h2 className="text-sm font-semibold mb-3">Visual Daily Timeline</h2>
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {Array.from({ length: 18 }, (_, i) => i + 6).map((hour) => {
                const hourStr = `${String(hour).padStart(2, '0')}:00`;
                const slotTasks = dayTasks.filter((t) => {
                  if (!t.startTime) return false;
                  const h = Number(t.startTime.split(':')[0]);
                  return h === hour;
                });
                return (
                  <div key={hour} className="flex gap-3 items-start border-t border-[var(--border-subtle)] pt-2">
                    <span className="text-[11px] font-mono text-[var(--text-muted)] w-14 shrink-0">
                      {formatTimeDisplay(hourStr, state.settings.timeFormat)}
                    </span>
                    <div className="flex-1 space-y-1 min-h-[20px]">
                      {slotTasks.map((st) => (
                        <div
                          key={st.id}
                          onClick={() => openEditModal(st)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border ${
                            st.completed
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 line-through'
                              : 'bg-red-600/15 border-red-500/30 text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="font-medium truncate">{st.title}</div>
                          <div className="text-[10px] opacity-75">
                            {st.startTime} – {st.endTime || '?'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: EISENHOWER PRIORITY MATRIX */}
      {tab === 'matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUADRANTS.map((q) => {
            const qTasks = state.tasks.filter((t) => t.quadrant === q.id && !t.completed);
            return (
              <Card key={q.id} className={`border ${q.border}`}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold">{q.title}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">{q.subtitle}</p>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[var(--bg-elevated)]">
                    {qTasks.length}
                  </span>
                </div>
                {qTasks.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-6 text-center">No active tasks in this quadrant.</p>
                ) : (
                  <div className="space-y-2">
                    {qTasks.map((t) => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <button onClick={() => toggleTaskComplete(t.id)} aria-label={`Complete ${t.title}`}>
                            <Circle className="w-4 h-4 text-zinc-500 hover:text-red-400" />
                          </button>
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{t.title}</div>
                            <div className="text-[10px] text-[var(--text-muted)]">{t.category}</div>
                          </div>
                        </div>
                        <select
                          value={t.quadrant}
                          onChange={(e) => updateTask(t.id, { quadrant: e.target.value as Quadrant })}
                          aria-label={`Move ${t.title} quadrant`}
                          className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] px-2 py-1 text-[11px]"
                        >
                          <option value="q1">Q1: Urgent &amp; Imp</option>
                          <option value="q2">Q2: Imp, Not Urgent</option>
                          <option value="q3">Q3: Urgent, Not Imp</option>
                          <option value="q4">Q4: Neither</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 3: SMART DAILY PLANNING ASSISTANT */}
      {tab === 'smart' && (
        <Card>
          <div className="flex items-start gap-3 mb-5">
            <div className="p-2.5 rounded-xl bg-red-600/15 text-red-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Smart Daily Planning Assistant</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Deterministic planner that prioritizes approaching exams, unfinished tasks, and weekly targets while
                preserving existing commitments and inserting 15-minute breaks. Zero paid AI APIs required.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
            <div>
              <label className={labelCls}>Available Study Hours</label>
              <input type="number" min={1} max={16} value={availHours} onChange={(e) => setAvailHours(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Preferred Start</label>
              <input type="time" value={prefStart} onChange={(e) => setPrefStart(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Preferred End</label>
              <input type="time" value={prefEnd} onChange={(e) => setPrefEnd(e.target.value)} className={inputCls} />
            </div>
            <div className="flex items-end">
              <button onClick={handleGenerateSmartPlan} className={btnPrimaryCls + ' w-full'}>
                Generate Plan
              </button>
            </div>
          </div>

          {suggestions.length > 0 && (
            <div className="space-y-3 mt-4 pt-4 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Suggested Schedule ({suggestions.length} blocks)</h3>
                <button onClick={handleApproveSmartPlan} className={btnPrimaryCls}>
                  Approve &amp; Add to {selectedDate}
                </button>
              </div>
              {suggestions.map((s, idx) => (
                <div key={s.tempId} className="p-3 rounded-xl bg-[var(--bg-elevated)] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="flex-1 space-y-1">
                    <input
                      value={s.title}
                      onChange={(e) =>
                        setSuggestions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                        )
                      }
                      className={inputCls + ' font-medium'}
                    />
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {s.reason} • {s.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={s.startTime}
                      onChange={(e) =>
                        setSuggestions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, startTime: e.target.value } : item))
                        )
                      }
                      className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] px-2 py-1 text-xs"
                    />
                    <span className="text-xs">to</span>
                    <input
                      type="time"
                      value={s.endTime}
                      onChange={(e) =>
                        setSuggestions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, endTime: e.target.value } : item))
                        )
                      }
                      className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => setSuggestions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg"
                      aria-label="Remove suggestion"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Add / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Add Task'}
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          {overlapWarning && (
            <div className="p-3 rounded-xl bg-orange-500/15 border border-orange-500/40 text-xs text-orange-200 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 text-orange-400" />
                Schedule Overlap Detected
              </div>
              <p>
                Overlaps with <strong>{overlapWarning.title}</strong> ({overlapWarning.startTime} – {overlapWarning.endTime}).
              </p>
              <button
                type="button"
                onClick={() => saveTaskForm(true)}
                className="px-3 py-1 rounded-lg bg-orange-600 text-white font-medium"
              >
                Save Anyway
              </button>
            </div>
          )}

          <div>
            <label className={labelCls}>Task Title *</label>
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
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Subject (Optional)</label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputCls}>
                <option value="">None</option>
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Start Time</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End Time</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Est. (min)</label>
              <input type="number" min={5} value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Actual (min)</label>
              <input type="number" min={0} value={actualMinutes} onChange={(e) => setActualMinutes(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Eisenhower Quadrant</label>
              <select value={quadrant} onChange={(e) => setQuadrant(e.target.value as Quadrant)} className={inputCls}>
                <option value="q1">Q1: Urgent &amp; Important</option>
                <option value="q2">Q2: Important, Not Urgent</option>
                <option value="q3">Q3: Urgent, Not Important</option>
                <option value="q4">Q4: Neither</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Link Weekly Target</label>
              <select value={weeklyTargetId} onChange={(e) => setWeeklyTargetId(e.target.value)} className={inputCls}>
                <option value="">None</option>
                {state.weeklyTargets.map((wt) => (
                  <option key={wt.id} value={wt.id}>{wt.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Link Monthly Goal</label>
              <select value={monthlyGoalId} onChange={(e) => setMonthlyGoalId(e.target.value)} className={inputCls}>
                <option value="">None</option>
                {state.monthlyGoals.map((mg) => (
                  <option key={mg.id} value={mg.id}>{mg.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="button" onClick={() => saveTaskForm(false)} className={btnPrimaryCls}>
              {editingTask ? 'Update Task' : 'Save Task'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            deleteTask(deleteId);
            setToast('Task deleted');
          }
        }}
        title="Delete Task"
        message="Are you sure you want to delete this task? This action cannot be undone."
        confirmLabel="Delete"
      />
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
