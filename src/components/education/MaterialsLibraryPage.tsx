import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  FolderPlus,
  Search,
  Star,
  Download,
  Trash2,
  Eye,
  Edit2,
  FileText,
  X,
  MonitorPlay,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { MaterialCategory, TeachingMaterial } from '../../types/classflow';
import { deleteMaterialBlob, getMaterialBlob, saveMaterialBlob } from '../../utils/idb';
import { importSlidesFromFiles } from '../../utils/slideImport';
import { EmptyState } from '../ui/EmptyState';

const CATEGORIES: MaterialCategory[] = [
  '国語',
  '数学',
  '英語',
  '理科',
  '社会',
  '情報',
  '工業',
  '商業',
  '保健体育',
  '芸術',
  'その他',
];

const ALLOWED_EXTENSIONS: Record<string, TeachingMaterial['fileType']> = {
  pdf: 'PDF',
  docx: 'DOCX',
  pptx: 'PPTX',
  xlsx: 'XLSX',
  png: 'PNG',
  jpg: 'JPG',
  jpeg: 'JPG',
  txt: 'TXT',
};

export const MaterialsLibraryPage: React.FC = () => {
  const {
    materials,
    setMaterials,
    materialFolders,
    setMaterialFolders,
    setPresentationDeck,
    setActivePage,
    addToast,
  } = useClassFlow();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<'すべて' | MaterialCategory>('すべて');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [search, setSearch] = useState('');

  // Upload metadata defaults
  const [uploadCategory, setUploadCategory] = useState<MaterialCategory>('国語');
  const [uploadTags, setUploadTags] = useState('');
  const [newFolderName, setNewFolderName] = useState('');

  // Edit modal
  const [editing, setEditing] = useState<TeachingMaterial | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<MaterialCategory>('その他');
  const [editTags, setEditTags] = useState('');

  // Preview modal
  const [previewMaterial, setPreviewMaterial] = useState<TeachingMaterial | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let addedCount = 0;
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const mappedType = ALLOWED_EXTENSIONS[ext];
      if (!mappedType) {
        addToast(`${file.name}: 対応形式（PDF, DOCX, PPTX, XLSX, PNG, JPG, TXT）ではありません。`, 'warning');
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        addToast(`${file.name}: ファイルサイズは15MB以下にしてください。`, 'warning');
        continue;
      }

      const id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveMaterialBlob(id, file);
      const now = new Date().toISOString();
      const entry: TeachingMaterial = {
        id,
        fileName: file.name,
        fileType: mappedType,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        category: uploadCategory,
        folderId: selectedFolderId,
        tags: uploadTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        favorite: false,
        createdAt: now,
        updatedAt: now,
      };
      setMaterials((prev) => [entry, ...prev]);
      addedCount++;
    }
    if (addedCount > 0) {
      addToast(`${addedCount}件の教材をライブラリに追加しました。`, 'success');
    }
    e.target.value = '';
  };

  const createFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setMaterialFolders((prev) => [
      ...prev,
      { id: `fld_${Date.now()}`, name: newFolderName.trim(), createdAt: new Date().toISOString() },
    ]);
    setNewFolderName('');
    addToast('フォルダを作成しました。', 'success');
  };

  const handleDownload = async (mat: TeachingMaterial) => {
    const blob = await getMaterialBlob(mat.id);
    if (!blob) {
      addToast('ファイルデータが見つかりませんでした。', 'error');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mat.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenAsSlides = async (mat: TeachingMaterial) => {
    const blob = await getMaterialBlob(mat.id);
    if (!blob) {
      addToast('ファイルデータが見つかりませんでした。', 'error');
      return;
    }
    try {
      const file = new File([blob], mat.fileName, { type: mat.mimeType || blob.type });
      const deck = await importSlidesFromFiles([file]);
      setPresentationDeck(deck);
      setActivePage('presentation', mat.fileName, 'スライド投影');
      addToast(`「${mat.fileName}」をプレゼンテーションに読み込みました。`, 'success');
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : 'スライドへの変換に失敗しました。',
        'error'
      );
    }
  };

  const handlePreview = async (mat: TeachingMaterial) => {
    const blob = await getMaterialBlob(mat.id);
    if (!blob) {
      addToast('プレビュー用のファイルが見つかりません。', 'error');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewMaterial(mat);

    if (mat.fileType === 'TXT') {
      const txt = await blob.text();
      setPreviewText(txt);
    } else if (mat.fileType === 'PNG' || mat.fileType === 'JPG' || mat.fileType === 'PDF') {
      setPreviewUrl(URL.createObjectURL(blob));
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewMaterial(null);
  };

  const handleDelete = async (mat: TeachingMaterial) => {
    await deleteMaterialBlob(mat.id).catch(() => {});
    setMaterials((prev) => prev.filter((m) => m.id !== mat.id));
    addToast('教材を削除しました。', 'info');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (selectedCategory !== 'すべて' && m.category !== selectedCategory) return false;
      if (selectedFolderId && m.folderId !== selectedFolderId) return false;
      if (onlyFavorites && !m.favorite) return false;
      if (q && !m.fileName.toLowerCase().includes(q) && !m.tags.some((t) => t.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [materials, selectedCategory, selectedFolderId, onlyFavorites, search]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Top Upload & Filter Controls */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">教材ライブラリ</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              対応形式: PDF, DOCX, PPTX, XLSX, PNG, JPG, TXT（各ファイル15MBまで・ブラウザ内IndexedDB保存）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as MaterialCategory)}
              className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  登録教科: {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={uploadTags}
              onChange={(e) => setUploadTags(e.target.value)}
              placeholder="タグ（カンマ区切り）"
              className="px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs w-40"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              ファイルをアップロード
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.txt"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>
        </div>

        {/* Search & Category Tabs */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E8ECF2] dark:border-slate-800">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ファイル名・タグで検索..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
            />
          </div>
          <button
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
              onlyFavorites ? 'border-[#E8A23A] bg-[#E8A23A]/10 text-[#E8A23A]' : 'border-[#E8ECF2] dark:border-slate-700'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            お気に入りのみ
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['すべて', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#4F6EF7] text-white'
                  : 'bg-[#F7F8FA] dark:bg-slate-800 text-[#64748B] dark:text-slate-400 hover:text-[#172033]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Folders Sidebar */}
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
          <h3 className="text-sm font-semibold">フォルダ</h3>
          <form onSubmit={createFolder} className="flex gap-2">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="新しいフォルダ名"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-[#4F6EF7] text-white cursor-pointer shrink-0"
              title="フォルダ作成"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-1">
            <button
              onClick={() => setSelectedFolderId(null)}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                selectedFolderId === null
                  ? 'bg-[#4F6EF7]/10 text-[#4F6EF7]'
                  : 'text-[#64748B] hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              すべてのフォルダ ({materials.length})
            </button>
            {materialFolders.map((f) => (
              <div
                key={f.id}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                  selectedFolderId === f.id
                    ? 'bg-[#4F6EF7]/10 text-[#4F6EF7] font-semibold'
                    : 'text-[#64748B] hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  onClick={() => setSelectedFolderId(f.id)}
                  className="flex-1 text-left truncate cursor-pointer"
                >
                  {f.name}
                </button>
                <button
                  onClick={() => {
                    setMaterialFolders((prev) => prev.filter((item) => item.id !== f.id));
                    if (selectedFolderId === f.id) setSelectedFolderId(null);
                  }}
                  className="text-[#94A3B8] hover:text-[#E05252] ml-2 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Material Grid */}
        <div className="lg:col-span-3">
          {filtered.length === 0 ? (
            <EmptyState
              title="該当する教材がありません"
              description="右上の「ファイルをアップロード」からPDF・プリント・画像・スライド資料を追加してください。"
              actionLabel="ファイルをアップロード"
              onAction={() => fileInputRef.current?.click()}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((mat) => (
                <div
                  key={mat.id}
                  className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-5 h-5 text-[#4F6EF7] shrink-0" />
                        <span className="text-xs font-mono font-bold text-[#4F6EF7]">{mat.fileType}</span>
                      </div>
                      <button
                        onClick={() =>
                          setMaterials((prev) =>
                            prev.map((m) => (m.id === mat.id ? { ...m, favorite: !m.favorite } : m))
                          )
                        }
                        className={`p-1 rounded-lg cursor-pointer ${
                          mat.favorite ? 'text-[#E8A23A]' : 'text-[#94A3B8]'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${mat.favorite ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <h4 className="mt-3 text-sm font-semibold truncate" title={mat.fileName}>
                      {mat.fileName}
                    </h4>
                    <div className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      {mat.category} · <span className="font-mono tabular-nums">{formatSize(mat.sizeBytes)}</span>
                    </div>
                    {mat.tags.length > 0 && (
                      <div className="mt-1.5 text-[11px] text-[#64748B] truncate">
                        {mat.tags.join(' / ')}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E8ECF2] dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handlePreview(mat)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#4F6EF7]/10 text-[#4F6EF7] text-xs font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        プレビュー
                      </button>
                      {(mat.fileType === 'PPTX' ||
                        mat.fileType === 'PDF' ||
                        mat.fileType === 'PNG' ||
                        mat.fileType === 'JPG' ||
                        mat.fileType === 'TXT') && (
                        <button
                          onClick={() => handleOpenAsSlides(mat)}
                          className="p-1.5 rounded-lg text-[#4F6EF7] hover:bg-[#4F6EF7]/10 cursor-pointer"
                          title="スライドとして投影"
                        >
                          <MonitorPlay className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDownload(mat)}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white cursor-pointer"
                        title="ダウンロード"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditing(mat);
                          setEditName(mat.fileName);
                          setEditCategory(mat.category);
                          setEditTags(mat.tags.join(', '));
                        }}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#4F6EF7] cursor-pointer"
                        title="編集"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(mat)}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                        title="削除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMaterials((prev) =>
                prev.map((m) =>
                  m.id === editing.id
                    ? {
                        ...m,
                        fileName: editName.trim() || m.fileName,
                        category: editCategory,
                        tags: editTags.split(',').map((t) => t.trim()).filter(Boolean),
                        updatedAt: new Date().toISOString(),
                      }
                    : m
                )
              );
              setEditing(null);
              addToast('教材情報を更新しました。', 'success');
            }}
            className="w-full max-w-md rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-semibold">教材情報を編集</h3>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">ファイル名</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">教科カテゴリー</label>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as MaterialCategory)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">タグ（カンマ区切り）</label>
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border text-sm cursor-pointer">
                キャンセル
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-sm font-medium cursor-pointer">
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewMaterial && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E8ECF2] dark:border-slate-800 flex items-center justify-between">
              <div className="text-sm font-semibold truncate">{previewMaterial.fileName}</div>
              <div className="flex items-center gap-2">
                {(previewMaterial.fileType === 'PPTX' ||
                  previewMaterial.fileType === 'PDF' ||
                  previewMaterial.fileType === 'PNG' ||
                  previewMaterial.fileType === 'JPG' ||
                  previewMaterial.fileType === 'TXT') && (
                  <button
                    onClick={() => {
                      const target = previewMaterial;
                      closePreview();
                      handleOpenAsSlides(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#4F6EF7]/10 text-[#4F6EF7] hover:bg-[#4F6EF7]/15 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    スライド投影
                  </button>
                )}
                <button
                  onClick={() => handleDownload(previewMaterial)}
                  className="px-3 py-1.5 rounded-lg bg-[#4F6EF7] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  ダウンロード
                </button>
                <button onClick={closePreview} className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#172033]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-6 bg-[#F7F8FA] dark:bg-slate-950 flex items-center justify-center">
              {(previewMaterial.fileType === 'PNG' || previewMaterial.fileType === 'JPG') && previewUrl && (
                <img src={previewUrl} alt={previewMaterial.fileName} className="max-h-[72vh] rounded-xl shadow" />
              )}
              {previewMaterial.fileType === 'PDF' && previewUrl && (
                <iframe src={previewUrl} title={previewMaterial.fileName} className="w-full h-[72vh] rounded-xl bg-white" />
              )}
              {previewMaterial.fileType === 'TXT' && previewText !== null && (
                <pre className="w-full max-h-[70vh] overflow-auto p-5 rounded-xl bg-white dark:bg-slate-900 text-xs font-mono whitespace-pre-wrap border border-[#E8ECF2] dark:border-slate-800">
                  {previewText}
                </pre>
              )}
              {(previewMaterial.fileType === 'DOCX' ||
                previewMaterial.fileType === 'PPTX' ||
                previewMaterial.fileType === 'XLSX') && (
                <div className="text-center space-y-3 py-12">
                  <FileText className="w-12 h-12 text-[#4F6EF7] mx-auto" />
                  <div className="text-sm font-semibold">{previewMaterial.fileName}</div>
                  <p className="text-xs text-[#64748B]">
                    Office形式（{previewMaterial.fileType}）はダウンロードしてローカルアプリで開くことができます。
                  </p>
                  <button
                    onClick={() => handleDownload(previewMaterial)}
                    className="px-4 py-2 rounded-xl bg-[#4F6EF7] text-white text-xs font-semibold cursor-pointer"
                  >
                    ファイルをダウンロード
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
