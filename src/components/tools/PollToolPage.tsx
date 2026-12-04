import React, { useEffect, useState } from 'react';
import { BarChart3, PieChart as PieIcon, Plus, Trash2, Play, Square, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { generateSecret, generateShortCode, useClassFlow } from '../../context/ClassFlowContext';
import { QRCodeCard } from '../ui/QRCodeCard';

const CHART_COLORS = ['#4F6EF7', '#16A36A', '#E8A23A', '#E05252', '#0EA5E9', '#8B5CF6'];

interface LivePollState {
  code: string;
  question: string;
  allowMultiple: boolean;
  status: 'open' | 'closed';
  options: { id: string; label: string; votes: number }[];
  totalVoters: number;
}

export const PollToolPage: React.FC = () => {
  const { pollDrafts, setPollDrafts, setStudentJoinTarget, addToast } = useClassFlow();

  const [question, setQuestion] = useState('今日の授業の理解度はどうでしたか？');
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [options, setOptions] = useState([
    { id: 'opt_1', label: 'よく理解できた' },
    { id: 'opt_2', label: 'だいたい理解できた' },
    { id: 'opt_3', label: 'もう少し説明がほしい' },
  ]);

  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [activeSecret, setActiveSecret] = useState<string | null>(null);
  const [livePoll, setLivePoll] = useState<LivePollState | null>(null);
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar');
  const [loading, setLoading] = useState(false);

  // Connect WebSocket when activeCode exists
  useEffect(() => {
    if (!activeCode) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws?roomType=poll&code=${activeCode}`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'poll:updated' && msg.payload) {
          setLivePoll(msg.payload);
        }
      } catch {
        // ignore
      }
    };
    return () => ws.close();
  }, [activeCode]);

  const addOption = () => {
    if (options.length >= 10) return;
    setOptions((prev) => [
      ...prev,
      { id: `opt_${Date.now()}`, label: `選択肢 ${prev.length + 1}` },
    ]);
  };

  const publishPoll = async () => {
    const cleanOptions = options.filter((o) => o.label.trim());
    if (!question.trim() || cleanOptions.length < 2) {
      addToast('質問文と2つ以上の選択肢を入力してください。', 'warning');
      return;
    }
    setLoading(true);
    const code = generateShortCode(6);
    const teacherSecret = generateSecret();
    try {
      const res = await fetch('/api/rooms/polls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          teacherSecret,
          question: question.trim(),
          allowMultiple,
          options: cleanOptions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || '公開に失敗しました');

      setActiveCode(code);
      setActiveSecret(teacherSecret);
      setLivePoll(data);
      setPollDrafts((prev) => [
        {
          id: `poll_${Date.now()}`,
          question: question.trim(),
          allowMultiple,
          options: cleanOptions,
          code,
          teacherSecret,
          isLive: true,
          createdAt: new Date().toISOString(),
        },
        ...prev.slice(0, 9),
      ]);
      addToast('投票を公開しました。QRコードから生徒が参加できます。', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : '投票の公開に失敗しました', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updatePollStatus = async (action: 'open' | 'close' | 'reset') => {
    if (!activeCode || !activeSecret) return;
    const res = await fetch(`/api/rooms/polls/${activeCode}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Teacher-Secret': activeSecret,
      },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const data = await res.json();
      setLivePoll(data);
      addToast(
        action === 'close' ? '投票を締め切りました。' : action === 'reset' ? '回答数をリセットしました。' : '投票を再開しました。',
        'info'
      );
    }
  };

  const joinUrl =
    activeCode && typeof window !== 'undefined'
      ? `${window.location.origin}/?join=poll:${activeCode}`
      : '';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Poll Builder or Live Controls */}
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="text-base font-semibold">投票を作成・公開</h3>
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">質問文</label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#64748B]">選択肢</label>
              <button
                type="button"
                onClick={addOption}
                className="text-xs font-semibold text-[#4F6EF7] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                追加
              </button>
            </div>
            {options.map((opt, idx) => (
              <div key={opt.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt.label}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o) => (o.id === opt.id ? { ...o, label: e.target.value } : o))
                    )
                  }
                  placeholder={`選択肢 ${idx + 1}`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((o) => o.id !== opt.id))}
                    className="p-2 text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={allowMultiple}
              onChange={(e) => setAllowMultiple(e.target.checked)}
              className="accent-[#4F6EF7]"
            />
            複数選択を許可する
          </label>

          <button
            onClick={publishPoll}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {activeCode ? '新しい投票として再公開' : '投票を開始（QR発行）'}
          </button>

          {activeCode && livePoll && (
            <div className="pt-4 border-t border-[#E8ECF2] dark:border-slate-800">
              <QRCodeCard
                url={joinUrl}
                code={activeCode}
                onOpenStudentPreview={() => setStudentJoinTarget({ type: 'poll', code: activeCode })}
              />
            </div>
          )}
        </div>

        {/* Right: Live Results Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[#64748B]">
                {livePoll
                  ? livePoll.status === 'open'
                    ? '受付中 · リアルタイム集計'
                    : '投票終了'
                  : 'プレビュー'}
              </div>
              <h3 className="text-lg font-bold mt-0.5">
                {livePoll ? livePoll.question : question}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  onClick={() => setChartType('bar')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    chartType === 'bar' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  棒グラフ
                </button>
                <button
                  onClick={() => setChartType('pie')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    chartType === 'pie' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  <PieIcon className="w-3.5 h-3.5" />
                  円グラフ
                </button>
              </div>

              {livePoll && (
                <>
                  <button
                    onClick={() => updatePollStatus(livePoll.status === 'open' ? 'close' : 'open')}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      livePoll.status === 'open'
                        ? 'bg-[#E05252]/10 text-[#E05252]'
                        : 'bg-[#16A36A]/10 text-[#16A36A]'
                    }`}
                  >
                    <Square className="w-3.5 h-3.5" />
                    {livePoll.status === 'open' ? '投票を終了' : '受付を再開'}
                  </button>
                  <button
                    onClick={() => updatePollStatus('reset')}
                    className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-[#64748B] cursor-pointer"
                    title="票数をリセット"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {!livePoll ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
              左側の「投票を開始（QR発行）」を押すと、生徒端末からの回答がリアルタイムでグラフに反映されます。
            </div>
          ) : (
            <>
              <div className="text-sm font-mono tabular-nums text-[#4F6EF7] font-semibold">
                合計回答者数: {livePoll.totalVoters} 名
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'bar' ? (
                    <BarChart data={livePoll.options} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="votes" name="票数" radius={[8, 8, 0, 0]}>
                        {livePoll.options.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <PieChart>
                      <Pie
                        data={livePoll.options}
                        dataKey="votes"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        outerRadius={105}
                        label={(entry) => `${entry.name}: ${entry.value}`}
                      >
                        {livePoll.options.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  )}
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {livePoll.options.map((o, idx) => {
                  const totalVotes = livePoll.options.reduce((s, item) => s + item.votes, 0);
                  const pct = totalVotes > 0 ? Math.round((o.votes / totalVotes) * 100) : 0;
                  return (
                    <div
                      key={o.id}
                      className="p-3 rounded-xl border border-[#E8ECF2] dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="text-sm font-medium truncate">{o.label}</span>
                      </div>
                      <div className="font-mono text-sm font-bold tabular-nums shrink-0">
                        {o.votes}票 ({pct}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {pollDrafts.length > 0 && (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="text-sm font-semibold">最近の投票セッション</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pollDrafts.map((d) => (
              <button
                key={d.id}
                onClick={async () => {
                  setQuestion(d.question);
                  setAllowMultiple(d.allowMultiple);
                  setOptions(d.options);
                  const res = await fetch(`/api/rooms/polls/${d.code}`);
                  if (res.ok) {
                    setActiveCode(d.code);
                    setActiveSecret(d.teacherSecret);
                    setLivePoll(await res.json());
                  } else {
                    addToast('サーバー再起動前のセッションのため、設定のみフォームに読み込みました。「投票を開始」から再公開できます。', 'info');
                  }
                }}
                className="p-3.5 rounded-xl border border-[#E8ECF2] dark:border-slate-800 hover:border-[#4F6EF7]/50 text-left cursor-pointer"
              >
                <div className="text-sm font-semibold truncate">{d.question}</div>
                <div className="text-xs font-mono text-[#64748B] mt-1">
                  コード: {d.code} · 選択肢 {d.options.length}個
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
