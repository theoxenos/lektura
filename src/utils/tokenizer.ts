import { WordEntry, WordStatus } from '../types';
import { getLanguageMeta } from '../data/languages';

export interface WordToken {
  id: string;
  surface: string;
  normalized: string;
  isWord: boolean;
  sentenceIndex: number;
  tokenIndex: number;
}

export interface SentenceBlock {
  index: number;
  text: string;
  tokens: WordToken[];
  paragraphIndex: number;
}

export interface LessonPage {
  pageIndex: number;
  sentences: SentenceBlock[];
  wordCount: number;
}

/**
 * Deterministic ID for a word or phrase in a given language.
 */
export function makeWordId(language: string, normalizedTerm: string): string {
  const cleanLang = language.replace(/[^a-zA-Z0-9]/g, '_');
  let hash = 2166136261;
  for (let i = 0; i < normalizedTerm.length; i++) {
    hash ^= normalizedTerm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16);
  const asciiSlug = normalizedTerm
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${cleanLang}_${asciiSlug || 'term'}_${hex}`;
}

export function normalizeTerm(surface: string, language: string): string {
  const trimmed = surface
    .trim()
    .replace(/^[\s"'«»„“”‘’()[\]{}.,;:!?¡¿—–\-…、。「」『』（）【】《》・]+/, '')
    .replace(/[\s"'«»„“”‘’()[\]{}.,;:!?¡¿—–\-…、。「」『』（）【】《》・]+$/, '');

  if (!trimmed) return '';
  const meta = getLanguageMeta(language);
  if (meta.scriptType === 'cjk' || meta.scriptType === 'thai') {
    return trimmed;
  }
  return trimmed.toLocaleLowerCase(meta.speechCode || 'en');
}

function isWordSegment(segment: string): boolean {
  return /[\p{L}\p{N}]/u.test(segment);
}

/**
 * Language-aware segmentation using Intl.Segmenter for CJK/Thai/Space scripts
 * plus handling contractions & apostrophes cleanly.
 */
export function segmentTextWords(text: string, language: string): Array<{ surface: string; isWord: boolean }> {
  const meta = getLanguageMeta(language);
  const segments: Array<{ surface: string; isWord: boolean }> = [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const segmenter = new Intl.Segmenter(meta.speechCode || language, { granularity: 'word' });
      const raw = Array.from(segmenter.segment(text));

      for (let i = 0; i < raw.length; i++) {
        const curr = raw[i];
        const segText = curr.segment;
        const next = raw[i + 1];
        const next2 = raw[i + 2];

        // Keep internal apostrophes/contractions together in Latin scripts (e.g. l'école, don't, aujourd'hui)
        if (
          meta.scriptType === 'space' &&
          curr.isWordLike &&
          next &&
          (next.segment === "'" || next.segment === '’') &&
          next2 &&
          next2.isWordLike
        ) {
          // For French/Italian elisions like l'école or c'est, keep as single recognizable form or elided chunk
          const combined = segText + next.segment + next2.segment;
          segments.push({ surface: combined, isWord: true });
          i += 2;
          continue;
        }

        segments.push({
          surface: segText,
          isWord: Boolean(curr.isWordLike) && isWordSegment(segText),
        });
      }
      return segments;
    } catch {
      // Fallback below if browser Intl.Segmenter rejects locale
    }
  }

  // Fallback regex segmentation
  const regex =
    meta.scriptType === 'cjk'
      ? /([\u4e00-\u9fff]|[\u3040-\u309f]+|[\u30a0-\u30ff]+|[\p{L}\p{N}]+|[^\p{L}\p{N}]+)/gu
      : /([\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+)/gu;

  const matches = text.match(regex) || [text];
  for (const part of matches) {
    segments.push({ surface: part, isWord: isWordSegment(part) });
  }
  return segments;
}

export function splitTextIntoSentences(text: string, language: string): Array<{ text: string; paragraphIndex: number }> {
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const result: Array<{ text: string; paragraphIndex: number }> = [];
  const meta = getLanguageMeta(language);

  paragraphs.forEach((paragraph, pIdx) => {
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      try {
        const seg = new Intl.Segmenter(meta.speechCode || language, { granularity: 'sentence' });
        const parts = Array.from(seg.segment(paragraph)).map((s) => s.segment.trim()).filter(Boolean);
        for (const s of parts) {
          result.push({ text: s, paragraphIndex: pIdx });
        }
        return;
      } catch {
        // Fallback below
      }
    }
    const parts = paragraph.split(/(?<=[.!?。！？؟])\s*/).map((s) => s.trim()).filter(Boolean);
    for (const s of parts) {
      result.push({ text: s, paragraphIndex: pIdx });
    }
  });

  return result;
}

export function buildLessonPages(
  text: string,
  language: string,
  wordsPerPage = 135
): { pages: LessonPage[]; allSentences: SentenceBlock[]; totalWordCount: number } {
  const rawSentences = splitTextIntoSentences(text, language);
  const allSentences: SentenceBlock[] = [];
  let tokenCounter = 0;
  let totalWordCount = 0;

  rawSentences.forEach((s, sIdx) => {
    const segs = segmentTextWords(s.text, language);
    const tokens: WordToken[] = segs.map((seg) => {
      const normalized = seg.isWord ? normalizeTerm(seg.surface, language) : '';
      if (seg.isWord && normalized) totalWordCount += 1;
      const tok: WordToken = {
        id: `tok_${sIdx}_${tokenCounter++}`,
        surface: seg.surface,
        normalized,
        isWord: seg.isWord && Boolean(normalized),
        sentenceIndex: sIdx,
        tokenIndex: tokenCounter,
      };
      return tok;
    });

    allSentences.push({
      index: sIdx,
      text: s.text,
      tokens,
      paragraphIndex: s.paragraphIndex,
    });
  });

  const pages: LessonPage[] = [];
  let currentSentences: SentenceBlock[] = [];
  let currentWordCount = 0;

  for (const sentence of allSentences) {
    const sWords = sentence.tokens.filter((t) => t.isWord).length;
    if (currentSentences.length > 0 && currentWordCount + sWords > wordsPerPage) {
      pages.push({
        pageIndex: pages.length,
        sentences: currentSentences,
        wordCount: currentWordCount,
      });
      currentSentences = [];
      currentWordCount = 0;
    }
    currentSentences.push(sentence);
    currentWordCount += sWords;
  }

  if (currentSentences.length > 0) {
    pages.push({
      pageIndex: pages.length,
      sentences: currentSentences,
      wordCount: currentWordCount,
    });
  }

  if (pages.length === 0) {
    pages.push({ pageIndex: 0, sentences: [], wordCount: 0 });
  }

  return { pages, allSentences, totalWordCount };
}

export interface LessonVocabStats {
  totalWords: number;
  uniqueWords: number;
  newWordsCount: number;
  linxCount: number;
  knownCount: number;
  ignoredCount: number;
  newPercentage: number;
}

export function computeLessonVocabStats(
  text: string,
  language: string,
  wordMap: Map<string, WordEntry>
): LessonVocabStats {
  const segs = segmentTextWords(text, language);
  let totalWords = 0;
  const uniqueSet = new Set<string>();

  for (const seg of segs) {
    if (!seg.isWord) continue;
    const norm = normalizeTerm(seg.surface, language);
    if (!norm) continue;
    totalWords += 1;
    uniqueSet.add(norm);
  }

  let newWordsCount = 0;
  let linxCount = 0;
  let knownCount = 0;
  let ignoredCount = 0;

  for (const norm of uniqueSet) {
    const entry = wordMap.get(norm);
    if (!entry) {
      newWordsCount += 1;
    } else if (entry.status === 'ignored') {
      ignoredCount += 1;
    } else if (entry.status === 'known' || entry.status === '4') {
      knownCount += 1;
    } else {
      linxCount += 1;
    }
  }

  const activeUnique = Math.max(1, uniqueSet.size - ignoredCount);
  const newPercentage = Math.round((newWordsCount / activeUnique) * 100);

  return {
    totalWords,
    uniqueWords: uniqueSet.size,
    newWordsCount,
    linxCount,
    knownCount,
    ignoredCount,
    newPercentage,
  };
}

export function getWordStatusForToken(
  normalized: string,
  wordMap: Map<string, WordEntry>
): WordStatus {
  const entry = wordMap.get(normalized);
  return entry ? entry.status : 'new';
}
