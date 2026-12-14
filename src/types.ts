export type WordStatus = 'new' | '1' | '2' | '3' | '4' | 'known' | 'ignored';

export type TrackedStatus = '1' | '2' | '3' | '4' | 'known' | 'ignored';

export type ReadingLevel = 'ALL' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface LanguageMeta {
  code: string;
  name: string;
  nativeName: string;
  speechCode: string;
  tier: 'full' | 'beta';
  scriptType: 'space' | 'cjk' | 'thai';
  rtl?: boolean;
}

export interface WordEntry {
  id: string;
  language: string;
  term: string;
  normalizedTerm: string;
  isPhrase: boolean;
  status: TrackedStatus;
  definition: string;
  contextSentence: string;
  notes: string;
  tags: string[];
  lessonId: string;
  lessonTitle: string;
  srsIntervalDays: number;
  srsStreak: number;
  nextReviewAt: number;
  reviewCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type LessonSourceType = 'library' | 'text' | 'url' | 'youtube' | 'audio' | 'custom';

export interface Lesson {
  id: string;
  language: string;
  title: string;
  subtitle?: string;
  category: 'Mini Stories' | 'News' | 'Podcast' | 'Literature' | 'Culture' | 'Conversation' | 'Imported' | 'Custom';
  courseId?: string;
  courseTitle?: string;
  episodeNumber?: number;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  coverImage?: string;
  sourceType: LessonSourceType;
  sourceUrl?: string;
  youtubeId?: string;
  text: string;
  durationMinutes?: number;
  currentPage: number;
  completedPages: number[];
  isCompleted: boolean;
  wordCount: number;
}

export interface CourseCollection {
  id: string;
  language: string;
  title: string;
  description: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  category: string;
  coverImage: string;
  lessonCount: number;
}

export interface ActivityLog {
  dateKey: string;
  language: string;
  wordsRead: number;
  listeningMinutes: number;
  linxCreated: number;
  reviewsDone: number;
  coinsEarned: number;
}

export interface UserProfile {
  displayName: string;
  activeLanguage: string;
  readingLevel: ReadingLevel;
  dailyWordGoal: number;
  planTier: 'free' | 'premium' | 'premium_plus';
  coins: number;
  streakDays: number;
  longestStreak: number;
  lastActiveDate: string;
  autoMarkKnownOnPageTurn: boolean;
  transcribedMinutesUsed: number;
}

export interface LanguageProfile {
  language: string;
  knownWordsCount: number;
  linxCount: number;
  learnedCount: number;
  wordsReadTotal: number;
  listeningMinutesTotal: number;
  reviewsTotal: number;
}

export interface UserChallenge {
  id: string;
  title: string;
  description: string;
  language: string;
  targetWords: number;
  progressWords: number;
  durationDays: number;
  joined: boolean;
}

export interface DictionarySuggestion {
  source: string;
  definition: string;
  nuance?: string;
}

export interface DictionaryResponse {
  reading?: string;
  partOfSpeech?: string;
  baseForm?: string;
  contextualMeaning?: string;
  suggestions: DictionarySuggestion[];
  exampleSentence?: string;
}

export type ExerciseType = 'multiple_choice' | 'flashcard' | 'cloze' | 'dictation' | 'matching';

export type AiMode = 'off' | 'local' | 'cloud';

export interface AiSettings {
  mode: AiMode;
  localEndpoint: string;
  localModel: string;
  localApiKey: string;
  useCloudTts: boolean;
}

export type AppView = 'home' | 'library' | 'reader' | 'vocabulary' | 'review' | 'stats' | 'settings';

