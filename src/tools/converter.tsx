import React, { useEffect, useMemo, useState } from 'react';
import yaml from 'js-yaml';
import * as TOML from 'smol-toml';
import { marked } from 'marked';
import { Download, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  CopyableField,
  ErrorBanner,
  FieldLabel,
  InputRow,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

/* 9. Date-Time Converter */
export function DateConverterTool() {
  const { locale } = useApp();
  const [date, setDate] = useState<Date>(() => new Date());
  const [rawInput, setRawInput] = useState('');
  const [inputFormat, setInputFormat] = useState<'auto' | 'timestamp' | 'ms'>('auto');

  useEffect(() => {
    if (!rawInput.trim()) {
      const id = setInterval(() => setDate(new Date()), 1000);
      return () => clearInterval(id);
    }
  }, [rawInput]);

  const parsedDate = useMemo(() => {
    if (!rawInput.trim()) return date;
    const v = rawInput.trim();
    if (inputFormat === 'timestamp') {
      const n = Number(v);
      return Number.isFinite(n) ? new Date(n * 1000) : null;
    }
    if (inputFormat === 'ms') {
      const n = Number(v);
      return Number.isFinite(n) ? new Date(n) : null;
    }
    // auto detect
    if (/^-?\d+$/.test(v)) {
      const n = Number(v);
      return Math.abs(n) > 1e11 ? new Date(n) : new Date(n * 1000);
    }
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [rawInput, inputFormat, date]);

  const valid = parsedDate && !Number.isNaN(parsedDate.getTime());

  const iso9075 = valid
    ? `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, '0')}-${String(parsedDate.getDate()).padStart(2, '0')} ${String(parsedDate.getHours()).padStart(2, '0')}:${String(parsedDate.getMinutes()).padStart(2, '0')}:${String(parsedDate.getSeconds()).padStart(2, '0')}`
    : '';

  const excelSerial = valid ? ((parsedDate.getTime() / 86400000) + 25569).toFixed(5) : '';

  const rows = [
    { label: 'JS locale date string', value: valid ? parsedDate.toString() : '' },
    { label: 'ISO 8601', value: valid ? parsedDate.toISOString() : '' },
    { label: 'ISO 9075', value: iso9075 },
    { label: 'RFC 7231 (HTTP)', value: valid ? parsedDate.toUTCString() : '' },
    { label: 'Unix Timestamp (s)', value: valid ? String(Math.floor(parsedDate.getTime() / 1000)) : '' },
    { label: 'Timestamp (ms)', value: valid ? String(parsedDate.getTime()) : '' },
    { label: 'Excel date/time', value: excelSerial },
    { label: 'Local formatted', value: valid ? parsedDate.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US') : '' },
  ];

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <TextInput
            value={rawInput}
            onChange={setRawInput}
            mono
            placeholder={
              locale === 'zh'
                ? '留空显示实时当前时间，或输入时间戳 / ISO 日期...'
                : 'Leave empty for live time, or paste timestamp / ISO string...'
            }
          />
        </div>
        <SelectInput
          value={inputFormat}
          onChange={setInputFormat}
          options={[
            { label: locale === 'zh' ? '自动识别' : 'Auto detect', value: 'auto' },
            { label: 'Unix Timestamp (s)', value: 'timestamp' },
            { label: 'Timestamp (ms)', value: 'ms' },
          ]}
        />
      </div>

      {!valid && (
        <ErrorBanner message={locale === 'zh' ? '无法解析该日期格式' : 'Invalid date format'} />
      )}

      <div className="space-y-2.5 pt-2">
        {rows.map((r) => (
          <InputRow key={r.label} label={r.label} value={r.value} readOnly mono copyable />
        ))}
      </div>
    </ToolCard>
  );
}

/* 10. Integer Base Converter */
const BASE_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+/';

function parseBigIntBase(str: string, base: number): bigint | null {
  const clean = str.trim();
  if (!clean) return null;
  const neg = clean.startsWith('-');
  const body = neg ? clean.slice(1) : clean;
  if (!body) return null;
  let result = 0n;
  const b = BigInt(base);
  for (const ch of body) {
    const idx = base <= 36 ? BASE_ALPHABET.indexOf(ch.toLowerCase()) : BASE_ALPHABET.indexOf(ch);
    if (idx < 0 || idx >= base) return null;
    result = result * b + BigInt(idx);
  }
  return neg ? -result : result;
}

function formatBigIntBase(val: bigint, base: number): string {
  if (val === 0n) return '0';
  const neg = val < 0n;
  let n = neg ? -val : val;
  const b = BigInt(base);
  let out = '';
  while (n > 0n) {
    out = BASE_ALPHABET[Number(n % b)] + out;
    n /= b;
  }
  return neg ? '-' + out : out;
}

export function BaseConverterTool() {
  const { locale } = useApp();
  const [input, setInput] = useState('42');
  const [inputBase, setInputBase] = useState(10);
  const [customBase, setCustomBase] = useState(36);

  const parsed = useMemo(() => parseBigIntBase(input, inputBase), [input, inputBase]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2">
          <FieldLabel>{locale === 'zh' ? '输入数字' : 'Input number'}</FieldLabel>
          <TextInput value={input} onChange={setInput} mono placeholder="42" />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '输入进制 (2-64)' : 'Input base (2-64)'}</FieldLabel>
          <TextInput
            type="number"
            min={2}
            max={64}
            value={inputBase}
            onChange={(v) => setInputBase(Math.max(2, Math.min(64, Number(v) || 10)))}
          />
        </div>
      </div>

      {input.trim() && parsed === null && (
        <ErrorBanner
          message={
            locale === 'zh'
              ? `输入的数字不符合 ${inputBase} 进制规范`
              : `Invalid digit for base ${inputBase}`
          }
        />
      )}

      <div className="space-y-2.5 pt-2">
        <InputRow label="Binary (2)" value={parsed !== null ? formatBigIntBase(parsed, 2) : ''} readOnly mono copyable />
        <InputRow label="Octal (8)" value={parsed !== null ? formatBigIntBase(parsed, 8) : ''} readOnly mono copyable />
        <InputRow label="Decimal (10)" value={parsed !== null ? formatBigIntBase(parsed, 10) : ''} readOnly mono copyable />
        <InputRow label="Hexadecimal (16)" value={parsed !== null ? formatBigIntBase(parsed, 16).toUpperCase() : ''} readOnly mono copyable />
        <InputRow label="Base64 (64)" value={parsed !== null ? formatBigIntBase(parsed, 64) : ''} readOnly mono copyable />
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-1">
          <div className="sm:w-44 shrink-0 flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {locale === 'zh' ? '自定义进制' : 'Custom'}
            </span>
            <input
              type="number"
              min={2}
              max={64}
              value={customBase}
              onChange={(e) => setCustomBase(Math.max(2, Math.min(64, Number(e.target.value) || 2)))}
              className="w-16 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-1 text-xs font-mono outline-none"
            />
          </div>
          <div className="flex-1">
            <CopyableField value={parsed !== null ? formatBigIntBase(parsed, customBase) : ''} />
          </div>
        </div>
      </div>
    </ToolCard>
  );
}

/* 11. Roman Numeral Converter */
const ROMAN_MAP: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

function toRoman(num: number): string {
  if (!Number.isInteger(num) || num < 1 || num > 3999) return '';
  let n = num;
  let out = '';
  for (const [val, sym] of ROMAN_MAP) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

function fromRoman(str: string): number | null {
  const s = str.trim().toUpperCase();
  if (!s || !/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s)) return null;
  const vals: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = vals[s[i]];
    const next = vals[s[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total;
}

export function RomanNumeralConverterTool() {
  const { locale } = useApp();
  const [arabic, setArabic] = useState('42');
  const [roman, setRoman] = useState('XLII');

  const romanOut = useMemo(() => toRoman(Number(arabic)), [arabic]);
  const arabicOut = useMemo(() => fromRoman(roman), [roman]);

  return (
    <div className="space-y-5">
      <ToolCard title={locale === 'zh' ? '阿拉伯数字 → 罗马数字' : 'Arabic to Roman'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <FieldLabel>{locale === 'zh' ? '数字 (1 - 3999)' : 'Arabic number (1 - 3999)'}</FieldLabel>
            <TextInput type="number" min={1} max={3999} value={arabic} onChange={setArabic} />
          </div>
          <CopyableField label={locale === 'zh' ? '罗马数字' : 'Roman numeral'} value={romanOut} />
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? '罗马数字 → 阿拉伯数字' : 'Roman to Arabic'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <FieldLabel>{locale === 'zh' ? '罗马数字' : 'Roman numeral'}</FieldLabel>
            <TextInput value={roman} onChange={setRoman} mono placeholder="XLII" />
          </div>
          <CopyableField
            label={locale === 'zh' ? '阿拉伯数字' : 'Arabic number'}
            value={arabicOut !== null ? String(arabicOut) : ''}
            placeholder={roman ? (locale === 'zh' ? '无效的罗马数字' : 'Invalid Roman numeral') : ''}
          />
        </div>
      </ToolCard>
    </div>
  );
}

/* 12. Base64 String Encoder/Decoder */
function utf8ToBase64(str: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  let b64 = btoa(bin);
  if (urlSafe) b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64;
}

function base64ToUtf8(b64: string): string {
  let clean = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
  while (clean.length % 4) clean += '=';
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function Base64StringConverterTool() {
  const { locale } = useApp();
  const [plain, setPlain] = useState('Hello, IT-Tools!');
  const [urlSafe, setUrlSafe] = useState(false);

  const [b64Input, setB64Input] = useState('SGVsbG8sIElULVRvb2xzIQ==');

  const encoded = useMemo(() => {
    try {
      return plain ? utf8ToBase64(plain, urlSafe) : '';
    } catch {
      return '';
    }
  }, [plain, urlSafe]);

  const { decoded, decodeError } = useMemo(() => {
    if (!b64Input.trim()) return { decoded: '', decodeError: null };
    try {
      return { decoded: base64ToUtf8(b64Input), decodeError: null };
    } catch {
      return {
        decoded: '',
        decodeError: locale === 'zh' ? '无效的 Base64 字符串' : 'Invalid Base64 string',
      };
    }
  }, [b64Input, locale]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '字符串 → Base64' : 'String to Base64'}>
        <div className="space-y-3.5">
          <ToggleSwitch checked={urlSafe} onChange={setUrlSafe} label="URL Safe" />
          <div>
            <FieldLabel>{locale === 'zh' ? '待编码文本' : 'String to encode'}</FieldLabel>
            <TextArea value={plain} onChange={setPlain} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? 'Base64 编码结果' : 'Base64 of string'}</FieldLabel>
              <CopyButton value={encoded} size="xs" />
            </div>
            <TextArea value={encoded} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? 'Base64 → 字符串' : 'Base64 to String'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '待解码的 Base64' : 'Base64 string to decode'}</FieldLabel>
            <TextArea value={b64Input} onChange={setB64Input} rows={4} />
          </div>
          <ErrorBanner message={decodeError} />
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '解码后的文本' : 'Decoded string'}</FieldLabel>
              <CopyButton value={decoded} size="xs" />
            </div>
            <TextArea value={decoded} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 13. Base64 File Converter */
export function Base64FileConverterTool() {
  const { locale } = useApp();
  const [fileBase64, setFileBase64] = useState('');
  const [fileName, setFileName] = useState('');
  const [b64ToFile, setB64ToFile] = useState('');
  const [downloadName, setDownloadName] = useState('file.png');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
    const reader = new FileReader();
    reader.onload = () => setFileBase64(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    if (!b64ToFile.trim()) return;
    const href = b64ToFile.trim().startsWith('data:')
      ? b64ToFile.trim()
      : `data:application/octet-stream;base64,${b64ToFile.trim()}`;
    const a = document.createElement('a');
    a.href = href;
    a.download = downloadName || 'download';
    a.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '文件 → Base64' : 'File to Base64'}>
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[var(--border-color)] hover:border-[var(--accent)] p-6 cursor-pointer transition-colors bg-[var(--bg-subtle)]">
            <Upload className="w-6 h-6 text-[var(--text-secondary)]" />
            <span className="text-sm text-[var(--text-secondary)]">
              {fileName || (locale === 'zh' ? '点击选择或拖入文件' : 'Click to choose a file')}
            </span>
            <input type="file" onChange={handleFile} className="hidden" />
          </label>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">Base64 Data URL</FieldLabel>
              <CopyButton value={fileBase64} size="xs" />
            </div>
            <TextArea value={fileBase64} readOnly rows={5} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? 'Base64 → 文件' : 'Base64 to File'}>
        <div className="space-y-4">
          <div>
            <FieldLabel>{locale === 'zh' ? '下载文件名' : 'File name'}</FieldLabel>
            <TextInput value={downloadName} onChange={setDownloadName} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? '输入 Base64 / Data URL' : 'Base64 string'}</FieldLabel>
            <TextArea
              value={b64ToFile}
              onChange={setB64ToFile}
              rows={5}
              placeholder="data:image/png;base64,..."
            />
          </div>
          {b64ToFile.trim().startsWith('data:image/') && (
            <div className="flex justify-center p-2 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)]">
              <img src={b64ToFile.trim()} alt="Preview" className="max-h-40 object-contain" />
            </div>
          )}
          <ActionButton onClick={handleDownload} disabled={!b64ToFile.trim()} className="w-full">
            <Download className="w-4 h-4" />
            {locale === 'zh' ? '下载文件' : 'Download file'}
          </ActionButton>
        </div>
      </ToolCard>
    </div>
  );
}

