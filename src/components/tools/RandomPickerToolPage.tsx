import React, { useEffect, useRef, useState } from 'react';
import { Shuffle, RotateCcw, Upload, Eye, EyeOff, Plus, Trash2, Users } from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { parseCSV } from '../../utils/csv';
import { playSuccessFanfare, playTickSound } from '../../utils/audio';

interface PickerCandidate {
  id: string;
  name: string;
}

export const RandomPickerToolPage: React.FC = () => {
  const { classes, students, settings, addToast } = useClassFlow();
  const csvRef = useRef<HTMLInputElement>(null);

  const [candidates, setCandidates] = useState<PickerCandidate[]>([]);
  const [newName, setNewName] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [excludePicked, setExcludePicked] = useState(true);
  const [hideNames, setHideNames] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<{ name: string; time: string }[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [displayWinner, setDisplayWinner] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    };
  }, []);

  const available = excludePicked
    ? candidates.filter((c) => !pickedIds.includes(c.id))
    : candidates;

  const loadFromClass = (classId: string) => {
    const classStudents = students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.attendanceNumber - b.attendanceNumber);
    if (classStudents.length === 0) {
      addToast('選択したクラスに生徒が登録されていません。', 'warning');
      return;
    }
    setCandidates(classStudents.map((s) => ({ id: s.id, name: s.name })));
    setPickedIds([]);
    setDisplayWinner(null);
    addToast(`${classStudents.length}名の生徒を読み込みました。`, 'success');
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    const names = rows
      .map((r) => (r.length >= 2 && /^\d+$/.test(r[0]) ? r[1] : r[0]))
      .filter((n) => n && n !== '名前' && n !== '氏名');
    if (names.length === 0) {
      addToast('CSVから有効な名前が見つかりませんでした。', 'warning');
      return;
    }
    setCandidates(
      names.map((n, i) => ({ id: `csv_${Date.now()}_${i}`, name: n }))
    );
    setPickedIds([]);
    setDisplayWinner(null);
    addToast(`CSVから${names.length}名を取り込みました。`, 'success');
    e.target.value = '';
  };

  const addSingleName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCandidates((prev) => [
      ...prev,
      { id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: newName.trim() },
    ]);
    setNewName('');
  };

  const addBulkNames = () => {
    const lines = bulkInput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setCandidates((prev) => [
      ...prev,
      ...lines.map((n, i) => ({ id: `b_${Date.now()}_${i}`, name: n })),
    ]);
    setBulkInput('');
    addToast(`${lines.length}名を追加しました。`, 'success');
  };

  const handleDraw = () => {
    if (candidates.length === 0) {
      addToast('先に生徒の名前を追加してください。', 'warning');
      return;
    }
    if (available.length === 0) {
      setPickedIds([]);
      addToast('全員が抽選されたため、リストをリセットしました。もう一度押すと抽選できます。', 'info');
      return;
    }
    if (isSpinning) return;

    setIsSpinning(true);
    let step = 0;
    const maxSteps = 18;
    spinTimerRef.current = window.setInterval(() => {
      const rand = available[Math.floor(Math.random() * available.length)];
      setDisplayWinner(rand.name);
      if (settings.soundEffectsEnabled) playTickSound();
      step += 1;
      if (step >= maxSteps) {
        if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
        const finalWinner = available[Math.floor(Math.random() * available.length)];
        setDisplayWinner(finalWinner.name);
        setIsSpinning(false);
        if (settings.soundEffectsEnabled) playSuccessFanfare();

        if (excludePicked) {
          const nextPicked = [...pickedIds, finalWinner.id];
          if (nextPicked.length >= candidates.length) {
            setPickedIds([]);
            addToast(`「${finalWinner.name}」が選ばれました！（全員一巡したため次回からリセットされます）`, 'success');
          } else {
            setPickedIds(nextPicked);
          }
        }
        setHistory((prev) => [
          {
            name: finalWinner.name,
            time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          },
          ...prev.slice(0, 29),
        ]);
      }
    }, 65);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Draw Stage */}
      <div className="lg:col-span-2 space-y-6">
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col items-center text-center gap-6">
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
              残り対象: {available.length} / {candidates.length} 名
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludePicked}
                  onChange={(e) => setExcludePicked(e.target.checked)}
                  className="accent-[#4F6EF7]"
                />
                指名済みを除外
              </label>
              <button
                onClick={() => setHideNames((v) => !v)}
                className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {hideNames ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {hideNames ? '一覧を表示' : '一覧を非表示'}
              </button>
            </div>
          </div>

          <div className="w-full py-12 px-6 rounded-2xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400 mb-2">
              {isSpinning ? '抽選中...' : '選ばれた生徒'}
            </div>
            <div className="text-4xl sm:text-5xl font-bold tracking-tight text-[#4F6EF7] min-h-[3.5rem] flex items-center justify-center">
              {displayWinner || '---'}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handleDraw}
              disabled={isSpinning}
              className="px-8 py-3.5 rounded-2xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-base font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-5 h-5" />
              ランダムに指名する
            </button>
            <button
              onClick={() => {
                setPickedIds([]);
                setDisplayWinner(null);
                addToast('抽選済み状態をリセットしました。', 'info');
              }}
              className="px-5 py-3.5 rounded-2xl border border-[#E8ECF2] dark:border-slate-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              リセット
            </button>
          </div>
        </div>

        {/* Candidate Roster */}
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">対象メンバーリスト</h3>
            <div className="flex flex-wrap items-center gap-2">
              {classes.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#4F6EF7]" />
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) loadFromClass(e.target.value);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                  >
                    <option value="" disabled>
                      クラス名簿から読込...
                    </option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                onClick={() => csvRef.current?.click()}
                className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                CSV読込
              </button>
              <input
                ref={csvRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvImport}
              />
            </div>
          </div>

          {candidates.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-4">
              右のフォームから生徒名を追加するか、CSVファイル・登録クラスから読み込んでください。
            </p>
          ) : hideNames ? (
            <div className="py-6 text-center text-xs text-[#64748B] dark:text-slate-400 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/50">
              プライバシー保護のため名前一覧を非表示にしています（全 {candidates.length} 名登録済み）。
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {candidates.map((c) => {
                const isPicked = pickedIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                      isPicked
                        ? 'opacity-45 line-through border-[#E8ECF2] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40'
                        : 'border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800'
                    }`}
                  >
                    <span>{c.name}</span>
                    <button
                      onClick={() => setCandidates((prev) => prev.filter((item) => item.id !== c.id))}
                      className="text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                      aria-label={`${c.name}を削除`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Input & History */}
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="text-sm font-semibold">名前を追加</h3>
          <form onSubmit={addSingleName} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="生徒名を入力"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              追加
            </button>
          </form>

          <div className="pt-2 border-t border-[#E8ECF2] dark:border-slate-800 space-y-2">
            <label className="block text-xs text-[#64748B]">改行区切りで一括追加</label>
            <textarea
              rows={4}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder={"1番 佐藤\n2番 鈴木\n3番 高橋"}
              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
            />
            <button
              type="button"
              onClick={addBulkNames}
              className="w-full py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              一括追加する
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">抽選履歴</h3>
            {history.length > 0 && (
              <button
                onClick={() => setHistory([])}
                className="text-xs text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
              >
                クリア
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">まだ抽選履歴がありません。</p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {history.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#F7F8FA] dark:bg-slate-800/60"
                >
                  <span className="font-medium">{h.name}</span>
                  <span className="font-mono text-[#64748B] tabular-nums">{h.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
