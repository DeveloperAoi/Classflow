import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Edit2, X, Calendar as CalendarIcon } from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { CalendarEvent, CalendarEventCategory } from '../../types/classflow';

type ViewMode = 'month' | 'week' | 'day';

const CATEGORY_COLORS: Record<CalendarEventCategory, string> = {
  授業: '#4F6EF7',
  テスト: '#E05252',
  課題期限: '#E8A23A',
  学校行事: '#16A36A',
};

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const CalendarPage: React.FC = () => {
  const { calendarEvents, setCalendarEvents, assignments, lessonPlans, addToast } = useClassFlow();
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => formatYMD(new Date()));
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [category, setCategory] = useState<CalendarEventCategory>('授業');
  const [description, setDescription] = useState('');

  // Combine user events + assignment due dates + lesson plan dates
  const unifiedEvents = useMemo(() => {
    const list: (CalendarEvent & { readOnly?: boolean })[] = [...calendarEvents];
    assignments.forEach((a) => {
      if (a.dueDate) {
        list.push({
          id: `asg_${a.id}`,
          title: `課題締切: ${a.title}`,
          date: a.dueDate.slice(0, 10),
          category: '課題期限',
          description: a.className,
          color: CATEGORY_COLORS['課題期限'],
          createdAt: a.createdAt,
          readOnly: true,
        });
      }
    });
    lessonPlans.forEach((lp) => {
      if (lp.date) {
        list.push({
          id: `lp_${lp.id}`,
          title: `授業: ${lp.title}`,
          date: lp.date.slice(0, 10),
          category: '授業',
          description: `${lp.subject} ${lp.className}`,
          color: CATEGORY_COLORS['授業'],
          createdAt: lp.createdAt,
          readOnly: true,
        });
      }
    });
    return list;
  }, [calendarEvents, assignments, lessonPlans]);

  const openNewModal = (targetDate?: string) => {
    setEditingId(null);
    setTitle('');
    setDate(targetDate || formatYMD(cursorDate));
    setStartTime('');
    setEndTime('');
    setCategory('授業');
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDate(ev.date);
    setStartTime(ev.startTime || '');
    setEndTime(ev.endTime || '');
    setCategory(ev.category);
    setDescription(ev.description || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) {
      addToast('タイトルと日付を入力してください。', 'warning');
      return;
    }
    const color = CATEGORY_COLORS[category];
    if (editingId) {
      setCalendarEvents((prev) =>
        prev.map((ev) =>
          ev.id === editingId
            ? { ...ev, title: title.trim(), date, startTime, endTime, category, description, color }
            : ev
        )
      );
      addToast('予定を更新しました。', 'success');
    } else {
      const next: CalendarEvent = {
        id: `ev_${Date.now()}`,
        title: title.trim(),
        date,
        startTime,
        endTime,
        category,
        description,
        color,
        createdAt: new Date().toISOString(),
      };
      setCalendarEvents((prev) => [...prev, next]);
      addToast('予定を追加しました。', 'success');
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setCalendarEvents((prev) => prev.filter((ev) => ev.id !== id));
    addToast('予定を削除しました。', 'info');
  };

  const shiftDate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'month') next.setMonth(next.getMonth() + dir);
    else if (viewMode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  // Month grid calculation
  const monthDays = useMemo(() => {
    const y = cursorDate.getFullYear();
    const m = cursorDate.getMonth();
    const first = new Date(y, m, 1);
    const startOffset = first.getDay(); // 0 = Sun
    const start = new Date(y, m, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  // Week grid calculation
  const weekDays = useMemo(() => {
    const d = new Date(cursorDate);
    const offset = d.getDay();
    const sunday = new Date(d);
    sunday.setDate(d.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => {
      const item = new Date(sunday);
      item.setDate(sunday.getDate() + i);
      return item;
    });
  }, [cursorDate]);

  const todayStr = formatYMD(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftDate(-1)}
            className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="前へ"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCursorDate(new Date())}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer"
          >
            今日
          </button>
          <button
            onClick={() => shiftDate(1)}
            className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="次へ"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h2 className="ml-2 text-lg font-bold tabular-nums">
            {cursorDate.getFullYear()}年 {cursorDate.getMonth() + 1}月
            {viewMode === 'day' ? ` ${cursorDate.getDate()}日` : ''}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'month', label: '月' },
                { id: 'week', label: '週' },
                { id: 'day', label: '日' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === m.id
                    ? 'bg-white dark:bg-slate-900 text-[#172033] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => openNewModal()}
            className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            予定を追加
          </button>
        </div>
      </div>

      {/* Category legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B] dark:text-slate-400">
        {(Object.keys(CATEGORY_COLORS) as CalendarEventCategory[]).map((cat) => (
          <div key={cat} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: CATEGORY_COLORS[cat] }} />
            <span>{cat}</span>
          </div>
        ))}
      </div>

      {viewMode === 'month' && (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#E8ECF2] dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-800/60">
            {['日', '月', '火', '水', '木', '金', '土'].map((w, idx) => (
              <div
                key={w}
                className={`py-2.5 text-center text-xs font-semibold ${
                  idx === 0 ? 'text-[#E05252]' : idx === 6 ? 'text-[#4F6EF7]' : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#E8ECF2] dark:divide-slate-800">
            {monthDays.map((d) => {
              const ymd = formatYMD(d);
              const inMonth = d.getMonth() === cursorDate.getMonth();
              const isToday = ymd === todayStr;
              const dayEvents = unifiedEvents.filter((e) => e.date === ymd);
              return (
                <div
                  key={ymd}
                  onClick={() => openNewModal(ymd)}
                  className={`min-h-[100px] p-2 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                    !inMonth ? 'opacity-45 bg-slate-50/40 dark:bg-slate-950/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-mono tabular-nums w-6 h-6 flex items-center justify-center rounded-lg ${
                        isToday ? 'bg-[#4F6EF7] text-white font-bold' : 'text-[#172033] dark:text-slate-200'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!ev.readOnly) openEditModal(ev);
                        }}
                        className="px-1.5 py-0.5 rounded text-[11px] font-medium truncate text-white"
                        style={{ backgroundColor: ev.color }}
                        title={ev.title}
                      >
                        {ev.startTime ? `${ev.startTime} ` : ''}
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-[#64748B]">+{dayEvents.length - 3}件</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((d) => {
            const ymd = formatYMD(d);
            const dayEvents = unifiedEvents.filter((e) => e.date === ymd);
            const isToday = ymd === todayStr;
            return (
              <div
                key={ymd}
                className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#E8ECF2] dark:border-slate-800">
                  <div className={`text-sm font-semibold tabular-nums ${isToday ? 'text-[#4F6EF7]' : ''}`}>
                    {d.getMonth() + 1}/{d.getDate()} ({['日', '月', '火', '水', '木', '金', '土'][d.getDay()]})
                  </div>
                  <button
                    onClick={() => openNewModal(ymd)}
                    className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[#64748B] cursor-pointer"
                    aria-label="予定を追加"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-2 flex-1">
                  {dayEvents.length === 0 ? (
                    <div className="text-xs text-[#94A3B8]">予定なし</div>
                  ) : (
                    dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-800/60 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold" style={{ color: ev.color }}>
                            {ev.category}
                          </span>
                          {!ev.readOnly && (
                            <div className="flex items-center gap-1">
                              <button onClick={() => openEditModal(ev)} className="text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer">
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button onClick={() => handleDelete(ev.id)} className="text-[#94A3B8] hover:text-[#E05252] cursor-pointer">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="text-xs font-semibold">{ev.title}</div>
                        {ev.startTime && (
                          <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                            {ev.startTime}{ev.endTime ? `–${ev.endTime}` : ''}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'day' && (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <CalendarIcon className="w-4 h-4 text-[#4F6EF7]" />
              <span>{formatYMD(cursorDate)} の予定一覧</span>
            </div>
            <button
              onClick={() => openNewModal(formatYMD(cursorDate))}
              className="text-xs font-medium text-[#4F6EF7] hover:underline cursor-pointer"
            >
              この日に予定を追加
            </button>
          </div>
          {(() => {
            const list = unifiedEvents.filter((e) => e.date === formatYMD(cursorDate));
            if (list.length === 0) {
              return <p className="text-sm text-[#64748B] dark:text-slate-400">この日の予定はありません。</p>;
            }
            return (
              <div className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
                {list.map((ev) => (
                  <div key={ev.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold" style={{ color: ev.color }}>
                        {ev.category}
                        {ev.startTime ? ` · ${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}` : ''}
                      </div>
                      <div className="text-sm font-semibold mt-0.5">{ev.title}</div>
                      {ev.description && (
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">{ev.description}</div>
                      )}
                    </div>
                    {!ev.readOnly && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(ev)}
                          className="p-2 rounded-lg border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(ev.id)}
                          className="p-2 rounded-lg border border-[#E8ECF2] dark:border-slate-700 text-[#E05252] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Event Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editingId ? '予定を編集' : '予定を追加'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">タイトル</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例: 2学期中間テスト（数学Ⅰ）"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">日付</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">種別</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                >
                  <option value="授業">授業</option>
                  <option value="テスト">テスト</option>
                  <option value="課題期限">課題期限</option>
                  <option value="学校行事">学校行事</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">開始時刻（任意）</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">終了時刻（任意）</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">メモ</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-sm cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-medium cursor-pointer"
              >
                保存する
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
