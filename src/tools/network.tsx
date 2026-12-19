import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  ErrorBanner,
  FieldLabel,
  InputRow,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function intToIpv4(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function intToBinaryIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
    .map((o) => o.toString(2).padStart(8, '0'))
    .join('.');
}

/* 38. IPv4 Subnet Calculator */
export function Ipv4SubnetCalculatorTool() {
  const { locale } = useApp();
  const [cidr, setCidr] = useState('192.168.1.1/24');

  const result = useMemo(() => {
    const [ipPart, prefixPart] = cidr.trim().split('/');
    const ipInt = parseIpv4(ipPart || '');
    const prefix = prefixPart === undefined ? 24 : Number(prefixPart);
    if (ipInt === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return null;
    }

    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const total = Math.pow(2, 32 - prefix);
    const usable = prefix >= 31 ? total : Math.max(0, total - 2);
    const first = prefix >= 31 ? network : (network + 1) >>> 0;
    const last = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

    const firstOctet = (ipInt >>> 24) & 255;
    const ipClass =
      firstOctet < 128 ? 'A' : firstOctet < 192 ? 'B' : firstOctet < 224 ? 'C' : firstOctet < 240 ? 'D' : 'E';

    return {
      netmask: `${intToIpv4(network)}/${prefix}`,
      networkAddr: intToIpv4(network),
      subnetMask: intToIpv4(mask),
      maskBinary: intToBinaryIp(mask),
      wildcardMask: intToIpv4(wildcard),
      broadcastAddr: intToIpv4(broadcast),
      firstAddr: intToIpv4(first),
      lastAddr: intToIpv4(last),
      totalHosts: total.toLocaleString(),
      usableHosts: usable.toLocaleString(),
      ipClass,
    };
  }, [cidr]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? 'IPv4 地址与掩码 (CIDR)' : 'An IPv4 address with or without mask'}</FieldLabel>
        <TextInput value={cidr} onChange={setCidr} mono placeholder="192.168.1.1/24" />
      </div>

      {!result ? (
        <ErrorBanner message={locale === 'zh' ? '请输入合法的 IPv4 CIDR（如 192.168.1.1/24）' : 'Invalid IPv4 CIDR (e.g. 192.168.1.1/24)'} />
      ) : (
        <div className="space-y-2.5 pt-2">
          <InputRow label="Netmask" value={result.netmask} readOnly mono copyable />
          <InputRow label="Network address" value={result.networkAddr} readOnly mono copyable />
          <InputRow label="Network mask" value={result.subnetMask} readOnly mono copyable />
          <InputRow label="Network mask (binary)" value={result.maskBinary} readOnly mono copyable />
          <InputRow label="Wildcard mask" value={result.wildcardMask} readOnly mono copyable />
          <InputRow label="Broadcast address" value={result.broadcastAddr} readOnly mono copyable />
          <InputRow label="First assignable IP" value={result.firstAddr} readOnly mono copyable />
          <InputRow label="Last assignable IP" value={result.lastAddr} readOnly mono copyable />
          <InputRow label="Usable hosts" value={result.usableHosts} readOnly mono copyable />
          <InputRow label="Total addresses" value={result.totalHosts} readOnly mono copyable />
          <InputRow label="IP Class" value={`Class ${result.ipClass}`} readOnly mono />
        </div>
      )}
    </ToolCard>
  );
}

/* 39. IPv4 Address Converter */
export function Ipv4AddressConverterTool() {
  const { locale } = useApp();
  const [ip, setIp] = useState('192.168.1.1');

  const parsed = useMemo(() => {
    const n = parseIpv4(ip);
    if (n === null) return null;
    const hex = n.toString(16).padStart(8, '0').toUpperCase();
    const h1 = hex.slice(0, 4).toLowerCase();
    const h2 = hex.slice(4, 8).toLowerCase();
    return {
      decimal: String(n),
      hex: `0x${hex}`,
      binary: intToBinaryIp(n),
      ipv6: `0000:0000:0000:0000:0000:ffff:${h1}:${h2}`,
      ipv6Short: `::ffff:${h1}:${h2}`,
    };
  }, [ip]);

  return (
    <ToolCard className="space-y-4">
      <div>
        <FieldLabel>{locale === 'zh' ? 'IPv4 地址' : 'The IPv4 address'}</FieldLabel>
        <TextInput value={ip} onChange={setIp} mono placeholder="192.168.1.1" />
      </div>

      {!parsed ? (
        <ErrorBanner message={locale === 'zh' ? '无效的 IPv4 地址' : 'Invalid IPv4 address'} />
      ) : (
        <div className="space-y-2.5 pt-1">
          <InputRow label="Decimal" value={parsed.decimal} readOnly mono copyable />
          <InputRow label="Hexadecimal" value={parsed.hex} readOnly mono copyable />
          <InputRow label="Binary" value={parsed.binary} readOnly mono copyable />
          <InputRow label="IPv6" value={parsed.ipv6} readOnly mono copyable />
          <InputRow label="IPv6 (short)" value={parsed.ipv6Short} readOnly mono copyable />
        </div>
      )}
    </ToolCard>
  );
}

