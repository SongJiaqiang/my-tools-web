import React, { useMemo, useState } from 'react';
import { format as formatSql, type SqlLanguage } from 'sql-formatter';
import cronstrue from 'cronstrue';
import 'cronstrue/locales/zh_CN';
import yaml from 'js-yaml';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  CopyableField,
  ErrorBanner,
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

/* 30. JSON Prettify & Format */
function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[k] = sortObjectKeys((value as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return value;
}

export function JsonPrettifyTool() {
  const { locale } = useApp();
  const [raw, setRaw] = useState('{"hello":"world","foo":"bar","nested":{"b":2,"a":1}}');
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [minify, setMinify] = useState(false);

  const { formatted, error } = useMemo(() => {
    if (!raw.trim()) return { formatted: '', error: null };
    try {
      let parsed = JSON.parse(raw);
      if (sortKeys) parsed = sortObjectKeys(parsed);
      return {
        formatted: minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent),
        error: null,
      };
    } catch (e: unknown) {
      return { formatted: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [raw, indent, sortKeys, minify]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        <ToggleSwitch checked={sortKeys} onChange={setSortKeys} label={locale === 'zh' ? '按键名排序' : 'Sort keys'} />
        <ToggleSwitch checked={minify} onChange={setMinify} label={locale === 'zh' ? '压缩 (Minify)' : 'Minify'} />
        {!minify && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '缩进空格' : 'Indent size'}</span>
            <input
              type="number"
              min={0}
              max={8}
              value={indent}
              onChange={(e) => setIndent(Math.max(0, Math.min(8, Number(e.target.value) || 0)))}
              className="w-16 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-1 text-xs font-mono outline-none"
            />
          </div>
        )}
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '原始 JSON' : 'Your raw JSON'}</FieldLabel>
          <TextArea value={raw} onChange={setRaw} rows={14} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{locale === 'zh' ? '格式化结果' : 'Prettified version'}</FieldLabel>
            <CopyButton value={formatted} size="xs" />
          </div>
          <TextArea value={formatted} readOnly rows={14} />
        </div>
      </div>
    </ToolCard>
  );
}

/* 31. SQL Prettify & Format */
export function SqlPrettifyTool() {
  const { locale } = useApp();
  const [sql, setSql] = useState(
    'select u.id, u.name, count(o.id) as order_count from users u left join orders o on u.id = o.user_id where u.active = 1 group by u.id, u.name order by order_count desc limit 20;',
  );
  const [dialect, setDialect] = useState<SqlLanguage>('sql');
  const [keywordCase, setKeywordCase] = useState<'upper' | 'lower' | 'preserve'>('upper');

  const { formatted, error } = useMemo(() => {
    if (!sql.trim()) return { formatted: '', error: null };
    try {
      return {
        formatted: formatSql(sql, { language: dialect, keywordCase, tabWidth: 2 }),
        error: null,
      };
    } catch (e: unknown) {
      return { formatted: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [sql, dialect, keywordCase]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? 'SQL 方言' : 'Dialect'}</FieldLabel>
          <SelectInput
            value={dialect}
            onChange={setDialect}
            options={[
              { label: 'Standard SQL', value: 'sql' },
              { label: 'PostgreSQL', value: 'postgresql' },
              { label: 'MySQL', value: 'mysql' },
              { label: 'SQLite', value: 'sqlite' },
              { label: 'T-SQL (SQL Server)', value: 'tsql' },
              { label: 'BigQuery', value: 'bigquery' },
            ]}
          />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '关键字大小写' : 'Keyword case'}</FieldLabel>
          <SelectInput
            value={keywordCase}
            onChange={setKeywordCase}
            options={[
              { label: 'UPPERCASE', value: 'upper' },
              { label: 'lowercase', value: 'lower' },
              { label: 'Preserve', value: 'preserve' },
            ]}
          />
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '原始 SQL' : 'Your SQL query'}</FieldLabel>
          <TextArea value={sql} onChange={setSql} rows={12} />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <FieldLabel className="mb-0">{locale === 'zh' ? '格式化 SQL' : 'Prettified SQL'}</FieldLabel>
            <CopyButton value={formatted} size="xs" />
          </div>
          <TextArea value={formatted} readOnly rows={12} />
        </div>
      </div>
    </ToolCard>
  );
}

