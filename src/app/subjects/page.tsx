'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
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
import { useCommandStore } from '@/lib/store/useCommandStore';
import { generateId, getStudyMinutesForSessions } from '@/lib/utils';

export default function SubjectsPage() {
  const { state, loaded, todayStr, addSubject, updateSubject, deleteSubject } = useCommandStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newTopic, setNewTopic] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState(state.profile.semester || 'Semester 1');
  const [professor, setProfessor] = useState('');
  const [credits, setCredits] = useState('4');
  const [syllabus, setSyllabus] = useState('');

  const activeSubject = useMemo(
    () => state.subjects.find((s) => s.id === selectedId) || state.subjects[0],
    [state.subjects, selectedId]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const topics = syllabus
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => ({ id: generateId(), title: t, completed: false, revised: false, isWeak: false }));

    const created = addSubject({
      name: name.trim(),
      code: code.trim() || undefined,
      semester,
      professor: professor.trim() || undefined,
      credits: Number(credits) || 4,
      syllabus: syllabus.trim() || undefined,
      topics,
      weakTopics: [],
      color: '#dc2626',
    });
    setSelectedId(created.id);
    setName('');
    setCode('');
    setProfessor('');
    setSyllabus('');
    setModalOpen(false);
    setToast('Subject created');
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
        title="Subject Workspaces"
        subtitle="Manage semester subjects, syllabus topics, marks, study hours, and related tasks"
        actions={
          <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        }
      />

      {state.subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No subjects yet"
          description="Add your college subjects (e.g. Mathematics, DSA, Java, C++, Python) to track syllabus completion and study hours."
          action={
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add Subject
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            {state.subjects.map((sub) => {
              const done = sub.topics.filter((t) => t.completed).length;
              const pct = sub.topics.length > 0 ? Math.round((done / sub.topics.length) * 100) : 0;
              const mins = getStudyMinutesForSessions(state.focusSessions, (s) => s.subjectId === sub.id);
              return (
                <div
                  key={sub.id}
                  onClick={() => setSelectedId(sub.id)}
                  className={`ncc-card p-4 cursor-pointer border ${
                    activeSubject?.id === sub.id ? 'border-red-500 ncc-red-glow' : ''
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <div>
                      <div className="font-bold text-sm">{sub.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {sub.code ? `${sub.code} • ` : ''}
                        {sub.semester} • {sub.credits} credits
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-red-400">{(mins / 60).toFixed(1)}h</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-2 mb-1">
                    <span>Syllabus</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {activeSubject && (
            <div className="lg:col-span-2 space-y-5">
              <Card>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-bold">{activeSubject.name}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {activeSubject.professor ? `Prof. ${activeSubject.professor} • ` : ''}
                      {activeSubject.semester} • {activeSubject.credits} Credits
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      deleteSubject(activeSubject.id);
                      setToast('Subject deleted');
                    }}
                    className="p-2 text-[var(--text-secondary)] hover:text-red-400"
                    aria-label="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Marks */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Study Hours</div>
                    <div className="text-lg font-bold">
                      {(getStudyMinutesForSessions(state.focusSessions, (s) => s.subjectId === activeSubject.id) / 60).toFixed(1)}h
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Related Tasks</div>
                    <div className="text-lg font-bold">
                      {state.tasks.filter((t) => t.subjectId === activeSubject.id).length}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)]">
                    <div className="text-xs text-[var(--text-secondary)]">Upcoming Exams</div>
                    <div className="text-lg font-bold">
                      {state.exams.filter((e) => e.subjectId === activeSubject.id && !e.completed && e.examDate >= todayStr).length}
                    </div>
                  </div>
                </div>

                {/* Topics */}
                <h3 className="text-sm font-semibold mb-2">Topics &amp; Revision History</h3>
                <div className="flex gap-2 mb-3">
                  <input
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    placeholder="Add topic..."
                    className={inputCls}
                  />
                  <button
                    onClick={() => {
                      if (!newTopic.trim()) return;
                      updateSubject(activeSubject.id, {
                        topics: [
                          ...activeSubject.topics,
                          { id: generateId(), title: newTopic.trim(), completed: false, revised: false, isWeak: false },
                        ],
                      });
                      setNewTopic('');
                    }}
                    className={btnPrimaryCls}
                  >
                    Add
                  </button>
                </div>

                {activeSubject.topics.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No topics added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activeSubject.topics.map((topic) => (
                      <div key={topic.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] text-xs">
                        <button
                          onClick={() =>
                            updateSubject(activeSubject.id, {
                              topics: activeSubject.topics.map((t) =>
                                t.id === topic.id ? { ...t, completed: !t.completed } : t
                              ),
                            })
                          }
                          className="flex items-center gap-2 text-left"
                        >
                          {topic.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-500" />
                          )}
                          <span className={topic.completed ? 'line-through text-[var(--text-muted)]' : ''}>
                            {topic.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              updateSubject(activeSubject.id, {
                                topics: activeSubject.topics.map((t) =>
                                  t.id === topic.id ? { ...t, isWeak: !t.isWeak } : t
                                ),
                              })
                            }
                            className={`px-2 py-0.5 rounded-full border ${
                              topic.isWeak
                                ? 'bg-red-500/20 border-red-500/40 text-red-400'
                                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            {topic.isWeak ? 'Weak' : 'Flag Weak'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Subject">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className={labelCls}>Subject Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Course Code</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS201" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Credits</label>
              <input type="number" step="0.5" value={credits} onChange={(e) => setCredits(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Semester</label>
              <input value={semester} onChange={(e) => setSemester(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Professor</label>
              <input value={professor} onChange={(e) => setProfessor(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Syllabus Topics (one per line)</label>
            <textarea rows={4} value={syllabus} onChange={(e) => setSyllabus(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Subject
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
