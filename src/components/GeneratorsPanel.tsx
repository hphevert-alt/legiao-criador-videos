import { ChangeEvent, DragEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Layers,
  Upload,
} from 'lucide-react';
import {
  GeneratorBalances,
  QueueItem,
  QueueStatus,
  QueueTool,
  VideoProject,
} from '../types/project';
import {
  buildAllScenesPackage,
  buildDetailedScenePrompts,
  OFFICIAL_GENERATOR_URLS,
} from '../utils/scenePromptBuilder';
import { CopyButton } from './CopyButton';

interface GeneratorsPanelProps {
  project: VideoProject;
  isOpen: boolean;
  onToggleOpen: () => void;
  onUpdateBalances: (balances: GeneratorBalances) => void;
  onUpdateQueueScene: (id: string, patch: Partial<QueueItem>) => void;
  onImportSceneClip: (scene: QueueItem, file: File) => void;
  existingClipCountForScene: (sceneId: string) => number;
  isImportingScene: boolean;
}

const STATUS_KEYS: Array<'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem'> = [
  'pendente',
  'gerando',
  'aprovada',
  'baixada',
  'na montagem',
];

const STATUS_LABELS: Record<(typeof STATUS_KEYS)[number], string> = {
  pendente: 'Pendente',
  gerando: 'Gerando',
  aprovada: 'Aprovada',
  baixada: 'Baixada',
  'na montagem': 'Na montagem',
};

const GENERATOR_OPTIONS: QueueTool[] = [
  'Google Flow',
  'LoreMotion',
  'Adobe Firefly',
  'WanGP no Google Colab',
];

function normalizeStatusKey(
  status: QueueStatus
): 'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem' {
  if (status === 'pronto') return 'aprovada';
  if (status === 'erro') return 'pendente';
  return status;
}

function getGeneratorBucket(tool: QueueTool): 'flow' | 'firefly' | 'colab' | 'loremotion' {
  if (tool === 'LoreMotion') return 'loremotion';
  if (tool === 'Adobe Firefly') return 'firefly';
  if (tool === 'WanGP no Google Colab' || tool === 'WanGP Colab') return 'colab';
  return 'flow';
}

