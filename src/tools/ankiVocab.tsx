import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Database,
  Download,
  Layers,
  List,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchAllGenZVocabRows, isSupabaseConfigured } from '../lib/supabase';

export interface AnkiExample {
  sentence: string;
  fromTerm: string;
  fromUid: string;
  highlights: string[];
}

export interface AnkiCardItem {
  id: string;
  word: string;
  tts: string;
  ipa: string;
  pos: string;
  zh: string;
  en: string;
  examples: AnkiExample[];
  kind: 'genz' | 'decomposed';
  sources: string[];
  freq: number;
  vol?: number;
  num?: number;
}

/* Classic Anki SM-2 state per card */
interface Sm2State {
  status: 'new' | 'learning' | 'review';
  reps: number;
  intervalDays: number; // fractional days for minutes (e.g. 10 min = 10/1440)
  ease: number;
  dueAt: number; // epoch ms
  lapses: number;
}

type Rating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy
type DeckScope = 'all' | 'genz' | 'decomposed' | 'freq2';
type ViewTab = 'study' | 'browse';

const STORAGE_KEY = 'it-tools-anki-genz-sm2-v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

function defaultSm2(): Sm2State {
  return {
    status: 'new',
    reps: 0,
    intervalDays: 0,
    ease: 2.5,
    dueAt: 0,
    lapses: 0,
  };
}

function previewSm2(prev: Sm2State, rating: Rating, now: number): { next: Sm2State; label: string } {
  const ease = prev.ease || 2.5;
  if (rating === 1) {
    // Again: < 1 minute (learning step)
    return {
      next: {
        status: 'learning',
        reps: 0,
        intervalDays: 1 / 1440,
        ease: Math.max(1.3, Number((ease - 0.2).toFixed(2))),
        dueAt: now + MIN_MS,
        lapses: prev.lapses + (prev.status === 'review' ? 1 : 0),
      },
      label: '< 1 分钟',
    };
  }

  if (prev.status === 'new' || prev.status === 'learning') {
    if (rating === 2) {
      // Hard: 6 minutes
      return {
        next: {
          ...prev,
          status: 'learning',
          intervalDays: 6 / 1440,
          ease: Math.max(1.3, Number((ease - 0.15).toFixed(2))),
          dueAt: now + 6 * MIN_MS,
        },
        label: '6 分钟',
      };
    }
    if (rating === 3) {
      // Good: if new -> 10 min; if already learning -> 1 day
      if (prev.status === 'new') {
        return {
          next: {
            ...prev,
            status: 'learning',
            reps: 1,
            intervalDays: 10 / 1440,
            dueAt: now + 10 * MIN_MS,
          },
          label: '10 分钟',
        };
      }
      return {
        next: {
          ...prev,
          status: 'review',
          reps: 1,
          intervalDays: 1,
          dueAt: now + DAY_MS,
        },
        label: '1 天',
      };
    }
    // Easy: graduate immediately to 4 days
    return {
      next: {
        ...prev,
        status: 'review',
        reps: Math.max(1, prev.reps + 1),
        intervalDays: 4,
        ease: Number((ease + 0.15).toFixed(2)),
        dueAt: now + 4 * DAY_MS,
      },
      label: '4 天',
    };
  }

  // Review card
  const curInt = Math.max(1, prev.intervalDays);
  if (rating === 2) {
    const nextInt = Math.max(1, Math.round(curInt * 1.2));
    return {
      next: {
        ...prev,
        status: 'review',
        reps: prev.reps + 1,
        intervalDays: nextInt,
        ease: Math.max(1.3, Number((ease - 0.15).toFixed(2))),
        dueAt: now + nextInt * DAY_MS,
      },
      label: `${nextInt} 天`,
    };
  }
  if (rating === 3) {
    const nextInt = prev.reps <= 1 ? 6 : Math.max(curInt + 1, Math.round(curInt * ease));
    return {
      next: {
        ...prev,
        status: 'review',
        reps: prev.reps + 1,
        intervalDays: nextInt,
        dueAt: now + nextInt * DAY_MS,
      },
      label: `${nextInt} 天`,
    };
  }
  // Easy
  const nextInt = Math.max(curInt + 2, Math.round(curInt * ease * 1.3));
  return {
    next: {
      ...prev,
      status: 'review',
      reps: prev.reps + 1,
      intervalDays: nextInt,
      ease: Number((ease + 0.15).toFixed(2)),
      dueAt: now + nextInt * DAY_MS,
    },
    label: `${nextInt} 天`,
  };
}

