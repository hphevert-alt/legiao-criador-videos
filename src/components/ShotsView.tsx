import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { PromptLanguage, VideoProject, VideoShot } from '../types/project';
import {
  buildFlowPrompt,
  buildLoreMotionPrompt,
  buildWanGPPrompt,
  isValidDuration,
} from '../utils/promptGenerator';
import { CopyButton } from './CopyButton';

interface ShotsViewProps {
  project: VideoProject;
  onAddShot: () => void;
  onUpdateShot: (id: string, patch: Partial<VideoShot>) => void;
  onDuplicateShot: (id: string) => void;
  onRemoveShot: (id: string) => void;
  onMoveShot: (id: string, direction: 'up' | 'down') => void;
  onChangePromptLanguage: (lang: PromptLanguage) => void;
  onSendShotToQueue: (shot: VideoShot, index: number) => void;
}

const inputClass =
  'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors';

const textareaClass =
  'w-full min-h-[82px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y';

const QUICK_DURATIONS = [5, 6, 7, 8];

export function ShotsView({
  project,
  onAddShot,
  onUpdateShot,
  onDuplicateShot,
  onRemoveShot,
  onMoveShot,
  onChangePromptLanguage,
  onSendShotToQueue,
}: ShotsViewProps) {
  const [viewMode, setViewMode] = useState<'editor' | 'prompts'>('editor');
  const [expandedPrompts, setExpandedPrompts] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [queuedFeedbackId, setQueuedFeedbackId] = useState<string | null>(null);

  const totalSeconds = project.shots.reduce(
    (sum, s) => sum + (Number.isFinite(s.durationSec) ? s.durationSec : 0),
    0
  );
  const invalidCount = project.shots.filter((s) => !isValidDuration(s.durationSec)).length;

  const togglePromptPanel = (shotId: string) => {
    setExpandedPrompts((prev) => ({
      ...prev,
      [shotId]: !(prev[shotId] ?? true),
    }));
  };

  const handleQueueShot = (shot: VideoShot, index: number) => {
    onSendShotToQueue(shot, index);
    setQueuedFeedbackId(shot.id);
    window.setTimeout(() => setQueuedFeedbackId(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da aba */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
            Planos e prompts
          </h1>
          <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1 tabular-nums">
            {project.shots.length} {project.shots.length === 1 ? 'plano' : 'planos'} · {totalSeconds}s totais · Duração recomendada: 5 a 8s por plano
          </p>
        </div>

        <button
          type="button"
          onClick={onAddShot}
          className="min-h-[48px] px-5 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Adicionar plano</span>
        </button>
      </div>

      {/* Barra de controle: alternador de modo e idioma dos prompts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#131519] border border-white/[0.08] rounded-2xl p-2">
        <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('editor')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'editor'
                ? 'bg-[#232730] text-[#F4F4F6]'
                : 'text-[#A8AEB8] hover:text-[#F4F4F6]'
            }`}
          >
            Editar planos
          </button>
          <button
            type="button"
            onClick={() => setViewMode('prompts')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'prompts'
                ? 'bg-[#232730] text-[#F4F4F6]'
                : 'text-[#A8AEB8] hover:text-[#F4F4F6]'
            }`}
          >
            Todos os prompts
          </button>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 px-1">
          <span className="text-xs text-[#A8AEB8] whitespace-nowrap">Idioma do prompt:</span>
          <div className="inline-flex items-center gap-1 bg-[#1A1D23] p-1 rounded-xl border border-white/[0.06]">
            <button
              type="button"
              onClick={() => onChangePromptLanguage('pt')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                project.promptLanguage === 'pt'
                  ? 'bg-amber-500 text-[#0B0C0E]'
                  : 'text-[#C7CCD6] hover:text-[#F4F4F6]'
              }`}
            >
              PT-BR
            </button>
            <button
              type="button"
              onClick={() => onChangePromptLanguage('en')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                project.promptLanguage === 'en'
                  ? 'bg-amber-500 text-[#0B0C0E]'
                  : 'text-[#C7CCD6] hover:text-[#F4F4F6]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Aviso de validação de duração */}
      {invalidCount > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-sm text-rose-200"
        >
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            {invalidCount === 1
              ? 'Há 1 plano com duração fora da faixa de 5 a 8 segundos.'
              : `Há ${invalidCount} planos com duração fora da faixa de 5 a 8 segundos.`}{' '}
            Ajuste para garantir geração estável no Google Flow, no WanGP e no LoreMotion (5s).
          </p>
        </div>
      )}

      {/* Estado vazio */}
      {project.shots.length === 0 ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-8 text-center">
          <p className="text-base font-medium text-[#F4F4F6]">Nenhum plano cadastrado</p>
          <p className="text-sm text-[#A8AEB8] mt-1 mb-5">
            Adicione seu primeiro plano de 5 a 8 segundos para gerar os prompts automaticamente.
          </p>
          <button
            type="button"
            onClick={onAddShot}
            className="min-h-[48px] px-5 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Adicionar primeiro plano</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {project.shots.map((shot, index) => {
            const valid = isValidDuration(shot.durationSec);
            const flowPrompt = buildFlowPrompt(project, shot, index, project.promptLanguage);
            const wangpPrompt = buildWanGPPrompt(project, shot, index, project.promptLanguage);
            const lorePrompt = buildLoreMotionPrompt(project, shot, index, project.promptLanguage);
            const showPrompts = viewMode === 'prompts' || (expandedPrompts[shot.id] ?? true);

            return (
              <article
                key={shot.id}
                className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-5"
              >
                {/* Cabeçalho do cartão do plano */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                  <div className="min-w-0">
                    <p className="text-xs text-[#A8AEB8] tabular-nums">
                      Plano {index + 1} de {project.shots.length} · {shot.durationSec}s · {project.aspectRatio}
                    </p>
                    <h2 className="text-lg font-semibold text-[#F4F4F6] truncate mt-0.5">
                      {shot.title.trim() || `Plano ${index + 1}`}
                    </h2>
                  </div>

                  {/* Ações rápidas do plano */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMoveShot(shot.id, 'up')}
                      disabled={index === 0}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1A1D23] border border-white/10 text-[#D8DCE3] hover:bg-[#232730] disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={`Mover plano ${index + 1} para cima`}
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveShot(shot.id, 'down')}
                      disabled={index === project.shots.length - 1}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1A1D23] border border-white/10 text-[#D8DCE3] hover:bg-[#232730] disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={`Mover plano ${index + 1} para baixo`}
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateShot(shot.id)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#D8DCE3] hover:bg-[#232730] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <CopyPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Duplicar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQueueShot(shot, index)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-xs font-medium text-[#D8DCE3] hover:bg-[#232730] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ListPlus className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
                      <span>{queuedFeedbackId === shot.id ? 'Na fila!' : 'Pôr na fila'}</span>
                    </button>

                    {confirmDeleteId === shot.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveShot(shot.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[44px] px-3 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] px-3 rounded-xl bg-[#1A1D23] text-[#C7CCD6] text-xs font-medium border border-white/10 hover:bg-[#232730] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(shot.id)}
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1A1D23] border border-white/10 text-rose-300 hover:bg-rose-500/15 hover:border-rose-500/30 inline-flex items-center justify-center transition-colors cursor-pointer"
                        aria-label={`Remover plano ${index + 1}`}
                        title="Remover plano"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Campos editáveis (visíveis no modo editor) */}
                {viewMode === 'editor' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7">
                      <label htmlFor={`shot-title-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Título do plano
                      </label>
                      <input
                        id={`shot-title-${shot.id}`}
                        type="text"
                        value={shot.title}
                        onChange={(e) => onUpdateShot(shot.id, { title: e.target.value })}
                        placeholder="Ex.: Abertura na bancada"
                        className={inputClass}
                      />
                    </div>

                    <div className="lg:col-span-5">
                      <label htmlFor={`shot-dur-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Duração (5 a 8 segundos)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`shot-dur-${shot.id}`}
                          type="number"
                          min={5}
                          max={8}
                          step={1}
                          value={Number.isNaN(shot.durationSec) ? '' : shot.durationSec}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            onUpdateShot(shot.id, {
                              durationSec: e.target.value === '' ? 0 : next,
                            });
                          }}
                          className={`w-20 min-h-[46px] px-3 rounded-xl bg-[#1A1D23] border text-center font-mono text-base tabular-nums focus:outline-none ${
                            valid
                              ? 'border-white/10 text-[#F4F4F6] focus:border-amber-500/70'
                              : 'border-rose-500 text-rose-200 focus:border-rose-400'
                          }`}
                        />
                        <div className="grid grid-cols-4 gap-1.5 flex-1">
                          {QUICK_DURATIONS.map((sec) => {
                            const active = shot.durationSec === sec;
                            return (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => onUpdateShot(shot.id, { durationSec: sec })}
                                className={`min-h-[46px] rounded-xl border text-sm font-mono tabular-nums transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                                    : 'bg-[#1A1D23] border-white/10 text-[#C7CCD6] hover:bg-[#232730]'
                                }`}
                              >
                                {sec}s
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {!valid && (
                        <p className="text-xs text-rose-300 mt-1.5">
                          Informe um valor entre 5 e 8 segundos.
                        </p>
                      )}
                    </div>

                    <div className="lg:col-span-6">
                      <label htmlFor={`shot-action-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Ação
                      </label>
                      <textarea
                        id={`shot-action-${shot.id}`}
                        value={shot.action}
                        onChange={(e) => onUpdateShot(shot.id, { action: e.target.value })}
                        placeholder="O que o personagem faz neste plano de 5–8s..."
                        className={textareaClass}
                      />
                    </div>

                    <div className="lg:col-span-6">
                      <label htmlFor={`shot-camera-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Câmera e enquadramento
                      </label>
                      <textarea
                        id={`shot-camera-${shot.id}`}
                        value={shot.camera}
                        onChange={(e) => onUpdateShot(shot.id, { camera: e.target.value })}
                        placeholder="Plano médio, close-up, tripé, aproximação lenta..."
                        className={textareaClass}
                      />
                    </div>

                    <div className="lg:col-span-7">
                      <label htmlFor={`shot-audio-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Diálogo / áudio
                      </label>
                      <textarea
                        id={`shot-audio-${shot.id}`}
                        value={shot.dialogueAudio}
                        onChange={(e) => onUpdateShot(shot.id, { dialogueAudio: e.target.value })}
                        placeholder="Falas curtas, sons ambientes, efeitos sonoros..."
                        className="w-full min-h-[70px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y"
                      />
                    </div>

                    <div className="lg:col-span-5">
                      <label htmlFor={`shot-transition-${shot.id}`} className="block text-sm font-medium text-[#D8DCE3] mb-1.5">
                        Transição de saída
                      </label>
                      <textarea
                        id={`shot-transition-${shot.id}`}
                        value={shot.transition}
                        onChange={(e) => onUpdateShot(shot.id, { transition: e.target.value })}
                        placeholder="Corte suave, dissolvência curta, fade out..."
                        className="w-full min-h-[70px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y"
                      />
                    </div>
                  </div>
                )}

                {/* Alternador de prompts no modo editor */}
                {viewMode === 'editor' && (
                  <button
                    type="button"
                    onClick={() => togglePromptPanel(shot.id)}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/[0.06] text-sm font-medium text-[#D8DCE3] hover:bg-[#232730] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Prompts prontos (Google Flow, WanGP Colab e LoreMotion)</span>
                    {showPrompts ? (
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                )}

                {/* Três prompts gerados automaticamente */}
                {showPrompts && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="bg-[#0F1115] border border-white/[0.07] rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#F4F4F6]">Google Flow</h3>
                          <p className="text-xs text-[#A8AEB8]">Continuidade completa + áudio e transição</p>
                        </div>
                        <CopyButton text={flowPrompt} label="Copiar" variant="primary" />
                      </div>
                      <pre className="text-[13px] leading-relaxed text-[#D8DCE3] font-mono whitespace-pre-wrap break-words max-h-[260px] overflow-y-auto pr-1">
                        {flowPrompt}
                      </pre>
                    </div>

                    <div className="bg-[#0F1115] border border-white/[0.07] rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#F4F4F6]">WanGP (Google Colab)</h3>
                          <p className="text-xs text-[#A8AEB8]">Resolução leve + frames + negative prompt</p>
                        </div>
                        <CopyButton text={wangpPrompt} label="Copiar" variant="secondary" />
                      </div>
                      <pre className="text-[13px] leading-relaxed text-[#D8DCE3] font-mono whitespace-pre-wrap break-words max-h-[260px] overflow-y-auto pr-1">
                        {wangpPrompt}
                      </pre>
                    </div>

                    <div className="bg-[#0F1115] border border-amber-500/30 rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#F4F4F6]">LoreMotion (5s · grátis)</h3>
                          <p className="text-xs text-[#A8AEB8]">
                            {shot.durationSec > 5
                              ? `Adaptado de ${shot.durationSec}s → 5s · 9:16 720p sem marca`
                              : '5s dinâmico · 9:16 720p sem marca'}
                          </p>
                        </div>
                        <CopyButton text={lorePrompt} label="Copiar" variant="secondary" />
                      </div>
                      <pre className="text-[13px] leading-relaxed text-[#D8DCE3] font-mono whitespace-pre-wrap break-words max-h-[260px] overflow-y-auto pr-1">
                        {lorePrompt}
                      </pre>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
