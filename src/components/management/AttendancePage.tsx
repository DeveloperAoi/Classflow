import React, { useMemo, useState } from 'react';
import { CheckCheck, Download, Printer } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { useClassFlow } from '../../context/ClassFlowContext';
import { AttendanceRecord, AttendanceStatus } from '../../types/classflow';
import { EmptyState } from '../ui/EmptyState';
import { downloadCSV } from '../../utils/csv';

const STATUSES: { value: AttendanceStatus; color: string }[] = [
  { value: '出席', color: '#16A36A' },
  { value: '欠席', color: '#E05252' },
  { value: '遅刻', color: '#E8A23A' },
  { value: '早退', color: '#0EA5E9' },
  { value: '公欠', color: '#64748B' },
];

export const AttendancePage: React.FC = () => {
  const { classes, students, attendanceRecords, setAttendanceRecords, setActivePage, addToast } = useClassFlow();
  const [selectedClassId, setSelectedClassId] = useState(() => classes[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const activeClassId = classes.find((c) => c.id === selectedClassId)?.id || classes[0]?.id || '';
  const activeClass = classes.find((c) => c.id === activeClassId);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === activeClassId)
        .sort((a, b) => a.attendanceNumber - b.attendanceNumber),
    [students, activeClassId]
  );

  const dayMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceRecords
      .filter((r) => r.classId === activeClassId && r.date === selectedDate)
      .forEach((r) => map.set(r.studentId, r));
    return map;
  }, [attendanceRecords, activeClassId, selectedDate]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    const now = new Date().toISOString();
    setAttendanceRecords((prev) => {
      const idx = prev.findIndex(
        (r) => r.classId === activeClassId && r.date === selectedDate && r.studentId === studentId
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], status, updatedAt: now };
        return copy;
      }
      return [
        ...prev,
        {
          id: `att_${Date.now()}_${studentId}`,
          classId: activeClassId,
          date: selectedDate,
          studentId,
          status,
          updatedAt: now,
        },
      ];
    });
  };

  const markAllPresent = () => {
    const now = new Date().toISOString();
    setAttendanceRecords((prev) => {
      const filtered = prev.filter(
        (r) => !(r.classId === activeClassId && r.date === selectedDate)
      );
      const next = classStudents.map((st) => ({
        id: `att_${Date.now()}_${st.id}`,
        classId: activeClassId,
        date: selectedDate,
        studentId: st.id,
        status: '出席' as AttendanceStatus,
        updatedAt: now,
      }));
      return [...filtered, ...next];
    });
    addToast('全員を「出席」として一括登録しました。', 'success');
  };

  // Monthly statistics
  const monthRecords = useMemo(
    () =>
      attendanceRecords.filter(
        (r) => r.classId === activeClassId && r.date.startsWith(selectedMonth)
      ),
    [attendanceRecords, activeClassId, selectedMonth]
  );

  const chartData = STATUSES.map((s) => ({
    name: s.value,
    count: monthRecords.filter((r) => r.status === s.value).length,
    color: s.color,
  }));

  const totalMarked = monthRecords.length;
  const attendedCount = monthRecords.filter((r) => r.status === '出席' || r.status === '遅刻' || r.status === '早退').length;
  const attendanceRate = totalMarked > 0 ? Math.round((attendedCount / totalMarked) * 1000) / 10 : 0;

  const exportCsv = () => {
    if (!activeClass) return;
    const stuMap = new Map(classStudents.map((s) => [s.id, s]));
    downloadCSV(
      `${activeClass.name}-${selectedMonth}-出席集計.csv`,
      ['日付', '出席番号', '氏名', 'ステータス'],
      monthRecords
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((r) => {
          const st = stuMap.get(r.studentId);
          return [r.date, st?.attendanceNumber ?? '', st?.name ?? '', r.status];
        })
    );
    addToast('出席データをCSVで書き出しました。', 'success');
  };

  if (classes.length === 0) {
    return (
      <EmptyState
        title="クラスを登録すると出席管理が利用できます"
        description="「クラス管理」からクラスと生徒名簿を登録してください。"
        actionLabel="クラス管理を開く"
        onAction={() => setActivePage('classes')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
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

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSelectedMonth(e.target.value.slice(0, 7));
            }}
            className="px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={markAllPresent}
            disabled={classStudents.length === 0}
            className="px-3.5 py-2 rounded-xl bg-[#16A36A] hover:bg-[#138c5b] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            一括出席登録
          </button>
          <button
            onClick={exportCsv}
            disabled={monthRecords.length === 0}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV出力
          </button>
          <button
            onClick={() => window.print()}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            印刷
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Entry Table */}
        <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {activeClass?.name} · {selectedDate} の出席登録
            </h2>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              登録済み {dayMap.size} / {classStudents.length}名
            </span>
          </div>

          {classStudents.length === 0 ? (
            <EmptyState
              title="このクラスに生徒が登録されていません"
              description="クラス管理から生徒を追加すると出席を記録できます。"
              actionLabel="生徒を追加"
              onAction={() => setActivePage('classes')}
            />
          ) : (
            <div className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
              {classStudents.map((st) => {
                const rec = dayMap.get(st.id);
                return (
                  <div
                    key={st.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 text-xs font-mono tabular-nums text-[#64748B]">
                        {st.attendanceNumber}
                      </span>
                      <span className="text-sm font-medium">{st.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {STATUSES.map((s) => {
                        const active = rec?.status === s.value;
                        return (
                          <button
                            key={s.value}
                            onClick={() => setStudentStatus(st.id, s.value)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'text-white border-transparent'
                                : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                            style={active ? { backgroundColor: s.color } : undefined}
                          >
                            {s.value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly Stats & Visualization */}
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">月別出席集計</h3>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-mono"
            />
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs text-[#64748B] dark:text-slate-400">月間出席率</div>
            <div className="font-mono text-3xl font-bold text-[#16A36A] tabular-nums mt-1">
              {attendanceRate}%
            </div>
            <div className="text-xs text-[#64748B] mt-1 font-mono tabular-nums">
              延べ記録数: {totalMarked}件
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="件数" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs font-semibold text-[#64748B]">生徒別集計（{selectedMonth}）</div>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {classStudents.map((st) => {
                const stRecs = monthRecords.filter((r) => r.studentId === st.id);
                const absent = stRecs.filter((r) => r.status === '欠席').length;
                const late = stRecs.filter((r) => r.status === '遅刻').length;
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#F7F8FA] dark:bg-slate-800/50"
                  >
                    <span className="truncate font-medium">
                      {st.attendanceNumber}. {st.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#64748B] shrink-0">
                      出{stRecs.filter((r) => r.status === '出席').length} · 欠{absent} · 遅{late}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
