import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { playTimerChime } from '../../utils/audio';
import { useClassFlow } from '../../context/ClassFlowContext';

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 50];

export const TimerToolPage: React.FC = () => {
  const { settings } = useClassFlow();
  const stageRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [totalSeconds, setTotalSeconds] = useState(300);
  const [remainingSeconds, setRemainingSeconds] = useState(300);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(settings.soundEffectsEnabled);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [customMin, setCustomMin] = useState('5');
  const [customSec, setCustomSec] = useState('0');

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (mode === 'countdown') {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            setRunning(false);
            if (soundOn) playTimerChime();
            return 0;
          }
          return prev - 1;
        });
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, soundOn]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const selectPreset = (min: number) => {
    setMode('countdown');
    setRunning(false);
    setTotalSeconds(min * 60);
    setRemainingSeconds(min * 60);
    setCustomMin(String(min));
    setCustomSec('0');
  };

  const applyCustomTime = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Math.max(0, Math.min(180, parseInt(customMin || '0', 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(customSec || '0', 10) || 0));
    const secs = Math.max(1, m * 60 + s);
    setMode('countdown');
    setRunning(false);
    setTotalSeconds(secs);
    setRemainingSeconds(secs);
  };

  const handleReset = () => {
    setRunning(false);
    if (mode === 'countdown') setRemainingSeconds(totalSeconds);
    else setElapsedSeconds(0);
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && stageRef.current) {
      await stageRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const displaySec = mode === 'countdown' ? remainingSeconds : elapsedSeconds;
  const hrs = Math.floor(displaySec / 3600);
  const mins = Math.floor((displaySec % 3600) / 60);
  const secs = displaySec % 60;
  const timeString =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const ratio = mode === 'countdown' && totalSeconds > 0 ? remainingSeconds / totalSeconds : 1;
  let accentColor = '#4F6EF7';
  let statusText = mode === 'stopwatch' ? (running ? '計測中' : '待機中') : '進行中';

  if (mode === 'countdown') {
    if (remainingSeconds === 0) {
      accentColor = '#E05252';
      statusText = '時間終了';
    } else if (ratio <= 0.2) {
      accentColor = '#E05252';
      statusText = '残りわずか';
    } else if (ratio <= 0.5) {
      accentColor = '#E8A23A';
      statusText = 'まもなく折り返し';
    } else {
      accentColor = '#4F6EF7';
      statusText = running ? 'カウントダウン中' : '待機中';
    }
  }

  return (
    <div className="space-y-6">
      <div
        ref={stageRef}
        className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 flex flex-col items-center justify-between gap-8"
      >
        {/* Mode & Controls Top Bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => {
                setRunning(false);
                setMode('countdown');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'countdown'
                  ? 'bg-white dark:bg-slate-900 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              カウントダウン
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setMode('stopwatch');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'stopwatch'
                  ? 'bg-white dark:bg-slate-900 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              ストップウォッチ
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundOn((v) => !v)}
              className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#4F6EF7]" /> : <VolumeX className="w-4 h-4 text-[#94A3B8]" />}
              終了音: {soundOn ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={toggleFullscreen}
              className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {isFullscreen ? '全画面終了' : '全画面表示'}
            </button>
          </div>
        </div>

        {/* Giant Display */}
        <div className="w-full max-w-2xl flex flex-col items-center py-6">
          <div className="text-sm font-semibold mb-3" style={{ color: accentColor }}>
            {statusText}
          </div>
          <div
            className="font-mono font-bold tabular-nums tracking-tight select-none text-[clamp(4.5rem,14vw,9.5rem)] leading-none"
            style={{ color: accentColor }}
          >
            {timeString}
          </div>
          {mode === 'countdown' && (
            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 mt-8 overflow-hidden">
              <div
                className="h-full transition-all duration-500 rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, ratio * 100))}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => {
              if (mode === 'countdown' && remainingSeconds === 0) {
                setRemainingSeconds(totalSeconds);
              }
              setRunning((r) => !r);
            }}
            className="px-7 py-3.5 rounded-2xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-base font-semibold flex items-center gap-2 cursor-pointer"
          >
            {running ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            {running ? '一時停止' : '開始 / 再開'}
          </button>
          <button
            onClick={handleReset}
            className="px-6 py-3.5 rounded-2xl border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-base font-medium flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            リセット
          </button>
        </div>
      </div>

      {/* Presets & Custom Input */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="text-sm font-semibold">プリセット時間</h3>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {PRESET_MINUTES.map((m) => (
              <button
                key={m}
                onClick={() => selectPreset(m)}
                className={`py-2.5 px-3 rounded-xl border text-sm font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                  mode === 'countdown' && totalSeconds === m * 60
                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                    : 'border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {m}分
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={applyCustomTime}
          className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
        >
          <h3 className="text-sm font-semibold">時間を自由に設定</h3>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-[11px] text-[#64748B] mb-1">分</label>
              <input
                type="number"
                min={0}
                max={180}
                value={customMin}
                onChange={(e) => setCustomMin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono tabular-nums"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[11px] text-[#64748B] mb-1">秒</label>
              <input
                type="number"
                min={0}
                max={59}
                value={customSec}
                onChange={(e) => setCustomSec(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2 rounded-xl bg-[#172033] dark:bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer"
          >
            時間をセット
          </button>
        </form>
      </div>
    </div>
  );
};
