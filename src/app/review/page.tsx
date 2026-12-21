'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BookCheck, Save } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, LoadingState, PageHeader, ToastBanner, btnPrimaryCls, inputCls, labelCls } from '@/components/ui/Primitives';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { calculateProductivityScore, getStudyMinutesForSessions } from '@/lib/utils';

export default function DailyReviewPage() {
  const { state, loaded, todayStr, upsertDailyReview } = useCommandStore();
  const [reviewDate, setReviewDate] = useState(todayStr);
  useEffect(() => {
    setReviewDate(todayStr);
  }, [todayStr]);

  const [completedSummary, setCompletedSummary] = useState('');
  const [incompleteSummary, setIncompleteSummary] = useState('');
  const [learned, setLearned] = useState('');
  const [distractions, setDistractions] = useState('');
  const [improveTomorrow, setImproveTomorrow] = useState('');
  const [tomorrowMit, setTomorrowMit] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const dayTasks = useMemo(
    () => state.tasks.filter((t) => t.scheduledDate === reviewDate),
    [state.tasks, reviewDate]
  );
  const completedCount = dayTasks.filter((t) => t.completed).length;
  const studyMins = getStudyMinutesForSessions(state.focusSessions, (s) => s.sessionDate === reviewDate);
  const focusCount = state.focusSessions.filter(
    (s) => s.sessionDate === reviewDate && s.mode !== 'short_break' && s.mode !== 'long_break'
  ).length;
  const codingCount = state.codingProblems.filter((c) => c.dateSolved === reviewDate).length;
  const activeHabits = state.habits.filter((h) => !h.archived);
  const habitDone = activeHabits.filter((h) =>
    state.habitEntries.some((e) => e.habitId === h.id && e.entryDate === reviewDate && e.completed)
  ).length;

  const prod = calculateProductivityScore({
    todayTasks: dayTasks,
    todayStudyMinutes: studyMins,
    dailyTargetHours: state.settings.dailyStudyTargetHours,
    habits: state.habits,
    habitEntries: state.habitEntries,
    todayStr: reviewDate,
  });

  useEffect(() => {
    const existing = state.dailyReviews.find((r) => r.reviewDate === reviewDate);
    if (existing) {
      setCompletedSummary(existing.completedSummary);
      setIncompleteSummary(existing.incompleteSummary);
      setLearned(existing.learned);
      setDistractions(existing.distractions);
      setImproveTomorrow(existing.improveTomorrow);
      setTomorrowMit(existing.tomorrowMit);
    } else {
      setCompletedSummary('');
      setIncompleteSummary('');
      setLearned('');
      setDistractions('');
      setImproveTomorrow('');
      setTomorrowMit('');
    }
  }, [reviewDate, state.dailyReviews]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    upsertDailyReview({
      reviewDate,
      completedSummary,
      incompleteSummary,
      learned,
      distractions,
      improveTomorrow,
      tomorrowMit,
      productivityScore: prod.score,
    });
    setToast(`Daily review saved for ${reviewDate}`);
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
        title="Daily Review"
        subtitle="End-of-day reflection with automatic daily metrics"
        actions={
          <input
            type="date"
            value={reviewDate}
            onChange={(e) => setReviewDate(e.target.value)}
            className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
        }
      />

      {/* Auto-computed Daily Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-6">
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Tasks Done</div>
          <div className="text-xl font-bold mt-0.5">
            {completedCount}/{dayTasks.length}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Study Hours</div>
          <div className="text-xl font-bold mt-0.5">{(studyMins / 60).toFixed(1)}h</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Focus Sessions</div>
          <div className="text-xl font-bold mt-0.5">{focusCount}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Coding Solved</div>
          <div className="text-xl font-bold mt-0.5">{codingCount}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Habits</div>
          <div className="text-xl font-bold mt-0.5">
            {habitDone}/{activeHabits.length}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Score</div>
          <div className="text-xl font-bold text-red-400 mt-0.5">{prod.score}/100</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-2">
          <Card className="space-y-4">
            <div>
              <label className={labelCls}>What did I complete today?</label>
              <textarea rows={2} value={completedSummary} onChange={(e) => setCompletedSummary(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>What did I not complete?</label>
              <textarea rows={2} value={incompleteSummary} onChange={(e) => setIncompleteSummary(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>What did I learn?</label>
              <textarea rows={2} value={learned} onChange={(e) => setLearned(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>What distracted me?</label>
              <textarea rows={2} value={distractions} onChange={(e) => setDistractions(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>What should I improve tomorrow?</label>
              <textarea rows={2} value={improveTomorrow} onChange={(e) => setImproveTomorrow(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>What is tomorrow&apos;s most important task (MIT)?</label>
              <input value={tomorrowMit} onChange={(e) => setTomorrowMit(e.target.value)} className={inputCls} />
            </div>
            <div className="flex justify-end">
              <button type="submit" className={btnPrimaryCls}>
                <Save className="w-4 h-4" /> Save Daily Review
              </button>
            </div>
          </Card>
        </form>

        <Card className="h-fit">
          <h2 className="text-sm font-semibold flex items-center gap-2 mb-3">
            <BookCheck className="w-4 h-4 text-red-500" /> Previous Reviews
          </h2>
          {state.dailyReviews.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No saved reviews yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {state.dailyReviews.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setReviewDate(r.reviewDate)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    r.reviewDate === reviewDate
                      ? 'border-red-500 bg-red-600/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{r.reviewDate}</span>
                    <span className="text-red-400">{r.productivityScore}/100</span>
                  </div>
                  {r.tomorrowMit && (
                    <div className="text-[11px] text-[var(--text-secondary)] truncate mt-1">
                      MIT: {r.tomorrowMit}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
