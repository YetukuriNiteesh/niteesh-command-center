'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppNotification,
  CodingProblem,
  CommandCenterState,
  DailyReview,
  Exam,
  ExamTopic,
  FocusSession,
  Goal,
  Habit,
  HabitEntry,
  MonthlyGoal,
  Note,
  ResearchEntry,
  ScheduleTemplate,
  Subject,
  Task,
  UserProfile,
  UserSettings,
  WeeklyTarget,
} from '@/types';
import { INITIAL_STATE } from '@/lib/constants';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { addDaysToDateString, daysBetweenDateStrings, generateId, getLocalDateString } from '@/lib/utils';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface CommandStoreContextValue {
  state: CommandCenterState;
  loaded: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  supabaseEnabled: boolean;
  userId: string | null;
  userEmail: string | null;
  todayStr: string;
  retrySync: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  // Subjects
  addSubject: (subject: Omit<Subject, 'id' | 'createdAt'>) => Subject;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  // Tasks
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'sortOrder'>) => Task;
  addTasksBulk: (tasks: Array<Omit<Task, 'id' | 'createdAt' | 'sortOrder'>>) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;
  reorderTasks: (orderedIds: string[]) => void;
  moveUnfinishedToTomorrow: (fromDate: string) => number;
  // Templates
  addScheduleTemplate: (tpl: Omit<ScheduleTemplate, 'id'>) => void;
  deleteScheduleTemplate: (id: string) => void;
  // Weekly Targets
  addWeeklyTarget: (target: Omit<WeeklyTarget, 'id' | 'createdAt'>) => WeeklyTarget;
  updateWeeklyTarget: (id: string, patch: Partial<WeeklyTarget>) => void;
  deleteWeeklyTarget: (id: string) => void;
  // Monthly Goals
  addMonthlyGoal: (goal: Omit<MonthlyGoal, 'id' | 'createdAt'>) => MonthlyGoal;
  updateMonthlyGoal: (id: string, patch: Partial<MonthlyGoal>) => void;
  deleteMonthlyGoal: (id: string) => void;
  // Hierarchical Goals
  addGoal: (goal: Omit<Goal, 'id' | 'createdAt'>) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  // Exams & Topics
  addExam: (exam: Omit<Exam, 'id' | 'createdAt'>, initialTopics?: string[]) => Exam;
  updateExam: (id: string, patch: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  addExamTopic: (examId: string, title: string, estimatedHours?: number) => void;
  updateExamTopic: (id: string, patch: Partial<ExamTopic>) => void;
  deleteExamTopic: (id: string) => void;
  // Focus
  addFocusSession: (session: Omit<FocusSession, 'id'>) => FocusSession;
  // Coding
  addCodingProblem: (problem: Omit<CodingProblem, 'id' | 'createdAt'>) => CodingProblem;
  updateCodingProblem: (id: string, patch: Partial<CodingProblem>) => void;
  deleteCodingProblem: (id: string) => void;
  // Habits
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt'>) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  setHabitEntry: (habitId: string, entryDate: string, value: number, completed: boolean) => void;
  // Notes
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  // Research
  addResearchEntry: (entry: Omit<ResearchEntry, 'id' | 'createdAt' | 'updatedAt'>) => ResearchEntry;
  updateResearchEntry: (id: string, patch: Partial<ResearchEntry>) => void;
  deleteResearchEntry: (id: string) => void;
  // Daily Review
  upsertDailyReview: (review: Omit<DailyReview, 'id' | 'updatedAt'>) => void;
  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  // Import / Export / Reset
  importState: (data: Partial<CommandCenterState>) => void;
  resetAllData: () => void;
}

const CommandStoreContext = createContext<CommandStoreContextValue | null>(null);

const STORAGE_PREFIX = 'ncc_state_v1_';

function syncHierarchy(next: CommandCenterState): CommandCenterState {
  // Recalculate weekly target completion from linked tasks if any tasks are linked
  const updatedTargets = next.weeklyTargets.map((wt) => {
    const linkedTasks = next.tasks.filter((t) => t.weeklyTargetId === wt.id);
    if (linkedTasks.length === 0) return wt;
    const completedCount = linkedTasks.filter((t) => t.completed).length;
    const status: WeeklyTarget['status'] =
      completedCount >= wt.targetQuantity
        ? 'completed'
        : completedCount > 0
          ? 'in_progress'
          : wt.status === 'carried_forward'
            ? 'carried_forward'
            : 'pending';
    return { ...wt, completedQuantity: completedCount, status };
  });

  // Recalculate monthly goal progress from linked weekly targets or tasks
  const updatedMonthly = next.monthlyGoals.map((mg) => {
    const linkedTargets = updatedTargets.filter((wt) => wt.monthlyGoalId === mg.id);
    const linkedTasks = next.tasks.filter((t) => t.monthlyGoalId === mg.id);
    if (linkedTargets.length === 0 && linkedTasks.length === 0) return mg;

    let pctSum = 0;
    let count = 0;
    linkedTargets.forEach((wt) => {
      pctSum += Math.min(100, (wt.completedQuantity / Math.max(1, wt.targetQuantity)) * 100);
      count++;
    });
    if (linkedTargets.length === 0 && linkedTasks.length > 0) {
      const done = linkedTasks.filter((t) => t.completed).length;
      pctSum = (done / linkedTasks.length) * 100;
      count = 1;
    }
    const progress = count > 0 ? Math.round(pctSum / count) : mg.progress;
    const status: MonthlyGoal['status'] = progress >= 100 ? 'completed' : progress > 0 ? 'in_progress' : mg.status;
    return { ...mg, progress, status };
  });

  return {
    ...next,
    weeklyTargets: updatedTargets,
    monthlyGoals: updatedMonthly,
  };
}

