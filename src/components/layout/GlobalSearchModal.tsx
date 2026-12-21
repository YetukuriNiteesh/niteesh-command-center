'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, CheckSquare, FileText, GraduationCap, BookOpen, Target, Code2, Sprout, X } from 'lucide-react';
import { useCommandStore } from '@/lib/store/useCommandStore';

interface SearchResult {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  href: string;
  icon: React.ReactNode;
}

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useCommandStore();
  const [query, setQuery] = useState('');
  const router = useRouter();

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const items: SearchResult[] = [];

    state.tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
        items.push({
          id: `t-${t.id}`,
          type: 'Task',
          title: t.title,
          subtitle: `${t.category}${t.scheduledDate ? ` • ${t.scheduledDate}` : ''}`,
          href: '/today',
          icon: <CheckSquare className="w-4 h-4 text-red-400" />,
        });
      }
    });

    state.exams.forEach((e) => {
      if (e.name.toLowerCase().includes(q) || e.subjectName.toLowerCase().includes(q)) {
        items.push({
          id: `e-${e.id}`,
          type: 'Exam',
          title: e.name,
          subtitle: `${e.subjectName} • ${e.examDate}`,
          href: '/exams',
          icon: <GraduationCap className="w-4 h-4 text-orange-400" />,
        });
      }
    });

    state.subjects.forEach((s) => {
      if (s.name.toLowerCase().includes(q) || (s.code && s.code.toLowerCase().includes(q))) {
        items.push({
          id: `s-${s.id}`,
          type: 'Subject',
          title: s.name,
          subtitle: `${s.semester}${s.code ? ` • ${s.code}` : ''}`,
          href: '/subjects',
          icon: <BookOpen className="w-4 h-4 text-blue-400" />,
        });
      }
    });

    state.notes.forEach((n) => {
      if (n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) {
        items.push({
          id: `n-${n.id}`,
          type: 'Note',
          title: n.title,
          subtitle: n.category,
          href: '/notes',
          icon: <FileText className="w-4 h-4 text-emerald-400" />,
        });
      }
    });

    state.goals.forEach((g) => {
      if (g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)) {
        items.push({
          id: `g-${g.id}`,
          type: 'Goal',
          title: g.title,
          subtitle: `${g.horizon} • ${g.category}`,
          href: '/goals',
          icon: <Target className="w-4 h-4 text-purple-400" />,
        });
      }
    });

    state.codingProblems.forEach((cp) => {
      if (cp.problemName.toLowerCase().includes(q) || cp.topic.toLowerCase().includes(q) || cp.platform.toLowerCase().includes(q)) {
        items.push({
          id: `cp-${cp.id}`,
          type: 'Coding',
          title: cp.problemName,
          subtitle: `${cp.platform} • ${cp.topic}`,
          href: '/coding',
          icon: <Code2 className="w-4 h-4 text-yellow-400" />,
        });
      }
    });

    state.researchEntries.forEach((re) => {
      if (re.title.toLowerCase().includes(q) || re.observations.toLowerCase().includes(q)) {
        items.push({
          id: `re-${re.id}`,
          type: 'Research',
          title: re.title,
          subtitle: re.entryType,
          href: '/research',
          icon: <Sprout className="w-4 h-4 text-lime-400" />,
        });
      }
    });

    return items.slice(0, 20);
  }, [query, state]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, exams, subjects, notes, goals, coding problems, research..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button onClick={onClose} className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]" aria-label="Close search">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {!query.trim() ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">
              Type to search across all modules. Press Esc to close.
            </p>
          ) : results.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">No matching items found.</p>
          ) : (
            <div className="space-y-1">
              {results.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    router.push(r.href);
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-red-600/10 transition"
                >
                  {r.icon}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">{r.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">{r.subtitle}</div>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                    {r.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
