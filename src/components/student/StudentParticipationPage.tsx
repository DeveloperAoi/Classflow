import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  FileUp,
  FileText,
  Send,
  Sun,
  Moon,
  AlertCircle,
  HelpCircle,
  Trash2,
  BarChart3,
  Award,
  RefreshCw,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { QuestionType } from '../../types/classflow';

interface PollPublic {
  code: string;
  question: string;
  allowMultiple: boolean;
  status: 'open' | 'closed';
  options: { id: string; label: string; votes: number }[];
  totalVoters: number;
  createdAt: string;
}

interface QuizQuestionPublic {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  points: number;
  imageDataUrl?: string;
}

interface QuizPublic {
  code: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  status: 'open' | 'closed';
  questions: QuizQuestionPublic[];
  responseCount: number;
  createdAt: string;
}

interface QuizSubmitResult {
  response: {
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
  };
  reviewQuestions: {
    id: string;
    prompt: string;
    type: QuestionType;
    correctAnswers: string[];
    explanation: string;
    points: number;
  }[];
}

interface AssignmentPublic {
  code: string;
  title: string;
  description: string;
  dueDate: string;
  className: string;
  status: 'open' | 'closed';
  submissionCount: number;
  createdAt: string;
}

const ALLOWED_EXTS = new Set(['pdf', 'docx', 'pptx', 'xlsx', 'png', 'jpg', 'jpeg', 'txt']);
const MAX_FILE_BYTES = 3 * 1024 * 1024;

