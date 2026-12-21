import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Exam, ExamTopic, FocusSession, Habit, HabitEntry, Task } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getLocalDateString(date: Date = new Date(), timezone = 'Asia/Kolkata'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback
  }
  return date.toISOString().slice(0, 10);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenDateStrings(fromDate: string, toDate: string): number {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const utc1 = Date.UTC(fy, fm - 1, fd);
  const utc2 = Date.UTC(ty, tm - 1, td);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function getWeekBounds(dateStr: string, weekStart: 'monday' | 'sunday' = 'monday') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = weekStart === 'monday' ? (day === 0 ? -6 : 1 - day) : -day;
  const start = new Date(Date.UTC(y, m - 1, d + diff));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 6));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export function formatTimeDisplay(time24?: string, format: '12h' | '24h' = '12h'): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  if (format === '24h') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function timeToMinutes(time?: string): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function detectScheduleOverlap(
  tasks: Task[],
  candidate: { id?: string; scheduledDate?: string; startTime?: string; endTime?: string }
): Task | null {
  if (!candidate.scheduledDate || !candidate.startTime || !candidate.endTime) return null;
  const cStart = timeToMinutes(candidate.startTime);
  const cEnd = timeToMinutes(candidate.endTime);
  if (cStart === null || cEnd === null || cEnd <= cStart) return null;

  for (const t of tasks) {
    if (t.id === candidate.id) continue;
    if (t.scheduledDate !== candidate.scheduledDate) continue;
    const tStart = timeToMinutes(t.startTime);
    const tEnd = timeToMinutes(t.endTime);
    if (tStart === null || tEnd === null) continue;
    if (cStart < tEnd && cEnd > tStart) {
      return t;
    }
  }
  return null;
}

export function getExamUrgency(exam: Exam, todayStr: string) {
  if (exam.completed) {
    return {
      daysRemaining: 0,
      label: 'Completed',
      colorClass: 'text-zinc-400 border-zinc-700 bg-zinc-900/60',
      badgeClass: 'bg-zinc-800 text-zinc-300',
      dotColor: '#71717a',
    };
  }
  const days = daysBetweenDateStrings(todayStr, exam.examDate);
  if (days < 7) {
    return {
      daysRemaining: days,
      label: days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Today' : `${days}d left`,
      colorClass: 'text-red-400 border-red-500/40 bg-red-950/30',
      badgeClass: 'bg-red-500/20 text-red-400 border border-red-500/30',
      dotColor: '#ef4444',
    };
  }
  if (days <= 14) {
    return {
      daysRemaining: days,
      label: `${days}d left`,
      colorClass: 'text-orange-400 border-orange-500/40 bg-orange-950/20',
      badgeClass: 'bg-orange-500/20 text-orange-400 border border-orange-500/30',
      dotColor: '#f97316',
    };
  }
  if (days <= 30) {
    return {
      daysRemaining: days,
      label: `${days}d left`,
      colorClass: 'text-yellow-400 border-yellow-500/40 bg-yellow-950/20',
      badgeClass: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
      dotColor: '#eab308',
    };
  }
  return {
    daysRemaining: days,
    label: `${days}d left`,
    colorClass: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/20',
    badgeClass: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    dotColor: '#10b981',
  };
}

export function getExamPrepPercentage(examTopics: ExamTopic[], examId: string): number {
  const topics = examTopics.filter((t) => t.examId === examId);
  if (topics.length === 0) return 0;
  const completed = topics.filter((t) => t.completed).length;
  return Math.round((completed / topics.length) * 100);
}

export function calculateProductivityScore(params: {
  todayTasks: Task[];
  todayStudyMinutes: number;
  dailyTargetHours: number;
  habits: Habit[];
  habitEntries: HabitEntry[];
  todayStr: string;
}): {
  score: number;
  taskComponent: number;
  studyComponent: number;
  habitComponent: number;
  hasData: boolean;
} {
  const { todayTasks, todayStudyMinutes, dailyTargetHours, habits, habitEntries, todayStr } = params;
  const activeHabits = habits.filter((h) => !h.archived);

  const hasTasks = todayTasks.length > 0;
  const hasStudy = todayStudyMinutes > 0;
  const hasHabits = activeHabits.length > 0;

  if (!hasTasks && !hasStudy && !hasHabits) {
    return { score: 0, taskComponent: 0, studyComponent: 0, habitComponent: 0, hasData: false };
  }

  const taskRate = hasTasks
    ? todayTasks.filter((t) => t.completed).length / todayTasks.length
    : 0;
  const targetMinutes = Math.max(30, dailyTargetHours * 60);
  const studyRate = Math.min(1, todayStudyMinutes / targetMinutes);

  const todayHabitDone = activeHabits.filter((h) =>
    habitEntries.some((e) => e.habitId === h.id && e.entryDate === todayStr && e.completed)
  ).length;
  const habitRate = hasHabits ? todayHabitDone / activeHabits.length : 0;

  let totalWeight = 0;
  let weightedSum = 0;
  if (hasTasks) {
    weightedSum += taskRate * 50;
    totalWeight += 50;
  }
  if (hasStudy || dailyTargetHours > 0) {
    weightedSum += studyRate * 35;
    totalWeight += 35;
  }
  if (hasHabits) {
    weightedSum += habitRate * 15;
    totalWeight += 15;
  }

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
  return {
    score,
    taskComponent: Math.round(taskRate * 100),
    studyComponent: Math.round(studyRate * 100),
    habitComponent: Math.round(habitRate * 100),
    hasData: true,
  };
}

export function calculateStreakFromDates(datesSet: Set<string>, todayStr: string): { current: number; best: number } {
  if (datesSet.size === 0) return { current: 0, best: 0 };

  let current = 0;
  let cursor = datesSet.has(todayStr) ? todayStr : addDaysToDateString(todayStr, -1);
  while (datesSet.has(cursor)) {
    current++;
    cursor = addDaysToDateString(cursor, -1);
  }

  const sorted = Array.from(datesSet).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && daysBetweenDateStrings(prev, d) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = d;
  }

  return { current, best };
}

export function getStudyMinutesForSessions(sessions: FocusSession[], filterFn: (s: FocusSession) => boolean): number {
  return sessions
    .filter((s) => s.mode !== 'short_break' && s.mode !== 'long_break' && filterFn(s))
    .reduce((acc, s) => acc + s.actualMinutes, 0);
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
