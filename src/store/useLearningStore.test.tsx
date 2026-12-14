import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { fetchLearningProfile, fetchLearningState, LearningProvider, postLearningAction } from './useLearningStore';

test('LearningProvider waits for the server without accessing browser storage during server rendering', () => {
  let readCount = 0;
  let writeCount = 0;
  let fetchCount = 0;
  const storage = {
    getItem: () => {
      readCount += 1;
      return null;
    },
    setItem: () => {
      writeCount += 1;
    },
  };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  const previousFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCount += 1;
    return Response.json({});
  }) as typeof fetch;

  try {
    assert.equal(renderToString(createElement(LearningProvider, { children: createElement('div') })), '');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  }

  assert.equal(readCount, 0);
  assert.equal(writeCount, 0);
  assert.equal(fetchCount, 0);
});

test('initial state loading requests the server without cache', async () => {
  const state = {
    profile: { displayName: 'Learner', activeLanguage: 'sv' },
    words: [],
    userLessons: [],
    activityLogs: [],
    challenges: [],
    lessonProgress: {},
    aiSettings: { mode: 'local', localEndpoint: 'http://localhost:11434/v1', localModel: 'custom', localApiKey: 'secret', useCloudTts: false },
  };
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  const loaded = await fetchLearningState(async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return Response.json(state);
  });

  assert.equal(requestUrl, '/api/state');
  assert.equal(requestInit?.cache, 'no-store');
  assert.equal(requestInit?.credentials, 'same-origin');
  assert.deepEqual(loaded, state);
  assert.equal(loaded.aiSettings.localApiKey, 'secret');
});

test('profile refresh reads only the shared profile without cache', async () => {
  const profile = { displayName: 'Learner', activeLanguage: 'sv', readingLevel: 'B2' };
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  const loaded = await fetchLearningProfile(async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return Response.json(profile);
  });

  assert.equal(requestUrl, '/api/state/profile');
  assert.equal(requestInit?.cache, 'no-store');
  assert.equal(requestInit?.credentials, 'same-origin');
  assert.deepEqual(loaded, profile);
});

test('mutations post a typed action and use the server-confirmed state', async () => {
  const serverResponse = {
    state: {
      profile: { displayName: 'Learner', activeLanguage: 'ja' },
      words: [],
      userLessons: [],
      activityLogs: [],
      challenges: [],
      lessonProgress: {},
      aiSettings: { mode: 'cloud', localEndpoint: '', localModel: '', localApiKey: '', useCloudTts: true },
    },
    result: { ok: true },
  };
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  const response = await postLearningAction({ type: 'setActiveLanguage', language: 'ja' }, async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return Response.json(serverResponse);
  });

  assert.equal(requestUrl, '/api/state/actions');
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(String(requestInit?.body)), { type: 'setActiveLanguage', language: 'ja' });
  assert.deepEqual(response, serverResponse);
});

test('API failures are surfaced instead of silently substituting local state', async () => {
  await assert.rejects(
    fetchLearningState(async () => new Response(JSON.stringify({ error: 'SQLite is unavailable.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })),
    /SQLite is unavailable\./,
  );
});