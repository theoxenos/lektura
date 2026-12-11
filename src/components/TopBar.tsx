import React, { useMemo, useState } from 'react';
import { ChevronDown, Coins, Flame, Globe, Search, Settings } from 'lucide-react';
import { AppView } from '../types';
import { LANGUAGES, getLanguageMeta } from '../data/languages';
import { useLearningStore } from '../store/useLearningStore';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenImport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeView, onNavigate, onOpenImport }) => {
  const {
    profile,
    activeStats,
    dueWords,
    freeLimits,
    setActiveLanguage,
  } = useLearningStore();

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');

  const activeLang = getLanguageMeta(profile.activeLanguage);

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [langSearch]);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'library', label: 'Library' },
    { id: 'vocabulary', label: 'Vocabulary' },
    { id: 'review', label: 'Review' },
    { id: 'stats', label: 'Stats' },
  ];

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors cursor-pointer"
          >
            Lektura
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-blue-700 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                  {item.id === 'review' && dueWords.length > 0 && (
                    <span className="ml-1.5 text-xs font-mono-tabular text-amber-700">
                      ({dueWords.length})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenImport}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Import Lesson
            </button>
          </div>
        </div>
      </header>

      {/* Workspace strip: language switcher, core metrics, and settings */}
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6 flex-wrap">
            {/* 53-Language Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-blue-700" />
                <span>{activeLang.name}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500 text-xs">{activeLang.nativeName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {langMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setLangMenuOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 p-3">
                    <div className="relative mb-2">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={langSearch}
                        onChange={(e) => setLangSearch(e.target.value)}
                        placeholder="Search 53 languages..."
                        className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {filteredLanguages.map((lang) => (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            void setActiveLanguage(lang.code);
                            setLangMenuOpen(false);
                            setLangSearch('');
                          }}
                          className={`w-full px-2.5 py-2 text-left flex items-center justify-between text-sm rounded-md hover:bg-slate-50 cursor-pointer ${
                            lang.code === profile.activeLanguage ? 'bg-blue-50 text-blue-800 font-medium' : 'text-slate-800'
                          }`}
                        >
                          <span className="truncate">
                            {lang.name}{' '}
                            <span className="text-slate-400 text-xs ml-1">{lang.nativeName}</span>
                          </span>
                          <span className="text-xs text-slate-400 shrink-0 ml-2">
                            {lang.tier === 'beta' ? 'Beta' : 'Full'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Quiet unboxed workspace metrics */}
            <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-600">
              <span className="tabular-nums">
                <strong className="font-semibold text-slate-900 font-mono-tabular">
                  {activeStats.knownWordsCount.toLocaleString()}
                </strong>{' '}
                Known Words
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                <strong className="font-semibold text-amber-700 font-mono-tabular">
                  {activeStats.linxCount.toLocaleString()}
                </strong>{' '}
                Linx
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Flame className="w-3.5 h-3.5 text-amber-600" />
                <strong className="font-semibold text-slate-900 font-mono-tabular">
                  {profile.streakDays}d
                </strong>{' '}
                streak
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Coins className="w-3.5 h-3.5 text-blue-700" />
                <strong className="font-semibold text-slate-900 font-mono-tabular">
                  {profile.coins.toLocaleString()}
                </strong>{' '}
                coins
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {freeLimits.isFree && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-xs text-slate-500 hover:text-slate-900 tabular-nums cursor-pointer whitespace-nowrap"
              >
                Free Plan: {freeLimits.linxUsed}/{freeLimits.linxLimit} Linx · {freeLimits.importsUsed}/{freeLimits.importsLimit} Imports
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeView === 'settings' ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>

          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 ${
                activeView === item.id ? 'text-blue-700 underline underline-offset-4' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};
