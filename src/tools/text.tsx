import React, { useMemo, useState } from 'react';
import { diffLines, diffWords } from 'diff';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  CopyableField,
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

/* 52. Lorem Ipsum Generator */
const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi', 'aliquip',
  'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit', 'voluptate',
  'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint', 'occaecat', 'cupidatat',
  'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt', 'mollit', 'anim', 'id', 'est',
];

export function LoremIpsumGeneratorTool() {
  const { locale } = useApp();
  const [paragraphs, setParagraphs] = useState(3);
  const [sentencesPerPara, setSentencesPerPara] = useState(5);
  const [wordsPerSentence, setWordsPerSentence] = useState(12);
  const [startWithLorem, setStartWithLorem] = useState(true);
  const [asHtml, setAsHtml] = useState(false);
  const [seed, setSeed] = useState(0);

  const output = useMemo(() => {
    let s = (seed + 1) * 9301 + 49297;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    const paras: string[] = [];
    for (let p = 0; p < paragraphs; p++) {
      const sents: string[] = [];
      for (let sn = 0; sn < sentencesPerPara; sn++) {
        if (p === 0 && sn === 0 && startWithLorem) {
          sents.push('Lorem ipsum dolor sit amet, consectetur adipiscing elit.');
          continue;
        }
        const words: string[] = [];
        for (let w = 0; w < wordsPerSentence; w++) {
          words.push(LOREM_WORDS[Math.floor(rand() * LOREM_WORDS.length)]);
        }
        words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
        sents.push(words.join(' ') + '.');
      }
      paras.push(sents.join(' '));
    }

    return asHtml ? paras.map((p) => `<p>${p}</p>`).join('\n') : paras.join('\n\n');
  }, [paragraphs, sentencesPerPara, wordsPerSentence, startWithLorem, asHtml, seed]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? `段落数 (${paragraphs})` : `Paragraphs (${paragraphs})`}</FieldLabel>
          <input type="range" min={1} max={15} value={paragraphs} onChange={(e) => setParagraphs(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? `每段句数 (${sentencesPerPara})` : `Sentences / para (${sentencesPerPara})`}</FieldLabel>
          <input type="range" min={1} max={15} value={sentencesPerPara} onChange={(e) => setSentencesPerPara(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? `每句词数 (${wordsPerSentence})` : `Words / sentence (${wordsPerSentence})`}</FieldLabel>
          <input type="range" min={3} max={25} value={wordsPerSentence} onChange={(e) => setWordsPerSentence(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
        </div>
      </div>

      <div className="flex flex-wrap gap-5">
        <ToggleSwitch checked={startWithLorem} onChange={setStartWithLorem} label={locale === 'zh' ? '以 Lorem ipsum 开头' : 'Start with lorem ipsum'} />
        <ToggleSwitch checked={asHtml} onChange={setAsHtml} label={locale === 'zh' ? 'HTML 格式 (<p>)' : 'As HTML'} />
      </div>

      <TextArea value={output} readOnly rows={9} mono={asHtml} />

      <div className="flex justify-center gap-3">
        <CopyButton value={output} label={locale === 'zh' ? '复制' : 'Copy'} variant="primary" size="md" />
        <ActionButton variant="secondary" onClick={() => setSeed((x) => x + 1)}>
          <RefreshCw className="w-4 h-4" />
          {locale === 'zh' ? '重新生成' : 'Refresh'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}

/* 53. Text Statistics */
export function TextStatisticsTool() {
  const { locale } = useApp();
  const [text, setText] = useState('IT-Tools is a collection of handy online tools for developers, with great UX.\nEverything runs locally in your browser!');

  const stats = useMemo(() => {
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, '').length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const paragraphs = text.trim() ? text.trim().split(/\r?\n\s*\r?\n/).length : 0;
    const bytes = new TextEncoder().encode(text).length;
    return { chars, charsNoSpace, words, lines, paragraphs, bytes };
  }, [text]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入文本' : 'Your text'}</FieldLabel>
        <TextArea value={text} onChange={setText} rows={7} mono={false} placeholder="..." />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: locale === 'zh' ? '字符数' : 'Character count', val: stats.chars },
          { label: locale === 'zh' ? '不含空格字符数' : 'Without spaces', val: stats.charsNoSpace },
          { label: locale === 'zh' ? '词数' : 'Word count', val: stats.words },
          { label: locale === 'zh' ? '行数' : 'Line count', val: stats.lines },
          { label: locale === 'zh' ? '段落数' : 'Paragraphs', val: stats.paragraphs },
          { label: locale === 'zh' ? '字节大小 (UTF-8)' : 'Byte size', val: `${stats.bytes} B` },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3.5 text-center">
            <div className="text-xs text-[var(--text-secondary)]">{item.label}</div>
            <div className="mt-1 text-2xl font-bold font-mono text-[var(--accent)]">{item.val}</div>
          </div>
        ))}
      </div>
    </ToolCard>
  );
}

