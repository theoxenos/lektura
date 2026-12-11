import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { readStoredValue, writeStoredValue } from './storage';
import { LearningProvider } from './useLearningStore';

test('LearningProvider does not access localStorage during server rendering', () => {
  let readCount = 0;
  let writeCount = 0;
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

  try {
    renderToString(createElement(LearningProvider, { children: createElement('div') }));
  } finally {
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  }

  assert.equal(readCount, 0);
  assert.equal(writeCount, 0);
});

test('stored values are not written before hydration is ready', () => {
  const writes: Array<[string, string]> = [];
  const storage = {
    getItem: () => null,
    setItem: (key: string, value: string) => writes.push([key, value]),
  };
  let storageAccessCount = 0;
  const getStorage = () => {
    storageAccessCount += 1;
    return storage;
  };

  writeStoredValue(getStorage, 'lektura_state_v1', { profile: 'saved' }, false);

  assert.equal(storageAccessCount, 0);
  assert.deepEqual(writes, []);

  writeStoredValue(getStorage, 'lektura_state_v1', { profile: 'saved' }, true);

  assert.equal(storageAccessCount, 1);
  assert.deepEqual(writes, [['lektura_state_v1', '{"profile":"saved"}']]);
});

test('existing learning data and AI settings are read from their separate keys', () => {
  const snapshot = { profile: { activeLanguage: 'ja' }, words: [{ id: 'word-1' }] };
  const aiSettings = { mode: 'local', localModel: 'custom-model' };
  const storedValues = new Map([
    ['lektura_state_v1', JSON.stringify(snapshot)],
    ['lektura_ai_settings_v1', JSON.stringify(aiSettings)],
  ]);
  const getStorage = () => ({
    getItem: (key: string) => storedValues.get(key) ?? null,
    setItem: (key: string, value: string) => storedValues.set(key, value),
  });

  assert.deepEqual(readStoredValue(getStorage, 'lektura_state_v1', {}), snapshot);
  assert.deepEqual(readStoredValue(getStorage, 'lektura_ai_settings_v1', {}), aiSettings);
  writeStoredValue(getStorage, 'lektura_state_v1', snapshot, false);
  writeStoredValue(getStorage, 'lektura_ai_settings_v1', aiSettings, false);
  assert.equal(storedValues.get('lektura_state_v1'), JSON.stringify(snapshot));
  assert.equal(storedValues.get('lektura_ai_settings_v1'), JSON.stringify(aiSettings));
});