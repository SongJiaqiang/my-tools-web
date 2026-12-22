export type PosBucket = 'verb' | 'noun' | 'adj' | 'phrase' | 'interj';

export type SentimentTag = 'positive' | 'negative' | 'neutral';

export interface SprintWord {
  id: string;
  term: string;
  meaning: string;
  rawPos: string;
  posBucket: PosBucket;
  chapter: number;
  category: string;
  vol: number;
  num: number;
  sentiment: SentimentTag;
  autoKeywords: string[];
  pairHint?: string;
}

export interface WordGroup {
  index: number;
  label: { zh: string; en: string };
  words: SprintWord[];
}

export interface RawVocabItem {
  uid: string;
  vol: number;
  num: number;
  chapter: number;
  category: string;
  term: string;
  meaning: string;
  wordFamily?: { pos: string; forms: string }[];
}

export const POS_META: Record<
  PosBucket,
  { short: string; zh: string; en: string; badgeClass: string }
> = {
  verb: {
    short: 'v.',
    zh: '动词',
    en: 'Verb',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  },
  noun: {
    short: 'n.',
    zh: '名词',
    en: 'Noun',
    badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30',
  },
  adj: {
    short: 'adj.',
    zh: '形容词/副词',
    en: 'Adj / Adv',
    badgeClass: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/35',
  },
  phrase: {
    short: 'phr.',
    zh: '短语',
    en: 'Phrase',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  interj: {
    short: 'int.',
    zh: '感叹/缩略',
    en: 'Interj / Acronym',
    badgeClass: 'bg-[#d68088]/15 text-[#c25b66] dark:text-[#e69ca3] border-[#d68088]/35',
  },
};

export const SENTIMENT_META: Record<
  SentimentTag,
  { zh: string; en: string; symbol: string; cls: string }
> = {
  positive: {
    zh: '正向赞美',
    en: 'Positive',
    symbol: '+',
    cls: 'text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--accent)]/30',
  },
  negative: {
    zh: '负向吐槽',
    en: 'Negative',
    symbol: '−',
    cls: 'text-[#d68088] bg-[#d68088]/15 border-[#d68088]/35',
  },
  neutral: {
    zh: '中性/状态',
    en: 'Neutral',
    symbol: '○',
    cls: 'text-[var(--text-secondary)] bg-[var(--bg-subtle)] border-[var(--border-color)]',
  },
};

/* Built-in high-value antonym & contrast pairs for instant Round-1 memory hooks */
const PAIR_GROUPS: { ids: string[]; hintZh: string; hintEn: string }[] = [
  { ids: ['v1-021', 'v1-022'], hintZh: '反义对：Cap (撒谎) ↔ No cap (没骗人/说真的)', hintEn: 'Pair: Cap (lie) ↔ No cap (for real)' },
  { ids: ['v1-025', 'v1-026'], hintZh: '反义对：Lowkey (低调/暗暗) ↔ Highkey (高调/明目张胆)', hintEn: 'Pair: Lowkey (subtly) ↔ Highkey (openly)' },
  { ids: ['v1-008', 'v1-039'], hintZh: '反义对：W (Win 赢/成功) ↔ L (Loss 输/翻车)', hintEn: 'Pair: W (win) ↔ L (loss)' },
  { ids: ['v1-046', 'v1-047', 'v1-048'], hintZh: '三色旗：Red flag (危险信号) / Green flag (加分项) / Beige flag (无害怪癖)', hintEn: 'Trio: Red / Green / Beige flag' },
  { ids: ['v1-070', 'v1-071'], hintZh: '反义对：Soft launch (暗示官宣) ↔ Hard launch (高调正式官宣)', hintEn: 'Pair: Soft launch ↔ Hard launch' },
  { ids: ['v1-098', 'v1-099'], hintZh: '反义对：FOMO (害怕错过) ↔ JOMO (享受错过/独处快乐)', hintEn: 'Pair: FOMO (fear) ↔ JOMO (joy of missing out)' },
  { ids: ['v1-044', 'v1-045'], hintZh: '情感套路对：Ghosting (突然失联) ↔ Breadcrumbing (吊着/偶尔给甜头)', hintEn: 'Pair: Ghosting ↔ Breadcrumbing' },
  { ids: ['v1-001', 'v1-054'], hintZh: '厨房反义对：Ate (表现绝杀) ↔ Cooked (完蛋/凉透了)', hintEn: 'Pair: Ate (nailed it) ↔ Cooked (doomed)' },
  { ids: ['v1-018', 'v1-019'], hintZh: '穿搭近义对：Drip (潮酷配饰/穿搭) ↔ Fit (整套 outfit)', hintEn: 'Pair: Drip (stylish gear) ↔ Fit (outfit)' },
  { ids: ['v1-056', 'v1-057'], hintZh: '角色反义对：Main character (主角光环) ↔ NPC (像路人甲/机械复读)', hintEn: 'Pair: Main character ↔ NPC' },
  { ids: ['v1-067', 'v1-068'], hintZh: '风格反义对：Basic (平庸大众) ↔ Boujee (奢华精致)', hintEn: 'Pair: Basic (mainstream) ↔ Boujee (luxurious)' },
  { ids: ['v1-031', 'v1-032'], hintZh: '吃瓜配套：Spill the tea (爆料八卦) + Receipts (实锤截图证据)', hintEn: 'Pair: Spill the tea (gossip) + Receipts (proof)' },
  { ids: ['v1-041', 'v1-042'], hintZh: '情绪近义对：Salty (酸/不爽) ↔ Pressed (急眼/过度较真)', hintEn: 'Pair: Salty (bitter) ↔ Pressed (bothered)' },
  { ids: ['v1-061', 'v1-062'], hintZh: '亲密称呼：Bestie (闺蜜/挚友) ↔ Fam (铁哥们/家人般的朋友)', hintEn: 'Pair: Bestie ↔ Fam' },
];

const PAIR_LOOKUP = new Map<string, { zh: string; en: string }>();
for (const pg of PAIR_GROUPS) {
  for (const id of pg.ids) {
    PAIR_LOOKUP.set(id, { zh: pg.hintZh, en: pg.hintEn });
  }
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'as', 'or', 'and',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'that', 'this', 'these', 'those', 'it', 'its',
  'someone', 'something', 'person', 'people', 'who', 'whose', 'which', 'what', 'when', 'where',
  'very', 'really', 'just', 'only', 'even', 'more', 'most', 'too', 'so', 'not', 'no', 'about',
  'into', 'over', 'out', 'up', 'down', 'off', 'used', 'often', 'usually', 'especially', 'their',
  'your', 'you', 'they', 'them', 'having', 'making', 'doing', 'being', 'way', 'like', 'than',
  'can', 'will', 'all', 'any', 'but', 'if', 'how', 'without', 'through', 'much', 'many', 'such',
]);

