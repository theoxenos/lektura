import React, { useState } from 'react';
import { FileAudio, FileText, Globe, Upload, X, Youtube } from 'lucide-react';
import { Lesson } from '../types';
import { LANGUAGES } from '../data/languages';
import { useLearningStore } from '../store/useLearningStore';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (lesson: Lesson) => void;
}

type ImportSourceTab = 'text' | 'url' | 'youtube' | 'audio';

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onImported }) => {
  const { profile, freeLimits, importLesson, aiSettings } = useLearningStore();

  const [tab, setTab] = useState<ImportSourceTab>('text');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState(profile.activeLanguage);
  const [level, setLevel] = useState<Lesson['level']>('B1');
  const [text, setText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [youtubeId, setYoutubeId] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFetchArticle = async () => {
    if (!urlInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/import/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Could not fetch URL');
      setTitle(json.title || 'Imported Article');
      setText(json.text || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract article');
    } finally {
      setBusy(false);
    }
  };

  const handleFetchYouTube = async () => {
    if (!urlInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/import/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const json = await resp.json();
      if (json.videoId) setYoutubeId(json.videoId);
      if (json.title) setTitle(json.title);
      if (!resp.ok) {
        throw new Error(json.error || 'Could not fetch video captions');
      }
      setText(json.text || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import YouTube transcript');
    } finally {
      setBusy(false);
    }
  };

  const handleTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    // Clean SRT/VTT timestamps if subtitle file
    const cleaned = raw
      .replace(/^\d+\s*$/gm, '')
      .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
    setText(cleaned.slice(0, 60000));
  };

  const handleAudioTranscribe = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 18 * 1024 * 1024) {
      setErrorMsg('Audio file exceeds 18 MB upload limit for browser transcription.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      const langName = LANGUAGES.find((l) => l.code === language)?.name || language;

      const resp = await fetch('/api/import/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: file.type || 'audio/mp3',
          languageName: langName,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Audio transcription failed');
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      setText(json.text || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transcription failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setErrorMsg('Please enter or extract lesson text before saving.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const res = await importLesson({
      title: title || 'Imported Lesson',
      language,
      category: 'Imported',
      level,
      sourceType: tab,
      sourceUrl: urlInput,
      youtubeId,
      text,
      transcribedMinutes: tab === 'audio' ? Math.max(1, Math.round(text.split(/\s+/).length / 130)) : 0,
    });
    setBusy(false);
    if (!res.ok || !res.lesson) {
      setErrorMsg(res.error || 'Could not import lesson');
      return;
    }
    onImported(res.lesson);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Import Content as Lesson</h2>
            <p className="text-xs text-slate-500 mt-1">
              Turn articles, YouTube subtitles, audio files, or ebooks into interactive Linx lessons
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {freeLimits.atImportLimit && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
            You have used {freeLimits.importsUsed}/{freeLimits.importsLimit} free imported lessons. Switch to Premium in Settings for unlimited imports.
          </div>
        )}

        {/* Source Tabs */}
        <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'text', label: 'Text / File', icon: FileText },
              { id: 'url', label: 'Web Article', icon: Globe },
              { id: 'youtube', label: 'YouTube', icon: Youtube },
              { id: 'audio', label: 'Audio Transcribe', icon: FileAudio },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setErrorMsg(null);
                }}
                className={`py-2 px-2 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === t.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'url' && (
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/target-language-article"
                className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFetchArticle()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {busy ? 'Fetching...' : 'Fetch Article'}
              </button>
            </div>
          )}

          {tab === 'youtube' && (
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFetchYouTube()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {busy ? 'Pulling...' : 'Pull Captions'}
              </button>
            </div>
          )}

          {tab === 'text' && (
            <label className="flex items-center justify-between gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 hover:bg-slate-50 cursor-pointer">
              <div className="flex items-center gap-2.5 text-xs text-slate-600">
                <Upload className="w-4 h-4 text-blue-700" />
                <span>Upload .TXT, .SRT, .VTT, or .MD file (or paste text below)</span>
              </div>
              <input
                type="file"
                accept=".txt,.srt,.vtt,.md"
                onChange={(e) => void handleTextFile(e)}
                className="hidden"
              />
            </label>
          )}

          {tab === 'audio' && (
            aiSettings.mode !== 'cloud' ? (
              <div className="px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-600 space-y-1">
                <div className="font-semibold text-slate-800">
                  Cloud Audio Transcription is currently disabled ({aiSettings.mode === 'local' ? 'Local AI mode' : 'AI Off mode'})
                </div>
                <p>
                  Switch to Cloud AI in Settings to auto-transcribe audio files, or paste your audio transcript below.
                </p>
              </div>
            ) : (
              <label className="flex items-center justify-between gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 hover:bg-slate-50 cursor-pointer">
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <FileAudio className="w-4 h-4 text-blue-700" />
                  <span>
                    {busy
                      ? 'Transcribing audio into lesson text...'
                      : 'Upload MP3, WAV, M4A, or WebM to auto-transcribe'}
                  </span>
                </div>
                <input
                  type="file"
                  accept="audio/*"
                  disabled={busy}
                  onChange={(e) => void handleAudioTranscribe(e)}
                  className="hidden"
                />
              </label>
            )
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Lesson Title"
              className="sm:col-span-2 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as Lesson['level'])}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="A1">A1</option>
              <option value="A2">A2</option>
              <option value="B1">B1</option>
              <option value="B2">B2</option>
              <option value="C1">C1</option>
            </select>
          </div>

          <textarea
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Target-language text or transcript..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 font-serif-reader"
          />

          {errorMsg && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || freeLimits.atImportLimit}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              Import &amp; Open Reader
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