function loadSm2Map(): Record<string, Sm2State> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function speakEnglish(text: string, accent: 'en-US' | 'en-GB', slow: boolean) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent;
    utter.rate = slow ? 0.78 : 0.98;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase()));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}

function HighlightedSentence({ sentence, highlights }: { sentence: string; highlights: string[] }) {
  const clean = highlights.filter((h) => h && h.length >= 2);
  if (!clean.length) return <span>{sentence}</span>;
  const escaped = clean
    .sort((a, b) => b.length - a.length)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(\\b(?:${escaped.join('|')})\\b)`, 'gi');
  const parts = sentence.split(re);
  return (
    <span>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className="rounded px-1 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </span>
  );
}

function posBadgeClass(pos: string): string {
  const p = pos.toLowerCase();
  if (p.startsWith('v')) return 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30';
  if (p.startsWith('adj')) return 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/35';
  if (p.startsWith('adv')) return 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30';
  if (p.startsWith('phr')) return 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/35';
  if (p.startsWith('interj') || p.startsWith('abbr')) return 'bg-[#d68088]/15 text-[#c25b66] dark:text-[#e69ca3] border-[#d68088]/35';
  return 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30';
}

export function AnkiVocabTool() {
  const { locale, notify } = useApp();

  const [allCards, setAllCards] = useState<AnkiCardItem[]>([]);
  const [dataSource, setDataSource] = useState<'supabase' | 'local' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sm2Map, setSm2Map] = useState<Record<string, Sm2State>>(loadSm2Map);
  const [tab, setTab] = useState<ViewTab>('study');
  const [scope, setScope] = useState<DeckScope>('all');

  // Audio settings
  const [accent, setAccent] = useState<'en-US' | 'en-GB'>('en-US');
  const [slowSpeech, setSlowSpeech] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);

  // Study state
  const [flipped, setFlipped] = useState(false);
  const [pinnedCardId, setPinnedCardId] = useState<string | null>(null);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Browse state
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<'all' | 'n.' | 'v.' | 'adj.' | 'adv.' | 'phr.'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'learning' | 'review'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'az' | 'freq'>('default');
  const [page, setPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const PAGE_SIZE = 50;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sm2Map));
  }, [sm2Map]);

  useEffect(() => {
    let active = true;

    async function loadDeck() {
      if (isSupabaseConfigured) {
        try {
          const rows = await fetchAllGenZVocabRows();
          if (active && rows.length > 0) {
            const mapped: AnkiCardItem[] = rows.map((r) => ({
              id: r.card_key,
              word: r.word,
              tts: r.tts,
              ipa: r.ipa,
              pos: r.pos,
              zh: r.zh_meaning,
              en: r.en_meaning,
              examples: Array.isArray(r.examples) ? r.examples : [],
              kind: r.kind,
              sources: Array.isArray(r.sources) ? r.sources : [],
              freq: r.freq,
              vol: r.vol ?? undefined,
              num: r.num ?? undefined,
            }));
            setAllCards(mapped);
            setDataSource('supabase');
            setLoading(false);
            return;
          }
        } catch (dbErr) {
          console.warn('Supabase gen_z_vocab fetch failed, falling back to local JSON:', dbErr);
        }
      }

      try {
        const res = await fetch('/apps/anki-genz-deck.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: AnkiCardItem[] = await res.json();
        if (active) {
          setAllCards(data);
          setDataSource('local');
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      }
    }

    loadDeck();
    return () => {
      active = false;
    };
  }, []);

  const scopedCards = useMemo(() => {
    if (scope === 'genz') return allCards.filter((c) => c.kind === 'genz');
    if (scope === 'decomposed') return allCards.filter((c) => c.kind === 'decomposed');
    if (scope === 'freq2') return allCards.filter((c) => c.freq >= 2);
    return allCards;
  }, [allCards, scope]);

  const counts = useMemo(() => {
    let newCount = 0;
    let learningCount = 0;
    let dueCount = 0;
    let matureCount = 0;
    for (const c of scopedCards) {
      const st = sm2Map[c.id];
      if (!st || st.status === 'new') {
        newCount++;
      } else if (st.status === 'learning') {
        learningCount++;
      } else {
        if (st.dueAt <= nowTick) dueCount++;
        if (st.intervalDays >= 4) matureCount++;
      }
    }
    return { newCount, learningCount, dueCount, matureCount };
  }, [scopedCards, sm2Map, nowTick]);

  // Select the next Anki card: Pinned > Due Learning > Due Review > New > Upcoming Learning
  const currentCard = useMemo(() => {
    if (!scopedCards.length) return null;
    if (pinnedCardId) {
      const found = allCards.find((c) => c.id === pinnedCardId);
      if (found) return found;
    }

    const dueLearning: AnkiCardItem[] = [];
    const dueReview: AnkiCardItem[] = [];
    const freshNew: AnkiCardItem[] = [];
    const soonLearning: { card: AnkiCardItem; dueAt: number }[] = [];

    for (const c of scopedCards) {
      const st = sm2Map[c.id];
      if (!st || st.status === 'new') {
        freshNew.push(c);
      } else if (st.status === 'learning') {
        if (st.dueAt <= nowTick) dueLearning.push(c);
        else soonLearning.push({ card: c, dueAt: st.dueAt });
      } else if (st.dueAt <= nowTick) {
        dueReview.push(c);
      }
    }

    if (dueLearning.length) return dueLearning[0];
    if (dueReview.length) return dueReview[0];
    if (freshNew.length) return freshNew[0];
    if (soonLearning.length) {
      soonLearning.sort((a, b) => a.dueAt - b.dueAt);
      return soonLearning[0].card;
    }
    return null;
  }, [scopedCards, allCards, pinnedCardId, sm2Map, nowTick]);

  const currentSm2 = currentCard ? sm2Map[currentCard.id] || defaultSm2() : defaultSm2();

  const ratingPreviews = useMemo(() => {
    const now = Date.now();
    return {
      1: previewSm2(currentSm2, 1, now),
      2: previewSm2(currentSm2, 2, now),
      3: previewSm2(currentSm2, 3, now),
      4: previewSm2(currentSm2, 4, now),
    };
  }, [currentSm2]);

  // Auto-play pronunciation when a new card appears in Study mode
  useEffect(() => {
    if (tab === 'study' && autoPlay && currentCard && !flipped) {
      speakEnglish(currentCard.tts || currentCard.word, accent, slowSpeech);
    }
  }, [tab, autoPlay, currentCard?.id]);

  const handleRate = useCallback(
    (rating: Rating) => {
      if (!currentCard) return;
      const now = Date.now();
      const prev = sm2Map[currentCard.id] || defaultSm2();
      const { next } = previewSm2(prev, rating, now);
      setSm2Map((m) => ({ ...m, [currentCard.id]: next }));
      setFlipped(false);
      setPinnedCardId(null);
      setSessionReviewed((n) => n + 1);
      setNowTick(Date.now());
    },
    [currentCard, sm2Map],
  );

  // Keyboard shortcuts for Anki study flow
  useEffect(() => {
    if (tab !== 'study') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === ' ' && currentCard) {
        e.preventDefault();
        if (!flipped) setFlipped(true);
      } else if (e.key.toLowerCase() === 'r' && currentCard) {
        e.preventDefault();
        speakEnglish(currentCard.tts || currentCard.word, accent, slowSpeech);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as Rating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, currentCard, flipped, accent, slowSpeech, handleRate]);

  // Browse list filtering & sorting
  const filteredBrowse = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedCards.filter((c) => {
      if (posFilter !== 'all' && !c.pos.toLowerCase().includes(posFilter.replace('.', ''))) {
        return false;
      }
      const st = sm2Map[c.id]?.status || 'new';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        c.word.toLowerCase().includes(q) ||
        c.zh.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        c.ipa.toLowerCase().includes(q) ||
        c.examples.some((ex) => ex.sentence.toLowerCase().includes(q) || ex.fromTerm.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'az') return [...list].sort((a, b) => a.word.localeCompare(b.word));
    if (sortBy === 'freq') return [...list].sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word));
    return list;
  }, [scopedCards, search, posFilter, statusFilter, sortBy, sm2Map]);

  const totalPages = Math.max(1, Math.ceil(filteredBrowse.length / PAGE_SIZE));
  const pagedBrowse = useMemo(
    () => filteredBrowse.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredBrowse, page],
  );

  useEffect(() => {
    setPage(1);
  }, [search, posFilter, statusFilter, sortBy, scope]);

  const exportAnkiTsv = () => {
    const rows = scopedCards.map((c) => {
      const front = `${c.word}<br>${c.ipa} [${c.pos}]`;
      const exHtml = c.examples.map((e) => `${e.sentence} (${e.fromTerm})`).join('<br>');
      const back = `${front}<hr><b>中文：</b>${c.zh}<br><b>英文：</b>${c.en}<br><b>例句：</b>${exHtml}`;
      const clean = (s: string) => s.replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
      return `${clean(front)}\t${clean(back)}\t${c.kind}`;
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genz-anki-deck-${scope}-${scopedCards.length}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(locale === 'zh' ? `已导出 ${scopedCards.length} 张卡片 (.tsv)，可直接导入 Anki 客户端` : `Exported ${scopedCards.length} cards to TSV`, 'success');
  };

  const resetProgress = () => {
    setSm2Map({});
    setSessionReviewed(0);
    setFlipped(false);
    setPinnedCardId(null);
    notify(locale === 'zh' ? '已重置 Anki 复习进度' : 'Anki progress reset', 'info');
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-20 text-center text-sm text-[var(--text-secondary)]">
        {locale === 'zh' ? '正在加载 1,463 张拆解词汇 Anki 卡片...' : 'Loading 1,463 decomposed Anki cards...'}
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center text-sm text-[#d68088]">
        加载词库失败：{error}
      </div>
    );
  }

  const genzCount = allCards.filter((c) => c.kind === 'genz').length;
  const decomposedCount = allCards.filter((c) => c.kind === 'decomposed').length;
  const freq2Count = allCards.filter((c) => c.freq >= 2).length;

  /* Reusable Front-Info Block (shown on BOTH Front and Back of the Anki card!) */
  const renderFrontCore = (card: AnkiCardItem, compact = false) => (
    <div className={`text-center ${compact ? 'space-y-2' : 'space-y-3.5'}`}>
      {/* Source Tag */}
      <div className="flex items-center justify-center gap-2 text-[11px]">
        <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)]">
          {card.kind === 'genz'
            ? `Gen-Z Vol ${card.vol} · #${String(card.num).padStart(3, '0')}`
            : `拆解词汇 · 出现 ${card.freq} 次 (${card.sources.map((s) => (s === 'meaning' ? '释义' : s === 'example' ? '例句' : '词条')).join('/')})`}
        </span>
      </div>

      {/* Word */}
      <h2
        className={`font-extrabold tracking-tight text-[var(--text-primary)] ${
          compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-5xl'
        }`}
      >
        {card.word}
      </h2>

      {/* IPA + POS + Pronunciation Button */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
        <span className="font-mono text-sm sm:text-base text-[var(--text-secondary)]">
          {card.ipa}
        </span>
        <span className={`px-2.5 py-0.5 rounded-md border text-xs font-mono font-semibold ${posBadgeClass(card.pos)}`}>
          {card.pos}
        </span>
        <button
          type="button"
          onClick={() => speakEnglish(card.tts || card.word, accent, slowSpeech)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] text-xs font-semibold transition-colors cursor-pointer"
          title="播放读音 (R)"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>{accent === 'en-US' ? '美音' : '英音'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
              <Layers className="w-3.5 h-3.5" />
              <span>Anki SM-2 间隔重复 · 200 Gen-Z 词表全量单词拆解</span>
            </div>
            {dataSource === 'supabase' && (
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[var(--bg-surface)] border border-[var(--accent)]/40 text-[var(--accent)]">
                <Database className="w-3 h-3" />
                <span>Supabase · english_tools.gen_z_vocab</span>
              </div>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {locale === 'zh' ? 'Gen-Z 全词拆解 Anki 记忆卡' : 'Gen-Z Decomposed Anki Deck'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            从 200 条 Gen-Z 词汇、英文释义与例句中完整拆解出 <strong className="text-[var(--text-primary)]">{allCards.length}</strong> 个词汇（含音标、词性、真人发音、中英释义与原句语境）。
          </p>
        </div>

        {/* Mode Switch + Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('study')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'study'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Anki 刷卡学习</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'browse'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>全部拆解词表 ({scopedCards.length})</span>
          </button>
          <button
            type="button"
            onClick={exportAnkiTsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 cursor-pointer"
            title="导出为 .tsv 文件导入桌面/手机 Anki"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出 Anki</span>
          </button>
        </div>
      </div>

      {/* Deck Scope + Classic Anki Counters */}
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `全部词 (${allCards.length})` },
              { id: 'genz', label: `200 Gen-Z 核心词 (${genzCount})` },
              { id: 'decomposed', label: `释义/例句拆解词 (${decomposedCount})` },
              { id: 'freq2', label: `高频出现 2次+ (${freq2Count})` },
            ] as { id: DeckScope; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setScope(s.id);
                setFlipped(false);
                setPinnedCardId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                scope === s.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Classic Anki New / Learning / Due counters */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="text-sky-500 dark:text-sky-400" title="新卡片">
            新词 <strong>{counts.newCount}</strong>
          </span>
          <span className="text-[#d68088]" title="学习中（短间隔）">
            学习中 <strong>{counts.learningCount}</strong>
          </span>
          <span className="text-[var(--accent)]" title="到期复习">
            待复习 <strong>{counts.dueCount}</strong>
          </span>
          <span className="text-[var(--text-secondary)]" title="间隔 ≥ 4 天">
            已掌握 <strong>{counts.matureCount}</strong>
          </span>
          <button
            type="button"
            onClick={resetProgress}
            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[#d68088] cursor-pointer ml-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>重置</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: ANKI STUDY MODE                                            */}
      {/* ================================================================= */}
      {tab === 'study' && (
        <div className="space-y-4">
          {/* Audio & Session Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-secondary)]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setAccent((a) => (a === 'en-US' ? 'en-GB' : 'en-US'))}
                className="px-2.5 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)] cursor-pointer"
              >
                口音：{accent === 'en-US' ? '美式 (US)' : '英式 (UK)'}
              </button>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={slowSpeech}
                  onChange={(e) => setSlowSpeech(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>0.8x 慢速朗读</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPlay}
                  onChange={(e) => setAutoPlay(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>切卡自动发音</span>
              </label>
            </div>

            <div className="font-mono">
              本次已刷：<strong>{sessionReviewed}</strong> 张 · 快捷键：
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] mx-0.5">Space</kbd>
              翻面 /
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] mx-0.5">1-4</kbd>
              评分 /
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] mx-0.5">R</kbd>
              重读
            </div>
          </div>

          {!currentCard ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-12 text-center space-y-4">
              <Sparkles className="w-10 h-10 mx-auto text-[var(--accent)]" />
              <div className="text-xl font-bold">当前牌组已全部完成今日复习！</div>
              <p className="text-xs text-[var(--text-secondary)]">
                你可以切换其他拆解范围，或前往「全部拆解词表」任意挑选词汇复习。
              </p>
              <button
                type="button"
                onClick={() => setTab('browse')}
                className="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm cursor-pointer"
              >
                浏览全部 {scopedCards.length} 个词
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
              {/* FRONT OR BACK CONTENT */}
              <div className="p-6 sm:p-10">
                {/* Front info ALWAYS rendered (both on Front and kept on Back!) */}
                {renderFrontCore(currentCard, flipped)}

                {!flipped ? (
                  <div className="mt-10 pt-6 border-t border-[var(--border-color)]/60 text-center">
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="px-10 py-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] font-semibold text-sm sm:text-base shadow-xs transition-colors cursor-pointer"
                    >
                      显示背面答案 (Space)
                    </button>
                  </div>
                ) : (
                  /* BACK: Keeps Front info above + appends Chinese Meaning, English Definition, and English Examples */
                  <div className="mt-6 pt-6 border-t border-[var(--border-color)] space-y-4 text-left max-w-3xl mx-auto">
                    {/* Chinese Meaning */}
                    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)] mb-1">
                        中文解释
                      </div>
                      <div className="text-base sm:text-lg font-semibold text-[var(--text-primary)] leading-relaxed">
                        {currentCard.zh}
                      </div>
                    </div>

                    {/* English Definition */}
                    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                        英文解释 (English Definition)
                      </div>
                      <div className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
                        {currentCard.en}
                      </div>
                    </div>

                    {/* English Example Sentences */}
                    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4 space-y-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        英文例句 (原表语境)
                      </div>
                      {currentCard.examples.map((ex, i) => (
                        <div
                          key={`${ex.fromUid}-${i}`}
                          className="flex items-start justify-between gap-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] px-3.5 py-2.5"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="text-sm leading-relaxed text-[var(--text-primary)]">
                              <HighlightedSentence sentence={ex.sentence} highlights={ex.highlights} />
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              出自词条：<span className="font-medium text-[var(--accent)]">{ex.fromTerm}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakEnglish(ex.sentence, accent, slowSpeech)}
                            className="shrink-0 p-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
                            title="朗读例句"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Classic Anki 4-Rating Footer (visible once flipped) */}
              {flipped && (
                <div className="px-6 py-4 bg-[var(--bg-subtle)] border-t border-[var(--border-color)] grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      {
                        rating: 1 as Rating,
                        title: '重来 (Again)',
                        key: '1',
                        cls: 'border-[#d68088]/50 bg-[#d68088]/15 text-[#d68088] hover:bg-[#d68088]/25',
                      },
                      {
                        rating: 2 as Rating,
                        title: '困难 (Hard)',
                        key: '2',
                        cls: 'border-amber-500/45 bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25',
                      },
                      {
                        rating: 3 as Rating,
                        title: '良好 (Good)',
                        key: '3',
                        cls: 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]',
                      },
                      {
                        rating: 4 as Rating,
                        title: '简单 (Easy)',
                        key: '4',
                        cls: 'border-sky-500/45 bg-sky-500/15 text-sky-600 dark:text-sky-300 hover:bg-sky-500/25',
                      },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.rating}
                      type="button"
                      onClick={() => handleRate(btn.rating)}
                      className={`rounded-xl border py-2.5 px-3 text-center transition-colors cursor-pointer ${btn.cls}`}
                    >
                      <div className="text-xs sm:text-sm font-bold">
                        {btn.title}
                      </div>
                      <div className="text-[11px] opacity-85 font-mono mt-0.5">
                        {ratingPreviews[btn.rating].label} · [{btn.key}]
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: FULL DECOMPOSED WORD BROWSER (ALL 1,463 WORDS)             */}
      {/* ================================================================= */}
      {tab === 'browse' && (
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-5 flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 focus-within:border-[var(--accent)]">
              <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索任意拆解词、音标、中英文释义或例句..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
              />
            </div>

            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value as typeof posFilter)}
              className="md:col-span-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs outline-none cursor-pointer"
            >
              <option value="all">全部词性</option>
              <option value="n.">名词 (n.)</option>
              <option value="v.">动词 (v.)</option>
              <option value="adj.">形容词 (adj.)</option>
              <option value="adv.">副词 (adv.)</option>
              <option value="phr.">短语 (phr.)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="md:col-span-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs outline-none cursor-pointer"
            >
              <option value="all">全部进度</option>
              <option value="new">新词</option>
              <option value="learning">学习中</option>
              <option value="review">已进入复习</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="md:col-span-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs outline-none cursor-pointer"
            >
              <option value="default">排序：核心词在前 + A-Z</option>
              <option value="az">排序：全部按 A → Z</option>
              <option value="freq">排序：高频出现优先</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              共匹配 <strong className="text-[var(--text-primary)]">{filteredBrowse.length}</strong> 个拆解词
            </span>
            <span className="font-mono">
              第 {page} / {totalPages} 页
            </span>
          </div>

          {/* Word List */}
          <div className="divide-y divide-[var(--border-color)] border-t border-[var(--border-color)]">
            {pagedBrowse.map((card) => {
              const expanded = Boolean(expandedIds[card.id]);
              const st = sm2Map[card.id];
              const statusLabel = !st || st.status === 'new'
                ? { text: '新词', cls: 'text-sky-500 bg-sky-500/10' }
                : st.status === 'learning'
                  ? { text: '学习中', cls: 'text-[#d68088] bg-[#d68088]/15' }
                  : { text: `${st.intervalDays}天`, cls: 'text-[var(--accent)] bg-[var(--accent-soft)]' };

              return (
                <div key={card.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Audio play */}
                    <button
                      type="button"
                      onClick={() => speakEnglish(card.tts || card.word, accent, slowSpeech)}
                      className="p-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                      title="发音"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Word + IPA + POS */}
                    <button
                      type="button"
                      onClick={() => setExpandedIds((e) => ({ ...e, [card.id]: !e[card.id] }))}
                      className="flex flex-wrap items-baseline gap-2 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="font-bold text-sm sm:text-base text-[var(--text-primary)]">
                        {card.word}
                      </span>
                      <span className="font-mono text-xs text-[var(--text-secondary)]">{card.ipa}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${posBadgeClass(card.pos)}`}>
                        {card.pos}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] truncate max-w-md">
                        {card.zh}
                      </span>
                    </button>

                    {/* Right meta + Jump to Anki card */}
                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      {card.freq > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-mono text-[var(--text-secondary)]">
                          ×{card.freq}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusLabel.cls}`}>
                        {statusLabel.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPinnedCardId(card.id);
                          setFlipped(false);
                          setTab('study');
                        }}
                        className="px-2.5 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[11px] font-medium cursor-pointer"
                      >
                        抽背
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedIds((e) => ({ ...e, [card.id]: !e[card.id] }))}
                        className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="ml-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3.5 space-y-2 text-xs">
                      <div>
                        <span className="font-semibold text-[var(--accent)]">中文解释：</span>
                        <span className="text-[var(--text-primary)]">{card.zh}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--text-secondary)]">英文解释：</span>
                        <span className="text-[var(--text-primary)]">{card.en}</span>
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <div className="font-semibold text-[var(--text-secondary)]">原表英文例句：</div>
                        {card.examples.map((ex, i) => (
                          <div key={i} className="flex items-start justify-between gap-2 text-[var(--text-primary)]">
                            <div>
                              <HighlightedSentence sentence={ex.sentence} highlights={ex.highlights} />{' '}
                              <span className="text-[11px] text-[var(--text-secondary)]">({ex.fromTerm})</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => speakEnglish(ex.sentence, accent, slowSpeech)}
                              className="p-1 text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3 border-t border-[var(--border-color)]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> 上一页
              </button>
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs disabled:opacity-40 cursor-pointer"
              >
                下一页 <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
