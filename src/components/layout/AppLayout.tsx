import React, { useState } from 'react';
import {
  LayoutDashboard,
  Wrench,
  Users,
  Grid3X3,
  ClipboardCheck,
  CalendarDays,
  FileCheck2,
  ListChecks,
  FolderOpen,
  Sparkles,
  BookOpen,
  MonitorPlay,
  Calendar,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Sun,
  Moon,
  Download,
  QrCode,
  WifiOff,
  ChevronRight,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { PageId } from '../../types/classflow';
import { t } from '../../utils/i18n';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

interface NavItem {
  id: PageId;
  labelKey: Parameters<typeof t>[1];
  icon: React.FC<{ className?: string }>;
  group: 'main' | 'manage' | 'teach';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard, group: 'main' },
  { id: 'tools-hub', labelKey: 'tools', icon: Wrench, group: 'main' },
  { id: 'classes', labelKey: 'classes', icon: Users, group: 'manage' },
  { id: 'seating', labelKey: 'seating', icon: Grid3X3, group: 'manage' },
  { id: 'attendance', labelKey: 'attendance', icon: ClipboardCheck, group: 'manage' },
  { id: 'timetable', labelKey: 'timetable', icon: CalendarDays, group: 'manage' },
  { id: 'assignments', labelKey: 'assignments', icon: FileCheck2, group: 'manage' },
  { id: 'quizzes', labelKey: 'quizzes', icon: ListChecks, group: 'teach' },
  { id: 'materials', labelKey: 'materials', icon: FolderOpen, group: 'teach' },
  { id: 'lesson-planner', labelKey: 'lessonPlanner', icon: BookOpen, group: 'teach' },
  { id: 'presentation', labelKey: 'presentation', icon: MonitorPlay, group: 'teach' },
  { id: 'calendar', labelKey: 'calendar', icon: Calendar, group: 'teach' },
  { id: 'ai-assistant', labelKey: 'aiAssistant', icon: Sparkles, group: 'teach' },
  { id: 'settings', labelKey: 'settings', icon: Settings, group: 'teach' },
];

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'ダッシュボード',
  'tools-hub': '授業ツール',
  'tool-timer': '授業タイマー',
  'tool-picker': 'ランダム指名',
  'tool-groups': 'グループ分け',
  'tool-wheel': 'ルーレット',
  'tool-dice': 'サイコロ',
  'tool-sound': '騒音メーター',
  'tool-whiteboard': 'ホワイトボード',
  'tool-poll': 'リアルタイム投票',
  classes: 'クラス管理・生徒管理',
  seating: '座席表メーカー',
  attendance: '出席管理',
  timetable: '時間割管理',
  assignments: '課題管理',
  quizzes: 'テスト・クイズ作成',
  materials: '教材ライブラリ',
  'ai-assistant': 'AIアシスタント',
  'lesson-planner': '授業計画',
  presentation: 'プレゼンテーションモード',
  calendar: 'カレンダー',
  settings: '設定',
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activePage, setActivePage, settings, updateSettings, setStudentJoinTarget, addToast } = useClassFlow();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinType, setJoinType] = useState<'poll' | 'quiz' | 'assignment'>('poll');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [showIOSInstall, setShowIOSInstall] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const collapsed = settings.sidebarCollapsed;
  const isToolSubpage = activePage.startsWith('tool-');

  const handleNavClick = (id: PageId, label: string) => {
    setActivePage(id, label, 'ナビゲーション');
    setMobileMenuOpen(false);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (cleaned.length < 4) {
      addToast('4文字以上の参加コードを入力してください。', 'warning');
      return;
    }
    setJoinModalOpen(false);
    setJoinCodeInput('');
    setStudentJoinTarget({ type: joinType, code: cleaned });
  };

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          activePage === item.id || (item.id === 'tools-hub' && isToolSubpage);
        const label = t(settings.language, item.labelKey);

        return (
          <button
            key={item.id}
            onClick={() => handleNavClick(item.id, label)}
            title={collapsed && !isMobile ? label : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isActive
                ? 'bg-[#4F6EF7]/10 text-[#4F6EF7] dark:bg-[#4F6EF7]/20 dark:text-[#7B93FA]'
                : 'text-[#64748B] dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-slate-100'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900/95 transition-[width] duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#E8ECF2] dark:border-slate-800">
          <button
            onClick={() => setActivePage('dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <img src="/icon.svg" alt="ClassFlow" className="w-8 h-8 rounded-lg shrink-0" />
            {!collapsed && (
              <span className="text-lg font-bold tracking-tight text-[#172033] dark:text-white whitespace-nowrap">
                ClassFlow
              </span>
            )}
          </button>
          <button
            onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={collapsed ? 'サイドバーを展開' : 'サイドバーを折りたたむ'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {renderNavLinks(false)}

        <div className="p-3 border-t border-[#E8ECF2] dark:border-slate-800">
          {!collapsed ? (
            <button
              onClick={() => setJoinModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 text-[#4F6EF7]" />
              生徒としてコード参加
            </button>
          ) : (
            <button
              onClick={() => setJoinModalOpen(true)}
              title="生徒としてコード参加"
              className="w-full flex items-center justify-center p-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-[#4F6EF7] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-[#E8ECF2] dark:border-slate-800 z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#E8ECF2] dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <img src="/icon.svg" alt="ClassFlow" className="w-8 h-8 rounded-lg" />
                <span className="text-lg font-bold tracking-tight">ClassFlow</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="メニューを閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="p-3 border-t border-[#E8ECF2] dark:border-slate-800">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setJoinModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#64748B] dark:text-slate-300"
              >
                <QrCode className="w-4 h-4 text-[#4F6EF7]" />
                生徒としてコード参加
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 border-b border-[#E8ECF2] dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="ナビゲーションを開く"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              {isToolSubpage && (
                <>
                  <button
                    onClick={() => setActivePage('tools-hub')}
                    className="text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    授業ツール
                  </button>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </>
              )}
              <h1 className="font-semibold text-base text-[#172033] dark:text-slate-100 truncate">
                {PAGE_TITLES[activePage]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isInstalled && isInstallable && (
              <button
                onClick={install}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4F6EF7]/10 text-[#4F6EF7] hover:bg-[#4F6EF7]/15 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                アプリをインストール
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                onClick={() => setShowIOSInstall(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#64748B] dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                ホーム画面に追加
              </button>
            )}

            <button
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="p-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="ダークモード切替"
              title={settings.theme === 'dark' ? 'ライトモードに切替' : 'ダークモードに切替'}
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setActivePage('presentation', 'プレゼンテーションモード', '授業支援')}
              className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">授業スライド表示</span>
              <span className="sm:hidden">投影</span>
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="bg-[#E8A23A]/15 border-b border-[#E8A23A]/30 px-4 py-2 text-xs text-[#92580A] dark:text-[#FBBF24] flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              オフラインモード — ローカル保存データやタイマー・指名ツールは利用できます。リアルタイム投票・クイズ配信・AI機能にはインターネット接続が必要です。
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Student Join Code Modal */}
      {joinModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleJoinSubmit}
            className="w-full max-w-md rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">生徒用参加ページを開く</h2>
              <button
                type="button"
                onClick={() => setJoinModalOpen(false)}
                className="p-1 rounded-lg text-[#94A3B8] hover:text-[#172033] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              先生から共有された6桁の参加コードを入力すると、アカウント登録なしで投票・クイズ・課題提出に参加できます。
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
                  onClick={() => setJoinType(item.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    joinType === item.id
                      ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                      : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
                参加コード
              </label>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="例: AB12CD"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono text-base tracking-widest uppercase"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setJoinModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-sm text-[#64748B] cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-medium cursor-pointer"
              >
                参加する
              </button>
            </div>
          </form>
        </div>
      )}

      {/* iOS PWA Install Modal */}
      {showIOSInstall && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-base font-semibold">iPhone / iPad のホーム画面に追加</h3>
            <ol className="mt-3 space-y-2 text-sm text-[#64748B] dark:text-slate-300 list-decimal list-inside">
              <li>Safari の下部（または上部）の「共有」ボタンをタップします。</li>
              <li>下にスクロールして「ホーム画面に追加」をタップします。</li>
            </ol>
            <button
              onClick={() => setShowIOSInstall(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
