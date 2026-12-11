import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
import { makeWordId, normalizeTerm } from '../utils/tokenizer';

const LOCAL_STORAGE_KEY = 'lektura_state_v1';
const AI_SETTINGS_STORAGE_KEY = 'lektura_ai_settings_v1';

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

function countWordsSimple(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

interface LocalSnapshot {
  profile: UserProfile;
  words: WordEntry[];
  userLessons: Lesson[];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress: Record<string, { currentPage: number; completedPages: number[]; isCompleted: boolean }>;
}

function createInitialGuestState(): LocalSnapshot {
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
  updatePreferences: (patch: Partial<Pick<UserProfile, 'dailyWordGoal' | 'autoMarkKnownOnPageTurn' | 'planTier' | 'displayName'>>) => Promise<void>;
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
  const [state, setState] = useState<LocalSnapshot>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as LocalSnapshot;
      }
    } catch {
      // ignore invalid storage
    }
    return createInitialGuestState();
  });

  const [aiSettings, setAiSettings] = useState<AiSettings>(() => {
    try {
      const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_AI_SETTINGS, ...(JSON.parse(raw) as Partial<AiSettings>) };
      }
    } catch {
      // ignore invalid storage
    }
    return DEFAULT_AI_SETTINGS;
  });

  const updateAiSettings = useCallback((patch: Partial<AiSettings>) => {
    setAiSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Persist the learning state locally.
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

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

  const upsertActivityLog = useCallback(
    async (delta: Partial<Omit<ActivityLog, 'dateKey' | 'language'>>) => {
      const today = getTodayKey();
      const lang = state.profile.activeLanguage;
      const existing = state.activityLogs.find((l) => l.dateKey === today && l.language === lang);
      const nextLog: ActivityLog = {
        dateKey: today,
        language: lang,
        wordsRead: Math.max(0, (existing?.wordsRead || 0) + (delta.wordsRead || 0)),
        listeningMinutes: Math.max(0, (existing?.listeningMinutes || 0) + (delta.listeningMinutes || 0)),
        linxCreated: Math.max(0, (existing?.linxCreated || 0) + (delta.linxCreated || 0)),
        reviewsDone: Math.max(0, (existing?.reviewsDone || 0) + (delta.reviewsDone || 0)),
        coinsEarned: Math.max(0, (existing?.coinsEarned || 0) + (delta.coinsEarned || 0)),
      };

      const coinsGain = delta.coinsEarned || 0;
      const isNewDay = state.profile.lastActiveDate !== today;
      const nextStreak = isNewDay ? state.profile.streakDays + 1 : Math.max(1, state.profile.streakDays);
      const nextProfile: UserProfile = {
        ...state.profile,
        coins: state.profile.coins + coinsGain,
        streakDays: nextStreak,
        longestStreak: Math.max(state.profile.longestStreak, nextStreak),
        lastActiveDate: today,
      };

      setState((prev) => {
        const filteredLogs = prev.activityLogs.filter((l) => !(l.dateKey === today && l.language === lang));
        const nextChallenges = prev.challenges.map((c) =>
          c.joined ? { ...c, progressWords: c.progressWords + (delta.wordsRead || 0) } : c
        );
        return {
          ...prev,
          profile: nextProfile,
          activityLogs: [...filteredLogs, nextLog],
          challenges: nextChallenges,
        };
      });
    },
    [state.profile, state.activityLogs]
  );

  const setActiveLanguage = useCallback(
    async (langCode: string) => {
      const nextProfile = { ...state.profile, activeLanguage: langCode };
      setState((prev) => ({ ...prev, profile: nextProfile }));
    },
    [state.profile]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<Pick<UserProfile, 'dailyWordGoal' | 'autoMarkKnownOnPageTurn' | 'planTier' | 'displayName'>>) => {
      const nextProfile = { ...state.profile, ...patch };
      setState((prev) => ({ ...prev, profile: nextProfile }));
    },
    [state.profile]
  );

  const saveWordStatus = useCallback(
    async ({
      term,
      status,
      definition,
      contextSentence,
      notes = '',
      tags = [],
      lessonId,
      lessonTitle,
      isPhrase = false,
    }: {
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
      const lang = state.profile.activeLanguage;
      const norm = isPhrase ? term.trim().toLowerCase() : normalizeTerm(term, lang);
      if (!norm) return { ok: false, reason: 'Empty term' };

      const existing = state.words.find((w) => w.language === lang && w.normalizedTerm === norm);

      // Check free-tier 20 Linx limit on new Linx creation or marking known past limit
      if (!existing && freeLimits.atLinxLimit) {
        return {
          ok: false,
          reason: 'Free tier limit reached (20 saved Linx). Switch to Premium in Settings for unlimited Linx.',
        };
      }

      const id = existing?.id || makeWordId(lang, norm);
      const now = Date.now();
      const srsMap: Record<TrackedStatus, number> = {
        '1': 0,
        '2': 1,
        '3': 3,
        '4': 14,
        known: 30,
        ignored: 365,
      };
      const intervalDays = srsMap[status];

      const nextEntry: WordEntry = {
        id,
        language: lang,
        term: term.trim().slice(0, 160),
        normalizedTerm: norm.slice(0, 160),
        isPhrase,
        status,
        definition: definition.trim().slice(0, 500),
        contextSentence: contextSentence.trim().slice(0, 1000),
        notes: notes.trim().slice(0, 1000),
        tags: tags.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 10),
        lessonId: lessonId.slice(0, 128),
        lessonTitle: lessonTitle.slice(0, 200),
        srsIntervalDays: intervalDays,
        srsStreak: existing?.srsStreak ?? 0,
        nextReviewAt: status === '1' ? now : now + intervalDays * 86400000,
        reviewCount: existing?.reviewCount ?? 0,
        createdAtMs: existing?.createdAtMs ?? now,
        updatedAtMs: now,
      };

      setState((prev) => {
        const others = prev.words.filter((w) => w.id !== id);
        return { ...prev, words: [nextEntry, ...others] };
      });

      const isNewLinx = !existing && (status === '1' || status === '2' || status === '3');
      if (isNewLinx) {
        void upsertActivityLog({ linxCreated: 1, coinsEarned: 5 });
      } else if (!existing && status === 'known') {
        void upsertActivityLog({ coinsEarned: 2 });
      }

      return { ok: true };
    },
    [state.profile.activeLanguage, state.words, freeLimits.atLinxLimit, upsertActivityLog]
  );

  const bulkUpdateWordStatus = useCallback(
    async (wordIds: string[], status: TrackedStatus) => {
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        words: prev.words.map((w) =>
          wordIds.includes(w.id) ? { ...w, status, updatedAtMs: now } : w
        ),
      }));

    },
    []
  );

  const deleteWordEntry = useCallback(
    async (wordId: string) => {
      setState((prev) => ({
        ...prev,
        words: prev.words.filter((w) => w.id !== wordId),
      }));
    },
    []
  );

  const recordReviewResult = useCallback(
    async (wordId: string, correct: boolean) => {
      const target = state.words.find((w) => w.id === wordId);
      if (!target) return;

      const now = Date.now();
      let nextStatus: TrackedStatus = target.status;
      let nextStreak = target.srsStreak;
      let nextInterval = target.srsIntervalDays;

      if (correct) {
        nextStreak += 1;
        if (target.status === '1') {
          nextStatus = '2';
          nextInterval = 1;
        } else if (target.status === '2') {
          nextStatus = '3';
          nextInterval = 3;
        } else if (target.status === '3') {
          nextStatus = '4';
          nextInterval = 14;
        } else {
          nextStatus = '4';
          nextInterval = 30;
        }
      } else {
        nextStreak = 0;
        nextInterval = 0;
        if (target.status === '4' || target.status === 'known') {
          nextStatus = '1';
        } else if (target.status === '3') {
          nextStatus = '2';
        } else {
          nextStatus = '1';
        }
      }

      const nextReviewAt = correct ? now + nextInterval * 86400000 : now + 60000;
      const updated: WordEntry = {
        ...target,
        status: nextStatus,
        srsStreak: nextStreak,
        srsIntervalDays: nextInterval,
        nextReviewAt,
        reviewCount: target.reviewCount + 1,
        updatedAtMs: now,
      };

      setState((prev) => ({
        ...prev,
        words: prev.words.map((w) => (w.id === wordId ? updated : w)),
      }));

      void upsertActivityLog({ reviewsDone: 1, coinsEarned: correct ? 4 : 1 });
    },
    [state.words, upsertActivityLog]
  );

  const recordReadingPage = useCallback(
    async (
      lessonId: string,
      pageIndex: number,
      wordsOnPage: number,
      autoKnownTerms: string[],
      lessonTitle: string
    ) => {
      const lang = state.profile.activeLanguage;
      const now = Date.now();
      const newKnownEntries: WordEntry[] = [];

      if (state.profile.autoMarkKnownOnPageTurn && autoKnownTerms.length > 0 && !freeLimits.atLinxLimit) {
        for (const term of autoKnownTerms) {
          const norm = normalizeTerm(term, lang);
          if (!norm) continue;
          const exists = state.words.some((w) => w.language === lang && w.normalizedTerm === norm);
          if (!exists && !newKnownEntries.some((n) => n.normalizedTerm === norm)) {
            newKnownEntries.push({
              id: makeWordId(lang, norm),
              language: lang,
              term: term.slice(0, 160),
              normalizedTerm: norm.slice(0, 160),
              isPhrase: false,
              status: 'known',
              definition: '',
              contextSentence: '',
              notes: '',
              tags: [],
              lessonId: lessonId.slice(0, 128),
              lessonTitle: lessonTitle.slice(0, 200),
              srsIntervalDays: 30,
              srsStreak: 3,
              nextReviewAt: now + 30 * 86400000,
              reviewCount: 0,
              createdAtMs: now,
              updatedAtMs: now,
            });
          }
        }
      }

      setState((prev) => {
        const prevProg = prev.lessonProgress[lessonId] || {
          currentPage: 0,
          completedPages: [],
          isCompleted: false,
        };
        const completedPages = Array.from(new Set([...prevProg.completedPages, pageIndex]));
        const nextUserLessons = prev.userLessons.map((l) =>
          l.id === lessonId
            ? { ...l, currentPage: pageIndex + 1, completedPages }
            : l
        );
        return {
          ...prev,
          words: [...newKnownEntries, ...prev.words],
          userLessons: nextUserLessons,
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              currentPage: pageIndex + 1,
              completedPages,
              isCompleted: prevProg.isCompleted,
            },
          },
        };
      });

      const coinsForPage = Math.max(2, Math.round(wordsOnPage / 25));
      void upsertActivityLog({ wordsRead: wordsOnPage, coinsEarned: coinsForPage });
    },
    [
      state.profile.activeLanguage,
      state.profile.autoMarkKnownOnPageTurn,
      state.words,
      freeLimits.atLinxLimit,
      upsertActivityLog,
    ]
  );

  const recordListeningMinutes = useCallback(
    async (minutes: number) => {
      if (minutes <= 0) return;
      await upsertActivityLog({
        listeningMinutes: minutes,
        coinsEarned: Math.max(1, Math.round(minutes * 3)),
      });
    },
    [upsertActivityLog]
  );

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
      if (freeLimits.atImportLimit) {
        return {
          ok: false,
          error: 'Free tier limit reached (5 imported lessons). Switch to Premium in Settings for unlimited imports.',
        };
      }

      const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanText = input.text.trim().slice(0, 60000);
      const wordCount = countWordsSimple(cleanText);
      const lesson: Lesson = {
        id,
        language: input.language,
        title: input.title.trim().slice(0, 200) || 'Imported Lesson',
        category: input.category,
        level: input.level,
        sourceType: input.sourceType,
        sourceUrl: (input.sourceUrl || '').slice(0, 500),
        youtubeId: (input.youtubeId || '').slice(0, 32),
        text: cleanText,
        currentPage: 0,
        completedPages: [],
        isCompleted: false,
        wordCount,
        durationMinutes: Math.max(1, Math.round(wordCount / 110)),
      };

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          activeLanguage: input.language,
          transcribedMinutesUsed: prev.profile.transcribedMinutesUsed + (input.transcribedMinutes || 0),
        },
        userLessons: [lesson, ...prev.userLessons],
      }));

      return { ok: true, lesson };
    },
    [freeLimits.atImportLimit]
  );

  const deleteUserLesson = useCallback(
    async (lessonId: string) => {
      setState((prev) => ({
        ...prev,
        userLessons: prev.userLessons.filter((l) => l.id !== lessonId),
      }));
    },
    []
  );

  const toggleChallenge = useCallback(
    async (challengeId: string) => {
      const target = state.challenges.find((c) => c.id === challengeId);
      if (!target) return;
      const nextJoined = !target.joined;

      setState((prev) => ({
        ...prev,
        challenges: prev.challenges.map((c) =>
          c.id === challengeId ? { ...c, joined: nextJoined } : c
        ),
      }));
    },
    [state.challenges]
  );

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
