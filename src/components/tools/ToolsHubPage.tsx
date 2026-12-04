import React from 'react';
import {
  Timer,
  Shuffle,
  UsersRound,
  Disc3,
  Dices,
  Volume2,
  PenTool,
  BarChart3,
  Star,
  ArrowRight,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { PageId } from '../../types/classflow';

const TOOLS: {
  id: PageId;
  name: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'tool-timer',
    name: '授業タイマー',
    desc: 'カウントダウン・ストップウォッチ・1〜50分プリセット・全画面・色変化・終了チャイムに対応。',
    icon: Timer,
  },
  {
    id: 'tool-picker',
    name: 'ランダム指名',
    desc: 'クラス名簿やCSVから生徒を抽選。指名済み除外・リセット・履歴・名前非表示機能付き。',
    icon: Shuffle,
  },
  {
    id: 'tool-groups',
    name: 'グループ分け',
    desc: '人数またはグループ数で自動編成。手動メンバー移動・グループ名編集・保存・印刷に対応。',
    icon: UsersRound,
  },
  {
    id: 'tool-wheel',
    name: 'ルーレット',
    desc: '名前・テーマ・数字・自由入力のルーレット。当選除外・履歴・効果音ON/OFFに対応。',
    icon: Disc3,
  },
  {
    id: 'tool-dice',
    name: 'サイコロ',
    desc: '6面・10面・20面ダイスを複数同時に振って合計値を自動計算します。',
    icon: Dices,
  },
  {
    id: 'tool-sound',
    name: '騒音メーター',
    desc: 'マイク入力で教室の音量を3段階可視化。音声の録音・保存・外部送信は行いません。',
    icon: Volume2,
  },
  {
    id: 'tool-whiteboard',
    name: 'ホワイトボード',
    desc: 'ペン・図形・矢印・テキスト・画像挿入・Undo/Redo・PNG保存。タッチとApple Pencil対応。',
    icon: PenTool,
  },
  {
    id: 'tool-poll',
    name: 'リアルタイム投票',
    desc: 'QRコードと参加URLを発行し、登録不要の生徒端末から回答を即時集計（棒・円グラフ）。',
    icon: BarChart3,
  },
];

export const ToolsHubPage: React.FC = () => {
  const { setActivePage, favorites, toggleFavorite } = useClassFlow();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172033] dark:text-white">授業支援ツール</h2>
        <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
          アカウント登録なしで、教室のプロジェクターやiPadからすぐに起動して使えます。星ボタンでダッシュボードにお気に入り登録できます。
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isFav = favorites.includes(tool.id);
          return (
            <div
              key={tool.id}
              className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-[#4F6EF7]/50 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#4F6EF7]/10 text-[#4F6EF7] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <button
                    onClick={() => toggleFavorite(tool.id)}
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${
                      isFav
                        ? 'text-[#E8A23A] bg-[#E8A23A]/10'
                        : 'text-[#94A3B8] hover:text-[#E8A23A] hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    aria-label={isFav ? 'お気に入り解除' : 'お気に入り登録'}
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#172033] dark:text-slate-100">
                  {tool.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  {tool.desc}
                </p>
              </div>

              <button
                onClick={() => setActivePage(tool.id, tool.name, '授業ツール')}
                className="w-full py-2.5 px-4 rounded-xl bg-[#F7F8FA] dark:bg-slate-800 hover:bg-[#4F6EF7] hover:text-white text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                開く
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
