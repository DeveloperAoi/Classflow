import React from 'react';
import { X, ShieldCheck, FileText } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ mode, onClose }) => {
  if (!mode) return null;
  const isPrivacy = mode === 'privacy';

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8ECF2] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            {isPrivacy ? (
              <ShieldCheck className="w-5 h-5 text-[#4F6EF7]" />
            ) : (
              <FileText className="w-5 h-5 text-[#4F6EF7]" />
            )}
            <h2 className="text-base font-semibold text-[#172033] dark:text-slate-100">
              {isPrivacy ? 'プライバシーポリシー' : '利用規約'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#172033] dark:hover:text-white"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto text-sm text-[#64748B] dark:text-slate-300 space-y-4 leading-relaxed">
          {isPrivacy ? (
            <>
              <p>
                ClassFlowは、学校現場での安全かつ安心な利用を最優先に設計されています。
              </p>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">1. ローカル保存データの取り扱い</h3>
                <p>
                  クラス情報、生徒名簿、出席記録、座席表、時間割、授業計画、教材ライブラリなどの管理データは、ご利用のブラウザ内（localStorage および IndexedDB）にのみ保存され、外部クラウドデータベースへ自動送信されることはありません。
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">2. リアルタイム共有機能と公開範囲</h3>
                <p>
                  教室投票・ライブテスト・課題提出ボックスを公開した場合のみ、そのセッションの設問と提出内容が一時的にアプリケーションサーバーのメモリ上で共有されます。他クラスの名簿や出席情報が公開されることはありません。
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">3. マイク入力（騒音メーター）について</h3>
                <p>
                  騒音メーター機能はブラウザ内の Web Audio API を用いてリアルタイムに音量の大きさのみを計測します。音声の録音、保存、サーバーへの送信は一切行いません。
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">4. AI機能への入力に関する注意</h3>
                <p>
                  AI授業アシスタントを利用する際は、生徒の氏名や個人が特定できる情報を入力しないようご注意ください。
                </p>
              </div>
            </>
          ) : (
            <>
              <p>
                本規約は、教育支援プラットフォーム「ClassFlow」の利用条件を定めるものです。
              </p>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">1. 無償提供と利用範囲</h3>
                <p>
                  ClassFlowの基本機能および管理機能は教育機関・教員・講師・生徒向けに無料で提供されます。有料プランへの強制誘導や操作を妨げる広告表示は行いません。
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">2. AI生成物の確認義務</h3>
                <p>
                  AIアシスタントが生成する授業案・問題・解説には誤りが含まれる場合があります。授業やテストで使用する前に、必ず先生ご自身で内容の正確性を確認してください。
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#172033] dark:text-slate-100 mb-1">3. バックアップとデータ管理</h3>
                <p>
                  ローカル保存データはブラウザのキャッシュ消去等により失われる可能性があります。設定画面の「JSONバックアップ」および「CSVエクスポート」機能を用いて定期的な保存を推奨します。
                </p>
              </div>
            </>
          )}
        </div>
        <div className="px-6 py-4 border-t border-[#E8ECF2] dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium hover:bg-[#3F5EE6] cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