export function classifyPos(rawPos: string, term: string): PosBucket {
  const p = (rawPos || '').toLowerCase();
  if (p.includes('interjection') || p.includes('acronym') || p.includes('catchphrase')) return 'interj';
  if (p.includes('phrase') || p.includes('phrasal')) return 'phrase';
  if (p.startsWith('verb')) return 'verb';
  if (p.startsWith('adjective') || p.startsWith('adverb')) return 'adj';
  if (p.startsWith('noun')) return 'noun';
  if (p.includes('verb')) return 'verb';
  if (p.includes('adj')) return 'adj';
  if (p.includes('noun')) return 'noun';
  if (term.trim().includes(' ')) return 'phrase';
  return 'noun';
}

export function inferSentiment(chapter: number, meaning: string): SentimentTag {
  if (chapter === 1) return 'positive';
  if (chapter === 3) return 'negative';
  const m = meaning.toLowerCase();
  if (/(awesome|amazing|flawless|impressive|delicious|great|win|success|positive|healthy|cool|stylish|confidence|joy|perfection|legendary)/.test(m)) {
    return 'positive';
  }
  if (/(lie|suspicious|awkward|embarrassing|loss|failure|bitter|angry|toxic|disgust|delusional|disrespect|ruin|doomed|messy|trouble|negative|boring|stress|fake)/.test(m)) {
    return 'negative';
  }
  return 'neutral';
}

export function extractAnchorKeywords(meaning: string): string[] {
  // Handle Chinese meanings or English meanings cleanly
  const hasCjk = /[\u4e00-\u9fa5]/.test(meaning);
  if (hasCjk) {
    const segs = meaning
      .split(/[，,。；;、\s/（）()]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    return segs.slice(0, 2);
  }
  const tokens = meaning
    .replace(/[""''().,;:!?]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w.toLowerCase()));

  // Pick up to 3 most distinctive (longer / non-duplicate) words
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      unique.push(tok);
    }
  }
  return unique
    .slice(0, 6)
    .sort((a, b) => b.length - a.length)
    .slice(0, 2);
}

export function mapRawWord(item: RawVocabItem): SprintWord {
  const rawPos = item.wordFamily?.[0]?.pos || '';
  const posBucket = classifyPos(rawPos, item.term);
  const pair = PAIR_LOOKUP.get(item.uid);
  return {
    id: item.uid,
    term: item.term,
    meaning: item.meaning,
    rawPos: rawPos || POS_META[posBucket].en.toLowerCase(),
    posBucket,
    chapter: item.chapter,
    category: item.category,
    vol: item.vol,
    num: item.num,
    sentiment: inferSentiment(item.chapter, item.meaning),
    autoKeywords: extractAnchorKeywords(item.meaning),
    pairHint: pair ? pair.zh : undefined,
  };
}

