import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Clock,
  BookOpen,
  Edit3,
  Upload,
  Download,
  FileUp,
  Image as ImageIcon,
  FolderOpen,
  X,
  Loader2,
} from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { PresentationSlide, TeachingMaterial } from '../../types/classflow';
import { playTimerChime } from '../../utils/audio';
import { exportDeckAsJson, importSlidesFromFiles } from '../../utils/slideImport';
import { getMaterialBlob } from '../../utils/idb';

type BgTheme = 'light' | 'dark' | 'chalkboard' | 'navy';

const BG_STYLES: Record<BgTheme, { label: string; cls: string; mutedCls: string }> = {
  light: {
    label: 'クリーンホワイト',
    cls: 'bg-white text-[#172033] border-[#E8ECF2]',
    mutedCls: 'text-[#64748B]',
  },
  dark: {
    label: 'ダークスレート',
    cls: 'bg-[#0F172A] text-white border-slate-800',
    mutedCls: 'text-slate-300',
  },
  chalkboard: {
    label: '黒板グリーン',
    cls: 'bg-[#173528] text-[#F8FAFC] border-[#244D3B]',
    mutedCls: 'text-emerald-100/80',
  },
  navy: {
    label: 'ディープネイビー',
    cls: 'bg-[#111936] text-white border-[#1E2B58]',
    mutedCls: 'text-indigo-100/80',
  },
};

const SLIDE_COMPATIBLE_TYPES = new Set<TeachingMaterial['fileType']>([
  'PPTX',
  'PDF',
  'PNG',
  'JPG',
  'TXT',
]);

