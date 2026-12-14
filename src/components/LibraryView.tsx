import React, { useMemo, useState } from 'react';
import { BookOpen, Globe, Plus, Search, Trash2, Youtube } from 'lucide-react';
import { Lesson, ReadingLevel } from '../types';
import { COURSES } from '../data/libraryLessons';
import { getLanguageMeta } from '../data/languages';
import { computeLessonVocabStats } from '../utils/tokenizer';
import { useLearningStore } from '../store/useLearningStore';

interface LibraryViewProps {
  onOpenLesson: (lesson: Lesson) => void;
  onOpenImport: () => void;
}

type LibraryTab = 'all' | 'courses' | 'imports';

export const LibraryView: React.FC<LibraryViewProps> = ({ onOpenLesson, onOpenImport }) => {
  const {
    profile,
    activeWordMap,
    lessonsForActiveLanguage,
    userLessons,
    updatePreferences,
    deleteUserLesson,
  } = useLearningStore();

  const langMeta = getLanguageMeta(profile.activeLanguage);
  const [tab, setTab] = useState<LibraryTab>('all');
  const [search, setSearch] = useState('');
  const levelFilter = profile.readingLevel;
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const coursesForLang = useMemo(
    () => COURSES.filter((c) => c.language === profile.activeLanguage),
    [profile.activeLanguage]
  );

  const visibleLessons = useMemo(() => {
    let base: Lesson[] = lessonsForActiveLanguage;
    if (tab === 'imports') {
      base = userLessons.filter((l) => l.language === profile.activeLanguage);
    }

    return base.filter((lesson) => {
      if (levelFilter !== 'ALL' && lesson.level !== levelFilter) return false;
      if (categoryFilter !== 'ALL' && lesson.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          lesson.title.toLowerCase().includes(q) ||
          lesson.text.toLowerCase().includes(q) ||
          (lesson.courseTitle || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lessonsForActiveLanguage, userLessons, profile.activeLanguage, tab, levelFilter, categoryFilter, search]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {langMeta.name} Content Library
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Graded Mini Stories, news briefings, podcasts, and your imported lessons
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Import Lesson
        </button>
      </div>

      {/* Tabs + Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'All Lessons' },
              { id: 'courses', label: 'Guided Courses' },
              { id: 'imports', label: 'My Imports' },
            ] as Array<{ id: LibraryTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles or text..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 w-56"
            />
          </div>

          <select
            value={levelFilter}
            onChange={(e) => void updatePreferences({ readingLevel: e.target.value as ReadingLevel })}
            aria-label="Filter by level"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Levels</option>
            <option value="A1">A1 Beginner</option>
            <option value="A2">A2 Elementary</option>
            <option value="B1">B1 Intermediate</option>
            <option value="B2">B2 Upper-Int</option>
            <option value="C1">C1 Advanced</option>
            <option value="C2">C2 Proficient</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Categories</option>
            <option value="Mini Stories">Mini Stories</option>
            <option value="News">News</option>
            <option value="Podcast">Podcast</option>
            <option value="Culture">Culture</option>
            <option value="Imported">Imported</option>
          </select>
        </div>
      </div>

      {/* Courses View */}
      {tab === 'courses' ? (
        coursesForLang.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm text-slate-600 mb-4">
              No curated course series yet for {langMeta.name}. Import your own series or switch to Spanish, French, Japanese, or German to explore Mini Stories.
            </p>
            <button
              type="button"
              onClick={onOpenImport}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Create Custom Course Lesson
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coursesForLang.map((course) => (
              <div
                key={course.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100">
                  <img
                    src={course.coverImage}
                    alt={course.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 mb-1">
                      {course.category} · {course.level} · {course.lessonCount} episodes
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                      {course.title}
                    </h2>
                    <p className="text-sm text-slate-600">{course.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const ep = lessonsForActiveLanguage.find((l) => l.courseId === course.id);
                      if (ep) onOpenLesson(ep);
                    }}
                    className="w-full py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                  >
                    Start Course
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : visibleLessons.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">
            {tab === 'imports'
              ? `No imported ${langMeta.name} lessons yet`
              : 'No lessons match your filter'}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Import any web article, YouTube video, audio transcript, or plain text file to start reading and tracking vocabulary.
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Import First Lesson
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleLessons.map((lesson) => {
            const stats = computeLessonVocabStats(lesson.text, lesson.language, activeWordMap);
            const isUserOwned = userLessons.some((u) => u.id === lesson.id);
            return (
              <div
                key={lesson.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenLesson(lesson)}
                  className="text-left flex-1 flex flex-col cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative">
                    {lesson.coverImage ? (
                      <img
                        src={lesson.coverImage}
                        alt={lesson.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-100 to-sky-50 flex items-center justify-center">
                        {lesson.youtubeId ? (
                          <Youtube className="w-10 h-10 text-rose-600/70" />
                        ) : lesson.sourceUrl ? (
                          <Globe className="w-10 h-10 text-blue-700/60" />
                        ) : (
                          <BookOpen className="w-10 h-10 text-blue-700/60" />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4 w-full">
                    <div>
                      <div className="text-xs text-slate-500 mb-1">
                        {lesson.category} · {lesson.level} · {stats.totalWords} words
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 line-clamp-2">
                        {lesson.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1.5">
                        {lesson.text}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-sky-700 font-semibold">
                        {stats.newWordsCount} New
                      </span>
                      <span className="text-amber-700 font-semibold">
                        {stats.linxCount} Linx
                      </span>
                      <span className="text-slate-600">
                        {stats.knownCount} Known
                      </span>
                      <span className="text-slate-500">{stats.newPercentage}%</span>
                    </div>
                  </div>
                </button>

                {isUserOwned && (
                  <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs text-slate-500">Imported Lesson</span>
                    <button
                      type="button"
                      onClick={() => void deleteUserLesson(lesson.id)}
                      className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
