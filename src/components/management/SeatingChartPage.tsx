import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  Lock,
  Unlock,
  Plus,
  Minus,
  Save,
  Download,
  FileDown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { SeatingChart, SeatSlot } from '../../types/classflow';
import { EmptyState } from '../ui/EmptyState';
import { exportCanvasToPdf } from '../../utils/pdf';

export const SeatingChartPage: React.FC = () => {
  const { classes, students, seatingCharts, setSeatingCharts, setActivePage, addToast } = useClassFlow();
  const [selectedClassId, setSelectedClassId] = useState<string>(() => classes[0]?.id || '');
  const [showStudentInfo, setShowStudentInfo] = useState(true);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<{ type: 'seat'; seatId: string } | { type: 'roster'; studentId: string } | null>(null);

  const activeClassId = classes.find((c) => c.id === selectedClassId)?.id || classes[0]?.id || '';
  const activeClass = classes.find((c) => c.id === activeClassId);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === activeClassId)
        .sort((a, b) => a.attendanceNumber - b.attendanceNumber),
    [students, activeClassId]
  );

  const createDefaultChart = (classId: string, rows = 6, cols = 6): SeatingChart => {
    const seats: SeatSlot[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        seats.push({
          id: `seat_${r}_${c}`,
          row: r,
          col: c,
          studentId: null,
          locked: false,
        });
      }
    }
    return {
      id: `chart_${classId}`,
      classId,
      rows,
      cols,
      blackboardPosition: 'top',
      seats,
      updatedAt: new Date().toISOString(),
    };
  };

  const chart: SeatingChart | null = useMemo(() => {
    if (!activeClassId) return null;
    return seatingCharts.find((sc) => sc.classId === activeClassId) || createDefaultChart(activeClassId);
  }, [activeClassId, seatingCharts]);

  const updateChart = (updater: (curr: SeatingChart) => SeatingChart) => {
    if (!chart) return;
    const next = { ...updater(chart), updatedAt: new Date().toISOString() };
    setSeatingCharts((prev) => {
      const exists = prev.some((sc) => sc.classId === next.classId);
      return exists ? prev.map((sc) => (sc.classId === next.classId ? next : sc)) : [...prev, next];
    });
  };

  const assignedStudentIds = new Set(
    (chart?.seats || []).map((s) => s.studentId).filter((id): id is string => Boolean(id))
  );
  const unassignedStudents = classStudents.filter((st) => !assignedStudentIds.has(st.id));

  const changeDimensions = (dRows: number, dCols: number) => {
    if (!chart) return;
    const nextRows = Math.max(2, Math.min(10, chart.rows + dRows));
    const nextCols = Math.max(2, Math.min(10, chart.cols + dCols));
    updateChart((curr) => {
      const seatMap = new Map(curr.seats.map((s) => [`${s.row}_${s.col}`, s]));
      const nextSeats: SeatSlot[] = [];
      for (let r = 0; r < nextRows; r++) {
        for (let c = 0; c < nextCols; c++) {
          const existing = seatMap.get(`${r}_${c}`);
          nextSeats.push(
            existing || {
              id: `seat_${r}_${c}`,
              row: r,
              col: c,
              studentId: null,
              locked: false,
            }
          );
        }
      }
      return { ...curr, rows: nextRows, cols: nextCols, seats: nextSeats };
    });
  };

  const randomShuffle = () => {
    if (!chart) return;
    if (classStudents.length === 0) {
      addToast('クラスに生徒が登録されていません。', 'warning');
      return;
    }
    const lockedIds = new Set(
      chart.seats.filter((s) => s.locked && s.studentId).map((s) => s.studentId!)
    );
    const pool = classStudents.filter((s) => !lockedIds.has(s.id)).map((s) => s.id);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let idx = 0;
    updateChart((curr) => ({
      ...curr,
      seats: curr.seats.map((seat) => {
        if (seat.locked) return seat;
        const nextStu = idx < pool.length ? pool[idx++] : null;
        return { ...seat, studentId: nextStu };
      }),
    }));
    addToast('固定されていない座席をランダムに席替えしました。', 'success');
  };

  const handleSeatDrop = (targetSeatId: string) => {
    if (!dragPayload || !chart) return;
    updateChart((curr) => {
      const targetSeat = curr.seats.find((s) => s.id === targetSeatId);
      if (!targetSeat || targetSeat.locked) return curr;

      if (dragPayload.type === 'roster') {
        return {
          ...curr,
          seats: curr.seats.map((s) =>
            s.id === targetSeatId ? { ...s, studentId: dragPayload.studentId } : s
          ),
        };
      }
      if (dragPayload.type === 'seat') {
        const sourceSeat = curr.seats.find((s) => s.id === dragPayload.seatId);
        if (!sourceSeat || sourceSeat.locked || sourceSeat.id === targetSeatId) return curr;
        return {
          ...curr,
          seats: curr.seats.map((s) => {
            if (s.id === targetSeatId) return { ...s, studentId: sourceSeat.studentId };
            if (s.id === sourceSeat.id) return { ...s, studentId: targetSeat.studentId };
            return s;
          }),
        };
      }
      return curr;
    });
    setDragPayload(null);
  };

  const handleSeatClick = (seat: SeatSlot) => {
    if (seat.locked) return;
    if (!selectedSeatId) {
      setSelectedSeatId(seat.id);
      return;
    }
    if (selectedSeatId === seat.id) {
      setSelectedSeatId(null);
      return;
    }
    // Swap two seats on click/tap
    updateChart((curr) => {
      const a = curr.seats.find((s) => s.id === selectedSeatId);
      const b = curr.seats.find((s) => s.id === seat.id);
      if (!a || !b || a.locked || b.locked) return curr;
      return {
        ...curr,
        seats: curr.seats.map((s) => {
          if (s.id === a.id) return { ...s, studentId: b.studentId };
          if (s.id === b.id) return { ...s, studentId: a.studentId };
          return s;
        }),
      };
    });
    setSelectedSeatId(null);
  };

  const renderChartToCanvas = (): HTMLCanvasElement | null => {
    if (!chart || !activeClass) return null;
    const cellW = 190;
    const cellH = 100;
    const gap = 16;
    const pad = 48;
    const headerH = 90;
    const boardH = 56;
    const width = pad * 2 + chart.cols * cellW + (chart.cols - 1) * gap;
    const height = pad * 2 + headerH + boardH + 24 + chart.rows * cellH + (chart.rows - 1) * gap;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#172033';
    ctx.font = 'bold 28px "Noto Sans JP", sans-serif';
    ctx.fillText(`${activeClass.name} 座席表`, pad, pad + 32);
    ctx.fillStyle = '#64748B';
    ctx.font = '16px "Noto Sans JP", sans-serif';
    ctx.fillText(`更新日: ${new Date().toLocaleDateString('ja-JP')}`, pad, pad + 62);

    const studentMap = new Map(classStudents.map((s) => [s.id, s]));

    const drawBlackboard = (y: number) => {
      ctx.fillStyle = '#173528';
      ctx.fillRect(width / 2 - 200, y, 400, boardH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('黒板 ・ 教卓', width / 2, y + 35);
      ctx.textAlign = 'left';
    };

    let gridY = pad + headerH;
    if (chart.blackboardPosition === 'top') {
      drawBlackboard(gridY);
      gridY += boardH + 24;
    }

    for (const seat of chart.seats) {
      const x = pad + seat.col * (cellW + gap);
      const y = gridY + seat.row * (cellH + gap);
      ctx.fillStyle = seat.studentId ? '#F7F8FA' : '#FFFFFF';
      ctx.strokeStyle = seat.locked ? '#4F6EF7' : '#CBD5E1';
      ctx.lineWidth = seat.locked ? 2.5 : 1.5;
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeRect(x, y, cellW, cellH);

      const stu = seat.studentId ? studentMap.get(seat.studentId) : null;
      if (stu) {
        if (showStudentInfo) {
          ctx.fillStyle = '#64748B';
          ctx.font = '13px "JetBrains Mono", sans-serif';
          ctx.fillText(`No.${stu.attendanceNumber}`, x + 14, y + 28);
        }
        ctx.fillStyle = '#172033';
        ctx.font = 'bold 20px "Noto Sans JP", sans-serif';
        ctx.fillText(stu.name, x + 14, y + 64);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '14px "Noto Sans JP", sans-serif';
        ctx.fillText('空席', x + 14, y + 54);
      }
    }

    if (chart.blackboardPosition === 'bottom') {
      drawBlackboard(gridY + chart.rows * (cellH + gap) + 8);
    }

    return canvas;
  };

  const exportPng = () => {
    const canvas = renderChartToCanvas();
    if (!canvas || !activeClass) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${activeClass.name}-座席表.png`;
    a.click();
    addToast('座席表をPNG画像で書き出しました。', 'success');
  };

  const exportPdf = () => {
    const canvas = renderChartToCanvas();
    if (!canvas || !activeClass) return;
    exportCanvasToPdf(canvas, `${activeClass.name}-座席表.pdf`);
    addToast('座席表をPDFで書き出しました。', 'success');
  };

  if (classes.length === 0) {
    return (
      <EmptyState
        title="クラスを登録すると座席表を作成できます"
        description="先に「クラス管理」からクラスと生徒名簿を登録してください。"
        actionLabel="クラス管理を開く"
        onAction={() => setActivePage('classes')}
      />
    );
  }

  const studentMap = new Map(classStudents.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-medium"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {chart && (
            <>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[#64748B]">行:</span>
                <button onClick={() => changeDimensions(-1, 0)} className="p-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 cursor-pointer"><Minus className="w-3 h-3" /></button>
                <span className="font-mono w-5 text-center tabular-nums">{chart.rows}</span>
                <button onClick={() => changeDimensions(1, 0)} className="p-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 cursor-pointer"><Plus className="w-3 h-3" /></button>
              </div>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[#64748B]">列:</span>
                <button onClick={() => changeDimensions(0, -1)} className="p-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 cursor-pointer"><Minus className="w-3 h-3" /></button>
                <span className="font-mono w-5 text-center tabular-nums">{chart.cols}</span>
                <button onClick={() => changeDimensions(0, 1)} className="p-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 cursor-pointer"><Plus className="w-3 h-3" /></button>
              </div>

              <button
                onClick={() =>
                  updateChart((c) => ({
                    ...c,
                    blackboardPosition: c.blackboardPosition === 'top' ? 'bottom' : 'top',
                  }))
                }
                className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                黒板・教卓: {chart.blackboardPosition === 'top' ? '上（前）' : '下（後）'}
              </button>

              <button
                onClick={() => setShowStudentInfo((v) => !v)}
                className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                {showStudentInfo ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                出席番号
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={randomShuffle}
            className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            ランダム席替え
          </button>
          <button
            onClick={() => {
              if (chart) updateChart((c) => ({ ...c }));
              addToast('座席表を保存しました。', 'success');
            }}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            保存
          </button>
          <button
            onClick={exportPng}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            onClick={exportPdf}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF
          </button>
        </div>
      </div>

      {chart && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Seating Grid */}
          <div className="lg:col-span-3 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 overflow-x-auto">
            {chart.blackboardPosition === 'top' && (
              <div className="mx-auto max-w-md py-2.5 px-6 rounded-xl bg-[#173528] text-white text-center text-xs font-semibold tracking-wider">
                黒板 ・ 教卓
              </div>
            )}

            <div
              className="grid gap-3 min-w-[540px]"
              style={{ gridTemplateColumns: `repeat(${chart.cols}, minmax(0, 1fr))` }}
            >
              {chart.seats.map((seat) => {
                const stu = seat.studentId ? studentMap.get(seat.studentId) : null;
                const isSelected = selectedSeatId === seat.id;
                return (
                  <div
                    key={seat.id}
                    draggable={Boolean(stu) && !seat.locked}
                    onDragStart={() => setDragPayload({ type: 'seat', seatId: seat.id })}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleSeatDrop(seat.id)}
                    onClick={() => handleSeatClick(seat)}
                    className={`relative rounded-xl border p-3 min-h-[82px] flex flex-col justify-between transition-all cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#4F6EF7] ring-2 ring-[#4F6EF7]/30 bg-[#4F6EF7]/5'
                        : seat.locked
                        ? 'border-[#4F6EF7]/60 bg-[#4F6EF7]/5'
                        : stu
                        ? 'border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800/70 hover:border-[#4F6EF7]'
                        : 'border-dashed border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        {stu && showStudentInfo ? `No.${stu.attendanceNumber}` : ' '}
                      </span>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {stu && (
                          <button
                            onClick={() =>
                              updateChart((c) => ({
                                ...c,
                                seats: c.seats.map((s) =>
                                  s.id === seat.id ? { ...s, studentId: null, locked: false } : s
                                ),
                              }))
                            }
                            className="text-[10px] text-[#94A3B8] hover:text-[#E05252] px-1 cursor-pointer"
                            title="席から外す"
                          >
                            ×
                          </button>
                        )}
                        <button
                          onClick={() =>
                            updateChart((c) => ({
                              ...c,
                              seats: c.seats.map((s) =>
                                s.id === seat.id ? { ...s, locked: !s.locked } : s
                              ),
                            }))
                          }
                          className={`p-1 rounded ${
                            seat.locked ? 'text-[#4F6EF7]' : 'text-[#94A3B8] hover:text-[#172033]'
                          } cursor-pointer`}
                          title={seat.locked ? '固定を解除' : 'この座席を固定'}
                        >
                          {seat.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                    <div className="text-sm font-semibold truncate text-center">
                      {stu ? stu.name : <span className="text-xs font-normal text-[#94A3B8]">空席</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            {chart.blackboardPosition === 'bottom' && (
              <div className="mx-auto max-w-md py-2.5 px-6 rounded-xl bg-[#173528] text-white text-center text-xs font-semibold tracking-wider">
                黒板 ・ 教卓
              </div>
            )}
          </div>

          {/* Unassigned Students Roster */}
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-semibold">未配置の生徒 ({unassignedStudents.length})</h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              座席へドラッグ＆ドロップするか、「ランダム席替え」で自動配置できます。
            </p>
            {unassignedStudents.length === 0 ? (
              <div className="text-xs text-[#16A36A] py-4">すべての生徒が配置されています。</div>
            ) : (
              <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                {unassignedStudents.map((st) => (
                  <div
                    key={st.id}
                    draggable
                    onDragStart={() => setDragPayload({ type: 'roster', studentId: st.id })}
                    className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium flex items-center justify-between cursor-grab active:cursor-grabbing"
                  >
                    <span>{st.name}</span>
                    <span className="font-mono text-[#64748B] tabular-nums">No.{st.attendanceNumber}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
