import { QueueItem, VideoProject } from '../types/project';

export const OFFICIAL_GENERATOR_URLS = {
  flow: 'https://flow.google.com/',
  firefly: 'https://firefly.adobe.com/',
  loreMotion: 'https://loremotion.com/generate',
  wangpRepo: 'https://github.com/deepbeepmeep/WanGP',
  colab: 'https://colab.research.google.com/',
  opusClip: 'https://www.opus.pro/pt-br',
} as const;

export interface ScenePromptBundle {
  flow: string;
  firefly: string;
  wangp: string;
  loremotion: string;
}

function clean(value: string | undefined, fallback: string): string {
  const trimmed = (value || '').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function inferLens(cameraAndAction: string): string {
  const text = cameraAndAction.toLowerCase();
  if (text.includes('close') || text.includes('detalhe') || text.includes('mão') || text.includes('macro')) {
    return '85mm (foco raso, detalhe nítido)';
  }
  if (text.includes('geral') || text.includes('vitrine') || text.includes('ambiente') || text.includes('amplo')) {
    return '24mm–35mm (plano aberto com profundidade)';
  }
  return '50mm (perspectiva natural cinematográfica)';
}

function getLinkedShot(project: VideoProject, scene: QueueItem) {
  if (scene.shotId) {
    const byId = project.shots.find((s) => s.id === scene.shotId);
    if (byId) return byId;
  }
  const byNumber = project.shots[(scene.sceneNumber || 1) - 1];
  return byNumber;
}

export function buildDetailedScenePrompts(
  project: VideoProject,
  scene: QueueItem,
  sceneIndex: number
): ScenePromptBundle {
  const linkedShot = getLinkedShot(project, scene);
  const previousScene = sceneIndex > 0 ? project.queue[sceneIndex - 1] : undefined;

  const sceneNum = scene.sceneNumber || sceneIndex + 1;
  const totalScenes = project.queue.length;
  const duration = Number(scene.durationSec) || 7.5;
  const format = project.aspectRatio || '9:16';

  const charName = clean(project.character.name, 'Personagem principal');
  const charLook = clean(project.character.appearanceAndOutfit, '[definir aparência e roupa na ficha]');
  const charTraits = clean(project.character.fixedTraits, '[definir traços fixos na ficha]');
  const charExpr = clean(project.character.expressionNotes, '');
  const charVoice = clean(project.character.voice, 'Voz natural em português brasileiro');

  const location = clean(project.scenario.location, '[definir local na ficha de cenário]');
  const lighting = clean(project.scenario.lighting, '[definir iluminação na ficha de cenário]');
  const objects = clean(project.scenario.objects, '[definir objetos fixos]');
  const palette = clean(project.scenario.palette, '[definir paleta de cores]');
  const atmosphere = clean(project.scenario.atmosphere, 'Ambiente natural contínuo');
  const style = clean(project.visualStyle, 'Cinema realista naturalista, textura 35mm, contraste suave');

  const action = clean(
    scene.description || linkedShot?.action || scene.prompt,
    `[descrever ação da cena ${sceneNum}]`
  );
  const camera = clean(
    linkedShot?.camera,
    sceneIndex % 2 === 0
      ? 'Plano médio estável com aproximação bem lenta (push-in sutil)'
      : 'Enquadramento próximo estável com movimento suave de câmera'
  );
  const lens = inferLens(`${camera} ${action} ${scene.title}`);
  const audio = clean(
    linkedShot?.dialogueAudio,
    `${atmosphere}. Perfil de voz caso haja fala: ${charVoice}`
  );
  const transition = clean(linkedShot?.transition, 'Corte suave respeitando movimento e luz');

  const continuity = previousScene
    ? `Continuidade com a Cena ${previousScene.sceneNumber || sceneIndex} ("${previousScene.title}"): manter exatamente o mesmo rosto, roupa, posição da luz, paleta, objetos e direção de olhar.`
    : `Cena de abertura: estabelecer claramente rosto, roupa, iluminação e objetos para manter consistência nas próximas cenas.`;

  const negative =
    'texto na tela, legendas embutidas, marca d\'água, logo, rosto deformado, troca de roupa, dedos extras, mãos distorcidas, tremulação forte, mudança brusca de iluminação, duplicação de personagem, baixa nitidez, corte seco indesejado';

  const headerBase = `Cena ${sceneNum}/${totalScenes} · ${scene.title || 'Sem título'} · ${duration}s · ${format}`;

  const flow = [
    `[Google Flow | ${headerBase}]`,
    `Estilo visual: ${style}.`,
    `Personagem (${charName}): ${charLook} Traços fixos: ${charTraits}${charExpr ? ` Expressão: ${charExpr}` : ''}`,
    `Cenário e objetos: ${location} Objetos fixos: ${objects} Paleta: ${palette}.`,
    `Iluminação e atmosfera: ${lighting} ${atmosphere}.`,
    `Ação (${duration}s): ${action}`,
    `Câmera e movimento: ${camera}.`,
    `Lente: ${lens}.`,
    `Áudio e ambiente: ${audio}.`,
    `Transição de saída: ${transition}.`,
    `Continuidade: ${continuity}`,
    `Prompt negativo: ${negative}.`,
  ].join('\n');

  const firefly = [
    `[Adobe Firefly Video | ${headerBase}]`,
    `Enquadramento: vertical ${format}, duração alvo ${duration}s, lente ${lens}.`,
    `Visual e estilo: ${style}. Paleta: ${palette}.`,
    `Sujeito fixo (${charName}): ${charLook} Traços fixos: ${charTraits}${charExpr ? ` Expressão: ${charExpr}` : ''}`,
    `Ambiente: ${location} Objetos: ${objects}.`,
    `Luz: ${lighting} Atmosfera: ${atmosphere}.`,
    `Ação principal: ${action}`,
    `Movimento de câmera: ${camera}.`,
    `Continuidade: ${continuity}`,
    `Áudio de referência (adicionar/ajustar na montagem se necessário): ${audio}.`,
    `Evitar (negativo): ${negative}.`,
  ].join('\n');

  const fps = 16;
  const alignedFrames = Math.max(81, Math.min(129, Math.round((Math.round(duration * fps) - 1) / 4) * 4 + 1));
  const res = format === '16:9' ? '832x480' : format === '1:1' ? '640x640' : '480x832';

  const wangp = [
    `[WanGP (Colab/PC) | ${headerBase}]`,
    `Sugestão leve: ${res} | ${alignedFrames} frames (~${Math.round(alignedFrames / fps)}s @ ${fps}fps) | Seed fixa p/ continuidade`,
    `Prompt:`,
    `${style}. Personagem consistente (${charName}): ${charLook} Traços fixos: ${charTraits}${charExpr ? ` Expressão: ${charExpr}` : ''}. Cenário: ${location} Objetos: ${objects}. Luz: ${lighting} Atmosfera: ${atmosphere}. Paleta: ${palette}. Ação (${duration}s): ${action}. Câmera: ${camera}. Lente: ${lens}. Continuidade: ${continuity}. Saída: ${transition}.`,
    ``,
    `Prompt negativo:`,
    negative,
    ``,
    `Áudio/ambiente (mixar na aba Editor / Montagem): ${audio}.`,
  ].join('\n');

  const adaptedTo5s = duration > 5;
  const hasDialogue = audio.length > 0 && !/sem fala|no dialogue/i.test(audio);
  const loremotion = [
    `[LoreMotion | Cena ${sceneNum}/${totalScenes} · ${scene.title || 'Sem título'} · 5s · 720p · 9:16 vertical · Sem marca d'água]`,
    adaptedTo5s
      ? `Adaptação de ritmo: cena original de ${duration}s condensada em 5s rápidos mantendo o gancho principal.`
      : `Ritmo: movimento rápido e detalhado do início ao fim (0–5s, nunca parado).`,
    `Estilo visual: ${style}. Paleta: ${palette}. Iluminação: ${lighting}. Atmosfera: ${atmosphere}.`,
    `Personagem (${charName}): ${charLook} Traços fixos: ${charTraits}${charExpr ? ` Expressão: ${charExpr}` : ''}.`,
    `Cenário e objetos: ${location} Objetos fixos: ${objects}.`,
    `Ação dinâmica em 5s: comece já em movimento — ${action}`,
    `Câmera e lente: ${camera}. Lente ${lens}. Vertical 9:16, sem cortes bruscos.`,
    `Áudio e fala: sons ambientes realistas (${atmosphere}).${hasDialogue ? ` Personagem fala na cena (${charVoice}): ${audio}.` : ''}`,
    `Continuidade: ${continuity}`,
    `QC de física e realismo: mãos e dedos anatômicos, rosto fiel e sem deformar, objetos com peso e contato corretos.`,
    `Proibido: sem texto, sem legenda, sem logo, sem marca d'água, sem quadro parado. Negativo: ${negative}.`,
  ].join('\n');

  return { flow, firefly, wangp, loremotion };
}

export function buildAllScenesPackage(project: VideoProject): string {
  const header = [
    `PACOTE DE PROMPTS — ${project.projectTitle || 'Legião Criador de Vídeos'}`,
    `Para uso com o coordenador Muse / Claude · Formato ${project.aspectRatio} · Total: ${project.queue.length} cenas`,
    `Observação: gerar os clipes fora (Flow / Firefly / LoreMotion / WanGP), baixar e importar direto na aba Editor / Montagem.`,
    ``,
    `FICHA RESUMIDA`,
    `- Personagem: ${clean(project.character.name, '—')} | ${clean(project.character.appearanceAndOutfit, '—')}`,
    `- Traços fixos: ${clean(project.character.fixedTraits, '—')}`,
    `- Voz: ${clean(project.character.voice, '—')}`,
    `- Cenário: ${clean(project.scenario.location, '—')}`,
    `- Iluminação: ${clean(project.scenario.lighting, '—')}`,
    `- Paleta: ${clean(project.scenario.palette, '—')}`,
  ];

  const body = project.queue.map((scene, idx) => {
    const bundle = buildDetailedScenePrompts(project, scene, idx);
    return [
      `\n========================================`,
      `CENA ${scene.sceneNumber || idx + 1} (${scene.durationSec}s) — ${scene.title}`,
      `Gerador: ${scene.tool} | Status: ${scene.status} | Custo estimado: ${scene.tool === 'LoreMotion' ? '0 (grátis)' : scene.credits}`,
      `========================================`,
      `\n--- VERSÃO GOOGLE FLOW ---\n${bundle.flow}`,
      `\n--- VERSÃO ADOBE FIREFLY ---\n${bundle.firefly}`,
      `\n--- VERSÃO WanGP (COLAB/PC) ---\n${bundle.wangp}`,
      `\n--- VERSÃO LOREMOTION (5s · 9:16 · 720p grátis) ---\n${bundle.loremotion}`,
    ].join('\n');
  });

  return [...header, ...body].join('\n');
}
