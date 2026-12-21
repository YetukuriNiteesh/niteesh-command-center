'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal, btnPrimaryCls, inputCls, labelCls } from '@/components/ui/Primitives';
import { useCommandStore } from '@/lib/store/useCommandStore';
import {
  CODING_PLATFORMS,
  CODING_TOPICS,
  EXAM_TYPES,
  GOAL_CATEGORIES,
  NOTE_CATEGORIES,
  TASK_CATEGORIES,
} from '@/lib/constants';
import { GoalHorizon, Priority } from '@/types';

type QuickType = 'task' | 'exam' | 'goal' | 'note' | 'coding' | 'habit' | 'session';

export function QuickAddModal({
  open,
  onClose,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}) {
  const { addTask, addExam, addGoal, addNote, addCodingProblem, addHabit, todayStr, state } = useCommandStore();
  const router = useRouter();
  const [kind, setKind] = useState<QuickType>('task');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Programming');
  const [dateVal, setDateVal] = useState(todayStr);
  const [priority, setPriority] = useState<Priority>('medium');
  const [extraText, setExtraText] = useState('');
  const [platform, setPlatform] = useState<string>('Codeforces');
  const [topic, setTopic] = useState<string>('Arrays');
  const [horizon, setHorizon] = useState<GoalHorizon>('monthly');
  const [examType, setExamType] = useState<string>('Mid-semester');

  const reset = () => {
    setTitle('');
    setExtraText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kind === 'session') {
      onClose();
      router.push('/focus');
      return;
    }
    if (!title.trim()) return;

    if (kind === 'task') {
      addTask({
        title: title.trim(),
        category,
        scheduledDate: dateVal || todayStr,
        estimatedMinutes: 60,
        actualMinutes: 0,
        priority,
        quadrant: priority === 'critical' || priority === 'high' ? 'q1' : 'q2',
        status: 'todo',
        completed: false,
      });
      onNotify('Task added');
    } else if (kind === 'exam') {
      addExam({
        name: title.trim(),
        subjectName: extraText.trim() || state.subjects[0]?.name || 'General',
        examDate: dateVal || todayStr,
        totalMarks: 100,
        examType,
        practiceQuestionsDone: 0,
        mockScores: [],
        weakTopics: [],
        completed: false,
      });
      onNotify('Exam added');
    } else if (kind === 'goal') {
      addGoal({
        title: title.trim(),
        category: GOAL_CATEGORIES.includes(category as (typeof GOAL_CATEGORIES)[number]) ? category : 'Academic',
        horizon,
        deadline: dateVal || undefined,
        milestones: [],
        priority,
        progress: 0,
        status: 'active',
        relatedTaskIds: [],
      });
      onNotify('Goal added');
    } else if (kind === 'note') {
      addNote({
        title: title.trim(),
        content: extraText,
        category: NOTE_CATEGORIES.includes(category as (typeof NOTE_CATEGORIES)[number]) ? category : 'Study notes',
        tags: [],
        pinned: false,
      });
      onNotify('Note saved');
    } else if (kind === 'coding') {
      addCodingProblem({
        problemName: title.trim(),
        platform,
        difficulty: 'Medium',
        topic,
        dateSolved: dateVal || todayStr,
        timeTakenMinutes: 30,
        solvedIndependently: true,
        needsRevision: false,
        notes: extraText || undefined,
      });
      onNotify('Coding problem logged');
    } else if (kind === 'habit') {
      addHabit({
        name: title.trim(),
        habitType: 'boolean',
        targetValue: 1,
        unit: 'times',
        category: 'Personal',
        archived: false,
      });
      onNotify('Habit created');
    }

    reset();
    onClose();
  };

  const tabs: Array<{ id: QuickType; label: string }> = [
    { id: 'task', label: 'Task' },
    { id: 'exam', label: 'Exam' },
    { id: 'goal', label: 'Goal' },
    { id: 'note', label: 'Note' },
    { id: 'coding', label: 'Coding' },
    { id: 'habit', label: 'Habit' },
    { id: 'session', label: 'Focus' },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Quick Add">
      <div className="flex flex-wrap gap-1.5 mb-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setKind(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              kind === t.id
                ? 'bg-red-600 text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {kind === 'session' ? (
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Launch the distraction-free Focus Mode timer to select your subject, task, and session objective.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push('/focus');
            }}
            className={btnPrimaryCls + ' w-full'}
          >
            Open Focus Mode
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={labelCls}>
              {kind === 'coding' ? 'Problem Name' : kind === 'habit' ? 'Habit Name' : 'Title'}
            </label>
            <input
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Enter ${kind} title...`}
              className={inputCls}
            />
          </div>

          {kind === 'task' && (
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
          )}

          {kind === 'exam' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Subject</label>
                <input
                  value={extraText}
                  onChange={(e) => setExtraText(e.target.value)}
                  placeholder="e.g., Mathematics"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Exam Type</label>
                <select value={examType} onChange={(e) => setExamType(e.target.value)} className={inputCls}>
                  {EXAM_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {kind === 'goal' && (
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
          )}

          {kind === 'note' && (
            <>
              <div>
                <label className={labelCls}>Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                  {NOTE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Content (Markdown supported)</label>
                <textarea
                  rows={3}
                  value={extraText}
                  onChange={(e) => setExtraText(e.target.value)}
                  placeholder="Write your note..."
                  className={inputCls}
                />
              </div>
            </>
          )}

          {kind === 'coding' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Platform</label>
                <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={inputCls}>
                  {CODING_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Topic</label>
                <select value={topic} onChange={(e) => setTopic(e.target.value)} className={inputCls}>
                  {CODING_TOPICS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(kind === 'task' || kind === 'exam' || kind === 'goal' || kind === 'coding') && (
            <div>
              <label className={labelCls}>
                {kind === 'exam' ? 'Exam Date' : kind === 'goal' ? 'Deadline' : 'Date'}
              </label>
              <input type="date" value={dateVal} onChange={(e) => setDateVal(e.target.value)} className={inputCls} />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-[var(--text-secondary)]">
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
