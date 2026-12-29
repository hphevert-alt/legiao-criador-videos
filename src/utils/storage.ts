import {
  createDefaultEditorMetadata,
  createDefaultMuseState,
  createDefaultProject,
} from '../data/defaultProject';
import {
  EditorMetadata,
  MuseState,
  QueueItem,
  QueueStatus,
  QueueTool,
  VideoProject,
} from '../types/project';

const STORAGE_KEY = 'legiao_criador_videos_v1';

function normalizeTool(value: unknown): QueueTool {
  if (value === 'Google Flow') return 'Google Flow';
  if (value === 'Adobe Firefly') return 'Adobe Firefly';
  if (value === 'LoreMotion') return 'LoreMotion';
  if (value === 'WanGP no Google Colab' || value === 'WanGP Colab') return 'WanGP no Google Colab';
  return 'Google Flow';
}

function normalizeStatus(value: unknown): QueueStatus {
  const allowed: QueueStatus[] = ['pendente', 'gerando', 'aprovada', 'baixada', 'na montagem'];
  if (typeof value === 'string' && allowed.includes(value as QueueStatus)) {
    return value as QueueStatus;
  }
  if (value === 'pronto') return 'aprovada';
  if (value === 'erro') return 'pendente';
  return 'pendente';
}

function normalizeQueue(rawQueue: unknown, fallback: QueueItem[]): QueueItem[] {
  if (!Array.isArray(rawQueue)) return fallback;
  return rawQueue.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      id: typeof obj.id === 'string' ? obj.id : `scene-${idx + 1}`,
      shotId: typeof obj.shotId === 'string' ? obj.shotId : undefined,
      sceneNumber:
        typeof obj.sceneNumber === 'number' && Number.isFinite(obj.sceneNumber)
          ? obj.sceneNumber
          : idx + 1,
      durationSec:
        typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec) && obj.durationSec > 0
          ? obj.durationSec
          : 7.5,
      title: typeof obj.title === 'string' ? obj.title : `Cena ${idx + 1}`,
      description: typeof obj.description === 'string' ? obj.description : '',
      prompt: typeof obj.prompt === 'string' ? obj.prompt : '',
      tool: normalizeTool(obj.tool),
      credits: typeof obj.credits === 'number' && Number.isFinite(obj.credits) ? Math.max(0, obj.credits) : 0,
      status: normalizeStatus(obj.status),
      notes: typeof obj.notes === 'string' ? obj.notes : '',
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    };
  });
}

function normalizeEditorMeta(raw: unknown): EditorMetadata {
  const base = createDefaultEditorMetadata();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<EditorMetadata>;
  return {
    clipsMeta: Array.isArray(obj.clipsMeta) ? obj.clipsMeta : [],
    sceneRefs: Array.isArray(obj.sceneRefs) ? obj.sceneRefs : [],
    includeCover1s: typeof obj.includeCover1s === 'boolean' ? obj.includeCover1s : base.includeCover1s,
    narrationVolume:
      typeof obj.narrationVolume === 'number' && Number.isFinite(obj.narrationVolume)
        ? Math.min(1, Math.max(0, obj.narrationVolume))
        : base.narrationVolume,
    narrationMuted: typeof obj.narrationMuted === 'boolean' ? obj.narrationMuted : base.narrationMuted,
    narrationName: typeof obj.narrationName === 'string' ? obj.narrationName : '',
    narrationDuration:
      typeof obj.narrationDuration === 'number' && Number.isFinite(obj.narrationDuration)
        ? obj.narrationDuration
        : 0,
    musicVolume:
      typeof obj.musicVolume === 'number' && Number.isFinite(obj.musicVolume)
        ? Math.min(1, Math.max(0, obj.musicVolume))
        : base.musicVolume,
    musicMuted: typeof obj.musicMuted === 'boolean' ? obj.musicMuted : base.musicMuted,
    musicLoop: typeof obj.musicLoop === 'boolean' ? obj.musicLoop : base.musicLoop,
    musicName: typeof obj.musicName === 'string' ? obj.musicName : '',
    musicDuration:
      typeof obj.musicDuration === 'number' && Number.isFinite(obj.musicDuration)
        ? obj.musicDuration
        : 0,
    clipsAudioVolume:
      typeof obj.clipsAudioVolume === 'number' && Number.isFinite(obj.clipsAudioVolume)
        ? Math.min(1, Math.max(0, obj.clipsAudioVolume))
        : base.clipsAudioVolume,
    clipsAudioMuted:
      typeof obj.clipsAudioMuted === 'boolean' ? obj.clipsAudioMuted : base.clipsAudioMuted,
    subtitlesText: typeof obj.subtitlesText === 'string' ? obj.subtitlesText : base.subtitlesText,
    subtitleFontSize:
      typeof obj.subtitleFontSize === 'number' && Number.isFinite(obj.subtitleFontSize)
        ? Math.min(72, Math.max(20, obj.subtitleFontSize))
        : base.subtitleFontSize,
    subtitleColor: typeof obj.subtitleColor === 'string' ? obj.subtitleColor : base.subtitleColor,
    subtitlePosition: obj.subtitlePosition === 'centro' ? 'centro' : 'inferior',
    generatorBalances: {
      flow:
        typeof obj.generatorBalances?.flow === 'number' && Number.isFinite(obj.generatorBalances.flow)
          ? Math.max(0, obj.generatorBalances.flow)
          : base.generatorBalances.flow,
      firefly:
        typeof obj.generatorBalances?.firefly === 'number' && Number.isFinite(obj.generatorBalances.firefly)
          ? Math.max(0, obj.generatorBalances.firefly)
          : base.generatorBalances.firefly,
      colabHours:
        typeof obj.generatorBalances?.colabHours === 'number' && Number.isFinite(obj.generatorBalances.colabHours)
          ? Math.max(0, obj.generatorBalances.colabHours)
          : base.generatorBalances.colabHours,
    },
    generatorsPanelOpen:
      typeof obj.generatorsPanelOpen === 'boolean' ? obj.generatorsPanelOpen : base.generatorsPanelOpen,
  };
}

