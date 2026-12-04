import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, ExternalLink } from 'lucide-react';

interface QRCodeCardProps {
  url: string;
  code: string;
  label?: string;
  onOpenStudentPreview?: () => void;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({
  url,
  code,
  label = '生徒用参加URL・QRコード',
  onOpenStudentPreview,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width: 220,
      margin: 2,
      color: { dark: '#172033', light: '#FFFFFF' },
    })
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failure
    }
  };

  return (
    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center text-center gap-3">
      <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">{label}</div>
      {dataUrl ? (
        <div className="p-2.5 rounded-xl bg-white border border-[#E8ECF2]">
          <img src={dataUrl} alt={`参加コード ${code} のQRコード`} className="w-40 h-40 block" />
        </div>
      ) : (
        <div className="w-44 h-44 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
      )}
      <div>
        <div className="text-xs text-[#64748B] dark:text-slate-400">参加コード</div>
        <div className="font-mono text-2xl font-bold tracking-widest text-[#4F6EF7] tabular-nums mt-0.5">
          {code}
        </div>
      </div>
      <div className="w-full flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={url}
          className="flex-1 min-w-0 text-xs font-mono px-3 py-2 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-[#64748B] dark:text-slate-300"
        />
        <button
          onClick={handleCopy}
          className="px-3 py-2 rounded-lg border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#16A36A]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'コピー済み' : 'URLコピー'}
        </button>
      </div>
      {onOpenStudentPreview && (
        <button
          onClick={onOpenStudentPreview}
          className="w-full py-2 px-3 rounded-xl bg-[#4F6EF7]/10 hover:bg-[#4F6EF7]/15 text-[#4F6EF7] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          生徒の参加画面をプレビュー・テストする
        </button>
      )}
    </div>
  );
};