export function CommandStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CommandCenterState>(INITIAL_STATE);
  const [loaded, setLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const supabaseEnabled = isSupabaseConfigured();
  const supabase = useMemo(() => createClient(), []);
  const syncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const latestStateRef = useRef<CommandCenterState>(state);
  latestStateRef.current = state;

  const [todayStr, setTodayStr] = useState('2026-01-01');

  useEffect(() => {
    setTodayStr(getLocalDateString(new Date(), state.settings.timezone || 'Asia/Kolkata'));
  }, [state.settings.timezone]);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [state.settings.theme]);

  // Load initial state from Supabase (if configured & logged in) or localStorage
  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      let activeUserId = 'local-user';
      let email: string | null = null;

      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          activeUserId = data.user.id;
          email = data.user.email ?? null;
        }
      }

      if (cancelled) return;
      setUserId(activeUserId === 'local-user' ? null : activeUserId);
      setUserEmail(email);

      // Load local cache first for instant responsiveness
      const storageKey = `${STORAGE_PREFIX}${activeUserId}`;
      let baseState: CommandCenterState = INITIAL_STATE;
      try {
        const raw =
          localStorage.getItem(storageKey) ||
          (activeUserId !== 'local-user' ? localStorage.getItem(`${STORAGE_PREFIX}local-user`) : null);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<CommandCenterState>;
          baseState = {
            ...INITIAL_STATE,
            ...parsed,
            profile: { ...INITIAL_STATE.profile, ...(parsed.profile || {}), id: activeUserId },
            settings: { ...INITIAL_STATE.settings, ...(parsed.settings || {}) },
          };
        }
      } catch {
        // Ignore parse error
      }

      // If authenticated with Supabase, hydrate from cloud tables
      if (supabase && activeUserId !== 'local-user') {
        try {
          const [
            profileRes,
            settingsRes,
            subjectsRes,
            tasksRes,
            weeklyRes,
            monthlyRes,
            goalsRes,
            examsRes,
            topicsRes,
            focusRes,
            codingRes,
            habitsRes,
            habitEntriesRes,
            notesRes,
            researchRes,
            reviewsRes,
          ] = await Promise.all([
            supabase.from('profiles').select('*').eq('id', activeUserId).maybeSingle(),
            supabase.from('user_settings').select('*').eq('user_id', activeUserId).maybeSingle(),
            supabase.from('subjects').select('*').eq('user_id', activeUserId),
            supabase.from('tasks').select('*').eq('user_id', activeUserId).order('sort_order', { ascending: true }),
            supabase.from('weekly_targets').select('*').eq('user_id', activeUserId),
            supabase.from('monthly_goals').select('*').eq('user_id', activeUserId),
            supabase.from('goals').select('*').eq('user_id', activeUserId),
            supabase.from('exams').select('*').eq('user_id', activeUserId),
            supabase.from('exam_topics').select('*').eq('user_id', activeUserId),
            supabase.from('focus_sessions').select('*').eq('user_id', activeUserId),
            supabase.from('coding_problems').select('*').eq('user_id', activeUserId),
            supabase.from('habits').select('*').eq('user_id', activeUserId),
            supabase.from('habit_entries').select('*').eq('user_id', activeUserId),
            supabase.from('notes').select('*').eq('user_id', activeUserId),
            supabase.from('research_entries').select('*').eq('user_id', activeUserId),
            supabase.from('daily_reviews').select('*').eq('user_id', activeUserId),
          ]);

          if (!profileRes.error && profileRes.data) {
            baseState.profile = {
              id: activeUserId,
              fullName: profileRes.data.full_name || 'Niteesh',
              avatarUrl: profileRes.data.avatar_url || undefined,
              semester: profileRes.data.semester || 'Semester 1',
              degree: profileRes.data.degree || 'B.Tech Computer Science',
              onboardingCompleted: Boolean(profileRes.data.onboarding_completed),
            };
          }
          if (!settingsRes.error && settingsRes.data) {
            baseState.settings = {
              theme: settingsRes.data.theme || 'dark',
              timezone: settingsRes.data.timezone || 'Asia/Kolkata',
              weekStartDay: settingsRes.data.week_start_day || 'monday',
              dailyStudyTargetHours: Number(settingsRes.data.daily_study_target_hours ?? 6),
              defaultFocusMinutes: Number(settingsRes.data.default_focus_minutes ?? 25),
              dateFormat: settingsRes.data.date_format || 'DD/MM/YYYY',
              timeFormat: settingsRes.data.time_format || '12h',
              browserNotifications: Boolean(settingsRes.data.browser_notifications),
              examReminders: Boolean(settingsRes.data.exam_reminders),
              taskReminders: Boolean(settingsRes.data.task_reminders),
              habitReminders: Boolean(settingsRes.data.habit_reminders),
              soundEnabled: Boolean(settingsRes.data.sound_enabled),
            };
          }
          if (!subjectsRes.error && subjectsRes.data) {
            baseState.subjects = subjectsRes.data.map((r) => ({
              id: r.id,
              name: r.name,
              code: r.code || undefined,
              semester: r.semester || 'Current',
              professor: r.professor || undefined,
              credits: Number(r.credits ?? 4),
              syllabus: r.syllabus || undefined,
              topics: r.topics || [],
              weakTopics: r.weak_topics || [],
              marksObtained: r.marks_obtained !== null ? Number(r.marks_obtained) : undefined,
              totalMarks: r.total_marks !== null ? Number(r.total_marks) : undefined,
              color: r.color || '#dc2626',
              createdAt: r.created_at,
            }));
          }
          if (!tasksRes.error && tasksRes.data) {
            baseState.tasks = tasksRes.data.map((r) => ({
              id: r.id,
              title: r.title,
              description: r.description || undefined,
              category: r.category,
              subjectId: r.subject_id || undefined,
              subjectName: r.subject_name || undefined,
              weeklyTargetId: r.weekly_target_id || undefined,
              monthlyGoalId: r.monthly_goal_id || undefined,
              examId: r.exam_id || undefined,
              scheduledDate: r.scheduled_date || undefined,
              startTime: r.start_time || undefined,
              endTime: r.end_time || undefined,
              estimatedMinutes: Number(r.estimated_minutes ?? 60),
              actualMinutes: Number(r.actual_minutes ?? 0),
              priority: r.priority,
              quadrant: r.quadrant,
              status: r.status,
              completed: Boolean(r.completed),
              completedAt: r.completed_at || undefined,
              notes: r.notes || undefined,
              sortOrder: Number(r.sort_order ?? 0),
              createdAt: r.created_at,
            }));
          }
          if (!weeklyRes.error && weeklyRes.data) {
            baseState.weeklyTargets = weeklyRes.data.map((r) => ({
              id: r.id,
              monthlyGoalId: r.monthly_goal_id || undefined,
              subjectId: r.subject_id || undefined,
              title: r.title,
              category: r.category,
              startDate: r.start_date,
              deadline: r.deadline,
              targetQuantity: Number(r.target_quantity),
              completedQuantity: Number(r.completed_quantity),
              unit: r.unit,
              priority: r.priority,
              status: r.status,
              reviewNotes: r.review_notes || undefined,
              createdAt: r.created_at,
            }));
          }
          if (!monthlyRes.error && monthlyRes.data) {
            baseState.monthlyGoals = monthlyRes.data.map((r) => ({
              id: r.id,
              title: r.title,
              description: r.description || undefined,
              monthKey: r.month_key,
              category: r.category,
              subjectId: r.subject_id || undefined,
              targetStudyHours: Number(r.target_study_hours ?? 0),
              deadline: r.deadline || undefined,
              milestones: r.milestones || [],
              subtasks: r.subtasks || [],
              reflection: r.reflection || undefined,
              progress: Number(r.progress ?? 0),
              status: r.status,
              createdAt: r.created_at,
            }));
          }
          if (!goalsRes.error && goalsRes.data) {
            baseState.goals = goalsRes.data.map((r) => ({
              id: r.id,
              title: r.title,
              description: r.description || undefined,
              category: r.category,
              horizon: r.horizon,
              deadline: r.deadline || undefined,
              milestones: r.milestones || [],
              priority: r.priority,
              progress: Number(r.progress ?? 0),
              status: r.status,
              relatedTaskIds: r.related_task_ids || [],
              createdAt: r.created_at,
            }));
          }
          if (!examsRes.error && examsRes.data) {
            baseState.exams = examsRes.data.map((r) => ({
              id: r.id,
              subjectId: r.subject_id || undefined,
              name: r.name,
              subjectName: r.subject_name,
              examDate: r.exam_date,
              examTime: r.exam_time || undefined,
              totalMarks: Number(r.total_marks ?? 100),
              targetMarks: r.target_marks !== null ? Number(r.target_marks) : undefined,
              actualMarks: r.actual_marks !== null ? Number(r.actual_marks) : undefined,
              examType: r.exam_type,
              syllabus: r.syllabus || undefined,
              practiceQuestionsDone: Number(r.practice_questions_done ?? 0),
              mockScores: r.mock_scores || [],
              weakTopics: r.weak_topics || [],
              notes: r.notes || undefined,
              completed: Boolean(r.completed),
              createdAt: r.created_at,
            }));
          }
          if (!topicsRes.error && topicsRes.data) {
            baseState.examTopics = topicsRes.data.map((r) => ({
              id: r.id,
              examId: r.exam_id,
              title: r.title,
              completed: Boolean(r.completed),
              revised: Boolean(r.revised),
              isWeak: Boolean(r.is_weak),
              estimatedHours: Number(r.estimated_hours ?? 1.5),
              sortOrder: Number(r.sort_order ?? 0),
            }));
          }
          if (!focusRes.error && focusRes.data) {
            baseState.focusSessions = focusRes.data.map((r) => ({
              id: r.id,
              subjectId: r.subject_id || undefined,
              taskId: r.task_id || undefined,
              examId: r.exam_id || undefined,
              mode: r.mode,
              objective: r.objective || undefined,
              plannedMinutes: Number(r.planned_minutes),
              actualMinutes: Number(r.actual_minutes),
              startedAt: r.started_at,
              endedAt: r.ended_at,
              sessionDate: r.session_date,
            }));
          }
          if (!codingRes.error && codingRes.data) {
            baseState.codingProblems = codingRes.data.map((r) => ({
              id: r.id,
              problemName: r.problem_name,
              problemUrl: r.problem_url || undefined,
              platform: r.platform,
              difficulty: r.difficulty,
              rating: r.rating !== null ? Number(r.rating) : undefined,
              topic: r.topic,
              dateSolved: r.date_solved,
              timeTakenMinutes: Number(r.time_taken_minutes ?? 30),
              solvedIndependently: Boolean(r.solved_independently),
              needsRevision: Boolean(r.needs_revision),
              notes: r.notes || undefined,
              createdAt: r.created_at,
            }));
          }
          if (!habitsRes.error && habitsRes.data) {
            baseState.habits = habitsRes.data.map((r) => ({
              id: r.id,
              name: r.name,
              habitType: r.habit_type,
              targetValue: Number(r.target_value),
              unit: r.unit || 'times',
              category: r.category || 'Personal',
              archived: Boolean(r.archived),
              createdAt: r.created_at,
            }));
          }
          if (!habitEntriesRes.error && habitEntriesRes.data) {
            baseState.habitEntries = habitEntriesRes.data.map((r) => ({
              id: r.id,
              habitId: r.habit_id,
              entryDate: r.entry_date,
              value: Number(r.value),
              completed: Boolean(r.completed),
            }));
          }
          if (!notesRes.error && notesRes.data) {
            baseState.notes = notesRes.data.map((r) => ({
              id: r.id,
              subjectId: r.subject_id || undefined,
              title: r.title,
              content: r.content,
              category: r.category,
              tags: r.tags || [],
              pinned: Boolean(r.pinned),
              createdAt: r.created_at,
              updatedAt: r.updated_at,
            }));
          }
          if (!researchRes.error && researchRes.data) {
            baseState.researchEntries = researchRes.data.map((r) => ({
              id: r.id,
              title: r.title,
              entryType: r.entry_type,
              cropOrTopic: r.crop_or_topic || undefined,
              hypothesis: r.hypothesis || undefined,
              observations: r.observations,
              conclusions: r.conclusions || undefined,
              tags: r.tags || [],
              status: r.status,
              createdAt: r.created_at,
              updatedAt: r.updated_at,
            }));
          }
          if (!reviewsRes.error && reviewsRes.data) {
            baseState.dailyReviews = reviewsRes.data.map((r) => ({
              id: r.id,
              reviewDate: r.review_date,
              completedSummary: r.completed_summary,
              incompleteSummary: r.incomplete_summary,
              learned: r.learned,
              distractions: r.distractions,
              improveTomorrow: r.improve_tomorrow,
              tomorrowMit: r.tomorrow_mit,
              productivityScore: Number(r.productivity_score ?? 0),
              updatedAt: r.updated_at,
            }));
          }
        } catch (err) {
          console.error('Supabase hydration failed, using local cache:', err);
        }
      }

      if (!cancelled) {
        setState(syncHierarchy(baseState));
        setLoaded(true);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Generate dynamic reminders from real upcoming exams/deadlines/tasks
  useEffect(() => {
    if (!loaded) return;
    const generated: AppNotification[] = [];

    if (state.settings.examReminders) {
      state.exams
        .filter((e) => !e.completed)
        .forEach((e) => {
          const days = daysBetweenDateStrings(todayStr, e.examDate);
          if (days >= 0 && days <= 7) {
            generated.push({
              id: `notif-exam-${e.id}-${todayStr}`,
              title: days === 0 ? `Exam Today: ${e.name}` : `Upcoming Exam (${days}d): ${e.name}`,
              message: `${e.subjectName} exam on ${e.examDate}`,
              kind: 'exam',
              read: false,
              actionHref: '/exams',
              createdAt: new Date().toISOString(),
            });
          }
        });
    }

    if (state.settings.taskReminders) {
      const overdueCount = state.tasks.filter(
        (t) => !t.completed && t.scheduledDate && t.scheduledDate < todayStr
      ).length;
      if (overdueCount > 0) {
        generated.push({
          id: `notif-overdue-${todayStr}`,
          title: `${overdueCount} Overdue Task${overdueCount > 1 ? 's' : ''}`,
          message: 'Move unfinished tasks to today or tomorrow in Today Planner.',
          kind: 'task',
          read: false,
          actionHref: '/today',
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (generated.length > 0) {
      setState((prev) => {
        const existingIds = new Set(prev.notifications.map((n) => n.id));
        const fresh = generated.filter((g) => !existingIds.has(g.id));
        if (fresh.length === 0) return prev;
        return { ...prev, notifications: [...fresh, ...prev.notifications].slice(0, 30) };
      });
    }
  }, [loaded, todayStr, state.exams, state.tasks, state.settings.examReminders, state.settings.taskReminders]);

  const syncToSupabase = useCallback(
    async (snapshot: CommandCenterState) => {
      if (!supabase || !userId) {
        setSaveStatus('saved');
        return;
      }
      setSaveStatus('saving');
      setSaveError(null);

      try {
        // Upsert profile & settings
        const { error: pErr } = await supabase.from('profiles').upsert({
          id: userId,
          full_name: snapshot.profile.fullName,
          avatar_url: snapshot.profile.avatarUrl ?? null,
          semester: snapshot.profile.semester,
          degree: snapshot.profile.degree,
          onboarding_completed: snapshot.profile.onboardingCompleted,
        });
        if (pErr) throw pErr;

        const { error: sErr } = await supabase.from('user_settings').upsert(
          {
            user_id: userId,
            theme: snapshot.settings.theme,
            timezone: snapshot.settings.timezone,
            week_start_day: snapshot.settings.weekStartDay,
            daily_study_target_hours: snapshot.settings.dailyStudyTargetHours,
            default_focus_minutes: snapshot.settings.defaultFocusMinutes,
            date_format: snapshot.settings.dateFormat,
            time_format: snapshot.settings.timeFormat,
            browser_notifications: snapshot.settings.browserNotifications,
            exam_reminders: snapshot.settings.examReminders,
            task_reminders: snapshot.settings.taskReminders,
            habit_reminders: snapshot.settings.habitReminders,
            sound_enabled: snapshot.settings.soundEnabled,
          },
          { onConflict: 'user_id' }
        );
        if (sErr) throw sErr;

        // Sync collections via upsert (and delete removed items)
        const syncTable = async (table: string, rows: Record<string, unknown>[], conflictCol = 'id') => {
          if (rows.length > 0) {
            const { error } = await supabase.from(table).upsert(rows, { onConflict: conflictCol });
            if (error) throw error;
          }
        };

        await syncTable(
          'subjects',
          snapshot.subjects.map((s) => ({
            id: s.id,
            user_id: userId,
            name: s.name,
            code: s.code ?? null,
            semester: s.semester,
            professor: s.professor ?? null,
            credits: s.credits,
            syllabus: s.syllabus ?? null,
            topics: s.topics,
            weak_topics: s.weakTopics,
            marks_obtained: s.marksObtained ?? null,
            total_marks: s.totalMarks ?? null,
            color: s.color,
          }))
        );

        await syncTable(
          'monthly_goals',
          snapshot.monthlyGoals.map((mg) => ({
            id: mg.id,
            user_id: userId,
            title: mg.title,
            description: mg.description ?? null,
            month_key: mg.monthKey,
            category: mg.category,
            subject_id: mg.subjectId ?? null,
            target_study_hours: mg.targetStudyHours,
            deadline: mg.deadline ?? null,
            milestones: mg.milestones,
            subtasks: mg.subtasks,
            reflection: mg.reflection ?? null,
            progress: mg.progress,
            status: mg.status,
          }))
        );

        await syncTable(
          'weekly_targets',
          snapshot.weeklyTargets.map((wt) => ({
            id: wt.id,
            user_id: userId,
            monthly_goal_id: wt.monthlyGoalId ?? null,
            subject_id: wt.subjectId ?? null,
            title: wt.title,
            category: wt.category,
            start_date: wt.startDate,
            deadline: wt.deadline,
            target_quantity: wt.targetQuantity,
            completed_quantity: wt.completedQuantity,
            unit: wt.unit,
            priority: wt.priority,
            status: wt.status,
            review_notes: wt.reviewNotes ?? null,
          }))
        );

        await syncTable(
          'exams',
          snapshot.exams.map((e) => ({
            id: e.id,
            user_id: userId,
            subject_id: e.subjectId ?? null,
            name: e.name,
            subject_name: e.subjectName,
            exam_date: e.examDate,
            exam_time: e.examTime ?? null,
            total_marks: e.totalMarks,
            target_marks: e.targetMarks ?? null,
            actual_marks: e.actualMarks ?? null,
            exam_type: e.examType,
            syllabus: e.syllabus ?? null,
            practice_questions_done: e.practiceQuestionsDone,
            mock_scores: e.mockScores,
            weak_topics: e.weakTopics,
            notes: e.notes ?? null,
            completed: e.completed,
          }))
        );

        await syncTable(
          'exam_topics',
          snapshot.examTopics.map((et) => ({
            id: et.id,
            user_id: userId,
            exam_id: et.examId,
            title: et.title,
            completed: et.completed,
            revised: et.revised,
            is_weak: et.isWeak,
            estimated_hours: et.estimatedHours,
            sort_order: et.sortOrder,
          }))
        );

        await syncTable(
          'tasks',
          snapshot.tasks.map((t) => ({
            id: t.id,
            user_id: userId,
            subject_id: t.subjectId ?? null,
            weekly_target_id: t.weeklyTargetId ?? null,
            monthly_goal_id: t.monthlyGoalId ?? null,
            exam_id: t.examId ?? null,
            title: t.title,
            description: t.description ?? null,
            category: t.category,
            subject_name: t.subjectName ?? null,
            scheduled_date: t.scheduledDate ?? null,
            start_time: t.startTime ?? null,
            end_time: t.endTime ?? null,
            estimated_minutes: t.estimatedMinutes,
            actual_minutes: t.actualMinutes,
            priority: t.priority,
            quadrant: t.quadrant,
            status: t.status,
            completed: t.completed,
            completed_at: t.completedAt ?? null,
            notes: t.notes ?? null,
            sort_order: t.sortOrder,
          }))
        );

        await syncTable(
          'goals',
          snapshot.goals.map((g) => ({
            id: g.id,
            user_id: userId,
            title: g.title,
            description: g.description ?? null,
            category: g.category,
            horizon: g.horizon,
            deadline: g.deadline ?? null,
            milestones: g.milestones,
            priority: g.priority,
            progress: g.progress,
            status: g.status,
            related_task_ids: g.relatedTaskIds,
          }))
        );

        await syncTable(
          'focus_sessions',
          snapshot.focusSessions.map((fs) => ({
            id: fs.id,
            user_id: userId,
            subject_id: fs.subjectId ?? null,
            task_id: fs.taskId ?? null,
            exam_id: fs.examId ?? null,
            mode: fs.mode,
            objective: fs.objective ?? null,
            planned_minutes: fs.plannedMinutes,
            actual_minutes: fs.actualMinutes,
            started_at: fs.startedAt,
            ended_at: fs.endedAt,
            session_date: fs.sessionDate,
          }))
        );

        await syncTable(
          'coding_problems',
          snapshot.codingProblems.map((cp) => ({
            id: cp.id,
            user_id: userId,
            problem_name: cp.problemName,
            problem_url: cp.problemUrl ?? null,
            platform: cp.platform,
            difficulty: cp.difficulty,
            rating: cp.rating ?? null,
            topic: cp.topic,
            date_solved: cp.dateSolved,
            time_taken_minutes: cp.timeTakenMinutes,
            solved_independently: cp.solvedIndependently,
            needs_revision: cp.needsRevision,
            notes: cp.notes ?? null,
          }))
        );

        await syncTable(
          'habits',
          snapshot.habits.map((h) => ({
            id: h.id,
            user_id: userId,
            name: h.name,
            habit_type: h.habitType,
            target_value: h.targetValue,
            unit: h.unit,
            category: h.category,
            archived: h.archived,
          }))
        );

        await syncTable(
          'habit_entries',
          snapshot.habitEntries.map((he) => ({
            id: he.id,
            user_id: userId,
            habit_id: he.habitId,
            entry_date: he.entryDate,
            value: he.value,
            completed: he.completed,
          }))
        );

        await syncTable(
          'notes',
          snapshot.notes.map((n) => ({
            id: n.id,
            user_id: userId,
            subject_id: n.subjectId ?? null,
            title: n.title,
            content: n.content,
            category: n.category,
            tags: n.tags,
            pinned: n.pinned,
          }))
        );

        await syncTable(
          'research_entries',
          snapshot.researchEntries.map((re) => ({
            id: re.id,
            user_id: userId,
            title: re.title,
            entry_type: re.entryType,
            crop_or_topic: re.cropOrTopic ?? null,
            hypothesis: re.hypothesis ?? null,
            observations: re.observations,
            conclusions: re.conclusions ?? null,
            tags: re.tags,
            status: re.status,
          }))
        );

        await syncTable(
          'daily_reviews',
          snapshot.dailyReviews.map((dr) => ({
            id: dr.id,
            user_id: userId,
            review_date: dr.reviewDate,
            completed_summary: dr.completedSummary,
            incomplete_summary: dr.incompleteSummary,
            learned: dr.learned,
            distractions: dr.distractions,
            improve_tomorrow: dr.improveTomorrow,
            tomorrow_mit: dr.tomorrowMit,
            productivity_score: dr.productivityScore,
          }))
        );

        dirtyRef.current = false;
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setSaveError(err instanceof Error ? err.message : 'Failed to save to cloud');
      }
    },
    [supabase, userId]
  );

  // Auto-save every 5 seconds when there are pending changes, and flush on tab hide
  useEffect(() => {
    const intervalId = setInterval(() => {
      if (dirtyRef.current) {
        syncToSupabase(latestStateRef.current);
      }
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && dirtyRef.current) {
        syncToSupabase(latestStateRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [syncToSupabase]);

  const commitState = useCallback(
    (updater: (prev: CommandCenterState) => CommandCenterState) => {
      setState((prev) => {
        const next = syncHierarchy(updater(prev));
        const storageKey = `${STORAGE_PREFIX}${userId || 'local-user'}`;
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore quota error
        }
        dirtyRef.current = true;
        setSaveStatus('saving');
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = setTimeout(() => {
          syncToSupabase(next);
        }, 5000);
        return next;
      });
    },
    [userId, syncToSupabase]
  );

  const deleteRemoteRow = useCallback(
    async (table: string, id: string) => {
      if (!supabase || !userId) return;
      await supabase.from(table).delete().eq('id', id).eq('user_id', userId);
    },
    [supabase, userId]
  );

  const retrySync = useCallback(async () => {
    await syncToSupabase(latestStateRef.current);
  }, [syncToSupabase]);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      commitState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
    },
    [commitState]
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      commitState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    },
    [commitState]
  );

  // Subjects
  const addSubject = useCallback(
    (subject: Omit<Subject, 'id' | 'createdAt'>): Subject => {
      const created: Subject = { ...subject, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
      return created;
    },
    [commitState]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Subject>) => {
      commitState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    [commitState]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      deleteRemoteRow('subjects', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Tasks
  const addTask = useCallback(
    (task: Omit<Task, 'id' | 'createdAt' | 'sortOrder'>): Task => {
      const created: Task = {
        ...task,
        id: generateId(),
        sortOrder: latestStateRef.current.tasks.length,
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, tasks: [...prev.tasks, created] }));
      return created;
    },
    [commitState]
  );

  const addTasksBulk = useCallback(
    (tasks: Array<Omit<Task, 'id' | 'createdAt' | 'sortOrder'>>) => {
      const now = new Date().toISOString();
      commitState((prev) => {
        const baseOrder = prev.tasks.length;
        const created: Task[] = tasks.map((t, idx) => ({
          ...t,
          id: generateId(),
          sortOrder: baseOrder + idx,
          createdAt: now,
        }));
        return { ...prev, tasks: [...prev.tasks, ...created] };
      });
    },
    [commitState]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      commitState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [commitState]
  );

  const deleteTask = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      deleteRemoteRow('tasks', id);
    },
    [commitState, deleteRemoteRow]
  );

  const duplicateTask = useCallback(
    (id: string) => {
      const orig = latestStateRef.current.tasks.find((t) => t.id === id);
      if (!orig) return;
      const copy: Task = {
        ...orig,
        id: generateId(),
        title: `${orig.title} (Copy)`,
        completed: false,
        completedAt: undefined,
        status: 'todo',
        sortOrder: latestStateRef.current.tasks.length,
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, tasks: [...prev.tasks, copy] }));
    },
    [commitState]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextDone = !t.completed;
          return {
            ...t,
            completed: nextDone,
            status: nextDone ? 'completed' : 'todo',
            completedAt: nextDone ? new Date().toISOString() : undefined,
          };
        }),
      }));
    },
    [commitState]
  );

  const reorderTasks = useCallback(
    (orderedIds: string[]) => {
      commitState((prev) => {
        const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            orderMap.has(t.id) ? { ...t, sortOrder: orderMap.get(t.id)! } : t
          ),
        };
      });
    },
    [commitState]
  );

  const moveUnfinishedToTomorrow = useCallback(
    (fromDate: string): number => {
      const tomorrow = addDaysToDateString(fromDate, 1);
      const count = latestStateRef.current.tasks.filter(
        (t) => t.scheduledDate === fromDate && !t.completed
      ).length;
      if (count === 0) return 0;
      commitState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.scheduledDate === fromDate && !t.completed
            ? { ...t, scheduledDate: tomorrow, status: 'deferred' }
            : t
        ),
      }));
      return count;
    },
    [commitState]
  );

  // Schedule Templates
  const addScheduleTemplate = useCallback(
    (tpl: Omit<ScheduleTemplate, 'id'>) => {
      commitState((prev) => ({
        ...prev,
        scheduleTemplates: [...prev.scheduleTemplates, { ...tpl, id: generateId() }],
      }));
    },
    [commitState]
  );

  const deleteScheduleTemplate = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        scheduleTemplates: prev.scheduleTemplates.filter((t) => t.id !== id),
      }));
    },
    [commitState]
  );

  // Weekly Targets
  const addWeeklyTarget = useCallback(
    (target: Omit<WeeklyTarget, 'id' | 'createdAt'>): WeeklyTarget => {
      const created: WeeklyTarget = { ...target, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, weeklyTargets: [...prev.weeklyTargets, created] }));
      return created;
    },
    [commitState]
  );

  const updateWeeklyTarget = useCallback(
    (id: string, patch: Partial<WeeklyTarget>) => {
      commitState((prev) => ({
        ...prev,
        weeklyTargets: prev.weeklyTargets.map((wt) => (wt.id === id ? { ...wt, ...patch } : wt)),
      }));
    },
    [commitState]
  );

  const deleteWeeklyTarget = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        weeklyTargets: prev.weeklyTargets.filter((wt) => wt.id !== id),
      }));
      deleteRemoteRow('weekly_targets', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Monthly Goals
  const addMonthlyGoal = useCallback(
    (goal: Omit<MonthlyGoal, 'id' | 'createdAt'>): MonthlyGoal => {
      const created: MonthlyGoal = { ...goal, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, monthlyGoals: [...prev.monthlyGoals, created] }));
      return created;
    },
    [commitState]
  );

  const updateMonthlyGoal = useCallback(
    (id: string, patch: Partial<MonthlyGoal>) => {
      commitState((prev) => ({
        ...prev,
        monthlyGoals: prev.monthlyGoals.map((mg) => (mg.id === id ? { ...mg, ...patch } : mg)),
      }));
    },
    [commitState]
  );

  const deleteMonthlyGoal = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        monthlyGoals: prev.monthlyGoals.filter((mg) => mg.id !== id),
      }));
      deleteRemoteRow('monthly_goals', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Hierarchical Goals
  const addGoal = useCallback(
    (goal: Omit<Goal, 'id' | 'createdAt'>): Goal => {
      const created: Goal = { ...goal, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, goals: [...prev.goals, created] }));
      return created;
    },
    [commitState]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      commitState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
    },
    [commitState]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
      deleteRemoteRow('goals', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Exams
  const addExam = useCallback(
    (exam: Omit<Exam, 'id' | 'createdAt'>, initialTopics: string[] = []): Exam => {
      const examId = generateId();
      const created: Exam = { ...exam, id: examId, createdAt: new Date().toISOString() };
      const topics: ExamTopic[] = initialTopics
        .map((t) => t.trim())
        .filter(Boolean)
        .map((title, idx) => ({
          id: generateId(),
          examId,
          title,
          completed: false,
          revised: false,
          isWeak: false,
          estimatedHours: 1.5,
          sortOrder: idx,
        }));
      commitState((prev) => ({
        ...prev,
        exams: [...prev.exams, created],
        examTopics: [...prev.examTopics, ...topics],
      }));
      return created;
    },
    [commitState]
  );

  const updateExam = useCallback(
    (id: string, patch: Partial<Exam>) => {
      commitState((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
    },
    [commitState]
  );

  const deleteExam = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
        examTopics: prev.examTopics.filter((et) => et.examId !== id),
      }));
      deleteRemoteRow('exams', id);
    },
    [commitState, deleteRemoteRow]
  );

  const addExamTopic = useCallback(
    (examId: string, title: string, estimatedHours = 1.5) => {
      const topic: ExamTopic = {
        id: generateId(),
        examId,
        title,
        completed: false,
        revised: false,
        isWeak: false,
        estimatedHours,
        sortOrder: latestStateRef.current.examTopics.filter((t) => t.examId === examId).length,
      };
      commitState((prev) => ({ ...prev, examTopics: [...prev.examTopics, topic] }));
    },
    [commitState]
  );

  const updateExamTopic = useCallback(
    (id: string, patch: Partial<ExamTopic>) => {
      commitState((prev) => ({
        ...prev,
        examTopics: prev.examTopics.map((et) => (et.id === id ? { ...et, ...patch } : et)),
      }));
    },
    [commitState]
  );

  const deleteExamTopic = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        examTopics: prev.examTopics.filter((et) => et.id !== id),
      }));
      deleteRemoteRow('exam_topics', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Focus
  const addFocusSession = useCallback(
    (session: Omit<FocusSession, 'id'>): FocusSession => {
      const created: FocusSession = { ...session, id: generateId() };
      commitState((prev) => ({ ...prev, focusSessions: [...prev.focusSessions, created] }));
      return created;
    },
    [commitState]
  );

  // Coding
  const addCodingProblem = useCallback(
    (problem: Omit<CodingProblem, 'id' | 'createdAt'>): CodingProblem => {
      const created: CodingProblem = { ...problem, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, codingProblems: [created, ...prev.codingProblems] }));
      return created;
    },
    [commitState]
  );

  const updateCodingProblem = useCallback(
    (id: string, patch: Partial<CodingProblem>) => {
      commitState((prev) => ({
        ...prev,
        codingProblems: prev.codingProblems.map((cp) => (cp.id === id ? { ...cp, ...patch } : cp)),
      }));
    },
    [commitState]
  );

  const deleteCodingProblem = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        codingProblems: prev.codingProblems.filter((cp) => cp.id !== id),
      }));
      deleteRemoteRow('coding_problems', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Habits
  const addHabit = useCallback(
    (habit: Omit<Habit, 'id' | 'createdAt'>): Habit => {
      const created: Habit = { ...habit, id: generateId(), createdAt: new Date().toISOString() };
      commitState((prev) => ({ ...prev, habits: [...prev.habits, created] }));
      return created;
    },
    [commitState]
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Habit>) => {
      commitState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      }));
    },
    [commitState]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitEntries: prev.habitEntries.filter((he) => he.habitId !== id),
      }));
      deleteRemoteRow('habits', id);
    },
    [commitState, deleteRemoteRow]
  );

  const setHabitEntry = useCallback(
    (habitId: string, entryDate: string, value: number, completed: boolean) => {
      commitState((prev) => {
        const existing = prev.habitEntries.find(
          (e) => e.habitId === habitId && e.entryDate === entryDate
        );
        if (existing) {
          return {
            ...prev,
            habitEntries: prev.habitEntries.map((e) =>
              e.id === existing.id ? { ...e, value, completed } : e
            ),
          };
        }
        const created: HabitEntry = { id: generateId(), habitId, entryDate, value, completed };
        return { ...prev, habitEntries: [...prev.habitEntries, created] };
      });
    },
    [commitState]
  );

  // Notes
  const addNote = useCallback(
    (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>): Note => {
      const now = new Date().toISOString();
      const created: Note = { ...note, id: generateId(), createdAt: now, updatedAt: now };
      commitState((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
      return created;
    },
    [commitState]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) => {
      commitState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
        ),
      }));
    },
    [commitState]
  );

  const deleteNote = useCallback(
    (id: string) => {
      commitState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
      deleteRemoteRow('notes', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Research
  const addResearchEntry = useCallback(
    (entry: Omit<ResearchEntry, 'id' | 'createdAt' | 'updatedAt'>): ResearchEntry => {
      const now = new Date().toISOString();
      const created: ResearchEntry = { ...entry, id: generateId(), createdAt: now, updatedAt: now };
      commitState((prev) => ({ ...prev, researchEntries: [created, ...prev.researchEntries] }));
      return created;
    },
    [commitState]
  );

  const updateResearchEntry = useCallback(
    (id: string, patch: Partial<ResearchEntry>) => {
      commitState((prev) => ({
        ...prev,
        researchEntries: prev.researchEntries.map((r) =>
          r.id === id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r
        ),
      }));
    },
    [commitState]
  );

  const deleteResearchEntry = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        researchEntries: prev.researchEntries.filter((r) => r.id !== id),
      }));
      deleteRemoteRow('research_entries', id);
    },
    [commitState, deleteRemoteRow]
  );

  // Daily Review
  const upsertDailyReview = useCallback(
    (review: Omit<DailyReview, 'id' | 'updatedAt'>) => {
      commitState((prev) => {
        const existing = prev.dailyReviews.find((r) => r.reviewDate === review.reviewDate);
        const now = new Date().toISOString();
        if (existing) {
          return {
            ...prev,
            dailyReviews: prev.dailyReviews.map((r) =>
              r.id === existing.id ? { ...r, ...review, updatedAt: now } : r
            ),
          };
        }
        const created: DailyReview = { ...review, id: generateId(), updatedAt: now };
        return { ...prev, dailyReviews: [created, ...prev.dailyReviews] };
      });
    },
    [commitState]
  );

  // Notifications
  const markNotificationRead = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [commitState]
  );

  const markAllNotificationsRead = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [commitState]);

  const clearNotifications = useCallback(() => {
    commitState((prev) => ({ ...prev, notifications: [] }));
  }, [commitState]);

  // Import / Reset
  const importState = useCallback(
    (data: Partial<CommandCenterState>) => {
      commitState((prev) => ({
        ...prev,
        ...data,
        profile: { ...prev.profile, ...(data.profile || {}), id: prev.profile.id },
        settings: { ...prev.settings, ...(data.settings || {}) },
      }));
    },
    [commitState]
  );

  const resetAllData = useCallback(() => {
    commitState((prev) => ({
      ...INITIAL_STATE,
      profile: { ...INITIAL_STATE.profile, id: prev.profile.id, fullName: prev.profile.fullName },
      settings: prev.settings,
    }));
  }, [commitState]);

  return (
    <CommandStoreContext.Provider
      value={{
        state,
        loaded,
        saveStatus,
        saveError,
        supabaseEnabled,
        userId,
        userEmail,
        todayStr,
        retrySync,
        updateProfile,
        updateSettings,
        addSubject,
        updateSubject,
        deleteSubject,
        addTask,
        addTasksBulk,
        updateTask,
        deleteTask,
        duplicateTask,
        toggleTaskComplete,
        reorderTasks,
        moveUnfinishedToTomorrow,
        addScheduleTemplate,
        deleteScheduleTemplate,
        addWeeklyTarget,
        updateWeeklyTarget,
        deleteWeeklyTarget,
        addMonthlyGoal,
        updateMonthlyGoal,
        deleteMonthlyGoal,
        addGoal,
        updateGoal,
        deleteGoal,
        addExam,
        updateExam,
        deleteExam,
        addExamTopic,
        updateExamTopic,
        deleteExamTopic,
        addFocusSession,
        addCodingProblem,
        updateCodingProblem,
        deleteCodingProblem,
        addHabit,
        updateHabit,
        deleteHabit,
        setHabitEntry,
        addNote,
        updateNote,
        deleteNote,
        addResearchEntry,
        updateResearchEntry,
        deleteResearchEntry,
        upsertDailyReview,
        markNotificationRead,
        markAllNotificationsRead,
        clearNotifications,
        importState,
        resetAllData,
      }}
    >
      {children}
    </CommandStoreContext.Provider>
  );
}

export function useCommandStore() {
  const ctx = useContext(CommandStoreContext);
  if (!ctx) throw new Error('useCommandStore must be used inside CommandStoreProvider');
  return ctx;
}
