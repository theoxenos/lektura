import type { ActivityLog, AiSettings, UserChallenge, UserProfile, WordEntry } from '../../types';
import { DEFAULT_CHALLENGES } from '../../data/libraryLessons';
import { makeWordId } from '../../utils/tokenizer';

export interface DefaultGuestState {
  profile: UserProfile;
  words: WordEntry[];
  userLessons: [];
  activityLogs: ActivityLog[];
  challenges: UserChallenge[];
  lessonProgress: Record<string, { currentPage: number; completedPages: number[]; isCompleted: boolean }>;
  aiSettings: AiSettings;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  mode: 'cloud',
  localEndpoint: 'http://localhost:11434/v1',
  localModel: 'llama3.2',
  localApiKey: '',
  useCloudTts: true,
};

function getDateKeyOffset(daysAgo: number, now: Date): string {
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultGuestState(nowMs = Date.now()): DefaultGuestState {
  const now = new Date(nowMs);
  const today = getDateKeyOffset(0, now);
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
      nextReviewAt: nowMs + 30 * 86400000,
      reviewCount: 4,
      createdAtMs: nowMs - 5 * 86400000,
      updatedAtMs: nowMs - 86400000,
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
      nextReviewAt: nowMs + 21 * 86400000,
      reviewCount: 3,
      createdAtMs: nowMs - 4 * 86400000,
      updatedAtMs: nowMs - 86400000,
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
      nextReviewAt: nowMs - 3600000,
      reviewCount: 0,
      createdAtMs: nowMs - 2 * 86400000,
      updatedAtMs: nowMs - 2 * 86400000,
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
      nextReviewAt: nowMs - 1800000,
      reviewCount: 1,
      createdAtMs: nowMs - 2 * 86400000,
      updatedAtMs: nowMs - 86400000,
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
      nextReviewAt: nowMs - 1200000,
      reviewCount: 0,
      createdAtMs: nowMs - 86400000,
      updatedAtMs: nowMs - 86400000,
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
      nextReviewAt: nowMs - 600000,
      reviewCount: 2,
      createdAtMs: nowMs - 3 * 86400000,
      updatedAtMs: nowMs - 86400000,
    },
  ];

  const activityLogs: ActivityLog[] = [
    { dateKey: getDateKeyOffset(5, now), language: 'es', wordsRead: 165, listeningMinutes: 4, linxCreated: 5, reviewsDone: 4, coinsEarned: 48 },
    { dateKey: getDateKeyOffset(4, now), language: 'es', wordsRead: 220, listeningMinutes: 6, linxCreated: 4, reviewsDone: 6, coinsEarned: 62 },
    { dateKey: getDateKeyOffset(3, now), language: 'es', wordsRead: 190, listeningMinutes: 5, linxCreated: 3, reviewsDone: 5, coinsEarned: 54 },
    { dateKey: getDateKeyOffset(2, now), language: 'es', wordsRead: 260, listeningMinutes: 8, linxCreated: 6, reviewsDone: 8, coinsEarned: 78 },
    { dateKey: getDateKeyOffset(1, now), language: 'es', wordsRead: 210, listeningMinutes: 5, linxCreated: 4, reviewsDone: 7, coinsEarned: 64 },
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
    activityLogs,
    challenges: DEFAULT_CHALLENGES.map((challenge) => ({
      ...challenge,
      progressWords: challenge.joined ? 1165 : 0,
    })),
    lessonProgress: {},
    aiSettings: { ...DEFAULT_AI_SETTINGS },
  };
}