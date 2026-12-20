import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  CopyableField,
  ErrorBanner,
  FieldLabel,
  TextInput,
  ToolCard,
} from '../components/ui';

/* Safe recursive-descent math expression evaluator (no eval/Function!) */
type Token = { type: 'num'; val: number } | { type: 'id'; val: string } | { type: 'op'; val: string };

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let num = '';
      while (i < expr.length && /[\d.eE]/.test(expr[i])) {
        if ((expr[i] === 'e' || expr[i] === 'E') && (expr[i + 1] === '+' || expr[i + 1] === '-')) {
          num += expr[i] + expr[i + 1];
          i += 2;
        } else {
          num += expr[i++];
        }
      }
      const parsed = Number(num);
      if (Number.isNaN(parsed)) throw new Error(`Invalid number: ${num}`);
      tokens.push({ type: 'num', val: parsed });
    } else if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: 'id', val: id.toLowerCase() });
    } else if ('+-*/%^(),'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
    } else {
      throw new Error(`Unexpected character: ${ch}`);
    }
  }
  return tokens;
}

const MATH_FUNCS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  log: Math.log10,
  ln: Math.log,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
};

const MATH_CONSTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

function evaluateMath(expr: string): number {
  const tokens = tokenizeMath(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.val === '*' || peek()!.val === '/' || peek()!.val === '%')) {
      const op = consume().val;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') left /= right;
      else left %= right;
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.val === '^') {
      consume();
      return Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && peek()!.val === '-') {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === 'op' && peek()!.val === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.type === 'num') {
      consume();
      return t.val;
    }
    if (t.type === 'id') {
      consume();
      if (peek()?.type === 'op' && peek()!.val === '(') {
        consume();
        const args: number[] = [];
        if (!(peek()?.type === 'op' && peek()!.val === ')')) {
          args.push(parseExpr());
          while (peek()?.type === 'op' && peek()!.val === ',') {
            consume();
            args.push(parseExpr());
          }
        }
        if (peek()?.type !== 'op' || peek()!.val !== ')') throw new Error('Missing closing parenthesis');
        consume();
        const fn = MATH_FUNCS[t.val];
        if (!fn) throw new Error(`Unknown function: ${t.val}`);
        return fn(...args);
      }
      if (t.val in MATH_CONSTS) return MATH_CONSTS[t.val];
      throw new Error(`Unknown identifier: ${t.val}`);
    }
    if (t.type === 'op' && t.val === '(') {
      consume();
      const val = parseExpr();
      if (peek()?.type !== 'op' || peek()!.val !== ')') throw new Error('Missing closing parenthesis');
      consume();
      return val;
    }
    throw new Error(`Unexpected token: ${t.val}`);
  }

  const res = parseExpr();
  if (pos < tokens.length) throw new Error(`Unexpected token: ${tokens[pos].val}`);
  return res;
}

