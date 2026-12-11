import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const dictionaryCache = new Map<string, unknown>();
const ttsCache = new Map<string, string>();

function setCacheLimited<T>(cache: Map<string, T>, key: string, value: T, max = 500) {
  if (cache.size >= max) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(key, value);
}

function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('172.16.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractReadableTextFromHtml(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Imported Web Article';
  const title = decodeHtmlEntities(rawTitle);

  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

  const articleMatch = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i) || cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (articleMatch && articleMatch[1].length > 300) {
    cleaned = articleMatch[1];
  }

  const paragraphMatches = [...cleaned.matchAll(/<(p|h1|h2|h3|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi)];
  const blocks: string[] = [];
  for (const m of paragraphMatches) {
    const inner = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    if (inner.length > 20) {
      blocks.push(inner);
    }
  }

  const text =
    blocks.length >= 2
      ? blocks.join('\n\n')
      : decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

  return { title, text: text.slice(0, 45000) };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.slice(1).split('/')[0] || null;
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/shorts/')) {
        return u.pathname.split('/')[2] || null;
      }
      return u.searchParams.get('v');
    }
    return null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/dictionary', async (req, res) => {
    try {
      const { term, languageName, contextSentence } = req.body as {
        term?: string;
        languageName?: string;
        contextSentence?: string;
      };

      if (!term || !languageName) {
        res.status(400).json({ error: 'Missing required term or languageName' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Dictionary service unavailable: missing API key.' });
        return;
      }

      const trimmedTerm = term.trim().slice(0, 120);
      const trimmedContext = (contextSentence || '').trim().slice(0, 400);
      const cacheKey = `${languageName}::${trimmedTerm.toLowerCase()}::${trimmedContext}`;
      if (dictionaryCache.has(cacheKey)) {
        res.json(dictionaryCache.get(cacheKey));
        return;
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

      const response = await ai.models.generateContent({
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
      res.json(parsed);
    } catch (error) {
      console.error('Dictionary lookup failed:', error);
      const message = error instanceof Error ? error.message : 'Dictionary lookup failed';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/dictionary/open', async (req, res) => {
    try {
      const { term, languageCode } = req.body as {
        term?: string;
        languageCode?: string;
      };

      if (!term) {
        res.status(400).json({ error: 'Missing required term' });
        return;
      }

      const cleanTerm = term.trim().slice(0, 120);
      const langBase = (languageCode || 'en').split('-')[0].toLowerCase();
      const cacheKey = `open::${langBase}::${cleanTerm.toLowerCase()}`;
      if (dictionaryCache.has(cacheKey)) {
        res.json(dictionaryCache.get(cacheKey));
        return;
      }

      const suggestions: Array<{ source: string; definition: string; nuance?: string }> = [];
      let partOfSpeech = '';

      // 1. Wiktionary REST API (non-AI open lexicon)
      const tryWiki = async (candidate: string) => {
        const wResp = await fetch(
          `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(candidate)}`,
          { headers: { 'User-Agent': 'LekturaLanguageReader/1.0' } }
        );
        if (!wResp.ok) return;
        const wJson = (await wResp.json()) as Record<
          string,
          Array<{ partOfSpeech?: string; definitions?: Array<{ definition?: string }> }>
        >;
        const entries = wJson[langBase] || [];
        for (const entry of entries.slice(0, 3)) {
          if (!partOfSpeech && entry.partOfSpeech) {
            partOfSpeech = entry.partOfSpeech;
          }
          for (const defItem of (entry.definitions || []).slice(0, 2)) {
            const plain = decodeHtmlEntities((defItem.definition || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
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

      // 2. MyMemory open bilingual lexicon fallback when Wiktionary has no entry for inflected forms
      if (suggestions.length === 0 && langBase !== 'en') {
        try {
          const mmResp = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanTerm)}&langpair=${encodeURIComponent(langBase)}|en`
          );
          if (mmResp.ok) {
            const mmJson = (await mmResp.json()) as {
              responseData?: { translatedText?: string };
              matches?: Array<{ translation?: string; quality?: number }>;
            };
            const mainTrans = mmJson.responseData?.translatedText?.trim();
            if (mainTrans && mainTrans.toLowerCase() !== cleanTerm.toLowerCase()) {
              suggestions.push({
                source: 'Open Lexicon',
                definition: mainTrans.slice(0, 160),
              });
            }
            for (const m of (mmJson.matches || []).slice(0, 2)) {
              const t = m.translation?.trim();
              if (t && !suggestions.some((s) => s.definition.toLowerCase() === t.toLowerCase())) {
                suggestions.push({
                  source: 'Open Corpus',
                  definition: t.slice(0, 160),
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
      res.json(result);
    } catch (error) {
      console.error('Open dictionary lookup failed:', error);
      res.status(500).json({ error: 'Open dictionary lookup failed' });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const { text, languageName, voiceName } = req.body as {
        text?: string;
        languageName?: string;
        voiceName?: string;
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Missing text for speech generation' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Speech service unavailable: missing API key.' });
        return;
      }

      const cleanText = text.trim().slice(0, 600);
      const voice = voiceName || 'Kore';
      const cacheKey = `${languageName || 'auto'}::${voice}::${cleanText}`;
      if (ttsCache.has(cacheKey)) {
        res.json({ audioBase64: ttsCache.get(cacheKey), mimeType: 'audio/wav' });
        return;
      }

      const response = await ttsAi.models.generateContent({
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
        res.status(500).json({ error: 'No audio returned by TTS model' });
        return;
      }

      setCacheLimited(ttsCache, cacheKey, base64Audio, 200);
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      console.error('TTS generation failed:', error);
      const message = error instanceof Error ? error.message : 'Speech synthesis failed';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/import/url', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        res.status(400).json({ error: 'Please provide a valid article URL.' });
        return;
      }

      const safeUrl = isSafeExternalUrl(url.trim());
      if (!safeUrl) {
        res.status(400).json({ error: 'Unsupported or restricted URL.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(safeUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LekturaReader/1.0)',
          Accept: 'text/html,application/xhtml+xml,text/plain',
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        res.status(422).json({ error: `Could not fetch article (HTTP ${response.status}).` });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      const rawBody = await response.text();

      if (contentType.includes('text/plain')) {
        res.json({
          title: safeUrl.hostname + safeUrl.pathname.slice(0, 40),
          text: rawBody.slice(0, 45000),
        });
        return;
      }

      const { title, text } = extractReadableTextFromHtml(rawBody);
      if (!text || text.length < 40) {
        res.status(422).json({ error: 'No readable article body was found at that URL.' });
        return;
      }

      res.json({ title, text });
    } catch (error) {
      console.error('URL import error:', error);
      const message = error instanceof Error ? error.message : 'Failed to import URL';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/import/youtube', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        res.status(400).json({ error: 'Please provide a YouTube video URL.' });
        return;
      }

      const videoId = extractYouTubeId(url.trim());
      if (!videoId) {
        res.status(400).json({ error: 'Could not find a valid YouTube video ID in that URL.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const pageResp = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      });
      clearTimeout(timer);

      const html = await pageResp.text();
      const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
      const title = titleMatch
        ? decodeHtmlEntities(titleMatch[1].replace(/\s*-\s*YouTube\s*$/i, '').trim())
        : `YouTube Video (${videoId})`;

      let transcriptText = '';
      const captionMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
      if (captionMatch) {
        try {
          const tracks = JSON.parse(captionMatch[1]) as Array<{ baseUrl: string; languageCode?: string }>;
          if (tracks.length > 0 && tracks[0].baseUrl) {
            const capResp = await fetch(tracks[0].baseUrl);
            const capXml = await capResp.text();
            const textSegments = [...capXml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) =>
              decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
            );
            transcriptText = textSegments.filter(Boolean).join(' ');
          }
        } catch {
          // Caption extraction optional; surface informative error below if empty
        }
      }

      if (!transcriptText) {
        res.status(422).json({
          videoId,
          title,
          error: 'No public captions track found for this video. Paste the transcript text below to pair it with the embedded video.',
        });
        return;
      }

      res.json({ videoId, title, text: transcriptText.slice(0, 45000) });
    } catch (error) {
      console.error('YouTube import error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'YouTube import failed' });
    }
  });

  app.post('/api/import/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType, languageName } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        languageName?: string;
      };

      if (!audioBase64 || !mimeType) {
        res.status(400).json({ error: 'Missing audio data or mimeType' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Audio transcription unavailable: missing API key.' });
        return;
      }

      const response = await ai.models.generateContent({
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
        res.status(422).json({ error: 'Could not transcribe audio content.' });
        return;
      }

      res.json({ text: transcript });
    } catch (error) {
      console.error('Audio transcription error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Audio transcription failed' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lektura server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
