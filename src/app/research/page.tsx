'use client';

import React, { useState } from 'react';
import { Plus, Sprout, Trash2 } from 'lucide-react';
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
import { ResearchEntry } from '@/types';

export default function ResearchPage() {
  const { state, loaded, addResearchEntry, updateResearchEntry, deleteResearchEntry } = useCommandStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [entryType, setEntryType] = useState<ResearchEntry['entryType']>('Experiment');
  const [cropOrTopic, setCropOrTopic] = useState('');
  const [hypothesis, setHypothesis] = useState('');
  const [observations, setObservations] = useState('');
  const [conclusions, setConclusions] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addResearchEntry({
      title: title.trim(),
      entryType,
      cropOrTopic: cropOrTopic.trim() || undefined,
      hypothesis: hypothesis.trim() || undefined,
      observations,
      conclusions: conclusions.trim() || undefined,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status: 'active',
    });
    setTitle('');
    setCropOrTopic('');
    setHypothesis('');
    setObservations('');
    setConclusions('');
    setTagsInput('');
    setModalOpen(false);
    setToast('Research entry saved');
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
        title="Farming Research Workspace"
        subtitle="Dedicated workspace for farming experiments, field observations, literature & future research"
        actions={
          <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" /> New Research Entry
          </button>
        }
      />

      {state.researchEntries.length === 0 ? (
        <EmptyState
          icon={<Sprout className="w-6 h-6" />}
          title="No farming research entries yet"
          description="Document crop experiments, soil/irrigation observations, hypotheses, and future research ideas."
          action={
            <button onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" /> Add First Entry
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.researchEntries.map((entry) => (
            <Card key={entry.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base">{entry.title}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] bg-red-600/15 text-red-400 border border-red-500/30">
                      {entry.entryType}
                    </span>
                  </div>
                  {entry.cropOrTopic && (
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">Topic: {entry.cropOrTopic}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={entry.status}
                    onChange={(e) =>
                      updateResearchEntry(entry.id, { status: e.target.value as ResearchEntry['status'] })
                    }
                    className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-1 text-xs"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button
                    onClick={() => {
                      deleteResearchEntry(entry.id);
                      setToast('Entry deleted');
                    }}
                    className="p-1 text-[var(--text-muted)] hover:text-red-400"
                    aria-label="Delete research entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {entry.hypothesis && (
                <div className="text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">Hypothesis: </span>
                  {entry.hypothesis}
                </div>
              )}

              <div>
                <label className={labelCls}>Observations</label>
                <textarea
                  rows={3}
                  value={entry.observations}
                  onChange={(e) => updateResearchEntry(entry.id, { observations: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Conclusions / Next Steps</label>
                <textarea
                  rows={2}
                  value={entry.conclusions || ''}
                  onChange={(e) => updateResearchEntry(entry.id, { conclusions: e.target.value })}
                  className={inputCls}
                />
              </div>

              {entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Farming Research Entry" maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className={labelCls}>Title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Entry Type</label>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as ResearchEntry['entryType'])}
                className={inputCls}
              >
                <option value="Experiment">Experiment</option>
                <option value="Observation">Observation</option>
                <option value="Literature">Literature</option>
                <option value="Future Research">Future Research</option>
                <option value="Field Note">Field Note</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Crop / Topic</label>
              <input value={cropOrTopic} onChange={(e) => setCropOrTopic(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Hypothesis</label>
            <input value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Observations *</label>
            <textarea required rows={3} value={observations} onChange={(e) => setObservations(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Conclusions</label>
            <textarea rows={2} value={conclusions} onChange={(e) => setConclusions(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Tags (comma-separated)</label>
            <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="soil, irrigation, yield" className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Entry
            </button>
          </div>
        </form>
      </Modal>
      <ToastBanner message={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
