import type { AiSettings, Lesson, ReadingLevel, TrackedStatus, UserProfile } from '../../types';

type PreferencePatch = Partial<Pick<UserProfile, 'dailyWordGoal' | 'autoMarkKnownOnPageTurn' | 'planTier' | 'displayName' | 'readingLevel'>>;
type ImportLessonInput = {
  title: string;
  language: string;
  category: Lesson['category'];
  level: Lesson['level'];
  sourceType: Lesson['sourceType'];
  sourceUrl?: string;
  youtubeId?: string;
  text: string;
  transcribedMinutes?: number;
};
type SaveWordStatusInput = {
  term: string;
  status: TrackedStatus;
  definition: string;
  contextSentence: string;
  notes?: string;
  tags?: string[];
  lessonId: string;
  lessonTitle: string;
  isPhrase?: boolean;
};

export type StateAction =
  | { type: 'setActiveLanguage'; language: string }
  | { type: 'updatePreferences'; patch: PreferencePatch }
  | { type: 'updateAiSettings'; patch: Partial<AiSettings> }
  | { type: 'saveWordStatus'; input: SaveWordStatusInput; dateKey?: string }
  | { type: 'bulkUpdateWordStatus'; wordIds: string[]; status: TrackedStatus }
  | { type: 'deleteWordEntry'; wordId: string }
  | { type: 'recordReviewResult'; wordId: string; correct: boolean; dateKey?: string }
  | {
      type: 'recordReadingPage';
      lessonId: string;
      pageIndex: number;
      wordsOnPage: number;
      autoKnownTerms: string[];
      lessonTitle: string;
      dateKey?: string;
    }
  | { type: 'recordListeningMinutes'; minutes: number; dateKey?: string }
  | { type: 'importLesson'; input: ImportLessonInput }
  | { type: 'deleteUserLesson'; lessonId: string }
  | { type: 'toggleChallenge'; challengeId: string };

const trackedStatuses: TrackedStatus[] = ['1', '2', '3', '4', 'known', 'ignored'];
const planTiers: UserProfile['planTier'][] = ['free', 'premium', 'premium_plus'];
const lessonCategories: Lesson['category'][] = [
  'Mini Stories', 'News', 'Podcast', 'Literature', 'Culture', 'Conversation', 'Imported', 'Custom',
];
const lessonLevels: Lesson['level'][] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const lessonSourceTypes: Lesson['sourceType'][] = ['library', 'text', 'url', 'youtube', 'audio', 'custom'];
const aiModes: AiSettings['mode'][] = ['off', 'local', 'cloud'];
const readingLevels: ReadingLevel[] = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const dateKeyPattern = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function onlyKeys(record: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(record).every((key) => keys.includes(key));
}

function isString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength;
}

function isOptionalString(value: unknown, maxLength: number): boolean {
  return value === undefined || isString(value, maxLength);
}

function isDateKey(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && dateKeyPattern.test(value));
}

function parsePreferences(value: unknown): PreferencePatch | null {
  if (!isRecord(value) || !onlyKeys(value, ['dailyWordGoal', 'autoMarkKnownOnPageTurn', 'planTier', 'displayName', 'readingLevel'])) return null;
  if (Object.keys(value).length === 0) return null;
  if (value.dailyWordGoal !== undefined && (!Number.isInteger(value.dailyWordGoal) || (value.dailyWordGoal as number) < 1 || (value.dailyWordGoal as number) > 10000)) return null;
  if (value.autoMarkKnownOnPageTurn !== undefined && typeof value.autoMarkKnownOnPageTurn !== 'boolean') return null;
  if (value.planTier !== undefined && !planTiers.includes(value.planTier as UserProfile['planTier'])) return null;
  if (value.displayName !== undefined && !isString(value.displayName, 80)) return null;
  if (value.readingLevel !== undefined && !readingLevels.includes(value.readingLevel as ReadingLevel)) return null;
  return value as PreferencePatch;
}

function parseAiSettings(value: unknown): Partial<AiSettings> | null {
  if (!isRecord(value) || !onlyKeys(value, ['mode', 'localEndpoint', 'localModel', 'localApiKey', 'useCloudTts'])) return null;
  if (Object.keys(value).length === 0) return null;
  if (value.mode !== undefined && !aiModes.includes(value.mode as AiSettings['mode'])) return null;
  if (value.localEndpoint !== undefined && !isString(value.localEndpoint, 500)) return null;
  if (value.localModel !== undefined && !isString(value.localModel, 120)) return null;
  if (value.localApiKey !== undefined && !isString(value.localApiKey, 4096)) return null;
  if (value.useCloudTts !== undefined && typeof value.useCloudTts !== 'boolean') return null;
  return value as Partial<AiSettings>;
}

function parseSaveWordStatus(value: unknown): SaveWordStatusInput | null {
  if (!isRecord(value) || !onlyKeys(value, [
    'term', 'status', 'definition', 'contextSentence', 'notes', 'tags', 'lessonId', 'lessonTitle', 'isPhrase',
  ])) return null;
  if (!isString(value.term, 500) || !trackedStatuses.includes(value.status as TrackedStatus)) return null;
  if (!isString(value.definition, 500) || !isString(value.contextSentence, 1000)) return null;
  if (!isOptionalString(value.notes, 1000) || !isString(value.lessonId, 128) || !isString(value.lessonTitle, 200)) return null;
  if (value.tags !== undefined && (!Array.isArray(value.tags) || value.tags.length > 10 || !value.tags.every((tag) => isString(tag, 100)))) return null;
  if (value.isPhrase !== undefined && typeof value.isPhrase !== 'boolean') return null;
  return value as SaveWordStatusInput;
}

