import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, ShieldCheck, Volume2, Volume1, AlertTriangle } from 'lucide-react';

export const SoundLevelMeterToolPage: React.FC = () => {
  const [active, setActive] = useState(false);
  const [level, setLevel] = useState(0); // 0 - 100
  const [peak, setPeak] = useState(0);
  const [threshold, setThreshold] = useState(65);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMeter = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setActive(false);
    setLevel(0);
  };

  useEffect(() => {
    return () => stopMeter();
  }, []);

  const startMeter = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setActive(true);

      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const scaled = Math.min(100, Math.round(rms * 260));
        setLevel(scaled);
        setPeak((p) => (scaled > p ? scaled : Math.max(0, p - 0.3)));
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setErrorMsg('マイクへのアクセスが許可されなかったか、利用可能なマイクが見つかりませんでした。ブラウザの権限設定を確認してください。');
      stopMeter();
    }
  };

  const quietLimit = Math.max(15, Math.round(threshold * 0.55));
  let tier: 'quiet' | 'normal' | 'loud' = 'quiet';
  if (level >= threshold) tier = 'loud';
  else if (level >= quietLimit) tier = 'normal';

  const tierInfo = {
    quiet: { label: '静か', color: '#16A36A', icon: Volume1 },
    normal: { label: '普通', color: '#E8A23A', icon: Volume2 },
    loud: { label: '大きい', color: '#E05252', icon: AlertTriangle },
  }[tier];

  const TierIcon = tierInfo.icon;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Privacy Explanation */}
      <div className="rounded-2xl border border-[#16A36A]/30 bg-[#16A36A]/5 p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#16A36A] shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed text-[#172033] dark:text-slate-200">
          <div className="font-semibold">プライバシーとマイク利用について</div>
          <p className="mt-0.5 text-[#64748B] dark:text-slate-400">
            このツールはブラウザ内でリアルタイムの音量数値のみを計算します。マイクの音声を録音・保存したり、サーバーへ送信したりすることは一切ありません。
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: `${tierInfo.color}18`, color: tierInfo.color }}
            >
              <TierIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-[#64748B] dark:text-slate-400">現在の教室音量レベル</div>
              <div className="text-2xl font-bold" style={{ color: active ? tierInfo.color : '#64748B' }}>
                {active ? tierInfo.label : '計測停止中'}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-[#64748B]">音量スコア</div>
            <div className="font-mono text-4xl font-bold tabular-nums">{level}</div>
          </div>
        </div>

        {/* Bar Meter */}
        <div className="space-y-2">
          <div className="relative h-8 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full transition-all duration-75 rounded-2xl"
              style={{ width: `${level}%`, backgroundColor: tierInfo.color }}
            />
            {/* Threshold marker */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#172033] dark:bg-white z-10"
              style={{ left: `${threshold}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
            <span>0 (静か)</span>
            <span>目安: {threshold}</span>
            <span>ピーク: {Math.round(peak)}</span>
            <span>100 (大)</span>
          </div>
        </div>

        {/* Threshold slider */}
        <div className="space-y-2 pt-2 border-t border-[#E8ECF2] dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>音量の目安（しきい値）を設定</span>
            <span className="font-mono tabular-nums text-[#4F6EF7]">{threshold}</span>
          </div>
          <input
            type="range"
            min={25}
            max={95}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full accent-[#4F6EF7]"
          />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#E05252]/10 border border-[#E05252]/30 text-xs text-[#E05252]">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-center">
          {!active ? (
            <button
              onClick={startMeter}
              className="px-7 py-3.5 rounded-2xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              マイクを許可して計測を開始
            </button>
          ) : (
            <button
              onClick={stopMeter}
              className="px-7 py-3.5 rounded-2xl bg-[#E05252] hover:bg-[#c84343] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <MicOff className="w-4 h-4" />
              計測を停止する
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