/* 47. Math Evaluator */
export function MathEvaluatorTool() {
  const { locale } = useApp();
  const [expr, setExpr] = useState('2 * sqrt(6) + cos(pi) + pow(2, 8)');

  const { result, error } = useMemo(() => {
    if (!expr.trim()) return { result: '', error: null };
    try {
      const val = evaluateMath(expr);
      return { result: Number.isFinite(val) ? String(val) : 'Infinity / NaN', error: null };
    } catch (e: unknown) {
      return { result: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [expr]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? '数学表达式' : 'Your math expression'}</FieldLabel>
        <TextInput value={expr} onChange={setExpr} mono placeholder="2 + 2 * sin(pi / 2)" />
        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
          {locale === 'zh'
            ? '支持运算符 + - * / ^ % 及函数 sin, cos, tan, sqrt, log, ln, abs, pow, min, max, pi, e'
            : 'Supports + - * / ^ % and sin, cos, tan, sqrt, log, ln, abs, pow, min, max, pi, e'}
        </p>
      </div>
      <ErrorBanner message={error} />
      <CopyableField label={locale === 'zh' ? '计算结果' : 'Result'} value={result} />
    </ToolCard>
  );
}

/* 48. ETA Calculator */
export function EtaCalculatorTool() {
  const { locale } = useApp();
  const [amount, setAmount] = useState(186);
  const [rateCount, setRateCount] = useState(3);
  const [rateSeconds, setRateSeconds] = useState(5);

  const totalSeconds = rateCount > 0 ? (amount / rateCount) * rateSeconds : 0;

  const durationText = useMemo(() => {
    const s = Math.max(0, Math.round(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const parts: string[] = [];
    if (h) parts.push(`${h}${locale === 'zh' ? ' 小时' : 'h'}`);
    if (m) parts.push(`${m}${locale === 'zh' ? ' 分钟' : 'm'}`);
    parts.push(`${sec}${locale === 'zh' ? ' 秒' : 's'}`);
    return parts.join(' ');
  }, [totalSeconds, locale]);

  const endTime = useMemo(
    () => new Date(Date.now() + totalSeconds * 1000).toLocaleTimeString(),
    [totalSeconds],
  );

  return (
    <ToolCard className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '任务总数' : 'Amount of elements to consume'}</FieldLabel>
          <TextInput type="number" min={1} value={amount} onChange={(v) => setAmount(Math.max(0, Number(v) || 0))} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '每批处理数量' : 'Items processed'}</FieldLabel>
          <TextInput type="number" min={1} value={rateCount} onChange={(v) => setRateCount(Math.max(1, Number(v) || 1))} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '每批耗时 (秒)' : 'Time per batch (seconds)'}</FieldLabel>
          <TextInput type="number" min={1} value={rateSeconds} onChange={(v) => setRateSeconds(Math.max(0.1, Number(v) || 1))} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4 text-center">
          <div className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '预计总耗时' : 'Total duration'}</div>
          <div className="mt-1 text-2xl font-bold font-mono text-[var(--accent)]">{durationText}</div>
        </div>
        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4 text-center">
          <div className="text-xs text-[var(--text-secondary)]">{locale === 'zh' ? '预计完成时间' : 'It will end at'}</div>
          <div className="mt-1 text-2xl font-bold font-mono">{endTime}</div>
        </div>
      </div>
    </ToolCard>
  );
}

/* 49. Percentage Calculator */
export function PercentageCalculatorTool() {
  const { locale } = useApp();
  const [p1, setP1] = useState('20');
  const [v1, setV1] = useState('150');

  const [x2, setX2] = useState('30');
  const [y2, setY2] = useState('150');

  const [from3, setFrom3] = useState('100');
  const [to3, setTo3] = useState('125');

  const r1 = ((Number(p1) || 0) / 100) * (Number(v1) || 0);
  const r2 = Number(y2) ? ((Number(x2) || 0) / Number(y2)) * 100 : 0;
  const r3 = Number(from3) ? (((Number(to3) || 0) - Number(from3)) / Number(from3)) * 100 : 0;

  return (
    <div className="space-y-4">
      <ToolCard>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <FieldLabel>{locale === 'zh' ? '百分比 (%)' : 'What is (%)'}</FieldLabel>
            <TextInput type="number" value={p1} onChange={setP1} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? '基数' : 'of value'}</FieldLabel>
            <TextInput type="number" value={v1} onChange={setV1} />
          </div>
          <CopyableField label={locale === 'zh' ? '结果' : 'Result'} value={Number(r1.toFixed(6)).toString()} />
        </div>
      </ToolCard>

      <ToolCard>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <FieldLabel>{locale === 'zh' ? '数值 X' : 'Value X'}</FieldLabel>
            <TextInput type="number" value={x2} onChange={setX2} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? '占数值 Y 的百分之多少' : 'is what % of Y'}</FieldLabel>
            <TextInput type="number" value={y2} onChange={setY2} />
          </div>
          <CopyableField label={locale === 'zh' ? '百分比' : 'Percentage'} value={`${Number(r2.toFixed(4))}%`} />
        </div>
      </ToolCard>

      <ToolCard>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <FieldLabel>{locale === 'zh' ? '起始值 (From)' : 'From value'}</FieldLabel>
            <TextInput type="number" value={from3} onChange={setFrom3} />
          </div>
          <div>
            <FieldLabel>{locale === 'zh' ? '目标值 (To)' : 'To value'}</FieldLabel>
            <TextInput type="number" value={to3} onChange={setTo3} />
          </div>
          <CopyableField
            label={locale === 'zh' ? '变化幅度 (%)' : 'Percentage change'}
            value={`${r3 > 0 ? '+' : ''}${Number(r3.toFixed(4))}%`}
          />
        </div>
      </ToolCard>
    </div>
  );
}
