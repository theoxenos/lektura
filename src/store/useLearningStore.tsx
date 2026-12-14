import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityLog,
  AiSettings,
  LanguageProfile,
  Lesson,
  TrackedStatus,
  UserChallenge,
  UserProfile,
  WordEntry,
} from '../types';
import { CURATED_LESSONS, DEFAULT_CHALLENGES, buildFallbackStarterLesson } from '../data/libraryLessons';
import { getLanguageMeta } from '../data/languages';
import { makeWordId } from '../utils/tokenizer';
import type { StateAction } from '../server/db/actions';

const DEFAULT_AI_SETTINGS: AiSettings = {
  mode: 'cloud',
  localEndpoint: 'http://localhost:11434/v1',
  localModel: 'llama3.2',
  localApiKey: '',
  useCloudTts: true,
};

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateKeyOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface LearningSnapshot {
  profile: UserProfile;
  words: WordEntry[];
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress: Record<string, { currentPage: number; completedPages: number[]; isCompleted: boolean }>;
}

type ApiLearningState = LearningSnapshot & { aiSettings: AiSettings };
type ApiActionResult = { ok: boolean; reason?: string; lesson?: Lesson };
type ApiActionResponse = { state: ApiLearningState; result?: ApiActionResult };

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The server request failed.';
}

