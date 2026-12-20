import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  CopyableField,
  ErrorBanner,
  FieldLabel,
  InputRow,
  TextArea,
  TextInput,
  ToolCard,
} from '../components/ui';

/* 21. URL Encoder / Decoder */
export function UrlEncoderTool() {
  const { locale } = useApp();
  const [toEncode, setToEncode] = useState('Hello world :) https://it-tools.tech/?q=开发');
  const [toDecode, setToDecode] = useState('Hello%20world%20%3A)%20https%3A%2F%2Fit-tools.tech%2F%3Fq%3D%E5%BC%80%E5%8F%91');

  const encoded = useMemo(() => {
    try {
      return encodeURIComponent(toEncode);
    } catch {
      return '';
    }
  }, [toEncode]);

  const { decoded, decodeErr } = useMemo(() => {
    try {
      return { decoded: decodeURIComponent(toDecode), decodeErr: null };
    } catch {
      return {
        decoded: '',
        decodeErr: locale === 'zh' ? '无效的 URL 编码序列' : 'Malformed URI sequence',
      };
    }
  }, [toDecode, locale]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? 'URL 编码' : 'Encode'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '待编码文本' : 'Your string'}</FieldLabel>
            <TextArea value={toEncode} onChange={setToEncode} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '编码结果' : 'Your string encoded'}</FieldLabel>
              <CopyButton value={encoded} size="xs" />
            </div>
            <TextArea value={encoded} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? 'URL 解码' : 'Decode'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '待解码的 URL 字符串' : 'Your encoded string'}</FieldLabel>
            <TextArea value={toDecode} onChange={setToDecode} rows={4} />
          </div>
          <ErrorBanner message={decodeErr} />
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '解码结果' : 'Your string decoded'}</FieldLabel>
              <CopyButton value={decoded} size="xs" />
            </div>
            <TextArea value={decoded} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 22. HTML Entities */
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function HtmlEntitiesTool() {
  const { locale } = useApp();
  const [raw, setRaw] = useState('<title>IT Tools & "Utilities"</title>');
  const [escapedInput, setEscapedInput] = useState('&lt;title&gt;IT Tools &amp; &quot;Utilities&quot;&lt;/title&gt;');

  const escaped = useMemo(
    () => raw.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch),
    [raw],
  );

  const unescaped = useMemo(() => {
    const doc = new DOMParser().parseFromString(escapedInput, 'text/html');
    return doc.documentElement.textContent || '';
  }, [escapedInput]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '转义 HTML 实体' : 'Escape HTML entities'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '原始字符串' : 'Your string'}</FieldLabel>
            <TextArea value={raw} onChange={setRaw} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '转义结果' : 'Your string escaped'}</FieldLabel>
              <CopyButton value={escaped} size="xs" />
            </div>
            <TextArea value={escaped} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? '反转义 HTML 实体' : 'Unescape HTML entities'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '已转义的字符串' : 'Your escaped string'}</FieldLabel>
            <TextArea value={escapedInput} onChange={setEscapedInput} rows={4} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '还原结果' : 'Your string unescaped'}</FieldLabel>
              <CopyButton value={unescaped} size="xs" />
            </div>
            <TextArea value={unescaped} readOnly rows={4} />
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 23. URL Parser */
export function UrlParserTool() {
  const { locale } = useApp();
  const [urlStr, setUrlStr] = useState(
    'https://me:pwd@it-tools.tech:3000/url-parser?key1=value&key2=value2#section',
  );

  const parsed = useMemo(() => {
    try {
      const u = new URL(urlStr.trim());
      return { url: u, params: Array.from(u.searchParams.entries()), error: null };
    } catch {
      return {
        url: null,
        params: [] as [string, string][],
        error: urlStr.trim() ? (locale === 'zh' ? '无效的 URL' : 'Invalid URL') : null,
      };
    }
  }, [urlStr, locale]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入要解析的 URL' : 'Your URL to parse'}</FieldLabel>
        <TextInput value={urlStr} onChange={setUrlStr} mono />
      </div>
      <ErrorBanner message={parsed.error} />
      {parsed.url && (
        <div className="space-y-2.5 pt-1">
          <InputRow label="Protocol" value={parsed.url.protocol} readOnly mono copyable />
          <InputRow label="Username" value={parsed.url.username} readOnly mono copyable />
          <InputRow label="Password" value={parsed.url.password} readOnly mono copyable />
          <InputRow label="Hostname" value={parsed.url.hostname} readOnly mono copyable />
          <InputRow label="Port" value={parsed.url.port} readOnly mono copyable />
          <InputRow label="Pathname" value={parsed.url.pathname} readOnly mono copyable />
          <InputRow label="Search" value={parsed.url.search} readOnly mono copyable />
          <InputRow label="Hash" value={parsed.url.hash} readOnly mono copyable />

          {parsed.params.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-color)]">
              <FieldLabel>{locale === 'zh' ? '查询参数 (Params)' : 'Query Params'}</FieldLabel>
              <div className="space-y-2">
                {parsed.params.map(([k, v], i) => (
                  <div key={`${k}-${i}`} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <CopyableField value={k} />
                    <CopyableField value={v} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </ToolCard>
  );
}

/* 24. Basic Auth Generator */
export function BasicAuthGeneratorTool() {
  const { locale } = useApp();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('secret123');

  const header = useMemo(() => {
    const bytes = new TextEncoder().encode(`${username}:${password}`);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return `Authorization: Basic ${btoa(bin)}`;
  }, [username, password]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '用户名' : 'Username'}</FieldLabel>
          <TextInput value={username} onChange={setUsername} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '密码' : 'Password'}</FieldLabel>
          <TextInput value={password} onChange={setPassword} />
        </div>
      </div>
      <CopyableField label={locale === 'zh' ? 'Authorization 请求头' : 'Authorization header'} value={header} />
    </ToolCard>
  );
}

/* 25. JWT Parser */
const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE5MDAwMDAwMDB9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

const CLAIM_NAMES: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject',
  aud: 'Audience',
  exp: 'Expiration Time',
  nbf: 'Not Before',
  iat: 'Issued At',
  jti: 'JWT ID',
  alg: 'Algorithm',
  typ: 'Type',
  kid: 'Key ID',
};

function decodeJwtSegment(seg: string): Record<string, unknown> {
  let clean = seg.replace(/-/g, '+').replace(/_/g, '/');
  while (clean.length % 4) clean += '=';
  const bin = atob(clean);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function JwtParserTool() {
  const { locale } = useApp();
  const [jwt, setJwt] = useState(SAMPLE_JWT);

  const parsed = useMemo(() => {
    const parts = jwt.trim().split('.');
    if (parts.length < 2) {
      return { header: null, payload: null, signature: '', error: locale === 'zh' ? '无效的 JWT 格式' : 'Invalid JWT format' };
    }
    try {
      const header = decodeJwtSegment(parts[0]);
      const payload = decodeJwtSegment(parts[1]);
      return { header, payload, signature: parts[2] || '', error: null };
    } catch {
      return { header: null, payload: null, signature: '', error: locale === 'zh' ? '无法解码 JWT Header 或 Payload' : 'Unable to decode JWT header or payload' };
    }
  }, [jwt, locale]);

  const formatClaimValue = (k: string, v: unknown): string => {
    if ((k === 'iat' || k === 'exp' || k === 'nbf') && typeof v === 'number') {
      return `${v} (${new Date(v * 1000).toLocaleString()})`;
    }
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
  };

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? 'JWT Token' : 'JWT to decode'}</FieldLabel>
        <TextArea value={jwt} onChange={setJwt} rows={3} />
      </div>
      <ErrorBanner message={parsed.error} />

      {parsed.header && parsed.payload && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="rounded-lg border border-[var(--border-color)] overflow-hidden">
            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-color)] flex justify-between items-center">
              <span className="text-xs font-semibold uppercase tracking-wide text-rose-500">Header</span>
              <CopyButton value={JSON.stringify(parsed.header, null, 2)} size="xs" />
            </div>
            <div className="divide-y divide-[var(--border-color)] text-xs font-mono">
              {Object.entries(parsed.header).map(([k, v]) => (
                <div key={k} className="px-3.5 py-2 flex items-start justify-between gap-3">
                  <span className="text-[var(--text-secondary)] shrink-0">
                    {k} {CLAIM_NAMES[k] ? `(${CLAIM_NAMES[k]})` : ''}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium text-right break-words min-w-0">{formatClaimValue(k, v)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-color)] overflow-hidden">
            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-color)] flex justify-between items-center">
              <span className="text-xs font-semibold uppercase tracking-wide text-purple-500">Payload</span>
              <CopyButton value={JSON.stringify(parsed.payload, null, 2)} size="xs" />
            </div>
            <div className="divide-y divide-[var(--border-color)] text-xs font-mono">
              {Object.entries(parsed.payload).map(([k, v]) => (
                <div key={k} className="px-3.5 py-2 flex items-start justify-between gap-3">
                  <span className="text-[var(--text-secondary)] shrink-0">
                    {k} {CLAIM_NAMES[k] ? `(${CLAIM_NAMES[k]})` : ''}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium text-right break-words min-w-0">{formatClaimValue(k, v)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ToolCard>
  );
}

/* 26. HTTP Status Codes */
const HTTP_STATUS_LIST = [
  { code: 100, name: 'Continue', desc: 'Initial part of request received; client should continue.', cat: '1xx Informational' },
  { code: 101, name: 'Switching Protocols', desc: 'Server is switching protocols as requested (e.g. WebSocket).', cat: '1xx Informational' },
  { code: 200, name: 'OK', desc: 'Request succeeded.', cat: '2xx Success' },
  { code: 201, name: 'Created', desc: 'Request succeeded and a new resource was created.', cat: '2xx Success' },
  { code: 202, name: 'Accepted', desc: 'Request accepted for processing, not yet completed.', cat: '2xx Success' },
  { code: 204, name: 'No Content', desc: 'Request succeeded with no body to return.', cat: '2xx Success' },
  { code: 206, name: 'Partial Content', desc: 'Server is delivering only part of the resource (Range header).', cat: '2xx Success' },
  { code: 301, name: 'Moved Permanently', desc: 'Resource permanently moved to a new URL.', cat: '3xx Redirection' },
  { code: 302, name: 'Found', desc: 'Resource temporarily resides under a different URI.', cat: '3xx Redirection' },
  { code: 304, name: 'Not Modified', desc: 'Cached version is still valid; no body transmitted.', cat: '3xx Redirection' },
  { code: 307, name: 'Temporary Redirect', desc: 'Temporary redirect preserving HTTP method.', cat: '3xx Redirection' },
  { code: 308, name: 'Permanent Redirect', desc: 'Permanent redirect preserving HTTP method.', cat: '3xx Redirection' },
  { code: 400, name: 'Bad Request', desc: 'Server cannot process the request due to client syntax error.', cat: '4xx Client Error' },
  { code: 401, name: 'Unauthorized', desc: 'Authentication is required and has failed or not been provided.', cat: '4xx Client Error' },
  { code: 403, name: 'Forbidden', desc: 'Server understood the request but refuses to authorize it.', cat: '4xx Client Error' },
  { code: 404, name: 'Not Found', desc: 'Requested resource could not be found on the server.', cat: '4xx Client Error' },
  { code: 405, name: 'Method Not Allowed', desc: 'Request HTTP method is not supported for this resource.', cat: '4xx Client Error' },
  { code: 408, name: 'Request Timeout', desc: 'Server timed out waiting for the request.', cat: '4xx Client Error' },
  { code: 409, name: 'Conflict', desc: 'Request conflicts with current state of the target resource.', cat: '4xx Client Error' },
  { code: 410, name: 'Gone', desc: 'Resource is no longer available and will not return.', cat: '4xx Client Error' },
  { code: 413, name: 'Payload Too Large', desc: 'Request entity exceeds server limits.', cat: '4xx Client Error' },
  { code: 415, name: 'Unsupported Media Type', desc: 'Media format of requested data is not supported.', cat: '4xx Client Error' },
  { code: 418, name: "I'm a teapot", desc: 'Server refuses to brew coffee with a teapot (RFC 2324).', cat: '4xx Client Error' },
  { code: 422, name: 'Unprocessable Content', desc: 'Request was well-formed but has semantic validation errors.', cat: '4xx Client Error' },
  { code: 429, name: 'Too Many Requests', desc: 'Client exceeded rate limit.', cat: '4xx Client Error' },
  { code: 500, name: 'Internal Server Error', desc: 'Unexpected condition prevented the server from fulfilling the request.', cat: '5xx Server Error' },
  { code: 501, name: 'Not Implemented', desc: 'Server does not support the functionality required.', cat: '5xx Server Error' },
  { code: 502, name: 'Bad Gateway', desc: 'Server received an invalid response from an upstream server.', cat: '5xx Server Error' },
  { code: 503, name: 'Service Unavailable', desc: 'Server is temporarily overloaded or down for maintenance.', cat: '5xx Server Error' },
  { code: 504, name: 'Gateway Timeout', desc: 'Upstream server failed to respond in time.', cat: '5xx Server Error' },
];

export function HttpStatusCodesTool() {
  const { locale } = useApp();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return HTTP_STATUS_LIST;
    return HTTP_STATUS_LIST.filter(
      (s) =>
        String(s.code).includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.desc.toLowerCase().includes(q) ||
        s.cat.toLowerCase().includes(q),
    );
  }, [search]);

  const badgeColor = (code: number) => {
    if (code < 200) return 'bg-sky-500/15 text-sky-500';
    if (code < 300) return 'bg-[var(--accent-soft)] text-[var(--accent)]';
    if (code < 400) return 'bg-amber-500/15 text-amber-500';
    if (code < 500) return 'bg-orange-500/15 text-orange-500';
    return 'bg-red-500/15 text-red-500';
  };

  return (
    <div className="space-y-4">
      <TextInput
        value={search}
        onChange={setSearch}
        placeholder={locale === 'zh' ? '搜索状态码或描述 (如 404, timeout, redirect)...' : 'Search status code (e.g. 404, timeout, redirect)...'}
      />
      <div className="space-y-2.5">
        {filtered.map((s) => (
          <div
            key={s.code}
            className="flex items-start gap-3.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-3"
          >
            <span className={`px-2.5 py-1 rounded font-mono text-sm font-bold shrink-0 ${badgeColor(s.code)}`}>
              {s.code}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">{s.name}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{s.desc}</div>
            </div>
            <span className="hidden sm:inline text-[11px] text-[var(--text-secondary)] shrink-0">{s.cat}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 27. User-Agent Parser */
function parseUA(ua: string) {
  const browserMatch =
    ua.match(/(Edg|OPR|Chrome|Firefox|Safari|MSIE|Trident)\/([\d.]+)/) ||
    ua.match(/(Version)\/([\d.]+).*Safari/);
  let browser = 'Unknown';
  let browserVersion = '—';
  if (browserMatch) {
    browser = browserMatch[1] === 'Edg' ? 'Edge' : browserMatch[1] === 'OPR' ? 'Opera' : browserMatch[1];
    browserVersion = browserMatch[2];
  }

  let engine = 'Unknown';
  if (/Gecko\/\d/.test(ua)) engine = 'Gecko';
  else if (/AppleWebKit/.test(ua)) engine = /Chrome|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit';
  else if (/Trident/.test(ua)) engine = 'Trident';

  let os = 'Unknown';
  if (/Windows NT 10\.0/.test(ua)) os = 'Windows 10/11';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Mac OS X ([\d_]+)/.test(ua)) os = `macOS ${RegExp.$1.replace(/_/g, '.')}`;
  else if (/Android ([\d.]+)/.test(ua)) os = `Android ${RegExp.$1}`;
  else if (/iPhone OS ([\d_]+)/.test(ua)) os = `iOS ${RegExp.$1.replace(/_/g, '.')}`;
  else if (/Linux/.test(ua)) os = 'Linux';

  let device = 'Desktop';
  if (/iPad|Tablet/i.test(ua)) device = 'Tablet';
  else if (/Mobile|iPhone|Android/i.test(ua)) device = 'Mobile';
  else if (/bot|crawler|spider/i.test(ua)) device = 'Bot';

  let cpu = 'Unknown';
  if (/arm64|aarch64/i.test(ua)) cpu = 'ARM64';
  else if (/x86_64|Win64|x64|WOW64/i.test(ua)) cpu = 'x86_64 (amd64)';
  else if (/Intel Mac/i.test(ua)) cpu = 'Intel / Apple Silicon';

  return { browser, browserVersion, engine, os, device, cpu };
}

export function UserAgentParserTool() {
  const { locale } = useApp();
  const [ua, setUa] = useState(() => navigator.userAgent);
  const info = useMemo(() => parseUA(ua), [ua]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <FieldLabel className="mb-0">User-Agent</FieldLabel>
          <ActionButton variant="secondary" onClick={() => setUa(navigator.userAgent)} className="py-1 px-2.5 text-xs">
            {locale === 'zh' ? '使用当前浏览器 UA' : 'Use current UA'}
          </ActionButton>
        </div>
        <TextArea value={ua} onChange={setUa} rows={3} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { label: locale === 'zh' ? '浏览器' : 'Browser', val: `${info.browser} ${info.browserVersion}` },
          { label: locale === 'zh' ? '渲染引擎' : 'Engine', val: info.engine },
          { label: locale === 'zh' ? '操作系统' : 'OS', val: info.os },
          { label: locale === 'zh' ? '设备类型' : 'Device', val: info.device },
          { label: locale === 'zh' ? 'CPU 架构' : 'CPU', val: info.cpu },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3.5">
            <div className="text-xs text-[var(--text-secondary)]">{item.label}</div>
            <div className="mt-1 text-sm font-semibold font-mono">{item.val}</div>
          </div>
        ))}
      </div>
    </ToolCard>
  );
}

/* 28. MIME Types */
const MIME_TABLE: [string, string][] = [
  ['.json', 'application/json'],
  ['.js', 'text/javascript'],
  ['.mjs', 'text/javascript'],
  ['.ts', 'application/typescript'],
  ['.html', 'text/html'],
  ['.css', 'text/css'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg / .jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.ico', 'image/vnd.microsoft.icon'],
  ['.pdf', 'application/pdf'],
  ['.zip', 'application/zip'],
  ['.gz', 'application/gzip'],
  ['.tar', 'application/x-tar'],
  ['.xml', 'application/xml'],
  ['.yaml / .yml', 'application/yaml'],
  ['.csv', 'text/csv'],
  ['.txt', 'text/plain'],
  ['.md', 'text/markdown'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
  ['.wasm', 'application/wasm'],
];

export function MimeTypesTool() {
  const { locale } = useApp();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MIME_TABLE;
    return MIME_TABLE.filter(([ext, mime]) => ext.includes(q) || mime.includes(q));
  }, [query]);

  return (
    <ToolCard className="space-y-4">
      <TextInput
        value={query}
        onChange={setQuery}
        placeholder={locale === 'zh' ? '搜索扩展名或 MIME 类型 (如 .svg, json, image)...' : 'Search extension or MIME type (e.g. .svg, json, image)...'}
      />
      <div className="divide-y divide-[var(--border-color)] border border-[var(--border-color)] rounded-lg overflow-hidden">
        {rows.map(([ext, mime]) => (
          <div key={ext} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm bg-[var(--bg-subtle)]/50">
            <span className="font-mono font-semibold text-[var(--accent)]">{ext}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-[var(--text-primary)]">{mime}</span>
              <CopyButton value={mime} size="xs" />
            </div>
          </div>
        ))}
      </div>
    </ToolCard>
  );
}

/* 29. Keycode Info */
export function KeycodeInfoTool() {
  const { locale } = useApp();
  const [eventInfo, setEventInfo] = useState<{
    key: string;
    code: string;
    keyCode: number;
    location: number;
    modifiers: string[];
  } | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey && e.key.toLowerCase() === 'k') return;
      e.preventDefault();
      const modifiers: string[] = [];
      if (e.ctrlKey) modifiers.push('Ctrl');
      if (e.shiftKey) modifiers.push('Shift');
      if (e.altKey) modifiers.push('Alt');
      if (e.metaKey) modifiers.push('Meta');
      setEventInfo({
        key: e.key === ' ' ? 'Space (" ")' : e.key,
        code: e.code,
        keyCode: e.keyCode,
        location: e.location,
        modifiers,
      });
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <ToolCard className="space-y-5">
      <div className="rounded-lg border-2 border-dashed border-[var(--border-color)] bg-[var(--bg-subtle)] py-10 text-center">
        {eventInfo ? (
          <div>
            <div className="text-4xl font-bold font-mono text-[var(--accent)]">{eventInfo.key}</div>
            <div className="mt-2 text-xs text-[var(--text-secondary)]">
              {locale === 'zh' ? '按下任意按键以查看键值信息' : 'Press any key on your keyboard'}
            </div>
          </div>
        ) : (
          <div className="text-base text-[var(--text-secondary)]">
            {locale === 'zh' ? '请按下键盘上的任意键...' : 'Press the key on your keyboard you want to get info about...'}
          </div>
        )}
      </div>

      {eventInfo && (
        <div className="space-y-2.5">
          <InputRow label="event.key" value={eventInfo.key} readOnly mono copyable />
          <InputRow label="event.code" value={eventInfo.code} readOnly mono copyable />
          <InputRow label="event.keyCode" value={String(eventInfo.keyCode)} readOnly mono copyable />
          <InputRow label="event.location" value={String(eventInfo.location)} readOnly mono copyable />
          <InputRow
            label="Modifiers"
            value={eventInfo.modifiers.length ? eventInfo.modifiers.join(' + ') : 'None'}
            readOnly
            mono
          />
        </div>
      )}
    </ToolCard>
  );
}
