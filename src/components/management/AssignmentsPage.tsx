import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  Share2,
  X,
} from 'lucide-react';
import { generateSecret, generateShortCode, useClassFlow } from '../../context/ClassFlowContext';
import { Assignment, AssignmentSubmission } from '../../types/classflow';
import { EmptyState } from '../ui/EmptyState';
import { QRCodeCard } from '../ui/QRCodeCard';

export const AssignmentsPage: React.FC = () => {
  const { classes, students, assignments, setAssignments, setStudentJoinTarget, addToast } = useClassFlow();

  const [selectedId, setSelectedId] = useState<string | null>(() => assignments[0]?.id || null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState(() => classes[0]?.id || '');
  const [attachmentName, setAttachmentName] = useState<string | undefined>();
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | undefined>();

  // Live submissions
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const active = assignments.find((a) => a.id === selectedId) || assignments[0] || null;

  const fetchSubmissions = async (asg: Assignment) => {
    setLoadingSubs(true);
    try {
      const res = await fetch(`/api/rooms/assignments/${asg.shareCode}/submissions`, {
        headers: { 'X-Teacher-Secret': asg.teacherSecret },
      });
      if (res.ok) {
        const data = await res.json();
        setSubmissions(data.submissions || []);
      } else {
        setSubmissions([]);
      }
    } catch {
      setSubmissions([]);
    } finally {
      setLoadingSubs(false);
    }
  };

  useEffect(() => {
    if (!active) {
      setSubmissions([]);
      return;
    }
    fetchSubmissions(active);
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws?roomType=assignment&code=${active.shareCode}`);
    ws.onmessage = () => {
      fetchSubmissions(active);
    };
    return () => ws.close();
  }, [active?.id, active?.shareCode]);

  const openModal = (asg?: Assignment) => {
    if (asg) {
      setEditing(asg);
      setTitle(asg.title);
      setDescription(asg.description);
      setDueDate(asg.dueDate);
      setClassId(asg.classId);
      setAttachmentName(asg.attachmentName);
      setAttachmentDataUrl(asg.attachmentDataUrl);
    } else {
      setEditing(null);
      setTitle('');
      setDescription('');
      setDueDate(new Date().toISOString().slice(0, 10));
      setClassId(classes[0]?.id || '');
      setAttachmentName(undefined);
      setAttachmentDataUrl(undefined);
    }
    setModalOpen(true);
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      addToast('添付ファイルは2MB以下にしてください。', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentName(file.name);
      setAttachmentDataUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const publishAssignmentToRoom = async (asg: Assignment) => {
    const res = await fetch('/api/rooms/assignments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: asg.shareCode,
        teacherSecret: asg.teacherSecret,
        assignmentId: asg.id,
        title: asg.title,
        description: asg.description,
        dueDate: asg.dueDate,
        className: asg.className,
      }),
    });
    return res.ok;
  };

  const saveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      addToast('課題タイトルを入力してください。', 'warning');
      return;
    }
    const cls = classes.find((c) => c.id === classId);
    const now = new Date().toISOString();

    if (editing) {
      const updated: Assignment = {
        ...editing,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        classId,
        className: cls?.name || '全クラス共通',
        attachmentName,
        attachmentDataUrl,
        updatedAt: now,
      };
      setAssignments((prev) => prev.map((a) => (a.id === editing.id ? updated : a)));
      await publishAssignmentToRoom(updated);
      addToast('課題を更新しました。', 'success');
    } else {
      const created: Assignment = {
        id: `asg_${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        classId,
        className: cls?.name || '全クラス共通',
        attachmentName,
        attachmentDataUrl,
        shareCode: generateShortCode(6),
        teacherSecret: generateSecret(),
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      };
      setAssignments((prev) => [created, ...prev]);
      setSelectedId(created.id);
      await publishAssignmentToRoom(created);
      addToast('課題を作成し、提出受付を開始しました。', 'success');
    }
    setModalOpen(false);
  };

  const deleteAssignment = (id: string) => {
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    if (selectedId === id) setSelectedId(null);
    addToast('課題を削除しました。', 'info');
  };

  const targetClassStudents = active
    ? students
        .filter((s) => s.classId === active.classId)
        .sort((a, b) => a.attendanceNumber - b.attendanceNumber)
    : [];

  const submittedNames = new Set(submissions.map((s) => s.studentName.trim()));
  const unsubmittedStudents = targetClassStudents.filter((st) => !submittedNames.has(st.name.trim()));

  const joinUrl =
    active && typeof window !== 'undefined'
      ? `${window.location.origin}/?join=assignment:${active.shareCode}`
      : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">課題管理・提出ボックス</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            課題を作成すると提出用URLとQRコードが発行され、生徒がファイルや文章を直接提出できます。
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          課題を作成
        </button>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title="まだ課題が作成されていません"
          description="「課題を作成」から課題タイトルと提出期限を設定すると、生徒がスマートフォンやPCから提出できる専用ページが開設されます。"
          actionLabel="最初の課題を作成"
          onAction={() => openModal()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Assignment List */}
          <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-semibold">課題一覧 ({assignments.length})</h3>
            <div className="space-y-2.5">
              {assignments.map((a) => {
                const isSelected = active?.id === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#4F6EF7] bg-[#4F6EF7]/5'
                        : 'border-[#E8ECF2] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{a.title}</div>
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {a.className} · 期限 {a.dueDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openModal(a)}
                          className="p-1.5 text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteAssignment(a.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detail & Submissions */}
          {active && (
            <div className="lg:col-span-2 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <div>
                    <div className="text-xs text-[#64748B]">
                      {active.className} · 提出期限 {active.dueDate}
                    </div>
                    <h3 className="text-lg font-bold mt-1">{active.title}</h3>
                  </div>
                  <p className="text-sm text-[#64748B] dark:text-slate-300 whitespace-pre-line">
                    {active.description || '説明なし'}
                  </p>
                  {active.attachmentName && active.attachmentDataUrl && (
                    <a
                      href={active.attachmentDataUrl}
                      download={active.attachmentName}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#4F6EF7]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      配布資料: {active.attachmentName}
                    </a>
                  )}
                  <div className="pt-2">
                    <button
                      onClick={async () => {
                        const ok = await publishAssignmentToRoom(active);
                        if (ok) addToast('提出受付サーバーと同期しました。', 'success');
                      }}
                      className="px-3.5 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#4F6EF7]" />
                      受付状態を同期する
                    </button>
                  </div>
                </div>

                <QRCodeCard
                  url={joinUrl}
                  code={active.shareCode}
                  label="生徒用 課題提出URL・QRコード"
                  onOpenStudentPreview={() =>
                    setStudentJoinTarget({ type: 'assignment', code: active.shareCode })
                  }
                />
              </div>

              {/* Submitted vs Unsubmitted */}
              <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    提出状況（提出済み {submissions.length}件）
                  </h3>
                  <button
                    onClick={() => fetchSubmissions(active)}
                    className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingSubs ? 'animate-spin' : ''}`} />
                    更新
                  </button>
                </div>

                {submissions.length === 0 ? (
                  <p className="text-sm text-[#64748B]">まだ提出物はありません。</p>
                ) : (
                  <div className="space-y-3">
                    {submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-xl border border-[#E8ECF2] dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-800/50 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-semibold text-sm">
                            <CheckCircle2 className="w-4 h-4 text-[#16A36A]" />
                            {sub.attendanceNumber ? `${sub.attendanceNumber}番 ` : ''}
                            {sub.studentName}
                          </div>
                          <span className="text-xs font-mono text-[#64748B] tabular-nums">
                            {new Date(sub.submittedAt).toLocaleString('ja-JP')}
                          </span>
                        </div>
                        {sub.textContent && (
                          <p className="text-xs text-[#172033] dark:text-slate-200 whitespace-pre-line bg-white dark:bg-slate-900 p-3 rounded-lg border border-[#E8ECF2] dark:border-slate-800">
                            {sub.textContent}
                          </p>
                        )}
                        {sub.fileName && sub.fileDataUrl && (
                          <a
                            href={sub.fileDataUrl}
                            download={sub.fileName}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4F6EF7] text-white text-xs font-medium"
                          >
                            <Download className="w-3.5 h-3.5" />
                            提出ファイル: {sub.fileName}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {targetClassStudents.length > 0 && (
                  <div className="pt-4 border-t border-[#E8ECF2] dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#E8A23A]">
                      <Clock className="w-3.5 h-3.5" />
                      未提出者 ({unsubmittedStudents.length}名)
                    </div>
                    {unsubmittedStudents.length === 0 ? (
                      <p className="text-xs text-[#16A36A]">対象クラスの全員が提出済みです。</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {unsubmittedStudents.map((st) => (
                          <span
                            key={st.id}
                            className="text-xs text-[#64748B] dark:text-slate-400"
                          >
                            {st.attendanceNumber}.{st.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={saveAssignment}
            className="w-full max-w-lg rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{editing ? '課題を編集' : '新しい課題を作成'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">課題タイトル *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例: 現代文 レポート課題①"
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">対象クラス</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
                >
                  <option value="">全クラス共通</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">提出期限</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">説明・提出指示</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">配布用添付ファイル（任意・2MBまで）</label>
              <input type="file" onChange={handleAttachmentChange} className="text-xs" />
              {attachmentName && <div className="text-xs text-[#4F6EF7] mt-1">{attachmentName}</div>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm cursor-pointer">
                キャンセル
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer">
                保存して受付開始
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