function normalizeMuseState(raw: unknown): MuseState {
  const base = createDefaultMuseState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<MuseState>;
  const fd = obj.flowDaily;
  return {
    flowDaily: {
      dailyLimit:
        typeof fd?.dailyLimit === 'number' && Number.isFinite(fd.dailyLimit)
          ? Math.max(0, fd.dailyLimit)
          : base.flowDaily.dailyLimit,
      usedToday:
        typeof fd?.usedToday === 'number' && Number.isFinite(fd.usedToday)
          ? Math.max(0, fd.usedToday)
          : base.flowDaily.usedToday,
      reserveForNext:
        typeof fd?.reserveForNext === 'number' && Number.isFinite(fd.reserveForNext)
          ? Math.max(0, fd.reserveForNext)
          : base.flowDaily.reserveForNext,
      lastResetDate:
        typeof fd?.lastResetDate === 'string' && fd.lastResetDate.trim()
          ? fd.lastResetDate
          : base.flowDaily.lastResetDate,
    },
    autocheck: Array.isArray(obj.autocheck)
      ? obj.autocheck
          .filter((it) => it && typeof it === 'object' && typeof it.label === 'string')
          .map((it, idx) => ({
            id: typeof it.id === 'string' ? it.id : `muse-chk-${idx + 1}`,
            label: it.label,
            checked: Boolean(it.checked),
          }))
      : base.autocheck,
  };
}

export function loadProject(): VideoProject {
  if (typeof window === 'undefined') {
    return createDefaultProject();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProject();
    const parsed = JSON.parse(raw) as Partial<VideoProject>;
    const fallback = createDefaultProject();

    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }

    return {
      projectTitle: typeof parsed.projectTitle === 'string' ? parsed.projectTitle : fallback.projectTitle,
      visualStyle: typeof parsed.visualStyle === 'string' ? parsed.visualStyle : fallback.visualStyle,
      aspectRatio:
        parsed.aspectRatio === '9:16' || parsed.aspectRatio === '16:9' || parsed.aspectRatio === '1:1'
          ? parsed.aspectRatio
          : fallback.aspectRatio,
      promptLanguage: parsed.promptLanguage === 'en' ? 'en' : 'pt',
      creditBalance:
        typeof parsed.creditBalance === 'number' && Number.isFinite(parsed.creditBalance)
          ? parsed.creditBalance
          : fallback.creditBalance,
      character: {
        name: parsed.character?.name ?? fallback.character.name,
        appearanceAndOutfit: parsed.character?.appearanceAndOutfit ?? fallback.character.appearanceAndOutfit,
        fixedTraits: parsed.character?.fixedTraits ?? fallback.character.fixedTraits,
        voice: parsed.character?.voice ?? fallback.character.voice,
        expressionNotes: parsed.character?.expressionNotes ?? fallback.character.expressionNotes,
      },
      scenario: {
        location: parsed.scenario?.location ?? fallback.scenario.location,
        lighting: parsed.scenario?.lighting ?? fallback.scenario.lighting,
        objects: parsed.scenario?.objects ?? fallback.scenario.objects,
        palette: parsed.scenario?.palette ?? fallback.scenario.palette,
        atmosphere: parsed.scenario?.atmosphere ?? fallback.scenario.atmosphere,
      },
      shots: Array.isArray(parsed.shots) ? parsed.shots : fallback.shots,
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : fallback.checklist,
      queue: normalizeQueue(parsed.queue, fallback.queue),
      editorMeta: normalizeEditorMeta(parsed.editorMeta),
      muse: normalizeMuseState(parsed.muse),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createDefaultProject();
  }
}

export function saveProject(project: VideoProject): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const payload: VideoProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
