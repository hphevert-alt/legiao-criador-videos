import { createDefaultProject } from '../data/defaultProject';
import { VideoProject } from '../types/project';

const STORAGE_KEY = 'legiao_criador_videos_v1';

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
      queue: Array.isArray(parsed.queue) ? parsed.queue : fallback.queue,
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