async function readApiResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json() as { error?: unknown };
      if (typeof body.error === 'string') message = body.error;
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export async function fetchLearningState(fetcher: typeof fetch = fetch): Promise<ApiLearningState> {
  const response = await fetcher('/api/state', {
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return readApiResponse<ApiLearningState>(response);
}

export async function fetchLearningProfile(fetcher: typeof fetch = fetch): Promise<UserProfile> {
  const response = await fetcher('/api/state/profile', {
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return readApiResponse<UserProfile>(response);
}

export async function postLearningAction(
  action: StateAction,
  fetcher: typeof fetch = fetch,
): Promise<ApiActionResponse> {
  const response = await fetcher('/api/state/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(action),
  });
  return readApiResponse<ApiActionResponse>(response);
}

function createInitialGuestState(): LearningSnapshot {
  const today = getTodayKey();
  const now = Date.now();
  const starterWords: WordEntry[] = [
    {
      id: makeWordId('es', 'todos'),
      language: 'es',
      term: 'todos',
      normalizedTerm: 'todos',
      isPhrase: false,
      status: 'known',
      definition: 'all, every',
      contextSentence: 'Todos los días, Elena se despierta a las siete de la mañana.',
      notes: '',
      tags: ['frequency'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 30,
      srsStreak: 4,
      nextReviewAt: now + 30 * 86400000,
      reviewCount: 4,
      createdAtMs: now - 5 * 86400000,
      updatedAtMs: now - 86400000,
    },
    {
      id: makeWordId('es', 'mañana'),
      language: 'es',
      term: 'mañana',
      normalizedTerm: 'mañana',
      isPhrase: false,
      status: 'known',
      definition: 'morning; tomorrow',
      contextSentence: 'Elena se despierta a las siete de la mañana.',
      notes: '',
      tags: ['time'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 21,
      srsStreak: 3,
      nextReviewAt: now + 21 * 86400000,
      reviewCount: 3,
      createdAtMs: now - 4 * 86400000,
      updatedAtMs: now - 86400000,
    },
    {
      id: makeWordId('es', 'despierta'),
      language: 'es',
      term: 'despierta',
      normalizedTerm: 'despierta',
      isPhrase: false,
      status: '1',
      definition: 'wakes up (despertarse)',
      contextSentence: 'Todos los días, Elena se despierta a las siete de la mañana.',
      notes: 'Reflexive verb: despertarse (e -> ie stem change)',
      tags: ['verb', 'daily'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 0,
      srsStreak: 0,
      nextReviewAt: now - 3600000,
      reviewCount: 0,
      createdAtMs: now - 2 * 86400000,
      updatedAtMs: now - 2 * 86400000,
    },
    {
      id: makeWordId('es', 'ventana'),
      language: 'es',
      term: 'ventana',
      normalizedTerm: 'ventana',
      isPhrase: false,
      status: '2',
      definition: 'window',
      contextSentence: 'Abre la ventana de su pequeño apartamento en Valencia y respira el aire fresco del mar.',
      notes: '',
      tags: ['noun'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 1,
      srsStreak: 1,
      nextReviewAt: now - 1800000,
      reviewCount: 1,
      createdAtMs: now - 2 * 86400000,
      updatedAtMs: now - 86400000,
    },
    {
      id: makeWordId('es', 'esquina'),
      language: 'es',
      term: 'esquina',
      normalizedTerm: 'esquina',
      isPhrase: false,
      status: '1',
      definition: 'street corner',
      contextSentence: 'En la esquina hay una cafetería antigua que se llama El Sol.',
      notes: '',
      tags: ['city'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 0,
      srsStreak: 0,
      nextReviewAt: now - 1200000,
      reviewCount: 0,
      createdAtMs: now - 86400000,
      updatedAtMs: now - 86400000,
    },
    {
      id: makeWordId('es', 'sonrisa'),
      language: 'es',
      term: 'sonrisa',
      normalizedTerm: 'sonrisa',
      isPhrase: false,
      status: '3',
      definition: 'smile',
      contextSentence: 'El dueño, Mateo, siempre saluda a todos los clientes con una sonrisa amable.',
      notes: '',
      tags: ['noun'],
      lessonId: 'es_mini_1',
      lessonTitle: 'Mini Historia 1: El café de la mañana',
      srsIntervalDays: 3,
      srsStreak: 2,
      nextReviewAt: now - 600000,
      reviewCount: 2,
      createdAtMs: now - 3 * 86400000,
      updatedAtMs: now - 86400000,
    },
  ];

  const starterLogs: ActivityLog[] = [
    { dateKey: getDateKeyOffset(5), language: 'es', wordsRead: 165, listeningMinutes: 4, linxCreated: 5, reviewsDone: 4, coinsEarned: 48 },
    { dateKey: getDateKeyOffset(4), language: 'es', wordsRead: 220, listeningMinutes: 6, linxCreated: 4, reviewsDone: 6, coinsEarned: 62 },
    { dateKey: getDateKeyOffset(3), language: 'es', wordsRead: 190, listeningMinutes: 5, linxCreated: 3, reviewsDone: 5, coinsEarned: 54 },
    { dateKey: getDateKeyOffset(2), language: 'es', wordsRead: 260, listeningMinutes: 8, linxCreated: 6, reviewsDone: 8, coinsEarned: 78 },
    { dateKey: getDateKeyOffset(1), language: 'es', wordsRead: 210, listeningMinutes: 5, linxCreated: 4, reviewsDone: 7, coinsEarned: 64 },
    { dateKey: today, language: 'es', wordsRead: 120, listeningMinutes: 3, linxCreated: 2, reviewsDone: 2, coinsEarned: 32 },
  ];

  return {
    profile: {
      displayName: 'Learner',
      activeLanguage: 'es',
      readingLevel: 'ALL',
      dailyWordGoal: 250,
      planTier: 'free',
      coins: 338,
      streakDays: 6,
      longestStreak: 6,
      lastActiveDate: today,
      autoMarkKnownOnPageTurn: true,
      transcribedMinutesUsed: 0,
    },
    words: starterWords,
    userLessons: [],
    activityLogs: starterLogs,
    challenges: DEFAULT_CHALLENGES.map((c) => ({ ...c, progressWords: c.joined ? 1165 : 0 })),
    lessonProgress: {},
  };
}

interface LearningContextValue {
  profile: UserProfile;
  words: WordEntry[];
  activeWords: WordEntry[];
  activeWordMap: Map<string, WordEntry>;
  dueWords: WordEntry[];
  lessonsForActiveLanguage: Lesson[];
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  activeStats: LanguageProfile;
  todayLog: ActivityLog;
  freeLimits: {
    isFree: boolean;
    importsUsed: number;
    importsLimit: number;
    linxUsed: number;
    linxLimit: number;
    atImportLimit: boolean;
    atLinxLimit: boolean;
  };
  setActiveLanguage: (langCode: string) => Promise<void>;
  updatePreferences: (patch: Partial<Pick<UserProfile, 'dailyWordGoal' | 'autoMarkKnownOnPageTurn' | 'planTier' | 'displayName' | 'readingLevel'>>) => Promise<void>;
  aiSettings: AiSettings;
  updateAiSettings: (patch: Partial<AiSettings>) => void;
  saveWordStatus: (params: {
    term: string;
    status: TrackedStatus;
    definition: string;
    contextSentence: string;
    notes?: string;
    tags?: string[];
    lessonId: string;
    lessonTitle: string;
    isPhrase?: boolean;
  }) => Promise<{ ok: boolean; reason?: string }>;
  bulkUpdateWordStatus: (wordIds: string[], status: TrackedStatus) => Promise<void>;
  deleteWordEntry: (wordId: string) => Promise<void>;
  recordReviewResult: (wordId: string, correct: boolean) => Promise<void>;
  recordReadingPage: (lessonId: string, pageIndex: number, wordsOnPage: number, autoKnownTerms: string[], lessonTitle: string) => Promise<void>;
  recordListeningMinutes: (minutes: number) => Promise<void>;
  importLesson: (input: {
    title: string;
    language: string;
    category: Lesson['category'];
    level: Lesson['level'];
    sourceType: Lesson['sourceType'];
    sourceUrl?: string;
    youtubeId?: string;
    text: string;
    transcribedMinutes?: number;
  }) => Promise<{ ok: boolean; lesson?: Lesson; error?: string }>;
  deleteUserLesson: (lessonId: string) => Promise<void>;
  toggleChallenge: (challengeId: string) => Promise<void>;
}

const LearningContext = createContext<LearningContextValue | null>(null);

export const LearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<LearningSnapshot>(() => createInitialGuestState());
  const [aiSettings, setAiSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const actionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const loadRequestRef = useRef<{ attempt: number; promise: Promise<ApiLearningState> } | null>(null);
  const stateVersionRef = useRef(0);

  useEffect(() => {
    let active = true;
    let loadRequest = loadRequestRef.current;
    if (!loadRequest || loadRequest.attempt !== loadAttempt) {
      loadRequest = { attempt: loadAttempt, promise: fetchLearningState() };
      loadRequestRef.current = loadRequest;
    }

    loadRequest.promise.then((serverState) => {
      if (!active) return;
      const { aiSettings: serverAiSettings, ...learningState } = serverState;
      setState(learningState);
      setAiSettings(serverAiSettings);
      setLoadError(null);
      setIsHydrated(true);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(getErrorMessage(error));
    });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (!isHydrated) return;

    let active = true;
    let refreshing = false;
    const refreshProfile = async () => {
      if (refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      const stateVersion = stateVersionRef.current;
      try {
        const profile = await fetchLearningProfile();
        if (!active || stateVersion !== stateVersionRef.current) return;
        setState((current) => {
          const changed = (Object.keys(profile) as Array<keyof UserProfile>)
            .some((key) => current.profile[key] !== profile[key]);
          return changed ? { ...current, profile } : current;
        });
      } catch {
        // Keep the last known profile when a background refresh fails.
      } finally {
        refreshing = false;
      }
    };

    const interval = window.setInterval(() => void refreshProfile(), 15_000);
    document.addEventListener('visibilitychange', refreshProfile);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshProfile);
    };
  }, [isHydrated]);

  const performAction = useCallback((action: StateAction) => {
    stateVersionRef.current += 1;
    const request = actionQueueRef.current.then(async () => {
      const response = await postLearningAction(action);
      const { aiSettings: serverAiSettings, ...learningState } = response.state;
      setState(learningState);
      setAiSettings(serverAiSettings);
      setActionError(null);
      return response.result;
    }).catch((error: unknown) => {
      setActionError(getErrorMessage(error));
      return null;
    });

    actionQueueRef.current = request.then(() => undefined, () => undefined);
    return request;
  }, []);

  const updateAiSettings = useCallback((patch: Partial<AiSettings>) => {
    void performAction({ type: 'updateAiSettings', patch });
  }, [performAction]);

  const activeWords = useMemo(
    () => state.words.filter((w) => w.language === state.profile.activeLanguage),
    [state.words, state.profile.activeLanguage]
  );

  const activeWordMap = useMemo(() => {
    const map = new Map<string, WordEntry>();
    for (const w of activeWords) {
      map.set(w.normalizedTerm, w);
    }
    return map;
  }, [activeWords]);

  const dueWords = useMemo(() => {
    const now = Date.now();
    return activeWords
      .filter((w) => (w.status === '1' || w.status === '2' || w.status === '3') && w.nextReviewAt <= now)
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [activeWords]);

  const activeStats: LanguageProfile = useMemo(() => {
    let knownWordsCount = 0;
    let linxCount = 0;
    let learnedCount = 0;
    for (const w of activeWords) {
      if (w.status === 'known') knownWordsCount += 1;
      else if (w.status === '4') {
        knownWordsCount += 1;
        learnedCount += 1;
      } else if (w.status === '1' || w.status === '2' || w.status === '3') {
        linxCount += 1;
      }
    }
    const langLogs = state.activityLogs.filter((l) => l.language === state.profile.activeLanguage);
    const wordsReadTotal = langLogs.reduce((acc, l) => acc + l.wordsRead, 0);
    const listeningMinutesTotal = langLogs.reduce((acc, l) => acc + l.listeningMinutes, 0);
    const reviewsTotal = langLogs.reduce((acc, l) => acc + l.reviewsDone, 0);

    return {
      language: state.profile.activeLanguage,
      knownWordsCount,
      linxCount,
      learnedCount,
      wordsReadTotal,
      listeningMinutesTotal,
      reviewsTotal,
    };
  }, [activeWords, state.activityLogs, state.profile.activeLanguage]);

  const freeLimits = useMemo(() => {
    const isFree = state.profile.planTier === 'free';
    const importsUsed = state.userLessons.length;
    const linxUsed = state.words.filter((w) => w.status !== 'known' && w.status !== 'ignored').length;
    const importsLimit = isFree ? 5 : 9999;
    const linxLimit = isFree ? 20 : 999999;
    return {
      isFree,
      importsUsed,
      importsLimit,
      linxUsed,
      linxLimit,
      atImportLimit: isFree && importsUsed >= importsLimit,
      atLinxLimit: isFree && linxUsed >= linxLimit,
    };
  }, [state.profile.planTier, state.userLessons.length, state.words]);

  const lessonsForActiveLanguage = useMemo(() => {
    const lang = state.profile.activeLanguage;
    const curated = CURATED_LESSONS.filter((l) => l.language === lang).map((l) => {
      const prog = state.lessonProgress[l.id];
      return prog ? { ...l, ...prog } : l;
    });
    const custom = state.userLessons.filter((l) => l.language === lang);
    const combined = [...custom, ...curated];
    if (combined.length === 0) {
      const meta = getLanguageMeta(lang);
      const starter = buildFallbackStarterLesson(meta.code, meta.name, meta.nativeName);
      const prog = state.lessonProgress[starter.id];
      return [prog ? { ...starter, ...prog } : starter];
    }
    return combined;
  }, [state.profile.activeLanguage, state.userLessons, state.lessonProgress]);

  const todayLog = useMemo(() => {
    const today = getTodayKey();
    const found = state.activityLogs.find(
      (l) => l.dateKey === today && l.language === state.profile.activeLanguage
    );
    return (
      found || {
        dateKey: today,
        language: state.profile.activeLanguage,
        wordsRead: 0,
        listeningMinutes: 0,
        linxCreated: 0,
        reviewsDone: 0,
        coinsEarned: 0,
      }
    );
  }, [state.activityLogs, state.profile.activeLanguage]);

  const setActiveLanguage = useCallback(async (langCode: string) => {
    await performAction({ type: 'setActiveLanguage', language: langCode });
  }, [performAction]);

  const updatePreferences = useCallback(async (
    patch: Partial<Pick<UserProfile, 'dailyWordGoal' | 'autoMarkKnownOnPageTurn' | 'planTier' | 'displayName' | 'readingLevel'>>,
  ) => {
    await performAction({ type: 'updatePreferences', patch });
  }, [performAction]);

  const saveWordStatus = useCallback(
    async (input: {
      term: string;
      status: TrackedStatus;
      definition: string;
      contextSentence: string;
      notes?: string;
      tags?: string[];
      lessonId: string;
      lessonTitle: string;
      isPhrase?: boolean;
    }): Promise<{ ok: boolean; reason?: string }> => {
      if (!input.term.trim()) return { ok: false, reason: 'Empty term' };
      const result = await performAction({ type: 'saveWordStatus', input, dateKey: getTodayKey() });
      return result ? { ok: result.ok, reason: result.reason } : { ok: false, reason: 'Unable to save this word.' };
    },
    [performAction]
  );

  const bulkUpdateWordStatus = useCallback(async (wordIds: string[], status: TrackedStatus) => {
    await performAction({ type: 'bulkUpdateWordStatus', wordIds, status });
  }, [performAction]);

  const deleteWordEntry = useCallback(async (wordId: string) => {
    await performAction({ type: 'deleteWordEntry', wordId });
  }, [performAction]);

  const recordReviewResult = useCallback(async (wordId: string, correct: boolean) => {
    await performAction({ type: 'recordReviewResult', wordId, correct, dateKey: getTodayKey() });
  }, [performAction]);

  const recordReadingPage = useCallback(
    async (
      lessonId: string,
      pageIndex: number,
      wordsOnPage: number,
      autoKnownTerms: string[],
      lessonTitle: string
    ) => {
      await performAction({
        type: 'recordReadingPage',
        lessonId,
        pageIndex,
        wordsOnPage,
        autoKnownTerms,
        lessonTitle,
        dateKey: getTodayKey(),
      });
    },
    [performAction]
  );

  const recordListeningMinutes = useCallback(async (minutes: number) => {
    if (minutes <= 0) return;
    await performAction({ type: 'recordListeningMinutes', minutes, dateKey: getTodayKey() });
  }, [performAction]);

  const importLesson = useCallback(
    async (input: {
      title: string;
      language: string;
      category: Lesson['category'];
      level: Lesson['level'];
      sourceType: Lesson['sourceType'];
      sourceUrl?: string;
      youtubeId?: string;
      text: string;
      transcribedMinutes?: number;
    }): Promise<{ ok: boolean; lesson?: Lesson; error?: string }> => {
      const result = await performAction({ type: 'importLesson', input });
      if (!result?.ok || !result.lesson) {
        return { ok: false, error: result?.reason ?? 'Unable to import this lesson.' };
      }
      return { ok: true, lesson: result.lesson };
    },
    [performAction]
  );

  const deleteUserLesson = useCallback(async (lessonId: string) => {
    await performAction({ type: 'deleteUserLesson', lessonId });
  }, [performAction]);

  const toggleChallenge = useCallback(async (challengeId: string) => {
    await performAction({ type: 'toggleChallenge', challengeId });
  }, [performAction]);

  if (!isHydrated) {
    if (!loadError) return null;
    return (
      <div role="alert" className="mx-auto flex max-w-lg flex-col gap-3 p-6 text-sm text-slate-700">
        <p>Unable to load your learning data: {loadError}</p>
        <button
          type="button"
          className="w-fit rounded bg-blue-700 px-3 py-2 font-medium text-white"
          onClick={() => {
            setLoadError(null);
            setLoadAttempt((attempt) => attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <LearningContext.Provider
      value={{
        profile: state.profile,
        words: state.words,
        activeWords,
        activeWordMap,
        dueWords,
        lessonsForActiveLanguage,
        userLessons: state.userLessons,
        activityLogs: state.activityLogs,
        challenges: state.challenges,
        activeStats,
        todayLog,
        freeLimits,
        setActiveLanguage,
        updatePreferences,
        aiSettings,
        updateAiSettings,
        saveWordStatus,
        bulkUpdateWordStatus,
        deleteWordEntry,
        recordReviewResult,
        recordReadingPage,
        recordListeningMinutes,
        importLesson,
        deleteUserLesson,
        toggleChallenge,
      }}
    >
      {actionError && (
        <div role="alert" className="flex items-center justify-between gap-3 bg-rose-50 px-4 py-2 text-sm text-rose-800">
          <span>Unable to save your changes: {actionError}</span>
          <button type="button" className="font-medium underline" onClick={() => setActionError(null)}>
            Dismiss
          </button>
        </div>
      )}
      {children}
    </LearningContext.Provider>
  );
};

export function useLearningStore(): LearningContextValue {
  const ctx = useContext(LearningContext);
  if (!ctx) {
    throw new Error('useLearningStore must be used inside LearningProvider');
  }
  return ctx;
}
