import React from 'react';
import { Link } from 'react-router-dom';
import { Home, Languages, Menu, Moon, Search, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function TopBar() {
  const { theme, toggleTheme, locale, toggleLocale, setSidebarOpen, setSearchOpen } = useApp();

  return (
    <header className="sticky top-0 z-20 h-14 px-4 flex items-center gap-2.5 bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <button
        type="button"
        onClick={() => setSidebarOpen((v) => !v)}
        className="p-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        aria-label="Toggle sidebar"
      >
        <Menu className="w-5 h-5" />
      </button>

      <Link
        to="/"
        className="p-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
        aria-label="Home"
      >
        <Home className="w-5 h-5" />
      </Link>

      {/* Command Palette Search Trigger */}
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex-1 max-w-2xl mx-auto flex items-center gap-2.5 h-9 px-3.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/70 text-sm text-[var(--text-secondary)] transition-colors cursor-pointer"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="truncate">
          {locale === 'zh' ? '搜索工具...' : 'Search tools...'}
        </span>
        <kbd className="ml-auto hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[11px] font-mono text-[var(--text-secondary)]">
          ⌘K
        </kbd>
      </button>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLocale}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-color)] transition-colors cursor-pointer"
          title={locale === 'zh' ? 'Switch to English' : '切换为中文'}
        >
          <Languages className="w-4 h-4" />
          <span>{locale === 'zh' ? '中文' : 'EN'}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>
    </header>
  );
}
