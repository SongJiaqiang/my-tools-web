import React, { useMemo, useState } from 'react';
import CryptoJS from 'crypto-js';
import bcrypt from 'bcryptjs';
import { v1 as uuidv1, v4 as uuidv4, NIL as NIL_UUID } from 'uuid';
import { ulid } from 'ulid';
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

/* 1. Token Generator */
export function TokenGeneratorTool() {
  const { locale } = useApp();
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(false);
  const [length, setLength] = useState(64);
  const [seed, setSeed] = useState(0);

  const token = useMemo(() => {
    let chars = '';
    if (uppercase) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (lowercase) chars += 'abcdefghijklmnopqrstuvwxyz';
    if (numbers) chars += '0123456789';
    if (symbols) chars += '!@#$%^&*()-_=+[]{}|;:,.<>?';
    if (!chars) return '';
    const arr = new Uint32Array(length);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < length; i++) {
      out += chars[arr[i] % chars.length];
    }
    return out;
  }, [uppercase, lowercase, numbers, symbols, length, seed]);

  return (
    <ToolCard>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <ToggleSwitch checked={uppercase} onChange={setUppercase} label={locale === 'zh' ? '大写 (ABC...)' : 'Uppercase (ABC...)'} />
        <ToggleSwitch checked={lowercase} onChange={setLowercase} label={locale === 'zh' ? '小写 (abc...)' : 'Lowercase (abc...)'} />
        <ToggleSwitch checked={numbers} onChange={setNumbers} label={locale === 'zh' ? '数字 (123...)' : 'Numbers (123...)'} />
        <ToggleSwitch checked={symbols} onChange={setSymbols} label={locale === 'zh' ? '符号 (!@#...)' : 'Symbols (!@#...)'} />
      </div>

      <div className="mb-5">
        <div className="flex justify-between items-center mb-1.5">
          <FieldLabel className="mb-0">{locale === 'zh' ? `长度 (${length})` : `Length (${length})`}</FieldLabel>
          <span className="text-xs font-mono text-[var(--text-secondary)]">{length} chars</span>
        </div>
        <input
          type="range"
          min={1}
          max={512}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="w-full accent-[var(--accent)] cursor-pointer"
        />
      </div>

      <TextArea value={token} readOnly rows={4} className="text-center break-all" />

      <div className="mt-4 flex justify-center gap-3">
        <CopyButton value={token} label={locale === 'zh' ? '复制' : 'Copy'} variant="primary" size="md" />
        <ActionButton variant="secondary" onClick={() => setSeed((s) => s + 1)}>
          <RefreshCw className="w-4 h-4" />
          {locale === 'zh' ? '重新生成' : 'Refresh'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}

/* 2. Hash Text */
type DigestEncoding = 'hex' | 'base64' | 'base64url' | 'binary';

function formatWordArray(wa: CryptoJS.lib.WordArray, enc: DigestEncoding): string {
  if (enc === 'hex') return wa.toString(CryptoJS.enc.Hex);
  if (enc === 'base64') return wa.toString(CryptoJS.enc.Base64);
  if (enc === 'base64url') {
    return wa
      .toString(CryptoJS.enc.Base64)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
  // binary
  const hex = wa.toString(CryptoJS.enc.Hex);
  return hex
    .split('')
    .map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0'))
    .join('');
}

export function HashTextTool() {
  const { locale } = useApp();
  const [text, setText] = useState('');
  const [encoding, setEncoding] = useState<DigestEncoding>('hex');

  const hashes = useMemo(() => {
    const algos: { name: string; fn: (s: string) => CryptoJS.lib.WordArray }[] = [
      { name: 'MD5', fn: (s) => CryptoJS.MD5(s) },
      { name: 'SHA1', fn: (s) => CryptoJS.SHA1(s) },
      { name: 'SHA256', fn: (s) => CryptoJS.SHA256(s) },
      { name: 'SHA224', fn: (s) => CryptoJS.SHA224(s) },
      { name: 'SHA512', fn: (s) => CryptoJS.SHA512(s) },
      { name: 'SHA384', fn: (s) => CryptoJS.SHA384(s) },
      { name: 'SHA3', fn: (s) => CryptoJS.SHA3(s) },
      { name: 'RIPEMD160', fn: (s) => CryptoJS.RIPEMD160(s) },
    ];
    return algos.map((a) => ({
      name: a.name,
      value: text ? formatWordArray(a.fn(text), encoding) : '',
    }));
  }, [text, encoding]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入要哈希的文本' : 'Your text to hash'}</FieldLabel>
        <TextArea
          value={text}
          onChange={setText}
          rows={3}
          placeholder={locale === 'zh' ? '在此输入文本...' : 'Your string to hash...'}
        />
      </div>

      <div>
        <FieldLabel>{locale === 'zh' ? '摘要编码' : 'Digest encoding'}</FieldLabel>
        <SelectInput
          value={encoding}
          onChange={setEncoding}
          className="w-full"
          options={[
            { label: 'Hexadecimal (base 16)', value: 'hex' },
            { label: 'Base64 (base 64)', value: 'base64' },
            { label: 'Base64url (base 64 URL safe)', value: 'base64url' },
            { label: 'Binary (base 2)', value: 'binary' },
          ]}
        />
      </div>

      <div className="space-y-2.5 pt-2">
        {hashes.map((item) => (
          <div key={item.name} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
            <span className="sm:w-24 shrink-0 text-xs font-semibold font-mono text-[var(--text-secondary)]">
              {item.name}
            </span>
            <div className="flex-1">
              <CopyableField value={item.value} placeholder="..." />
            </div>
          </div>
        ))}
      </div>
    </ToolCard>
  );
}

/* 3. Bcrypt */
export function BcryptTool() {
  const { locale } = useApp();
  const [input, setInput] = useState('');
  const [saltCount, setSaltCount] = useState(10);
  const [compareText, setCompareText] = useState('');
  const [compareHash, setCompareHash] = useState('');

  const hashed = useMemo(() => {
    if (!input) return '';
    try {
      const salt = bcrypt.genSaltSync(Math.min(12, Math.max(4, saltCount)));
      return bcrypt.hashSync(input, salt);
    } catch {
      return '';
    }
  }, [input, saltCount]);

  const matchResult = useMemo(() => {
    if (!compareText || !compareHash) return null;
    try {
      return bcrypt.compareSync(compareText, compareHash);
    } catch {
      return false;
    }
  }, [compareText, compareHash]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '生成哈希' : 'Hash'}>
        <div className="space-y-4">
          <div>
            <FieldLabel>{locale === 'zh' ? '明文字符串' : 'Your string'}</FieldLabel>
            <TextInput value={input} onChange={setInput} placeholder={locale === 'zh' ? '输入密码...' : 'Your string to bcrypt...'} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? `Salt 轮数 (${saltCount})` : `Salt count (${saltCount})`}</FieldLabel>
            <input
              type="range"
              min={4}
              max={12}
              value={saltCount}
              onChange={(e) => setSaltCount(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
          <CopyableField label="Bcrypt Hash" value={hashed} placeholder="$2a$10$..." />
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? '校验字符串与哈希' : 'Compare string with hash'}>
        <div className="space-y-4">
          <div>
            <FieldLabel>{locale === 'zh' ? '明文字符串' : 'Your string'}</FieldLabel>
            <TextInput value={compareText} onChange={setCompareText} placeholder={locale === 'zh' ? '要校验的字符串...' : 'String to compare...'} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? 'Bcrypt 哈希值' : 'Your hash'}</FieldLabel>
            <TextInput value={compareHash} onChange={setCompareHash} mono placeholder="$2a$10$..." />
          </div>
          <div className="pt-1 flex items-center justify-between text-sm">
            <span className="text-[var(--text-secondary)]">{locale === 'zh' ? '匹配结果：' : 'Do they match?'}</span>
            {matchResult === null ? (
              <span className="text-[var(--text-secondary)]">—</span>
            ) : matchResult ? (
              <span className="font-semibold text-[var(--accent)]">{locale === 'zh' ? '匹配 (Yes)' : 'Yes'}</span>
            ) : (
              <span className="font-semibold text-red-500">{locale === 'zh' ? '不匹配 (No)' : 'No'}</span>
            )}
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 4. UUID Generator */
export function UuidGeneratorTool() {
  const { locale } = useApp();
  const [version, setVersion] = useState<'v4' | 'v1' | 'nil'>('v4');
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [seed, setSeed] = useState(0);

  const output = useMemo(() => {
    const qty = Math.min(100, Math.max(1, count));
    const list: string[] = [];
    for (let i = 0; i < qty; i++) {
      let id = version === 'v4' ? uuidv4() : version === 'v1' ? uuidv1() : NIL_UUID;
      if (noHyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      list.push(id);
    }
    return list.join('\n');
  }, [version, count, uppercase, noHyphens, seed]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? 'UUID 版本' : 'UUID version'}</FieldLabel>
          <SelectInput
            value={version}
            onChange={setVersion}
            options={[
              { label: 'v4 (Random)', value: 'v4' },
              { label: 'v1 (Timestamp)', value: 'v1' },
              { label: 'NIL', value: 'nil' },
            ]}
          />
        </div>
        <div className="w-28">
          <FieldLabel>{locale === 'zh' ? '数量' : 'Quantity'}</FieldLabel>
          <TextInput
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(v) => setCount(Math.max(1, Math.min(100, Number(v) || 1)))}
          />
        </div>
        <div className="flex items-center gap-4 pt-5">
          <ToggleSwitch checked={uppercase} onChange={setUppercase} label={locale === 'zh' ? '大写' : 'Uppercase'} />
          <ToggleSwitch checked={noHyphens} onChange={setNoHyphens} label={locale === 'zh' ? '移除连字符' : 'No hyphens'} />
        </div>
      </div>

      <TextArea value={output} readOnly rows={Math.min(12, Math.max(4, count))} />

      <div className="flex justify-center gap-3">
        <CopyButton value={output} label={locale === 'zh' ? '复制' : 'Copy'} variant="primary" size="md" />
        <ActionButton variant="secondary" onClick={() => setSeed((s) => s + 1)}>
          <RefreshCw className="w-4 h-4" />
          {locale === 'zh' ? '重新生成' : 'Refresh'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}

/* 5. ULID Generator */
export function UlidGeneratorTool() {
  const { locale } = useApp();
  const [count, setCount] = useState(5);
  const [format, setFormat] = useState<'raw' | 'json'>('raw');
  const [seed, setSeed] = useState(0);

  const output = useMemo(() => {
    const list = Array.from({ length: Math.min(100, Math.max(1, count)) }, () => ulid());
    return format === 'json' ? JSON.stringify(list, null, 2) : list.join('\n');
  }, [count, format, seed]);

  return (
    <ToolCard className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-32">
          <FieldLabel>{locale === 'zh' ? '数量' : 'Quantity'}</FieldLabel>
          <TextInput
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(v) => setCount(Math.max(1, Math.min(100, Number(v) || 1)))}
          />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '输出格式' : 'Format'}</FieldLabel>
          <SelectInput
            value={format}
            onChange={setFormat}
            options={[
              { label: 'Raw', value: 'raw' },
              { label: 'JSON', value: 'json' },
            ]}
          />
        </div>
      </div>

      <TextArea value={output} readOnly rows={7} />

      <div className="flex justify-center gap-3">
        <CopyButton value={output} label={locale === 'zh' ? '复制' : 'Copy'} variant="primary" size="md" />
        <ActionButton variant="secondary" onClick={() => setSeed((s) => s + 1)}>
          <RefreshCw className="w-4 h-4" />
          {locale === 'zh' ? '重新生成' : 'Refresh'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}

/* 6. Encrypt / Decrypt Text */
type CipherAlgo = 'AES' | 'TripleDES' | 'Rabbit' | 'RC4';

export function EncryptDecryptTool() {
  const { locale } = useApp();
  const [encText, setEncText] = useState('Lorem ipsum dolor sit amet');
  const [encSecret, setEncSecret] = useState('my secret key');
  const [encAlgo, setEncAlgo] = useState<CipherAlgo>('AES');

  const [decCipher, setDecCipher] = useState('');
  const [decSecret, setDecSecret] = useState('my secret key');
  const [decAlgo, setDecAlgo] = useState<CipherAlgo>('AES');

  const encrypted = useMemo(() => {
    if (!encText || !encSecret) return '';
    try {
      return CryptoJS[encAlgo].encrypt(encText, encSecret).toString();
    } catch {
      return '';
    }
  }, [encText, encSecret, encAlgo]);

  const { decrypted, decError } = useMemo(() => {
    if (!decCipher || !decSecret) return { decrypted: '', decError: null };
    try {
      const bytes = CryptoJS[decAlgo].decrypt(decCipher.trim(), decSecret);
      const str = bytes.toString(CryptoJS.enc.Utf8);
      if (!str) {
        return {
          decrypted: '',
          decError: locale === 'zh' ? '无法解密：密钥错误或密文格式无效' : 'Unable to decrypt: wrong secret or invalid ciphertext',
        };
      }
      return { decrypted: str, decError: null };
    } catch {
      return {
        decrypted: '',
        decError: locale === 'zh' ? '解密失败，请检查算法与密文' : 'Decryption failed, check algorithm and ciphertext',
      };
    }
  }, [decCipher, decSecret, decAlgo, locale]);

  const algoOptions: { label: string; value: CipherAlgo }[] = [
    { label: 'AES', value: 'AES' },
    { label: 'TripleDES', value: 'TripleDES' },
    { label: 'Rabbit', value: 'Rabbit' },
    { label: 'RC4', value: 'RC4' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <ToolCard title={locale === 'zh' ? '加密' : 'Encrypt'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '明文' : 'Your text'}</FieldLabel>
            <TextArea value={encText} onChange={setEncText} rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>{locale === 'zh' ? '密钥' : 'Secret key'}</FieldLabel>
              <TextInput value={encSecret} onChange={setEncSecret} />
            </div>
            <div>
              <FieldLabel>{locale === 'zh' ? '算法' : 'Algorithm'}</FieldLabel>
              <SelectInput value={encAlgo} onChange={setEncAlgo} options={algoOptions} className="w-full" />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '加密结果' : 'Encrypted text'}</FieldLabel>
              <CopyButton value={encrypted} size="xs" />
            </div>
            <TextArea value={encrypted} readOnly rows={3} />
          </div>
        </div>
      </ToolCard>

      <ToolCard title={locale === 'zh' ? '解密' : 'Decrypt'}>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>{locale === 'zh' ? '密文' : 'Your encrypted text'}</FieldLabel>
            <TextArea
              value={decCipher}
              onChange={setDecCipher}
              rows={3}
              placeholder={locale === 'zh' ? '粘贴密文...' : 'Paste encrypted string...'}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>{locale === 'zh' ? '密钥' : 'Secret key'}</FieldLabel>
              <TextInput value={decSecret} onChange={setDecSecret} />
            </div>
            <div>
              <FieldLabel>{locale === 'zh' ? '算法' : 'Algorithm'}</FieldLabel>
              <SelectInput value={decAlgo} onChange={setDecAlgo} options={algoOptions} className="w-full" />
            </div>
          </div>
          <ErrorBanner message={decError} />
          <div>
            <div className="flex items-center justify-between mb-1">
              <FieldLabel className="mb-0">{locale === 'zh' ? '解密结果' : 'Decrypted text'}</FieldLabel>
              <CopyButton value={decrypted} size="xs" />
            </div>
            <TextArea value={decrypted} readOnly rows={3} />
          </div>
        </div>
      </ToolCard>
    </div>
  );
}

/* 7. HMAC Generator */
type HmacAlgo = 'MD5' | 'SHA1' | 'SHA256' | 'SHA224' | 'SHA512' | 'SHA384' | 'SHA3' | 'RIPEMD160';

export function HmacGeneratorTool() {
  const { locale } = useApp();
  const [plain, setPlain] = useState('');
  const [secret, setSecret] = useState('');
  const [algo, setAlgo] = useState<HmacAlgo>('SHA256');
  const [encoding, setEncoding] = useState<DigestEncoding>('hex');

  const hmac = useMemo(() => {
    if (!plain && !secret) return '';
    const map: Record<HmacAlgo, (m: string, k: string) => CryptoJS.lib.WordArray> = {
      MD5: CryptoJS.HmacMD5,
      SHA1: CryptoJS.HmacSHA1,
      SHA256: CryptoJS.HmacSHA256,
      SHA224: CryptoJS.HmacSHA224,
      SHA512: CryptoJS.HmacSHA512,
      SHA384: CryptoJS.HmacSHA384,
      SHA3: CryptoJS.HmacSHA3,
      RIPEMD160: CryptoJS.HmacRIPEMD160,
    };
    return formatWordArray(map[algo](plain, secret), encoding);
  }, [plain, secret, algo, encoding]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '待计算 HMAC 的文本' : 'Plain text to compute the hash'}</FieldLabel>
        <TextArea value={plain} onChange={setPlain} rows={3} placeholder="Plain text..." />
      </div>
      <div>
        <FieldLabel>{locale === 'zh' ? '密钥' : 'Secret key'}</FieldLabel>
        <TextInput value={secret} onChange={setSecret} placeholder="Enter the secret key..." />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '哈希函数' : 'Hashing function'}</FieldLabel>
          <SelectInput
            value={algo}
            onChange={setAlgo}
            className="w-full"
            options={[
              { label: 'SHA256', value: 'SHA256' },
              { label: 'SHA512', value: 'SHA512' },
              { label: 'SHA384', value: 'SHA384' },
              { label: 'SHA224', value: 'SHA224' },
              { label: 'SHA1', value: 'SHA1' },
              { label: 'SHA3', value: 'SHA3' },
              { label: 'MD5', value: 'MD5' },
              { label: 'RIPEMD160', value: 'RIPEMD160' },
            ]}
          />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '输出编码' : 'Output encoding'}</FieldLabel>
          <SelectInput
            value={encoding}
            onChange={setEncoding}
            className="w-full"
            options={[
              { label: 'Hexadecimal (base 16)', value: 'hex' },
              { label: 'Base64', value: 'base64' },
              { label: 'Base64url', value: 'base64url' },
              { label: 'Binary', value: 'binary' },
            ]}
          />
        </div>
      </div>

      <CopyableField label="HMAC" value={hmac} />
    </ToolCard>
  );
}

