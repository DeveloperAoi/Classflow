import React, { useEffect, useState } from 'react';
import {
  MonitorPlay,
  Timer,
  Shuffle,
  ListChecks,
  Grid3X3,
  UsersRound,
  BookOpen,
  FolderOpen,
  Star,
  Clock,
  ArrowRight,
  CalendarDays,
  Megaphone,
  Disc3,
  Dices,
  Volume2,
  PenTool,
  BarChart3,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { PageId, WeekdayKey } from '../../types/classflow';
import { getTimeGreeting } from '../../utils/i18n';
import { EmptyState } from '../ui/EmptyState';

interface ToolMeta {
  id: PageId;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}

const TOOL_CATALOG: ToolMeta[] = [
  { id: 'tool-timer', label: 'タイマー', desc: 'カウントダウン・ストップウォッチ', icon: Timer },
  { id: 'tool-picker', label: 'ランダム指名', desc: '登録名簿やCSVから抽選', icon: Shuffle },
  { id: 'tool-groups', label: 'グループ分け', desc: '人数・グループ数で自動編成', icon: UsersRound },
  { id: 'tool-wheel', label: 'ルーレット', desc: '名前・テーマ・数字の抽選', icon: Disc3 },
  { id: 'tool-dice', label: 'サイコロ', desc: '6面・10面・20面ダイス', icon: Dices },
  { id: 'tool-sound', label: '騒音メーター', desc: '教室の音量をリアルタイム表示', icon: Volume2 },
  { id: 'tool-whiteboard', label: 'ホワイトボード', desc: 'ペン・図形・画像・PNG保存', icon: PenTool },
  { id: 'tool-poll', label: 'リアルタイム投票', desc: 'QRコードで即時集計', icon: BarChart3 },
];

const QUICK_ACTIONS: { id: PageId; label: string; sub: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'presentation', label: '授業を開始', sub: 'プレゼン画面を開く', icon: MonitorPlay },
  { id: 'tool-timer', label: 'タイマーを起動', sub: '授業・演習の時間計測', icon: Timer },
  { id: 'tool-picker', label: 'ランダム指名', sub: '生徒を公平に抽選', icon: Shuffle },
  { id: 'quizzes', label: 'クイズを作成', sub: '自動採点テストを構築', icon: ListChecks },
  { id: 'seating', label: '座席表を開く', sub: '配置変更と席替え', icon: Grid3X3 },
  { id: 'tool-groups', label: 'グループ分け', sub: '班編成とメンバー調整', icon: UsersRound },
  { id: 'lesson-planner', label: '授業計画を作成', sub: '指導案と振り返り', icon: BookOpen },
  { id: 'materials', label: '教材を追加', sub: 'プリントや資料を整理', icon: FolderOpen },
];

function getTodayWeekdayKey(): WeekdayKey {
  const day = new Date().getDay();
  const map: Record<number, WeekdayKey> = {
    0: 'mon',
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
    6: 'sat',
  };
  return map[day];
}

function getMinutesDiffFromNow(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const now = new Date();
  const target = h * 60 + m;
  const current = now.getHours() * 60 + now.getMinutes();
  return target - current;
}

