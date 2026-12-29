import { SubtitlePosition } from '../types/project';

export interface ParsedSubtitle {
  start: number;
  end: number;
  text: string;
}

export interface RecorderFormatInfo {
  supported: boolean;
  mimeType: string;
  extension: 'mp4' | 'webm';
  label: string;
}

export function formatTimeShort(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatClockMMSS(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseTimestamp(token: string): number | null {
  const cleaned = token.trim().replace(',', '.');
  const match = cleaned.match(/^(\d{1,2}):(\d{2}(?:\.\d+)?)$/);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

/**
 * Converte linhas de legenda em intervalos de tempo:
 * - Suporta "00:00-00:03 texto" (ou "00:00 - 00:03.5 texto")
 * - Linhas sem tempo são distribuídas proporcionalmente na duração total dos clipes
 */
export function parseSubtitles(rawText: string, clipsDuration: number): ParsedSubtitle[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const timedRegex = /^(\d{1,2}:\d{2}(?:[.,]\d+)?)\s*[-–—]\s*(\d{1,2}:\d{2}(?:[.,]\d+)?)\s+(.+)$/;
  const safeDuration = clipsDuration > 0 ? clipsDuration : Math.max(8, lines.length * 3);

  const untimedIndexes: number[] = [];
  const entries: Array<ParsedSubtitle | { text: string; untimed: true }> = [];

  lines.forEach((line) => {
    const match = line.match(timedRegex);
    if (match) {
      const start = parseTimestamp(match[1]);
      const end = parseTimestamp(match[2]);
      const text = match[3].trim();
      if (start !== null && end !== null && end > start && text) {
        entries.push({ start, end, text });
        return;
      }
    }
    untimedIndexes.push(entries.length);
    entries.push({ text: line, untimed: true });
  });

  if (untimedIndexes.length === lines.length) {
    // Todas as linhas sem tempo: distribuição proporcional pelo tamanho do texto
    const totalChars = lines.reduce((sum, l) => sum + Math.max(6, l.length), 0);
    let cursor = 0;
    return lines.map((text, idx) => {
      const weight = Math.max(6, text.length) / totalChars;
      const start = cursor;
      const end = idx === lines.length - 1 ? safeDuration : cursor + safeDuration * weight;
      cursor = end;
      return { start, end, text };
    });
  }

  // Mistura de linhas com e sem tempo: distribui as sem tempo uniformemente
  const slice = safeDuration / Math.max(1, untimedIndexes.length);
  let untimedCount = 0;
  return entries.map((entry) => {
    if ('untimed' in entry) {
      const start = untimedCount * slice;
      const end = start + slice;
      untimedCount += 1;
      return { start, end, text: entry.text };
    }
    return entry;
  });
}

export function detectBestRecorderFormat(): RecorderFormatInfo {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return {
      supported: false,
      mimeType: '',
      extension: 'webm',
      label: 'Exportação não suportada neste navegador',
    };
  }

  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm'; label: string }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264 + AAC)' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264 + AAC)' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9 + Opus)' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM (VP8 + Opus)' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM (VP9)' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
  ];

  for (const candidate of candidates) {
    try {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return { supported: true, ...candidate };
      }
    } catch {
      // Segue para o próximo codec
    }
  }

  return {
    supported: true,
    mimeType: '',
    extension: 'webm',
    label: 'WebM (padrão do aparelho)',
  };
}

/**
 * Desenha um vídeo ou canvas/imagem preenchendo totalmente o quadro 9:16 ("cover") sem distorcer.
 */
export function drawCoverFrame(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): void {
  if (!srcWidth || !srcHeight) return;
  const srcRatio = srcWidth / srcHeight;
  const dstRatio = dstWidth / dstHeight;

  let drawX = 0;
  let drawY = 0;
  let drawW = dstWidth;
  let drawH = dstHeight;

  if (srcRatio > dstRatio) {
    // Fonte mais larga que 9:16: corta laterais
    drawH = dstHeight;
    drawW = dstHeight * srcRatio;
    drawX = (dstWidth - drawW) / 2;
  } else {
    // Fonte mais alta que 9:16: corta topo/base
    drawW = dstWidth;
    drawH = dstWidth / srcRatio;
    drawY = (dstHeight - drawH) / 2;
  }

  ctx.drawImage(source, drawX, drawY, drawW, drawH);
}