/* 14. Color Converter */
function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60; break;
      case gn: h = ((bn - rn) / d + 2) * 60; break;
      case bn: h = ((rn - gn) / d + 4) * 60; break;
    }
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return [0, 0, 0, 100];
  const c = ((1 - rn - k) / (1 - k)) * 100;
  const m = ((1 - gn - k) / (1 - k)) * 100;
  const y = ((1 - bn - k) / (1 - k)) * 100;
  return [Math.round(c), Math.round(m), Math.round(y), Math.round(k * 100)];
}

export function ColorConverterTool() {
  const { locale } = useApp();
  const [hex, setHex] = useState('#80d8d0');

  const rgb = useMemo(() => hexToRgb(hex) || [30, 165, 76], [hex]);
  const [r, g, b] = rgb;
  const [h, s, l] = useMemo(() => rgbToHsl(r, g, b), [r, g, b]);
  const [c, m, y, k] = useMemo(() => rgbToCmyk(r, g, b), [r, g, b]);
  const w = Math.round((Math.min(r, g, b) / 255) * 100);
  const bl = Math.round((1 - Math.max(r, g, b) / 255) * 100);

  return (
    <ToolCard className="space-y-4">
      <div className="flex items-center gap-4">
        <input
          type="color"
          value={rgbToHex(r, g, b)}
          onChange={(e) => setHex(e.target.value)}
          className="h-14 w-24 rounded-md border border-[var(--border-color)] cursor-pointer bg-transparent"
        />
        <div
          className="flex-1 h-14 rounded-md border border-[var(--border-color)] flex items-center justify-center font-mono text-sm font-semibold shadow-inner"
          style={{
            backgroundColor: rgbToHex(r, g, b),
            color: r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#111827' : '#ffffff',
          }}
        >
          {rgbToHex(r, g, b).toUpperCase()}
        </div>
      </div>

      <div className="space-y-2.5 pt-2">
        <InputRow
          label="HEX"
          value={hex}
          onChange={setHex}
          mono
          copyable
        />
        <InputRow
          label="RGB"
          value={`rgb(${r}, ${g}, ${b})`}
          readOnly
          mono
          copyable
        />
        <InputRow
          label="HSL"
          value={`hsl(${h}, ${s}%, ${l}%)`}
          readOnly
          mono
          copyable
        />
        <InputRow
          label="HWB"
          value={`hwb(${h} ${w}% ${bl}%)`}
          readOnly
          mono
          copyable
        />
        <InputRow
          label="CMYK"
          value={`device-cmyk(${c}% ${m}% ${y}% ${k}%)`}
          readOnly
          mono
          copyable
        />
        <InputRow
          label={locale === 'zh' ? 'CSS 变量' : 'CSS RGB Channels'}
          value={`${r} ${g} ${b}`}
          readOnly
          mono
          copyable
        />
      </div>
    </ToolCard>
  );
}

