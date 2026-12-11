import 'server-only';
import { GoogleGenAI, Type } from '@google/genai';
import { decodeHtmlEntities } from './imports';
import { withJsonBody } from './http';

const dictionaryCache = new Map<string, unknown>();
const ttsCache = new Map<string, string>();

let dictionaryAi: GoogleGenAI | undefined;
let ttsAi: GoogleGenAI | undefined;

function getDictionaryAi(): GoogleGenAI {
  dictionaryAi ??= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return dictionaryAi;
}

function getTtsAi(): GoogleGenAI {
  ttsAi ??= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return ttsAi;
}

function setCacheLimited<T>(cache: Map<string, T>, key: string, value: T, max = 500): void {
  if (cache.size >= max) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(key, value);
}

export async function handleDictionary(request: Request): Promise<Response> {
  return withJsonBody<{ term?: string; languageName?: string; contextSentence?: string }>(request, async (body) => {
    try {
      const { term, languageName, contextSentence } = body;

      if (!term || !languageName) {
        return Response.json({ error: 'Missing required term or languageName' }, { status: 400 });
      }

      if (!process.env.GEMINI_API_KEY) {
        return Response.json({ error: 'Dictionary service unavailable: missing API key.' }, { status: 503 });
      }

      const trimmedTerm = term.trim().slice(0, 120);
      const trimmedContext = (contextSentence || '').trim().slice(0, 400);
      const cacheKey = `${languageName}::${trimmedTerm.toLowerCase()}::${trimmedContext}`;
      if (dictionaryCache.has(cacheKey)) {
        return Response.json(dictionaryCache.get(cacheKey));
      }

      const prompt = `Provide a concise learner dictionary entry in English for the ${languageName} word or phrase "${trimmedTerm}".
${trimmedContext ? `Context sentence: "${trimmedContext}"` : ''}
Include:
1. reading: pronunciation guide (IPA, hiragana/romaji for Japanese, pinyin for Chinese, transliteration for non-Latin scripts, or standard pronunciation hint).
2. partOfSpeech: grammatical category (e.g., noun, verb, adjective, phrase, particle).
3. baseForm: lemma / dictionary base form if inflected.
4. contextualMeaning: the best 1–5 word English translation for this exact context.
5. suggestions: 3 to 4 distinct dictionary meanings or community hints from typical bilingual lexicons (label sources like "Core Lexicon", "Context Match", "Wiktionary", "Learner Hint").
6. exampleSentence: one natural short example in ${languageName} with English translation.`;

      const response = await getDictionaryAi().models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reading: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              baseForm: { type: Type.STRING },
              contextualMeaning: { type: Type.STRING },
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    source: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    nuance: { type: Type.STRING },
                  },
                },
              },
              exampleSentence: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      setCacheLimited(dictionaryCache, cacheKey, parsed);
      return Response.json(parsed);
    } catch (error) {
      console.error('Dictionary lookup failed:', error);
      const message = error instanceof Error ? error.message : 'Dictionary lookup failed';
      return Response.json({ error: message }, { status: 500 });
    }
  });
}

