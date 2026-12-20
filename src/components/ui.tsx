import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToolCard({
  children,
  title,
  className = '',
}: {
  children: React.ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-xs ${className}`}
    >
      {title && (
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4 pb-2.5 border-b border-[var(--border-color)]">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

export function FieldLabel({
  children,
  htmlFor,
  className = '',
}: {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-xs font-medium text-[var(--text-secondary)] mb-1.5 ${className}`}
    >
      {children}
    </label>
  );
}

export function CopyButton({
  value,
  label,
  size = 'sm',
  variant = 'ghost',
  className = '',
}: {
  value: string;
  label?: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'ghost' | 'primary' | 'outline';
  className?: string;
}) {
  const { copyToClipboard, locale } = useApp();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    await copyToClipboard(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const sizeClass =
    size === 'xs'
      ? 'px-2 py-1 text-xs'
      : size === 'md'
        ? 'px-4 py-2 text-sm'
        : 'px-2.5 py-1.5 text-xs';

  const variantClass =
    variant === 'primary'
      ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent'
      : variant === 'outline'
        ? 'border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
        : 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!value}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`}
      title={locale === 'zh' ? '复制' : 'Copy'}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
      {label !== undefined && <span>{copied ? (locale === 'zh' ? '已复制' : 'Copied') : label}</span>}
    </button>
  );
}

export function CopyableField({
  label,
  value,
  mono = true,
  placeholder = '',
  className = '',
}: {
  label?: string;
  value: string;
  mono?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className="flex items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2">
        <input
          type="text"
          readOnly
          value={value}
          placeholder={placeholder}
          className={`w-full bg-transparent text-sm text-[var(--text-primary)] outline-none truncate ${
            mono ? 'font-mono' : ''
          }`}
        />
        <CopyButton value={value} size="xs" />
      </div>
    </div>
  );
}

export function InputRow({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  mono = false,
  readOnly = false,
  copyable = false,
  rightSlot,
}: {
  label?: string;
  value: string | number;
  onChange?: (val: string) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  readOnly?: boolean;
  copyable?: boolean;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
      {label && (
        <span className="sm:w-44 shrink-0 text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
      )}
      <div className="flex-1 flex items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 focus-within:border-[var(--accent)] transition-colors">
        <input
          type={type}
          value={value}
          readOnly={readOnly}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
          className={`w-full bg-transparent text-sm text-[var(--text-primary)] outline-none ${
            mono ? 'font-mono' : ''
          }`}
        />
        {rightSlot}
        {copyable && <CopyButton value={String(value)} size="xs" />}
      </div>
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  mono = false,
  className = '',
  min,
  max,
  step,
}: {
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  className?: string;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <input
      type={type}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors ${
        mono ? 'font-mono' : ''
      } ${className}`}
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 5,
  mono = true,
  readOnly = false,
  className = '',
}: {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  rows?: number;
  mono?: boolean;
  readOnly?: boolean;
  className?: string;
}) {
  return (
    <textarea
      value={value}
      readOnly={readOnly}
      rows={rows}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={placeholder}
      className={`w-full rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors resize-y ${
        mono ? 'font-mono' : ''
      } ${className}`}
    />
  );
}

export function SelectInput<T extends string>({
  value,
  onChange,
  options,
  className = '',
}: {
  value: T;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={`rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors cursor-pointer ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-[var(--accent)]' : 'bg-[#6f908a]/40 dark:bg-[#3c635f]/60'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
      <span className="text-sm text-[var(--text-primary)]">{label}</span>
    </label>
  );
}

export function ActionButton({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  className = '',
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
}) {
  const styles =
    variant === 'primary'
      ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border-transparent'
      : variant === 'danger'
        ? 'bg-red-600/15 hover:bg-red-600/25 text-red-500 border-red-500/30'
        : 'bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border-[var(--border-color)]';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-mono text-red-500 dark:text-red-400">
      {message}
    </div>
  );
}