/* 54. Text Diff */
export function TextDiffTool() {
  const { locale } = useApp();
  const [oldText, setOldText] = useState('Hello world!\nThis is line two.\nOld line three.');
  const [newText, setNewText] = useState('Hello IT-Tools!\nThis is line two.\nNew line three.\nAdded line four.');
  const [mode, setMode] = useState<'words' | 'lines'>('words');

  const diffs = useMemo(
    () => (mode === 'words' ? diffWords(oldText, newText) : diffLines(oldText, newText)),
    [oldText, newText, mode],
  );

  return (
    <ToolCard className="space-y-4">
      <div className="flex items-center justify-between">
        <FieldLabel className="mb-0">{locale === 'zh' ? '对比粒度' : 'Diff granularity'}</FieldLabel>
        <SelectInput
          value={mode}
          onChange={setMode}
          options={[
            { label: locale === 'zh' ? '按词对比 (Words)' : 'Word diff', value: 'words' },
            { label: locale === 'zh' ? '按行对比 (Lines)' : 'Line diff', value: 'lines' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '原始文本' : 'Original text'}</FieldLabel>
          <TextArea value={oldText} onChange={setOldText} rows={8} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '对比文本' : 'Modified text'}</FieldLabel>
          <TextArea value={newText} onChange={setNewText} rows={8} />
        </div>
      </div>

      <div>
        <FieldLabel>{locale === 'zh' ? '差异结果' : 'Diff output'}</FieldLabel>
        <div className="rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4 font-mono text-sm whitespace-pre-wrap leading-relaxed overflow-x-auto">
          {diffs.map((part, idx) => (
            <span
              key={idx}
              className={
                part.added
                  ? 'bg-[#46c6ba]/25 text-[#1a5852] dark:text-[#99dfda] rounded px-0.5'
                  : part.removed
                    ? 'bg-red-500/25 text-red-600 dark:text-red-300 line-through rounded px-0.5'
                    : ''
              }
            >
              {part.value}
            </span>
          ))}
        </div>
      </div>
    </ToolCard>
  );
}

/* 55. Slugify String */
export function SlugifyStringTool() {
  const { locale } = useApp();
  const [input, setInput] = useState('Hello World! IT-Tools — Developer Utilities 2026');
  const [separator, setSeparator] = useState('-');

  const slug = useMemo(() => {
    const sep = separator || '-';
    return input
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, sep)
      .replace(new RegExp(`^\\${sep}+|\\${sep}+$`, 'g'), '');
  }, [input, separator]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-3">
          <FieldLabel>{locale === 'zh' ? '输入字符串' : 'Your string to slugify'}</FieldLabel>
          <TextInput value={input} onChange={setInput} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '分隔符' : 'Separator'}</FieldLabel>
          <TextInput value={separator} onChange={setSeparator} mono />
        </div>
      </div>
      <CopyableField label={locale === 'zh' ? 'Slug 结果' : 'Your slug'} value={slug} />
    </ToolCard>
  );
}
