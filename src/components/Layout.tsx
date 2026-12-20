import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from './CommandPalette';
import { TOOLS } from '../tools/registry';
import { getToolPath } from '../types/tool';

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isFullBleed = TOOLS.some((t) => t.fullBleed && getToolPath(t) === location.pathname);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar />
        <main className={isFullBleed ? 'flex-1 p-0 overflow-hidden' : 'flex-1 px-4 sm:px-7 pb-14 pt-3'}>
          {children}
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
