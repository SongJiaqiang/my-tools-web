import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Heart } from 'lucide-react';
import { TOOLS } from '../tools/registry';
import { useApp } from '../context/AppContext';

export function ToolPage() {
  const { slug } = useParams<{ slug: string }>();
  const { locale, t, isFavorite, toggleFavorite } = useApp();

  const tool = TOOLS.find((item) => item.slug === slug);

  if (!tool) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">
          {locale === 'zh' ? '未找到该工具' : 'Tool not found'}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {locale === 'zh'
            ? '请从左侧菜单或首页选择其他工具。'
            : 'Please select a tool from the sidebar or home page.'}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-medium hover:bg-[var(--accent-hover)]"
        >
          <ArrowLeft className="w-4 h-4" />
          {locale === 'zh' ? '返回首页' : 'Back to Home'}
        </Link>
      </div>
    );
  }

  const Component = tool.component;
  const fav = isFavorite(tool.id);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Tool Header matching IT-Tools layout */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {t(tool.name)}
          </h1>
          <button
            type="button"
            onClick={() => toggleFavorite(tool.id)}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              fav
                ? 'text-[var(--rose)] bg-[#d68088]/15'
                : 'text-[var(--text-secondary)] hover:text-[var(--rose)] hover:bg-[var(--bg-surface)]'
            }`}
            title={
              fav
                ? locale === 'zh'
                  ? '取消收藏'
                  : 'Remove from favorites'
                : locale === 'zh'
                  ? '添加到收藏'
                  : 'Add to favorites'
            }
          >
            <Heart className={`w-5 h-5 ${fav ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="my-3 h-[1px] w-48 bg-[var(--border-color)]" />

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {t(tool.description)}
        </p>
      </div>

      {/* Tool Body */}
      <Component />
    </div>
  );
}
