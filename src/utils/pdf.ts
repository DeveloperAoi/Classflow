import { jsPDF } from 'jspdf';

export interface PdfSection {
  heading?: string;
  lines: string[];
}

/**
 * Canvasベースで日本語文字を明瞭にレンダリングし、複数ページのA4 PDFとして出力するユーティリティ。
 */
export function exportStructuredPdf(options: {
  filename: string;
  title: string;
  subtitle?: string;
  sections: PdfSection[];
}) {
  const { filename, title, subtitle, sections } = options;
  const pageWidth = 1240;
  const pageHeight = 1754; // A4 @ 150dpi
  const margin = 84;
  const contentWidth = pageWidth - margin * 2;

  const pages: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    pages.push(canvas);
    return ctx;
  };

  let ctx = createPageCanvas();
  let y = margin;

  // Header
  ctx.fillStyle = '#4F6EF7';
  ctx.fillRect(margin, y, 8, 44);
  ctx.fillStyle = '#172033';
  ctx.font = 'bold 34px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, margin + 24, y + 34);
  y += 58;

  if (subtitle) {
    ctx.fillStyle = '#64748B';
    ctx.font = '20px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, margin + 24, y);
    y += 32;
  }

  ctx.strokeStyle = '#E8ECF2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(pageWidth - margin, y);
  ctx.stroke();
  y += 36;

  const wrapText = (text: string, font: string, maxWidth: number): string[] => {
    ctx.font = font;
    const rawLines = text.split('\n');
    const wrapped: string[] = [];
    for (const raw of rawLines) {
      if (!raw) {
        wrapped.push('');
        continue;
      }
      let current = '';
      for (const char of raw) {
        const test = current + char;
        if (ctx.measureText(test).width > maxWidth && current.length > 0) {
          wrapped.push(current);
          current = char;
        } else {
          current = test;
        }
      }
      if (current) wrapped.push(current);
    }
    return wrapped;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      ctx = createPageCanvas();
      y = margin;
    }
  };

  for (const sec of sections) {
    if (sec.heading) {
      ensureSpace(64);
      ctx.fillStyle = '#172033';
      ctx.font = 'bold 24px "Noto Sans JP", sans-serif';
      ctx.fillText(sec.heading, margin, y);
      y += 34;
    }

    const bodyFont = '20px "Noto Sans JP", sans-serif';
    for (const line of sec.lines) {
      const wrapped = wrapText(line, bodyFont, contentWidth);
      for (const wLine of wrapped) {
        ensureSpace(32);
        ctx.fillStyle = '#334155';
        ctx.font = bodyFont;
        ctx.fillText(wLine, margin, y);
        y += 30;
      }
      y += 6;
    }
    y += 18;
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportCanvasToPdf(canvas: HTMLCanvasElement, filename: string) {
  const landscape = canvas.width > canvas.height;
  const pdf = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const availW = pdfW - margin * 2;
  const availH = pdfH - margin * 2;
  const ratio = Math.min(availW / canvas.width, availH / canvas.height);
  const drawW = canvas.width * ratio;
  const drawH = canvas.height * ratio;
  const x = (pdfW - drawW) / 2;
  const y = (pdfH - drawH) / 2;
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, drawW, drawH);
  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