/* 8. Password Strength Analyser */
function formatCrackTime(seconds: number, locale: 'zh' | 'en'): string {
  if (seconds < 1) return locale === 'zh' ? '瞬间 (< 1 秒)' : 'Instantly (< 1 second)';
  const units: [number, string, string][] = [
    [3153600000, '世纪', 'centuries'],
    [31536000, '年', 'years'],
    [2592000, '个月', 'months'],
    [86400, '天', 'days'],
    [3600, '小时', 'hours'],
    [60, '分钟', 'minutes'],
    [1, '秒', 'seconds'],
  ];
  for (const [div, zh, en] of units) {
    if (seconds >= div) {
      const val = Math.round(seconds / div);
      if (val > 1e9) return locale === 'zh' ? '超过十亿年' : 'Billions of centuries';
      return `${val.toLocaleString()} ${locale === 'zh' ? zh : en}`;
    }
  }
  return `${seconds.toFixed(1)}s`;
}

export function PasswordStrengthTool() {
  const { locale } = useApp();
  const [password, setPassword] = useState('');

  const analysis = useMemo(() => {
    const len = password.length;
    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    const hasDigit = /\d/.test(password);
    const hasSymbol = /[^a-zA-Z0-9]/.test(password);

    let charsetSize = 0;
    if (hasLower) charsetSize += 26;
    if (hasUpper) charsetSize += 26;
    if (hasDigit) charsetSize += 10;
    if (hasSymbol) charsetSize += 33;

    const entropy = len && charsetSize ? len * Math.log2(charsetSize) : 0;
    // Assume offline GPU attack at 1e10 guesses/sec
    const secondsToCrack = len && charsetSize ? Math.pow(charsetSize, len) / 1e10 : 0;
    const score = Math.min(100, Math.round((entropy / 80) * 100));

    let label = { zh: '极弱', en: 'Very weak', color: 'bg-red-500' };
    if (entropy >= 80) label = { zh: '极强', en: 'Very strong', color: 'bg-[var(--accent)]' };
    else if (entropy >= 60) label = { zh: '强', en: 'Strong', color: 'bg-[#46c6ba]' };
    else if (entropy >= 40) label = { zh: '中等', en: 'Moderate', color: 'bg-amber-500' };
    else if (entropy >= 25) label = { zh: '较弱', en: 'Weak', color: 'bg-orange-500' };

    return {
      len,
      charsetSize,
      entropy,
      secondsToCrack,
      score,
      label,
      hasLower,
      hasUpper,
      hasDigit,
      hasSymbol,
    };
  }, [password]);

  return (
    <ToolCard className="space-y-5">
      <div>
        <FieldLabel>{locale === 'zh' ? '输入密码进行评估（仅本地计算）' : 'Enter a password (evaluated locally)'}</FieldLabel>
        <TextInput
          value={password}
          onChange={setPassword}
          mono
          placeholder={locale === 'zh' ? '输入密码...' : 'Enter a password...'}
        />
      </div>

      <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-color)] p-5 text-center space-y-2">
        <div className="text-xs text-[var(--text-secondary)]">
          {locale === 'zh' ? '预计暴力破解耗时 (100亿次/秒)' : 'Duration to crack this password with brute force'}
        </div>
        <div className="text-2xl font-bold text-[var(--text-primary)]">
          {password ? formatCrackTime(analysis.secondsToCrack, locale) : '—'}
        </div>
        <div className="w-full h-2 rounded-full bg-[var(--border-color)] overflow-hidden mt-3">
          <div
            className={`h-full transition-all duration-300 ${analysis.label.color}`}
            style={{ width: `${password ? Math.max(5, analysis.score) : 0}%` }}
          />
        </div>
        {password && (
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            {locale === 'zh' ? `强度：${analysis.label.zh}` : `Strength: ${analysis.label.en}`}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
        <div className="rounded-md bg-[var(--bg-subtle)] p-3 border border-[var(--border-color)]">
          <div className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '密码长度' : 'Password length'}</div>
          <div className="text-lg font-mono font-semibold mt-0.5">{analysis.len}</div>
        </div>
        <div className="rounded-md bg-[var(--bg-subtle)] p-3 border border-[var(--border-color)]">
          <div className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '熵 (Entropy)' : 'Entropy'}</div>
          <div className="text-lg font-mono font-semibold mt-0.5">{analysis.entropy.toFixed(2)} bits</div>
        </div>
        <div className="rounded-md bg-[var(--bg-subtle)] p-3 border border-[var(--border-color)]">
          <div className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '字符集大小' : 'Charset size'}</div>
          <div className="text-lg font-mono font-semibold mt-0.5">{analysis.charsetSize}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { ok: analysis.hasLower, label: locale === 'zh' ? '小写字母' : 'Lowercase' },
          { ok: analysis.hasUpper, label: locale === 'zh' ? '大写字母' : 'Uppercase' },
          { ok: analysis.hasDigit, label: locale === 'zh' ? '数字' : 'Digits' },
          { ok: analysis.hasSymbol, label: locale === 'zh' ? '特殊符号' : 'Symbols' },
        ].map((item) => (
          <span
            key={item.label}
            className={`px-2.5 py-1 rounded-full border ${
              item.ok
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-color)] text-[var(--text-secondary)] opacity-60'
            }`}
          >
            {item.ok ? '✓ ' : '○ '}
            {item.label}
          </span>
        ))}
      </div>
    </ToolCard>
  );
}
