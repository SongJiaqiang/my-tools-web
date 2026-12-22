import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Target,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ATTITUDE_META,
  POS_META,
  loadGenZWords,
  parseCustomWordList,
  splitIntoGroups,
  type AttitudeTag,
  type PosBucket,
  type SprintWord,
} from './examVocabData';

type DeckId = 'vol1' | 'vol2' | 'all' | 'custom';
type StageId = 'preprocess' | 'round1' | 'compress' | 'exam';
type CompressRound = 'r2' | 'r3' | 'r4' | 'r5';
type GroupMode = 'category' | 'length';

interface DeckProgress {
  mastered: string[];
  starred: string[];
  misses: Record<string, number>;
  hooks: Record<string, string>;
  customAnchors: Record<string, string[]>;
}

const STORAGE_KEY = 'it-tools-exam-vocab-sprint-v1';
const CUSTOM_DECK_KEY = 'it-tools-exam-vocab-custom-v1';

const EMPTY_PROGRESS: DeckProgress = {
  mastered: [],
  starred: [],
  misses: {},
  hooks: {},
  customAnchors: {},
};

function loadProgressMap(): Record<string, DeckProgress> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/* Highlight anchor keywords inside a definition; optional click-to-toggle custom anchors */
function HighlightedMeaning({
  meaning,
  anchors,
  interactive = false,
  onToggleToken,
  className = '',
}: {
  meaning: string;
  anchors: string[];
  interactive?: boolean;
  onToggleToken?: (token: string) => void;
  className?: string;
}) {
  const anchorSet = useMemo(
    () => new Set(anchors.map((a) => a.toLowerCase())),
    [anchors],
  );

  // Split preserving whitespace and punctuation
  const parts = useMemo(() => meaning.split(/([a-zA-Z0-9'-]+|[\u4e00-\u9fa5]{2,})/g), [meaning]);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (!part) return null;
        const clean = part.trim();
        const isWord = /^[a-zA-Z0-9'-]{2,}$/.test(clean) || /^[\u4e00-\u9fa5]{2,}$/.test(clean);
        const isHit =
          isWord &&
          (anchorSet.has(clean.toLowerCase()) ||
            Array.from(anchorSet).some((a) => a.length >= 2 && clean.toLowerCase().includes(a)));

        if (!isWord) return <React.Fragment key={idx}>{part}</React.Fragment>;

        if (interactive && onToggleToken) {
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleToken(clean);
              }}
              title="点击切换关键词高亮"
              className={`inline rounded px-0.5 transition-colors cursor-pointer ${
                isHit
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold underline decoration-[var(--accent)]/60 underline-offset-2'
                  : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              {part}
            </button>
          );
        }

        if (isHit) {
          return (
            <mark
              key={idx}
              className="rounded px-1 py-0.5 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
            >
              {part}
            </mark>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}

const SAMPLE_CUSTOM_TEXT = `Cap | A lie, exaggeration, or false claim | noun | 撒谎、吹牛
No cap | No lie; seriously; for real | phrase | 没骗人、说真的
FOMO | Fear of missing out on an exciting event | noun | 错失恐惧症
JOMO | Joy of missing out; feeling happy skipping plans | noun | 错失愉悦感（享受独处）
Soft launch | Subtly hinting at a new relationship on social media | verb/noun | 含蓄暗示官宣
Hard launch | Officially and openly revealing a new relationship | verb/noun | 高调正式官宣`;

export function ExamVocabSprintTool() {
  const { locale, notify } = useApp();

  const [allGenZ, setAllGenZ] = useState<SprintWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [deck, setDeck] = useState<DeckId>('vol1');
  const [customRaw, setCustomRaw] = useState<string>(() => {
    return localStorage.getItem(CUSTOM_DECK_KEY) || SAMPLE_CUSTOM_TEXT;
  });
  const [showImport, setShowImport] = useState(false);

  const [stage, setStage] = useState<StageId>('preprocess');
  const [groupMode, setGroupMode] = useState<GroupMode>('category');
  const [activeGroupIdx, setActiveGroupIdx] = useState(0);
  // Global toggle for Chinese definitions: HIDDEN by default
  const [showZh, setShowZh] = useState(false);

  const [progressMap, setProgressMap] = useState<Record<string, DeckProgress>>(loadProgressMap);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progressMap));
  }, [progressMap]);

  useEffect(() => {
    loadGenZWords()
      .then((words) => {
        setAllGenZ(words);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
  }, []);

  const customWords = useMemo(() => parseCustomWordList(customRaw), [customRaw]);

  const deckWords = useMemo(() => {
    if (deck === 'vol1') return allGenZ.filter((w) => w.vol === 1);
    if (deck === 'vol2') return allGenZ.filter((w) => w.vol === 2);
    if (deck === 'all') return allGenZ;
    return customWords;
  }, [deck, allGenZ, customWords]);

  const groups = useMemo(
    () => splitIntoGroups(deckWords, groupMode, deck === 'all' ? 10 : 5),
    [deckWords, groupMode, deck],
  );

  useEffect(() => {
    if (activeGroupIdx >= groups.length) setActiveGroupIdx(0);
  }, [groups.length, activeGroupIdx]);

  const progress: DeckProgress = progressMap[deck] || EMPTY_PROGRESS;

  const updateProgress = useCallback(
    (updater: (prev: DeckProgress) => DeckProgress) => {
      setProgressMap((all) => ({
        ...all,
        [deck]: updater(all[deck] || EMPTY_PROGRESS),
      }));
    },
    [deck],
  );

  const masteredSet = useMemo(() => new Set(progress.mastered), [progress.mastered]);
  const starredSet = useMemo(() => new Set(progress.starred), [progress.starred]);

  const toggleMastered = useCallback(
    (id: string, force?: boolean) => {
      updateProgress((prev) => {
        const exists = prev.mastered.includes(id);
        const shouldAdd = force !== undefined ? force : !exists;
        return {
          ...prev,
          mastered: shouldAdd
            ? exists
              ? prev.mastered
              : [...prev.mastered, id]
            : prev.mastered.filter((x) => x !== id),
        };
      });
    },
    [updateProgress],
  );

  const toggleStarred = useCallback(
    (id: string, force?: boolean) => {
      updateProgress((prev) => {
        const exists = prev.starred.includes(id);
        const shouldAdd = force !== undefined ? force : !exists;
        return {
          ...prev,
          starred: shouldAdd
            ? exists
              ? prev.starred
              : [...prev.starred, id]
            : prev.starred.filter((x) => x !== id),
        };
      });
    },
    [updateProgress],
  );

  const recordMiss = useCallback(
    (id: string) => {
      updateProgress((prev) => ({
        ...prev,
        mastered: prev.mastered.filter((x) => x !== id),
        misses: { ...prev.misses, [id]: (prev.misses[id] || 0) + 1 },
      }));
    },
    [updateProgress],
  );

  const setHook = useCallback(
    (id: string, text: string) => {
      updateProgress((prev) => ({
        ...prev,
        hooks: { ...prev.hooks, [id]: text },
      }));
    },
    [updateProgress],
  );

  const toggleAnchor = useCallback(
    (word: SprintWord, token: string) => {
      updateProgress((prev) => {
        const cur = prev.customAnchors[word.id] ?? word.autoKeywords;
        const low = token.toLowerCase();
        const exists = cur.some((t) => t.toLowerCase() === low);
        const next = exists
          ? cur.filter((t) => t.toLowerCase() !== low)
          : [...cur, token];
        return {
          ...prev,
          customAnchors: { ...prev.customAnchors, [word.id]: next },
        };
      });
    },
    [updateProgress],
  );

  const getAnchors = useCallback(
    (word: SprintWord) => progress.customAnchors[word.id] ?? word.autoKeywords,
    [progress.customAnchors],
  );

  const hardPool = useMemo(() => {
    return deckWords.filter(
      (w) => !masteredSet.has(w.id) && (starredSet.has(w.id) || (progress.misses[w.id] || 0) > 0),
    );
  }, [deckWords, masteredSet, starredSet, progress.misses]);

  const stubbornPool = useMemo(() => {
    const scored = deckWords
      .filter((w) => !masteredSet.has(w.id) || starredSet.has(w.id) || (progress.misses[w.id] || 0) > 0)
      .map((w) => ({
        word: w,
        score: (progress.misses[w.id] || 0) * 3 + (starredSet.has(w.id) ? 2 : 0) + (masteredSet.has(w.id) ? -2 : 1),
      }))
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 25).map((s) => s.word);
  }, [deckWords, masteredSet, starredSet, progress.misses]);

  const hooksCount = useMemo(
    () => Object.values(progress.hooks).filter((v) => v && v.trim().length > 0).length,
    [progress.hooks],
  );

  /* ==================== STAGE 1: PREPROCESS STATE ==================== */
  const [maskWords, setMaskWords] = useState(false);
  const [peekedIds, setPeekedIds] = useState<Record<string, boolean>>({});
  const [posFilter, setPosFilter] = useState<PosBucket | 'all'>('all');
  const [attitudeFilter, setAttitudeFilter] = useState<AttitudeTag | 'all'>('all');
  const [onlyHardFilter, setOnlyHardFilter] = useState(false);

  const preprocessWords = useMemo(() => {
    const base = groups[activeGroupIdx]?.words || [];
    return base.filter((w) => {
      if (posFilter !== 'all' && w.posBucket !== posFilter) return false;
      if (attitudeFilter !== 'all' && w.attitude !== attitudeFilter) return false;
      if (onlyHardFilter && !starredSet.has(w.id) && !(progress.misses[w.id] > 0)) return false;
      return true;
    });
  }, [groups, activeGroupIdx, posFilter, attitudeFilter, onlyHardFilter, starredSet, progress.misses]);

  /* ==================== STAGE 2: ROUND 1 SPRINT STATE ==================== */
  const [r1Idx, setR1Idx] = useState(0);
  const [r1TimerSec, setR1TimerSec] = useState(9 * 60);
  const [r1TimerRunning, setR1TimerRunning] = useState(false);

  const r1Words = groups[activeGroupIdx]?.words || [];
  const r1Current = r1Words[Math.min(r1Idx, Math.max(0, r1Words.length - 1))];

  useEffect(() => {
    setR1Idx(0);
    setR1TimerSec(9 * 60);
    setR1TimerRunning(false);
  }, [activeGroupIdx, deck, groupMode]);

  useEffect(() => {
    if (!r1TimerRunning) return;
    const id = setInterval(() => {
      setR1TimerSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [r1TimerRunning]);

  /* ==================== STAGE 3: COMPRESSED REVIEW (ROUNDS 2-5) ==================== */
  const [cRound, setCRound] = useState<CompressRound>('r2');
  const [cDeck, setCDeck] = useState<SprintWord[]>([]);
  const [cIdx, setCIdx] = useState(0);
  const [cRevealed, setCRevealed] = useState(false);
  const [cShowHookHint, setCShowHookHint] = useState(true);
  const [cFiveSecLeft, setCFiveSecLeft] = useState(5.0);
  const [cScopeAll, setCScopeAll] = useState(false);

  const buildCompressQueue = useCallback(
    (round: CompressRound, scopeAll: boolean) => {
      let pool: SprintWord[] = [];
      if (round === 'r2') {
        const src = scopeAll ? deckWords : groups[activeGroupIdx]?.words || [];
        pool = src.filter((w) => !masteredSet.has(w.id));
      } else if (round === 'r3') {
        pool = hardPool.length > 0 ? shuffleArray(hardPool) : [];
      } else if (round === 'r4') {
        const unmastered = deckWords.filter((w) => !masteredSet.has(w.id));
        pool = shuffleArray(unmastered.length > 0 ? unmastered : deckWords);
      } else {
        pool = stubbornPool;
      }
      setCDeck(pool);
      setCIdx(0);
      setCRevealed(false);
      setCFiveSecLeft(5.0);
    },
    [deckWords, groups, activeGroupIdx, masteredSet, hardPool, stubbornPool],
  );

  useEffect(() => {
    if (stage === 'compress') {
      buildCompressQueue(cRound, cScopeAll);
    }
  }, [stage, cRound, cScopeAll, activeGroupIdx, deck]);

  // 5-second sprint countdown bar in Round 3
  useEffect(() => {
    if (stage !== 'compress' || cRound !== 'r3' || cRevealed || !cDeck[cIdx]) return;
    setCFiveSecLeft(5.0);
    const id = setInterval(() => {
      setCFiveSecLeft((prev) => {
        if (prev <= 0.1) {
          setCRevealed(true);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => clearInterval(id);
  }, [stage, cRound, cIdx, cRevealed, cDeck.length]);

  const cCurrent = cDeck[cIdx];

  const handleCompressPass = useCallback(() => {
    if (!cCurrent) return;
    toggleMastered(cCurrent.id, true);
    setCRevealed(false);
    setCIdx((i) => i + 1);
  }, [cCurrent, toggleMastered]);

  const handleCompressMiss = useCallback(() => {
    if (!cCurrent) return;
    recordMiss(cCurrent.id);
    toggleStarred(cCurrent.id, true);
    setCRevealed(false);
    setCIdx((i) => i + 1);
  }, [cCurrent, recordMiss, toggleStarred]);

  /* ==================== STAGE 4: EXAM SIMULATOR ==================== */
  const [examMode, setExamMode] = useState<'mcq' | 'bank'>('mcq');
  const [examPoolScope, setExamPoolScope] = useState<'all' | 'group' | 'hard'>('all');

  // MCQ State
  const [mcqQueue, setMcqQueue] = useState<SprintWord[]>([]);
  const [mcqIdx, setMcqIdx] = useState(0);
  const [mcqOptions, setMcqOptions] = useState<SprintWord[]>([]);
  const [mcqPicked, setMcqPicked] = useState<string | null>(null);
  const [mcqScore, setMcqScore] = useState({ right: 0, total: 0 });
  const [helperStep1Pos, setHelperStep1Pos] = useState(false);
  const [helperStep2Anchor, setHelperStep2Anchor] = useState(false);
  const [helperStep3Elim, setHelperStep3Elim] = useState<string[]>([]);

  // Word Bank Matching State (8 items per round!)
  const [bankItems, setBankItems] = useState<SprintWord[]>([]);
  const [bankChoices, setBankChoices] = useState<SprintWord[]>([]);
  const [bankAnswers, setBankAnswers] = useState<Record<string, string>>({});
  const [bankActiveSlot, setBankActiveSlot] = useState<string | null>(null);
  const [bankMasked, setBankMasked] = useState(false);
  const [bankSubmitted, setBankSubmitted] = useState(false);

  const examSourceWords = useMemo(() => {
    if (examPoolScope === 'group') return groups[activeGroupIdx]?.words || [];
    if (examPoolScope === 'hard') return hardPool.length >= 4 ? hardPool : deckWords;
    return deckWords;
  }, [examPoolScope, groups, activeGroupIdx, hardPool, deckWords]);

  const generateMcqOptions = useCallback(
    (target: SprintWord, pool: SprintWord[]) => {
      const others = pool.filter((w) => w.id !== target.id);
      const samePos = shuffleArray(others.filter((w) => w.posBucket === target.posBucket));
      const diffPos = shuffleArray(others.filter((w) => w.posBucket !== target.posBucket));
      // Mix 1 same-POS distractor + 2 cross-POS distractors so Step-1 POS elimination genuinely works!
      const distractors: SprintWord[] = [];
      if (samePos[0]) distractors.push(samePos[0]);
      for (const d of diffPos) {
        if (distractors.length >= 3) break;
        distractors.push(d);
      }
      for (const d of samePos.slice(1)) {
        if (distractors.length >= 3) break;
        distractors.push(d);
      }
      return shuffleArray([target, ...distractors]);
    },
    [],
  );

  const startMcq = useCallback(() => {
    const q = shuffleArray(examSourceWords).slice(0, 20);
    setMcqQueue(q);
    setMcqIdx(0);
    setMcqPicked(null);
    setMcqScore({ right: 0, total: 0 });
    setHelperStep1Pos(false);
    setHelperStep2Anchor(false);
    setHelperStep3Elim([]);
    if (q[0]) setMcqOptions(generateMcqOptions(q[0], deckWords));
  }, [examSourceWords, deckWords, generateMcqOptions]);

  const startBank = useCallback(() => {
    const batch = shuffleArray(examSourceWords).slice(0, Math.min(8, examSourceWords.length));
    setBankItems(batch);
    setBankChoices(shuffleArray(batch));
    setBankAnswers({});
    setBankActiveSlot(batch[0]?.id || null);
    setBankSubmitted(false);
  }, [examSourceWords]);

  useEffect(() => {
    if (stage === 'exam' && deckWords.length > 0) {
      if (examMode === 'mcq') startMcq();
      else startBank();
    }
  }, [stage, examMode, examPoolScope, activeGroupIdx, deck, deckWords.length]);

  const mcqCurrent = mcqQueue[mcqIdx];

  const handleMcqPick = useCallback(
    (optId: string) => {
      if (!mcqCurrent || mcqPicked) return;
      setMcqPicked(optId);
      const correct = optId === mcqCurrent.id;
      setMcqScore((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }));
      if (!correct) {
        recordMiss(mcqCurrent.id);
      }
    },
    [mcqCurrent, mcqPicked, recordMiss],
  );

  const nextMcq = useCallback(() => {
    const nextIdx = mcqIdx + 1;
    setMcqIdx(nextIdx);
    setMcqPicked(null);
    setHelperStep1Pos(false);
    setHelperStep2Anchor(false);
    setHelperStep3Elim([]);
    if (mcqQueue[nextIdx]) {
      setMcqOptions(generateMcqOptions(mcqQueue[nextIdx], deckWords));
    }
  }, [mcqIdx, mcqQueue, deckWords, generateMcqOptions]);

  const activateStep3 = () => {
    if (!mcqCurrent || helperStep3Elim.length > 0) return;
    const wrongIds = shuffleArray(mcqOptions.filter((o) => o.id !== mcqCurrent.id).map((o) => o.id));
    setHelperStep3Elim(wrongIds.slice(0, 2));
  };

  /* Keyboard shortcuts for ultra-fast cramming */
  const hookInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (stage === 'round1' && r1Current) {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          setR1Idx((i) => (i + 1 < r1Words.length ? i + 1 : 0));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setR1Idx((i) => (i > 0 ? i - 1 : r1Words.length - 1));
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          toggleStarred(r1Current.id, true);
          setR1Idx((i) => (i + 1 < r1Words.length ? i + 1 : i));
        } else if (e.key.toLowerCase() === 'h') {
          e.preventDefault();
          hookInputRef.current?.focus();
        }
      } else if (stage === 'compress' && cCurrent) {
        if (e.key === ' ') {
          e.preventDefault();
          setCRevealed((v) => !v);
        } else if (cRevealed && (e.key === '1' || e.key === 'ArrowRight')) {
          e.preventDefault();
          handleCompressPass();
        } else if (cRevealed && (e.key === '2' || e.key === 'ArrowLeft')) {
          e.preventDefault();
          handleCompressMiss();
        }
      } else if (stage === 'exam' && examMode === 'mcq' && mcqCurrent) {
        if (!mcqPicked && ['1', '2', '3', '4'].includes(e.key)) {
          const opt = mcqOptions[Number(e.key) - 1];
          if (opt) handleMcqPick(opt.id);
        } else if (mcqPicked && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) {
          e.preventDefault();
          nextMcq();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    stage,
    r1Current,
    r1Words.length,
    toggleStarred,
    cCurrent,
    cRevealed,
    handleCompressPass,
    handleCompressMiss,
    examMode,
    mcqCurrent,
    mcqPicked,
    mcqOptions,
    handleMcqPick,
    nextMcq,
  ]);

  const handleSaveCustom = () => {
    const parsed = parseCustomWordList(customRaw);
    if (!parsed.length) {
      notify(locale === 'zh' ? '未能解析出词汇，请用“词 | 释义 | 词性”格式' : 'No words parsed. Use "Word | Meaning | POS"', 'error');
      return;
    }
    localStorage.setItem(CUSTOM_DECK_KEY, customRaw);
    setDeck('custom');
    setShowImport(false);
    notify(locale === 'zh' ? `已导入 ${parsed.length} 个词汇并拆分为 5 组` : `Imported ${parsed.length} words`, 'success');
  };

  const resetCurrentDeckProgress = () => {
    setProgressMap((all) => ({ ...all, [deck]: EMPTY_PROGRESS }));
    notify(locale === 'zh' ? '已重置当前词表学习记录' : 'Progress reset for current deck', 'info');
  };

  const bankGrade = useMemo(() => {
    if (!bankSubmitted) return null;
    let correct = 0;
    for (const item of bankItems) {
      if (bankAnswers[item.id] === item.id) correct++;
    }
    return { correct, total: bankItems.length };
  }, [bankSubmitted, bankItems, bankAnswers]);

  const handleSubmitBank = () => {
    setBankSubmitted(true);
    for (const item of bankItems) {
      if (bankAnswers[item.id] !== item.id) {
        recordMiss(item.id);
      }
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-20 text-center text-sm text-[var(--text-secondary)]">
        {locale === 'zh' ? '正在加载词汇库...' : 'Loading vocabulary deck...'}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center text-sm text-red-500">
        {loadError}
      </div>
    );
  }

  const masteredPct = deckWords.length
    ? Math.round((deckWords.filter((w) => masteredSet.has(w.id)).length / deckWords.length) * 100)
    : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header + Strategy Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] mb-2">
            <Zap className="w-3.5 h-3.5" />
            <span>{locale === 'zh' ? '考前 2.5–3.5h 极限冲刺 · 只练「释义 ↔ 词形」单向识别' : '1-Day Exam Sprint · Meaning → Word Recognition'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {locale === 'zh' ? '考前释义选词冲刺' : 'Exam Vocab Sprint'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            {locale === 'zh'
              ? '砍掉拼写、音标、词族与精读，按「预处理分组 → 高频快刷建钩子 → 4轮压缩复习 → 反向词库模拟」四步直击选词填空高分。'
              : 'Drop spelling & phonetics. Master 100+ words in 4 rapid stages: Pre-process → Hook Sprint → 4-Round Compression → Exam Simulator.'}
          </p>
        </div>

        {/* Deck Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'vol1', label: 'Gen-Z Vol 1 (100)' },
              { id: 'vol2', label: 'Gen-Z Vol 2 (100)' },
              { id: 'all', label: locale === 'zh' ? '全部 (200)' : 'All (200)' },
              { id: 'custom', label: locale === 'zh' ? `自定义 (${customWords.length})` : `Custom (${customWords.length})` },
            ] as { id: DeckId; label: string }[]
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDeck(d.id);
                if (d.id === 'custom' && customWords.length === 0) setShowImport(true);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                deck === d.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]'
              }`}
            >
              {d.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{locale === 'zh' ? '导入词表' : 'Import'}</span>
          </button>
        </div>
      </div>

      {/* Custom Import Drawer */}
      {showImport && (
        <div className="rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">
              {locale === 'zh' ? '粘贴自定义词表（每行一词，支持 |、Tab 或 - 分隔）' : 'Paste custom word list (Word | Meaning | POS)'}
            </div>
            <button type="button" onClick={() => setShowImport(false)} className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            rows={6}
            value={customRaw}
            onChange={(e) => setCustomRaw(e.target.value)}
            placeholder="Word | 英文释义 | 词性(可选) | 中文释义(可选)"
            className="w-full rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3 text-xs font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">
              {locale === 'zh' ? `当前可解析 ${customWords.length} 词，自动拆为 5 组并提取释义锚点` : `Parsed ${customWords.length} words`}
            </span>
            <button
              type="button"
              onClick={handleSaveCustom}
              className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {locale === 'zh' ? '保存并切换到此词表' : 'Save & Use Deck'}
            </button>
          </div>
        </div>
      )}

      {/* Live Progress Dashboard Bar */}
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
              {locale === 'zh' ? '已划掉掌握' : 'Crossed off'}:{' '}
              <strong className="font-mono text-[var(--accent)]">
                {deckWords.filter((w) => masteredSet.has(w.id)).length} / {deckWords.length}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              {locale === 'zh' ? '星号/错词池' : 'Hard pool'}:{' '}
              <strong className="font-mono text-amber-500 dark:text-amber-300">{hardPool.length}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Lightbulb className="w-4 h-4 text-[var(--accent)]" />
              {locale === 'zh' ? '记忆钩子' : 'Hooks'}:{' '}
              <strong className="font-mono">{hooksCount}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Global Chinese Meaning Toggle (Default OFF) */}
            <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] cursor-pointer select-none text-xs">
              <button
                type="button"
                role="switch"
                aria-checked={showZh}
                onClick={() => setShowZh((v) => !v)}
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  showZh ? 'bg-[var(--accent)]' : 'bg-[#6f908a]/40 dark:bg-[#3c635f]/60'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                    showZh ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span className={showZh ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-secondary)]'}>
                {locale === 'zh' ? '中文释义' : 'Chinese Meaning'}
              </span>
            </label>

            <button
              type="button"
              onClick={resetCurrentDeckProgress}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--rose)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{locale === 'zh' ? '重置本词表进度' : 'Reset progress'}</span>
            </button>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300 rounded-full"
            style={{ width: `${masteredPct}%` }}
          />
        </div>
      </div>

      {/* 4-Stage Navigation Stepper */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            {
              id: 'preprocess',
              step: 'STEP 1',
              time: '15–20m',
              zh: '预处理 · 精简词表',
              en: 'Pre-process & Groups',
              subZh: '标词性 · 划锚点 · 拆5组',
            },
            {
              id: 'round1',
              step: 'STEP 2',
              time: '45m',
              zh: '第1轮 · 高频快刷',
              en: 'Round 1 Hook Sprint',
              subZh: '8-9m/组 · 建钩子 · 标星',
            },
            {
              id: 'compress',
              step: 'STEP 3',
              time: '60–75m',
              zh: '第2–5轮 · 压缩复习',
              en: '4-Round Compression',
              subZh: '遮词划掉 · 5秒刷错 · 睡前25词',
            },
            {
              id: 'exam',
              step: 'STEP 4',
              time: '30m + 15m',
              zh: '考前模拟 · 选词填空',
              en: 'Exam Simulator',
              subZh: '反向选词 · 词库遮挡 · 三步法',
            },
          ] as const
        ).map((s) => {
          const active = stage === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStage(s.id)}
              className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs'
                  : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className={active ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-secondary)]'}>
                  {s.step}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  {s.time}
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'zh' ? s.zh : s.en}
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] truncate">
                {s.subZh}
              </div>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* STAGE 1: PRE-PROCESS & STRIPPED-DOWN 5-GROUP TABLE                */}
      {/* ================================================================= */}
      {stage === 'preprocess' && (
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          {/* Group Tabs + Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {groups.map((g) => {
                const gMastered = g.words.filter((w) => masteredSet.has(w.id)).length;
                return (
                  <button
                    key={g.index}
                    type="button"
                    onClick={() => setActiveGroupIdx(g.index)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      activeGroupIdx === g.index
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {locale === 'zh' ? g.label.zh : g.label.en}{' '}
                    <span className="opacity-75 font-mono">
                      ({gMastered}/{g.words.length})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGroupMode((m) => (m === 'category' ? 'length' : 'category'))}
                className="px-2.5 py-1.5 rounded-md text-xs border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] cursor-pointer"
              >
                {groupMode === 'category'
                  ? locale === 'zh'
                    ? '分组：原分类'
                    : 'Split: Category'
                  : locale === 'zh'
                    ? '分组：按词长'
                    : 'Split: Length'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMaskWords((v) => !v);
                  setPeekedIds({});
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  maskWords
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                {maskWords ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{maskWords ? (locale === 'zh' ? '显示全部词形' : 'Show Words') : locale === 'zh' ? '遮挡词形自测' : 'Mask Words'}</span>
              </button>
            </div>
          </div>

          {/* POS Filter, 4-Symbol Attitude Filter & Hard-Only Filter */}
          <div className="space-y-2 pb-2.5 border-b border-[var(--border-color)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPosFilter('all')}
                  className={`px-2.5 py-1 rounded-full text-xs cursor-pointer ${
                    posFilter === 'all'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {locale === 'zh' ? '全部词性' : 'All POS'}
                </button>
                {(Object.keys(POS_META) as PosBucket[]).map((pk) => (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => setPosFilter(pk)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                      posFilter === pk
                        ? POS_META[pk].badgeClass + ' font-semibold'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {POS_META[pk].short} {locale === 'zh' ? POS_META[pk].zh : POS_META[pk].en}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setOnlyHardFilter((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs cursor-pointer ${
                  onlyHardFilter
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-500 dark:text-amber-300 font-medium'
                    : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                }`}
              >
                <Star className="w-3 h-3" />
                <span>{locale === 'zh' ? '只看星号/错词' : 'Starred / Missed'}</span>
              </button>
            </div>

            {/* 4-Symbol Attitude Filter Bar: 👍 👎 😐 🤝 */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAttitudeFilter('all')}
                  className={`px-2.5 py-1 rounded-full text-xs cursor-pointer ${
                    attitudeFilter === 'all'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {locale === 'zh' ? '全部态度符号' : 'All Signals'}
                </button>
                {(['pos', 'neg', 'neu', 'agr'] as AttitudeTag[]).map((ak) => (
                  <button
                    key={ak}
                    type="button"
                    onClick={() => setAttitudeFilter(ak)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                      attitudeFilter === ak
                        ? ATTITUDE_META[ak].cls + ' font-semibold'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {ATTITUDE_META[ak].emoji} {ATTITUDE_META[ak].zh}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline text-[11px] text-[var(--text-secondary)]">
                {locale === 'zh' ? '点击释义中的词可自定义高亮锚点' : 'Click any word in a meaning to toggle highlight'}
              </span>
            </div>
          </div>

          {/* Stripped-Down High-Density Table */}
          <div className="divide-y divide-[var(--border-color)]">
            {preprocessWords.map((w, idx) => {
              const isMastered = masteredSet.has(w.id);
              const isStar = starredSet.has(w.id);
              const isMasked = maskWords && !peekedIds[w.id];
              const pos = POS_META[w.posBucket];
              const att = ATTITUDE_META[w.attitude];

              return (
                <div
                  key={w.id}
                  className={`py-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center transition-opacity ${
                    isMastered ? 'opacity-50' : ''
                  }`}
                >
                  {/* POS + Attitude Symbol + Index */}
                  <div className="md:col-span-2 flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-[var(--text-secondary)] w-5">
                      {idx + 1}.
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[11px] font-mono font-semibold ${pos.badgeClass}`}
                    >
                      {pos.short}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-xs leading-none ${att.cls}`}
                      title={`${att.emoji} ${att.zh}`}
                    >
                      {att.emoji}
                    </span>
                  </div>

                  {/* Core Definition with Interactive Anchor Keywords + Optional ZH Meaning */}
                  <div className="md:col-span-5 space-y-1">
                    <div className="text-sm leading-snug text-[var(--text-primary)]">
                      <HighlightedMeaning
                        meaning={w.meaning}
                        anchors={getAnchors(w)}
                        interactive
                        onToggleToken={(tok) => toggleAnchor(w, tok)}
                      />
                    </div>
                    {showZh && w.zhMeaning && (
                      <div className="text-xs text-[var(--text-secondary)]">
                        中：{w.zhMeaning}
                      </div>
                    )}
                    {w.pairHint && (
                      <div className="text-[11px] text-[var(--accent)] font-medium">
                        🔗 {w.pairHint}
                      </div>
                    )}
                  </div>

                  {/* Word / Phrase (Mask-able!) */}
                  <div className="md:col-span-3">
                    {isMasked ? (
                      <button
                        type="button"
                        onClick={() => setPeekedIds((p) => ({ ...p, [w.id]: true }))}
                        className="w-full text-left px-3 py-1.5 rounded-md border border-dashed border-[var(--accent)]/50 bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] cursor-pointer select-none"
                      >
                        {locale === 'zh' ? '点击揭晓词形...' : 'Click to reveal...'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          maskWords && setPeekedIds((p) => ({ ...p, [w.id]: false }))
                        }
                        className={`text-left font-bold text-[15px] tracking-tight ${
                          isMastered ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
                        } ${maskWords ? 'cursor-pointer' : ''}`}
                      >
                        {w.term}
                      </button>
                    )}
                    {/* Inline hook input */}
                    <input
                      type="text"
                      value={progress.hooks[w.id] || ''}
                      onChange={(e) => setHook(w.id, e.target.value)}
                      placeholder={locale === 'zh' ? '+ 写一个记忆钩子（谐音/联想）' : '+ Add quick memory hook'}
                      className="mt-1 w-full bg-transparent text-[11px] text-[var(--text-secondary)] placeholder:text-[var(--text-secondary)]/45 border-b border-transparent focus:border-[var(--accent)] outline-none py-0.5"
                    />
                  </div>

                  {/* Actions: Star & Cross-off */}
                  <div className="md:col-span-2 flex items-center md:justify-end gap-1.5">
                    {(progress.misses[w.id] || 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#d68088]/15 text-[#d68088] text-[10px] font-mono">
                        ×{progress.misses[w.id]}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleStarred(w.id)}
                      title={locale === 'zh' ? '标星难词' : 'Star hard word'}
                      className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                        isStar
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-400'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:text-amber-400'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isStar ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMastered(w.id)}
                      title={locale === 'zh' ? '划掉（已掌握）' : 'Cross off (Mastered)'}
                      className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                        isMastered
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent)]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 flex justify-end">
            <button
              type="button"
              onClick={() => setStage('round1')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <span>{locale === 'zh' ? '进入第 1 轮高频快刷 →' : 'Start Round 1 Sprint →'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: ROUND 1 HIGH-FREQUENCY SPRINT (8-9 min / group)          */}
      {/* ================================================================= */}
      {stage === 'round1' && (
        <div className="space-y-4">
          {/* Group selector + 9-min timer */}
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {groups.map((g) => (
                <button
                  key={g.index}
                  type="button"
                  onClick={() => setActiveGroupIdx(g.index)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    activeGroupIdx === g.index
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {locale === 'zh' ? `第 ${g.index + 1} 组 (${g.words.length})` : `Group ${g.index + 1}`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-sm font-bold ${
                  r1TimerSec < 60
                    ? 'border-[#d68088] bg-[#d68088]/15 text-[#d68088]'
                    : 'border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--accent)]'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatTimer(r1TimerSec)}</span>
              </div>
              <button
                type="button"
                onClick={() => setR1TimerRunning((v) => !v)}
                className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] cursor-pointer"
                title={r1TimerRunning ? '暂停' : '开始 9 分钟组计时'}
              >
                {r1TimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setR1TimerSec(9 * 60);
                  setR1TimerRunning(false);
                }}
                className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] cursor-pointer"
                title="重置 9 分钟"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {r1Current && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
              {/* Top Meta */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded border font-mono font-semibold ${
                      POS_META[r1Current.posBucket].badgeClass
                    }`}
                  >
                    {POS_META[r1Current.posBucket].short} {POS_META[r1Current.posBucket].zh}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded border font-medium ${
                      ATTITUDE_META[r1Current.attitude].cls
                    }`}
                  >
                    {ATTITUDE_META[r1Current.attitude].emoji} {ATTITUDE_META[r1Current.attitude].zh}
                  </span>
                </div>
                <span className="font-mono text-[var(--text-secondary)]">
                  {r1Idx + 1} / {r1Words.length}
                </span>
              </div>

              {/* Eye flow: Meaning Keywords -> Word Form */}
              <div className="text-center space-y-5 py-4">
                <div className="text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  {locale === 'zh' ? '① 先扫核心释义锚点' : '1. Core Meaning Anchor'}
                </div>
                <div className="text-xl sm:text-2xl font-medium leading-relaxed max-w-2xl mx-auto">
                  <HighlightedMeaning
                    meaning={r1Current.meaning}
                    anchors={getAnchors(r1Current)}
                  />
                </div>
                {showZh && r1Current.zhMeaning && (
                  <div className="inline-block px-3.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm text-[var(--text-secondary)]">
                    中文释义：{r1Current.zhMeaning}
                  </div>
                )}

                <div className="flex items-center justify-center gap-3 text-[var(--text-secondary)]/50">
                  <div className="h-[1px] w-16 bg-[var(--border-color)]" />
                  <span className="text-xs font-mono">↓ 映入词形 ↓</span>
                  <div className="h-[1px] w-16 bg-[var(--border-color)]" />
                </div>

                <div className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--accent)]">
                  {r1Current.term}
                </div>
              </div>

              {/* Auto Antonym / Pair Hook */}
              {r1Current.pairHint && (
                <div className="max-w-xl mx-auto rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-[var(--accent)]">
                  🔗 {r1Current.pairHint}
                </div>
              )}

              {/* 1-Line Memory Hook Input */}
              <div className="max-w-xl mx-auto">
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 focus-within:border-[var(--accent)]">
                  <Lightbulb className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <input
                    ref={hookInputRef}
                    type="text"
                    value={progress.hooks[r1Current.id] || ''}
                    onChange={(e) => setHook(r1Current.id, e.target.value)}
                    placeholder={
                      locale === 'zh'
                        ? '只建一个记忆钩子（谐音/熟词联想/反义词），按 H 聚焦...'
                        : 'Add 1 quick memory hook (mnemonic / pair), press H...'
                    }
                    className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
                  />
                </div>
              </div>

              {/* Ultra-fast Action Row */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setR1Idx((i) => (i > 0 ? i - 1 : r1Words.length - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-sm hover:border-[var(--accent)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{locale === 'zh' ? '上一词' : 'Prev'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleStarred(r1Current.id, true);
                    if (r1Idx + 1 < r1Words.length) setR1Idx(r1Idx + 1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                    starredSet.has(r1Current.id)
                      ? 'border-amber-400 bg-amber-400/20 text-amber-400'
                      : 'border-amber-400/50 bg-amber-400/10 text-amber-500 dark:text-amber-300 hover:bg-amber-400/20'
                  }`}
                >
                  <Star className={`w-4 h-4 ${starredSet.has(r1Current.id) ? 'fill-current' : ''}`} />
                  <span>{locale === 'zh' ? '没钩子？标星跳过 (S)' : 'Star & Skip (S)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (r1Idx + 1 < r1Words.length) {
                      setR1Idx(r1Idx + 1);
                    } else if (activeGroupIdx + 1 < groups.length) {
                      setActiveGroupIdx(activeGroupIdx + 1);
                      notify(`第 ${activeGroupIdx + 1} 组快刷完成，切换至第 ${activeGroupIdx + 2} 组！`, 'success');
                    } else {
                      setStage('compress');
                      notify('5 组第一轮快刷全部完成！进入第 2 轮遮词报词！', 'success');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] text-sm font-semibold cursor-pointer"
                >
                  <span>
                    {r1Idx + 1 < r1Words.length
                      ? locale === 'zh'
                        ? '记住了，下一词 (Space)'
                        : 'Next (Space)'
                      : activeGroupIdx + 1 < groups.length
                        ? locale === 'zh'
                          ? '完成本组 → 下一组'
                          : 'Next Group →'
                        : locale === 'zh'
                          ? '全部刷完 → 第 2 轮复习'
                          : 'Go to Round 2 →'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 3: ROUNDS 2–5 COMPRESSED REVIEW                             */}
      {/* ================================================================= */}
      {stage === 'compress' && (
        <div className="space-y-4">
          {/* Round 2 / 3 / 4 / 5 Selector */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                { id: 'r2', title: '第 2 轮 · 遮词报词', desc: '看释义报词，做对直接划掉' },
                { id: 'r3', title: `第 3 轮 · 5秒刷错 (${hardPool.length})`, desc: '仅刷星号与错词，每词 ≤ 5秒' },
                { id: 'r4', title: '第 4 轮 · 5组全打乱', desc: '晚饭后跨组乱序盲测' },
                { id: 'r5', title: `第 5 轮 · 睡前顽固 (${stubbornPool.length})`, desc: '只看最顽固 15–25 词' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setCRound(r.id)}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                  cRound === r.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50'
                }`}
              >
                <div className={`text-xs font-bold ${cRound === r.id ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}`}>
                  {r.title}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{r.desc}</div>
              </button>
            ))}
          </div>

          {/* Round Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {cRound === 'r2' && (
                <>
                  <button
                    type="button"
                    onClick={() => setCScopeAll((v) => !v)}
                    className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {cScopeAll ? '范围：全部 5 组' : `范围：仅第 ${activeGroupIdx + 1} 组`}
                  </button>
                  {!cScopeAll &&
                    groups.map((g) => (
                      <button
                        key={g.index}
                        type="button"
                        onClick={() => setActiveGroupIdx(g.index)}
                        className={`px-2 py-1 rounded cursor-pointer ${
                          activeGroupIdx === g.index
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        G{g.index + 1}
                      </button>
                    ))}
                </>
              )}
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={cShowHookHint}
                  onChange={(e) => setCShowHookHint(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>显示我的钩子提示</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => buildCompressQueue(cRound, cScopeAll)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>重新洗牌 / 刷新队列</span>
            </button>
          </div>

          {/* Review Card */}
          {!cCurrent ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-10 text-center space-y-4">
              <Sparkles className="w-10 h-10 mx-auto text-[var(--accent)]" />
              <div className="text-lg font-bold">
                {cDeck.length === 0
                  ? cRound === 'r3'
                    ? '太棒了！当前错词/星号池已清空！'
                    : '本组所有词汇都已划掉掌握！'
                  : '本轮压缩复习已完成！'}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {cRound === 'r2'
                  ? '可以切换到下一组，或直接进入第 3 轮「5 秒错词压榨」。'
                  : cRound === 'r3'
                    ? '进入第 4 轮「5组全打乱盲测」或第 4 步「考前模拟」。'
                    : '准备好上考场前模拟测验了！'}
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => buildCompressQueue(cRound, cScopeAll)}
                  className="px-4 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer"
                >
                  再刷一遍
                </button>
                <button
                  type="button"
                  onClick={() => setStage('exam')}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
                >
                  去考前模拟选词 →
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
              {/* Round 3 5-second speed bar */}
              {cRound === 'r3' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="inline-flex items-center gap-1 text-[#d68088] font-semibold">
                      <Flame className="w-3.5 h-3.5" /> 5 秒限时反应
                    </span>
                    <span className={cFiveSecLeft <= 1.5 ? 'text-[#d68088] font-bold' : 'text-[var(--text-secondary)]'}>
                      {cFiveSecLeft.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        cFiveSecLeft <= 1.5 ? 'bg-[#d68088]' : 'bg-[var(--accent)]'
                      }`}
                      style={{ width: `${(cFiveSecLeft / 5) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded border font-mono font-semibold ${
                      POS_META[cCurrent.posBucket].badgeClass
                    }`}
                  >
                    {POS_META[cCurrent.posBucket].short} {POS_META[cCurrent.posBucket].zh}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded border font-medium ${ATTITUDE_META[cCurrent.attitude].cls}`}>
                    {ATTITUDE_META[cCurrent.attitude].emoji} {ATTITUDE_META[cCurrent.attitude].zh}
                  </span>
                  {(progress.misses[cCurrent.id] || 0) > 0 && (
                    <span className="px-2 py-0.5 rounded bg-[#d68088]/15 text-[#d68088] font-mono">
                      已错 {progress.misses[cCurrent.id]} 次
                    </span>
                  )}
                </div>
                <span className="font-mono text-[var(--text-secondary)]">
                  {cIdx + 1} / {cDeck.length}
                </span>
              </div>

              {/* Prompt: Meaning only, word hidden */}
              <div className="text-center py-5 space-y-5">
                <div className="text-xs text-[var(--text-secondary)]">
                  遮住词形，看释义在心里报词：
                </div>
                <div className="text-xl sm:text-2xl font-medium leading-relaxed max-w-2xl mx-auto">
                  <HighlightedMeaning meaning={cCurrent.meaning} anchors={getAnchors(cCurrent)} />
                </div>
                {showZh && cCurrent.zhMeaning && (
                  <div className="inline-block px-3.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm text-[var(--text-secondary)]">
                    中文：{cCurrent.zhMeaning}
                  </div>
                )}

                {cShowHookHint && (progress.hooks[cCurrent.id] || cCurrent.pairHint) && !cRevealed && (
                  <div className="inline-block px-3.5 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                    💡 钩子提示：{progress.hooks[cCurrent.id] || cCurrent.pairHint}
                  </div>
                )}

                {cRevealed ? (
                  <div className="pt-3 space-y-2">
                    <div className="text-3xl sm:text-5xl font-extrabold text-[var(--accent)] tracking-tight">
                      {cCurrent.term}
                    </div>
                    {cCurrent.pairHint && (
                      <div className="text-xs text-[var(--text-secondary)]">🔗 {cCurrent.pairHint}</div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={() => setCRevealed(true)}
                      className="px-8 py-3 rounded-xl border-2 border-dashed border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-sm hover:border-[var(--accent)] cursor-pointer"
                    >
                      揭晓词形 (Space)
                    </button>
                  </div>
                )}
              </div>

              {cRevealed && (
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCompressMiss}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg border border-[#d68088]/50 bg-[#d68088]/15 text-[#d68088] hover:bg-[#d68088]/25 text-sm font-semibold cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>忘了 / 留错词池 (2)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCompressPass}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] text-sm font-semibold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>秒答正确，划掉！(1)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 4: EXAM SIMULATOR (4-Choice + Word Bank + 3-Step Helper)    */}
      {/* ================================================================= */}
      {stage === 'exam' && (
        <div className="space-y-4">
          {/* Exam Mode & Pool Controls */}
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setExamMode('mcq')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  examMode === 'mcq'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                按释义 4 选 1（含三步法提示）
              </button>
              <button
                type="button"
                onClick={() => setExamMode('bank')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  examMode === 'bank'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                考场 8 词词库配对填空（可遮挡词库）
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: '全词表出题' },
                  { id: 'group', label: `第 ${activeGroupIdx + 1} 组` },
                  { id: 'hard', label: `专攻错词 (${hardPool.length})` },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setExamPoolScope(p.id)}
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    examPoolScope === p.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode A: 4-Choice Exam Simulation with 3-Step Method */}
          {examMode === 'mcq' && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
              {!mcqCurrent ? (
                <div className="text-center py-8 space-y-4">
                  <Target className="w-10 h-10 mx-auto text-[var(--accent)]" />
                  <div className="text-2xl font-bold">
                    本组模拟得分：{mcqScore.right} / {mcqScore.total}（
                    {mcqScore.total ? Math.round((mcqScore.right / mcqScore.total) * 100) : 0}%）
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    所有答错的词已自动加入「星号/错词池」，可回到第 3 轮 5 秒极速压榨！
                  </p>
                  <button
                    type="button"
                    onClick={startMcq}
                    className="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm cursor-pointer"
                  >
                    再来 20 题模拟
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span className="font-mono">
                      第 {mcqIdx + 1} / {mcqQueue.length} 题
                    </span>
                    <span className="font-mono">
                      正确率：{mcqScore.right} / {mcqScore.total}
                    </span>
                  </div>

                  {/* Interactive Exam 3-Step Helper Bar */}
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-2.5 text-xs">
                    <span className="font-semibold text-[var(--text-secondary)] px-1">考场三步法辅助：</span>
                    <button
                      type="button"
                      onClick={() => setHelperStep1Pos(true)}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        helperStep1Pos
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
                      }`}
                    >
                      ① 词性排错
                    </button>
                    <button
                      type="button"
                      onClick={() => setHelperStep2Anchor(true)}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        helperStep2Anchor
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
                      }`}
                    >
                      ② 释义锚点 + 符号排雷
                    </button>
                    <button
                      type="button"
                      onClick={activateStep3}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        helperStep3Elim.length > 0
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
                      }`}
                    >
                      ③ 50/50 排除两项
                    </button>
                  </div>

                  {/* Prompt */}
                  <div className="py-2 space-y-3 text-center">
                    <div className="flex justify-center gap-2">
                      {helperStep1Pos && (
                        <span
                          className={`px-2.5 py-0.5 rounded border text-xs font-mono font-semibold ${
                            POS_META[mcqCurrent.posBucket].badgeClass
                          }`}
                        >
                          目标词性：{POS_META[mcqCurrent.posBucket].short} {POS_META[mcqCurrent.posBucket].zh}
                        </span>
                      )}
                      {helperStep2Anchor && (
                        <span
                          className={`px-2.5 py-0.5 rounded border text-xs font-semibold ${
                            ATTITUDE_META[mcqCurrent.attitude].cls
                          }`}
                        >
                          态度排雷：{ATTITUDE_META[mcqCurrent.attitude].emoji}{' '}
                          {ATTITUDE_META[mcqCurrent.attitude].zh}
                        </span>
                      )}
                    </div>

                    <div className="text-lg sm:text-2xl font-medium leading-relaxed max-w-2xl mx-auto">
                      {helperStep2Anchor ? (
                        <HighlightedMeaning meaning={mcqCurrent.meaning} anchors={getAnchors(mcqCurrent)} />
                      ) : (
                        mcqCurrent.meaning
                      )}
                    </div>
                    {showZh && mcqCurrent.zhMeaning && (
                      <div className="inline-block px-3 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-xs sm:text-sm text-[var(--text-secondary)]">
                        中文：{mcqCurrent.zhMeaning}
                      </div>
                    )}
                  </div>

                  {/* 4 Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {mcqOptions.map((opt, idx) => {
                      const isCorrect = opt.id === mcqCurrent.id;
                      const isPicked = mcqPicked === opt.id;
                      const posMismatch = helperStep1Pos && opt.posBucket !== mcqCurrent.posBucket;
                      const attMismatch = helperStep2Anchor && opt.attitude !== mcqCurrent.attitude;
                      const eliminated = helperStep3Elim.includes(opt.id);

                      let style =
                        'border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)]';
                      if (mcqPicked) {
                        if (isCorrect) style = 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]';
                        else if (isPicked) style = 'border-[#d68088] bg-[#d68088]/15 text-[#d68088]';
                        else style = 'border-[var(--border-color)] bg-[var(--bg-subtle)] opacity-45';
                      } else if (eliminated || posMismatch || attMismatch) {
                        style = 'border-[var(--border-color)] bg-[var(--bg-subtle)] opacity-35 line-through';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(mcqPicked)}
                          onClick={() => handleMcqPick(opt.id)}
                          className={`flex items-center justify-between gap-2 px-4 py-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:cursor-default ${style}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center text-xs font-mono shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-base truncate">{opt.term}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {(helperStep2Anchor || mcqPicked) && (
                              <span
                                className={`px-1.5 py-0.5 rounded border text-xs leading-none ${
                                  ATTITUDE_META[opt.attitude].cls
                                }`}
                                title={ATTITUDE_META[opt.attitude].zh}
                              >
                                {ATTITUDE_META[opt.attitude].emoji}
                              </span>
                            )}
                            {(helperStep1Pos || mcqPicked) && (
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                                  POS_META[opt.posBucket].badgeClass
                                }`}
                              >
                                {POS_META[opt.posBucket].short}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {mcqPicked && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-color)]">
                      <div className="text-xs">
                        {mcqPicked === mcqCurrent.id ? (
                          <span className="text-[var(--accent)] font-semibold">✓ 回答正确！</span>
                        ) : (
                          <span className="text-[#d68088] font-semibold">
                            ✗ 正确答案：{mcqCurrent.term}（已加入错词池）
                          </span>
                        )}
                        {(progress.hooks[mcqCurrent.id] || mcqCurrent.pairHint) && (
                          <span className="ml-3 text-[var(--text-secondary)]">
                            💡 {progress.hooks[mcqCurrent.id] || mcqCurrent.pairHint}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={nextMcq}
                        className="px-5 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm cursor-pointer"
                      >
                        下一题 (Enter) →
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Mode B: 8-Word Exam Word Bank Matching with Masking Strip */}
          {examMode === 'bank' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* Left: 8 Numbered Definitions */}
              <div className="md:col-span-7 lg:col-span-8 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
                  <span className="text-sm font-semibold">按释义选词填空（点击题干选中空位，再点击右侧词库填入）</span>
                  {bankGrade && (
                    <span className="text-xs font-mono font-bold text-[var(--accent)]">
                      得分：{bankGrade.correct} / {bankGrade.total}
                    </span>
                  )}
                </div>

                {bankItems.map((item, idx) => {
                  const chosenId = bankAnswers[item.id];
                  const chosenWord = bankChoices.find((c) => c.id === chosenId);
                  const isActive = bankActiveSlot === item.id && !bankSubmitted;
                  const isRight = bankSubmitted && chosenId === item.id;
                  const isWrong = bankSubmitted && chosenId !== item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => !bankSubmitted && setBankActiveSlot(item.id)}
                      className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                        isRight
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : isWrong
                            ? 'border-[#d68088] bg-[#d68088]/10'
                            : isActive
                              ? 'border-[var(--accent)] bg-[var(--bg-subtle)]'
                              : 'border-[var(--border-color)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent)]/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-mono font-bold text-[var(--text-secondary)]">#{idx + 1}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${
                              POS_META[item.posBucket].badgeClass
                            }`}
                          >
                            {POS_META[item.posBucket].short}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-xs leading-none ${
                              ATTITUDE_META[item.attitude].cls
                            }`}
                            title={ATTITUDE_META[item.attitude].zh}
                          >
                            {ATTITUDE_META[item.attitude].emoji}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-3 py-1 rounded-md border text-xs font-bold min-w-[110px] text-center ${
                              chosenWord
                                ? 'border-[var(--accent)]/60 bg-[var(--bg-surface)] text-[var(--accent)]'
                                : 'border-dashed border-[var(--border-color)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {chosenWord ? chosenWord.term : '______'}
                          </span>
                          {chosenWord && !bankSubmitted && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBankAnswers((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                              }}
                              className="p-1 text-[var(--text-secondary)] hover:text-[#d68088] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 text-sm text-[var(--text-primary)]">
                        <HighlightedMeaning meaning={item.meaning} anchors={getAnchors(item)} />
                      </div>
                      {showZh && item.zhMeaning && (
                        <div className="mt-1 text-xs text-[var(--text-secondary)]">
                          中：{item.zhMeaning}
                        </div>
                      )}

                      {isWrong && (
                        <div className="mt-1.5 text-xs font-semibold text-[#d68088]">
                          正确答案：{item.term}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={startBank}
                    className="px-4 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer"
                  >
                    换一组 8 题
                  </button>
                  {!bankSubmitted && (
                    <button
                      type="button"
                      onClick={handleSubmitBank}
                      className="px-5 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
                    >
                      交卷批改
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Maskable Word Bank */}
              <div className="md:col-span-5 lg:col-span-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 space-y-3 md:sticky md:top-20">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">候选词库 (Word Bank)</span>
                  <button
                    type="button"
                    onClick={() => setBankMasked((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      bankMasked
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {bankMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{bankMasked ? '揭开词库' : '遮挡词库'}</span>
                  </button>
                </div>

                {bankMasked ? (
                  <div className="rounded-lg border-2 border-dashed border-[var(--accent)]/40 bg-[var(--bg-subtle)] py-12 px-4 text-center space-y-2">
                    <div className="text-sm font-semibold text-[var(--accent)]">遮挡条已开启</div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      强迫大脑先看左侧释义反推词形，想好后再点击右上角「揭开词库」核对并填入！
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {bankChoices.map((word) => {
                      const usedIn = Object.entries(bankAnswers).find(([, v]) => v === word.id)?.[0];
                      return (
                        <button
                          key={word.id}
                          type="button"
                          disabled={bankSubmitted}
                          onClick={() => {
                            if (!bankActiveSlot) return;
                            setBankAnswers((prev) => {
                              const next = { ...prev };
                              // Remove if already assigned elsewhere
                              for (const [k, v] of Object.entries(next)) {
                                if (v === word.id) delete next[k];
                              }
                              next[bankActiveSlot] = word.id;
                              return next;
                            });
                            // Auto advance to next empty slot
                            const nextEmpty = bankItems.find(
                              (it) => it.id !== bankActiveSlot && !bankAnswers[it.id],
                            );
                            if (nextEmpty) setBankActiveSlot(nextEmpty.id);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-default ${
                            usedIn
                              ? 'border-[var(--border-color)] bg-[var(--bg-subtle)] opacity-45 line-through'
                              : 'border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <span className="text-sm font-bold">{word.term}</span>
                          <div className="flex items-center gap-1">
                            <span
                              className={`px-1 py-0.5 rounded border text-[11px] leading-none ${
                                ATTITUDE_META[word.attitude].cls
                              }`}
                              title={ATTITUDE_META[word.attitude].zh}
                            >
                              {ATTITUDE_META[word.attitude].emoji}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${
                                POS_META[word.posBucket].badgeClass
                              }`}
                            >
                              {POS_META[word.posBucket].short}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
