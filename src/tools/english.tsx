import React, { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

export function GenZVocabTool() {
  const { theme } = useApp();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const syncTheme = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      doc.documentElement.setAttribute('data-theme', theme);
      const toggleBtn = doc.getElementById('btnThemeToggle');
      if (toggleBtn) {
        toggleBtn.textContent = theme === 'light' ? '🌙' : '☀️';
      }
    } catch {
      // Ignore if iframe not ready
    }
  };

  useEffect(() => {
    syncTheme();
  }, [theme]);

  return (
    <div className="w-full h-[calc(100vh-3.5rem)] bg-[var(--bg-canvas)]">
      <iframe
        ref={iframeRef}
        src="/apps/gen-z-vocab/index.html"
        title="Gen-Z Vocab Lab — 200 Words Mastery Trainer"
        onLoad={syncTheme}
        className="w-full h-full border-0 block"
        allow="autoplay"
      />
    </div>
  );
}
