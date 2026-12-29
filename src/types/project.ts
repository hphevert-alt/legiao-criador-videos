export type AspectRatio = '9:16' | '16:9' | '1:1';

export type PromptLanguage = 'pt' | 'en';

export type QueueTool =
  | 'Google Flow'
  | 'WanGP no Google Colab'
  | 'Adobe Firefly'
  | 'LoreMotion'
  | 'WanGP Colab'
  | 'Outra';

export type QueueStatus =
  | 'pendente'
  | 'gerando'
  | 'aprovada'
  | 'baixada'
  | 'na montagem'
  | 'pronto'
  | 'erro';

export type AppTab = 'fichas' | 'planos' | 'checklist' | 'fila' | 'editor' | 'muse' | 'exportar';

export type SubtitlePosition = 'inferior' | 'centro';

export interface MuseCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface FlowDailyBudget {
  dailyLimit: number;
  usedToday: number;
  reserveForNext: number;
  lastResetDate: string;
}

export interface MuseState {
  flowDaily: FlowDailyBudget;
  autocheck: MuseCheckItem[];
}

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
  sceneNumber: number;
  durationSec: number;
  title: string;
  description: string;
  prompt: string;
  tool: QueueTool;
  credits: number;
  status: QueueStatus;
  notes: string;
  createdAt: string;
}

export interface GeneratorBalances {
  flow: number;
  firefly: number;
  colabHours: number;
}

export interface EditorClipMeta {
  id: string;
  name: string;
  durationSec: number;
  trimStart: number;
  trimEnd: number;
  sceneId?: string;
  sceneNumber?: number;
}

export interface EditorSceneRef {
  id: string;
  sceneNumber: number;
  title: string;
  durationSec: number;
  tool: string;
  status: string;
}

export interface EditorMetadata {
  clipsMeta: EditorClipMeta[];
  sceneRefs: EditorSceneRef[];
  includeCover1s: boolean;
  narrationVolume: number;
  narrationMuted: boolean;
  narrationName: string;
  narrationDuration: number;
  musicVolume: number;
  musicMuted: boolean;
  musicLoop: boolean;
  musicName: string;
  musicDuration: number;
  clipsAudioVolume: number;
  clipsAudioMuted: boolean;
  subtitlesText: string;
  subtitleFontSize: number;
  subtitleColor: string;
  subtitlePosition: SubtitlePosition;
  generatorBalances: GeneratorBalances;
  generatorsPanelOpen: boolean;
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
  editorMeta: EditorMetadata;
  muse: MuseState;
  updatedAt: string;
}
