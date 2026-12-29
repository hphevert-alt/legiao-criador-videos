import { ChangeEvent, DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CopyPlus,
  Download,
  Film,
  GripVertical,
  Image as ImageIcon,
  Music,
  Pause,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  EditorMetadata,
  EditorSceneRef,
  GeneratorBalances,
  QueueItem,
  SubtitlePosition,
  VideoProject,
} from '../types/project';
import { createId } from '../data/defaultProject';
import { GeneratorsPanel } from './GeneratorsPanel';
import {
  captureFrameAsDataUrl,
  detectBestRecorderFormat,
  drawCoverFrame,
  drawSubtitleOnCanvas,
  formatClockMMSS,
  formatTimeShort,
  loadMediaDuration,
  parseSubtitles,
} from '../utils/editorHelpers';

export interface LoadedClip {
  id: string;
  name: string;
  url: string;
  durationSec: number;
  trimStart: number;
  trimEnd: number;
  thumbnailUrl: string;
  sceneId?: string;
  sceneNumber?: number;
}

export interface LoadedAudio {
  name: string;
  url: string;
  durationSec: number;
}

interface EditorViewProps {
  project: VideoProject;
  editorMeta: EditorMetadata;
  clips: LoadedClip[];
  narration: LoadedAudio | null;
  music: LoadedAudio | null;
  onUpdateMeta: (patch: Partial<EditorMetadata>) => void;
  onUpdateQueueScene: (id: string, patch: Partial<QueueItem>) => void;
  onSetClips: (updater: (prev: LoadedClip[]) => LoadedClip[]) => void;
  onSetNarration: (audio: LoadedAudio | null) => void;
  onSetMusic: (audio: LoadedAudio | null) => void;
  onNotify: (msg: string) => void;
}

const CANVAS_W = 720;
const CANVAS_H = 1280;
const SUBTITLE_COLORS = ['#FFFFFF', '#FDE047', '#F59E0B', '#38BDF8', '#FCA5A5'];

interface TimelineSegment {
  kind: 'cover' | 'clip';
  start: number;
  end: number;
  duration: number;
  clipIndex?: number;
  clip?: LoadedClip;
}

interface AudioGraph {
  ctx: AudioContext;
  videoGain: GainNode;
  narrationGain: GainNode;
  musicGain: GainNode;
  exportDest: MediaStreamAudioDestinationNode | null;
  connectedEls: WeakSet<HTMLMediaElement>;
}

