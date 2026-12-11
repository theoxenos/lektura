import React, { useMemo } from 'react';
import { ArrowRight, BookOpen, Brain, Flame, Headphones, Play, Sparkles } from 'lucide-react';
import { Lesson } from '../types';
import { COURSES, COVER_IMAGES } from '../data/libraryLessons';
import { getCefrProgress, getLanguageMeta } from '../data/languages';
import { computeLessonVocabStats } from '../utils/tokenizer';
import { useLearningStore } from '../store/useLearningStore';

interface HomeViewProps {
  onOpenLesson: (lesson: Lesson) => void;
  onNavigate: (view: 'library' | 'review' | 'vocabulary' | 'stats') => void;
  onOpenImport: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenLesson,
  onNavigate,
  onOpenImport,
}) => {
  const {
    profile,
    activeStats,
    activeWordMap,
    dueWords,
    lessonsForActiveLanguage,
    todayLog,
  } = useLearningStore();

  const langMeta = getLanguageMeta(profile.activeLanguage);
  const cefr = getCefrProgress(activeStats.knownWordsCount);

  const continueLesson = useMemo(() => {
    const inProgress = lessonsForActiveLanguage.find(
      (l) => !l.isCompleted && (l.currentPage > 0 || l.completedPages.length > 0)
    );
    return inProgress || lessonsForActiveLanguage[0];
  }, [lessonsForActiveLanguage]);

  const continueStats = useMemo(() => {
    if (!continueLesson) return null;
    return computeLessonVocabStats(continueLesson.text, continueLesson.language, activeWordMap);
  }, [continueLesson, activeWordMap]);

  const dailyPercent = Math.min(
    100,
    Math.round((todayLog.wordsRead / Math.max(1, profile.dailyWordGoal)) * 100)
  );
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (dailyPercent / 100) * ringCircumference;

  const recommended = lessonsForActiveLanguage.slice(0, 4);
  const langCourses = COURSES.filter((c) => c.language === profile.activeLanguage);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-10">
      {/* Primary Focal Anchor: Continue Reading + Daily Goal Ring */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {continueLesson && continueStats && (
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row">
            <div className="sm:w-64 shrink-0 bg-slate-100 relative overflow-hidden">
              {continueLesson.coverImage ? (
                <img
                  src={continueLesson.coverImage}
                  alt={continueLesson.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 sm:h-full object-cover"
                />
              ) : (
                <div className="w-full h-48 sm:h-full bg-gradient-to-br from-slate-100 to-sky-100 flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-blue-700/60" />
                </div>
              )}
            </div>

            <div className="p-7 flex-1 flex flex-col justify-between gap-5">
              <div>
                <div className="text-xs text-slate-500 mb-2">
                  Continue {langMeta.name} · {continueLesson.category} · {continueLesson.level}
                </div>
                <h1 className="text-2xl font-bold text-slate-900 leading-snug mb-3 [text-wrap:balance]">
                  {continueLesson.title}
                </h1>
                <p className="text-sm text-slate-600 line-clamp-2 mb-4">
                  {continueLesson.text}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular text-slate-600">
                  <span className="text-sky-700 font-semibold">
                    {continueStats.newWordsCount} New words
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-amber-700 font-semibold">
                    {continueStats.linxCount} Linx
                  </span>
                  <span className="text-slate-300">·</span>
                  <span>{continueStats.knownCount} Known</span>
                  <span className="text-slate-300">·</span>
                  <span>{continueStats.newPercentage}% new</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenLesson(continueLesson)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Open in Reader
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Browse Library
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right Side: Today's Goal Ring & Due Review CTA */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  stroke="#E2E8F0"
                  strokeWidth="7"
                  fill="none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  stroke="#1D4ED8"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold font-mono-tabular text-slate-900">
                  {dailyPercent}%
                </span>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Today&apos;s Reading Goal</div>
              <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-0.5">
                {todayLog.wordsRead} / {profile.dailyWordGoal}
              </div>
              <div className="text-xs text-slate-500 mt-1">words read today</div>
              <div className="flex items-center gap-3 text-xs text-slate-600 mt-2 font-mono-tabular">
                <span className="inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  {profile.streakDays}d streak
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Headphones className="w-3.5 h-3.5 text-blue-700" />
                  {todayLog.listeningMinutes}m
                </span>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {dueWords.length} Words Due for Review
              </div>
              <div className="text-xs text-slate-500">
                Spaced repetition queue ready
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('review')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-amber-950 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 transition-colors cursor-pointer shrink-0"
            >
              <Brain className="w-4 h-4" />
              Review
            </button>
          </div>
        </div>
      </section>

      {/* Headline Known Words & CEFR Progress Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div>
            <div className="text-xs text-slate-500">
              {langMeta.name} Proficiency · CEFR Milestone
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl font-bold font-mono-tabular text-slate-900">
                {activeStats.knownWordsCount.toLocaleString()} Known Words
              </span>
              <span className="text-sm text-slate-600">
                Current level: <strong className="text-slate-900">{cefr.current.label}</strong>
              </span>
            </div>
          </div>
          {cefr.next && (
            <div className="text-xs font-mono-tabular text-slate-600">
              Next milestone ({cefr.next.level}): {cefr.next.minWords.toLocaleString()} words
            </div>
          )}
        </div>

        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(3, cefr.percent)}%` }}
          />
        </div>
      </section>

      {/* Recommended Lessons Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Recommended for {langMeta.name}
            </h2>
            <p className="text-sm text-slate-500">
              Texts calibrated with live word counts against your personal vocabulary
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Full Library
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {recommended.map((lesson) => {
            const stats = computeLessonVocabStats(lesson.text, lesson.language, activeWordMap);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onOpenLesson(lesson)}
                className="text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors flex flex-col cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  {lesson.coverImage ? (
                    <img
                      src={lesson.coverImage}
                      alt={lesson.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 to-sky-50 flex items-center justify-center">
                      <BookOpen className="w-8 h-8 text-blue-700/50" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 mb-1">
                      {lesson.category} · {lesson.level} · {lesson.durationMinutes || 2} min
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 line-clamp-2">
                      {lesson.title}
                    </h3>
                  </div>
                  <div className="text-xs font-mono-tabular text-slate-600 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-sky-700 font-medium">{stats.newWordsCount} new</span>
                    <span className="text-amber-700">{stats.linxCount} Linx</span>
                    <span>{stats.newPercentage}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Guided Courses + Import Callout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Guided Collections in {langMeta.name}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              View all courses
            </button>
          </div>
          {langCourses.length === 0 ? (
            <p className="text-sm text-slate-500">
              Browse the Library or import your own articles, podcasts, and YouTube videos for {langMeta.name}.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {langCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    const first = lessonsForActiveLanguage.find((l) => l.courseId === course.id);
                    if (first) onOpenLesson(first);
                    else onNavigate('library');
                  }}
                  className="text-left p-4 border border-slate-200 rounded-lg hover:border-slate-300 transition-colors flex gap-4 items-center cursor-pointer"
                >
                  <img
                    src={course.coverImage}
                    alt={course.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      {course.category} · {course.level} · {course.lessonCount} lessons
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                      {course.title}
                    </div>
                    <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                      {course.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 mb-1">Personal Content Pipeline</div>
            <h2 className="text-base font-semibold text-slate-900 mb-2">
              Import Any Real-World Content
            </h2>
            <p className="text-sm text-slate-600">
              Turn web articles, YouTube subtitles, podcast audio files, or TXT/SRT transcripts into interactive Linx lessons.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Import Article, Video, or Audio
          </button>
        </div>
      </section>
    </div>
  );
};
