import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { TOOLS } from '../tools/registry';
import { CATEGORIES, getToolPath, type ToolCategoryId, type ToolDefinition } from '../types/tool';
import { useApp } from '../context/AppContext';

function ToolGridCard({ tool }: { tool: ToolDefinition }) {
  const { t, isFavorite, toggleFavorite } = useApp();
  const Icon = tool.icon;
  const fav = isFavorite(tool.id);

  return (
    <Link
      to={getToolPath(tool)}
      className="group relative flex flex-col rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 transition-all duration-150 hover:border-[var(--accent)]/75 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="text-[var(--text-secondary)] group-hover:text-[var(--accent)] transition-colors">
          <Icon className="w-8 h-8 stroke-[1.6]" />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(tool.id);
          }}
          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
            fav
              ? 'text-[var(--rose)] hover:bg-[#d68088]/15'
              : 'text-[var(--text-secondary)]/50 hover:text-[var(--rose)] hover:bg-[var(--bg-hover)]'
          }`}
          aria-label="Toggle favorite"
        >
          <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
        </button>
      </div>

      <h3 className="text-[15px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors truncate">
        {t(tool.name)}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
        {t(tool.description)}
      </p>
    </Link>
  );
}

export function HomePage() {
  const { locale, t, favorites } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all'>('all');

  const favoriteTools = useMemo(
    () => TOOLS.filter((tool) => favorites.includes(tool.id)),
    [favorites],
  );

  const visibleTools = useMemo(() => {
    if (selectedCategory === 'all') return TOOLS;
    return TOOLS.filter((tool) => tool.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Favorites section */}
      {favoriteTools.length > 0 && (
        <section>
          <h2 className="text-base font-semibold text-[var(--text-secondary)] mb-3.5">
            {locale === 'zh' ? '收藏的工具' : 'Your favorite tools'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {favoriteTools.map((tool) => (
              <ToolGridCard key={`fav-${tool.id}`} tool={tool} />
            ))}
          </div>
        </section>
      )}

      {/* All tools section with category filter */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-[var(--text-secondary)]">
            {locale === 'zh' ? `所有工具 (${visibleTools.length})` : `All the tools (${visibleTools.length})`}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]'
              }`}
            >
              {locale === 'zh' ? '全部' : 'All'}
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(cat.label)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleTools.map((tool) => (
            <ToolGridCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>
    </div>
  );
}
