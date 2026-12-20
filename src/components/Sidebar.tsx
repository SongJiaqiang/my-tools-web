import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, Heart, Pin, PinOff } from 'lucide-react';
import { CATEGORIES, getToolPath, type ToolCategoryId, type ToolDefinition } from '../types/tool';
import { TOOLS } from '../tools/registry';
import { useApp } from '../context/AppContext';

export function Sidebar() {
  const { locale, t, favorites, pinned, isPinned, togglePin, sidebarOpen, setSidebarOpen } = useApp();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toolMap = new Map(TOOLS.map((tool) => [tool.id, tool]));
  const pinnedTools = pinned
    .map((id) => toolMap.get(id))
    .filter((tool): tool is ToolDefinition => Boolean(tool));

  const favoriteTools = TOOLS.filter((tool) => favorites.includes(tool.id));

  const toolsByCategory = CATEGORIES.map((cat) => ({
    ...cat,
    tools: TOOLS.filter((tool) => tool.category === cat.id),
  })).filter((group) => group.tools.length > 0);

  const handleNavClick = () => {
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const renderToolItem = (
    tool: ToolDefinition,
    keyPrefix: string,
    mode: 'pinned' | 'default' = 'default',
  ) => {
    const toolPath = getToolPath(tool);
    const active = location.pathname === toolPath;
    const Icon = tool.icon;
    const toolPinned = isPinned(tool.id);

    return (
      <Link
        key={`${keyPrefix}-${tool.id}`}
        to={toolPath}
        onClick={handleNavClick}
        className={`group/item flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[13px] transition-colors ${
          active
            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
            : 'text-[var(--text-primary)]/90 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Icon
          className={`w-3.5 h-3.5 shrink-0 ${
            active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
          }`}
        />
        <span className="truncate flex-1">{t(tool.name)}</span>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            togglePin(tool.id);
          }}
          title={
            mode === 'pinned' || toolPinned
              ? locale === 'zh'
                ? '取消置顶'
                : 'Unpin'
              : locale === 'zh'
                ? '置顶到顶部'
                : 'Pin to top'
          }
          aria-label={
            mode === 'pinned' || toolPinned
              ? locale === 'zh'
                ? `取消置顶 ${t(tool.name)}`
                : `Unpin ${t(tool.name)}`
              : locale === 'zh'
                ? `置顶 ${t(tool.name)}`
                : `Pin ${t(tool.name)}`
          }
          className={`shrink-0 p-1 -mr-1 rounded transition-all cursor-pointer opacity-0 group-hover/item:opacity-100 focus:opacity-100 ${
            mode === 'pinned'
              ? 'text-[var(--text-secondary)] hover:text-[var(--rose)] hover:bg-[#d68088]/15'
              : toolPinned
                ? 'text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)]'
          }`}
        >
          {mode === 'pinned' ? (
            <PinOff className="w-3.5 h-3.5" />
          ) : (
            <Pin className={`w-3.5 h-3.5 ${toolPinned ? 'fill-current' : ''}`} />
          )}
        </button>
      </Link>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 bg-[var(--bg-surface)] border-r border-[var(--border-color)] flex flex-col transition-all duration-200 overflow-hidden ${
          sidebarOpen ? 'w-[244px] translate-x-0' : 'w-0 -translate-x-full lg:w-0 lg:border-r-0'
        }`}
      >
        <div className="w-[244px] flex flex-col h-full">
          {/* Iconic IT-Tools Hero Banner */}
          <Link
            to="/"
            onClick={handleNavClick}
            className="relative block shrink-0 overflow-hidden text-white select-none group"
          >
            <div className="it-hero-gradient px-5 pt-6 pb-9 text-center">
              <div className="text-[24px] font-bold tracking-wider leading-tight">
                IT - TOOLS
              </div>
              <div className="mt-1.5 mx-auto w-24 h-[1px] bg-white/40" />
              <div className="mt-1.5 text-xs text-white/90 font-normal">
                {locale === 'zh' ? '开发者实用工具箱' : 'Handy tools for developers'}
              </div>
            </div>
            {/* Decorative diagonal bottom cut like it-tools.tech */}
            <svg
              viewBox="0 0 244 24"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-5 block"
            >
              <polygon
                points="0,24 244,0 244,24"
                className="fill-[var(--bg-surface)]"
              />
            </svg>
          </Link>

          {/* Scrollable navigation */}
          <nav className="flex-1 overflow-y-auto px-2.5 pb-6 pt-1 space-y-2">
            {/* Pinned Tools (always first, stored in browser localStorage) */}
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('pinned')}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {collapsed['pinned'] ? (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
                <Pin className="w-3 h-3 shrink-0 text-[var(--accent)]" />
                <span className="truncate">{locale === 'zh' ? '置顶' : 'Pinned'}</span>
                <span className="ml-auto text-[11px] opacity-55">{pinnedTools.length}</span>
              </button>
              {!collapsed['pinned'] && (
                <div className="mt-0.5 ml-2 pl-2 border-l border-[var(--border-color)] space-y-0.5">
                  {pinnedTools.length > 0 ? (
                    pinnedTools.map((tool) => renderToolItem(tool, 'pin', 'pinned'))
                  ) : (
                    <div className="px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]/70 select-none">
                      {locale === 'zh'
                        ? '悬停工具右侧点击图钉置顶'
                        : 'Hover a tool to pin it here'}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Favorites */}
            {favoriteTools.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('favorites')}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {collapsed['favorites'] ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <Heart className="w-3 h-3 text-[var(--rose)] fill-[var(--rose)]" />
                  <span>{locale === 'zh' ? '收藏工具' : 'Your favorite tools'}</span>
                </button>
                {!collapsed['favorites'] && (
                  <div className="mt-0.5 ml-2 pl-2 border-l border-[var(--border-color)] space-y-0.5">
                    {favoriteTools.map((tool) => renderToolItem(tool, 'fav', 'default'))}
                  </div>
                )}
              </div>
            )}

            {/* Categories */}
            {toolsByCategory.map((group) => {
              const isCollapsed = !!collapsed[group.id as ToolCategoryId];
              return (
                <div key={group.id}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{t(group.label)}</span>
                    <span className="ml-auto text-[11px] opacity-55">{group.tools.length}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="mt-0.5 ml-2 pl-2 border-l border-[var(--border-color)] space-y-0.5">
                      {group.tools.map((tool) => renderToolItem(tool, 'cat', 'default'))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="shrink-0 px-4 py-2.5 border-t border-[var(--border-color)] text-[11px] text-center text-[var(--text-secondary)]">
            IT-Tools · {TOOLS.length} {locale === 'zh' ? '个纯本地工具' : 'client-side tools'}
          </div>
        </div>
      </aside>
    </>
  );
}