export function GeneratorsPanel({
  project,
  isOpen,
  onToggleOpen,
  onUpdateBalances,
  onUpdateQueueScene,
  onImportSceneClip,
  existingClipCountForScene,
  isImportingScene,
}: GeneratorsPanelProps) {
  const [selectedSceneId, setSelectedSceneId] = useState<string>(project.queue[0]?.id || '');
  const [activePromptTab, setActivePromptTab] = useState<'flow' | 'firefly' | 'wangp' | 'loremotion'>('flow');
  const [isDragging, setIsDragging] = useState(false);

  const queue = project.queue;
  const selectedIndex = useMemo(() => {
    const found = queue.findIndex((s) => s.id === selectedSceneId);
    return found >= 0 ? found : 0;
  }, [queue, selectedSceneId]);

  const selectedScene = queue[selectedIndex];

  // Contadores de status da fila
  const statusCounts = useMemo(() => {
    const counts = {
      pendente: 0,
      gerando: 0,
      aprovada: 0,
      baixada: 0,
      'na montagem': 0,
    };
    queue.forEach((item) => {
      counts[normalizeStatusKey(item.status)] += 1;
    });
    return counts;
  }, [queue]);

  // Totais estimados por gerador (LoreMotion é 0 créditos e não debita Flow/Firefly)
  const totalsByGen = useMemo(() => {
    const all = { flow: 0, firefly: 0, colab: 0, loremotionCount: 0 };
    const pending = { flow: 0, firefly: 0, colab: 0 };
    queue.forEach((item) => {
      const bucket = getGeneratorBucket(item.tool);
      if (bucket === 'loremotion') {
        all.loremotionCount += 1;
        return;
      }
      const cost = Math.max(0, Number(item.credits) || 0);
      all[bucket] += cost;
      if (normalizeStatusKey(item.status) === 'pendente') {
        pending[bucket] += cost;
      }
    });
    return { all, pending };
  }, [queue]);

  const balances = project.editorMeta.generatorBalances;
  const flowShortfall = balances.flow < totalsByGen.pending.flow;
  const fireflyShortfall = balances.firefly < totalsByGen.pending.firefly;
  const colabShortfall = balances.colabHours < totalsByGen.pending.colab;
  const hasAnyShortfall = flowShortfall || fireflyShortfall || colabShortfall;

  const promptBundle = useMemo(() => {
    if (!selectedScene) return null;
    return buildDetailedScenePrompts(project, selectedScene, selectedIndex);
  }, [project, selectedScene, selectedIndex]);

  const allPackageText = useMemo(() => buildAllScenesPackage(project), [project]);

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedScene) return;
    onImportSceneClip(selectedScene, file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('video/')) || e.dataTransfer.files[0];
    if (!file || !selectedScene) return;
    onImportSceneClip(selectedScene, file);
  };

  const existingClipsForSelected = selectedScene ? existingClipCountForScene(selectedScene.id) : 0;

  return (
    <section className="bg-[#131519] border border-white/[0.08] rounded-2xl overflow-hidden">
      {/* Cabeçalho recolhível */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="w-full min-h-[58px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold text-[#F4F4F6] flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Geradores externos e prompts por cena</span>
          </h2>
          <p className="text-xs text-[#A8AEB8] mt-0.5 tabular-nums">
            Flow · LoreMotion · Firefly · WanGP (Colab/PC) · Apoio: OpusClip · {queue.length}{' '}
            {queue.length === 1 ? 'cena' : 'cenas'} · {statusCounts['na montagem']} na montagem
          </p>
        </div>
        <span className="min-h-[38px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#D8DCE3] inline-flex items-center gap-1.5 shrink-0">
          <span>{isOpen ? 'Recolher' : 'Abrir'}</span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-2 border-t border-white/[0.06] space-y-6">
          {/* 1) 4 Cartões de Geradores */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Cartão Google Flow */}
            <article className="bg-[#1A1D23] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#F4F4F6]">Google Flow</h3>
                  <span className="text-xs font-mono text-[#A8AEB8] tabular-nums">
                    Fila: {totalsByGen.all.flow} créd.
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#A8AEB8]">
                  Gera clipes com áudio e continuidade visual usando os créditos da sua conta Google (50/dia, renova às 00:35). Baixe o vídeo pronto e importe abaixo.
                </p>
              </div>
              <a
                href={OFFICIAL_GENERATOR_URLS.flow}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Abrir Flow</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </article>

            {/* Cartão LoreMotion (grátis testado) */}
            <article className="bg-[#1A1D23] border border-amber-500/35 rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#F4F4F6]">LoreMotion</h3>
                  <span className="text-xs font-mono text-emerald-300 tabular-nums">
                    Grátis · 0 créd. ({totalsByGen.all.loremotionCount} {totalsByGen.all.loremotionCount === 1 ? 'cena' : 'cenas'})
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#C7CCD6]">
                  Testado em 29/12/2026: vertical <strong className="text-[#F4F4F6]">9:16</strong>, clipes de <strong className="text-[#F4F4F6]">5s</strong> em <strong className="text-[#F4F4F6]">720p sem marca d'água</strong>. Não debita créditos do Flow/Firefly.
                </p>
                <p className="text-[11.5px] leading-relaxed text-[#A8AEB8] bg-[#131519] border border-white/[0.06] rounded-xl p-2.5">
                  Possui fila de espera e anúncio (pre-roll) antes de gerar; os termos gratuitos podem mudar — confira antes de gerar em lote. Fluxo: gerar no LoreMotion → baixar MP4 720p sem marca → usar “Importar clipe gerado” na cena abaixo.
                </p>
              </div>
              <a
                href={OFFICIAL_GENERATOR_URLS.loreMotion}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Abrir LoreMotion</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </article>

            {/* Cartão Adobe Firefly */}
            <article className="bg-[#1A1D23] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#F4F4F6]">Adobe Firefly</h3>
                  <span className="text-xs font-mono text-[#A8AEB8] tabular-nums">
                    Fila: {totalsByGen.all.firefly} créd.
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#A8AEB8]">
                  Geração externa de vídeo somente no uso gratuito da sua conta Adobe (sem pagar nada). Ótimo para planos complementares e detalhes.
                </p>
              </div>
              <a
                href={OFFICIAL_GENERATOR_URLS.firefly}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 rounded-xl bg-[#131519] border border-white/15 text-[#F4F4F6] hover:bg-[#232730] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Abrir Firefly</span>
                <ExternalLink className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
              </a>
            </article>

            {/* Cartão WanGP (Colab/PC) */}
            <article className="bg-[#1A1D23] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#F4F4F6]">WanGP (Colab/PC)</h3>
                  <span className="text-xs font-mono text-[#A8AEB8] tabular-nums">
                    Fila: {totalsByGen.all.colab}h GPU
                  </span>
                </div>
                {/* Declaração honesta obrigatória sobre o WanGP */}
                <div className="bg-[#131519] border border-white/[0.07] rounded-xl p-3 space-y-1.5 text-[12px] leading-relaxed text-[#C7CCD6]">
                  <p className="font-semibold text-[#F4F4F6] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Aviso honesto · verificado em 29/12/2026</span>
                  </p>
                  <p>
                    No GitHub oficial <strong className="text-[#F4F4F6]">deepbeepmeep/WanGP</strong>, o WanGP é um programa Python/PyTorch com CUDA (mínimo 4 GB de VRAM e 8 GB de RAM; modelos de vários GB). O navegador é apenas a interface dele.
                  </p>
                  <p>
                    O modelo pesado <strong>NÃO roda</strong> nesta página estática (GitHub Pages) nem no celular: gere fora (PC com GPU ou Colab) e importe o clipe pronto aqui.
                  </p>
                  <p>
                    <strong>Licença WanGP Community License 2.0:</strong> uso gratuito e modificação para uso próprio, mas proibido vender, fazer white-label ou embutir em produto pago/hospedado sem licença comercial. Por isso este app apenas linka para o projeto oficial, sem copiar código dele (os modelos têm licenças próprias).
                  </p>
                  <p className="text-[#A8AEB8]">
                    Não foi encontrado notebook Colab oficial do WanGP: os atalhos abrem o Colab e o repositório oficial para seguir as instruções de lá (sem links de terceiros não verificados).
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                <a
                  href={OFFICIAL_GENERATOR_URLS.colab}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl bg-[#131519] border border-white/15 text-[#F4F4F6] hover:bg-[#232730] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Abrir Colab (WanGP)</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                </a>
                <a
                  href={OFFICIAL_GENERATOR_URLS.wangpRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl bg-[#131519] border border-white/15 text-[#F4F4F6] hover:bg-[#232730] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Repositório WanGP</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                </a>
              </div>
            </article>

            {/* Cartão OpusClip (ferramenta de apoio para cortes) */}
            <article className="md:col-span-2 bg-[#1A1D23] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h3 className="text-base font-semibold text-[#F4F4F6]">OpusClip</h3>
                    <span className="text-xs font-mono text-amber-400">
                      Ferramenta de apoio · cortes
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#C7CCD6]">
                    <strong className="text-[#F4F4F6]">Função:</strong> vídeo longo → sugestão de cortes verticais 9:16 ordenados por viralidade, com tempos início–fim e legenda em português.
                  </p>
                </div>
                <a
                  href={OFFICIAL_GENERATOR_URLS.opusClip}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-4 rounded-xl bg-[#131519] border border-white/15 text-[#F4F4F6] hover:bg-[#232730] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Abrir OpusClip</span>
                  <ExternalLink className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="bg-[#131519] border border-white/[0.07] rounded-xl p-3 space-y-1.5 text-[12px] leading-relaxed text-[#C7CCD6]">
                  <p className="font-semibold text-[#F4F4F6] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Limites reais do grátis · testado em 30/12/2026</span>
                  </p>
                  <ul className="space-y-1 list-disc pl-4">
                    <li>
                      60 créditos iniciais (custo de 1 crédito/minuto do vídeo; vídeo de 18:20 custou 18 créditos e gerou 24 cortes).
                    </li>
                    <li>
                      Exportado grátis <strong className="text-[#F4F4F6]">COM marca d&apos;água</strong> (confirmada visualmente).
                    </li>
                    <li>Editor/ferramentas de IA são Pro (sem editor no grátis).</li>
                    <li>Projeto com prazo curto (tela mostrou &ldquo;2 dias restantes para editar&rdquo;).</li>
                    <li>
                      Legenda em português com erros em nomes próprios (ex.: Hutchison virou &ldquo;Hodgson&rdquo;).
                    </li>
                  </ul>
                </div>

                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 space-y-1.5 text-[12px] leading-relaxed text-amber-100">
                  <p className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Regra de uso obrigatória</span>
                  </p>
                  <ul className="space-y-1 list-disc pl-4">
                    <li>
                      Usar como <strong className="text-[#F4F4F6]">OLHEIRO</strong> de momentos/tempos e refazer o corte no padrão Legião.
                    </li>
                    <li>
                      <strong className="text-[#F4F4F6]">NUNCA</strong> publicar exportado com marca d&apos;água.
                    </li>
                    <li>
                      <strong className="text-[#F4F4F6]">NUNCA</strong> pagar/assinar sem autorização nova.
                    </li>
                  </ul>
                </div>
              </div>
            </article>
          </div>

          {/* 2) Fila, créditos por gerador e status */}
          <div className="bg-[#0F1115] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F4F4F6]">
                Resumo da fila e controle manual de créditos
              </h3>
              <p className="text-xs text-[#A8AEB8]">
                Controle manual neste aparelho — o app não acessa suas contas externas.
              </p>
            </div>

            {/* Contadores por status (texto limpo sem pílulas decorativas) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {STATUS_KEYS.map((key) => (
                <div
                  key={key}
                  className="bg-[#1A1D23] border border-white/[0.06] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs text-[#A8AEB8] truncate">{STATUS_LABELS[key]}</span>
                  <span className="text-base font-bold font-mono text-[#F4F4F6] tabular-nums">
                    {statusCounts[key]}
                  </span>
                </div>
              ))}
            </div>

            {/* Saldos editáveis por gerador */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className={`bg-[#1A1D23] border rounded-xl p-3 space-y-2 ${
                  flowShortfall ? 'border-amber-500/60' : 'border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="bal-flow" className="font-medium text-[#F4F4F6]">
                    Saldo Flow (créd.)
                  </label>
                  <span className="font-mono text-[#A8AEB8] tabular-nums">
                    Pend.: {totalsByGen.pending.flow}
                  </span>
                </div>
                <input
                  id="bal-flow"
                  type="number"
                  min={0}
                  step={1}
                  value={balances.flow}
                  onChange={(e) =>
                    onUpdateBalances({ ...balances, flow: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#131519] border border-white/10 font-mono text-sm text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
                />
              </div>

              <div
                className={`bg-[#1A1D23] border rounded-xl p-3 space-y-2 ${
                  fireflyShortfall ? 'border-amber-500/60' : 'border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="bal-firefly" className="font-medium text-[#F4F4F6]">
                    Saldo Firefly (créd.)
                  </label>
                  <span className="font-mono text-[#A8AEB8] tabular-nums">
                    Pend.: {totalsByGen.pending.firefly}
                  </span>
                </div>
                <input
                  id="bal-firefly"
                  type="number"
                  min={0}
                  step={1}
                  value={balances.firefly}
                  onChange={(e) =>
                    onUpdateBalances({ ...balances, firefly: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#131519] border border-white/10 font-mono text-sm text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
                />
              </div>

              <div
                className={`bg-[#1A1D23] border rounded-xl p-3 space-y-2 ${
                  colabShortfall ? 'border-amber-500/60' : 'border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="bal-colab" className="font-medium text-[#F4F4F6]">
                    Colab / WanGP (horas GPU)
                  </label>
                  <span className="font-mono text-[#A8AEB8] tabular-nums">
                    Pend.: {totalsByGen.pending.colab}h
                  </span>
                </div>
                <input
                  id="bal-colab"
                  type="number"
                  min={0}
                  step={0.5}
                  value={balances.colabHours}
                  onChange={(e) =>
                    onUpdateBalances({
                      ...balances,
                      colabHours: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-[#131519] border border-white/10 font-mono text-sm text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
                />
              </div>
            </div>

            {hasAnyShortfall && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/35 rounded-xl p-3 text-xs text-amber-100"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Atenção: o saldo atual não cobre todas as cenas pendentes em:{' '}
                  {[
                    flowShortfall ? `Flow (faltam ${totalsByGen.pending.flow - balances.flow} créd.)` : '',
                    fireflyShortfall
                      ? `Firefly (faltam ${totalsByGen.pending.firefly - balances.firefly} créd.)`
                      : '',
                    colabShortfall
                      ? `Colab/WanGP (faltam ${(totalsByGen.pending.colab - balances.colabHours).toFixed(1)}h)`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  .
                </p>
              </div>
            )}
          </div>

          {/* 3) Prompt detalhado copiável + Importação direta na montagem */}
          {selectedScene && promptBundle ? (
            <div className="bg-[#0F1115] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <label htmlFor="gen-scene-select" className="block text-xs font-medium text-[#A8AEB8] mb-1.5">
                    Cena selecionada (da Fila de cenas)
                  </label>
                  <select
                    id="gen-scene-select"
                    value={selectedScene.id}
                    onChange={(e) => setSelectedSceneId(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
                  >
                    {queue.map((s, idx) => (
                      <option key={s.id} value={s.id}>
                        Cena {s.sceneNumber || idx + 1} · {s.title} ({s.durationSec}s) — {s.status}
                      </option>
                    ))}
                  </select>
                </div>

                <CopyButton
                  text={allPackageText}
                  label="Copiar pacote de todas as cenas"
                  copiedLabel="Pacote copiado!"
                  variant="secondary"
                />
              </div>

              {/* Controles rápidos da cena selecionada */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="gen-scene-tool" className="block text-xs text-[#A8AEB8] mb-1">
                    Gerador da cena
                  </label>
                  <select
                    id="gen-scene-tool"
                    value={
                      selectedScene.tool === 'WanGP Colab'
                        ? 'WanGP no Google Colab'
                        : selectedScene.tool
                    }
                    onChange={(e) => {
                      const nextTool = e.target.value as QueueTool;
                      onUpdateQueueScene(
                        selectedScene.id,
                        nextTool === 'LoreMotion'
                          ? { tool: nextTool, credits: 0 }
                          : { tool: nextTool }
                      );
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
                  >
                    {GENERATOR_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="gen-scene-status" className="block text-xs text-[#A8AEB8] mb-1">
                    Status da cena
                  </label>
                  <select
                    id="gen-scene-status"
                    value={normalizeStatusKey(selectedScene.status)}
                    onChange={(e) =>
                      onUpdateQueueScene(selectedScene.id, { status: e.target.value as QueueStatus })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
                  >
                    {STATUS_KEYS.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="gen-scene-cost" className="block text-xs text-[#A8AEB8] mb-1">
                    Custo estimado (
                    {getGeneratorBucket(selectedScene.tool) === 'colab'
                      ? 'horas GPU'
                      : getGeneratorBucket(selectedScene.tool) === 'loremotion'
                      ? 'grátis = 0'
                      : 'créditos'}
                    )
                  </label>
                  <input
                    id="gen-scene-cost"
                    type="number"
                    min={0}
                    step={getGeneratorBucket(selectedScene.tool) === 'colab' ? 0.5 : 1}
                    value={selectedScene.tool === 'LoreMotion' ? 0 : selectedScene.credits}
                    disabled={selectedScene.tool === 'LoreMotion'}
                    onChange={(e) =>
                      onUpdateQueueScene(selectedScene.id, {
                        credits: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-sm text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {/* 4 Versões do prompt detalhado */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#1A1D23] p-1 rounded-xl border border-white/[0.06] w-full sm:w-auto">
                    {(
                      [
                        { id: 'flow', label: 'Flow' },
                        { id: 'loremotion', label: 'LoreMotion' },
                        { id: 'firefly', label: 'Firefly' },
                        { id: 'wangp', label: 'WanGP' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePromptTab(tab.id)}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          activePromptTab === tab.id
                            ? 'bg-amber-500 text-[#0B0C0E]'
                            : 'text-[#C7CCD6] hover:text-[#F4F4F6]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <CopyButton
                    text={promptBundle[activePromptTab]}
                    label={`Copiar prompt (${
                      activePromptTab === 'flow'
                        ? 'Flow'
                        : activePromptTab === 'loremotion'
                        ? 'LoreMotion'
                        : activePromptTab === 'firefly'
                        ? 'Firefly'
                        : 'WanGP'
                    })`}
                    copiedLabel="Copiado!"
                    variant="primary"
                  />
                </div>

                <pre className="w-full max-h-[260px] overflow-auto rounded-xl bg-[#131519] border border-white/[0.08] p-3.5 text-[12.5px] leading-relaxed font-mono text-[#D8DCE3] whitespace-pre-wrap break-words">
                  {promptBundle[activePromptTab]}
                </pre>
              </div>

              {/* Importar clipe gerado direto na montagem */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isDragging
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-white/15 bg-[#131519]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F4F6]">
                    Importar clipe gerado para Cena {selectedScene.sceneNumber || selectedIndex + 1}
                  </p>
                  <p className="text-xs text-[#A8AEB8] mt-0.5 leading-relaxed">
                    Fluxo LoreMotion/Flow/Firefly/WanGP: gere fora → baixe o MP4 (no LoreMotion: 720p sem marca d'água) → arraste aqui ou toque no botão. Ele entra na posição da cena na timeline e marca o status como <strong className="text-[#F4F4F6]">na montagem</strong>, sem duplicar sem avisar.
                    {existingClipsForSelected > 0 && (
                      <span className="text-amber-300">
                        {' '}
                        Já existe {existingClipsForSelected} clipe ligado a esta cena — você poderá substituir ou manter.
                      </span>
                    )}
                  </p>
                </div>

                <label className="min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors">
                  <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isImportingScene ? 'Importando...' : 'Importar clipe gerado'}</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleFileInput}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="bg-[#0F1115] border border-white/[0.07] rounded-2xl p-5 text-center text-sm text-[#A8AEB8]">
              Nenhuma cena na Fila ainda. Adicione cenas na aba <strong>Fila 1 min</strong> para gerar prompts detalhados e importar clipes direto na posição certa.
            </div>
          )}

          {/* 4) Método rápido com o coordenador Claude */}
          <div className="bg-[#0F1115] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F4F4F6]">
              Método rápido com o coordenador Claude
            </h3>
            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs text-[#C7CCD6]">
              <li className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                <strong className="text-amber-400 font-mono block mb-1">1.</strong>
                O Muse prepara cenas e prompts aqui.
              </li>
              <li className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                <strong className="text-amber-400 font-mono block mb-1">2.</strong>
                Gere os clipes fora, no Flow, LoreMotion, Firefly ou WanGP.
              </li>
              <li className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                <strong className="text-amber-400 font-mono block mb-1">3.</strong>
                Baixe cada clipe MP4 (720p sem marca no LoreMotion).
              </li>
              <li className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                <strong className="text-amber-400 font-mono block mb-1">4.</strong>
                Importe direto na montagem pelo painel acima.
              </li>
              <li className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 leading-relaxed">
                <strong className="text-amber-400 font-mono block mb-1">5.</strong>
                Ajuste legendas e exporte o vídeo único no Editor.
              </li>
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
