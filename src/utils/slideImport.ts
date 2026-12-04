import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PresentationDeck, PresentationSlide } from '../types/classflow';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);

function stripExt(name: string): string {
  return name.replace(/\.[^/.]+$/, '');
}

function makeSlideId(prefix = 'imp'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function getElementsByLocalName(root: Element | Document, localName: string): Element[] {
  const result: Element[] = [];
  const all = root.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.localName === localName) {
      result.push(el);
    }
  }
  return result;
}

function extractParagraphsFromContainer(container: Element): { text: string; isBullet: boolean }[] {
  const paragraphs = getElementsByLocalName(container, 'p');
  const lines: { text: string; isBullet: boolean }[] = [];

  for (const p of paragraphs) {
    const textNodes = getElementsByLocalName(p, 't');
    let line = '';
    for (const t of textNodes) {
      line += t.textContent || '';
    }
    const trimmed = line.replace(/\s+/g, ' ').trim();
    if (!trimmed) continue;

    const hasBuChar = getElementsByLocalName(p, 'buChar').length > 0;
    const hasBuAuto = getElementsByLocalName(p, 'buAutoNum').length > 0;
    const pPr = getElementsByLocalName(p, 'pPr')[0];
    const lvl = pPr?.getAttribute('lvl');
    const isBullet = hasBuChar || hasBuAuto || (lvl !== null && Number(lvl) > 0);

    lines.push({ text: trimmed, isBullet });
  }
  return lines;
}

function resolveZipTarget(baseFolder: string, target: string): string {
  if (target.startsWith('/')) {
    return target.replace(/^\/+/, '');
  }
  const parts = `${baseFolder}${target}`.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function mimeFromExt(pathStr: string): string | null {
  const ext = pathStr.split('.').pop()?.toLowerCase() || '';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return null;
}

async function parsePptxFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<PresentationDeck> {
  onProgress?.(`${file.name} を解析中...`);
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  // Determine slide order via presentation.xml + _rels/presentation.xml.rels
  let slidePaths: string[] = [];
  const presXmlFile = zip.file('ppt/presentation.xml');
  const presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');

  if (presXmlFile && presRelsFile) {
    const presDoc = parser.parseFromString(await presXmlFile.async('string'), 'application/xml');
    const relsDoc = parser.parseFromString(await presRelsFile.async('string'), 'application/xml');

    const relMap = new Map<string, string>();
    for (const rel of getElementsByLocalName(relsDoc, 'Relationship')) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      if (id && target) {
        relMap.set(id, resolveZipTarget('ppt/', target));
      }
    }

    for (const sldId of getElementsByLocalName(presDoc, 'sldId')) {
      const rId = sldId.getAttribute('r:id') || sldId.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      if (rId && relMap.has(rId)) {
        const targetPath = relMap.get(rId)!;
        if (zip.file(targetPath)) {
          slidePaths.push(targetPath);
        }
      }
    }
  }

  // Fallback: numeric sort of ppt/slides/slide*.xml
  if (slidePaths.length === 0) {
    slidePaths = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });
  }

  if (slidePaths.length === 0) {
    throw new Error('PPTX内にスライドデータが見つかりませんでした。');
  }

  const slides: PresentationSlide[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    onProgress?.(`PowerPoint スライド解析中 (${i + 1} / ${slidePaths.length})`);

    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;
    const xmlStr = await slideFile.async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');

    let titleText = '';
    const bodyLines: string[] = [];
    const keyPoints: string[] = [];

    const shapes = getElementsByLocalName(doc, 'sp');
    for (const sp of shapes) {
      const ph = getElementsByLocalName(sp, 'ph')[0];
      const phType = ph?.getAttribute('type') || '';
      const isSlideNum = phType === 'sldNum' || phType === 'ftr' || phType === 'dt';
      if (isSlideNum) continue;

      const isTitleShape = phType === 'title' || phType === 'ctrTitle';
      const lines = extractParagraphsFromContainer(sp);
      if (lines.length === 0) continue;

      if (isTitleShape && !titleText) {
        titleText = lines.map((l) => l.text).join(' ');
      } else {
        for (const l of lines) {
          if (l.isBullet) {
            keyPoints.push(l.text);
          } else {
            bodyLines.push(l.text);
          }
        }
      }
    }

    // Fallback if no explicit title placeholder was found
    if (!titleText && bodyLines.length > 0) {
      titleText = bodyLines.shift() || `スライド ${i + 1}`;
    } else if (!titleText && keyPoints.length > 0) {
      titleText = keyPoints.shift() || `スライド ${i + 1}`;
    }

    // Check speaker notes & embedded images via slide rels
    const slideFileName = slidePath.split('/').pop() || '';
    const relsPath = `ppt/slides/_rels/${slideFileName}.rels`;
    const relsFile = zip.file(relsPath);
    let summary = '';
    let imageDataUrl: string | undefined;

    if (relsFile) {
      const relsDoc = parser.parseFromString(await relsFile.async('string'), 'application/xml');
      const rels = getElementsByLocalName(relsDoc, 'Relationship');

      for (const rel of rels) {
        const type = rel.getAttribute('Type') || '';
        const target = rel.getAttribute('Target') || '';
        const resolved = resolveZipTarget('ppt/slides/', target);

        if (type.endsWith('/notesSlide') && !summary) {
          const notesFile = zip.file(resolved);
          if (notesFile) {
            const notesDoc = parser.parseFromString(await notesFile.async('string'), 'application/xml');
            const noteShapes = getElementsByLocalName(notesDoc, 'sp');
            const noteParts: string[] = [];
            for (const nsp of noteShapes) {
              const ph = getElementsByLocalName(nsp, 'ph')[0];
              if (ph?.getAttribute('type') === 'sldNum') continue;
              const nLines = extractParagraphsFromContainer(nsp);
              noteParts.push(...nLines.map((x) => x.text));
            }
            summary = noteParts.join(' ').trim();
          }
        }

        if (type.endsWith('/image') && !imageDataUrl) {
          const mime = mimeFromExt(resolved);
          const mediaFile = zip.file(resolved);
          if (mime && mediaFile) {
            const u8 = await mediaFile.async('uint8array');
            // Skip tiny decorative icons (< 4KB) when possible
            if (u8.byteLength >= 4096) {
              const blob = new Blob([u8.buffer as ArrayBuffer], { type: mime });
              imageDataUrl = await readBlobAsDataUrl(blob);
            }
          }
        }
      }
    }

    const hasText = Boolean(titleText || bodyLines.length > 0 || keyPoints.length > 0);
    if (!titleText) {
      titleText = `スライド ${i + 1}`;
    }

    // If PPTX slide only had bodyLines and no bullet markers, convert short multi-line points cleanly
    let finalBody = bodyLines.join('\n');
    const finalPoints = [...keyPoints];
    if (finalPoints.length === 0 && bodyLines.length >= 2 && bodyLines.length <= 6) {
      const allShort = bodyLines.every((l) => l.length <= 80);
      if (allShort) {
        finalPoints.push(...bodyLines);
        finalBody = '';
      }
    }

    slides.push({
      id: makeSlideId('pptx'),
      title: titleText,
      body: finalBody,
      keyPoints: finalPoints,
      summary: summary || undefined,
      imageDataUrl,
      imageOnlyMode: !hasText && Boolean(imageDataUrl),
    });
  }

  return {
    title: stripExt(file.name),
    slides,
  };
}

