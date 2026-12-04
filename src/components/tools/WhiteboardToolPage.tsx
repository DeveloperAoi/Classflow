import React, { useEffect, useRef, useState } from 'react';
import {
  Pen,
  Eraser,
  Type as TypeIcon,
  Square,
  Circle,
  ArrowRight,
  Undo2,
  Redo2,
  Trash2,
  Image as ImageIcon,
  Download,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';

type DrawTool = 'pen' | 'eraser' | 'text' | 'rect' | 'circle' | 'arrow';

const COLORS = ['#172033', '#4F6EF7', '#E05252', '#16A36A', '#E8A23A', '#8B5CF6', '#0EA5E9'];

export const WhiteboardToolPage: React.FC = () => {
  const { addToast } = useClassFlow();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [tool, setTool] = useState<DrawTool>('pen');
  const [color, setColor] = useState('#172033');
  const [lineWidth, setLineWidth] = useState(4);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [textModal, setTextModal] = useState<{ x: number; y: number } | null>(null);
  const [textValue, setTextValue] = useState('');

  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef(-1);
  const drawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const sliced = historyRef.current.slice(0, historyIdxRef.current + 1);
    sliced.push(snap);
    if (sliced.length > 30) sliced.shift();
    historyRef.current = sliced;
    historyIdxRef.current = sliced.length - 1;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 1600;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushHistory();
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCoords(e);
    if (tool === 'text') {
      setTextModal(pt);
      setTextValue('');
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    startPtRef.current = pt;

    if (tool === 'pen' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    } else {
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCoords(e);
    const pressureFactor = e.pointerType === 'pen' && e.pressure > 0 ? 0.6 + e.pressure : 1;

    if (tool === 'pen' || tool === 'eraser') {
      ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
      ctx.lineWidth = (tool === 'eraser' ? lineWidth * 3.5 : lineWidth * 1.4) * pressureFactor;
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else if (snapshotRef.current && startPtRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      const sx = startPtRef.current.x;
      const sy = startPtRef.current.y;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth * 1.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tool === 'rect') {
        ctx.strokeRect(sx, sy, pt.x - sx, pt.y - sy);
      } else if (tool === 'circle') {
        const rx = Math.abs(pt.x - sx) / 2;
        const ry = Math.abs(pt.y - sy) / 2;
        ctx.beginPath();
        ctx.ellipse((sx + pt.x) / 2, (sy + pt.y) / 2, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (tool === 'arrow') {
        const angle = Math.atan2(pt.y - sy, pt.x - sx);
        const headLen = 18 + lineWidth * 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(pt.x, pt.y);
        ctx.lineTo(pt.x - headLen * Math.cos(angle - Math.PI / 6), pt.y - headLen * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - headLen * Math.cos(angle + Math.PI / 6), pt.y - headLen * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      }
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    snapshotRef.current = null;
    startPtRef.current = null;
    pushHistory();
  };

  const undo = () => {
    if (historyIdxRef.current <= 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyIdxRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
  };

  const redo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyIdxRef.current += 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
  };

  const clearBoard = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushHistory();
  };

  const insertText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textModal || !textValue.trim()) {
      setTextModal(null);
      return;
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = color;
    ctx.font = `bold ${22 + lineWidth * 2}px "Noto Sans JP", sans-serif`;
    ctx.fillText(textValue.trim(), textModal.x, textModal.y);
    pushHistory();
    setTextModal(null);
  };

  const handleImageInsert = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const maxW = canvas.width * 0.6;
        const maxH = canvas.height * 0.6;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        pushHistory();
        addToast('画像をホワイトボードに挿入しました。', 'success');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const savePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `classflow-whiteboard-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    addToast('PNG画像として保存しました。', 'success');
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && stageRef.current) {
      await stageRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const TOOL_BTNS: { id: DrawTool; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'pen', label: 'ペン', icon: Pen },
    { id: 'eraser', label: '消しゴム', icon: Eraser },
    { id: 'text', label: 'テキスト', icon: TypeIcon },
    { id: 'rect', label: '四角形', icon: Square },
    { id: 'circle', label: '円', icon: Circle },
    { id: 'arrow', label: '矢印', icon: ArrowRight },
  ];

  return (
    <div ref={stageRef} className="space-y-4 bg-[#F7F8FA] dark:bg-[#0B1120] p-1 rounded-2xl">
      {/* Toolbar */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TOOL_BTNS.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.id}
                onClick={() => setTool(b.id)}
                title={b.label}
                className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                  tool === b.id
                    ? 'bg-[#4F6EF7] text-white'
                    : 'bg-[#F7F8FA] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 hover:text-[#172033]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{b.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                color === c ? 'border-[#4F6EF7] scale-110' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`色 ${c}`}
            />
          ))}
          <input
            type="range"
            min={1}
            max={16}
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            title="線の太さ"
            className="w-20 accent-[#4F6EF7] ml-1"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={undo} className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title="元に戻す">
            <Undo2 className="w-4 h-4" />
          </button>
          <button onClick={redo} className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title="やり直す">
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => imageInputRef.current?.click()}
            className="px-2.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            画像
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleImageInsert}
          />
          <button
            onClick={clearBoard}
            className="px-2.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#E05252] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            全消去
          </button>
          <button
            onClick={savePng}
            className="px-3 py-2 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            PNG保存
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 cursor-pointer"
            title="全画面表示"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white overflow-hidden shadow-xs">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full aspect-[16/9.6] block touch-none cursor-crosshair bg-white"
        />

        {textModal && (
          <div className="absolute inset-0 bg-slate-950/30 flex items-center justify-center p-4">
            <form
              onSubmit={insertText}
              className="bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-xl border border-[#E8ECF2] dark:border-slate-700 w-full max-w-sm space-y-3"
            >
              <div className="text-sm font-semibold">テキストを配置</div>
              <input
                type="text"
                autoFocus
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                placeholder="ボードに書き込む文字"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTextModal(null)}
                  className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#4F6EF7] text-white text-xs font-medium cursor-pointer"
                >
                  追加
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
