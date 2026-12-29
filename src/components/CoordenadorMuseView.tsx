import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { FlowDailyBudget, MuseCheckItem, MuseState, QueueItem } from '../types/project';
import { createDefaultMuseChecklist, createId, getTodayDateBR } from '../data/defaultProject';
import { OFFICIAL_GENERATOR_URLS } from '../utils/scenePromptBuilder';
import { CopyButton } from './CopyButton';

interface CoordenadorMuseViewProps {
  muse: MuseState;
  queue: QueueItem[];
  onUpdateMuse: (next: MuseState) => void;
  onNotify: (msg: string) => void;
}

const FIXED_RULES: Array<{
  num: string;
  title: string;
  detail: string;
  emphasis?: string;
  action?: { label: string; url: string };
}> = [
  {
    num: '01',
    title: 'Créditos Flow (50/dia · renova 00:35)',
    detail:
      'Orçamento diário fixo de 50 créditos no Google Flow, com renovação às 00:35. Planeje as cenas para caber no saldo do dia e preserve saldo para os próximos temas — não gaste tudo em um único vídeo.',
    emphasis: 'Usar reserva antes de estourar o dia',
  },
  {
    num: '02',
    title: 'Firefly grátis — sem pagar nada',
    detail:
      'Use o Adobe Firefly apenas no plano/uso gratuito. Sem assinatura e sem compra de créditos. Se o saldo gratuito acabar, pare imediatamente e troque de rota.',
    emphasis: 'Zero gasto pago',
  },
  {
    num: '03',
    title: 'WanGP no Colab = plano B',
    detail:
      'Quando Google Flow ou Adobe Firefly não derem conta (saldo, fila ou qualidade), use o WanGP no Google Colab como plano B externo.',
  },
  {
    num: '04',
    title: 'Narrador único',
    detail:
      'Um único narrador dobra ou narra o vídeo inteiro — mantenha exatamente a mesma voz, ritmo e timbre do início ao fim, sem trocar de voz entre cenas.',
  },
  {
    num: '05',
    title: 'Capa padrão com raios azuis',
    detail:
      'Aplique sempre a capa/thumbnail padrão com raios azuis para manter a identidade visual fixa do canal reconhecível em todo vídeo.',
  },
  {
    num: '06',
    title: 'Prompts detalhados',
    detail:
      'Todo prompt de cena precisa incluir personagem/ficha, ação, cenário, câmera/enquadramento, lente, iluminação, estilo visual, formato 9:16, continuidade com a cena anterior, prompt negativo e áudio quando aplicável.',
  },
  {
    num: '07',
    title: 'Notícia = recortes reais de 8s',
    detail:
      'Quando o tema for notícia, use recortes reais de 8 segundos (material real da notícia) em vez de inventar ou dramatizar a cena com vídeo artificial.',
  },
  {
    num: '08',
    title: 'QC (controle de qualidade)',
    detail:
      'Antes de finalizar, confira se o ÁUDIO bate com o VÍDEO (duração e sincronia áudio = vídeo) e valide a continuidade entre cenas (personagem, roupa, cenário, luz e voz).',
  },
  {
    num: '09',
    title: 'Aprovação antes de publicar',
    detail:
      'Regra final inegociável: nada é publicado sem aprovação prévia e explícita do dono do canal.',
  },
  {
    num: '10',
    title: 'LoreMotion (grátis · testado 29/12/2026)',
    detail:
      "Gerador vertical 9:16, clipes de 5s em 720p, sem marca d'água e custo 0 créditos (não debita Google Flow nem Adobe Firefly). Possui fila de espera e anúncio (pre-roll) antes de gerar, o que pode atrasar; os termos gratuitos podem mudar — confira antes de gerar em lote.",
    emphasis: 'Use para poupar créditos do Flow · adapte cenas de 6s–8s para 5s',
    action: {
      label: 'Abrir LoreMotion',
      url: OFFICIAL_GENERATOR_URLS.loreMotion,
    },
  },
];

