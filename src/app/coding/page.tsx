'use client';

import React, { useMemo, useState } from 'react';
import { Code2, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { CODING_PLATFORMS, CODING_TOPICS } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { addDaysToDateString, calculateStreakFromDates, getWeekBounds } from '@/lib/utils';

export default function CodingPracticePage() {
  const { state, loaded, todayStr, addCodingProblem, updateCodingProblem, deleteCodingProblem } = useCommandStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [filterRevision, setFilterRevision] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [problemName, setProblemName] = useState('');
  const [problemUrl, setProblemUrl] = useState('');
  const [platform, setPlatform] = useState<string>('Codeforces');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [rating, setRating] = useState('');
  const [topic, setTopic] = useState<string>('Arrays');
  const [dateSolved, setDateSolved] = useState(todayStr);
  React.useEffect(() => {
    setDateSolved(todayStr);
  }, [todayStr]);
  const [timeTaken, setTimeTaken] = useState('30');
  const [independently, setIndependently] = useState(true);
  const [needsRevision, setNeedsRevision] = useState(false);
  const [notes, setNotes] = useState('');

  const weekBounds = getWeekBounds(todayStr, state.settings.weekStartDay);
  const monthPrefix = todayStr.slice(0, 7);

  const solvedToday = state.codingProblems.filter((p) => p.dateSolved === todayStr).length;
  const solvedWeek = state.codingProblems.filter(
    (p) => p.dateSolved >= weekBounds.startDate && p.dateSolved <= weekBounds.endDate
  ).length;
  const solvedMonth = state.codingProblems.filter((p) => p.dateSolved.startsWith(monthPrefix)).length;
  const revisionCount = state.codingProblems.filter((p) => p.needsRevision).length;

  const codingStreak = useMemo(() => {
    const dates = new Set(state.codingProblems.map((p) => p.dateSolved));
    return calculateStreakFromDates(dates, todayStr);
  }, [state.codingProblems, todayStr]);

  // 16-week GitHub-style heatmap (112 days)
  const heatmapDays = useMemo(() => {
    const counts = new Map<string, number>();
    state.codingProblems.forEach((p) => {
      counts.set(p.dateSolved, (counts.get(p.dateSolved) || 0) + 1);
    });
    return Array.from({ length: 112 }, (_, idx) => {
      const date = addDaysToDateString(todayStr, -(111 - idx));
      return { date, count: counts.get(date) || 0 };
    });
  }, [state.codingProblems, todayStr]);

  const topicDist = useMemo(() => {
    const map = new Map<string, number>();
    state.codingProblems.forEach((p) => map.set(p.topic, (map.get(p.topic) || 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.codingProblems]);

  const diffDist = useMemo(() => {
    return {
      Easy: state.codingProblems.filter((p) => p.difficulty === 'Easy').length,
      Medium: state.codingProblems.filter((p) => p.difficulty === 'Medium').length,
      Hard: state.codingProblems.filter((p) => p.difficulty === 'Hard').length,
    };
  }, [state.codingProblems]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!problemName.trim()) return;
    addCodingProblem({
      problemName: problemName.trim(),
      problemUrl: problemUrl.trim() || undefined,
      platform,
      difficulty,
      rating: rating ? Number(rating) : undefined,
      topic,
      dateSolved: dateSolved || todayStr,
      timeTakenMinutes: Math.max(1, Number(timeTaken) || 30),
      solvedIndependently: independently,
      needsRevision,
      notes: notes.trim() || undefined,
    });
    setProblemName('');
    setProblemUrl('');
    setRating('');
    setNotes('');
    setModalOpen(false);
    setToast('Coding problem logged');
  };

  const displayedProblems = filterRevision
    ? state.codingProblems.filter((p) => p.needsRevision)
    : state.codingProblems;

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
        title="Coding Practice Tracker"
        subtitle="Manual problem logging for Codeforces, LeetCode, HackerRank & CodeChef (no fake auto-sync)"
        actions={
          <>
            <button
              onClick={() => setFilterRevision((f) => !f)}
              className={btnSecondaryCls + (filterRevision ? ' border-red-500 text-red-400' : '')}
            >
              <RefreshCw className="w-4 h-4" />
              Needs Revision ({revisionCount})
            </button>
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Log Problem
            </button>
          </>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Solved Today</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{solvedToday}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">This Week</div>
          <div className="text-2xl font-bold mt-1">{solvedWeek}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">This Month</div>
          <div className="text-2xl font-bold mt-1">{solvedMonth}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Total Solved</div>
          <div className="text-2xl font-bold mt-1">{state.codingProblems.length}</div>
        </Card>
        <Card>
          <div className="text-xs text-[var(--text-secondary)]">Coding Streak</div>
          <div className="text-2xl font-bold text-orange-400 mt-1">{codingStreak.current}d</div>
        </Card>
      </div>

      {/* Heatmap + Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">16-Week Practice Heatmap</h2>
            <span className="text-[11px] text-[var(--text-muted)]">Based on logged solve dates</span>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-2">
            {heatmapDays.map((d) => (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} problem(s)`}
                className={`w-3.5 h-3.5 rounded-sm ${
                  d.count === 0
                    ? 'bg-[var(--bg-elevated)]'
                    : d.count === 1
                      ? 'bg-red-900/70'
                      : d.count === 2
                        ? 'bg-red-700'
                        : 'bg-red-500'
                }`}
              />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold mb-3">Difficulty &amp; Top Topics</h2>
          <div className="grid grid-cols-3 gap-2 text-center mb-4">
            <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-sm font-bold text-emerald-400">{diffDist.Easy}</div>
              <div className="text-[10px] text-[var(--text-secondary)]">Easy</div>
            </div>
            <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-sm font-bold text-yellow-400">{diffDist.Medium}</div>
              <div className="text-[10px] text-[var(--text-secondary)]">Medium</div>
            </div>
            <div className="p-2 rounded-xl bg-[var(--bg-elevated)]">
              <div className="text-sm font-bold text-red-400">{diffDist.Hard}</div>
              <div className="text-[10px] text-[var(--text-secondary)]">Hard</div>
            </div>
          </div>
          <div className="space-y-1.5 max-h-28 overflow-y-auto">
            {topicDist.slice(0, 5).map(([t, count]) => (
              <div key={t} className="flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">{t}</span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Problem List */}
      {displayedProblems.length === 0 ? (
        <EmptyState
          icon={<Code2 className="w-6 h-6" />}
          title="No coding problems logged yet"
          description="Log problems you solve on Codeforces, LeetCode, or other platforms to build your streak and revision queue."
          action={
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Log First Problem
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {displayedProblems.map((p) => (
            <Card key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm">{p.problemName}</span>
                  {p.problemUrl && (
                    <a
                      href={p.problemUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-red-400 hover:underline inline-flex items-center gap-1 text-xs"
                    >
                      Link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-elevated)]">{p.platform}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-red-600/15 text-red-400">{p.topic}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {p.difficulty}
                    {p.rating ? ` (${p.rating})` : ''}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Solved {p.dateSolved} • {p.timeTakenMinutes} min •{' '}
                  {p.solvedIndependently ? 'Independent' : 'With editorial/help'}
                </div>
                {p.notes && <p className="text-xs text-[var(--text-muted)] mt-1">{p.notes}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => updateCodingProblem(p.id, { needsRevision: !p.needsRevision })}
                  className={`px-2.5 py-1 rounded-lg text-xs border ${
                    p.needsRevision
                      ? 'bg-orange-500/20 border-orange-500/40 text-orange-300'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.needsRevision ? 'Needs Revision' : 'Mark Revision'}
                </button>
                <button
                  onClick={() => deleteCodingProblem(p.id)}
                  className="p-1.5 text-[var(--text-muted)] hover:text-red-400"
                  aria-label="Delete coding problem"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Coding Problem" maxWidth="max-w-xl">
        <form onSubmit={handleAdd} className="space-y-3">
          <div>
            <label className={labelCls}>Problem Name *</label>
            <input required value={problemName} onChange={(e) => setProblemName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Problem URL</label>
            <input type="url" value={problemUrl} onChange={(e) => setProblemUrl(e.target.value)} placeholder="https://codeforces.com/..." className={inputCls} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Platform</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={inputCls}>
                {CODING_PLATFORMS.map((pl) => (
                  <option key={pl} value={pl}>{pl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')} className={inputCls}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Rating (Optional)</label>
              <input type="number" value={rating} onChange={(e) => setRating(e.target.value)} placeholder="1400" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Topic</label>
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={inputCls}>
                {CODING_TOPICS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Date Solved</label>
              <input type="date" value={dateSolved} onChange={(e) => setDateSolved(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Time (min)</label>
              <input type="number" min={1} value={timeTaken} onChange={(e) => setTimeTaken(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={independently} onChange={(e) => setIndependently(e.target.checked)} />
              Solved independently
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={needsRevision} onChange={(e) => setNeedsRevision(e.target.checked)} />
              Flag for revision
            </label>
          </div>
          <div>
            <label className={labelCls}>Personal Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Problem
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
