import { Exam, ExamTopic, Priority, Task, WeeklyTarget } from '@/types';
import { addDaysToDateString, daysBetweenDateStrings, minutesToTime, timeToMinutes } from './utils';

export interface SuggestedTaskBlock {
  tempId: string;
  title: string;
  category: string;
  subjectName?: string;
  subjectId?: string;
  examId?: string;
  weeklyTargetId?: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  estimatedMinutes: number;
  priority: Priority;
  reason: string;
}

/**
 * Deterministic Exam Preparation Plan Generator:
 * Distributes unfinished topics for an exam across available days up to examDate - 1.
 */
export function generateExamPrepPlan(params: {
  exam: Exam;
  topics: ExamTopic[];
  todayStr: string;
  dailyStartHour?: number;
}): SuggestedTaskBlock[] {
  const { exam, topics, todayStr, dailyStartHour = 17 } = params;
  const unfinished = topics
    .filter((t) => t.examId === exam.id && !t.completed)
    .sort((a, b) => Number(b.isWeak) - Number(a.isWeak) || a.sortOrder - b.sortOrder);

  if (unfinished.length === 0) return [];

  const daysUntilExam = Math.max(1, daysBetweenDateStrings(todayStr, exam.examDate));
  const usableDays = Math.max(1, daysUntilExam - 1);
  const plan: SuggestedTaskBlock[] = [];

  unfinished.forEach((topic, idx) => {
    const dayOffset = Math.min(usableDays - 1, Math.floor((idx * usableDays) / unfinished.length));
    const scheduledDate = addDaysToDateString(todayStr, dayOffset);
    const estMinutes = Math.max(30, Math.round((topic.estimatedHours || 1.5) * 60));
    const sameDayCount = plan.filter((p) => p.scheduledDate === scheduledDate).length;
    const startMins = dailyStartHour * 60 + sameDayCount * (estMinutes + 15);
    const endMins = startMins + estMinutes;

    plan.push({
      tempId: `prep-${topic.id}`,
      title: `Exam Prep: ${topic.title} (${exam.subjectName})`,
      category: 'Exam preparation',
      subjectName: exam.subjectName,
      subjectId: exam.subjectId,
      examId: exam.id,
      scheduledDate,
      startTime: minutesToTime(startMins),
      endTime: minutesToTime(endMins),
      estimatedMinutes: estMinutes,
      priority: topic.isWeak || daysUntilExam <= 7 ? 'critical' : 'high',
      reason: topic.isWeak
        ? `Weak topic for ${exam.name} (${daysUntilExam}d left)`
        : `Syllabus topic for ${exam.name} (${daysUntilExam}d left)`,
    });
  });

  return plan;
}

/**
 * Deterministic Smart Daily Planning Assistant:
 * Considers existing fixed commitments, approaching exams, unscheduled/overdue tasks,
 * weekly targets, breaks, and preferred study window without any paid AI API.
 */