/* 15. Case Converter */
function tokenizeWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-./\\]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function CaseConverterTool() {
  const { locale } = useApp();
  const [text, setText] = useState('lorem ipsum dolor sit amet');

  const formats = useMemo(() => {
    const words = tokenizeWords(text);
    const lowerWords = words.map((w) => w.toLowerCase());
    const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

    return [
      { label: 'Lowercase', value: text.toLowerCase() },
      { label: 'Uppercase', value: text.toUpperCase() },
      { label: 'Camelcase', value: lowerWords.map((w, i) => (i === 0 ? w : cap(w))).join('') },
      { label: 'Pascalcase', value: lowerWords.map(cap).join('') },
      { label: 'Capitalcase', value: lowerWords.map(cap).join(' ') },
      { label: 'Constantcase', value: lowerWords.map((w) => w.toUpperCase()).join('_') },
      { label: 'Snakecase', value: lowerWords.join('_') },
      { label: 'Paramcase (kebab)', value: lowerWords.join('-') },
      { label: 'Dotcase', value: lowerWords.join('.') },
      { label: 'Pathcase', value: lowerWords.join('/') },
      { label: 'Headercase', value: lowerWords.map(cap).join('-') },
      {
        label: 'Sentencecase',
        value: lowerWords.length ? cap(lowerWords[0]) + (lowerWords.length > 1 ? ' ' + lowerWords.slice(1).join(' ') : '') : '',
      },
      {
        label: 'Mockingcase',
        value: text
          .split('')
          .map((ch, i) => (i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase()))
          .join(''),
      },
    ];
  }, [text]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入字符串' : 'Your string'}</FieldLabel>
        <TextInput value={text} onChange={setText} placeholder="Your string..." />
      </div>
      <div className="space-y-2 pt-2">
        {formats.map((f) => (
          <InputRow key={f.label} label={f.label} value={f.value} readOnly mono copyable />
        ))}
      </div>
    </ToolCard>
  );
}

