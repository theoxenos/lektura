import React, { useMemo, useState } from 'react';
import { Brain, Check, Download, Search, Trash2, Volume2 } from 'lucide-react';
import { TrackedStatus } from '../types';
import { getLanguageMeta } from '../data/languages';
import { playTargetSpeech } from '../utils/audioPlayer';
import { useLearningStore } from '../store/useLearningStore';

interface VocabularyViewProps {
  onStartReview: () => void;
}

type VocabFilter = 'all' | 'due' | '1' | '2' | '3' | '4' | 'known' | 'ignored';

export const VocabularyView: React.FC<VocabularyViewProps> = ({ onStartReview }) => {
  const {
    profile,
    activeWords,
    dueWords,
    saveWordStatus,
    bulkUpdateWordStatus,
    deleteWordEntry,
    aiSettings,
  } = useLearningStore();

  const langMeta = getLanguageMeta(profile.activeLanguage);
  const [filter, setFilter] = useState<VocabFilter>('all');
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const w of activeWords) {
      for (const t of w.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [activeWords]);

  const filteredWords = useMemo(() => {
    const now = Date.now();
    return activeWords
      .filter((w) => {
        if (filter === 'due') {
          if (!((w.status === '1' || w.status === '2' || w.status === '3') && w.nextReviewAt <= now)) {
            return false;
          }
        } else if (filter !== 'all' && w.status !== filter) {
          return false;
        }
        if (tagFilter !== 'ALL' && !w.tags.includes(tagFilter)) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            w.term.toLowerCase().includes(q) ||
            w.definition.toLowerCase().includes(q) ||
            w.contextSentence.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [activeWords, filter, tagFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredWords.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredWords.map((w) => w.id));
    }
  };

  const handleExportCsv = () => {
    const header = ['Term', 'Status', 'Definition', 'Context', 'Tags', 'Lesson'];
    const rows = filteredWords.map((w) =>
      [w.term, w.status, w.definition, w.contextSentence, w.tags.join(';'), w.lessonTitle]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lektura-${profile.activeLanguage}-vocabulary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusLabel = (s: TrackedStatus) => {
    if (s === '1') return '1 · New';
    if (s === '2') return '2 · Recognized';
    if (s === '3') return '3 · Familiar';
    if (s === '4') return '4 · Learned';
    if (s === 'known') return 'Known';
    return 'Ignored';
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {langMeta.name} Vocabulary
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {activeWords.length} tracked terms · {dueWords.length} due for spaced repetition review
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onStartReview}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            <Brain className="w-4 h-4" />
            Review Due ({dueWords.length})
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'due', label: `Due (${dueWords.length})` },
              { id: '1', label: '1 · New' },
              { id: '2', label: '2 · Recognized' },
              { id: '3', label: '3 · Familiar' },
              { id: '4', label: '4 · Learned' },
              { id: 'known', label: 'Known' },
              { id: 'ignored', label: 'Ignored' },
            ] as Array<{ id: VocabFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === f.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search words or meanings..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 w-56"
            />
          </div>
          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by tag"
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs font-semibold text-blue-900 font-mono-tabular">
            {selectedIds.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void bulkUpdateWordStatus(selectedIds, 'known');
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-blue-200 text-slate-800 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Mark Known
            </button>
            <button
              type="button"
              onClick={() => {
                void bulkUpdateWordStatus(selectedIds, '1');
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-blue-200 text-slate-800 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Reset to Status 1
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Vocabulary Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredWords.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No vocabulary entries match this filter
            </h2>
            <p className="text-sm text-slate-500">
              Open a lesson in the Reader and tap blue words to save Linx with definitions and context.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filteredWords.length && filteredWords.length > 0}
                      onChange={toggleSelectAll}
                      aria-label="Select all words"
                    />
                  </th>
                  <th className="py-3 px-4">Term</th>
                  <th className="py-3 px-4">Meaning</th>
                  <th className="py-3 px-4">Context</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredWords.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(w.id)}
                        onChange={() => toggleSelect(w.id)}
                        aria-label={`Select ${w.term}`}
                      />
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{w.term}</span>
                        <button
                          type="button"
                          onClick={() =>
                            void playTargetSpeech({
                              text: w.term,
                              languageName: langMeta.name,
                              speechCode: langMeta.speechCode,
                              useCloudTts: aiSettings.mode === 'cloud' && aiSettings.useCloudTts,
                            })
                          }
                          className="text-slate-400 hover:text-blue-700 cursor-pointer"
                          title="Play pronunciation"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {w.tags.length > 0 && (
                        <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                          {w.tags.join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs">
                      {w.definition || <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 max-w-sm truncate">
                      {w.contextSentence || w.lessonTitle || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {(['1', '2', '3', '4'] as TrackedStatus[]).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              void saveWordStatus({
                                term: w.term,
                                status: lvl,
                                definition: w.definition,
                                contextSentence: w.contextSentence,
                                notes: w.notes,
                                tags: w.tags,
                                lessonId: w.lessonId,
                                lessonTitle: w.lessonTitle,
                                isPhrase: w.isPhrase,
                              })
                            }
                            className={`w-6 h-6 text-xs font-mono-tabular rounded border cursor-pointer ${
                              w.status === lvl
                                ? 'bg-amber-400 text-amber-950 border-amber-500 font-semibold'
                                : 'bg-white text-slate-500 border-slate-200 hover:bg-amber-50'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            void saveWordStatus({
                              term: w.term,
                              status: 'known',
                              definition: w.definition,
                              contextSentence: w.contextSentence,
                              notes: w.notes,
                              tags: w.tags,
                              lessonId: w.lessonId,
                              lessonTitle: w.lessonTitle,
                              isPhrase: w.isPhrase,
                            })
                          }
                          className={`w-6 h-6 rounded border flex items-center justify-center cursor-pointer ${
                            w.status === 'known'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                          }`}
                          title={statusLabel(w.status)}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void deleteWordEntry(w.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                        title="Delete entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