export async function handleOpenDictionary(request: Request): Promise<Response> {
  return withJsonBody<{ term?: string; languageCode?: string }>(request, async (body) => {
    try {
      const { term, languageCode } = body;

      if (!term) {
        return Response.json({ error: 'Missing required term' }, { status: 400 });
      }

      const cleanTerm = term.trim().slice(0, 120);
      const langBase = (languageCode || 'en').split('-')[0].toLowerCase();
      const cacheKey = `open::${langBase}::${cleanTerm.toLowerCase()}`;
      if (dictionaryCache.has(cacheKey)) {
        return Response.json(dictionaryCache.get(cacheKey));
      }

      const suggestions: Array<{ source: string; definition: string; nuance?: string }> = [];
      let partOfSpeech = '';

      const tryWiki = async (candidate: string) => {
        const response = await fetch(
          `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(candidate)}`,
          { headers: { 'User-Agent': 'LekturaLanguageReader/1.0' } }
        );
        if (!response.ok) return;
        const json = (await response.json()) as Record<
          string,
          Array<{ partOfSpeech?: string; definitions?: Array<{ definition?: string }> }>
        >;
        const entries = json[langBase] || [];
        for (const entry of entries.slice(0, 3)) {
          if (!partOfSpeech && entry.partOfSpeech) {
            partOfSpeech = entry.partOfSpeech;
          }
          for (const definition of (entry.definitions || []).slice(0, 2)) {
            const plain = decodeHtmlEntities((definition.definition || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
            if (plain && plain.length > 1) {
              suggestions.push({
                source: 'Wiktionary',
                definition: plain.slice(0, 180),
                nuance: entry.partOfSpeech || undefined,
              });
            }
          }
        }
      };

      await tryWiki(cleanTerm).catch(() => undefined);
      if (suggestions.length === 0 && cleanTerm !== cleanTerm.toLowerCase()) {
        await tryWiki(cleanTerm.toLowerCase()).catch(() => undefined);
      }

      if (suggestions.length === 0 && langBase !== 'en') {
        try {
          const response = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanTerm)}&langpair=${encodeURIComponent(langBase)}|en`
          );
          if (response.ok) {
            const json = (await response.json()) as {
              responseData?: { translatedText?: string };
              matches?: Array<{ translation?: string; quality?: number }>;
            };
            const mainTranslation = json.responseData?.translatedText?.trim();
            if (mainTranslation && mainTranslation.toLowerCase() !== cleanTerm.toLowerCase()) {
              suggestions.push({
                source: 'Open Lexicon',
                definition: mainTranslation.slice(0, 160),
              });
            }
            for (const match of (json.matches || []).slice(0, 2)) {
              const translation = match.translation?.trim();
              if (translation && !suggestions.some((suggestion) => suggestion.definition.toLowerCase() === translation.toLowerCase())) {
                suggestions.push({
                  source: 'Open Corpus',
                  definition: translation.slice(0, 160),
                });
              }
            }
          }
        } catch {
          // Optional fallback
        }
      }

      const result = {
        partOfSpeech: partOfSpeech || undefined,
        contextualMeaning: suggestions[0]?.definition || '',
        suggestions,
      };
      setCacheLimited(dictionaryCache, cacheKey, result);
      return Response.json(result);
    } catch (error) {
      console.error('Open dictionary lookup failed:', error);
      return Response.json({ error: 'Open dictionary lookup failed' }, { status: 500 });
    }
  });
}

export async function handleTts(request: Request): Promise<Response> {
  return withJsonBody<{ text?: string; languageName?: string; voiceName?: string }>(request, async (body) => {
    try {
      const { text, languageName, voiceName } = body;

      if (!text || !text.trim()) {
        return Response.json({ error: 'Missing text for speech generation' }, { status: 400 });
      }

      if (!process.env.GEMINI_API_KEY) {
        return Response.json({ error: 'Speech service unavailable: missing API key.' }, { status: 503 });
      }

      const cleanText = text.trim().slice(0, 600);
      const voice = voiceName || 'Kore';
      const cacheKey = `${languageName || 'auto'}::${voice}::${cleanText}`;
      if (ttsCache.has(cacheKey)) {
        return Response.json({ audioBase64: ttsCache.get(cacheKey), mimeType: 'audio/wav' });
      }

      const response = await getTtsAi().models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: `Clear, natural native ${languageName || ''} pronunciation for language learners`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return Response.json({ error: 'No audio returned by TTS model' }, { status: 500 });
      }

      setCacheLimited(ttsCache, cacheKey, base64Audio, 200);
      return Response.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      console.error('TTS generation failed:', error);
      const message = error instanceof Error ? error.message : 'Speech synthesis failed';
      return Response.json({ error: message }, { status: 500 });
    }
  });
}

export async function handleTranscription(request: Request): Promise<Response> {
  return withJsonBody<{ audioBase64?: string; mimeType?: string; languageName?: string }>(request, async (body) => {
    try {
      const { audioBase64, mimeType, languageName } = body;

      if (!audioBase64 || !mimeType) {
        return Response.json({ error: 'Missing audio data or mimeType' }, { status: 400 });
      }

      if (!process.env.GEMINI_API_KEY) {
        return Response.json({ error: 'Audio transcription unavailable: missing API key.' }, { status: 503 });
      }

      const response = await getDictionaryAi().models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: `Transcribe this ${languageName || ''} audio accurately with natural punctuation and paragraph breaks for language learners.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        return Response.json({ error: 'Could not transcribe audio content.' }, { status: 422 });
      }

      return Response.json({ text: transcript });
    } catch (error) {
      console.error('Audio transcription error:', error);
      return Response.json({ error: error instanceof Error ? error.message : 'Audio transcription failed' }, { status: 500 });
    }
  });
}