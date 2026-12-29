import { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Film, ListChecks, Scissors, ShieldCheck, UserSquare2 } from 'lucide-react';
import {
  AppTab,
  CharacterSheet,
  ContinuityItem,
  EditorMetadata,
  MuseState,
  PromptLanguage,
  QueueItem,
  ScenarioSheet,
  VideoProject,
  VideoShot,
} from './types/project';
import {
  createDefaultMinuteQueue,
  createDefaultProject,
  createEmptyProject,
  createId,
} from './data/defaultProject';
import { loadProject, saveProject } from './utils/storage';
import { buildFlowPrompt } from './utils/promptGenerator';
import { CharacterScenarioView } from './components/CharacterScenarioView';
import { ShotsView } from './components/ShotsView';
import { ChecklistView } from './components/ChecklistView';
import { QueueView } from './components/QueueView';
import { EditorView, LoadedAudio, LoadedClip } from './components/EditorView';
import { ExportView } from './components/ExportView';
import { CoordenadorMuseView } from './components/CoordenadorMuseView';

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'fichas', label: 'Fichas' },
  { id: 'planos', label: 'Planos' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'fila', label: 'Fila 1 min' },
  { id: 'editor', label: 'Editor / Montagem' },
  { id: 'muse', label: 'Coordenador Muse' },
];

const MOBILE_TABS: { id: AppTab; label: string; Icon: typeof UserSquare2 }[] = [
  { id: 'fichas', label: 'Fichas', Icon: UserSquare2 },
  { id: 'planos', label: 'Planos', Icon: Film },
  { id: 'checklist', label: 'Checklist', Icon: CheckSquare },
  { id: 'fila', label: 'Fila 1m', Icon: ListChecks },
  { id: 'editor', label: 'Editor', Icon: Scissors },
  { id: 'muse', label: 'Coordenador Muse', Icon: ShieldCheck },
];