export function drawSubtitleOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  canvasWidth: number,
  canvasHeight: number,
  fontSize: number,
  color: string,
  position: SubtitlePosition
): void {
  const trimmed = text.trim();
  if (!trimmed) return;

  const safeFontSize = Math.min(72, Math.max(20, fontSize));
  const maxWidth = canvasWidth * 0.86;
  const lineHeight = safeFontSize * 1.26;
  ctx.save();
  ctx.font = `700 ${safeFontSize}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Quebra automática de linhas
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const totalTextHeight = lines.length * lineHeight;
  const padX = 24;
  const padY = 14;
  const centerY =
    position === 'centro'
      ? canvasHeight * 0.5
      : canvasHeight - Math.max(115, totalTextHeight * 0.5 + 88);

  const maxLineWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const boxW = Math.min(canvasWidth - 36, maxLineWidth + padX * 2);
  const boxH = totalTextHeight + padY * 2;
  const boxX = (canvasWidth - boxW) / 2;
  const boxY = centerY - boxH / 2;

  // Fundo semitransparente arredondado para garantir legibilidade em qualquer cena
  const radius = 16;
  ctx.fillStyle = 'rgba(11, 12, 14, 0.72)';
  ctx.beginPath();
  ctx.moveTo(boxX + radius, boxY);
  ctx.lineTo(boxX + boxW - radius, boxY);
  ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + radius);
  ctx.lineTo(boxX + boxW, boxY + boxH - radius);
  ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - radius, boxY + boxH);
  ctx.lineTo(boxX + radius, boxY + boxH);
  ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - radius);
  ctx.lineTo(boxX, boxY + radius);
  ctx.quadraticCurveTo(boxX, boxY, boxX + radius, boxY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color || '#FFFFFF';
  ctx.lineWidth = Math.max(2, Math.round(safeFontSize * 0.08));
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';

  lines.forEach((line, idx) => {
    const y = centerY - ((lines.length - 1) * lineHeight) / 2 + idx * lineHeight;
    ctx.strokeText(line, canvasWidth / 2, y);
    ctx.fillText(line, canvasWidth / 2, y);
  });

  ctx.restore();
}

export async function loadMediaDuration(url: string, kind: 'video' | 'audio'): Promise<number> {
  return new Promise((resolve, reject) => {
    const el = document.createElement(kind);
    el.preload = 'metadata';
    el.muted = true;
    const cleanup = () => {
      el.removeAttribute('src');
      el.load();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Tempo esgotado ao ler o arquivo.'));
    }, 10000);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      cleanup();
      resolve(dur);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error(`Não foi possível ler este arquivo de ${kind === 'video' ? 'vídeo' : 'áudio'}.`));
    };
    el.src = url;
  });
}

export async function captureFrameAsDataUrl(
  url: string,
  timeSec: number,
  width: number,
  height: number,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Tempo esgotado ao capturar frame do vídeo.'));
    }, 12000);

    video.onloadedmetadata = () => {
      const target = Math.min(Math.max(0, timeSec), Math.max(0, (video.duration || 0) - 0.05));
      try {
        video.currentTime = target;
      } catch {
        window.clearTimeout(timer);
        cleanup();
        reject(new Error('Não foi possível posicionar o vídeo no frame desejado.'));
      }
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Contexto 2D indisponível.');
        }
        ctx.fillStyle = '#0B0C0E';
        ctx.fillRect(0, 0, width, height);
        drawCoverFrame(ctx, video, video.videoWidth || width, video.videoHeight || height, width, height);
        const dataUrl = canvas.toDataURL(mimeType, 0.92);
        window.clearTimeout(timer);
        cleanup();
        resolve(dataUrl);
      } catch (err) {
        window.clearTimeout(timer);
        cleanup();
        reject(err instanceof Error ? err : new Error('Falha ao desenhar frame.'));
      }
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Erro ao decodificar o vídeo para capturar a capa.'));
    };

    video.src = url;
  });
}
