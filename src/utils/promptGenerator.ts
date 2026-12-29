import { AspectRatio, PromptLanguage, VideoProject, VideoShot } from '../types/project';

export interface ResolutionPreset {
  label: string;
  width: number;
  height: number;
}

export function getWanGPResolution(ratio: AspectRatio): ResolutionPreset {
  switch (ratio) {
    case '9:16':
      return { label: '480x832 (vertical leve para Colab)', width: 480, height: 832 };
    case '16:9':
      return { label: '832x480 (horizontal leve para Colab)', width: 832, height: 480 };
    case '1:1':
      return { label: '640x640 (quadrado leve para Colab)', width: 640, height: 640 };
  }
}

export function clampShotDuration(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.min(8, Math.max(5, Math.round(value)));
}

export function isValidDuration(value: number): boolean {
  return Number.isFinite(value) && value >= 5 && value <= 8;
}

export function extractHexColors(paletteText: string): string[] {
  const matches = paletteText.match(/#[0-9a-fA-F]{6}\b/g);
  if (matches && matches.length > 0) {
    return Array.from(new Set(matches)).slice(0, 5);
  }
  return ['#E5A14B', '#23384C', '#4E5D46', '#2B1F19'];
}

function clean(value: string, fallback: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function buildFlowPrompt(
  project: VideoProject,
  shot: VideoShot,
  index: number,
  lang: PromptLanguage = project.promptLanguage
): string {
  const duration = clampShotDuration(shot.durationSec);
  const { character, scenario } = project;
  const charName = clean(character.name, lang === 'pt' ? 'Personagem principal' : 'Main character');
  const charLook = clean(character.appearanceAndOutfit, lang === 'pt' ? '[definir aparência e roupa]' : '[define appearance and outfit]');
  const charTraits = clean(character.fixedTraits, lang === 'pt' ? '[definir traços fixos]' : '[define fixed traits]');
  const charVoice = clean(character.voice, lang === 'pt' ? '[definir voz]' : '[define voice]');
  const location = clean(scenario.location, lang === 'pt' ? '[definir local]' : '[define location]');
  const lighting = clean(scenario.lighting, lang === 'pt' ? '[definir luz]' : '[define lighting]');
  const objects = clean(scenario.objects, lang === 'pt' ? '[definir objetos]' : '[define props]');
  const palette = clean(scenario.palette, lang === 'pt' ? '[definir paleta]' : '[define palette]');
  const atmosphere = clean(scenario.atmosphere, '');
  const style = clean(project.visualStyle, lang === 'pt' ? 'Cinema realista naturalista' : 'Naturalistic cinematic realism');
  const action = clean(shot.action, lang === 'pt' ? '[descrever ação do plano]' : '[describe shot action]');
  const camera = clean(shot.camera, lang === 'pt' ? 'Plano médio, câmera estável' : 'Medium shot, steady camera');
  const dialogue = clean(shot.dialogueAudio, lang === 'pt' ? 'Sem fala; som ambiente sutil' : 'No dialogue; subtle ambient sound');
  const transition = clean(shot.transition, lang === 'pt' ? 'Corte suave' : 'Smooth cut');

  if (lang === 'en') {
    const lines = [
      `[Google Flow | Shot ${index + 1} · ${shot.title || 'Untitled'} · ${duration}s · ${project.aspectRatio}]`,
      `Style: ${style}.`,
      `Character continuity (${charName}): ${charLook} Fixed traits: ${charTraits}${character.expressionNotes.trim() ? ` Expression: ${character.expressionNotes.trim()}` : ''}`,
      `Environment & continuity: ${location} Lighting: ${lighting} Key props in fixed positions: ${objects} Color palette: ${palette}.${atmosphere ? ` Atmosphere: ${atmosphere}` : ''}`,
      `Action (${duration}s continuous beat): ${action}`,
      `Camera movement & framing: ${camera}`,
      `Audio & dialogue (keep original Brazilian Portuguese voice): ${dialogue} Voice profile: ${charVoice}`,
      `Ending & transition: ${transition}`,
      `Continuity lock: exact same face, outfit, lighting direction, prop placement, and ${project.aspectRatio} aspect ratio as previous shots. No text overlays, no watermarks, no abrupt costume changes.`,
    ];
    return lines.join('\n');
  }

  const lines = [
    `[Google Flow | Plano ${index + 1} · ${shot.title || 'Sem título'} · ${duration}s · ${project.aspectRatio}]`,
    `Estilo visual: ${style}.`,
    `Personagem (manter continuidade de ${charName}): ${charLook} Traços fixos: ${charTraits}${character.expressionNotes.trim() ? ` Expressão: ${character.expressionNotes.trim()}` : ''}`,
    `Cenário fixo: ${location} Iluminação: ${lighting} Objetos de cena: ${objects} Paleta de cores: ${palette}.${atmosphere ? ` Atmosfera: ${atmosphere}` : ''}`,
    `Ação (${duration}s contínuos): ${action}`,
    `Câmera e enquadramento: ${camera}`,
    `Áudio e diálogo: ${dialogue} Perfil de voz: ${charVoice}`,
    `Transição de saída: ${transition}`,
    `Trava de continuidade: manter exatamente o mesmo rosto, roupa, acessórios, direção de luz, posição dos objetos e proporção ${project.aspectRatio} dos demais planos. Sem texto na tela, sem marca d'água e sem cortes bruscos.`,
  ];
  return lines.join('\n');
}

export function buildWanGPPrompt(
  project: VideoProject,
  shot: VideoShot,
  index: number,
  lang: PromptLanguage = project.promptLanguage
): string {
  const duration = clampShotDuration(shot.durationSec);
  const fps = 16;
  // Wan 2.1 / WanGP generally aligns frame counts to 4n + 1
  const rawFrames = duration * fps;
  const alignedFrames = Math.max(81, Math.min(129, Math.round((rawFrames - 1) / 4) * 4 + 1));
  const res = getWanGPResolution(project.aspectRatio);
  const { character, scenario } = project;

  const charName = clean(character.name, lang === 'pt' ? 'Personagem' : 'Character');
  const charLook = clean(character.appearanceAndOutfit, '');
  const charTraits = clean(character.fixedTraits, '');
  const location = clean(scenario.location, '');
  const lighting = clean(scenario.lighting, '');
  const objects = clean(scenario.objects, '');
  const palette = clean(scenario.palette, '');
  const style = clean(project.visualStyle, lang === 'pt' ? 'cinematic realistic film look' : 'cinematic realistic film look');
  const action = clean(shot.action, lang === 'pt' ? '[ação]' : '[action]');
  const camera = clean(shot.camera, lang === 'pt' ? 'steady medium shot' : 'steady medium shot');
  const dialogue = clean(shot.dialogueAudio, '');
  const transition = clean(shot.transition, '');

  const positivePrompt =
    lang === 'en'
      ? [
          `${style}, consistent subject (${charName}): ${charLook} ${charTraits}`.trim(),
          `Setting: ${location} Lighting: ${lighting} Props: ${objects} Palette: ${palette}.`.trim(),
          `Action: ${action}`,
          `Camera: ${camera}. Smooth temporal consistency over ${duration} seconds.`,
          transition ? `Ending beat: ${transition}` : '',
        ]
          .filter(Boolean)
          .join(' ')
      : [
          `${style}. Personagem consistente (${charName}): ${charLook} ${charTraits}`.trim(),
          `Cenário: ${location} Luz: ${lighting} Objetos: ${objects} Paleta: ${palette}.`.trim(),
          `Ação: ${action}`,
          `Câmera: ${camera}. Movimento natural e coerência visual durante ${duration} segundos.`,
          transition ? `Saída: ${transition}` : '',
        ]
          .filter(Boolean)
          .join(' ');

  const negativePrompt =
    lang === 'en'
      ? 'flickering, morphing face, changing clothes, extra fingers, deformed hands, blurry low-res, duplicate character, sudden lighting shift, subtitles, text, watermark, logo, jump cut'
      : 'tremulação, rosto deformado, troca de roupa, dedos extras, mãos distorcidas, baixa nitidez, personagem duplicado, mudança brusca de luz, legendas, texto na tela, marca d\'água, logo, corte seco indesejado';

  const audioNote =
    lang === 'en'
      ? `Audio/Dialogue (add in post or lipsync pass): ${dialogue || 'ambient sound only'}`
      : `Áudio/Diálogo (aplicar na edição/pós ou etapa de áudio): ${dialogue || 'som ambiente apenas'}`;

  return [
    `[WanGP Colab | ${lang === 'en' ? 'Shot' : 'Plano'} ${index + 1} · ${duration}s · ${project.aspectRatio}]`,
    `Parâmetros sugeridos: ${res.width}x${res.height} | ${alignedFrames} frames (~${Math.round(alignedFrames / fps)}s @ ${fps}fps) | Seed fixa p/ continuidade`,
    `Prompt:`,
    positivePrompt,
    ``,
    `Negative prompt:`,
    negativePrompt,
    ``,
    audioNote,
  ].join('\n');
}

export function buildLoreMotionPrompt(
  project: VideoProject,
  shot: VideoShot,
  index: number,
  lang: PromptLanguage = project.promptLanguage
): string {
  const originalDuration = clampShotDuration(shot.durationSec);
  const adapted = originalDuration > 5;
  const previousShot = index > 0 ? project.shots[index - 1] : undefined;
  const { character, scenario } = project;
  const charName = clean(character.name, lang === 'pt' ? 'Personagem principal' : 'Main character');
  const charLook = clean(character.appearanceAndOutfit, lang === 'pt' ? '[definir aparência e roupa]' : '[define appearance and outfit]');
  const charTraits = clean(character.fixedTraits, lang === 'pt' ? '[definir traços fixos]' : '[define fixed traits]');
  const charVoice = clean(character.voice, lang === 'pt' ? 'voz natural em português brasileiro' : 'natural Brazilian Portuguese voice');
  const location = clean(scenario.location, lang === 'pt' ? '[definir local]' : '[define location]');
  const lighting = clean(scenario.lighting, lang === 'pt' ? '[definir luz]' : '[define lighting]');
  const objects = clean(scenario.objects, lang === 'pt' ? '[definir objetos]' : '[define props]');
  const palette = clean(scenario.palette, lang === 'pt' ? '[definir paleta]' : '[define palette]');
  const atmosphere = clean(scenario.atmosphere, '');
  const style = clean(project.visualStyle, lang === 'pt' ? 'Cinema realista 35mm' : 'Realistic 35mm cinema');
  const action = clean(shot.action, lang === 'pt' ? '[ação principal]' : '[main action]');
  const camera = clean(shot.camera, lang === 'pt' ? 'plano médio dinâmico com movimento contínuo' : 'dynamic medium shot with continuous motion');
  const dialogue = clean(shot.dialogueAudio, '');
  const hasDialogue = dialogue.length > 0 && !/sem fala|no dialogue/i.test(dialogue);

  const lensText = /close|detalhe|mão|macro/i.test(`${camera} ${action}`)
    ? '85mm'
    : /geral|amplo|vitrine/i.test(`${camera} ${action}`)
    ? '28mm'
    : '50mm';

  if (lang === 'en') {
    return [
      `[LoreMotion | Shot ${index + 1} · ${shot.title || 'Untitled'} · 5s (720p) · 9:16 vertical · No watermark]`,
      adapted
        ? `Pacing note: condensed from ${originalDuration}s into 5 punchy seconds without losing the opening hook.`
        : `Pacing note: full 5s continuous dynamic action from frame 1 to the end (never static).`,
      `Style & look: ${style}. Palette: ${palette}. Lighting: ${lighting}.${atmosphere ? ` Atmosphere: ${atmosphere}` : ''}`,
      `Character (${charName}): ${charLook} Fixed traits: ${charTraits}.`,
      `Setting & props: ${location} Key props: ${objects}.`,
      `Fast continuous action (0–5s): Start immediately in motion — ${action}`,
      `Camera & lens: ${camera}. Lens ${lensText}, steady dynamic framing in vertical 9:16.`,
      `Audio: Natural ambient sound${atmosphere ? ` (${atmosphere})` : ''}.${hasDialogue ? ` Character speaks directly on beat with matching lip sync (${charVoice}): ${dialogue}` : dialogue ? ` Sound cue: ${dialogue}` : ''}`,
      previousShot
        ? `Continuity with Shot ${index} ("${previousShot.title || 'Previous'}"): exact same face, outfit, lighting direction, props and palette.`
        : `Opening shot: establish face, outfit, lighting and key props clearly for continuity.`,
      `Realism & physics QC: natural hand/finger anatomy, consistent face, accurate object contact and weight, smooth fluid motion throughout all 5 seconds.`,
      `Strictly avoid: any text, captions, subtitles, logos, watermarks, static freeze frames, distorted hands or face morphing.`,
    ].join('\n');
  }

  return [
    `[LoreMotion | Plano ${index + 1} · ${shot.title || 'Sem título'} · 5s (720p) · 9:16 vertical · Sem marca d'água]`,
    adapted
      ? `Ritmo: cena original de ${originalDuration}s condensada em 5s ágeis, preservando o gancho inicial e o ápice da ação.`
      : `Ritmo: ação contínua e rápida do primeiro ao último segundo (0–5s, nunca parado).`,
    `Estilo visual: ${style}. Paleta: ${palette}. Iluminação: ${lighting}.${atmosphere ? ` Atmosfera: ${atmosphere}` : ''}`,
    `Personagem (${charName}): ${charLook} Traços fixos: ${charTraits}.`,
    `Cenário e objetos: ${location} Objetos fixos: ${objects}.`,
    `Ação dinâmica em 5s: comece já em movimento — ${action}`,
    `Câmera e lente: ${camera}. Lente ${lensText}, enquadramento vertical 9:16 com movimento fluido.`,
    `Áudio e som ambiente: sons ambientes realistas${atmosphere ? ` (${atmosphere})` : ''}.${hasDialogue ? ` O personagem fala na cena com sincronia labial (${charVoice}): ${dialogue}` : dialogue ? ` Áudio de referência: ${dialogue}` : ''}`,
    previousShot
      ? `Continuidade com o Plano ${index} ("${previousShot.title || 'Anterior'}"): manter exatamente o mesmo rosto, roupa, luz, objetos e paleta.`
      : `Plano de abertura: estabelecer rosto, roupa, iluminação e objetos para continuidade.`,
    `QC de física e realismo: mãos e dedos anatômicos, rosto estável sem deformar, objetos com peso e contato realistas, movimento natural nos 5s inteiros.`,
    `Proibido na imagem: sem texto, sem legendas, sem logo, sem marca d'água, sem quadro parado, sem dedos extras ou troca de roupa.`,
  ].join('\n');
}

export function formatFullExport(project: VideoProject, format: 'txt' | 'md'): string {
  const isMd = format === 'md';
  const totalSeconds = project.shots.reduce((sum, s) => sum + clampShotDuration(s.durationSec), 0);
  const completedChecks = project.checklist.filter((c) => c.checked).length;
  const totalCredits = project.queue.reduce((sum, q) => sum + Math.max(0, Number(q.credits) || 0), 0);

  const h1 = (t: string) => (isMd ? `# ${t}` : t.toUpperCase());
  const h2 = (t: string) => (isMd ? `\n## ${t}` : `\n=== ${t.toUpperCase()} ===`);
  const h3 = (t: string) => (isMd ? `\n### ${t}` : `\n--- ${t} ---`);
  const bullet = (label: string, val: string) =>
    isMd ? `- **${label}:** ${val || '—'}` : `- ${label}: ${val || '—'}`;

  const lines: string[] = [
    h1(`Legião Criador de Vídeos — ${project.projectTitle || 'Sem título'}`),
    bullet('Proporção', project.aspectRatio),
    bullet('Estilo visual', project.visualStyle),
    bullet('Idioma dos prompts', project.promptLanguage === 'pt' ? 'Português (BR)' : 'Inglês (EN)'),
    bullet('Total de planos', `${project.shots.length} (${totalSeconds}s no total)`),
    bullet('Aviso', 'Geração pesada feita em ferramentas externas (Google Flow / Adobe Firefly / LoreMotion / WanGP no Google Colab). Este arquivo é um plano de produção.'),
    h2('Ficha de Personagem'),
    bullet('Nome', project.character.name),
    bullet('Aparência e roupa', project.character.appearanceAndOutfit),
    bullet('Traços fixos', project.character.fixedTraits),
    bullet('Voz', project.character.voice),
    bullet('Expressões / atuação', project.character.expressionNotes),
    h2('Ficha de Cenário'),
    bullet('Local', project.scenario.location),
    bullet('Iluminação', project.scenario.lighting),
    bullet('Objetos de cena', project.scenario.objects),
    bullet('Paleta de cores', project.scenario.palette),
    bullet('Atmosfera', project.scenario.atmosphere),
    h2('Planos e Prompts'),
  ];

  project.shots.forEach((shot, i) => {
    const flowPrompt = buildFlowPrompt(project, shot, i, project.promptLanguage);
    const wangpPrompt = buildWanGPPrompt(project, shot, i, project.promptLanguage);
    const lorePrompt = buildLoreMotionPrompt(project, shot, i, project.promptLanguage);
    lines.push(h3(`Plano ${i + 1}: ${shot.title || 'Sem título'} (${shot.durationSec}s)`));
    lines.push(bullet('Duração', `${shot.durationSec} segundos`));
    lines.push(bullet('Ação', shot.action));
    lines.push(bullet('Câmera', shot.camera));
    lines.push(bullet('Diálogo / Áudio', shot.dialogueAudio));
    lines.push(bullet('Transição', shot.transition));
    lines.push(isMd ? '\n**Prompt Google Flow:**\n```text\n' + flowPrompt + '\n```' : `\nPrompt Google Flow:\n${flowPrompt}`);
    lines.push(isMd ? '\n**Prompt WanGP (Google Colab):**\n```text\n' + wangpPrompt + '\n```' : `\nPrompt WanGP (Google Colab):\n${wangpPrompt}`);
    lines.push(isMd ? '\n**Prompt LoreMotion (5s · 9:16 · 720p grátis):**\n```text\n' + lorePrompt + '\n```' : `\nPrompt LoreMotion (5s · 9:16 · 720p grátis):\n${lorePrompt}`);
  });

  lines.push(h2(`Checklist de Continuidade (${completedChecks}/${project.checklist.length})`));
  project.checklist.forEach((item) => {
    lines.push(`- [${item.checked ? 'x' : ' '}] (${item.category}) ${item.label}`);
  });

  lines.push(h2('Fila de cenas — vídeo de 1 minuto'));
  const totalQueueDuration = project.queue.reduce((sum, q) => sum + (Number(q.durationSec) || 0), 0);
  const discountedCredits = project.queue
    .filter((q) => q.status !== 'pendente' && q.status !== 'erro')
    .reduce((sum, q) => sum + Math.max(0, Number(q.credits) || 0), 0);
  const remainingBalance = project.creditBalance - discountedCredits;
  lines.push(bullet('Duração total das cenas', `${totalQueueDuration.toFixed(1).replace('.', ',')}s (meta: ~60s)`));
  lines.push(bullet('Saldo inicial definido', `${project.creditBalance} créditos`));
  lines.push(bullet('Total planejado na fila', `${totalCredits} créditos`));
  lines.push(bullet('Créditos descontados (gerando/aprovada/baixada/montagem)', `${discountedCredits} créditos`));
  lines.push(bullet('Saldo restante estimado', `${remainingBalance} créditos`));
  if (project.queue.length === 0) {
    lines.push('- Nenhuma cena na fila.');
  } else {
    project.queue.forEach((task, i) => {
      lines.push(
        `- Cena ${task.sceneNumber || i + 1} (${task.durationSec}s) [${task.status.toUpperCase()}] ${task.title} | Ferramenta: ${task.tool} | Custo: ${task.credits} créditos${
          task.description ? ` | Descrição: ${task.description}` : ''
        }${task.notes ? ` | Obs: ${task.notes}` : ''}`
      );
      if (task.prompt) {
        lines.push(`  Prompt: ${task.prompt}`);
      }
    });
  }

  lines.push(h2('Editor / Montagem (metadados salvos)'));
  lines.push(bullet('Capa 1s na abertura', project.editorMeta.includeCover1s ? 'Sim' : 'Não'));
  lines.push(bullet('Narração', `${Math.round(project.editorMeta.narrationVolume * 100)}%${project.editorMeta.narrationMuted ? ' (mutada)' : ''}`));
  lines.push(bullet('Música', `${Math.round(project.editorMeta.musicVolume * 100)}%${project.editorMeta.musicMuted ? ' (mutada)' : ''}${project.editorMeta.musicLoop ? ' · repetir até o fim' : ''}`));
  lines.push(bullet('Legendas', `${project.editorMeta.subtitlePosition}, ${project.editorMeta.subtitleFontSize}px, cor ${project.editorMeta.subtitleColor}`));
  if (project.editorMeta.subtitlesText.trim()) {
    lines.push(isMd ? '\n```text\n' + project.editorMeta.subtitlesText.trim() + '\n```' : project.editorMeta.subtitlesText.trim());
  }

  return lines.join('\n');
}
