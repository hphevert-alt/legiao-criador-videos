import { useEffect, useMemo, useRef, useState } from 'react';
import { MonitorPlay, Pause, Play } from 'lucide-react';
import { AspectRatio, VideoShot } from '../types/project';
import { clampShotDuration, extractHexColors } from '../utils/promptGenerator';

interface LightPreviewCanvasProps {
  aspectRatio: AspectRatio;
  paletteText: string;
  lightingText: string;
  characterName: string;
  shot?: VideoShot;
  shotIndex?: number;
}

type GpuCapability = 'checking' | 'webgpu-available' | 'fallback-2d';

export function LightPreviewCanvas({
  aspectRatio,
  paletteText,
  lightingText,
  characterName,
  shot,
  shotIndex = 0,
}: LightPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gpuCapability, setGpuCapability] = useState<GpuCapability>('checking');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [canvasFailed, setCanvasFailed] = useState(false);

  const colors = useMemo(() => extractHexColors(paletteText), [paletteText]);
  const duration = shot ? clampShotDuration(shot.durationSec) : 6;

  // Detecção segura de WebGPU — nunca exige nem quebra caso indisponível
  useEffect(() => {
    let cancelled = false;
    async function detectGpu() {
      try {
        const gpu = (navigator as { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu;
        if (!gpu || typeof gpu.requestAdapter !== 'function') {
          if (!cancelled) setGpuCapability('fallback-2d');
          return;
        }
        const adapter = await Promise.race([
          gpu.requestAdapter(),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
        ]);
        if (!cancelled) {
          setGpuCapability(adapter ? 'webgpu-available' : 'fallback-2d');
        }
      } catch {
        if (!cancelled) setGpuCapability('fallback-2d');
      }
    }
    detectGpu();
    return () => {
      cancelled = true;
    };
  }, []);

  // Prévia leve em Canvas 2D (baixa carga de bateria e compatível com qualquer celular)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
      if (!ctx) {
        setCanvasFailed(true);
        return;
      }
    } catch {
      setCanvasFailed(true);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const elapsedSec = isPlaying && !reducedMotion ? ((now - startTime) / 1000) % duration : 0;
      const progress = elapsedSec / duration;

      const c1 = colors[0] || '#E5A14B';
      const c2 = colors[1] || '#23384C';
      const c3 = colors[2] || '#2B1F19';

      // Fundo atmosférico baseado na paleta do cenário
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, c2);
      bg.addColorStop(0.58, '#14171D');
      bg.addColorStop(1, c3);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Feixe suave de luz direcional representando a iluminação configurada
      const lightX = w * (0.2 + Math.sin(progress * Math.PI * 2) * 0.06);
      const lightY = h * (0.28 + Math.cos(progress * Math.PI * 2) * 0.04);
      const glow = ctx.createRadialGradient(lightX, lightY, 6, lightX, lightY, Math.max(w, h) * 0.72);
      glow.addColorStop(0, `${c1}66`);
      glow.addColorStop(0.45, `${c1}22`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Silhueta sutil de enquadramento (cabeça e ombros) com deslocamento leve simulando câmera
      const panX = Math.sin(progress * Math.PI * 2) * (w * 0.025);
      const scale = 1 + Math.sin(progress * Math.PI) * 0.04;
      ctx.save();
      ctx.translate(w / 2 + panX, h * 0.56);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(11, 12, 14, 0.52)';
      // Ombros
      ctx.beginPath();
      ctx.ellipse(0, h * 0.16, w * 0.22, h * 0.14, 0, Math.PI, 0, false);
      ctx.lineTo(w * 0.22, h * 0.45);
      ctx.lineTo(-w * 0.22, h * 0.45);
      ctx.closePath();
      ctx.fill();
      // Cabeça
      ctx.beginPath();
      ctx.arc(0, -h * 0.06, Math.min(w, h) * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Grade de terços para planejamento visual
      if (showGrid) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w / 3, 0);
        ctx.lineTo(w / 3, h);
        ctx.moveTo((w * 2) / 3, 0);
        ctx.lineTo((w * 2) / 3, h);
        ctx.moveTo(0, h / 3);
        ctx.lineTo(w, h / 3);
        ctx.moveTo(0, (h * 2) / 3);
        ctx.lineTo(w, (h * 2) / 3);
        ctx.stroke();

        // Mira central discreta
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.beginPath();
        ctx.moveTo(w / 2 - 8, h / 2);
        ctx.lineTo(w / 2 + 8, h / 2);
        ctx.moveTo(w / 2, h / 2 - 8);
        ctx.lineTo(w / 2, h / 2 + 8);
        ctx.stroke();
      }

      // Barra fina inferior representando progresso da duração (5-8s)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(0, h - 4, w, 4);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, h - 4, w * progress, 4);

      if (isPlaying && !reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [colors, duration, isPlaying, showGrid, aspectRatio]);

  const dimensions =
    aspectRatio === '9:16'
      ? { width: 225, height: 400, className: 'aspect-[9/16] max-h-[300px]' }
      : aspectRatio === '1:1'
      ? { width: 320, height: 320, className: 'aspect-square max-h-[260px]' }
      : { width: 400, height: 225, className: 'aspect-video w-full max-w-[420px]' };

  const fallbackGradient = `linear-gradient(135deg, ${colors[1] || '#23384C'}, #131519 60%, ${
    colors[0] || '#E5A14B'
  }55)`;

  return (
    <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-semibold text-[#F4F4F6] flex items-center gap-2">
            <MonitorPlay className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Prévia leve de enquadramento</span>
          </h3>
          <p className="text-xs text-[#A8AEB8] mt-0.5 tabular-nums">
            {aspectRatio} · {duration}s ·{' '}
            {gpuCapability === 'checking'
              ? 'Verificando suporte gráfico...'
              : gpuCapability === 'webgpu-available'
              ? 'WebGPU detectado (modo leve 2D ativo por segurança)'
              : 'Fallback Canvas 2D seguro ativo'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGrid((prev) => !prev)}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium bg-[#1A1D23] text-[#D8DCE3] border border-white/10 hover:bg-[#232730] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showGrid ? 'Ocultar grade' : 'Mostrar grade'}
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="min-h-[40px] px-3 rounded-xl text-xs font-medium bg-[#1A1D23] text-[#D8DCE3] border border-white/10 hover:bg-[#232730] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={isPlaying ? 'Pausar prévia' : 'Reproduzir prévia'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{isPlaying ? 'Pausar' : 'Animar'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div
          className={`relative rounded-xl overflow-hidden border border-white/10 shrink-0 mx-auto sm:mx-0 ${dimensions.className}`}
          style={{ background: fallbackGradient }}
        >
          {!canvasFailed ? (
            <canvas
              ref={canvasRef}
              width={dimensions.width}
              height={dimensions.height}
              className="block w-full h-full object-cover"
              aria-label={`Prévia de enquadramento ${aspectRatio} com paleta do cenário`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-[#E5E7EB]">
              Prévia simplificada ({aspectRatio})
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5">
            <p className="text-[11px] font-medium text-[#F4F4F6] truncate">
              {shot ? `Plano ${shotIndex + 1} · ${shot.title || 'Sem título'}` : characterName || 'Personagem'}
            </p>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3 w-full">
          <div>
            <p className="text-xs font-medium text-[#A8AEB8] mb-1.5">Paleta detectada do cenário</p>
            <div className="flex flex-wrap items-center gap-2.5">
              {colors.map((hex) => (
                <div key={hex} className="inline-flex items-center gap-1.5 text-xs font-mono text-[#D8DCE3] tabular-nums">
                  <span
                    className="w-4 h-4 rounded border border-white/20 shrink-0"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  <span>{hex}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#A8AEB8]">
            <strong className="text-[#F4F4F6] font-medium">Iluminação:</strong>{' '}
            {lightingText.trim() || 'Descreva a luz na ficha de cenário para planejar a continuidade.'}
          </p>

          <p className="text-xs leading-relaxed text-[#C7CCD6] bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3">
            A geração pesada de vídeo acontece fora do celular, no{' '}
            <strong className="text-[#F4F4F6] font-medium">Google Flow</strong>,{' '}
            <strong className="text-[#F4F4F6] font-medium">LoreMotion</strong>,{' '}
            <strong className="text-[#F4F4F6] font-medium">Adobe Firefly</strong> ou{' '}
            <strong className="text-[#F4F4F6] font-medium">WanGP (Google Colab)</strong>. O navegador aqui
            faz apenas planejamento leve e esta prévia segura com detecção de WebGPU e fallback em Canvas 2D.
          </p>
        </div>
      </div>
    </section>
  );
}
