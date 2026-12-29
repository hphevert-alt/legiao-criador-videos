import { FormEvent, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ContinuityItem } from '../types/project';

interface ChecklistViewProps {
  items: ContinuityItem[];
  onToggleItem: (id: string) => void;
  onAddItem: (label: string, category: ContinuityItem['category']) => void;
  onRemoveItem: (id: string) => void;
  onResetChecks: () => void;
  onCheckAll: () => void;
}

const CATEGORIES: ContinuityItem['category'][] = ['Personagem', 'Cenário', 'Técnico', 'Áudio'];

export function ChecklistView({
  items,
  onToggleItem,
  onAddItem,
  onRemoveItem,
  onResetChecks,
  onCheckAll,
}: ChecklistViewProps) {
  const [filter, setFilter] = useState<'Todos' | ContinuityItem['category']>('Todos');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<ContinuityItem['category']>('Personagem');

  const completed = items.filter((item) => item.checked).length;
  const total = items.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  const visibleItems =
    filter === 'Todos' ? items : items.filter((item) => item.category === filter);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    onAddItem(trimmed, newCategory);
    setNewLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
            Checklist de continuidade
          </h1>
          <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1">
            Revise os detalhes visuais e de áudio antes de enviar os prompts para Flow, LoreMotion, Firefly ou Colab.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCheckAll}
            className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm font-medium text-[#F4F4F6] hover:bg-[#232730] transition-colors whitespace-nowrap cursor-pointer"
          >
            Marcar todos
          </button>
          <button
            type="button"
            onClick={onResetChecks}
            className="min-h-[44px] px-4 rounded-xl bg-[#1A1D23] border border-white/10 text-sm font-medium text-[#C7CCD6] hover:bg-[#232730] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Limpar marcas</span>
          </button>
        </div>
      </div>

      {/* Progresso */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <p className="text-base font-semibold text-[#F4F4F6]">Progresso da revisão</p>
          <p className="text-sm font-mono text-amber-400 tabular-nums">
            {completed}/{total} itens · {percent}%
          </p>
        </div>
        <div className="w-full h-3 bg-[#1A1D23] rounded-full overflow-hidden border border-white/[0.05]">
          <div
            className="h-full bg-amber-500 transition-[width] duration-200 ease-out"
            style={{ width: `${percent}%` }}
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso do checklist de continuidade"
          />
        </div>
        {total > 0 && completed === total && (
          <p className="text-sm text-emerald-300 mt-3">
            Tudo conferido. Seu projeto está pronto para gerar os vídeos nas ferramentas externas.
          </p>
        )}
      </section>

      {/* Filtro por categoria */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Todos', ...CATEGORIES] as const).map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[42px] px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#232730] text-[#F4F4F6] border border-white/15'
                  : 'bg-[#131519] text-[#A8AEB8] border border-white/[0.06] hover:text-[#F4F4F6]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Lista de itens */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
        {visibleItems.length === 0 ? (
          <p className="p-6 text-sm text-[#A8AEB8] text-center">
            Nenhum item nesta categoria.
          </p>
        ) : (
          visibleItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3 px-4 py-3.5 sm:px-5 hover:bg-white/[0.02] transition-colors"
            >
              <button
                type="button"
                onClick={() => onToggleItem(item.id)}
                className="flex-1 min-w-0 flex items-center gap-3.5 text-left min-h-[44px] cursor-pointer"
                role="checkbox"
                aria-checked={item.checked}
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
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-[15px] leading-snug ${
                      item.checked ? 'text-[#9BA3B0] line-through' : 'text-[#F4F4F6]'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="block text-xs text-[#8D95A5] mt-0.5">{item.category}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => onRemoveItem(item.id)}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#8D95A5] hover:text-rose-300 hover:bg-rose-500/10 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label={`Remover item: ${item.label}`}
                title="Remover item"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </section>

      {/* Adicionar item personalizado */}
      <form
        onSubmit={handleAdd}
        className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <h2 className="text-base font-semibold text-[#F4F4F6]">Adicionar item ao checklist</h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Ex.: Conferir cor da xícara no plano 3"
            className="sm:col-span-6 min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as ContinuityItem['category'])}
            aria-label="Categoria do novo item"
            className="sm:col-span-3 min-h-[46px] px-3.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] focus:border-amber-500/70 focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!newLabel.trim()}
            className="sm:col-span-3 min-h-[46px] px-4 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </div>
      </form>
    </div>
  );
}
