import React, { useEffect, useRef, useState } from 'react';
import { Dices, RotateCcw } from 'lucide-react';
import { playTickSound } from '../../utils/audio';
import { useClassFlow } from '../../context/ClassFlowContext';

type DiceSides = 6 | 10 | 20;

export const DiceRollerToolPage: React.FC = () => {
  const { settings } = useClassFlow();
  const [sides, setSides] = useState<DiceSides>(6);
  const [count, setCount] = useState(2);
  const [values, setValues] = useState<number[]>([1, 1]);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<{ sides: DiceSides; values: number[]; total: number; time: string }[]>([]);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, []);

  const handleCountChange = (nextCount: number) => {
    setCount(nextCount);
    setValues(Array.from({ length: nextCount }, () => 1));
  };

  const rollDice = () => {
    if (rolling) return;
    setRolling(true);
    let ticks = 0;
    intervalRef.current = window.setInterval(() => {
      const temp = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
      setValues(temp);
      if (settings.soundEffectsEnabled) playTickSound();
      ticks += 1;
      if (ticks >= 12) {
        if (intervalRef.current) window.clearInterval(intervalRef.current);
        const finalVals = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
        setValues(finalVals);
        setRolling(false);
        setHistory((prev) => [
          {
            sides,
            values: finalVals,
            total: finalVals.reduce((a, b) => a + b, 0),
            time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          },
          ...prev.slice(0, 19),
        ]);
      }
    }, 55);
  };

  const total = values.reduce((a, b) => a + b, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {([6, 10, 20] as DiceSides[]).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSides(s);
                  setValues(Array.from({ length: count }, () => 1));
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  sides === s ? 'bg-white dark:bg-slate-900 shadow-xs text-[#4F6EF7]' : 'text-[#64748B]'
                }`}
              >
                {s}面ダイス (D{s})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#64748B]">個数:</span>
            <select
              value={count}
              onChange={(e) => handleCountChange(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-mono font-semibold"
            >
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}個
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dice Grid */}
        <div className="py-8 flex flex-wrap items-center justify-center gap-4">
          {values.map((val, idx) => (
            <div
              key={idx}
              className={`w-24 h-24 rounded-2xl border-2 flex flex-col items-center justify-center transition-transform ${
                rolling ? 'scale-95 rotate-6 border-[#4F6EF7]/60' : 'scale-100 border-[#4F6EF7]'
              } bg-[#F7F8FA] dark:bg-slate-800 shadow-sm`}
            >
              <span className="text-[10px] font-mono text-[#64748B] dark:text-slate-400">D{sides}</span>
              <span className="font-mono text-3xl font-bold tabular-nums text-[#172033] dark:text-white">
                {val}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center gap-5">
          <div className="px-6 py-3 rounded-2xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800 text-center">
            <div className="text-xs text-[#64748B] dark:text-slate-400">合計値</div>
            <div className="font-mono text-4xl font-bold tabular-nums text-[#4F6EF7] mt-0.5">{total}</div>
          </div>

          <button
            onClick={rollDice}
            disabled={rolling}
            className="px-8 py-3.5 rounded-2xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-base font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Dices className="w-5 h-5" />
            {rolling ? 'ロール中...' : 'サイコロを振る'}
          </button>
        </div>
      </div>

      {/* History */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">出目履歴</h3>
          {history.length > 0 && (
            <button
              onClick={() => setHistory([])}
              className="text-xs text-[#94A3B8] hover:text-[#E05252] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              クリア
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">サイコロを振ると履歴が表示されます。</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {history.map((h, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-mono font-semibold">
                    {h.values.length}×D{h.sides} → [{h.values.join(', ')}]
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono tabular-nums mt-0.5">{h.time}</div>
                </div>
                <div className="font-mono text-base font-bold text-[#4F6EF7] tabular-nums">計 {h.total}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
