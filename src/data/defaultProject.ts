import { VideoProject } from '../types/project';

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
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
    queue: [
      {
        id: 'task-1',
        shotId: 'shot-1',
        title: 'Plano 1 · Abertura na bancada (6s)',
        tool: 'Google Flow',
        credits: 20,
        status: 'pronto',
        notes: 'Aprovado na segunda tentativa; manter luz da esquerda.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-2',
        shotId: 'shot-2',
        title: 'Plano 2 · Detalhe do mecanismo (5s)',
        tool: 'WanGP Colab',
        credits: 15,
        status: 'gerando',
        notes: 'Rodando no notebook Colab com guia de movimento baixo.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-3',
        shotId: 'shot-3',
        title: 'Plano 3 · Olhar para a janela (7s)',
        tool: 'Google Flow',
        credits: 25,
        status: 'pendente',
        notes: 'Usar frame final do Plano 1 como referência visual.',
        createdAt: new Date().toISOString(),
      },
    ],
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
    updatedAt: new Date().toISOString(),
  };
}
