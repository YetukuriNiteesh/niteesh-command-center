export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4';
export type TaskStatus = 'todo' | 'in_progress' | 'completed' | 'deferred';
export type ThemeMode = 'dark' | 'light';

export interface UserProfile {
  id: string;
  fullName: string;
  avatarUrl?: string;
  semester: string;
  degree: string;
  onboardingCompleted: boolean;
}

export interface UserSettings {
  theme: ThemeMode;
  timezone: string;
  weekStartDay: 'monday' | 'sunday';
  dailyStudyTargetHours: number;
  defaultFocusMinutes: number;
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
  timeFormat: '12h' | '24h';
  browserNotifications: boolean;
  examReminders: boolean;
  taskReminders: boolean;
  habitReminders: boolean;
  soundEnabled: boolean;
}

export interface SubjectTopic {
  id: string;
  title: string;
  completed: boolean;
  revised: boolean;
  isWeak: boolean;
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  semester: string;
  professor?: string;
  credits: number;
  syllabus?: string;
  topics: SubjectTopic[];
  weakTopics: string[];
  marksObtained?: number;
  totalMarks?: number;
  color: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  category: string;
  subjectId?: string;
  subjectName?: string;
  weeklyTargetId?: string;
  monthlyGoalId?: string;
  examId?: string;
  scheduledDate?: string; // YYYY-MM-DD
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  estimatedMinutes: number;
  actualMinutes: number;
  priority: Priority;
  quadrant: Quadrant;
  status: TaskStatus;
  completed: boolean;
  completedAt?: string;
  notes?: string;
  sortOrder: number;
  createdAt: string;
}

export interface ScheduleBlock {
  title: string;
  category: string;
  startTime: string;
  endTime: string;
  priority: Priority;
  description?: string;
}

export interface ScheduleTemplate {
  id: string;
  name: string;
  templateType: string;
  blocks: ScheduleBlock[];
}

export interface WeeklyTarget {
  id: string;
  monthlyGoalId?: string;
  subjectId?: string;
  title: string;
  category: string;
  startDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  targetQuantity: number;
  completedQuantity: number;
  unit: string;
  priority: Priority;
  status: 'pending' | 'in_progress' | 'completed' | 'carried_forward';
  reviewNotes?: string;
  createdAt: string;
}

export interface MilestoneItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface MonthlyGoal {
  id: string;
  title: string;
  description?: string;
  monthKey: string; // YYYY-MM
  category: string;
  subjectId?: string;
  targetStudyHours: number;
  deadline?: string;
  milestones: MilestoneItem[];
  subtasks: MilestoneItem[];
  reflection?: string;
  progress: number;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue' | 'archived';
  createdAt: string;
}

export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'semester' | 'yearly' | 'long_term';

export interface Goal {
  id: string;
  title: string;
  description?: string;
  category: string;
  horizon: GoalHorizon;
  deadline?: string;
  milestones: MilestoneItem[];
  priority: Priority;
  progress: number;
  status: 'active' | 'completed' | 'archived';
  relatedTaskIds: string[];
  createdAt: string;
}

export interface ExamTopic {
  id: string;
  examId: string;
  title: string;
  completed: boolean;
  revised: boolean;
  isWeak: boolean;
  estimatedHours: number;
  sortOrder: number;
}

export interface MockScore {
  id: string;
  title: string;
  score: number;
  total: number;
  date: string;
}

export interface Exam {
  id: string;
  subjectId?: string;
  name: string;
  subjectName: string;
  examDate: string; // YYYY-MM-DD
  examTime?: string;
  totalMarks: number;
  targetMarks?: number;
  actualMarks?: number;
  examType: string;
  syllabus?: string;
  practiceQuestionsDone: number;
  mockScores: MockScore[];
  weakTopics: string[];
  notes?: string;
  completed: boolean;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  subjectId?: string;
  taskId?: string;
  examId?: string;
  mode: 'pomodoro' | 'short_break' | 'long_break' | 'deep_work' | 'custom';
  objective?: string;
  plannedMinutes: number;
  actualMinutes: number;
  startedAt: string;
  endedAt: string;
  sessionDate: string; // YYYY-MM-DD
}

export interface CodingProblem {
  id: string;
  problemName: string;
  problemUrl?: string;
  platform: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  rating?: number;
  topic: string;
  dateSolved: string; // YYYY-MM-DD
  timeTakenMinutes: number;
  solvedIndependently: boolean;
  needsRevision: boolean;
  notes?: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  name: string;
  habitType: 'boolean' | 'quantity';
  targetValue: number;
  unit: string;
  category: string;
  archived: boolean;
  createdAt: string;
}

export interface HabitEntry {
  id: string;
  habitId: string;
  entryDate: string; // YYYY-MM-DD
  value: number;
  completed: boolean;
}

export interface Note {
  id: string;
  subjectId?: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchEntry {
  id: string;
  title: string;
  entryType: 'Experiment' | 'Observation' | 'Literature' | 'Future Research' | 'Field Note';
  cropOrTopic?: string;
  hypothesis?: string;
  observations: string;
  conclusions?: string;
  tags: string[];
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface DailyReview {
  id: string;
  reviewDate: string; // YYYY-MM-DD
  completedSummary: string;
  incompleteSummary: string;
  learned: string;
  distractions: string;
  improveTomorrow: string;
  tomorrowMit: string;
  productivityScore: number;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  kind: 'exam' | 'task' | 'focus' | 'habit' | 'target' | 'goal' | 'info';
  read: boolean;
  actionHref?: string;
  createdAt: string;
}

export interface CommandCenterState {
  profile: UserProfile;
  settings: UserSettings;
  subjects: Subject[];
  tasks: Task[];
  scheduleTemplates: ScheduleTemplate[];
  weeklyTargets: WeeklyTarget[];
  monthlyGoals: MonthlyGoal[];
  goals: Goal[];
  exams: Exam[];
  examTopics: ExamTopic[];
  focusSessions: FocusSession[];
  codingProblems: CodingProblem[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  notes: Note[];
  researchEntries: ResearchEntry[];
  dailyReviews: DailyReview[];
  notifications: AppNotification[];
}
