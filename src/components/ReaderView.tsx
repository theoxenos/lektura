import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Layers,
  Pause,
  Play,
  Repeat,
  Settings2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { DictionaryResponse, Lesson, TrackedStatus, WordEntry } from '../types';
import { getExternalDictionaryLinks, getLanguageMeta } from '../data/languages';
import {
  WordToken,
  buildLessonPages,
  computeLessonVocabStats,
  getWordStatusForToken,
  normalizeTerm,
} from '../utils/tokenizer';
import { playTargetSpeech, stopAllAudio } from '../utils/audioPlayer';
import { lookupDictionaryTerm } from '../utils/dictionaryClient';
import { useLearningStore } from '../store/useLearningStore';

interface ReaderViewProps {
  lesson: Lesson;
  onExit: () => void;
}

type ReaderTheme = 'light' | 'sepia' | 'dark';

export const ReaderView: React.FC<ReaderViewProps> = ({ lesson, onExit }) => {
  const {
    profile,
    activeWordMap,
    saveWordStatus,
    recordReadingPage,
    recordListeningMinutes,
    updatePreferences,
    freeLimits,
    aiSettings,
    updateAiSettings,
  } = useLearningStore();

  const langMeta = getLanguageMeta(lesson.language);
  const { pages, allSentences } = useMemo(
    () => buildLessonPages(lesson.text, lesson.language, 130),
    [lesson.text, lesson.language]
  );
  const lessonStats = useMemo(
    () => computeLessonVocabStats(lesson.text, lesson.language, activeWordMap),
    [lesson.text, lesson.language, activeWordMap]
  );

  const [pageIdx, setPageIdx] = useState(() =>
    Math.min(Math.max(0, lesson.currentPage || 0), Math.max(0, pages.length - 1))
  );
  const currentPage = pages[pageIdx] || pages[0];

  // Reader visual preferences
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('light');
  const [fontSize, setFontSize] = useState<number>(20);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // Selection & phrase mode
  const [phraseMode, setPhraseMode] = useState(false);
  const [phraseStart, setPhraseStart] = useState<WordToken | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<{
    term: string;
    normalized: string;
    sentence: string;
    isPhrase: boolean;
  } | null>(null);
  const [hoveredWord, setHoveredWord] = useState<{
    entry: WordEntry;
    x: number;
    y: number;
  } | null>(null);

  // Dictionary lookup & editing state
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState<string | null>(null);
  const [dictData, setDictData] = useState<DictionaryResponse | null>(null);
  const [customDef, setCustomDef] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [customTags, setCustomTags] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Audio playback state
  const [isPlayingLesson, setIsPlayingLesson] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loopSentence, setLoopSentence] = useState(false);
  const useCloudTts = aiSettings.mode === 'cloud' && aiSettings.useCloudTts;
  const playingRef = useRef(false);
  const loopRef = useRef(false);
  const rateRef = useRef(1);
  const listeningStartRef = useRef<number | null>(null);

  useEffect(() => {
    loopRef.current = loopSentence;
  }, [loopSentence]);

  useEffect(() => {
    rateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      playingRef.current = false;
      stopAllAudio();
    };
  }, []);

  const selectedExistingEntry = useMemo(() => {
    if (!selectedTerm) return null;
    return activeWordMap.get(selectedTerm.normalized) || null;
  }, [selectedTerm, activeWordMap]);

  // Populate editor fields & fetch dictionary whenever selectedTerm changes
  useEffect(() => {
    if (!selectedTerm) return;
    setSaveFeedback(null);
    const existing = activeWordMap.get(selectedTerm.normalized);
    setCustomDef(existing?.definition || '');
    setCustomNotes(existing?.notes || '');
    setCustomTags(existing?.tags?.join(', ') || '');

    let cancelled = false;
    async function fetchDictionary() {
      if (!selectedTerm) return;
      setDictLoading(true);
      setDictError(null);
      setDictData(null);
      try {
        const json = await lookupDictionaryTerm({
          term: selectedTerm.term,
          languageCode: lesson.language,
          languageName: langMeta.name,
          contextSentence: selectedTerm.sentence,
          aiSettings,
        });
        if (!cancelled) {
          setDictData(json);
          if (!existing?.definition && json.contextualMeaning) {
            setCustomDef(json.contextualMeaning);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setDictError(err instanceof Error ? err.message : 'Unable to load dictionary suggestions');
        }
      } finally {
        if (!cancelled) setDictLoading(false);
      }
    }
    void fetchDictionary();
    return () => {
      cancelled = true;
    };
  }, [selectedTerm?.normalized, selectedTerm?.sentence, langMeta.name, lesson.language, aiSettings.mode, aiSettings.localEndpoint, aiSettings.localModel]);

  const handleTokenClick = (token: WordToken, sentenceText: string, e: React.MouseEvent) => {
    if (!token.isWord) return;
    setHoveredWord(null);

    if (phraseMode || e.shiftKey) {
      if (!phraseStart || phraseStart.sentenceIndex !== token.sentenceIndex) {
        setPhraseStart(token);
        return;
      }
      const sentence = allSentences[token.sentenceIndex];
      const startIdx = Math.min(phraseStart.tokenIndex, token.tokenIndex);
      const endIdx = Math.max(phraseStart.tokenIndex, token.tokenIndex);
      const slice = sentence.tokens
        .filter((t) => t.tokenIndex >= startIdx && t.tokenIndex <= endIdx)
        .map((t) => t.surface)
        .join('')
        .trim();
      setPhraseStart(null);
      setPhraseMode(false);
      if (slice) {
        setSelectedTerm({
          term: slice,
          normalized: slice.toLowerCase(),
          sentence: sentenceText,
          isPhrase: slice.includes(' ') || slice.length > token.surface.length,
        });
      }
      return;
    }

    setSelectedTerm({
      term: token.surface,
      normalized: token.normalized,
      sentence: sentenceText,
      isPhrase: false,
    });
  };

  const handleSaveStatus = async (status: TrackedStatus, overrideDef?: string) => {
    if (!selectedTerm) return;
    const defToSave = (overrideDef ?? customDef).trim();
    const tagsArray = customTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const res = await saveWordStatus({
      term: selectedTerm.term,
      status,
      definition: defToSave,
      contextSentence: selectedTerm.sentence,
      notes: customNotes,
      tags: tagsArray,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      isPhrase: selectedTerm.isPhrase,
    });

    if (!res.ok) {
      setSaveFeedback(res.reason || 'Could not save word');
    } else {
      setSaveFeedback(
        status === 'known'
          ? 'Marked as Known'
          : status === 'ignored'
            ? 'Marked as Ignored'
            : `Saved as Linx (Status ${status})`
      );
    }
  };

  const playSentenceIndex = async (idx: number, continuous: boolean) => {
    const sentence = allSentences[idx];
    if (!sentence) {
      playingRef.current = false;
      setIsPlayingLesson(false);
      setActiveSentenceIdx(null);
      if (listeningStartRef.current) {
        const mins = Math.max(1, Math.round((Date.now() - listeningStartRef.current) / 60000));
        listeningStartRef.current = null;
        void recordListeningMinutes(mins);
      }
      return;
    }

    // Ensure page matches the playing sentence
    const ownerPage = pages.findIndex((p) => p.sentences.some((s) => s.index === idx));
    if (ownerPage !== -1 && ownerPage !== pageIdx) {
      setPageIdx(ownerPage);
    }

    setActiveSentenceIdx(idx);
    await playTargetSpeech({
      text: sentence.text,
      languageName: langMeta.name,
      speechCode: langMeta.speechCode,
      rate: rateRef.current,
      useCloudTts,
      onEnd: () => {
        if (!playingRef.current) return;
        if (loopRef.current) {
          void playSentenceIndex(idx, continuous);
        } else if (continuous && idx + 1 < allSentences.length) {
          void playSentenceIndex(idx + 1, true);
        } else {
          playingRef.current = false;
          setIsPlayingLesson(false);
          setActiveSentenceIdx(null);
          if (listeningStartRef.current) {
            const mins = Math.max(1, Math.round((Date.now() - listeningStartRef.current) / 60000));
            listeningStartRef.current = null;
            void recordListeningMinutes(mins);
          }
        }
      },
    });
  };

  const togglePlayLesson = () => {
    if (isPlayingLesson) {
      playingRef.current = false;
      setIsPlayingLesson(false);
      stopAllAudio();
      if (listeningStartRef.current) {
        const mins = Math.max(1, Math.round((Date.now() - listeningStartRef.current) / 60000));
        listeningStartRef.current = null;
        void recordListeningMinutes(mins);
      }
      return;
    }

    const startIdx =
      activeSentenceIdx !== null
        ? activeSentenceIdx
        : currentPage.sentences[0]?.index ?? 0;

    playingRef.current = true;
    setIsPlayingLesson(true);
    listeningStartRef.current = Date.now();
    void playSentenceIndex(startIdx, true);
  };

  const handleNextPage = async () => {
    const blueWordsOnPage: string[] = [];
    for (const s of currentPage.sentences) {
      for (const tok of s.tokens) {
        if (!tok.isWord) continue;
        if (!activeWordMap.has(tok.normalized)) {
          blueWordsOnPage.push(tok.surface);
        }
      }
    }

    await recordReadingPage(
      lesson.id,
      pageIdx,
      currentPage.wordCount,
      blueWordsOnPage,
      lesson.title
    );

    if (pageIdx + 1 < pages.length) {
      setPageIdx(pageIdx + 1);
      setSelectedTerm(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setSaveFeedback('Lesson completed. Blue words marked Known and reading stats updated.');
    }
  };

  const themeClasses: Record<ReaderTheme, { outer: string; sheet: string; text: string; muted: string; border: string }> = {
    light: {
      outer: 'bg-slate-50 text-slate-900',
      sheet: 'bg-white border-slate-200',
      text: 'text-slate-900',
      muted: 'text-slate-500',
      border: 'border-slate-200',
    },
    sepia: {
      outer: 'bg-[#F5EFE6] text-[#2C241E]',
      sheet: 'bg-[#FBF7F0] border-[#E6DEC8]',
      text: 'text-[#2C241E]',
      muted: 'text-[#7A6B5D]',
      border: 'border-[#E6DEC8]',
    },
    dark: {
      outer: 'bg-slate-950 text-slate-100',
      sheet: 'bg-slate-900 border-slate-800',
      text: 'text-slate-100',
      muted: 'text-slate-400',
      border: 'border-slate-800',
    },
  };

  const tc = themeClasses[readerTheme];

  // Group sentences by paragraph on current page
  const paragraphs = useMemo(() => {
    const map = new Map<number, typeof currentPage.sentences>();
    for (const s of currentPage.sentences) {
      const arr = map.get(s.paragraphIndex) || [];
      arr.push(s);
      map.set(s.paragraphIndex, arr);
    }
    return Array.from(map.values());
  }, [currentPage]);

  const externalLinks = selectedTerm ? getExternalDictionaryLinks(selectedTerm.term, lesson.language) : [];

  return (
    <div className={`min-h-screen flex flex-col ${tc.outer}`}>
      {/* Clean Distraction-Free Reader Top Bar */}
      <div className={`border-b ${tc.border} sticky top-0 z-20 ${readerTheme === 'dark' ? 'bg-slate-900/95' : readerTheme === 'sepia' ? 'bg-[#FBF7F0]/95' : 'bg-white/95'} backdrop-blur-sm`}>
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => {
                playingRef.current = false;
                stopAllAudio();
                onExit();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Exit Reader
            </button>
            <span className={`text-sm font-semibold truncate ${tc.text}`}>
              {lesson.title}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className={`hidden sm:flex items-center gap-2 text-xs font-mono-tabular ${tc.muted}`}>
              <span className="text-sky-600 font-medium">{lessonStats.newWordsCount} New</span>
              <span>·</span>
              <span className="text-amber-600 font-medium">{lessonStats.linxCount} Linx</span>
              <span>·</span>
              <span>{lessonStats.knownCount} Known</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPhraseMode((v) => !v);
                setPhraseStart(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                phraseMode
                  ? 'bg-amber-100 border-amber-400 text-amber-950'
                  : `${tc.sheet} ${tc.muted} hover:text-slate-900`
              }`}
              title="Select start and end word to save a multi-word phrase"
            >
              <Layers className="w-3.5 h-3.5" />
              {phraseMode ? (phraseStart ? 'Pick End Word' : 'Pick Start Word') : 'Phrase Mode'}
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${tc.sheet} ${tc.muted} hover:text-blue-600 cursor-pointer whitespace-nowrap`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Display
            </button>
          </div>
        </div>

        {/* Display Settings Dropdown Strip */}
        {showSettingsPanel && (
          <div className={`border-t ${tc.border} px-6 py-3`}>
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-6 text-xs">
              <div className="flex items-center gap-2">
                <span className={tc.muted}>Theme:</span>
                {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReaderTheme(t)}
                    className={`px-2.5 py-1 rounded-md capitalize border cursor-pointer ${
                      readerTheme === t
                        ? 'bg-blue-700 text-white border-blue-700'
                        : `${tc.sheet} ${tc.text}`
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className={tc.muted}>Font Size:</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(16, s - 2))}
                  className={`px-2 py-1 rounded border ${tc.sheet} cursor-pointer`}
                >
                  A-
                </button>
                <span className="font-mono-tabular w-10 text-center">{fontSize}px</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                  className={`px-2 py-1 rounded border ${tc.sheet} cursor-pointer`}
                >
                  A+
                </button>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.autoMarkKnownOnPageTurn}
                  onChange={(e) => void updatePreferences({ autoMarkKnownOnPageTurn: e.target.checked })}
                  className="rounded border-slate-300 text-blue-700"
                />
                <span>Auto-mark blue words Known on page turn</span>
              </label>

              {aiSettings.mode === 'cloud' ? (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiSettings.useCloudTts}
                    onChange={(e) => updateAiSettings({ useCloudTts: e.target.checked })}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  <span>Studio Native Audio (Cloud TTS)</span>
                </label>
              ) : (
                <span className={tc.muted}>
                  Audio: Local Browser Speech ({aiSettings.mode === 'local' ? 'Local AI active' : 'AI Off'})
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Split Reader Stage + Word Inspector */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 pb-28 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left/Center Reading Sheet */}
        <div className="lg:col-span-8 space-y-6">
          {lesson.youtubeId && (
            <div className={`border rounded-xl overflow-hidden ${tc.sheet}`}>
              <div className="aspect-video w-full bg-black">
                <iframe
                  title={lesson.title}
                  src={`https://www.youtube.com/embed/${lesson.youtubeId}`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          <article
            dir={langMeta.rtl ? 'rtl' : 'ltr'}
            className={`border rounded-xl p-8 sm:p-10 ${tc.sheet}`}
          >
            <div className={`flex items-center justify-between gap-4 pb-6 mb-6 border-b ${tc.border}`}>
              <div>
                <div className={`text-xs ${tc.muted} mb-1`}>
                  {langMeta.name} · {lesson.level} · {lesson.category}
                </div>
                <h1 className={`text-2xl font-semibold ${tc.text}`}>{lesson.title}</h1>
              </div>
              <div className={`text-xs font-mono-tabular ${tc.muted} shrink-0`}>
                Page {pageIdx + 1} / {pages.length}
              </div>
            </div>

            <div
              className="font-serif-reader leading-[1.85] space-y-6"
              style={{ fontSize: `${fontSize}px` }}
            >
              {paragraphs.map((pSentences, pIndex) => (
                <p key={pIndex} className="leading-[1.85]">
                  {pSentences.map((sentence) => {
                    const isSentenceActive = activeSentenceIdx === sentence.index;
                    return (
                      <span
                        key={sentence.index}
                        className={`inline transition-colors rounded px-0.5 ${
                          isSentenceActive
                            ? readerTheme === 'dark'
                              ? 'bg-blue-950/60 ring-1 ring-blue-700/60'
                              : 'bg-blue-50/90 ring-1 ring-blue-200'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playingRef.current = false;
                            setIsPlayingLesson(false);
                            void playSentenceIndex(sentence.index, false);
                          }}
                          className={`inline-flex items-center justify-center w-5 h-5 mr-1 align-middle rounded hover:bg-blue-100 text-blue-600/70 hover:text-blue-700 cursor-pointer`}
                          title="Play sentence audio"
                          aria-label="Play sentence audio"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        {sentence.tokens.map((tok) => {
                          if (!tok.isWord) {
                            return <span key={tok.id}>{tok.surface}</span>;
                          }
                          const status = getWordStatusForToken(tok.normalized, activeWordMap);
                          const isSelected =
                            selectedTerm?.normalized === tok.normalized ||
                            phraseStart?.id === tok.id;
                          const existingEntry = activeWordMap.get(tok.normalized);

                          let highlightClass = '';
                          if (status === 'new') {
                            highlightClass =
                              readerTheme === 'dark'
                                ? 'bg-sky-900/60 text-sky-100 border-b border-sky-600 hover:bg-sky-800/70'
                                : 'bg-sky-100/90 text-sky-950 border-b border-sky-300 hover:bg-sky-200/80';
                          } else if (status === '1' || status === '2' || status === '3') {
                            highlightClass =
                              readerTheme === 'dark'
                                ? 'bg-amber-900/50 text-amber-100 border-b border-amber-500 hover:bg-amber-800/60'
                                : 'bg-amber-100/95 text-amber-950 border-b border-amber-300 hover:bg-amber-200/90';
                          } else if (status === 'ignored') {
                            highlightClass = 'text-slate-400';
                          } else {
                            highlightClass =
                              readerTheme === 'dark'
                                ? 'hover:bg-slate-800'
                                : 'hover:bg-slate-100';
                          }

                          return (
                            <span
                              key={tok.id}
                              role="button"
                              tabIndex={0}
                              onClick={(e) => handleTokenClick(tok, sentence.text, e)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleTokenClick(tok, sentence.text, e as unknown as React.MouseEvent);
                                }
                              }}
                              onMouseEnter={(e) => {
                                if (existingEntry && (existingEntry.status === '1' || existingEntry.status === '2' || existingEntry.status === '3')) {
                                  const rect = (e.target as HTMLElement).getBoundingClientRect();
                                  setHoveredWord({
                                    entry: existingEntry,
                                    x: rect.left + rect.width / 2,
                                    y: rect.top,
                                  });
                                }
                              }}
                              onMouseLeave={() => setHoveredWord(null)}
                              className={`inline cursor-pointer rounded-[3px] px-[2px] mx-[0.5px] transition-colors ${highlightClass} ${
                                isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                              }`}
                            >
                              {tok.surface}
                            </span>
                          );
                        })}{' '}
                      </span>
                    );
                  })}
                </p>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className={`mt-10 pt-6 border-t ${tc.border} flex flex-wrap items-center justify-between gap-4`}>
              <button
                type="button"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border ${tc.sheet} disabled:opacity-40 cursor-pointer`}
              >
                <ChevronLeft className="w-4 h-4" />
                Previous Page
              </button>

              <div className={`text-xs ${tc.muted}`}>
                {profile.autoMarkKnownOnPageTurn
                  ? 'Turning page marks leftover blue words Known'
                  : 'Manual word marking active'}
              </div>

              <button
                type="button"
                onClick={() => void handleNextPage()}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                {pageIdx + 1 < pages.length ? (
                  <>
                    Next Page
                    <ChevronRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Complete Lesson
                  </>
                )}
              </button>
            </div>
          </article>
        </div>

        {/* Right Column: Contextual Dictionary & Linx Inspector */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className={`border rounded-xl p-6 ${tc.sheet}`}>
            {!selectedTerm ? (
              <div className="py-10 text-center space-y-3">
                <BookOpen className={`w-8 h-8 mx-auto ${tc.muted}`} />
                <h2 className={`text-base font-semibold ${tc.text}`}>
                  Tap any word to inspect
                </h2>
                <p className={`text-sm ${tc.muted} max-w-xs mx-auto`}>
                  Blue words are new, yellow words are saved Linx, and white words are known. Enable Phrase Mode to save multi-word chunks.
                </p>
                {freeLimits.atLinxLimit && (
                  <p className="text-xs text-amber-700 font-medium pt-2">
                    Free trial limit reached (20/20 Linx). Switch to Premium in Settings to save more.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className={`text-xl font-semibold ${tc.text}`}>
                        {selectedTerm.term}
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          void playTargetSpeech({
                            text: selectedTerm.term,
                            languageName: langMeta.name,
                            speechCode: langMeta.speechCode,
                            rate: 0.95,
                            useCloudTts,
                          })
                        }
                        className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-700 cursor-pointer"
                        title="Listen to pronunciation"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                    {dictData?.reading && (
                      <div className={`text-xs font-mono-tabular ${tc.muted} mt-0.5`}>
                        {dictData.reading}
                        {dictData.partOfSpeech ? ` · ${dictData.partOfSpeech}` : ''}
                        {dictData.baseForm && dictData.baseForm !== selectedTerm.term
                          ? ` · base: ${dictData.baseForm}`
                          : ''}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTerm(null)}
                    className={`p-1 rounded-md ${tc.muted} hover:text-slate-900 cursor-pointer`}
                    aria-label="Close inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Status Bar (1-4, Known, Ignored) */}
                <div>
                  <div className={`text-xs font-medium ${tc.muted} mb-2`}>
                    Word Status {selectedExistingEntry ? `(Current: ${selectedExistingEntry.status === 'known' ? 'Known' : selectedExistingEntry.status === 'ignored' ? 'Ignored' : `Level ${selectedExistingEntry.status}`})` : '(New)'}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {(['1', '2', '3', '4'] as TrackedStatus[]).map((lvl) => {
                      const active = selectedExistingEntry?.status === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => void handleSaveStatus(lvl)}
                          className={`py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-amber-950 border-amber-500'
                              : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                          title={`Linx Level ${lvl}`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => void handleSaveStatus('known')}
                      className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedExistingEntry?.status === 'known'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : `${tc.sheet} ${tc.text} hover:bg-slate-100`
                      }`}
                      title="Mark Known"
                    >
                      <Check className="w-3.5 h-3.5 mx-auto" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveStatus('ignored')}
                      className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selectedExistingEntry?.status === 'ignored'
                          ? 'bg-slate-600 text-white border-slate-700'
                          : `${tc.sheet} ${tc.muted} hover:bg-slate-100`
                      }`}
                      title="Ignore word"
                    >
                      <EyeOff className="w-3.5 h-3.5 mx-auto" />
                    </button>
                  </div>
                  {selectedExistingEntry?.status === 'known' && (
                    <button
                      type="button"
                      onClick={() => void handleSaveStatus('1')}
                      className="mt-2 text-xs text-blue-700 hover:underline cursor-pointer"
                    >
                      Re-open as Linx 1 for review
                    </button>
                  )}
                </div>

                {/* User Definition Input */}
                <div className="space-y-2">
                  <label className={`block text-xs font-medium ${tc.muted}`}>
                    Saved Meaning
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customDef}
                      onChange={(e) => setCustomDef(e.target.value)}
                      placeholder="Enter or pick a definition below..."
                      className={`flex-1 px-3 py-2 text-sm border rounded-lg focus:outline-none focus:border-blue-600 ${tc.sheet} ${tc.text}`}
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveStatus(selectedExistingEntry?.status === 'known' ? '1' : selectedExistingEntry?.status || '1')}
                      className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap"
                    >
                      Save Linx
                    </button>
                  </div>
                </div>

                {saveFeedback && (
                  <div className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                    {saveFeedback}
                  </div>
                )}

                {/* Dictionary Suggestions */}
                <div className="space-y-2">
                  <div className={`text-xs font-medium ${tc.muted} flex items-center justify-between`}>
                    <span>Dictionary &amp; Context Hints</span>
                    <span>
                      {aiSettings.mode === 'off'
                        ? 'Open Lexicon'
                        : aiSettings.mode === 'local'
                          ? `Local (${aiSettings.localModel || 'model'})`
                          : 'Cloud AI'}
                    </span>
                  </div>
                  {dictLoading && (
                    <div className={`text-xs ${tc.muted} py-3`}>Looking up contextual definitions...</div>
                  )}
                  {dictError && (
                    <div className="text-xs text-rose-600 py-1">{dictError}</div>
                  )}
                  {dictData?.suggestions && dictData.suggestions.length > 0 && (
                    <div className="divide-y divide-slate-200/70 border border-slate-200/80 rounded-lg overflow-hidden">
                      {dictData.suggestions.map((sug, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setCustomDef(sug.definition);
                            void handleSaveStatus('1', sug.definition);
                          }}
                          className={`w-full text-left px-3 py-2.5 text-sm hover:bg-amber-50/70 transition-colors cursor-pointer ${
                            readerTheme === 'dark' ? 'hover:bg-slate-800' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-medium ${tc.text}`}>{sug.definition}</span>
                            <span className={`text-[11px] ${tc.muted} shrink-0`}>{sug.source}</span>
                          </div>
                          {sug.nuance && (
                            <div className={`text-xs ${tc.muted} mt-0.5`}>{sug.nuance}</div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {dictData?.exampleSentence && (
                    <p className={`text-xs ${tc.muted} pt-1 italic`}>
                      {dictData.exampleSentence}
                    </p>
                  )}
                </div>

                {/* Notes & Tags */}
                <div className="space-y-2 pt-2 border-t border-slate-200/60">
                  <input
                    type="text"
                    value={customTags}
                    onChange={(e) => setCustomTags(e.target.value)}
                    placeholder="Tags (comma-separated, e.g. verb, cafe)"
                    className={`w-full px-3 py-1.5 text-xs border rounded-lg focus:outline-none focus:border-blue-600 ${tc.sheet} ${tc.text}`}
                  />
                  <textarea
                    rows={2}
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Personal grammar or usage notes..."
                    className={`w-full px-3 py-1.5 text-xs border rounded-lg focus:outline-none focus:border-blue-600 ${tc.sheet} ${tc.text}`}
                  />
                </div>

                {/* External Dictionaries */}
                <div className="pt-2 border-t border-slate-200/60">
                  <div className={`text-xs font-medium ${tc.muted} mb-2`}>External Dictionaries</div>
                  <div className="flex flex-wrap gap-3">
                    {externalLinks.map((link) => (
                      <a
                        key={link.name}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        {link.name}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Hover Tooltip for Yellow Linx */}
      {hoveredWord && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full pb-2"
          style={{ left: hoveredWord.x, top: hoveredWord.y }}
        >
          <div className="bg-slate-900 text-white text-xs rounded-lg px-3 py-1.5 shadow-lg max-w-xs">
            <div className="font-semibold">{hoveredWord.entry.term}</div>
            <div className="text-amber-300">
              {hoveredWord.entry.definition || 'Saved Linx'}
            </div>
          </div>
        </div>
      )}

      {/* Docked Synchronized Audio Bar */}
      <div className={`fixed bottom-0 inset-x-0 border-t ${tc.border} ${readerTheme === 'dark' ? 'bg-slate-900/95' : readerTheme === 'sepia' ? 'bg-[#FBF7F0]/95' : 'bg-white/95'} backdrop-blur-sm z-20`}>
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const prev = Math.max(0, (activeSentenceIdx ?? 0) - 1);
                playingRef.current = isPlayingLesson;
                void playSentenceIndex(prev, isPlayingLesson);
              }}
              className={`p-2 rounded-lg border ${tc.sheet} ${tc.text} cursor-pointer`}
              title="Previous sentence"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlayLesson}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              {isPlayingLesson ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlayingLesson ? 'Pause Audio' : 'Play Lesson'}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = Math.min(allSentences.length - 1, (activeSentenceIdx ?? -1) + 1);
                playingRef.current = isPlayingLesson;
                void playSentenceIndex(next, isPlayingLesson);
              }}
              className={`p-2 rounded-lg border ${tc.sheet} ${tc.text} cursor-pointer`}
              title="Next sentence"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className={`hidden sm:block text-xs truncate max-w-md ${tc.muted}`}>
            {activeSentenceIdx !== null && allSentences[activeSentenceIdx]
              ? allSentences[activeSentenceIdx].text
              : `${allSentences.length} synchronized sentences ready`}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLoopSentence((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                loopSentence
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : `${tc.sheet} ${tc.muted}`
              }`}
              title="Loop current sentence"
            >
              <Repeat className="w-3.5 h-3.5" />
              Loop
            </button>

            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              aria-label="Audio playback speed"
              className={`px-2.5 py-1.5 text-xs font-mono-tabular border rounded-lg ${tc.sheet} ${tc.text}`}
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