function getOrCreateVoterToken(code: string): string {
  const key = `classflow_poll_token_${code}`;
  let existing = localStorage.getItem(key);
  if (!existing) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    existing = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, existing);
  }
  return existing;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const StudentParticipationPage: React.FC = () => {
  const { studentJoinTarget, setStudentJoinTarget, settings, updateSettings, addToast } =
    useClassFlow();

  const [manualCode, setManualCode] = useState(studentJoinTarget?.code || '');
  const [manualType, setManualType] = useState<'poll' | 'quiz' | 'assignment'>(
    studentJoinTarget?.type || 'poll'
  );

  // Shared loading / error
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Poll state
  const [poll, setPoll] = useState<PollPublic | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);

  // Quiz state
  const [quiz, setQuiz] = useState<QuizPublic | null>(null);
  const [quizStep, setQuizStep] = useState<'intro' | 'answering' | 'result'>('intro');
  const [nickname, setNickname] = useState('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string | string[]>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);
  const autoSubmittedRef = useRef(false);

  // Assignment state
  const [assignment, setAssignment] = useState<AssignmentPublic | null>(null);
  const [studentName, setStudentName] = useState('');
  const [attendanceNumber, setAttendanceNumber] = useState('');
  const [textContent, setTextContent] = useState('');
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    mimeType: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);
  const [assignmentReceipt, setAssignmentReceipt] = useState<{
    id: string;
    submittedAt: string;
  } | null>(null);

  const targetType = studentJoinTarget?.type;
  const targetCode = studentJoinTarget?.code;

  const fetchRoomData = useCallback(async () => {
    if (!targetType || !targetCode) return;
    setLoading(true);
    setErrorMsg(null);
    setPoll(null);
    setQuiz(null);
    setAssignment(null);

    try {
      if (targetType === 'poll') {
        const res = await fetch(`/api/rooms/polls/${encodeURIComponent(targetCode)}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.message || '投票ルームが見つかりません。');
          return;
        }
        setPoll(data);
        setHasVoted(localStorage.getItem(`classflow_poll_voted_${targetCode}`) === '1');
      } else if (targetType === 'quiz') {
        const res = await fetch(`/api/rooms/quizzes/${encodeURIComponent(targetCode)}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.message || 'テスト・クイズが見つかりません。');
          return;
        }
        setQuiz(data);
        setQuizStep('intro');
        setQuizResult(null);
        setQuizAnswers({});
        autoSubmittedRef.current = false;
      } else if (targetType === 'assignment') {
        const res = await fetch(`/api/rooms/assignments/${encodeURIComponent(targetCode)}`);
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.message || '課題提出ページが見つかりません。');
          return;
        }
        setAssignment(data);
        setAssignmentReceipt(null);
      }
    } catch {
      setErrorMsg('サーバーに接続できませんでした。ネットワーク接続を確認してください。');
    } finally {
      setLoading(false);
    }
  }, [targetType, targetCode]);

  useEffect(() => {
    fetchRoomData();
  }, [fetchRoomData]);

  // WebSocket live updates for poll & quiz
  useEffect(() => {
    if (!targetType || !targetCode || (targetType !== 'poll' && targetType !== 'quiz')) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(
      `${proto}//${window.location.host}/ws?roomType=${encodeURIComponent(targetType)}&code=${encodeURIComponent(targetCode)}`
    );

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.event === 'poll:updated' && parsed.payload) {
          setPoll(parsed.payload);
        } else if (parsed.event === 'quiz:updated' && parsed.payload) {
          setQuiz(parsed.payload);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      ws.close();
    };
  }, [targetType, targetCode]);

  // Quiz submission handler
  const handleSubmitQuiz = useCallback(async () => {
    if (!quiz || !targetCode || submittingQuiz) return;
    if (!nickname.trim()) {
      addToast('ニックネームまたは氏名を入力してください。', 'warning');
      return;
    }
    setSubmittingQuiz(true);
    try {
      const res = await fetch(`/api/rooms/quizzes/${encodeURIComponent(targetCode)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: nickname.trim(),
          answers: quizAnswers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data.message || '回答の送信に失敗しました。', 'error');
        return;
      }
      setQuizResult(data);
      setQuizStep('result');
      setRemainingSeconds(null);
      addToast('回答を送信しました。', 'success');
    } catch {
      addToast('通信エラーが発生しました。', 'error');
    } finally {
      setSubmittingQuiz(false);
    }
  }, [quiz, targetCode, submittingQuiz, nickname, quizAnswers, addToast]);

  // Countdown timer for quiz
  useEffect(() => {
    if (quizStep !== 'answering' || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        addToast('制限時間になりました。現在の回答を自動提出します。', 'info');
        handleSubmitQuiz();
      }
      return;
    }
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [quizStep, remainingSeconds, handleSubmitQuiz, addToast]);

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poll || !targetCode || selectedOptions.length === 0 || submittingVote) return;
    setSubmittingVote(true);
    try {
      const voterToken = getOrCreateVoterToken(targetCode);
      const res = await fetch(`/api/rooms/polls/${encodeURIComponent(targetCode)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIds: selectedOptions, voterToken }),
      });
      const data = await res.json();
      if (res.status === 409) {
        localStorage.setItem(`classflow_poll_voted_${targetCode}`, '1');
        setHasVoted(true);
        addToast('この端末からは既に投票済みです。集計結果を表示します。', 'info');
        return;
      }
      if (!res.ok) {
        addToast(data.message || '投票に失敗しました。', 'error');
        return;
      }
      localStorage.setItem(`classflow_poll_voted_${targetCode}`, '1');
      setPoll(data);
      setHasVoted(true);
      addToast('投票を送信しました。', 'success');
    } catch {
      addToast('投票の送信中に通信エラーが発生しました。', 'error');
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleToggleOption = (optionId: string) => {
    if (!poll) return;
    if (poll.allowMultiple) {
      setSelectedOptions((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
      );
    } else {
      setSelectedOptions([optionId]);
    }
  };

  const handleStartQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quiz) return;
    if (!nickname.trim()) {
      addToast('ニックネームまたは氏名を入力してください。', 'warning');
      return;
    }
    if (quiz.status !== 'open') {
      addToast('このテストは現在受付終了しています。', 'error');
      return;
    }
    setQuizStep('answering');
    if (quiz.timeLimitMinutes > 0) {
      setRemainingSeconds(quiz.timeLimitMinutes * 60);
    } else {
      setRemainingSeconds(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.has(ext)) {
      addToast('対応形式は PDF, DOCX, PPTX, XLSX, PNG, JPG, TXT です。', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      addToast('ファイルサイズは3MB以内にしてください。', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedFile({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignment || !targetCode || submittingAssignment) return;
    if (!studentName.trim()) {
      addToast('氏名を入力してください。', 'warning');
      return;
    }
    if (!textContent.trim() && !attachedFile) {
      addToast('文章回答または添付ファイルのいずれかを入力してください。', 'warning');
      return;
    }

    setSubmittingAssignment(true);
    try {
      const res = await fetch(`/api/rooms/assignments/${encodeURIComponent(targetCode)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: studentName.trim(),
          attendanceNumber: attendanceNumber.trim(),
          textContent: textContent.trim(),
          fileName: attachedFile?.name,
          fileMimeType: attachedFile?.mimeType,
          fileSize: attachedFile?.size,
          fileDataUrl: attachedFile?.dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data.message || '提出に失敗しました。', 'error');
        return;
      }
      setAssignmentReceipt({ id: data.id, submittedAt: data.submittedAt });
      addToast('課題を提出しました。', 'success');
    } catch {
      addToast('提出中に通信エラーが発生しました。', 'error');
    } finally {
      setSubmittingAssignment(false);
    }
  };

  const handleSwitchRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      addToast('4文字以上の参加コードを入力してください。', 'warning');
      return;
    }
    setStudentJoinTarget({ type: manualType, code: cleaned });
  };

  if (!studentJoinTarget) return null;

  const typeLabel =
    studentJoinTarget.type === 'poll'
      ? 'リアルタイム投票'
      : studentJoinTarget.type === 'quiz'
      ? 'テスト・クイズ'
      : '課題提出';

  const totalVotes = poll ? poll.options.reduce((acc, o) => acc + o.votes, 0) : 0;

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 px-4 sm:px-6 border-b border-[#E8ECF2] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/icon.svg" alt="ClassFlow" className="w-8 h-8 rounded-lg shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight">ClassFlow</span>
              <span className="text-xs text-[#64748B] dark:text-slate-400">·</span>
              <span className="text-xs font-medium text-[#4F6EF7] truncate">{typeLabel}</span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-mono">
              参加コード: {studentJoinTarget.code}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() =>
              updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="ダークモード切替"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setStudentJoinTarget(null)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            ダッシュボードへ戻る
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto p-4 sm:p-6 lg:py-10">
        {loading && (
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3 shadow-xs">
            <RefreshCw className="w-8 h-8 text-[#4F6EF7] animate-spin mx-auto" />
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              ルーム情報を読み込んでいます...
            </p>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-start gap-3 text-[#E05252]">
              <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                  ルームに接続できませんでした
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400">{errorMsg}</p>
              </div>
            </div>

            <form onSubmit={handleSwitchRoom} className="pt-4 border-t border-[#E8ECF2] dark:border-slate-800 space-y-4">
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                別の参加コードで再接続する
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'poll', label: '投票' },
                    { id: 'quiz', label: 'テスト・クイズ' },
                    { id: 'assignment', label: '課題提出' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setManualType(item.id)}
                    className={`py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                      manualType === item.id
                        ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                        : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="6桁コード"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono uppercase tracking-widest"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-medium cursor-pointer whitespace-nowrap"
                >
                  再接続
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================== POLL VIEW ==================== */}
        {!loading && !errorMsg && studentJoinTarget.type === 'poll' && poll && (
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <span>
                  {poll.status === 'open' ? '受付中' : '受付終了'} ·{' '}
                  {poll.allowMultiple ? '複数選択可' : '1つ選択'}
                </span>
                <span className="tabular-nums">回答者 {poll.totalVoters}名</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold leading-snug">{poll.question}</h1>
            </div>

            {!hasVoted && poll.status === 'open' ? (
              <form onSubmit={handleVoteSubmit} className="space-y-4">
                <div className="space-y-2.5">
                  {poll.options.map((opt) => {
                    const selected = selectedOptions.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleToggleOption(opt.id)}
                        className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                          selected
                            ? 'border-[#4F6EF7] bg-[#4F6EF7]/8 dark:bg-[#4F6EF7]/15 ring-1 ring-[#4F6EF7]'
                            : 'border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 shrink-0 flex items-center justify-center border ${
                            poll.allowMultiple ? 'rounded-md' : 'rounded-full'
                          } ${
                            selected
                              ? 'border-[#4F6EF7] bg-[#4F6EF7] text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                        </span>
                        <span className="text-sm sm:text-base font-medium">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={selectedOptions.length === 0 || submittingVote}
                  className="w-full py-3 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submittingVote ? '送信中...' : '投票を送信する'}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-[#16A36A] bg-[#16A36A]/10 px-4 py-2.5 rounded-xl">
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>
                    {hasVoted
                      ? '投票ありがとうございました。現在の集計結果を表示しています。'
                      : 'この投票は締め切られました。最終集計結果を表示しています。'}
                  </span>
                </div>
                <div className="space-y-3">
                  {poll.options.map((opt) => {
                    const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                    return (
                      <div key={opt.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">{opt.label}</span>
                          <span className="text-[#64748B] dark:text-slate-400 tabular-nums">
                            {opt.votes}票 ({pct}%)
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#4F6EF7] transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== QUIZ VIEW ==================== */}
        {!loading && !errorMsg && studentJoinTarget.type === 'quiz' && quiz && (
          <div className="space-y-6">
            {quizStep === 'intro' && (
              <form
                onSubmit={handleStartQuiz}
                className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6"
              >
                <div className="space-y-2">
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    全{quiz.questions.length}問 · 合計
                    {quiz.questions.reduce((s, q) => s + q.points, 0)}点 ·{' '}
                    {quiz.timeLimitMinutes > 0
                      ? `制限時間 ${quiz.timeLimitMinutes}分`
                      : '制限時間なし'}
                  </p>
                  <h1 className="text-2xl font-bold">{quiz.title}</h1>
                  {quiz.description && (
                    <p className="text-sm text-[#64748B] dark:text-slate-400 whitespace-pre-wrap">
                      {quiz.description}
                    </p>
                  )}
                </div>

                {quiz.status === 'closed' ? (
                  <div className="p-4 rounded-xl bg-[#E05252]/10 text-[#E05252] text-sm font-medium">
                    このテスト・クイズは現在、受付を終了しています。
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                        ニックネームまたは氏名（必須）
                      </label>
                      <input
                        type="text"
                        required
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        placeholder="例: 1年A組 田中太郎"
                        className="w-full px-4 py-3 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      テストを開始する
                    </button>
                  </>
                )}
              </form>
            )}

            {quizStep === 'answering' && (
              <div className="space-y-5">
                <div className="sticky top-[72px] z-20 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 shadow-xs flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      受験者: {nickname}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      回答済み:{' '}
                      {
                        quiz.questions.filter((q) => {
                          const v = quizAnswers[q.id];
                          return Array.isArray(v) ? v.length > 0 : Boolean(v && v.trim());
                        }).length
                      }{' '}
                      / {quiz.questions.length} 問
                    </p>
                  </div>
                  {remainingSeconds !== null && (
                    <div
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-bold tabular-nums ${
                        remainingSeconds <= 15
                          ? 'bg-[#E05252]/15 text-[#E05252]'
                          : remainingSeconds <= 60
                          ? 'bg-[#E8A23A]/15 text-[#E8A23A]'
                          : 'bg-slate-100 dark:bg-slate-800 text-[#172033] dark:text-slate-100'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      {formatTimer(remainingSeconds)}
                    </div>
                  )}
                </div>

                {quiz.questions.map((q, idx) => {
                  const ans = quizAnswers[q.id];
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4"
                    >
                      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                        <span>
                          第{idx + 1}問 · {q.type}
                        </span>
                        <span className="tabular-nums font-medium">{q.points}点</span>
                      </div>
                      <p className="text-base font-medium whitespace-pre-wrap leading-relaxed">
                        {q.prompt}
                      </p>
                      {q.imageDataUrl && (
                        <img
                          src={q.imageDataUrl}
                          alt={`問題${idx + 1}の画像`}
                          className="max-h-64 rounded-xl border border-[#E8ECF2] dark:border-slate-700 object-contain"
                        />
                      )}

                      {(q.type === '4択' || q.type === '2択' || q.type === '○×') && (
                        <div className="space-y-2">
                          {(q.options.length > 0 ? q.options : ['○', '×']).map((opt) => {
                            const selected = ans === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                }
                                className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 cursor-pointer ${
                                  selected
                                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#172033] dark:text-white font-medium'
                                    : 'border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                                    selected
                                      ? 'border-[#4F6EF7] bg-[#4F6EF7]'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.type === '複数選択' && (
                        <div className="space-y-2">
                          {q.options.map((opt) => {
                            const arr = Array.isArray(ans) ? ans : [];
                            const selected = arr.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  const next = selected
                                    ? arr.filter((item) => item !== opt)
                                    : [...arr, opt];
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: next }));
                                }}
                                className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 cursor-pointer ${
                                  selected
                                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 font-medium'
                                    : 'border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center ${
                                    selected
                                      ? 'border-[#4F6EF7] bg-[#4F6EF7] text-white'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {selected && <span className="w-2 h-2 bg-white rounded-xs" />}
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.type === '穴埋め' && (
                        <input
                          type="text"
                          value={typeof ans === 'string' ? ans : ''}
                          onChange={(e) =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="解答を入力してください"
                          className="w-full px-4 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                        />
                      )}

                      {q.type === '記述' && (
                        <textarea
                          rows={4}
                          value={typeof ans === 'string' ? ans : ''}
                          onChange={(e) =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="記述解答を入力してください"
                          className="w-full px-4 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                        />
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  disabled={submittingQuiz}
                  onClick={handleSubmitQuiz}
                  className="w-full py-3.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submittingQuiz ? '採点・送信中...' : '回答を提出する'}
                </button>
              </div>
            )}

            {quizStep === 'result' && quizResult && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs text-center space-y-3">
                  <Award className="w-10 h-10 text-[#4F6EF7] mx-auto" />
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {quizResult.response.nickname} さんの結果
                  </p>
                  <div className="text-4xl font-bold tabular-nums">
                    {quizResult.response.totalScore}
                    <span className="text-lg font-normal text-[#64748B] dark:text-slate-400">
                      {' '}
                      / {quizResult.response.maxScore} 点
                    </span>
                  </div>
                  {quizResult.response.hasPendingEssay && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-[#E8A23A] bg-[#E8A23A]/10 px-3 py-1.5 rounded-xl">
                      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                      記述問題の採点は先生による確認後に確定します。
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {quizResult.reviewQuestions.map((rq, idx) => {
                    const detail = quizResult.response.details.find(
                      (d) => d.questionId === rq.id
                    );
                    const userAns = detail
                      ? Array.isArray(detail.answer)
                        ? detail.answer.join(', ')
                        : detail.answer || '（未回答）'
                      : '（未回答）';

                    return (
                      <div
                        key={rq.id}
                        className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                            第{idx + 1}問 · {rq.type}
                          </span>
                          {detail?.isCorrect === true && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A36A]">
                              <CheckCircle2 className="w-4 h-4" />
                              正解 (+{detail.earnedPoints}点)
                            </span>
                          )}
                          {detail?.isCorrect === false && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E05252]">
                              <XCircle className="w-4 h-4" />
                              不正解 (0点)
                            </span>
                          )}
                          {detail?.isCorrect === null && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8A23A]">
                              <HelpCircle className="w-4 h-4" />
                              先生確認待ち ({rq.points}点満点)
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium">{rq.prompt}</p>
                        <div className="text-xs space-y-1 text-[#64748B] dark:text-slate-400 bg-[#F7F8FA] dark:bg-slate-800/70 p-3 rounded-xl">
                          <p>
                            <span className="font-medium text-[#172033] dark:text-slate-200">
                              あなたの回答:{' '}
                            </span>
                            {userAns}
                          </p>
                          {rq.correctAnswers.length > 0 && (
                            <p>
                              <span className="font-medium text-[#16A36A]">正解例: </span>
                              {rq.correctAnswers.join(' / ')}
                            </p>
                          )}
                          {rq.explanation && (
                            <p className="pt-1 border-t border-[#E8ECF2] dark:border-slate-700">
                              <span className="font-medium text-[#172033] dark:text-slate-200">
                                解説:{' '}
                              </span>
                              {rq.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== ASSIGNMENT VIEW ==================== */}
        {!loading && !errorMsg && studentJoinTarget.type === 'assignment' && assignment && (
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="space-y-2">
              <div className="text-xs text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-2">
                {assignment.className && <span>{assignment.className}</span>}
                {assignment.className && assignment.dueDate && <span>·</span>}
                {assignment.dueDate && (
                  <span>提出期限: {assignment.dueDate.replace('T', ' ')}</span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">{assignment.title}</h1>
              {assignment.description && (
                <p className="text-sm text-[#64748B] dark:text-slate-400 whitespace-pre-wrap">
                  {assignment.description}
                </p>
              )}
            </div>

            {assignment.status === 'closed' ? (
              <div className="p-4 rounded-xl bg-[#E05252]/10 text-[#E05252] text-sm font-medium">
                この課題の提出受付は終了しています。
              </div>
            ) : assignmentReceipt ? (
              <div className="p-6 rounded-xl bg-[#16A36A]/10 border border-[#16A36A]/25 space-y-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#16A36A] mx-auto" />
                <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                  課題を提出しました
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 font-mono">
                  受付ID: {assignmentReceipt.id} ·{' '}
                  {new Date(assignmentReceipt.submittedAt).toLocaleString('ja-JP')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAssignmentReceipt(null);
                    setStudentName('');
                    setAttendanceNumber('');
                    setTextContent('');
                    setAttachedFile(null);
                  }}
                  className="mt-2 px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  別の生徒として提出する
                </button>
              </div>
            ) : (
              <form onSubmit={handleAssignmentSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                      氏名（必須）
                    </label>
                    <input
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="例: 佐藤花子"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                      出席番号
                    </label>
                    <input
                      type="text"
                      value={attendanceNumber}
                      onChange={(e) => setAttendanceNumber(e.target.value)}
                      placeholder="例: 12"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                    回答テキスト・提出コメント
                  </label>
                  <textarea
                    rows={5}
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="回答本文や感想、先生への連絡事項などを入力してください"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                    ファイル添付（最大 3MB / PDF, DOCX, PPTX, XLSX, PNG, JPG, TXT）
                  </label>
                  {!attachedFile ? (
                    <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-[#E8ECF2] dark:border-slate-700 hover:border-[#4F6EF7] bg-[#F7F8FA]/60 dark:bg-slate-800/40 cursor-pointer transition-colors">
                      <FileUp className="w-6 h-6 text-[#4F6EF7]" />
                      <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                        クリックしてファイルを選択
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.txt"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-5 h-5 text-[#4F6EF7] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{attachedFile.name}</p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                            {formatFileSize(attachedFile.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachedFile(null)}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                        aria-label="添付ファイルを削除"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submittingAssignment}
                  className="w-full py-3 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submittingAssignment ? '送信中...' : '課題を提出する'}
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
