'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Maximize2, Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, LoadingState, PageHeader, ToastBanner, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from '@/components/ui/Primitives';
import { useCommandStore } from '@/lib/store/useCommandStore';
import { getStudyMinutesForSessions, getWeekBounds } from '@/lib/utils';

type TimerMode = 'pomodoro' | 'short_break' | 'long_break' | 'deep_work' | 'custom';

const MODE_PRESETS: Record<TimerMode, { label: string; minutes: number }> = {
  pomodoro: { label: 'Pomodoro', minutes: 25 },
  short_break: { label: 'Short Break', minutes: 5 },
  long_break: { label: 'Long Break', minutes: 15 },
  deep_work: { label: 'Deep Work', minutes: 50 },
  custom: { label: 'Custom', minutes: 45 },
};

const TIMER_STORAGE_KEY = 'ncc_active_focus_timer_v1';

interface PersistedTimer {
  mode: TimerMode;
  plannedMinutes: number;
  running: boolean;
  endTimestampMs: number | null;
  pausedRemainingSec: number;
  startedAtIso: string | null;
  subjectId: string;
  taskId: string;
  examId: string;
  objective: string;
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio restrictions
  }
}

export default function FocusModePage() {
  const { state, loaded, todayStr, addFocusSession, updateSettings } = useCommandStore();

  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [customMinutes, setCustomMinutes] = useState(45);
  const [running, setRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [endTimestampMs, setEndTimestampMs] = useState<number | null>(null);
  const [startedAtIso, setStartedAtIso] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [examId, setExamId] = useState('');
  const [objective, setObjective] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const completedRef = useRef(false);

  // Hydrate timer state on mount so refresh/tab-switch remains accurate
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TIMER_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as PersistedTimer;
      setMode(saved.mode);
      if (saved.mode === 'custom') setCustomMinutes(saved.plannedMinutes);
      setSubjectId(saved.subjectId || '');
      setTaskId(saved.taskId || '');
      setExamId(saved.examId || '');
      setObjective(saved.objective || '');
      setStartedAtIso(saved.startedAtIso);

      if (saved.running && saved.endTimestampMs) {
        const left = Math.max(0, Math.round((saved.endTimestampMs - Date.now()) / 1000));
        setRemainingSec(left);
        setEndTimestampMs(saved.endTimestampMs);
        setRunning(left > 0);
      } else {
        setRemainingSec(saved.pausedRemainingSec);
        setRunning(false);
      }
    } catch {
      // Ignore
    }
  }, []);

  const plannedMinutes = mode === 'custom' ? Math.max(1, customMinutes) : MODE_PRESETS[mode].minutes;

  const persistTimer = useCallback(
    (patch: Partial<PersistedTimer>) => {
      const payload: PersistedTimer = {
        mode,
        plannedMinutes,
        running,
        endTimestampMs,
        pausedRemainingSec: remainingSec,
        startedAtIso,
        subjectId,
        taskId,
        examId,
        objective,
        ...patch,
      };
      try {
        localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore
      }
    },
    [mode, plannedMinutes, running, endTimestampMs, remainingSec, startedAtIso, subjectId, taskId, examId, objective]
  );

  const finishSession = useCallback(
    (completedNaturally: boolean) => {
      const totalPlannedSec = plannedMinutes * 60;
      const elapsedSec = completedNaturally ? totalPlannedSec : Math.max(60, totalPlannedSec - remainingSec);
      const actualMinutes = Math.max(1, Math.round(elapsedSec / 60));
      const nowIso = new Date().toISOString();

      addFocusSession({
        subjectId: subjectId || undefined,
        taskId: taskId || undefined,
        examId: examId || undefined,
        mode,
        objective: objective.trim() || undefined,
        plannedMinutes,
        actualMinutes,
        startedAt: startedAtIso || nowIso,
        endedAt: nowIso,
        sessionDate: todayStr,
      });

      if (state.settings.soundEnabled) playBeep();

      setRunning(false);
      setEndTimestampMs(null);
      setStartedAtIso(null);
      setRemainingSec(plannedMinutes * 60);
      completedRef.current = false;
      localStorage.removeItem(TIMER_STORAGE_KEY);
      setToast(`Focus session recorded (${actualMinutes} min)`);
    },
    [plannedMinutes, remainingSec, addFocusSession, subjectId, taskId, examId, mode, objective, startedAtIso, todayStr, state.settings.soundEnabled]
  );

  // Tick loop based on wall-clock endTimestampMs (accurate across tab switches)
  useEffect(() => {
    if (!running || !endTimestampMs) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endTimestampMs - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0 && !completedRef.current) {
        completedRef.current = true;
        finishSession(true);
      }
    }, 500);
    return () => clearInterval(id);
  }, [running, endTimestampMs, finishSession]);

  const handleSelectMode = (nextMode: TimerMode) => {
    const mins = nextMode === 'custom' ? Math.max(1, customMinutes) : MODE_PRESETS[nextMode].minutes;
    setMode(nextMode);
    setRunning(false);
    setEndTimestampMs(null);
    setStartedAtIso(null);
    setRemainingSec(mins * 60);
    localStorage.removeItem(TIMER_STORAGE_KEY);
  };

  const handleStartOrResume = () => {
    const endMs = Date.now() + remainingSec * 1000;
    const startIso = startedAtIso || new Date().toISOString();
    setEndTimestampMs(endMs);
    setStartedAtIso(startIso);
    setRunning(true);
    completedRef.current = false;
    persistTimer({ running: true, endTimestampMs: endMs, startedAtIso: startIso });
  };

  const handlePause = () => {
    setRunning(false);
    setEndTimestampMs(null);
    persistTimer({ running: false, endTimestampMs: null, pausedRemainingSec: remainingSec });
  };

  const handleReset = () => {
    setRunning(false);
    setEndTimestampMs(null);
    setStartedAtIso(null);
    setRemainingSec(plannedMinutes * 60);
    localStorage.removeItem(TIMER_STORAGE_KEY);
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen();
      setFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  };

  // Focus metrics
  const weekBounds = getWeekBounds(todayStr, state.settings.weekStartDay);
  const monthPrefix = todayStr.slice(0, 7);
  const todayMins = getStudyMinutesForSessions(state.focusSessions, (s) => s.sessionDate === todayStr);
  const weekMins = getStudyMinutesForSessions(
    state.focusSessions,
    (s) => s.sessionDate >= weekBounds.startDate && s.sessionDate <= weekBounds.endDate
  );
  const monthMins = getStudyMinutesForSessions(state.focusSessions, (s) => s.sessionDate.startsWith(monthPrefix));
  const workSessions = state.focusSessions.filter((s) => s.mode !== 'short_break' && s.mode !== 'long_break');
  const avgMins =
    workSessions.length > 0
      ? Math.round(workSessions.reduce((a, s) => a + s.actualMinutes, 0) / workSessions.length)
      : 0;

  const minsDisplay = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secsDisplay = String(remainingSec % 60).padStart(2, '0');
  const progressPct = Math.round(((plannedMinutes * 60 - remainingSec) / Math.max(1, plannedMinutes * 60)) * 100);

  if (!loaded) {
    return (
      <AppShell>
        <LoadingState />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div ref={containerRef} className={fullscreen ? 'p-6 bg-[var(--bg-primary)] min-h-screen overflow-y-auto' : ''}>
        <PageHeader
          title="Focus Mode"
          subtitle="Distraction-free study timer with automatic session logging"
          actions={
            <>
              <button
                onClick={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
                className={btnSecondaryCls}
              >
                {state.settings.soundEnabled ? <Volume2 className="w-4 h-4 text-red-400" /> : <VolumeX className="w-4 h-4" />}
                {state.settings.soundEnabled ? 'Sound On' : 'Sound Off'}
              </button>
              <button onClick={toggleFullscreen} className={btnSecondaryCls}>
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                {fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>
            </>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timer Card */}
          <Card className="lg:col-span-2 ncc-red-glow flex flex-col items-center justify-center py-8">
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {(Object.keys(MODE_PRESETS) as TimerMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => handleSelectMode(m)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition ${
                    mode === m
                      ? 'bg-red-600 text-white'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {MODE_PRESETS[m].label} ({m === 'custom' ? customMinutes : MODE_PRESETS[m].minutes}m)
                </button>
              ))}
            </div>

            {mode === 'custom' && !running && (
              <div className="flex items-center gap-2 mb-4">
                <label className="text-xs text-[var(--text-secondary)]">Custom Minutes:</label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={customMinutes}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 25);
                    setCustomMinutes(val);
                    setRemainingSec(val * 60);
                  }}
                  className="w-20 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1 text-sm text-center"
                />
              </div>
            )}

            <div className="text-7xl sm:text-8xl font-bold font-mono tracking-tight text-[var(--text-primary)] my-4">
              {minsDisplay}:{secsDisplay}
            </div>

            <div className="w-full max-w-md h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden mb-6">
              <div className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {!running ? (
                <button onClick={handleStartOrResume} className={btnPrimaryCls + ' px-6 py-3 text-base'}>
                  <Play className="w-4 h-4 fill-current" />
                  {startedAtIso ? 'Resume' : 'Start Focus'}
                </button>
              ) : (
                <button onClick={handlePause} className={btnSecondaryCls + ' px-6 py-3 text-base'}>
                  <Pause className="w-4 h-4" /> Pause
                </button>
              )}
              <button onClick={handleReset} className={btnSecondaryCls + ' px-4 py-3'}>
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
              {startedAtIso && (
                <button onClick={() => finishSession(false)} className={btnSecondaryCls + ' px-4 py-3 border-emerald-500/40 text-emerald-400'}>
                  <CheckCircle2 className="w-4 h-4" /> Finish &amp; Save
                </button>
              )}
            </div>
          </Card>

          {/* Session Context Setup */}
          <Card>
            <h2 className="text-base font-semibold mb-4">Session Context</h2>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>Subject (Optional)</label>
                <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputCls}>
                  <option value="">General Study</option>
                  {state.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Linked Task (Optional)</label>
                <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className={inputCls}>
                  <option value="">None</option>
                  {state.tasks
                    .filter((t) => !t.completed)
                    .map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Linked Exam (Optional)</label>
                <select value={examId} onChange={(e) => setExamId(e.target.value)} className={inputCls}>
                  <option value="">None</option>
                  {state.exams
                    .filter((e) => !e.completed)
                    .map((e) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Session Objective</label>
                <textarea
                  rows={3}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="What will you finish in this session?"
                  className={inputCls}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Focus Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-6">
          <Card>
            <div className="text-xs text-[var(--text-secondary)]">Today&apos;s Focus</div>
            <div className="text-2xl font-bold text-red-400 mt-1">{todayMins}m</div>
          </Card>
          <Card>
            <div className="text-xs text-[var(--text-secondary)]">Weekly Focus</div>
            <div className="text-2xl font-bold mt-1">{(weekMins / 60).toFixed(1)}h</div>
          </Card>
          <Card>
            <div className="text-xs text-[var(--text-secondary)]">Monthly Focus</div>
            <div className="text-2xl font-bold mt-1">{(monthMins / 60).toFixed(1)}h</div>
          </Card>
          <Card>
            <div className="text-xs text-[var(--text-secondary)]">Completed Sessions</div>
            <div className="text-2xl font-bold mt-1">{workSessions.length}</div>
          </Card>
          <Card>
            <div className="text-xs text-[var(--text-secondary)]">Avg Duration</div>
            <div className="text-2xl font-bold mt-1">{avgMins}m</div>
          </Card>
        </div>
      </div>

      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