/* 16. Text to NATO Alphabet */
const NATO_MAP: Record<string, string> = {
  a: 'Alfa', b: 'Bravo', c: 'Charlie', d: 'Delta', e: 'Echo', f: 'Foxtrot',
  g: 'Golf', h: 'Hotel', i: 'India', j: 'Juliett', k: 'Kilo', l: 'Lima',
  m: 'Mike', n: 'November', o: 'Oscar', p: 'Papa', q: 'Quebec', r: 'Romeo',
  s: 'Sierra', t: 'Tango', u: 'Uniform', v: 'Victor', w: 'Whiskey', x: 'X-ray',
  y: 'Yankee', z: 'Zulu',
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
  '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
};

export function TextToNatoAlphabetTool() {
  const { locale } = useApp();
  const [text, setText] = useState('IT-Tools');

  const nato = useMemo(
    () =>
      text
        .split('')
        .map((ch) => NATO_MAP[ch.toLowerCase()] ?? ch)
        .join(' '),
    [text],
  );

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入要转换为北约音标字母的文本' : 'Your text to convert to NATO phonetic alphabet'}</FieldLabel>
        <TextInput value={text} onChange={setText} placeholder="Put your text here..." />
      </div>
      <div>
        <div className="flex justify-between items-center mb-1">
          <FieldLabel className="mb-0">{locale === 'zh' ? '北约音标字母结果' : 'Your text in NATO phonetic alphabet'}</FieldLabel>
          <CopyButton value={nato} size="xs" />
        </div>
        <TextArea value={nato} readOnly rows={4} />
      </div>
    </ToolCard>
  );
}