/* 32. Chmod Calculator */
type PermSet = { r: boolean; w: boolean; x: boolean };

export function ChmodCalculatorTool() {
  const { locale } = useApp();
  const [perms, setPerms] = useState<{ owner: PermSet; group: PermSet; public: PermSet }>({
    owner: { r: true, w: true, x: true },
    group: { r: true, w: false, x: true },
    public: { r: true, w: false, x: true },
  });

  const toggle = (who: 'owner' | 'group' | 'public', bit: 'r' | 'w' | 'x') => {
    setPerms((prev) => ({
      ...prev,
      [who]: { ...prev[who], [bit]: !prev[who][bit] },
    }));
  };

  const toOctal = (p: PermSet) => (p.r ? 4 : 0) + (p.w ? 2 : 0) + (p.x ? 1 : 0);
  const toSym = (p: PermSet) => (p.r ? 'r' : '-') + (p.w ? 'w' : '-') + (p.x ? 'x' : '-');

  const octal = `${toOctal(perms.owner)}${toOctal(perms.group)}${toOctal(perms.public)}`;
  const symbolic = `${toSym(perms.owner)}${toSym(perms.group)}${toSym(perms.public)}`;
  const cmd = `chmod ${octal} path`;

  const groups: { key: 'owner' | 'group' | 'public'; label: string }[] = [
    { key: 'owner', label: locale === 'zh' ? '所有者 (Owner)' : 'Owner (u)' },
    { key: 'group', label: locale === 'zh' ? '用户组 (Group)' : 'Group (g)' },
    { key: 'public', label: locale === 'zh' ? '其他人 (Public)' : 'Public (o)' },
  ];

  const bits: { key: 'r' | 'w' | 'x'; label: string; val: number }[] = [
    { key: 'r', label: locale === 'zh' ? '读取 (Read)' : 'Read (4)', val: 4 },
    { key: 'w', label: locale === 'zh' ? '写入 (Write)' : 'Write (2)', val: 2 },
    { key: 'x', label: locale === 'zh' ? '执行 (Execute)' : 'Execute (1)', val: 1 },
  ];

  return (
    <ToolCard className="space-y-6">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-color)]">
              <th className="py-2.5 text-left text-xs font-semibold text-[var(--text-secondary)]"></th>
              {groups.map((g) => (
                <th key={g.key} className="py-2.5 text-center font-semibold">
                  {g.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {bits.map((b) => (
              <tr key={b.key}>
                <td className="py-3 text-xs font-medium text-[var(--text-secondary)]">{b.label}</td>
                {groups.map((g) => (
                  <td key={g.key} className="py-3 text-center">
                    <input
                      type="checkbox"
                      checked={perms[g.key][b.key]}
                      onChange={() => toggle(g.key, b.key)}
                      className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-center py-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-color)]">
        <div className="text-4xl font-bold font-mono text-[var(--accent)] tracking-widest">{octal}</div>
        <div className="mt-1 text-lg font-mono text-[var(--text-secondary)]">{symbolic}</div>
      </div>

      <CopyableField label={locale === 'zh' ? '命令' : 'Command'} value={cmd} />
    </ToolCard>
  );
}

/* 33. Crontab Generator */
const CRON_PRESETS = [
  { expr: '* * * * *', en: 'Every minute', zh: '每分钟' },
  { expr: '*/5 * * * *', en: 'Every 5 minutes', zh: '每 5 分钟' },
  { expr: '0 * * * *', en: 'Every hour', zh: '每小时' },
  { expr: '0 0 * * *', en: 'Every day at midnight', zh: '每天零点' },
  { expr: '0 9 * * 1-5', en: 'Weekdays at 9:00 AM', zh: '工作日早 9 点' },
  { expr: '0 0 * * 0', en: 'Every Sunday at midnight', zh: '每周日零点' },
  { expr: '0 0 1 * *', en: 'First day of every month', zh: '每月 1 日零点' },
];

export function CrontabGeneratorTool() {
  const { locale } = useApp();
  const [expr, setExpr] = useState('40 * * * *');
  const [verbose, setVerbose] = useState(true);
  const [use24Hour, setUse24Hour] = useState(true);

  const { description, error } = useMemo(() => {
    try {
      const desc = cronstrue.toString(expr.trim(), {
        verbose,
        use24HourTimeFormat: use24Hour,
        locale: locale === 'zh' ? 'zh_CN' : 'en',
      });
      return { description: desc, error: null };
    } catch (e: unknown) {
      return { description: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [expr, verbose, use24Hour, locale]);

  return (
    <ToolCard className="space-y-5">
      <div>
        <FieldLabel>{locale === 'zh' ? 'Cron 表达式' : 'Crontab expression'}</FieldLabel>
        <TextInput
          value={expr}
          onChange={setExpr}
          mono
          className="text-center text-xl font-bold py-3 tracking-widest"
        />
      </div>

      {error ? (
        <ErrorBanner message={error} />
      ) : (
        <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-color)] p-5 text-center">
          <div className="text-lg font-medium text-[var(--accent)]">{description}</div>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-5">
        <ToggleSwitch checked={verbose} onChange={setVerbose} label={locale === 'zh' ? '详细描述' : 'Verbose'} />
        <ToggleSwitch checked={use24Hour} onChange={setUse24Hour} label={locale === 'zh' ? '24小时制' : '24-hour format'} />
      </div>

      <div>
        <FieldLabel>{locale === 'zh' ? '常用示例' : 'Common presets'}</FieldLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CRON_PRESETS.map((p) => (
            <button
              key={p.expr}
              type="button"
              onClick={() => setExpr(p.expr)}
              className="flex items-center justify-between px-3 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:border-[var(--accent)] text-xs transition-colors cursor-pointer"
            >
              <span className="font-mono font-semibold text-[var(--accent)]">{p.expr}</span>
              <span className="text-[var(--text-secondary)]">{locale === 'zh' ? p.zh : p.en}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-color)] p-3.5 text-xs font-mono text-[var(--text-secondary)] whitespace-pre overflow-x-auto">
{`┌────────────── minute (0 - 59)
│ ┌──────────── hour (0 - 23)
│ │ ┌────────── day of month (1 - 31)
│ │ │ ┌──────── month (1 - 12)
│ │ │ │ ┌────── day of week (0 - 6) (Sunday=0)
│ │ │ │ │
* * * * *`}
      </div>
    </ToolCard>
  );
}

/* 34. Docker Run to Docker Compose */
function tokenizeShellArgs(cmd: string): string[] {
  const cleaned = cmd.replace(/\\\r?\n/g, ' ').trim();
  const tokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) {
        tokens.push(cur);
        cur = '';
      }
    } else {
      cur += ch;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function convertDockerRun(cmd: string): string {
  const tokens = tokenizeShellArgs(cmd);
  let i = 0;
  if (tokens[i] === 'docker') i++;
  if (tokens[i] === 'run') i++;

  let name = '';
  let restart = '';
  let network = '';
  const ports: string[] = [];
  const volumes: string[] = [];
  const environment: string[] = [];
  let image = '';
  const extraCmd: string[] = [];

  while (i < tokens.length) {
    const t = tokens[i];
    if (image) {
      extraCmd.push(t);
      i++;
      continue;
    }
    if (t === '-p' || t === '--publish') {
      if (tokens[i + 1]) ports.push(tokens[++i]);
    } else if (t.startsWith('--publish=')) {
      ports.push(t.slice(10));
    } else if (t === '-v' || t === '--volume') {
      if (tokens[i + 1]) volumes.push(tokens[++i]);
    } else if (t.startsWith('--volume=')) {
      volumes.push(t.slice(9));
    } else if (t === '-e' || t === '--env') {
      if (tokens[i + 1]) environment.push(tokens[++i]);
    } else if (t.startsWith('--env=')) {
      environment.push(t.slice(6));
    } else if (t === '--name') {
      name = tokens[++i] || '';
    } else if (t.startsWith('--name=')) {
      name = t.slice(7);
    } else if (t === '--restart') {
      restart = tokens[++i] || '';
    } else if (t.startsWith('--restart=')) {
      restart = t.slice(10);
    } else if (t === '--network' || t === '--net') {
      network = tokens[++i] || '';
    } else if (t.startsWith('--network=')) {
      network = t.slice(10);
    } else if (t === '-d' || t === '--detach' || t === '--rm' || t === '-it' || t === '-i' || t === '-t') {
      // ignore interactive/detach flags
    } else if (t.startsWith('-')) {
      // skip unknown flag value if next doesn't start with -
      if (!t.includes('=') && tokens[i + 1] && !tokens[i + 1].startsWith('-')) i++;
    } else {
      image = t;
    }
    i++;
  }

  if (!image) return '';

  const serviceName =
    name || image.split('/').pop()?.split(':')[0]?.replace(/[^a-zA-Z0-9_-]/g, '') || 'app';
  const service: Record<string, unknown> = { image };
  if (name) service.container_name = name;
  if (restart) service.restart = restart;
  if (ports.length) service.ports = ports;
  if (volumes.length) service.volumes = volumes;
  if (environment.length) service.environment = environment;
  if (network) service.networks = [network];
  if (extraCmd.length) service.command = extraCmd.join(' ');

  const doc: Record<string, unknown> = {
    services: { [serviceName]: service },
  };
  if (network) {
    doc.networks = { [network]: { external: true } };
  }
  return yaml.dump(doc, { indent: 2 });
}

export function DockerRunToComposeTool() {
  const { locale } = useApp();
  const [cmd, setCmd] = useState(
    'docker run -d --name my-nginx --restart unless-stopped -p 8080:80 -v /var/www:/usr/share/nginx/html -e NGINX_HOST=example.com nginx:alpine',
  );

  const compose = useMemo(() => convertDockerRun(cmd), [cmd]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? 'Docker run 命令' : 'Your docker run command'}</FieldLabel>
        <TextArea value={cmd} onChange={setCmd} rows={4} />
      </div>
      <div>
        <div className="flex justify-between items-center mb-1">
          <FieldLabel className="mb-0">docker-compose.yml</FieldLabel>
          <CopyButton value={compose} size="xs" />
        </div>
        <TextArea value={compose} readOnly rows={12} />
      </div>
    </ToolCard>
  );
}

/* 35. Git Cheatsheet */
const GIT_SECTIONS = [
  {
    title: { en: 'Setup & Init', zh: '初始化与配置' },
    items: [
      { cmd: 'git config --global user.name "Your Name"', desc: 'Set global author name' },
      { cmd: 'git config --global user.email "you@example.com"', desc: 'Set global author email' },
      { cmd: 'git init', desc: 'Initialize a new local repository' },
      { cmd: 'git clone <url>', desc: 'Clone a remote repository' },
    ],
  },
  {
    title: { en: 'Stage & Commit', zh: '暂存与提交' },
    items: [
      { cmd: 'git status', desc: 'Check working tree status' },
      { cmd: 'git add -A', desc: 'Stage all changes' },
      { cmd: 'git commit -m "message"', desc: 'Commit staged changes' },
      { cmd: 'git commit --amend --no-edit', desc: 'Add staged changes to last commit' },
    ],
  },
  {
    title: { en: 'Branch & Merge', zh: '分支与合并' },
    items: [
      { cmd: 'git switch -c <branch>', desc: 'Create and switch to new branch' },
      { cmd: 'git branch -a', desc: 'List local and remote branches' },
      { cmd: 'git merge <branch>', desc: 'Merge specified branch into current branch' },
      { cmd: 'git rebase main', desc: 'Reapply commits on top of main' },
      { cmd: 'git branch -d <branch>', desc: 'Delete a merged local branch' },
    ],
  },
  {
    title: { en: 'Undo & Stash', zh: '撤销与暂存' },
    items: [
      { cmd: 'git stash push -m "wip"', desc: 'Temporarily shelve uncommitted changes' },
      { cmd: 'git stash pop', desc: 'Restore latest stashed changes' },
      { cmd: 'git reset --soft HEAD~1', desc: 'Undo last commit, keep changes staged' },
      { cmd: 'git restore <file>', desc: 'Discard unstaged changes in a file' },
      { cmd: 'git log --oneline --graph --all -n 15', desc: 'Compact commit graph' },
    ],
  },
];

export function GitCheatsheetTool() {
  const { locale, t } = useApp();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GIT_SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (it) => !q || it.cmd.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q),
      ),
    })).filter((sec) => sec.items.length > 0);
  }, [search]);

  return (
    <div className="space-y-4">
      <TextInput
        value={search}
        onChange={setSearch}
        placeholder={locale === 'zh' ? '搜索 Git 命令...' : 'Search Git commands...'}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((sec) => (
          <ToolCard key={sec.title.en} title={t(sec.title)}>
            <div className="space-y-3">
              {sec.items.map((item) => (
                <div key={item.cmd} className="space-y-1">
                  <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                  <CopyableField value={item.cmd} />
                </div>
              ))}
            </div>
          </ToolCard>
        ))}
      </div>
    </div>
  );
}

