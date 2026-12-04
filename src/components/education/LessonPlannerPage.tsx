import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  FileDown,
  Sparkles,
  MonitorPlay,
  Save,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { LessonPlan } from '../../types/classflow';
import { EmptyState } from '../ui/EmptyState';
import { exportStructuredPdf } from '../../utils/pdf';

const TEMPLATES = [
  {
    label: '標準50分授業（導入-展開-まとめ）',
    durationMinutes: 50,
    objectives: '1. 本時の重要概念を理解する\n2. 例題を通じて基本的な解法を身につける',
    content:
      '【導入 (10分)】前回の復習と本時の問いの提示\n【展開 (30分)】基礎事項の解説および演習問題への取り組み\n【まとめ (10分)】ポイントの整理と確認問題',
    evaluationMethod: '机間指導およびまとめの振り返りシート',
  },
  {
    label: 'アクティブラーニング・グループ探究型',
    durationMinutes: 50,
    objectives: '1. 課題に対して自分の仮説を立てる\n2. グループ議論を通じて多角的な視点を得る',
    content:
      '【導入 (5分)】探究テーマの共有\n【個人思考 (10分)】各自で根拠を整理\n【グループ協議 (20分)】班で意見を統合しホワイトボードにまとめる\n【発表・まとめ (15分)】代表班の発表と振り返り',
    evaluationMethod: 'グループ発表ルーブリック・ワークシート',
  },
  {
    label: '小テスト・演習定着型',
    durationMinutes: 45,
    objectives: '1. 既習単元の定着度を確認する\n2. 誤答箇所の原因を特定し修正する',
    content:
      '【小テスト (15分)】基礎確認テストの実施\n【自己採点・解説 (15分)】誤答ポイントの重点解説\n【類題演習 (15分)】定着確認',
    evaluationMethod: '小テスト得点および類題の達成度',
  },
];

