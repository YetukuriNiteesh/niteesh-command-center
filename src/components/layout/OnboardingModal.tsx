'use client';

import React, { useState } from 'react';
import { Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from '@/components/ui/Primitives';
import { STARTER_SUBJECT_PRESETS } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { Check, Sparkles } from 'lucide-react';

export function OnboardingModal() {
  const { state, loaded, updateProfile, updateSettings, addSubject, addExam } = useCommandStore();
  const [semester, setSemester] = useState(state.profile.semester || 'Semester 1');
  const [dailyHours, setDailyHours] = useState(String(state.settings.dailyStudyTargetHours || 6));
  const [selectedPresets, setSelectedPresets] = useState<string[]>([
    'Mathematics',
    'Data Structures & Algorithms',
    'Java Programming',
    'C++ & STL',
  ]);
  const [examName, setExamName] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examDate, setExamDate] = useState('');

  if (!loaded || state.profile.onboardingCompleted) return null;

  const togglePreset = (name: string) => {
    setSelectedPresets((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ semester, onboardingCompleted: true });
    updateSettings({ dailyStudyTargetHours: Math.max(1, Number(dailyHours) || 6) });

    selectedPresets.forEach((name) => {
      const exists = state.subjects.some((s) => s.name === name);
      if (!exists) {
        const preset = STARTER_SUBJECT_PRESETS.find((p) => p.name === name);
        addSubject({
          name,
          code: preset?.code,
          semester,
          credits: preset?.credits ?? 4,
          topics: [],
          weakTopics: [],
          color: preset?.color ?? '#dc2626',
        });
      }
    });

    if (examName.trim() && examDate) {
      addExam({
        name: examName.trim(),
        subjectName: examSubject.trim() || selectedPresets[0] || 'General',
        examDate,
        totalMarks: 100,
        examType: 'Mid-semester',
        practiceQuestionsDone: 0,
        mockScores: [],
        weakTopics: [],
        completed: false,
      });
    }
  };

  const handleSkip = () => {
    updateProfile({ onboardingCompleted: true });
  };

  return (
    <Modal open={true} onClose={handleSkip} title="Welcome to Niteesh Command Center" maxWidth="max-w-xl">
      <form onSubmit={handleComplete} className="space-y-4">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-red-600/10 border border-red-500/20">
          <Sparkles className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Configure your B.Tech Computer Science semester, starter subjects, and daily study target.
            No fake tasks or fake analytics are preloaded—everything you see reflects your real work.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Current Semester</label>
            <input
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g., Semester 3"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Daily Study Target (Hours)</label>
            <input
              type="number"
              min={1}
              max={16}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Starter B.Tech CS Subjects (Optional)</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            {STARTER_SUBJECT_PRESETS.map((sub) => {
              const active = selectedPresets.includes(sub.name);
              return (
                <button
                  key={sub.name}
                  type="button"
                  onClick={() => togglePreset(sub.name)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-left text-xs font-medium transition ${
                    active
                      ? 'border-red-500/50 bg-red-600/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span>{sub.name}</span>
                  {active && <Check className="w-3.5 h-3.5 text-red-400" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <label className={labelCls}>Add an Upcoming Exam (Optional)</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Exam name"
              className={inputCls}
            />
            <input
              value={examSubject}
              onChange={(e) => setExamSubject(e.target.value)}
              placeholder="Subject"
              className={inputCls}
            />
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3">
          <button type="button" onClick={handleSkip} className={btnSecondaryCls}>
            Skip for now
          </button>
          <button type="submit" className={btnPrimaryCls}>
            Launch Command Center
          </button>
        </div>
      </form>
    </Modal>
  );
}
