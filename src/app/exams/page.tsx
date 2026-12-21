'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, GraduationCap, Plus, Sparkles, Trash2 } from 'lucide-react';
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
import { EXAM_TYPES } from '@/lib/constants';
import { generateExamPrepPlan, SuggestedTaskBlock } from '@/lib/planner';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { Exam } from '@/types';
import { generateId, getExamPrepPercentage, getExamUrgency, getStudyMinutesForSessions } from '@/lib/utils';

export default function ExamsPage() {
  const {
    state,
    loaded,
    todayStr,
    addExam,
    updateExam,
    deleteExam,
    addExamTopic,
    updateExamTopic,
    deleteExamTopic,
    addTasksBulk,
  } = useCommandStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicHours, setNewTopicHours] = useState('1.5');
  const [mockTitle, setMockTitle] = useState('');
  const [mockScore, setMockScore] = useState('');
  const [mockTotal, setMockTotal] = useState('100');
  const [prepPlan, setPrepPlan] = useState<SuggestedTaskBlock[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Add exam form
  const [name, setName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examDate, setExamDate] = useState(todayStr);
  React.useEffect(() => {
    setExamDate(todayStr);
  }, [todayStr]);
  const [examTime, setExamTime] = useState('09:30');
  const [totalMarks, setTotalMarks] = useState('100');
  const [targetMarks, setTargetMarks] = useState('85');
  const [examType, setExamType] = useState<string>('End-semester');
  const [syllabusInput, setSyllabusInput] = useState('');
  const [notes, setNotes] = useState('');

  const sortedExams = useMemo(
    () =>
      [...state.exams].sort((a, b) => Number(a.completed) - Number(b.completed) || a.examDate.localeCompare(b.examDate)),
    [state.exams]
  );

  const activeExam: Exam | undefined = useMemo(
    () => sortedExams.find((e) => e.id === selectedExamId) || sortedExams[0],
    [sortedExams, selectedExamId]
  );

  const activeTopics = useMemo(
    () => (activeExam ? state.examTopics.filter((t) => t.examId === activeExam.id) : []),
    [state.examTopics, activeExam]
  );

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !examDate) return;
    const sub = state.subjects.find((s) => s.id === subjectId);
    const topics = syllabusInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const created = addExam(
      {
        subjectId: subjectId || undefined,
        name: name.trim(),
        subjectName: subjectName.trim() || sub?.name || 'General',
        examDate,
        examTime: examTime || undefined,
        totalMarks: Number(totalMarks) || 100,
        targetMarks: targetMarks ? Number(targetMarks) : undefined,
        examType,
        syllabus: syllabusInput.trim() || undefined,
        practiceQuestionsDone: 0,
        mockScores: [],
        weakTopics: [],
        notes: notes.trim() || undefined,
        completed: false,
      },
      topics
    );
    setSelectedExamId(created.id);
    setName('');
    setSubjectName('');
    setSyllabusInput('');
    setNotes('');
    setModalOpen(false);
    setToast('Exam added with countdown');
  };

  const handleGeneratePrepPlan = () => {
    if (!activeExam) return;
    const plan = generateExamPrepPlan({
      exam: activeExam,
      topics: state.examTopics,
      todayStr,
    });
    setPrepPlan(plan);
    if (plan.length === 0) {
      setToast('Add unfinished syllabus topics first to generate a preparation plan.');
    }
  };

  const handleApprovePrepPlan = () => {
    if (prepPlan.length === 0) return;
    addTasksBulk(
      prepPlan.map((p) => ({
        title: p.title,
        category: p.category,
        subjectId: p.subjectId,
        subjectName: p.subjectName,
        examId: p.examId,
        scheduledDate: p.scheduledDate,
        startTime: p.startTime,
        endTime: p.endTime,
        estimatedMinutes: p.estimatedMinutes,
        actualMinutes: 0,
        priority: p.priority,
        quadrant: 'q1',
        status: 'todo',
        completed: false,
      }))
    );
    setToast(`Added ${prepPlan.length} exam prep sessions to your schedule`);
    setPrepPlan([]);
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
        title="Exam Management System"
        subtitle="Live local-timezone countdowns, urgency alerts, syllabus checklists & prep planner"
        actions={
          <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" /> Add Exam
          </button>
        }
      />

      {sortedExams.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-6 h-6" />}
          title="No exams added yet"
          description="Add your upcoming mid-semester, end-semester, quiz, or coding contest dates to track countdowns and preparation."
          action={
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add First Exam
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Countdown Cards */}
          <div className="space-y-3">
            {sortedExams.map((exam) => {
              const urgency = getExamUrgency(exam, todayStr);
              const prepPct = getExamPrepPercentage(state.examTopics, exam.id);
              const isSelected = activeExam?.id === exam.id;
              return (
                <div
                  key={exam.id}
                  onClick={() => {
                    setSelectedExamId(exam.id);
                    setPrepPlan([]);
                  }}
                  className={`ncc-card p-4 cursor-pointer border ${
                    isSelected ? 'border-red-500 ncc-red-glow' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="font-bold text-sm">{exam.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {exam.subjectName} • {exam.examType}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {exam.examDate} {exam.examTime ? `at ${exam.examTime}` : ''}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${urgency.badgeClass}`}>
                      {urgency.label}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                    <span>Preparation</span>
                    <span>{prepPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${prepPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Exam Preparation Planner */}
          {activeExam && (
            <div className="lg:col-span-2 space-y-5">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-bold">{activeExam.name}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {activeExam.subjectName} • Total Marks: {activeExam.totalMarks}
                      {activeExam.targetMarks ? ` • Target: ${activeExam.targetMarks}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={handleGeneratePrepPlan} className={btnPrimaryCls + ' py-1.5 px-3 text-xs'}>
                      <Sparkles className="w-3.5 h-3.5" /> Generate Preparation Plan
                    </button>
                    <button
                      onClick={() => updateExam(activeExam.id, { completed: !activeExam.completed })}
                      className={btnSecondaryCls + ' py-1.5 px-3 text-xs'}
                    >
                      {activeExam.completed ? 'Reopen Exam' : 'Mark Completed'}
                    </button>
                    <button
                      onClick={() => {
                        deleteExam(activeExam.id);
                        setToast('Exam deleted');
                      }}
                      className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-red-400"
                      aria-label="Delete exam"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {activeExam.completed && (
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] mb-4 flex items-center gap-3">
                    <label className="text-xs font-medium">Actual Marks Obtained:</label>
                    <input
                      type="number"
                      value={activeExam.actualMarks ?? ''}
                      onChange={(e) =>
                        updateExam(activeExam.id, {
                          actualMarks: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-28 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] px-2.5 py-1 text-sm"
                    />
                    <span className="text-xs text-[var(--text-muted)]">/ {activeExam.totalMarks}</span>
                  </div>
                )}

                {/* Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Topics Done</div>
                    <div className="text-lg font-bold">
                      {activeTopics.filter((t) => t.completed).length} / {activeTopics.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Remaining Hours</div>
                    <div className="text-lg font-bold">
                      {activeTopics
                        .filter((t) => !t.completed)
                        .reduce((a, t) => a + t.estimatedHours, 0)
                        .toFixed(1)}
                      h
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Practice Qs</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-lg font-bold">{activeExam.practiceQuestionsDone}</span>
                      <button
                        onClick={() =>
                          updateExam(activeExam.id, {
                            practiceQuestionsDone: activeExam.practiceQuestionsDone + 1,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-red-600/20 text-red-400 text-xs"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Study Logged</div>
                    <div className="text-lg font-bold">
                      {(
                        getStudyMinutesForSessions(state.focusSessions, (s) => s.examId === activeExam.id) / 60
                      ).toFixed(1)}
                      h
                    </div>
                  </div>
                </div>

                {/* Generated Prep Plan Review */}
                {prepPlan.length > 0 && (
                  <div className="p-4 rounded-xl bg-red-600/10 border border-red-500/30 mb-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Generated Preparation Plan ({prepPlan.length} sessions)</h3>
                      <button onClick={handleApprovePrepPlan} className={btnPrimaryCls + ' py-1.5 px-3 text-xs'}>
                        Approve &amp; Add to Schedule
                      </button>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {prepPlan.map((p, idx) => (
                        <div key={p.tempId} className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-[var(--bg-card)] text-xs">
                          <input
                            value={p.title}
                            onChange={(e) =>
                              setPrepPlan((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                              )
                            }
                            className="flex-1 min-w-[180px] bg-transparent border-b border-[var(--border-subtle)] px-1 py-0.5"
                          />
                          <input
                            type="date"
                            value={p.scheduledDate}
                            onChange={(e) =>
                              setPrepPlan((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, scheduledDate: e.target.value } : item))
                              )
                            }
                            className="bg-[var(--bg-elevated)] rounded px-2 py-1"
                          />
                          <span>
                            {p.startTime}–{p.endTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Syllabus & Revision Checklist */}
                <div className="mb-5">
                  <h3 className="text-sm font-semibold mb-2">Syllabus &amp; Revision Checklist</h3>
                  <div className="flex gap-2 mb-3">
                    <input
                      value={newTopicTitle}
                      onChange={(e) => setNewTopicTitle(e.target.value)}
                      placeholder="Add syllabus topic..."
                      className={inputCls}
                    />
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={newTopicHours}
                      onChange={(e) => setNewTopicHours(e.target.value)}
                      className={inputCls + ' w-24'}
                      title="Estimated hours"
                    />
                    <button
                      onClick={() => {
                        if (!newTopicTitle.trim()) return;
                        addExamTopic(activeExam.id, newTopicTitle.trim(), Number(newTopicHours) || 1.5);
                        setNewTopicTitle('');
                      }}
                      className={btnPrimaryCls}
                    >
                      Add
                    </button>
                  </div>

                  {activeTopics.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No topics added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeTopics.map((topic) => (
                        <div
                          key={topic.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateExamTopic(topic.id, { completed: !topic.completed })}
                              aria-label={`Toggle ${topic.title}`}
                            >
                              {topic.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <Circle className="w-4 h-4 text-zinc-500" />
                              )}
                            </button>
                            <span className={topic.completed ? 'line-through text-[var(--text-muted)]' : 'font-medium'}>
                              {topic.title}
                            </span>
                            <span className="text-[var(--text-muted)]">({topic.estimatedHours}h)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateExamTopic(topic.id, { revised: !topic.revised })}
                              className={`px-2 py-0.5 rounded-full border ${
                                topic.revised
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                              }`}
                            >
                              {topic.revised ? 'Revised' : 'Mark Revised'}
                            </button>
                            <button
                              onClick={() => updateExamTopic(topic.id, { isWeak: !topic.isWeak })}
                              className={`px-2 py-0.5 rounded-full border ${
                                topic.isWeak
                                  ? 'bg-red-500/20 border-red-500/40 text-red-400'
                                  : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                              }`}
                            >
                              {topic.isWeak ? 'Weak Topic' : 'Flag Weak'}
                            </button>
                            <button
                              onClick={() => deleteExamTopic(topic.id)}
                              className="text-[var(--text-muted)] hover:text-red-400"
                              aria-label="Delete topic"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mock Test Scores */}
                <div>
                  <h3 className="text-sm font-semibold mb-2">Mock Test Scores</h3>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <input
                      value={mockTitle}
                      onChange={(e) => setMockTitle(e.target.value)}
                      placeholder="Mock test name"
                      className={inputCls + ' flex-1 min-w-[150px]'}
                    />
                    <input
                      type="number"
                      value={mockScore}
                      onChange={(e) => setMockScore(e.target.value)}
                      placeholder="Score"
                      className={inputCls + ' w-24'}
                    />
                    <input
                      type="number"
                      value={mockTotal}
                      onChange={(e) => setMockTotal(e.target.value)}
                      placeholder="Total"
                      className={inputCls + ' w-24'}
                    />
                    <button
                      onClick={() => {
                        if (!mockTitle.trim() || mockScore === '') return;
                        updateExam(activeExam.id, {
                          mockScores: [
                            ...activeExam.mockScores,
                            {
                              id: generateId(),
                              title: mockTitle.trim(),
                              score: Number(mockScore),
                              total: Number(mockTotal) || 100,
                              date: todayStr,
                            },
                          ],
                        });
                        setMockTitle('');
                        setMockScore('');
                      }}
                      className={btnSecondaryCls}
                    >
                      Log Score
                    </button>
                  </div>
                  {activeExam.mockScores.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {activeExam.mockScores.map((ms) => (
                        <div key={ms.id} className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] text-xs">
                          <strong>{ms.title}</strong>: {ms.score}/{ms.total} ({ms.date})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Add Exam Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Exam" maxWidth="max-w-xl">
        <form onSubmit={handleAddExam} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Exam Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Math End-Semester" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Subject</label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  const found = state.subjects.find((s) => s.id === e.target.value);
                  if (found) setSubjectName(found.name);
                }}
                className={inputCls}
              >
                <option value="">Custom Subject Name</option>
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {!subjectId && (
            <div>
              <label className={labelCls}>Subject Name *</label>
              <input
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g., Discrete Mathematics"
                className={inputCls}
              />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Exam Date *</label>
              <input type="date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Exam Time</label>
              <input type="time" value={examTime} onChange={(e) => setExamTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Total Marks</label>
              <input type="number" value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Target Marks</label>
              <input type="number" value={targetMarks} onChange={(e) => setTargetMarks(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Exam Type</label>
            <select value={examType} onChange={(e) => setExamType(e.target.value)} className={inputCls}>
              {EXAM_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Syllabus Topics (one per line)</label>
            <textarea
              rows={4}
              value={syllabusInput}
              onChange={(e) => setSyllabusInput(e.target.value)}
              placeholder={"Linear Algebra\nEigenvalues & Eigenvectors\nMultivariable Calculus"}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Exam
            </button>
          </div>
        </form>
      </Modal>

      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
