import { LanguageMeta } from '../types';

export const LANGUAGES: LanguageMeta[] = [
  // 31 Full Languages
  { code: 'es', name: 'Spanish', nativeName: 'Español', speechCode: 'es-ES', tier: 'full', scriptType: 'space' },
  { code: 'fr', name: 'French', nativeName: 'Français', speechCode: 'fr-FR', tier: 'full', scriptType: 'space' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', speechCode: 'ja-JP', tier: 'full', scriptType: 'cjk' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', speechCode: 'de-DE', tier: 'full', scriptType: 'space' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', speechCode: 'it-IT', tier: 'full', scriptType: 'space' },
  { code: 'zh', name: 'Mandarin Chinese', nativeName: '中文 (简体)', speechCode: 'zh-CN', tier: 'full', scriptType: 'cjk' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', speechCode: 'pt-BR', tier: 'full', scriptType: 'space' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', speechCode: 'ko-KR', tier: 'full', scriptType: 'space' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', speechCode: 'ru-RU', tier: 'full', scriptType: 'space' },
  { code: 'en', name: 'English', nativeName: 'English', speechCode: 'en-US', tier: 'full', scriptType: 'space' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', speechCode: 'ar-SA', tier: 'full', scriptType: 'space', rtl: true },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', speechCode: 'nl-NL', tier: 'full', scriptType: 'space' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', speechCode: 'sv-SE', tier: 'full', scriptType: 'space' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', speechCode: 'pl-PL', tier: 'full', scriptType: 'space' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', speechCode: 'tr-TR', tier: 'full', scriptType: 'space' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', speechCode: 'el-GR', tier: 'full', scriptType: 'space' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', speechCode: 'uk-UA', tier: 'full', scriptType: 'space' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', speechCode: 'cs-CZ', tier: 'full', scriptType: 'space' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', speechCode: 'ro-RO', tier: 'full', scriptType: 'space' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk', speechCode: 'da-DK', tier: 'full', scriptType: 'space' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', speechCode: 'nb-NO', tier: 'full', scriptType: 'space' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi', speechCode: 'fi-FI', tier: 'full', scriptType: 'space' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', speechCode: 'he-IL', tier: 'full', scriptType: 'space', rtl: true },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', speechCode: 'fa-IR', tier: 'full', scriptType: 'space', rtl: true },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar', speechCode: 'hu-HU', tier: 'full', scriptType: 'space' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', speechCode: 'id-ID', tier: 'full', scriptType: 'space' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', speechCode: 'ms-MY', tier: 'full', scriptType: 'space' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', speechCode: 'vi-VN', tier: 'full', scriptType: 'space' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '中文 (繁體)', speechCode: 'zh-TW', tier: 'full', scriptType: 'cjk' },
  { code: 'yue', name: 'Cantonese', nativeName: '粵語', speechCode: 'zh-HK', tier: 'full', scriptType: 'cjk' },
  { code: 'eo', name: 'Esperanto', nativeName: 'Esperanto', speechCode: 'eo', tier: 'full', scriptType: 'space' },

  // 22 Beta Languages
  { code: 'th', name: 'Thai', nativeName: 'ไทย', speechCode: 'th-TH', tier: 'beta', scriptType: 'thai' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechCode: 'hi-IN', tier: 'beta', scriptType: 'space' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', speechCode: 'bn-IN', tier: 'beta', scriptType: 'space' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', speechCode: 'ur-PK', tier: 'beta', scriptType: 'space', rtl: true },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', speechCode: 'sw-KE', tier: 'beta', scriptType: 'space' },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski', speechCode: 'hr-HR', tier: 'beta', scriptType: 'space' },
  { code: 'sr', name: 'Serbian', nativeName: 'Српски', speechCode: 'sr-RS', tier: 'beta', scriptType: 'space' },
  { code: 'sk', name: 'Slovak', nativeName: 'Slovenčina', speechCode: 'sk-SK', tier: 'beta', scriptType: 'space' },
  { code: 'sl', name: 'Slovenian', nativeName: 'Slovenščina', speechCode: 'sl-SI', tier: 'beta', scriptType: 'space' },
  { code: 'bg', name: 'Bulgarian', nativeName: 'Български', speechCode: 'bg-BG', tier: 'beta', scriptType: 'space' },
  { code: 'lt', name: 'Lithuanian', nativeName: 'Lietuvių', speechCode: 'lt-LT', tier: 'beta', scriptType: 'space' },
  { code: 'lv', name: 'Latvian', nativeName: 'Latviešu', speechCode: 'lv-LV', tier: 'beta', scriptType: 'space' },
  { code: 'et', name: 'Estonian', nativeName: 'Eesti', speechCode: 'et-EE', tier: 'beta', scriptType: 'space' },
  { code: 'is', name: 'Icelandic', nativeName: 'Íslenska', speechCode: 'is-IS', tier: 'beta', scriptType: 'space' },
  { code: 'ga', name: 'Irish', nativeName: 'Gaeilge', speechCode: 'ga-IE', tier: 'beta', scriptType: 'space' },
  { code: 'cy', name: 'Welsh', nativeName: 'Cymraeg', speechCode: 'cy-GB', tier: 'beta', scriptType: 'space' },
  { code: 'ca', name: 'Catalan', nativeName: 'Català', speechCode: 'ca-ES', tier: 'beta', scriptType: 'space' },
  { code: 'eu', name: 'Basque', nativeName: 'Euskara', speechCode: 'eu-ES', tier: 'beta', scriptType: 'space' },
  { code: 'gl', name: 'Galician', nativeName: 'Galego', speechCode: 'gl-ES', tier: 'beta', scriptType: 'space' },
  { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans', speechCode: 'af-ZA', tier: 'beta', scriptType: 'space' },
  { code: 'tl', name: 'Tagalog', nativeName: 'Tagalog', speechCode: 'fil-PH', tier: 'beta', scriptType: 'space' },
  { code: 'la', name: 'Latin', nativeName: 'Latina', speechCode: 'la', tier: 'beta', scriptType: 'space' },
];

export function getLanguageMeta(code: string): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}