export function generateSmartDailyPlan(params: {
  targetDate: string;
  availableHours: number;
  preferredStartTime: string; // HH:MM
  preferredEndTime: string;   // HH:MM
  existingTasks: Task[];
  allTasks: Task[];
  exams: Exam[];
  examTopics: ExamTopic[];
  weeklyTargets: WeeklyTarget[];
}): SuggestedTaskBlock[] {
  const {
    targetDate,
    availableHours,
    preferredStartTime,
    preferredEndTime,
    existingTasks,
    allTasks,
    exams,
    examTopics,
    weeklyTargets,
  } = params;

  const windowStart = timeToMinutes(preferredStartTime) ?? 8 * 60;
  const windowEnd = timeToMinutes(preferredEndTime) ?? 22 * 60;
  const maxMinutes = Math.max(30, Math.round(availableHours * 60));

  // Build occupied intervals from existing tasks on targetDate
  const occupied: Array<{ start: number; end: number }> = existingTasks
    .filter((t) => t.scheduledDate === targetDate && t.startTime && t.endTime)
    .map((t) => ({
      start: timeToMinutes(t.startTime)!,
      end: timeToMinutes(t.endTime)!,
    }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  // Build candidate pool sorted by urgency/priority
  type Candidate = Omit<SuggestedTaskBlock, 'scheduledDate' | 'startTime' | 'endTime'> & { weight: number };
  const candidates: Candidate[] = [];

  // 1. Unfinished tasks from earlier days or unscheduled high-priority tasks
  const priorityScore: Record<Priority, number> = { critical: 100, high: 75, medium: 45, low: 20 };
  allTasks
    .filter((t) => !t.completed && t.scheduledDate !== targetDate && (!t.scheduledDate || t.scheduledDate < targetDate))
    .forEach((t) => {
      const overdueBoost = t.scheduledDate && t.scheduledDate < targetDate ? 30 : 0;
      candidates.push({
        tempId: `task-${t.id}`,
        title: t.title,
        category: t.category,
        subjectName: t.subjectName,
        subjectId: t.subjectId,
        examId: t.examId,
        weeklyTargetId: t.weeklyTargetId,
        estimatedMinutes: Math.min(120, Math.max(25, t.estimatedMinutes || 60)),
        priority: t.priority,
        reason: overdueBoost > 0 ? 'Unfinished from earlier day' : 'Pending priority task',
        weight: priorityScore[t.priority] + overdueBoost,
      });
    });

  // 2. Approaching exams (within 21 days) with unfinished topics
  exams
    .filter((e) => !e.completed)
    .forEach((e) => {
      const days = daysBetweenDateStrings(targetDate, e.examDate);
      if (days >= 0 && days <= 21) {
        const nextTopic = examTopics.find((et) => et.examId === e.id && !et.completed);
        candidates.push({
          tempId: `exam-${e.id}`,
          title: nextTopic ? `${e.subjectName}: ${nextTopic.title}` : `Revision for ${e.name}`,
          category: 'Exam preparation',
          subjectName: e.subjectName,
          subjectId: e.subjectId,
          examId: e.id,
          estimatedMinutes: 60,
          priority: days <= 7 ? 'critical' : 'high',
          reason: `Exam in ${days} day${days === 1 ? '' : 's'}`,
          weight: days <= 7 ? 120 : 85,
        });
      }
    });

  // 3. Active weekly targets behind schedule
  weeklyTargets
    .filter((wt) => wt.status !== 'completed' && wt.completedQuantity < wt.targetQuantity)
    .forEach((wt) => {
      const daysLeft = daysBetweenDateStrings(targetDate, wt.deadline);
      candidates.push({
        tempId: `wt-${wt.id}`,
        title: `Target: ${wt.title}`,
        category: wt.category,
        subjectId: wt.subjectId,
        weeklyTargetId: wt.id,
        estimatedMinutes: 60,
        priority: wt.priority,
        reason: `Weekly target (${wt.completedQuantity}/${wt.targetQuantity} ${wt.unit}, ${Math.max(0, daysLeft)}d left)`,
        weight: priorityScore[wt.priority] + (daysLeft <= 2 ? 25 : 0),
      });
    });

  candidates.sort((a, b) => b.weight - a.weight);

  // Place candidates into free slots with 15-min breaks
  const suggestions: SuggestedTaskBlock[] = [];
  let allocatedMinutes = 0;
  let cursor = windowStart;

  const findNextFreeSlot = (duration: number): { start: number; end: number } | null => {
    let tryStart = cursor;
    while (tryStart + duration <= windowEnd) {
      const tryEnd = tryStart + duration;
      const conflict = occupied.find((o) => tryStart < o.end && tryEnd > o.start);
      if (!conflict) {
        return { start: tryStart, end: tryEnd };
      }
      tryStart = conflict.end + 10;
    }
    return null;
  };

  for (const cand of candidates) {
    if (allocatedMinutes + cand.estimatedMinutes > maxMinutes) continue;
    const slot = findNextFreeSlot(cand.estimatedMinutes);
    if (!slot) break;

    occupied.push(slot);
    occupied.sort((a, b) => a.start - b.start);
    allocatedMinutes += cand.estimatedMinutes;
    cursor = slot.end + 15; // 15-min break between blocks

    suggestions.push({
      tempId: cand.tempId,
      title: cand.title,
      category: cand.category,
      subjectName: cand.subjectName,
      subjectId: cand.subjectId,
      examId: cand.examId,
      weeklyTargetId: cand.weeklyTargetId,
      scheduledDate: targetDate,
      startTime: minutesToTime(slot.start),
      endTime: minutesToTime(slot.end),
      estimatedMinutes: cand.estimatedMinutes,
      priority: cand.priority,
      reason: cand.reason,
    });
  }

  return suggestions;
}