export const LessonPlannerPage: React.FC = () => {
  const {
    lessonPlans,
    setLessonPlans,
    classes,
    setActivePage,
    setPresentationDeck,
    addToast,
  } = useClassFlow();

  const [selectedId, setSelectedId] = useState<string | null>(() => lessonPlans[0]?.id || null);

  const active = lessonPlans.find((p) => p.id === selectedId) || lessonPlans[0] || null;

  const createPlan = (template?: (typeof TEMPLATES)[number]) => {
    const now = new Date().toISOString();
    const next: LessonPlan = {
      id: `lp_${Date.now()}`,
      title: template ? `${template.label}` : '新しい授業計画',
      subject: '',
      grade: '高校1年',
      className: classes[0]?.name || '',
      date: new Date().toISOString().slice(0, 10),
      durationMinutes: template?.durationMinutes || 50,
      objectives: template?.objectives || '',
      content: template?.content || '',
      materialsUsed: '',
      evaluationMethod: template?.evaluationMethod || '',
      reflection: '',
      createdAt: now,
      updatedAt: now,
    };
    setLessonPlans((prev) => [next, ...prev]);
    setSelectedId(next.id);
    addToast('授業計画を作成しました。', 'success');
  };

  const updateActive = (patch: Partial<LessonPlan>) => {
    if (!active) return;
    setLessonPlans((prev) =>
      prev.map((p) =>
        p.id === active.id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      )
    );
  };

  const duplicateActive = () => {
    if (!active) return;
    const now = new Date().toISOString();
    const copy: LessonPlan = {
      ...active,
      id: `lp_${Date.now()}`,
      title: `${active.title} (コピー)`,
      createdAt: now,
      updatedAt: now,
    };
    setLessonPlans((prev) => [copy, ...prev]);
    setSelectedId(copy.id);
    addToast('授業計画を複製しました。', 'success');
  };

  const deleteActive = () => {
    if (!active) return;
    setLessonPlans((prev) => prev.filter((p) => p.id !== active.id));
    setSelectedId(null);
    addToast('授業計画を削除しました。', 'info');
  };

  const exportPdf = () => {
    if (!active) return;
    exportStructuredPdf({
      filename: `${active.title || '授業計画'}.pdf`,
      title: active.title || '授業計画',
      subtitle: `${active.subject || '教科未指定'} · ${active.grade} ${active.className} · ${active.date} (${active.durationMinutes}分)`,
      sections: [
        { heading: '学習目標', lines: [active.objectives || '未入力'] },
        { heading: '授業内容・展開', lines: [active.content || '未入力'] },
        { heading: '使用教材', lines: [active.materialsUsed || '未入力'] },
        { heading: '評価方法', lines: [active.evaluationMethod || '未入力'] },
        { heading: '授業後の振り返り', lines: [active.reflection || '未入力'] },
      ],
    });
    addToast('授業計画をPDF出力しました。', 'success');
  };

  const openInPresentation = () => {
    if (!active) return;
    setPresentationDeck({
      title: active.title,
      slides: [
        {
          id: `ps_1_${Date.now()}`,
          title: active.title,
          body: `${active.subject} / ${active.grade} ${active.className}（${active.durationMinutes}分）`,
          keyPoints: active.objectives.split('\n').filter(Boolean),
        },
        {
          id: `ps_2_${Date.now()}`,
          title: '本日の授業内容',
          body: active.content || '授業内容',
          keyPoints: active.materialsUsed ? [`使用教材: ${active.materialsUsed}`] : [],
        },
        {
          id: `ps_3_${Date.now()}`,
          title: 'まとめ・評価ポイント',
          body: active.evaluationMethod || '本日の学びを振り返りましょう。',
          keyPoints: [],
        },
      ],
    });
    setActivePage('presentation', active.title, 'プレゼン投影');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">授業計画（指導案）</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            テンプレートやAI補助を使って授業計画を作成し、そのままPDF出力やプレゼンモードへ連携できます。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActivePage('ai-assistant')}
            className="px-3.5 py-2 rounded-xl border border-[#4F6EF7]/40 text-[#4F6EF7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AIで授業案を作成
          </button>
          <button
            onClick={() => createPlan()}
            className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新規作成
          </button>
        </div>
      </div>

      {/* Templates */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[#64748B]">テンプレートから作成:</span>
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            onClick={() => createPlan(tpl)}
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#4F6EF7] text-xs font-medium cursor-pointer"
          >
            + {tpl.label}
          </button>
        ))}
      </div>

      {lessonPlans.length === 0 ? (
        <EmptyState
          title="授業計画がまだありません"
          description="上の「新規作成」またはテンプレートから作成するか、AIアシスタントで自動生成した指導案を保存できます。"
          actionLabel="標準テンプレートで作成"
          onAction={() => createPlan(TEMPLATES[0])}
          secondaryLabel="AIアシスタントを使う"
          onSecondaryAction={() => setActivePage('ai-assistant')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 h-fit">
            <h3 className="text-sm font-semibold">計画一覧 ({lessonPlans.length})</h3>
            {lessonPlans.map((lp) => (
              <div
                key={lp.id}
                onClick={() => setSelectedId(lp.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                  active?.id === lp.id
                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/5'
                    : 'border-[#E8ECF2] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="font-semibold text-xs truncate">{lp.title}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                  {lp.subject || '教科未設定'} · {lp.date}
                </div>
              </div>
            ))}
          </div>

          {active && (
            <div className="lg:col-span-3 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E8ECF2] dark:border-slate-800">
                <div className="text-xs text-[#64748B] flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5 text-[#16A36A]" />
                  入力内容は自動保存されます
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={openInPresentation}
                    className="px-3 py-1.5 rounded-xl bg-[#4F6EF7]/10 text-[#4F6EF7] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    スライド投影
                  </button>
                  <button
                    onClick={duplicateActive}
                    className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    コピー
                  </button>
                  <button
                    onClick={exportPdf}
                    className="px-3 py-1.5 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    PDF出力
                  </button>
                  <button
                    onClick={deleteActive}
                    className="p-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-[#E05252] cursor-pointer"
                    title="削除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-[#64748B] mb-1">授業名</label>
                  <input
                    type="text"
                    value={active.title}
                    onChange={(e) => updateActive({ title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">教科</label>
                  <input
                    type="text"
                    value={active.subject}
                    onChange={(e) => updateActive({ subject: e.target.value })}
                    placeholder="例: 物理基礎"
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">学年</label>
                  <input
                    type="text"
                    value={active.grade}
                    onChange={(e) => updateActive({ grade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">クラス</label>
                  <input
                    type="text"
                    value={active.className}
                    onChange={(e) => updateActive({ className: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">授業日</label>
                  <input
                    type="date"
                    value={active.date}
                    onChange={(e) => updateActive({ date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">授業時間（分）</label>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={active.durationMinutes}
                    onChange={(e) => updateActive({ durationMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">使用教材</label>
                  <input
                    type="text"
                    value={active.materialsUsed}
                    onChange={(e) => updateActive({ materialsUsed: e.target.value })}
                    placeholder="教科書P.42、配布プリント等"
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">学習目標</label>
                <textarea
                  rows={3}
                  value={active.objectives}
                  onChange={(e) => updateActive({ objectives: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">授業内容（導入・展開・まとめ）</label>
                <textarea
                  rows={5}
                  value={active.content}
                  onChange={(e) => updateActive({ content: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">評価方法</label>
                  <textarea
                    rows={3}
                    value={active.evaluationMethod}
                    onChange={(e) => updateActive({ evaluationMethod: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">授業後の振り返り</label>
                  <textarea
                    rows={3}
                    value={active.reflection}
                    onChange={(e) => updateActive({ reflection: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
