import React, { useState } from 'react';
import { Check, Cloud, Cpu, Power, RefreshCw } from 'lucide-react';
import { AiMode } from '../types';
import { testLocalAiConnection } from '../utils/dictionaryClient';
import { useLearningStore } from '../store/useLearningStore';

export const SettingsView: React.FC = () => {
  const { profile, freeLimits, updatePreferences, aiSettings, updateAiSettings } = useLearningStore();

  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; message: string; models: string[] } | null>(null);

  const transcriptionAllowance =
    profile.planTier === 'premium_plus' ? 3600 : profile.planTier === 'premium' ? 600 : 15;

  const handleTestLocal = async () => {
    setTestingConn(true);
    setConnResult(null);
    const res = await testLocalAiConnection(aiSettings.localEndpoint, aiSettings.localApiKey);
    setTestingConn(false);
    if (res.ok) {
      if (res.models.length > 0 && !res.models.includes(aiSettings.localModel)) {
        updateAiSettings({ localModel: res.models[0] });
      }
      setConnResult({
        ok: true,
        message:
          res.models.length > 0
            ? `Connected. Detected ${res.models.length} local model(s).`
            : 'Connected to local endpoint.',
        models: res.models,
      });
    } else {
      setConnResult({
        ok: false,
        message: res.error || 'Could not reach local AI server.',
        models: [],
      });
    }
  };

  const aiModeCards: Array<{
    id: AiMode;
    title: string;
    subtitle: string;
    details: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'off',
      title: 'Off (No AI)',
      subtitle: 'Open Dictionaries & Browser Voice',
      details: 'Uses Wiktionary / Open Lexicon lookups, external dictionary links, and local OS speech synthesis with zero AI calls.',
      icon: Power,
    },
    {
      id: 'local',
      title: 'Local AI',
      subtitle: 'Ollama, LM Studio, or llama.cpp',
      details: 'Sends contextual dictionary lookups directly to your own local OpenAI-compatible server and uses local browser speech.',
      icon: Cpu,
    },
    {
      id: 'cloud',
      title: 'Cloud AI',
      subtitle: 'Built-in Server Engine',
      details: 'Uses server-side contextual definitions, studio native TTS audio, and uploaded audio transcription.',
      icon: Cloud,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reader Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure daily reading goals, optional AI or local model providers, and import quotas
        </p>
      </div>

      {/* Optional AI & Local Engine Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Dictionary &amp; Audio Engine (Optional AI)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Choose whether word lookups and speech use no AI, a local model on your machine, or cloud AI.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {aiModeCards.map((item) => {
            const Icon = item.icon;
            const active = aiSettings.mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  updateAiSettings({
                    mode: item.id,
                    useCloudTts: item.id === 'cloud' ? aiSettings.useCloudTts : false,
                  });
                  setConnResult(null);
                }}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                  active
                    ? 'border-blue-700 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Icon className={`w-4 h-4 ${active ? 'text-blue-700' : 'text-slate-500'}`} />
                    {active && <Check className="w-4 h-4 text-blue-700" />}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <div className="text-xs font-medium text-slate-600">{item.subtitle}</div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{item.details}</p>
              </button>
            );
          })}
        </div>

        {/* Local AI Configuration Panel */}
        {aiSettings.mode === 'local' && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-slate-700">
                Local OpenAI-Compatible Endpoint Presets
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateAiSettings({
                      localEndpoint: 'http://localhost:11434/v1',
                      localModel: 'llama3.2',
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md cursor-pointer"
                >
                  Ollama (11434)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateAiSettings({
                      localEndpoint: 'http://localhost:1234/v1',
                      localModel: 'local-model',
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md cursor-pointer"
                >
                  LM Studio (1234)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateAiSettings({
                      localEndpoint: 'http://localhost:8080/v1',
                      localModel: 'gguf-model',
                    })
                  }
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md cursor-pointer"
                >
                  llama.cpp (8080)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Local API Base URL
                </label>
                <input
                  type="url"
                  value={aiSettings.localEndpoint}
                  onChange={(e) => updateAiSettings({ localEndpoint: e.target.value })}
                  placeholder="http://localhost:11434/v1"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Model Name
                </label>
                <input
                  type="text"
                  value={aiSettings.localModel}
                  onChange={(e) => updateAiSettings({ localModel: e.target.value })}
                  placeholder="llama3.2"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Optional Local Token (if configured on your server)
                </label>
                <input
                  type="password"
                  value={aiSettings.localApiKey}
                  onChange={(e) => updateAiSettings({ localApiKey: e.target.value })}
                  placeholder="Leave empty for Ollama / LM Studio"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="button"
                disabled={testingConn}
                onClick={() => void handleTestLocal()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingConn ? 'animate-spin' : ''}`} />
                {testingConn ? 'Testing...' : 'Test Local Server'}
              </button>
            </div>

            {connResult && (
              <div
                className={`text-xs rounded-lg px-3.5 py-2.5 border ${
                  connResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <div>{connResult.message}</div>
                {connResult.models.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {connResult.models.slice(0, 8).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateAiSettings({ localModel: m })}
                        className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular cursor-pointer ${
                          aiSettings.localModel === m
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-emerald-200'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              Tip: If connecting from this browser to Ollama on your machine, start Ollama with{' '}
              <code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">OLLAMA_ORIGINS=*</code>{' '}
              (or enable CORS in LM Studio Local Server settings).
            </p>
          </div>
        )}

        {aiSettings.mode === 'cloud' && (
          <label className="flex items-start gap-3 pt-3 border-t border-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={aiSettings.useCloudTts}
              onChange={(e) => updateAiSettings({ useCloudTts: e.target.checked })}
              className="mt-1 rounded border-slate-300 text-blue-700"
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Use Cloud Studio Audio (TTS)
              </div>
              <div className="text-xs text-slate-500">
                Uncheck to always use your browser&apos;s built-in local speech voices even when Cloud AI is active.
              </div>
            </div>
          </label>
        )}
      </section>

      {/* Study Preferences */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900">Learning Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Daily Words Read Goal
            </label>
            <div className="flex gap-2">
              {[100, 250, 500, 1000].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => void updatePreferences({ dailyWordGoal: goal })}
                  className={`px-3.5 py-2 text-xs font-mono-tabular font-medium rounded-lg border cursor-pointer ${
                    profile.dailyWordGoal === goal
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {goal}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Display Name
            </label>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) => void updatePreferences({ displayName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="reading-level" className="block text-xs font-medium text-slate-600 mb-2">
              Default Reading Level
            </label>
            <select
              id="reading-level"
              value={profile.readingLevel}
              onChange={(e) => void updatePreferences({ readingLevel: e.target.value as typeof profile.readingLevel })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">All Levels</option>
              <option value="A1">A1 Beginner</option>
              <option value="A2">A2 Elementary</option>
              <option value="B1">B1 Intermediate</option>
              <option value="B2">B2 Upper-Intermediate</option>
              <option value="C1">C1 Advanced</option>
              <option value="C2">C2 Proficient</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">Shared across browsers and used as the library’s default filter.</p>
          </div>
        </div>

        <label className="flex items-start gap-3 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={profile.autoMarkKnownOnPageTurn}
            onChange={(e) => void updatePreferences({ autoMarkKnownOnPageTurn: e.target.checked })}
            className="mt-1 rounded border-slate-300 text-blue-700"
          />
          <div>
            <div className="text-sm font-medium text-slate-900">
              Auto-mark remaining blue words Known on page turn
            </div>
            <div className="text-xs text-slate-500">
              Standard Linx behavior: words you do not tap to save as Linx are counted as Known when advancing to the next page.
            </div>
          </div>
        </label>
      </section>

      {/* Membership & Quota Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Membership &amp; Import Quotas</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare Free Trial limits against Premium tiers (switch active preview tier below)
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-slate-600">
            Audio Transcription: {profile.transcribedMinutesUsed} / {transcriptionAllowance} min used
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                id: 'free' as const,
                title: 'Free Trial',
                audience: 'For sampling the reader',
                specs: ['20 saved Linx max', '5 imported lessons max', '15 min audio transcription'],
              },
              {
                id: 'premium' as const,
                title: 'Premium',
                audience: 'For daily solo learners',
                specs: ['Unlimited Linx', 'Unlimited imported lessons', '600 min/month transcription'],
              },
              {
                id: 'premium_plus' as const,
                title: 'Premium Plus',
                audience: 'For heavy immersion',
                specs: ['Unlimited Linx & imports', '3,600 min/month transcription'],
              },
            ]
          ).map((tier) => {
            const active = profile.planTier === tier.id;
            return (
              <div
                key={tier.id}
                className={`p-5 rounded-xl border flex flex-col justify-between gap-4 ${
                  active ? 'border-blue-700 bg-blue-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="text-xs text-slate-500">{tier.audience}</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">{tier.title}</div>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                    {tier.specs.map((s) => (
                      <li key={s} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => void updatePreferences({ planTier: tier.id })}
                  className={`w-full py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {active ? 'Active Plan' : `Switch to ${tier.title}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 font-mono-tabular">
          Current usage: {freeLimits.linxUsed} Linx saved · {freeLimits.importsUsed} imported lessons
        </div>
      </section>
    </div>
  );
};
