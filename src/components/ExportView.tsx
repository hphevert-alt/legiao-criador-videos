import { useMemo, useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { VideoProject } from '../types/project';
import { formatFullExport } from '../utils/promptGenerator';
import { CopyButton } from './CopyButton';

interface ExportViewProps {
  project: VideoProject;
  onRestoreExample: () => void;
  onClearProject: () => void;
}

function slugifyFileName(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'legiao-video-plano';
}

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportView({ project, onRestoreExample, onClearProject }: ExportViewProps) {
  const [format, setFormat] = useState<'txt' | 'md'>('md');
  const [confirmAction, setConfirmAction] = useState<'none' | 'restore' | 'clear'>('none');

  const exportText = useMemo(() => formatFullExport(project, format), [project, format]);
  const fileBase = slugifyFileName(project.projectTitle);

  const handleDownload = (targetFormat: 'txt' | 'md') => {
    const content = formatFullExport(project, targetFormat);
    const mime = targetFormat === 'md' ? 'text/markdown' : 'text/plain';
    downloadTextFile(content, `${fileBase}.${targetFormat}`, mime);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
          Exportar resumo completo
        </h1>
        <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1">
          Reúne fichas, planos, prompts para Google Flow, LoreMotion, Adobe Firefly e WanGP Colab, checklist e fila de créditos em um único texto.
        </p>
      </div>

      {/* Ações principais de exportação */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:flex items-center gap-1.5 bg-[#1A1D23] p-1 rounded-xl border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setFormat('md')}
              className={`min-h-[42px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                format === 'md' ? 'bg-[#2B303A] text-[#F4F4F6]' : 'text-[#A8AEB8] hover:text-[#F4F4F6]'
              }`}
            >
              Markdown (.md)
            </button>
            <button
              type="button"
              onClick={() => setFormat('txt')}
              className={`min-h-[42px] px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                format === 'txt' ? 'bg-[#2B303A] text-[#F4F4F6]' : 'text-[#A8AEB8] hover:text-[#F4F4F6]'
              }`}
            >
              Texto (.txt)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:flex items-center gap-2.5">
            <CopyButton text={exportText} label="Copiar tudo" variant="primary" />
            <button
              type="button"
              onClick={() => handleDownload('txt')}
              className="min-h-[44px] px-4 rounded-xl bg-[#1E222A] border border-white/10 text-sm font-medium text-[#F4F4F6] hover:bg-[#262B35] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Baixar .txt</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload('md')}
              className="min-h-[44px] px-4 rounded-xl bg-[#1E222A] border border-white/10 text-sm font-medium text-[#F4F4F6] hover:bg-[#262B35] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Baixar .md</span>
            </button>
          </div>
        </div>

        <pre className="w-full max-h-[460px] overflow-auto rounded-xl bg-[#0B0C0E] border border-white/[0.08] p-4 text-[13px] leading-relaxed font-mono text-[#D8DCE3] whitespace-pre-wrap break-words">
          {exportText}
        </pre>
      </section>

      {/* Salvamento local, restaurar exemplo e limpar */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F6]">Dados salvos neste navegador</h2>
          <p className="text-sm text-[#A8AEB8] mt-1 leading-relaxed">
            Tudo é salvo automaticamente em <code className="font-mono text-[#D8DCE3]">localStorage</code> no seu aparelho, sem login e sem envio para servidores pagos ou chaves de API.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {confirmAction === 'restore' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#F4F4F6]">Substituir pelo projeto de exemplo?</span>
              <button
                type="button"
                onClick={() => {
                  onRestoreExample();
                  setConfirmAction('none');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] text-sm font-semibold hover:bg-amber-400 cursor-pointer"
              >
                Sim, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('none')}
                className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#D8DCE3] hover:bg-[#232730] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('restore')}
              className="min-h-[46px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm font-medium text-[#F4F4F6] hover:bg-[#232730] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>Restaurar exemplo</span>
            </button>
          )}

          {confirmAction === 'clear' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-rose-200">Apagar todos os campos atuais?</span>
              <button
                type="button"
                onClick={() => {
                  onClearProject();
                  setConfirmAction('none');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 cursor-pointer"
              >
                Sim, limpar tudo
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('none')}
                className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm text-[#D8DCE3] hover:bg-[#232730] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              className="min-h-[46px] px-4 rounded-xl bg-[#1A1D23] border border-rose-500/30 text-sm font-medium text-rose-300 hover:bg-rose-500/15 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Limpar tudo</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
