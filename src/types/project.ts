export type AspectRatio = '9:16' | '16:9' | '1:1';

export type PromptLanguage = 'pt' | 'en';

export type QueueTool = 'Google Flow' | 'WanGP Colab' | 'Outra';

export type QueueStatus = 'pendente' | 'gerando' | 'pronto' | 'erro';

export type AppTab = 'fichas' | 'planos' | 'checklist' | 'fila' | 'exportar';

export interface CharacterSheet {
  name: string;
  appearanceAndOutfit: string;
  fixedTraits: string;
  voice: string;
  expressionNotes: string;
}

export interface ScenarioSheet {
  location: string;
  lighting: string;
  objects: string;
  palette: string;
  atmosphere: string;
}

export interface VideoShot {
  id: string;
  title: string;
  durationSec: number;
  action: string;
  camera: string;
  dialogueAudio: string;
  transition: string;
}

export interface ContinuityItem {
  id: string;
  label: string;
  category: 'Personagem' | 'Cenário' | 'Técnico' | 'Áudio';
  checked: boolean;
  isCustom?: boolean;
}

export interface QueueItem {
  id: string;
  shotId?: string;
  title: string;
  tool: QueueTool;
  credits: number;
  status: QueueStatus;
  notes: string;
  createdAt: string;
}

export interface VideoProject {
  projectTitle: string;
  visualStyle: string;
  aspectRatio: AspectRatio;
  promptLanguage: PromptLanguage;
  creditBalance: number;
  character: CharacterSheet;
  scenario: ScenarioSheet;
  shots: VideoShot[];
  checklist: ContinuityItem[];
  queue: QueueItem[];
  updatedAt: string;
}
