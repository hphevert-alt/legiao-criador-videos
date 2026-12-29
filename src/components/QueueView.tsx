import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { QueueItem, QueueStatus, QueueTool, VideoShot } from '../types/project';
import { CopyButton } from './CopyButton';

interface QueueViewProps {
  creditBalance: number;
  queue: QueueItem[];
  shots: VideoShot[];
  characterName: string;
  scenarioHint: string;
  onUpdateBalance: (balance: number) => void;
  onAddTask: (task: Omit<QueueItem, 'id' | 'createdAt'>) => void;
  onUpdateTask: (id: string, patch: Partial<QueueItem>) => void;
  onRemoveTask: (id: string) => void;
  onGenerateMinuteQueue: () => void;
  onSendApprovedToEditor: (scenes: QueueItem[]) => void;
}

const TOOLS: QueueTool[] = ['Google Flow', 'LoreMotion', 'Adobe Firefly', 'WanGP no Google Colab'];

const OFFICIAL_LINKS: Array<{
  label: string;
  actionLabel: string;
  url: string;
  note: string;
}> = [
  {
    label: 'Google Flow',
    actionLabel: 'Abrir Flow',
    url: 'https://flow.google.com/',
    note: 'Externo · 50 créd./dia (renova 00:35)',
  },
  {
    label: 'LoreMotion',
    actionLabel: 'Abrir LoreMotion',
    url: 'https://loremotion.com/generate',
    note: 'Grátis testado (29/12/2026) · 9:16 · 5s · 720p · sem marca · fila + anúncio',
  },
  {
    label: 'Adobe Firefly',
    actionLabel: 'Abrir Firefly',
    url: 'https://firefly.adobe.com/',
    note: 'Externo · usar somente no gratuito',
  },
  {
    label: 'WanGP (Colab/PC)',
    actionLabel: 'Abrir WanGP',
    url: 'https://github.com/deepbeepmeep/WanGP',
    note: 'Externo · plano B Python/CUDA',
  },
];

const STATUS_META: Record<
  'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem',
  { label: string; textClass: string; activeBg: string }
> = {
  pendente: {
    label: 'Pendente',
    textClass: 'text-amber-300',
    activeBg: 'bg-amber-500/20 border-amber-500 text-amber-200',
  },
  gerando: {
    label: 'Gerando',
    textClass: 'text-sky-300',
    activeBg: 'bg-sky-500/20 border-sky-400 text-sky-200',
  },
  aprovada: {
    label: 'Aprovada',
    textClass: 'text-emerald-300',
    activeBg: 'bg-emerald-500/20 border-emerald-400 text-emerald-200',
  },
  baixada: {
    label: 'Baixada',
    textClass: 'text-teal-300',
    activeBg: 'bg-teal-500/20 border-teal-400 text-teal-200',
  },
  'na montagem': {
    label: 'Na montagem',
    textClass: 'text-amber-200',
    activeBg: 'bg-amber-400/25 border-amber-300 text-amber-100',
  },
};

const ALL_STATUSES: Array<'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem'> = [
  'pendente',
  'gerando',
  'aprovada',
  'baixada',
  'na montagem',
];

function formatSec(sec: number): string {
  return `${sec.toFixed(1).replace('.', ',')}s`;
}

function displayStatus(status: QueueStatus): 'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem' {
  if (status === 'pronto') return 'aprovada';
  if (status === 'erro') return 'pendente';
  return status;
}