async function parsePdfFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<PresentationDeck> {
  onProgress?.(`${file.name} を読み込み中...`);
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;

  const total = Math.min(pdf.numPages, 60);
  const slides: PresentationSlide[] = [];
  const baseName = stripExt(file.name);

  for (let pageNum = 1; pageNum <= total; pageNum++) {
    onProgress?.(`PDFページをスライド変換中 (${pageNum} / ${total})`);
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 1440;
    const scale = Math.min(2.5, Math.max(1.2, targetWidth / Math.max(1, baseViewport.width)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.88);

    // Extract text as editable fallback / title
    let extractedTitle = `${baseName} (${pageNum}/${total})`;
    let extractedBody = '';
    try {
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .map((s) => s.trim())
        .filter(Boolean);
      if (strings.length > 0) {
        extractedTitle = strings[0].slice(0, 80);
        extractedBody = strings.slice(1).join(' ').slice(0, 800);
      }
    } catch {
      // Ignore text extraction failure on scanned PDFs
    }

    slides.push({
      id: makeSlideId('pdf'),
      title: extractedTitle,
      body: extractedBody,
      keyPoints: [],
      imageDataUrl,
      imageOnlyMode: true,
    });
  }

  return {
    title: baseName,
    slides,
  };
}

async function parseMarkdownOrTextFile(file: File): Promise<PresentationDeck> {
  const text = await file.text();
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    throw new Error('ファイルが空です。');
  }

  let rawBlocks: string[];
  if (/^-{3,}$/m.test(normalized)) {
    rawBlocks = normalized.split(/^-{3,}$/m);
  } else if (/^={3,}$/m.test(normalized)) {
    rawBlocks = normalized.split(/^={3,}$/m);
  } else if (file.name.toLowerCase().endsWith('.md') && /^#\s+/m.test(normalized)) {
    rawBlocks = normalized.split(/(?=^#\s+)/m);
  } else {
    rawBlocks = normalized.split(/\n{3,}/);
  }

  const slides: PresentationSlide[] = [];
  rawBlocks.forEach((block, idx) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    let title = '';
    const bodyLines: string[] = [];
    const keyPoints: string[] = [];
    let summary = '';

    for (const line of lines) {
      if (!title && /^#{1,3}\s+/.test(line)) {
        title = line.replace(/^#{1,3}\s+/, '').trim();
        continue;
      }
      if (/^(まとめ|Note|メモ)\s*[:：]/i.test(line)) {
        summary = line.replace(/^(まとめ|Note|メモ)\s*[:：]\s*/i, '').trim();
        continue;
      }
      if (/^<!--\s*note:\s*(.*?)\s*-->$/i.test(line)) {
        summary = line.replace(/^<!--\s*note:\s*/i, '').replace(/\s*-->$/, '').trim();
        continue;
      }
      if (/^([-*・]|(\d+[.)]))\s+/.test(line)) {
        keyPoints.push(line.replace(/^([-*・]|(\d+[.)]))\s+/, '').trim());
        continue;
      }
      if (!title) {
        title = line;
      } else {
        bodyLines.push(line);
      }
    }

    slides.push({
      id: makeSlideId('txt'),
      title: title || `スライド ${idx + 1}`,
      body: bodyLines.join('\n'),
      keyPoints,
      summary: summary || undefined,
    });
  });

  if (slides.length === 0) {
    throw new Error('有効なスライド内容を解析できませんでした。');
  }

  return {
    title: stripExt(file.name),
    slides,
  };
}

