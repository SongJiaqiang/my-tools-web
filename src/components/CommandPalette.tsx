import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { TOOLS } from '../tools/registry';
import { CATEGORIES, getToolPath } from '../types/tool';
import { useApp } from '../context/AppContext';

export function CommandPalette() {
  const { searchOpen, setSearchOpen, locale, t } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const categoryMap = useMemo(
    () => Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])),
    [],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS.slice(0, 12);
    return TOOLS.filter((tool) => {
      const hay = [
        tool.name.en,
        tool.name.zh,
        tool.description.en,
        tool.description.zh,
        tool.slug,
        ...tool.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return q.split(/\s+/).every((part) => hay.includes(part));
    });
  }, [query]);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!searchOpen) return null;

  const openTool = (path: string) => {
    setSearchOpen(false);
    navigate(path);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setSearchOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      openTool(getToolPath(results[selectedIndex]));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-[2px]"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-color)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'zh'
                ? '输入工具名称、关键词 (如 json, jwt, hash, qr)...'
                : 'Search tools by name or keyword (e.g. json, jwt, hash, qr)...'
            }
            className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
              {locale === 'zh' ? '没有找到匹配的工具' : 'No tools found matching your search'}
            </div>
          ) : (
            results.map((tool, idx) => {
              const Icon = tool.icon;
              const selected = idx === selectedIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => openTool(getToolPath(tool))}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                  }`}
                >
                  <div
                    className={`p-2 rounded-md shrink-0 ${
                      selected
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{t(tool.name)}</div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {t(tool.description)}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    {t(categoryMap[tool.category])}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-secondary)] bg-[var(--bg-subtle)]/60">
          <span>↑↓ {locale === 'zh' ? '选择' : 'Navigate'} · ↵ {locale === 'zh' ? '打开' : 'Open'} · ESC {locale === 'zh' ? '关闭' : 'Close'}</span>
          <span>{results.length} {locale === 'zh' ? '项结果' : 'results'}</span>
        </div>
      </div>
    </div>
  );
}