export function EditorView({
  project,
  editorMeta,
  clips,
  narration,
  music,
  onUpdateMeta,
  onUpdateQueueScene,
  onSetClips,
  onSetNarration,
  onSetMusic,
  onNotify,
}: EditorViewProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const narrationElRef = useRef<HTMLAudioElement | null>(null);
  const musicElRef = useRef<HTMLAudioElement | null>(null);
  const audioGraphRef = useRef<AudioGraph | null>(null);
  const coverImageObjRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const exportCancelledRef = useRef(false);
  const exportUrlRef = useRef<string | null>(null);
  const currentClipSrcIdRef = useRef<string | null>(null);
  const lastPreviewTimeRef = useRef<number>(0);

  const [isImporting, setIsImporting] = useState(false);
  const [isImportingScene, setIsImportingScene] = useState(false);
  const [pendingDuplicate, setPendingDuplicate] = useState<{
    scene: QueueItem;
    newClip: LoadedClip;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [coverDataUrl, setCoverDataUrl] = useState<string>('');
  const [isCapturingCover, setIsCapturingCover] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeLabel, setActiveLabel] = useState<string>('Sem clipes importados');

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideo, setExportedVideo] = useState<{
    url: string;
    filename: string;
    sizeMb: string;
    label: string;
  } | null>(null);

  const formatInfo = useMemo(() => detectBestRecorderFormat(), []);

  // Segmentos da linha do tempo (capa opcional 1s + clipes respeitando cortes)
  const { segments, clipsTotalDuration, totalDuration } = useMemo(() => {
    const segs: TimelineSegment[] = [];
    let cursor = 0;
    const includeCover = editorMeta.includeCover1s && Boolean(coverDataUrl);
    if (includeCover) {
      segs.push({ kind: 'cover', start: 0, end: 1, duration: 1 });
      cursor = 1;
    }
    let clipsDur = 0;
    clips.forEach((clip, idx) => {
      const validDur = Math.max(0.1, clip.trimEnd - clip.trimStart);
      segs.push({
        kind: 'clip',
        start: cursor,
        end: cursor + validDur,
        duration: validDur,
        clipIndex: idx,
        clip,
      });
      cursor += validDur;
      clipsDur += validDur;
    });
    return { segments: segs, clipsTotalDuration: clipsDur, totalDuration: cursor };
  }, [clips, coverDataUrl, editorMeta.includeCover1s]);

  const parsedSubtitles = useMemo(
    () => parseSubtitles(editorMeta.subtitlesText, clipsTotalDuration),
    [editorMeta.subtitlesText, clipsTotalDuration]
  );

  // Mantém metadados de clipes sincronizados com localStorage
  useEffect(() => {
    onUpdateMeta({
      clipsMeta: clips.map((c) => ({
        id: c.id,
        name: c.name,
        durationSec: c.durationSec,
        trimStart: c.trimStart,
        trimEnd: c.trimEnd,
        sceneId: c.sceneId,
        sceneNumber: c.sceneNumber,
      })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips]);

  // Limpa URLs de exportação quando desmonta ou substitui
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
    };
  }, []);

  // Carrega imagem de capa em memória quando coverDataUrl muda
  useEffect(() => {
    if (!coverDataUrl) {
      coverImageObjRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      coverImageObjRef.current = img;
    };
    img.src = coverDataUrl;
  }, [coverDataUrl]);

  const firstClip = clips[0];
  const captureCoverFromFirstClip = useCallback(
    async (clip: LoadedClip | undefined) => {
      if (!clip) {
        setCoverDataUrl('');
        return;
      }
      setIsCapturingCover(true);
      setErrorMsg(null);
      try {
        const dataUrl = await captureFrameAsDataUrl(
          clip.url,
          clip.trimStart,
          CANVAS_W,
          CANVAS_H,
          'image/jpeg'
        );
        setCoverDataUrl(dataUrl);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? `Capa: ${err.message}`
            : 'Não foi possível capturar o primeiro frame para a capa.'
        );
      } finally {
        setIsCapturingCover(false);
      }
    },
    []
  );

  // Atualiza a capa automaticamente quando o primeiro clipe ou seu corte inicial muda
  useEffect(() => {
    if (!firstClip) {
      setCoverDataUrl('');
      return;
    }
    const timer = window.setTimeout(() => {
      captureCoverFromFirstClip(firstClip);
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstClip?.id, firstClip?.url, firstClip?.trimStart]);

  // Atualiza volumes em tempo real no AudioContext se estiver ativo
  useEffect(() => {
    const graph = audioGraphRef.current;
    if (!graph) return;
    graph.videoGain.gain.value = editorMeta.clipsAudioMuted ? 0 : editorMeta.clipsAudioVolume;
    graph.narrationGain.gain.value = editorMeta.narrationMuted ? 0 : editorMeta.narrationVolume;
    graph.musicGain.gain.value = editorMeta.musicMuted ? 0 : editorMeta.musicVolume;
  }, [
    editorMeta.clipsAudioMuted,
    editorMeta.clipsAudioVolume,
    editorMeta.narrationMuted,
    editorMeta.narrationVolume,
    editorMeta.musicMuted,
    editorMeta.musicVolume,
  ]);

  // Atualiza elemento de música (loop)
  useEffect(() => {
    if (musicElRef.current) {
      musicElRef.current.loop = editorMeta.musicLoop;
    }
  }, [editorMeta.musicLoop]);

  const ensureAudioGraph = useCallback((): AudioGraph | null => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      if (!audioGraphRef.current) {
        const ctx = new AudioCtx();
        const videoGain = ctx.createGain();
        const narrationGain = ctx.createGain();
        const musicGain = ctx.createGain();
        const exportDest =
          typeof ctx.createMediaStreamDestination === 'function'
            ? ctx.createMediaStreamDestination()
            : null;

        videoGain.gain.value = editorMeta.clipsAudioMuted ? 0 : editorMeta.clipsAudioVolume;
        narrationGain.gain.value = editorMeta.narrationMuted ? 0 : editorMeta.narrationVolume;
        musicGain.gain.value = editorMeta.musicMuted ? 0 : editorMeta.musicVolume;

        videoGain.connect(ctx.destination);
        narrationGain.connect(ctx.destination);
        musicGain.connect(ctx.destination);

        if (exportDest) {
          videoGain.connect(exportDest);
          narrationGain.connect(exportDest);
          musicGain.connect(exportDest);
        }

        audioGraphRef.current = {
          ctx,
          videoGain,
          narrationGain,
          musicGain,
          exportDest,
          connectedEls: new WeakSet<HTMLMediaElement>(),
        };
      }

      const graph = audioGraphRef.current;
      if (graph.ctx.state === 'suspended') {
        graph.ctx.resume().catch(() => {});
      }

      const connectEl = (el: HTMLMediaElement | null, gain: GainNode) => {
        if (!el || graph.connectedEls.has(el)) return;
        try {
          const source = graph.ctx.createMediaElementSource(el);
          source.connect(gain);
          graph.connectedEls.add(el);
        } catch {
          // Elemento já conectado em outro nó
        }
      };

      connectEl(videoElRef.current, graph.videoGain);
      connectEl(narrationElRef.current, graph.narrationGain);
      connectEl(musicElRef.current, graph.musicGain);

      return graph;
    } catch {
      return null;
    }
  }, [
    editorMeta.clipsAudioMuted,
    editorMeta.clipsAudioVolume,
    editorMeta.narrationMuted,
    editorMeta.narrationVolume,
    editorMeta.musicMuted,
    editorMeta.musicVolume,
  ]);

  const stopAllMedia = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    videoElRef.current?.pause();
    narrationElRef.current?.pause();
    musicElRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const findSegmentAt = useCallback(
    (timeSec: number): TimelineSegment | null => {
      if (segments.length === 0) return null;
      for (const seg of segments) {
        if (timeSec >= seg.start && timeSec < seg.end) {
          return seg;
        }
      }
      return segments[segments.length - 1];
    },
    [segments]
  );

  const getSubtitleAt = useCallback(
    (timelineTime: number): string => {
      const offset = editorMeta.includeCover1s && coverDataUrl ? 1 : 0;
      const clipsTime = timelineTime - offset;
      if (clipsTime < 0) return '';
      const active = parsedSubtitles.find((s) => clipsTime >= s.start && clipsTime <= s.end);
      return active ? active.text : '';
    },
    [parsedSubtitles, editorMeta.includeCover1s, coverDataUrl]
  );

  const drawFrameAt = useCallback(
    (timelineTime: number, drawVideoElement: boolean) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const seg = findSegmentAt(timelineTime);
      if (!seg) {
        // Estado vazio elegante dentro do quadro 9:16
        ctx.fillStyle = '#14171D';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(36, 36, CANVAS_W - 72, CANVAS_H - 72);
        ctx.fillStyle = '#A8AEB8';
        ctx.textAlign = 'center';
        ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Prévia 9:16', CANVAS_W / 2, CANVAS_H / 2 - 16);
        ctx.fillStyle = '#7C8492';
        ctx.font = '400 20px "DM Sans", sans-serif';
        ctx.fillText('Importe clipes para montar seu vídeo', CANVAS_W / 2, CANVAS_H / 2 + 24);
        return;
      }

      if (seg.kind === 'cover' && coverImageObjRef.current) {
        drawCoverFrame(
          ctx,
          coverImageObjRef.current,
          coverImageObjRef.current.naturalWidth || CANVAS_W,
          coverImageObjRef.current.naturalHeight || CANVAS_H,
          CANVAS_W,
          CANVAS_H
        );
      } else if (seg.kind === 'clip') {
        const videoEl = videoElRef.current;
        if (drawVideoElement && videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          drawCoverFrame(ctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, CANVAS_W, CANVAS_H);
        } else if (coverImageObjRef.current) {
          drawCoverFrame(
            ctx,
            coverImageObjRef.current,
            coverImageObjRef.current.naturalWidth || CANVAS_W,
            coverImageObjRef.current.naturalHeight || CANVAS_H,
            CANVAS_W,
            CANVAS_H
          );
        }
      }

      const subtitle = getSubtitleAt(timelineTime);
      if (subtitle) {
        drawSubtitleOnCanvas(
          ctx,
          subtitle,
          CANVAS_W,
          CANVAS_H,
          editorMeta.subtitleFontSize,
          editorMeta.subtitleColor,
          editorMeta.subtitlePosition
        );
      }
    },
    [
      findSegmentAt,
      getSubtitleAt,
      editorMeta.subtitleFontSize,
      editorMeta.subtitleColor,
      editorMeta.subtitlePosition,
    ]
  );

  // Redesenha frame estático quando legendas/capa/ordem mudam e não está reproduzindo
  useEffect(() => {
    if (isPlaying || isExporting) return;
    const clamped = Math.min(currentTime, Math.max(0, totalDuration));
    drawFrameAt(clamped, Boolean(videoElRef.current && videoElRef.current.readyState >= 2));
    const seg = findSegmentAt(clamped);
    if (!seg) setActiveLabel('Sem clipes importados');
    else if (seg.kind === 'cover') setActiveLabel('Capa de abertura (1,0s)');
    else if (seg.clip) setActiveLabel(`Clipe ${(seg.clipIndex ?? 0) + 1} · ${seg.clip.name}`);
  }, [
    isPlaying,
    isExporting,
    currentTime,
    totalDuration,
    drawFrameAt,
    findSegmentAt,
    coverDataUrl,
    editorMeta.subtitlesText,
    editorMeta.subtitleColor,
    editorMeta.subtitleFontSize,
    editorMeta.subtitlePosition,
  ]);

  const syncClipElementTo = useCallback(
    async (clip: LoadedClip, localTime: number, shouldPlay: boolean) => {
      const videoEl = videoElRef.current;
      if (!videoEl) return;
      const targetTime = Math.min(
        Math.max(clip.trimStart, clip.trimStart + localTime),
        Math.max(clip.trimStart, clip.trimEnd - 0.02)
      );

      if (currentClipSrcIdRef.current !== clip.id || videoEl.getAttribute('data-clip-url') !== clip.url) {
        currentClipSrcIdRef.current = clip.id;
        videoEl.setAttribute('data-clip-url', clip.url);
        videoEl.src = clip.url;
        videoEl.load();
        await new Promise<void>((resolve) => {
          const onReady = () => {
            videoEl.removeEventListener('loadeddata', onReady);
            videoEl.removeEventListener('error', onReady);
            resolve();
          };
          videoEl.addEventListener('loadeddata', onReady);
          videoEl.addEventListener('error', onReady);
          window.setTimeout(onReady, 1500);
        });
      }

      if (Math.abs(videoEl.currentTime - targetTime) > 0.25) {
        try {
          videoEl.currentTime = targetTime;
        } catch {
          // Ignora seek inválido durante troca rápida
        }
      }

      if (shouldPlay && videoEl.paused) {
        try {
          await videoEl.play();
        } catch {
          // Autoplay bloqueado ou troca rápida
        }
      }
    },
    []
  );

  // Inicia reprodução da prévia inteira (com áudio sincronizado)
  const handleStartPreview = useCallback(async () => {
    if (segments.length === 0 || isExporting) return;
    setErrorMsg(null);
    ensureAudioGraph();

    const startFrom = currentTime >= totalDuration - 0.1 ? 0 : currentTime;
    const wallStart = performance.now() - startFrom * 1000;
    lastPreviewTimeRef.current = startFrom;
    setIsPlaying(true);

    const coverOffset = editorMeta.includeCover1s && coverDataUrl ? 1 : 0;

    const startAudiosAt = (t: number) => {
      const audioPos = Math.max(0, t - coverOffset);
      if (narrationElRef.current && narration) {
        if (audioPos < narration.durationSec) {
          narrationElRef.current.currentTime = audioPos;
          narrationElRef.current.play().catch(() => {});
        }
      }
      if (musicElRef.current && music) {
        const musicPos = editorMeta.musicLoop && music.durationSec > 0 ? audioPos % music.durationSec : audioPos;
        if (musicPos < music.durationSec) {
          musicElRef.current.currentTime = musicPos;
          musicElRef.current.play().catch(() => {});
        }
      }
    };

    if (startFrom >= coverOffset) {
      startAudiosAt(startFrom);
    }

    let startedAudioAfterCover = startFrom >= coverOffset;
    let activeClipId = '';

    const tick = (now: number) => {
      const elapsed = (now - wallStart) / 1000;
      if (elapsed >= totalDuration) {
        stopAllMedia();
        setCurrentTime(0);
        return;
      }

      setCurrentTime(elapsed);

      if (!startedAudioAfterCover && elapsed >= coverOffset) {
        startedAudioAfterCover = true;
        startAudiosAt(elapsed);
      }

      const seg = findSegmentAt(elapsed);
      if (seg?.kind === 'cover') {
        setActiveLabel('Capa de abertura (1,0s)');
        videoElRef.current?.pause();
        drawFrameAt(elapsed, false);
      } else if (seg?.kind === 'clip' && seg.clip) {
        setActiveLabel(`Clipe ${(seg.clipIndex ?? 0) + 1} · ${seg.clip.name}`);
        const localTime = elapsed - seg.start;
        if (activeClipId !== seg.clip.id) {
          activeClipId = seg.clip.id;
          syncClipElementTo(seg.clip, localTime, true);
        } else if (videoElRef.current && videoElRef.current.paused) {
          videoElRef.current.play().catch(() => {});
        }
        drawFrameAt(elapsed, true);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [
    segments.length,
    isExporting,
    currentTime,
    totalDuration,
    ensureAudioGraph,
    editorMeta.includeCover1s,
    editorMeta.musicLoop,
    coverDataUrl,
    narration,
    music,
    stopAllMedia,
    findSegmentAt,
    drawFrameAt,
    syncClipElementTo,
  ]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopAllMedia();
    } else {
      handleStartPreview();
    }
  };

  const handleSeek = (value: number) => {
    stopAllMedia();
    const next = Math.min(Math.max(0, value), Math.max(0, totalDuration));
    setCurrentTime(next);
    const seg = findSegmentAt(next);
    if (seg?.kind === 'clip' && seg.clip) {
      syncClipElementTo(seg.clip, next - seg.start, false).then(() => drawFrameAt(next, true));
    } else {
      drawFrameAt(next, false);
    }
  };

  // Importação de múltiplos clipes de vídeo
  const readVideoFileAsClip = async (
    file: File,
    sceneMeta?: { sceneId: string; sceneNumber: number }
  ): Promise<LoadedClip> => {
    const url = URL.createObjectURL(file);
    try {
      const dur = await loadMediaDuration(url, 'video');
      if (dur <= 0) throw new Error('Duração inválida.');
      let thumb = '';
      try {
        thumb = await captureFrameAsDataUrl(url, Math.min(0.2, dur * 0.1), 144, 256, 'image/jpeg');
      } catch {
        thumb = '';
      }
      return {
        id: createId('clip'),
        name: file.name,
        url,
        durationSec: Number(dur.toFixed(2)),
        trimStart: 0,
        trimEnd: Number(dur.toFixed(2)),
        thumbnailUrl: thumb,
        sceneId: sceneMeta?.sceneId,
        sceneNumber: sceneMeta?.sceneNumber,
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  };

  const insertClipInSceneOrder = (prev: LoadedClip[], clip: LoadedClip): LoadedClip[] => {
    const targetNum = clip.sceneNumber;
    if (!targetNum) return [...prev, clip];
    const next = [...prev];
    const insertAt = next.findIndex((c) => c.sceneNumber !== undefined && c.sceneNumber > targetNum);
    if (insertAt === -1) {
      next.push(clip);
    } else {
      next.splice(insertAt, 0, clip);
    }
    return next;
  };

  const commitSceneClip = (scene: QueueItem, newClip: LoadedClip, mode: 'replace' | 'keep') => {
    onSetClips((prev) => {
      if (mode === 'replace') {
        const idx = prev.findIndex((c) => c.sceneId === scene.id);
        if (idx >= 0) {
          const old = prev[idx];
          const next = [...prev];
          next[idx] = newClip;
          if (!next.some((c) => c.url === old.url)) {
            URL.revokeObjectURL(old.url);
          }
          return next;
        }
      }
      return insertClipInSceneOrder(prev, newClip);
    });
    onUpdateQueueScene(scene.id, { status: 'na montagem' });
    setPendingDuplicate(null);
    onNotify(
      mode === 'replace'
        ? `Clipe da Cena ${scene.sceneNumber} substituído e marcado "na montagem".`
        : `Clipe da Cena ${scene.sceneNumber} adicionado à montagem.`
    );
  };

  const handleImportSceneClip = async (scene: QueueItem, file: File) => {
    setIsImportingScene(true);
    setErrorMsg(null);
    try {
      const sceneNum = scene.sceneNumber || project.queue.findIndex((s) => s.id === scene.id) + 1 || 1;
      const newClip = await readVideoFileAsClip(file, { sceneId: scene.id, sceneNumber: sceneNum });
      const alreadyExists = clips.some((c) => c.sceneId === scene.id);
      if (alreadyExists) {
        setPendingDuplicate({ scene, newClip });
      } else {
        commitSceneClip(scene, newClip, 'keep');
      }
    } catch {
      setErrorMsg(`Não foi possível ler "${file.name}". Use um vídeo MP4 ou WebM válido.`);
    } finally {
      setIsImportingScene(false);
    }
  };

  const handleImportVideos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setIsImporting(true);
    setErrorMsg(null);
    const loaded: LoadedClip[] = [];
    const failedNames: string[] = [];

    for (const file of files) {
      try {
        loaded.push(await readVideoFileAsClip(file));
      } catch {
        failedNames.push(file.name);
      }
    }

    if (loaded.length > 0) {
      onSetClips((prev) => [...prev, ...loaded]);
      onNotify(`${loaded.length} ${loaded.length === 1 ? 'clipe importado' : 'clipes importados'}.`);
    }
    if (failedNames.length > 0) {
      setErrorMsg(`Não foi possível ler: ${failedNames.join(', ')}. Tente converter para MP4 ou WebM.`);
    }
    setIsImporting(false);
  };

  const handleImportAudio = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'narration' | 'music'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);

    const url = URL.createObjectURL(file);
    try {
      const dur = await loadMediaDuration(url, 'audio');
      if (kind === 'narration') {
        if (narration?.url) URL.revokeObjectURL(narration.url);
        onSetNarration({ name: file.name, url, durationSec: Number(dur.toFixed(2)) });
        onUpdateMeta({ narrationName: file.name, narrationDuration: Number(dur.toFixed(2)) });
        onNotify('Narração importada.');
      } else {
        if (music?.url) URL.revokeObjectURL(music.url);
        onSetMusic({ name: file.name, url, durationSec: Number(dur.toFixed(2)) });
        onUpdateMeta({ musicName: file.name, musicDuration: Number(dur.toFixed(2)) });
        onNotify('Música importada.');
      }
    } catch {
      URL.revokeObjectURL(url);
      setErrorMsg(`Não foi possível ler o áudio "${file.name}". Use MP3, M4A, WAV ou OGG.`);
    }
  };

  const updateClipTrim = (id: string, field: 'trimStart' | 'trimEnd', rawVal: number) => {
    onSetClips((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const safe = Number.isFinite(rawVal) ? rawVal : 0;
        if (field === 'trimStart') {
          const nextStart = Math.max(0, Math.min(safe, c.durationSec - 0.1));
          const nextEnd = c.trimEnd <= nextStart ? Math.min(c.durationSec, nextStart + 0.5) : c.trimEnd;
          return { ...c, trimStart: Number(nextStart.toFixed(2)), trimEnd: Number(nextEnd.toFixed(2)) };
        }
        const nextEnd = Math.min(c.durationSec, Math.max(safe, c.trimStart + 0.1));
        return { ...c, trimEnd: Number(nextEnd.toFixed(2)) };
      })
    );
  };

  const moveClip = (idx: number, direction: 'up' | 'down') => {
    onSetClips((prev) => {
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const duplicateClip = (id: string) => {
    onSetClips((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx < 0) return prev;
      const source = prev[idx];
      const copy: LoadedClip = {
        ...source,
        id: createId('clip'),
        name: `${source.name} (cópia)`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    onNotify('Clipe duplicado.');
  };

  const removeClip = (id: string) => {
    stopAllMedia();
    onSetClips((prev) => {
      const target = prev.find((c) => c.id === id);
      const remaining = prev.filter((c) => c.id !== id);
      // Só revoga a URL se nenhum outro clipe (ex. duplicado) estiver usando
      if (target && !remaining.some((c) => c.url === target.url)) {
        URL.revokeObjectURL(target.url);
      }
      return remaining;
    });
  };

  const handleDragStart = (idx: number) => setDragIndex(idx);
  const handleDragOver = (e: DragEvent<HTMLElement>) => e.preventDefault();
  const handleDrop = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    onSetClips((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const handleDownloadCover = async (mime: 'image/jpeg' | 'image/png') => {
    if (!firstClip) return;
    setErrorMsg(null);
    try {
      const url = await captureFrameAsDataUrl(firstClip.url, firstClip.trimStart, CANVAS_W, CANVAS_H, mime);
      const a = document.createElement('a');
      a.href = url;
      a.download = `legiao-capa-9x16.${mime === 'image/png' ? 'png' : 'jpg'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(`Capa ${mime === 'image/png' ? 'PNG' : 'JPG'} baixada.`);
    } catch {
      setErrorMsg('Não foi possível baixar a capa agora.');
    }
  };

  const handleCancelExport = () => {
    exportCancelledRef.current = true;
    stopAllMedia();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignora parada duplicada
      }
    }
    setIsExporting(false);
    setExportProgress(0);
    onNotify('Exportação cancelada.');
  };

  // Exportação real em tempo real usando canvas.captureStream + MediaRecorder + Web Audio API
  const handleExportVideo = async () => {
    if (segments.length === 0) {
      setErrorMsg('Importe pelo menos um clipe de vídeo antes de exportar.');
      return;
    }
    if (!formatInfo.supported) {
      setErrorMsg('Seu navegador não suporta MediaRecorder para exportar vídeo. Tente Chrome, Edge ou Safari atualizado.');
      return;
    }
    const canvas = previewCanvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') {
      setErrorMsg('Este aparelho não suporta gravação de canvas (captureStream).');
      return;
    }

    stopAllMedia();
    setErrorMsg(null);
    setExportProgress(0);
    setIsExporting(true);
    exportCancelledRef.current = false;

    if (exportUrlRef.current) {
      URL.revokeObjectURL(exportUrlRef.current);
      exportUrlRef.current = null;
    }
    setExportedVideo(null);

    try {
      const graph = ensureAudioGraph();
      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      if (graph?.exportDest) {
        const audioTracks = graph.exportDest.stream.getAudioTracks();
        if (audioTracks.length > 0 && (narration || music || !editorMeta.clipsAudioMuted)) {
          tracks.push(...audioTracks);
        }
      }

      const mixedStream = new MediaStream(tracks);
      const recorderOptions: MediaRecorderOptions = formatInfo.mimeType
        ? { mimeType: formatInfo.mimeType, videoBitsPerSecond: 4_500_000 }
        : { videoBitsPerSecond: 4_500_000 };

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(mixedStream, recorderOptions);
      } catch {
        // Fallback seguro sem especificar codec
        recorder = new MediaRecorder(mixedStream);
      }

      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('Erro durante a gravação do vídeo pelo navegador.'));
        recorder.onstop = () => {
          const finalType = recorder.mimeType || formatInfo.mimeType || `video/${formatInfo.extension}`;
          resolve(new Blob(chunks, { type: finalType }));
        };
      });

      // Desenha o primeiro frame antes de iniciar
      drawFrameAt(0, false);
      recorder.start(250);

      const wallStart = performance.now();
      const coverOffset = editorMeta.includeCover1s && coverDataUrl ? 1 : 0;
      let startedAudioAfterCover = coverOffset === 0;
      let activeClipId = '';

      const startAudios = () => {
        if (narrationElRef.current && narration) {
          narrationElRef.current.currentTime = 0;
          narrationElRef.current.play().catch(() => {});
        }
        if (musicElRef.current && music) {
          musicElRef.current.currentTime = 0;
          musicElRef.current.play().catch(() => {});
        }
      };

      if (startedAudioAfterCover) startAudios();

      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          if (exportCancelledRef.current) {
            resolve();
            return;
          }
          const elapsed = (now - wallStart) / 1000;
          if (elapsed >= totalDuration) {
            drawFrameAt(totalDuration - 0.01, true);
            setExportProgress(100);
            setCurrentTime(totalDuration);
            resolve();
            return;
          }

          setCurrentTime(elapsed);
          setExportProgress(Math.min(99, Math.round((elapsed / Math.max(0.1, totalDuration)) * 100)));

          if (!startedAudioAfterCover && elapsed >= coverOffset) {
            startedAudioAfterCover = true;
            startAudios();
          }

          const seg = findSegmentAt(elapsed);
          if (seg?.kind === 'cover') {
            setActiveLabel('Gravando capa (1,0s)');
            videoElRef.current?.pause();
            drawFrameAt(elapsed, false);
          } else if (seg?.kind === 'clip' && seg.clip) {
            setActiveLabel(`Exportando clipe ${(seg.clipIndex ?? 0) + 1} · ${seg.clip.name}`);
            const localTime = elapsed - seg.start;
            if (activeClipId !== seg.clip.id) {
              activeClipId = seg.clip.id;
              syncClipElementTo(seg.clip, localTime, true);
            } else if (videoElRef.current && videoElRef.current.paused) {
              videoElRef.current.play().catch(() => {});
            }
            drawFrameAt(elapsed, true);
          }

          rafRef.current = requestAnimationFrame(step);
        };
        rafRef.current = requestAnimationFrame(step);
      });

      videoElRef.current?.pause();
      narrationElRef.current?.pause();
      musicElRef.current?.pause();

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      if (exportCancelledRef.current) {
        return;
      }

      const blob = await recordingDone;
      if (blob.size === 0) {
        throw new Error('O arquivo exportado ficou vazio. Tente novamente com a tela aberta.');
      }

      const isMp4 = (blob.type || '').toLowerCase().includes('mp4') || formatInfo.extension === 'mp4';
      const filename = isMp4 ? 'legiao-video-unico.mp4' : 'legiao-video-unico.webm';
      const url = URL.createObjectURL(blob);
      exportUrlRef.current = url;
      setExportedVideo({
        url,
        filename,
        sizeMb: (blob.size / (1024 * 1024)).toFixed(2).replace('.', ','),
        label: isMp4 ? 'MP4' : 'WebM',
      });
      setCurrentTime(0);
      onNotify('Vídeo único pronto para baixar!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível exportar o vídeo único neste aparelho.'
      );
    } finally {
      setIsExporting(false);
      recorderRef.current = null;
    }
  };

  const handleDismissSceneRef = (id: string) => {
    onUpdateMeta({
      sceneRefs: editorMeta.sceneRefs.filter((r) => r.id !== id),
    });
  };

  const handleClearSceneRefs = () => {
    onUpdateMeta({ sceneRefs: [] });
  };

  return (
    <div className="space-y-6">
      {/* Elementos ocultos usados pela montagem/áudio */}
      <video
        ref={videoElRef}
        playsInline
        preload="auto"
        className="hidden"
        aria-hidden="true"
      />
      <audio
        ref={narrationElRef}
        src={narration?.url || undefined}
        preload="auto"
        className="hidden"
        aria-hidden="true"
      />
      <audio
        ref={musicElRef}
        src={music?.url || undefined}
        loop={editorMeta.musicLoop}
        preload="auto"
        className="hidden"
        aria-hidden="true"
      />

      {/* Cabeçalho */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
          Editor / Montagem
        </h1>
        <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1">
          Monte um vídeo único 9:16 direto no navegador — gratuito, sem API key e sem enviar seus arquivos para servidores externos.
        </p>
      </div>

      {/* Painel recolhível Geradores no topo do Editor */}
      <GeneratorsPanel
        project={project}
        isOpen={editorMeta.generatorsPanelOpen}
        onToggleOpen={() =>
          onUpdateMeta({ generatorsPanelOpen: !editorMeta.generatorsPanelOpen })
        }
        onUpdateBalances={(generatorBalances: GeneratorBalances) =>
          onUpdateMeta({ generatorBalances })
        }
        onUpdateQueueScene={onUpdateQueueScene}
        onImportSceneClip={handleImportSceneClip}
        existingClipCountForScene={(sceneId) =>
          clips.filter((c) => c.sceneId === sceneId).length
        }
        isImportingScene={isImportingScene}
      />

      {/* Confirmação inline para evitar duplicação acidental de clipe da mesma cena */}
      {pendingDuplicate && (
        <div
          role="alert"
          className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 space-y-3"
        >
          <p className="text-sm text-amber-100">
            Já existe um clipe na montagem para a{' '}
            <strong>Cena {pendingDuplicate.scene.sceneNumber}</strong> ({pendingDuplicate.scene.title}). Deseja substituir o clipe anterior ou manter ambos?
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                commitSceneClip(pendingDuplicate.scene, pendingDuplicate.newClip, 'replace')
              }
              className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] text-xs font-semibold hover:bg-amber-400 cursor-pointer"
            >
              Substituir clipe existente
            </button>
            <button
              type="button"
              onClick={() =>
                commitSceneClip(pendingDuplicate.scene, pendingDuplicate.newClip, 'keep')
              }
              className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/15 text-[#F4F4F6] text-xs font-medium hover:bg-[#232730] cursor-pointer"
            >
              Manter e adicionar cópia
            </button>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(pendingDuplicate.newClip.url);
                setPendingDuplicate(null);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-transparent border border-white/10 text-[#C7CCD6] text-xs font-medium hover:bg-white/5 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Aviso de persistência de arquivos locais */}
      <p className="text-xs leading-relaxed text-[#C7CCD6] bg-[#131519] border border-white/[0.08] rounded-2xl p-3.5">
        <strong className="text-[#F4F4F6] font-medium">Persistência local:</strong> legendas, volumes, posição/tamanho da legenda, opção de capa, saldos dos geradores e ordem/cortes ficam salvos em <code className="font-mono text-[#E5E7EB]">localStorage</code>. Por limite de segurança do navegador, ao recarregar a página será preciso reimportar os arquivos de vídeo e áudio.
      </p>

      {/* Referência de cenas enviadas pela Fila 1 min */}
      {editorMeta.sceneRefs.length > 0 && (
        <section className="bg-[#131519] border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">
                Ordem das cenas enviadas da Fila ({editorMeta.sceneRefs.length})
              </h2>
              <p className="text-xs text-[#C7CCD6] mt-0.5">
                Importe os arquivos baixados do Flow / WanGP / Firefly seguindo esta ordem:
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearSceneRefs}
              className="min-h-[38px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-xs text-[#C7CCD6] hover:text-[#F4F4F6] cursor-pointer"
            >
              Limpar guia
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {editorMeta.sceneRefs.map((ref: EditorSceneRef) => (
              <div
                key={ref.id}
                className="flex items-center justify-between gap-2 bg-[#1A1D23] border border-white/[0.06] rounded-xl px-3 py-2 text-xs"
              >
                <span className="truncate text-[#F4F4F6]">
                  <strong className="font-mono text-amber-400 mr-1.5">
                    {String(ref.sceneNumber).padStart(2, '0')}
                  </strong>
                  {ref.title} · {ref.durationSec}s
                </span>
                <button
                  type="button"
                  onClick={() => handleDismissSceneRef(ref.id)}
                  className="text-[#8D95A5] hover:text-rose-300 shrink-0 cursor-pointer p-1"
                  aria-label={`Remover referência da cena ${ref.sceneNumber}`}
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Erro amigável */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-sm text-rose-200"
        >
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="flex-1">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white shrink-0 cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Layout principal: Prévia 9:16 + Exportação à esquerda/topo, Controles à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna da Prévia 9:16 e Exportação */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[76px]">
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F4F4F6]">Prévia 9:16 (720×1280)</h2>
              <span className="text-xs font-mono text-[#A8AEB8] tabular-nums">
                {formatTimeShort(currentTime)} / {formatTimeShort(totalDuration)}
              </span>
            </div>

            <div className="mx-auto w-full max-w-[290px] aspect-[9/16] rounded-xl overflow-hidden bg-[#0B0C0E] border border-white/10">
              <canvas
                ref={previewCanvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="block w-full h-full object-cover"
                aria-label="Prévia de montagem em vídeo vertical 9:16"
              />
            </div>

            <p className="text-xs text-[#A8AEB8] text-center truncate">{activeLabel}</p>

            {/* Barra de progresso da prévia */}
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={Math.max(0.1, totalDuration)}
                step={0.05}
                value={Math.min(currentTime, Math.max(0.1, totalDuration))}
                disabled={segments.length === 0 || isExporting}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Linha do tempo da montagem"
                className="w-full accent-amber-500 cursor-pointer disabled:opacity-40"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={segments.length === 0 || isExporting}
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Pausar prévia</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Reproduzir montagem</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSeek(0)}
                  disabled={segments.length === 0 || isExporting}
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1A1D23] border border-white/10 text-[#D8DCE3] hover:bg-[#232730] disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
                  aria-label="Voltar ao início"
                  title="Voltar ao início"
                >
                  <Square className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* Exportar VÍDEO ÚNICO */}
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#F4F4F6]">Exportar vídeo único</h2>
            <p className="text-xs leading-relaxed text-[#A8AEB8]">
              Formato suportado neste aparelho:{' '}
              <strong className={formatInfo.supported ? 'text-emerald-300' : 'text-rose-300'}>
                {formatInfo.label}
              </strong>
              . A exportação roda em tempo real ({formatClockMMSS(totalDuration)}) no navegador — mantenha a tela aberta e ligada até concluir.
            </p>

            {isExporting ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm font-mono tabular-nums text-amber-300">
                  <span>Exportando...</span>
                  <span>{exportProgress}%</span>
                </div>
                <div className="w-full h-3 bg-[#1A1D23] rounded-full overflow-hidden border border-white/[0.06]">
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-150"
                    style={{ width: `${exportProgress}%` }}
                    role="progressbar"
                    aria-valuenow={exportProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-rose-600 text-white hover:bg-rose-500 text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancelar exportação
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleExportVideo}
                disabled={segments.length === 0 || !formatInfo.supported}
                className="w-full min-h-[48px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Exportar vídeo único</span>
              </button>
            )}

            {exportedVideo && (
              <div className="bg-[#1A1D23] border border-emerald-500/30 rounded-xl p-3.5 space-y-3">
                <p className="text-sm text-emerald-300 font-medium tabular-nums">
                  Pronto! {exportedVideo.filename} · {exportedVideo.sizeMb} MB ({exportedVideo.label})
                </p>
                <video
                  src={exportedVideo.url}
                  controls
                  playsInline
                  className="w-full max-h-[260px] rounded-lg bg-black"
                />
                <a
                  href={exportedVideo.url}
                  download={exportedVideo.filename}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-500 text-[#0B0C0E] hover:bg-emerald-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Baixar vídeo ({exportedVideo.label})</span>
                </a>
              </div>
            )}
          </section>
        </div>

        {/* Coluna direita: Clipes, Capa, Áudio e Legendas */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1) Importar e gerenciar clipes */}
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F4F4F6]">1. Clipes de vídeo</h2>
                <p className="text-xs text-[#A8AEB8] tabular-nums">
                  {clips.length} {clips.length === 1 ? 'clipe' : 'clipes'} · Duração dos cortes: {formatTimeShort(clipsTotalDuration)}
                </p>
              </div>
              <label className="min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isImporting ? 'Lendo arquivos...' : 'Importar clipes'}</span>
                <input
                  type="file"
                  accept="video/*"
                  multiple
                  onChange={handleImportVideos}
                  className="hidden"
                />
              </label>
            </div>

            {clips.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center space-y-2">
                <p className="text-sm text-[#D8DCE3]">
                  Importe vários vídeos gerados no Google Flow, WanGP Colab ou Adobe Firefly.
                </p>
                {editorMeta.clipsMeta.length > 0 && (
                  <p className="text-xs text-amber-300">
                    Metadados salvos da última sessão ({editorMeta.clipsMeta.length} clipes). Reimporte os arquivos de vídeo para voltar a editar.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {clips.map((clip, idx) => {
                  const usable = Math.max(0, clip.trimEnd - clip.trimStart);
                  const invalidTrim = clip.trimEnd <= clip.trimStart;
                  return (
                    <article
                      key={clip.id}
                      draggable
                      onDragStart={() => handleDragStart(idx)}
                      onDragOver={handleDragOver}
                      onDrop={() => handleDrop(idx)}
                      className={`bg-[#1A1D23] border rounded-xl p-3.5 space-y-3 transition-opacity ${
                        dragIndex === idx ? 'opacity-60 border-amber-500' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="hidden sm:flex items-center self-center text-[#7C8492] cursor-grab" title="Arrastar para reordenar">
                          <GripVertical className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="w-12 h-20 rounded-lg overflow-hidden bg-[#0B0C0E] border border-white/10 shrink-0 flex items-center justify-center">
                          {clip.thumbnailUrl ? (
                            <img
                              src={clip.thumbnailUrl}
                              alt={`Miniatura de ${clip.name}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Film className="w-4 h-4 text-[#7C8492]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#F4F4F6] truncate">
                            {idx + 1}. {clip.sceneNumber ? `[Cena ${clip.sceneNumber}] ` : ''}
                            {clip.name}
                          </p>
                          <p className="text-xs text-[#A8AEB8] tabular-nums mt-0.5">
                            Original: {formatTimeShort(clip.durationSec)} · Útil: {formatTimeShort(usable)}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <button
                              type="button"
                              onClick={() => moveClip(idx, 'up')}
                              disabled={idx === 0}
                              className="min-h-[38px] min-w-[38px] rounded-lg bg-[#131519] border border-white/10 text-[#D8DCE3] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                              aria-label={`Subir clipe ${idx + 1}`}
                            >
                              <ArrowUp className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveClip(idx, 'down')}
                              disabled={idx === clips.length - 1}
                              className="min-h-[38px] min-w-[38px] rounded-lg bg-[#131519] border border-white/10 text-[#D8DCE3] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                              aria-label={`Descer clipe ${idx + 1}`}
                            >
                              <ArrowDown className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateClip(clip.id)}
                              className="min-h-[38px] px-2.5 rounded-lg bg-[#131519] border border-white/10 text-xs text-[#D8DCE3] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CopyPlus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Duplicar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeClip(clip.id)}
                              className="min-h-[38px] min-w-[38px] rounded-lg bg-[#131519] border border-white/10 text-rose-300 hover:bg-rose-500/15 inline-flex items-center justify-center cursor-pointer"
                              aria-label={`Remover clipe ${idx + 1}`}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Cortes de início e fim */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#A8AEB8]">Corte início (s)</span>
                            <input
                              type="number"
                              min={0}
                              max={Math.max(0, clip.durationSec - 0.1)}
                              step={0.1}
                              value={clip.trimStart}
                              onChange={(e) => updateClipTrim(clip.id, 'trimStart', Number(e.target.value))}
                              className="w-20 min-h-[34px] px-2 rounded-lg bg-[#131519] border border-white/10 font-mono text-xs text-[#F4F4F6] text-right tabular-nums"
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0.1, clip.durationSec - 0.1)}
                            step={0.1}
                            value={clip.trimStart}
                            onChange={(e) => updateClipTrim(clip.id, 'trimStart', Number(e.target.value))}
                            className="w-full accent-amber-500 cursor-pointer"
                            aria-label={`Início do corte do clipe ${idx + 1}`}
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#A8AEB8]">Corte fim (s)</span>
                            <input
                              type="number"
                              min={0.1}
                              max={clip.durationSec}
                              step={0.1}
                              value={clip.trimEnd}
                              onChange={(e) => updateClipTrim(clip.id, 'trimEnd', Number(e.target.value))}
                              className="w-20 min-h-[34px] px-2 rounded-lg bg-[#131519] border border-white/10 font-mono text-xs text-[#F4F4F6] text-right tabular-nums"
                            />
                          </div>
                          <input
                            type="range"
                            min={0.1}
                            max={clip.durationSec}
                            step={0.1}
                            value={clip.trimEnd}
                            onChange={(e) => updateClipTrim(clip.id, 'trimEnd', Number(e.target.value))}
                            className="w-full accent-amber-500 cursor-pointer"
                            aria-label={`Fim do corte do clipe ${idx + 1}`}
                          />
                        </div>
                      </div>
                      {invalidTrim && (
                        <p className="text-xs text-rose-300">O fim do corte precisa ser maior que o início.</p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2) Capa do primeiro frame 9:16 */}
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F4F4F6] flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>2. Capa do primeiro frame (9:16)</span>
              </h2>
              <button
                type="button"
                disabled={!firstClip || isCapturingCover}
                onClick={() => captureCoverFromFirstClip(firstClip)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#D8DCE3] hover:bg-[#232730] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isCapturingCover ? 'Capturando...' : 'Atualizar capa'}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-28 aspect-[9/16] rounded-xl overflow-hidden bg-[#0B0C0E] border border-white/10 shrink-0 flex items-center justify-center">
                {coverDataUrl ? (
                  <img
                    src={coverDataUrl}
                    alt="Prévia da capa 9:16 do primeiro frame"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-[#7C8492] text-center px-2">Sem clipe</span>
                )}
              </div>

              <div className="flex-1 space-y-3 w-full">
                <p className="text-xs text-[#A8AEB8] leading-relaxed">
                  Capturada automaticamente do primeiro clipe logo após o corte inicial, preenchida em 9:16 (720×1280).
                </p>

                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorMeta.includeCover1s}
                    onChange={(e) => onUpdateMeta({ includeCover1s: e.target.checked })}
                    className="w-5 h-5 accent-amber-500 rounded cursor-pointer"
                  />
                  <span className="text-sm text-[#F4F4F6]">
                    Incluir capa como abertura de 1s no vídeo exportado
                  </span>
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!firstClip}
                    onClick={() => handleDownloadCover('image/jpeg')}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#F4F4F6] hover:bg-[#232730] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Baixar JPG</span>
                  </button>
                  <button
                    type="button"
                    disabled={!firstClip}
                    onClick={() => handleDownloadCover('image/png')}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#F4F4F6] hover:bg-[#232730] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Baixar PNG</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3) Narração, Música e Áudio original dos clipes */}
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F4F6] flex items-center gap-2">
              <Music className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>3. Áudio (narração, música e clipes)</span>
            </h2>

            {/* Narração */}
            <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F4F6]">Narração</p>
                  <p className="text-xs text-[#A8AEB8] truncate tabular-nums">
                    {narration
                      ? `${narration.name} · ${formatTimeShort(narration.durationSec)}`
                      : editorMeta.narrationName
                      ? `Último salvo: ${editorMeta.narrationName} (reimporte o arquivo)`
                      : 'Nenhum áudio importado'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="min-h-[40px] px-3 rounded-lg bg-[#131519] border border-white/10 text-xs font-medium text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{narration ? 'Trocar' : 'Importar'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) => handleImportAudio(e, 'narration')}
                      className="hidden"
                    />
                  </label>
                  {narration && (
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(narration.url);
                        onSetNarration(null);
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-[#131519] border border-white/10 text-rose-300 inline-flex items-center justify-center cursor-pointer"
                      aria-label="Remover narração"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateMeta({ narrationMuted: !editorMeta.narrationMuted })}
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#131519] border border-white/10 text-[#D8DCE3] inline-flex items-center justify-center cursor-pointer"
                  aria-label={editorMeta.narrationMuted ? 'Ativar narração' : 'Mutar narração'}
                >
                  {editorMeta.narrationMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-300" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editorMeta.narrationVolume}
                  onChange={(e) => onUpdateMeta({ narrationVolume: Number(e.target.value) })}
                  className="flex-1 accent-amber-500 cursor-pointer"
                  aria-label="Volume da narração"
                />
                <span className="text-xs font-mono text-[#D8DCE3] w-10 text-right tabular-nums">
                  {editorMeta.narrationMuted ? '0%' : `${Math.round(editorMeta.narrationVolume * 100)}%`}
                </span>
              </div>
            </div>

            {/* Música */}
            <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F4F6]">Música de fundo</p>
                  <p className="text-xs text-[#A8AEB8] truncate tabular-nums">
                    {music
                      ? `${music.name} · ${formatTimeShort(music.durationSec)}`
                      : editorMeta.musicName
                      ? `Último salvo: ${editorMeta.musicName} (reimporte o arquivo)`
                      : 'Nenhum áudio importado'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="min-h-[40px] px-3 rounded-lg bg-[#131519] border border-white/10 text-xs font-medium text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{music ? 'Trocar' : 'Importar'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) => handleImportAudio(e, 'music')}
                      className="hidden"
                    />
                  </label>
                  {music && (
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(music.url);
                        onSetMusic(null);
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-[#131519] border border-white/10 text-rose-300 inline-flex items-center justify-center cursor-pointer"
                      aria-label="Remover música"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateMeta({ musicMuted: !editorMeta.musicMuted })}
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#131519] border border-white/10 text-[#D8DCE3] inline-flex items-center justify-center cursor-pointer"
                  aria-label={editorMeta.musicMuted ? 'Ativar música' : 'Mutar música'}
                >
                  {editorMeta.musicMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-300" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editorMeta.musicVolume}
                  onChange={(e) => onUpdateMeta({ musicVolume: Number(e.target.value) })}
                  className="flex-1 accent-amber-500 cursor-pointer"
                  aria-label="Volume da música"
                />
                <span className="text-xs font-mono text-[#D8DCE3] w-10 text-right tabular-nums">
                  {editorMeta.musicMuted ? '0%' : `${Math.round(editorMeta.musicVolume * 100)}%`}
                </span>
              </div>
              <label className="flex items-center gap-2.5 text-xs text-[#D8DCE3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editorMeta.musicLoop}
                  onChange={(e) => onUpdateMeta({ musicLoop: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
                <span>Repetir música automaticamente até o fim do vídeo</span>
              </label>
            </div>

            {/* Áudio original dos clipes */}
            <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3.5 space-y-2">
              <p className="text-sm font-semibold text-[#F4F4F6]">Áudio original dos clipes</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateMeta({ clipsAudioMuted: !editorMeta.clipsAudioMuted })}
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#131519] border border-white/10 text-[#D8DCE3] inline-flex items-center justify-center cursor-pointer"
                  aria-label={editorMeta.clipsAudioMuted ? 'Ativar áudio dos clipes' : 'Mutar áudio dos clipes'}
                >
                  {editorMeta.clipsAudioMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-300" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editorMeta.clipsAudioVolume}
                  onChange={(e) => onUpdateMeta({ clipsAudioVolume: Number(e.target.value) })}
                  className="flex-1 accent-amber-500 cursor-pointer"
                  aria-label="Volume do áudio original dos clipes"
                />
                <span className="text-xs font-mono text-[#D8DCE3] w-10 text-right tabular-nums">
                  {editorMeta.clipsAudioMuted ? '0%' : `${Math.round(editorMeta.clipsAudioVolume * 100)}%`}
                </span>
              </div>
            </div>
          </section>

          {/* 4) Legendas queimadas no vídeo */}
          <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F6]">4. Legendas</h2>
              <p className="text-xs text-[#A8AEB8] mt-0.5 leading-relaxed">
                Uma legenda por linha (distribuição automática proporcional) ou com tempo exato no formato{' '}
                <code className="font-mono text-[#E5E7EB]">00:00-00:03 texto</code>.
              </p>
            </div>

            <textarea
              value={editorMeta.subtitlesText}
              onChange={(e) => onUpdateMeta({ subtitlesText: e.target.value })}
              placeholder={'00:00-00:04 Primeira frase\n00:04-00:08 Segunda frase\nOu apenas uma linha por legenda'}
              className="w-full min-h-[130px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-[13px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none resize-y"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Tamanho */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A8AEB8]">Tamanho</span>
                  <span className="font-mono text-[#F4F4F6] tabular-nums">
                    {editorMeta.subtitleFontSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={64}
                  step={2}
                  value={editorMeta.subtitleFontSize}
                  onChange={(e) => onUpdateMeta({ subtitleFontSize: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                  aria-label="Tamanho da fonte da legenda"
                />
              </div>

              {/* Cor */}
              <div className="space-y-1.5">
                <span className="block text-xs text-[#A8AEB8]">Cor da legenda</span>
                <div className="flex items-center gap-2">
                  {SUBTITLE_COLORS.map((hex) => {
                    const active = editorMeta.subtitleColor.toUpperCase() === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateMeta({ subtitleColor: hex })}
                        aria-label={`Cor ${hex}`}
                        className={`w-8 h-8 rounded-lg border-2 cursor-pointer transition-transform ${
                          active ? 'border-amber-400 scale-105' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <input
                    type="color"
                    value={editorMeta.subtitleColor}
                    onChange={(e) => onUpdateMeta({ subtitleColor: e.target.value })}
                    aria-label="Escolher outra cor de legenda"
                    className="w-8 h-8 rounded-lg bg-transparent cursor-pointer border border-white/20"
                  />
                </div>
              </div>

              {/* Posição */}
              <div className="space-y-1.5">
                <span className="block text-xs text-[#A8AEB8]">Posição</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['inferior', 'centro'] as SubtitlePosition[]).map((pos) => {
                    const active = editorMeta.subtitlePosition === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => onUpdateMeta({ subtitlePosition: pos })}
                        className={`min-h-[40px] rounded-xl border text-xs font-medium capitalize transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-[#1A1D23] border-white/10 text-[#C7CCD6]'
                        }`}
                      >
                        {pos}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
