import { AiSettings, DictionaryResponse } from '../types';

function stripTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function normalizeOpenAiBase(endpoint: string): string {
  const clean = stripTrailingSlash(endpoint);
  if (!clean) return 'http://localhost:11434/v1';
  return clean.endsWith('/v1') ? clean : clean;
}

export async function testLocalAiConnection(
  endpoint: string,
  apiKey?: string
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  try {
    const base = normalizeOpenAiBase(endpoint);
    const headers: Record<string, string> = {};
    if (apiKey?.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${base}/models`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      return { ok: false, models: [], error: `Server responded with HTTP ${resp.status}` };
    }
    const data = (await resp.json()) as { data?: Array<{ id?: string }>; models?: Array<{ name?: string }> };
    const models =
      data.data?.map((m) => m.id || '').filter(Boolean) ||
      data.models?.map((m) => m.name || '').filter(Boolean) ||
      [];
    return { ok: true, models };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error:
        err instanceof Error
          ? `${err.message}. Ensure your local server (Ollama / LM Studio) is running and allows browser CORS.`
          : 'Could not reach local AI server.',
    };
  }
}

async function lookupWithLocalOpenAi({
  term,
  languageName,
  contextSentence,
  aiSettings,
}: {
  term: string;
  languageName: string;
  contextSentence: string;
  aiSettings: AiSettings;
}): Promise<DictionaryResponse> {
  const base = normalizeOpenAiBase(aiSettings.localEndpoint);
  const model = aiSettings.localModel.trim() || 'llama3.2';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (aiSettings.localApiKey.trim()) {
    headers.Authorization = `Bearer ${aiSettings.localApiKey.trim()}`;
  }

  const prompt = `Return ONLY valid JSON for the ${languageName} word or phrase "${term}"${
    contextSentence ? ` in context "${contextSentence}"` : ''
  }.
Schema:
{
  "reading": "pronunciation or transliteration",
  "partOfSpeech": "noun/verb/etc",
  "baseForm": "lemma",
  "contextualMeaning": "concise English gloss",
  "suggestions": [
    { "source": "Local Model", "definition": "meaning 1", "nuance": "short note" },
    { "source": "Context Match", "definition": "meaning 2", "nuance": "short note" }
  ],
  "exampleSentence": "short example with English translation"
}`;

  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: 'You are a concise bilingual dictionary. Output strict JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!resp.ok) {
    throw new Error(`Local AI returned HTTP ${resp.status}`);
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content?.trim() || '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      contextualMeaning: content.slice(0, 120),
      suggestions: [{ source: `Local (${model})`, definition: content.slice(0, 160) }],
    };
  }
  const parsed = JSON.parse(jsonMatch[0]) as DictionaryResponse;
  return {
    reading: parsed.reading,
    partOfSpeech: parsed.partOfSpeech,
    baseForm: parsed.baseForm,
    contextualMeaning: parsed.contextualMeaning,
    suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
    exampleSentence: parsed.exampleSentence,
  };
}

export async function lookupDictionaryTerm({
  term,
  languageCode,
  languageName,
  contextSentence,
  aiSettings,
}: {
  term: string;
  languageCode: string;
  languageName: string;
  contextSentence: string;
  aiSettings: AiSettings;
}): Promise<DictionaryResponse> {
  if (aiSettings.mode === 'off') {
    const res = await fetch('/api/dictionary/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ term, languageCode, languageName }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Open dictionary lookup failed');
    return json as DictionaryResponse;
  }

  if (aiSettings.mode === 'local') {
    return await lookupWithLocalOpenAi({
      term,
      languageName,
      contextSentence,
      aiSettings,
    });
  }

  const res = await fetch('/api/dictionary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      term,
      languageName,
      contextSentence,
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Dictionary lookup failed');
  return json as DictionaryResponse;
}
