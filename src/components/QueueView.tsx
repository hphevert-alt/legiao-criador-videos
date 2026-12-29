import { FormEvent, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { QueueItem, QueueStatus, QueueTool, VideoShot } from '../types/project';

interface QueueViewProps {
  creditBalance: number;
  queue: QueueItem[];
  shots: VideoShot[];
  onUpdateBalance: (balance: number) => void;
  onAddTask: (task: Omit<QueueItem, 'id' | 'createdAt'>) => void;
  onUpdateTaskStatus: (id: string, status: QueueStatus) => void;
  onUpdateTaskCredits: (id: string, credits: number) => void;
  onRemoveTask: (id: string) => void;
}

const TOOLS: QueueTool[] = ['Google Flow', 'WanGP Colab', 'Outra'];

const STATUS_META: Record<QueueStatus, { label: string; textClass: string; activeBg: string }> = {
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
  pronto: {
    label: 'Pronto',
    textClass: 'text-emerald-300',
    activeBg: 'bg-emerald-500/20 border-emerald-400 text-emerald-200',
  },
  erro: {
    label: 'Erro',
    textClass: 'text-rose-300',
    activeBg: 'bg-rose-500/20 border-rose-400 text-rose-200',
  },
};

const ALL_STATUSES: QueueStatus[] = ['pendente', 'gerando', 'pronto', 'erro'];

export function QueueView({
  creditBalance,
  queue,
  shots,
  onUpdateBalance,
  onAddTask,
  onUpdateTaskStatus,
  onUpdateTaskCredits,
  onRemoveTask,
}: QueueViewProps) {
  const [title, setTitle] = useState('');
  const [tool, setTool] = useState<QueueTool>('Google Flow');
  const [credits, setCredits] = useState<string>('20');
  const [status, setStatus] = useState<QueueStatus>('pendente');
  const [notes, setNotes] = useState('');
  const [selectedShotId, setSelectedShotId] = useState('');

  const totalEstimated = queue.reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  const usedCredits = queue
    .filter((item) => item.status === 'pronto' || item.status === 'gerando')
    .reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  const pendingCredits = queue
    .filter((item) => item.status === 'pendente')
    .reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  const remainingBalance = creditBalance - usedCredits;
  const projectedAfterQueue = creditBalance - (usedCredits + pendingCredits);

  const handleSelectShot = (shotId: string) => {
    setSelectedShotId(shotId);
    const idx = shots.findIndex((s) => s.id === shotId);
    if (idx >= 0) {
      const s = shots[idx];
      setTitle(`Plano ${idx + 1} · ${s.title || 'Sem título'} (${s.durationSec}s)`);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    const numericCredits = Math.max(0, Number(credits) || 0);
    onAddTask({
      shotId: selectedShotId || undefined,
      title: trimmedTitle,
      tool,
      credits: numericCredits,
      status,
      notes: notes.trim(),
    });
    setTitle('');
    setNotes('');
    setSelectedShotId('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
          Fila de créditos e tarefas
        </h1>
        <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1">
          Controle manual dos créditos gastos no Google Flow, WanGP (Colab) ou outra ferramenta externa.
        </p>
      </div>

      {/* Resumo financeiro e saldo editável */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
          <span className="text-xs text-[#A8AEB8]">Total na fila</span>
          <span className="text-2xl font-bold font-mono text-[#F4F4F6] tabular-nums mt-1">
            {totalEstimated}
          </span>
          <span className="text-xs text-[#8D95A5] tabular-nums">{pendingCredits} pendentes</span>
        </div>

        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-xs text-[#A8AEB8]">Em uso / prontos</span>
          <span className="text-2xl font-bold font-mono text-amber-400 tabular-nums mt-1">
            {usedCredits}
          </span>
          <span className="text-xs text-[#8D95A5]">Status gerando ou pronto</span>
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
            Após fila: {projectedAfterQueue}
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
            O total da fila supera seu saldo atual em {Math.abs(projectedAfterQueue)} créditos. Você pode priorizar o WanGP no Colab ou ajustar o saldo acima.
          </p>
        </div>
      )}

      {/* Formulário para adicionar item */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#F4F4F6]">Adicionar tarefa à fila</h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {shots.length > 0 && (
            <div className="lg:col-span-5">
              <label htmlFor="queue-shot-link" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                Preencher a partir de um plano (opcional)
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

          <div className={shots.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <label htmlFor="queue-title" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Descrição da tarefa
            </label>
            <input
              id="queue-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Plano 1 · Abertura na bancada (6s)"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="queue-tool" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Ferramenta
            </label>
            <select
              id="queue-tool"
              value={tool}
              onChange={(e) => setTool(e.target.value as QueueTool)}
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
              Custo estimado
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
              onChange={(e) => setStatus(e.target.value as QueueStatus)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-9">
            <label htmlFor="queue-notes" className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
              Observação (opcional)
            </label>
            <input
              id="queue-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Usar seed fixa ou frame final do plano anterior"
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
              <span>Adicionar</span>
            </button>
          </div>
        </div>
      </form>

      {/* Lista de itens da fila */}
      {queue.length === 0 ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-8 text-center">
          <p className="text-base font-medium text-[#F4F4F6]">Sua fila está vazia</p>
          <p className="text-sm text-[#A8AEB8] mt-1">
            Adicione uma tarefa acima ou use o botão “Pôr na fila” dentro de qualquer plano.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {queue.map((item) => {
            const meta = STATUS_META[item.status];
            return (
              <article
                key={item.id}
                className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-[#F4F4F6] break-words">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#A8AEB8] mt-0.5 tabular-nums">
                      {item.tool} · <span className={meta.textClass}>{meta.label}</span>
                    </p>
                    {item.notes && (
                      <p className="text-sm text-[#C7CCD6] mt-2 leading-relaxed">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="flex items-center gap-1.5 text-xs text-[#A8AEB8]">
                      <span>Créditos</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={item.credits}
                        onChange={(e) =>
                          onUpdateTaskCredits(item.id, Math.max(0, Number(e.target.value) || 0))
                        }
                        aria-label={`Créditos para ${item.title}`}
                        className="w-20 min-h-[42px] px-2.5 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-sm text-[#F4F4F6] text-right tabular-nums focus:border-amber-500/70 focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveTask(item.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1A1D23] border border-white/10 text-rose-300 hover:bg-rose-500/15 inline-flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={`Remover tarefa: ${item.title}`}
                      title="Remover tarefa"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Troca rápida de status */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.06]">
                  {ALL_STATUSES.map((st) => {
                    const active = item.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateTaskStatus(item.id, st)}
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
    </div>
  );
}
