import { EditorMetadata, MuseCheckItem, MuseState, QueueItem, VideoProject } from '../types/project';

export function getTodayDateBR(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function createDefaultMuseChecklist(): MuseCheckItem[] {
  return [
    {
      id: 'muse-chk-1',
      label: 'Saldo Flow do dia conferido (50/dia, renova 00:35) e reserva p/ próximos temas',
      checked: false,
    },
    {
      id: 'muse-chk-2',
      label: 'Firefly só no gratuito, sem pagar',
      checked: false,
    },
    {
      id: 'muse-chk-3',
      label: 'WanGP Colab como plano B se precisar',
      checked: false,
    },
    {
      id: 'muse-chk-lore',
      label: 'LoreMotion testado (grátis 9:16 5s 720p sem marca, fila + anúncio, custo 0) considerado p/ poupar Flow',
      checked: false,
    },
    {
      id: 'muse-chk-4',
      label: 'Narrador único dobrou tudo',
      checked: false,
    },
    {
      id: 'muse-chk-5',
      label: 'Capa padrão com raios azuis aplicada',
      checked: false,
    },
    {
      id: 'muse-chk-6',
      label: 'Prompts detalhados revisados',
      checked: false,
    },
    {
      id: 'muse-chk-7',
      label: 'Notícia: recortes reais de 8s',
      checked: false,
    },
    {
      id: 'muse-chk-8',
      label: 'QC: áudio = vídeo e continuidade conferidos',
      checked: false,
    },
    {
      id: 'muse-chk-9',
      label: 'Aprovação do dono antes de publicar',
      checked: false,
    },
  ];
}

export function createDefaultMuseState(): MuseState {
  return {
    flowDaily: {
      dailyLimit: 50,
      usedToday: 0,
      reserveForNext: 15,
      lastResetDate: getTodayDateBR(),
    },
    autocheck: createDefaultMuseChecklist(),
  };
}

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createDefaultEditorMetadata(): EditorMetadata {
  return {
    clipsMeta: [],
    sceneRefs: [],
    includeCover1s: true,
    narrationVolume: 1,
    narrationMuted: false,
    narrationName: '',
    narrationDuration: 0,
    musicVolume: 0.25,
    musicMuted: false,
    musicLoop: true,
    musicName: '',
    musicDuration: 0,
    clipsAudioVolume: 0.35,
    clipsAudioMuted: true,
    subtitlesText: [
      '00:00-00:07 Às vezes o tempo não quebra. Só cansa de correr.',
      '00:07-00:15 Cada engrenagem guarda uma história silenciosa.',
      '00:15-00:23 Lá fora a chuva limpa o que passou.',
      '00:23-00:31 Aqui dentro, cada ajuste devolve o ritmo.',
    ].join('\n'),
    subtitleFontSize: 38,
    subtitleColor: '#FFFFFF',
    subtitlePosition: 'inferior',
    generatorBalances: {
      flow: 100,
      firefly: 50,
      colabHours: 4,
    },
    generatorsPanelOpen: true,
  };
}

export function createDefaultMinuteQueue(
  characterName = 'Helena Duarte',
  scenarioHint = 'oficina antiga de relógios sob chuva noturna, luz âmbar da esquerda'
): QueueItem[] {
  const now = new Date().toISOString();
  const baseScenes: Array<{
    title: string;
    durationSec: number;
    description: string;
    tool: QueueItem['tool'];
    credits: number;
    status: QueueItem['status'];
    notes: string;
  }> = [
    {
      title: 'Abertura na chuva',
      durationSec: 7.5,
      description: 'Plano geral da vitrine molhada pela chuva com luz quente vindo da bancada interna.',
      tool: 'Google Flow',
      credits: 15,
      status: 'aprovada',
      notes: 'Usar como gancho visual inicial (9:16).',
    },
    {
      title: 'Entrada da personagem',
      durationSec: 7.5,
      description: `${characterName} ajusta os óculos e aproxima a luminária âmbar sobre o relógio de bolso.`,
      tool: 'Google Flow',
      credits: 15,
      status: 'baixada',
      notes: 'Salvar primeiro frame para capa 9:16.',
    },
    {
      title: 'Detalhe da pinça',
      durationSec: 7.5,
      description: 'Close-up das mãos segurando a pinça de latão para posicionar uma engrenagem dourada.',
      tool: 'WanGP no Google Colab',
      credits: 0,
      status: 'pendente',
      notes: 'Rodar no Colab com seed fixa para manter a mão estável.',
    },
    {
      title: 'O relógio volta a girar',
      durationSec: 7.5,
      description: 'Giro suave da coroa; engrenagens douradas retomam o movimento cadenciado.',
      tool: 'Adobe Firefly',
      credits: 10,
      status: 'pendente',
      notes: 'Usar último frame da cena 3 como imagem inicial.',
    },
    {
      title: 'Reação serena',
      durationSec: 7.5,
      description: `${characterName} observa o mecanismo com sorriso discreto enquanto a chuva escorre no vidro.`,
      tool: 'Google Flow',
      credits: 15,
      status: 'pendente',
      notes: 'Manter avental verde-oliva e luz âmbar lateral.',
    },
    {
      title: 'Café e pausa',
      durationSec: 7.5,
      description: 'Mãos segurando a xícara de cerâmica branca com vapor leve em primeiro plano.',
      tool: 'WanGP no Google Colab',
      credits: 0,
      status: 'pendente',
      notes: 'Movimento de câmera bem lento para economizar passos.',
    },
    {
      title: 'Olhar pela janela',
      durationSec: 7.5,
      description: 'Plano médio de perfil olhando a rua azulada pela janela com reflexos quentes no vidro.',
      tool: 'Adobe Firefly',
      credits: 10,
      status: 'pendente',
      notes: 'Contraste quente/frio fiel à paleta do cenário.',
    },
    {
      title: 'Encerramento suave',
      durationSec: 7.5,
      description: 'Relógio funcionando na bancada com foco raso e fade out lento para preto.',
      tool: 'Google Flow',
      credits: 15,
      status: 'pendente',
      notes: 'Deixar últimos 0,5s livres para transição final.',
    },
  ];

  return baseScenes.map((scene, idx) => ({
    id: `scene-${idx + 1}`,
    sceneNumber: idx + 1,
    durationSec: scene.durationSec,
    title: scene.title,
    description: scene.description,
    prompt: `[Cena ${idx + 1}/8 · ${scene.durationSec}s · 9:16] Cinema realista 35mm em ${scenarioHint}. Personagem: ${characterName}. ${scene.description} Manter rosto, roupa, luz âmbar da esquerda e paleta consistentes.`,
    tool: scene.tool,
    credits: scene.credits,
    status: scene.status,
    notes: scene.notes,
    createdAt: now,
  }));
}

export function createDefaultProject(): VideoProject {
  return {
    projectTitle: 'A Oficina na Chuva',
    visualStyle: 'Cinema realista naturalista, textura de filme 35mm, contraste suave e granulação discreta',
    aspectRatio: '9:16',
    promptLanguage: 'pt',
    creditBalance: 120,
    character: {
      name: 'Helena Duarte',
      appearanceAndOutfit:
        'Mulher brasileira de 32 anos, pele morena clara, cabelos castanhos escuros presos em coque baixo com fios soltos. Veste avental de lona verde-oliva sobre camisa social branca de mangas dobradas até o cotovelo e relógio analógico de couro marrom no pulso esquerdo.',
      fixedTraits:
        'Pequena cicatriz discreta na sobrancelha direita, óculos finos de armação tartaruga redonda, brinco pequeno de argola dourada, postura concentrada.',
      voice:
        'Voz feminina grave e calma em português brasileiro, dicção pausada, tom intimista e acolhedor, sem pressa.',
      expressionNotes:
        'Olhar atento e sereno; sorri levemente com os cantos da boca ao observar mecanismos delicados.',
    },
    scenario: {
      location:
        'Oficina antiga de conserto de relógios no centro histórico, bancada de madeira escura gasta, prateleiras ao fundo repletas de relógios de parede e vidro de vitrine molhado pela chuva lá fora.',
      lighting:
        'Luminária de bancada com luz quente âmbar (3200K) vinda da esquerda, criando sombras macias no rosto, contrastando com a luz fria azulada da chuva noturna entrando pela janela ao fundo.',
      objects:
        'Lupa de mesa metálica, pinça fina de latão, engrenagens douradas abertas sobre pano cinza-chumbo, xícara de cerâmica branca com café morno e um caderno de anotações aberto.',
      palette:
        'Âmbar quente (#E5A14B), azul-noturno frio (#23384C), verde-oliva opaco (#4E5D46) e madeira mogno escura (#2B1F19).',
      atmosphere:
        'Chuva constante escorrendo no vidro, ambiente silencioso e acolhedor, leve névoa de vapor saindo da xícara.',
    },
    shots: [
      {
        id: 'shot-1',
        title: 'Abertura na bancada',
        durationSec: 6,
        action:
          'Helena ajusta os óculos de armação tartaruga e pega a pinça de latão sobre o pano cinza-chumbo para posicionar uma pequena engrenagem dourada dentro de um relógio de bolso aberto.',
        camera:
          'Plano médio fechado, câmera estática em tripé com leve aproximação lenta (push-in sutil), foco raso mantendo a vitrine chuvosa desfocada ao fundo.',
        dialogueAudio:
          'Som contínuo de chuva fina no vidro e tique-taque cadenciado. Helena diz em voz baixa: "Às vezes o tempo não quebra. Só cansa de correr."',
        transition: 'Corte seco suave no movimento da mão pousando a pinça.',
      },
      {
        id: 'shot-2',
        title: 'Detalhe do mecanismo',
        durationSec: 5,
        action:
          'As mãos de Helena, com as mangas brancas dobradas e o relógio de couro marrom visível, giram delicadamente a coroa do relógio de bolso até a engrenagem dourada voltar a girar.',
        camera:
          'Close-up fechado nas mãos e no relógio aberto sobre o pano cinza-chumbo, câmera fixa com leve inclinação de cima para baixo (plongée suave), luz âmbar destacando o metal.',
        dialogueAudio:
          'Clique metálico preciso seguido de tique-taque nítido e contínuo. Sem fala neste plano; apenas chuva suave ao fundo.',
        transition: 'Dissolvência rápida de meio segundo para o próximo plano.',
      },
      {
        id: 'shot-3',
        title: 'Olhar para a janela',
        durationSec: 7,
        action:
          'Helena ergue o olhar devagar do relógio em direção à janela molhada pela chuva, segura a xícara de cerâmica branca com as duas mãos e dá um leve sorriso sereno.',
        camera:
          'Plano médio na altura dos olhos, câmera deslizando bem devagar para a direita (pan lateral suave), mantendo a luminária quente à esquerda e reflexos azulados no vidro.',
        dialogueAudio:
          'Helena fala em tom calmo: "Pronto. Agora é só deixar ele encontrar o próprio ritmo." Chuva diminui levemente até encerrar.',
        transition: 'Fade out lento para preto nos últimos 0.5s.',
      },
    ],
    checklist: [
      { id: 'chk-1', label: 'Mesma roupa e acessórios (avental, camisa, óculos, relógio)', category: 'Personagem', checked: true },
      { id: 'chk-2', label: 'Mesmo rosto, cabelo e traços fixos entre os planos', category: 'Personagem', checked: true },
      { id: 'chk-3', label: 'Direção e temperatura de luz mantidas em toda a sequência', category: 'Cenário', checked: false },
      { id: 'chk-4', label: 'Cenário e posição da janela/bancada preservados', category: 'Cenário', checked: false },
      { id: 'chk-5', label: 'Objetos principais nos mesmos lugares (lupa, xícara, pano)', category: 'Cenário', checked: false },
      { id: 'chk-6', label: 'Proporção de tela idêntica em todos os planos gerados', category: 'Técnico', checked: true },
      { id: 'chk-7', label: 'Todos os planos validados entre 5 e 8 segundos', category: 'Técnico', checked: true },
      { id: 'chk-8', label: 'Voz, sotaque e ritmo de fala coerentes com a ficha', category: 'Áudio', checked: false },
      { id: 'chk-9', label: 'Som ambiente contínuo nas trocas de plano', category: 'Áudio', checked: false },
      { id: 'chk-10', label: 'Transição de saída combina com a entrada do plano seguinte', category: 'Técnico', checked: false },
    ],
    queue: createDefaultMinuteQueue(),
    editorMeta: createDefaultEditorMetadata(),
    muse: createDefaultMuseState(),
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyProject(): VideoProject {
  return {
    projectTitle: 'Novo Projeto de Vídeo',
    visualStyle: '',
    aspectRatio: '9:16',
    promptLanguage: 'pt',
    creditBalance: 100,
    character: {
      name: '',
      appearanceAndOutfit: '',
      fixedTraits: '',
      voice: '',
      expressionNotes: '',
    },
    scenario: {
      location: '',
      lighting: '',
      objects: '',
      palette: '',
      atmosphere: '',
    },
    shots: [
      {
        id: createId('shot'),
        title: 'Plano 1',
        durationSec: 6,
        action: '',
        camera: '',
        dialogueAudio: '',
        transition: '',
      },
    ],
    checklist: [
      { id: createId('chk'), label: 'Mesma roupa e acessórios em todos os planos', category: 'Personagem', checked: false },
      { id: createId('chk'), label: 'Mesmo rosto, cabelo e traços fixos', category: 'Personagem', checked: false },
      { id: createId('chk'), label: 'Iluminação consistente entre os planos', category: 'Cenário', checked: false },
      { id: createId('chk'), label: 'Cenário e objetos nos mesmos lugares', category: 'Cenário', checked: false },
      { id: createId('chk'), label: 'Proporção de tela idêntica (ex.: 9:16)', category: 'Técnico', checked: false },
      { id: createId('chk'), label: 'Duração de cada plano entre 5 e 8 segundos', category: 'Técnico', checked: false },
      { id: createId('chk'), label: 'Voz e áudio ambiente coerentes', category: 'Áudio', checked: false },
    ],
    queue: [],
    editorMeta: {
      ...createDefaultEditorMetadata(),
      subtitlesText: '',
    },
    muse: createDefaultMuseState(),
    updatedAt: new Date().toISOString(),
  };
}
