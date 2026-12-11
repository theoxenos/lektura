import React, { useMemo, useState } from 'react';
import { Award, Check, Flame, Trophy } from 'lucide-react';
import { BADGE_DEFINITIONS } from '../data/libraryLessons';
import { CEFR_MILESTONES, getCefrProgress, getLanguageMeta } from '../data/languages';
import { useLearningStore } from '../store/useLearningStore';

export const StatsView: React.FC = () => {
  const {
    profile,
    activeStats,
    activityLogs,
    challenges,
    toggleChallenge,
  } = useLearningStore();

  const langMeta = getLanguageMeta(profile.activeLanguage);
  const cefr = getCefrProgress(activeStats.knownWordsCount);
  const [chartMetric, setChartMetric] = useState<'wordsRead' | 'listeningMinutes' | 'linxCreated' | 'reviewsDone'>('wordsRead');

  // Build 7-day bar chart data
  const last7Days = useMemo(() => {
    const days: Array<{ dateKey: string; label: string; wordsRead: number; listeningMinutes: number; linxCreated: number; reviewsDone: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const matching = activityLogs.filter((l) => l.dateKey === key && l.language === profile.activeLanguage);
      days.push({
        dateKey: key,
        label,
        wordsRead: matching.reduce((s, l) => s + l.wordsRead, 0),
        listeningMinutes: matching.reduce((s, l) => s + l.listeningMinutes, 0),
        linxCreated: matching.reduce((s, l) => s + (l.linxCreated ?? 0), 0),
        reviewsDone: matching.reduce((s, l) => s + l.reviewsDone, 0),
      });
    }
    return days;
  }, [activityLogs, profile.activeLanguage]);

  const maxBar = Math.max(1, ...last7Days.map((d) => d[chartMetric]));

  // Build 35-day activity heatmap
  const calendarDays = useMemo(() => {
    const cells: Array<{ key: string; words: number }> = [];
    for (let i = 34; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const matching = activityLogs.filter((l) => l.dateKey === key);
      const words = matching.reduce((s, l) => s + l.wordsRead, 0);
      cells.push({ key, words });
    }
    return cells;
  }, [activityLogs]);

  const getMetricValue = (metric: (typeof BADGE_DEFINITIONS)[number]['metric']): number => {
    if (metric === 'knownWords') return activeStats.knownWordsCount;
    if (metric === 'linx') return activeStats.linxCount + activeStats.learnedCount;
    if (metric === 'streak') return profile.longestStreak;
    if (metric === 'wordsRead') return activeStats.wordsReadTotal;
    return activeStats.reviewsTotal;
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {langMeta.name} Progress &amp; Analytics
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Known words milestones, weekly activity trends, badges, and reading challenges
        </p>
      </div>

      {/* Headline KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Known Words ({langMeta.name})</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
            {activeStats.knownWordsCount.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">Level: {cefr.current.label}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Words Read</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
            {activeStats.wordsReadTotal.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">Across all lessons</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Listening Time</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
            {activeStats.listeningMinutesTotal.toLocaleString()} min
          </div>
          <div className="text-xs text-slate-500 mt-1">Audio &amp; sentence playback</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Longest Streak</div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1 flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-600" />
            {profile.longestStreak} days
          </div>
          <div className="text-xs text-slate-500 mt-1">Current: {profile.streakDays} days</div>
        </div>
      </div>

      {/* Weekly Activity Chart + 35-Day Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              7-Day Activity Chart
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'wordsRead', label: 'Words Read' },
                  { id: 'listeningMinutes', label: 'Listening' },
                  { id: 'linxCreated', label: 'Linx' },
                  { id: 'reviewsDone', label: 'Reviews' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    chartMetric === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-52 flex items-end justify-between gap-3 pt-6 border-b border-slate-200 pb-2">
            {last7Days.map((day) => {
              const val = day[chartMetric];
              const pct = Math.max(4, Math.round((val / maxBar) * 100));
              return (
                <div key={day.dateKey} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-mono-tabular text-slate-600">
                    {val}
                  </span>
                  <div className="w-full max-w-[44px] bg-slate-100 rounded-t-md h-36 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-blue-700 rounded-t-md transition-all duration-300"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-500">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">5-Week Habit Calendar</h2>
            <p className="text-xs text-slate-500 mt-0.5">Daily reading consistency</p>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell) => {
              let color = 'bg-slate-100';
              if (cell.words > 0 && cell.words < 100) color = 'bg-sky-200';
              else if (cell.words >= 100 && cell.words < 250) color = 'bg-blue-400';
              else if (cell.words >= 250) color = 'bg-blue-700';
              return (
                <div
                  key={cell.key}
                  title={`${cell.key}: ${cell.words} words`}
                  className={`aspect-square rounded-md ${color}`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2 text-[11px] text-slate-500 pt-2">
            <span>Less</span>
            <span className="w-3 h-3 rounded bg-slate-100 inline-block" />
            <span className="w-3 h-3 rounded bg-sky-200 inline-block" />
            <span className="w-3 h-3 rounded bg-blue-400 inline-block" />
            <span className="w-3 h-3 rounded bg-blue-700 inline-block" />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* CEFR Level Ladder */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">CEFR Known-Words Ladder</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {CEFR_MILESTONES.map((m) => {
            const unlocked = activeStats.knownWordsCount >= m.minWords;
            return (
              <div
                key={m.level}
                className={`p-3 rounded-lg border ${
                  unlocked
                    ? 'bg-blue-50 border-blue-200 text-blue-950'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <div className="text-xs font-semibold">{m.level}</div>
                <div className="text-xs font-mono-tabular mt-1">
                  {m.minWords.toLocaleString()}+ words
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Challenges + Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">Learning Challenges</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {challenges.map((ch) => {
              const pct = Math.min(100, Math.round((ch.progressWords / ch.targetWords) * 100));
              return (
                <div key={ch.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{ch.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{ch.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleChallenge(ch.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border shrink-0 cursor-pointer ${
                        ch.joined
                          ? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                      }`}
                    >
                      {ch.joined ? 'Joined' : 'Join Challenge'}
                    </button>
                  </div>
                  {ch.joined && (
                    <div>
                      <div className="flex justify-between text-xs font-mono-tabular text-slate-600 mb-1">
                        <span>{ch.progressWords.toLocaleString()} / {ch.targetWords.toLocaleString()} words</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Achievements &amp; Badges</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BADGE_DEFINITIONS.map((b) => {
              const currentVal = getMetricValue(b.metric);
              const unlocked = currentVal >= b.threshold;
              return (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-lg border flex items-start justify-between gap-3 ${
                    unlocked
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200 opacity-75'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{b.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{b.description}</div>
                  </div>
                  {unlocked ? (
                    <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                      {currentVal}/{b.threshold}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