/* 17. Text to ASCII Binary */
export function TextToBinaryTool() {
  const { locale } = useApp();
  const [text, setText] = useState('IT-Tools');
  const [binaryInput, setBinaryInput] = useState('01001001 01010100 00101101 01010100 01101111 01101111 01101100 01110011');

  const binaryOut = useMemo(
    () =>
      text
        .split('')
        .map((c) => c.charCodeAt(0).toString(2).padStart(8, '0'))
        .join(' '),
    [text],
  );

  const textOut = useMemo(() => {
    const clean = binaryInput.replace(/[^01]/g, '');
    if (!clean) return '';
    const chunks = clean.match(/.{1,8}/g) || [];
    return chunks.map((b) => String.fromCharCode(parseInt(b, 2))).join('');
  }, [binaryInput]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '文本 → 二进制' : 'Text to ASCII binary'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '输入文本' : 'Enter text'}</FieldLabel>
            <TextArea value={text} onChange={setText} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '二进制结果' : 'Binary output'}</FieldLabel>
              <CopyButton value={binaryOut} size="xs" />
            </div>
            <TextArea value={binaryOut} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? '二进制 → 文本' : 'ASCII binary to text'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '输入二进制' : 'Enter binary'}</FieldLabel>
            <TextArea value={binaryInput} onChange={setBinaryInput} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '文本结果' : 'Text output'}</FieldLabel>
              <CopyButton value={textOut} size="xs" />
            </div>
            <TextArea value={textOut} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 18. YAML <-> JSON Converter */