export function QueueView({
  creditBalance,
  queue,
  shots,
  characterName,
  scenarioHint,
  onUpdateBalance,
  onAddTask,
  onUpdateTask,
  onRemoveTask,
  onGenerateMinuteQueue,
  onSendApprovedToEditor,
}: QueueViewProps) {
  const [title, setTitle] = useState('');
  const [durationSec, setDurationSec] = useState('7.5');
  const [description, setDescription] = useState('');
  const [prompt, setPrompt] = useState('');
  const [tool, setTool] = useState<QueueTool>('Google Flow');
  const [credits, setCredits] = useState<string>('15');
  const [status, setStatus] = useState<'pendente' | 'gerando' | 'aprovada' | 'baixada' | 'na montagem'>('pendente');
  const [selectedShotId, setSelectedShotId] = useState('');
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const totalDuration = queue.reduce((sum, item) => sum + (Number(item.durationSec) || 0), 0);
  const durationOnTarget = totalDuration >= 55 && totalDuration <= 65;

  const totalEstimated = queue.reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  // Desconta automaticamente do saldo quando marcada como gerando/aprovada/baixada/na montagem
  const discountedCredits = queue
    .filter((item) => displayStatus(item.status) !== 'pendente')
    .reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  const pendingCredits = Math.max(0, totalEstimated - discountedCredits);
  const remainingBalance = creditBalance - discountedCredits;
  const projectedAfterQueue = creditBalance - totalEstimated;

  const approvedOrDownloaded = queue.filter((item) => {
    const st = displayStatus(item.status);
    return st === 'aprovada' || st === 'baixada' || st === 'na montagem';
  });

  const handleSelectShot = (shotId: string) => {
    setSelectedShotId(shotId);
    const idx = shots.findIndex((s) => s.id === shotId);
    if (idx >= 0) {
      const s = shots[idx];
      setTitle(s.title || `Plano ${idx + 1}`);
      setDurationSec(String(s.durationSec || 7.5));
      setDescription(s.action || '');
      setPrompt(
        `[Cena ${queue.length + 1} · ${s.durationSec}s · 9:16] ${s.action} ${s.camera ? `Câmera: ${s.camera}` : ''} Personagem: ${characterName || 'Principal'}. Cenário: ${scenarioHint || 'definido nas fichas'}.`
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    const numericDur = Math.max(1, Number(durationSec.replace(',', '.')) || 7.5);
    const numericCredits = Math.max(0, Number(credits) || 0);
    const nextNum = queue.length + 1;

    onAddTask({
      shotId: selectedShotId || undefined,
      sceneNumber: nextNum,
      durationSec: numericDur,
      title: trimmedTitle,
      description: description.trim(),
      prompt:
        prompt.trim() ||
        `[Cena ${nextNum} · ${numericDur}s · 9:16] ${trimmedTitle}. ${description.trim()} Personagem: ${characterName || 'Principal'}. Cenário: ${scenarioHint || 'definido nas fichas'}.`,
      tool,
      credits: numericCredits,
      status,
      notes: '',
    });

    setTitle('');
    setDescription('');
    setPrompt('');
    setSelectedShotId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
            Fila de cenas — vídeo de 1 minuto
          </h1>
          <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1">
            Organize cenas somando ~60s, copie os prompts para ferramentas externas e envie as cenas prontas para o Editor / Montagem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmRegenerate ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-amber-200">Substituir fila por 8 cenas de 7,5s?</span>
              <button
                type="button"
                onClick={() => {
                  onGenerateMinuteQueue();
                  setConfirmRegenerate(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] text-xs font-semibold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmRegenerate(false)}
                className="min-h-[44px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-xs text-[#D8DCE3] hover:bg-[#232730] cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRegenerate(true)}
              className="min-h-[46px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm font-medium text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Gerar 8 cenas (60s)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSendApprovedToEditor(approvedOrDownloaded)}
            className="min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer active:scale-[0.98]"
          >
            <span>Enviar p/ Editor ({approvedOrDownloaded.length})</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Links oficiais externos */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#F4F4F6]">
            Ferramentas oficiais para gerar as cenas (externas)
          </h2>
          <p className="text-xs text-[#A8AEB8]">
            Geração externa, sem pagamento no app e conforme créditos gratuitos de cada ferramenta.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {OFFICIAL_LINKS.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-h-[54px] px-4 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                link.label === 'LoreMotion'
                  ? 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/15'
                  : 'bg-[#1A1D23] border-white/10 hover:border-amber-500/60 hover:bg-[#222630]'
              }`}
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#F4F4F6] truncate">{link.actionLabel}</span>
                <span className="block text-[11px] text-[#C7CCD6] leading-snug">{link.note}</span>
              </span>
              <ExternalLink className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-[#A8AEB8] bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3">
          <strong className="text-[#F4F4F6] font-medium">Aviso honesto sobre o LoreMotion (verificado em 29/12/2026):</strong> grátis, vertical 9:16, clipes de 5s em 720p sem marca d'água e custo 0 créditos (não debita Flow nem Firefly). Possui fila de espera e anúncio (pre-roll) antes de gerar, o que pode atrasar a produção; os termos gratuitos podem mudar — confira antes de gerar em lote.
        </p>
      </section>

      {/* Resumo de duração (~60s) e saldo de créditos */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-xs text-[#A8AEB8]">Duração total</span>
          <span
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              durationOnTarget ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {formatSec(totalDuration)}
          </span>
          <span className="text-xs text-[#8D95A5] flex items-center gap-1 mt-0.5">
            {durationOnTarget ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Meta ~60s atingida</span>
              </>
            ) : (
              <span>Meta recomendada: 60s</span>
            )}
          </span>
        </div>

        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4">
          <label htmlFor="credit-balance-input" className="block text-xs text-[#A8AEB8] mb-1.5">
            Saldo inicial (créditos)
          </label>
          <input
            id="credit-balance-input"
            type="number"
            min={0}
            step={1}
            value={Number.isNaN(creditBalance) ? '' : creditBalance}
            onChange={(e) => onUpdateBalance(Math.max(0, Number(e.target.value) || 0))}
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-lg font-semibold text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
          />
        </div>

        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-xs text-[#A8AEB8]">Descontados</span>
          <span className="text-2xl font-bold font-mono text-amber-400 tabular-nums mt-1">
            {discountedCredits}
          </span>
          <span className="text-xs text-[#8D95A5] tabular-nums">
            {pendingCredits} pendentes · {totalEstimated} total
          </span>
        </div>

        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-xs text-[#A8AEB8]">Saldo restante</span>
          <span
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              remainingBalance < 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {remainingBalance}
          </span>
          <span className="text-xs text-[#8D95A5] tabular-nums">
            Após toda fila: {projectedAfterQueue}
          </span>
        </div>
      </section>

      {projectedAfterQueue < 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-sm text-amber-100"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="tabular-nums">
            O custo total das cenas supera seu saldo em {Math.abs(projectedAfterQueue)} créditos. Você pode mover cenas para o LoreMotion (grátis, 5s, 0 créditos), para o WanGP no Google Colab (0 créditos) ou ajustar o saldo acima.
          </p>
        </div>
      )}

      {/* Lista de cenas editáveis da fila */}
      {queue.length === 0 ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-8 text-center">
          <p className="text-base font-medium text-[#F4F4F6]">Nenhuma cena na fila</p>
          <p className="text-sm text-[#A8AEB8] mt-1 mb-4">
            Clique em “Gerar 8 cenas (60s)” para montar uma estrutura inicial de 1 minuto ou adicione cenas manualmente abaixo.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((item, idx) => {
            const safeStatus = displayStatus(item.status);
            const meta = STATUS_META[safeStatus];
            return (
              <article
                key={item.id}
                className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-sm font-bold text-amber-400 tabular-nums flex items-center justify-center shrink-0">
                      {String(item.sceneNumber || idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => onUpdateTask(item.id, { title: e.target.value })}
                        aria-label={`Título da cena ${idx + 1}`}
                        className="w-full bg-transparent text-base font-semibold text-[#F4F4F6] focus:outline-none focus:bg-[#1A1D23] focus:px-2 rounded-lg py-1"
                      />
                      <p className="text-xs text-[#A8AEB8] tabular-nums">
                        Cena {item.sceneNumber || idx + 1} · {formatSec(Number(item.durationSec) || 0)} · {item.tool} ·{' '}
                        <span className={meta.textClass}>{meta.label}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="flex items-center gap-1.5 text-xs text-[#A8AEB8]">
                      <span>Seg</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        step={0.5}
                        value={item.durationSec}
                        onChange={(e) =>
                          onUpdateTask(item.id, {
                            durationSec: Math.max(0.5, Number(e.target.value) || 0.5),
                          })
                        }
                        aria-label={`Duração da cena ${idx + 1}`}
                        className="w-16 min-h-[42px] px-2 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-sm text-[#F4F4F6] text-right tabular-nums focus:border-amber-500/70 focus:outline-none"
                      />
                    </label>

                    <label className="flex items-center gap-1.5 text-xs text-[#A8AEB8]">
                      <span>Créd.</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={item.credits}
                        onChange={(e) =>
                          onUpdateTask(item.id, { credits: Math.max(0, Number(e.target.value) || 0) })
                        }
                        aria-label={`Créditos da cena ${idx + 1}`}
                        className="w-16 min-h-[42px] px-2 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-sm text-[#F4F4F6] text-right tabular-nums focus:border-amber-500/70 focus:outline-none"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => onRemoveTask(item.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1A1D23] border border-white/10 text-rose-300 hover:bg-rose-500/15 inline-flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={`Remover cena ${idx + 1}`}
                      title="Remover cena"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Ferramenta + descrição + prompt copiável */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-4">
                    <label className="block text-xs font-medium text-[#A8AEB8] mb-1">
                      Ferramenta escolhida
                    </label>
                    <select
                      value={item.tool === 'WanGP Colab' ? 'WanGP no Google Colab' : item.tool}
                      onChange={(e) => {
                        const nextTool = e.target.value as QueueTool;
                        onUpdateTask(
                          item.id,
                          nextTool === 'LoreMotion'
                            ? { tool: nextTool, credits: 0 }
                            : { tool: nextTool }
                        );
                      }}
                      aria-label={`Ferramenta da cena ${idx + 1}`}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
                    >
                      {TOOLS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-8">
                    <label className="block text-xs font-medium text-[#A8AEB8] mb-1">
                      Descrição da cena
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => onUpdateTask(item.id, { description: e.target.value })}
                      placeholder="Resumo rápido do que acontece nesta cena..."
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-12 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#A8AEB8]">
                        Prompt copiável
                      </label>
                      <CopyButton text={item.prompt || item.description || item.title} label="Copiar prompt" variant="secondary" />
                    </div>
                    <textarea
                      value={item.prompt}
                      onChange={(e) => onUpdateTask(item.id, { prompt: e.target.value })}
                      placeholder="Prompt pronto para colar no Google Flow, LoreMotion (5s), Adobe Firefly ou WanGP Colab..."
                      className="w-full min-h-[70px] px-3.5 py-2.5 rounded-xl bg-[#0F1115] border border-white/[0.08] font-mono text-[13px] leading-relaxed text-[#D8DCE3] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none resize-y"
                    />
                  </div>
                </div>

                {/* Status editável (desconta saldo automaticamente quando sai de Pendente) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-white/[0.06]">
                  {ALL_STATUSES.map((st) => {
                    const active = safeStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateTask(item.id, { status: st })}
                        className={`min-h-[42px] px-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? STATUS_META[st].activeBg
                            : 'bg-[#1A1D23] border-white/[0.06] text-[#A8AEB8] hover:text-[#F4F4F6]'
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Formulário para adicionar cena manualmente */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#F4F4F6]">Adicionar nova cena à fila</h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {shots.length > 0 && (
            <div className="lg:col-span-5">
              <label htmlFor="queue-shot-link" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                Preencher de um plano (opcional)
              </label>
              <select
                id="queue-shot-link"
                value={selectedShotId}
                onChange={(e) => handleSelectShot(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
              >
                <option value="">Selecionar plano...</option>
                {shots.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    Plano {idx + 1}: {s.title || 'Sem título'} ({s.durationSec}s)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={shots.length > 0 ? 'lg:col-span-5' : 'lg:col-span-10'}>
            <label htmlFor="queue-title" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Título da cena
            </label>
            <input
              id="queue-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Fechamento sob a chuva"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="queue-dur" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Duração (s)
            </label>
            <input
              id="queue-dur"
              type="number"
              min={1}
              max={30}
              step={0.5}
              value={durationSec}
              onChange={(e) => setDurationSec(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-[15px] text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="queue-tool" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Ferramenta
            </label>
            <select
              id="queue-tool"
              value={tool}
              onChange={(e) => {
                const nextTool = e.target.value as QueueTool;
                setTool(nextTool);
                if (nextTool === 'LoreMotion') setCredits('0');
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
            >
              {TOOLS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="queue-credits" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Custo (créditos)
            </label>
            <input
              id="queue-credits"
              type="number"
              min={0}
              step={1}
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-[15px] text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5">
            <label htmlFor="queue-status" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Status inicial
            </label>
            <select
              id="queue-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-12">
            <label htmlFor="queue-desc" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Descrição
            </label>
            <input
              id="queue-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ação principal e enquadramento da cena..."
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-9">
            <label htmlFor="queue-prompt" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Prompt (opcional — gerado automaticamente se vazio)
            </label>
            <input
              id="queue-prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Prompt pronto para colar..."
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={!title.trim()}
              className="w-full min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Adicionar cena</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