export function CoordenadorMuseView({
  muse,
  queue,
  onUpdateMuse,
  onNotify,
}: CoordenadorMuseViewProps) {
  const [newItemText, setNewItemText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmRestore, setConfirmRestore] = useState(false);

  const flowDaily = muse.flowDaily;

  const pendingFlowInQueue = useMemo(() => {
    return queue
      .filter((item) => {
        const isFlow = item.tool === 'Google Flow';
        const isPending = item.status === 'pendente' || item.status === 'erro';
        return isFlow && isPending;
      })
      .reduce((sum, item) => sum + Math.max(0, Number(item.credits) || 0), 0);
  }, [queue]);

  const remainingToday = flowDaily.dailyLimit - flowDaily.usedToday;
  const projectedAfterQueue = remainingToday - pendingFlowInQueue;
  const threatensReserve = remainingToday < flowDaily.reserveForNext || projectedAfterQueue < flowDaily.reserveForNext;
  const exceedsDaily = remainingToday < 0 || projectedAfterQueue < 0;
  const usedPercent =
    flowDaily.dailyLimit > 0
      ? Math.min(100, Math.round((Math.max(0, flowDaily.usedToday) / flowDaily.dailyLimit) * 100))
      : 0;

  const updateFlowDaily = (patch: Partial<FlowDailyBudget>) => {
    onUpdateMuse({
      ...muse,
      flowDaily: { ...flowDaily, ...patch },
    });
  };

  const adjustUsedToday = (delta: number) => {
    updateFlowDaily({
      usedToday: Math.max(0, flowDaily.usedToday + delta),
      lastResetDate: getTodayDateBR(),
    });
  };

  const resetFlowDay = () => {
    updateFlowDaily({
      usedToday: 0,
      lastResetDate: getTodayDateBR(),
    });
    onNotify('Contador diário do Flow zerado para o novo ciclo (00:35).');
  };

  // Autoverificação
  const completedCount = muse.autocheck.filter((i) => i.checked).length;
  const totalCount = muse.autocheck.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const toggleCheck = (id: string) => {
    onUpdateMuse({
      ...muse,
      autocheck: muse.autocheck.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    });
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    const item: MuseCheckItem = {
      id: createId('muse-chk'),
      label: trimmed,
      checked: false,
    };
    onUpdateMuse({
      ...muse,
      autocheck: [...muse.autocheck, item],
    });
    setNewItemText('');
  };

  const startEdit = (item: MuseCheckItem) => {
    setEditingId(item.id);
    setEditingText(item.label);
  };

  const saveEdit = () => {
    if (!editingId) return;
    const trimmed = editingText.trim();
    if (!trimmed) return;
    onUpdateMuse({
      ...muse,
      autocheck: muse.autocheck.map((item) =>
        item.id === editingId ? { ...item, label: trimmed } : item
      ),
    });
    setEditingId(null);
    setEditingText('');
  };

  const removeItem = (id: string) => {
    onUpdateMuse({
      ...muse,
      autocheck: muse.autocheck.filter((item) => item.id !== id),
    });
  };

  const restoreDefaultChecklist = () => {
    onUpdateMuse({
      ...muse,
      autocheck: createDefaultMuseChecklist(),
    });
    setConfirmRestore(false);
    onNotify('Lista padrão de autoverificação restaurada.');
  };

  const coordinatorPrompt = useMemo(() => {
    const lines = [
      'Você é o Coordenador Muse do canal Legião. Siga RIGOROSAMENTE estas 10 regras fixas de produção:',
      '',
      ...FIXED_RULES.map((rule) => `${rule.num}. ${rule.title}: ${rule.detail}`),
      '',
      `Resumo do dia (Google Flow — renovação às 00:35 · ciclo ${flowDaily.lastResetDate}):`,
      `- Orçamento diário: ${flowDaily.dailyLimit} créditos`,
      `- Usados hoje: ${flowDaily.usedToday} créditos`,
      `- Restantes hoje: ${remainingToday} créditos`,
      `- Pendentes na fila (Flow): ${pendingFlowInQueue} créditos`,
      `- Saldo após fila pendente: ${projectedAfterQueue} créditos (reserva mínima: ${flowDaily.reserveForNext})`,
      '',
      `Ordem sugerida de custo: LoreMotion (0 créd., 9:16, 5s, 720p sem marca, fila + anúncio — ${OFFICIAL_GENERATOR_URLS.loreMotion}) e Firefly gratuito para poupar Flow; Google Flow para cenas prioritárias; WanGP no Colab como plano B.`,
      'Entregue os prompts detalhados cena a cena (no LoreMotion, sempre condensados em 5s com movimento contínuo, sem texto/logo/marca e com QC de física/realismo), valide áudio = vídeo e continuidade, e aguarde minha aprovação antes de publicar.',
    ];
    return lines.join('\n');
  }, [
    flowDaily.dailyLimit,
    flowDaily.lastResetDate,
    flowDaily.reserveForNext,
    flowDaily.usedToday,
    pendingFlowInQueue,
    projectedAfterQueue,
    remainingToday,
  ]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance flex items-center gap-2.5">
          <ShieldCheck className="w-7 h-7 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Coordenador Muse</span>
        </h1>
        <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1 max-w-3xl leading-relaxed">
          Regras fixas de produção, orçamento diário do Google Flow e checklist de autoverificação salvos automaticamente neste navegador. Sem login e sem chaves de API.
        </p>
      </div>

      {/* Contador diário de créditos Flow (50/dia · renova às 00:35) */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F4F4F6]">
              Controle diário do Google Flow
            </h2>
            <p className="text-xs text-[#A8AEB8] mt-0.5 tabular-nums">
              Renovação diária às 00:35 · Ciclo atual: {flowDaily.lastResetDate} · Pendentes na fila (Flow): {pendingFlowInQueue} créd.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFlowDay}
            className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-semibold text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Zerar dia (00:35)</span>
          </button>
        </div>

        {/* Inputs do orçamento */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3">
            <label htmlFor="muse-flow-limit" className="block text-xs text-[#A8AEB8] mb-1">
              Orçamento/dia
            </label>
            <input
              id="muse-flow-limit"
              type="number"
              min={0}
              step={1}
              value={flowDaily.dailyLimit}
              onChange={(e) => updateFlowDaily({ dailyLimit: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#131519] border border-white/10 font-mono text-base font-semibold text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3">
            <label htmlFor="muse-flow-used" className="block text-xs text-[#A8AEB8] mb-1">
              Usados hoje
            </label>
            <input
              id="muse-flow-used"
              type="number"
              min={0}
              step={1}
              value={flowDaily.usedToday}
              onChange={(e) => updateFlowDaily({ usedToday: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#131519] border border-white/10 font-mono text-base font-semibold text-amber-300 tabular-nums focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3">
            <label htmlFor="muse-flow-reserve" className="block text-xs text-[#A8AEB8] mb-1">
              Reserva p/ próximos temas
            </label>
            <input
              id="muse-flow-reserve"
              type="number"
              min={0}
              step={1}
              value={flowDaily.reserveForNext}
              onChange={(e) =>
                updateFlowDaily({ reserveForNext: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#131519] border border-white/10 font-mono text-base font-semibold text-[#F4F4F6] tabular-nums focus:border-amber-500/70 focus:outline-none"
            />
          </div>

          <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 flex flex-col justify-between">
            <span className="text-xs text-[#A8AEB8]">Restantes hoje</span>
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                remainingToday < 0
                  ? 'text-rose-400'
                  : remainingToday < flowDaily.reserveForNext
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {remainingToday}
            </span>
          </div>

          <div className="bg-[#1A1D23] border border-white/[0.06] rounded-xl p-3 flex flex-col justify-between">
            <span className="text-xs text-[#A8AEB8]">Após fila pendente</span>
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                projectedAfterQueue < 0
                  ? 'text-rose-400'
                  : projectedAfterQueue < flowDaily.reserveForNext
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {projectedAfterQueue}
            </span>
          </div>
        </div>

        {/* Barra de uso + botões rápidos */}
        <div className="space-y-2.5">
          <div className="w-full h-3 bg-[#1A1D23] rounded-full overflow-hidden border border-white/[0.05]">
            <div
              className={`h-full transition-[width] duration-200 ${
                remainingToday < 0
                  ? 'bg-rose-500'
                  : remainingToday < flowDaily.reserveForNext
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${usedPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#A8AEB8] mr-1">Ajuste rápido:</span>
            {[-5, 5, 10, 15].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => adjustUsedToday(delta)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 font-mono text-xs font-semibold text-[#F4F4F6] hover:bg-[#232730] cursor-pointer tabular-nums"
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>
        </div>

        {(exceedsDaily || threatensReserve) && (
          <div
            role="alert"
            className={`flex items-start gap-2.5 rounded-xl p-3.5 text-sm border ${
              exceedsDaily
                ? 'bg-rose-500/10 border-rose-500/35 text-rose-100'
                : 'bg-amber-500/10 border-amber-500/35 text-amber-100'
            }`}
          >
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${exceedsDaily ? 'text-rose-400' : 'text-amber-400'}`}
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {exceedsDaily
                ? `Atenção: o gasto de hoje somado às cenas pendentes do Flow passa o limite de ${flowDaily.dailyLimit} créditos/dia. Mova cenas para LoreMotion (grátis, 5s, 720p sem marca), Firefly (grátis) ou WanGP no Colab (plano B).`
                : `Aviso de reserva: o saldo restante (${remainingToday} hoje / ${projectedAfterQueue} após fila pendente) fica abaixo da reserva mínima de ${flowDaily.reserveForNext} créditos para os próximos temas.`}
            </p>
          </div>
        )}
      </section>

      {/* Regras fixas de produção (10 cartões) */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F4F4F6]">Regras fixas de produção</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {FIXED_RULES.map((rule) => (
            <article
              key={rule.num}
              className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col gap-2"
            >
              <p className="text-xs font-mono text-amber-400 tabular-nums">Regra {rule.num}</p>
              <h3 className="text-base font-semibold text-[#F4F4F6] leading-snug">{rule.title}</h3>
              <p className="text-sm text-[#C7CCD6] leading-relaxed flex-1">{rule.detail}</p>
              {(rule.emphasis || rule.action) && (
                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  {rule.emphasis && (
                    <p className="text-xs text-[#A8AEB8]">{rule.emphasis}</p>
                  )}
                  {rule.action && (
                    <a
                      href={rule.action.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-semibold text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{rule.action.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Prompt copiável do Coordenador Muse */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F6]">Prompt do Coordenador Muse</h2>
            <p className="text-xs sm:text-sm text-[#A8AEB8] mt-0.5">
              Copie todas as 10 regras (incluindo LoreMotion) e o saldo atual do Flow em 1 clique.
            </p>
          </div>
          <CopyButton
            text={coordinatorPrompt}
            label="Copiar prompt do coordenador"
            variant="primary"
          />
        </div>
        <pre className="w-full max-h-[260px] overflow-auto rounded-xl bg-[#0B0C0E] border border-white/[0.08] p-3.5 text-[12.5px] leading-relaxed font-mono text-[#D8DCE3] whitespace-pre-wrap break-words">
          {coordinatorPrompt}
        </pre>
      </section>

      {/* Autoverificação (checklist editável salvo em localStorage) */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F6]">Autoverificação</h2>
            <p className="text-xs sm:text-sm text-[#A8AEB8] mt-0.5 tabular-nums">
              {completedCount}/{totalCount} concluídos · {progressPercent}% · Editável e salvo automaticamente no navegador
            </p>
          </div>

          {confirmRestore ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-amber-200">Restaurar lista padrão?</span>
              <button
                type="button"
                onClick={restoreDefaultChecklist}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 text-[#0B0C0E] text-xs font-semibold hover:bg-amber-400 cursor-pointer"
              >
                Sim, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1A1D23] border border-white/10 text-xs text-[#D8DCE3] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#D8DCE3] hover:bg-[#232730] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Restaurar lista padrão</span>
            </button>
          )}
        </div>

        {/* Barra de progresso */}
        <div className="w-full h-3 bg-[#1A1D23] rounded-full overflow-hidden border border-white/[0.05]">
          <div
            className="h-full bg-amber-500 transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da autoverificação"
          />
        </div>

        {totalCount > 0 && completedCount === totalCount && (
          <p className="text-sm text-emerald-300">
            Autoverificação 100% concluída. Pronto para pedir aprovação final do dono do canal!
          </p>
        )}

        {/* Itens editáveis */}
        <div className="divide-y divide-white/[0.06] border border-white/[0.06] rounded-xl overflow-hidden bg-[#0F1115]">
          {muse.autocheck.length === 0 ? (
            <p className="p-5 text-sm text-[#A8AEB8] text-center">
              Nenhum item na autoverificação. Adicione um item abaixo ou restaure a lista padrão.
            </p>
          ) : (
            muse.autocheck.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-2.5 px-3.5 py-3 hover:bg-white/[0.02] transition-colors"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#1A1D23] border border-amber-500/70 text-sm text-[#F4F4F6] focus:outline-none"
                        aria-label="Editar texto do item"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 text-[#0B0C0E] text-xs font-semibold hover:bg-amber-400 cursor-pointer"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#1A1D23] border border-white/10 text-[#C7CCD6] inline-flex items-center justify-center cursor-pointer"
                          aria-label="Cancelar edição"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleCheck(item.id)}
                        role="checkbox"
                        aria-checked={item.checked}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px] cursor-pointer"
                      >
                        <span
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            item.checked
                              ? 'bg-amber-500 border-amber-500 text-[#0B0C0E]'
                              : 'bg-[#1A1D23] border-white/20 text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        </span>
                        <span
                          className={`text-sm sm:text-[15px] leading-snug ${
                            item.checked ? 'text-[#9BA3B0] line-through' : 'text-[#F4F4F6]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="min-h-[42px] min-w-[42px] rounded-xl text-[#A8AEB8] hover:text-[#F4F4F6] hover:bg-white/5 inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Editar item: ${item.label}`}
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="min-h-[42px] min-w-[42px] rounded-xl text-[#A8AEB8] hover:text-rose-300 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Remover item: ${item.label}`}
                          title="Remover"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Adicionar novo item */}
        <form onSubmit={handleAddItem} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Adicionar novo item de autoverificação..."
            className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newItemText.trim()}
            className="min-h-[46px] px-5 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Adicionar item</span>
          </button>
        </form>
      </section>
    </div>
  );
}