let cachedPromise: Promise<SprintWord[]> | null = null;

export function loadGenZWords(): Promise<SprintWord[]> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = new Promise<SprintWord[]>((resolve, reject) => {
    const win = window as unknown as { VOCAB_WORDS?: RawVocabItem[] };
    if (Array.isArray(win.VOCAB_WORDS) && win.VOCAB_WORDS.length > 0) {
      resolve(win.VOCAB_WORDS.map(mapRawWord));
      return;
    }
    const script = document.createElement('script');
    script.src = '/apps/gen-z-vocab/data.js';
    script.async = true;
    script.onload = () => {
      if (Array.isArray(win.VOCAB_WORDS)) {
        resolve(win.VOCAB_WORDS.map(mapRawWord));
      } else {
        reject(new Error('VOCAB_WORDS not found in data.js'));
      }
    };
    script.onerror = () => reject(new Error('Failed to load /apps/gen-z-vocab/data.js'));
    document.head.appendChild(script);
  });
  return cachedPromise;
}

export function splitIntoGroups(
  words: SprintWord[],
  mode: 'category' | 'length',
  groupCount = 5,
): WordGroup[] {
  if (!words.length) return [];

  if (mode === 'length') {
    const sorted = [...words].sort((a, b) => {
      const la = a.term.replace(/[^a-zA-Z]/g, '').length;
      const lb = b.term.replace(/[^a-zA-Z]/g, '').length;
      return la - lb || a.term.localeCompare(b.term);
    });
    const perGroup = Math.ceil(sorted.length / groupCount);
    const groups: WordGroup[] = [];
    for (let i = 0; i < groupCount; i++) {
      const slice = sorted.slice(i * perGroup, (i + 1) * perGroup);
      if (!slice.length) continue;
      const minLen = slice[0].term.replace(/[^a-zA-Z]/g, '').length;
      const maxLen = slice[slice.length - 1].term.replace(/[^a-zA-Z]/g, '').length;
      groups.push({
        index: i,
        label: {
          zh: `第 ${i + 1} 组 · 词长 ${minLen}–${maxLen}`,
          en: `Group ${i + 1} · Len ${minLen}–${maxLen}`,
        },
        words: slice,
      });
    }
    return groups;
  }

  // Category / sequential chunking into 5 clean ~20-word groups
  const perGroup = Math.ceil(words.length / groupCount);
  const groups: WordGroup[] = [];
  for (let i = 0; i < groupCount; i++) {
    const slice = words.slice(i * perGroup, (i + 1) * perGroup);
    if (!slice.length) continue;
    const catShort = slice[0].category?.split(/[&,]/)[0]?.trim() || '';
    groups.push({
      index: i,
      label: {
        zh: `第 ${i + 1} 组${catShort ? ` · ${catShort}` : ''}`,
        en: `Group ${i + 1}${catShort ? ` · ${catShort}` : ''}`,
      },
      words: slice,
    });
  }
  return groups;
}

export function parseCustomWordList(raw: string): SprintWord[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const result: SprintWord[] = [];
  lines.forEach((line, idx) => {
    // Support Tab, Pipe (|), or " - " / " : "
    let parts: string[] = [];
    if (line.includes('\t')) parts = line.split('\t');
    else if (line.includes('|')) parts = line.split('|');
    else if (line.includes(' — ')) parts = line.split(' — ');
    else if (line.includes(' - ')) parts = line.split(' - ');
    else if (line.includes(':')) {
      const pos = line.indexOf(':');
      parts = [line.slice(0, pos), line.slice(pos + 1)];
    } else if (line.includes('：')) {
      const pos = line.indexOf('：');
      parts = [line.slice(0, pos), line.slice(pos + 1)];
    } else {
      return;
    }

    const term = (parts[0] || '').trim().replace(/^[\d.\-*•\s]+/, '');
    const meaning = (parts[1] || '').trim();
    const rawPos = (parts[2] || '').trim();
    if (!term || !meaning) return;

    const posBucket = classifyPos(rawPos, term);
    result.push({
      id: `custom-${idx + 1}-${term.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
      term,
      meaning,
      rawPos: rawPos || POS_META[posBucket].short,
      posBucket,
      chapter: Math.floor(idx / 20) + 1,
      category: `Custom Group ${Math.floor(idx / 20) + 1}`,
      vol: 0,
      num: idx + 1,
      sentiment: inferSentiment(0, meaning),
      autoKeywords: extractAnchorKeywords(meaning),
    });
  });

  return result;
}