export const DashboardPage: React.FC = () => {
  const {
    profile,
    settings,
    setActivePage,
    favorites,
    toggleFavorite,
    recentActivities,
    timetableEntries,
    periodSlots,
    classes,
    students,
    assignments,
    quizzes,
  } = useClassFlow();

  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const greeting = getTimeGreeting(settings.language);
  const todayKey = getTodayWeekdayKey();
  const isSunday = new Date().getDay() === 0;

  const todaysLessons = isSunday
    ? []
    : timetableEntries
        .filter((e) => e.day === todayKey)
        .sort((a, b) => a.period - b.period)
        .map((entry) => {
          const slot = periodSlots.find((s) => s.period === entry.period);
          return { entry, slot };
        });

  const favoriteItems = TOOL_CATALOG.filter((item) => favorites.includes(item.id));

  return (
    <div className="space-y-8">
      {/* Welcome & Workspace Summary */}
      <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            {new Date().toLocaleDateString('ja-JP', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}
            <span className="mx-2" aria-hidden="true">·</span>
            <span>ローカル保存 ＋ サーバー共有モード</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-white text-balance">
            {profile.displayName ? `${profile.displayName}、${greeting.headline}` : greeting.headline}
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400">{greeting.subline}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="px-4 py-3 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs text-[#64748B] dark:text-slate-400">登録クラス</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums">{classes.length}</div>
          </div>
          <div className="px-4 py-3 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs text-[#64748B] dark:text-slate-400">登録生徒</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums">{students.length}</div>
          </div>
          <div className="px-4 py-3 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs text-[#64748B] dark:text-slate-400">課題</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums">{assignments.length}</div>
          </div>
          <div className="px-4 py-3 rounded-xl bg-[#F7F8FA] dark:bg-slate-800/70 border border-[#E8ECF2] dark:border-slate-800">
            <div className="text-xs text-[#64748B] dark:text-slate-400">クイズ</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums">{quizzes.length}</div>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#172033] dark:text-slate-100">クイックアクション</h3>
          <button
            onClick={() => setActivePage('tools-hub')}
            className="text-xs font-medium text-[#4F6EF7] hover:underline flex items-center gap-1 cursor-pointer"
          >
            すべての授業ツールを見る
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => setActivePage(action.id, action.label, 'クイック起動')}
                className="group text-left rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#4F6EF7]/50 hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-[#4F6EF7]/10 text-[#4F6EF7] flex items-center justify-center group-hover:bg-[#4F6EF7] group-hover:text-white transition-colors">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="mt-3 font-semibold text-sm text-[#172033] dark:text-slate-100">
                  {action.label}
                </div>
                <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 truncate">
                  {action.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Schedule */}
        <section className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#4F6EF7]" />
              <h3 className="text-base font-semibold">今日の時間割</h3>
            </div>
            <button
              onClick={() => setActivePage('timetable')}
              className="text-xs font-medium text-[#4F6EF7] hover:underline cursor-pointer"
            >
              時間割を編集
            </button>
          </div>

          {todaysLessons.length === 0 ? (
            <EmptyState
              title={isSunday ? '本日は日曜日です' : '今日の授業予定はまだ登録されていません'}
              description="時間割管理ページから曜日と時限ごとの担当教科・クラス・教室を登録すると、ここに授業開始までのカウントダウン付きで表示されます。"
              actionLabel="時間割を登録する"
              onAction={() => setActivePage('timetable')}
            />
          ) : (
            <div className="divide-y divide-[#E8ECF2] dark:divide-slate-800">
              {todaysLessons.map(({ entry, slot }) => {
                const startDiff = slot ? getMinutesDiffFromNow(slot.startTime) : null;
                const endDiff = slot ? getMinutesDiffFromNow(slot.endTime) : null;
                let statusText = '';
                let statusTone = 'text-[#64748B] dark:text-slate-400';
                if (startDiff !== null && endDiff !== null) {
                  if (startDiff > 0) {
                    statusText = `開始まであと ${startDiff}分`;
                    statusTone = startDiff <= 15 ? 'text-[#4F6EF7] font-semibold' : 'text-[#64748B] dark:text-slate-400';
                  } else if (endDiff >= 0) {
                    statusText = `授業中（残り ${endDiff}分）`;
                    statusTone = 'text-[#16A36A] font-semibold';
                  } else {
                    statusText = '終了';
                  }
                }

                return (
                  <div key={entry.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 text-center shrink-0">
                        <div className="text-xs font-semibold text-[#4F6EF7]">{entry.period}限</div>
                        {slot && (
                          <div className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                            {slot.startTime}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#172033] dark:text-slate-100 truncate">
                          {entry.subject}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span>{entry.className || 'クラス未指定'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.room || '教室未指定'}</span>
                          {slot && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {slot.startTime}–{slot.endTime}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className={`text-xs font-mono tabular-nums ${statusTone}`}>{statusText}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Favorites + Announcements */}
        <div className="space-y-6">
          {/* Favorites */}
          <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-[#E8A23A]" />
                <h3 className="text-base font-semibold">お気に入りツール</h3>
              </div>
              <button
                onClick={() => setActivePage('tools-hub')}
                className="text-xs text-[#64748B] hover:text-[#172033] dark:hover:text-white cursor-pointer"
              >
                追加・管理
              </button>
            </div>
            {favoriteItems.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                授業ツール一覧の星ボタンからよく使うツールを登録できます。
              </p>
            ) : (
              <div className="space-y-2">
                {favoriteItems.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <div
                      key={tool.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-800 hover:bg-[#F7F8FA] dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <button
                        onClick={() => setActivePage(tool.id, tool.label, 'お気に入り')}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <Icon className="w-4 h-4 text-[#4F6EF7] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{tool.label}</div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                            {tool.desc}
                          </div>
                        </div>
                      </button>
                      <button
                        onClick={() => toggleFavorite(tool.id)}
                        className="p-1.5 rounded-lg text-[#E8A23A] hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        aria-label={`${tool.label}をお気に入りから外す`}
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Announcements */}
          <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#4F6EF7]" />
              <h3 className="text-base font-semibold">ClassFlowからのお知らせ</h3>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              <div className="pb-3 border-b border-[#E8ECF2] dark:border-slate-800">
                <div className="font-semibold text-[#172033] dark:text-slate-200">
                  登録不要・ブラウザ保存モードで稼働中
                </div>
                <p className="mt-1">
                  クラス名簿や授業計画はブラウザに保存されます。別端末への引き継ぎには「設定 → JSONバックアップ」をご活用ください。
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#172033] dark:text-slate-200">
                  QRコードで生徒とリアルタイム連携
                </div>
                <p className="mt-1">
                  リアルタイム投票・テスト・課題提出ボックスを公開すると、生徒は登録不要ですぐに参加できます。
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Recent Activities */}
      <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#4F6EF7]" />
          <h3 className="text-base font-semibold">最近のアクティビティ</h3>
        </div>
        {recentActivities.length === 0 ? (
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            まだ操作履歴はありません。授業ツールやクラス管理を開くと、最近使った項目がここに表示されます。
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentActivities.slice(0, 6).map((act) => (
              <button
                key={act.id}
                onClick={() => setActivePage(act.pageId)}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E8ECF2] dark:border-slate-800 hover:border-[#4F6EF7]/40 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{act.title}</div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    {act.category}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(act.timestamp).toLocaleTimeString('ja-JP', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