/* 40. IPv4 Range Expander */
export function Ipv4RangeExpanderTool() {
  const { locale } = useApp();
  const [startIp, setStartIp] = useState('192.168.1.1');
  const [endIp, setEndIp] = useState('192.168.6.255');

  const result = useMemo(() => {
    const s = parseIpv4(startIp);
    const e = parseIpv4(endIp);
    if (s === null || e === null || s > e) return null;
    const xor = (s ^ e) >>> 0;
    let hostBits = 0;
    let tmp = xor;
    while (tmp > 0) {
      hostBits++;
      tmp >>>= 1;
    }
    const prefix = 32 - hostBits;
    const mask = prefix === 0 ? 0 : (~0 << hostBits) >>> 0;
    const netStart = (s & mask) >>> 0;
    const netEnd = (netStart | ((~mask) >>> 0)) >>> 0;
    return {
      oldSize: (e - s + 1).toLocaleString(),
      newStart: intToIpv4(netStart),
      newEnd: intToIpv4(netEnd),
      newSize: Math.pow(2, hostBits).toLocaleString(),
      cidr: `${intToIpv4(netStart)}/${prefix}`,
    };
  }, [startIp, endIp]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '起始 IP' : 'Start address'}</FieldLabel>
          <TextInput value={startIp} onChange={setStartIp} mono />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '结束 IP' : 'End address'}</FieldLabel>
          <TextInput value={endIp} onChange={setEndIp} mono />
        </div>
      </div>

      {!result ? (
        <ErrorBanner message={locale === 'zh' ? '请输入合法的起始和结束 IP（起始需小于等于结束）' : 'Invalid IP range'} />
      ) : (
        <div className="space-y-2.5 pt-2">
          <InputRow label="CIDR" value={result.cidr} readOnly mono copyable />
          <InputRow label="New start address" value={result.newStart} readOnly mono copyable />
          <InputRow label="New end address" value={result.newEnd} readOnly mono copyable />
          <InputRow label="Original addresses count" value={result.oldSize} readOnly mono />
          <InputRow label="Expanded CIDR size" value={result.newSize} readOnly mono />
        </div>
      )}
    </ToolCard>
  );
}

/* 41. MAC Address Generator */
export function MacAddressGeneratorTool() {
  const { locale } = useApp();
  const [quantity, setQuantity] = useState(5);
  const [prefix, setPrefix] = useState('64:16:7F');
  const [uppercase, setUppercase] = useState(true);
  const [separator, setSeparator] = useState<':' | '-' | '.' | ''>(':');
  const [seed, setSeed] = useState(0);

  const output = useMemo(() => {
    const prefixHex = prefix.replace(/[^0-9a-fA-F]/g, '').slice(0, 12);
    const list: string[] = [];
    for (let q = 0; q < Math.min(100, Math.max(1, quantity)); q++) {
      let hex = prefixHex;
      while (hex.length < 12) {
        hex += Math.floor(Math.random() * 16).toString(16);
      }
      hex = uppercase ? hex.toUpperCase() : hex.toLowerCase();
      if (separator === '.') {
        list.push(`${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8, 12)}`);
      } else if (separator) {
        list.push(hex.match(/.{2}/g)!.join(separator));
      } else {
        list.push(hex);
      }
    }
    return list.join('\n');
  }, [quantity, prefix, uppercase, separator, seed]);

  return (
    <ToolCard className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '数量' : 'Quantity'}</FieldLabel>
          <TextInput
            type="number"
            min={1}
            max={100}
            value={quantity}
            onChange={(v) => setQuantity(Math.max(1, Math.min(100, Number(v) || 1)))}
          />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? 'MAC 前缀 (OUI)' : 'MAC address prefix'}</FieldLabel>
          <TextInput value={prefix} onChange={setPrefix} mono placeholder="64:16:7F" />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '分隔符' : 'Separator'}</FieldLabel>
          <SelectInput
            value={separator}
            onChange={setSeparator}
            className="w-full"
            options={[
              { label: ': (Colon)', value: ':' },
              { label: '- (Dash)', value: '-' },
              { label: '. (Dot)', value: '.' },
              { label: 'None', value: '' },
            ]}
          />
        </div>
      </div>

      <ToggleSwitch checked={uppercase} onChange={setUppercase} label={locale === 'zh' ? '大写' : 'Uppercase'} />

      <TextArea value={output} readOnly rows={6} />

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
