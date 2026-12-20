import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Locale } from '../types/tool';

type Theme = 'light' | 'dark';

interface ToastItem {
  id: number;
  message: string;
  type?: 'success' | 'error' | 'info';
}

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  locale: Locale;
  toggleLocale: () => void;
  t: (text: { en: string; zh: string }) => string;
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  pinned: string[];
  isPinned: (id: string) => boolean;
  togglePin: (id: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  copyToClipboard: (value: string, label?: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('it-tools-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'dark';
  });

  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem('it-tools-locale');
    if (saved === 'en' || saved === 'zh') return saved;
    return 'zh';
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('it-tools-favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [pinned, setPinned] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('it-tools-pinned');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => window.innerWidth >= 1024);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('it-tools-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('it-tools-locale', locale);
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  }, [locale]);

  useEffect(() => {
    localStorage.setItem('it-tools-favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem('it-tools-pinned', JSON.stringify(pinned));
  }, [pinned]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === 'zh' ? 'en' : 'zh'));
  }, []);

  const t = useCallback(
    (text: { en: string; zh: string }) => text[locale],
    [locale],
  );

  const isFavorite = useCallback(
    (id: string) => favorites.includes(id),
    [favorites],
  );

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const isPinned = useCallback(
    (id: string) => pinned.includes(id),
    [pinned],
  );

  const togglePin = useCallback((id: string) => {
    setPinned((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 2200);
  }, []);

  const copyToClipboard = useCallback(
    async (value: string, label?: string) => {
      try {
        await navigator.clipboard.writeText(value);
        notify(
          label || (locale === 'zh' ? '已复制到剪贴板' : 'Copied to clipboard'),
          'success',
        );
      } catch {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        notify(
          label || (locale === 'zh' ? '已复制到剪贴板' : 'Copied to clipboard'),
          'success',
        );
      }
    },
    [locale, notify],
  );

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        locale,
        toggleLocale,
        t,
        favorites,
        isFavorite,
        toggleFavorite,
        pinned,
        isPinned,
        togglePin,
        sidebarOpen,
        setSidebarOpen,
        searchOpen,
        setSearchOpen,
        notify,
        copyToClipboard,
      }}
    >
      {children}
      {/* Toast viewport */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg border backdrop-blur-sm transition-all ${
              toast.type === 'error'
                ? 'bg-red-600 text-white border-red-500'
                : 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent-bright)]/40'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
