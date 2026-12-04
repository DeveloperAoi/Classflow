import React, { useRef, useState } from 'react';
import {
  User,
  Moon,
  Sun,
  Globe,
  Bell,
  Volume2,
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  FileText,
  Smartphone,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { downloadCSV } from '../../utils/csv';
import { ConfirmModal } from '../ui/ConfirmModal';
import { LegalModal } from '../ui/LegalModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    updateProfile,
    settings,
    updateSettings,
    classes,
    students,
    attendanceRecords,
    timetableEntries,
    exportBackupJson,
    importBackupJson,
    resetWorkspaceData,
    addToast,
  } = useClassFlow();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ isLocalAccountCreated: true });
    addToast('プロフィール設定を保存しました。', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importBackupJson(text);
    e.target.value = '';
  };

  const handleExportStudentsCsv = () => {
    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    downloadCSV(
      `classflow-students-${new Date().toISOString().slice(0, 10)}.csv`,
      ['出席番号', '氏名', 'クラス', 'メモ'],
      students.map((s) => [s.attendanceNumber, s.name, classMap.get(s.classId) || '', s.note || ''])
    );
    addToast('生徒一覧をCSVで書き出しました。', 'success');
  };

  const handleExportAttendanceCsv = () => {
    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const studentMap = new Map(students.map((s) => [s.id, s]));
    downloadCSV(
      `classflow-attendance-${new Date().toISOString().slice(0, 10)}.csv`,
      ['日付', 'クラス', '出席番号', '氏名', 'ステータス', 'メモ'],
      attendanceRecords.map((r) => {
        const st = studentMap.get(r.studentId);
        return [
          r.date,
          classMap.get(r.classId) || '',
          st?.attendanceNumber ?? '',
          st?.name ?? '',
          r.status,
          r.memo || '',
        ];
      })
    );
    addToast('出席履歴をCSVで書き出しました。', 'success');
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Profile & Local Account */}
      <form
        onSubmit={handleProfileSave}
        className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-[#4F6EF7]" />
            <h2 className="text-base font-semibold">プロフィール・アカウント管理</h2>
          </div>
          <span className="text-xs text-[#64748B] dark:text-slate-400">
            {profile.isLocalAccountCreated ? 'ローカルプロフィール保存済み' : 'ゲスト利用中（登録不要）'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1">
              表示名（ダッシュボード挨拶等）
            </label>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value })}
              placeholder="例: 山田先生"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1">
              学校・所属（任意）
            </label>
            <input
              type="text"
              value={profile.schoolName}
              onChange={(e) => updateProfile({ schoolName: e.target.value })}
              placeholder="例: ○○高等学校"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-400 mb-1">
              主な担当教科
            </label>
            <input
              type="text"
              value={profile.subjectSpecialty}
              onChange={(e) => updateProfile({ subjectSpecialty: e.target.value })}
              placeholder="例: 数学・情報"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-medium cursor-pointer"
          >
            プロフィールを保存
          </button>
        </div>
      </form>

      {/* Theme, Language, Notifications */}
      <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h2 className="text-base font-semibold">表示・言語・サウンド設定</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800">
            <div className="flex items-center gap-3">
              {settings.theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#4F6EF7]" />
              ) : (
                <Sun className="w-4 h-4 text-[#E8A23A]" />
              )}
              <div>
                <div className="text-sm font-medium">テーマ設定</div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">
                  {settings.theme === 'dark' ? 'ダークモード' : 'ライトモード'}
                </div>
              </div>
            </div>
            <button
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="px-3 py-1.5 rounded-lg bg-[#4F6EF7]/10 text-[#4F6EF7] text-xs font-semibold cursor-pointer"
            >
              切替
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Globe className="w-4 h-4 text-[#4F6EF7]" />
              <div>
                <div className="text-sm font-medium">言語 / Language</div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">日本語（標準）/ English対応</div>
              </div>
            </div>
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as 'ja' | 'en' })}
              className="px-2.5 py-1.5 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ja">日本語</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-[#4F6EF7]" />
              <div>
                <div className="text-sm font-medium">通知表示</div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">操作完了トーストを表示</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) => updateSettings({ notificationsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#4F6EF7]"
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Volume2 className="w-4 h-4 text-[#4F6EF7]" />
              <div>
                <div className="text-sm font-medium">ツール効果音</div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">タイマー・ルーレットの通知音</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.soundEffectsEnabled}
              onChange={(e) => updateSettings({ soundEffectsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#4F6EF7]"
            />
          </div>
        </div>
      </section>

      {/* Data Management, Backup, CSV Export */}
      <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold">データ管理・バックアップ・CSV出力</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
            データはブラウザ内に保存されています。別端末への移行や定期保存にはJSONバックアップをご利用ください。
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportBackupJson}
            className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSONバックアップを書き出す
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            JSONバックアップから復元
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />

          <button
            onClick={handleExportStudentsCsv}
            disabled={students.length === 0}
            className="px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            生徒名簿CSV ({students.length})
          </button>

          <button
            onClick={handleExportAttendanceCsv}
            disabled={attendanceRecords.length === 0}
            className="px-4 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            出席履歴CSV ({attendanceRecords.length})
          </button>
        </div>

        <div className="pt-4 border-t border-[#E8ECF2] dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            現在の保存件数: クラス {classes.length} · 生徒 {students.length} · 時間割コマ {timetableEntries.length}
          </div>
          <button
            onClick={() => setConfirmResetOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-[#E05252]/40 text-[#E05252] hover:bg-[#E05252]/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            すべてのローカルデータを削除
          </button>
        </div>
      </section>

      {/* PWA & Legal */}
      <section className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Smartphone className="w-5 h-5 text-[#4F6EF7]" />
          <div>
            <div className="text-sm font-semibold">PWA アプリインストール</div>
            <div className="text-xs text-[#64748B] dark:text-slate-400">
              {isInstalled
                ? '現在インストール済みアプリとして動作しています。'
                : isInstallable
                ? 'ホーム画面やデスクトップに追加してアプリとして起動できます。'
                : isIOS
                ? 'Safari の「共有 → ホーム画面に追加」からインストールできます。'
                : '対応ブラウザではアドレスバーまたはメニューからインストールできます。'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="px-3.5 py-2 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold cursor-pointer"
            >
              インストール
            </button>
          )}
          <button
            onClick={() => setLegalModal('privacy')}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A36A]" />
            プライバシーポリシー
          </button>
          <button
            onClick={() => setLegalModal('terms')}
            className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#64748B]" />
            利用規約
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        title="すべてのデータを削除しますか？"
        description="ブラウザ内に保存されたクラス・生徒・出席・時間割・課題・クイズ・教材ファイル・授業計画がすべて完全に削除されます。必要な場合は先にJSONバックアップを行ってください。"
        confirmLabel="完全に削除する"
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetWorkspaceData();
        }}
      />

      <LegalModal mode={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
};
