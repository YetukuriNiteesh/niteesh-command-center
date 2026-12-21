'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  ToastBanner,
  btnPrimaryCls,
  inputCls,
  labelCls,
} from '@/components/ui/Primitives';
import { NOTE_CATEGORIES } from '@/lib/constants';
import { useCommandStore } from '@/lib/store/useCommandStore';

export default function NotesPage() {
  const { state, loaded, addNote, updateNote, deleteNote } = useCommandStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [toast, setToast] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.notes]
      .filter((n) => {
        if (catFilter !== 'All' && n.category !== catFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [state.notes, search, catFilter]);

  const activeNote = useMemo(
    () => state.notes.find((n) => n.id === selectedId) || filteredNotes[0],
    [state.notes, selectedId, filteredNotes]
  );

  const handleNewNote = () => {
    const created = addNote({
      title: 'Untitled Note',
      content: '',
      category: 'Study notes',
      tags: [],
      pinned: false,
    });
    setSelectedId(created.id);
    setToast('New note created');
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
        title="Notes & Brain Dump"
        subtitle="Markdown-friendly personal notes with automatic saving, tags, and pinning"
        actions={
          <button onClick={handleNewNote} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" /> New Note
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar List */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or tags..."
              className={inputCls + ' pl-9'}
            />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={inputCls}>
            <option value="All">All Categories</option>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {filteredNotes.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" />}
              title="No notes found"
              description="Capture study notes, coding snippets, exam revision sheets, or quick ideas."
              action={
                <button onClick={handleNewNote} className={btnPrimaryCls}>
                  <Plus className="w-4 h-4" /> Create Note
                </button>
              }
            />
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredNotes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => setSelectedId(n.id)}
                  className={`ncc-card p-3.5 cursor-pointer border ${
                    activeNote?.id === n.id ? 'border-red-500 ncc-red-glow' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm truncate">{n.title || 'Untitled'}</div>
                    {n.pinned && <Pin className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{n.category}</div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-1">
                    Edited {new Date(n.updatedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Editor */}
        <div className="lg:col-span-2">
          {activeNote ? (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={activeNote.title}
                  onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                  className="text-lg font-bold bg-transparent border-b border-[var(--border-subtle)] focus:border-red-500 focus:outline-none flex-1 min-w-[200px] pb-1"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                    className={`p-2 rounded-xl border ${
                      activeNote.pinned
                        ? 'bg-red-600/20 border-red-500/40 text-red-400'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                    title="Pin note"
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      deleteNote(activeNote.id);
                      setSelectedId(null);
                      setToast('Note deleted');
                    }}
                    className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-red-400"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Category</label>
                  <select
                    value={activeNote.category}
                    onChange={(e) => updateNote(activeNote.id, { category: e.target.value })}
                    className={inputCls}
                  >
                    {NOTE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Tags (comma-separated)</label>
                  <input
                    value={activeNote.tags.join(', ')}
                    onChange={(e) =>
                      updateNote(activeNote.id, {
                        tags: e.target.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="dsa, graphs, midsem"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Content (Markdown supported • Auto-saved)</label>
                <textarea
                  rows={14}
                  value={activeNote.content}
                  onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
                  placeholder="Write your notes here..."
                  className={inputCls + ' font-mono text-xs leading-relaxed'}
                />
              </div>

              <div className="text-[11px] text-[var(--text-muted)] text-right">
                Last edited: {new Date(activeNote.updatedAt).toLocaleString()}
              </div>
            </Card>
          ) : (
            <Card className="py-16 text-center text-sm text-[var(--text-secondary)]">
              Select a note or create a new one to start writing.
            </Card>
          )}
        </div>
      </div>

      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
