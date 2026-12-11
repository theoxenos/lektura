'use client';

import React, { useState } from 'react';
import { AppView, Lesson } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LearningProvider } from './store/useLearningStore';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { ReaderView } from './components/ReaderView';
import { VocabularyView } from './components/VocabularyView';
import { ReviewView } from './components/ReviewView';
import { StatsView } from './components/StatsView';
import { SettingsView } from './components/SettingsView';
import { ImportModal } from './components/ImportModal';

const AppShell: React.FC = () => {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const handleOpenLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (activeView === 'reader' && activeLesson) {
    return (
      <ReaderView
        lesson={activeLesson}
        onExit={() => {
          setActiveView('library');
          setActiveLesson(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={(v) => setActiveView(v)}
        onOpenImport={() => setImportOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            onOpenLesson={handleOpenLesson}
            onNavigate={(v) => setActiveView(v)}
            onOpenImport={() => setImportOpen(true)}
          />
        )}
        {activeView === 'library' && (
          <LibraryView
            onOpenLesson={handleOpenLesson}
            onOpenImport={() => setImportOpen(true)}
          />
        )}
        {activeView === 'vocabulary' && (
          <VocabularyView onStartReview={() => setActiveView('review')} />
        )}
        {activeView === 'review' && (
          <ReviewView onBackToLibrary={() => setActiveView('library')} />
        )}
        {activeView === 'stats' && <StatsView />}
        {activeView === 'settings' && <SettingsView />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Lektura — Input-Based Language Acquisition</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setActiveView('library')} className="hover:text-slate-900 cursor-pointer">
              Library
            </button>
            <button type="button" onClick={() => setActiveView('vocabulary')} className="hover:text-slate-900 cursor-pointer">
              Vocabulary
            </button>
            <button type="button" onClick={() => setActiveView('stats')} className="hover:text-slate-900 cursor-pointer">
              Progress
            </button>
            <button type="button" onClick={() => setActiveView('settings')} className="hover:text-slate-900 cursor-pointer">
              Settings
            </button>
          </div>
        </div>
      </footer>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(lesson) => handleOpenLesson(lesson)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LearningProvider>
        <AppShell />
      </LearningProvider>
    </ErrorBoundary>
  );
}
