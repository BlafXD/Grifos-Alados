// ════════════════════════════════════════════════════════════════════
//  ITENS-ESPECIAIS-DATA.JS — os dados da aba 🔮 Inteligentes & Amaldiçoados
//  Fonte: Heróis de Arton, p. 269–273 (conferido no PDF em 28/11/2026).
//
//  OS EFEITOS SÃO RESUMO NOSSO, com a página — a regra inteira, sem o texto
//  do livro. As TABELAS (3-13, 3-14 e 3-15) são números e batem uma a uma
//  com o desenho da página 270.
//
//  ⚠ A REMISSÃO ERRADA DO LIVRO: o texto da criação (p. 269) manda rolar na
//  "Tabela 3-12", e a fórmula do ego cita a "3-14". As tabelas impressas são
//  a 3-13 (capacidades), a 3-14 (poderes) e a 3-15 (ego). Aqui vale a
//  impressa; a conta foi provada nos dois itens prontos do livro:
//    Lorde Enxame  — PM 20+5+2+4 = 31 · CD 10+10+5 = 25
//    Slash Calliber — ego 20+(1−1+5)+5+1 = 31: atributo negativo DESCONTA
//
//  O que o livro NÃO tabela (personalidade, objetivo, origem, pista, como
//  quebrar a maldição) ele deixa com o mestre. As listas de HISTORIA são
//  sugestões DESTE SITE, e a tela diz isso.
// ════════════════════════════════════════════════════════════════════
window.GA_ITENS_ESPECIAIS = (function () {
  'use strict';

  // ── INTELIGENTES (p. 269–270) ──────────────────────────────────────
  const CATEGORIAS = {
    mundano:  { nome: 'Mundano',  encantos: 0 },
    menor:    { nome: 'Menor',    encantos: 1, nivel: 9,  ego: 5 },
    medio:    { nome: 'Médio',    encantos: 2, nivel: 13, ego: 10 },
    maior:    { nome: 'Maior',    encantos: 3, nivel: 17, ego: 15 },
    artefato: { nome: 'Artefato', encantos: 0, nivel: 20, ego: 20 },
  };

  //  Tabela 3-13. São QUATRO rolagens de d% na mesma tabela, uma por coluna.
  const CAPACIDADES = [
    { min: 1,  max: 25,  atr: { int: -1, sab: 0, car: -2 }, sentidos: 'Visão e audição normais',   com: 'Empatia',   menores: 1, maiores: 0 },
    { min: 26, max: 50,  atr: { int: 0,  sab: 1, car: -1 }, sentidos: 'Visão e audição normais',   com: 'Empatia',   menores: 2, maiores: 0 },
    { min: 51, max: 75,  atr: { int: 1,  sab: 2, car: 0 },  sentidos: 'Visão no escuro',           com: 'Fala',      menores: 2, maiores: 1 },
    { min: 76, max: 90,  atr: { int: 2,  sab: 3, car: 1 },  sentidos: 'Percepção às cegas (curto)', com: 'Fala',      menores: 3, maiores: 1 },
    { min: 91, max: 100, atr: { int: 3,  sab: 4, car: 2 },  sentidos: 'Percepção às cegas (médio)', com: 'Telepatia', menores: 3, maiores: 2 },
  ];
  const EGO_COMUNICACAO = { Empatia: 0, Fala: 1, Telepatia: 2 };

  //  Tabela 3-14. `magia` é o nome na base window.GA_MAGIAS.
  const PODERES_MENORES = [
    { min: 1,  max: 10,  magia: 'Adaga Mental' },
    { min: 11, max: 15,  magia: 'Bênção', nota: 'apenas no usuário' },
    { min: 16, max: 19,  magia: 'Compreensão' },
    { min: 20, max: 22,  magia: 'Controlar Plantas' },
    { min: 23, max: 26,  magia: 'Criar Ilusão' },
    { min: 27, max: 31,  magia: 'Disfarce Ilusório' },
    { min: 32, max: 33,  magia: 'Escuridão' },
    { min: 34, max: 36,  magia: 'Hipnotismo' },
    { min: 37, max: 40,  magia: 'Visão Mística' },
    { min: 41, max: 45,  magia: 'Vitalidade Fantasma' },
    { min: 46, max: 55,  pericias: ['Conhecimento', 'Religião'] },
    { min: 56, max: 65,  pericias: ['Diplomacia', 'Nobreza'] },
    { min: 66, max: 75,  pericias: ['Enganação', 'Jogatina'] },
    { min: 76, max: 80,  pericias: ['Intimidação', 'Sobrevivência'] },
    { min: 81, max: 90,  pericias: ['Intuição', 'Percepção'] },
    { min: 91, max: 100, pericias: ['Misticismo'] },
  ];
  const PODERES_MAIORES = [
    { min: 1,  max: 8,   magia: 'Augúrio' },
    { min: 9,  max: 14,  magia: 'Campo de Força' },
    { min: 15, max: 20,  magia: 'Círculo da Justiça' },
    { min: 21, max: 26,  magia: 'Condição' },
    { min: 27, max: 31,  magia: 'Controlar Fogo' },
    { min: 32, max: 40,  magia: 'Curar Ferimentos' },
    { min: 41, max: 45,  magia: 'Desespero Esmagador' },
    { min: 46, max: 50,  magia: 'Globo da Verdade de Gwen' },
    { min: 51, max: 55,  magia: 'Ligação Telepática' },
    { min: 56, max: 60,  magia: 'Localização' },
    { min: 61, max: 65,  magia: 'Purificação' },
    { min: 66, max: 75,  magia: 'Raio Solar' },
    { min: 76, max: 80,  magia: 'Soco de Arsenal' },
    { min: 81, max: 85,  magia: 'Sopro das Uivantes' },
    { min: 86, max: 90,  magia: 'Velocidade' },
    { min: 91, max: 100, atributo: true },
  ];
  //  Tormenta20, Tabela 1-1 (p. 17): o total de 3d6 vira valor de atributo.
  const TABELA_1_1 = [[7, -2], [9, -1], [11, 0], [13, 1], [15, 2], [17, 3], [18, 4]];

  const PERICIA_ATR = {
    'Conhecimento': 'int', 'Religião': 'sab', 'Diplomacia': 'car', 'Nobreza': 'int', 'Enganação': 'car', 'Jogatina': 'car',
    'Intimidação': 'car', 'Sobrevivência': 'sab', 'Intuição': 'sab', 'Percepção': 'sab', 'Misticismo': 'int',
  };

  // ── ENCANTOS QUE PEDEM OUTRO ───────────────────────────────────────
  //  "Conta como dois encantos" (T20, Tab. 8-8 e 8-10): ocupa duas vagas JÁ
  //  COM o pré-requisito dentro. Quem prova é o próprio livro: a Lança da
  //  Fênix é "flamejante magnífica" e o Baluarte anão é "guardião zeloso",
  //  os dois itens de três encantos. Por isso `inclui` (vem junto) é
  //  diferente de `exige` (tem de estar no item, ocupando a vaga dele).
  const ENCANTO_INCLUI = {
    'Magnífica': 'Formidável', 'Energética': 'Formidável', 'Cronal': 'Formidável', 'Lancinante': 'Dilacerante',
    'Guardião': 'Defensor', 'Anulador': 'Abascanto', 'Estígio': 'Abençoado',
  };
  const ENCANTO_EXIGE = {
    'Manáfaga': 'Formidável', 'Reflexiva': 'Cristalina',
    'Implacável': '*', 'Majestoso': '*', 'Pulverizante': '*',      // '*' = outro encanto qualquer
  };

  //  A categoria dos itens NOMEADOS, como cada livro imprime: Heróis (Tab.
  //  3-9, 3-10 e 3-11), Deuses e Ameaças (a frase que fecha o verbete). O
  //  preço NÃO serve de pista: o Martelo da terra (T$ 33.000) é maior e a
  //  Alabarda da coragem (T$ 36.000) é média. O Tormenta20 não imprime a
  //  categoria dos dele — esses ficam de fora, e quem escolhe é o mestre.
  const CATEGORIA_NOMEADOS = {
    'Adaga da bruma': 'medio', 'Adaga ofídica': 'medio', 'Adaga sorrateira': 'menor', 'Alabarda da coragem': 'medio',
    'Alfange dourado': 'medio', 'Alguma coisa de Nimb...': 'medio', 'Arco das sombras': 'medio', 'Arco do crepúsculo': 'medio',
    'Azagaia fantasma': 'maior', 'Besta estelar': 'maior', 'Bordão sabichão': 'maior', 'Cajado das matas': 'menor',
    'Cimitarra solar': 'medio', 'Clava de lava': 'maior', 'Espada da tempestade': 'maior', 'Espada do guardião': 'maior',
    'Espada imaculada': 'medio', 'Espada monástica': 'medio', 'Espada solar': 'maior', 'Florete do vendaval': 'medio',
    'Katana da determinação': 'medio', 'Lança da dominação': 'medio', 'Lança da fênix': 'maior', 'Maça monstruosa': 'menor',
    'Machado da bravura': 'menor', 'Machado da natureza': 'medio', 'Machado do abismo': 'maior', 'Machado do vulcão': 'maior',
    'Machado lamnoriano': 'menor', 'Mangual aventureiro': 'medio', 'Martelo da terra': 'maior', 'Martelo do titã': 'medio',
    'Pistola demoníaca': 'medio', 'Punhal das profundezas': 'maior', 'Tridente aquoso': 'medio', 'Uyzrrak Da’ukthra': 'medio',
    'Armadura das sombras profundas': 'maior', 'Armadura do dragão ancião': 'maior', 'Armadura do inverno perene': 'maior',
    'Armadura do julgamento': 'medio', 'Cota da serpente marinha': 'medio', 'Couraça do guardião celeste': 'maior',
    'Escudo da ira vulcânica': 'maior', 'Escudo da luz estelar': 'medio', 'Escudo da natureza viva': 'medio',
    'Escudo do grifo': 'medio', 'Escudo do trovão': 'maior', 'Grilhão de descrença': 'menor',
    'Cajado das marés': 'medio', 'Cálice sagrado': 'maior', 'Relógio do arcanista': 'maior', 'Varinha milenar': 'maior',
  };

  const TIPOS_CRIATURA = ['Animais', 'Construtos', 'Espíritos', 'Humanoides', 'Monstros', 'Mortos-vivos'];

  // ── AMALDIÇOADOS (p. 271–273) ──────────────────────────────────────
  //  g: 'arma' ou 'outros' (armaduras, escudos e acessórios). {cd} = 10 + o
  //  nível do portador (vira número quando o mestre diz o nível). {esc} = a
  //  escolha da maldição (tipo de criatura; rejuvenesce/envelhece).
  const MALDICOES = [
    { id: 'acalentadora', nome: 'Acalentadora', g: ['arma'], pag: 271, curto: 'cura condições do inimigo',
      efeito: 'Acertar um inimigo que esteja sob uma condição negativa acaba com essa condição.' },
    { id: 'avarenta', nome: 'Avarenta', g: ['arma'], pag: 271, curto: 'dano cai para a dezena',
      efeito: 'O dano de cada golpe cai para a dezena cheia: 15 vira 10, 29 vira 20.' },
    { id: 'bailarina', nome: 'Bailarina', g: ['arma'], pag: 271, curto: 'só se move dançando',
      efeito: 'Para se mover em combate é preciso passar em Atuação ({cd}); quem falha não sai do lugar. Além disso, o deslocamento cai à metade.' },
    { id: 'carente', nome: 'Carente', g: ['arma', 'outros'], pag: 271, curto: 'volta para você',
      efeito: 'Mesmo solto com Purificação (+3 PM), o item reaparece com o portador 1d4 rodadas depois. Lendas e Histórias lançada nele revela o jeito de se livrar de vez.' },
    { id: 'frustrante', nome: 'Frustrante', g: ['arma'], pag: 271, curto: 'errar frustra',
      efeito: 'Errar um ataque com ela deixa frustrado (quem já está fica esmorecido). Só um acerto crítico com a própria arma remove, um por condição, e o próximo erro traz de volta.' },
    { id: 'hesitante', nome: 'Hesitante', g: ['arma'], pag: 271, curto: 'crítico precisa confirmar',
      efeito: 'Todo acerto crítico exige rolar o ataque de novo: se o segundo errar, o crítico vira um acerto comum.' },
    { id: 'indecisa', nome: 'Indecisa', g: ['arma'], pag: 271, curto: 'alvo é sorteado',
      efeito: 'Com mais de um inimigo em combate, o alvo de cada rodada é sorteado. Se não der para alcançá-lo e atacar no mesmo turno, a rodada inteira vai no deslocamento até ele.' },
    { id: 'isenta', nome: 'Isenta', g: ['arma'], pag: 271, curto: 'condição volta em você',
      efeito: 'Toda condição negativa que você causa em um inimigo, você sofre também.' },
    { id: 'mendicante', nome: 'Mendicante', g: ['arma'], pag: 271, curto: 'cobra por ataque',
      efeito: 'Cada ataque custa T$ 1. Usar qualquer habilidade com a arma custa 1 TO por ataque.' },
    { id: 'preguicosa', nome: 'Preguiçosa', g: ['arma'], pag: 272, curto: 'rodada sim, rodada não',
      efeito: 'Só ataca em rodadas alternadas, e na rodada de folga você não pode fazer nenhum outro ataque.' },
    { id: 'pro-criatura', nome: 'Pró-criatura', g: ['arma'], pag: 272, curto: 'cura um tipo de inimigo', escolha: 'criatura',
      efeito: 'Contra um tipo de criatura ({esc}), o dano da arma cura o alvo na mesma quantidade.' },
    { id: 'pueril-idosa', nome: 'Pueril/Idosa', g: ['arma'], pag: 272, curto: 'mexe na idade', escolha: 'idade',
      efeito: 'A cada combate, o usuário {esc} um ano (efeitos da idade: Tormenta20, p. 108).' },
    { id: 'temeraria', nome: 'Temerária', g: ['arma'], pag: 272, curto: '−2 na Defesa',
      efeito: 'O portador sofre –2 na Defesa.' },
    { id: 'tragica', nome: 'Trágica', g: ['arma'], pag: 272, curto: 'falha crítica pior',
      efeito: 'Se o grupo usa Falhas Críticas (Heróis, p. 300), cada falha sua rola duas vezes na tabela e o mestre fica com a pior. Se não usa, a regra passa a valer para você, com uma rolagem só.' },
    { id: 'vaidosa', nome: 'Vaidosa', g: ['arma'], pag: 272, curto: '1 hora de elogios por dia',
      efeito: 'Exige 1 hora de bajulação no começo de cada dia. Sem isso, não dá para atacar com ela e, enquanto ela estiver com você, nem de outra forma (armas naturais e desarmado incluídos).' },

    { id: 'amargo', nome: 'Amargo', g: ['outros'], pag: 272, curto: 'tudo tem gosto horrível',
      efeito: 'Usar qualquer item ingerido exige Vontade (CD 20). O mesmo teste vale uma vez por dia para conseguir se alimentar; quem falha começa a sofrer fome e sede (Tormenta20, p. 319).' },
    { id: 'antipatico', nome: 'Antipático', g: ['outros'], pag: 272, curto: 'NPCs começam pior',
      efeito: 'Todo NPC que encontra você pela primeira vez tem atitude uma categoria pior.' },
    { id: 'cetico', nome: 'Cético', g: ['outros'], pag: 272, curto: 'magia pode não funcionar',
      efeito: 'Ao lançar uma magia, faça Misticismo (arcana) ou Religião (divina) contra a CD dela. Se falhar, a magia não acontece e os PM são gastos mesmo assim.' },
    { id: 'conspurcador', nome: 'Conspurcador', g: ['outros'], pag: 272, curto: 'estraga o que é sagrado',
      efeito: 'Todo consumível com magia divina que você toca (água benta, poções divinas) perde as propriedades para sempre.' },
    { id: 'desastrado', nome: 'Desastrado', g: ['outros'], pag: 272, curto: 'tropeça ao se mover',
      efeito: 'Em combate, cada movimento exige Acrobacia ({cd}); quem falha fica caído. Levantar-se custa uma ação de movimento, e o teste volta no próximo deslocamento.' },
    { id: 'desengoncado', nome: 'Desengonçado', g: ['outros'], pag: 272, curto: '+2 espaços', espacos: 2,
      efeito: 'O item ocupa +2 espaços.' },
    { id: 'desleixado', nome: 'Desleixado', g: ['outros'], pag: 272, curto: '−5 em perícias de Car',
      efeito: 'O portador sofre –5 nas perícias baseadas em Carisma e pode ser barrado em lugares refinados.' },
    { id: 'do-contra', nome: 'Do Contra', g: ['outros'], pag: 272, curto: 'resiste aos aliados',
      efeito: 'Quando um aliado lança uma magia em você, é obrigatório fazer Vontade (CD da magia), sem poder falhar de propósito. Se passar, a magia não o afeta.' },
    { id: 'esfomeado', nome: 'Esfomeado', g: ['outros'], pag: 272, curto: 'come em dobro',
      efeito: 'O portador precisa do dobro de comida por dia, ou sofre fome e sede (Tormenta20, p. 319). Itens ingeridos só fazem efeito com duas unidades, gastando as ações das duas.' },
    { id: 'exaustivo', nome: 'Exaustivo', g: ['outros'], pag: 273, curto: 'habilidades custam +1 PM',
      efeito: 'O custo em PM das habilidades do portador aumenta em +1.' },
    { id: 'fotofobico', nome: 'Fotofóbico', g: ['outros'], pag: 273, curto: 'ofuscado na luz',
      efeito: 'Em iluminação normal, o portador fica ofuscado. E não ganha nada para enxergar no escuro.' },
    { id: 'ignorante', nome: 'Ignorante', g: ['outros'], pag: 273, curto: 'teste de Int antes de tudo',
      efeito: 'Antes de qualquer teste (ataques e resistências incluídos), é preciso passar em um teste de Inteligência ({cd}). Se falhar, o teste que viria é uma falha automática.' },
    { id: 'maroto', nome: 'Maroto', g: ['outros'], pag: 273, curto: 'saca o item errado',
      efeito: 'Ao sacar um item, sorteie qual sai (itens vestidos ficam de fora). O único jeito de escapar é um aliado pegar o item e entregar para você.' },
    { id: 'modesto', nome: 'Modesto', g: ['outros'], pag: 273, curto: 'pior dado na melhor perícia',
      efeito: 'Na perícia de maior modificador (fora Luta e Pontaria), o portador rola dois dados e fica com o pior. Em caso de empate, vale para todas as empatadas.' },
    { id: 'perdulario', nome: 'Perdulário', g: ['outros'], pag: 273, curto: 'o dinheiro some',
      efeito: 'O portador perde 10% do dinheiro que carrega por semana. Sem dinheiro, perde um item aleatório por semana (menos este).' },
    { id: 'surrupiado', nome: 'Surrupiado', g: ['outros'], pag: 273, curto: 'parece roubado',
      efeito: 'O item sempre parece pertencer a alguém importante do lugar onde você está, e muda de aparência a cada lugar. Escondê-lo exige Ladinagem para ocultar a cada cena.' },
  ];

  // ── A HISTÓRIA: sugestões DESTE SITE (o livro deixa com o mestre) ──
  const HISTORIA = {
    nomesInteligente: ['Vésper', 'Aldebrando', 'Dona Serena', 'Murmúrio', 'Ossian', 'Candeia', 'Velho Tobias', 'Rouxinol', 'Iara Três-Luas',
      'Contraponto', 'Magistrada', 'Brasa Mansa', 'Sussurro', 'Cordélia', 'Pacto de Outono', 'Lume', 'Teodora', 'O Conselheiro', 'Altivez',
      'Última Palavra', 'Ferrugem', 'Estrela-Guia', 'Bento', 'Madrugada', 'Olho-de-Vidro', 'Semibreve', 'Faísca', 'Dom Aurélio', 'Vigília', 'Pena Leve'],
    nomesAmaldicoado: ['Presente de Despedida', 'Riso Torto', 'A Herança', 'Dívida Antiga', 'Boa Intenção', 'Última Chance', 'Pechincha', 'Azar do Conde',
      'Lágrima da Viúva', 'Promessa Quebrada', 'O Arrependido', 'Mau Conselho', 'Sombra de Família', 'Noiva Esquecida', 'Troco Errado', 'Sorte Grande',
      'Beijo de Judite', 'Mão Fria', 'Tesouro do Enforcado', 'Pé Esquerdo', 'Graça Alcançada', 'Testamento', 'Favor do Barão', 'Lua Minguante'],
    aparencia: ['coberto de entalhes finos que parecem mudar de lugar quando ninguém olha', 'com uma gema opaca que clareia perto de perigo',
      'gasto pelo uso, mas sem um arranhão sequer', 'frio ao toque, mesmo ao lado do fogo', 'com um fio de prata correndo por toda a peça, como uma veia',
      'mais leve do que deveria ser', 'com marcas de dedos gravadas, de alguém de mão enorme', 'que cheira de leve a chuva e incenso',
      'com um brasão raspado às pressas', 'de acabamento simples demais para o que é', 'com letras miúdas num idioma que ninguém do grupo fala',
      'que nunca reflete o rosto de quem o segura', 'com remendos de ouro nas rachaduras', 'que vibra baixinho, como um gato contente',
      'com um olho pintado que parece acompanhar quem passa', 'escuro como carvão, com faíscas no fundo'],
    personalidade: ['curioso e tagarela: quer saber o nome de tudo e de todos', 'orgulhoso; só respeita quem lhe pede as coisas por favor',
      'paternal, trata o portador como um aprendiz que ainda vai crescer', 'sarcástico, mas leal até o fim', 'melancólico: fala do antigo dono como quem fala de um amor',
      'medroso, e jura que é prudência', 'competitivo: conta em voz alta os inimigos vencidos', 'formal e antiquado, cheio de títulos e mesuras',
      'ciumento de qualquer outro item mágico', 'sedento por novidade; o tédio o deixa perigoso', 'piedoso, reza antes de cada combate',
      'calculista: nada faz sem um preço', 'infantil e encantado com o mundo', 'honrado ao extremo, incapaz de aceitar mentira',
      'vaidoso, exige ser mostrado e elogiado', 'sombrio e direto; prefere o silêncio'],
    objetivo: ['voltar às mãos da família que o forjou', 'descobrir quem apagou as suas memórias', 'vingar a morte do primeiro dono', 'nunca mais ser guardado num cofre',
      'reunir-se ao item irmão, perdido numa masmorra', 'ver o portador se tornar rei ou rainha', 'destruir o culto que o criou', 'conhecer o mar',
      'terminar a guerra para a qual foi feito, mesmo que ela já tenha acabado', 'provar que é mais do que um objeto', 'encontrar um corpo que possa chamar de seu',
      'proteger uma criança que não conhece mais', 'ouvir, uma última vez, uma certa canção', 'acertar contas com um dragão', 'ser enterrado junto do antigo mestre',
      'ensinar a alguém tudo o que sabe antes de se calar'],
    incentiva: ['ajudar os fracos', 'aceitar todo desafio', 'guardar segredo', 'buscar conhecimento', 'cumprir a palavra dada', 'arriscar tudo numa jogada',
      'poupar quem se rende', 'explorar o desconhecido', 'desconfiar de nobres', 'honrar os mortos'],
    detesta: ['mentiras', 'covardia', 'crueldade com animais', 'ser emprestado', 'desperdício', 'magia profana', 'silêncio longo demais', 'traição', 'ganância', 'fugir de um combate'],
    evento: ['a alma de um bardo se prendeu ao item para terminar uma história', 'foi esquecido cem anos num altar, ouvindo preces que não eram para ele',
      'um mago tentou salvar a própria mente e só conseguiu salvar metade', 'bebeu o sangue de um herói no exato instante de um milagre',
      'caiu numa área de Tormenta e voltou falando', 'um golem foi desmontado, e a vontade dele ficou na peça', 'foi abençoado e amaldiçoado no mesmo dia',
      'passou por doze donos que morreram pela mesma causa', 'um gênio pagou com ele uma dívida de jogo', 'foi forjado durante um eclipse, com a lágrima de uma sílfide',
      'um espírito aceitou morar nele em troca de ver o mundo', 'a despedida de um casal foi tão forte que acordou o metal'],
    origem: ['um artesão humilhado jurou que o próximo cliente pagaria caro', 'foi roubado do túmulo de alguém que pediu para ser enterrado com ele',
      'um devoto de Hyninn o fez como pegadinha e esqueceu de desfazer', 'a encomenda nunca foi paga', 'absorveu o rancor de um campo de batalha',
      'uma bruxa o trocou por um favor que nunca foi cumprido', 'o encantamento falhou no último passo', 'o antigo dono morreu culpando o objeto',
      'foi deixado de propósito no caminho de aventureiros gananciosos', 'um culto o usou em sacrifícios', 'nasceu de um pedido mal formulado', 'um irmão invejoso pagou pela maldição'],
    pista: ['animais evitam chegar perto', 'o vendedor aceita qualquer preço, e depressa', 'há uma inscrição riscada de propósito', 'o antigo dono chora de alívio ao entregá-lo',
      'o item já estava fora da caixa, esperando', 'velas tremem quando ele passa', 'um símbolo de azar está escondido na costura ou no punho', 'quem o toca sente um arrepio e saudade',
      'no mapa do tesouro, o lugar dele está marcado com um X riscado três vezes', 'uma criança aponta e diz que aquilo é mau'],
    quebra: ['devolvê-lo ao túmulo de onde saiu, pedindo perdão em voz alta', 'vingar a morte do antigo dono', 'banhá-lo na fonte sagrada onde foi encantado',
      'pagar, com juros, a dívida de quem o encomendou', 'dá-lo de presente a alguém que saiba da maldição e aceite mesmo assim', 'fazer o artesão original, ou um herdeiro dele, rir de verdade',
      'passar uma noite inteira contando a ele a própria vida, sem mentir', 'destruir o altar onde foi amaldiçoado', 'cumprir a promessa que o antigo dono quebrou',
      'usá-lo para salvar um inimigo', 'levá-lo ao alto de uma montanha no primeiro dia do ano', 'sacrificar por vontade própria algo tão valioso quanto ele'],
  };

  return {
    CATEGORIAS, CAPACIDADES, EGO_COMUNICACAO, PODERES_MENORES, PODERES_MAIORES, TABELA_1_1, PERICIA_ATR,
    ENCANTO_INCLUI, ENCANTO_EXIGE, CATEGORIA_NOMEADOS, TIPOS_CRIATURA, MALDICOES, HISTORIA,
    MAX_MALDICOES: 3, MAX_MELHORIAS: 4,
  };
})();