async function parseJsonDeckFile(file: File): Promise<PresentationDeck> {
  const raw = JSON.parse(await file.text());
  const candidateSlides = Array.isArray(raw) ? raw : Array.isArray(raw?.slides) ? raw.slides : null;
  if (!candidateSlides || candidateSlides.length === 0) {
    throw new Error('JSONファイルに有効な slides 配列が含まれていません。');
  }

  const slides: PresentationSlide[] = candidateSlides.map((s: Record<string, unknown>, idx: number) => ({
    id: typeof s.id === 'string' && s.id ? s.id : makeSlideId('json'),
    title: typeof s.title === 'string' && s.title.trim() ? s.title : `スライド ${idx + 1}`,
    body: typeof s.body === 'string' ? s.body : '',
    keyPoints: Array.isArray(s.keyPoints)
      ? s.keyPoints.filter((k): k is string => typeof k === 'string')
      : [],
    summary: typeof s.summary === 'string' ? s.summary : undefined,
    diagramIdea: typeof s.diagramIdea === 'string' ? s.diagramIdea : undefined,
    imageDataUrl: typeof s.imageDataUrl === 'string' ? s.imageDataUrl : undefined,
    imageOnlyMode: Boolean(s.imageOnlyMode),
  }));

  return {
    title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title : stripExt(file.name),
    slides,
  };
}

export async function importSlidesFromFiles(
  files: File[],
  onProgress?: (msg: string) => void
): Promise<PresentationDeck> {
  if (files.length === 0) {
    throw new Error('ファイルが選択されていません。');
  }

  const sortedFiles = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, 'ja', { numeric: true })
  );

  const allImages = sortedFiles.every((f) => {
    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    return IMAGE_EXTS.has(ext);
  });

  if (allImages) {
    const slides: PresentationSlide[] = [];
    for (let i = 0; i < sortedFiles.length; i++) {
      const f = sortedFiles[i];
      onProgress?.(`画像スライドを読み込み中 (${i + 1} / ${sortedFiles.length})`);
      const dataUrl = await readBlobAsDataUrl(f);
      slides.push({
        id: makeSlideId('img'),
        title: stripExt(f.name),
        body: '',
        keyPoints: [],
        imageDataUrl: dataUrl,
        imageOnlyMode: true,
      });
    }
    return {
      title: sortedFiles.length === 1 ? stripExt(sortedFiles[0].name) : '画像スライド集',
      slides,
    };
  }

  const combinedSlides: PresentationSlide[] = [];
  let deckTitle = stripExt(sortedFiles[0].name);

  for (const file of sortedFiles) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    let parsed: PresentationDeck;

    if (ext === 'pptx') {
      parsed = await parsePptxFile(file, onProgress);
    } else if (ext === 'pdf') {
      parsed = await parsePdfFile(file, onProgress);
    } else if (ext === 'md' || ext === 'txt') {
      parsed = await parseMarkdownOrTextFile(file);
    } else if (ext === 'json') {
      parsed = await parseJsonDeckFile(file);
    } else if (IMAGE_EXTS.has(ext)) {
      const dataUrl = await readBlobAsDataUrl(file);
      parsed = {
        title: stripExt(file.name),
        slides: [
          {
            id: makeSlideId('img'),
            title: stripExt(file.name),
            body: '',
            keyPoints: [],
            imageDataUrl: dataUrl,
            imageOnlyMode: true,
          },
        ],
      };
    } else {
      throw new Error(
        `非対応のファイル形式です（${file.name}）。PPTX, PDF, MD, TXT, JSON, PNG, JPG に対応しています。`
      );
    }

    if (combinedSlides.length === 0) {
      deckTitle = parsed.title;
    }
    combinedSlides.push(...parsed.slides);
  }

  return {
    title: deckTitle,
    slides: combinedSlides,
  };
}

export function exportDeckAsJson(deck: PresentationDeck) {
  const payload = JSON.stringify(deck, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(deck.title || 'classflow-slides').replace(/[\\/:*?"<>|]/g, '_')}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
