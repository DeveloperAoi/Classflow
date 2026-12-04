import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  BookOpen,
  FileSpreadsheet,
  ListChecks,
  MonitorPlay,
  Lightbulb,
  PenLine,
  AlertTriangle,
  FileDown,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { generateSecret, generateShortCode, useClassFlow } from '../../context/ClassFlowContext';
import { LessonPlan, QuestionType, Quiz } from '../../types/classflow';
import { exportStructuredPdf } from '../../utils/pdf';

type AiToolTab = 'lesson' | 'worksheet' | 'quiz' | 'presentation' | 'explain' | 'writing';

export const AIAssistantPage: React.FC = () => {
  const { setLessonPlans, setQuizzes, setPresentationDeck, setActivePage, addToast } = useClassFlow();

  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState('');
  const [activeTab, setActiveTab] = useState<AiToolTab>('lesson');
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // 1. Lesson Planner state
  const [lpSubject, setLpSubject] = useState('数学Ⅰ');
  const [lpGrade, setLpGrade] = useState('高校1年');
  const [lpUnit, setLpUnit] = useState('');
  const [lpDuration, setLpDuration] = useState(50);
  const [lpObjective, setLpObjective] = useState('');
  const [lpLevel, setLpLevel] = useState('標準');
  const [lpResult, setLpResult] = useState<{
    title: string;
    objectives: string[];
    intro: string;
    development: string;
    activity: string;
    summary: string;
    materials: string[];
    timeAllocation: { phase: string; minutes: number; detail: string }[];
    evaluationMethod: string;
  } | null>(null);

  // 2. Worksheet state
  const [wsSubject, setWsSubject] = useState('英語');
  const [wsGrade, setWsGrade] = useState('高校1年');
  const [wsUnit, setWsUnit] = useState('');
  const [wsCount, setWsCount] = useState(5);
  const [wsDiff, setWsDiff] = useState<'基礎' | '標準' | '応用'>('標準');
  const [wsResult, setWsResult] = useState<{
    title: string;
    instructions: string;
    questions: { number: number; prompt: string; hint: string; answer: string; explanation: string }[];
  } | null>(null);

  // 3. Quiz Generator state
  const [qzText, setQzText] = useState('');
  const [qzCount, setQzCount] = useState(5);
  const [qzType, setQzType] = useState<'ミックス' | '4択' | '2択' | '○×' | '穴埋め' | '記述'>('ミックス');
  const [qzResult, setQzResult] = useState<{
    title: string;
    questions: {
      type: QuestionType;
      prompt: string;
      options: string[];
      correctAnswers: string[];
      explanation: string;
      points: number;
    }[];
  } | null>(null);

  // 4. Presentation Planner state
  const [prSubject, setPrSubject] = useState('歴史総合');
  const [prTopic, setPrTopic] = useState('');
  const [prCount, setPrCount] = useState(5);
  const [prAudience, setPrAudience] = useState('高校生');
  const [prResult, setPrResult] = useState<{
    title: string;
    slides: {
      slideNumber: number;
      title: string;
      body: string;
      diagramIdea: string;
      keyPoints: string[];
      summary: string;
    }[];
  } | null>(null);

  // 5. Explanation Generator state
  const [exConcept, setExConcept] = useState('');
  const [exLevel, setExLevel] = useState('高校生');
  const [exResult, setExResult] = useState<{
    headline: string;
    simpleExplanation: string;
    analogy: string;
    stepByStep: string[];
    commonMisconception: string;
  } | null>(null);

  // 6. Writing Assistant state
  const [wrMode, setWrMode] = useState<'授業案の改善' | '問題文の修正' | '教材の文章作成' | 'プリントの文章作成'>('授業案の改善');
  const [wrDraft, setWrDraft] = useState('');
  const [wrInstruction, setWrInstruction] = useState('');
  const [wrResult, setWrResult] = useState<{
    revisedText: string;
    improvements: string[];
    teacherNote: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => {
        setAiAvailable(Boolean(d.available));
        setAiModel(d.model || '');
      })
      .catch(() => setAiAvailable(false));
  }, []);

  const callAiEndpoint = async <T,>(endpoint: string, body: unknown): Promise<T | null> => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.message || 'AI生成に失敗しました。');
        return null;
      }
      return data as T;
    } catch {
      setErrorBanner('サーバーへの接続に失敗しました。ネットワーク状況を確認してください。');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const TABS: { id: AiToolTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'lesson', label: 'AI授業計画', icon: BookOpen },
    { id: 'worksheet', label: 'AI教材プリント', icon: FileSpreadsheet },
    { id: 'quiz', label: 'AI問題生成', icon: ListChecks },
    { id: 'presentation', label: 'AIスライド構成', icon: MonitorPlay },
    { id: 'explain', label: 'AI解説変換', icon: Lightbulb },
    { id: 'writing', label: 'AI文章支援', icon: PenLine },
  ];

  return (
    <div className="space-y-6">
      {/* Availability & Caution Banner */}
      {aiAvailable === false && (
        <div className="rounded-2xl border border-[#E8A23A]/40 bg-[#E8A23A]/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#E8A23A] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <div className="font-semibold text-[#92580A] dark:text-[#FBBF24]">
              AI機能は現在待機中です（環境変数 GEMINI_API_KEY 未設定）
            </div>
            <p className="mt-1 text-[#64748B] dark:text-slate-300">
              AI Studio の <strong>Settings &gt; Secrets</strong> パネル（またはサーバーの環境変数）に <code>GEMINI_API_KEY</code> を設定すると、以下のAI授業準備機能が有効になります。タイマー・テスト作成・クラス管理などの通常機能はそのまま利用可能です。
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#4F6EF7]/25 bg-[#4F6EF7]/5 p-4 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-[#4F6EF7] shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
          <span className="font-semibold text-[#172033] dark:text-slate-100">
            先生のための授業準備AIアシスタント
          </span>
          {aiModel ? `（サーバー経由接続）` : ''} — AIが生成する内容には誤りが含まれる可能性があります。必ず先生ご自身で内容を確認・調整してから授業や配布物に使用してください。生徒の個人情報は入力しないでください。
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setErrorBanner(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#4F6EF7] text-white border-[#4F6EF7]'
                  : 'bg-white dark:bg-slate-900 border-[#E8ECF2] dark:border-slate-800 text-[#64748B] dark:text-slate-300 hover:border-[#4F6EF7]/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorBanner && (
        <div className="p-4 rounded-xl border border-[#E05252]/40 bg-[#E05252]/10 text-xs text-[#E05252]">
          {errorBanner}
        </div>
      )}

      {/* 1. AI Lesson Planner */}
      {activeTab === 'lesson' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof lpResult>('/api/ai/lesson-plan', {
                subject: lpSubject,
                grade: lpGrade,
                unit: lpUnit,
                durationMinutes: lpDuration,
                objective: lpObjective,
                understandingLevel: lpLevel,
              });
              if (res) setLpResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">授業案の条件を入力</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">教科</label>
                <input type="text" required value={lpSubject} onChange={(e) => setLpSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">学年</label>
                <input type="text" required value={lpGrade} onChange={(e) => setLpGrade(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">単元・テーマ *</label>
              <input type="text" required value={lpUnit} onChange={(e) => setLpUnit(e.target.value)} placeholder="例: 二次関数の最大・最小" className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">授業時間（分）</label>
                <input type="number" min={15} max={120} value={lpDuration} onChange={(e) => setLpDuration(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">生徒の理解度</label>
                <select value={lpLevel} onChange={(e) => setLpLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm">
                  <option value="基礎重視">基礎重視</option>
                  <option value="標準">標準</option>
                  <option value="発展・応用">発展・応用</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">授業の目標（任意）</label>
              <textarea rows={2} value={lpObjective} onChange={(e) => setLpObjective(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              授業計画を生成
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {!lpResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                左側の条件を入力して「授業計画を生成」を押すと、時間配分付きの指導案が生成されます。
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{lpResult.title}</h3>
                  <button
                    onClick={() => {
                      const now = new Date().toISOString();
                      const plan: LessonPlan = {
                        id: `lp_${Date.now()}`,
                        title: lpResult.title,
                        subject: lpSubject,
                        grade: lpGrade,
                        className: '',
                        date: new Date().toISOString().slice(0, 10),
                        durationMinutes: lpDuration,
                        objectives: (lpResult.objectives || []).join('\n'),
                        content: `【導入】\n${lpResult.intro}\n\n【展開】\n${lpResult.development}\n\n【活動】\n${lpResult.activity}\n\n【まとめ】\n${lpResult.summary}`,
                        materialsUsed: (lpResult.materials || []).join('、'),
                        evaluationMethod: lpResult.evaluationMethod || '',
                        reflection: '',
                        createdAt: now,
                        updatedAt: now,
                      };
                      setLessonPlans((prev) => [plan, ...prev]);
                      addToast('授業計画に保存しました。', 'success');
                      setActivePage('lesson-planner');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#16A36A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    授業計画に保存して編集
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#4F6EF7]">授業の目標</div>
                  <ul className="list-disc list-inside text-sm space-y-1">
                    {lpResult.objectives?.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>

                {lpResult.timeAllocation && lpResult.timeAllocation.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#4F6EF7]">時間配分</div>
                    <div className="divide-y divide-[#E8ECF2] dark:divide-slate-800 border border-[#E8ECF2] dark:border-slate-800 rounded-xl">
                      {lpResult.timeAllocation.map((t, i) => (
                        <div key={i} className="p-3 flex items-start justify-between gap-4 text-xs">
                          <div>
                            <div className="font-semibold">{t.phase}</div>
                            <div className="text-[#64748B] mt-0.5">{t.detail}</div>
                          </div>
                          <span className="font-mono font-bold text-[#4F6EF7] shrink-0">{t.minutes}分</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60">
                    <div className="font-semibold mb-1">導入</div>
                    <p>{lpResult.intro}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60">
                    <div className="font-semibold mb-1">展開</div>
                    <p>{lpResult.development}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60">
                    <div className="font-semibold mb-1">活動</div>
                    <p>{lpResult.activity}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60">
                    <div className="font-semibold mb-1">まとめ</div>
                    <p>{lpResult.summary}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. AI Worksheet Generator */}
      {activeTab === 'worksheet' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof wsResult>('/api/ai/worksheet', {
                subject: wsSubject,
                grade: wsGrade,
                unit: wsUnit,
                questionCount: wsCount,
                difficulty: wsDiff,
              });
              if (res) setWsResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">ワークシート設定</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">教科</label>
                <input type="text" required value={wsSubject} onChange={(e) => setWsSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">学年</label>
                <input type="text" required value={wsGrade} onChange={(e) => setWsGrade(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">単元 *</label>
              <input type="text" required value={wsUnit} onChange={(e) => setWsUnit(e.target.value)} placeholder="例: 関係代名詞 / モル計算" className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">問題数</label>
                <input type="number" min={1} max={15} value={wsCount} onChange={(e) => setWsCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">難易度</label>
                <select value={wsDiff} onChange={(e) => setWsDiff(e.target.value as '基礎' | '標準' | '応用')} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm">
                  <option value="基礎">基礎</option>
                  <option value="標準">標準</option>
                  <option value="応用">応用</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              プリントを生成
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            {!wsResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                問題・解答・解説付きの授業プリントを作成し、PDFで出力できます。
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{wsResult.title}</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        exportStructuredPdf({
                          filename: `${wsResult.title}-問題.pdf`,
                          title: wsResult.title,
                          subtitle: wsResult.instructions,
                          sections: wsResult.questions.map((q) => ({
                            heading: `問題 ${q.number}`,
                            lines: [q.prompt, q.hint ? `ヒント: ${q.hint}` : '', '解答欄: ____________________________'],
                          })),
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      問題PDF
                    </button>
                    <button
                      onClick={() =>
                        exportStructuredPdf({
                          filename: `${wsResult.title}-解答解説.pdf`,
                          title: `${wsResult.title}（解答・解説）`,
                          sections: wsResult.questions.map((q) => ({
                            heading: `問題 ${q.number}`,
                            lines: [`【解答】${q.answer}`, `【解説】${q.explanation}`],
                          })),
                        })
                      }
                      className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      解答・解説PDF
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#64748B]">{wsResult.instructions}</p>
                <div className="space-y-3">
                  {wsResult.questions.map((q) => (
                    <div key={q.number} className="p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800 space-y-2 text-sm">
                      <div className="font-semibold">問{q.number}. {q.prompt}</div>
                      {q.hint && <div className="text-xs text-[#64748B]">ヒント: {q.hint}</div>}
                      <div className="text-xs text-[#16A36A] bg-[#16A36A]/5 p-2.5 rounded-lg">
                        <div><strong>解答:</strong> {q.answer}</div>
                        <div className="mt-1"><strong>解説:</strong> {q.explanation}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. AI Quiz Generator */}
      {activeTab === 'quiz' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof qzResult>('/api/ai/quiz', {
                sourceText: qzText,
                questionCount: qzCount,
                preferredType: qzType,
              });
              if (res) setQzResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">教材テキストから問題生成</h3>
            <textarea
              rows={7}
              required
              value={qzText}
              onChange={(e) => setQzText(e.target.value)}
              placeholder="教科書の文章や授業メモを貼り付けてください（10文字以上）"
              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">問題数</label>
                <input type="number" min={1} max={15} value={qzCount} onChange={(e) => setQzCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">出題形式</label>
                <select value={qzType} onChange={(e) => setQzType(e.target.value as typeof qzType)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm">
                  <option value="ミックス">ミックス</option>
                  <option value="4択">4択</option>
                  <option value="2択">2択</option>
                  <option value="○×">○×</option>
                  <option value="穴埋め">穴埋め</option>
                  <option value="記述">記述</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              クイズを自動生成
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            {!qzResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                生成した問題はワンクリックで「テスト・クイズ」機能に取り込んで生徒に配信できます。
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{qzResult.title}</h3>
                  <button
                    onClick={() => {
                      const now = new Date().toISOString();
                      const quiz: Quiz = {
                        id: `quiz_${Date.now()}`,
                        title: qzResult.title,
                        description: 'AI問題生成から取り込み',
                        timeLimitMinutes: 0,
                        questions: qzResult.questions.map((q, i) => ({
                          id: `aq_${Date.now()}_${i}`,
                          type: (['4択', '2択', '○×', '記述', '穴埋め', '複数選択'].includes(q.type) ? q.type : '4択') as QuestionType,
                          prompt: q.prompt,
                          options: q.options || [],
                          correctAnswers: q.correctAnswers || [],
                          explanation: q.explanation || '',
                          points: q.points || 10,
                        })),
                        shareCode: generateShortCode(6),
                        teacherSecret: generateSecret(),
                        isPublished: false,
                        createdAt: now,
                        updatedAt: now,
                      };
                      setQuizzes((prev) => [quiz, ...prev]);
                      addToast('テスト・クイズに追加しました。', 'success');
                      setActivePage('quizzes');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#16A36A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    テスト・クイズへ取り込む
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-3">
                  {qzResult.questions.map((q, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800 space-y-1.5 text-xs">
                      <div className="font-semibold text-sm">
                        Q{idx + 1} [{q.type}] {q.prompt}
                      </div>
                      {q.options?.length > 0 && (
                        <div className="text-[#64748B]">選択肢: {q.options.join(' / ')}</div>
                      )}
                      <div className="text-[#16A36A]">正解: {q.correctAnswers?.join(', ')}</div>
                      {q.explanation && <div className="text-[#64748B]">解説: {q.explanation}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. AI Presentation Planner */}
      {activeTab === 'presentation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof prResult>('/api/ai/presentation', {
                subject: prSubject,
                topic: prTopic,
                slideCount: prCount,
                audience: prAudience,
              });
              if (res) setPrResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">スライド構成の条件</h3>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">教科</label>
              <input type="text" required value={prSubject} onChange={(e) => setPrSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">授業テーマ *</label>
              <input type="text" required value={prTopic} onChange={(e) => setPrTopic(e.target.value)} placeholder="例: 産業革命と社会の変化" className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">スライド枚数</label>
                <input type="number" min={3} max={15} value={prCount} onChange={(e) => setPrCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">対象</label>
                <input type="text" value={prAudience} onChange={(e) => setPrAudience(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm" />
              </div>
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              スライド構成を生成
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            {!prResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                スライドタイトル・説明文・図解案・重要ポイント・まとめを生成し、そのままプレゼンモードで投影できます。
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{prResult.title}</h3>
                  <button
                    onClick={() => {
                      setPresentationDeck({
                        title: prResult.title,
                        slides: prResult.slides.map((s, i) => ({
                          id: `ais_${Date.now()}_${i}`,
                          title: s.title,
                          body: s.body,
                          diagramIdea: s.diagramIdea,
                          keyPoints: s.keyPoints || [],
                          summary: s.summary,
                        })),
                      });
                      setActivePage('presentation', prResult.title, 'AIプレゼン');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    プレゼンモードで投影する
                  </button>
                </div>
                <div className="space-y-3">
                  {prResult.slides.map((s) => (
                    <div key={s.slideNumber} className="p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800 space-y-2 text-xs">
                      <div className="font-bold text-sm text-[#4F6EF7]">
                        Slide {s.slideNumber}: {s.title}
                      </div>
                      <p className="text-[#172033] dark:text-slate-200">{s.body}</p>
                      <div className="text-[#64748B]">図解案: {s.diagramIdea}</div>
                      <ul className="list-disc list-inside text-[#64748B]">
                        {s.keyPoints?.map((k, i) => <li key={i}>{k}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 5. AI Explanation Generator */}
      {activeTab === 'explain' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof exResult>('/api/ai/explain', {
                concept: exConcept,
                targetLevel: exLevel,
              });
              if (res) setExResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">分かりやすく変換したい内容</h3>
            <textarea
              rows={6}
              required
              value={exConcept}
              onChange={(e) => setExConcept(e.target.value)}
              placeholder="難しい専門用語や教科書の一節を入力..."
              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
            />
            <div>
              <label className="block text-xs text-[#64748B] mb-1">対象生徒</label>
              <select value={exLevel} onChange={(e) => setExLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm">
                <option value="小学生">小学生</option>
                <option value="中学生">中学生</option>
                <option value="高校生">高校生</option>
              </select>
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              分かりやすく変換
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {!exResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                専門的な概念を、生徒に直感的に伝わるたとえ話・段階的説明に変換します。
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <h3 className="text-lg font-bold text-[#4F6EF7]">{exResult.headline}</h3>
                <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 leading-relaxed">
                  {exResult.simpleExplanation}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#64748B] mb-1">身近なたとえ</div>
                  <p className="text-xs leading-relaxed">{exResult.analogy}</p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#64748B] mb-1">ステップごとの解説</div>
                  <ol className="list-decimal list-inside text-xs space-y-1">
                    {exResult.stepByStep?.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                </div>
                <div className="p-3 rounded-xl border border-[#E8A23A]/30 bg-[#E8A23A]/5 text-xs">
                  <strong>つまずきやすいポイント:</strong> {exResult.commonMisconception}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. AI Writing Assistant */}
      {activeTab === 'writing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callAiEndpoint<typeof wrResult>('/api/ai/writing', {
                mode: wrMode,
                draft: wrDraft,
                instruction: wrInstruction,
              });
              if (res) setWrResult(res);
            }}
            className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h3 className="text-sm font-semibold">文章作成・推敲</h3>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">作業種別</label>
              <select value={wrMode} onChange={(e) => setWrMode(e.target.value as typeof wrMode)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm">
                <option value="授業案の改善">授業案の改善</option>
                <option value="問題文の修正">問題文の修正</option>
                <option value="教材の文章作成">教材の文章作成</option>
                <option value="プリントの文章作成">プリントの文章作成</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">元の文章・作成テーマ *</label>
              <textarea rows={5} required value={wrDraft} onChange={(e) => setWrDraft(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">追加指示（任意）</label>
              <input type="text" value={wrInstruction} onChange={(e) => setWrInstruction(e.target.value)} placeholder="例: 丁寧で簡潔な表現に" className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs" />
            </div>
            <button type="submit" disabled={loading || aiAvailable === false} className="w-full py-2.5 rounded-xl bg-[#4F6EF7] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              文章を作成する
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {!wrResult ? (
              <div className="py-16 text-center text-sm text-[#64748B]">
                授業案の改善、問題文の曖昧さ解消、配布プリントの文章作成をサポートします。
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-xs font-semibold text-[#4F6EF7]">作成・修正後の文章</div>
                <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 text-sm whitespace-pre-line leading-relaxed">
                  {wrResult.revisedText}
                </div>
                {wrResult.improvements?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-[#64748B] mb-1">改善ポイント</div>
                    <ul className="list-disc list-inside text-xs space-y-1 text-[#64748B]">
                      {wrResult.improvements.map((imp, i) => <li key={i}>{imp}</li>)}
                    </ul>
                  </div>
                )}
                {wrResult.teacherNote && (
                  <div className="text-xs text-[#64748B]">補足: {wrResult.teacherNote}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