export default function App() {
  const [project, setProject] = useState<VideoProject>(() => loadProject());
  const [activeTab, setActiveTab] = useState<AppTab>('fichas');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Estado em memória dos arquivos importados no Editor (mantido ao trocar de aba)
  const [clips, setClips] = useState<LoadedClip[]>([]);
  const [narration, setNarration] = useState<LoadedAudio | null>(null);
  const [music, setMusic] = useState<LoadedAudio | null>(null);

  const showToast = useCallback((message: string) => {
    setFeedbackMessage(message);
    window.setTimeout(() => {
      setFeedbackMessage((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  // Salva automaticamente em localStorage sempre que o projeto mudar
  useEffect(() => {
    saveProject(project);
  }, [project]);

  const navigate = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateProject = (patch: Partial<VideoProject>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  };

  const updateCharacter = (patch: Partial<CharacterSheet>) => {
    setProject((prev) => ({
      ...prev,
      character: { ...prev.character, ...patch },
    }));
  };

  const updateScenario = (patch: Partial<ScenarioSheet>) => {
    setProject((prev) => ({
      ...prev,
      scenario: { ...prev.scenario, ...patch },
    }));
  };

  const updateEditorMeta = useCallback((patch: Partial<EditorMetadata>) => {
    setProject((prev) => ({
      ...prev,
      editorMeta: { ...prev.editorMeta, ...patch },
    }));
  }, []);

  const addShot = () => {
    setProject((prev) => {
      const nextNum = prev.shots.length + 1;
      const newShot: VideoShot = {
        id: createId('shot'),
        title: `Plano ${nextNum}`,
        durationSec: 6,
        action: '',
        camera: '',
        dialogueAudio: '',
        transition: '',
      };
      return { ...prev, shots: [...prev.shots, newShot] };
    });
    showToast('Novo plano adicionado.');
  };

  const updateShot = (id: string, patch: Partial<VideoShot>) => {
    setProject((prev) => ({
      ...prev,
      shots: prev.shots.map((shot) => (shot.id === id ? { ...shot, ...patch } : shot)),
    }));
  };

  const duplicateShot = (id: string) => {
    setProject((prev) => {
      const idx = prev.shots.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const source = prev.shots[idx];
      const copy: VideoShot = {
        ...source,
        id: createId('shot'),
        title: `${source.title || `Plano ${idx + 1}`} (cópia)`,
      };
      const next = [...prev.shots];
      next.splice(idx + 1, 0, copy);
      return { ...prev, shots: next };
    });
    showToast('Plano duplicado.');
  };

  const removeShot = (id: string) => {
    setProject((prev) => ({
      ...prev,
      shots: prev.shots.filter((s) => s.id !== id),
    }));
    showToast('Plano removido.');
  };

  const moveShot = (id: string, direction: 'up' | 'down') => {
    setProject((prev) => {
      const idx = prev.shots.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.shots.length) return prev;
      const next = [...prev.shots];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, shots: next };
    });
  };

  const sendShotToQueue = (shot: VideoShot, index: number) => {
    setProject((prev) => {
      const nextNum = prev.queue.length + 1;
      const newTask: QueueItem = {
        id: createId('task'),
        shotId: shot.id,
        sceneNumber: nextNum,
        durationSec: shot.durationSec || 6,
        title: shot.title || `Plano ${index + 1}`,
        description: shot.action || '',
        prompt: buildFlowPrompt(prev, shot, index, prev.promptLanguage),
        tool: 'Google Flow',
        credits: 15,
        status: 'pendente',
        notes: shot.camera ? `Câmera: ${shot.camera.slice(0, 90)}` : '',
        createdAt: new Date().toISOString(),
      };
      return { ...prev, queue: [...prev.queue, newTask] };
    });
    showToast(`Plano ${index + 1} enviado para a Fila 1 min.`);
  };

  const toggleChecklistItem = (id: string) => {
    setProject((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const addChecklistItem = (label: string, category: ContinuityItem['category']) => {
    setProject((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        { id: createId('chk'), label, category, checked: false, isCustom: true },
      ],
    }));
  };

  const removeChecklistItem = (id: string) => {
    setProject((prev) => ({
      ...prev,
      checklist: prev.checklist.filter((item) => item.id !== id),
    }));
  };

  const resetChecks = () => {
    setProject((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) => ({ ...item, checked: false })),
    }));
  };

  const checkAll = () => {
    setProject((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) => ({ ...item, checked: true })),
    }));
  };

  const addQueueTask = (task: Omit<QueueItem, 'id' | 'createdAt'>) => {
    const created: QueueItem = {
      ...task,
      id: createId('scene'),
      createdAt: new Date().toISOString(),
    };
    setProject((prev) => ({ ...prev, queue: [...prev.queue, created] }));
    showToast('Cena adicionada à fila.');
  };

  const updateQueueTask = (id: string, patch: Partial<QueueItem>) => {
    setProject((prev) => ({
      ...prev,
      queue: prev.queue.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const removeQueueTask = (id: string) => {
    setProject((prev) => ({
      ...prev,
      queue: prev.queue
        .filter((item) => item.id !== id)
        .map((item, idx) => ({ ...item, sceneNumber: idx + 1 })),
    }));
  };

  const handleGenerateMinuteQueue = () => {
    setProject((prev) => ({
      ...prev,
      queue: createDefaultMinuteQueue(
        prev.character.name || 'Personagem Principal',
        prev.scenario.location
          ? `${prev.scenario.location.slice(0, 90)}`
          : 'cenário definido nas fichas'
      ),
    }));
    showToast('8 cenas (60s) geradas na fila.');
  };

  const handleSendApprovedToEditor = (scenes: QueueItem[]) => {
    if (scenes.length === 0) {
      showToast('Marque ao menos uma cena como Aprovada ou Baixada.');
      return;
    }
    const refs = scenes.map((s, idx) => ({
      id: s.id,
      sceneNumber: s.sceneNumber || idx + 1,
      title: s.title,
      durationSec: s.durationSec,
      tool: s.tool,
      status: s.status,
    }));
    setProject((prev) => ({
      ...prev,
      editorMeta: {
        ...prev.editorMeta,
        sceneRefs: refs,
      },
      queue: prev.queue.map((q) =>
        scenes.some((s) => s.id === q.id) ? { ...q, status: 'na montagem' } : q
      ),
    }));
    navigate('editor');
    showToast('Cenas enviadas! Importe os arquivos baixados na ordem exibida.');
  };

  const handleRestoreExample = () => {
    setProject(createDefaultProject());
    showToast('Exemplo restaurado.');
  };

  const handleClearProject = () => {
    setProject(createEmptyProject());
    showToast('Projeto limpo.');
  };

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F4F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zonas em linha única */}
      <header className="sticky top-0 z-30 h-[52px] md:h-[60px] bg-[#0B0C0E]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8">
          {/* Zona 1: Wordmark */}
          <button
            type="button"
            onClick={() => navigate('fichas')}
            className="font-display text-[17px] md:text-lg font-bold text-[#F4F4F6] whitespace-nowrap shrink-0 truncate max-w-[230px] sm:max-w-none cursor-pointer"
          >
            Legião Criador de Vídeos
          </button>

          {/* Zona 2: Links de navegação (desktop) */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-6" aria-label="Navegação principal">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                    active
                      ? 'text-[#F4F4F6] border-amber-500'
                      : 'text-[#A8AEB8] border-transparent hover:text-[#F4F4F6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 ação primária */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate('exportar')}
              className={`min-h-[38px] md:min-h-[40px] px-4 rounded-xl text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'exportar'
                  ? 'bg-amber-400 text-[#0B0C0E]'
                  : 'bg-amber-500 text-[#0B0C0E] hover:bg-amber-400'
              }`}
            >
              Exportar
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-6 pb-24 md:pb-12">
        {activeTab === 'fichas' && (
          <CharacterScenarioView
            project={project}
            onUpdateProject={updateProject}
            onUpdateCharacter={updateCharacter}
            onUpdateScenario={updateScenario}
            onGoToShots={() => navigate('planos')}
          />
        )}

        {activeTab === 'planos' && (
          <ShotsView
            project={project}
            onAddShot={addShot}
            onUpdateShot={updateShot}
            onDuplicateShot={duplicateShot}
            onRemoveShot={removeShot}
            onMoveShot={moveShot}
            onChangePromptLanguage={(promptLanguage: PromptLanguage) =>
              updateProject({ promptLanguage })
            }
            onSendShotToQueue={sendShotToQueue}
          />
        )}

        {activeTab === 'checklist' && (
          <ChecklistView
            items={project.checklist}
            onToggleItem={toggleChecklistItem}
            onAddItem={addChecklistItem}
            onRemoveItem={removeChecklistItem}
            onResetChecks={resetChecks}
            onCheckAll={checkAll}
          />
        )}

        {activeTab === 'fila' && (
          <QueueView
            creditBalance={project.creditBalance}
            queue={project.queue}
            shots={project.shots}
            characterName={project.character.name}
            scenarioHint={project.scenario.location}
            onUpdateBalance={(creditBalance) => updateProject({ creditBalance })}
            onAddTask={addQueueTask}
            onUpdateTask={updateQueueTask}
            onRemoveTask={removeQueueTask}
            onGenerateMinuteQueue={handleGenerateMinuteQueue}
            onSendApprovedToEditor={handleSendApprovedToEditor}
          />
        )}

        {activeTab === 'editor' && (
          <EditorView
            project={project}
            editorMeta={project.editorMeta}
            clips={clips}
            narration={narration}
            music={music}
            onUpdateMeta={updateEditorMeta}
            onUpdateQueueScene={updateQueueTask}
            onSetClips={setClips}
            onSetNarration={setNarration}
            onSetMusic={setMusic}
            onNotify={showToast}
          />
        )}

        {activeTab === 'muse' && (
          <CoordenadorMuseView
            muse={project.muse}
            queue={project.queue}
            onUpdateMuse={(muse: MuseState) => updateProject({ muse })}
            onNotify={showToast}
          />
        )}

        {activeTab === 'exportar' && (
          <ExportView
            project={project}
            onRestoreExample={handleRestoreExample}
            onClearProject={handleClearProject}
          />
        )}
      </main>

      {/* Rodapé discreto */}
      <footer className="hidden md:block border-t border-white/[0.06] py-6">
        <div className="max-w-6xl mx-auto px-8 flex items-center justify-between gap-4 text-xs text-[#8D95A5]">
          <p>Legião Criador de Vídeos · Dados salvos localmente neste navegador</p>
          <p>Geração externa (Flow / LoreMotion / Firefly / WanGP Colab) · Montagem local gratuita e sem API key</p>
        </div>
      </footer>

      {/* Toast discreto de confirmação */}
      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[76px] md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1E222A] border border-white/15 text-sm font-medium text-[#F4F4F6] shadow-lg max-w-[92vw] text-center"
        >
          {feedbackMessage}
        </div>
      )}

      {/* Barra inferior mobile (60px, respeita limite de 15% com topo de 52px) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0C0E]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="flex items-center justify-start sm:justify-around overflow-x-auto h-[60px] px-1">
          {MOBILE_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-[60px] px-2.5 shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-amber-400' : 'text-[#8D95A5] active:text-[#F4F4F6]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[10.5px] font-medium leading-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
