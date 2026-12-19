import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  ErrorBanner,
  FieldLabel,
  SelectInput,
  TextArea,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

/* 42. JSON <-> CSV Converter */
function jsonToCsv(jsonStr: string, delimiter: string): string {
  const parsed = JSON.parse(jsonStr);
  const rows: Record<string, unknown>[] = Array.isArray(parsed) ? parsed : [parsed];
  if (!rows.length) return '';
  const headers = Array.from(
    rows.reduce((set, row) => {
      if (row && typeof row === 'object') Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const escapeCell = (val: unknown) => {
    const s = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
    if (s.includes(delimiter) || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.map(escapeCell).join(delimiter)];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row?.[h])).join(delimiter));
  }
  return lines.join('\n');
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const res: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      res.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  res.push(cur);
  return res;
}

function csvToJson(csvStr: string, delimiter: string): string {
  const lines = csvStr.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return '[]';
  const headers = parseCsvLine(lines[0], delimiter);
  const out = lines.slice(1).map((line) => {
    const vals = parseCsvLine(line, delimiter);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i] ?? '';
    });
    return obj;
  });
  return JSON.stringify(out, null, 2);
}

export function JsonCsvConverterTool() {
  const { locale } = useApp();
  const [mode, setMode] = useState<'json2csv' | 'csv2json'>('json2csv');
  const [delimiter, setDelimiter] = useState<',' | ';' | '\t'>(',');
  const [input, setInput] = useState(
    '[\n  {"id": 1, "name": "Alice", "role": "Engineer"},\n  {"id": 2, "name": "Bob", "role": "Designer"}\n]',
  );

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: null };
    try {
      return {
        output: mode === 'json2csv' ? jsonToCsv(input, delimiter) : csvToJson(input, delimiter),
        error: null,
      };
    } catch (e: unknown) {
      return { output: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode, delimiter]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SelectInput
          value={mode}
          onChange={setMode}
          options={[
            { label: 'JSON → CSV', value: 'json2csv' },
            { label: 'CSV → JSON', value: 'csv2json' },
          ]}
        />
        <SelectInput
          value={delimiter}
          onChange={setDelimiter}
          options={[
            { label: locale === 'zh' ? '逗号 (,)' : 'Comma (,)', value: ',' },
            { label: locale === 'zh' ? '分号 (;)' : 'Semicolon (;)', value: ';' },
            { label: 'Tab (\\t)', value: '\t' },
          ]}
        />
        <ActionButton
          variant="secondary"
          onClick={() => {
            if (output) setInput(output);
            setMode((m) => (m === 'json2csv' ? 'csv2json' : 'json2csv'));
          }}
        >
          {locale === 'zh' ? '切换方向' : 'Swap'}
        </ActionButton>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{mode === 'json2csv' ? 'JSON' : 'CSV'}</FieldLabel>
          <TextArea value={input} onChange={setInput} rows={12} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{mode === 'json2csv' ? 'CSV' : 'JSON'}</FieldLabel>
            <CopyButton value={output} size="xs" />
          </div>
          <TextArea value={output} readOnly rows={12} />
        </div>
      </div>
    </ToolCard>
  );
}

/* 43. XML Formatter */
function formatXmlString(xml: string, minify: boolean): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error(parseErr.textContent || 'Invalid XML');
  }
  const clean = xml.replace(/>\s+</g, '><').trim();
  if (minify) return clean;

  const tokens = clean.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n');
  let indent = 0;
  const lines: string[] = [];
  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    if (/^<\/.+>/.test(trimmed)) {
      indent = Math.max(0, indent - 1);
    }
    lines.push('  '.repeat(indent) + trimmed);
    if (/^<[^!?/][^>]*[^/]>$/.test(trimmed) && !trimmed.includes('</')) {
      indent++;
    }
  }
  return lines.join('\n');
}

export function XmlFormatterTool() {
  const { locale } = useApp();
  const [xml, setXml] = useState('<tools><tool id="1"><name>IT-Tools</name><clientOnly>true</clientOnly></tool></tools>');
  const [minify, setMinify] = useState(false);

  const { formatted, error } = useMemo(() => {
    if (!xml.trim()) return { formatted: '', error: null };
    try {
      return { formatted: formatXmlString(xml, minify), error: null };
    } catch (e: unknown) {
      return { formatted: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [xml, minify]);

  return (
    <ToolCard className="space-y-4">
      <ToggleSwitch checked={minify} onChange={setMinify} label={locale === 'zh' ? '压缩 (Minify)' : 'Minify'} />
      <ErrorBanner message={error} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '原始 XML' : 'Your XML'}</FieldLabel>
          <TextArea value={xml} onChange={setXml} rows={12} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{locale === 'zh' ? '格式化 XML' : 'Formatted XML'}</FieldLabel>
            <CopyButton value={formatted} size="xs" />
          </div>
          <TextArea value={formatted} readOnly rows={12} />
        </div>
      </div>
    </ToolCard>
  );
}
