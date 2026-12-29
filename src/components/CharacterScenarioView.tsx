import { Film, Palette, User } from 'lucide-react';
import { AspectRatio, CharacterSheet, PromptLanguage, ScenarioSheet, VideoProject } from '../types/project';
import { LightPreviewCanvas } from './LightPreviewCanvas';

interface CharacterScenarioViewProps {
  project: VideoProject;
  onUpdateProject: (patch: Partial<VideoProject>) => void;
  onUpdateCharacter: (patch: Partial<CharacterSheet>) => void;
  onUpdateScenario: (patch: Partial<ScenarioSheet>) => void;
  onGoToShots: () => void;
}

const inputClass =
  'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors';

const textareaClass =
  'w-full min-h-[88px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y';

const labelClass = 'block text-sm font-medium text-[#D8DCE3] mb-1.5';

const ASPECT_OPTIONS: { value: AspectRatio; label: string; hint: string }[] = [
  { value: '9:16', label: '9:16', hint: 'Vertical' },
  { value: '16:9', label: '16:9', hint: 'Horizontal' },
  { value: '1:1', label: '1:1', hint: 'Quadrado' },
];

const LANG_OPTIONS: { value: PromptLanguage; label: string }[] = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'Inglês (EN)' },
];

export function CharacterScenarioView({
  project,
  onUpdateProject,
  onUpdateCharacter,
  onUpdateScenario,
  onGoToShots,
}: CharacterScenarioViewProps) {
  return (
    <div className="space-y-6">
      {/* Cabeçalho da seção e resumo do projeto */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] text-balance">
            Fichas de continuidade
          </h1>
          <p className="text-sm sm:text-[15px] text-[#A8AEB8] mt-1 max-w-2xl leading-relaxed">
            Defina uma única vez o personagem e o cenário. Tudo entra automaticamente nos prompts de cada plano para manter rosto, roupa, luz e paleta iguais.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToShots}
          className="min-h-[48px] px-5 rounded-xl bg-amber-500 text-[#0B0C0E] hover:bg-amber-400 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
        >
          <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ir para planos ({project.shots.length})</span>
        </button>
      </div>

      {/* Dados gerais do projeto */}
      <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[#F4F4F6] mb-4">Configuração do vídeo</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
            <label htmlFor="project-title" className={labelClass}>
              Título do projeto
            </label>
            <input
              id="project-title"
              type="text"
              value={project.projectTitle}
              onChange={(e) => onUpdateProject({ projectTitle: e.target.value })}
              placeholder="Ex.: A Oficina na Chuva"
              className={inputClass}
            />
          </div>

          <div className="lg:col-span-4">
            <span className={labelClass}>Proporção da tela</span>
            <div className="grid grid-cols-3 gap-2">
              {ASPECT_OPTIONS.map((opt) => {
                const active = project.aspectRatio === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateProject({ aspectRatio: opt.value })}
                    className={`min-h-[46px] px-2 rounded-xl border text-center transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                        : 'bg-[#1A1D23] border-white/10 text-[#C7CCD6] hover:bg-[#232730]'
                    }`}
                  >
                    <span className="block text-sm font-mono tabular-nums leading-tight">{opt.label}</span>
                    <span className="block text-[11px] opacity-80 leading-tight">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3">
            <span className={labelClass}>Idioma dos prompts</span>
            <div className="grid grid-cols-2 gap-2">
              {LANG_OPTIONS.map((opt) => {
                const active = project.promptLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateProject({ promptLanguage: opt.value })}
                    className={`min-h-[46px] px-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                        : 'bg-[#1A1D23] border-white/10 text-[#C7CCD6] hover:bg-[#232730]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-12">
            <label htmlFor="visual-style" className={labelClass}>
              Estilo visual geral
            </label>
            <input
              id="visual-style"
              type="text"
              value={project.visualStyle}
              onChange={(e) => onUpdateProject({ visualStyle: e.target.value })}
              placeholder="Ex.: Cinema realista naturalista, textura 35mm, contraste suave"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Duas colunas balanceadas no desktop: Personagem e Cenário */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Ficha de Personagem */}
        <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.06]">
            <User className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#F4F4F6]">Ficha de personagem</h2>
          </div>

          <div>
            <label htmlFor="char-name" className={labelClass}>
              Nome
            </label>
            <input
              id="char-name"
              type="text"
              value={project.character.name}
              onChange={(e) => onUpdateCharacter({ name: e.target.value })}
              placeholder="Ex.: Helena Duarte"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="char-appearance" className={labelClass}>
              Aparência e roupa
            </label>
            <textarea
              id="char-appearance"
              value={project.character.appearanceAndOutfit}
              onChange={(e) => onUpdateCharacter({ appearanceAndOutfit: e.target.value })}
              placeholder="Idade, cabelo, pele, peças de roupa, cores e calçados..."
              className={textareaClass}
            />
          </div>

          <div>
            <label htmlFor="char-traits" className={labelClass}>
              Traços fixos (não mudar entre planos)
            </label>
            <textarea
              id="char-traits"
              value={project.character.fixedTraits}
              onChange={(e) => onUpdateCharacter({ fixedTraits: e.target.value })}
              placeholder="Óculos, cicatriz, tatuagem, brinco, relógio, postura..."
              className={textareaClass}
            />
          </div>

          <div>
            <label htmlFor="char-voice" className={labelClass}>
              Voz e jeito de falar
            </label>
            <textarea
              id="char-voice"
              value={project.character.voice}
              onChange={(e) => onUpdateCharacter({ voice: e.target.value })}
              placeholder="Timbre, ritmo, sotaque, emoção base..."
              className="w-full min-h-[72px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y"
            />
          </div>

          <div>
            <label htmlFor="char-expression" className={labelClass}>
              Notas de expressão e atuação
            </label>
            <input
              id="char-expression"
              type="text"
              value={project.character.expressionNotes}
              onChange={(e) => onUpdateCharacter({ expressionNotes: e.target.value })}
              placeholder="Ex.: Olhar sereno e focado, sorriso leve"
              className={inputClass}
            />
          </div>
        </section>

        {/* Ficha de Cenário */}
        <section className="bg-[#131519] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.06]">
            <Palette className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#F4F4F6]">Ficha de cenário</h2>
          </div>

          <div>
            <label htmlFor="scn-location" className={labelClass}>
              Local
            </label>
            <textarea
              id="scn-location"
              value={project.scenario.location}
              onChange={(e) => onUpdateScenario({ location: e.target.value })}
              placeholder="Tipo de ambiente, móveis, fundo, janelas e profundidade..."
              className={textareaClass}
            />
          </div>

          <div>
            <label htmlFor="scn-lighting" className={labelClass}>
              Iluminação
            </label>
            <textarea
              id="scn-lighting"
              value={project.scenario.lighting}
              onChange={(e) => onUpdateScenario({ lighting: e.target.value })}
              placeholder="Direção da luz principal, hora do dia, sombras, contraste quente/frio..."
              className={textareaClass}
            />
          </div>

          <div>
            <label htmlFor="scn-objects" className={labelClass}>
              Objetos de cena fixos
            </label>
            <textarea
              id="scn-objects"
              value={project.scenario.objects}
              onChange={(e) => onUpdateScenario({ objects: e.target.value })}
              placeholder="Itens importantes que devem continuar no mesmo lugar..."
              className="w-full min-h-[72px] px-3.5 py-2.5 rounded-xl bg-[#1A1D23] border border-white/10 text-[15px] leading-relaxed text-[#F4F4F6] placeholder:text-[#7C8492] focus:border-amber-500/70 focus:outline-none transition-colors resize-y"
            />
          </div>

          <div>
            <label htmlFor="scn-palette" className={labelClass}>
              Paleta de cores (aceita códigos #HEX)
            </label>
            <input
              id="scn-palette"
              type="text"
              value={project.scenario.palette}
              onChange={(e) => onUpdateScenario({ palette: e.target.value })}
              placeholder="Ex.: Âmbar #E5A14B, azul-noite #23384C, oliva #4E5D46"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="scn-atmosphere" className={labelClass}>
              Atmosfera e clima
            </label>
            <input
              id="scn-atmosphere"
              type="text"
              value={project.scenario.atmosphere}
              onChange={(e) => onUpdateScenario({ atmosphere: e.target.value })}
              placeholder="Ex.: Chuva fina no vidro, vapor da xícara, silêncio"
              className={inputClass}
            />
          </div>
        </section>
      </div>

      {/* Prévia leve de enquadramento + aviso de geração externa */}
      <LightPreviewCanvas
        aspectRatio={project.aspectRatio}
        paletteText={project.scenario.palette}
        lightingText={project.scenario.lighting}
        characterName={project.character.name}
        shot={project.shots[0]}
        shotIndex={0}
      />
    </div>
  );
}