function parseImportLesson(value: unknown): ImportLessonInput | null {
  if (!isRecord(value) || !onlyKeys(value, [
    'title', 'language', 'category', 'level', 'sourceType', 'sourceUrl', 'youtubeId', 'text', 'transcribedMinutes',
  ])) return null;
  if (!isString(value.title, 500) || !isString(value.language, 16)) return null;
  if (!lessonCategories.includes(value.category as Lesson['category']) || !lessonLevels.includes(value.level as Lesson['level'])) return null;
  if (!lessonSourceTypes.includes(value.sourceType as Lesson['sourceType'])) return null;
  if (!isOptionalString(value.sourceUrl, 1000) || !isOptionalString(value.youtubeId, 100)) return null;
  if (!isString(value.text, 60000)) return null;
  if (value.transcribedMinutes !== undefined && (!Number.isFinite(value.transcribedMinutes) || (value.transcribedMinutes as number) < 0 || (value.transcribedMinutes as number) > 100000)) return null;
  return value as ImportLessonInput;
}

export function parseStateAction(value: unknown): StateAction | null {
  if (!isRecord(value)) return null;

  switch (value.type) {
    case 'setActiveLanguage':
      return onlyKeys(value, ['type', 'language']) && isString(value.language, 16)
        ? { type: value.type, language: value.language }
        : null;
    case 'updatePreferences': {
      if (!onlyKeys(value, ['type', 'patch'])) return null;
      const patch = parsePreferences(value.patch);
      return patch ? { type: value.type, patch } : null;
    }
    case 'updateAiSettings': {
      if (!onlyKeys(value, ['type', 'patch'])) return null;
      const patch = parseAiSettings(value.patch);
      return patch ? { type: value.type, patch } : null;
    }
    case 'saveWordStatus': {
      if (!onlyKeys(value, ['type', 'input', 'dateKey'])) return null;
      const input = parseSaveWordStatus(value.input);
      return input && isDateKey(value.dateKey) ? { type: value.type, input, dateKey: value.dateKey } : null;
    }
    case 'bulkUpdateWordStatus':
      return onlyKeys(value, ['type', 'wordIds', 'status'])
        && Array.isArray(value.wordIds)
        && value.wordIds.length <= 500
        && value.wordIds.every((id) => isString(id, 128))
        && trackedStatuses.includes(value.status as TrackedStatus)
        ? { type: value.type, wordIds: value.wordIds as string[], status: value.status as TrackedStatus }
        : null;
    case 'deleteWordEntry':
      return onlyKeys(value, ['type', 'wordId']) && isString(value.wordId, 128)
        ? { type: value.type, wordId: value.wordId }
        : null;
    case 'recordReviewResult':
      return onlyKeys(value, ['type', 'wordId', 'correct', 'dateKey'])
        && isString(value.wordId, 128) && typeof value.correct === 'boolean' && isDateKey(value.dateKey)
        ? { type: value.type, wordId: value.wordId, correct: value.correct, dateKey: value.dateKey }
        : null;
    case 'recordReadingPage':
      return onlyKeys(value, ['type', 'lessonId', 'pageIndex', 'wordsOnPage', 'autoKnownTerms', 'lessonTitle', 'dateKey'])
        && isString(value.lessonId, 128)
        && Number.isInteger(value.pageIndex) && (value.pageIndex as number) >= 0 && (value.pageIndex as number) <= 1000000
        && Number.isInteger(value.wordsOnPage) && (value.wordsOnPage as number) >= 0 && (value.wordsOnPage as number) <= 60000
        && Array.isArray(value.autoKnownTerms) && value.autoKnownTerms.length <= 500
        && value.autoKnownTerms.every((term) => isString(term, 160))
        && isString(value.lessonTitle, 200)
        && isDateKey(value.dateKey)
        ? {
            type: value.type,
            lessonId: value.lessonId,
            pageIndex: value.pageIndex as number,
            wordsOnPage: value.wordsOnPage as number,
            autoKnownTerms: value.autoKnownTerms as string[],
            lessonTitle: value.lessonTitle,
            dateKey: value.dateKey,
          }
        : null;
    case 'recordListeningMinutes':
      return onlyKeys(value, ['type', 'minutes', 'dateKey'])
        && Number.isFinite(value.minutes) && (value.minutes as number) >= 0 && (value.minutes as number) <= 100000
        && isDateKey(value.dateKey)
        ? { type: value.type, minutes: value.minutes as number, dateKey: value.dateKey }
        : null;
    case 'importLesson': {
      if (!onlyKeys(value, ['type', 'input'])) return null;
      const input = parseImportLesson(value.input);
      return input ? { type: value.type, input } : null;
    }
    case 'deleteUserLesson':
      return onlyKeys(value, ['type', 'lessonId']) && isString(value.lessonId, 128)
        ? { type: value.type, lessonId: value.lessonId }
        : null;
    case 'toggleChallenge':
      return onlyKeys(value, ['type', 'challengeId']) && isString(value.challengeId, 128)
        ? { type: value.type, challengeId: value.challengeId }
        : null;
    default:
      return null;
  }
}