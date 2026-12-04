import React, { useState } from 'react';
import { Plus, Trash2, FileDown, Clock, X } from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { TimetableEntry, WeekdayKey } from '../../types/classflow';
import { exportStructuredPdf } from '../../utils/pdf';

const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: 'mon', label: '月' },
  { key: 'tue', label: '火' },
  { key: 'wed', label: '水' },
  { key: 'thu', label: '木' },
  { key: 'fri', label: '金' },
  { key: 'sat', label: '土' },
];

const ENTRY_COLORS = ['#4F6EF7', '#16A36A', '#E8A23A', '#E05252', '#0EA5E9', '#8B5CF6'];

export const TimetablePage: React.FC = () => {
  const { periodSlots, setPeriodSlots, timetableEntries, setTimetableEntries, addToast } = useClassFlow();

  const [viewMode, setViewMode] = useState<'weekly' | 'today'>('weekly');
  const [cellModal, setCellModal] = useState<{ day: WeekdayKey; period: number } | null>(null);
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [className, setClassName] = useState('');
  const [color, setColor] = useState(ENTRY_COLORS[0]);
  const [dragEntryId, setDragEntryId] = useState<string | null>(null);
  const [editingTimes, setEditingTimes] = useState(false);

  const openCell = (day: WeekdayKey, period: number) => {
    const existing = timetableEntries.find((e) => e.day === day && e.period === period);
    setSubject(existing?.subject || '');
    setTeacher(existing?.teacher || '');
    setRoom(existing?.room || '');
    setClassName(existing?.className || '');
    setColor(existing?.color || ENTRY_COLORS[0]);
    setCellModal({ day, period });
  };

  const saveCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cellModal) return;
    if (!subject.trim()) {
      addToast('教科名を入力してください。', 'warning');
      return;
    }
    const existing = timetableEntries.find(
      (item) => item.day === cellModal.day && item.period === cellModal.period
    );
    if (existing) {
      setTimetableEntries((prev) =>
        prev.map((item) =>
          item.id === existing.id
            ? {
                ...item,
                subject: subject.trim(),
                teacher: teacher.trim(),
                room: room.trim(),
                className: className.trim(),
                color,
              }
            : item
        )
      );
    } else {
      const next: TimetableEntry = {
        id: `tt_${Date.now()}`,
        day: cellModal.day,
        period: cellModal.period,
        subject: subject.trim(),
        teacher: teacher.trim(),
        room: room.trim(),
        className: className.trim(),
        color,
      };
      setTimetableEntries((prev) => [...prev, next]);
    }
    setCellModal(null);
    addToast('時間割を更新しました。', 'success');
  };

  const deleteCell = () => {
    if (!cellModal) return;
    setTimetableEntries((prev) =>
      prev.filter((item) => !(item.day === cellModal.day && item.period === cellModal.period))
    );
    setCellModal(null);
    addToast('コマを削除しました。', 'info');
  };

  const handleDropCell = (targetDay: WeekdayKey, targetPeriod: number) => {
    if (!dragEntryId) return;
    setTimetableEntries((prev) => {
      const src = prev.find((e) => e.id === dragEntryId);
      if (!src) return prev;
      const dst = prev.find((e) => e.day === targetDay && e.period === targetPeriod);
      return prev.map((e) => {
        if (e.id === src.id) return { ...e, day: targetDay, period: targetPeriod };
        if (dst && e.id === dst.id) return { ...e, day: src.day, period: src.period };
        return e;
      });
    });
    setDragEntryId(null);
  };

  const addPeriod = () => {
    const nextNum = periodSlots.length + 1;
    if (nextNum > 10) return;
    setPeriodSlots((prev) => [
      ...prev,
      { period: nextNum, label: `${nextNum}限`, startTime: '15:25', endTime: '16:15' },
    ]);
  };

  const removeLastPeriod = () => {
    if (periodSlots.length <= 1) return;
    const lastPeriod = periodSlots[periodSlots.length - 1].period;
    setPeriodSlots((prev) => prev.slice(0, -1));
    setTimetableEntries((prev) => prev.filter((e) => e.period !== lastPeriod));
  };

  const exportPdf = () => {
    exportStructuredPdf({
      filename: '週間時間割.pdf',
      title: '週間時間割表',
      subtitle: `出力日: ${new Date().toLocaleDateString('ja-JP')}`,
      sections: WEEKDAYS.map((w) => {
        const list = periodSlots.map((slot) => {
          const entry = timetableEntries.find((e) => e.day === w.key && e.period === slot.period);
          return `${slot.label} (${slot.startTime}–${slot.endTime}): ${
            entry ? `${entry.subject} [${entry.className || '-'} / ${entry.room || '-'}]` : '空き'
          }`;
        });
        return { heading: `${w.label}曜日`, lines: list };
      }),
    });
    addToast('時間割をPDFで出力しました。', 'success');
  };

  const jsDay = new Date().getDay();
  const todayKey: WeekdayKey =
    jsDay === 1 ? 'mon' : jsDay === 2 ? 'tue' : jsDay === 3 ? 'wed' : jsDay === 4 ? 'thu' : jsDay === 5 ? 'fri' : 'sat';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            onClick={() => setViewMode('weekly')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'weekly' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
            }`}
          >
            週間表示
          </button>
          <button
            onClick={() => setViewMode('today')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              viewMode === 'today' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
            }`}
          >
            今日の授業表示
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setEditingTimes((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
              editingTimes ? 'border-[#4F6EF7] text-[#4F6EF7]' : 'border-[#E8ECF2] dark:border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            時限・時間を編集
          </button>
          <button
            onClick={addPeriod}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            コマ追加
          </button>
          {periodSlots.length > 1 && (
            <button
              onClick={removeLastPeriod}
              className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              最終コマ削除
            </button>
          )}
          <button
            onClick={exportPdf}
            className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            PDF出力
          </button>
        </div>
      </div>

      {editingTimes && (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold">各時限の開始・終了時間設定</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {periodSlots.map((slot) => (
              <div key={slot.period} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 text-xs">
                <span className="font-semibold w-10">{slot.label}</span>
                <input
                  type="time"
                  value={slot.startTime}
                  onChange={(e) =>
                    setPeriodSlots((prev) =>
                      prev.map((p) => (p.period === slot.period ? { ...p, startTime: e.target.value } : p))
                    )
                  }
                  className="px-2 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <span>–</span>
                <input
                  type="time"
                  value={slot.endTime}
                  onChange={(e) =>
                    setPeriodSlots((prev) =>
                      prev.map((p) => (p.period === slot.period ? { ...p, endTime: e.target.value } : p))
                    )
                  }
                  className="px-2 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'weekly' ? (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr className="bg-[#F7F8FA] dark:bg-slate-800/60 border-b border-[#E8ECF2] dark:border-slate-800 text-xs text-[#64748B]">
                <th className="py-3 px-3 text-left w-28">時限</th>
                {WEEKDAYS.map((w) => (
                  <th key={w.key} className="py-3 px-3 text-center font-semibold">
                    {w.label}曜日
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
              {periodSlots.map((slot) => (
                <tr key={slot.period}>
                  <td className="p-3 align-top bg-[#F7F8FA]/60 dark:bg-slate-800/30 border-r border-[#E8ECF2] dark:border-slate-800">
                    <div className="text-xs font-bold">{slot.label}</div>
                    <div className="text-[11px] font-mono text-[#64748B] tabular-nums mt-0.5">
                      {slot.startTime}–{slot.endTime}
                    </div>
                  </td>
                  {WEEKDAYS.map((w) => {
                    const entry = timetableEntries.find((e) => e.day === w.key && e.period === slot.period);
                    return (
                      <td
                        key={w.key}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropCell(w.key, slot.period)}
                        onClick={() => openCell(w.key, slot.period)}
                        className="p-2 align-top border-r border-[#E8ECF2] dark:border-slate-800 last:border-r-0 h-24 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        {entry ? (
                          <div
                            draggable
                            onDragStart={() => setDragEntryId(entry.id)}
                            className="h-full rounded-xl p-2.5 text-white flex flex-col justify-between cursor-grab active:cursor-grabbing"
                            style={{ backgroundColor: entry.color }}
                          >
                            <div className="text-xs font-bold leading-snug truncate">{entry.subject}</div>
                            <div className="text-[11px] opacity-90 truncate">
                              {entry.className} {entry.room ? `· ${entry.room}` : ''}
                            </div>
                          </div>
                        ) : (
                          <div className="h-full rounded-xl border border-dashed border-transparent hover:border-[#CBD5E1] flex items-center justify-center text-[11px] text-[#94A3B8]">
                            +
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="text-base font-semibold">
            今日の時間割（{WEEKDAYS.find((w) => w.key === todayKey)?.label}曜日）
          </h3>
          <div className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
            {periodSlots.map((slot) => {
              const entry = timetableEntries.find((e) => e.day === todayKey && e.period === slot.period);
              return (
                <div
                  key={slot.period}
                  onClick={() => openCell(todayKey, slot.period)}
                  className="py-3.5 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 px-3 rounded-xl"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-24 shrink-0">
                      <div className="text-xs font-bold text-[#4F6EF7]">{slot.label}</div>
                      <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        {slot.startTime}–{slot.endTime}
                      </div>
                    </div>
                    {entry ? (
                      <div>
                        <div className="text-sm font-semibold">{entry.subject}</div>
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {entry.className || 'クラス未指定'} · {entry.room || '教室未指定'} · {entry.teacher || '担当未入力'}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-[#94A3B8]">空きコマ（クリックして登録）</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cell Modal */}
      {cellModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={saveCell}
            className="w-full max-w-md rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {WEEKDAYS.find((w) => w.key === cellModal.day)?.label}曜 {cellModal.period}限
              </h3>
              <button type="button" onClick={() => setCellModal(null)} className="p-1 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">教科名 *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="例: 現代文 / 数学Ⅰ"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">クラス</label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="例: 2年A組"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">教室</label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="例: 2A教室 / 物理室"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">担当教員</label>
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1.5">ラベルカラー</label>
              <div className="flex items-center gap-2">
                {ENTRY_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      color === c ? 'border-[#172033] dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={deleteCell}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[#E05252] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                コマを削除
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setCellModal(null)} className="px-4 py-2 rounded-xl border text-sm cursor-pointer">
                  キャンセル
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer">
                  保存
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
