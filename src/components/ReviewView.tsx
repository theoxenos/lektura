import React, { useMemo, useState } from 'react';
import { ArrowRight, Brain, Check, RotateCcw, Volume2, X } from 'lucide-react';
import { ExerciseType, WordEntry } from '../types';
import { getLanguageMeta } from '../data/languages';
import { playTargetSpeech } from '../utils/audioPlayer';
import { useLearningStore } from '../store/useLearningStore';

interface ReviewViewProps {
  onBackToLibrary: () => void;
}

const EXERCISE_CYCLE: ExerciseType[] = [
  'multiple_choice',
  'flashcard',
  'cloze',
  'dictation',
  'matching',
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const ReviewView: React.FC<ReviewViewProps> = ({ onBackToLibrary }) => {
  const { profile, activeWords, dueWords, recordReviewResult, aiSettings } = useLearningStore();
  const langMeta = getLanguageMeta(profile.activeLanguage);
  const useCloudTts = aiSettings.mode === 'cloud' && aiSettings.useCloudTts;

  const [practiceAll, setPracticeAll] = useState(false);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [sessionDone, setSessionDone] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  // Per-exercise interaction state
  const [revealed, setRevealed] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [resultBanner, setResultBanner] = useState<{ correct: boolean; expected: string } | null>(null);

  // Matching exercise state
  const [matchLeftSelected, setMatchLeftSelected] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchMistake, setMatchMistake] = useState(false);

  const queue = useMemo(() => {
    const base = practiceAll
      ? activeWords.filter((w) => w.status !== 'ignored' && Boolean(w.definition))
      : dueWords.filter((w) => Boolean(w.definition));
    return base.slice(0, 20);
  }, [practiceAll, activeWords, dueWords]);

  const currentWord: WordEntry | undefined = queue[sessionIndex];
  const exerciseType: ExerciseType = EXERCISE_CYCLE[sessionIndex % EXERCISE_CYCLE.length];

  const mcChoices = useMemo(() => {
    if (!currentWord) return [];
    const others = activeWords
      .filter((w) => w.id !== currentWord.id && w.definition && w.definition !== currentWord.definition)
      .map((w) => w.definition);
    const fallbacks = ['morning coffee', 'quiet street', 'to arrive early', 'small notebook', 'open window'];
    const pool = Array.from(new Set([...others, ...fallbacks])).slice(0, 3);
    const all = [currentWord.definition, ...pool];
    // Deterministic shuffle based on currentWord.id
    return all.sort((a, b) => (a.length + currentWord.id.length) % 3 - (b.length % 3));
  }, [currentWord, activeWords]);

  const matchingBatch = useMemo(() => {
    if (!currentWord) return [];
    const pool = activeWords.filter((w) => Boolean(w.definition) && w.status !== 'ignored');
    const items = [currentWord, ...pool.filter((w) => w.id !== currentWord.id).slice(0, 3)];
    return items;
  }, [currentWord, activeWords]);

  const shuffledMatchingDefs = useMemo(() => {
    return [...matchingBatch].sort((a, b) => a.definition.localeCompare(b.definition));
  }, [matchingBatch]);

  const resetCardState = () => {
    setRevealed(false);
    setAnswerInput('');
    setSelectedChoice(null);
    setResultBanner(null);
    setMatchLeftSelected(null);
    setMatchedIds([]);
    setMatchMistake(false);
  };

  const handleGradeAndNext = async (correct: boolean) => {
    if (!currentWord) return;
    await recordReviewResult(currentWord.id, correct);
    setSessionDone((d) => d + 1);
    if (correct) setSessionCorrect((c) => c + 1);
    resetCardState();
    setSessionIndex((i) => i + 1);
  };

  if (queue.length === 0 || sessionIndex >= queue.length) {
    const linxCount = activeWords.filter((w) => w.status !== 'ignored' && Boolean(w.definition)).length;
    return (
      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <Brain className="w-10 h-10 text-blue-700 mx-auto" />
          <h1 className="text-2xl font-bold text-slate-900">
            {sessionDone > 0 ? 'Review Session Complete' : 'You are caught up on due reviews'}
          </h1>
          {sessionDone > 0 ? (
            <p className="text-sm text-slate-600 font-mono-tabular">
              Reviewed {sessionDone} items · {sessionCorrect} correct ({Math.round((sessionCorrect / sessionDone) * 100)}%)
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Your Linx advance automatically as you re-encounter them in lessons or complete scheduled reviews.
            </p>
          )}
          <div className="pt-3 flex flex-wrap justify-center gap-3">
            {linxCount >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setPracticeAll(true);
                  setSessionIndex(0);
                  setSessionDone(0);
                  setSessionCorrect(0);
                  resetCardState();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Practice All {langMeta.name} Linx
              </button>
            )}
            <button
              type="button"
              onClick={onBackToLibrary}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              Return to Reading
            </button>
          </div>
        </div>
      </div>
    );
  }

  const clozeSentence = currentWord.contextSentence
    ? currentWord.contextSentence.replace(
        new RegExp(escapeRegex(currentWord.term), 'i'),
        '________'
      )
    : `________ (${currentWord.definition})`;

  const formatLabel: Record<ExerciseType, string> = {
    multiple_choice: 'Multiple Choice',
    flashcard: 'Context Flashcard',
    cloze: 'Cloze Fill-in-the-Blank',
    dictation: 'Audio Dictation',
    matching: 'Pair Matching',
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
      <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-500">
        <span>
          {langMeta.name} Review · {formatLabel[exerciseType]}
        </span>
        <span>
          Card {sessionIndex + 1} / {queue.length} · Status {currentWord.status}
        </span>
      </div>

      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-700 transition-all duration-200"
          style={{ width: `${Math.round(((sessionIndex + 1) / queue.length) * 100)}%` }}
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        {/* 1. MULTIPLE CHOICE */}
        {exerciseType === 'multiple_choice' && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div className="text-xs text-slate-500">Choose the meaning of</div>
              <div className="flex items-center justify-center gap-3">
                <h2 className="text-3xl font-bold text-slate-900">{currentWord.term}</h2>
                <button
                  type="button"
                  onClick={() =>
                    void playTargetSpeech({
                      text: currentWord.term,
                      languageName: langMeta.name,
                      speechCode: langMeta.speechCode,
                      useCloudTts,
                    })
                  }
                  className="p-2 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
              {currentWord.contextSentence && (
                <p className="text-sm text-slate-500 font-serif-reader max-w-lg mx-auto">
                  {currentWord.contextSentence}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mcChoices.map((choice) => {
                const isChosen = selectedChoice === choice;
                const isRight = choice === currentWord.definition;
                let btnStyle = 'bg-white border-slate-200 text-slate-800 hover:border-slate-300';
                if (resultBanner) {
                  if (isRight) btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                  else if (isChosen) btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                }
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={Boolean(resultBanner)}
                    onClick={() => {
                      setSelectedChoice(choice);
                      setResultBanner({ correct: isRight, expected: currentWord.definition });
                    }}
                    className={`p-4 text-left text-sm font-medium border rounded-xl transition-colors cursor-pointer ${btnStyle}`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. FLASHCARD */}
        {exerciseType === 'flashcard' && (
          <div className="space-y-6 text-center">
            <div className="space-y-3">
              <div className="flex items-center justify-center gap-3">
                <h2 className="text-3xl font-bold text-slate-900">{currentWord.term}</h2>
                <button
                  type="button"
                  onClick={() =>
                    void playTargetSpeech({
                      text: currentWord.term,
                      languageName: langMeta.name,
                      speechCode: langMeta.speechCode,
                      useCloudTts,
                    })
                  }
                  className="p-2 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
              {currentWord.contextSentence && (
                <p className="text-base text-slate-600 font-serif-reader max-w-xl mx-auto">
                  {currentWord.contextSentence}
                </p>
              )}
            </div>

            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                Reveal Meaning
              </button>
            ) : (
              <div className="pt-4 border-t border-slate-100 space-y-5">
                <div className="text-xl font-semibold text-amber-800">
                  {currentWord.definition}
                </div>
                {currentWord.notes && (
                  <p className="text-xs text-slate-500">{currentWord.notes}</p>
                )}
                <div className="flex justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => void handleGradeAndNext(false)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    Didn&apos;t know
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGradeAndNext(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Got it
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. CLOZE FILL-IN-THE-BLANK */}
        {exerciseType === 'cloze' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-xs text-slate-500">
                Type the missing word matching: <strong className="text-slate-800">{currentWord.definition}</strong>
              </div>
              <p className="text-xl font-serif-reader text-slate-900 leading-relaxed">
                {clozeSentence}
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (resultBanner) return;
                const ok =
                  answerInput.trim().toLowerCase() === currentWord.term.trim().toLowerCase() ||
                  answerInput.trim().toLowerCase() === currentWord.normalizedTerm.trim().toLowerCase();
                setResultBanner({ correct: ok, expected: currentWord.term });
              }}
              className="flex gap-3"
            >
              <input
                type="text"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                disabled={Boolean(resultBanner)}
                placeholder="Type the missing word..."
                className="flex-1 px-4 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                autoFocus
              />
              {!resultBanner && (
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  Check
                </button>
              )}
            </form>
          </div>
        )}

        {/* 4. DICTATION */}
        {exerciseType === 'dictation' && (
          <div className="space-y-6">
            <div className="text-center space-y-3">
              <div className="text-xs text-slate-500">Listen and type the word you hear</div>
              <button
                type="button"
                onClick={() =>
                  void playTargetSpeech({
                    text: currentWord.term,
                    languageName: langMeta.name,
                    speechCode: langMeta.speechCode,
                    rate: 0.9,
                    useCloudTts,
                  })
                }
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 rounded-xl hover:bg-blue-800 cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
                Play Audio
              </button>
              <div className="text-xs text-slate-500">Hint: {currentWord.definition}</div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (resultBanner) return;
                const ok =
                  answerInput.trim().toLowerCase() === currentWord.term.trim().toLowerCase() ||
                  answerInput.trim().toLowerCase() === currentWord.normalizedTerm.trim().toLowerCase();
                setResultBanner({ correct: ok, expected: currentWord.term });
              }}
              className="flex gap-3"
            >
              <input
                type="text"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                disabled={Boolean(resultBanner)}
                placeholder="Type what you hear..."
                className="flex-1 px-4 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                autoFocus
              />
              {!resultBanner && (
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  Check
                </button>
              )}
            </form>
          </div>
        )}

        {/* 5. PAIR MATCHING */}
        {exerciseType === 'matching' && (
          <div className="space-y-5">
            <div className="text-xs text-slate-500">
              Select a word on the left, then tap its matching definition on the right
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2.5">
                {matchingBatch.map((item) => {
                  const matched = matchedIds.includes(item.id);
                  const selected = matchLeftSelected === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched}
                      onClick={() => setMatchLeftSelected(item.id)}
                      className={`w-full p-3 text-left text-sm font-semibold border rounded-lg transition-colors cursor-pointer ${
                        matched
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 opacity-60'
                          : selected
                            ? 'bg-blue-50 border-blue-600 text-blue-900'
                            : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {item.term}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {shuffledMatchingDefs.map((item) => {
                  const matched = matchedIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={matched || !matchLeftSelected}
                      onClick={() => {
                        if (!matchLeftSelected) return;
                        if (matchLeftSelected === item.id) {
                          const nextMatched = [...matchedIds, item.id];
                          setMatchedIds(nextMatched);
                          setMatchLeftSelected(null);
                          if (nextMatched.length === matchingBatch.length) {
                            setResultBanner({
                              correct: !matchMistake,
                              expected: currentWord.definition,
                            });
                          }
                        } else {
                          setMatchMistake(true);
                          setMatchLeftSelected(null);
                        }
                      }}
                      className={`w-full p-3 text-left text-sm border rounded-lg transition-colors cursor-pointer ${
                        matched
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 opacity-60'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {item.definition}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Result Banner + Next Button */}
        {resultBanner && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
              resultBanner.correct
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <div>
              <div className="text-sm font-semibold">
                {resultBanner.correct ? 'Correct — Status promoted' : 'Needs another review'}
              </div>
              {!resultBanner.correct && (
                <div className="text-xs mt-0.5">
                  Expected: <strong>{resultBanner.expected}</strong>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleGradeAndNext(resultBanner.correct)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
