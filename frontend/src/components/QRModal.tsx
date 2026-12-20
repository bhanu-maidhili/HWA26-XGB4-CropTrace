import { useRef } from 'react';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, Printer, QrCode } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { getBatchTraceUrl } from '../utils/format';
import { Modal } from './Modal';

interface QRCardProps {
  code: string;
  title: string;
  subtitle: string;
  kind: 'Land' | 'Harvest';
  integrityStatus?: 'genuine' | 'tampered' | 'none';
  onExport?: (code: string, kind: 'Land' | 'Harvest') => void;
}

export function QRCard({ code, title, subtitle, kind, integrityStatus = 'none', onExport }: QRCardProps) {
  const { t } = useLanguage();
  const wrapRef = useRef<HTMLDivElement>(null);
  const traceUrl = getBatchTraceUrl(code);
  const kindLabel = kind === 'Land' ? t.pages.qr.landKind : t.pages.qr.harvestKind;

  const handleDownload = () => {
    const canvas = wrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `CropTrace-${kind}-${code}.png`;
    link.click();
    onExport?.(code, kind);
  };

  const handlePrint = () => {
    const canvas = wrapRef.current?.querySelector('canvas');
    const dataUrl = canvas?.toDataURL('image/png');
    if (!dataUrl) {
      window.print();
      return;
    }
    const win = window.open('', '_blank', 'width=480,height=640');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>CropTrace ${kind} QR — ${code}</title>
          <style>
            body { font-family: Inter, system-ui, sans-serif; text-align: center; padding: 32px; color: #111827; }
            .card { border: 2px solid #E2E8E2; border-radius: 16px; padding: 24px; max-width: 340px; margin: 0 auto; }
            .brand { color: #166534; font-weight: 800; font-size: 20px; margin-bottom: 4px; }
            .code { font-size: 15px; font-weight: 700; color: #166534; margin: 8px 0 4px; }
            .sub { font-size: 13px; color: #4B5563; margin-bottom: 16px; }
            .url { font-size: 11px; color: #4B5563; word-break: break-all; margin-top: 14px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="brand">CropTrace Verified ${kind}</div>
            <div class="code">${code} — ${title}</div>
            <div class="sub">${subtitle}</div>
            <img src="${dataUrl}" alt="${code}" width="210" height="210" />
            <div class="url">${traceUrl}</div>
          </div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
    onExport?.(code, kind);
  };

  return (
    <div className="bg-[#FFFFFF] rounded-2xl border border-[#E2E8E2] p-5 shadow-card flex flex-col items-center text-center">
      <div className="w-full flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
          <QrCode className="h-3.5 w-3.5" />
          {kindLabel} QR
        </span>
        <span className="font-mono text-xs font-semibold text-[#111827] bg-[#F1F5F1] px-2 py-0.5 rounded-md">
          {code}
        </span>
      </div>

      <div
        ref={wrapRef}
        className="p-3 bg-white rounded-xl border border-[#E2E8E2] shadow-sm inline-flex items-center justify-center"
      >
        <QRCodeCanvas
          value={traceUrl}
          size={172}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#111827"
          includeMargin={false}
        />
      </div>

      <h3 className="mt-3 font-heading text-base font-bold text-[#111827]">{title}</h3>
      <p className="mt-0.5 text-xs text-[#4B5563] line-clamp-2">{subtitle}</p>
      {integrityStatus === 'genuine' && (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          {t.pages.qr.genuineBadge}
        </span>
      )}
      {integrityStatus === 'tampered' && (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          {t.extra.tamperWarning}
        </span>
      )}

      <div className="mt-4 w-full grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#166534] hover:bg-[#14532D] text-white px-2.5 py-2 text-xs font-semibold transition"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {t.pages.qr.downloadPng}
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] text-[#111827] px-2.5 py-2 text-xs font-semibold transition"
        >
          <Printer className="h-3.5 w-3.5 shrink-0" />
          {t.pages.qr.printLabel}
        </button>
      </div>

      <Link
        to={`/trace/${code}`}
        className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline"
      >
        {t.pages.qr.publicTrace}
        <ExternalLink className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

interface QRModalProps {
  open: boolean;
  onClose: () => void;
  code: string;
  title: string;
  subtitle: string;
  kind: 'Land' | 'Harvest';
  onExport?: (code: string, kind: 'Land' | 'Harvest') => void;
}

export function QRModal({ open, onClose, code, title, subtitle, kind, onExport }: QRModalProps) {
  const { t } = useLanguage();
  const kindLabel = kind === 'Land' ? t.pages.qr.landKind : t.pages.qr.harvestKind;
  return (
    <Modal open={open} onClose={onClose} title={`${kindLabel} QR — ${code}`} maxWidthClass="max-w-sm">
      <QRCard code={code} title={title} subtitle={subtitle} kind={kind} onExport={onExport} />
    </Modal>
  );
}