/* 36. Random Port Generator */
export function RandomPortGeneratorTool() {
  const { locale } = useApp();
  const [port, setPort] = useState(() => Math.floor(Math.random() * (65535 - 1024 + 1)) + 1024);

  const refresh = () => {
    setPort(Math.floor(Math.random() * (65535 - 1024 + 1)) + 1024);
  };

  return (
    <ToolCard className="text-center py-8 space-y-5">
      <div className="text-5xl font-bold font-mono text-[var(--accent)] tracking-wider">{port}</div>
      <div className="flex justify-center gap-3">
        <CopyButton value={String(port)} label={locale === 'zh' ? '复制端口' : 'Copy'} variant="primary" size="md" />
        <ActionButton variant="secondary" onClick={refresh}>
          <RefreshCw className="w-4 h-4" />
          {locale === 'zh' ? '刷新' : 'Refresh'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}

/* 37. Regex Tester */
export function RegexTesterTool() {
  const { locale } = useApp();
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('Contact us at support@it-tools.tech or dev@example.org for more info.');

  const { matches, error } = useMemo(() => {
    if (!pattern) return { matches: [] as { match: string; index: number; groups: string[] }[], error: null };
    try {
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      const re = new RegExp(pattern, safeFlags);
      const list: { match: string; index: number; groups: string[] }[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard < 200) {
        guard++;
        list.push({ match: m[0], index: m.index, groups: m.slice(1) });
        if (m[0] === '') re.lastIndex++;
      }
      return { matches: list, error: null };
    } catch (e: unknown) {
      return { matches: [], error: e instanceof Error ? e.message : String(e) };
    }
  }, [pattern, flags, text]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-3">
          <FieldLabel>{locale === 'zh' ? '正则表达式' : 'Regular expression'}</FieldLabel>
          <TextInput value={pattern} onChange={setPattern} mono placeholder="[a-z]+" />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '标志 (Flags)' : 'Flags'}</FieldLabel>
          <TextInput value={flags} onChange={setFlags} mono placeholder="gim" />
        </div>
      </div>

      <ErrorBanner message={error} />

      <div>
        <FieldLabel>{locale === 'zh' ? '测试文本' : 'Test text'}</FieldLabel>
        <TextArea value={text} onChange={setText} rows={5} />
      </div>

      <div>
        <FieldLabel>
          {locale === 'zh' ? `匹配结果 (${matches.length} 项)` : `Matches (${matches.length})`}
        </FieldLabel>
        {matches.length === 0 ? (
          <div className="text-xs text-[var(--text-secondary)] py-3">
            {locale === 'zh' ? '无匹配项' : 'No matches found'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-color)] border border-[var(--border-color)] rounded-lg overflow-hidden text-xs font-mono">
            {matches.map((m, idx) => (
              <div key={idx} className="px-3.5 py-2.5 bg-[var(--bg-subtle)]/50 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--accent)]">#{idx + 1}: {m.match}</span>
                  <span className="text-[var(--text-secondary)]">index: {m.index}</span>
                </div>
                {m.groups.length > 0 && (
                  <div className="text-[var(--text-secondary)]">
                    Groups: {m.groups.map((g, gi) => `$${gi + 1}="${g ?? ''}"`).join('  ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </ToolCard>
  );
}
