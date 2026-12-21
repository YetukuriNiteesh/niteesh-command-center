import { CommandCenterState, ScheduleTemplate } from '@/types';

export const TASK_CATEGORIES = [
  'College',
  'Mathematics',
  'Programming',
  'DSA',
  'Codeforces',
  'Java',
  'C++',
  'Python',
  'Revision',
  'Assignments',
  'Exam preparation',
  'Farming research',
  'Exercise',
  'Meals',
  'Rest',
  'Personal',
  'Other',
] as const;

export const EXAM_TYPES = [
  'Mid-semester',
  'End-semester',
  'Quiz',
  'Assignment',
  'Practical',
  'Coding contest',
  'Mock test',
  'Other',
] as const;

export const CODING_PLATFORMS = [
  'Codeforces',
  'LeetCode',
  'HackerRank',
  'CodeChef',
  'Other',
] as const;

export const CODING_TOPICS = [
  'Arrays',
  'Strings',
  'Mathematics',
  'Greedy',
  'Sorting',
  'Binary search',
  'Prefix sums',
  'Difference arrays',
  'Recursion',
  'Backtracking',
  'Dynamic programming',
  'Graphs',
  'Trees',
  'STL',
  'Other',
] as const;

export const GOAL_CATEGORIES = [
  'Academic',
  'Coding',
  'Career',
  'Personal',
  'Health',
  'Farming',
  'Financial learning',
  'Other',
] as const;

export const NOTE_CATEGORIES = [
  'Study notes',
  'Coding notes',
  'Exam revision',
  'Farming research',
  'Ideas',
  'Personal',
  'Other',
] as const;

export const STARTER_SUBJECT_PRESETS = [
  { name: 'Mathematics', code: 'MATH101', credits: 4, color: '#dc2626' },
  { name: 'Data Structures & Algorithms', code: 'CS201', credits: 4, color: '#ef4444' },
  { name: 'Java Programming', code: 'CS202', credits: 3, color: '#f97316' },
  { name: 'C++ & STL', code: 'CS203', credits: 3, color: '#eab308' },
  { name: 'Python Programming', code: 'CS204', credits: 3, color: '#22c55e' },
  { name: 'Codeforces & Competitive Programming', code: 'CP101', credits: 2, color: '#3b82f6' },
];

export const DEFAULT_SCHEDULE_TEMPLATES: ScheduleTemplate[] = [
  {
    id: 'tpl-college',
    name: 'College Day',
    templateType: 'college',
    blocks: [
      { title: 'Morning Routine & Breakfast', category: 'Meals', startTime: '07:00', endTime: '08:00', priority: 'medium' },
      { title: 'College Lectures', category: 'College', startTime: '09:00', endTime: '13:00', priority: 'high' },
      { title: 'Lunch & Short Rest', category: 'Meals', startTime: '13:00', endTime: '14:00', priority: 'low' },
      { title: 'Core Subject Study / Assignments', category: 'Assignments', startTime: '16:30', endTime: '18:30', priority: 'high' },
      { title: 'DSA & Codeforces Practice', category: 'Codeforces', startTime: '19:30', endTime: '21:00', priority: 'high' },
    ],
  },
  {
    id: 'tpl-weekend',
    name: 'Weekend Deep Focus',
    templateType: 'weekend',
    blocks: [
      { title: 'Deep Work: Mathematics / Core Subject', category: 'Mathematics', startTime: '08:30', endTime: '11:00', priority: 'high' },
      { title: 'Coding Contest / Problem Solving', category: 'DSA', startTime: '11:30', endTime: '13:00', priority: 'high' },
      { title: 'Farming Research & Reading', category: 'Farming research', startTime: '16:00', endTime: '17:30', priority: 'medium' },
      { title: 'Weekly Revision & Planning', category: 'Revision', startTime: '18:30', endTime: '20:00', priority: 'medium' },
    ],
  },
  {
    id: 'tpl-exam',
    name: 'Exam Preparation Day',
    templateType: 'exam',
    blocks: [
      { title: 'High-Weightage Syllabus Block 1', category: 'Exam preparation', startTime: '08:00', endTime: '10:30', priority: 'critical' },
      { title: 'Practice Questions & PYQs', category: 'Exam preparation', startTime: '11:00', endTime: '13:00', priority: 'critical' },
      { title: 'Weak Topics Revision', category: 'Revision', startTime: '15:00', endTime: '17:30', priority: 'high' },
      { title: 'Mock Test & Error Analysis', category: 'Exam preparation', startTime: '19:00', endTime: '21:00', priority: 'high' },
    ],
  },
  {
    id: 'tpl-coding',
    name: 'Coding Practice Day',
    templateType: 'coding',
    blocks: [
      { title: 'DSA Concept & Implementation', category: 'DSA', startTime: '09:00', endTime: '11:00', priority: 'high' },
      { title: 'Codeforces Problem Set', category: 'Codeforces', startTime: '11:30', endTime: '13:30', priority: 'high' },
      { title: 'Upsolving & Editorial Review', category: 'Programming', startTime: '16:00', endTime: '18:00', priority: 'medium' },
    ],
  },
  {
    id: 'tpl-revision',
    name: 'Revision Day',
    templateType: 'revision',
    blocks: [
      { title: 'Active Recall: Lecture Notes', category: 'Revision', startTime: '09:00', endTime: '11:00', priority: 'high' },
      { title: 'Formula & Concept Sheet Review', category: 'Mathematics', startTime: '11:30', endTime: '13:00', priority: 'high' },
      { title: 'Past Mistakes & Weak Topics', category: 'Revision', startTime: '16:00', endTime: '18:00', priority: 'medium' },
    ],
  },
];

export const MOTIVATIONAL_QUOTES = [
  'Discipline compounds quietly every single day.',
  'Win the morning hour, and the rest of the day follows.',
  'Small consistent blocks beat occasional marathons.',
  'Master the fundamentals; the harder problems become routine.',
  'Clarity of plan creates speed of execution.',
  'Every solved problem sharpens your edge.',
  'Show up for your targets even when motivation is low.',
];

export const INITIAL_STATE: CommandCenterState = {
  profile: {
    id: 'local-user',
    fullName: 'Niteesh',
    semester: 'Semester 1',
    degree: 'B.Tech Computer Science',
    onboardingCompleted: false,
  },
  settings: {
    theme: 'dark',
    timezone: 'Asia/Kolkata',
    weekStartDay: 'monday',
    dailyStudyTargetHours: 6,
    defaultFocusMinutes: 25,
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12h',
    browserNotifications: false,
    examReminders: true,
    taskReminders: true,
    habitReminders: true,
    soundEnabled: true,
  },
  subjects: [],
  tasks: [],
  scheduleTemplates: DEFAULT_SCHEDULE_TEMPLATES,
  weeklyTargets: [],
  monthlyGoals: [],
  goals: [],
  exams: [],
  examTopics: [],
  focusSessions: [],
  codingProblems: [],
  habits: [],
  habitEntries: [],
  notes: [],
  researchEntries: [],
  dailyReviews: [],
  notifications: [],
};
