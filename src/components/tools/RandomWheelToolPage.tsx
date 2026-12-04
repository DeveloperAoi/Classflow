import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Plus, Trash2, Volume2, VolumeX, RotateCcw, Users } from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { playSuccessFanfare, playTickSound } from '../../utils/audio';

const WHEEL_COLORS = [
  '#4F6EF7',
  '#16A36A',
  '#E8A23A',
  '#E05252',
  '#0EA5E9',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

export const RandomWheelToolPage: React.FC = () => {
  const { classes, students, settings, addToast } = useClassFlow();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [presetTab, setPresetTab] = useState<'custom' | 'names' | 'themes' | 'numbers'>('custom');
  const [items, setItems] = useState<string[]>(['選択肢 A', '選択肢 B', '選択肢 C', '選択肢 D']);
  const [newItem, setNewItem] = useState('');
  const [numberMax, setNumberMax] = useState(10);
  const [excludeWinner, setExcludeWinner] = useState(false);
  const [soundOn, setSoundOn] = useState(settings.soundEffectsEnabled);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 420;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 10;

    ctx.clearRect(0, 0, size, size);
    const list = items.length > 0 ? items : ['項目を追加してください'];
    const slice = (Math.PI * 2) / list.length;
    const offsetRad = (rotationDeg * Math.PI) / 180;

    list.forEach((label, idx) => {
      const start = offsetRad + idx * slice - Math.PI / 2;
      const end = start + slice;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = items.length === 0 ? '#94A3B8' : WHEEL_COLORS[idx % WHEEL_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px "Noto Sans JP", sans-serif';
      const trimmed = label.length > 12 ? label.slice(0, 11) + '…' : label;
      ctx.fillText(trimmed, r - 18, 5);
      ctx.restore();
    });

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E8ECF2';
    ctx.lineWidth = 3;
    ctx.stroke();
  }, [items, rotationDeg]);

  const applyPreset = (type: 'names' | 'themes' | 'numbers' | 'custom') => {
    setPresetTab(type);
    setWinner(null);
    if (type === 'themes') {
      setItems(['今日の振り返り', 'ペアで話し合い', '黒板で発表', '1分間質問タイム', '例題にチャレンジ']);
    } else if (type === 'numbers') {
      const max = Math.max(2, Math.min(50, numberMax));
      setItems(Array.from({ length: max }, (_, i) => String(i + 1)));
    } else if (type === 'names') {
      if (students.length > 0) {
        setItems(students.slice(0, 40).map((s) => s.name));
      } else {
        setItems(['1番', '2番', '3番', '4番', '5番', '6番']);
      }
    }
  };

  const loadClassNames = (classId: string) => {
    const list = students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.attendanceNumber - b.attendanceNumber)
      .map((s) => s.name);
    if (list.length === 0) {
      addToast('選択したクラスに生徒がいません。', 'warning');
      return;
    }
    setItems(list);
    setPresetTab('names');
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    setItems((prev) => [...prev, newItem.trim()]);
    setNewItem('');
  };

  const handleSpin = () => {
    if (spinning || items.length < 2) {
      if (items.length < 2) addToast('2つ以上の項目を設定してください。', 'warning');
      return;
    }
    setSpinning(true);
    setWinner(null);

    const startDeg = rotationDeg;
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 3));
    const randomOffset = Math.random() * 360;
    const targetDeg = startDeg + extraSpins + randomOffset;
    const duration = 3600;
    const startTime = performance.now();
    let lastSliceIdx = -1;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const currentDeg = startDeg + (targetDeg - startDeg) * eased;
      setRotationDeg(currentDeg);

      const norm = ((360 - (currentDeg % 360)) + 360) % 360;
      const sliceDeg = 360 / items.length;
      const currentSliceIdx = Math.floor(norm / sliceDeg) % items.length;
      if (currentSliceIdx !== lastSliceIdx) {
        lastSliceIdx = currentSliceIdx;
        if (soundOn && t < 0.96) playTickSound();
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        setSpinning(false);
        const finalNorm = ((360 - (targetDeg % 360)) + 360) % 360;
        const winIdx = Math.floor(finalNorm / (360 / items.length)) % items.length;
        const winLabel = items[winIdx];
        setWinner(winLabel);
        setHistory((prev) => [winLabel, ...prev]);
        if (soundOn) playSuccessFanfare();
        if (excludeWinner) {
          setItems((prev) => prev.filter((_, i) => i !== winIdx));
        }
      }
    };

    requestAnimationFrame(frame);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Wheel Stage */}
      <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col items-center gap-6">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'custom', label: '自由入力' },
                { id: 'names', label: '名前' },
                { id: 'themes', label: 'テーマ' },
                { id: 'numbers', label: '数字' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => applyPreset(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  presetTab === tab.id ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setSoundOn((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#4F6EF7]" /> : <VolumeX className="w-3.5 h-3.5 text-[#94A3B8]" />}
            効果音: {soundOn ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Pointer + Canvas */}
        <div className="relative flex flex-col items-center">
          <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-t-[24px] border-l-transparent border-r-transparent border-t-[#172033] dark:border-t-white -mb-2 z-10" />
          <canvas ref={canvasRef} className="w-[300px] h-[300px] sm:w-[400px] sm:h-[400px]" />
        </div>

        {winner && (
          <div className="px-6 py-3 rounded-2xl bg-[#4F6EF7]/10 border border-[#4F6EF7]/30 text-center">
            <div className="text-xs text-[#64748B] dark:text-slate-400">当選結果</div>
            <div className="text-2xl font-bold text-[#4F6EF7] mt-0.5">{winner}</div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={handleSpin}
            disabled={spinning}
            className="px-8 py-3.5 rounded-2xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-base font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Disc3 className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? '回転中...' : 'ルーレットを回す'}
          </button>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={excludeWinner}
              onChange={(e) => setExcludeWinner(e.target.checked)}
              className="accent-[#4F6EF7]"
            />
            当選した項目を除外する
          </label>
        </div>
      </div>

      {/* Right Column: Items & History */}
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">項目リスト ({items.length})</h3>
            {classes.length > 0 && (
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#4F6EF7]" />
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) loadClassNames(e.target.value);
                  }}
                  className="px-2 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                >
                  <option value="" disabled>
                    クラス読込
                  </option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {presetTab === 'numbers' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B]">最大値:</span>
              <input
                type="number"
                min={2}
                max={50}
                value={numberMax}
                onChange={(e) => setNumberMax(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-mono"
              />
              <button
                onClick={() => applyPreset('numbers')}
                className="px-3 py-1.5 rounded-lg bg-[#4F6EF7]/10 text-[#4F6EF7] text-xs font-semibold cursor-pointer"
              >
                生成
              </button>
            </div>
          )}

          <form onSubmit={handleAddItem} className="flex gap-2">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="項目を追加"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-[#4F6EF7] text-white cursor-pointer shrink-0"
              aria-label="項目を追加"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {items.map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: WHEEL_COLORS[idx % WHEEL_COLORS.length] }}
                  />
                  <span className="truncate font-medium">{item}</span>
                </div>
                <button
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                  aria-label="削除"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">当選履歴</h3>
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
            <p className="text-xs text-[#94A3B8]">まだ履歴はありません。</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {history.map((h, i) => (
                <div key={i} className="text-xs px-3 py-1.5 rounded-lg bg-[#F7F8FA] dark:bg-slate-800/60 font-medium">
                  {history.length - i}. {h}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