export function YamlJsonConverterTool() {
  const { locale } = useApp();
  const [mode, setMode] = useState<'yaml2json' | 'json2yaml'>('yaml2json');
  const [input, setInput] = useState(`name: IT-Tools\nversion: 1.0.0\nfeatures:\n  - crypto\n  - converter\n  - web\n`);

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: null };
    try {
      if (mode === 'yaml2json') {
        const parsed = yaml.load(input);
        return { output: JSON.stringify(parsed, null, 2), error: null };
      } else {
        const parsed = JSON.parse(input);
        return { output: yaml.dump(parsed, { indent: 2 }), error: null };
      }
    } catch (e: unknown) {
      return { output: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode]);

  const swap = () => {
    if (output) setInput(output);
    setMode((m) => (m === 'yaml2json' ? 'json2yaml' : 'yaml2json'));
  };

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SelectInput
          value={mode}
          onChange={setMode}
          options={[
            { label: 'YAML → JSON', value: 'yaml2json' },
            { label: 'JSON → YAML', value: 'json2yaml' },
          ]}
        />
        <ActionButton variant="secondary" onClick={swap}>
          {locale === 'zh' ? '切换方向并交换内容' : 'Swap direction'}
        </ActionButton>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{mode === 'yaml2json' ? 'YAML' : 'JSON'}</FieldLabel>
          <TextArea value={input} onChange={setInput} rows={12} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{mode === 'yaml2json' ? 'JSON' : 'YAML'}</FieldLabel>
            <CopyButton value={output} size="xs" />
          </div>
          <TextArea value={output} readOnly rows={12} />
        </div>
      </div>
    </ToolCard>
  );
}

/* 19. TOML <-> JSON Converter */
export function TomlJsonConverterTool() {
  const { locale } = useApp();
  const [mode, setMode] = useState<'toml2json' | 'json2toml'>('toml2json');
  const [input, setInput] = useState(`[package]\nname = "it-tools"\nversion = "1.0.0"\n\n[features]\nclient_only = true\ntools = 50\n`);

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: null };
    try {
      if (mode === 'toml2json') {
        const parsed = TOML.parse(input);
        return { output: JSON.stringify(parsed, null, 2), error: null };
      } else {
        const parsed = JSON.parse(input);
        return { output: TOML.stringify(parsed), error: null };
      }
    } catch (e: unknown) {
      return { output: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SelectInput
          value={mode}
          onChange={setMode}
          options={[
            { label: 'TOML → JSON', value: 'toml2json' },
            { label: 'JSON → TOML', value: 'json2toml' },
          ]}
        />
        <ActionButton
          variant="secondary"
          onClick={() => {
            if (output) setInput(output);
            setMode((m) => (m === 'toml2json' ? 'json2toml' : 'toml2json'));
          }}
        >
          {locale === 'zh' ? '交换方向' : 'Swap'}
        </ActionButton>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{mode === 'toml2json' ? 'TOML' : 'JSON'}</FieldLabel>
          <TextArea value={input} onChange={setInput} rows={12} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{mode === 'toml2json' ? 'JSON' : 'TOML'}</FieldLabel>
            <CopyButton value={output} size="xs" />
          </div>
          <TextArea value={output} readOnly rows={12} />
        </div>
      </div>
    </ToolCard>
  );
}

/* 20. Markdown to HTML */
export function MarkdownToHtmlTool() {
  const { locale } = useApp();
  const [md, setMd] = useState(`# IT-Tools Markdown\n\nConvert **Markdown** to clean *HTML* instantly.\n\n- Fast & client-side\n- Live HTML code & preview\n\n\`\`\`js\nconsole.log('Hello IT-Tools!');\n\`\`\``);
  const [tab, setTab] = useState<'html' | 'preview'>('html');

  const html = useMemo(() => marked.parse(md, { async: false }) as string, [md]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>Markdown</FieldLabel>
          <TextArea value={md} onChange={setMd} rows={14} />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setTab('html')}
                className={`px-2.5 py-0.5 rounded text-xs font-medium cursor-pointer ${
                  tab === 'html' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => setTab('preview')}
                className={`px-2.5 py-0.5 rounded text-xs font-medium cursor-pointer ${
                  tab === 'preview' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {locale === 'zh' ? '渲染预览' : 'Preview'}
              </button>
            </div>
            <CopyButton value={html} size="xs" />
          </div>
          {tab === 'html' ? (
            <TextArea value={html} readOnly rows={14} />
          ) : (
            <div
              className="h-[346px] overflow-y-auto rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4 text-sm space-y-2 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:bg-black/20 [&_pre]:p-2.5 [&_pre]:rounded [&_code]:font-mono"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </div>
      </div>
    </ToolCard>
  );
}
