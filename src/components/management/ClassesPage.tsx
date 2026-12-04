import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Upload,
  Download,
  Search,
  ArrowUpDown,
  Users,
  ShieldCheck,
  X,
} from 'lucide-react';
import { generateShortCode, useClassFlow } from '../../context/ClassFlowContext';
import { ClassRoom, Student } from '../../types/classflow';
import { downloadCSV, parseCSV } from '../../utils/csv';
import { EmptyState } from '../ui/EmptyState';
import { ConfirmModal } from '../ui/ConfirmModal';

export const ClassesPage: React.FC = () => {
  const { classes, setClasses, students, setStudents, addToast } = useClassFlow();
  const csvRef = useRef<HTMLInputElement>(null);

  const [selectedClassId, setSelectedClassId] = useState<string | null>(() => classes[0]?.id || null);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);

  // Class form
  const [cName, setCName] = useState('');
  const [cGrade, setCGrade] = useState('高校1年');
  const [cDept, setCDept] = useState('普通科');
  const [cHomeroom, setCHomeroom] = useState('A組');
  const [cSubject, setCSubject] = useState('');
  const [cMemo, setCMemo] = useState('');

  // Student form & filters
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [sNum, setSNum] = useState('1');
  const [sName, setSName] = useState('');
  const [sNote, setSNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'number' | 'name'>('number');
  const [deleteClassTarget, setDeleteClassTarget] = useState<ClassRoom | null>(null);

  const activeClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;

  const classStudents = useMemo(() => {
    if (!activeClass) return [];
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => s.classId === activeClass.id)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || String(s.attendanceNumber).includes(q))
      .sort((a, b) =>
        sortBy === 'number'
          ? a.attendanceNumber - b.attendanceNumber
          : a.name.localeCompare(b.name, 'ja')
      );
  }, [students, activeClass, searchQuery, sortBy]);

  const openClassModal = (cls?: ClassRoom) => {
    if (cls) {
      setEditingClass(cls);
      setCName(cls.name);
      setCGrade(cls.grade);
      setCDept(cls.department);
      setCHomeroom(cls.homeroom);
      setCSubject(cls.subject);
      setCMemo(cls.memo);
    } else {
      setEditingClass(null);
      setCName('');
      setCGrade('高校1年');
      setCDept('普通科');
      setCHomeroom('A組');
      setCSubject('');
      setCMemo('');
    }
    setClassModalOpen(true);
  };

  const saveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) {
      addToast('クラス名を入力してください。', 'warning');
      return;
    }
    const now = new Date().toISOString();
    if (editingClass) {
      setClasses((prev) =>
        prev.map((c) =>
          c.id === editingClass.id
            ? {
                ...c,
                name: cName.trim(),
                grade: cGrade.trim(),
                department: cDept.trim(),
                homeroom: cHomeroom.trim(),
                subject: cSubject.trim(),
                memo: cMemo.trim(),
                updatedAt: now,
              }
            : c
        )
      );
      addToast('クラス情報を更新しました。', 'success');
    } else {
      const next: ClassRoom = {
        id: `cls_${Date.now()}`,
        name: cName.trim(),
        grade: cGrade.trim(),
        department: cDept.trim(),
        homeroom: cHomeroom.trim(),
        subject: cSubject.trim(),
        memo: cMemo.trim(),
        joinCode: generateShortCode(6),
        createdAt: now,
        updatedAt: now,
      };
      setClasses((prev) => [...prev, next]);
      setSelectedClassId(next.id);
      addToast(`クラス「${next.name}」を作成しました。`, 'success');
    }
    setClassModalOpen(false);
  };

  const confirmDeleteClass = () => {
    if (!deleteClassTarget) return;
    const targetId = deleteClassTarget.id;
    setClasses((prev) => prev.filter((c) => c.id !== targetId));
    setStudents((prev) => prev.filter((s) => s.classId !== targetId));
    if (selectedClassId === targetId) setSelectedClassId(null);
    setDeleteClassTarget(null);
    addToast('クラスと所属生徒を削除しました。', 'info');
  };

  const openStudentModal = (st?: Student) => {
    if (!activeClass) return;
    if (st) {
      setEditingStudent(st);
      setSNum(String(st.attendanceNumber));
      setSName(st.name);
      setSNote(st.note || '');
    } else {
      const maxNum = students
        .filter((s) => s.classId === activeClass.id)
        .reduce((m, s) => Math.max(m, s.attendanceNumber), 0);
      setEditingStudent(null);
      setSNum(String(maxNum + 1));
      setSName('');
      setSNote('');
    }
    setStudentModalOpen(true);
  };

  const saveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !sName.trim()) {
      addToast('生徒名を入力してください。', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const num = Math.max(1, parseInt(sNum, 10) || 1);
    if (editingStudent) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === editingStudent.id
            ? { ...s, attendanceNumber: num, name: sName.trim(), note: sNote.trim(), updatedAt: now }
            : s
        )
      );
      addToast('生徒情報を更新しました。', 'success');
    } else {
      const next: Student = {
        id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        classId: activeClass.id,
        attendanceNumber: num,
        name: sName.trim(),
        note: sNote.trim(),
        createdAt: now,
        updatedAt: now,
      };
      setStudents((prev) => [...prev, next]);
      addToast('生徒を追加しました。', 'success');
    }
    setStudentModalOpen(false);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeClass) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    const now = new Date().toISOString();

    let nextNum =
      students
        .filter((s) => s.classId === activeClass.id)
        .reduce((m, s) => Math.max(m, s.attendanceNumber), 0) + 1;

    const imported: Student[] = [];
    for (const row of rows) {
      const first = (row[0] || '').trim();
      const second = (row[1] || '').trim();
      if (!first || first === '出席番号' || first === '氏名' || first === '名前') continue;

      if (second && /^\d+$/.test(first)) {
        imported.push({
          id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          classId: activeClass.id,
          attendanceNumber: parseInt(first, 10),
          name: second,
          note: (row[2] || '').trim(),
          createdAt: now,
          updatedAt: now,
        });
      } else {
        imported.push({
          id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          classId: activeClass.id,
          attendanceNumber: nextNum++,
          name: first,
          note: second,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    if (imported.length === 0) {
      addToast('インポート可能な生徒データが見つかりませんでした。', 'warning');
    } else {
      setStudents((prev) => [...prev, ...imported]);
      addToast(`${imported.length}名の生徒をCSVからインポートしました。`, 'success');
    }
    e.target.value = '';
  };

  const handleExportCsv = () => {
    if (!activeClass) return;
    downloadCSV(
      `${activeClass.name}-名簿.csv`,
      ['出席番号', '氏名', 'メモ'],
      classStudents.map((s) => [s.attendanceNumber, s.name, s.note || ''])
    );
    addToast('クラス名簿をCSV出力しました。', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#16A36A]/30 bg-[#16A36A]/5 p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#16A36A] shrink-0 mt-0.5" />
        <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
          生徒の名簿データはご利用中のブラウザ内にのみ安全に保存されます。公開URLの投票やテスト画面から他の利用者へ名簿が送信・公開されることはありません。
        </p>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          title="まだクラスが登録されていません"
          description="担当するクラス（例: 2年A組・数学Ⅰ）を登録すると、生徒名簿のCSV管理、座席表作成、出席記録が利用できるようになります。"
          actionLabel="最初のクラスを作成"
          onAction={() => openClassModal()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Class List */}
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">クラス一覧 ({classes.length})</h2>
              <button
                onClick={() => openClassModal()}
                className="px-3 py-1.5 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                新規クラス
              </button>
            </div>

            <div className="space-y-2.5">
              {classes.map((cls) => {
                const count = students.filter((s) => s.classId === cls.id).length;
                const isSelected = activeClass?.id === cls.id;
                return (
                  <div
                    key={cls.id}
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#4F6EF7] bg-[#4F6EF7]/5'
                        : 'border-[#E8ECF2] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{cls.name}</div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                          {cls.grade} {cls.department} {cls.homeroom}
                          {cls.subject ? ` · ${cls.subject}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openClassModal(cls)}
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer"
                          aria-label="クラス編集"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteClassTarget(cls)}
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                          aria-label="クラス削除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
                      <span>生徒 {count}名</span>
                      <span>コード: {cls.joinCode}</span>
                    </div>
                    {cls.memo && (
                      <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400 line-clamp-2">
                        {cls.memo}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Student List for Active Class */}
          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            {activeClass && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#4F6EF7]" />
                      {activeClass.name} の生徒管理
                    </h2>
                    <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                      登録生徒数: <span className="font-mono tabular-nums">{classStudents.length}</span>名
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => csvRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      CSVインポート
                    </button>
                    <input
                      ref={csvRef}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={handleImportCsv}
                    />
                    <button
                      onClick={handleExportCsv}
                      disabled={classStudents.length === 0}
                      className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      CSVエクスポート
                    </button>
                    <button
                      onClick={() => openStudentModal()}
                      className="px-3.5 py-1.5 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      生徒を追加
                    </button>
                  </div>
                </div>

                {/* Search & Sort */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="名前・出席番号で検索..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <button
                    onClick={() => setSortBy((s) => (s === 'number' ? 'name' : 'number'))}
                    className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    並び替え: {sortBy === 'number' ? '出席番号順' : '五十音順'}
                  </button>
                </div>

                {classStudents.length === 0 ? (
                  <EmptyState
                    title="生徒がまだ登録されていません"
                    description="「生徒を追加」から1名ずつ登録するか、「CSVインポート」で（出席番号, 氏名）のCSVを一括読み込みできます。"
                    actionLabel="生徒を追加する"
                    onAction={() => openStudentModal()}
                  />
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[#E8ECF2] dark:border-slate-800">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F7F8FA] dark:bg-slate-800/70 text-xs text-[#64748B] dark:text-slate-400">
                        <tr>
                          <th className="py-2.5 px-4 text-left w-24">出席番号</th>
                          <th className="py-2.5 px-4 text-left">氏名</th>
                          <th className="py-2.5 px-4 text-left">メモ</th>
                          <th className="py-2.5 px-4 text-right w-24">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
                        {classStudents.map((st) => (
                          <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 px-4 font-mono tabular-nums font-medium">{st.attendanceNumber}</td>
                            <td className="py-2.5 px-4 font-medium">{st.name}</td>
                            <td className="py-2.5 px-4 text-xs text-[#64748B] dark:text-slate-400">{st.note || '—'}</td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => openStudentModal(st)}
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer"
                                  aria-label="編集"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setStudents((prev) => prev.filter((item) => item.id !== st.id));
                                    addToast('生徒を削除しました。', 'info');
                                  }}
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                                  aria-label="削除"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Class Modal */}
      {classModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={saveClass}
            className="w-full max-w-md rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editingClass ? 'クラスを編集' : '新しいクラスを作成'}</h3>
              <button type="button" onClick={() => setClassModalOpen(false)} className="p-1 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">クラス名 *</label>
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="例: 2年A組 数学Ⅱ"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">学年</label>
                <input
                  type="text"
                  value={cGrade}
                  onChange={(e) => setCGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">学科</label>
                <input
                  type="text"
                  value={cDept}
                  onChange={(e) => setCDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">組</label>
                <input
                  type="text"
                  value={cHomeroom}
                  onChange={(e) => setCHomeroom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">担当教科</label>
              <input
                type="text"
                value={cSubject}
                onChange={(e) => setCSubject(e.target.value)}
                placeholder="例: 数学Ⅱ"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">メモ</label>
              <textarea
                rows={2}
                value={cMemo}
                onChange={(e) => setCMemo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setClassModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm cursor-pointer">
                キャンセル
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer">
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={saveStudent}
            className="w-full max-w-sm rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editingStudent ? '生徒情報を編集' : '生徒を追加'}</h3>
              <button type="button" onClick={() => setStudentModalOpen(false)} className="p-1 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">出席番号</label>
              <input
                type="number"
                min={1}
                required
                value={sNum}
                onChange={(e) => setSNum(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">氏名 *</label>
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="例: 生徒 A"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">配慮事項・メモ（任意）</label>
              <input
                type="text"
                value={sNote}
                onChange={(e) => setSNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStudentModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm cursor-pointer">
                キャンセル
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer">
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteClassTarget)}
        title={`「${deleteClassTarget?.name}」を削除しますか？`}
        description="このクラスに所属する生徒名簿データも一緒に削除されます。"
        confirmLabel="削除する"
        danger
        onCancel={() => setDeleteClassTarget(null)}
        onConfirm={confirmDeleteClass}
      />
    </div>
  );
};