export interface CefrMilestone {
  level: 'Beginner' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  label: string;
  minWords: number;
  nextWords: number;
}

export const CEFR_MILESTONES: CefrMilestone[] = [
  { level: 'Beginner', label: 'Beginner', minWords: 0, nextWords: 500 },
  { level: 'A1', label: 'A1 Foundation', minWords: 500, nextWords: 2000 },
  { level: 'A2', label: 'A2 Elementary', minWords: 2000, nextWords: 5000 },
  { level: 'B1', label: 'B1 Intermediate', minWords: 5000, nextWords: 10000 },
  { level: 'B2', label: 'B2 Upper-Int', minWords: 10000, nextWords: 20000 },
  { level: 'C1', label: 'C1 Advanced', minWords: 20000, nextWords: 35000 },
  { level: 'C2', label: 'C2 Mastery', minWords: 35000, nextWords: 50000 },
];

export function getCefrProgress(knownWords: number): {
  current: CefrMilestone;
  next: CefrMilestone | null;
  percent: number;
} {
  let current = CEFR_MILESTONES[0];
  let next: CefrMilestone | null = CEFR_MILESTONES[1];
  for (let i = 0; i < CEFR_MILESTONES.length; i++) {
    if (knownWords >= CEFR_MILESTONES[i].minWords) {
      current = CEFR_MILESTONES[i];
      next = CEFR_MILESTONES[i + 1] || null;
    }
  }
  if (!next) {
    return { current, next: null, percent: 100 };
  }
  const span = next.minWords - current.minWords;
  const progress = Math.max(0, Math.min(100, Math.round(((knownWords - current.minWords) / span) * 100)));
  return { current, next, percent: progress };
}

export function getExternalDictionaryLinks(term: string, langCode: string): Array<{ name: string; url: string }> {
  const q = encodeURIComponent(term);
  const links: Array<{ name: string; url: string }> = [
    { name: 'Wiktionary', url: `https://en.wiktionary.org/wiki/${q}` },
    { name: 'DeepL', url: `https://www.deepl.com/translator#${langCode}/en/${q}` },
    { name: 'Forvo Audio', url: `https://forvo.com/word/${q}/#${langCode}` },
  ];
  if (langCode === 'ja') {
    links.unshift({ name: 'Jisho', url: `https://jisho.org/search/${q}` });
  } else if (langCode.startsWith('zh') || langCode === 'yue') {
    links.unshift({ name: 'MDBG', url: `https://www.mdbg.net/chinese/dictionary?page=worddict&wdrst=0&wdqb=${q}` });
  } else if (langCode === 'ko') {
    links.unshift({ name: 'Naver Dict', url: `https://en.dict.naver.com/#/search?query=${q}` });
  } else if (['es', 'fr', 'de', 'it', 'pt', 'ru', 'ar', 'nl', 'sv', 'pl', 'el', 'tr'].includes(langCode)) {
    links.unshift({ name: 'WordReference', url: `https://www.wordreference.com/${langCode}en/${q}` });
  }
  return links;
}
