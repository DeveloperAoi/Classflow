import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  Share2,
  BarChart2,
  Download,
  Edit3,
  CheckCircle2,
  HelpCircle,
  Image as ImageIcon,
  RefreshCw,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { generateSecret, generateShortCode, useClassFlow } from '../../context/ClassFlowContext';
import { QuestionType, Quiz, QuizQuestion } from '../../types/classflow';
import { EmptyState } from '../ui/EmptyState';
import { QRCodeCard } from '../ui/QRCodeCard';
import { downloadCSV } from '../../utils/csv';

const QUESTION_TYPES: QuestionType[] = ['4択', '2択', '○×', '記述', '穴埋め', '複数選択'];

interface AnalyticsResponse {
  id: string;
  nickname: string;
  submittedAt: string;
  totalScore: number;
  maxScore: number;
  hasPendingEssay: boolean;
  details: {
    questionId: string;
    answer: string | string[];
    isCorrect: boolean | null;
    earnedPoints: number;
    maxPoints: number;
    teacherReviewed: boolean;
  }[];
}

export const QuizBuilderPage: React.FC = () => {
  const { quizzes, setQuizzes, setStudentJoinTarget, addToast } = useClassFlow();
  const [selectedId, setSelectedId] = useState<string | null>(() => quizzes[0]?.id || null);
  const [tab, setTab] = useState<'editor' | 'preview' | 'analytics'>('editor');
  const [analyticsResponses, setAnalyticsResponses] = useState<AnalyticsResponse[]>([]);
  const [analyticsStatus, setAnalyticsStatus] = useState<'open' | 'closed'>('open');
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Preview state
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string | string[]>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  const activeQuiz = quizzes.find((q) => q.id === selectedId) || quizzes[0] || null;

  const createNewQuiz = () => {
    const now = new Date().toISOString();
    const newQuiz: Quiz = {
      id: `quiz_${Date.now()}`,
      title: '新しいテスト・クイズ',
      description: '',
      timeLimitMinutes: 0,
      questions: [
        {
          id: `q_${Date.now()}`,
          type: '4択',
          prompt: '問題文を入力してください',
          options: ['選択肢 1', '選択肢 2', '選択肢 3', '選択肢 4'],
          correctAnswers: ['選択肢 1'],
          explanation: '',
          points: 10,
        },
      ],
      shareCode: generateShortCode(6),
      teacherSecret: generateSecret(),
      isPublished: false,
      createdAt: now,
      updatedAt: now,
    };
    setQuizzes((prev) => [newQuiz, ...prev]);
    setSelectedId(newQuiz.id);
    setTab('editor');
  };

  const updateQuiz = (updater: (q: Quiz) => Quiz) => {
    if (!activeQuiz) return;
    setQuizzes((prev) =>
      prev.map((item) =>
        item.id === activeQuiz.id
          ? { ...updater(item), updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const addQuestion = (type: QuestionType = '4択') => {
    const options =
      type === '4択'
        ? ['選択肢 1', '選択肢 2', '選択肢 3', '選択肢 4']
        : type === '2択'
        ? ['選択肢 A', '選択肢 B']
        : type === '○×'
        ? ['○', '×']
        : type === '複数選択'
        ? ['選択肢 1', '選択肢 2', '選択肢 3']
        : [];
    const correctAnswers =
      type === '○×' ? ['○'] : options.length > 0 ? [options[0]] : type === '穴埋め' ? [''] : [];

    const q: QuizQuestion = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type,
      prompt: '',
      options,
      correctAnswers,
      explanation: '',
      points: 10,
    };
    updateQuiz((quiz) => ({ ...quiz, questions: [...quiz.questions, q] }));
  };

  const changeQuestionType = (qId: string, nextType: QuestionType) => {
    updateQuiz((quiz) => ({
      ...quiz,
      questions: quiz.questions.map((q) => {
        if (q.id !== qId) return q;
        const options =
          nextType === '4択'
            ? ['選択肢 1', '選択肢 2', '選択肢 3', '選択肢 4']
            : nextType === '2択'
            ? ['選択肢 A', '選択肢 B']
            : nextType === '○×'
            ? ['○', '×']
            : nextType === '複数選択'
            ? ['選択肢 1', '選択肢 2', '選択肢 3']
            : [];
        const correctAnswers =
          nextType === '○×' ? ['○'] : options.length > 0 ? [options[0]] : nextType === '穴埋め' ? [''] : [];
        return { ...q, type: nextType, options, correctAnswers };
      }),
    }));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    updateQuiz((quiz) => {
      const target = idx + dir;
      if (target < 0 || target >= quiz.questions.length) return quiz;
      const copy = [...quiz.questions];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...quiz, questions: copy };
    });
  };

  const handleQuestionImage = (qId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      addToast('問題画像は1MB以下にしてください。', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateQuiz((quiz) => ({
        ...quiz,
        questions: quiz.questions.map((q) =>
          q.id === qId ? { ...q, imageDataUrl: reader.result as string } : q
        ),
      }));
    };
    reader.readAsDataURL(file);
  };

  const publishQuiz = async () => {
    if (!activeQuiz) return;
    if (!activeQuiz.title.trim() || activeQuiz.questions.length === 0) {
      addToast('タイトルと1問以上の問題を設定してください。', 'warning');
      return;
    }
    const invalid = activeQuiz.questions.some((q) => !q.prompt.trim());
    if (invalid) {
      addToast('すべての問題に問題文を入力してください。', 'warning');
      return;
    }

    const res = await fetch('/api/rooms/quizzes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: activeQuiz.shareCode,
        teacherSecret: activeQuiz.teacherSecret,
        title: activeQuiz.title,
        description: activeQuiz.description,
        timeLimitMinutes: activeQuiz.timeLimitMinutes,
        questions: activeQuiz.questions,
      }),
    });
    if (res.ok) {
      updateQuiz((q) => ({ ...q, isPublished: true }));
      addToast('テストを公開しました。QRコード・参加URLから生徒が受験できます。', 'success');
    } else {
      addToast('テストの公開に失敗しました。', 'error');
    }
  };

  const fetchAnalytics = async (quiz: Quiz) => {
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/rooms/quizzes/${quiz.shareCode}/analytics`, {
        headers: { 'X-Teacher-Secret': quiz.teacherSecret },
      });
      if (res.ok) {
        const data = await res.json();
        setAnalyticsResponses(data.responses || []);
        setAnalyticsStatus(data.status || 'open');
      } else {
        setAnalyticsResponses([]);
      }
    } catch {
      setAnalyticsResponses([]);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (!activeQuiz || tab !== 'analytics') return;
    fetchAnalytics(activeQuiz);
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws?roomType=quiz&code=${activeQuiz.shareCode}`);
    ws.onmessage = () => fetchAnalytics(activeQuiz);
    return () => ws.close();
  }, [activeQuiz?.id, tab]);

  const gradeEssay = async (responseId: string, questionId: string, earnedPoints: number, isCorrect: boolean) => {
    if (!activeQuiz) return;
    const res = await fetch(`/api/rooms/quizzes/${activeQuiz.shareCode}/responses/${responseId}/grade`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Teacher-Secret': activeQuiz.teacherSecret,
      },
      body: JSON.stringify({ questionId, earnedPoints, isCorrect }),
    });
    if (res.ok) {
      fetchAnalytics(activeQuiz);
      addToast('記述問題の採点を反映しました。', 'success');
    }
  };

  const toggleQuizStatus = async () => {
    if (!activeQuiz) return;
    const nextStatus = analyticsStatus === 'open' ? 'closed' : 'open';
    const res = await fetch(`/api/rooms/quizzes/${activeQuiz.shareCode}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Teacher-Secret': activeQuiz.teacherSecret,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setAnalyticsStatus(nextStatus);
      addToast(nextStatus === 'closed' ? '回答受付を終了しました。' : '回答受付を再開しました。', 'info');
    }
  };

  const exportAnalyticsCsv = () => {
    if (!activeQuiz) return;
    downloadCSV(
      `${activeQuiz.title}-回答結果.csv`,
      ['ニックネーム', '送信日時', '合計点', '満点', ...activeQuiz.questions.map((q, i) => `Q${i + 1}: ${q.prompt.slice(0, 20)}`)],
      analyticsResponses.map((r) => [
        r.nickname,
        new Date(r.submittedAt).toLocaleString('ja-JP'),
        r.totalScore,
        r.maxScore,
        ...activeQuiz.questions.map((q) => {
          const d = r.details.find((item) => item.questionId === q.id);
          const ans = Array.isArray(d?.answer) ? d.answer.join(' / ') : d?.answer || '';
          return `${ans} (${d?.earnedPoints ?? 0}点)`;
        }),
      ])
    );
    addToast('回答集計をCSV出力しました。', 'success');
  };

  const joinUrl =
    activeQuiz && typeof window !== 'undefined'
      ? `${window.location.origin}/?join=quiz:${activeQuiz.shareCode}`
      : '';

  // Analytics computed metrics
  const avgScore =
    analyticsResponses.length > 0
      ? Math.round((analyticsResponses.reduce((s, r) => s + r.totalScore, 0) / analyticsResponses.length) * 10) / 10
      : 0;
  const maxPossible = activeQuiz?.questions.reduce((s, q) => s + q.points, 0) || 0;
  const overallAccuracy =
    analyticsResponses.length > 0 && maxPossible > 0
      ? Math.round((avgScore / maxPossible) * 1000) / 10
      : 0;

  const perQuestionStats = (activeQuiz?.questions || []).map((q, idx) => {
    const answered = analyticsResponses.map((r) => r.details.find((d) => d.questionId === q.id)).filter(Boolean);
    const correctCount = answered.filter((d) => d!.isCorrect === true).length;
    const rate = answered.length > 0 ? Math.round((correctCount / answered.length) * 100) : 0;
    return { label: `Q${idx + 1}`, rate };
  });

  const scoreDistribution = [
    { range: '0-20%', count: 0 },
    { range: '21-40%', count: 0 },
    { range: '41-60%', count: 0 },
    { range: '61-80%', count: 0 },
    { range: '81-100%', count: 0 },
  ];
  analyticsResponses.forEach((r) => {
    const pct = r.maxScore > 0 ? (r.totalScore / r.maxScore) * 100 : 0;
    if (pct <= 20) scoreDistribution[0].count += 1;
    else if (pct <= 40) scoreDistribution[1].count += 1;
    else if (pct <= 60) scoreDistribution[2].count += 1;
    else if (pct <= 80) scoreDistribution[3].count += 1;
    else scoreDistribution[4].count += 1;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">テスト・クイズ作成・集計</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            6種類の問題形式に対応。QRコードで生徒に配信し、自動採点・記述採点補助・正答率分析を行えます。
          </p>
        </div>
        <button
          onClick={createNewQuiz}
          className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          新しいテストを作成
        </button>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          title="まだテスト・クイズが作成されていません"
          description="4択・2択・○×・穴埋め・複数選択・記述問題に対応したテストを作成して、QRコードで生徒へ配信できます。"
          actionLabel="最初のテストを作成"
          onAction={createNewQuiz}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Quiz List Sidebar */}
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit">
            <h3 className="text-sm font-semibold">作成済み ({quizzes.length})</h3>
            <div className="space-y-2">
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  onClick={() => {
                    setSelectedId(q.id);
                    setPreviewAnswers({});
                    setPreviewSubmitted(false);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                    activeQuiz?.id === q.id
                      ? 'border-[#4F6EF7] bg-[#4F6EF7]/5'
                      : 'border-[#E8ECF2] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-xs truncate">{q.title}</div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuizzes((prev) => prev.filter((item) => item.id !== q.id));
                        if (selectedId === q.id) setSelectedId(null);
                      }}
                      className="text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="mt-1 text-[11px] font-mono text-[#64748B] tabular-nums">
                    {q.questions.length}問 · {q.isPublished ? `公開中 (${q.shareCode})` : '下書き'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Quiz Workspace */}
          {activeQuiz && (
            <div className="lg:col-span-3 space-y-6">
              {/* Sub-Navigation & Publish */}
              <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      { id: 'editor', label: '問題エディタ', icon: Edit3 },
                      { id: 'preview', label: 'プレビュー', icon: Eye },
                      { id: 'analytics', label: '集計・分析', icon: BarChart2 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setTab(item.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                          tab === item.id ? 'bg-white dark:bg-slate-900 shadow-xs text-[#4F6EF7]' : 'text-[#64748B]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={publishQuiz}
                  className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {activeQuiz.isPublished ? '更新して配信を同期' : '公開してQRコードを発行'}
                </button>
              </div>

              {tab === 'editor' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  <div className="xl:col-span-2 space-y-4">
                    {/* Quiz Meta */}
                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#64748B] mb-1">テストタイトル</label>
                          <input
                            type="text"
                            value={activeQuiz.title}
                            onChange={(e) => updateQuiz((q) => ({ ...q, title: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#64748B] mb-1">制限時間（分 / 0=無制限）</label>
                          <input
                            type="number"
                            min={0}
                            max={180}
                            value={activeQuiz.timeLimitMinutes}
                            onChange={(e) =>
                              updateQuiz((q) => ({ ...q, timeLimitMinutes: Number(e.target.value) }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#64748B] mb-1">説明（任意）</label>
                        <input
                          type="text"
                          value={activeQuiz.description}
                          onChange={(e) => updateQuiz((q) => ({ ...q, description: e.target.value }))}
                          placeholder="受験前の注意事項など"
                          className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                        />
                      </div>
                    </div>

                    {/* Questions */}
                    {activeQuiz.questions.map((question, idx) => (
                      <div
                        key={question.id}
                        className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#4F6EF7] tabular-nums">
                              Q{idx + 1}
                            </span>
                            <select
                              value={question.type}
                              onChange={(e) =>
                                changeQuestionType(question.id, e.target.value as QuestionType)
                              }
                              className="px-2.5 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
                            >
                              {QUESTION_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}問題
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-[#64748B]">配点:</span>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={question.points}
                                onChange={(e) =>
                                  updateQuiz((quiz) => ({
                                    ...quiz,
                                    questions: quiz.questions.map((item) =>
                                      item.id === question.id
                                        ? { ...item, points: Math.max(1, Number(e.target.value)) }
                                        : item
                                    ),
                                  }))
                                }
                                className="w-14 px-2 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => moveQuestion(idx, -1)}
                              disabled={idx === 0}
                              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#172033] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveQuestion(idx, 1)}
                              disabled={idx === activeQuiz.questions.length - 1}
                              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#172033] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <label className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer" title="画像を追加">
                              <ImageIcon className="w-3.5 h-3.5" />
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => handleQuestionImage(question.id, e)}
                              />
                            </label>
                            <button
                              onClick={() =>
                                updateQuiz((quiz) => ({
                                  ...quiz,
                                  questions: quiz.questions.filter((item) => item.id !== question.id),
                                }))
                              }
                              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          value={question.prompt}
                          onChange={(e) =>
                            updateQuiz((quiz) => ({
                              ...quiz,
                              questions: quiz.questions.map((item) =>
                                item.id === question.id ? { ...item, prompt: e.target.value } : item
                              ),
                            }))
                          }
                          placeholder="問題文を入力..."
                          className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                        />

                        {question.imageDataUrl && (
                          <div className="relative inline-block">
                            <img
                              src={question.imageDataUrl}
                              alt="問題添付画像"
                              className="max-h-40 rounded-xl border border-[#E8ECF2]"
                            />
                            <button
                              onClick={() =>
                                updateQuiz((quiz) => ({
                                  ...quiz,
                                  questions: quiz.questions.map((item) =>
                                    item.id === question.id ? { ...item, imageDataUrl: undefined } : item
                                  ),
                                }))
                              }
                              className="absolute top-1 right-1 px-2 py-0.5 rounded bg-black/70 text-white text-[10px]"
                            >
                              削除
                            </button>
                          </div>
                        )}

                        {/* Options / Answer configuration */}
                        {(question.type === '4択' ||
                          question.type === '2択' ||
                          question.type === '○×' ||
                          question.type === '複数選択') && (
                          <div className="space-y-2">
                            <div className="text-xs text-[#64748B]">
                              選択肢と正解（チェックを入れたものが正解になります）
                            </div>
                            {question.options.map((opt, oIdx) => {
                              const isCorrect = question.correctAnswers.includes(opt);
                              return (
                                <div key={oIdx} className="flex items-center gap-2">
                                  <input
                                    type={question.type === '複数選択' ? 'checkbox' : 'radio'}
                                    name={`correct_${question.id}`}
                                    checked={isCorrect}
                                    onChange={() => {
                                      updateQuiz((quiz) => ({
                                        ...quiz,
                                        questions: quiz.questions.map((item) => {
                                          if (item.id !== question.id) return item;
                                          if (item.type === '複数選択') {
                                            const exists = item.correctAnswers.includes(opt);
                                            return {
                                              ...item,
                                              correctAnswers: exists
                                                ? item.correctAnswers.filter((a) => a !== opt)
                                                : [...item.correctAnswers, opt],
                                            };
                                          }
                                          return { ...item, correctAnswers: [opt] };
                                        }),
                                      }));
                                    }}
                                    className="accent-[#16A36A]"
                                  />
                                  <input
                                    type="text"
                                    value={opt}
                                    readOnly={question.type === '○×'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      updateQuiz((quiz) => ({
                                        ...quiz,
                                        questions: quiz.questions.map((item) => {
                                          if (item.id !== question.id) return item;
                                          const oldOpt = item.options[oIdx];
                                          const nextOpts = item.options.map((o, i) => (i === oIdx ? val : o));
                                          const nextCorrect = item.correctAnswers.map((c) =>
                                            c === oldOpt ? val : c
                                          );
                                          return { ...item, options: nextOpts, correctAnswers: nextCorrect };
                                        }),
                                      }));
                                    }}
                                    className="flex-1 px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {question.type === '穴埋め' && (
                          <div>
                            <label className="block text-xs text-[#64748B] mb-1">
                              正解キーワード（複数許容する場合はカンマ区切り）
                            </label>
                            <input
                              type="text"
                              value={question.correctAnswers.join(',')}
                              onChange={(e) =>
                                updateQuiz((quiz) => ({
                                  ...quiz,
                                  questions: quiz.questions.map((item) =>
                                    item.id === question.id
                                      ? {
                                          ...item,
                                          correctAnswers: e.target.value.split(',').map((s) => s.trim()),
                                        }
                                      : item
                                  ),
                                }))
                              }
                              placeholder="例: 光合成, Photosynthesis"
                              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                            />
                          </div>
                        )}

                        {question.type === '記述' && (
                          <div className="p-3 rounded-xl bg-[#4F6EF7]/5 border border-[#4F6EF7]/20 text-xs text-[#64748B] dark:text-slate-300 flex items-start gap-2">
                            <HelpCircle className="w-4 h-4 text-[#4F6EF7] shrink-0 mt-0.5" />
                            <span>
                              記述問題は自動で正誤断定せず、生徒の送信後に「集計・分析」タブで先生が回答を確認して採点・加点できる方式です。
                            </span>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs text-[#64748B] mb-1">解説（結果画面で生徒に表示）</label>
                          <input
                            type="text"
                            value={question.explanation}
                            onChange={(e) =>
                              updateQuiz((quiz) => ({
                                ...quiz,
                                questions: quiz.questions.map((item) =>
                                  item.id === question.id ? { ...item, explanation: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder="解説メモ（任意）"
                            className="w-full px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                          />
                        </div>
                      </div>
                    ))}

                    <div className="flex flex-wrap gap-2">
                      {QUESTION_TYPES.map((type) => (
                        <button
                          key={type}
                          onClick={() => addQuestion(type)}
                          className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#4F6EF7] text-xs font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#4F6EF7]" />
                          {type}を追加
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* QR Code Card */}
                  <div>
                    {activeQuiz.isPublished ? (
                      <QRCodeCard
                        url={joinUrl}
                        code={activeQuiz.shareCode}
                        label="生徒用テスト参加URL・QRコード"
                        onOpenStudentPreview={() =>
                          setStudentJoinTarget({ type: 'quiz', code: activeQuiz.shareCode })
                        }
                      />
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[#E8ECF2] dark:border-slate-800 p-6 text-center space-y-3">
                        <div className="text-sm font-semibold">まだ配信されていません</div>
                        <p className="text-xs text-[#64748B]">
                          問題を作成したら右上の「公開してQRコードを発行」を押してください。
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'preview' && (
                <div className="max-w-2xl rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                  <div>
                    <h3 className="text-lg font-bold">{activeQuiz.title}</h3>
                    {activeQuiz.description && (
                      <p className="text-xs text-[#64748B] mt-1">{activeQuiz.description}</p>
                    )}
                  </div>
                  {activeQuiz.questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2.5 pb-4 border-b border-[#E8ECF2] dark:border-slate-800">
                      <div className="text-sm font-semibold">
                        Q{idx + 1}. {q.prompt} <span className="text-xs text-[#64748B]">({q.points}点)</span>
                      </div>
                      {q.imageDataUrl && <img src={q.imageDataUrl} alt="" className="max-h-48 rounded-xl" />}
                      {(q.type === '4択' || q.type === '2択' || q.type === '○×') && (
                        <div className="space-y-1.5">
                          {q.options.map((opt) => (
                            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                              <input
                                type="radio"
                                name={`prev_${q.id}`}
                                checked={previewAnswers[q.id] === opt}
                                onChange={() => setPreviewAnswers((p) => ({ ...p, [q.id]: opt }))}
                                className="accent-[#4F6EF7]"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      {q.type === '複数選択' && (
                        <div className="space-y-1.5">
                          {q.options.map((opt) => {
                            const curr = (previewAnswers[q.id] as string[]) || [];
                            const checked = curr.includes(opt);
                            return (
                              <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const next = checked ? curr.filter((x) => x !== opt) : [...curr, opt];
                                    setPreviewAnswers((p) => ({ ...p, [q.id]: next }));
                                  }}
                                  className="accent-[#4F6EF7]"
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                      {(q.type === '穴埋め' || q.type === '記述') && (
                        <input
                          type="text"
                          value={(previewAnswers[q.id] as string) || ''}
                          onChange={(e) => setPreviewAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                          placeholder="回答を入力"
                          className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                        />
                      )}
                      {previewSubmitted && (
                        <div className="text-xs text-[#16A36A] bg-[#16A36A]/5 p-2 rounded-lg">
                          正解: {q.type === '記述' ? '（先生による個別確認）' : q.correctAnswers.join(', ')}
                          {q.explanation ? ` · 解説: ${q.explanation}` : ''}
                        </div>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => setPreviewSubmitted(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#4F6EF7] text-white text-sm font-semibold cursor-pointer"
                  >
                    正解・解説を確認する
                  </button>
                </div>
              )}

              {tab === 'analytics' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={toggleQuizStatus}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          analyticsStatus === 'open'
                            ? 'bg-[#16A36A]/10 text-[#16A36A]'
                            : 'bg-[#E05252]/10 text-[#E05252]'
                        }`}
                      >
                        状態: {analyticsStatus === 'open' ? '受付中（クリックで終了）' : '受付終了（クリックで再開）'}
                      </button>
                      <button
                        onClick={() => fetchAnalytics(activeQuiz)}
                        className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`} />
                        更新
                      </button>
                    </div>
                    <button
                      onClick={exportAnalyticsCsv}
                      disabled={analyticsResponses.length === 0}
                      className="px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      結果CSV出力
                    </button>
                  </div>

                  {/* Summary Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="text-xs text-[#64748B]">回答数</div>
                      <div className="font-mono text-2xl font-bold tabular-nums mt-1">
                        {analyticsResponses.length} 名
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="text-xs text-[#64748B]">平均点</div>
                      <div className="font-mono text-2xl font-bold tabular-nums mt-1 text-[#4F6EF7]">
                        {avgScore} / {maxPossible} 点
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="text-xs text-[#64748B]">全体正答率</div>
                      <div className="font-mono text-2xl font-bold tabular-nums mt-1 text-[#16A36A]">
                        {overallAccuracy}%
                      </div>
                    </div>
                  </div>

                  {/* Charts */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                      <h4 className="text-sm font-semibold">問題別正答率 (%)</h4>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={perQuestionStats}>
                            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Bar dataKey="rate" name="正答率%" fill="#4F6EF7" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                      <h4 className="text-sm font-semibold">得点分布</h4>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={scoreDistribution}>
                            <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Bar dataKey="count" name="人数" fill="#16A36A" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* Student Responses & Essay Review */}
                  <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                    <h4 className="text-sm font-semibold">回答一覧・記述問題の確認採点</h4>
                    {analyticsResponses.length === 0 ? (
                      <p className="text-xs text-[#64748B]">まだ生徒からの回答はありません。</p>
                    ) : (
                      <div className="space-y-4">
                        {analyticsResponses.map((resp) => (
                          <div
                            key={resp.id}
                            className="p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-800/50 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-semibold text-sm">{resp.nickname}</div>
                              <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                                {resp.hasPendingEssay && (
                                  <span className="text-[#E8A23A] font-sans font-semibold">記述確認待ち</span>
                                )}
                                <span className="font-bold text-[#4F6EF7]">
                                  {resp.totalScore} / {resp.maxScore} 点
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              {activeQuiz.questions.map((q, qIdx) => {
                                const detail = resp.details.find((d) => d.questionId === q.id);
                                if (!detail) return null;
                                const ansText = Array.isArray(detail.answer)
                                  ? detail.answer.join(', ')
                                  : detail.answer;
                                return (
                                  <div
                                    key={q.id}
                                    className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E8ECF2] dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="font-mono font-semibold text-[#64748B]">Q{qIdx + 1}:</span>{' '}
                                      <span>{ansText || '（未回答）'}</span>
                                    </div>
                                    {q.type === '記述' ? (
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          onClick={() => gradeEssay(resp.id, q.id, q.points, true)}
                                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                            detail.teacherReviewed && detail.isCorrect
                                              ? 'bg-[#16A36A] text-white'
                                              : 'border border-[#E8ECF2] dark:border-slate-700'
                                          }`}
                                        >
                                          正解 ({q.points}点)
                                        </button>
                                        <button
                                          onClick={() => gradeEssay(resp.id, q.id, Math.round(q.points / 2), true)}
                                          className="px-2 py-1 rounded border border-[#E8ECF2] dark:border-slate-700 text-[11px] cursor-pointer"
                                        >
                                          部分点 ({Math.round(q.points / 2)}点)
                                        </button>
                                        <button
                                          onClick={() => gradeEssay(resp.id, q.id, 0, false)}
                                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                            detail.teacherReviewed && !detail.isCorrect
                                              ? 'bg-[#E05252] text-white'
                                              : 'border border-[#E8ECF2] dark:border-slate-700'
                                          }`}
                                        >
                                          不正解 (0点)
                                        </button>
                                      </div>
                                    ) : (
                                      <span
                                        className={`font-semibold flex items-center gap-1 ${
                                          detail.isCorrect ? 'text-[#16A36A]' : 'text-[#E05252]'
                                        }`}
                                      >
                                        {detail.isCorrect && <CheckCircle2 className="w-3.5 h-3.5" />}
                                        {detail.earnedPoints}点
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
