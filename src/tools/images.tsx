import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ActionButton,
  CopyButton,
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
  ToolCard,
} from '../components/ui';

/* 44. QR Code Generator */
export function QrCodeGeneratorTool() {
  const { locale } = useApp();
  const [text, setText] = useState('https://it-tools.tech');
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [dataUrl, setDataUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');

  useEffect(() => {
    let active = true;
    if (!text.trim()) {
      setDataUrl('');
      setSvgStr('');
      return;
    }
    QRCode.toDataURL(text, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: ecc,
      color: { dark: fgColor, light: bgColor },
    })
      .then((url) => active && setDataUrl(url))
      .catch(() => active && setDataUrl(''));

    QRCode.toString(text, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: ecc,
      color: { dark: fgColor, light: bgColor },
    })
      .then((svg) => active && setSvgStr(svg))
      .catch(() => active && setSvgStr(''));

    return () => {
      active = false;
    };
  }, [text, fgColor, bgColor, ecc]);

  const downloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'qrcode.png';
    a.click();
  };

  return (
    <ToolCard>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        <div className="md:col-span-2 space-y-4">
          <div>
            <FieldLabel>{locale === 'zh' ? '文本或链接' : 'Text or URL'}</FieldLabel>
            <TextArea value={text} onChange={setText} rows={3} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel>{locale === 'zh' ? '前景色' : 'Foreground color'}</FieldLabel>
              <div className="flex items-center gap-2">
                <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-9 w-10 rounded cursor-pointer" />
                <TextInput value={fgColor} onChange={setFgColor} mono />
              </div>
            </div>
            <div>
              <FieldLabel>{locale === 'zh' ? '背景色' : 'Background color'}</FieldLabel>
              <div className="flex items-center gap-2">
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9 w-10 rounded cursor-pointer" />
                <TextInput value={bgColor} onChange={setBgColor} mono />
              </div>
            </div>
            <div>
              <FieldLabel>{locale === 'zh' ? '容错级别' : 'Error resistance'}</FieldLabel>
              <SelectInput
                value={ecc}
                onChange={setEcc}
                className="w-full"
                options={[
                  { label: 'Low (7%)', value: 'L' },
                  { label: 'Medium (15%)', value: 'M' },
                  { label: 'Quartile (25%)', value: 'Q' },
                  { label: 'High (30%)', value: 'H' },
                ]}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="p-3 rounded-lg border border-[var(--border-color)] bg-white">
            {dataUrl ? (
              <img src={dataUrl} alt="QR Code" className="w-48 h-48 block" />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                No QR Code
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <ActionButton onClick={downloadPng} disabled={!dataUrl}>
              <Download className="w-4 h-4" />
              PNG
            </ActionButton>
            <CopyButton value={svgStr} label="SVG" variant="outline" size="md" />
          </div>
        </div>
      </div>
    </ToolCard>
  );
}

/* 45. WiFi QR Code Generator */
export function WifiQrCodeGeneratorTool() {
  const { locale } = useApp();
  const [ssid, setSsid] = useState('MyWiFiNetwork');
  const [password, setPassword] = useState('supersecret123');
  const [encryption, setEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [hidden, setHidden] = useState(false);
  const [dataUrl, setDataUrl] = useState('');

  const payload = useMemo(() => {
    const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
    return `WIFI:T:${encryption};S:${esc(ssid)};P:${encryption === 'nopass' ? '' : esc(password)};H:${hidden ? 'true' : 'false'};;`;
  }, [ssid, password, encryption, hidden]);

  useEffect(() => {
    if (!ssid.trim()) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(payload, { width: 260, margin: 2 }).then(setDataUrl).catch(() => setDataUrl(''));
  }, [payload, ssid]);

  const downloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `wifi-${ssid || 'qr'}.png`;
    a.click();
  };

  return (
    <ToolCard>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        <div className="md:col-span-2 space-y-4">
          <div>
            <FieldLabel>{locale === 'zh' ? '加密方式' : 'Encryption method'}</FieldLabel>
            <SelectInput
              value={encryption}
              onChange={setEncryption}
              className="w-full"
              options={[
                { label: 'WPA/WPA2/WPA3', value: 'WPA' },
                { label: 'WEP', value: 'WEP' },
                { label: locale === 'zh' ? '无密码' : 'No password', value: 'nopass' },
              ]}
            />
          </div>
          <div>
            <FieldLabel>SSID ({locale === 'zh' ? 'WiFi 名称' : 'Network name'})</FieldLabel>
            <TextInput value={ssid} onChange={setSsid} />
          </div>
          {encryption !== 'nopass' && (
            <div>
              <FieldLabel>{locale === 'zh' ? '密码' : 'Password'}</FieldLabel>
              <TextInput value={password} onChange={setPassword} />
            </div>
          )}
          <ToggleSwitch checked={hidden} onChange={setHidden} label={locale === 'zh' ? '隐藏 SSID' : 'Hidden SSID'} />
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="p-3 rounded-lg border border-[var(--border-color)] bg-white">
            {dataUrl ? (
              <img src={dataUrl} alt="WiFi QR Code" className="w-48 h-48 block" />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                Enter SSID
              </div>
            )}
          </div>
          <ActionButton onClick={downloadPng} disabled={!dataUrl}>
            <Download className="w-4 h-4" />
            {locale === 'zh' ? '下载二维码' : 'Download QR'}
          </ActionButton>
        </div>
      </div>
    </ToolCard>
  );
}

/* 46. SVG Placeholder Generator */
export function SvgPlaceholderGeneratorTool() {
  const { locale } = useApp();
  const [width, setWidth] = useState(600);
  const [height, setHeight] = useState(350);
  const [bgColor, setBgColor] = useState('#cccccc');
  const [textColor, setTextColor] = useState('#333333');
  const [fontSize, setFontSize] = useState(26);
  const [customText, setCustomText] = useState('');

  const label = customText.trim() || `${width} × ${height}`;

  const svg = useMemo(
    () =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <rect width="${width}" height="${height}" fill="${bgColor}"/>\n  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="${fontSize}" fill="${textColor}">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>\n</svg>`,
    [width, height, bgColor, textColor, fontSize, label],
  );

  const dataUri = useMemo(() => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, [svg]);

  const downloadSvg = () => {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `placeholder-${width}x${height}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ToolCard className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div>
          <FieldLabel>{locale === 'zh' ? '宽度 (px)' : 'Width (px)'}</FieldLabel>
          <TextInput type="number" min={10} max={4000} value={width} onChange={(v) => setWidth(Math.max(10, Number(v) || 100))} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '高度 (px)' : 'Height (px)'}</FieldLabel>
          <TextInput type="number" min={10} max={4000} value={height} onChange={(v) => setHeight(Math.max(10, Number(v) || 100))} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '字体大小' : 'Font size'}</FieldLabel>
          <TextInput type="number" min={8} max={200} value={fontSize} onChange={(v) => setFontSize(Math.max(8, Number(v) || 16))} />
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '背景色' : 'Background'}</FieldLabel>
          <div className="flex gap-2">
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9 w-10 rounded cursor-pointer" />
            <TextInput value={bgColor} onChange={setBgColor} mono />
          </div>
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '文字颜色' : 'Text color'}</FieldLabel>
          <div className="flex gap-2">
            <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="h-9 w-10 rounded cursor-pointer" />
            <TextInput value={textColor} onChange={setTextColor} mono />
          </div>
        </div>
        <div>
          <FieldLabel>{locale === 'zh' ? '自定义文字' : 'Custom text'}</FieldLabel>
          <TextInput value={customText} onChange={setCustomText} placeholder={`${width} × ${height}`} />
        </div>
      </div>

      <div className="flex justify-center p-4 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] overflow-auto">
        <img src={dataUri} alt="SVG Placeholder" className="max-w-full max-h-64 rounded shadow-xs" />
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <CopyButton value={svg} label={locale === 'zh' ? '复制 SVG 代码' : 'Copy SVG'} variant="primary" size="md" />
        <CopyButton value={dataUri} label={locale === 'zh' ? '复制 Base64 / Data URI' : 'Copy Data URI'} variant="outline" size="md" />
        <ActionButton variant="secondary" onClick={downloadSvg}>
          <Download className="w-4 h-4" />
          {locale === 'zh' ? '下载 SVG' : 'Download SVG'}
        </ActionButton>
      </div>
    </ToolCard>
  );
}