export const PresentationModePage: React.FC = () => {
  const {
    presentationDeck,
    setPresentationDeck,
    lessonPlans,
    materials,
    addToast,
    logActivity,
  } = useClassFlow();
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [slides, setSlides] = useState<PresentationSlide[]>(() => {
    if (presentationDeck && presentationDeck.slides.length > 0) {
      return presentationDeck.slides;
    }
    return [
      {
        id: 'slide_1',
        title: '本日の授業テーマ',
        body: '上部の「ファイルから読込」から PowerPoint(.pptx)・PDF・画像・Markdown を読み込むか、保存済みの授業計画・AIスライド構成から投影できます。',
        keyPoints: [
          '学習目標を全員で確認する',
          '問いを立ててグループで議論する',
          'まとめと振り返りを記録する',
        ],
        summary: '矢印キー（← / →）でもスライドを切り替えられます。',
      },
    ];
  });
  const [deckTitle, setDeckTitle] = useState(
    presentationDeck?.title || '授業プレゼンテーション'
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [bgTheme, setBgTheme] = useState<BgTheme>('chalkboard');
  const [fontScale, setFontScale] = useState<'standard' | 'large' | 'xlarge'>('large');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [editMode, setEditMode] = useState(false);

  // File Import Modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [dragOver, setDragOver] = useState(false);

  // Clock & inline timer
  const [nowText, setNowText] = useState(() =>
    new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
  );
  const [timerSec, setTimerSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (presentationDeck && presentationDeck.slides.length > 0) {
      setSlides(presentationDeck.slides);
      setDeckTitle(presentationDeck.title);
      setCurrentIndex(0);
    }
  }, [presentationDeck]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowText(
        new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
      );
    }, 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editMode || importModalOpen) return;
      if (e.key === 'ArrowRight')
        setCurrentIndex((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setCurrentIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, editMode, importModalOpen]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && stageRef.current) {
      await stageRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const applyImportedDeck = (deckTitleIn: string, importedSlides: PresentationSlide[]) => {
    if (importMode === 'append') {
      const merged = [...slides, ...importedSlides];
      setSlides(merged);
      setCurrentIndex(slides.length);
      setPresentationDeck({ title: deckTitle, slides: merged });
      addToast(`${importedSlides.length}枚のスライドを末尾に追加しました。`, 'success');
    } else {
      setSlides(importedSlides);
      setDeckTitle(deckTitleIn);
      setCurrentIndex(0);
      setPresentationDeck({ title: deckTitleIn, slides: importedSlides });
      addToast(
        `「${deckTitleIn}」から ${importedSlides.length}枚のスライドを読み込みました。`,
        'success'
      );
    }
    logActivity(`スライド読込: ${deckTitleIn}`, 'プレゼン投影', 'presentation');
    setImportModalOpen(false);
    setEditMode(false);
  };

  const processFiles = async (fileList: File[]) => {
    if (fileList.length === 0 || importing) return;
    setImporting(true);
    setImportProgress('ファイルを読み込んでいます...');
    try {
      const deck = await importSlidesFromFiles(fileList, (msg) => setImportProgress(msg));
      applyImportedDeck(deck.title, deck.slides);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'スライドファイルの読み込みに失敗しました。';
      addToast(message, 'error');
    } finally {
      setImporting(false);
      setImportProgress('');
    }
  };

  const handleMaterialImport = async (mat: TeachingMaterial) => {
    if (importing) return;
    setImporting(true);
    setImportProgress(`${mat.fileName} を教材ライブラリから読み込み中...`);
    try {
      const blob = await getMaterialBlob(mat.id);
      if (!blob) {
        addToast('教材ファイルのデータが見つかりませんでした。', 'error');
        return;
      }
      const file = new File([blob], mat.fileName, { type: mat.mimeType || blob.type });
      const deck = await importSlidesFromFiles([file], (msg) => setImportProgress(msg));
      applyImportedDeck(deck.title, deck.slides);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '教材ファイルの読み込みに失敗しました。';
      addToast(message, 'error');
    } finally {
      setImporting(false);
      setImportProgress('');
    }
  };

  const loadFromLessonPlan = (planId: string) => {
    const plan = lessonPlans.find((p) => p.id === planId);
    if (!plan) return;
    const generated: PresentationSlide[] = [
      {
        id: `lp_1_${Date.now()}`,
        title: plan.title,
        body: `${plan.subject}（${plan.grade} ${plan.className}） / 授業時間 ${plan.durationMinutes}分`,
        keyPoints: plan.objectives
          ? plan.objectives.split('\n').filter(Boolean)
          : ['学習目標の確認'],
      },
      {
        id: `lp_2_${Date.now()}`,
        title: '授業の展開・活動内容',
        body: plan.content || '授業内容が未入力です。',
        keyPoints: plan.materialsUsed ? [`使用教材: ${plan.materialsUsed}`] : [],
      },
      {
        id: `lp_3_${Date.now()}`,
        title: 'まとめ・評価ポイント',
        body: plan.evaluationMethod || '本日の学びを振り返りましょう。',
        keyPoints: plan.reflection ? [plan.reflection] : [],
      },
    ];
    setSlides(generated);
    setDeckTitle(plan.title);
    setPresentationDeck({ title: plan.title, slides: generated });
    setCurrentIndex(0);
    addToast(`授業計画「${plan.title}」をスライドに読み込みました。`, 'success');
  };

  const currentSlide = slides[currentIndex] || slides[0];
  const themeStyle = BG_STYLES[bgTheme];

  const updateCurrentSlide = (patch: Partial<PresentationSlide>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === currentIndex ? { ...s, ...patch } : s))
    );
  };

  const handleSlideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateCurrentSlide({ imageDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const addSlide = () => {
    const next: PresentationSlide = {
      id: `slide_${Date.now()}`,
      title: `スライド ${slides.length + 1}`,
      body: 'ここに授業の説明文や問いかけを入力してください。',
      keyPoints: ['重要ポイント 1'],
    };
    setSlides((prev) => [...prev, next]);
    setCurrentIndex(slides.length);
  };

  const deleteCurrentSlide = () => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, idx) => idx !== currentIndex));
    setCurrentIndex((i) => Math.max(0, i - 1));
  };

  const compatibleMaterials = materials.filter((m) =>
    SLIDE_COMPATIBLE_TYPES.has(m.fileType)
  );

  const mm = String(Math.floor(timerSec / 60)).padStart(2, '0');
  const ss = String(timerSec % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setImportModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-[#4F6EF7]/10 hover:bg-[#4F6EF7]/15 text-[#4F6EF7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            ファイルから読込
          </button>

          {lessonPlans.length > 0 && (
            <div className="flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#4F6EF7]" />
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) loadFromLessonPlan(e.target.value);
                }}
                className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
              >
                <option value="" disabled>
                  授業計画から読み込む...
                </option>
                {lessonPlans.map((lp) => (
                  <option key={lp.id} value={lp.id}>
                    {lp.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <select
            value={bgTheme}
            onChange={(e) => setBgTheme(e.target.value as BgTheme)}
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
          >
            {(Object.keys(BG_STYLES) as BgTheme[]).map((k) => (
              <option key={k} value={k}>
                背景: {BG_STYLES[k].label}
              </option>
            ))}
          </select>

          <select
            value={fontScale}
            onChange={(e) =>
              setFontScale(e.target.value as 'standard' | 'large' | 'xlarge')
            }
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs font-medium"
          >
            <option value="standard">文字: 標準</option>
            <option value="large">文字: 大（教室向け）</option>
            <option value="xlarge">文字: 特大（プロジェクター）</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              exportDeckAsJson({ title: deckTitle, slides });
              addToast('スライドデータをJSONファイルとして保存しました。', 'success');
            }}
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium text-[#64748B] dark:text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="編集・読み込んだスライドをJSONで保存"
          >
            <Download className="w-3.5 h-3.5" />
            JSON保存
          </button>
          <button
            onClick={() => setEditMode((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              editMode
                ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-300'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editMode ? '編集を完了' : 'スライド編集'}
          </button>
          <button
            onClick={addSlide}
            className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            スライド追加
          </button>
          <button
            onClick={toggleFullscreen}
            className="px-3.5 py-1.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            {isFullscreen ? '全画面を終了' : '全画面で投影'}
          </button>
        </div>
      </div>

      {/* Presentation Stage */}
      <div
        ref={stageRef}
        className={`rounded-2xl border p-6 sm:p-10 lg:p-14 flex flex-col justify-between min-h-[560px] transition-colors ${themeStyle.cls}`}
      >
        {/* Top Stage Bar: Deck Title, Clock, Inline Timer */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-current/15">
          <div className={`text-sm font-medium ${themeStyle.mutedCls}`}>
            {deckTitle}
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums">
              {currentIndex + 1} / {slides.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Inline Timer */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-current/10">
              <span className="font-mono text-base font-bold tabular-nums">
                {mm}:{ss}
              </span>
              <button
                onClick={() => setTimerRunning((r) => !r)}
                className="p-1 rounded hover:bg-current/15 cursor-pointer"
                aria-label={timerRunning ? 'タイマー停止' : 'タイマー開始'}
              >
                {timerRunning ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(300);
                }}
                className="p-1 rounded hover:bg-current/15 cursor-pointer"
                aria-label="5分にリセット"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums">
              <Clock className="w-4 h-4 opacity-75" />
              {nowText}
            </div>
          </div>
        </div>

        {/* Slide Body */}
        {editMode ? (
          <div className="my-6 space-y-4 bg-black/15 p-5 sm:p-6 rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold opacity-85">
                スライド {currentIndex + 1} を編集中
              </span>
              {slides.length > 1 && (
                <button
                  onClick={deleteCurrentSlide}
                  className="px-2.5 py-1 rounded-lg bg-[#E05252] text-white text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  このスライドを削除
                </button>
              )}
            </div>
            <div>
              <label className="block text-[11px] opacity-75 mb-1">デッキタイトル</label>
              <input
                type="text"
                value={deckTitle}
                onChange={(e) => setDeckTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white/95 text-[#172033] text-sm font-medium"
                placeholder="プレゼンテーション名"
              />
            </div>
            <div>
              <label className="block text-[11px] opacity-75 mb-1">スライドタイトル</label>
              <input
                type="text"
                value={currentSlide.title}
                onChange={(e) => updateCurrentSlide({ title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 text-[#172033] text-lg font-bold"
                placeholder="スライドタイトル"
              />
            </div>
            <div>
              <label className="block text-[11px] opacity-75 mb-1">本文</label>
              <textarea
                rows={4}
                value={currentSlide.body}
                onChange={(e) => updateCurrentSlide({ body: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 text-[#172033] text-base"
                placeholder="本文"
              />
            </div>
            <div>
              <label className="block text-[11px] opacity-75 mb-1">
                重要ポイント（1行に1項目）
              </label>
              <textarea
                rows={3}
                value={currentSlide.keyPoints.join('\n')}
                onChange={(e) =>
                  updateCurrentSlide({ keyPoints: e.target.value.split('\n') })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 text-[#172033] text-sm"
                placeholder="重要ポイント（1行に1項目）"
              />
            </div>
            <div>
              <label className="block text-[11px] opacity-75 mb-1">まとめ・ノート</label>
              <input
                type="text"
                value={currentSlide.summary || ''}
                onChange={(e) => updateCurrentSlide({ summary: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-white/95 text-[#172033] text-sm"
                placeholder="まとめ・発表者ノート（任意）"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <label className="px-3 py-2 rounded-xl bg-white/95 text-[#172033] text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5 text-[#4F6EF7]" />
                {currentSlide.imageDataUrl ? '画像を変更' : 'スライド画像を追加'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleSlideImageUpload}
                  className="hidden"
                />
              </label>
              {currentSlide.imageDataUrl && (
                <>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(currentSlide.imageOnlyMode)}
                      onChange={(e) =>
                        updateCurrentSlide({ imageOnlyMode: e.target.checked })
                      }
                      className="rounded"
                    />
                    画像を大きく全画面表示する
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentSlide({ imageDataUrl: undefined, imageOnlyMode: false })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#E05252]/90 text-white text-xs cursor-pointer"
                  >
                    画像を削除
                  </button>
                </>
              )}
            </div>
          </div>
        ) : currentSlide.imageDataUrl && currentSlide.imageOnlyMode ? (
          /* Visual Slide View (PDF / Image / Visual PPTX) */
          <div className="my-5 flex-1 flex flex-col items-center justify-center gap-3">
            <img
              src={currentSlide.imageDataUrl}
              alt={currentSlide.title}
              className={`w-full object-contain rounded-xl shadow-lg bg-white ${
                isFullscreen ? 'max-h-[78vh]' : 'max-h-[62vh]'
              }`}
            />
          </div>
        ) : (
          /* Standard / Split Text + Visual Slide View */
          <div
            className={`my-8 gap-8 items-center ${
              currentSlide.imageDataUrl
                ? 'grid grid-cols-1 lg:grid-cols-12'
                : 'max-w-4xl'
            }`}
          >
            <div
              className={`space-y-6 ${
                currentSlide.imageDataUrl ? 'lg:col-span-7' : ''
              }`}
            >
              <h2
                className={`font-bold tracking-tight leading-tight text-balance ${
                  fontScale === 'xlarge'
                    ? 'text-4xl sm:text-5xl lg:text-6xl'
                    : fontScale === 'large'
                    ? 'text-3xl sm:text-4xl lg:text-5xl'
                    : 'text-2xl sm:text-3xl'
                }`}
              >
                {currentSlide.title}
              </h2>
              {currentSlide.body && (
                <p
                  className={`leading-relaxed whitespace-pre-line ${themeStyle.mutedCls} ${
                    fontScale === 'xlarge'
                      ? 'text-xl sm:text-2xl'
                      : fontScale === 'large'
                      ? 'text-lg sm:text-xl'
                      : 'text-base sm:text-lg'
                  }`}
                >
                  {currentSlide.body}
                </p>
              )}
              {currentSlide.keyPoints.filter(Boolean).length > 0 && (
                <ul className="space-y-3 pt-2">
                  {currentSlide.keyPoints.filter(Boolean).map((pt, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-3 font-medium ${
                        fontScale === 'xlarge'
                          ? 'text-xl sm:text-2xl'
                          : fontScale === 'large'
                          ? 'text-lg sm:text-xl'
                          : 'text-base'
                      }`}
                    >
                      <span className="font-mono text-[#4F6EF7] bg-white/90 px-2 py-0.5 rounded-md text-sm font-bold shrink-0 mt-1 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
              {currentSlide.summary && (
                <div
                  className={`pt-4 text-sm sm:text-base border-t border-current/15 ${themeStyle.mutedCls}`}
                >
                  まとめ: {currentSlide.summary}
                </div>
              )}
            </div>

            {currentSlide.imageDataUrl && (
              <div className="lg:col-span-5 flex items-center justify-center">
                <img
                  src={currentSlide.imageDataUrl}
                  alt={currentSlide.title}
                  className="w-full max-h-[52vh] object-contain rounded-xl shadow-md bg-white/95 p-1"
                />
              </div>
            )}
          </div>
        )}

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between gap-4 pt-5 border-t border-current/15">
          <button
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            className="px-4 py-2.5 rounded-xl bg-current/10 hover:bg-current/20 disabled:opacity-35 text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            前のスライド
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-[50vw] py-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setCurrentIndex(idx)}
                className={`h-2.5 rounded-full transition-all cursor-pointer shrink-0 ${
                  idx === currentIndex ? 'w-8 bg-[#4F6EF7]' : 'w-2.5 bg-current/25'
                }`}
                aria-label={`スライド ${idx + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() =>
              setCurrentIndex((i) => Math.min(slides.length - 1, i + 1))
            }
            disabled={currentIndex === slides.length - 1}
            className="px-4 py-2.5 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] disabled:opacity-35 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            次のスライド
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* File Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#172033] dark:text-white">
                  ファイルからスライドをインポート
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  PowerPoint、PDF、画像、Markdown、テキスト、JSON形式に対応しています。
                </p>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#172033] dark:hover:text-white cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Replace / Append Mode */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportMode('replace')}
                className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  importMode === 'replace'
                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                    : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-400'
                }`}
              >
                現在のスライドを置き換える
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportMode('append')}
                className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  importMode === 'append'
                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7]'
                    : 'border-[#E8ECF2] dark:border-slate-700 text-[#64748B] dark:text-slate-400'
                }`}
              >
                末尾にスライドを追加する
              </button>
            </div>

            {/* Drag & Drop Picker */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  processFiles(Array.from(e.dataTransfer.files));
                }
              }}
              onClick={() => !importing && fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                dragOver
                  ? 'border-[#4F6EF7] bg-[#4F6EF7]/8'
                  : 'border-[#E8ECF2] dark:border-slate-700 hover:border-[#4F6EF7] bg-[#F7F8FA]/70 dark:bg-slate-800/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pptx,.pdf,.md,.txt,.json,.png,.jpg,.jpeg,.webp,.gif"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (files.length > 0) processFiles(files);
                }}
                className="hidden"
              />

              {importing ? (
                <div className="space-y-3 py-2">
                  <Loader2 className="w-8 h-8 text-[#4F6EF7] animate-spin mx-auto" />
                  <p className="text-sm font-medium text-[#172033] dark:text-white">
                    {importProgress || 'スライドを変換中...'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <FileUp className="w-9 h-9 text-[#4F6EF7] mx-auto" />
                  <p className="text-sm font-semibold text-[#172033] dark:text-white">
                    クリックまたはファイルをドラッグ＆ドロップ
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    .pptx · .pdf · .png / .jpg（複数枚可） · .md · .txt · .json
                  </p>
                </div>
              )}
            </div>

            {/* Materials Library Shortcut */}
            {compatibleMaterials.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E8ECF2] dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-slate-400">
                  <FolderOpen className="w-3.5 h-3.5 text-[#4F6EF7]" />
                  教材ライブラリから読み込む
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {compatibleMaterials.map((mat) => (
                    <button
                      key={mat.id}
                      type="button"
                      disabled={importing}
                      onClick={() => handleMaterialImport(mat)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-800 hover:border-[#4F6EF7] hover:bg-[#4F6EF7]/5 text-left text-xs transition-colors cursor-pointer"
                    >
                      <span className="font-medium truncate">{mat.fileName}</span>
                      <span className="text-[#4F6EF7] font-semibold shrink-0">
                        {mat.fileType} · 読込
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#F7F8FA] dark:bg-slate-800/60 p-3.5 text-[11px] text-[#64748B] dark:text-slate-400 space-y-1">
              <p className="font-semibold text-[#172033] dark:text-slate-200">
                Markdown / テキスト形式のヒント
              </p>
              <p>
                「---」でスライドを区切り、「# 見出し」をタイトル、「- 箇条書き」を重要ポイントとして自動整形します。PowerPointやGoogleスライドをPDF書き出しして読み込むと、元のレイアウトのまま全画面投影できます。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
