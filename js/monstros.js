// ═══════════════════════════════════════════════════════════════════
//  MONSTROS.JS — Bestiário do Mestre
//  Construtor de fichas de criatura (statblock de Tormenta 20).
//  Localização: /grifos-alados/js/monstros.js
//
//  Hierarquia:  Sessão  →  Cena  →  Criatura
//  Tudo é adicionável, removível e editável. Salvo no localStorage
//  do navegador — sobrevive a F5 e ao fechar a aba.
// ═══════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  const STORAGE_KEY = 'grifosAlados.monstros';

  // ── BALANCEADOR DE ENCONTRO ──────────────────────────────────────
  // Regra de "Construindo Combates" (Tormenta20, p. 282): uma criatura
  // de ND igual ao nível do grupo é desafio justo para 4 personagens.
  // "Vários Inimigos" (mesma página): ND<1 → ND do combate = ND × qtd;
  // ND≥1 → +2 cada vez que a quantidade DOBRA (2×ND1=ND3, 4×ND5=ND9).
  // Estado não é salvo — é calculadora de mesa, como a de Culinária.
  const ENC_ND_LISTA = ['1/4', '1/2', '1', '2', '3', '4', '5', '6', '7', '8',
    '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'];
  const enc = { nivel: 1, jogadores: 4, ajuste: 0, aberto: false,
    linhas: [{ nd: '1', qtd: 1 }] };

  function encNDNum(nd) {
    if (nd === '1/4') return 0.25;
    if (nd === '1/2') return 0.5;
    return parseFloat(nd) || 0;
  }
  function encNDTexto(v) {
    if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    if (Math.abs(v - 0.25) < 1e-9) return '1/4';
    if (Math.abs(v - 0.5)  < 1e-9) return '1/2';
    return (Math.round(v * 100) / 100).toString().replace('.', ',');
  }
  // ND do combate para um grupo de criaturas IDÊNTICAS (mesma ND).
  function encNDCombate(ndNum, qtd) {
    qtd = Math.max(1, qtd | 0);
    if (ndNum < 1) return ndNum * qtd;
    if (qtd === 1) return ndNum;
    return ndNum + 2 * Math.log2(qtd);
  }

  // Atributos especiais — cada um tem um valor "Padrão" e um "Atual".
  //   rolavel:true → ganha botões de dado (rola 1d20 + valor).
  //   grande:true  → caixa de largura dobrada na grade.
  const STATS = [
    { chave: 'defesa',       rotulo: 'Defesa' },
    { chave: 'fortitude',    rotulo: 'Fortitude',  rolavel: true },
    { chave: 'reflexos',     rotulo: 'Reflexos',   rolavel: true },
    { chave: 'vontade',      rotulo: 'Vontade',    rolavel: true },
    { chave: 'iniciativa',   rotulo: 'Iniciativa', rolavel: true },
    { chave: 'percepcao',    rotulo: 'Percepção',  rolavel: true },
    { chave: 'deslocamento', rotulo: 'Deslocamento' },
    { chave: 'desEscalada',  rotulo: 'Escalada' },
    { chave: 'desEscavacao', rotulo: 'Escavação' },
    { chave: 'desNatacao',   rotulo: 'Natação' },
    { chave: 'desVoo',       rotulo: 'Voo' },
    { chave: 'pv',           rotulo: 'Pontos de Vida', grande: true },
    { chave: 'pm',           rotulo: 'Pontos de Mana', grande: true },
  ];

  // ── ATRIBUTOS DA CRIATURA (For … Car) ───────────────────────────
  // Cada atributo tem a SUA caixa, e não mais uma linha de texto só.
  // A caixa é de TEXTO, não de número, porque o livro escreve o valor de
  // três jeitos: número ("For 11", "Sab –5"), travessão ("Int —", nas 61
  // fichas de criatura sem mente) e até dado ("Sab 1d20", o Avatar de
  // Nimb). Quem quiser a linha inteira continua tendo: `cr.atributos` é
  // refeito a cada tecla a partir das caixas, e é dele que saem a cópia,
  // o .txt e a prévia da importação.
  const ATRS_CRIATURA = [
    { k: 'For', nome: 'Força' },
    { k: 'Des', nome: 'Destreza' },
    { k: 'Con', nome: 'Constituição' },
    { k: 'Int', nome: 'Inteligência' },
    { k: 'Sab', nome: 'Sabedoria' },
    { k: 'Car', nome: 'Carisma' },
  ];

  // Caixas de texto livre (uma caixa só, para CTRL+C / CTRL+V).
  // `rico: true` → vira caixa de texto rico (grifos, ▣ caixa, ※ descrição,
  // Ctrl+B / Ctrl+I) em vez de textarea. As demais continuam texto simples.
  // `grade: true` → não é caixa de texto nenhuma: o lugar dela na ordem
  // recebe um bloco próprio (é o caso dos Atributos, em seis caixinhas).
  const CAIXAS = [
    { chave: 'condicoes',   rotulo: 'Condições especiais', rico: true,
      dica: 'Ex: imunidade a dano de luz, redução de dano 10, resistência a magia +3…', linhas: 3 },
    { chave: 'atributos',   rotulo: 'Atributos', grade: true,
      dica: 'Ex: For 11, Des 1, Con 8, Int 4, Sab 4, Car 4', linhas: 2 },
    { chave: 'pericias',    rotulo: 'Perícias',
      dica: 'Ex: Atletismo +32, Intimidação +15, Misticismo +15', linhas: 2 },
    { chave: 'equipamento', rotulo: 'Equipamento',
      dica: 'Ex: Espada longa, essência de mana', linhas: 2 },
    { chave: 'recompensas', rotulo: 'Recompensas', rico: true,
      dica: 'Ex: Tesouro… / Perícias para extração…', linhas: 3 },
    { chave: 'descricao',   rotulo: 'Descrição', rico: true,
      dica: 'Texto de descrição/lore da criatura…', linhas: 4 },
  ];
  // Campos da criatura guardados como texto RICO: cada um tem um espelho
  // "<campo>Html" (o que a caixa mostra e salva) e o campo antigo em texto
  // puro (o que exportação, cópia e prévia de importação continuam lendo).
  const RICOS_CRIATURA = ['tags', 'condicoes', 'recompensas', 'descricao', 'magias'];

  // ── ARMAS NATURAIS & DANO POR TAMANHO (Ameaças de Arton) ─────────
  // Tabela 2-1: tipo de dano padrão de cada arma natural. Alimenta o
  // painel "🦴 Armas naturais & desarmado" da ficha, que monta o ataque
  // já com o dado certo conforme o tamanho da criatura.
  const ARMAS_NATURAIS = [
    { nome: 'Garra',     tipo: 'corte' },
    { nome: 'Mordida',   tipo: 'perfuração' },
    { nome: 'Chifres',   tipo: 'perfuração' },
    { nome: 'Presas',    tipo: 'perfuração' },
    { nome: 'Ferrão',    tipo: 'perfuração' },
    { nome: 'Pinça',     tipo: 'corte' },
    { nome: 'Cascos',    tipo: 'impacto' },
    { nome: 'Cauda',     tipo: 'impacto' },
    { nome: 'Marrada',   tipo: 'impacto' },
    { nome: 'Pancada',   tipo: 'impacto' },
    { nome: 'Tromba',    tipo: 'impacto' },
    { nome: 'Tentáculo', tipo: 'impacto' },
  ];
  // Tamanhos de T20, do menor ao maior.
  const TAMANHOS = ['Minúsculo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Colossal'];
  // Dado de dano por tamanho. Arma natural: base 1d6 (Peq/Méd); desarmado:
  // base 1d3 (Peq/Méd). Em ambos: Minúsculo −1 passo, Grande/Enorme +1,
  // Colossal +2 (passos: 1d2·1d3·1d4·1d6·1d8·1d10). Confere com o exemplo
  // oficial: criatura Grande → ataque desarmado 1d4.
  const DADO_ARMA_NATURAL = { 'Minúsculo': '1d4', 'Pequeno': '1d6', 'Médio': '1d6', 'Grande': '1d8', 'Enorme': '1d8', 'Colossal': '1d10' };
  const DADO_DESARMADO    = { 'Minúsculo': '1d2', 'Pequeno': '1d3', 'Médio': '1d3', 'Grande': '1d4', 'Enorme': '1d4', 'Colossal': '1d6' };

  // ── CONDIÇÕES (status que a criatura pode sofrer em combate) ─────
  // Cada categoria tem um rótulo em TEXTO (mostrado em todo chip) e uma
  // cor — a cor é só reforço, quem manda é o texto da categoria.
  const COND_CATEGORIAS = {
    medo:        { rotulo: 'Medo',        cor: '#b3261e' },
    movimento:   { rotulo: 'Movimento',   cor: '#2f6f9e' },
    mental:      { rotulo: 'Mental',      cor: '#7a3fa6' },
    sentidos:    { rotulo: 'Sentidos',    cor: '#1f7a6b' },
    metabolismo: { rotulo: 'Metabolismo', cor: '#3f7a3f' },
    veneno:      { rotulo: 'Veneno',      cor: '#6a7a1f' },
    cansaco:     { rotulo: 'Cansaço',     cor: '#9a6a1a' },
    metamorfose: { rotulo: 'Metamorfose', cor: '#4a5a6a' },
    geral:       { rotulo: 'Geral',       cor: '#6e6256' },
    item:        { rotulo: 'Item',        cor: '#566573' },
  };

  const CONDICOES = [
    { chave:'abalado',       nome:'Abalado',       cat:'medo',
      desc:'Efeito de medo. O personagem sofre –2 em testes de perícia. Se ficar abalado novamente, em vez disso fica apavorado.' },
    { chave:'agarrado',      nome:'Agarrado',      cat:'movimento',
      desc:'Efeito de movimento. O personagem fica desprevenido e imóvel. Sofre –2 em testes de ataque. Só pode atacar com armas leves. Ataques à distância contra um alvo agarrado têm 50% de chance de acertar o alvo errado.' },
    { chave:'alquebrado',    nome:'Alquebrado',    cat:'mental',
      desc:'Efeito mental. O custo em pontos de mana das habilidades e magias do personagem aumenta em +1.' },
    { chave:'apavorado',     nome:'Apavorado',     cat:'medo',
      desc:'Efeito de medo. O personagem sofre –5 em testes de perícia e não pode se aproximar voluntariamente da fonte do medo.' },
    { chave:'atordoado',     nome:'Atordoado',     cat:'mental',
      desc:'Efeito mental. O personagem fica desprevenido e não pode fazer ações.' },
    { chave:'caido',         nome:'Caído',         cat:'geral',
      desc:'O personagem sofre –5 em ataques corpo a corpo. O deslocamento é reduzido a 1,5m. Sofre –5 na Defesa contra ataques corpo a corpo e +5 na Defesa contra ataques à distância (cumulativo com outras condições).' },
    { chave:'cego',          nome:'Cego',          cat:'sentidos',
      desc:'Efeito nos sentidos. O personagem fica desprevenido e lento. Não pode fazer testes de Percepção para observar. Sofre –5 em perícias baseadas em Força ou Destreza. Todos os alvos de seus ataques recebem camuflagem total. Conta como cego em escuridão total, a menos que perceba no escuro.' },
    { chave:'confuso',       nome:'Confuso',       cat:'mental',
      desc:'Efeito mental. Comporta-se de modo aleatório. Role 1d6 no início dos turnos — 1: move-se numa direção (1d8); 2-3: não age, balbucia; 4-5: ataca a criatura mais próxima (ou a si mesmo); 6: a condição termina.' },
    { chave:'debilitado',    nome:'Debilitado',    cat:'geral',
      desc:'O personagem sofre –5 em testes de Força, Destreza e Constituição e de perícias baseadas nesses atributos. Se ficar debilitado novamente, em vez disso fica inconsciente.' },
    { chave:'desprevenido',  nome:'Desprevenido',  cat:'geral',
      desc:'O personagem sofre –5 na Defesa e em Reflexos. Fica desprevenido contra inimigos que não possa perceber.' },
    { chave:'doente',        nome:'Doente',        cat:'metabolismo',
      desc:'Efeito de metabolismo. Repete o teste de Fortitude no início de cada dia: falhando, sofre o efeito da doença naquele dia; passando dois dias seguidos, está curado. Doenças podem ter efeitos progressivos. Contaminação não é cumulativa.' },
    { chave:'emChamas',      nome:'Em Chamas',     cat:'geral',
      desc:'No início dos turnos, o personagem sofre 1d6 pontos de dano de fogo. Pode gastar uma ação padrão para apagar o fogo com as mãos; imersão em água também apaga.' },
    { chave:'enfeiticado',   nome:'Enfeitiçado',   cat:'mental',
      desc:'Efeito mental. Torna-se prestativo com a fonte. Não fica sob controle, mas percebe as palavras e ações dela da maneira mais favorável possível. A fonte recebe +10 em testes de Diplomacia com o personagem.' },
    { chave:'enjoado',       nome:'Enjoado',       cat:'metabolismo',
      desc:'Efeito de metabolismo. Só pode realizar uma ação padrão OU de movimento (não ambas) por rodada. Pode gastar uma ação padrão para investir, mas avança no máximo seu deslocamento (não o dobro).' },
    { chave:'enredado',      nome:'Enredado',      cat:'movimento',
      desc:'Efeito de movimento. O personagem fica lento e vulnerável. Sofre –2 em testes de ataque.' },
    { chave:'envenenado',    nome:'Envenenado',    cat:'veneno',
      desc:'Efeito de veneno. O efeito varia de acordo com o veneno. Perda de vida recorrente por venenos é cumulativa.' },
    { chave:'esmorecido',    nome:'Esmorecido',    cat:'mental',
      desc:'Efeito mental. O personagem sofre –5 em testes de Inteligência, Sabedoria e Carisma e de perícias baseadas nesses atributos.' },
    { chave:'exausto',       nome:'Exausto',       cat:'cansaco',
      desc:'Efeito de cansaço. O personagem fica debilitado, lento e vulnerável. Se ficar exausto novamente, em vez disso fica inconsciente.' },
    { chave:'fascinado',     nome:'Fascinado',     cat:'mental',
      desc:'Efeito mental. Sofre –5 em Percepção. Não pode agir, exceto observar aquilo que o fascinou. Anulada por ações hostis ou se o que o fascinou sair de vista. Tirá-lo desse estado gasta uma ação padrão.' },
    { chave:'fatigado',      nome:'Fatigado',      cat:'cansaco',
      desc:'Efeito de cansaço. O personagem fica fraco e vulnerável. Se ficar fatigado novamente, em vez disso fica exausto.' },
    { chave:'fraco',         nome:'Fraco',         cat:'geral',
      desc:'O personagem sofre –2 em testes de Força, Destreza e Constituição e de perícias baseadas nesses atributos. Se ficar fraco novamente, em vez disso fica debilitado.' },
    { chave:'frustrado',     nome:'Frustrado',     cat:'mental',
      desc:'Efeito mental. Sofre –2 em testes de Inteligência, Sabedoria e Carisma e de perícias baseadas nesses atributos. Se ficar frustrado novamente, em vez disso fica esmorecido.' },
    { chave:'imovel',        nome:'Imóvel',        cat:'movimento',
      desc:'Efeito de movimento. Todas as formas de deslocamento do personagem são reduzidas a 0m.' },
    { chave:'inconsciente',  nome:'Inconsciente',  cat:'geral',
      desc:'O personagem fica indefeso e não pode fazer ações (incluindo reações), mas ainda pode fazer testes naturais do estado, como Constituição para estabilizar sangramento. Acordá-lo gasta uma ação padrão.' },
    { chave:'indefeso',      nome:'Indefeso',      cat:'geral',
      desc:'O personagem fica desprevenido, mas sofre –10 na Defesa. Falha automaticamente em testes de Reflexos. Pode sofrer golpes de misericórdia.' },
    { chave:'lento',         nome:'Lento',         cat:'movimento',
      desc:'Efeito de movimento. Todas as formas de deslocamento são reduzidas à metade (arredonde para baixo ao primeiro incremento de 1,5m). Não pode correr ou fazer investidas.' },
    { chave:'ofuscado',      nome:'Ofuscado',      cat:'sentidos',
      desc:'Efeito nos sentidos. O personagem sofre –2 em testes de ataque e de Percepção.' },
    { chave:'paralisado',    nome:'Paralisado',    cat:'movimento',
      desc:'Efeito de movimento. O personagem fica imóvel e indefeso. Só pode realizar ações puramente mentais.' },
    { chave:'pasmo',         nome:'Pasmo',         cat:'mental',
      desc:'Efeito mental. O personagem não pode fazer ações.' },
    { chave:'petrificado',   nome:'Petrificado',   cat:'metamorfose',
      desc:'Efeito de metamorfose. O personagem fica inconsciente e recebe redução de dano 8.' },
    { chave:'sangrando',     nome:'Sangrando',     cat:'metabolismo',
      desc:'Efeito de metabolismo. No início do turno, faz um teste de Constituição (CD 15): falhando, perde 1d6 pontos de vida e continua sangrando; passando, remove a condição.' },
    { chave:'sobrecarregado',nome:'Sobrecarregado',cat:'movimento',
      desc:'Efeito de movimento. O personagem sofre penalidade de armadura –5. O deslocamento é reduzido em –3m.' },
    { chave:'surdo',         nome:'Surdo',         cat:'sentidos',
      desc:'Efeito nos sentidos. Não pode fazer testes de Percepção para ouvir. Sofre –5 em testes de Iniciativa. É considerado em condição ruim para lançar magias.' },
    { chave:'surpreendido',  nome:'Surpreendido',  cat:'geral',
      desc:'O personagem fica desprevenido e não pode fazer ações.' },
    { chave:'vulneravel',    nome:'Vulnerável',    cat:'geral',
      desc:'O personagem sofre –2 na Defesa.' },
    // ── Condições de ITENS (marcadores; a penalidade fica lembrada no chip) ──
    { chave:'avariado',  nome:'Avariado',  cat:'item',
      desc:'Item avariado: avarias comprometem seu uso. Arma ou ferramenta — –5 nos testes em que é empregada; armadura ou escudo — –5 na Defesa. Cumulativo com outros efeitos. Avariar de novo um item já avariado o destrói. (Marcador: aplique o –5 ao usar o item afetado.)' },
    { chave:'destruido', nome:'Destruído', cat:'item',
      desc:'Item destruído: não pode ser usado e não concede nenhum benefício. Ocorre ao perder todos os PV do item ou por um efeito que imponha a condição. Reparar custa e demora como recriar o item (Tormenta20 p. 121); efeitos que consertam itens também removem a condição.' },
  ];
  const COND_POR_CHAVE = {};
  CONDICOES.forEach(c => { COND_POR_CHAVE[c.chave] = c; });

  // ── TIPOS DE CRIATURA (cada criatura tem UM) ─────────────────────
  const TIPOS_CRIATURA = [
    { chave:'animais', nome:'Animais',
      desc:'Seres vivos sem inteligência suficiente para um idioma (Int –5 ou –4) e sem habilidades sobrenaturais. Um animal inteligente ou com poderes mágicos é considerado um monstro. Muitos têm habilidades naturais como venenos, apêndices adaptados (tentáculos, ferrões, chifres) ou órgãos especializados.' },
    { chave:'construtos', nome:'Construtos',
      desc:'Objetos animados ou criaturas fabricadas por magia ou ciência; normalmente sem inteligência real, programados para certas tarefas. Possuem: visão no escuro; imunidade a cansaço, efeitos de metabolismo e veneno; não recuperam PV por descanso e cura não funciona (mas Ofício/artesão pode ser usada no lugar, com os mesmos efeitos).' },
    { chave:'espiritos', nome:'Espíritos',
      desc:'Seres nativos de outros Planos, com profunda conexão com as energias primais da Criação (elementos; Bem, Mal, Ordem e Caos; aspectos dos deuses). Geralmente possuem visão no escuro, mas isso não é uma característica inerente do tipo.' },
    { chave:'humanoides', nome:'Humanoides',
      desc:'Raças com a mesma anatomia básica dos humanos (cabeça, tronco, dois braços, duas pernas). Todos são inteligentes, com culturas e sociedades próprias. Todo humanoide possui uma raça (humano, anão etc.) ou subtipo (gigante etc.).' },
    { chave:'monstros', nome:'Monstros',
      desc:'Criaturas de anatomia estranha ou com habilidades mágicas — de majestosos dragões a aberrantes lefeu. Muitos têm origem ligada à Tormenta; outros, como dragões e entes, são criações dos deuses.' },
    { chave:'mortosVivos', nome:'Mortos-Vivos',
      desc:'Cadáveres animados por energia negativa. A maioria perde a capacidade de pensar; alguns ficam insanos; poucos conservam a inteligência que tinham em vida. Possuem: visão no escuro; imunidade a cansaço, efeitos de metabolismo, trevas e veneno; sofrem dano de efeitos mágicos de cura de luz (Vontade CD do efeito reduz à metade) e recuperam PV com dano de trevas.' },
  ];
  const TIPO_POR_CHAVE = {};
  TIPOS_CRIATURA.forEach(t => { TIPO_POR_CHAVE[t.chave] = t; });

  // ── HABILIDADES GERAIS (comuns a várias ameaças) ─────────────────
  const HABILIDADES_GERAIS = [
    { chave:'agarrarAprimorado', nome:'Agarrar Aprimorado',
      desc:'Se acertar um ataque com a arma natural especificada, pode fazer a manobra agarrar com ela como ação livre. Enquanto agarra com a arma natural, não pode usá-la para outros ataques. A habilidade pode limitar tipo/tamanho do alvo e ter efeitos adicionais.' },
    { chave:'ataqueFurtivo', nome:'Ataque Furtivo',
      desc:'Desfere ataques furtivos como um ladino. Uma vez por rodada, causa o dano adicional indicado com ataques corpo a corpo (ou à distância em alcance curto) contra alvos desprevenidos ou que esteja flanqueando.' },
    { chave:'bando', nome:'Bando',
      desc:'É um grupo de indivíduos. Se um ataque do bando exceder a Defesa em 10 ou mais, causa o dobro do dano; se errar, ainda causa metade. Imune a manobras e a efeitos que afetam só uma criatura sem causar dano; vulnerável a dano de área. Trespassar permite um ataque adicional contra ele (uma vez por turno).' },
    { chave:'curaAcelerada', nome:'Cura Acelerada',
      desc:'No início do turno, recupera PV iguais ao seu valor de cura acelerada (ex.: cura acelerada 5 = 5 PV). Dano listado após uma barra não é curado (ex.: cura acelerada 10/ácido não recupera dano de ácido). Cura dano, não perda de PV.' },
    { chave:'derrubar', nome:'Derrubar',
      desc:'Se acertar um ataque com a arma especificada, pode fazer a manobra derrubar com ela como ação livre. A habilidade pode limitar tipo/tamanho do alvo e ter efeitos adicionais.' },
    { chave:'doenca', nome:'Doença',
      desc:'Um dos ataques transmite uma doença. Quem sofrer dano do ataque deve passar em Fortitude ou é contaminado. Uma vez contraída, não há efeitos adicionais por ser atingido de novo. (Doenças: T20 p. 318.)' },
    { chave:'engolir', nome:'Engolir',
      desc:'Se começar o turno agarrando uma criatura ao menos uma categoria de tamanho menor, pode fazer um teste de agarrar; vencendo, engole-a. A engolida fica agarrada, cega, com cobertura total contra/para fora e sofre o dano indicado por turno. Escapa vencendo agarrar/Acrobacia ou causando o dano indicado (a ameaça regurgita todos os engolidos, caídos à frente). Em geral só mantém uma criatura engolida por vez.' },
    { chave:'enxame', nome:'Enxame',
      desc:'Aglomerado de seres menores. Pode entrar no espaço de um personagem e, no fim do turno, causa automaticamente o efeito indicado a quem estiver nele. Imune a manobras e a efeitos que afetam só uma criatura sem causar dano; vulnerável a dano de área; sofre apenas metade do dano de armas. Estar dentro dele conta como condição ruim para lançar magias.' },
    { chave:'evasao', nome:'Evasão',
      desc:'Quando sofre um efeito que permite Reflexos para reduzir o dano à metade, não sofre dano algum se passar (dano normal se falhar). Exige liberdade de movimentos — não funciona com armadura pesada ou se estiver imóvel.' },
    { chave:'evasaoAprimorada', nome:'Evasão Aprimorada',
      desc:'Como Evasão, mas, se falhar no teste de Reflexos, sofre apenas metade do dano.' },
    { chave:'familiar', nome:'Familiar',
      desc:'Pode ser invocada como um familiar. (Veja o poder Familiar, T20 p. 38, e o Apêndice A em Ameaças de Arton.)' },
    { chave:'fortificacao', nome:'Fortificação',
      desc:'Tem uma chance (em %) de ignorar o dano adicional de acertos críticos e ataques furtivos. Role 1d100 ao sofrer um; se o resultado for igual ou menor que o valor de fortificação, ignora o dano adicional, como se fosse imune a esse efeito.' },
    { chave:'imunidade', nome:'Imunidade',
      desc:'Imune a um tipo de efeito ou elemento (dano, condição ou habilidade). Não sofre consequência direta, mas ainda pode ser afetada indiretamente. Imunidade a acertos críticos e/ou ataques furtivos os transforma em acertos normais.' },
    { chave:'incorporeo', nome:'Incorpóreo',
      desc:'Não tem corpo físico. Só pode ser afetada por armas e efeitos mágicos ou por criaturas incorpóreas. Atravessa objetos sólidos (mas não os manipula) e tem Força nula.' },
    { chave:'magias', nome:'Magias',
      desc:'Lança magias — a descrição indica nível, classe de conjurador, CD para resistir e limite de PM (sem limite, use o ND). Segue as regras de magia e as da classe. Considere que tem todos os componentes materiais. A lista apresentada é a forma usual de lançá-las; pode lançá-las em outras versões dentro de seu nível de conjurador.' },
    { chave:'maiorQueAMorte', nome:'Maior que a morte',
      desc:'Enquanto tiver ao menos metade dos PV, é imune a habilidades de "morte instantânea" (efeitos que zeram PV instantaneamente, que aprisionam/destroem alma ou corpo etc.). O mestre tem a palavra final sobre o que é morte instantânea. Ainda pode ser reduzida a 0 PV por dano ou perda de vida.' },
    { chave:'naturezaVegetal', nome:'Natureza Vegetal',
      desc:'Vegetal senciente ou com traços vegetais. Imune a atordoamento e metamorfose, mas afetada por efeitos que atingem plantas monstruosas. Em magias sem teste de resistência, tem direito a um teste de Fortitude (CD da magia) para evitar o efeito.' },
    { chave:'parceiro', nome:'Parceiro',
      desc:'Pode ser empregada como um parceiro. (Veja o Apêndice A em Ameaças de Arton.)' },
    { chave:'reducaoDeDano', nome:'Redução de Dano (RD)',
      desc:'Ignora parte do dano que sofre (ex.: RD 5 sofrendo 8 = perde 3 PV). Pode ser contra um ou mais tipos específicos (RD de fogo 10). Tipo listado após uma barra NÃO é reduzido (RD 10/mágico não reduz dano de armas e habilidades mágicas).' },
    { chave:'resistenciaA', nome:'Resistência a…',
      desc:'Recebe um bônus em testes de resistência contra o tipo de efeito especificado (ex.: resistência a magia +2 dá +2 em Fortitude, Reflexos e Vontade contra efeitos mágicos).' },
    { chave:'vulnerabilidadeA', nome:'Vulnerabilidade a…',
      desc:'Sofre +50% de dano ou de perda de vida (conforme apropriado) de um tipo ou característica específicos (ex.: vulnerabilidade a frio: 15 de dano de frio viram 22).' },
  ];
  const HAB_POR_CHAVE = {};
  HABILIDADES_GERAIS.forEach(h => { HAB_POR_CHAVE[h.chave] = h; });

  // ── SENTIDOS (habilidades de percepção — lista própria) ──────────
  const SENTIDOS = [
    { chave:'faro', nome:'Faro',
      desc:'Olfato apurado. Contra inimigos que não possa ver, não fica desprevenida, e camuflagem total lhe causa apenas 20% de chance de falha em alcance curto.' },
    { chave:'percepcaoAsCegas', nome:'Percepção às Cegas',
      desc:'Usa sentidos diferentes da visão (radar, sonar, sensibilidade a vibrações). Efeitos ligados à visão, como escuridão e invisibilidade, não a afetam. Faz testes de Percepção para observar com esses sentidos. Alcance curto, salvo indicação.' },
    { chave:'sensibilidadeALuz', nome:'Sensibilidade a Luz',
      desc:'Suscetível a luz. Quando exposta à luz do sol ou similar, fica ofuscada.' },
    { chave:'visaoNaPenumbra', nome:'Visão na Penumbra',
      desc:'Enxerga em escuridão leve em alcance curto (exceto mágica). Ignora camuflagem leve causada por esse tipo de escuridão (T20 p. 238).' },
    { chave:'visaoNoEscuro', nome:'Visão no Escuro',
      desc:'Enxerga em escuridão total em alcance curto (exceto mágica). Ignora camuflagem total causada por esse tipo de escuridão (T20 p. 238).' },
  ];
  const SENTIDO_POR_CHAVE = {};
  SENTIDOS.forEach(s => { SENTIDO_POR_CHAVE[s.chave] = s; });

  let dados = { sessoes: [] };
  let indiceAberto = false;   // painel "🗺 Índice" de cenas aberto? (efêmero)

  // ── PERSISTÊNCIA ─────────────────────────────────────────────────
  function carregar() {
    try {
      const txt = localStorage.getItem(STORAGE_KEY);
      if (txt) dados = JSON.parse(txt);
    } catch (e) {
      console.warn('[monstros] Não foi possível carregar:', e.message);
    }
    if (!dados || typeof dados !== 'object') dados = {};
    if (!Array.isArray(dados.sessoes)) dados.sessoes = [];
    if (!Array.isArray(dados.log))     dados.log = [];

    // modo de visão: lista (padrão) ou painel com quantas fichas quiser
    if (typeof dados.modoPainel !== 'boolean') dados.modoPainel = false;
    if (!Array.isArray(dados.painel)) dados.painel = [null, null, null];
    dados.painel = dados.painel.map(id => id || null);

    // PALCO AO VIVO do painel: lista de ambientes própria (independente
    // das cenas) e qual sessão está sendo narrada (id ou null = todas).
    if (!Array.isArray(dados.painelAmbientes)) dados.painelAmbientes = [];
    dados.painelAmbientes = normalizarAmbientes(dados.painelAmbientes);
    if (typeof dados.cenaNarrada !== 'string') dados.cenaNarrada = null;
    if (dados.sessaoNarrada !== undefined) delete dados.sessaoNarrada;   // campo antigo (era por sessão)
    // qual campanha está aberta na barra de sub-abas ('' = todas,
    // 'sem' = as sessões que ainda não têm dona)
    if (typeof dados.campanhaAberta !== 'string') dados.campanhaAberta = '';
    if (typeof dados.combateViagem !== 'boolean') dados.combateViagem = false;
    if (typeof dados.combateViagemId !== 'string') dados.combateViagemId = null;   // viagem ligada ao combate

    // garante que toda criatura salva tenha os campos do modelo atual
    // (criaturas antigas não tinham os deslocamentos Escalada/Voo/etc.)
    dados.sessoes.forEach(s => {
      if (!Array.isArray(s.cenas)) s.cenas = [];
      // a campanha da sessão (id da sala). As de antes disto ficam sem
      // dona e aparecem em "Sem campanha" — nada se perde.
      if (typeof s.mesa !== 'string') s.mesa = '';
      //  `encerrada`: o nome da campanha encerrada de onde a sessão veio
      //  (09/12/2026, ver soltarDaCampanha). Só existe em sessão sem campanha.
      if (typeof s.encerrada !== 'string' || !s.encerrada || s.mesa) delete s.encerrada;
      if (typeof s.notas !== 'string') s.notas = '';
      // notasHtml = versão RICA (com grifo) das anotações; notas continua
      // sendo o espelho em texto puro (usado no export .txt). Migração
      // idempotente: nota antiga (só texto) vira HTML escapado uma vez.
      if (typeof s.notasHtml !== 'string') s.notasHtml = esc(s.notas || '');
      // notasMin = anotações minimizadas (viram uma tira de uma linha)
      if (typeof s.notasMin !== 'boolean') s.notasMin = false;
      s.cenas.forEach(c => {
        if (!Array.isArray(c.criaturas)) c.criaturas = [];
        if (typeof c.notas !== 'string') c.notas = '';
        if (typeof c.notasHtml !== 'string') c.notasHtml = esc(c.notas || '');
        if (typeof c.notasMin !== 'boolean') c.notasMin = false;
        c.criaturas.forEach(normalizarCriatura);
        if (!Array.isArray(c.perigos)) c.perigos = [];
        c.perigos.forEach(normalizarPerigo);
        c.ambientes = normalizarAmbientes(c.ambientes);
        normalizarMasmorra(c);
        if (c.capangas != null && !Array.isArray(c.capangas)) delete c.capangas;   // 🐾 37d
      });
    });
    jaCarregou = true;
  }
  // O 1º carregar() acontece no init (DOMContentLoaded, mais abaixo). Até
  // lá, `dados` é só o esqueleto — e quem pede redesenho antes disso espera.
  let jaCarregou = false;

  const MAX_LOG = 15;   // nº máximo de rolagens guardadas no log

  let _saveTimer = null;
  let _sujo = false;   // esta aba tem edição ainda não gravada? (ver GA_SyncAbas)
  function _gravar() {
    if (window.GA_guardar(STORAGE_KEY, JSON.stringify(dados))) _sujo = false;
    avisarLuta();     // 🦉 o Owlbear refaz o resumo da luta
  }
  // gravação adiada — evita escrever no disco a cada tecla digitada
  function salvar() {
    _sujo = true;
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(_gravar, 250);
  }
  // gravação imediata — usada ao sair/fechar a página e por ações que
  // precisam persistir na hora (não é adiável). Grava sempre; o guard de
  // "não atropelar" fica nos handlers de fechar/esconder a aba, abaixo.
  function salvarAgora() {
    clearTimeout(_saveTimer);
    _gravar();
  }

  // ── AUXILIARES ───────────────────────────────────────────────────
  function uid(p) {
    return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  const esc = window.GA_esc;

  // ── ESTILOS DE GRIFO ─────────────────────────────────────────────
  // Cores de destaque + a "caixa de leitura" (boxed). A lista mora no
  // script.js (window.GA_GRIFOS) porque hoje é compartilhada com as outras
  // abas; aqui ficam só os apelidos. Cada grifo envolve a seleção num
  // <span class="…">; "Remover" desembrulha qualquer um deles.
  const GRIFOS = window.GA_GRIFOS;
  // todas as classes que "Remover grifo" deve desembrulhar
  const GRIFO_SELETOR = window.GA_GRIFO_SELETOR;

  // ── FÁBRICAS DE DADOS ────────────────────────────────────────────
  function novaCriatura() {
    const stats = {};
    STATS.forEach(s => { stats[s.chave] = { padrao: '', atual: '' }; });
    return {
      id: uid('cr'), aberto: true,
      nome: '', tipoTamanho: '', tags: '',
      nd: '', descricao: '',
      iniciativaCombate: '',
      papel: 'lacaio', statusMorte: null,
      critTipo: 'corte', critMult: 'x2', critLocal: '', ultimoCritico: null,
      condicoesAtivas: [],
      tipoCriatura: '', habilidades: [], sentidos: [], poderesTormenta: [],
      distincoes: [], distincoesAtivos: [],
      devoto: '',
      stats: stats,
      montaria: { chave: '', nivel: 'iniciante' },
      condicoes: '', ataques: '', atributos: '', pericias: '', equipamento: '', recompensas: '',
      // uma caixa por atributo (ver ATRS_CRIATURA); `atributos` acima é o
      // espelho em texto, refeito a partir delas. `atrsObs` é o que o
      // mestre escreveu na linha além dos seis pares — some da grade,
      // mas volta no espelho (nada que ele digitou se perde).
      atrs: atrsVazios(), atrsObs: '',
      // bloco de magias (só aparece quando o mestre liga)
      magiasAtivo: false, magiasCab: '', magias: '',
      // o endereço de uma imagem do bicho: miniatura no cabeçalho e
      // imagem grande no 📖 Ler. Só o endereço — nada é baixado nem
      // guardado aqui, e sem endereço nada disso aparece.
      retrato: '',
      // espelhos em HTML das caixas ricas (ver RICOS_CRIATURA)
      tagsHtml: '', condicoesHtml: '', recompensasHtml: '', descricaoHtml: '', magiasHtml: '',
    };
  }
  function novaCena(n)   { return { id: uid('c'), aberto: true, nome: 'Cena ' + n, notas: '', notasHtml: '', notasMin: false, criaturas: [], perigos: [], ambientes: [], masmorra: novaMasmorra() }; }
  function novaSessao(n) { return { id: uid('s'), aberto: true, nome: 'Sessão ' + n, notas: '', notasHtml: '', notasMin: false, cenas: [] }; }

  // ── COMBATES POR CAMPANHA ────────────────────────────────────────
  //  Cada sessão pertence a uma campanha — o id da sala da aba 🎲 Mesa.
  //  É tudo LOCAL: o combate que o mestre prepara continua sendo dele e
  //  deste navegador; a campanha aqui é só a etiqueta que separa as
  //  mesas que ele mestra, para não misturar duas na mesma tela.
  function campanhasConhecidas() {
    const mapa = {};
    try {
      const minhas = window.GA_Mesa ? window.GA_Mesa.minhasMesas() : {};
      Object.keys(minhas).forEach(id => { mapa[id] = minhas[id] || id; });
    } catch (e) {}
    // uma sessão pode apontar para uma campanha que ESTE navegador não
    // conhece (backup restaurado de outro aparelho): entra pelo id mesmo,
    // senão ela sumiria da barra e a sessão ficaria inalcançável
    dados.sessoes.forEach(s => { if (s.mesa && !mapa[s.mesa]) mapa[s.mesa] = s.mesa; });
    return mapa;
  }
  function quantasSem() { return dados.sessoes.filter(s => !s.mesa).length; }

  // Devolve {s, si} com o índice ORIGINAL: todo data-s do HTML aponta
  // para dados.sessoes, então filtrar não pode renumerar nada.
  function sessoesVisiveis() {
    const f = dados.campanhaAberta || '';
    const lista = [];
    dados.sessoes.forEach((s, si) => {
      if (f === '' || (f === 'sem' ? !s.mesa : s.mesa === f)) lista.push({ s: s, si: si });
    });
    return lista;
  }

  function construirAbasCampanha() {
    const camps = campanhasConhecidas();
    const ids = Object.keys(camps);
    if (!ids.length) return '';        // sem campanha nenhuma, a barra não teria o que dizer
    const f = dados.campanhaAberta || '';
    const aba = (valor, rotulo, qtd) =>
      `<button class="mz-camp-aba ${f === valor ? 'mz-camp-aba--ativa' : ''}" data-acao="aba-campanha"
               data-camp="${esc(valor)}">${esc(rotulo)}<span class="mz-camp-cont">${qtd}</span></button>`;
    let html = aba('', 'Todas', dados.sessoes.length);
    ids.forEach(id => { html += aba(id, camps[id], dados.sessoes.filter(x => x.mesa === id).length); });
    if (quantasSem()) html += aba('sem', 'Sem campanha', quantasSem());
    return `<div class="mz-camp-abas">${html}</div>`;
  }

  // ── DUPLICAR SESSÃO / CENA ───────────────────────────────────────
  // Cópia INDEPENDENTE: clona tudo (notas, ambientes, masmorra, fichas)
  // e troca todos os ids. Id novo = a cópia não herda o pino do painel
  // de combate nem o rótulo de "cena narrada" da original.
  function clonarCena(c) {
    const copia = JSON.parse(JSON.stringify(c));
    copia.id = uid('c');
    copia.aberto = true;
    //  🐾 (37d) os capangas apontam para linhas da Iniciativa: na cópia, o 🧹
    //  dela tiraria os da cena de verdade. E as marcas de uso (⟳ 37c) são da
    //  luta que está acontecendo, não da cena copiada.
    delete copia.capangas;
    const novoId = {};
    (Array.isArray(copia.criaturas) ? copia.criaturas : []).forEach(cr => {
      const velho = cr.id;
      cr.id = uid('cr'); delete cr.usos; normalizarCriatura(cr);
      novoId[velho] = cr.id;
    });
    //  🐾 (37e) o reforço da cópia é chamado pela CÓPIA de quem chamou (o elo
    //  de antes apontaria para a cena original), e a chegada fica para trás
    (Array.isArray(copia.criaturas) ? copia.criaturas : []).forEach(cr => {
      if (cr.reforco) { cr.reforco.deId = novoId[cr.reforco.deId] || ''; cr.reforco.rodada = 0; }
    });
    (Array.isArray(copia.perigos) ? copia.perigos : []).forEach(pg => {
      pg.id = uid('pg'); normalizarPerigo(pg);
    });
    copia.ambientes = normalizarAmbientes(copia.ambientes);
    normalizarMasmorra(copia);
    return copia;
  }
  function clonarSessao(s) {
    const copia = JSON.parse(JSON.stringify(s));
    copia.id = uid('s');
    copia.aberto = true;
    copia.cenas = (Array.isArray(s.cenas) ? s.cenas : []).map(clonarCena);
    return copia;
  }
  // "Cena 3" → "Cena 3 (cópia)" → "Cena 3 (cópia 2)" → …
  function nomeCopia(nome) {
    const base = String(nome || '').trim();
    const m = base.match(/^(.*?)\s*\(cópia(?:\s+(\d+))?\)$/);
    if (m) return `${m[1]} (cópia ${(parseInt(m[2], 10) || 1) + 1})`;
    return (base || 'Sem nome') + ' (cópia)';
  }

  // Masmorra ("Dungeon?") da cena — estado das ferramentas de exploração
  // (T20 p. 263 + Heróis de Arton; regras em window.GA_MASMORRA).
  function novaMasmorra() {
    return {
      ativo: false, aberto: true,
      barulho: 'padrao',                    // categoria → dado de encontro
      segmentos: 0, avisoCena: false,       // relógio: 6 segmentos = 1 cena
      aberturas: 0, barricada: false, guardas: 0,   // controles do descanso
      ultimoEncontro: null, ultimoDescanso: null, ultimaIdeia: null,
    };
  }
  const MAS_BARULHOS = ['silencioso', 'padrao', 'barulhento', 'estrondoso'];
  // Completa/valida a masmorra de uma cena (cenas antigas não tinham o campo;
  // backups importados podem trazer qualquer coisa). Idempotente.
  function normalizarMasmorra(c) {
    if (!c.masmorra || typeof c.masmorra !== 'object') { c.masmorra = novaMasmorra(); return; }
    const m = c.masmorra;
    m.ativo  = m.ativo === true;
    m.aberto = m.aberto !== false;
    if (MAS_BARULHOS.indexOf(m.barulho) < 0) m.barulho = 'padrao';
    m.segmentos = Math.max(0, parseInt(m.segmentos, 10) || 0);
    m.avisoCena = m.avisoCena === true;
    m.aberturas = Math.min(4, Math.max(0, parseInt(m.aberturas, 10) || 0));
    m.barricada = m.barricada === true;
    // guardas sem teto baixo: 10 heróis, NPCs e parceiros também vigiam
    // (o dado trava no topo da escada de qualquer forma)
    m.guardas   = Math.min(99, Math.max(0, parseInt(m.guardas, 10) || 0));
    ['ultimoEncontro', 'ultimoDescanso', 'ultimaIdeia'].forEach(k => {
      if (!m[k] || typeof m[k] !== 'object') m[k] = null;
    });
  }
  function masmorraDe(c) { normalizarMasmorra(c); return c.masmorra; }

  // Perigo complexo — montado a partir de uma entrada da biblioteca
  // (window.PERIGOS_COMPLEXOS) ou em branco. Os campos efeito/acoes são
  // HTML (caixas de texto rico, com grifo); os demais são texto simples.
  function novoPerigo(def) {
    return {
      id: uid('pg'), aberto: true, painelAberto: true,
      nome:      def ? (def.nome || '')      : '',
      nd:        def ? (def.nd || '')        : '',
      fonte:     def ? (def.fonte || '')     : '',
      objetivo:  def ? (def.objetivo || '')  : '',
      efeito:    def ? _txtParaHtml(def.efeito || '') : '',
      acoes:     def ? _txtParaHtml(def.acoes || '')  : '',
      descricao: def ? (def.descricao || '') : '',
    };
  }

  // Completa uma criatura carregada com quaisquer campos que faltem,
  // para que dados antigos continuem funcionando após mudanças no modelo.
  function normalizarCriatura(cr) {
    if (!cr.id) cr.id = uid('cr');
    if (!cr.stats || typeof cr.stats !== 'object') cr.stats = {};
    STATS.forEach(s => {
      const v = cr.stats[s.chave];
      if (!v || typeof v !== 'object') cr.stats[s.chave] = { padrao: '', atual: '' };
    });
    if (cr.iniciativaCombate == null) cr.iniciativaCombate = '';
    if (typeof cr.retrato !== 'string') cr.retrato = '';
    if (['lacaio', 'solo', 'especial'].indexOf(cr.papel) < 0) cr.papel = 'lacaio';
    cr.statusMorte = (cr.statusMorte && typeof cr.statusMorte === 'object')
      ? { vivo: !!cr.statusMorte.vivo, detalhe: String(cr.statusMorte.detalhe || '') } : null;
    if (cr.reforco != null && (typeof cr.reforco !== 'object' || Array.isArray(cr.reforco))) delete cr.reforco;   // 🐾 37e
    // rolador de críticos (efeitos & falhas)
    const _CR = window.GA_CRITICOS;
    if (!_CR || !_CR.TABELA[cr.critTipo]) cr.critTipo = 'corte';
    if (!_CR || !(cr.critMult in _CR.SEV_MOD)) cr.critMult = 'x2';
    if (cr.critLocal !== '' && !(_CR && _CR.LOCAL_ROT[cr.critLocal])) cr.critLocal = '';
    if (cr.ultimoCritico && typeof cr.ultimoCritico !== 'object') cr.ultimoCritico = null;
    if (!cr.ultimoCritico) cr.ultimoCritico = null;
    if (typeof cr.nd !== 'string') cr.nd = '';
    if (typeof cr.descricao !== 'string') cr.descricao = '';
    if (typeof cr.equipamento !== 'string') cr.equipamento = '';
    // ── atributos: da linha de texto para as seis caixas ──────────
    // Idempotente, e é por aqui que passam as fichas dos livros (679 das
    // 680 trazem a linha completa; o Rival Espelho não tem atributos no
    // livro e fica com as caixas em branco). Migra uma vez e, dali em
    // diante, quem manda são as caixas — `cr.atributos` é só o espelho.
    if (typeof cr.atributos !== 'string') cr.atributos = '';
    if (!cr.atrs || typeof cr.atrs !== 'object') cr.atrs = atrsVazios();
    const _vazia = ATRS_CRIATURA.every(a => String(cr.atrs[a.k] || '').trim() === '');
    if (_vazia && cr.atributos.trim()) {
      const lidos = lerLinhaAtributos(cr.atributos);
      ATRS_CRIATURA.forEach(a => { cr.atrs[a.k] = lidos[a.k] != null ? lidos[a.k] : ''; });
      if (typeof cr.atrsObs !== 'string') cr.atrsObs = restoLinhaAtributos(cr.atributos);
    }
    ATRS_CRIATURA.forEach(a => {
      if (typeof cr.atrs[a.k] !== 'string') cr.atrs[a.k] = String(cr.atrs[a.k] == null ? '' : cr.atrs[a.k]);
    });
    if (typeof cr.atrsObs !== 'string') cr.atrsObs = '';
    cr.atributos = linhaAtributos(cr);
    // Migração única; as quebras editadas depois são preservadas ao recarregar.
    if (typeof cr.ataques !== 'string') cr.ataques = '';

    if (!Array.isArray(cr.condicoesAtivas)) cr.condicoesAtivas = [];
    if (typeof cr.tipoCriatura !== 'string') cr.tipoCriatura = '';
    if (!Array.isArray(cr.habilidades)) cr.habilidades = [];
    if (!Array.isArray(cr.sentidos)) cr.sentidos = [];
    // poderes da Tormenta (chaves de GA_TORMENTA) — o bloco soma sozinho
    if (!Array.isArray(cr.poderesTormenta)) cr.poderesTormenta = [];
    // poderes de distinção (ids de GA_PODERES) + quais dos condicionais
    // (ataque/dano) estão ligados — ver construirBlocoDistincoes.
    if (!Array.isArray(cr.distincoes)) cr.distincoes = [];
    if (!Array.isArray(cr.distincoesAtivos)) cr.distincoesAtivos = [];
    aplicarBloqueiosImunidade(cr);
    cr.fundamentalista = cr.fundamentalista === true;        // ⛓ ver js/devocao.js
    if (typeof cr.dogma !== 'string') cr.dogma = '';
    if (typeof cr.devoto !== 'string') cr.devoto = '';   // chave do deus (GA_DEVOTOS)
    // bloco de magias: interruptor + linha de cabeçalho do livro
    // ("Como um clérigo de 9º nível, CD 30"). O texto em si é caixa rica.
    if (typeof cr.magiasAtivo !== 'boolean') cr.magiasAtivo = false;
    if (typeof cr.magiasCab !== 'string') cr.magiasCab = '';
    // caixas ricas: espelho HTML + texto puro. Idempotente — fichas antigas
    // (só texto) ganham o HTML na primeira abertura; fichas importadas do
    // livro também passam por aqui antes de entrar na cena.
    RICOS_CRIATURA.forEach(k => {
      const h = k + 'Html';
      if (typeof cr[k] !== 'string') cr[k] = '';
      if (typeof cr[h] === 'string' && cr[h] !== '') cr[h] = window.GA_limparHtml(cr[h]);
      else cr[h] = window.GA_nl2br(cr[k]);
    });
    if (!cr.espacamentoHabilidadesV2) {
      cr.ataques = umaLinhaPorHabilidade(cr.ataques);
      cr.magiasHtml = umaLinhaPorHabilidade(cr.magiasHtml);
      cr.espacamentoHabilidadesV2 = true;
    }
    separarHabilidadesDasMagias(cr);
    // montaria opcional da criatura (com nível de parceiro)
    if (!cr.montaria || typeof cr.montaria !== 'object') cr.montaria = { chave: '', nivel: 'iniciante' };
    if (typeof cr.montaria.chave !== 'string') cr.montaria.chave = '';
    if (['iniciante', 'veterano', 'mestre'].indexOf(cr.montaria.nivel) < 0) cr.montaria.nivel = 'iniciante';
    // migração: sentidos que antes ficavam na lista de habilidades
    SENTIDOS.forEach(s => {
      const i = cr.habilidades.indexOf(s.chave);
      if (i >= 0) {
        cr.habilidades.splice(i, 1);
        if (cr.sentidos.indexOf(s.chave) < 0) cr.sentidos.push(s.chave);
      }
    });
  }

  // Completa um perigo carregado com quaisquer campos que faltem.
  function normalizarPerigo(pg) {
    if (!pg.id) pg.id = uid('pg');
    ['nome','nd','fonte','objetivo','efeito','acoes','descricao'].forEach(k => {
      if (typeof pg[k] !== 'string') pg[k] = '';
    });
    if (typeof pg.aberto !== 'boolean') pg.aberto = true;
  }

  // ── LOCALIZAÇÃO POR ÍNDICES (data-s / data-c / data-cr / data-pg) ─
  function pegarSessao(el)  { return dados.sessoes[+el.dataset.s]; }
  function pegarCena(el)    { return pegarSessao(el).cenas[+el.dataset.c]; }
  function pegarCriatura(el){ return pegarCena(el).criaturas[+el.dataset.cr]; }
  function pegarPerigo(el)  { return pegarCena(el).perigos[+el.dataset.pg]; }

  // Salva uma caixa de texto rico (contenteditable) — funciona tanto
  // para a caixa de ataques da criatura quanto para efeito/ações do perigo.
  function salvarRich(editor) {
    const campo = editor.dataset.campo;
    if (!campo) return;
    // anotações de sessão/cena: guardam HTML (notasHtml) + espelho puro (notas)
    if (campo === 'notas-sessao' || campo === 'notas-cena') {
      const owner = (campo === 'notas-sessao') ? pegarSessao(editor) : pegarCena(editor);
      owner.notasHtml = editor.innerHTML;
      owner.notas = htmlParaTexto(editor.innerHTML);
      salvar(); return;
    }
    const owner = (editor.dataset.pg != null) ? pegarPerigo(editor) : pegarCriatura(editor);
    if (!owner) return;
    // caixas ricas da criatura: HTML no espelho + texto puro no campo antigo
    if (editor.dataset.pg == null && RICOS_CRIATURA.indexOf(campo) >= 0) {
      owner[campo + 'Html'] = editor.innerHTML;
      owner[campo] = htmlParaTexto(editor.innerHTML);
      salvar(); return;
    }
    owner[campo] = editor.innerHTML; salvar();
  }

  // Fixa/solta uma ficha (criatura ou perigo) no painel de combate, por id.
  function _alternarFixado(id) {
    const i = dados.painel.indexOf(id);
    if (i >= 0) {
      dados.painel[i] = null;            // já estava fixada → solta
    } else {
      const livre = dados.painel.indexOf(null);
      if (livre >= 0) dados.painel[livre] = id;
      else dados.painel.push(id);        // sem quadrado livre → abre mais um
    }
  }

  // ── AMBIENTES DA CENA (terreno/clima/perigos ativos) ─────────────
  // Biblioteca unificada a partir de window.PERIGOS_REFERENCIA e
  // window.PERIGOS_COMPLEXOS. Cada ambiente é identificado por uma
  // "key": 'ref|<cat>|<nome>' ou 'pg|<chave>'. A cena guarda só as keys.
  const AMB_CORES = {
    ambientais: '#5c1a04', clima: '#2f6f9e', terrenos: '#6e5a1a',
    armadilhas: '#6e3a1a', doencas: '#3f7a3f', maldicoes: '#5a2a6a',
    tormenta: '#8b1020', ermos: '#3a5a3a', complexos: '#8b2c0a',
    livre: '#4a3f6b',
  };
  function corDaCatAmb(cat) { return AMB_CORES[cat] || '#6e6256'; }

  let _ambLib = null, _ambMap = null;
  function ambienteLib() {
    if (_ambLib) return _ambLib;
    _ambLib = []; _ambMap = {};
    const REF = window.PERIGOS_REFERENCIA;
    const catInfo = {};
    if (REF && Array.isArray(REF.categorias)) REF.categorias.forEach(c => { catInfo[c.chave] = c; });
    if (REF && Array.isArray(REF.entradas)) {
      REF.entradas.forEach(e => {
        const ci = catInfo[e.cat] || { nome: e.cat, icone: '' };
        const item = { key: 'ref|' + e.cat + '|' + e.nome, kind: 'ref', cat: e.cat,
                       catNome: ci.nome, icone: ci.icone || '', nome: e.nome, nd: e.nd || '', corpo: e.texto || '' };
        _ambLib.push(item); _ambMap[item.key] = item;
      });
    }
    if (Array.isArray(window.PERIGOS_COMPLEXOS)) {
      window.PERIGOS_COMPLEXOS.forEach(d => {
        let corpo = '';
        if (d.descricao) corpo += d.descricao + '\n\n';
        if (d.objetivo)  corpo += 'Objetivo: ' + d.objetivo + '\n\n';
        if (d.efeito)    corpo += 'Efeito:\n' + d.efeito + '\n\n';
        if (d.acoes)     corpo += 'Ações:\n' + d.acoes;
        const item = { key: 'pg|' + d.chave, kind: 'pg', cat: 'complexos',
                       catNome: 'Perigo Complexo', icone: '⚠', nome: d.nome, nd: d.nd || '', corpo: corpo.trim() };
        _ambLib.push(item); _ambMap[item.key] = item;
      });
    }
    return _ambLib;
  }
  function ambientePorKey(key) { ambienteLib(); return _ambMap[key] || null; }

  // ── AMBIENTE "OUTROS" (escrito pelo mestre) ──────────────────────
  // Não sai da biblioteca: a própria instância guarda título e texto
  // (key 'livre|<id>', única por instância — dá para pendurar vários na
  // mesma cena, ex.: "Magias permanentes na cena" + "Regra da casa").
  const AMB_LIVRE = 'livre|';
  function ehAmbienteLivre(key) { return String(key || '').indexOf(AMB_LIVRE) === 0; }
  function novoAmbienteLivre() { return { key: AMB_LIVRE + uid('amb'), titulo: '', nota: '' }; }

  // Item de exibição de uma instância — da biblioteca ou "Outros".
  function ambienteDeInstancia(a) {
    if (!a) return null;
    if (!ehAmbienteLivre(a.key)) return ambientePorKey(a.key);
    return {
      key: a.key, kind: 'livre', cat: 'livre', catNome: 'Outros', icone: '✒',
      nome: (a.titulo || '').trim() || 'sem título', nd: '', corpo: '',
    };
  }

  // Normaliza o array de ambientes de uma cena para [{ key, nota }].
  // Aceita o formato antigo (array de strings/keys) e converte.
  // Os "Outros" carregam também o título escrito pelo mestre.
  function normalizarAmbientes(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(a => {
      if (typeof a === 'string') return { key: a, nota: '' };
      if (a && typeof a === 'object' && typeof a.key === 'string') {
        const inst = { key: a.key, nota: typeof a.nota === 'string' ? a.nota : '' };
        if (ehAmbienteLivre(a.key)) inst.titulo = typeof a.titulo === 'string' ? a.titulo : '';
        return inst;
      }
      return null;
    }).filter(Boolean);
  }

  // Procura a primeira nota personalizada salva para uma key (qualquer cena).
  function notaAmbienteGlobal(key) {
    for (const s of dados.sessoes) {
      for (const c of (s.cenas || [])) {
        const inst = (c.ambientes || []).find(a => a && a.key === key && a.nota);
        if (inst) return inst.nota;
      }
    }
    return '';
  }

  // Ambientes (cópia {key,nota}) de uma cena específica — é o que o painel
  // oferece "trazer para o jogo" (cenas diferentes têm ambientes diferentes).
  function ambientesDaCena(si, ci) {
    const c = dados.sessoes[si] && dados.sessoes[si].cenas[ci];
    if (!c) return [];
    return (c.ambientes || []).map(a => {
      const copia = { key: a.key, nota: a.nota || '' };
      if (ehAmbienteLivre(a.key)) copia.titulo = a.titulo || '';
      return copia;
    });
  }

  // Localiza a cena narrada (por id) → { si, ci } ou null.
  function cenaNarradaRef() {
    if (!dados.cenaNarrada) return null;
    for (let si = 0; si < dados.sessoes.length; si++) {
      const ci = dados.sessoes[si].cenas.findIndex(c => c.id === dados.cenaNarrada);
      if (ci >= 0) return { si: si, ci: ci };
    }
    return null;
  }

  // Array de ambientes de um alvo: o painel (lista própria) ou uma cena.
  function _ambArrDe(alvo) {
    if (!alvo) return null;
    if (alvo.tipo === 'painel') {
      if (!Array.isArray(dados.painelAmbientes)) dados.painelAmbientes = [];
      return dados.painelAmbientes;
    }
    const cena = dados.sessoes[alvo.s].cenas[alvo.c];
    if (!Array.isArray(cena.ambientes)) cena.ambientes = [];
    return cena.ambientes;
  }

  // ── BALANCEADOR DE ENCONTRO — HTML e religação ───────────────────
  function encontroHTML() {
    const opcoesND = ENC_ND_LISTA.map(nd =>
      `<option value="${nd}">ND ${nd}</option>`).join('');
    return `
      <details class="mz-enc" id="mzEnc" ${enc.aberto ? 'open' : ''}>
        <summary class="mz-enc-cab">🎯 Balancear Encontro</summary>
        <div class="mz-enc-corpo">
          <p class="mz-enc-dica">Regra de "Construindo Combates" (Tormenta20, p. 282): uma
            criatura de ND igual ao nível do grupo é um desafio justo para 4 personagens.
            Isto aqui só aplica a conta do livro — o julgamento de cada mesa continua sendo seu.</p>

          <div class="mz-enc-linha">
            <label class="mz-enc-campo">Nível do grupo
              <input type="number" id="mzEncNivel" min="1" max="20" value="${enc.nivel}">
            </label>
            <label class="mz-enc-campo">Jogadores
              <input type="number" id="mzEncJog" min="1" max="8" value="${enc.jogadores}">
            </label>
            <label class="mz-enc-campo mz-enc-campo--larga">Ajuste pelo ritmo do dia
              <select id="mzEncAjuste">
                <option value="0"  ${enc.ajuste === 0  ? 'selected' : ''}>Padrão (1 ou 2 combates no dia)</option>
                <option value="1"  ${enc.ajuste === 1  ? 'selected' : ''}>+1 ND — só este combate no dia</option>
                <option value="2"  ${enc.ajuste === 2  ? 'selected' : ''}>+2 ND — só este combate, e difícil</option>
                <option value="-1" ${enc.ajuste === -1 ? 'selected' : ''}>−1 ND — muitos combates no dia</option>
                <option value="-2" ${enc.ajuste === -2 ? 'selected' : ''}>−2 ND — maratona de combates</option>
              </select>
            </label>
          </div>
          <p id="mzEncAlvo" class="mz-enc-alvo"></p>

          <div class="mz-enc-linhas-cab">
            <strong>Inimigos deste combate</strong>
            <button type="button" id="mzEncAdd" class="mz-enc-add">＋ adicionar grupo</button>
          </div>
          <div id="mzEncLinhas"></div>
          <div id="mzEncResultado" class="mz-enc-resultado"></div>
        </div>
      </details>`;
  }

  function encontroAtualizar() {
    const cont = document.getElementById('monstros-content');
    if (!cont) return;
    const elLinhas = cont.querySelector('#mzEncLinhas');
    const elAlvo   = cont.querySelector('#mzEncAlvo');
    const elRes    = cont.querySelector('#mzEncResultado');
    if (!elLinhas || !elAlvo || !elRes) return;

    const alvoND = enc.nivel + enc.ajuste;
    let notaJog = 'o alvo acima já é para o seu grupo.';
    if (enc.jogadores < 4) notaJog = 'com menos de 4 jogadores, prefira um ND um pouco MENOR que o alvo (o livro não dá um número exato — é julgamento de mesa).';
    if (enc.jogadores > 4) notaJog = 'com mais de 4 jogadores, prefira um ND um pouco MAIOR que o alvo (o livro não dá um número exato — é julgamento de mesa).';
    elAlvo.innerHTML = `<strong>Alvo equilibrado: ND ${encNDTexto(alvoND)}.</strong> ${notaJog}`;

    elLinhas.innerHTML = enc.linhas.map((l, i) => `
      <div class="mz-enc-grupo" data-i="${i}">
        <select class="mz-enc-nd" data-i="${i}">${ENC_ND_LISTA.map(nd =>
          `<option value="${nd}" ${l.nd === nd ? 'selected' : ''}>ND ${nd}</option>`).join('')}</select>
        <span class="mz-enc-x">×</span>
        <input type="number" class="mz-enc-qtd" data-i="${i}" min="1" max="30" value="${l.qtd}">
        ${enc.linhas.length > 1 ? `<button type="button" class="mz-enc-rm" data-i="${i}" title="Remover este grupo" aria-label="Remover este grupo">✕</button>` : ''}
      </div>`).join('');

    elRes.innerHTML = enc.linhas.map(l => {
      const ndNum = encNDNum(l.nd);
      const combND = encNDCombate(ndNum, l.qtd);
      const delta = combND - alvoND;
      let veredito;
      if (Math.abs(delta) < 0.26) veredito = 'equilibrado — igual ao alvo';
      else if (delta > 0) veredito = `+${encNDTexto(delta)} acima do alvo (mais difícil)`;
      else veredito = `−${encNDTexto(-delta)} abaixo do alvo (mais fácil)`;
      const avisoQtd = l.qtd > 10
        ? ' ⚠ mais de dez nesta mesma rodada deixa o combate lento (p. 283) — considere dividir a cena.'
        : '';
      return `<p class="mz-enc-linha-res">${l.qtd}× ND ${l.nd} → <strong>ND ${encNDTexto(combND)}</strong> de combate — ${veredito}.${avisoQtd}</p>`;
    }).join('') + (enc.linhas.length > 1
      ? '<p class="mz-enc-nota">O livro não dá uma fórmula para somar grupos de NDs diferentes num único número — compare cada grupo com o alvo e use o olho de mestre para a cena completa.</p>'
      : '');
  }

  function ligarEncontro() {
    const cont = document.getElementById('monstros-content');
    if (!cont) return;
    const det = cont.querySelector('#mzEnc');
    if (!det) return;
    det.addEventListener('toggle', () => { enc.aberto = det.open; });

    cont.querySelector('#mzEncNivel').addEventListener('input', e => {
      enc.nivel = Math.max(1, +e.target.value || 1); encontroAtualizar();
    });
    cont.querySelector('#mzEncJog').addEventListener('input', e => {
      enc.jogadores = Math.max(1, +e.target.value || 1); encontroAtualizar();
    });
    cont.querySelector('#mzEncAjuste').addEventListener('change', e => {
      enc.ajuste = +e.target.value; encontroAtualizar();
    });
    cont.querySelector('#mzEncAdd').addEventListener('click', () => {
      enc.linhas.push({ nd: '1', qtd: 1 }); encontroAtualizar();
    });
    cont.querySelector('#mzEncLinhas').addEventListener('change', e => {
      const i = +e.target.dataset.i;
      if (Number.isNaN(i) || !enc.linhas[i]) return;
      if (e.target.classList.contains('mz-enc-nd'))  enc.linhas[i].nd  = e.target.value;
      if (e.target.classList.contains('mz-enc-qtd')) enc.linhas[i].qtd = Math.max(1, +e.target.value || 1);
      encontroAtualizar();
    });
    cont.querySelector('#mzEncLinhas').addEventListener('click', e => {
      const btn = e.target.closest('.mz-enc-rm');
      if (!btn) return;
      const i = +btn.dataset.i;
      enc.linhas.splice(i, 1);
      encontroAtualizar();
    });

    encontroAtualizar();
  }

  // ═══════════════════════════════════════════════════════════════
  //  RENDERIZAÇÃO
  // ═══════════════════════════════════════════════════════════════
  function render() {
    const cont = document.getElementById('monstros-content');
    if (!cont) return;

    // no modo painel a página fica mais larga (3 fichas lado a lado)
    const secao = document.getElementById('monstros');
    if (secao) secao.classList.toggle('mz-modo-painel', !!dados.modoPainel);

    let html = `
      <div class="mz-cabecalho">
        <h1>Bestiário do Mestre</h1>
        <p class="mz-subtitulo">Sessões, cenas e criaturas — tudo salvo neste navegador</p>
        <div class="mz-backup">
          <button class="mz-backup-btn" data-acao="exportar-json"
                  title="Salvar um arquivo .json com TUDO — reimporte para restaurar (ex.: ao limpar o navegador)">⬇ Backup (.json)</button>
          <button class="mz-backup-btn" data-acao="exportar-txt"
                  title="Exportar um .txt legível do bestiário para ler ou imprimir">⬇ Exportar texto (.txt)</button>
          <button class="mz-backup-btn mz-backup-btn--imp" data-acao="importar-backup"
                  title="Carregar um backup .json — restaura sessões, cenas e criaturas nos devidos lugares">⬆ Importar backup</button>
          <input type="file" id="mzImportFile" accept=".json,application/json" aria-label="Arquivo .json do bestiário para importar" hidden>
        </div>
      </div>`;

    html += encontroHTML();

    const qtdFixadas = dados.painel.filter(Boolean).length;
    const cenaInfo = idsDaCenaAtual();
    const cenaToda = cenaInfo.ids.length && cenaInfo.ids.every(id => dados.painel.indexOf(id) >= 0);
    html += `
      <div class="mz-visao">
        <button class="mz-visao-btn ${dados.modoPainel ? 'mz-visao-btn--ativo' : ''}" data-acao="alternar-visao">
          ${dados.modoPainel ? '☰ Voltar à lista' : ('◫ Painel de combate' + (qtdFixadas ? ' (' + qtdFixadas + ')' : ''))}
        </button>
        ${cenaInfo.ids.length ? `
          <button class="mz-visao-btn" data-acao="fixar-cena-toda"
                  title="${cenaToda ? 'Tira do painel só quem veio desta cena' : 'Fixa de uma vez todo mundo da cena «' + esc(cenaInfo.nome) + '» (criaturas e perigos)'}">
            ${cenaToda ? '✕ Soltar' : '📌 Fixar'} a cena «${esc(cenaInfo.nome)}» (${cenaInfo.ids.length})
          </button>` : ''}
        <span class="mz-visao-dica">${dados.modoPainel
          ? 'As fichas abaixo são as mesmas da lista — toda edição vale nos dois modos. Use ＋ para abrir mais quadrados.'
          : 'Fixe uma por uma com o ◫ no cabeçalho, ou todas de uma vez com "📌 Fixar a cena" aqui ao lado.'}</span>
      </div>`;

    if (dados.modoPainel) {
      html += construirPainel();
    } else {
      if (dados.sessoes.length === 0) {
        html += `<p class="mz-vazio">Nenhuma sessão ainda. Crie a primeira para começar a montar seus combates.</p>`;
      } else {
        html += construirAbasCampanha();
        html += construirNav();
        const visiveis = sessoesVisiveis();
        if (!visiveis.length) {
          html += `<p class="mz-vazio">Nenhuma sessão nesta campanha. Crie uma, ou volte para "Todas".</p>`;
        } else {
          visiveis.forEach(v => { html += construirSessao(v.s, v.si); });
        }
      }
      html += `<button class="mz-add mz-add--sessao" data-acao="add-sessao">＋ Adicionar Sessão</button>`;
    }

    cont.innerHTML = html;
    // ajusta a altura das caixas de texto simples ao conteúdo já salvo
    // (as notas de sessão/cena são contenteditable e já crescem sozinhas)
    cont.querySelectorAll('.mz-textarea').forEach(autoCrescer);
    ligarEncontro();
  }

  // ── PAINEL DE COMBATE (fichas lado a lado, sem limite) ───────────
  // Lista plana de todas as fichas (criaturas E perigos) com seus
  // índices atuais. tipo: 'cr' = criatura, 'pg' = perigo complexo.
  // Só as fichas da campanha aberta: o painel é a mesa de agora, e
  // criatura de outra campanha ali seria engano na hora do combate.
  function catalogoFichas() {
    const lista = [];
    sessoesVisiveis().forEach(v => {
      const s = v.s, si = v.si;
      s.cenas.forEach((c, ci) => {
        c.criaturas.forEach((cr, idx) => {
          lista.push({ id: cr.id, tipo: 'cr', si: si, ci: ci, idx: idx, sessao: s.nome, cena: c.nome, nome: cr.nome });
        });
        (c.perigos || []).forEach((pg, idx) => {
          lista.push({ id: pg.id, tipo: 'pg', si: si, ci: ci, idx: idx, sessao: s.nome, cena: c.nome, nome: pg.nome });
        });
      });
    });
    return lista;
  }

  function construirPainel() {
    const cat = catalogoFichas();
    const cenaRef = cenaNarradaRef();
    const cenaId = dados.cenaNarrada;
    const sidNarr = cenaRef ? dados.sessoes[cenaRef.si].id : null;

    // ── barra de controle: cena narrada + trazer ambientes + combate ──
    let opsCena = `<option value="" ${!cenaRef ? 'selected' : ''}>— nenhuma —</option>`;
    dados.sessoes.forEach(s => {
      let oc = '';
      s.cenas.forEach(c => {
        oc += `<option value="${esc(c.id)}" ${c.id === cenaId ? 'selected' : ''}>${esc(c.nome || '(cena)')}</option>`;
      });
      if (oc) opsCena += `<optgroup label="${esc(s.nome || '(sessão)')}">${oc}</optgroup>`;
    });
    const nAmbCena = cenaRef ? ambientesDaCena(cenaRef.si, cenaRef.ci).length : 0;
    const controle = `
      <div class="mz-painel-controle">
        <label class="mz-painel-narr">
          <span class="mz-painel-narr-rot">Narrando a cena:</span>
          <select class="mz-painel-sessao" data-painel-cena title="A cena escolhida sobe ao topo dos seletores de ficha; o botão traz os ambientes DELA">${opsCena}</select>
        </label>
        ${cenaRef && nAmbCena
          ? `<button class="mz-painel-trazer" data-acao="trazer-ambientes-cena"
                     title="Substitui os ambientes em jogo pelos desta cena">↻ Trazer ${nAmbCena} ambiente${nAmbCena !== 1 ? 's' : ''} da cena</button>`
          : ''}
        <button class="mz-painel-ini" data-acao="abrir-iniciativa"
                title="Abre a lista de iniciativa no canto da tela. Vazia, ela se monta com as criaturas desta cena — 1d20 + a Iniciativa de cada uma — mais os jogadores">⚔ Iniciativa</button>
        <button class="mz-painel-cv-toggle ${dados.combateViagem ? 'mz-painel-cv-toggle--ativo' : ''}" data-acao="toggle-combate-viagem"
                title="Mostra/esconde a faixa de regras de combate em viagem">⚔ Combate em viagem</button>
        ${dados.painel.filter(Boolean).length ? `
          <button class="mz-painel-ini" data-acao="painel-recolher-todas"
                  title="Recolhe todas as fichas do painel para só nome, ND, PV e Defesa — útil com várias de uma vez">▾ Recolher todas</button>
          <button class="mz-painel-ini" data-acao="painel-expandir-todas"
                  title="Abre todas as fichas do painel por completo">▸ Expandir todas</button>` : ''}
      </div>`;

    // banner de ambientes EDITÁVEL + faixa da masmorra da cena narrada +
    // faixa de combate + ficha do veículo
    const bannerAmb = construirBarraAmbientesPainel();
    const bandaMas = construirBandaMasmorraPainel();
    const bandaCV = construirBandaCombateViagem();
    const bandaVeic = construirBlocoVeiculoPainel();

    // ordem das sessões nos seletores de ficha: a da cena narrada primeiro
    const ordemSess = dados.sessoes.slice();
    if (cenaRef && cenaRef.si > 0) { const sn = ordemSess.splice(cenaRef.si, 1)[0]; ordemSess.unshift(sn); }

    let html = controle + bannerAmb + bandaMas + bandaCV + bandaVeic + '<div class="mz-painel">';
    for (let slot = 0; slot < dados.painel.length; slot++) {
      let id = dados.painel[slot];
      let ref = null;
      if (id) {
        ref = cat.find(x => x.id === id) || null;
        if (!ref) { dados.painel[slot] = null; id = null; salvar(); }  // ficha foi removida
      }

      // seletor com todas as fichas (sessão narrada no topo, marcada com ▶)
      let ops = `<option value="">— escolher ficha —</option>`;
      ordemSess.forEach(s => {
        const narr = (s.id === sidNarr);
        s.cenas.forEach(c => {
          let itens = '';
          c.criaturas.forEach(cr => {
            itens += `<option value="${cr.id}" ${cr.id === id ? 'selected' : ''}>${esc(cr.nome || '(sem nome)')}</option>`;
          });
          (c.perigos || []).forEach(pg => {
            itens += `<option value="${pg.id}" ${pg.id === id ? 'selected' : ''}>⚠ ${esc(pg.nome || '(perigo sem nome)')}</option>`;
          });
          if (itens) ops += `<optgroup label="${esc((narr ? '▶ ' : '') + s.nome + ' · ' + c.nome)}">${itens}</optgroup>`;
        });
      });

      let corpo;
      if (ref) {
        const c = dados.sessoes[ref.si].cenas[ref.ci];
        corpo = (ref.tipo === 'pg')
          ? construirPerigo(c.perigos[ref.idx], ref.si, ref.ci, ref.idx, 1, true)
          : construirCriatura(c.criaturas[ref.idx], ref.si, ref.ci, ref.idx, 1, true);
      } else {
        corpo = `<p class="mz-vazio mz-vazio--menor">Quadrado vazio.<br>Escolha uma ficha acima ou fixe uma na lista (botão ◫).</p>`;
      }

      const origem = ref
        ? `<div class="mz-painel-origem" title="De onde esta ficha veio">📍 ${esc(ref.sessao || 'Sessão')} · ${esc(ref.cena || 'Cena')}</div>`
        : '';
      html += `
        <div class="mz-painel-slot">
          <div class="mz-painel-slot-cab">
            <span class="mz-painel-slot-num">${slot + 1}</span>
            <select class="mz-painel-select" data-painel-slot="${slot}" title="Criatura deste quadrado">${ops}</select>
            <button class="mz-painel-slot-x" data-acao="rem-quadrado" data-slot="${slot}"
                    title="Fechar este quadrado (a criatura continua na lista)">✕</button>
          </div>
          ${origem}
          ${corpo}
        </div>`;
    }
    html += `
      <button class="mz-painel-add" data-acao="add-quadrado" title="Abrir mais um quadrado">
        ＋ Adicionar quadrado
      </button>`;
    html += '</div>';
    return html;
  }

  // Botões de grifo: cores (GRIFOS) + caixa de leitura + remover. `attr` é o
  // nome do atributo de ação — 'data-acao' nas caixas inline (a seção escuta)
  // ou 'data-grifo' no editor em tela cheia (handler próprio do modal).
  function botoesGrifo(attr, ds) {
    ds = ds || '';
    const sw = GRIFOS.map(g =>
      `<button type="button" class="mz-grifo mz-grifo--sw" ${attr}="grifar" data-cor="${g.cls}" ${ds}
               style="--sw:${g.cor}" title="Grifar: ${esc(g.nome)}"><span class="mz-sw"></span></button>`
    ).join('');
    return `<span class="mz-toolbar-rot">Grifar</span>${sw}
            <button type="button" class="mz-grifo mz-grifo--box" ${attr}="grifar" data-cor="mz-leitura" ${ds} title="Marcar o trecho como caixa de leitura (boxed, estilo livro de aventura)">▣ Caixa</button>
            <button type="button" class="mz-grifo mz-grifo--desc" ${attr}="descrever" ${ds} title="Pendurar uma descrição no trecho selecionado — escreva a sua ou busque na base (itens, magias, condições…). A nuvem aparece ao passar o mouse; CLIQUE no trecho para fixá-la e copiar">※ Descrição</button>
            <button type="button" class="mz-grifo mz-grifo--limpa" ${attr}="desgrifar" ${ds}>✦ Remover</button>`;
  }

  // ── SELO DE HABILIDADE MÁGICA (✦) ────────────────────────────────
  // No livro é um ícone ao lado do nome; nas bibliotecas de fichas prontas
  // vira um "✦" no começo da linha. Importa em jogo porque só habilidade
  // MÁGICA pode ser alvo de Dissipar Magia (inclusive como contramágica) e
  // é ela que para de funcionar onde a magia é anulada. O mestre liga e
  // desliga a marca pelo botão "✦ Mágica" da barra.
  const MARCA_MAGICA = '✦';
  const DICA_MAGICA = 'Só uma habilidade mágica pode ser alvo de Dissipar Magia (inclusive usada como contramágica) e é ela que deixa de funcionar onde a magia é anulada.';
  const LEGENDA_MAGICA =
    `<span class="mz-legenda-magica" data-legenda-magica title="${DICA_MAGICA}">✦ = habilidade mágica</span>`;
  const legendaSe = html => (/✦/.test(html || '') ? ' ' + LEGENDA_MAGICA : '');

  // Barra das caixas de texto rico (grifo + tela cheia). `ds` = data-attrs do
  // campo. opts.ler acrescenta "📖 Ler" (modo narração — só nas anotações);
  // opts.compacta omite a dica (nas caixas menores, repetir 4x polui a ficha);
  // opts.magica acrescenta o botão do selo ✦ (só nas caixas de habilidade).
  function barraGrifo(ds, opts) {
    opts = opts || {};
    const magica = opts.magica
      ? `<button type="button" class="mz-grifo mz-grifo--magica" data-acao="magica" ${ds}
                 title="Marcar / desmarcar a habilidade onde está o cursor como MÁGICA (✦). ${DICA_MAGICA} Selecione várias linhas para marcar todas de uma vez.">✦ Mágica</button>`
      : '';
    const ler = opts.ler
      ? `<button type="button" class="mz-grifo mz-grifo--ler" data-acao="ler" ${ds} title="Abrir só para ler/narrar, em fonte grande">📖 Ler</button>`
      : '';
    const dica = opts.compacta
      ? ''
      : '<span class="mz-toolbar-dica">selecione · grife ou Ctrl+B / Ctrl+I</span>';
    return `
            <div class="mz-toolbar">
              ${botoesGrifo('data-acao', ds)}
              ${magica}
              ${dica}
              ${ler}
              <button type="button" class="mz-grifo mz-grifo--exp" data-acao="expandir" ${ds} title="Editar em tela cheia">⛶ Expandir</button>
            </div>`;
  }

  // Caixa de texto RICO menor (Tags · sentidos, Condições especiais,
  // Recompensas, Descrição): mesma caixa das anotações/ataques — grifos,
  // ▣ caixa, ※ descrição, Ctrl+B / Ctrl+I, ⛶ expandir — só que baixinha.
  // `cls` escolhe a altura: 'mz-rich-linha' (uma linha) ou 'mz-rich-mini'.
  function caixaTextoRica(campo, html, ds, dica, cls) {
    return `
            ${barraGrifo(ds, { compacta: true })}
            <div class="mz-ataques ${cls || 'mz-rich-mini'}" contenteditable="true" spellcheck="true"
                 data-ph="${esc(dica || '')}" data-campo="${campo}" ${ds}>${html || ''}</div>`;
  }

  // ── ANOTAÇÕES DE SESSÃO / CENA (com minimizar) ───────────────────
  // Mestre que escreve muito acaba rolando páginas inteiras só para chegar
  // na próxima cena. O botão ▾/▸ MINIMIZA a caixa: ela vira uma tira de
  // uma linha com o começo do texto (nada é apagado). O estado (notasMin)
  // é por sessão/cena e fica salvo junto com o resto.
  function resumoNotas(owner) {
    const puro = (owner.notas && owner.notas.trim())
      ? owner.notas
      : (owner.notasHtml ? window.htmlParaTexto(owner.notasHtml) : '');
    const linhas = puro.split('\n').filter(l => l.trim()).length;
    const corrido = puro.replace(/\s+/g, ' ').trim();
    if (!corrido) return 'vazio — clique para escrever';
    const corte = corrido.length > 90 ? corrido.slice(0, 90).trim() + '…' : corrido;
    return `${linhas} linha${linhas !== 1 ? 's' : ''} · ${corte}`;
  }

  function campoNotas(owner, campo, ds) {
    const min = owner.notasMin === true;
    return `
          <div class="mz-campo mz-notas-campo ${min ? 'mz-notas-campo--min' : ''}">
            <div class="mz-notas-cab">
              <button type="button" class="mz-notas-min" data-acao="min-notas" ${ds}
                      title="Minimizar / expandir estas anotações — o texto continua salvo">
                <span class="mz-notas-seta">${min ? '▸' : '▾'}</span> 📝 Anotações
              </button>
              <span class="mz-notas-resumo">${min ? esc(resumoNotas(owner)) : ''}</span>
            </div>
            ${barraGrifo(ds, { ler: true })}
            <div class="mz-ataques mz-notas-rich" contenteditable="true" spellcheck="true"
                 data-campo="${campo}" ${ds}>${owner.notasHtml || ''}</div>
          </div>`;
  }

  // Caixa de texto simples (textarea) com botão ⛶ Expandir flutuante.
  // Cresce sozinha com o conteúdo (autoCrescer) e ainda dá para arrastar a
  // borda para cima/baixo. `ds` = data-attrs do campo.
  function caixaTextoSimples(campo, valor, ds, linhas, dica) {
    return `
          <div class="mz-exp-wrap">
            <textarea class="mz-textarea" rows="${linhas}" placeholder="${esc(dica || '')}"
                      data-campo="${campo}" ${ds}>${esc(valor || '')}</textarea>
            <button class="mz-exp-btn" type="button" data-acao="expandir" ${ds} title="Abrir em tela cheia">⛶</button>
          </div>`;
  }

  // ── NAVEGAÇÃO RÁPIDA (recolher/expandir tudo + Índice de cenas) ───
  function construirNav() {
    let indice = '';
    if (indiceAberto) {
      let grupos = '';
      sessoesVisiveis().forEach(v => {
        const s = v.s;
        const cenas = s.cenas.map(c =>
          `<button class="mz-idx-link mz-idx-link--cena" data-acao="ir-cena" data-sid="${esc(s.id)}" data-cid="${esc(c.id)}">▪ ${esc(c.nome || 'Cena')}</button>`
        ).join('');
        grupos += `<div class="mz-idx-grupo">
            <button class="mz-idx-link mz-idx-link--sessao" data-acao="ir-sessao" data-sid="${esc(s.id)}">▣ ${esc(s.nome || 'Sessão')}</button>
            ${cenas ? `<div class="mz-idx-cenas">${cenas}</div>` : '<span class="mz-idx-vazio">sem cenas</span>'}
          </div>`;
      });
      indice = `<div class="mz-indice">${grupos}</div>`;
    }
    // ▤ Anotações: um clique minimiza TODAS as escritas (sessões e cenas);
    // com todas já minimizadas, o mesmo botão devolve todas.
    const algumaNotaAberta = dados.sessoes.some(s => !s.notasMin || s.cenas.some(c => !c.notasMin));
    return `
      <div class="mz-nav">
        <button class="mz-nav-btn" data-acao="expandir-tudo" title="Abrir todas as sessões e cenas">▾ Expandir tudo</button>
        <button class="mz-nav-btn" data-acao="recolher-tudo" title="Fechar todas as sessões e cenas">▸ Recolher tudo</button>
        <button class="mz-nav-btn" data-acao="min-notas-tudo"
                title="${algumaNotaAberta
                  ? 'Minimizar as anotações de todas as sessões e cenas (o texto continua salvo)'
                  : 'Mostrar de novo as anotações de todas as sessões e cenas'}">▤ ${algumaNotaAberta ? 'Minimizar anotações' : 'Mostrar anotações'}</button>
        <button class="mz-nav-btn ${indiceAberto ? 'mz-nav-btn--ativo' : ''}" data-acao="toggle-indice" title="Lista de cenas — clique para pular direto">🗺 Índice</button>
      </div>
      ${indice}`;
  }

  function construirSessao(s, si) {
    let cenasHtml = '';
    if (s.cenas.length === 0) {
      cenasHtml = `<p class="mz-vazio mz-vazio--menor">Nenhuma cena nesta sessão.</p>`;
    } else {
      s.cenas.forEach((c, ci) => { cenasHtml += construirCena(c, si, ci); });
    }

    const btnCena =
      `<button class="mz-add mz-add--cena" data-acao="add-cena" data-s="${si}">＋ Adicionar Cena</button>`;

    // a que campanha esta sessão pertence (só aparece se houver alguma)
    //  A CAMPANHA DA SESSÃO PASSOU A SE DENUNCIAR (02/11/2026). Ela
    //  decide se as criaturas entram ou não na iniciativa — e vivia num
    //  seletor neutro, do mesmo cinza de tudo. O mestre que montasse o
    //  combate na campanha errada não via nada aqui, e lá a iniciativa
    //  montava sem as criaturas (ver js/iniciativa.js). Agora o seletor
    //  muda de cara conforme o caso:
    //    • igual à campanha conectada → calmo, como sempre foi;
    //    • SEM campanha → âmbar: não é erro, serve a todas, mas é bom
    //      saber que esta sessão aparece em qualquer mesa;
    //    • de OUTRA campanha → carmim: as criaturas daqui NÃO vão entrar
    //      na iniciativa da mesa que está aberta agora.
    const camps = campanhasConhecidas();
    const idsCamp = Object.keys(camps);
    const conectadaAgora = (window.GA_Mesa && window.GA_Mesa.mesaId()) || '';
    let estadoCamp = '', diga = 'A campanha desta sessão';
    //    • de campanha ENCERRADA (09/12/2026) → âmbar também, mas ela NÃO
    //      vale em mesa nenhuma até o mestre escolher (ver soltarDaCampanha).
    const daEncerrada = !s.mesa && !!s.encerrada;
    if (daEncerrada) {
      estadoCamp = ' mz-camp-sel--sem';
      diga = 'Era da campanha «' + s.encerrada + '», que foi encerrada. Fica aqui para consulta, e as ' +
             'criaturas dela não entram na iniciativa de mesa nenhuma até você escolher uma campanha aqui.';
    } else if (!s.mesa) {
      estadoCamp = ' mz-camp-sel--sem';
      diga = 'Sem campanha: esta sessão aparece em TODAS as mesas, e as criaturas dela ' +
             'entram na iniciativa de qualquer uma.';
    } else if (conectadaAgora && s.mesa !== conectadaAgora) {
      estadoCamp = ' mz-camp-sel--fora';
      diga = 'Esta sessão é da campanha «' + (camps[s.mesa] || s.mesa) + '», e você está em «' +
             (camps[conectadaAgora] || conectadaAgora) + '». As criaturas dela NÃO entram na ' +
             'iniciativa desta mesa — troque aqui para trazê-la.';
    }
    const selCampanha = idsCamp.length ? `
          <select class="mz-camp-sel${estadoCamp}" data-campo="mesa-sessao" data-s="${si}"
                  title="${esc(diga)}">
            ${daEncerrada
              ? `<option value="" selected>— encerrada: «${esc(s.encerrada)}» —</option>
            <option value="*">— sem campanha (vale em todas) —</option>`
              : '<option value="">— sem campanha (vale em todas) —</option>'}
            ${idsCamp.map(id => `<option value="${esc(id)}"${s.mesa === id ? ' selected' : ''}>${esc(camps[id])}</option>`).join('')}
          </select>` : '';

    const semSubir  = (si === 0)                        ? 'disabled' : '';
    const semDescer = (si === dados.sessoes.length - 1) ? 'disabled' : '';

    return `
      <div class="mz-sessao ${s.aberto ? 'mz-aberto' : ''}" id="mzs-${esc(s.id)}">
        <div class="mz-sessao-cabecalho">
          <button class="mz-toggle" data-acao="toggle-sessao" data-s="${si}" title="Expandir / recolher">
            ${s.aberto ? '▾' : '▸'}
          </button>
          <input class="mz-nome mz-nome--sessao" type="text" value="${esc(s.nome)}"
                 data-campo="nome-sessao" data-s="${si}" placeholder="Nome da sessão">
          <span class="mz-contador">${s.cenas.length} cena${s.cenas.length !== 1 ? 's' : ''}</span>
          ${selCampanha}
          <button class="mz-mover" data-acao="subir-sessao" data-s="${si}" ${semSubir} title="Mover para cima">↑</button>
          <button class="mz-mover" data-acao="descer-sessao" data-s="${si}" ${semDescer} title="Mover para baixo">↓</button>
          <button class="mz-mover mz-levar" data-acao="dup-sessao" data-s="${si}"
                  title="Duplicar esta sessão — cria uma cópia logo abaixo, com todas as cenas e fichas">⧉</button>
          <button class="mz-del" data-acao="del-sessao" data-s="${si}" title="Remover sessão">✕</button>
        </div>
        <div class="mz-sessao-corpo">
          ${campoNotas(s, 'notas-sessao', `data-s="${si}"`)}
          ${cenasHtml}
          ${btnCena}
        </div>
      </div>`;
  }

  function construirBarraAmbientes(c, si, ci) {
    const ds = `data-s="${si}" data-c="${ci}"`;
    const arr = Array.isArray(c.ambientes) ? c.ambientes : [];
    let chips = '';
    arr.forEach(a => {
      const it = ambienteDeInstancia(a);
      if (!it) return;
      const temNota = !!(a.nota && a.nota.trim());
      const livre = (it.kind === 'livre');
      chips += `
        <span class="mz-amb-chip ${temNota ? 'mz-amb-chip--nota' : ''} ${livre ? 'mz-amb-chip--livre' : ''}" style="--cor:${corDaCatAmb(it.cat)}">
          <button class="mz-amb-info" data-acao="ver-ambiente" data-key="${esc(a.key)}" ${ds}
                  title="${livre ? 'Editar o título e o texto desta anotação' : 'Ver regras e editar narração de ' + esc(it.nome)}">
            <span class="mz-amb-cat">${it.icone ? it.icone + ' ' : ''}${esc(it.catNome)}${it.nd ? ' · ND ' + esc(it.nd) : ''}</span>
            <span class="mz-amb-nome">${esc(it.nome)}${temNota ? ' <span class="mz-amb-flag" title="Tem narração personalizada">📝</span>' : ''}</span>
          </button>
          <button class="mz-amb-x" data-acao="rem-ambiente" data-key="${esc(a.key)}" ${ds} title="Remover">✕</button>
        </span>`;
    });
    return `
      <div class="mz-ambientes">
        <span class="mz-amb-titulo">🌪 Ambiente da cena</span>
        <div class="mz-amb-lista">
          ${chips}
          ${arr.length === 0 ? '<span class="mz-amb-nenhum">nenhum — marque terreno, clima ou perigos ativos</span>' : ''}
          <button class="mz-amb-add" data-acao="abrir-ambientes" ${ds}>＋ Ambiente</button>
        </div>
      </div>`;
  }

  // ── MASMORRA ("Dungeon?") DA CENA ────────────────────────────────
  // Faixa no corpo da cena. Desligada: uma linha discreta com o toggle.
  // Ligada: definição + ferramentas de mesa (dado de encontro por barulho,
  // relógio de 6 segmentos, descanso) + regras completas (GA_MASMORRA)
  // em blocos recolhíveis, no mesmo estilo das regras de veículo.
  const MAS_PASSOS = [3, 4, 6, 8, 10, 12];   // escada de dados de encontro
  function masPassoDado(delta) {
    let i = MAS_PASSOS.indexOf(6) + delta;
    i = Math.max(0, Math.min(i, MAS_PASSOS.length - 1));
    return MAS_PASSOS[i];
  }
  function masBarulhoInfo(chave) {
    const G = window.GA_MASMORRA;
    return (G && G.BARULHO.find(b => b.chave === chave))
        || { chave: 'padrao', rot: 'Padrão', icone: '👣', dado: 6, desc: '' };
  }
  // dado das 2 rolagens do descanso: −1 passo por abertura extra,
  // +1 por barricada (não cumulativa), +1 por guarda (cumulativo)
  function masDadoDescanso(m) {
    return masPassoDado(-(+m.aberturas || 0) + (m.barricada ? 1 : 0) + (+m.guardas || 0));
  }
  // Atualiza, SEM re-render, o dado nos botões "Rolar descanso" da cena
  // (bloco grande e faixa do painel) — usado enquanto se digita o número
  // de guardas, para o campo não perder o foco.
  function atualizarDadoDescanso(el) {
    const m = masmorraDe(pegarCena(el));
    const d = masDadoDescanso(m);
    document.querySelectorAll(
      `[data-acao="mas-rolar-descanso"][data-s="${el.dataset.s}"][data-c="${el.dataset.c}"]`
    ).forEach(btn => {
      btn.textContent = btn.closest('.mz-masmorra--painel')
        ? `🛏 Descanso (2 × 1d${d})`
        : `🎲 Rolar descanso (2 × 1d${d})`;
    });
  }

  function _masTabelaHtml(t) {
    const cab = `<tr>${t.cab.map(h => `<th>${esc(h)}</th>`).join('')}</tr>`;
    const linhas = t.linhas.map(l =>
      `<tr>${l.map(v => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('');
    return `${t.titulo ? `<p class="mz-mas-tab-titulo">${esc(t.titulo)}</p>` : ''}
      <table class="mz-mas-tab">${cab}${linhas}</table>
      ${t.nota ? `<p class="mz-mas-nota">${esc(t.nota)}</p>` : ''}`;
  }
  // corpo de uma seção de regras: texto (com tooltips de condição) +
  // tabela opcional + exemplo de tabela de encontros opcional
  function _masCorpoSecao(s) {
    let h = _txtParaHtml(s.texto || '');
    if (s.tabela) h += _masTabelaHtml(s.tabela);
    if (Array.isArray(s.exemplo)) {
      h += s.exemplo.map(l => `
        <div class="mz-mas-ex">
          <span class="mz-mas-ex-cab"><strong>${esc(l.faixa)}</strong> · ${esc(l.nome)}
            <em>${l.nd && l.nd !== '—' ? 'ND ' + esc(l.nd) : 'sem ND'}</em></span>
          <span class="mz-mas-ex-txt">${_txtParaHtml(l.txt)}</span>
        </div>`).join('');
    }
    return h;
  }

  function construirMasmorra(c, si, ci) {
    const G = window.GA_MASMORRA;
    if (!G) return '';
    const m = masmorraDe(c);
    const ds = `data-s="${si}" data-c="${ci}"`;

    const interruptor = `
      <button class="mz-mas-switch ${m.ativo ? 'mz-mas-switch--on' : ''}" data-acao="mas-toggle" ${ds}
              title="${m.ativo ? 'Desligar' : 'Ligar'} as regras de masmorra nesta cena">
        ${m.ativo ? '● ligada' : '○ desligada'}</button>`;

    if (!m.ativo) {
      return `
        <div class="mz-ambientes mz-masmorra">
          <span class="mz-amb-titulo mz-mas-cab">🏰 Dungeon? ${interruptor}</span>
          <span class="mz-amb-nenhum">${esc(G.resumo)}</span>
        </div>`;
    }

    const btnRecolher = `
      <button class="mz-mas-recolher" data-acao="mas-recolher" ${ds}
              title="${m.aberto ? 'Recolher' : 'Expandir'} o painel da masmorra">${m.aberto ? '▾' : '▸'}</button>`;

    const resto = m.segmentos % 6;
    const cenasComp = Math.floor(m.segmentos / 6);

    if (!m.aberto) {
      const b = masBarulhoInfo(m.barulho);
      return `
        <div class="mz-ambientes mz-masmorra mz-masmorra--on">
          <span class="mz-amb-titulo mz-mas-cab">🏰 Dungeon? ${interruptor} ${btnRecolher}</span>
          <span class="mz-amb-nenhum">painel recolhido — barulho ${esc(b.rot.toLowerCase())} (1d${b.dado}) ·
            relógio ${resto}/6 · ${cenasComp} cena${cenasComp !== 1 ? 's' : ''} completa${cenasComp !== 1 ? 's' : ''}.</span>
        </div>`;
    }

    // ── ferramenta 1: encontro aleatório (dado conforme o barulho) ──
    const chips = G.BARULHO.map(b => `
      <button class="mz-mas-chip ${m.barulho === b.chave ? 'mz-mas-chip--on' : ''}"
              data-acao="mas-barulho" data-bar="${b.chave}" ${ds}
              title="${esc(b.desc)}">${b.icone} ${esc(b.rot)} · d${b.dado}</button>`).join('');
    const bAtual = masBarulhoInfo(m.barulho);
    let resEnc = '';
    if (m.ultimoEncontro) {
      const u = m.ultimoEncontro;
      resEnc = (u.res === 1)
        ? `<span class="mz-mas-res mz-mas-res--perigo">1d${u.lados} = <strong>1</strong> — ⚠ ENCONTRO!
             Role na sua tabela de encontros (exemplo pronto nas regras abaixo).</span>`
        : `<span class="mz-mas-res">1d${u.lados} = <strong>${u.res}</strong> — sem encontro.</span>`;
    }

    // ── ferramenta 2: relógio de segmentos (6 = uma cena) ──
    const risquinhos =
      `<span class="mz-mas-seg-cheio">${'▮'.repeat(resto)}</span>${'▯'.repeat(6 - resto)}`;
    const avisoCena = m.avisoCena
      ? `<span class="mz-mas-res mz-mas-res--perigo">🕯 Uma cena se passou! Efeitos "por cena" terminam —
           tochas apagam, magias de luz expiram.</span>`
      : '';

    // ── ferramenta 3: descanso (dormir na masmorra) ──
    const dadoDesc = masDadoDescanso(m);
    const opts = (n, sel) => {
      let o = '';
      for (let i = 0; i <= n; i++) o += `<option value="${i}" ${i === sel ? 'selected' : ''}>${i}</option>`;
      return o;
    };
    let resDesc = '';
    if (m.ultimoDescanso) {
      const u = m.ultimoDescanso;
      const enc = (u.r1 === 1 ? 1 : 0) + (u.r2 === 1 ? 1 : 0);
      resDesc = enc
        ? `<span class="mz-mas-res mz-mas-res--perigo">2 × 1d${u.lados}: <strong>${u.r1}</strong> e <strong>${u.r2}</strong>
             — ⚠ ${enc} encontro${enc > 1 ? 's' : ''} durante o descanso!</span>`
        : `<span class="mz-mas-res">2 × 1d${u.lados}: <strong>${u.r1}</strong> e <strong>${u.r2}</strong> — noite tranquila.</span>`;
    }

    // ── regras & definição (blocos recolhíveis) ──
    const secoes = (G.SECOES || []).map(s => `
      <details class="mz-cv-mini">
        <summary>${esc(s.titulo)}</summary>
        <div class="mz-cv-mini-corpo">${_masCorpoSecao(s)}</div>
      </details>`).join('');

    return `
      <div class="mz-ambientes mz-masmorra mz-masmorra--on">
        <span class="mz-amb-titulo mz-mas-cab">🏰 Dungeon? ${interruptor} ${btnRecolher}</span>
        <p class="mz-mas-def">${window.ItensDescricoes ? window.ItensDescricoes.marcar(G.defCurta) : esc(G.defCurta)}</p>

        <div class="mz-mas-blocos">
          <div class="mz-mas-bloco">
            <span class="mz-mas-bloco-tit">📢 Barulho do grupo → dado de encontro</span>
            <div class="mz-mas-chips">${chips}</div>
            <div class="mz-mas-acao">
              <button class="mz-mas-btn" data-acao="mas-rolar-encontro" ${ds}
                      title="Rolagem ao entrar em cada sala ou corredor — 1 indica um encontro">
                🎲 Rolar encontro (1d${bAtual.dado})</button>
              ${resEnc}
            </div>
            <span class="mz-mas-nota">role ao entrar em cada sala/corredor — 1 = encontro. Na mesa, deixe os
              jogadores rolarem, alternando. A categoria volta a Padrão após cada sala.</span>
          </div>

          <div class="mz-mas-bloco">
            <span class="mz-mas-bloco-tit">⏱ Relógio da cena (6 segmentos)</span>
            <div class="mz-mas-seg">
              <span class="mz-mas-risco" title="${resto}/6 segmentos">${risquinhos}</span>
              <span class="mz-mas-seg-info">${resto}/6 · ${cenasComp} cena${cenasComp !== 1 ? 's' : ''}
                completa${cenasComp !== 1 ? 's' : ''}</span>
            </div>
            <div class="mz-mas-acao">
              <button class="mz-mas-btn" data-acao="mas-seg" data-n="1" ${ds}
                      title="Ação curta — poucos minutos (passar por um corredor, explorá-lo)">+1 curta</button>
              <button class="mz-mas-btn" data-acao="mas-seg" data-n="2" ${ds}
                      title="Ação longa — vários minutos a 1h (passar/explorar uma sala, cuidados prolongados, acampar)">+2 longa</button>
              <button class="mz-mas-btn" data-acao="mas-seg" data-n="6" ${ds}
                      title="Ação muito longa — algumas horas ou uma parte do dia (cena inteira)">+6 muito longa</button>
              <button class="mz-mas-btn mz-mas-btn--sutil" data-acao="mas-seg-zerar" ${ds}
                      title="Zerar o relógio e a contagem de cenas">↺</button>
            </div>
            ${avisoCena}
            <span class="mz-mas-nota">um jogador anota os risquinhos; ao fechar 6, efeitos "por cena" acabam —
              troque a fonte de luz.</span>
          </div>

          <div class="mz-mas-bloco">
            <span class="mz-mas-bloco-tit">🛏 Descanso na masmorra</span>
            <div class="mz-mas-desc-ctl">
              <label title="O dado diminui um passo por abertura além da primeira (portas, corredores…)">
                aberturas além da 1ª <select data-campo="mas-aberturas" ${ds}>${opts(4, m.aberturas)}</select></label>
              <label class="mz-mas-chk" title="Teste de Guerra ou Sobrevivência (mesma CD do acampamento): +1 passo, não cumulativo">
                <input type="checkbox" data-campo="mas-barricada" ${ds} ${m.barricada ? 'checked' : ''}> barricada</label>
              <label title="+1 passo por guarda (cumulativo) — vale herói, NPC ou parceiro; cada guarda testa Fortitude CD 20 (+1 por dia seguido)">
                guardas <input class="mz-mas-num" type="number" inputmode="numeric" min="0" max="99"
                               data-campo="mas-guardas" ${ds} value="${m.guardas}"></label>
            </div>
            <div class="mz-mas-acao">
              <button class="mz-mas-btn" data-acao="mas-rolar-descanso" ${ds}
                      title="Dormir = 1 ração por personagem + DUAS rolagens de encontro">
                🎲 Rolar descanso (2 × 1d${dadoDesc})</button>
              ${resDesc}
            </div>
            <span class="mz-mas-nota">dormir = 1 ração por personagem (parceiros também). Guardas: Fortitude CD 20
              (+1/dia seguido) — falha: fatigado e descanso uma categoria pior.</span>
          </div>
        </div>

        <div class="mz-mas-regras">
          <span class="mz-mas-bloco-tit">📖 Regras &amp; definição — masmorras (T20 p. 263 + Heróis de Arton)</span>
          <div class="mz-mas-acao">
            <button class="mz-mas-btn" data-acao="mas-rolar-ideia" ${ds}
                    title="Tabela 6-2: Ideias de Masmorras">🎲 Ideia de masmorra (1d20)</button>
            ${m.ultimaIdeia ? `<span class="mz-mas-res">1d20 = <strong>${m.ultimaIdeia.d}</strong> —
              ${esc(m.ultimaIdeia.txt)}</span>` : ''}
          </div>
          ${secoes}
        </div>
      </div>`;
  }

  // Banner de ambientes do PAINEL (palco ao vivo) — editável e
  // independente das cenas. Adicionar/remover/editar aqui nunca toca na
  // preparação; o conteúdo vem de dados.painelAmbientes.
  function construirBarraAmbientesPainel() {
    const arr = Array.isArray(dados.painelAmbientes) ? dados.painelAmbientes : [];
    let chips = '';
    arr.forEach(a => {
      const it = ambienteDeInstancia(a);
      if (!it) return;
      const temNota = !!(a.nota && a.nota.trim());
      const livre = (it.kind === 'livre');
      chips += `
        <span class="mz-amb-chip ${temNota ? 'mz-amb-chip--nota' : ''} ${livre ? 'mz-amb-chip--livre' : ''}" style="--cor:${corDaCatAmb(it.cat)}">
          <button class="mz-amb-info" data-acao="ver-ambiente" data-key="${esc(a.key)}" data-painel="1"
                  title="${livre ? 'Editar o título e o texto desta anotação' : 'Ver regras e editar narração de ' + esc(it.nome)}">
            <span class="mz-amb-cat">${it.icone ? it.icone + ' ' : ''}${esc(it.catNome)}${it.nd ? ' · ND ' + esc(it.nd) : ''}</span>
            <span class="mz-amb-nome">${esc(it.nome)}${temNota ? ' <span class="mz-amb-flag" title="Tem narração personalizada">📝</span>' : ''}</span>
          </button>
          <button class="mz-amb-x" data-acao="rem-ambiente-painel" data-key="${esc(a.key)}" title="Tirar do painel">✕</button>
        </span>`;
    });
    return `
      <div class="mz-ambientes mz-ambientes--painel">
        <span class="mz-amb-titulo">🌪 Ambiente em jogo</span>
        <div class="mz-amb-lista">
          ${chips}
          ${arr.length === 0 ? '<span class="mz-amb-nenhum">nenhum — adicione com ＋, ou traga os da cena narrada acima</span>' : ''}
          <button class="mz-amb-add" data-acao="abrir-ambientes-painel">＋ Ambiente</button>
        </div>
      </div>`;
  }

  // Faixa de "Combate em viagem" no painel (abaixo de Ambiente em jogo):
  // regras rápidas de veículo em combate, para o mestre lembrar as penalidades.
  // Aparece quando dados.combateViagem está ligado (ligado automaticamente
  // quando a aba Viagem cria um combate; alternável pelo botão da barra).
  function construirBandaCombateViagem() {
    if (!dados.combateViagem) return '';
    const regras = window.VEICULOS_REGRAS || [];
    const minis = ['embarcando', 'pilotando', 'colisoes', 'atropelamento', 'atacar', 'rodas', 'tracao', 'aeronaves']
      .map(ch => regras.find(r => r.chave === ch))
      .filter(Boolean)
      .map(r => `<details class="mz-cv-mini"><summary>${esc(r.titulo)}</summary><div class="mz-cv-mini-corpo">${esc(r.texto).replace(/\n/g, '<br>')}</div></details>`)
      .join('');
    return `
      <div class="mz-ambientes mz-ambientes--painel mz-combate-viagem">
        <span class="mz-amb-titulo">⚔ Combate em viagem
          <button class="mz-cv-x" data-acao="toggle-combate-viagem" title="Esconder esta faixa">✕</button>
        </span>
        ${minis ? `<div class="mz-cv-regras">${minis}</div>` : '<p class="mz-amb-nenhum">Regras de veículo não carregaram (veiculos-data.js).</p>'}
      </div>`;
  }

  // Faixa do veículo da viagem no painel — mostra e edita a MESMA vida (PV)
  // compartilhada com a aba Viagem (via window.GA_Viagem). Aparece quando há
  // um combate de viagem ligado a uma viagem cujo transporte é um veículo.
  function construirBlocoVeiculoPainel() {
    if (!dados.combateViagem || !dados.combateViagemId) return '';
    if (!window.GA_Viagem || typeof window.GA_Viagem.fichaTransporte !== 'function') return '';
    const f = window.GA_Viagem.fichaTransporte(dados.combateViagemId);
    if (!f) return '';
    return `
      <div class="mz-ambientes mz-ambientes--painel mz-veiculo-painel">
        <span class="mz-amb-titulo">🚗 Veículo da viagem — ${esc(f.nome)} (${esc(f.tamanho)})</span>
        <div class="mz-veic-pv">
          <span class="mz-veic-pv-rot">PV (mesma vida da Viagem)</span>
          <button class="mz-step" data-acao="veic-pv-menos" title="−1 PV">−</button>
          <input class="mz-veic-pv-in" type="text" inputmode="numeric" data-campo="veic-pv"
                 data-vpv="${esc(dados.combateViagemId)}" aria-label="PV atual do veículo ${esc(f.nome)}"
                 value="${esc(f.pvAtual)}">
          <span class="mz-veic-pv-max">/ ${esc(f.pvMax)}</span>
          <button class="mz-step" data-acao="veic-pv-mais" title="+1 PV">＋</button>
          <span class="mz-veic-def">Defesa ${esc(f.defesa)} · ${esc(f.desloc)}</span>
        </div>
      </div>`;
  }

  // Faixa compacta do "🏰 Dungeon" no painel (palco ao vivo): aparece
  // quando a CENA NARRADA está com as regras de masmorra ligadas e espelha
  // o MESMO c.masmorra dela — os botões carregam o data-s/-c da cena
  // narrada e reusam as ações mas-* existentes, então rolar/marcar aqui ou
  // na preparação dá no mesmo. Aberturas/guardas e as regras completas
  // ficam no painel grande da cena (aba lista).
  function construirBandaMasmorraPainel() {
    const G = window.GA_MASMORRA;
    const ref = cenaNarradaRef();
    if (!G || !ref) return '';
    const c = dados.sessoes[ref.si].cenas[ref.ci];
    const m = masmorraDe(c);
    if (!m.ativo) return '';
    const ds = `data-s="${ref.si}" data-c="${ref.ci}"`;

    // barulho (chips curtos) + rolagem de encontro
    const bAtual = masBarulhoInfo(m.barulho);
    const chips = G.BARULHO.map(b => `
      <button class="mz-mas-chip ${m.barulho === b.chave ? 'mz-mas-chip--on' : ''}"
              data-acao="mas-barulho" data-bar="${b.chave}" ${ds}
              title="${esc(b.rot)} — ${esc(b.desc)}">${b.icone} d${b.dado}</button>`).join('');
    let resEnc = '';
    if (m.ultimoEncontro) {
      const u = m.ultimoEncontro;
      resEnc = (u.res === 1)
        ? `<span class="mz-mas-res mz-mas-res--perigo">1d${u.lados} = <strong>1</strong> — ⚠ ENCONTRO!</span>`
        : `<span class="mz-mas-res">1d${u.lados} = <strong>${u.res}</strong> — sem encontro.</span>`;
    }

    // relógio da cena (6 segmentos)
    const resto = m.segmentos % 6;
    const cenasComp = Math.floor(m.segmentos / 6);
    const risquinhos =
      `<span class="mz-mas-seg-cheio">${'▮'.repeat(resto)}</span>${'▯'.repeat(6 - resto)}`;

    // descanso — controles completos na faixa (mesmos campos da cena)
    const dadoDesc = masDadoDescanso(m);
    const optsAb = (() => {
      let o = '';
      for (let i = 0; i <= 4; i++) o += `<option value="${i}" ${i === m.aberturas ? 'selected' : ''}>${i}</option>`;
      return o;
    })();
    const ctlDesc = `
            <label class="mz-masp-ctl" title="O dado diminui um passo por abertura além da primeira (portas, corredores…)">
              aberturas +1ª <select data-campo="mas-aberturas" ${ds}>${optsAb}</select></label>
            <label class="mz-masp-ctl mz-mas-chk" title="Teste de Guerra ou Sobrevivência (mesma CD do acampamento): +1 passo, não cumulativo">
              <input type="checkbox" data-campo="mas-barricada" ${ds} ${m.barricada ? 'checked' : ''}> barricada</label>
            <label class="mz-masp-ctl" title="+1 passo por guarda (cumulativo) — vale herói, NPC ou parceiro; cada guarda testa Fortitude CD 20 (+1 por dia seguido)">
              guardas <input class="mz-mas-num" type="number" inputmode="numeric" min="0" max="99"
                             data-campo="mas-guardas" ${ds} value="${m.guardas}"></label>`;
    let resDesc = '';
    if (m.ultimoDescanso) {
      const u = m.ultimoDescanso;
      const enc = (u.r1 === 1 ? 1 : 0) + (u.r2 === 1 ? 1 : 0);
      resDesc = enc
        ? `<span class="mz-mas-res mz-mas-res--perigo">2 × 1d${u.lados}: <strong>${u.r1}</strong> e <strong>${u.r2}</strong> — ⚠ ${enc} encontro${enc > 1 ? 's' : ''} no descanso!</span>`
        : `<span class="mz-mas-res">2 × 1d${u.lados}: <strong>${u.r1}</strong> e <strong>${u.r2}</strong> — noite tranquila.</span>`;
    }

    return `
      <div class="mz-ambientes mz-ambientes--painel mz-masmorra mz-masmorra--on mz-masmorra--painel">
        <span class="mz-amb-titulo mz-mas-cab">🏰 Dungeon — ${esc(c.nome || '(cena narrada)')}</span>
        <div class="mz-masp-grupos">
          <span class="mz-masp-grupo" title="Barulho do grupo → dado da rolagem de encontro (1 = encontro). Role ao entrar em cada sala/corredor; a categoria volta a Padrão após cada sala.">
            ${chips}
            <button class="mz-mas-btn" data-acao="mas-rolar-encontro" ${ds}
                    title="Rolagem ao entrar em cada sala ou corredor — 1 indica um encontro">🎲 Encontro (1d${bAtual.dado})</button>
            ${resEnc}
          </span>
          <span class="mz-masp-grupo" title="Relógio da cena: 6 segmentos = 1 cena — efeitos ‘por cena’ acabam (tochas, luz).">
            <span class="mz-mas-risco" title="${resto}/6 segmentos">${risquinhos}</span>
            <span class="mz-mas-seg-info">${resto}/6 · ${cenasComp} cena${cenasComp !== 1 ? 's' : ''}</span>
            <button class="mz-mas-btn" data-acao="mas-seg" data-n="1" ${ds} title="Ação curta — poucos minutos (corredor)">+1</button>
            <button class="mz-mas-btn" data-acao="mas-seg" data-n="2" ${ds} title="Ação longa — vários minutos a 1h (sala, cuidados prolongados)">+2</button>
            <button class="mz-mas-btn" data-acao="mas-seg" data-n="6" ${ds} title="Ação muito longa — cena inteira">+6</button>
            <button class="mz-mas-btn mz-mas-btn--sutil" data-acao="mas-seg-zerar" ${ds} title="Zerar o relógio e a contagem de cenas">↺</button>
            ${m.avisoCena ? `<span class="mz-mas-res mz-mas-res--perigo">🕯 Uma cena se passou!</span>` : ''}
          </span>
          <span class="mz-masp-grupo" title="Descanso na masmorra — dormir gasta 1 ração por personagem (parceiros também)">
            ${ctlDesc}
            <button class="mz-mas-btn" data-acao="mas-rolar-descanso" ${ds}
                    title="Dormir = 1 ração por personagem + DUAS rolagens de encontro (dado já com aberturas, barricada e guardas)">🛏 Descanso (2 × 1d${dadoDesc})</button>
            ${resDesc}
          </span>
        </div>
      </div>`;
  }

  function construirCena(c, si, ci) {
    let critHtml = '';
    if (c.criaturas.length === 0) {
      critHtml = `<p class="mz-vazio mz-vazio--menor">Nenhuma criatura nesta cena.</p>`;
    } else {
      c.criaturas.forEach((cr, cri) => {
        critHtml += construirCriatura(cr, si, ci, cri, c.criaturas.length);
      });
    }

    // grupo de perigos complexos (aparece só quando há ao menos um)
    let perigosHtml = '';
    if (Array.isArray(c.perigos) && c.perigos.length) {
      let cards = '';
      c.perigos.forEach((pg, pi) => { cards += construirPerigo(pg, si, ci, pi, c.perigos.length); });
      perigosHtml = `
        <div class="mz-perigos-grupo">
          <div class="mz-perigos-titulo">⚠ Perigos complexos</div>
          ${cards}
        </div>`;
    }

    const numCenas  = dados.sessoes[si].cenas.length;
    const semSubir  = (ci === 0)              ? 'disabled' : '';
    const semDescer = (ci === numCenas - 1)   ? 'disabled' : '';

    return `
      <div class="mz-cena ${c.aberto ? 'mz-aberto' : ''}" id="mzc-${esc(c.id)}">
        <div class="mz-cena-cabecalho">
          <button class="mz-toggle" data-acao="toggle-cena" data-s="${si}" data-c="${ci}" title="Expandir / recolher">
            ${c.aberto ? '▾' : '▸'}
          </button>
          <input class="mz-nome mz-nome--cena" type="text" value="${esc(c.nome)}"
                 data-campo="nome-cena" data-s="${si}" data-c="${ci}" placeholder="Nome da cena">
          <span class="mz-contador">${c.criaturas.length} criatura${c.criaturas.length !== 1 ? 's' : ''}</span>
          <button class="mz-mover" data-acao="subir-cena" data-s="${si}" data-c="${ci}" ${semSubir} title="Mover para cima">↑</button>
          <button class="mz-mover" data-acao="descer-cena" data-s="${si}" data-c="${ci}" ${semDescer} title="Mover para baixo">↓</button>
          <button class="mz-mover mz-levar" data-acao="dup-cena" data-s="${si}" data-c="${ci}"
                  title="Duplicar esta cena — cria uma cópia logo abaixo, com criaturas, perigos e ambientes">⧉</button>
          <button class="mz-del" data-acao="del-cena" data-s="${si}" data-c="${ci}" title="Remover cena">✕</button>
        </div>
        <div class="mz-cena-corpo">
          ${construirBarraAmbientes(c, si, ci)}
          ${construirMasmorra(c, si, ci)}
          ${campoNotas(c, 'notas-cena', `data-s="${si}" data-c="${ci}"`)}
          ${critHtml}
          ${perigosHtml}
          ${blocoCapangas(c, si, ci)}
          <div class="mz-cena-acoes">
            <button class="mz-add mz-add--criatura" data-acao="add-criatura"
                    data-s="${si}" data-c="${ci}">＋ Adicionar criatura</button>
            <button class="mz-add mz-add--perigo" data-acao="abrir-perigos"
                    data-s="${si}" data-c="${ci}">⚠ Perigos complexos</button>
            <button class="mz-add mz-add--npc" data-acao="abrir-npcs"
                    data-s="${si}" data-c="${ci}"
                    title="Os bestiários, as galerias de NPCs e as ameaças que você criou ou modificou — busque e insira aqui mesmo">📕 Fichas prontas</button>
            <button class="mz-add mz-add--importar" data-acao="importar-ficha"
                    data-s="${si}" data-c="${ci}">📋 Importar do livro</button>
            ${marcasDaCena(c).length || (c.capangas || []).length ? `<button class="mz-add mz-add--fim" data-acao="fim-da-cena"
                    data-s="${si}" data-c="${ci}"
                    title="Fim da cena: libera o que as criaturas desta cena usaram (o «uma vez por cena», o «por rodada»), recarrega as habilidades de Recarga e dispensa os capangas invocados (o grupo sai da cena e as linhas, da Iniciativa). O «uma vez por dia» fica.">🧹 Fim da cena</button>` : ''}
          </div>
        </div>
      </div>`;
  }

  // ── BARRA DE CONDIÇÕES ATIVAS (topo da ficha) ────────────────────
  function construirBarraCondicoes(cr, ds) {
    const ativas = Array.isArray(cr.condicoesAtivas) ? cr.condicoesAtivas : [];
    let chips = '';
    ativas.forEach(chave => {
      const c = COND_POR_CHAVE[chave];
      if (!c) return;
      const cat = COND_CATEGORIAS[c.cat] || { rotulo: c.cat, cor: '#6e6256' };
      chips += `
        <span class="mz-cond-chip" style="--cor:${cat.cor}">
          <span class="mz-cond-info">
            <span class="mz-cond-nome">${esc(c.nome)}</span>
            <span class="mz-cond-cat">${esc(cat.rotulo)}</span>
          </span>
          <button class="mz-cond-x" data-acao="rem-condicao" data-cond="${c.chave}" ${ds}
                  title="Remover ${esc(c.nome)}">✕</button>
          <span class="mz-cond-tip">
            <span class="mz-cond-tip-topo">
              <strong>${esc(c.nome)}</strong>
              <span class="mz-cond-tip-cat" style="--cor:${cat.cor}">${esc(cat.rotulo)}</span>
            </span>
            <span class="mz-cond-tip-desc">${esc(c.desc)}</span>
          </span>
        </span>`;
    });
    return `
      <div class="mz-condicoes">
        <span class="mz-cond-titulo">Condições ativas</span>
        <div class="mz-cond-lista">
          ${chips}
          ${ativas.length === 0 ? '<span class="mz-cond-nenhuma">nenhuma</span>' : ''}
          <button class="mz-cond-add" data-acao="abrir-condicoes" ${ds}>＋ Condição</button>
        </div>
      </div>`;
  }

  // ── BARRA DE EFEITOS EM ÁREA (os do mestre, casados por NOME) ────
  //  A criatura não tem ficha para ler o `paraFicha`; aqui ela mostra os
  //  efeitos em área que a miram (12/11/2026, pedido dele). Só leitura — o
  //  mestre liga/desliga e remarca os alvos no painel da Iniciativa (✎).
  function construirBarraEfeitos(cr, ds) {
    if (!cr || !window.GA_EfeitosArea || !window.GA_EfeitosArea.paraNome) return '';
    const efs = window.GA_EfeitosArea.paraNome(cr.nome, cr.id) || [];
    if (!efs.length) return '';
    //  ∑ o número deste efeito entra nas contas dela; o clique desliga (e liga)
    const E = window.GA_EfeitosArea, nao = cr.areaNao || [];
    const somaBt = e => {
      if (!E.lerMods || !E.lerMods(e.texto, { tipo: 'morto-vivo' }).length) return '';
      const on = nao.indexOf(e.id) < 0;
      return `<button type="button" class="mz-cond-x mz-area-soma" data-acao="area-cr-soma" data-ea="${esc(e.id)}" ${ds} aria-pressed="${on}"
        aria-label="${esc((on ? 'Parar de somar ' : 'Somar ') + e.nome + ' nas contas desta criatura')}" title="${on ? 'Entra nas contas dela (ataque, dano, testes, Defesa). Clique para desligar.' : 'Só lembrete agora. Clique para somar nas contas dela.'}">${on ? '∑' : '∅'}</button>`;
    };
    const chips = efs.map(e => {
      const inimigo = e.rel === 'inimigo';
      const desc = (inimigo ? '⚔ contra ' : '🛡 em ') + (cr.nome || 'esta criatura') +
        (e.texto ? ': ' + e.texto : '') + (e.de ? ' · de ' + e.de : '') +
        (e.porTurno ? ' · ' + (e.porTurnoTipo === 'cura' ? '💚 cura ' : '💥 dano ') + e.porTurno + ' por turno' : '') +
        (e.duracao ? ' · ⏱ ' + e.duracao : '');
      return `
        <span class="mz-cond-chip mz-cond-chip--simples" style="--cor:${inimigo ? '#8a1c1c' : '#1f5c8a'}">
          <span class="mz-cond-nome">🔆 ${esc(e.nome)}${e.texto ? ' <small>(' + esc(e.texto) + ')</small>' : ''}</span>
          ${somaBt(e)}
          <span class="mz-cond-tip">
            <span class="mz-cond-tip-topo"><strong>🔆 ${esc(e.nome)}</strong></span>
            <span class="mz-cond-tip-desc">${esc(desc)}</span>
          </span>
        </span>`;
    }).join('');
    return `
      <div class="mz-condicoes mz-condicoes--sub">
        <span class="mz-cond-titulo">🔆 Efeitos em área</span>
        <div class="mz-cond-lista">${chips}</div>
      </div>`;
  }

  // ── CHIP GENÉRICO (tipo de criatura e habilidades gerais) ────────
  function _chipHtml(item, cor, acaoRem, ds) {
    return `
      <span class="mz-cond-chip mz-cond-chip--simples" style="--cor:${cor}">
        <span class="mz-cond-nome">${esc(item.nome)}</span>
        <button class="mz-cond-x" data-acao="${acaoRem}" data-chave="${item.chave}" ${ds}
                title="Remover ${esc(item.nome)}">✕</button>
        <span class="mz-cond-tip">
          <span class="mz-cond-tip-topo"><strong>${esc(item.nome)}</strong></span>
          <span class="mz-cond-tip-desc">${esc(item.desc)}</span>
        </span>
      </span>`;
  }

  // ── BARRA: TIPO DE CRIATURA (abaixo de "Tipo e tamanho") ─────────
  function construirBarraTipo(cr, ds) {
    const item = TIPO_POR_CHAVE[cr.tipoCriatura];
    return `
      <div class="mz-condicoes mz-condicoes--sub">
        <span class="mz-cond-titulo">Tipo de criatura · regras inerentes</span>
        <div class="mz-cond-lista">
          ${item ? _chipHtml(item, '#5c1a04', 'rem-tipo', ds) : '<span class="mz-cond-nenhuma">nenhum</span>'}
          <button class="mz-cond-add" data-acao="abrir-tipo" ${ds}>＋ Tipo</button>
        </div>
      </div>`;
  }

  // ── BARRA: VARIANTE DE MORTE (fim de combate) ────────────────────
  // Papel da ameaça + botão que resolve a sorte: lacaio morre ao cair;
  // solo/especial têm 50% de sobreviver (Ameaças de Arton). O select usa
  // data-campo="papel" (salvo pelo handler genérico de campos, sem render).
  function construirBarraMorte(cr, ds) {
    const papel = cr.papel || 'lacaio';
    const opt = (v, txt) => `<option value="${v}"${papel === v ? ' selected' : ''}>${txt}</option>`;
    const sm = cr.statusMorte;
    let resultado = '';
    if (sm) {
      const cls = sm.vivo ? 'mz-morte-res--vivo' : 'mz-morte-res--morto';
      const ico = sm.vivo ? '❤ Sobreviveu' : '☠ Morta';
      resultado = `
          <span class="mz-morte-res ${cls}">${ico}${sm.detalhe ? ' · ' + esc(sm.detalhe) : ''}</span>
          <button class="mz-cond-x" data-acao="limpar-morte" ${ds} title="Limpar resultado">✕</button>`;
    }
    return `
      <div class="mz-condicoes mz-condicoes--sub mz-morte">
        <span class="mz-cond-titulo">Fim de combate · variante de morte</span>
        <div class="mz-cond-lista">
          <select class="mz-morte-papel" data-campo="papel" ${ds}
                  title="Lacaio: morre ao cair a 0 PV. Solo / Especial: 50% de chance de sobreviver.">
            ${opt('lacaio', 'Lacaio')}${opt('solo', 'Solo')}${opt('especial', 'Especial')}
          </select>
          <button class="mz-cond-add mz-morte-btn" data-acao="resolver-morte" ${ds}
                  title="Resolver a sorte da criatura caída (Ameaças de Arton)">💀 Resolver</button>${resultado}
        </div>
      </div>`;
  }

  // ── 🦴 EXTRAIR RECURSOS DA CRIATURA VENCIDA (26/11/2026) ───────────
  //  Ameaças de Arton, p. 401–402 (regra opcional): o recurso sai da linha
  //  do tipo (Tab. 3-5), a quantidade do tamanho, a CD é 15 + ND, leva
  //  1 hora de Sobrevivência ou Ofício, e FALHANDO OS RECURSOS ESTRAGAM.
  //  Por isso a tentativa fica gravada na criatura (`cr.extracao`): a mesma
  //  carcaça não rende duas vezes. O ✕ apaga a tentativa — decisão do mestre.
  //  Deu certo → o recurso vai para a mochila da ficha aberta ou para o
  //  inventário de uma Base.
  function rnDaCriatura(cr) {
    const RN = window.GA_RECURSOS_NATURAIS;
    if (!RN || !cr.tipoTamanho) return null;
    return RN.daFicha({ tipo: cr.tipoTamanho, nd: cr.nd, texto: (cr.tesouro || '') + ' ' + htmlParaTexto(cr.equipamento || '') });
  }
  function rnValor(r, rec) {
    if (!rec) return '';
    if (rec.valePatamar && r.patamar) return 'T$ ' + r.patamar.valor.toLocaleString('pt-BR') + ' por unidade, em matéria-prima para ' + r.patamar.qualidade;
    return rec.chave === 'mantimento' ? 'vale como alimento, não em T$' : 'serve independente do patamar';
  }
  function construirBlocoExtracao(cr, ds) {
    const RN = window.GA_RECURSOS_NATURAIS;
    const r = rnDaCriatura(cr);
    if (!r) return '';
    const x = cr.extracao || {};
    const cab = `<summary class="mz-sub-cab">🦴 Extrair recursos <small>(${esc(r.tipoNome)} ${esc(r.tamanhoNome)} · ND ${esc(r.nd)})</small></summary>`;
    if (r.minuscula) return `<details class="mz-rn">${cab}<p class="mz-rn-nota">Criatura Minúscula: pequena demais para produzir recursos (Ameaças de Arton, p. 401).</p></details>`;
    const rec = x.recurso ? RN.recurso(x.recurso) : null;
    const cdTxt = r.cd != null ? 'CD <strong>' + r.cd + '</strong> (15 + ND ' + esc(r.nd) + ')' : 'CD 15 + ND (ND ' + esc(r.nd) + ' sem número — você define)';
    const chips = r.faixas.map(f => `<button type="button" class="mz-sit${x.recurso === f.recurso.chave ? ' mz-sit--on' : ''}" data-acao="rn-escolher" data-rn="${f.recurso.chave}" ${ds}
        title="${esc(f.recurso.vira)}" ${x.ok != null ? 'disabled' : ''}>${f.rotulo ? esc(f.rotulo) + ' ' : ''}${f.recurso.icone} ${esc(f.recurso.nome)}</button>`).join('');
    let corpo = '';
    if (x.ok == null) {
      corpo = `
        <p class="mz-rn-nota">Escolha o recurso que faz sentido para a criatura, ou role 1d6 na linha do ${esc(r.tipoNome)}:</p>
        <div class="mz-rn-chips">${chips}
          <button type="button" class="mz-cond-add" data-acao="rn-rolar" ${ds}>🎲 Rolar 1d6</button></div>
        ${x.d6 && !x.recurso ? '<p class="mz-rn-nota">1d6 = ' + x.d6 + ': o vão da tabela (é assim no livro). Escolha o recurso ou role de novo.</p>' : ''}
        ${x.d6 && x.recurso ? '<p class="mz-rn-nota">1d6 = ' + x.d6 + '</p>' : ''}
        ${r.vaos.length ? '<p class="mz-rn-nota">⚠ A linha do ' + esc(r.tipoNome) + ' deixa o ' + r.vaos.join(' e o ') + ' sem recurso (Tabela 3-5).</p>' : ''}
        ${r.especial ? '<p class="mz-rn-nota">ℹ Esta criatura já tem recurso especial no tesouro: ' + esc(r.especial) + ' Recurso natural é para quem não tem — complementar é decisão sua.</p>' : ''}
        <p class="mz-rn-conta"><strong>${r.unidades}</strong> unidade${r.unidades > 1 ? 's' : ''} (${esc(r.tamanhoNome)}) · 1 hora · Sobrevivência ou Ofício relacionado, ${cdTxt}. Falhando, os recursos estragam.</p>
        <div class="mz-rn-teste">
          <label>Resultado do teste <input type="number" class="mz-rn-num" data-rn-teste inputmode="numeric"></label>
          <button type="button" class="mz-cond-add" data-acao="rn-testar" ${ds} ${rec ? '' : 'disabled title="Escolha o recurso antes"'}>Conferir</button>
          ${r.cd == null ? `<button type="button" class="mz-cond-add" data-acao="rn-marcar" data-ok="1" ${ds} ${rec ? '' : 'disabled'}>✔ Passou</button>
            <button type="button" class="mz-cond-add" data-acao="rn-marcar" data-ok="0" ${ds} ${rec ? '' : 'disabled'}>✖ Falhou</button>` : ''}
        </div>`;
    } else if (!x.ok) {
      corpo = `<p class="mz-rn-res mz-rn-res--ruim">✖ Falhou${x.teste != null ? ' (' + x.teste + ' contra CD ' + r.cd + ')' : ''}: ${rec ? rec.icone + ' ' + esc(rec.nome) : 'o recurso'} estragou. Esta carcaça não rende mais.
        <button type="button" class="mz-cond-x" data-acao="rn-limpar" ${ds} title="Apagar a tentativa (decisão do mestre)">✕</button></p>`;
    } else {
      const bases = (window.GA_Bases && window.GA_Bases.lista) ? window.GA_Bases.lista() : [];
      corpo = `<p class="mz-rn-res">✔ Extraído${x.teste != null ? ' (' + x.teste + ' contra CD ' + r.cd + ')' : ''}: ${rec.icone} <strong>${esc(rec.nome)} × ${r.unidades}</strong> · ${esc(rnValor(r, rec))}.
        <button type="button" class="mz-cond-x" data-acao="rn-limpar" ${ds} title="Apagar a tentativa (decisão do mestre)">✕</button></p>
        ${x.entregue ? '<p class="mz-rn-nota">📦 ' + esc(x.entregue) + '</p>' : `
        <div class="mz-rn-chips">
          <button type="button" class="mz-cond-add" data-acao="rn-entregar" data-para="ficha" ${ds} title="Entra na mochila da ficha aberta na aba 📜 Ficha">🎒 Na ficha aberta</button>
          ${bases.map(b => `<button type="button" class="mz-cond-add" data-acao="rn-entregar" data-para="base" data-base="${esc(b.id)}" ${ds}>🏠 ${esc(b.nome)}</button>`).join('')}
        </div>`}`;
    }
    return `<details class="mz-rn"${cr.extracao ? ' open' : ''}>${cab}<div class="mz-rn-corpo">${corpo}
      <p class="mz-rn-fonte">📖 Ameaças de Arton, p. 401–402 · Tabelas 3-5 e 3-6</p></div></details>`;
  }
  function acaoExtracao(acao, alvo) {
    const cr = pegarCriatura(alvo); if (!cr) return;
    const RN = window.GA_RECURSOS_NATURAIS, r = rnDaCriatura(cr);
    if (!RN || !r) return;
    const x = cr.extracao = cr.extracao || {};
    if (acao === 'rn-limpar') { if (!confirm('Apagar esta tentativa de extração? A carcaça volta a poder ser extraída.')) return; cr.extracao = null; }
    else if (acao === 'rn-escolher') { x.recurso = alvo.dataset.rn; x.d6 = null; }
    else if (acao === 'rn-rolar') { const s = RN.sortear(r.tipo); x.d6 = s.d6; x.recurso = s.recurso ? s.recurso.chave : ''; }
    else if (acao === 'rn-testar') {
      const inp = alvo.parentElement.querySelector('[data-rn-teste]');
      const v = parseInt(inp && inp.value, 10);
      if (isNaN(v) || r.cd == null) { if (inp) inp.focus(); return; }
      x.teste = v; x.ok = v >= r.cd;
    } else if (acao === 'rn-marcar') { x.teste = null; x.ok = alvo.dataset.ok === '1'; }
    else if (acao === 'rn-entregar') {
      const rec = RN.recurso(x.recurso); if (!rec || !x.ok) return;
      const nome = rec.nome + ' de ' + (cr.nome || 'criatura');
      const obs = 'Recurso natural (Ameaças p. 401) · ' + rnValor(r, rec) + ' · vira: ' + rec.vira;
      if (alvo.dataset.para === 'ficha') {
        const res = window.GA_Ficha && window.GA_Ficha.receberItem
          ? window.GA_Ficha.receberItem({ nome: nome, qtd: r.unidades, espacos: 1, obs: obs, pagar: false }) : null;
        if (!res || !res.ok) { alert('Nenhuma ficha aberta — abra a ficha de quem vai levar na aba 📜 Ficha e clique de novo.'); return; }
        x.entregue = 'na mochila de ' + res.personagem + ' (espaço 1 por unidade — acerte na ficha se precisar)';
      } else {
        const ok = window.GA_Bases && window.GA_Bases.guardar && window.GA_Bases.guardar(alvo.dataset.base, nome + ' × ' + r.unidades + ' — ' + obs);
        if (!ok) return;
        x.entregue = 'no inventário da base ' + ok;
      }
    } else return;
    salvar(); render();
  }

  // ── FERRAMENTA: CRÍTICOS (efeitos & falhas, regras opcionais) ────
  // Rola Efeitos Críticos (Tab. 4-3/4-4) e Falhas Críticas (Tab. 4-6).
  // Os selects usam data-campo (salvos pelo handler genérico, sem render);
  // os botões disparam a rolagem. O <details> abre sozinho quando há
  // resultado, para que a rolagem (que re-renderiza) fique visível.
  function critResultadoHTML(cr, ds) {
    const r = cr.ultimoCritico;
    if (!r) return '';
    const cls = r.kind === 'falha' ? 'mz-crit-res--falha' : 'mz-crit-res--efeito';
    let acao = '';
    if (r.cond && r.cond.length && !r.aplicada) {
      const nomes = r.cond.map(ch => (COND_POR_CHAVE[ch] || {}).nome || ch).join(' + ');
      acao = `<button class="mz-crit-aplicar" data-acao="aplicar-cond-critico" ${ds}
                title="Adicionar à ficha como condição">＋ aplicar ${esc(nomes)}</button>`;
    } else if (r.aplicada) {
      acao = `<span class="mz-crit-aplicada">✓ condição aplicada</span>`;
    }
    return `
        <div class="mz-crit-res ${cls}">
          <button class="mz-cond-x mz-crit-x" data-acao="limpar-critico" ${ds} title="Limpar resultado">✕</button>
          <div class="mz-crit-res-cab">${esc(r.cab)}</div>
          <div class="mz-crit-res-rol">${r.rol}</div>
          <div class="mz-crit-res-efeito">${esc(r.efeito)}</div>
          ${acao}
        </div>`;
  }

  function construirBarraCriticos(cr, ds, si) {
    const G = window.GA_CRITICOS;
    if (!G) return '';
    const sel = (campo, opcoes, atual) =>
      `<select class="mz-crit-sel" data-campo="${campo}" ${ds} title="Salvo na ficha">` +
      opcoes.map(o => `<option value="${esc(o.key)}"${o.key === atual ? ' selected' : ''}>${esc(o.rot)}</option>`).join('') +
      `</select>`;
    return `
      <details class="mz-ferr mz-crit"${cr.ultimoCritico ? ' open' : ''}>
        <summary class="mz-ferr-sum">🎲 Críticos — efeitos &amp; falhas</summary>
        <div class="mz-ferr-corpo">
          <div class="mz-ferr-linha">
            <span class="mz-ferr-lbl">Dano</span>
            ${sel('critTipo', G.TIPO_OPCOES, cr.critTipo || 'corte')}
            ${sel('critMult', G.MULT_OPCOES, cr.critMult || 'x2')}
          </div>
          <div class="mz-ferr-linha">
            <span class="mz-ferr-lbl">Local</span>
            ${sel('critLocal', G.LOCAL_OPCOES, cr.critLocal || '')}
            <button type="button" class="mz-ferr-add" data-acao="rolar-efeito-critico" ${ds}
                    title="Rola localização (1d10) + severidade (1d10 + multiplicador) e mostra o efeito">🎯 Efeito</button>
          </div>
          ${regraCr(si, 'mirados') ? `<div class="mz-ferr-linha">
            <span class="mz-ferr-lbl">Mira</span>
            <button type="button" class="mz-ferr-add" data-acao="rolar-mira" data-mira="0" ${ds}
                    title="Ataque Mirado acertou e causou dano: o efeito de MENOR severidade da parte escolhida em Local (Heróis de Arton, p. 297)">🎯 Acerto mirado</button>
            ${regraCr(si, 'efeitosCriticos') ? '' : `<button type="button" class="mz-ferr-add" data-acao="rolar-mira" data-mira="1" ${ds} title="Ataque Mirado que foi crítico, sem a regra Efeitos Críticos: a severidade seguinte">🎯 Mirado e crítico</button>`}
          </div>` : ''}
          <div class="mz-ferr-linha">
            <span class="mz-ferr-lbl">Falha</span>
            <button type="button" class="mz-ferr-add" data-acao="rolar-falha-critica" ${ds}
                    title="Rola 1d100 na tabela de Falhas Críticas">💥 Falha (1d100)</button>
          </div>
          ${critResultadoHTML(cr, ds)}
          <p class="mz-ferr-nota">Severidade: 1d10 +0/+2/+3/+4 conforme ×2/×3/×4/×5+. Local em branco = 1d10 (use um fixo para Ataques Mirados). Energia = ácido, eletricidade, essência, fogo, frio, psíquico (sempre cabeça) e trevas. · T20, Tab. 4-3/4-4/4-6.</p>
        </div>
      </details>`;
  }

  // ── BARRA: HABILIDADES GERAIS (abaixo de "Condições especiais") ─
  function construirBarraHabilidades(cr, ds) {
    const arr = Array.isArray(cr.habilidades) ? cr.habilidades : [];
    let chips = '';
    arr.forEach(ch => {
      const item = HAB_POR_CHAVE[ch];
      if (item) chips += _chipHtml(item, '#6e5a44', 'rem-habilidade', ds);
    });
    return `
      <div class="mz-condicoes mz-condicoes--sub">
        <span class="mz-cond-titulo">Habilidades gerais · consulta</span>
        <div class="mz-cond-lista">
          ${chips}
          ${arr.length === 0 ? '<span class="mz-cond-nenhuma">nenhuma</span>' : ''}
          <button class="mz-cond-add" data-acao="abrir-habilidade" ${ds}>＋ Habilidade</button>
        </div>
      </div>`;
  }

  // ── BARRA: SENTIDOS (abaixo de "Tags · sentidos") ────────────────
  function construirBarraSentidos(cr, ds) {
    const arr = Array.isArray(cr.sentidos) ? cr.sentidos : [];
    let chips = '';
    arr.forEach(ch => {
      const item = SENTIDO_POR_CHAVE[ch];
      if (item) chips += _chipHtml(item, '#1f7a6b', 'rem-sentido', ds);
    });
    return `
      <div class="mz-condicoes mz-condicoes--sub">
        <span class="mz-cond-titulo">Sentidos · consulta</span>
        <div class="mz-cond-lista">
          ${chips}
          ${arr.length === 0 ? '<span class="mz-cond-nenhuma">nenhum</span>' : ''}
          <button class="mz-cond-add" data-acao="abrir-sentido" ${ds}>＋ Sentido</button>
        </div>
      </div>`;
  }

  // ── BLOCO: PODERES DA TORMENTA ───────────────────────────────────
  // Os poderes da tempestade rubra (GA_TORMENTA) crescem com a QUANTIDADE
  // de poderes que a ficha tem. O bloco faz essa soma sozinho e mostra o
  // valor JÁ somado de cada poder, com a conta embaixo.
  //
  // O que ele NÃO faz de propósito: encostar na Defesa, em Reflexos, em
  // Vontade ou em qualquer campo da ficha. A soma vive só aqui dentro —
  // o mestre lê o valor e usa na mesa. A perda de Carisma também é manual
  // (o aviso mostra a conta e lembra de ajustar a caixa "Atributos").
  function construirBlocoTormenta(cr, ds) {
    const G = window.GA_TORMENTA;
    if (!G) return '';
    const arr = Array.isArray(cr.poderesTormenta) ? cr.poderesTormenta : [];
    const n = arr.length;

    const btnAdd = `<button class="mz-amb-add mz-torm-add" data-acao="abrir-tormenta" ${ds}
                      title="Escolher poderes da Tormenta — os valores se somam sozinhos">＋ Poder</button>`;

    if (!n) {
      return `
          <div class="mz-ambientes mz-torm">
            <span class="mz-amb-titulo mz-torm-cab">🩸 Poderes da Tormenta${btnAdd}</span>
            <span class="mz-amb-nenhum">nenhum — ao marcar poderes da tempestade rubra, os valores de todos eles são somados aqui automaticamente conforme a quantidade.</span>
          </div>`;
    }

    let linhas = '';
    arr.forEach(chave => {
      const p = G.porChave[chave];
      if (!p) return;
      const e = p.escala(n) || {};
      const falta = G.faltando(chave, arr, _atributosDaCriatura(cr).Car);
      linhas += `
              <div class="mz-torm-item">
                <div class="mz-torm-item-cab">
                  <span class="mz-torm-nome">${esc(p.nome)}</span>
                  <span class="mz-torm-fonte">${esc(p.fonte)}</span>
                  <span class="mz-torm-valor">${esc(e.txt || '')}</span>
                  <button class="mz-cond-x" data-acao="rem-tormenta" data-chave="${esc(p.chave)}" ${ds}
                          title="Remover ${esc(p.nome)}">✕</button>
                </div>
                <div class="mz-torm-calc">${e.fixo
                  ? 'valor fixo — este poder não aumenta com a quantidade'
                  : '= ' + esc(e.calc || '')}</div>
                ${falta.length ? `<div class="mz-torm-falta">⚠ pré-requisito em falta: ${esc(falta.join(', '))}</div>` : ''}
                ${p.preReq ? `<div class="mz-torm-prereq">Pré-requisito: ${esc(p.preReq)}</div>` : ''}
                <details class="mz-torm-det">
                  <summary>Texto da regra</summary>
                  <p>${esc(p.desc)}</p>
                </details>
              </div>`;
    });

    const car = G.carismaPerdido(n);
    const carBase = numeroAtr((cr.atrs || {}).Car);
    const carEf = (carBase == null) ? null : carBase - car;
    return `
          <div class="mz-ambientes mz-torm mz-torm--on">
            <span class="mz-amb-titulo mz-torm-cab">🩸 Poderes da Tormenta
              <span class="mz-torm-conta">${n} poder${n !== 1 ? 'es' : ''} · valores já somados</span>${btnAdd}
            </span>
            <div class="mz-torm-aviso">
              <strong>Carisma já descontado.</strong> Pela regra, ${n} poder${n !== 1 ? 'es' : ''} da Tormenta
              custa${n !== 1 ? 'm' : ''} <strong>–${car} de Carisma</strong> (1 pelo primeiro poder, mais 1 a cada dois outros).
              ${carEf == null
                ? 'A caixa <em>Car</em> desta ficha está vazia (ou não é um número): preencha e o desconto entra sozinho.'
                : `A caixa <em>Car</em> guarda o valor base <strong>${_maisMenos(carBase)}</strong>; vale
                   <strong>${_maisMenos(carEf)}</strong> em tudo que usa Carisma — o 🎲 do atributo, a pílula Car
                   da nota de perícias e os pré-requisitos daqui.`}
              ${carEf != null && carEf < -5
                ? '<strong>Abaixo de Car –5: pela regra, a criatura vira NPC sob controle do mestre.</strong>'
                : 'Abaixo de Car –5, a criatura vira NPC sob controle do mestre.'}
            </div>
            <div class="mz-torm-lista">${linhas}</div>
            <p class="mz-torm-nota">Os valores acima já contam todos os ${n} poderes da ficha — marcar ou remover um poder recalcula todos os outros. Eles ficam só neste bloco: nada é somado na Defesa, nos testes de resistência ou nas perícias da ficha. A única exceção é o <strong>Carisma</strong>, que tem caixa própria e por isso se desconta sozinho.</p>
          </div>`;
  }

  // ── BLOCO: DISTINÇÕES (23/10/2026) ───────────────────────────────
  // Dá pra uma criatura/NPC os poderes de uma distinção do Heróis ou do
  // Deuses de Arton (window.GA_PODERES, grupo 'distincao'). O que é um
  // número fixo — sem depender de uma escolha feita a cada uso — entra
  // sozinho: teste de ataque e dano JÁ somados nos botões 🎯/💥 acima,
  // Fort/Ref/Von/Iniciativa JÁ somados ao clicar o 🎲 do stat, e
  // imunidade JÁ bloqueia a condição correspondente no modal de
  // Condições. O resto (Defesa, deslocamento, PV, PM, redução de dano,
  // outras resistências) é mostrado pronto, mas não é escrito nos
  // campos Padrão/Atual — o mestre soma na mão, do mesmo jeito que o
  // bloco de Poderes da Tormenta já faz pela Defesa/perícias/Carisma.
  // A tabela de quem dá o quê mora em js/distincoes-efeitos-data.js;
  // poder sem entrada lá continua só como texto (a maioria: gasta PM
  // por uso, exige escolha, ou é de fabricar/invocar — ver o arquivo).
  function _fmtSinal(v) { return (v >= 0 ? '+' : '') + v; }
  function _valorOuFn(x, n) { return typeof x === 'function' ? x(n) : x; }

  function distincoesDaBase() {
    const todas = Array.isArray(window.GA_PODERES) ? window.GA_PODERES : [];
    const mapa = {};
    todas.forEach(p => {
      if (p.grupo !== 'distincao' || !p.distincao) return;
      const d = mapa[p.distincao] || (mapa[p.distincao] = {
        slug: p.distincao, nome: (p.tags || p.distincao).split(' · ')[0],
        livro: p.livro, pagIni: p.pagina || 0, pagFim: p.pagina || 0, marca: null, poderes: [],
      });
      if (p.pagina) { d.pagIni = d.pagIni ? Math.min(d.pagIni, p.pagina) : p.pagina; d.pagFim = Math.max(d.pagFim, p.pagina); }
      if (p.marca) d.marca = p; else d.poderes.push(p);
    });
    return Object.keys(mapa).map(k => mapa[k]).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  // Lista achatada pro modal "＋ Distinção" (365 poderes + marcas, uma
  // linha por poder, agrupados por distinção e com a marca primeiro em
  // cada grupo) — reaproveita o modal genérico de lista (como Tormenta).
  function _itensDistincaoPicker() {
    const base = window.GA_PODERES || [];
    const nomeDist = {};
    distincoesDaBase().forEach(d => { nomeDist[d.slug] = d.nome; });
    return base.filter(p => p.grupo === 'distincao').map(p => ({
      chave: p.id, nome: p.nome, marca: !!p.marca,
      distincaoNome: nomeDist[p.distincao] || p.distincao,
      fonte: (nomeDist[p.distincao] || p.distincao) + (p.marca ? ' · marca' : ''),
      desc: (p.texto || []).join(' '),
    })).sort((a, b) => a.distincaoNome.localeCompare(b.distincaoNome, 'pt-BR') ||
                       (a.marca === b.marca ? 0 : (a.marca ? -1 : 1)));
  }
  // Poderes DAQUELA distinção que a criatura tem, sem contar a marca —
  // a mesma conta de js/ficha-distincoes.js (nDistincao em js/ficha.js).
  function nDistincaoCriatura(cr, slug) {
    const base = window.GA_PODERES || [];
    return (cr.distincoes || []).filter(id => {
      const p = base.find(x => x.id === id);
      return p && p.grupo === 'distincao' && p.distincao === slug && !p.marca;
    }).length;
  }
  function temMarcaDistCriatura(cr, slug) {
    const base = window.GA_PODERES || [];
    return (cr.distincoes || []).some(id => {
      const p = base.find(x => x.id === id);
      return p && p.grupo === 'distincao' && p.distincao === slug && p.marca;
    });
  }
  function efeitosDoPoder(id, n) {
    const lista = (window.GA_DISTINCOES_EFEITOS || {})[id];
    return Array.isArray(lista) ? lista : [];
  }
  // Todos os efeitos automáticos da criatura, já com `n` resolvido por
  // distinção (um poder pode ter mais de um efeito).
  function efeitosDaCriatura(cr) {
    const base = window.GA_PODERES || [];
    const out = [];
    (cr.distincoes || []).forEach(id => {
      const p = base.find(x => x.id === id);
      if (!p) return;
      const n = nDistincaoCriatura(cr, p.distincao);
      efeitosDoPoder(id, n).forEach(ef => out.push({ id: id, poder: p, n: n, ef: ef }));
    });
    return out;
  }
  const STAT_TIPOS_DIST = ['defesa', 'fortitude', 'reflexos', 'vontade', 'iniciativa', 'percepcao', 'deslocamento', 'pv', 'pm'];
  // Soma viva: ataque/dano (sempre entram nos botões de rolar; os
  // condicionais só quando o interruptor da ficha estiver ligado) e o
  // total "sempre" de cada stat (Defesa, Fort/Ref/Von/Iniciativa,
  // deslocamento, PV, PM) — os condicionais desses ficam só na nota,
  // nunca somados sozinhos aqui.
  function bonusVivosDistincao(cr) {
    const r = { ataque: 0, danoBonus: 0, danoDados: [], porStat: {} };
    efeitosDaCriatura(cr).forEach(({ id, n, ef }) => {
      if (ef.tipo === 'ataque' || ef.tipo === 'dano' || ef.tipo === 'ataqueDano') {
        const ligado = ef.modo !== 'condicional' || (cr.distincoesAtivos || []).indexOf(id) >= 0;
        if (!ligado) return;
        if (ef.tipo === 'ataque' || ef.tipo === 'ataqueDano') r.ataque += _valorOuFn(ef.bonus, n) || 0;
        if (ef.tipo === 'dano' || ef.tipo === 'ataqueDano') {
          r.danoBonus += _valorOuFn(ef.bonus, n) || 0;
          const d = _valorOuFn(ef.dado, n);
          if (d) r.danoDados.push(d);
        }
        return;
      }
      if (STAT_TIPOS_DIST.indexOf(ef.tipo) >= 0 && ef.modo !== 'condicional') {
        const v = ef.tipo === 'deslocamento' ? _valorOuFn(ef.metros, n) : _valorOuFn(ef.bonus, n);
        if (v) r.porStat[ef.tipo] = (r.porStat[ef.tipo] || 0) + v;
      }
    });
    return r;
  }
  // Quais chaves de CONDICOES ficam bloqueadas por imunidade de
  // distinção, e por qual poder (pro aviso no modal de Condições).
  function condicoesBloqueadasDistincao(cr) {
    const bloqueadas = {};
    efeitosDaCriatura(cr).forEach(({ poder, ef }) => {
      if (ef.tipo !== 'imunidade') return;
      (ef.condCategorias || []).forEach(catKey => {
        CONDICOES.filter(c => c.cat === catKey).forEach(c => { bloqueadas[c.chave] = poder.nome; });
      });
      (ef.condChaves || []).forEach(ch => { bloqueadas[ch] = poder.nome; });
    });
    return bloqueadas;
  }
  // Tira da lista de condições ativas qualquer uma que a imunidade
  // atual bloqueie — chamada ao marcar/desmarcar poder de distinção.
  function aplicarBloqueiosImunidade(cr) {
    const bloqueadas = condicoesBloqueadasDistincao(cr);
    cr.condicoesAtivas = (cr.condicoesAtivas || []).filter(ch => !bloqueadas[ch]);
  }
  function _nomesImunidade(ef) {
    const nomes = [];
    (ef.condCategorias || []).forEach(c => nomes.push((COND_CATEGORIAS[c] || {}).rotulo || c));
    (ef.condChaves || []).forEach(c => nomes.push((COND_POR_CHAVE[c] || {}).nome || c));
    return nomes.join(', ');
  }
  // Descreve um efeito já com `n` resolvido — usado no cartão da
  // distinção (não no resumo do topo, que soma tudo de uma vez).
  function _descreverEfeitoDist(ef, n) {
    const partes = [];
    if (ef.tipo === 'ataque')      partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} no teste de ataque`);
    if (ef.tipo === 'ataqueDano')  partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} no teste de ataque e no dano`);
    if (ef.tipo === 'dano') {
      const b = _valorOuFn(ef.bonus, n); if (b) partes.push(`${_fmtSinal(b)} no dano`);
      const d = _valorOuFn(ef.dado, n); if (d) partes.push(`${d} no dano`);
    }
    if (ef.tipo === 'defesa')      partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} na Defesa`);
    if (ef.tipo === 'iniciativa')  partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} em Iniciativa`);
    if (ef.tipo === 'fortitude')   partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} em Fortitude`);
    if (ef.tipo === 'reflexos')    partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} em Reflexos`);
    if (ef.tipo === 'vontade')     partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} em Vontade`);
    if (ef.tipo === 'pv')          partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} PV`);
    if (ef.tipo === 'pm')          partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} PM`);
    if (ef.tipo === 'deslocamento') partes.push(`${_fmtSinal(_valorOuFn(ef.metros, n))}m de deslocamento`);
    if (ef.tipo === 'rd')          partes.push(`RD ${_valorOuFn(ef.valorRD, n)}${ef.tipoDano ? ' contra ' + ef.tipoDano : ''}`);
    if (ef.tipo === 'resistencia') partes.push(`${_fmtSinal(_valorOuFn(ef.bonus, n))} em testes de resistência${ef.tipoDano ? ' contra ' + ef.tipoDano : ''}`);
    if (ef.tipo === 'imunidade')   partes.push(`imunidade a ${_nomesImunidade(ef)}`);
    let txt = partes.join(' · ');
    if (ef.cond) txt += ` (${ef.cond})`;
    if (ef.excecao) txt += ` — ressalva do livro: ${ef.excecao}`;
    return txt;
  }

  function construirBlocoDistincoes(cr, ds) {
    const base = window.GA_PODERES || [];
    if (!base.length) return '';
    const anexadas = {};
    (cr.distincoes || []).forEach(id => {
      const p = base.find(x => x.id === id);
      if (!p) return;
      (anexadas[p.distincao] || (anexadas[p.distincao] = [])).push(p);
    });
    const slugs = Object.keys(anexadas);
    const btnAdd = `<button class="mz-amb-add mz-dist-add" data-acao="abrir-distincao" ${ds}
                      title="Escolher poderes de uma distinção">＋ Distinção</button>`;

    if (!slugs.length) {
      return `
          <div class="mz-ambientes mz-dist">
            <span class="mz-amb-titulo mz-dist-cab">🎖 Distinções${btnAdd}</span>
            <span class="mz-amb-nenhum">nenhuma — dá pra dar a um NPC os poderes de uma distinção (Heróis/Deuses de Arton); bônus de ataque, dano, Defesa, resistências e imunidades já entram sozinhos.</span>
          </div>`;
    }

    const bd = bonusVivosDistincao(cr);
    let resumo = '';
    const partesAtkDano = [];
    if (bd.ataque) partesAtkDano.push(`${_fmtSinal(bd.ataque)} no teste de ataque`);
    if (bd.danoBonus) partesAtkDano.push(`${_fmtSinal(bd.danoBonus)} no dano`);
    bd.danoDados.forEach(d => partesAtkDano.push(`${d} no dano`));
    if (partesAtkDano.length) resumo += `<div class="mz-dist-resumo-item">🎯 Já somado nos botões 🎯/💥 acima: ${esc(partesAtkDano.join(' · '))}</div>`;
    ['fortitude', 'reflexos', 'vontade', 'iniciativa', 'percepcao'].forEach(st => {
      if (!bd.porStat[st]) return;
      const info = STATS.find(s => s.chave === st);
      resumo += `<div class="mz-dist-resumo-item">🎲 Já somado ao rolar ${esc(info ? info.rotulo : st)}: ${esc(_fmtSinal(bd.porStat[st]))}</div>`;
    });
    ['defesa', 'deslocamento', 'pv', 'pm'].forEach(st => {
      if (!bd.porStat[st]) return;
      const info = STATS.find(s => s.chave === st);
      const unidade = st === 'deslocamento' ? 'm' : '';
      resumo += `<div class="mz-dist-resumo-item">✎ Some na mão em ${esc(info ? info.rotulo : st)} (Padrão/Atual): ${esc(_fmtSinal(bd.porStat[st]))}${unidade}</div>`;
    });
    const bloqueadas = condicoesBloqueadasDistincao(cr);
    const nomesBloqueadas = Object.keys(bloqueadas).map(ch => (COND_POR_CHAVE[ch] || {}).nome || ch);
    if (nomesBloqueadas.length) resumo += `<div class="mz-dist-resumo-item">🚫 Bloqueadas no modal de Condições: ${esc(nomesBloqueadas.join(', '))}</div>`;

    let cartoes = '';
    slugs.forEach(slug => {
      const dBase = distincoesDaBase().find(d => d.slug === slug);
      const nome = dBase ? dBase.nome : slug;
      const n = nDistincaoCriatura(cr, slug);
      const temMarca = temMarcaDistCriatura(cr, slug);
      const poderes = anexadas[slug].slice().sort((a, b) => (a.marca === b.marca) ? 0 : (a.marca ? -1 : 1));
      let linhasPoder = '';
      poderes.forEach(p => {
        const efs = efeitosDoPoder(p.id, n);
        const escala = window.GA_FICHA_DISTINCOES ? window.GA_FICHA_DISTINCOES.escala(p.id, n) : null;
        let notas = '';
        efs.forEach(ef => {
          const txt = _descreverEfeitoDist(ef, n);
          const ligavel = (ef.tipo === 'ataque' || ef.tipo === 'dano' || ef.tipo === 'ataqueDano') && ef.modo === 'condicional';
          if (ligavel) {
            const ativo = (cr.distincoesAtivos || []).indexOf(p.id) >= 0;
            notas += `
              <button type="button" class="mz-dist-toggle ${ativo ? 'mz-dist-toggle--on' : ''}"
                      data-acao="dist-toggle-ativo" data-poder="${esc(p.id)}" ${ds}
                      title="Ligar/desligar este bônus condicional nos botões de rolar">
                ${ativo ? '☑' : '☐'} ${esc(txt)}
              </button>`;
          } else {
            notas += `<div class="mz-torm-valor">✓ ${esc(txt)}</div>`;
          }
        });
        linhasPoder += `
          <div class="mz-torm-item">
            <div class="mz-torm-item-cab">
              <span class="mz-torm-nome">${p.marca ? '🏷 ' : ''}${esc(p.nome)}</span>
              <button class="mz-cond-x" data-acao="rem-distincao" data-poder="${esc(p.id)}" ${ds} title="Remover ${esc(p.nome)}">✕</button>
            </div>
            ${escala ? `<div class="mz-torm-calc">${esc(escala.txt)} — ${esc(escala.calc)}</div>` : ''}
            ${notas}
            <details class="mz-torm-det"><summary>Texto da regra</summary><p>${esc((p.texto || []).join(' '))}</p></details>
          </div>`;
      });
      const avisoMarca = (!temMarca && dBase && dBase.marca) ? `
        <p class="mz-torm-falta">🎖 Ainda sem a marca <strong>${esc(dBase.marca.nome)}</strong> — ela é automática ao entrar na distinção (o livro diz isso), mas este sistema não a adiciona sozinha; marque-a na lista se fizer sentido.</p>` : '';
      cartoes += `
          <div class="mz-torm mz-torm--on mz-dist-card">
            <span class="mz-amb-titulo mz-torm-cab">🎖 ${esc(nome)}
              <span class="mz-torm-conta">${temMarca ? 'marca + ' : ''}${n} poder${n !== 1 ? 'es' : ''}</span>
              <button class="mz-cond-x" data-acao="rem-distincao-toda" data-dist="${esc(slug)}" ${ds} title="Remover a distinção inteira">✕ toda</button>
            </span>
            ${avisoMarca}
            <div class="mz-torm-lista">${linhasPoder}</div>
          </div>`;
    });

    return `
          <div class="mz-ambientes mz-dist mz-dist--on">
            <span class="mz-amb-titulo mz-dist-cab">🎖 Distinções${btnAdd}</span>
            ${resumo ? `<div class="mz-torm-aviso">${resumo}</div>` : ''}
            ${cartoes}
            <p class="mz-torm-nota">Número fixo (ataque, dano, Defesa, deslocamento, PV, PM, Fort/Ref/Von/Iniciativa, resistências, imunidades) entra sozinho, do jeito descrito acima. O resto do poder — PM por uso, escolhas, invocar aliado, fabricar item — continua só no texto da regra; aplique na mão.</p>
          </div>`;
  }

  // Bloco "🐎 Montaria" da criatura: escolhe uma montaria (de window.MONTARIAS,
  // agrupada por fonte) e o nível (iniciante/veterano/mestre), mostrando o
  // benefício correspondente. Ex.: um necromante num Cavalo Esqueleto.
  function construirBlocoMontaria(cr, ds) {
    const monts = window.MONTARIAS || [];
    const m = cr.montaria || { chave: '', nivel: 'iniciante' };
    if (!monts.length) return '';

    const fontes = [];
    monts.forEach(x => { if (fontes.indexOf(x.fonte) < 0) fontes.push(x.fonte); });
    let opts = `<option value="">— sem montaria —</option>`;
    fontes.forEach(f => {
      let o = '';
      monts.filter(x => x.fonte === f).forEach(x => {
        o += `<option value="${esc(x.nome)}" ${x.nome === m.chave ? 'selected' : ''}>${esc(x.nome)}${x.tamanho ? ' (' + esc(x.tamanho) + ')' : ''}</option>`;
      });
      opts += `<optgroup label="${esc(f)}">${o}</optgroup>`;
    });
    const niveis = [['iniciante', 'Iniciante'], ['veterano', 'Veterano'], ['mestre', 'Mestre']]
      .map(([v, r]) => `<option value="${v}" ${m.nivel === v ? 'selected' : ''}>${r}</option>`).join('');

    // Benefícios: mostra o do nível escolhido E o de todos os níveis abaixo —
    // efeitos de níveis menores continuam valendo (ex.: num parceiro Mestre,
    // os benefícios de Iniciante e Veterano ainda podem ser usados).
    let detalhe = '';
    if (m.chave) {
      const def = monts.find(x => x.nome === m.chave);
      if (def) {
        const escala = [
          ['iniciante', 'Iniciante', def.ini],
          ['veterano',  'Veterano',  def.vet],
          ['mestre',    'Mestre',    def.mes],
        ];
        const ate = Math.max(0, escala.findIndex(n => n[0] === m.nivel));
        const linhas = escala.slice(0, ate + 1).map(([nv, rot, txt]) => `
          <div class="mz-mont-beneficio${nv === m.nivel ? ' mz-mont-beneficio--ativo' : ''}">
            <span class="mz-mont-nivel-rot">${rot}</span>
            <span class="mz-mont-txt">${esc(txt || '—')}</span>
          </div>`).join('');
        detalhe = `${linhas}
          ${def.obs ? `<div class="mz-mont-obs">${esc(def.obs)}</div>` : ''}`;
      }
    }

    return `
      <div class="mz-mont">
        <div class="mz-mont-linha">
          <span class="mz-mont-icone" title="Montaria da criatura">🐎</span>
          <select class="mz-mont-sel" data-campo="montaria-chave" ${ds} title="Montaria da criatura">${opts}</select>
          <select class="mz-mont-nivel" data-campo="montaria-nivel" ${ds} title="Nível da montaria" ${m.chave ? '' : 'disabled'}>${niveis}</select>
        </div>
        ${detalhe}
      </div>`;
  }

  // ── ROLAR ATAQUE & DANO (17/10/2026) ─────────────────────────────
  //  Lê a caixa "Ataque e Habilidades" e reconhece as linhas no formato
  //  do livro ("Corpo a Corpo Maça +13 (1d8+13)."), pra desenhar um botão
  //  de ataque e um de dano do lado de cada uma — sem tocar no texto, só
  //  lendo (igual ao "Invocar", mais abaixo). Pensado pro Painel de
  //  Combate com várias fichas: em vez de rolar no rolador solto e ficar
  //  procurando qual bônus é de qual criatura, o botão já sai do nome
  //  certo.
  //
  //  O QUE É "SEGURO" EXTRAIR: o livro escreve várias coisas na MESMA
  //  frase além do dado — tipo de dano, margem de ameaça (ex. "19/x3"),
  //  "mais 2d6 de veneno", "alcance médio". Extrair tudo isso certo pra
  //  TODA criatura do livro não é confiável (o formato varia demais) —
  //  então só o PRIMEIRO "NdM(+/-B)" dentro do parêntese vira botão de
  //  dano, e o parêntese INTEIRO, por extenso, fica ao lado — o mestre
  //  vê o que falta aplicar na mão (crítico, veneno etc.), em vez de um
  //  número bonito e errado.
  //
  //  Testado com as ~550 sentenças de ataque reais dos livros importados
  //  (script Node descartável, não guardado no repo): 739 de 761
  //  sub-ataques reconhecidos, e as poucas exceções (sem bônus — "acerto
  //  automático", ou sem dado nenhum) ficam sem botão, nunca com número
  //  inventado.
  function dividirForaDeParenteses(txt, seps) {
    const partes = [];
    let prof = 0, inicio = 0, i = 0;
    while (i < txt.length) {
      const ch = txt[i];
      if (ch === '(') prof++;
      else if (ch === ')') prof = Math.max(0, prof - 1);
      if (prof === 0) {
        let casou = null;
        for (let k = 0; k < seps.length; k++) {
          if (txt.startsWith(seps[k], i)) { casou = seps[k]; break; }
        }
        if (casou) { partes.push(txt.slice(inicio, i)); i += casou.length; inicio = i; continue; }
      }
      i++;
    }
    partes.push(txt.slice(inicio));
    return partes.map(p => p.trim()).filter(Boolean);
  }
  function parsearAtaqueLinha(txt0) {
    const txt = String(txt0 || '').replace(/–|−/g, '-');
    // nome + bônus (com ou sem espaço depois do sinal — o livro às vezes
    // escreve "+ 26" por erro de diagramação) + o que está no parêntese
    const m = /^(.*?)([+-]\s*\d+)(?:\s*x\d+)?\s*\(([^)]*)\)/.exec(txt);
    if (!m) return null;
    const nome = m[1].replace(/\bx\d+\b/gi, '').trim().replace(/\s{2,}/g, ' ');
    if (!nome) return null;
    const bonus = m[2].replace(/\s+/g, '');
    const dentro = m[3];
    const dm = /(\d+d\d+(?:\s*[+-]\s*\d+)?)/.exec(dentro);
    return {
      nome: nome, bonus: bonus, dentro: dentro,
      dado: dm ? dm[1].replace(/\s+/g, '') : '',
    };
  }
  function ataquesDe(cr) {
    //  sem o htmlParaTexto da página (nos testes), o leitor de linhas daqui
    const texto = (typeof htmlParaTexto === 'function') ? htmlParaTexto(cr.ataques || '') : textoDasLinhas(cr.ataques).join(' ');
    if (!texto) return [];
    const achados = [];
    const vistos = {};
    const reBloco = /(\bCorpo a Corpo|À Dist[âa]ncia)\s+([^.]+?)\./g;
    let mb;
    while ((mb = reBloco.exec(texto))) {
      dividirForaDeParenteses(mb[2], [' e ', ', ', ' ou ']).forEach(parte => {
        const r = parsearAtaqueLinha(parte);
        if (!r || !r.dado) return;             // sem bônus ou sem dado: sem botão
        const chave = r.nome.toLowerCase() + '|' + r.bonus + '|' + r.dado;
        if (vistos[chave]) return;
        vistos[chave] = 1;
        r.corpo = /^Corpo/i.test(mb[1]);
        achados.push(r);
      });
    }
    return achados;
  }
  // Soma o bônus de ataque/dano (número) a um bônus impresso "+26"/"-2".
  function _somarBonusTexto(bonusTxt, extra) {
    if (!extra) return bonusTxt;
    const atual = parseInt(String(bonusTxt || '0').replace(/\s+/g, ''), 10) || 0;
    const total = atual + extra;
    return (total >= 0 ? '+' : '') + total;
  }
  // Soma bônus/dado extra a uma expressão de dano "2d6+13" (ou similar).
  function _somarDadoDano(dadoTxt, extraBonus, extraDados) {
    let txt = String(dadoTxt || '');
    if (extraBonus) {
      const m = /^(\d+d\d+)([+-]\d+)?$/.exec(txt);
      if (m) {
        const novo = (parseInt(m[2] || '0', 10)) + extraBonus;
        txt = m[1] + (novo ? (novo >= 0 ? '+' + novo : String(novo)) : '');
      } else {
        txt += (extraBonus >= 0 ? '+' : '') + extraBonus;
      }
    }
    (extraDados || []).forEach(d => { txt += d; });
    return txt;
  }
  //  ── SITUAÇÕES ESPECIAIS NOS ATAQUES DA CRIATURA (Tabela 5-3, p. 239) ──
  //  26/11/2026, a título de TESTE (pedido dele: "quero ver o que você vai
  //  fazer"). As mesmas situações da ficha do jogador, em chips por criatura:
  //  o que está ligado entra no 🎯 ataque; camuflagem e cegueira rolam o d10
  //  de falha junto. O que é Defesa do ALVO vira o mesmo número no ataque.
  const SIT_CR = [
    { k: 'flanqueando', rot: 'Flanqueando', corpo: 2, dica: '+2 no ataque corpo a corpo' },
    { k: 'elevado', rot: 'Posição elevada', v: 2, dica: '+2 no ataque' },
    { k: 'caido', rot: 'Caída', v: -5, dica: '−5 no ataque' },
    { k: 'ofuscado', rot: 'Ofuscada', v: -2, dica: '−2 no ataque' },
    { k: 'invisivel', rot: 'Invisível', v: 5, dica: '+5 no ataque (não contra alvo cego)' },
    { k: 'cego', rot: 'Cega', falha: 50, dica: '50% de chance de falha' },
  ];
  const SIT_CR_ALVO = [
    { k: 'alvoCaido', rot: 'Alvo caído', corpo: 5, distancia: -5, dica: 'Defesa −5 contra corpo a corpo, +5 contra distância' },
    { k: 'alvoCego', rot: 'Alvo cego', v: 5, dica: 'Defesa −5' },
    { k: 'alvoDesprevenido', rot: 'Alvo desprevenido', v: 5, dica: 'Defesa −5 (o surpreendido também fica assim)' },
    { k: 'alvoCobertura', rot: 'Cobertura leve', v: -5, dica: 'Defesa +5' },
    { k: 'camLeve', rot: 'Camuflagem leve', falha: 20, dica: '20% de falha (1–2 no d10)' },
    { k: 'camTotal', rot: 'Camuflagem total', falha: 50, dica: '50% de falha (1–5 no d10)' },
  ];
  //  As que só existem com uma regra opcional ligada na campanha da sessão.
  const SIT_CR_OPC = [
    { k: 'miraMembro', regra: 'mirados', rot: '🎯 Mirar em membro ou tronco', v: -5, dica: '−5 no ataque; acertando e causando dano, o efeito crítico de menor severidade da parte' },
    { k: 'miraCabeca', regra: 'mirados', rot: '🎯 Mirar na cabeça', v: -10, dica: '−10 no ataque' },
    { k: 'costas', regra: 'posicionamento', rot: 'Alvo pela retaguarda', v: 2, dica: 'o alvo fica vulnerável contra ataques na retaguarda (Defesa −2)' },
    { k: 'cobReflexos', regra: 'coberturaLeve', rot: 'Ela em cobertura leve: +5 Reflexos', dica: 'soma no 🎲 de Reflexos dela, contra efeitos vindos do outro lado da cobertura' },
  ];
  // ── ± OS NÚMEROS DOS 🔆 NA CRIATURA (12/12/2026, ideia 49) ──────────
  //  A Oração do clérigo dá −2 aos inimigos na área e a ficha do jogador já
  //  somava o lado dele; a criatura ficava com o mestre, de cabeça. Os números
  //  do texto (os mesmos que a ficha lê: D.lerEfeito) entram no 🎯 ataque, no
  //  💥 dano, nos testes, na Defesa que vai ao alvo e ao mapa e no deslocamento.
  //  O que está escrito nas caixas não muda. O ∑ do chip desliga um efeito.
  function modsDaArea(cr) {
    const E = window.GA_EfeitosArea, l = [];
    if (!cr || !E || !E.paraNome || !E.lerMods) return l;
    const tipo = String(cr.tipoTamanho || '') + ' ' + ((TIPO_POR_CHAVE[cr.tipoCriatura] || {}).nome || '');
    (E.paraNome(cr.nome, cr.id) || []).forEach(e => {
      if ((cr.areaNao || []).indexOf(e.id) >= 0) return;
      E.lerMods(e.texto, { tipo: tipo }).forEach(m => l.push(Object.assign({ fonte: e.nome, magia: e.magia, soma: e.soma }, m)));
    });
    return l;
  }
  function somaDaArea(cr, alvo, chave, lista) {
    const D = window.GA_FichaData, l = lista || modsDaArea(cr);
    if (!l.length || !D || !D.contaEfeitos) return 0;
    //  o ataque da criatura é um teste de Luta ou Pontaria: o que pega a perícia pega ele
    return alvo === 'ataque' ? D.contaEfeitos(l, 'pericia', chave) + D.contaEfeitos(l, 'ataque', chave) : D.contaEfeitos(l, alvo, chave);
  }
  //  de onde veio, para a dica: "Oração, Perdição"
  function fontesDaArea(cr, alvo, chave, lista) {
    const D = window.GA_FichaData, toca = m => D.efeitoToca(m.alc, m.qual, alvo, chave) || (alvo === 'ataque' && D.efeitoToca(m.alc, m.qual, 'pericia', chave));
    return Array.from(new Set((lista || modsDaArea(cr)).filter(toca).map(m => m.fonte))).join(', ');
  }
  function situacaoCr(cr, corpo, si) {
    const sit = cr.situacao || {};
    let soma = 0, falha = 0; const partes = [];
    const les = penLesaoCr(cr, si);
    if (les) { soma -= les; partes.push('lesões −' + les); }
    const ar = modsDaArea(cr), per = corpo ? 'luta' : 'pontaria', va = somaDaArea(cr, 'ataque', per, ar);
    if (va) { soma += va; partes.push('🔆 ' + fontesDaArea(cr, 'ataque', per, ar) + ' ' + (va > 0 ? '+' : '−') + Math.abs(va)); }
    SIT_CR.concat(SIT_CR_ALVO, SIT_CR_OPC).forEach(x => {
      if (!sit[x.k] || (x.regra && !regraCr(si, x.regra))) return;
      if (x.k === 'invisivel' && sit.alvoCego) return;
      let v = x.v || 0;
      if (x.corpo !== undefined || x.distancia !== undefined) v = corpo ? (x.corpo || 0) : (x.distancia || 0);
      if (v) { soma += v; partes.push(x.rot + ' ' + (v > 0 ? '+' : '−') + Math.abs(v)); }
      if (x.falha) falha = Math.max(falha, x.falha);
    });
    return { soma, partes, falha };
  }
  // ═══ ⚖ AS REGRAS DA MESA NAS CRIATURAS (01/12/2026, pedido dele) ═══
  //  Conferidas uma a uma no Heróis de Arton (p. 296–304):
  //   • valem para QUALQUER atacante ou alvo: Ataques Mirados ("sempre que
  //     faz um ataque"), Efeitos Críticos, Falhas Críticas, Cobertura Leve
  //     e Efeitos, Posicionamento ("cada combatente");
  //   • falam de AMEAÇA com todas as letras: Ataques de Oportunidade
  //     (quantos por rodada, pelo patamar) e Escalando Criaturas;
  //   • são de PERSONAGEM, e aqui só se o mestre quiser (nascem desligadas):
  //     Defesa Épica (fala em nível, e criatura tem ND), Morte Alternativa
  //     ("muda a forma como personagens morrem") e Lesões;
  //   • NÃO vale: Desafiando a Morte — "os personagens não podem morrer,
  //     mas não falamos nada de NPCs…" (p. 297).
  //  A campanha é a da SESSÃO; sessão sem campanha usa a que está aberta.
  function regraCr(si, k) {
    const R = window.GA_RegrasMesa, s = dados.sessoes[+si];
    return !!(R && s && R.vale({ mesa: s.mesa || (window.GA_Sala && window.GA_Sala.id) || '' }, k));
  }
  //  p. 297: iniciante (ND 1 a 4) 1 · veterano (5 a 10) 2 · campeão (11 a
  //  16) 3 · lenda (17 a 20) 4 · S e S+ ilimitados. Sem ND legível: null.
  function oportunidadesDoND(nd) {
    const v = _ndValor(nd);
    if (v === 900 || v === 901) return Infinity;
    if (v < 0 || v > 100) return null;
    return v >= 17 ? 4 : v >= 11 ? 3 : v >= 5 ? 2 : 1;
  }
  //  As usadas NESTA rodada: virou a rodada da iniciativa, zerou sozinha.
  const rodadaDaIniciativa = () => (window.GA_Iniciativa && window.GA_Iniciativa.rodadaAtual ? window.GA_Iniciativa.rodadaAtual() || 1 : 1);
  function oportunidadesUsadas(cr) { const o = cr.oport; return o && o.r === rodadaDaIniciativa() ? o.n | 0 : 0; }
  //  Lesões (−2 por lesão em todo teste de perícia) só no NPC marcado.
  function penLesaoCr(cr, si) {
    return cr.npcImportante && (cr.lesoes | 0) > 0 && (regraCr(si, 'lesoes') || regraCr(si, 'morteAlternativa')) ? 2 * (cr.lesoes | 0) : 0;
  }
  function epicaCr(cr, si) {
    if (!regraCr(si, 'defesaEpica') || !regraCr(si, 'defesaEpicaCr')) return 0;
    const nd = _ndDeNaoListadas(cr);
    return nd == null ? 0 : Math.floor(nd / 2);
  }
  //  "18" + 4 → "18 + 4 = 22". Sem número legível, só a parcela.
  function defesaComEpica(cr, si) {
    const ep = epicaCr(cr, si), d = cr.stats.defesa || {}, base = parseInt(String(d.atual).trim() !== '' ? d.atual : d.padrao, 10);
    const ar = somaDaArea(cr, 'defesa');
    return { ep: ep, ar: ar, base: isNaN(base) ? null : base, total: isNaN(base) ? null : base + ep + ar };
  }
  function cdMorteCr(m) { return 10 + 2 * Math.max(0, (m.vezes | 0) - 1) + 2 * (m.testes | 0); }
  const AVANCOS_ESCALADA = { Grande: [1, 'Pequenas'], Enorme: [2, 'Médias'], Colossal: [4, 'Grandes'] };
  function construirBlocoRegras(cr, ds, si) {
    const tem = k => regraCr(si, k), p = [];
    const bt = (acao, txt, extra, dica) => `<button type="button" class="mz-cond-add" data-acao="${acao}" ${ds} ${extra || ''}${dica ? ' title="' + esc(dica) + '"' : ''}>${txt}</button>`;
    const D = defesaComEpica(cr, si);
    if (D.ep) p.push(`<span>🛡 Defesa Épica <b>+${D.ep}</b>${D.total == null ? '' : ' → Defesa <b>' + D.total + '</b>'} <small>metade do ND</small></span>`);
    if (tem('oportunidade')) {
      const lim = oportunidadesDoND(cr.nd), us = oportunidadesUsadas(cr);
      p.push(lim == null ? '<span>⚔ Oportunidade: <small>escreva o ND para saber quantos por rodada</small></span>'
        : `<span>⚔ Oportunidade: <b>${us}</b> de ${lim === Infinity ? '∞' : lim} nesta rodada ${us < lim ? bt('rm-oport', 'usar') : '<small>acabaram</small>'}${us ? bt('rm-oport-zera', '↺', 'aria-label="Zerar"', 'Zerar (a rodada nova zera sozinha)') : ''}</span>`);
    }
    const esc1 = tem('escalando') && AVANCOS_ESCALADA[detectarTamanho(cr.tipoTamanho)];
    if (esc1) p.push(`<span>🧗 ${esc1[0]} ${esc1[0] > 1 ? 'avanços' : 'avanço'} até a cabeça, para criaturas ${esc1[1]} ou menores ${bt('rm-escalar', '🎲 Reflexos contra quem escala')}</span>`);
    const morte = tem('morteAlternativa'), les = tem('lesoes') || morte;
    if (les) {
      p.push(`<label class="mz-rm-npc"><input type="checkbox" data-rm-npc ${ds}${cr.npcImportante ? ' checked' : ''}> NPC importante: usa ${[morte ? 'Morte Alternativa' : '', 'Lesões'].filter(Boolean).join(' e ')}</label>`);
      if (cr.npcImportante) {
        const L = cr.lesoes | 0;
        p.push(`<span>🩹 Lesões ${bt('rm-lesao', '−', 'data-d="-1" aria-label="Menos uma lesão"')} <b>${L}</b> ${bt('rm-lesao', '＋', 'data-d="1" aria-label="Mais uma lesão"')}${L ? ' <small>−' + 2 * L + ' nos testes e ataques</small>' : ''}</span>`);
        if (morte) {
          const m = cr.morteAlt || {};
          p.push(`<span>☠ ${m.moribundo ? '<b>Moribunda</b>' : 'Morte Alternativa'} · moribunda ${m.vezes | 0}×, ${m.testes | 0} teste(s) ${m.moribundo ? bt('rm-morte', '🎲 Teste de Morte (CD ' + cdMorteCr(m) + ')') + bt('rm-morte-fim', '✚ estabilizou') : bt('rm-morte-cai', 'caiu a 0 PV')}${(m.vezes | 0) || (m.testes | 0) ? bt('rm-morte-zera', 'nova cena') : ''}</span>`);
        }
      }
    }
    const R = window.GA_RegrasMesa;
    const lem = R ? R.lista.filter(r => ['acoesRapidas', 'intercalado', 'posicionamento', 'lancinante', 'saqueLimitado', 'rdCombinada'].indexOf(r.k) >= 0 && tem(r.k)) : [];
    if (lem.length) p.push('<small>📖 ' + lem.map(r => `<span title="${esc(r.t)}">${esc(r.n)}</span>`).join(' · ') + '</small>');
    if (!p.length) return '';
    return `
      <div class="mz-condicoes mz-condicoes--sub mz-rm">
        <span class="mz-cond-titulo">⚖ Regras da mesa</span>
        <div class="mz-rm-lista">${p.join('')}</div>
        ${cr.recadoRegra ? `<p class="mz-rm-recado" role="status">${esc(cr.recadoRegra)} <button type="button" class="mz-cond-x" data-acao="rm-recado-x" ${ds} aria-label="Fechar">✕</button></p>` : ''}
      </div>`;
  }
  function dizerRegraCr(cr, txt, pericia) {
    cr.recadoRegra = txt;
    registrarLog({ criatura: cr.nome || '(criatura sem nome)', pericia: pericia || '⚖ Regras da mesa', formula: esc(txt), tipo: 'critico' });
    salvar(); render(); renderLog();
  }
  function acaoRegraCr(acao, alvo) {
    const cr = pegarCriatura(alvo), si = alvo.dataset.s;
    if (!cr) return;
    const m = cr.morteAlt = cr.morteAlt || { vezes: 0, testes: 0, moribundo: false };
    if (acao === 'rm-oport') cr.oport = { r: rodadaDaIniciativa(), n: oportunidadesUsadas(cr) + 1 };
    else if (acao === 'rm-oport-zera') cr.oport = null;
    else if (acao === 'rm-recado-x') cr.recadoRegra = '';
    else if (acao === 'rm-lesao') cr.lesoes = Math.max(0, (cr.lesoes | 0) + (+alvo.dataset.d || 0));
    else if (acao === 'rm-morte-cai') { m.vezes = (m.vezes | 0) + 1; m.moribundo = true; return dizerRegraCr(cr, 'caiu a 0 PV: inconsciente e moribunda. Teste de Morte CD ' + cdMorteCr(m)); }
    else if (acao === 'rm-morte-fim') { m.moribundo = false; cr.recadoRegra = ''; }
    else if (acao === 'rm-morte-zera') { cr.morteAlt = { vezes: m.moribundo ? 1 : 0, testes: 0, moribundo: m.moribundo }; cr.recadoRegra = ''; }
    else if (acao === 'rm-escalar') {
      const r = testeDaCriatura(cr, si, 'reflexos');
      return dizerRegraCr(cr, '🧗 Reflexos contra quem escala: ' + r.total + ' (1d20 = ' + r.dado + ')', 'Reflexos · escalada');
    } else if (acao === 'rm-morte') {
      const con = _atributosDaCriatura(cr).Con, d = rolarDado(20), cd = cdMorteCr(m), tot = d + (con || 0) , dif = tot - cd;
      m.testes = (m.testes | 0) + 1;
      let t;
      if (dif <= -10) { cr.statusMorte = { vivo: false, detalhe: 'Teste de Morte' }; m.moribundo = false; t = '💀 morre'; }
      else if (dif <= -5) { cr.lesoes = (cr.lesoes | 0) + (regraCr(si, 'ferimentos') ? 0 : 1); t = regraCr(si, 'ferimentos') ? '🩸 ferimento permanente: −1 em ' + ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma'][rolarDado(6) - 1] : '🩹 sofre uma lesão e continua moribunda'; }
      else if (dif < 0) t = 'continua moribunda';
      else if (dif >= 5) { m.moribundo = false; if (cr.stats.pv) cr.stats.pv.atual = '1'; t = '✔ acorda com 1 PV'; }
      else { m.moribundo = false; t = '✔ estável: acorda em ' + rolarDado(4) + ' hora(s) com 1 PV'; }
      return dizerRegraCr(cr, 'Teste de Morte: ' + tot + ' (1d20 = ' + d + (con == null ? ', sem Con na ficha' : '') + ') contra ' + cd + ' — ' + t, 'Teste de Morte');
    }
    salvar(); render();
  }
  //  O teste de uma perícia do topo da ficha, com o que a mesa soma.
  //  `modDoTeste` é a mesma conta SEM rolar: o 🦉 Owlbear mostra o bônus de
  //  Fortitude/Reflexos/Vontade de cada criatura no ⚡ resolver da área
  //  (02/12/2026) — e `ok: false` quando a ficha não tem o número.
  function modDoTeste(cr, si, stat, sub) {
    const v = (cr.stats && cr.stats[stat]) || {}, bruto = parseInt(sub ? v[sub] : (String(v.atual == null ? '' : v.atual).trim() !== '' ? v.atual : v.padrao), 10);
    const mod = isNaN(bruto) ? 0 : bruto, dist = bonusVivosDistincao(cr).porStat[stat] || 0;
    const cob = stat === 'reflexos' && (cr.situacao || {}).cobReflexos && regraCr(si, 'coberturaLeve') ? 5 : 0, les = penLesaoCr(cr, si);
    const ar = somaDaArea(cr, 'pericia', stat);
    const partes = [dist ? (dist >= 0 ? '+ ' : '− ') + Math.abs(dist) + ' distinção' : '', cob ? '+ 5 cobertura leve' : '', les ? '− ' + les + ' lesões' : '',
      ar ? (ar > 0 ? '+ ' : '− ') + Math.abs(ar) + ' 🔆 ' + fontesDaArea(cr, 'pericia', stat) : ''].filter(Boolean);
    return { ok: !isNaN(bruto), mod: mod + dist + cob - les + ar, nota: partes.length ? ' (' + mod + ' base ' + partes.join(' ') + ')' : '' };
  }
  function testeDaCriatura(cr, si, stat, sub) {
    const m = modDoTeste(cr, si, stat, sub), dado = rolarDado(20);
    return { dado: dado, mod: m.mod, total: dado + m.mod, nota: m.nota };
  }

  function chipsSituacaoCr(cr, ds, si) {
    const sit = cr.situacao || {};
    const chip = x => `<button type="button" class="mz-sit${sit[x.k] ? ' mz-sit--on' : ''}" data-acao="situacao-cr" data-k="${x.k}" ${ds} aria-pressed="${!!sit[x.k]}" title="${esc(x.dica)}">${esc(x.rot)}</button>`;
    const opc = SIT_CR_OPC.filter(x => regraCr(si, x.regra));
    const alguma = SIT_CR.concat(SIT_CR_ALVO, opc).some(x => sit[x.k]);
    return `<div class="mz-situacao">
        <span class="mz-sit-tit">🎯 Situação <small>(Tab. 5-3, p. 239 — entra no 🎯 ataque)</small></span>
        <span class="mz-sit-grupo"><em>Ela:</em> ${SIT_CR.map(chip).join('')}</span>
        <span class="mz-sit-grupo"><em>O alvo:</em> ${SIT_CR_ALVO.map(chip).join('')}</span>
        ${opc.length ? `<span class="mz-sit-grupo"><em>Regras da mesa:</em> ${opc.map(chip).join('')}</span>` : ''}
        ${alguma ? `<button type="button" class="mz-sit-limpar" data-acao="situacao-cr-limpar" ${ds}>limpar</button>` : ''}
      </div>`;
  }
  function blocoAtaqueBotoes(cr, ds, si) {
    const achados = ataquesDe(cr);
    if (!achados.length) return '';
    const bd = bonusVivosDistincao(cr);
    const temExtra = !!(bd.ataque || bd.danoBonus || bd.danoDados.length), naArea = modsDaArea(cr);
    return `
          ${chipsSituacaoCr(cr, ds, si)}
          ${cr.natural1 && regraCr(si, 'falhas') ? `<p class="mz-rm-recado" role="status">💀 1 natural em ${esc(cr.natural1)} <button type="button" class="mz-cond-add" data-acao="rolar-falha-critica" ${ds}>💥 Rolar a Falha Crítica</button> <button type="button" class="mz-cond-x" data-acao="rm-natural-x" ${ds} aria-label="Fechar">✕</button></p>` : ''}
          <div class="mz-atk-roll">
            ${achados.map(a => {
              const st = situacaoCr(cr, a.corpo, si);
              const bonusFinal = _somarBonusTexto(a.bonus, (bd.ataque || 0) + st.soma);
              const nota = (st.partes.length ? ' — situação: ' + st.partes.join(', ') : '') + (st.falha ? ' — e o d10 de falha (' + st.falha + '%)' : '');
              const per = a.corpo ? 'luta' : 'pontaria', arDano = somaDaArea(cr, 'dano', per, naArea);
              const notaDano = arDano ? ' — 🔆 ' + fontesDaArea(cr, 'dano', per, naArea) + ' ' + (arDano > 0 ? '+' : '−') + Math.abs(arDano) : '';
              const dadoFinal  = _somarDadoDano(a.dado, (bd.danoBonus || 0) + arDano, bd.danoDados);
              return `
              <span class="mz-atk-roll-linha">
                <span class="mz-atk-roll-nome">${esc(a.nome)} ${esc(bonusFinal)}</span>
                <button type="button" class="mz-atk-roll-btn" data-acao="rolar-livre" ${ds}
                        data-expr="1d20${bonusFinal}" data-rotulo="${esc(a.nome)} (ataque)" data-falha="${st.falha || ''}" data-atk="${esc(a.nome)}"
                        title="Rola 1d20${esc(bonusFinal)}${temExtra ? ' — já soma o bônus da distinção' : ''}${esc(nota)}">🎯 ataque${st.soma || st.falha ? ' ⚑' : ''}</button>
                <button type="button" class="mz-atk-roll-btn mz-atk-roll-btn--dano" data-acao="rolar-livre" ${ds}
                        data-expr="${esc(dadoFinal)}" data-rotulo="${esc(a.nome)} (dano)"
                        title="Rola ${esc(dadoFinal)}${temExtra ? ' — já soma o bônus da distinção' : ''}${esc(notaDano)}">💥 dano${arDano ? ' 🔆' : ''}</button>
                <span class="mz-atk-roll-ref" title="Como está escrito na ficha">(${esc(a.dentro)})</span>
              </span>`;
            }).join('')}
          </div>`;
  }
  // Clique num botão 🎯/💥 ou no 🐾 Invocar: rola e anuncia no log da
  // mesa, como qualquer outra rolagem — sem aplicar nada automaticamente.
  function rolarLivre(btn) {
    const expr = btn.dataset.expr, rot = btn.dataset.rotulo;
    if (!expr) return;
    try {
      let r = null;
      if (window.GA_Rolagens) r = window.GA_Rolagens.rolarEPublicar(expr, rot);
      else if (window.GA_Dados) r = window.GA_Dados.avaliar(expr);
      //  💀 1 natural com a regra Falhas Críticas ligada: o aviso fica na ficha
      if (btn.dataset.atk && r && regraCr(btn.dataset.s, 'falhas')) {
        const d20 = (r.dados || []).find(d => d.lados === 20), cr = pegarCriatura(btn);
        const antes = cr.natural1; cr.natural1 = d20 && d20.rolls[0] === 1 ? btn.dataset.atk : '';
        if (cr.natural1 || antes) { salvar(); setTimeout(render, window.GA_DadoAnimado && window.GA_DadoAnimado.duracao ? window.GA_DadoAnimado.duracao() : 0); }
      }
      //  camuflagem/cegueira (Tab. 5-3): o d10 da chance de falha, junto
      const falha = parseInt(btn.dataset.falha, 10);
      if (falha) {
        const ate = falha / 10;
        const rotF = rot + ' — chance de falha ' + falha + '% (1' + (ate > 1 ? '–' + ate : '') + ' no d10 = erra)';
        if (window.GA_Rolagens) window.GA_Rolagens.rolarEPublicar('1d10', rotF);
        else if (window.GA_Dados) window.GA_Dados.avaliar('1d10');
      }
    } catch (e) { console.warn('[monstros] não deu para rolar "' + expr + '":', e && e.message); }
  }

  // ── INVOCAR CAPANGAS (17/10/2026) ────────────────────────────────
  //  O livro tem umas 15 habilidades no mesmo molde de "Servos do Dragão"
  //  (Acólito de Kallyadranoch, Ameaças de Arton p. 387): "invoca NdM
  //  <nome> em espaços desocupados... têm For X, Des Y, Defesa Z e 1 PV".
  //  Em vez do mestre rolar o dado à parte e digitar cada capanga na
  //  caixa de "quem faltou" da Iniciativa, o texto da própria habilidade
  //  (a caixa "Ataque e Habilidades") ganha um botão que rola e já
  //  acrescenta a quantidade certa na Iniciativa AO VIVO.
  //
  //  SÓ ENTRAM as habilidades que trazem o próprio "Des" no texto — é
  //  dele que sai o modificador de Iniciativa de cada capanga. As que
  //  mandam "veja a ficha X" (reforços com estatística própria, como
  //  "Chamar Reforços") não têm esse número aqui, e inventar um valor
  //  seria sair do livro — ficam de fora, de propósito; o mestre resolve
  //  pela caixa de nomes de sempre.
  //  ── OS TRÊS CONSERTOS DE 29/10/2026 ─────────────────────────────
  //  Conferi à mão as 680 fichas dos quatro livros (Tormenta 20,
  //  Ameaças de Arton, Deuses de Arton e o Guia de NPCs) procurando
  //  toda frase com "invoca", "convoca" ou "materializa". Saíram 58
  //  fichas, e três defeitos:
  //
  //   1. O VERBO TAMBÉM É "CONVOCA". A Convocação Marinha da nereida
  //      ("a nereida convoca 2d6 redemoinhos em alcance curto... têm
  //      For –1, Des 2, Defesa 26, 1 PV") é o molde do Servos do
  //      Dragão, letra por letra — e ficava de fora só pelo verbo.
  //   2. A FRASE NEM SEMPRE DIZ "EM ESPAÇOS DESOCUPADOS". A mesma
  //      nereida termina em "em alcance curto", e só isso já a
  //      derrubava.
  //   3. O "Des" ERA O DE QUEM INVOCA. Este era o grave: quando o
  //      capanga manda ver OUTRA ficha ("veja a ficha Patrulheiro de
  //      Valkaria"), o texto não traz Des nenhum do capanga — e a
  //      janela de 500 letras seguia até a LINHA DE ATRIBUTOS da
  //      própria criatura e pegava o Des dela. O jhumariel, o alcaide
  //      de Valkaria e o castelão invocavam gente com a Destreza do
  //      invocador, calados. Agora um "Des" que venha dentro do
  //      "For …, Des …, Con …" é recusado: aquela é a ficha de quem
  //      invoca, não a do capanga — e sem Des do capanga não há botão,
  //      que é a regra de sempre.
  //
  //  E o nome sai limpo: sem o "(veja a ficha X)" pendurado e sem o
  //  resto da oração ("capangas da irmandade, que saem de becos,
  //  bueiros ou do topo de telhados e surgem"), que iam inteiros para a
  //  Iniciativa e enchiam a linha.
  //
  //  FICAM DE FORA, de propósito: alcaide de Valkaria, castelão e
  //  jhumariel (o capanga tem ficha própria), Clérigo e Alto Clérigo de
  //  Kally e Lamashtu ("veja a ficha X", sem número nenhum na frase), e
  //  os avatares que invocam "ND total somado igual a 20" ou um número
  //  fixo de criaturas de ficha cheia. Em todos esses o mestre usa a
  //  caixa de nomes do próprio painel da Iniciativa.

  //  O Des do CAPANGA, e nunca o da criatura que invoca. A linha de
  //  atributos de uma ficha é "For …, Des …, Con …, Int …, Sab …,
  //  Car …"; a do capanga é "têm For –1, Des 4, Defesa 12 e 1 PV" — o
  //  que vem DEPOIS do Des separa as duas sem erro.
  function desDoCapanga(janela) {
    const re = /\bDes\s+(–|-)?\s*(\d+)/gi;
    let m;
    while ((m = re.exec(janela))) {
      const antes  = janela.slice(Math.max(0, m.index - 24), m.index);
      const depois = janela.slice(m.index, m.index + 48);
      // "For N, Des N, Con" = linha de atributos da ficha: não é do capanga
      if (/\bFor\s+[–-]?\s*\d+\s*,\s*$/i.test(antes) && /,\s*Con\b/i.test(depois)) continue;
      return (m[1] ? -1 : 1) * parseInt(m[2], 10);
    }
    return null;
  }
  //  O nome do capanga como ele deve aparecer na linha da Iniciativa.
  function nomeDoCapanga(bruto) {
    let n = String(bruto || '').replace(/\s+/g, ' ').trim();
    n = n.replace(/\s*\([^)]*\)[\s,;]*$/, '');  // "(veja a ficha Guarda Palaciano)", com ou sem a vírgula depois (37e)
    n = n.replace(/\s*\([^)]*$/, '');           // parêntese que o ponto final cortou no meio
    n = n.replace(/,[\s\S]*$/, '');             // "…, que saem de becos, bueiros…"
    n = n.replace(/\s+(?:que\s+)?surgem$/i, ''); // sobra do "… e surgem em espaços…"
    n = n.replace(/\s+que$/i, '');               // (16/12/2026) "… kobolds que" do "surgem"
    //  (16/12/2026) "6 capangas dragões campeões": o nome é o que vem depois
    //  ("capangas da irmandade" e o "1d4+1 capangas" do mercador ficam)
    n = n.replace(/^capangas?\s+(?!d[aeo]s?\b)(?=\S)/i, '');
    return n.trim();
  }

  //  🐾 O CAPANGA POR INTEIRO (37d, 11/12/2026). As fichas que invocam
  //  capangas de 1 PV seguem um molde: quantos, quando começam a agir, a ação
  //  padrão que causa dano numa criatura adjacente (sem rolar ataque), o
  //  deslocamento, "For X, Des Y, Defesa Z e 1 PV", falham em todo teste
  //  oposto ou de resistência e, quase sempre, somem quando morrem ou no fim
  //  da cena. Daqui sai o card do grupo ("Kobolds ×7"). Lê só a linha da
  //  própria habilidade (a seguinte é de outra). Quem não dá dano por ação
  //  (a Kobold-Mãe) dá pela habilidade enxame; quem não dá nenhum (os
  //  trolloides, que obedecem a comandos) fica sem o 💥.
  function capangaDoTexto(linha) {
    const t = String(linha || '').replace(/\s+/g, ' '), o = {};
    //  "For N, Des N, Defesa N": a linha de atributos de quem invoca é
    //  "For, Des, Con…", sem Defesa no meio, e não casa aqui. (16/12/2026) O
    //  For pode faltar: as sombras do lich têm "Des 4, Defesa 35 e todos os
    //  outros atributos nulos".
    //  (16/12/2026) "Defesa nula": as serpentes do lagash são acertadas sempre
    const st = /\b(?:For\s+([–-]?)\s*(\d+)\s*,\s*)?Des\s+[–-]?\s*\d+\s*,\s*Defesa\s+(\d+|nula)/i.exec(t);
    //  🐾 (16/12/2026, ideia 59) o capanga de ficha cheia muda a ordem: o monstro
    //  da velha bruxa tem "Defesa 31, …, For 7, Des 2, 75 PV" e os dragões do
    //  avatar de Kally "For 5, Des 1, 110 PV, Defesa 32". Sem o bloco de sempre,
    //  a Defesa e os PV valem em qualquer ponto da linha, mas só os dois juntos;
    //  e o dano e o deslocamento, que vêm antes ou depois, valem na linha toda.
    const dS = st ? null : /\bDefesa\s+(\d+)/i.exec(t), pS = st ? null : /\b(\d+)\s*PV\b/.exec(t);
    const solto = !!(dS && pS);
    const antes = st ? t.slice(0, st.index) : t, depois = st ? t.slice(st.index) : solto ? t : '';
    if (st) {
      if (st[2] != null) o.for = (st[1] ? -1 : 1) * parseInt(st[2], 10);
      if (/^nula$/i.test(st[3])) { o.defesa = 0; o.nula = true; } else o.defesa = parseInt(st[3], 10);
      //  o "1 PV" (ou "75 PV") logo depois, na mesma frase
      const pv = /^[^.]*?\b(\d+)\s*PV\b/i.exec(depois);
      if (pv) o.pv = parseInt(pv[1], 10);
    } else if (solto) {
      o.defesa = parseInt(dS[1], 10); o.pv = parseInt(pS[1], 10);
      const f = /\bFor\s+([–-]?)\s*(\d+)/i.exec(t);
      if (f) o.for = (f[1] ? -1 : 1) * parseInt(f[2], 10);
    }
    const dado = '(\\d+d\\d+(?:\\s*[+\\-–]\\s*\\d+)?)';
    //  "causar", e (16/12/2026) "cause"/"causa" dos capangas de ficha cheia
    const dn = new RegExp('\\bcaus(?:ar|e|a)\\s+' + dado + '\\s+pontos?\\s+de\\s+dano\\s+de\\s+([a-zà-úç]+)', 'i').exec(antes);
    const ex = dn ? null : new RegExp('\\benxame\\s*\\(\\s*' + dado + '\\s*,\\s*([a-zà-úç]+)\\s*\\)', 'i').exec(antes);
    const d = dn || ex;
    if (d) {
      o.dano = d[1].replace(/–/g, '-').replace(/\s+/g, ''); o.tipo = d[2].toLowerCase(); if (ex) o.enxame = true;
      //  o dano numa área ("emitir um sopro em um cone de 9m, que causa 6d12"): diz onde
      const ar = dn ? /\bem\s+um\s+(cone|cubo|quadrado|esfera|linha)\s+de\s+(\d+(?:,\d+)?)\s*m\b[^.]{0,40}$/i.exec(antes.slice(0, dn.index)) : null;
      if (ar) o.area = ar[1].toLowerCase() + ' de ' + ar[2] + ' m';
      //  "dano de seu tipo de energia" (os dragões de Kally, "um de cada tipo
      //  entre ácido, eletricidade… e trevas"): o tipo é o de cada um
      if (o.tipo === 'seu' || o.tipo === 'sua') {
        delete o.tipo;
        const um = /\bum\s+de\s+cada\s+tipo\s+entre\s+([^)]+?)\s*\)/i.exec(t);
        if (um) o.tipos = um[1].split(/\s*,\s*|\s+e\s+/).map(x => x.trim().toLowerCase()).filter(Boolean).slice(0, 12);
      }
    }
    const dl = /\bdeslocamento\s+(?:de\s+(?:voo|nata[çc][ãa]o|escalada)\s+)?(\d+(?:,\d+)?)\s*m\b/i.exec(antes);
    if (dl) o.desloc = parseFloat(dl[1].replace(',', '.'));
    if (/\bfalham\s+automaticamente\s+em\s+qualquer\s+teste/i.test(depois)) o.falham = true;
    //  "usam os valores de Narsogg com -5 para qualquer teste oposto ou de
    //  resistência": os testes do capanga são os de quem chamou, menos isso
    const mn = /\busam\s+os\s+valores\s+d[eoa]s?\s+.{1,40}?\s+com\s+[–-]\s*(\d+)\s+(?:em|para)\s+qualquer\s+teste/i.exec(depois);
    if (mn) o.menos = parseInt(mn[1], 10);
    if (/\bdesaparecem\s+quando\s+(?:mort|morre|s[ãa]o\s+reduzid[ao]s\s+a\s+0\s+PV)/i.test(depois)) o.somem = true;
    //  "são imunes a X, exceto Y" ou a lista inteira de "têm imunidade a X, Y e Z" (16/12/2026)
    //  (a lista para antes dos atributos: "imunidade a efeitos…, For 7, Des 2")
    const im = /\bs[ãa]o\s+imunes\s+a\s+([^,.;]+(?:,\s*exceto\s+[^,.;]+)?)/i.exec(depois) || /\bt[êe]m\s+imunidade\s+a\s+(.+?)(?=\s*[.;]|,\s*(?:e\s+)?(?:desaparecem|falham|somem|agem|n[ãa]o|t[êe]m|s[ãa]o|podem|perdem|For|Des|Defesa|\d+\s*PV)\b)/i.exec(depois);
    if (im) o.imune = im[1].trim().slice(0, 60);
    //  🐾 (16/12/2026) quem não age por conta própria ("não agem sem receber
    //  uma ordem": as sombras do lich) não ganha vez na Iniciativa; age quando
    //  quem invocou gasta a ação dele. Os trolloides do arcanista finntroll
    //  também esperam a ordem, mas "agem a partir da próxima rodada": vez própria.
    //  E o monstro da velha bruxa, que só ataca quando ela "gasta uma ação
    //  padrão para que ele…".
    if ((/\bn[ãa]o\s+agem\s+sem\s+(?:receber\s+)?(?:uma\s+)?ordem/i.test(t) || /\bgastar\s+uma\s+a[çc][ãa]o\s+padr[ãa]o\s+para\s+que\s+(?:ele|ela|eles|elas)\b/i.test(t)) && !/\bagem\s+a\s+partir\s+d/i.test(t)) o.semVez = true;
    //  "agem na mesma iniciativa de Narsogg": sem linha própria também, mas
    //  agem sozinhos, na vez dele (o séquito de retornados)
    if (/\bagem\s+na\s+mesma\s+iniciativa\s+d/i.test(t)) { o.semVez = true; o.naVez = true; }
    return o;
  }

  //  🐾 O REFORÇO COM FICHA PRÓPRIA (37e, 11/12/2026): "invoca 1d4 guardas
  //  palacianos (veja a ficha Guarda Palaciano)" — quem chega é uma criatura
  //  inteira, de outra ficha, e não um capanga de 1 PV. São três no site: o
  //  Alcaide de Valkaria (Patrulheiro de Valkaria), o Castelão (Guarda
  //  Palaciano) e o Finntroll Senhor de Estábulo ("trolls", com a página do
  //  Tormenta20 — e esses agem no turno dele, sem vez própria).
  //  `bruto`: o nome como o texto deu, com o parêntese. { ficha, livro?, noTurno?, proxima? } | null
  function reforcoDoTexto(bruto, nome, linha) {
    const b = String(bruto || ''), o = {};
    //  o nome da ficha começa em maiúscula ("veja a ficha deles na página ao lado" não é ficha)
    const vf = /\(\s*veja\s+a\s+ficha\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^)]*?)\s*\)/.exec(b);
    //  (16/12/2026) "(veja guerreiro de chifres, em Tormenta20, p. 287)": o
    //  jhumariel chama carvarel, e a ficha é a do livro básico, com outro nome
    const vt = vf ? null : /\(\s*veja\s+([^,()]+?)\s*,\s*em\s+Tormenta\s*20\b/i.exec(b);
    if (vf) o.ficha = vf[1].trim().slice(0, 60);
    else if (vt) { o.ficha = vt[1].trim().slice(0, 60); o.livro = 't20'; }
    else if (/\(\s*veja\s+Tormenta\s*20\b/i.test(b)) { o.ficha = String(nome || '').trim().slice(0, 60); o.livro = 't20'; }
    else return null;
    if (!o.ficha) return null;
    //  "agem assim que surgem" (a guarda do General Supremo chega no começo do
    //  turno dele e age ali mesmo): na vez de quem chamou, sem linha própria
    if (/\bagem\s+no\s+turno\s+d(?:ele|ela)\b|\bagem\s+assim\s+que\s+surgem\b/i.test(String(linha || ''))) o.noTurno = true;
    //  quando começam a agir: o ⏳ do 🐉 só lembra o que o texto diz (os três dizem)
    if (/\ba\s+partir\s+d[ao]\s+(?:pr[oó]xima\s+rodada|rodada\s+seguinte)/i.test(String(linha || ''))) o.proxima = true;
    return o;
  }

  //  🐾 (16/12/2026, pergunta dele: "No Necromante não tem algum botão para
  //  conjurar os esqueletos dele?") O Ergam-se! do Necromante (Tormenta20) e
  //  o Conjurar Mortos-Vivos do lich (Ameaças de Arton) seguem o molde do
  //  capanga, mas o verbo é "conjura" e a quantidade vem escrita ("seis"), sem
  //  dado. A quantidade fixa só entra com o molde inteiro do capanga (Des,
  //  Defesa e PV no texto): "invoca uma fúria" fica de fora.
  //  🐾 (16/12/2026, a revisão de todas as fichas que ele pediu) Entram mais
  //  três frases e dois jeitos de achar o capanga, conferidos nas 680 fichas:
  //  o lagash "cospe" 2d6 serpentes (de "Defesa nula"); a quantidade antes do
  //  verbo ("5 guarda-costas de elite surgem em espaços desocupados", do
  //  General Supremo, e os dois elementais do veneno médios da Pústula
  //  Explosiva); o séquito que já vem junto ("acompanhado de doze
  //  retornados", de Sislach Narsogg); o molde que mora em OUTRA ficha (o
  //  clérigo e o alto clérigo de Kally invocam os kobolds "veja Acólito de
  //  Kally"); e a ficha própria que tem o nome deles (os jhumariel da
  //  Lamashtu). Com as mini-fichas (ideia 59), o capanga de ficha cheia entra
  //  também: o monstro de 75 PV da velha bruxa e os 6 dragões de 110 PV do
  //  avatar de Kally, cada um com o seu PV.
  const QTD_POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12 };
  const QTD_RE = '(\\d+d\\d+(?:\\s*[+\\-–]\\s*\\d+)?|\\d+|uma?|dois|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|doze)';
  //  o verbo e a quantidade: "o acólito invoca 2d4+1 kobolds", "o lagash cospe 2d6 serpentes"
  const RE_INVOCA = new RegExp('\\b(?:(?:in|con)voca[rm]?|conjura[rm]?|cospe[m]?)\\s+' + QTD_RE + '\\s+([^.]+?)(?:\\s+(?:que\\s+surgem\\s+)?em\\s+(?:(?:um\\s+)?espaços?\\s+(?:desocupados?|vazios?)|alcance\\s+(?:curto|médio|medio|longo))|\\.)', 'gi');
  //  a quantidade e o "surgem" (o nome sem vírgula nem número: "Uma vez por
  //  cena, 2d4 lobos surgem…" não lê "Uma vez por cena")
  const RE_SURGEM = new RegExp('\\b' + QTD_RE + '\\s+([a-zà-úç][^.,;\\d]*?)\\s+surgem\\s+em\\s+(?:(?:um\\s+)?espaços?\\s+(?:desocupados?|vazios?)|alcance)', 'gi');
  //  o séquito: "está sempre acompanhado de doze retornados"
  const RE_ACOMP = new RegExp('\\bacompanhad[oa]s?\\s+(?:de|por)\\s+' + QTD_RE + '\\s+([^.,;]+?)\\s*[.,;]', 'gi');
  //  o capanga de molde inteiro: a Defesa e os PV (a quantidade escrita e o séquito pedem)
  const moldeInteiro = c => !!(c && c.defesa != null && c.pv >= 1);
  //  "elementais do veneno médios" → "elemental do veneno médio",
  //  "mortos-vivos" → "morto-vivo". A palavra logo depois de "de/do/da" fica
  //  ("ninhadas de kobolds" → "ninhada de kobolds"); "voracis" também.
  const SINGULAR = [[/ões$/, 'ão'], [/ães$/, 'ão'], [/ãos$/, 'ão'], [/ais$/, 'al'], [/éis$/, 'el'], [/óis$/, 'ol'], [/uis$/, 'ul'], [/is$/, 'is'], [/ns$/, 'm'], [/([rz])es$/, '$1'], [/s$/, '']];
  function singularDoNome(nome) {
    const pal = String(nome || '').trim().split(/\s+/);
    return pal.map((w, i) => {
      if (i > 0 && /^(?:de|do|da|dos|das)$/i.test(pal[i - 1])) return w;
      if (/^(?:de|do|da|dos|das|e)$/i.test(w)) return w;
      return w.split('-').map(p => {
        if (p.length < 4) return p;
        const r = SINGULAR.find(([re]) => re.test(p));
        return r ? p.replace(r[0], r[1]) : p;
      }).join('-');
    }).join(' ');
  }
  //  🐾 (16/12/2026) o molde que mora em outra ficha: "O clérigo invoca 2d4+1
  //  kobolds, (veja Acólito de Kally)" — a Defesa, o dano e o resto vêm da
  //  invocação de mesmo nome da ficha citada; a quantidade é a desta.
  //  { mod, de, cap } | null. Guardado por ficha+nome (o card se redesenha muito).
  const _moldes = {};
  function moldeEmprestado(bruto, nome) {
    const v = /\(\s*veja\s+(?!a\s+ficha\b)([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^),]*?)\s*\)/.exec(String(bruto || ''));
    if (!v) return null;
    const k = chaveSemAcento(v[1]) + '|' + chaveSemAcento(nome);
    if (Object.prototype.hasOwnProperty.call(_moldes, k)) return _moldes[k];
    const B = _bibl();
    const f = B && B.todas ? B.todas().find(x => x && x.def && chaveSemAcento(x.def.nome) === chaveSemAcento(v[1])) : null;
    if (!f) { pedirBestiario(); return null; }
    let achado = null;
    try {
      const r = parsearFicha(f.def.texto);
      achado = (r && r.cr ? invocacoesDe(r.cr, true) : []).find(a => !a.ficha && chaveSemAcento(a.nome) === chaveSemAcento(nome)) || null;
    } catch (e) { achado = null; }
    const cap = {};
    if (achado) CAMPOS_DO_CAPANGA.concat(['nula', 'tipos', 'menos', 'naVez']).forEach(c => { if (c !== 'hab' && achado[c] != null) cap[c] = achado[c]; });
    return (_moldes[k] = achado ? { mod: achado.mod || 0, de: String(f.def.nome).slice(0, 60), cap: cap } : null);
  }
  //  🐾 (16/12/2026) o reforço que tem o nome de uma ficha dos livros ("a
  //  Lamashtu invoca 1d6+1 jhumariel"): o nome como está, ou no singular
  function reforcoPeloNome(nome, linha) {
    const cands = [nome, singularDoNome(nome)].filter((x, i, a) => x && a.indexOf(x) === i);
    for (const c of cands) {
      const f = fichaDoReforco({ ficha: c });
      if (f) return quandoAgem({ ficha: String(f.nome).slice(0, 60) }, linha);
    }
    pedirBestiario();
    return null;
  }
  //  quando o reforço age: "agem no turno dele" ou "agem assim que surgem"
  //  (sem linha própria) e "a partir da próxima rodada" (o ⏳ do 🐉)
  function quandoAgem(o, linha) {
    const l = String(linha || '');
    if (/\bagem\s+no\s+turno\s+d(?:ele|ela)\b|\bagem\s+assim\s+que\s+surgem\b/i.test(l)) o.noTurno = true;
    if (/\ba\s+partir\s+d[ao]\s+(?:pr[oó]xima\s+rodada|rodada\s+seguinte)/i.test(l)) o.proxima = true;
    return o;
  }
  //  o bestiário chega sob demanda (GA_Pacotes): sem ele, o molde emprestado e
  //  o reforço pelo nome não se acham — pede uma vez e redesenha quando chegar
  let _pedindoBestiario = false;
  function pedirBestiario() {
    const P = window.GA_Pacotes;
    if (_pedindoBestiario || !P || !P.pronto || !P.carregar || P.pronto('bestiario')) return;
    _pedindoBestiario = true;
    //  quando chega, o 'ga-pacote' limpa os moldes e redesenha (o ouvinte mora no init)
    P.carregar('bestiario').catch(() => { _pedindoBestiario = false; });
  }
  //  `emprestando`: lendo a ficha citada por outra (sem buscar de novo)
  function invocacoesDe(cr, emprestando) {
    //  (16/12/2026) e as magias: o Conjurar Mortos-Vivos do lich mora lá
    const texto = (typeof htmlParaTexto === 'function') ? [cr.ataques, cr.magias].map(x => htmlParaTexto(x || '')).filter(Boolean).join('\n') : '';
    if (!texto) return [];
    const achados = [];
    const vistos = {};
    let habs = null;
    // quantidade + nome, até "em espaços desocupados/vazios", até "em
    // alcance curto/médio/longo" (com ou sem o "que surgem" na frente)
    // ou até o fim da frase. "[in|con]voca[r]" porque o poder concedido
    // inserido pela ferramenta 🙏 Devoto fala na 2ª pessoa ("você
    // pode... para invocar"); a criatura já pronta do livro fala na 3ª
    // ("o acólito invoca", "a nereida convoca") — os três aparecem na
    // mesma caixa de Ataque e Habilidades.
    const brutos = [];
    [[RE_INVOCA, 'verbo'], [RE_SURGEM, 'surgem'], [RE_ACOMP, 'acomp']].forEach(([rx, forma]) => {
      rx.lastIndex = 0;
      let x;
      while ((x = rx.exec(texto))) brutos.push({ m: x, forma: forma });
    });
    brutos.sort((a, b) => a.m.index - b.m.index);
    //  o mesmo trecho em duas frases ("invoca 1d8+2 ninhadas de kobolds que
    //  surgem em espaços…" é verbo E "surgem"): vale o que já entrou
    let cobertoAte = -1;
    for (const { m, forma } of brutos) {
      if (m.index < cobertoAte) continue;
      const q = m[1].replace(/–/g, '-').replace(/\s+/g, ''), fixo = !/^\d+d\d+/i.test(q);
      const dado = fixo ? String(/^\d+$/.test(q) ? parseInt(q, 10) : (QTD_POR_EXTENSO[q.toLowerCase()] || 0)) : q;
      if (dado === '0') continue;
      const nome = nomeDoCapanga(m[2]);
      if (!nome) continue;
      // o "Des" simplificado do capanga mora na frase seguinte — procura
      // numa janela depois do achado, nunca antes (senão pegaria o Des de
      // OUTRA criatura, de uma habilidade anterior no mesmo texto)
      const mod = desDoCapanga(texto.slice(m.index, m.index + 500));
      const fimL = texto.indexOf('\n', m.index), linha = texto.slice(m.index, fimL < 0 ? texto.length : fimL);
      let cap = mod === null ? null : capangaDoTexto(linha), ref = null, emp = null;
      //  🐾 (37e) sem o Des do capanga (ou, fora do verbo, sem o molde
      //  inteiro), pode ser um reforço com ficha própria — ou o molde de outra ficha
      if (mod === null || (forma !== 'verbo' && !moldeInteiro(cap))) {
        cap = null;
        if (!fixo || forma === 'surgem') ref = reforcoDoTexto(m[2], nome, linha);
        if (!ref && !emprestando && forma === 'verbo') emp = moldeEmprestado(m[2], nome);
        if (!ref && !emp && !emprestando && forma !== 'acomp' && (!fixo || forma === 'surgem')) ref = reforcoPeloNome(nome, linha);
        if (!ref && !emp) continue;
        if (emp) cap = emp.cap;
      }
      //  a quantidade escrita pede o molde inteiro e, no verbo, o lugar onde surgem
      if (fixo && !ref && !(moldeInteiro(cap) && (forma !== 'verbo' || /\bem\s+(?:(?:um\s+)?espaços?|alcance)\b/i.test(m[0])))) continue;
      const chave = dado + '|' + nome.toLowerCase();
      if (vistos[chave]) continue;
      vistos[chave] = 1;
      //  🐾 (37d) o capanga por inteiro, lido só da linha desta habilidade, e
      //  o nome dela (o painel 🐾 mostra o texto)
      const a = ref ? Object.assign({ dado: dado, nome: nome }, fixo ? { fixo: true } : {}, ref)
        : Object.assign({ dado: dado, nome: nome, mod: emp ? emp.mod : mod }, fixo ? { fixo: true } : {}, cap, emp ? { emprestado: emp.de } : {});
      if (!habs) habs = habilidadesDaCriatura(cr);
      const trecho = m[0].replace(/\s+/g, ' ').slice(0, 40), h = habs.find(x => x.n && String(x.t || '').replace(/\s+/g, ' ').indexOf(trecho) >= 0);
      if (h) a.hab = String(h.n).slice(0, 60);
      achados.push(a);
      cobertoAte = m.index + m[0].length;
    }
    return achados;
  }
  function blocoInvocar(cr, ds) {
    const achados = invocacoesDe(cr);
    if (!achados.length) return '';
    return `
          <div class="mz-invocar">
            ${achados.map((a, k) => `
              ${a.ficha ? `<button type="button" class="mz-invocar-btn" data-acao="invocar" ${ds} data-inv="${k}"
                      title="${esc((a.fixo ? 'Põe ' + a.dado + ' ' + a.ficha : 'Rola ' + a.dado + ' e põe essa quantidade de ' + a.ficha) + ' (a ficha inteira) nesta cena' + (a.noTurno ? ': agem no turno de quem chamou, sem vez própria na Iniciativa' : ' e na Iniciativa que já está em andamento, cada um com o seu 1d20'))}">
                🐾 ${a.fixo ? esc(String(a.hab || 'Chamar').replace(/^✦\s*/, '')) + ': ' + esc(a.dado) + ' ' + esc(a.nome) : 'Chamar ' + esc(a.nome) + ' (' + esc(a.dado) + ')'} · ficha própria</button>`
              : `<button type="button" class="mz-invocar-btn" data-acao="invocar" ${ds} data-inv="${k}"
                      data-dado="${esc(a.dado)}" data-nome="${esc(a.nome)}" data-mod="${a.mod || 0}"
                      title="${esc(tituloDoCapanga(a))}">
                🐾 ${a.fixo ? esc(String(a.hab || 'Invocar').replace(/^✦\s*/, '')) + ': ' + esc(a.dado) + ' ' + esc(a.nome) : 'Invocar ' + esc(a.nome) + ' (' + esc(a.dado) + ')'}</button>`}`).join('')}
          </div>`;
  }
  //  o que o botão do capanga faz, em palavras (o card e o painel 🐉)
  function tituloDoCapanga(a) {
    const quem = a.fixo ? 'Põe ' + a.dado + ' ' + a.nome : 'Rola ' + a.dado + ' e põe essa quantidade de ' + a.nome;
    //  🐾 (59) cada um vira uma mini-ficha (o Owlbear liga um token a ela)
    const mini = '. O grupo tem a Defesa, o dano, o 💀 −1 e uma mini-ficha de cada um' + (a.pv > 1 ? ' (' + a.pv + ' PV cada)' : '') + (a.emprestado ? '. O molde é o de ' + a.emprestado : '');
    if (a.naVez) return quem + ' no pé da cena, sem linha na Iniciativa: o texto diz que agem na mesma iniciativa de quem chamou' + mini;
    if (a.semVez) return quem + ' no pé da cena, sem vez na Iniciativa: o texto diz que só agem quando quem invocou manda' + mini;
    return quem + ' na Iniciativa que já está em andamento (Des ' + (a.mod >= 0 ? '+' : '') + a.mod + ')' + (a.defesa != null ? mini : '');
  }
  // Clique no botão acima: rola na hora, anuncia no log da mesa (a mesma
  // honestidade das outras rolagens) e põe os capangas na Iniciativa AO
  // VIVO — sem o mestre digitar nada. Exige uma iniciativa já em
  // andamento: a habilidade é "ação completa" DENTRO de um combate, e
  // criar uma lista do nada a partir de um texto seria silencioso demais.
  function invocarCapangas(btn) {
    //  🐾 (37d) a invocação é achada de novo na ficha (o card do grupo precisa
    //  dela inteira); sem a ficha, vale o que o botão traz, como antes
    const cr = btn.dataset.cr != null ? pegarCriatura(btn) : null, k = parseInt(btn.dataset.inv, 10);
    const a = (cr && !isNaN(k) && invocacoesDe(cr)[k]) || { dado: btn.dataset.dado, nome: btn.dataset.nome, mod: parseInt(btn.dataset.mod, 10) || 0 };
    if (!a.dado || !a.nome) return;
    const r = invocarNaIniciativa(a, cr);
    if (r.erro) alert(r.erro);
    else render();
  }
  //  🐾 A invocação, de onde vier (o botão do card ou o painel 🐉 da vez,
  //  37a): rola, anuncia no log e põe os capangas na Iniciativa ao vivo — e,
  //  desde a 37d, monta o grupo deles na cena de quem invocou.
  //  Devolve { n } ou { erro } (o card mostra num alert; o painel, no recado).
  function invocarNaIniciativa(a, cr) {
    const ini = window.GA_Iniciativa;
    if (!ini || !ini.quantas || !ini.quantas()) {
      return { erro: 'Abra a Iniciativa (⚔) e monte o combate antes de invocar — assim os capangas entram na lista certa, não numa lista nova.' };
    }
    const escreve = !(a.ficha && a.noTurno) && !a.semVez;
    if (escreve && ini.mando && !ini.mando()) {
      return { erro: 'Só quem comanda a ⚔ Iniciativa (o mestre ou o auxiliar, no aparelho que transmite) põe linhas nela.' };
    }
    if (a.ficha) return chamarReforcos(a, cr, ini);
    let qtd = 0;
    if (a.fixo) {
      //  🐾 (16/12/2026) "conjura seis": nada a rolar; o log diz quantos vieram
      qtd = Math.max(0, parseInt(a.dado, 10) || 0);
      const R = window.GA_Rolagens;
      if (qtd && R && R.publicar) R.publicar({ criatura: '🐾 ' + String((cr && cr.nome) || '').slice(0, 40) + (a.hab ? ' · ' + String(a.hab).replace(/^✦\s*/, '') : ''), pericia: qtd + ' ' + a.nome, formula: String(qtd), tipo: 'chat' });
    } else {
      const r = window.GA_Rolagens ? window.GA_Rolagens.rolarEPublicar(a.dado, a.nome)
              : (window.GA_Dados ? window.GA_Dados.avaliar(a.dado) : null);
      qtd = r ? Math.max(0, Math.round(r.total)) : 0;
    }
    //  🐾 (59) o id do grupo nasce antes das linhas: cada linha leva o id da
    //  mini-ficha dela (a listinha 🗡 do jogador e a fila acham a Defesa por ele)
    const gid = uid('cg');
    //  sem vez própria: só o grupo, na cena de quem invocou
    if (a.semVez) {
      if (cr && qtd > 0) criarGrupo(cr, a, [], ini, Math.min(30, qtd), gid);
      const quem = String((cr && cr.nome) || 'quem invocou');
      return { n: qtd, msg: '🐾 ' + a.nome + ': ' + qtd + (qtd === 1 ? ' chegou' : ' chegaram') + (a.naVez ? ' (sem linha na Iniciativa: agem na vez de ' + quem + ')' : ' (sem vez na Iniciativa: agem quando ' + quem + ' manda)') };
    }
    const n = Math.min(30, qtd), elos = [];
    for (let k = 0; k < n; k++) elos.push({ criaturaId: idDoMembro(gid, k), nome: nomeDeMembro(a.nome, a.tipos, k, n) });
    const ids = qtd > 0 && ini.invocar ? ini.invocar(a.nome, qtd, a.mod, elos) : null;
    if (cr && Array.isArray(ids) && ids.length) criarGrupo(cr, a, ids, ini, undefined, gid);
    return { n: qtd };
  }
  function invocarPeloPainel(id, i) {
    const cr = acharPorId(id), a = cr ? invocacoesDe(cr)[i | 0] : null;
    if (!a) return { erro: 'essa invocação não está mais na ficha' };
    const r = invocarNaIniciativa(a, cr);
    if (r.erro) return r;
    render();
    return { n: r.n, msg: r.msg || '🐾 ' + a.nome + ': ' + r.n + (r.n === 1 ? ' entrou' : ' entraram') + ' na Iniciativa' };
  }

  //  🐾 (37e) o reforço: rola, põe as cópias da ficha na cena de quem chamou
  //  (o mesmo caminho do 📕 Fichas prontas) e, se eles têm vez própria, na
  //  Iniciativa — cada linha com o elo da sua criatura, como no ⚔ Montar
  //  (a vez de cada um abre o 🐉 dele). Não somem no 🧹: são criaturas
  //  inteiras, e o texto não diz que somem.
  function chaveSemAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase().trim(); }
  //  a ficha nos livros do site: { livro, chave, nome } | null. Com a página
  //  do Tormenta20, o nome vem do texto no plural ("trolls" → "Troll").
  function fichaDoReforco(a) {
    const B = _bibl();
    if (!B || !B.todas || !a || !a.ficha) return null;
    const alvo = chaveSemAcento(a.ficha), cands = [alvo];
    if (a.livro) { if (/es$/.test(alvo)) cands.push(alvo.slice(0, -2)); if (/s$/.test(alvo)) cands.push(alvo.slice(0, -1)); }
    const todas = B.todas().filter(x => x && x.def && (!a.livro || (x.livro && x.livro.chave === a.livro)));
    for (const c of cands) {
      const f = todas.find(x => chaveSemAcento(x.def.nome) === c);
      if (f) return { livro: f.livro.chave, chave: f.def.chave, nome: f.def.nome };
    }
    return null;
  }
  function ondeEsta(id) {
    for (let si = 0; si < dados.sessoes.length; si++) {
      const cenas = dados.sessoes[si].cenas || [];
      for (let ci = 0; ci < cenas.length; ci++) if ((cenas[ci].criaturas || []).some(x => x.id === id)) return { si: si, ci: ci };
    }
    return null;
  }
  //  [{ id, nome, turno, morto }] os chamados por `id` que estão na cena dele
  function chamadosDe(id) {
    const onde = ondeEsta(String(id || ''));
    if (!onde) return [];
    return (dados.sessoes[onde.si].cenas[onde.ci].criaturas || [])
      .filter(x => x.reforco && x.reforco.deId && x.reforco.deId === String(id))
      .map(x => ({ id: x.id, nome: String(x.nome || ''), turno: !!x.reforco.turno, morto: !!(x.statusMorte && !x.statusMorte.vivo) }));
  }
  function chamarReforcos(a, cr, ini) {
    const P = window.GA_Pacotes;
    const ref = fichaDoReforco(a), onde = cr ? ondeEsta(cr.id) : null;
    if (!ref && P && P.pronto && !P.pronto('bestiario')) {
      if (P.carregar) P.carregar('bestiario').catch(() => {});
      return { erro: 'O bestiário ainda está chegando (a ficha de ' + a.ficha + ' pode morar nele): tente de novo num instante.' };
    }
    if (!ref) return { erro: 'A ficha «' + a.ficha + '» não está nos livros do site: ponha à mão pelo 📕 Fichas prontas.' };
    if (!onde) return { erro: 'quem chama não está numa cena do Combates' };
    //  (16/12/2026) "5 guarda-costas de elite": a quantidade escrita não rola
    let qtd = 0;
    if (a.fixo) {
      qtd = Math.min(12, Math.max(0, parseInt(a.dado, 10) || 0));
      const R = window.GA_Rolagens;
      if (qtd && R && R.publicar) R.publicar({ criatura: '🐾 ' + String((cr && cr.nome) || '').slice(0, 40) + (a.hab ? ' · ' + String(a.hab).replace(/^✦\s*/, '') : ''), pericia: qtd + ' ' + a.nome, formula: String(qtd), tipo: 'chat' });
    } else {
      const r = window.GA_Rolagens ? window.GA_Rolagens.rolarEPublicar(a.dado, a.nome)
              : (window.GA_Dados ? window.GA_Dados.avaliar(a.dado) : null);
      qtd = Math.min(12, r ? Math.max(0, Math.round(r.total)) : 0);
    }
    if (!qtd) return { n: 0, msg: '🐾 ' + a.nome + ': o dado deu 0' };
    let rodada = 0;
    try { rodada = ini && ini.rodadaAtual ? Number(ini.rodadaAtual()) || 0 : 0; } catch (e) {}
    const novas = [];
    for (let k = 0; k < qtd; k++) {
      const x = inserirFichaNaCena(ref.livro, ref.chave, onde.si, onde.ci, {});
      if (x && x.cr) {
        //  quem chamou e quando (o 🐉 dele lembra a chegada e o "no turno de")
        x.cr.reforco = { de: String(cr.nome || '').slice(0, 60), deId: String(cr.id || ''), rodada: rodada };
        if (a.noTurno) x.cr.reforco.turno = 1;
        if (a.proxima) x.cr.reforco.proxima = 1;
        novas.push(x.cr);
      }
    }
    if (!novas.length) return { erro: 'não deu para pôr «' + ref.nome + '» na cena' };
    salvar();
    const quem = novas.length + ' ' + (novas.length === 1 ? ref.nome : a.nome);
    if (a.noTurno) return { n: novas.length, msg: '🐾 ' + quem + ' na cena: agem no turno de ' + (cr.nome || 'quem chamou') + ', sem vez própria' };
    const mod = parseInt(((novas[0].stats || {}).iniciativa || {}).padrao, 10) || 0;
    if (ini.invocar) ini.invocar(ref.nome, novas.length, mod, novas.map(x => ({ criaturaId: x.id, nome: x.nome })));
    return { n: novas.length, msg: '🐾 ' + quem + ' na cena e na Iniciativa (ficha própria)' };
  }

  // ── 🐾 O GRUPO DE CAPANGAS (37d, 11/12/2026, decisão dele) ─────────
  //  Invocar punha só nomes na ⚔ Iniciativa ("Kobolds 1…7"); a Defesa, o
  //  dano e quem já caiu ficavam na cabeça do mestre. Agora a invocação vira
  //  também um GRUPO na cena de quem invocou — "Kobolds ×7", com a Defesa, a
  //  ação de dano e o 💀 −1 — e cada capanga continua com a linha dele na
  //  Iniciativa (a vez dele abre o painel 🐾). O contador sai das linhas: o
  //  💀 da própria Iniciativa conta igual. Todos somem no 🧹 Fim da cena.
  //  `c.capangas` = [{ id, de, deNome, hab, nome, n, linhas: [ids da
  //  Iniciativa], rodada, des, for, defesa, pv, desloc, dano, tipo, enxame,
  //  falham, somem, imune }]. Mora no JSON do Combates (este aparelho).
  //  `semVez` (16/12/2026): o grupo não tem linhas na Iniciativa (`naVez`: agem
  //  sozinhos, na vez de quem chamou); quem caiu fica em `mortos` (o `caidos`
  //  antigo era só a conta). (59) `nula`: Defesa nula; `tipos`: um tipo de
  //  dano para cada um; `menos`: os testes são os de quem chamou, menos isso;
  //  `area`: o dano cai numa área; `emprestado`: a ficha de onde veio o molde
  const CAMPOS_DO_CAPANGA = ['hab', 'for', 'defesa', 'pv', 'desloc', 'dano', 'tipo', 'enxame', 'falham', 'somem', 'imune', 'semVez', 'nula', 'tipos', 'menos', 'naVez', 'area', 'emprestado'];
  function cenaDaCriatura(id) {
    for (const s of dados.sessoes) for (const c of (s.cenas || [])) if ((c.criaturas || []).some(x => x.id === id)) return c;
    return null;
  }
  function criarGrupo(cr, a, ids, ini, n, gid) {
    const c = cenaDaCriatura(cr.id);
    if (!c) return null;
    let rodada = 0;
    try { rodada = ini && ini.rodadaAtual ? Number(ini.rodadaAtual()) || 0 : 0; } catch (e) {}
    const g = { id: gid || uid('cg'), de: cr.id, deNome: String(cr.nome || '').slice(0, 60), nome: String(a.nome).slice(0, 60),
      n: n != null ? n : ids.length, linhas: ids.map(String), rodada: rodada, des: a.mod || 0 };
    CAMPOS_DO_CAPANGA.forEach(k => { if (a[k] != null && a[k] !== false && a[k] !== '') g[k] = a[k]; });
    if (!Array.isArray(c.capangas)) c.capangas = [];
    c.capangas.push(g);
    salvar();
    return g;
  }
  function combatentesAgora() {
    const I = window.GA_Iniciativa;
    try { return I && I.combatentes ? I.combatentes() : []; } catch (e) { return []; }
  }
  //  o grupo como a tela o lê: quem continua de pé, pelas linhas da Iniciativa
  //  (na ordem em que foram invocados: "Kobolds 1, 2, 3…")
  //  ── 🐾 AS MINI-FICHAS DOS CAPANGAS (16/12/2026, ideia 59, pedido dele) ──
  //  "Ele conjura o Ergam-se e aparecem as 6 mini-fichas, e eu vinculo com os
  //  tokens de esqueleto no Owlbear." Cada capanga do grupo é também uma
  //  criatura pequena, com id próprio ("<grupo>-k<n>"), que entra no
  //  emCombate(): o Owlbear liga um token a ela, a listinha 🗡 do jogador a
  //  oferece (a linha da Iniciativa leva o id) e a fila 🗡 aplica o dano nela.
  //  Não vira card: mora no grupo, nestes campos —
  //    `pva` [PV de agora de cada um]: só quando o PV passa de 1
  //    `mortos` [índices]: quem caiu no grupo sem linha (com linha, é o 💀 dela)
  //    `cond` { índice: [chaves] }: as condições de cada um
  const SEP_MEMBRO = '-k';
  function idDoMembro(gid, k) { return String(gid) + SEP_MEMBRO + k; }
  //  { g, c, k, linha } | null
  function membroPorId(id) {
    const m = /^(.+)-k(\d{1,2})$/.exec(String(id || ''));
    if (!m) return null;
    const achado = grupoPorId(m[1]), k = +m[2];
    if (!achado || k >= (achado.g.n || 0)) return null;
    return { g: achado.g, c: achado.c, k: k, linha: String((achado.g.linhas || [])[k] || '') };
  }
  function pvMaxDoGrupo(g) { return Math.max(1, Math.round(Number(g.pv) || 1)); }
  //  os que caíram no grupo sem linha; o `caidos` antigo (só a conta) vira os últimos
  function mortosDoGrupo(g) {
    if (Array.isArray(g.mortos)) return g.mortos.map(Number).filter(k => k >= 0);
    const n = g.n || 0, c = Math.min(n, Math.max(0, g.caidos || 0)), out = [];
    for (let k = n - c; k < n; k++) out.push(k);
    return out;
  }
  //  "Morto-vivo 3", "Dragão campeão (fogo)": o nome no singular, com o número
  //  (ou o tipo de cada um, quando o texto dá um tipo para cada)
  function nomeDeMembro(nome, tipos, k, n) {
    const s = singularDoNome(nome), base = s.charAt(0).toUpperCase() + s.slice(1);
    const tp = Array.isArray(tipos) && tipos.length ? tipos[k % tipos.length] : '';
    if (tp && n <= tipos.length) return base + ' (' + tp + ')';
    return base + (n > 1 ? ' ' + (k + 1) : '') + (tp ? ' (' + tp + ')' : '');
  }
  function membroVisto(g, k, nome, morto, linha) {
    const max = pvMaxDoGrupo(g), salvo = Array.isArray(g.pva) && g.pva[k] != null && isFinite(g.pva[k]) ? Number(g.pva[k]) : max;
    const conds = g.cond && Array.isArray(g.cond[k]) ? g.cond[k].filter(ch => COND_POR_CHAVE[ch]) : [];
    return { k: k, id: idDoMembro(g.id, k), nome: String(nome || ''), linha: linha, morto: !!morto,
      pv: morto ? Math.min(0, salvo) : (max > 1 ? salvo : 1), max: max,
      conds: conds, cond: conds.map(ch => COND_POR_CHAVE[ch].nome),
      tipo: Array.isArray(g.tipos) && g.tipos.length ? g.tipos[k % g.tipos.length] : (g.tipo || '') };
  }
  //  💀 este caiu (ou voltou): com linha, a marca da Iniciativa; sem, `mortos`
  function marcarMembro(g, k, sim) {
    if (!g.semVez) return capangaCaiu(String((g.linhas || [])[k] || ''), sim);
    const mortos = mortosDoGrupo(g), i = mortos.indexOf(k);
    if (sim ? i >= 0 : i < 0) return false;
    if (sim) mortos.push(k); else mortos.splice(i, 1);
    g.mortos = mortos.sort((x, y) => x - y);
    delete g.caidos;
    return true;
  }
  //  💀/↺ da mini-ficha: caiu, ou voltou. Quem caiu pelo dano (PV 0 ou
  //  menos) volta com 1 PV: de pé com PV negativo, o token no Owlbear mentiria
  function alternarMembro(gid, k) {
    const mb = membroPorId(idDoMembro(gid, k));
    const eu = mb && vistaDoGrupo(mb.g, combatentesAgora()).membros.find(x => x.k === mb.k);
    if (!eu) return false;
    marcarMembro(mb.g, mb.k, !eu.morto);
    //  o PV guardado (a vista mostra 0 em quem caiu, mesmo à mão)
    const pva = mb.g.pva, salvo = Array.isArray(pva) && pva[mb.k] != null && isFinite(pva[mb.k]) ? Number(pva[mb.k]) : eu.max;
    if (eu.morto && eu.max > 1 && salvo <= 0) guardarPvDoMembro(mb.g, mb.k, 1);
    salvar();
    return true;
  }
  function guardarPvDoMembro(g, k, pv) {
    const max = pvMaxDoGrupo(g);
    if (max <= 1) return;
    if (!Array.isArray(g.pva)) g.pva = [];
    for (let i = 0; i < (g.n || 0); i++) if (g.pva[i] == null) g.pva[i] = max;
    g.pva[k] = pv;
  }
  function vistaDoGrupo(g, comb) {
    if (g.semVez) {
      const mortos = mortosDoGrupo(g), membros = [];
      for (let k = 0; k < (g.n || 0); k++) membros.push(membroVisto(g, k, nomeDeMembro(g.nome, g.tipos, k, g.n || 0), mortos.indexOf(k) >= 0, ''));
      return Object.assign({}, g, { agora: [], vivos: membros.filter(x => !x.morto).length, naLuta: true, membros: membros });
    }
    const porId = {};
    (comb || []).forEach(l => { porId[l.id] = l; });
    //  🐾 (59) um por linha que ainda está na Iniciativa (o 🧹 e o ✕ da linha tiram)
    const membros = (g.linhas || []).map((id, k) => porId[id] ? membroVisto(g, k, porId[id].nome, !!porId[id].morto, id) : null).filter(Boolean);
    const agora = membros.map(x => ({ id: x.linha, nome: x.nome, morto: x.morto }));
    return Object.assign({}, g, { agora: agora, vivos: agora.filter(l => !l.morto).length, naLuta: agora.length > 0, membros: membros });
  }
  function grupoPorId(gid) {
    for (const s of dados.sessoes) for (const c of (s.cenas || [])) {
      const g = (c.capangas || []).find(x => x.id === gid);
      if (g) return { g: g, c: c };
    }
    return null;
  }
  //  os grupos que esta criatura invocou (o painel 🐉 dela lista)
  function capangasDe(id) {
    const c = cenaDaCriatura(id);
    if (!c || !Array.isArray(c.capangas)) return [];
    const comb = combatentesAgora();
    return c.capangas.filter(g => g.de === id).map(g => vistaDoGrupo(g, comb));
  }
  //  a linha da Iniciativa é de um capanga? { g (a vista), linha, texto, habM } | null
  function grupoDaLinha(linhaId) {
    const id = String(linhaId || '');
    if (!id) return null;
    for (const s of dados.sessoes) for (const c of (s.cenas || [])) {
      const g = (c.capangas || []).find(x => (x.linhas || []).indexOf(id) >= 0);
      if (!g) continue;
      const v = vistaDoGrupo(g, combatentesAgora());
      const quem = (c.criaturas || []).find(x => x.id === g.de) || null;
      const h = quem && g.hab ? habilidadesDaCriatura(quem).find(x => x.n === g.hab) : null;
      return { g: v, linha: v.agora.find(l => l.id === id) || null, texto: h ? String(h.t || '') : '', habM: h ? String(h.m || '') : '' };
    }
    return null;
  }
  //  💥 o dano do capanga: rola e anuncia no log, como o 🎯/💥 do card. O
  //  livro não pede ataque (a ação padrão causa o dano num adjacente).
  //  `tipo` (59): o de cada um, quando o grupo tem um tipo para cada (os dragões de Kally)
  function danoDoCapanga(gid, quem, em, tipo) {
    const achado = grupoPorId(gid), D = window.GA_Dados, R = window.GA_Rolagens;
    if (!achado || !achado.g.dano || !D || !D.avaliar) return null;
    const g = achado.g, r = D.avaliar(g.dano), tp = tipo || g.tipo || '';
    const rot = String(quem || g.nome) + (g.enxame ? ' (enxame)' : ' (dano)');
    if (R && R.publicar) R.publicar({ criatura: '💥 ' + rot, pericia: g.dano + (tp ? ' de ' + tp : '') + (em ? ' · em ' + em : ''), formula: r.detalhe, tipo: 'chat' });
    try { if (window.GA_DadoAnimado && window.GA_DadoAnimado.mostrar) window.GA_DadoAnimado.mostrar(r, rot, g.dano); } catch (e) {}
    const v = Math.max(0, Math.round(r.total) || 0);
    return { msg: '💥 ' + rot + ': ' + v + (tp ? ' de ' + tp : ''), danos: [{ valor: v, tipo: tp }], ataque: g.enxame ? 'enxame' : 'dano' };
  }
  //  💀 este capanga caiu (ou voltou): a marca é a da Iniciativa
  function capangaCaiu(linhaId, sim) {
    const I = window.GA_Iniciativa;
    return !!(I && I.marcarMorto && I.marcarMorto(String(linhaId), sim !== false));
  }
  //  💀 −1 do card do grupo: o último de pé, na ordem em que foram invocados
  //  (para escolher qual, o 💀 da linha na Iniciativa)
  function menosUmCapanga(gid) {
    const achado = grupoPorId(gid);
    if (!achado) return '';
    if (achado.g.semVez) {
      const g = achado.g, mortos = mortosDoGrupo(g), vivos = [];
      for (let k = 0; k < (g.n || 0); k++) if (mortos.indexOf(k) < 0) vivos.push(k);
      if (!vivos.length) return '💀 ' + g.nome + ': já caíram todos';
      marcarMembro(g, vivos[vivos.length - 1], true);
      salvar();
      return '💀 Um de ' + g.nome + ' caiu (' + (vivos.length - 1) + ' de pé)';
    }
    const v = vistaDoGrupo(achado.g, combatentesAgora()), vivos = v.agora.filter(l => !l.morto);
    if (!vivos.length) return v.naLuta ? '💀 ' + v.nome + ': já caíram todos' : '';
    const ultimo = vivos[vivos.length - 1];
    if (!capangaCaiu(ultimo.id, true)) return '';
    return '💀 ' + ultimo.nome + ' caiu (' + (vivos.length - 1) + ' de pé)';
  }
  //  o bloco "🐾 Capangas" da cena (só aparece quando há grupo)
  function blocoCapangas(c, si, ci) {
    const grupos = Array.isArray(c.capangas) ? c.capangas : [];
    if (!grupos.length) return '';
    const comb = combatentesAgora();
    return `
          <div class="mz-capangas" data-s="${si}" data-c="${ci}">${mioloCapangas(grupos, comb, si, ci)}</div>`;
  }
  function mioloCapangas(grupos, comb, si, ci) {
    return `
            <div class="mz-capangas-titulo">🐾 Capangas <span class="mz-capangas-dica">· somem no 🧹 Fim da cena</span></div>
            ${grupos.map(g => htmlGrupoCapangas(vistaDoGrupo(g, comb), si, ci)).join('')}`;
  }
  function htmlGrupoCapangas(v, si, ci) {
    const ds = `data-s="${si}" data-c="${ci}" data-g="${esc(v.id)}"`;
    const fatos = [
      v.defesa != null ? '🛡 Defesa <strong>' + (v.nula ? 'nula' : v.defesa) + '</strong>' + (v.nula ? ' (todo ataque acerta)' : '') : '',
      v.pv ? v.pv + ' PV' + (v.pv > 1 ? ' cada' : '') : '',
      v.desloc ? '🦶 ' + esc(String(v.desloc).replace('.', ',')) + ' m' : '',
      v.dano ? '💥 ' + esc(v.dano) + (v.tipo ? ' de ' + esc(v.tipo) : Array.isArray(v.tipos) && v.tipos.length ? ' do tipo de cada um' : '') + (v.enxame ? ' (enxame)' : ' (ação padrão, ' + (v.area ? 'em ' + esc(v.area) : 'num adjacente') + ', sem ataque)') : '',
    ].filter(Boolean);
    const quem = esc(v.deNome || 'quem invocou');
    const notas = [v.naVez ? 'sem linha na Iniciativa: agem na vez de ' + quem + ' (na mesma iniciativa)' : v.semVez ? 'sem vez na Iniciativa: agem quando ' + quem + ' manda' : '',
      v.falham ? 'falham em todo teste oposto ou de resistência' : v.menos ? 'nos testes, os valores de ' + quem + ' −' + v.menos : '',
      v.imune ? 'imunes a ' + esc(v.imune) : '', v.somem ? 'somem quando morrem' : '', v.emprestado ? 'o molde é o de ' + esc(v.emprestado) : ''].filter(Boolean);
    const membros = Array.isArray(v.membros) ? v.membros : [];
    const conta = v.naLuta ? (v.vivos === v.n ? '' : '(de ' + v.n + ') · ') : '· fora da ⚔ Iniciativa · ';
    return `
            <div class="mz-cap${v.naLuta && !v.vivos ? ' mz-cap--caidos' : ''}">
              <div class="mz-cap-cab"><strong>${esc(v.nome)}</strong> <span class="mz-cap-n">×${v.naLuta ? v.vivos : v.n}</span>
                <span class="mz-cap-de">${conta}invocados por ${esc(v.deNome || '?')}${v.hab ? ' (' + esc(v.hab) + ')' : ''}${v.rodada ? ' na rodada ' + v.rodada : ''}</span></div>
              ${fatos.length ? `<p class="mz-cap-lin">${fatos.join(' · ')}</p>` : ''}
              ${notas.length ? `<p class="mz-cap-nota">${notas.join(' · ')}</p>` : ''}
              ${membros.length ? `<ul class="mz-cap-membros" aria-label="${esc(v.nome + ': um por um (cada mini-ficha se liga a um token no Owlbear)')}">${membros.map(mb => htmlMembro(v, mb, ds)).join('')}</ul>` : ''}
              <div class="mz-cap-acoes">
                ${v.dano ? `<button type="button" class="mz-cap-b" data-acao="cap-dano" ${ds}
                        title="${esc('Rolar o dano de um ' + v.nome + ' (' + v.dano + (v.tipo ? ' de ' + v.tipo : '') + ') e anunciar no log. Para aplicar num alvo, use o painel 🐾 da vez dele.')}">💥 ${esc(v.dano)}</button>` : ''}
                <button type="button" class="mz-cap-b mz-cap-b--menos" data-acao="cap-menos" ${ds} ${v.vivos ? '' : 'disabled'}
                        aria-label="${esc('Um ' + v.nome + ' caiu: marcar 💀 na Iniciativa')}"
                        title="${v.semVez ? 'Um caiu: o grupo fica com um a menos.' : 'Um caiu: o 💀 vai no último de pé da lista. Para escolher qual, use o 💀 da linha dele na ⚔ Iniciativa.'}">💀 −1</button>
              </div>
            </div>`;
  }
  //  🐾 (59) o PV da mini-ficha (os capangas de ficha cheia: 75, 110 PV)
  function aoMudarPvCapanga(e) {
    const el = e.target && e.target.closest ? e.target.closest('[data-acao="cap-pv"]') : null;
    if (!el) return;
    const mb = membroPorId(idDoMembro(el.dataset.g, +el.dataset.k));
    const eu = mb && vistaDoGrupo(mb.g, combatentesAgora()).membros.find(x => x.k === mb.k);
    if (!eu) return;
    //  o campo apagado (ou com lixo) não mata ninguém: volta ao que era
    if (String(el.value).trim() === '' || !isFinite(Number(el.value))) { repintarCapangas(); return; }
    const novo = Math.max(-999, Math.min(eu.max, Math.round(Number(el.value))));
    guardarPvDoMembro(mb.g, mb.k, novo);
    if (novo <= 0 && !eu.morto) marcarMembro(mb.g, mb.k, true);
    else if (novo > 0 && eu.morto) marcarMembro(mb.g, mb.k, false);
    salvar(); repintarCapangas();
  }
  //  🐾 (59) a mini-ficha: o nome (o mesmo da linha e do token ligado), o PV,
  //  as condições, o 💥 deste e o 💀 dele. Quem tem mais de 1 PV ganha o campo.
  function htmlMembro(v, mb, ds) {
    const dk = ds + ' data-k="' + mb.k + '"';
    const pv = mb.max > 1
      ? `<label class="mz-cap-m-pv">❤ <input type="number" class="mz-cap-m-pvin" data-acao="cap-pv" ${dk} value="${mb.pv}" min="-999" max="${mb.max}" step="1" aria-label="${esc('PV de ' + mb.nome)}"> / ${mb.max}</label>`
      : `<span class="mz-cap-m-pv">❤ ${mb.pv}/1</span>`;
    return `<li class="mz-cap-m${mb.morto ? ' mz-cap-m--caido' : ''}">
                  <span class="mz-cap-m-nome">${mb.morto ? '💀 ' : ''}${esc(mb.nome)}</span>
                  ${pv}
                  ${mb.cond.length ? `<span class="mz-cap-m-cond">${esc(mb.cond.join(', '))}</span>` : ''}
                  <span class="mz-cap-m-acoes">
                    ${v.dano && !mb.morto ? `<button type="button" class="mz-cap-b mz-cap-b--um" data-acao="cap-dano-um" ${dk} aria-label="${esc('Rolar o dano de ' + mb.nome)}"
                            title="${esc('Rolar o dano de ' + mb.nome + ' (' + v.dano + (mb.tipo ? ' de ' + mb.tipo : '') + ') e anunciar no log')}">💥</button>` : ''}
                    <button type="button" class="mz-cap-b mz-cap-b--um" data-acao="cap-caiu" ${dk} aria-pressed="${mb.morto}" aria-label="${esc(mb.nome + ' caiu')}"
                            title="${esc(mb.morto ? 'Voltou: tira o 💀' + (mb.linha ? ' da linha dele na ⚔ Iniciativa' : '') : 'Caiu: marca o 💀' + (mb.linha ? ' na linha dele da ⚔ Iniciativa' : ''))}">${mb.morto ? '↺' : '💀'}</button>
                  </span>
                </li>`;
  }
  //  a Iniciativa mudou (um 💀, uma linha a menos): só os blocos 🐾 se
  //  refazem, no lugar — o resto da página (e o cursor de quem escreve) fica
  function repintarCapangas() {
    const blocos = document.querySelectorAll('.mz-capangas[data-s][data-c]');
    if (!blocos.length) return;
    const comb = combatentesAgora();
    blocos.forEach(el => {
      const s = dados.sessoes[+el.dataset.s], c = s && s.cenas[+el.dataset.c];
      if (!c || !Array.isArray(c.capangas) || !c.capangas.length) return;
      const ae = document.activeElement, foco = ae && el.contains(ae) && ae.dataset ? '[data-acao="' + ae.dataset.acao + '"][data-g="' + ae.dataset.g + '"]' + (ae.dataset.k != null ? '[data-k="' + ae.dataset.k + '"]' : '') : '';
      el.innerHTML = mioloCapangas(c.capangas, comb, +el.dataset.s, +el.dataset.c);
      if (foco) { const b = el.querySelector(foco); (b && !b.disabled ? b : el).focus && (b && !b.disabled ? b : el).focus(); }
    });
  }

  // ── FERRAMENTA "ARMAS NATURAIS & DESARMADO" (na ficha) ───────────
  // Detecta o tamanho a partir do texto livre de "Tipo e tamanho".
  function detectarTamanho(txt) {
    const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (/minuscul/.test(t)) return 'Minúsculo';
    if (/pequen/.test(t))   return 'Pequeno';
    if (/grande/.test(t))   return 'Grande';
    if (/enorme/.test(t))   return 'Enorme';
    if (/colossal/.test(t)) return 'Colossal';
    if (/medi/.test(t))     return 'Médio';
    return 'Médio';
  }
  // "+23" / "23" / "-2" → "+23" / "+23" / "-2". Vazio ou inválido → ''.
  function normalizarMod(v) {
    const m = String(v == null ? '' : v).trim().replace(/\s+/g, '').match(/^([+-]?)(\d+)$/);
    if (!m) return '';
    return (m[1] === '-' ? '-' : '+') + parseInt(m[2], 10);
  }
  // <details> recolhível abaixo da caixa de ataques. Os selects/inputs NÃO
  // levam data-campo (logo o salvador de campos os ignora); só os botões
  // carregam o ds, para localizar a criatura no clique.
  function construirFerramentasAtaque(cr, ds) {
    const tamDet = detectarTamanho(cr.tipoTamanho);
    const optTam = TAMANHOS.map(t =>
      `<option value="${t}"${t === tamDet ? ' selected' : ''}>${t}</option>`).join('');
    const optArma = ARMAS_NATURAIS.map(a =>
      `<option value="${esc(a.nome)}">${esc(a.nome)} — ${esc(a.tipo)}</option>`).join('');
    return `
          <details class="mz-ferr">
            <summary class="mz-ferr-sum">🦴 Armas naturais &amp; desarmado</summary>
            <div class="mz-ferr-corpo">
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Tamanho</span>
                <select class="mz-ferr-tam" title="Detectado de 'Tipo e tamanho' — ajuste se preciso">${optTam}</select>
              </div>
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Arma natural</span>
                <select class="mz-ferr-arma" aria-label="Arma natural a inserir">${optArma}</select>
                <button type="button" class="mz-ferr-add" data-acao="inserir-arma-natural" ${ds}
                        title="Insere o ataque na caixa, com o dado conforme o tamanho">＋ inserir</button>
              </div>
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Desarmado</span>
                <input type="text" class="mz-ferr-mod"   inputmode="numeric" placeholder="ataque (+23)" title="Modificador do ataque principal">
                <input type="text" class="mz-ferr-bonus" inputmode="numeric" placeholder="dano (+14)"   title="Bônus de dano do ataque principal (opcional)">
                <button type="button" class="mz-ferr-add" data-acao="inserir-desarmado" ${ds}
                        title="Mesmo modificador do ataque principal, 1d3 + bônus, ajustado pelo tamanho">＋ inserir</button>
              </div>
              <p class="mz-ferr-nota">Arma natural: 1d6 base (Peq/Méd) ajustado por tamanho · Desarmado: 1d3 base + bônus, impacto não letal · Ameaças de Arton, Tab. 2-1.</p>
            </div>
          </details>`;
  }
  // Monta a linha de ataque a partir dos controles do painel e a anexa à
  // caixa de ataques. Sem re-render (como o veic-pv): mantém o painel
  // aberto para inserir vários em sequência. A caixa guarda HTML (1 <div>
  // por linha). A outra cópia da ficha (painel de combate) ressincroniza
  // no próximo render — a ferramenta só aparece na lista, então é raro.
  function inserirAtaqueCalculado(btn, acao) {
    const card = btn.closest('.mz-criatura');
    const ferr = btn.closest('.mz-ferr');
    if (!card || !ferr) return;
    const elTam = ferr.querySelector('.mz-ferr-tam');
    const tam = (elTam && elTam.value) || 'Médio';
    let linha;
    if (acao === 'inserir-arma-natural') {
      const elArma = ferr.querySelector('.mz-ferr-arma');
      const arma = ARMAS_NATURAIS.find(a => a.nome === (elArma && elArma.value));
      if (!arma) return;
      linha = `${arma.nome} (${arma.tipo}) ${DADO_ARMA_NATURAL[tam] || '1d6'}`;
    } else {
      const elMod = ferr.querySelector('.mz-ferr-mod');
      const mod = normalizarMod(elMod && elMod.value);
      if (!mod) { if (elMod) elMod.focus(); return; }   // exige o modificador
      const bonus = normalizarMod((ferr.querySelector('.mz-ferr-bonus') || {}).value);
      const bonusTxt = (bonus && bonus !== '+0') ? bonus : '';
      linha = `Desarmado ${mod} (${DADO_DESARMADO[tam] || '1d3'}${bonusTxt}, impacto não letal)`;
    }
    const caixa = card.querySelector('.mz-ataques[data-campo="ataques"]');
    if (!caixa) return;
    caixa.innerHTML = anexarLinhaRica(caixa.innerHTML, esc(linha));
    const cr = pegarCriatura(btn);
    if (cr) { cr.ataques = caixa.innerHTML; salvar(); }
    caixa.classList.remove('mz-ferr-flash');
    void caixa.offsetWidth;                 // reinicia a animação se repetir
    caixa.classList.add('mz-ferr-flash');
  }

  // ── DEVOTO & PODERES CONCEDIDOS (dados de js/devotos-data.js) ────
  // Bloco fixo da ficha quando cr.devoto está marcado: diz de quem a
  // criatura é devota e mostra como ela age (Crenças) e o que lhe é
  // proibido (Obrigações & Restrições). Aparece na lista E no painel.
  function construirBlocoDevoto(cr, ds) {
    const G = window.GA_DEVOTOS;
    if (!G || !cr.devoto) return '';
    const d = G.deusPorChave[cr.devoto];
    if (!d) return '';
    const V = window.GA_Devocao, fund = !!(V && cr.fundamentalista);
    const trad = fund ? V.tradicao(d.chave, cr.dogma, '') : '';
    return `
          <div class="mz-devoto${fund ? ' dv-bloco--fund' : ''}">
            <div class="mz-devoto-cab">
              <span class="mz-devoto-icone" title="Criatura devota">🙏</span>
              <span class="mz-devoto-titulo">Devoto de <strong>${esc(d.nome)}</strong> ${d.icone} · ${esc(d.titulo)}</span>
              ${V ? `<button type="button" class="mz-ferr-add dv-btn${fund ? ' dv-btn--on' : ''}" data-acao="devoto-fund" ${ds} aria-pressed="${fund}"
                      title="Fundamentalista: segue também o dogma, só usa a arma do deus e recebe um poder concedido a mais (Deuses de Arton, p. 11)">⛓ Fundamentalista</button>` : ''}
              ${fund ? V.select(d, trad, 'class="mz-dev-dogma" ' + ds) : ''}
              <button class="mz-cond-x" data-acao="devoto-remover" ${ds} title="Remover devoção">✕</button>
            </div>
            ${fund ? `<details class="mz-devoto-det" data-dev-cr="${esc(cr.id)}f">
              <summary>⛓ O dogma que segue, a arma e a punição</summary>
              <div class="mz-devoto-corpo">${V.regrasFund(d, trad)}</div>
            </details>` : ''}
            <details class="mz-devoto-det">
              <summary>Como age (Crenças) &amp; o que é proibido (Obrigações &amp; Restrições)</summary>
              <div class="mz-devoto-corpo">
                <p><strong>Crenças &amp; Objetivos.</strong> ${esc(d.crencas)}</p>
                <p><strong>Obrigações &amp; Restrições.</strong> ${esc(d.obrigacoes)}</p>
                <p class="mz-devoto-meta">Símbolo sagrado: ${esc(d.simbolo)} · Canalizar energia: ${esc(d.energia)} · Arma preferida: ${esc(d.arma)}.</p>
                ${fund ? '' : '<p class="mz-devoto-meta">Se violar as O&amp;R: perde todos os PM e só os recupera a partir do próximo dia; nova violação na mesma aventura exige penitência (perícia Religião).</p>'}
              </div>
            </details>
          </div>`;
  }

  // options do seletor de poder concedido para um deus ('' => instrução)
  function _opcoesPoderHtml(deusChave) {
    const G = window.GA_DEVOTOS;
    if (!G || !deusChave || !G.deusPorChave[deusChave]) {
      return '<option value="">— primeiro escolha o deus —</option>';
    }
    let html = '<option value="">— escolha o poder —</option>' +
               '<option value="~sortear">🎲 Sortear um poder do deus</option>';
    G.poderesDoDeus(deusChave).forEach(p => {
      html += `<option value="${p.chave}">${esc(p.nome)}${p.magica ? ' ✨' : ''}</option>`;
    });
    return html;
  }

  // Linha HTML de um poder concedido (para a caixa de Ataque e Habilidades)
  function _linhaPoderHtml(p, d) {
    const origem = 'poder concedido de ' + d.nome + (p.magica ? ' · habilidade mágica' : '');
    return `<strong>${esc(p.nome)} (${esc(origem)})</strong> ${_txtParaHtml(p.texto)}`;
  }

  // Ferramenta "Devoto & poder concedido" — só na lista, junto das
  // ferramentas de ataque. Selects sem data-campo (o salvador de campos
  // os ignora); o select de deus repopula o de poder via aoDigitar.
  function construirFerramentaDevoto(cr, ds) {
    const G = window.GA_DEVOTOS;
    if (!G) return '';
    const optDeus = ['<option value="">— escolha o deus —</option>']
      .concat(G.deuses.map(d =>
        `<option value="${d.chave}"${d.chave === cr.devoto ? ' selected' : ''}>${d.icone} ${esc(d.nome)} — ${esc(d.titulo)}</option>`))
      .join('');
    return `
          <details class="mz-ferr mz-ferr--devoto">
            <summary class="mz-ferr-sum">🙏 Devoto &amp; poder concedido</summary>
            <div class="mz-ferr-corpo">
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Deus</span>
                <select class="mz-dev-deus" title="Deuses do Panteão — consulte a sub-aba 🙏 Poderes Concedidos">${optDeus}</select>
                <button type="button" class="mz-ferr-add" data-acao="devoto-marcar" ${ds}
                        title="Marca a criatura como devota — a ficha ganha o bloco com Crenças e Obrigações & Restrições do deus">🙏 marcar devoto</button>
              </div>
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Poder</span>
                <select class="mz-dev-poder" aria-label="Poder concedido a inserir" ${cr.devoto ? '' : 'disabled'}>${_opcoesPoderHtml(cr.devoto)}</select>
                <button type="button" class="mz-ferr-add" data-acao="inserir-poder-concedido" ${ds}
                        title="Insere o texto completo do poder na caixa de Ataque e Habilidades">＋ inserir</button>
              </div>
              <p class="mz-ferr-nota">Pré-requisito: ser devoto do deus indicado (atributo-chave Sabedoria) · ✨ = habilidade mágica · Violar as O&amp;R: perde todos os PM até o próximo dia.</p>
            </div>
          </details>`;
  }

  // Insere o texto do poder escolhido na caixa de ataques/habilidades.
  // Sem re-render (como o inserirAtaqueCalculado): o painel fica aberto
  // para inserir vários poderes em sequência.
  function inserirPoderConcedido(btn) {
    const G = window.GA_DEVOTOS;
    const card = btn.closest('.mz-criatura');
    const ferr = btn.closest('.mz-ferr');
    if (!G || !card || !ferr) return;
    const selDeus  = ferr.querySelector('.mz-dev-deus');
    const selPoder = ferr.querySelector('.mz-dev-poder');
    const d = G.deusPorChave[(selDeus && selDeus.value) || ''];
    if (!d) { if (selDeus) selDeus.focus(); return; }
    let chave = (selPoder && selPoder.value) || '';
    if (chave === '~sortear') {
      const lista = G.poderesDoDeus(d.chave);
      chave = lista.length ? lista[Math.floor(Math.random() * lista.length)].chave : '';
    }
    const p = G.poderPorChave[chave];
    if (!p) { if (selPoder) selPoder.focus(); return; }
    const caixa = card.querySelector('.mz-ataques[data-campo="ataques"]');
    if (!caixa) return;
    caixa.innerHTML = anexarLinhaRica(caixa.innerHTML, _linhaPoderHtml(p, d));
    const cr = pegarCriatura(btn);
    if (cr) { cr.ataques = caixa.innerHTML; salvar(); }
    caixa.classList.remove('mz-ferr-flash');
    void caixa.offsetWidth;
    caixa.classList.add('mz-ferr-flash');
  }

  // ── MAGIAS DA CRIATURA (dados de js/magias-data.js) ──────────────
  // Conjuradores do livro não trazem a magia inteira: trazem uma linha
  // enxuta "• Nome (Execução, X PM) efeito resumido (Von evita)" — é assim
  // que o Guia de NPCs escreve o Sacerdote, o Mago, o Arquivista… O custo
  // fica editável de propósito: aprimoramento sobe o PM da magia.
  const MAG_EXEC = ['Padrão', 'Movimento', 'Completa', 'Livre', 'Reação'];
  const MAG_CORES = { Arcana: '#2f4f8e', Divina: '#8a6a10', Universal: '#4a3f6b' };

  let _magPorId = null;
  //  A tabela de magias por id sai da base de poderes e magias, que chega DEPOIS da página (pacote
  //  "regras", 09/12/2026): o que se montar antes dele fica sem eles para sempre.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('ga-pacote', e => { if (e.detail && e.detail.nome === 'regras') _magPorId = null; });
  }
  function magiaPorId(id) {
    if (!_magPorId) {
      _magPorId = {};
      (window.GA_MAGIAS || []).forEach(m => { _magPorId[m.id] = m; });
    }
    return _magPorId[id] || null;
  }

  // "padrão" → "Padrão"; execuções fora do comum (1 hora, duas rodadas…)
  // caem em Padrão e o mestre ajusta no seletor.
  function magExecucaoDe(m) {
    const e = _semAcento(m && m.execucao);
    if (e.indexOf('movimento') === 0) return 'Movimento';
    if (e.indexOf('completa')  === 0) return 'Completa';
    if (e.indexOf('livre')     === 0) return 'Livre';
    if (e.indexOf('reacao')    === 0) return 'Reação';
    return 'Padrão';
  }
  // "Reflexos reduz à metade" → "Ref reduz à metade" (abreviação do livro)
  function magResistencia(m) {
    const r = ((m && m.resistencia) || '').trim();
    if (!r || /^(nenhuma|veja|varia)/i.test(r)) return '';
    return r.replace(/^Fortitude\b/i, 'Fort')
            .replace(/^Reflexos\b/i,  'Ref')
            .replace(/^Vontade\b/i,   'Von');
  }
  function magSustentada(m) { return /^sustentada/i.test(((m && m.duracao) || '')); }

  // ── MECÂNICA DA MAGIA (o que NÃO pode sumir do resumo) ───────────
  // O campo `resumo` do compêndio é curto, mas descreve o efeito sem os
  // números ("causando dano" em vez de "6d6 pontos de dano de fogo").
  // Numa ficha isso é inútil, então extraímos do texto do livro os fatos
  // que decidem a rodada — dano, cura, bônus, condições e área — e
  // penduramos no fim da linha. Assim o resumo continua curto sem perder
  // o que importa, e não é preciso trocar para o texto completo.
  const MAG_STOP_FIM = /\s+(?:e|a|o|de|do|da|em|no|na|com|para|por|que|se|ao|à)$/i;

  function magMecanica(m) {
    const txt = (m.descricao || []).join(' ');
    const frags = [], vistos = new Set(), dados = new Set();
    const poe = (f) => {
      f = String(f || '').trim().replace(/\s+/g, ' ').replace(MAG_STOP_FIM, '');
      const k = _semAcento(f);
      if (f && !vistos.has(k)) { vistos.add(k); frags.push(f); }
    };
    let mm;

    // 1) dano, cura e mana — "6d6 de dano de fogo", "2d8+2 PV"
    const reDado = /(\d+d\d+(?:\s*[+\-−–]\s*\d+)?)\s*pontos?\s+de\s+(dano\s+de\s+[a-zà-ÿ]+|dano|vida|mana)/gi;
    while ((mm = reDado.exec(txt))) {
      const val = mm[1].replace(/\s+/g, ''), tipo = mm[2].toLowerCase().replace(/\s+/g, ' ');
      dados.add(val);
      poe(tipo === 'vida' ? val + ' PV' : tipo === 'mana' ? val + ' PM' : val + ' de ' + tipo);
    }
    // 1b) dano alternativo — "(ou 4d12, se forem mortos-vivos)"
    const reAlt = /\(ou\s+(\d+d\d+(?:\s*[+\-−–]\s*\d+)?)([^)]*)\)/gi;
    while ((mm = reAlt.exec(txt))) {
      dados.add(mm[1].replace(/\s+/g, ''));
      poe('ou ' + mm[1] + mm[2]);
    }
    // 2) bônus e penalidades, mantendo a preposição do livro
    const reBonus = /([+\-−–]\d+)\s+((?:em|na|no|nos|nas)\s+(?:testes?\s+de\s+)?[A-Za-zÀ-ÿ]+(?:\s+[a-zà-ÿ]+)?)/g;
    while ((mm = reBonus.exec(txt))) poe(mm[1].replace(/^-/, '−') + ' ' + mm[2]);
    // 3) condições impostas. Magias que REMOVEM condições citam a lista
    // inteira — nesse caso o resumo já diz isso e os chips virariam ruído.
    const semAc = _semAcento(txt);
    const citadas = CONDICOES.filter(c => semAc.indexOf(_semAcento(c.nome)) >= 0);
    if (citadas.length <= 4) citadas.forEach(c => poe(c.nome.toLowerCase()));
    // 4) dados que sobraram (duração, quantidade) com o substantivo seguinte
    const reResto = /(\d+d\d+(?:\s*[+\-−–]\s*\d+)?)\s+([a-zà-ÿ]+)/gi;
    while ((mm = reResto.exec(txt))) {
      const val = mm[1].replace(/\s+/g, '');
      if (!dados.has(val)) { dados.add(val); poe(val + ' ' + mm[2]); }
    }
    // 5) rede de segurança: nenhuma rolagem entrou, mas o texto tem dados
    // (ex.: "dano de impacto igual a 4d6 + sua Força") — entra cru
    if (!dados.size) {
      (txt.match(/\d+d\d+(?:\s*[+\-−–]\s*\d+)?/g) || [])
        .forEach(v => poe(v.replace(/\s+/g, '')));
    }
    // 6) área, quando numérica
    if (m.area && /\d/.test(m.area)) poe(m.area);
    return frags;
  }

  // resumo curto + a mecânica que faltava nele
  function magResumoTexto(m) {
    const base = (m.resumo || '').trim();
    const nb = _semAcento(base);
    const frags = magMecanica(m).filter(f => nb.indexOf(_semAcento(f)) < 0);
    if (!frags.length) return base;
    return base.replace(/\.\s*$/, '') + ' — ' + frags.join(', ') + '.';
  }

  // ── APRIMORAMENTOS ACUMULÁVEIS ("aumenta …") ─────────────────────
  // Pela regra, um aprimoramento que AUMENTA um valor pode ser comprado
  // várias vezes: +2 PM "aumenta o dano em +2d6" pago duas vezes custa
  // 4 PM e vira +4d6. Multiplicamos só o PRIMEIRO valor do texto — os
  // outros números são referência ("quadrado de 1,5m"), não o incremento.
  const MAG_APR_MAX = 10;
  // formas de incremento que sabemos multiplicar, na ordem em que são
  // tentadas (dado antes de bônus simples, senão "+2d6" viraria "+6d6"…
  // pelo caminho errado)
  const MAG_APR_REGRAS = [
    /\+\s*\d+d\d+/,            // +2d6
    /\+\s*\d+(?:,\d+)?\s*m\b/, // +1,5m
    /\+\s*\d+/,                // +1
    /[–−]\s*\d+/,              // –1
    /\bem\s+\d+\b/,            // "em 1"
  ];
  // "1,5" × 2 -> "3" · "2" × 3 -> "6" (mantém a vírgula decimal do livro)
  function _magNum(txt, n) {
    const v = parseFloat(String(txt).replace(',', '.')) * n;
    return (Math.round(v * 100) / 100).toString().replace('.', ',');
  }
  function magAprAcumulavel(a) {
    const t = String((a && a.texto) || '');
    if (!/^\s*aumenta\b/i.test(t)) return false;
    return MAG_APR_REGRAS.some(re => re.test(t));
  }
  // Texto do aprimoramento comprado `n` vezes.
  function magAprTexto(a, n) {
    const t = String((a && a.texto) || '');
    if (!(n > 1) || !magAprAcumulavel(a)) return t;
    // dados: multiplica a quantidade, mantém a face ("+2d6" ×3 = "+6d6")
    let re = /\+\s*(\d+)(d\d+)/;
    if (re.test(t)) return t.replace(re, (_, v, d) => '+' + (v * n) + d);
    re = /\+\s*(\d+(?:,\d+)?)\s*m\b/;
    if (re.test(t)) return t.replace(re, (_, v) => '+' + _magNum(v, n) + 'm');
    re = /\+\s*(\d+)/;
    if (re.test(t)) return t.replace(re, (_, v) => '+' + (v * n));
    re = /([–−])\s*(\d+)/;
    if (re.test(t)) return t.replace(re, (_, s, v) => s + (v * n));
    re = /\bem\s+(\d+)\b/;
    if (re.test(t)) return t.replace(re, (_, v) => 'em ' + (v * n));
    return t;
  }

  // Monta a linha que entra na ficha. `opc` vem do montador do modal:
  // { pm, execucao, extras: [texto de aprimoramento…], resistencia, fonte }
  // fonte 'resumo' = a linha bem curta (padrão); 'livro' = o 1º parágrafo
  // da magia, que já vem com os dados de dano para o mestre só ajustar.
  function magLinhaTexto(m, opc) {
    opc = opc || {};
    const pm = (opc.pm === 0 || opc.pm) ? opc.pm : m.pm;
    const partes = [opc.execucao || magExecucaoDe(m), pm + ' PM'];
    if (magSustentada(m)) partes.push('sustentada');

    let efeito = (opc.fonte === 'livro'
      ? ((m.descricao || [])[0] || m.resumo || '')
      : magResumoTexto(m)).trim();
    (opc.extras || []).forEach(t => {
      let x = String(t || '').trim();
      if (!x) return;
      x = x.charAt(0).toUpperCase() + x.slice(1);
      if (!/[.!?]$/.test(x)) x += '.';
      efeito += ' ' + x;
    });
    const res = (opc.resistencia === false) ? '' : magResistencia(m);
    if (res) efeito = efeito.replace(/\.\s*$/, '') + ' (' + res + ')';
    if (efeito && !/[.!?]$/.test(efeito)) efeito += '.';

    return `• ${m.nome} (${partes.join(', ')}) ${efeito}`.trim();
  }

  // ── BLOCO "✨ MAGIAS" DA FICHA ───────────────────────────────────
  // Desligado: uma linha discreta com o interruptor (igual ao "Dungeon?"
  // da cena). Ligado: cabeçalho do livro + caixa de texto rico com as
  // linhas + o botão que abre o compêndio das 254 magias.
  function construirBlocoMagias(cr, ds, painel) {
    if (!cr.magiasAtivo) {
      return `
          <div class="mz-ambientes mz-magias">
            <span class="mz-amb-titulo mz-mas-cab">✨ Adicionar magias?
              <button class="mz-mas-switch" data-acao="magias-toggle" ${ds}
                      title="Ligar o bloco de magias desta ficha">○ desligado</button>
            </span>
            <span class="mz-amb-nenhum">Escolha do compêndio, ajuste o custo pelos aprimoramentos e edite à vontade — como os conjuradores do Guia de NPCs.</span>
          </div>`;
    }
    const btnDesligar = `
              <button class="mz-mas-switch mz-mas-switch--on" data-acao="magias-toggle" ${ds}
                      title="Desligar o bloco (o texto continua guardado)">● ligado</button>`;
    return `
          <div class="mz-ambientes mz-magias mz-magias--on">
            <span class="mz-amb-titulo mz-mas-cab">✨ Magias${btnDesligar}${legendaSe(cr.magiasHtml)}
              <button class="mz-amb-add mz-magias-add" data-acao="abrir-magias" ${ds}
                      title="Escolher uma magia do compêndio e inserir na ficha">＋ Magia</button>
            </span>
            <input class="mz-input mz-magias-cab" type="text" value="${esc(cr.magiasCab || '')}"
                   placeholder="Como um clérigo de 9º nível (CD 30)"
                   title="A linha que o livro põe antes das magias" data-campo="magiasCab" ${ds}>
            <div class="mz-campo mz-magias-campo">
              ${barraGrifo(ds, { compacta: true, magica: true })}
              <div class="mz-ataques mz-magias-caixa" contenteditable="true" spellcheck="true"
                   data-ph="• Bola de Fogo (Padrão, 5 PM) Esfera incandescente explode… (Ref reduz à metade)"
                   data-campo="magias" ${ds}>${cr.magiasHtml || ''}</div>
              ${blocoMirar(cr, ds, true)}
            </div>
          </div>`;
  }

  // ══ A PERÍCIA QUE NÃO ESTÁ NA LISTA (04/10/2026) ═════════════════
  //  Pedido dele: uma nota no bloco de perícias, "pois existe uma regra
  //  que, se a criatura precisar rolar uma perícia que não está na
  //  ficha, tem um cálculo para saber qual seria o bônus".
  //  A regra é literal, do Passo 6 do manual de criar ameaças (Ameaças
  //  de Arton, p. 384): "…e também para definir as perícias não
  //  listadas em sua ficha (que, quando aplicáveis, possuem modificador
  //  igual à metade do ND da criatura + seu atributo-chave, como
  //  normal)". Não é "10 + metade do ND": o 10 não entra.
  //  Três coisas que a nota precisa dizer, porque o livro diz:
  //  • NÃO há bônus de treinamento. Ele é das perícias TREINADAS, e uma
  //    que não está na ficha não é treinada.
  //  • As que EXIGEM treinamento a criatura simplesmente não rola — é o
  //    "quando aplicáveis" do texto.
  //  • Luta e Pontaria são à parte: valem o ataque listado, e sem
  //    ataque daquele tipo nem a perícia na lista, a criatura não é
  //    treinada (Capítulo 1, "Luta e Pontaria": o ogro caçador de ND 7
  //    atira com +3 = metade do ND 7 + Destreza 0 — e é esse +3 que
  //    mostra que a metade do ND se arredonda PARA BAIXO).
  // os mesmos seis atributos das caixas da ficha (ATRS_CRIATURA, no alto
  // do arquivo) — uma lista só, para a grade e a nota não divergirem
  const PER_ATRS = ATRS_CRIATURA;
  const PER_NOTA_FONTE =
    'Ameaças de Arton, p. 384 (Passo 6, Estatísticas Secundárias): "as perícias não ' +
    'listadas em sua ficha (que, quando aplicáveis, possuem modificador igual à metade ' +
    'do ND da criatura + seu atributo-chave, como normal)". A metade do ND arredonda ' +
    'para baixo, e os ND S e S+ contam como ND 20 para o que não está listado (p. 12).';
  const PER_NOTA_LUTA =
    'Ameaças de Arton, Capítulo 1: os valores de Luta e Pontaria são iguais aos ataques ' +
    'listados, e uma criatura com um ataque é sempre treinada na perícia correspondente. ' +
    'Sem ataque daquele tipo e sem a perícia na lista, ela não é treinada — o ogro caçador ' +
    'de ND 7 atira com +3 (metade do ND 7 + Destreza 0).';
  // ── AS SEIS CAIXAS DE ATRIBUTO ───────────────────────────────────
  //  `cr.atrs` = { For: '11', Des: '1', …, Int: '—' } — TEXTO, para que
  //  o travessão e o "1d20" do Avatar de Nimb cheguem inteiros à mesa.
  //  `cr.atributos` continua existindo como a linha do livro, refeita a
  //  partir das caixas: é dela que vivem a cópia, o .txt e a prévia.
  function atrsVazios() {
    const o = {};
    ATRS_CRIATURA.forEach(a => { o[a.k] = ''; });
    return o;
  }
  //  "For 11, Des 1, Con 8, Int —, Sab –5, Car 1d20" → as seis caixas.
  //  Aceita o travessão "–" dos negativos (o que as fichas do livro
  //  imprimem), o nome inteiro do atributo ("Força 11") e o dado.
  const _VALOR_ATR = /(?:[+\-–—−]?\s*\d*d\d+(?:\s*[+\-–—−]\s*\d+)?|[+\-–—−]?\s*\d+|[—–−])/.source;
  function lerLinhaAtributos(txt) {
    const out = {};
    const re = new RegExp('\\b(for|des|con|int|sab|car)[a-zà-ÿ]*\\s*(' + _VALOR_ATR + ')', 'gi');
    let m;
    while ((m = re.exec(String(txt || '')))) {
      const k = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
      if (out[k] == null) out[k] = m[2].replace(/\s+/g, '');
    }
    return out;
  }
  //  O que sobra da linha depois de tirar os seis pares. Nas 679 fichas
  //  dos livros não sobra nada — mas o mestre pode ter escrito à mão, e
  //  o que ele escreveu não pode se perder na migração.
  function restoLinhaAtributos(txt) {
    const re = new RegExp('\\b(?:for|des|con|int|sab|car)[a-zà-ÿ]*\\s*' + _VALOR_ATR, 'gi');
    return String(txt || '').replace(re, '').replace(/[,;\s]+/g, ' ').trim();
  }
  //  A linha do livro, remontada das caixas (+ o resto que o mestre
  //  escreveu, se houver). Tudo vazio → linha vazia, nunca "For , Des ,".
  function linhaAtributos(cr) {
    const partes = ATRS_CRIATURA
      .filter(a => String((cr.atrs || {})[a.k] || '').trim() !== '')
      .map(a => a.k + ' ' + String(cr.atrs[a.k]).trim());
    const resto = String(cr.atrsObs || '').trim();
    if (!partes.length) return resto;
    return partes.join(', ') + (resto ? ', ' + resto : '');
  }
  //  O valor da caixa como NÚMERO, para as contas. "—", "1d20" e caixa
  //  vazia devolvem null — quem chama decide o que fazer sem valor.
  function numeroAtr(v) {
    const t = String(v == null ? '' : v).replace(/\s+/g, '').replace(/[–—−]/g, '-');
    if (!/^[+-]?\d+$/.test(t)) return null;
    return parseInt(t, 10);
  }
  //  O Carisma que os poderes da Tormenta descontam (1 pelo primeiro,
  //  mais 1 a cada dois outros). Antes era um aviso para o mestre fazer
  //  na mão; agora que o Car tem caixa, a conta é nossa.
  function carismaPerdidoDaTormenta(cr) {
    const G = window.GA_TORMENTA;
    if (!G) return 0;
    const n = (cr.poderesTormenta || []).filter(k => G.porChave[k]).length;
    return G.carismaPerdido(n);
  }
  //  Os seis atributos JÁ com o desconto da Tormenta no Carisma — é o
  //  que vale em toda conta (perícia fora da lista, teste de atributo).
  //  { For: 11, …, Car: 1 }; atributo sem número não entra.
  function _atributosDaCriatura(cr) {
    const out = {};
    const caixas = (cr.atrs && typeof cr.atrs === 'object') ? cr.atrs : lerLinhaAtributos(cr.atributos);
    const perdaCar = carismaPerdidoDaTormenta(cr);
    ATRS_CRIATURA.forEach(a => {
      const v = numeroAtr(caixas[a.k]);
      if (v == null) return;
      out[a.k] = (a.k === 'Car') ? v - perdaCar : v;
    });
    return out;
  }
  //  O ND que vale para o que NÃO está na ficha (S e S+ = 20, p. 12).
  //  Devolve null quando não há ND legível — a nota então só mostra a
  //  fórmula, sem número.
  function _ndDeNaoListadas(cr) {
    const v = _ndValor(cr.nd);
    if (v === 900 || v === 901) return 20;
    if (v < 0 || v > 100) return null;
    return v;
  }
  //  O traço do negativo é o EN DASH "–", como nas fichas do livro.
  function _maisMenos(v) { return (v >= 0 ? '+' : '–') + Math.abs(v); }
  //  As perícias de cada atributo, para a nuvem da pílula: só as que a
  //  criatura pode rolar SEM treino, e fora as que já têm linha própria
  //  no statblock (Iniciativa, Percepção, Fortitude, Reflexos, Vontade).
  function _periciasDoAtributo(k) {
    const D = window.GA_CRIAR_AMEACA;
    if (!D || !D.PERICIAS) return '';
    return D.PERICIAS
      .filter(p => p.atr === k.toLowerCase() && !p.fixa && !p.soTreinada)
      .map(p => p.nome).join(', ');
  }
  function _periciasDeTreino() {
    const D = window.GA_CRIAR_AMEACA;
    if (!D || !D.PERICIAS) return '';
    return D.PERICIAS.filter(p => p.soTreinada).map(p => p.nome).join(', ');
  }
  function notaPericiasHtml(cr, ds) {
    const nd = _ndDeNaoListadas(cr);
    const meio = nd == null ? null : Math.floor(nd / 2);
    const atrs = _atributosDaCriatura(cr);
    const perdaCar = carismaPerdidoDaTormenta(cr);
    const pilulas = PER_ATRS.map(a => {
      const tem = atrs[a.k] != null;
      const v = (tem && meio != null) ? meio + atrs[a.k] : null;
      const quais = _periciasDoAtributo(a.k);
      const dica = a.nome + (tem ? ' ' + _maisMenos(atrs[a.k]) : ' — a caixa está vazia ou não é um número') +
        (a.k === 'Car' && perdaCar ? ' (já com –' + perdaCar + ' dos poderes da Tormenta)' : '') +
        (meio == null ? ' · falta o ND' : '') +
        (v == null ? '' : '\nClique para rolar 1d20 ' + _maisMenos(v)) +
        (quais ? '\n' + quais : '');
      // a pílula é o botão de rolar a perícia NÃO listada: 1d20 + metade
      // do ND + o atributo-chave (p. 384). Sem valor, ela não é botão.
      if (v == null) {
        return `<span class="mz-per-pil mz-per-pil--off" title="${esc(dica)}"><b>${a.k}</b> ?</span>`;
      }
      return `<button type="button" class="mz-per-pil mz-per-pil--rola" data-acao="rolar-atr-per"
                      data-atr="${a.k}" ${ds || ''} title="${esc(dica)}"
            ><b>${a.k}</b> ${_maisMenos(v)} 🎲</button>`;
    }).join('');
    const treino = _periciasDeTreino();
    return `
          <p class="mz-per-nota">
            <span class="mz-per-nota-rot" title="${esc(PER_NOTA_FONTE)}">ℹ Perícia fora da lista</span>
            <span class="mz-per-conta">${meio == null ? 'metade do ND' : 'metade do ND <b>' + _maisMenos(meio) + '</b>'}
              + o atributo-chave:</span>
            ${pilulas}
            <span class="mz-per-nota-fim">sem bônus de treinamento${treino
              ? `; as que <abbr title="${esc('Exigem treinamento (Tormenta20, Tabela 2-1): ' + treino)}">exigem treino</abbr> ela não rola` : ''};
              <abbr title="${esc(PER_NOTA_LUTA)}">Luta e Pontaria</abbr> valem o ataque listado.</span>
          </p>`;
  }
  //  A nota se refaz na hora quando o ND ou os Atributos são digitados —
  //  sem redesenhar, senão o campo perderia o foco a cada tecla.
  function atualizarNotaPericias(el, cr) {
    const ficha = el.closest && el.closest('.mz-criatura');
    const nota = ficha && ficha.querySelector('.mz-per-nota');
    if (nota) nota.outerHTML = notaPericiasHtml(cr, _dsDe(el));
  }
  //  Os data-s / data-c / data-cr de um elemento, para remontar um
  //  pedaço do HTML sem redesenhar a ficha inteira.
  function _dsDe(el) {
    if (!el || !el.dataset) return '';
    return `data-s="${el.dataset.s}" data-c="${el.dataset.c}" data-cr="${el.dataset.cr}"`;
  }

  // ── A GRADE DAS SEIS CAIXAS DE ATRIBUTO ──────────────────────────
  //  Uma caixa por atributo, com o 🎲 do teste de atributo ao lado
  //  (1d20 + o valor da caixa). O valor de perícia não listada
  //  (metade do ND + atributo) continua na nota ℹ embaixo de Perícias,
  //  onde cada pílula agora também rola.
  function blocoAtributos(cr, ds) {
    const perdaCar = carismaPerdidoDaTormenta(cr);
    const caixas = ATRS_CRIATURA.map(a => {
      const bruto = String((cr.atrs || {})[a.k] || '');
      const n = numeroAtr(bruto);
      const efetivo = (a.k === 'Car' && n != null) ? n - perdaCar : n;
      const dica = a.nome + (n == null
        ? (bruto ? ' — “' + bruto + '” não é um número: o 🎲 não rola' : ' — caixa vazia')
        : ' ' + _maisMenos(efetivo));
      const dado = (efetivo == null)
        ? `<span class="mz-atr-dado mz-atr-dado--off" title="${esc(dica)}">—</span>`
        : `<button type="button" class="mz-atr-dado" data-acao="rolar-atr" data-atr="${a.k}" ${ds}
                   title="Rolar 1d20 ${_maisMenos(efetivo)} — teste de ${esc(a.nome)}">🎲 ${_maisMenos(efetivo)}</button>`;
      const nota = (a.k === 'Car' && perdaCar)
        ? `<span class="mz-atr-nota" title="${esc('Pela regra, ' + (cr.poderesTormenta || []).length +
             ' poder(es) da Tormenta custam –' + perdaCar + ' de Carisma (1 pelo primeiro, mais 1 a cada dois outros). ' +
             'A caixa guarda o valor BASE; o desconto já entra no 🎲, na nota de perícias e em tudo que usa Carisma.')}">–${perdaCar} Torm.</span>`
        : '';
      return `
            <div class="mz-atr">
              <label class="mz-atr-rot" title="${esc(a.nome)}">${a.k}</label>
              <input type="text" class="mz-atr-cx" value="${esc(bruto)}" inputmode="text"
                     aria-label="${esc(a.nome)}" placeholder="—"
                     data-campo="atr" data-atr="${a.k}" ${ds}>
              ${dado}${nota}
            </div>`;
    }).join('');
    const obs = String(cr.atrsObs || '').trim();
    return `
          <div class="mz-atrs-grade">${caixas}</div>
          ${obs ? `<p class="mz-atrs-obs">Também na linha de Atributos desta ficha:
              <input type="text" class="mz-atrs-obs-cx" value="${esc(obs)}"
                     aria-label="Resto da linha de Atributos" data-campo="atrsObs" ${ds}></p>` : ''}`;
  }

  //  Refaz só os 🎲 da grade (e o selo –N Torm. do Carisma) depois de
  //  uma tecla numa caixa de atributo ou no ND. A caixa que está sendo
  //  digitada não é tocada — redesenhar a grade roubaria o foco.
  function atualizarAtributosVivos(el, cr) {
    const ficha = el.closest && el.closest('.mz-criatura');
    const grade = ficha && ficha.querySelector('.mz-atrs-grade');
    if (!grade) return;
    const novo = document.createElement('div');
    novo.innerHTML = blocoAtributos(cr, _dsDe(el));
    const fonte = novo.querySelector('.mz-atrs-grade');
    if (!fonte) return;
    const antigos = grade.querySelectorAll('.mz-atr');
    const novos = fonte.querySelectorAll('.mz-atr');
    for (let i = 0; i < antigos.length && i < novos.length; i++) {
      // A caixa de texto NÃO se mexe: tirar do documento um campo com o
      // cursor dentro é perder o foco no meio da digitação. Só o 🎲 e o
      // selo –N Torm. são trocados, e eles ficam depois da caixa.
      antigos[i].querySelectorAll('.mz-atr-dado, .mz-atr-nota').forEach(n => n.remove());
      novos[i].querySelectorAll('.mz-atr-dado, .mz-atr-nota').forEach(n => antigos[i].appendChild(n));
    }
  }

  function construirCriatura(cr, si, ci, cri, total, painel) {
    const ds = `data-s="${si}" data-c="${ci}" data-cr="${cri}"`;
    // No painel a ficha usa um estado próprio (cr.painelAberto), aberto por padrão.
    const aberto = painel ? (cr.painelAberto !== false) : cr.aberto;

    // grade de atributos Padrão / Atual
    let statsHtml = '';
    const bdStats = bonusVivosDistincao(cr);   // bônus "sempre" de distinção, por stat
    STATS.forEach(st => {
      const v = cr.stats[st.chave] || { padrao: '', atual: '' };
      const largura = st.grande ? 'mz-stat--grande' : (st.medio ? 'mz-stat--medio' : '');

      // botão de dado (só para perícias roláveis)
      const dado = (sub) => st.rolavel
        ? `<button class="mz-dado" data-acao="rolar" data-stat="${st.chave}" data-sub="${sub}" ${ds}
                   title="Rolar 1d20 + ${st.rotulo} (${sub})">🎲</button>`
        : '';
      // nota de distinção: pros stats roláveis já entra no 🎲 sozinho; pros
      // outros (Defesa, deslocamento, PV, PM) é só o lembrete de somar à mão.
      const extraDist = bdStats.porStat[st.chave];
      const notaDist = extraDist
        ? ` <span class="mz-stat-dist" title="${st.rolavel ? 'Já somado ao rolar 🎲' : 'Some você no Padrão/Atual'} — poder de distinção">(${_fmtSinal(extraDist)}${st.chave === 'deslocamento' ? 'm' : ''} dist.)</span>`
        : '';
      //  🔆 (12/12/2026) o que os efeitos em área somam neste número
      const arV = st.chave === 'defesa' ? somaDaArea(cr, 'defesa') : st.chave === 'deslocamento' ? somaDaArea(cr, 'desloc') : st.rolavel ? somaDaArea(cr, 'pericia', st.chave) : 0;
      const notaArea = arV ? ` <span class="mz-stat-dist" title="${esc('🔆 ' + fontesDaArea(cr, st.chave === 'defesa' ? 'defesa' : st.chave === 'deslocamento' ? 'desloc' : 'pericia', st.chave)
        + (st.rolavel ? ': já somado ao rolar 🎲' : ': já vai à fila 🗡 Ataques e ao Owlbear. Não muda o que está escrito na caixa'))}">(${_fmtSinal(arV)}${st.chave === 'deslocamento' ? 'm' : ''} 🔆)</span>` : '';
      const epica = st.chave === 'defesa' ? defesaComEpica(cr, si) : null;
      const notaEpica = epica && epica.ep ? ` <span class="mz-stat-dist" title="Defesa Épica nas criaturas (⚖ Regras da mesa): metade do ND. Não muda o que está escrito na caixa.">(+${epica.ep} épica${epica.total == null ? '' : ' = ' + epica.total})</span>` : '';

      statsHtml += `
        <div class="mz-stat ${largura}">
          <div class="mz-stat-rotulo">${st.rotulo}${notaDist}${notaEpica}${notaArea}</div>
          <div class="mz-stat-linha">
            <span>Padrão</span>
            <input type="text" value="${esc(v.padrao)}" aria-label="${st.rotulo} — valor padrão"
                   data-campo="stat" data-stat="${st.chave}" data-sub="padrao" ${ds}>
            ${dado('padrao')}
          </div>
          <div class="mz-stat-linha mz-stat-linha--atual">
            <span>Atual</span>
            <input type="text" value="${esc(v.atual)}" aria-label="${st.rotulo} — valor atual"
                   data-campo="stat" data-stat="${st.chave}" data-sub="atual" ${ds}>
            ${dado('atual')}
          </div>
          ${st.chave === 'pv' ? `<div class="ga-dano-real"><label><span>Dano recebido</span>
            <input type="number" min="1" step="1" inputmode="numeric" data-dano-real placeholder="Dano final" aria-label="Dano final recebido"></label>
            <button type="button" class="ga-dano-btn ga-dano-btn--aplicar" data-acao="dano-real" ${ds}>Aplicar dano</button>
            <button type="button" class="ga-dano-btn ga-dano-btn--historico" data-acao="historico-jogo" ${ds}>Histórico / desfazer</button><small>Valor final, sem descontar RD.</small></div>` : ''}
        </div>`;
    });

    // caixas de texto livre
    let caixasHtml = '';
    CAIXAS.forEach(cx => {
      if (cx.chave === 'condicoes') return; // condições vai antes (ver abaixo)
      const corpo = cx.grade
        ? blocoAtributos(cr, ds)
        : (cx.rico
            ? caixaTextoRica(cx.chave, cr[cx.chave + 'Html'], ds, cx.dica)
            : caixaTextoSimples(cx.chave, cr[cx.chave], ds, cx.linhas, cx.dica));
      caixasHtml += `
        <div class="mz-campo">
          <label class="mz-rotulo">${cx.rotulo}</label>
          ${corpo}${cx.chave === 'pericias' ? notaPericiasHtml(cr, ds) : ''}${cx.chave === 'recompensas' ? `<button type="button" class="ga-btn-sec ts-botao-rec" data-ts-criatura="${esc(cr.nome || '')}" title="Uma linha por coisa: 1.000 T$, 2x Poção de Curar Ferimentos…">🎁 Disparar este tesouro</button>` : ''}
        </div>`;
    });
    const condicoes = CAIXAS.find(c => c.chave === 'condicoes');

    // botões de mover a criatura para cima / para baixo dentro da cena
    const semSubir = (cri === 0)         ? 'disabled' : '';
    const semDescer = (cri === total - 1) ? 'disabled' : '';

    // botões do cabeçalho — no painel, a ficha não recolhe nem se move
    const fixada = dados.painel.indexOf(cr.id) >= 0;
    // 📖 vale nos dois modos: a ficha de combate é de EDITAR, e no meio
    // do turno o que o mestre precisa é LER
    const botaoLer = `
          <button class="mz-mover mz-ler-ficha" data-acao="ler-criatura" ${ds}
                  title="Ler a ficha inteira em fonte grande, sem caixas (para a mesa)">📖</button>
          <button type="button" class="mz-mover mz-vez" data-acao="vez-criatura" ${ds}
                  title="O painel da vez: o que ${esc(cr.nome || 'a criatura')} faz no turno (ataques, habilidades, magias, cura acelerada). Abre sozinho quando a ⚔ Iniciativa chega nela"
                  aria-label="Painel da vez de ${esc(cr.nome || 'criatura')}">🐉</button>`;
    const botoesLista = painel ? '' : `
          <button class="mz-fixar ${fixada ? 'mz-fixar--ativo' : ''}" data-acao="fixar-criatura" ${ds}
                  title="${fixada ? 'Tirar do painel de combate' : 'Fixar no painel de combate'}">◫</button>
          <button class="mz-mover" data-acao="subir-criatura" ${ds} ${semSubir} title="Mover para cima">↑</button>
          <button class="mz-mover" data-acao="descer-criatura" ${ds} ${semDescer} title="Mover para baixo">↓</button>
          <button class="mz-mover mz-levar" data-acao="levar-criatura" ${ds}
                  title="Duplicar / mover para outra cena (de qualquer sessão)">⧉</button>
          <button class="mz-del" data-acao="del-criatura" ${ds} title="Remover criatura">✕</button>`;
    const toggleHtml = painel
      ? `<button class="mz-toggle" data-acao="toggle-criatura-painel" ${ds} title="Expandir / recolher detalhes">
            ${aberto ? '▾' : '▸'}
          </button>`
      : `<button class="mz-toggle" data-acao="toggle-criatura" ${ds} title="Expandir / recolher">
            ${aberto ? '▾' : '▸'}
          </button>`;

    return `
      <div class="mz-criatura ${aberto ? 'mz-aberto' : ''} ${painel ? 'mz-criatura--painel' : ''} ${cr.statusMorte && !cr.statusMorte.vivo ? 'mz-criatura--morta' : ''}">
        <div class="mz-criatura-cabecalho">
          ${toggleHtml}
          ${retratoHtml(cr, 'mz-retrato')}
          <input class="mz-nome mz-nome--criatura" type="text" value="${esc(cr.nome)}"
                 data-campo="nome" ${ds} placeholder="Nome da criatura">
          ${aberto ? '' : chipsDoCabecalho(cr)}
          <input class="mz-nd" type="text" value="${esc(cr.nd)}"
                 data-campo="nd" ${ds}
                 title="Nível de Desafio (ND)" placeholder="ND">
          <input class="mz-init" type="text" value="${esc(cr.iniciativaCombate)}"
                 data-campo="iniciativaCombate" ${ds}
                 title="Iniciativa rolada (anote o valor)" placeholder="Ini">
          ${(painel && !aberto) ? `
            <span class="mz-compacto" title="PV atual / padrão e Defesa — a mesma caixa de dentro; edite aqui sem abrir">
              <span class="mz-compacto-pv">❤
                <input type="text" value="${esc((cr.stats.pv || {}).atual)}" aria-label="PV atual"
                       data-campo="stat" data-stat="pv" data-sub="atual" ${ds}>
                <span class="mz-compacto-max">/ ${esc((cr.stats.pv || {}).padrao) || '—'}</span>
              </span>
              <span class="mz-compacto-def">🛡 ${(epicaCr(cr, si) || somaDaArea(cr, 'defesa')) && defesaComEpica(cr, si).total != null ? defesaComEpica(cr, si).total : esc((cr.stats.defesa || {}).atual || (cr.stats.defesa || {}).padrao || '—')}</span>
            </span>` : ''}${botaoLer}${botoesLista}
        </div>

        <div class="mz-criatura-corpo">

          ${construirBarraCondicoes(cr, ds)}

          ${construirBarraEfeitos(cr, ds)}

          ${construirBarraMorte(cr, ds)}
          ${construirBlocoExtracao(cr, ds)}

          ${construirBarraCriticos(cr, ds, si)}

          ${construirBlocoRegras(cr, ds, si)}

          ${construirBlocoDevoto(cr, ds)}

          <div class="mz-campo">
            <label class="mz-rotulo">Tipo e tamanho</label>
            <input class="mz-input" type="text" value="${esc(cr.tipoTamanho)}"
                   placeholder="Ex: Monstro (dragão) Enorme"
                   data-campo="tipoTamanho" ${ds}>
          </div>

          <div class="mz-campo">
            <label class="mz-rotulo">Retrato — endereço da imagem</label>
            <input class="mz-input" type="url" value="${esc(cr.retrato)}"
                   placeholder="https://… (cole o endereço de uma imagem)"
                   title="Vira miniatura aqui no cabeçalho e imagem grande no 📖 Ler. Nada é baixado: fica só o endereço."
                   data-campo="retrato" ${ds}>
          </div>

          ${construirBarraTipo(cr, ds)}

          <div class="mz-campo">
            <label class="mz-rotulo">Tags · sentidos</label>
            ${caixaTextoRica('tags', cr.tagsHtml, ds,
                             'Ex: percepção às cegas, visão no escuro, faro…', 'mz-rich-linha')}
          </div>

          ${construirBarraSentidos(cr, ds)}

          ${construirBlocoMontaria(cr, ds)}

          <div class="mz-stats-grade">
            ${statsHtml}
          </div>

          <div class="mz-campo">
            <label class="mz-rotulo">${condicoes.rotulo}</label>
            ${caixaTextoRica('condicoes', cr.condicoesHtml, ds, condicoes.dica)}
          </div>

          ${construirBarraHabilidades(cr, ds)}

          ${construirBlocoTormenta(cr, ds)}

          ${construirBlocoDistincoes(cr, ds)}

          <div class="mz-campo">
            <label class="mz-rotulo">Ataque e Habilidades${legendaSe(cr.ataques)}</label>
            ${barraGrifo(ds, { magica: true })}
            <div class="mz-ataques" contenteditable="true" spellcheck="false"
                 data-campo="ataques" ${ds}>${cr.ataques || ''}</div>
            ${blocoAtaqueBotoes(cr, ds, si)}
            ${blocoMirar(cr, ds, false)}
            ${blocoNaoProntas(cr, ds)}
            ${blocoInvocar(cr, ds)}
          </div>

          ${construirBlocoMagias(cr, ds, painel)}

          ${painel ? '' : construirFerramentasAtaque(cr, ds) + construirFerramentaDevoto(cr, ds)}

          ${caixasHtml}

        </div>
      </div>`;
  }

  // ── CARD DE PERIGO COMPLEXO ──────────────────────────────────────
  // Reaproveita o visual da ficha de criatura (mz-criatura) com um
  // tema próprio (mz-perigo). Campos: Objetivo (linha), Efeito e Ações
  // (caixas de texto rico, grifáveis) e Descrição (texto simples).
  function construirPerigo(pg, si, ci, pi, total, painel) {
    const ds = `data-s="${si}" data-c="${ci}" data-pg="${pi}"`;
    const aberto = painel ? (pg.painelAberto !== false) : pg.aberto;

    const semSubir  = (pi === 0)         ? 'disabled' : '';
    const semDescer = (pi === total - 1) ? 'disabled' : '';

    const fixada = dados.painel.indexOf(pg.id) >= 0;
    const botoesLista = painel ? '' : `
          <button class="mz-fixar ${fixada ? 'mz-fixar--ativo' : ''}" data-acao="fixar-perigo" ${ds}
                  title="${fixada ? 'Tirar do painel de combate' : 'Fixar no painel de combate'}">◫</button>
          <button class="mz-mover" data-acao="subir-perigo" ${ds} ${semSubir} title="Mover para cima">↑</button>
          <button class="mz-mover" data-acao="descer-perigo" ${ds} ${semDescer} title="Mover para baixo">↓</button>
          <button class="mz-mover mz-levar" data-acao="levar-perigo" ${ds}
                  title="Duplicar / mover para outra cena (de qualquer sessão)">⧉</button>
          <button class="mz-del" data-acao="del-perigo" ${ds} title="Remover perigo">✕</button>`;
    const toggleHtml = painel
      ? `<button class="mz-toggle" data-acao="toggle-perigo-painel" ${ds} title="Expandir / recolher detalhes">
            ${aberto ? '▾' : '▸'}
          </button>`
      : `<button class="mz-toggle" data-acao="toggle-perigo" ${ds} title="Expandir / recolher">
            ${aberto ? '▾' : '▸'}
          </button>`;

    // caixa de texto rico com barra de grifo (igual à de ataques)
    const caixaRica = (campo, rotulo, conteudo) => `
          <div class="mz-campo">
            <label class="mz-rotulo">${rotulo}</label>
            ${barraGrifo(ds)}
            <div class="mz-ataques" contenteditable="true" spellcheck="false"
                 data-campo="${campo}" ${ds}>${conteudo || ''}</div>
          </div>`;

    return `
      <div class="mz-criatura mz-perigo ${aberto ? 'mz-aberto' : ''} ${painel ? 'mz-criatura--painel' : ''}">
        <div class="mz-criatura-cabecalho mz-perigo-cabecalho">
          ${toggleHtml}
          <span class="mz-perigo-icone" title="Perigo complexo">⚠</span>
          <input class="mz-nome mz-nome--criatura" type="text" value="${esc(pg.nome)}"
                 data-campo="pg-nome" ${ds} placeholder="Nome do perigo">
          <input class="mz-nd" type="text" value="${esc(pg.nd)}"
                 data-campo="pg-nd" ${ds} title="Nível de Desafio (ND)" placeholder="ND">${botoesLista}
        </div>

        <div class="mz-criatura-corpo">
          ${pg.fonte ? `<div class="mz-perigo-fonte">Fonte · ${esc(pg.fonte)}</div>` : ''}

          <div class="mz-campo">
            <label class="mz-rotulo">Objetivo</label>
            <input class="mz-input" type="text" value="${esc(pg.objetivo)}"
                   placeholder="O que o grupo precisa fazer para superar o perigo"
                   data-campo="pg-objetivo" ${ds}>
          </div>

          ${caixaRica('efeito', 'Efeito', pg.efeito)}
          ${caixaRica('acoes', 'Ações dos personagens', pg.acoes)}

          <div class="mz-campo">
            <label class="mz-rotulo">Descrição / abertura</label>
            ${caixaTextoSimples('pg-descricao', pg.descricao, ds, 3, 'Texto de abertura para narrar a cena…')}
          </div>
        </div>
      </div>`;
  }

  // ═══════════════════════════════════════════════════════════════
  //  EVENTOS
  // ═══════════════════════════════════════════════════════════════

  // ── CLIQUES (adicionar / remover / recolher) ─────────────────────
  function aoClicar(e) {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo) return;
    const acao = alvo.dataset.acao;
    if (acao === 'dano-real') {
      const cr = pegarCriatura(alvo), input = alvo.closest('.ga-dano-real').querySelector('[data-dano-real]');
      const n = Number(input.value), pv = cr?.stats?.pv;
      const atual = pv && String(pv.atual).trim() !== '' ? Number(pv.atual) : Number(pv?.padrao);
      if (!Number.isSafeInteger(n) || n <= 0 || !Number.isFinite(atual)) { input.setCustomValidity('Informe um dano inteiro positivo e um PV numérico.'); input.reportValidity(); input.setCustomValidity(''); return; }
      const antes = window.GA_HistoricoJogo?.foto(cr, ['stats.pv.atual']);
      pv.atual = String(atual - n);
      if (antes) window.GA_HistoricoJogo.registrar('criatura:' + cr.id, (cr.nome || 'Criatura') + ' recebeu ' + n + ' de dano', antes, cr);
      salvar(); render(); return;
    }
    if (acao === 'historico-jogo') {
      const cr = pegarCriatura(alvo);
      window.GA_HistoricoJogo?.abrir('criatura:' + cr.id, () => {
        try { const atual = pegarCriatura(alvo); return atual?.id === cr.id ? atual : null; } catch { return null; }
      }, () => { salvar(); render(); });
      return;
    }

    if (acao === 'alternar-visao') {
      dados.modoPainel = !dados.modoPainel;
      salvar(); render(); return;
    }
    if (acao === 'fixar-cena-toda') { alternarFixarCena(); return; }
    if (acao === 'painel-recolher-todas') { alternarAbertasPainel(false); return; }
    if (acao === 'painel-expandir-todas') { alternarAbertasPainel(true);  return; }

    // ── navegação rápida ──
    if (acao === 'expandir-tudo' || acao === 'recolher-tudo') {
      const v = (acao === 'expandir-tudo');
      dados.sessoes.forEach(s => { s.aberto = v; s.cenas.forEach(c => { c.aberto = v; }); });
      salvar(); render(); return;
    }
    if (acao === 'min-notas-tudo') {
      // se ainda há alguma anotação aberta, minimiza todas; se todas já
      // estão minimizadas, devolve todas
      const minimizar = dados.sessoes.some(s => !s.notasMin || s.cenas.some(c => !c.notasMin));
      dados.sessoes.forEach(s => {
        s.notasMin = minimizar;
        s.cenas.forEach(c => { c.notasMin = minimizar; });
      });
      salvar(); render(); return;
    }
    if (acao === 'toggle-indice') {
      indiceAberto = !indiceAberto;
      render(); return;   // estado efêmero — não precisa salvar
    }
    if (acao === 'ir-sessao' || acao === 'ir-cena') {
      const s = dados.sessoes.find(x => x.id === alvo.dataset.sid);
      if (s) s.aberto = true;
      let alvoId = 'mzs-' + alvo.dataset.sid;
      if (acao === 'ir-cena' && s) {
        const c = s.cenas.find(x => x.id === alvo.dataset.cid);
        if (c) { c.aberto = true; alvoId = 'mzc-' + alvo.dataset.cid; }
      }
      salvar(); render();
      const el = document.getElementById(alvoId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (acao === 'fixar-criatura') {
      _alternarFixado(pegarCriatura(alvo).id);
      salvar(); render(); return;
    }
    if (acao === 'fixar-perigo') {
      _alternarFixado(pegarPerigo(alvo).id);
      salvar(); render(); return;
    }
    if (acao === 'add-quadrado') {
      dados.painel.push(null);
      salvar(); render(); return;
    }
    if (acao === 'rem-quadrado') {
      dados.painel.splice(+alvo.dataset.slot, 1);
      salvar(); render(); return;
    }

    if (acao === 'add-sessao') {
      const nova = novaSessao(dados.sessoes.length + 1);
      // nasce na campanha que está aberta; em "Todas", na mesa que o
      // mestre tem aberta agora
      const f = dados.campanhaAberta || '';
      nova.mesa = (f && f !== 'sem') ? f
        : (window.GA_Mesa && window.GA_Mesa.souMestre() ? window.GA_Mesa.mesaId() : '');
      dados.sessoes.push(nova);
      salvar(); render(); return;
    }
    if (acao === 'aba-campanha') {
      dados.campanhaAberta = alvo.dataset.camp || '';
      salvar(); render(); return;
    }
    if (acao === 'add-cena') {
      const s = pegarSessao(alvo);
      s.cenas.push(novaCena(s.cenas.length + 1));
      salvar(); render(); return;
    }
    if (acao === 'add-criatura') {
      pegarCena(alvo).criaturas.push(novaCriatura());
      salvar(); render(); return;
    }
    if (acao === 'dup-sessao') {
      const i = +alvo.dataset.s;
      const s = dados.sessoes[i];
      if (!s) return;
      const copia = clonarSessao(s);
      copia.nome = nomeCopia(s.nome);
      dados.sessoes.splice(i + 1, 0, copia);
      salvar(); render(); return;
    }
    //  🐾 (37d) o card do grupo de capangas
    if (acao === 'cap-dano') { danoDoCapanga(alvo.dataset.g); return; }
    if (acao === 'cap-menos') { menosUmCapanga(alvo.dataset.g); repintarCapangas(); return; }
    //  🐾 (59) a mini-ficha de um capanga: o 💥 dele e o 💀 dele
    if (acao === 'cap-dano-um' || acao === 'cap-caiu') {
      const mb = membroPorId(idDoMembro(alvo.dataset.g, +alvo.dataset.k));
      const eu = mb && vistaDoGrupo(mb.g, combatentesAgora()).membros.find(x => x.k === mb.k);
      if (!eu) return;
      if (acao === 'cap-dano-um') { danoDoCapanga(mb.g.id, eu.nome, '', eu.tipo); return; }
      alternarMembro(mb.g.id, mb.k); repintarCapangas(); return;
    }
    //  🧹 (37c) as marcas de uso das criaturas da cena (e, 37d, os capangas)
    if (acao === 'fim-da-cena') {
      const s = pegarSessao(alvo), c = s && s.cenas[+alvo.dataset.c];
      if (!c) return;
      fimDaCenaDasCriaturas(c);
      salvar(); render(); return;
    }
    if (acao === 'dup-cena') {
      const s = pegarSessao(alvo);
      const i = +alvo.dataset.c;
      const c = s && s.cenas[i];
      if (!c) return;
      const copia = clonarCena(c);
      copia.nome = nomeCopia(c.nome);
      s.cenas.splice(i + 1, 0, copia);
      s.aberto = true;
      salvar(); render(); return;
    }
    // minimizar/expandir as anotações de UMA sessão ou cena — troca só as
    // classes do bloco (sem re-render: a página não pula de lugar)
    if (acao === 'min-notas') {
      const owner = (alvo.dataset.c != null) ? pegarCena(alvo) : pegarSessao(alvo);
      if (!owner) return;
      owner.notasMin = !owner.notasMin;
      const bloco = alvo.closest('.mz-notas-campo');
      if (bloco) {
        bloco.classList.toggle('mz-notas-campo--min', owner.notasMin);
        const seta = bloco.querySelector('.mz-notas-seta');
        if (seta) seta.textContent = owner.notasMin ? '▸' : '▾';
        const resumo = bloco.querySelector('.mz-notas-resumo');
        if (resumo) resumo.textContent = owner.notasMin ? resumoNotas(owner) : '';
      }
      salvar(); return;
    }
    if (acao === 'importar-ficha') {
      abrirModalImportar(+alvo.dataset.s, +alvo.dataset.c);
      return;
    }
    if (acao === 'abrir-perigos') {
      abrirModalPerigos(+alvo.dataset.s, +alvo.dataset.c);
      return;
    }
    if (acao === 'abrir-npcs') {
      abrirModalNPCs(+alvo.dataset.s, +alvo.dataset.c);
      return;
    }
    if (acao === 'abrir-ambientes') {
      abrirModalAmbientes({ tipo: 'cena', s: +alvo.dataset.s, c: +alvo.dataset.c });
      return;
    }
    if (acao === 'abrir-ambientes-painel') {
      abrirModalAmbientes({ tipo: 'painel' });
      return;
    }
    if (acao === 'ver-ambiente') {
      if (alvo.dataset.painel) { verAmbiente(alvo.dataset.key, { tipo: 'painel' }); return; }
      const s = alvo.dataset.s, c = alvo.dataset.c;
      if (s != null && c != null) verAmbiente(alvo.dataset.key, { tipo: 'cena', s: +s, c: +c });
      else verAmbiente(alvo.dataset.key, null);
      return;
    }
    if (acao === 'rem-ambiente') {
      const cena = pegarCena(alvo);
      if (Array.isArray(cena.ambientes)) {
        const i = cena.ambientes.findIndex(a => a.key === alvo.dataset.key);
        if (i >= 0) cena.ambientes.splice(i, 1);
      }
      salvar(); render(); return;
    }
    if (acao === 'rem-ambiente-painel') {
      const i = dados.painelAmbientes.findIndex(a => a.key === alvo.dataset.key);
      if (i >= 0) dados.painelAmbientes.splice(i, 1);
      salvar(); render(); return;
    }
    if (acao === 'trazer-ambientes-cena') {
      const ref = cenaNarradaRef();
      if (!ref) return;
      const novos = ambientesDaCena(ref.si, ref.ci);
      if (!novos.length) { alert('Esta cena não tem ambientes marcados.'); return; }
      if (dados.painelAmbientes.length &&
          !confirm('Substituir os ambientes em jogo pelos ' + novos.length + ' desta cena? (As cenas não são afetadas.)')) return;
      dados.painelAmbientes = novos;
      salvar(); render(); return;
    }
    // ── masmorra ("Dungeon?") da cena ──
    if (acao === 'mas-toggle') {
      const m = masmorraDe(pegarCena(alvo));
      m.ativo = !m.ativo;
      if (m.ativo) m.aberto = true;
      salvar(); render(); return;
    }
    if (acao === 'mas-recolher') {
      const m = masmorraDe(pegarCena(alvo));
      m.aberto = !m.aberto;
      salvar(); render(); return;
    }
    if (acao === 'mas-barulho') {
      const m = masmorraDe(pegarCena(alvo));
      if (MAS_BARULHOS.indexOf(alvo.dataset.bar) >= 0) m.barulho = alvo.dataset.bar;
      salvar(); render(); return;
    }
    if (acao === 'mas-seg') {
      const m = masmorraDe(pegarCena(alvo));
      const cenasAntes = Math.floor(m.segmentos / 6);
      m.segmentos += Math.max(1, parseInt(alvo.dataset.n, 10) || 1);
      m.avisoCena = Math.floor(m.segmentos / 6) > cenasAntes;   // fechou uma cena agora?
      salvar(); render(); return;
    }
    if (acao === 'mas-seg-zerar') {
      const m = masmorraDe(pegarCena(alvo));
      m.segmentos = 0; m.avisoCena = false;
      salvar(); render(); return;
    }
    if (acao === 'mas-rolar-encontro') { rolarEncontroMasmorra(alvo); return; }
    if (acao === 'mas-rolar-ideia')    { rolarIdeiaMasmorra(alvo);    return; }
    if (acao === 'mas-rolar-descanso') { rolarDescansoMasmorra(alvo); return; }

    // A lista de iniciativa (js/iniciativa.js) mora num painel flutuante,
    // fora desta aba; daqui só se pede que ela apareça.
    if (acao === 'abrir-iniciativa') {
      if (window.GA_Iniciativa) window.GA_Iniciativa.abrir();
      return;
    }
    if (acao === 'toggle-combate-viagem') {
      dados.combateViagem = !dados.combateViagem;
      salvar(); render(); return;
    }
    if (acao === 'veic-pv-menos' || acao === 'veic-pv-mais') {
      if (window.GA_Viagem && dados.combateViagemId) {
        const f = window.GA_Viagem.fichaTransporte(dados.combateViagemId);
        if (f) window.GA_Viagem.setVeiculoPV(dados.combateViagemId, f.pvAtual + (acao === 'veic-pv-mais' ? 1 : -1));
      }
      return;   // o evento ga-veiculo-pv atualiza o campo (sem re-render, mantém foco/scroll)
    }
    if (acao === 'exportar-json') { exportarBackupMonstros(); return; }
    if (acao === 'exportar-txt')  { exportarTextoMonstros();  return; }
    if (acao === 'importar-backup') {
      const inp = document.getElementById('mzImportFile');
      if (inp) inp.click();
      return;
    }

    if (acao === 'subir-sessao' || acao === 'descer-sessao') {
      const arr = dados.sessoes;
      const i = +alvo.dataset.s;
      const j = (acao === 'subir-sessao') ? i - 1 : i + 1;
      if (j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      salvar(); render(); return;
    }

    if (acao === 'subir-cena' || acao === 'descer-cena') {
      const arr = pegarSessao(alvo).cenas;
      const i = +alvo.dataset.c;
      const j = (acao === 'subir-cena') ? i - 1 : i + 1;
      if (j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      salvar(); render(); return;
    }

    if (acao === 'subir-criatura' || acao === 'descer-criatura') {
      const arr = pegarCena(alvo).criaturas;
      const i = +alvo.dataset.cr;
      const j = (acao === 'subir-criatura') ? i - 1 : i + 1;
      if (j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      salvar(); render(); return;
    }

    if (acao === 'levar-criatura') {
      abrirModalLevar('criatura', +alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr);
      return;
    }
    if (acao === 'levar-perigo') {
      abrirModalLevar('perigo', +alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.pg);
      return;
    }

    if (acao === 'subir-perigo' || acao === 'descer-perigo') {
      const arr = pegarCena(alvo).perigos;
      const i = +alvo.dataset.pg;
      const j = (acao === 'subir-perigo') ? i - 1 : i + 1;
      if (j < 0 || j >= arr.length) return;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      salvar(); render(); return;
    }

    if (acao === 'rolar') {
      rolarPericia(alvo);
      return;
    }
    if (acao === 'rolar-atr' || acao === 'rolar-atr-per') {
      rolarAtributo(alvo, acao === 'rolar-atr-per');
      return;
    }
    if (acao === 'limpar-log') {
      if (dados.log.length && !confirm('Limpar todas as rolagens do log?')) return;
      dados.log = [];
      salvar(); renderLog(); return;
    }

    if (acao === 'abrir-condicoes') {
      abrirModalCondicoes(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr);
      return;
    }
    if (acao === 'rem-condicao') {
      const cr = pegarCriatura(alvo);
      const i = cr.condicoesAtivas.indexOf(alvo.dataset.cond);
      if (i >= 0) cr.condicoesAtivas.splice(i, 1);
      salvar(); render(); return;
    }

    if (acao === 'abrir-tipo') {
      abrirModalLista(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr, 'tipo');
      return;
    }
    if (acao === 'magias-toggle') {
      const cr = pegarCriatura(alvo);
      cr.magiasAtivo = !cr.magiasAtivo;
      salvar(); render(); return;
    }
    if (acao === 'abrir-magias') {
      abrirModalMagias({ s: +alvo.dataset.s, c: +alvo.dataset.c, cr: +alvo.dataset.cr });
      return;
    }
    if (acao === 'abrir-habilidade') {
      abrirModalLista(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr, 'habilidade');
      return;
    }
    if (acao === 'abrir-sentido') {
      abrirModalLista(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr, 'sentido');
      return;
    }
    if (acao === 'abrir-tormenta') {
      abrirModalLista(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr, 'tormenta');
      return;
    }
    if (acao === 'rem-tormenta') {
      const cr = pegarCriatura(alvo);
      const i = cr.poderesTormenta.indexOf(alvo.dataset.chave);
      if (i >= 0) cr.poderesTormenta.splice(i, 1);
      salvar(); render(); return;   // os outros poderes recalculam no render
    }
    if (acao === 'abrir-distincao') {
      abrirModalLista(+alvo.dataset.s, +alvo.dataset.c, +alvo.dataset.cr, 'distincao');
      return;
    }
    if (acao === 'rem-distincao') {
      const cr = pegarCriatura(alvo);
      const id = alvo.dataset.poder;
      const i = cr.distincoes.indexOf(id);
      if (i >= 0) cr.distincoes.splice(i, 1);
      const j = (cr.distincoesAtivos || []).indexOf(id);
      if (j >= 0) cr.distincoesAtivos.splice(j, 1);
      aplicarBloqueiosImunidade(cr);
      salvar(); render(); return;
    }
    if (acao === 'rem-distincao-toda') {
      const cr = pegarCriatura(alvo);
      const slug = alvo.dataset.dist;
      const base = window.GA_PODERES || [];
      cr.distincoes = (cr.distincoes || []).filter(id => {
        const p = base.find(x => x.id === id);
        return !(p && p.distincao === slug);
      });
      cr.distincoesAtivos = (cr.distincoesAtivos || []).filter(id => cr.distincoes.indexOf(id) >= 0);
      aplicarBloqueiosImunidade(cr);
      salvar(); render(); return;
    }
    if (acao === 'dist-toggle-ativo') {
      const cr = pegarCriatura(alvo);
      if (!Array.isArray(cr.distincoesAtivos)) cr.distincoesAtivos = [];
      const id = alvo.dataset.poder;
      const i = cr.distincoesAtivos.indexOf(id);
      if (i >= 0) cr.distincoesAtivos.splice(i, 1); else cr.distincoesAtivos.push(id);
      salvar(); render(); return;
    }
    if (acao === 'rem-tipo') {
      pegarCriatura(alvo).tipoCriatura = '';
      salvar(); render(); return;
    }
    if (acao === 'rem-habilidade') {
      const cr = pegarCriatura(alvo);
      const i = cr.habilidades.indexOf(alvo.dataset.chave);
      if (i >= 0) cr.habilidades.splice(i, 1);
      salvar(); render(); return;
    }
    if (acao === 'rem-sentido') {
      const cr = pegarCriatura(alvo);
      const i = cr.sentidos.indexOf(alvo.dataset.chave);
      if (i >= 0) cr.sentidos.splice(i, 1);
      salvar(); render(); return;
    }

    if (acao === 'del-sessao') {
      if (!confirm('Remover esta sessão e tudo dentro dela?')) return;
      dados.sessoes.splice(+alvo.dataset.s, 1);
      salvar(); render(); return;
    }
    if (acao === 'del-cena') {
      if (!confirm('Remover esta cena e suas criaturas?')) return;
      pegarSessao(alvo).cenas.splice(+alvo.dataset.c, 1);
      salvar(); render(); return;
    }
    if (acao === 'del-criatura') {
      if (!confirm('Remover esta criatura?')) return;
      pegarCena(alvo).criaturas.splice(+alvo.dataset.cr, 1);
      salvar(); render(); return;
    }
    if (acao === 'del-perigo') {
      if (!confirm('Remover este perigo complexo?')) return;
      pegarCena(alvo).perigos.splice(+alvo.dataset.pg, 1);
      salvar(); render(); return;
    }

    if (acao === 'inserir-arma-natural' || acao === 'inserir-desarmado') {
      inserirAtaqueCalculado(alvo, acao);
      return;
    }

    if (acao === 'inserir-poder-concedido') { inserirPoderConcedido(alvo); return; }
    if (acao === 'invocar') { invocarCapangas(alvo); return; }
    if (acao === 'rolar-livre') { rolarLivre(alvo); return; }
    if (/^rn-/.test(acao)) { acaoExtracao(acao, alvo); return; }
    if (acao === 'rm-natural-x') { const cr = pegarCriatura(alvo); if (cr) { cr.natural1 = ''; salvar(); render(); } return; }
    if (/^rm-/.test(acao)) { acaoRegraCr(acao, alvo); return; }
    if (acao === 'rolar-mira') { rolarEfeitoCritico(alvo, alvo.dataset.mira); return; }
    if (acao === 'situacao-cr' || acao === 'situacao-cr-limpar') {
      const cr = pegarCriatura(alvo); if (!cr) return;
      if (acao === 'situacao-cr-limpar') cr.situacao = {};
      else {
        cr.situacao = cr.situacao || {}; const k = alvo.dataset.k; if (cr.situacao[k]) delete cr.situacao[k]; else cr.situacao[k] = true;
        //  mira num lugar só
        if (k === 'miraMembro' && cr.situacao[k]) delete cr.situacao.miraCabeca;
        if (k === 'miraCabeca' && cr.situacao[k]) delete cr.situacao.miraMembro;
      }
      salvar(); render(); return;
    }
    if (acao === 'devoto-marcar') {
      const ferr = alvo.closest('.mz-ferr');
      const sel = ferr && ferr.querySelector('.mz-dev-deus');
      const G = window.GA_DEVOTOS;
      if (!sel || !sel.value || !G || !G.deusPorChave[sel.value]) { if (sel) sel.focus(); return; }
      const cr = pegarCriatura(alvo);
      if (cr) { cr.devoto = sel.value; salvar(); render(); }
      return;
    }
    if (acao === 'devoto-remover') {
      const cr = pegarCriatura(alvo);
      if (cr) { cr.devoto = ''; cr.fundamentalista = false; cr.dogma = ''; salvar(); render(); }
      return;
    }
    if (acao === 'devoto-fund') {
      const cr = pegarCriatura(alvo);
      if (cr) { cr.fundamentalista = !cr.fundamentalista; salvar(); render(); }
      return;
    }

    if (acao === 'resolver-morte') { resolverMorte(alvo); return; }
    if (acao === 'limpar-morte') {
      const cr = pegarCriatura(alvo);
      if (cr) { cr.statusMorte = null; salvar(); render(); }
      return;
    }

    if (acao === 'rolar-efeito-critico') { rolarEfeitoCritico(alvo); return; }
    if (acao === 'rolar-falha-critica')  { rolarFalhaCritica(alvo);  return; }
    if (acao === 'aplicar-cond-critico') { aplicarCondCritico(alvo); return; }
    if (acao === 'limpar-critico')       { limparCritico(alvo);      return; }

    if (acao === 'expandir') {
      const cont = alvo.closest('.mz-exp-wrap') || alvo.closest('.mz-campo');
      const campoEl = cont && cont.querySelector('.mz-ataques, .mz-textarea');
      if (campoEl) abrirEditorCampo(campoEl);
      return;
    }
    if (acao === 'ler') {
      const cont = alvo.closest('.mz-campo');
      const campoEl = cont && cont.querySelector('.mz-ataques, .mz-textarea');
      if (campoEl) abrirModoLeitura(campoEl);
      return;
    }
    if (acao === 'ler-criatura') {
      const cr = pegarCriatura(alvo);
      if (cr) abrirLeituraCriatura(cr);
      return;
    }
    //  ∑ (12/12/2026, ideia 49) o número de um 🔆 entra (ou não) nas contas dela
    if (acao === 'area-cr-soma') {
      const cr = pegarCriatura(alvo), id = String(alvo.dataset.ea || '');
      if (!cr || !id) return;
      const nao = cr.areaNao || [];
      cr.areaNao = nao.indexOf(id) >= 0 ? nao.filter(x => x !== id) : nao.concat(id).slice(-20);
      if (!cr.areaNao.length) delete cr.areaNao;
      salvar(); render(); avisarLuta(); return;
    }
    //  🎯 (17/12/2026) mirar uma habilidade ou magia dela, direto do card
    if (acao === 'mirar-hab') {
      const cr = pegarCriatura(alvo), M = window.GA_MiraCriatura;
      if (cr && M) M.abrir({ id: cr.id, i: Number(alvo.dataset.i) || 0, aoFeito: (m, lote) => { recadoMira[cr.id] = { t: m, lote: lote }; render(); } });
      return;
    }
    //  ✕ (17/12/2026) o teste ou o dano que ainda espera na tela de um jogador volta atrás
    if (acao === 'mirar-cancelar') {
      const cr = pegarCriatura(alvo), rc = cr && recadoMira[cr.id], G = window.GA_Disparos;
      if (!rc || !rc.lote || !G || !G.cancelarLote) return;
      G.cancelarLote(rc.lote).then(n => { recadoMira[cr.id] = { t: rc.t + (n ? ' · cancelado para ' + n : ' · ninguém mais esperava: nada foi cancelado'), lote: '' }; render(); });
      return;
    }
    if (acao === 'mirar-recado-x') { const cr = pegarCriatura(alvo); if (cr) { delete recadoMira[cr.id]; render(); } return; }
    //  ⟳ (12/12/2026, ideia 51) a habilidade descarregada volta, direto do card
    if (acao === 'recarregar-hab') {
      const cr = pegarCriatura(alvo);
      if (cr) recarregarHabilidade(cr.id, Number(alvo.dataset.i) || 0);   // ela mesma redesenha
      return;
    }
    //  🐉 (37a, 11/12/2026) o painel da vez, aberto na mão
    if (acao === 'vez-criatura') {
      const cr = pegarCriatura(alvo);
      if (cr && window.GA_VezCriatura) window.GA_VezCriatura.abrir(cr.id);
      return;
    }

    if (acao === 'toggle-sessao') {
      const s = pegarSessao(alvo); s.aberto = !s.aberto;
      salvar(); render(); return;
    }
    if (acao === 'toggle-cena') {
      const c = pegarCena(alvo); c.aberto = !c.aberto;
      salvar(); render(); return;
    }
    if (acao === 'toggle-criatura') {
      const cr = pegarCriatura(alvo); cr.aberto = !cr.aberto;
      salvar(); render(); return;
    }
    if (acao === 'toggle-criatura-painel') {
      // Estado de recolhimento independente da lista (só no Painel de Combate).
      const cr = pegarCriatura(alvo);
      cr.painelAberto = (cr.painelAberto === false) ? true : false;
      salvar(); render(); return;
    }
    if (acao === 'toggle-perigo') {
      const pg = pegarPerigo(alvo); pg.aberto = !pg.aberto;
      salvar(); render(); return;
    }
    if (acao === 'toggle-perigo-painel') {
      const pg = pegarPerigo(alvo);
      pg.painelAberto = (pg.painelAberto === false) ? true : false;
      salvar(); render(); return;
    }
  }

  // ── DIGITAÇÃO (campos de texto) — NÃO re-renderiza ───────────────
  function aoDigitar(e) {
    const el = e.target;

    // qualquer caixa de texto simples cresce com o conteúdo ao digitar
    if (el.classList && el.classList.contains('mz-textarea')) autoCrescer(el);

    if (el.dataset && el.dataset.rmNpc !== undefined) {
      const cr = pegarCriatura(el);
      if (cr) { cr.npcImportante = el.checked; salvar(); render(); }
      return;
    }
    if (el.classList && el.classList.contains('mz-dev-dogma')) {
      const cr = pegarCriatura(el);
      if (cr) { cr.dogma = el.value; salvar(); render(); }
      return;
    }
    // ferramenta de devoto: trocar o deus repopula o seletor de poderes
    // (selects sem data-campo — nada é salvo até clicar num botão)
    if (el.classList && el.classList.contains('mz-dev-deus')) {
      const ferr = el.closest('.mz-ferr');
      const selPoder = ferr && ferr.querySelector('.mz-dev-poder');
      if (selPoder) {
        selPoder.innerHTML = _opcoesPoderHtml(el.value);
        selPoder.disabled = !el.value;
      }
      return;
    }

    // seletor de criatura de um quadrado do painel
    if (el.dataset && el.dataset.painelSlot != null) {
      const slot = +el.dataset.painelSlot;
      const id = el.value || null;
      if (id) {
        // a mesma criatura não pode ocupar dois quadrados — move-a
        for (let k = 0; k < dados.painel.length; k++) {
          if (k !== slot && dados.painel[k] === id) dados.painel[k] = null;
        }
      }
      dados.painel[slot] = id;
      salvar(); render(); return;
    }

    // seletor de cena narrada (palco do painel). NÃO traz ambientes
    // automaticamente — isso fica a cargo do botão "↻ Trazer ambientes".
    if (el.dataset && el.dataset.painelCena != null) {
      dados.cenaNarrada = el.value || null;
      salvar(); render(); return;
    }

    const campo = el.dataset && el.dataset.campo;
    if (!campo) return;

    // PV do veículo da viagem (vida compartilhada via GA_Viagem) — sem re-render
    if (campo === 'veic-pv') {
      if (window.GA_Viagem && el.dataset.vpv) window.GA_Viagem.setVeiculoPV(el.dataset.vpv, el.value);
      return;
    }

    if (campo === 'nome-sessao')  { pegarSessao(el).nome  = el.value; salvar(); return; }
    if (campo === 'nome-cena')    { pegarCena(el).nome    = el.value; salvar(); return; }

    // masmorra ("Dungeon?") — controles do descanso. Guardas é um número
    // digitável (10 heróis? NPCs?): atualiza o dado do botão SEM re-render,
    // senão o campo perde o foco a cada tecla. Os demais re-renderizam.
    if (campo === 'mas-guardas') {
      const m = masmorraDe(pegarCena(el));
      m.guardas = Math.min(99, Math.max(0, parseInt(el.value, 10) || 0));
      salvar(); atualizarDadoDescanso(el); return;
    }
    if (campo === 'mas-aberturas' || campo === 'mas-barricada') {
      const m = masmorraDe(pegarCena(el));
      if (campo === 'mas-barricada') m.barricada = el.checked;
      else m.aberturas = Math.max(0, parseInt(el.value, 10) || 0);
      salvar(); render(); return;
    }
    if (campo === 'notas-sessao' || campo === 'notas-cena') {
      const owner = (campo === 'notas-sessao') ? pegarSessao(el) : pegarCena(el);
      owner.notasHtml = el.innerHTML;
      owner.notas = htmlParaTexto(el.innerHTML);   // espelho em texto puro p/ export
      salvar(); return;
    }

    // campos do perigo complexo (têm data-pg)
    if (el.dataset.pg != null) {
      const pg = pegarPerigo(el);
      if (campo === 'efeito' || campo === 'acoes') { pg[campo] = el.innerHTML; salvar(); return; }
      if (campo === 'pg-nome')      { pg.nome      = el.value; salvar(); return; }
      if (campo === 'pg-nd')        { pg.nd        = el.value; salvar(); return; }
      if (campo === 'pg-objetivo')  { pg.objetivo  = el.value; salvar(); return; }
      if (campo === 'pg-descricao') { pg.descricao = el.value; salvar(); return; }
    }

    if (campo === 'stat') {
      const cr = pegarCriatura(el);
      cr.stats[el.dataset.stat][el.dataset.sub] = el.value;
      salvar(); return;
    }

    // montaria da criatura (selects) — re-renderiza para atualizar o benefício
    if (campo === 'montaria-chave' || campo === 'montaria-nivel') {
      const cr = pegarCriatura(el);
      if (!cr.montaria) cr.montaria = { chave: '', nivel: 'iniciante' };
      if (campo === 'montaria-chave') cr.montaria.chave = el.value;
      else cr.montaria.nivel = el.value;
      salvar(); render(); return;
    }

    if (campo === 'ataques') {
      pegarCriatura(el).ataques = el.innerHTML;
      salvar(); return;
    }

    // caixas ricas da criatura (tags, condições, recompensas, descrição)
    if (el.dataset.cr != null && RICOS_CRIATURA.indexOf(campo) >= 0 && el.isContentEditable) {
      salvarRich(el); return;
    }

    // uma das seis caixas de atributo: guarda o texto na caixa, refaz o
    // espelho `cr.atributos` e acerta na hora tudo o que se calcula com
    // ela (o 🎲 do teste, as pílulas de perícia não listada) — sem
    // redesenhar, senão a caixa perderia o foco a cada tecla.
    if (el.dataset.cr != null && campo === 'atr') {
      const cr = pegarCriatura(el);
      cr.atrs[el.dataset.atr] = el.value;
      cr.atributos = linhaAtributos(cr);
      salvar();
      atualizarAtributosVivos(el, cr);
      atualizarNotaPericias(el, cr);
      return;
    }

    // demais campos da criatura (nome, tipoTamanho, nd,
    // pericias, equipamento)
    if (el.dataset.cr != null) {
      const cr = pegarCriatura(el);
      cr[campo] = el.value;
      if (campo === 'atrsObs') cr.atributos = linhaAtributos(cr);
      salvar();
      if (campo === 'retrato') { atualizarRetrato(el, cr); return; }
      // o ND e os Atributos alimentam a nota "perícia fora da lista"
      if (campo === 'nd' || campo === 'atributos' || campo === 'atrsObs') {
        atualizarNotaPericias(el, cr);
        if (campo === 'nd') atualizarAtributosVivos(el, cr);
      }
      return;
    }
  }

  // ── AUTO-AJUSTE DE ALTURA (caixas de texto simples) ──────────────
  // A textarea cresce conforme o conteúdo. O usuário ainda pode arrastar
  // a borda (resize) — ao digitar de novo, volta a ajustar ao conteúdo.
  function autoCrescer(ta) {
    if (!ta || ta.tagName !== 'TEXTAREA') return;
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
  }

  // Título do editor em tela cheia, conforme o campo aberto.
  function tituloDoCampo(el) {
    const campo = el.dataset.campo;
    if (campo === 'notas-sessao') return '📝 Sessão — ' + (pegarSessao(el).nome || 'Sessão');
    if (campo === 'notas-cena')   return '📝 Cena — '   + (pegarCena(el).nome   || 'Cena');
    // o bloco de magias fica fora de um .mz-campo com rótulo visível
    if (campo === 'magias')       return '✨ ' + (pegarCriatura(el).nome || 'Criatura') + ' — Magias';
    const box = el.closest('.mz-campo');
    const rot = box && box.querySelector('.mz-rotulo');
    const rotulo = rot ? rot.textContent.trim() : 'Texto';
    let dono = '';
    if (el.dataset.pg != null)      dono = (pegarPerigo(el).nome   || 'Perigo');
    else if (el.dataset.cr != null) dono = (pegarCriatura(el).nome || 'Criatura');
    return '📝 ' + (dono ? dono + ' — ' : '') + rotulo;
  }

  // ── EDITOR EM TELA CHEIA (botão ⛶ Expandir) ──────────────────────
  // Abre o MESMO campo (texto simples OU rico com grifo) numa caixa grande
  // e confortável — ótimo para escrever bastante ou ler em voz alta na mesa.
  // Edita-se aqui, sincroniza para o campo inline e dispara o 'input' dele
  // para a lógica de salvamento já existente cuidar de tudo. Sem re-render.
  function abrirEditorCampo(campoEl) {
    const rico = campoEl.isContentEditable;   // notas / ataques / efeito / ações

    const toolbar = rico
      ? `<div class="mz-toolbar mz-ed-toolbar">
           ${botoesGrifo('data-grifo')}
           ${/^(ataques|magias)$/.test(campoEl.dataset.campo || '')
             ? `<button type="button" class="mz-grifo mz-grifo--magica" data-grifo="magica"
                        title="Marcar / desmarcar a habilidade onde está o cursor como MÁGICA (✦). ${DICA_MAGICA}">✦ Mágica</button>`
             : ''}
           <span class="mz-toolbar-dica">selecione · grife ou Ctrl+B / Ctrl+I</span>
         </div>`
      : '';
    const corpo = rico
      ? `<div class="mz-ataques mz-ed-rich" contenteditable="true" spellcheck="true">${campoEl.innerHTML}</div>`
      : `<textarea class="mz-ed-area" placeholder="Escreva à vontade…">${esc(campoEl.value)}</textarea>`;

    const overlay = GA_abrirModal(`
      <div class="mz-ed-cab">
        <span class="mz-ed-tit">${esc(tituloDoCampo(campoEl))}</span>
        <button class="mz-cond-modal-x" data-ga-fechar title="Fechar (Esc)">✕</button>
      </div>
      ${toolbar}
      ${corpo}
      <div class="mz-ed-pe">Salvo automaticamente • Esc ou clique fora para fechar</div>`);
    overlay.classList.add('mz-ed-overlay', rico ? 'mz-ed-overlay--rico' : 'mz-ed-overlay--simples');

    const ed = overlay.querySelector(rico ? '.mz-ed-rich' : '.mz-ed-area');

    // modal → campo inline + dispara o 'input' do inline (a seção escuta e
    // salva via aoDigitar/salvarRich, igual à digitação normal).
    function sincronizar() {
      if (rico) campoEl.innerHTML = ed.innerHTML;
      else      campoEl.value     = ed.value;
      campoEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    ed.addEventListener('input', sincronizar);

    if (rico) {
      // grifo dentro do modal (a seção não enxerga este overlay solto no body)
      overlay.addEventListener('mousedown', e => {
        const btn = e.target.closest('[data-grifo]');
        if (!btn) return;
        e.preventDefault();                       // mantém a seleção viva
        if (btn.dataset.grifo === 'descrever') {
          if (window.GA_Tip) window.GA_Tip.editarSelecao(ed, sincronizar);
          return;
        }
        if (btn.dataset.grifo === 'magica') {
          // marca a habilidade aqui dentro e leva a mudança para a caixa
          // da ficha; a legenda do rótulo acompanha
          if (alternarMagica(ed)) { sincronizar(); atualizarLegendaMagica(campoEl); }
          else avisarSemCursor(btn);
          return;
        }
        if (aplicarGrifo(ed, btn.dataset.grifo, btn.dataset.cor)) sincronizar();
      });
      // colar limpo (junta as quebras duras de PDF, igual às caixas inline)
      ed.addEventListener('paste', e => {
        e.preventDefault();
        const limpo = window.GA_limparQuebras((e.clipboardData || window.clipboardData).getData('text/plain'));
        const sel = window.getSelection();
        if (!sel.rangeCount) return;
        sel.deleteFromDocument();
        sel.getRangeAt(0).insertNode(document.createTextNode(limpo));
        sel.collapseToEnd();
        sincronizar();
      });
      // negrito / itálico (Ctrl+B / Ctrl+I) e o Enter de UMA linha só —
      // a caixa em tela cheia é a mesma caixa, e tem de quebrar igual
      ed.addEventListener('keydown', e => {
        if (atalhoFormatacao(e)) { sincronizar(); return; }
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          if (quebraDeLinhaUnica(ed)) sincronizar();
        }
      });
    }

    // foco no fim do texto
    ed.focus();
    if (rico) {
      const r = document.createRange();
      r.selectNodeContents(ed); r.collapse(false);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    } else {
      ed.setSelectionRange(ed.value.length, ed.value.length);
    }
  }

  // ── MODO LEITURA / NARRAÇÃO (botão 📖 Ler) ───────────────────────
  // Abre o conteúdo do campo em tela cheia, SÓ leitura, fonte grande e
  // tema pergaminho — para ler em voz alta na mesa. Mostra os grifos e as
  // caixas de leitura. A− / A+ ajustam a fonte (lembrada entre sessões).
  let _lerFonte = (function () {
    const v = parseFloat(localStorage.getItem('grifosAlados.lerFonte'));
    return (v && v >= 0.9 && v <= 3.2) ? v : 1.3;
  })();

  function abrirModoLeitura(campoEl) {
    const rico = campoEl.isContentEditable;
    const bruto = rico ? (campoEl.innerHTML || '') : esc(campoEl.value || '');
    const corpo = bruto.trim() ? bruto : '<em class="mz-ler-vazio">(sem anotações aqui ainda)</em>';
    const titulo = tituloDoCampo(campoEl).replace('📝', '📖');

    const overlay = GA_abrirModal(`
      <div class="mz-ed-cab mz-ler-cab">
        <span class="mz-ed-tit">${esc(titulo)}</span>
        <span class="mz-ler-ferramentas">
          <button type="button" class="mz-ler-az" data-ler-menos title="Letra menor">A−</button>
          <button type="button" class="mz-ler-az" data-ler-mais title="Letra maior">A+</button>
          <button class="mz-cond-modal-x" data-ga-fechar title="Fechar (Esc)">✕</button>
        </span>
      </div>
      <div class="mz-ler-texto">${corpo}</div>`);
    overlay.classList.add('mz-ed-overlay', 'mz-ler-overlay');

    const texto = overlay.querySelector('.mz-ler-texto');
    const aplicarFonte = () => { texto.style.fontSize = _lerFonte.toFixed(2) + 'rem'; };
    aplicarFonte();

    overlay.addEventListener('click', e => {
      if (e.target.closest('[data-ler-mais]'))       _lerFonte = Math.min(_lerFonte + 0.15, 3.2);
      else if (e.target.closest('[data-ler-menos]')) _lerFonte = Math.max(_lerFonte - 0.15, 0.9);
      else return;
      window.GA_guardar('grifosAlados.lerFonte', String(_lerFonte));
      aplicarFonte();
    });
  }

  // ── O CABEÇALHO DA CRIATURA FECHADA: CHIPS E RETRATO ─────────────
  //  Uma cena com dez bichos fechados era dez linhas de "nome, ND, Ini"
  //  — e "qual deles era o Enorme?" só se descobria abrindo um por um.
  //  Agora o que o livro imprime na linha de baixo do nome (tipo,
  //  tamanho, papel de combate) fica à vista com a ficha fechada.
  //
  //  É a MESMA composição da linha do modo leitura (ver o `tipo` do
  //  htmlLeituraCriatura): um lugar só decide o que essa linha diz.
  function linhaDoTipo(cr) {
    return [cr.tipoTamanho,
            (TIPO_POR_CHAVE[cr.tipoCriatura] || {}).nome,
            (cr.papel ? cr.papel.charAt(0).toUpperCase() + cr.papel.slice(1) : '')]
           .filter(Boolean);
  }

  function chipsDoCabecalho(cr) {
    const partes = linhaDoTipo(cr);
    if (!partes.length) return '';
    return '<span class="mz-chips">' +
      partes.map(p => '<span class="mz-chip">' + esc(p) + '</span>').join('') +
      '</span>';
  }

  //  O RETRATO. `referrerpolicy` para o site de onde a imagem vem não
  //  receber o endereço da campanha. Endereço quebrado é o caso comum (a
  //  imagem saiu do ar, o link era de uma página e não de um arquivo): aí a
  //  moldura desaparece em vez de virar um ícone de foto partida no meio da
  //  ficha — quem cuida disso é o `ouvirRetratoQuebrado` (09/12/2026: era um
  //  `onerror=` no HTML, que a CSP do site barra). Só http(s) e data:image.
  const RETRATO_OK = /^(https?:\/\/|data:image\/)/i;
  function retratoHtml(cr, classe) {
    const url = String(cr.retrato || '').trim();
    if (!url || !RETRATO_OK.test(url)) return '';
    return '<img class="' + classe + '" src="' + esc(url) + '" alt=""' +
           ' loading="lazy" decoding="async" referrerpolicy="no-referrer">';
  }
  //  o 'error' da imagem não sobe pela árvore, mas passa pelo document na
  //  fase de captura: um ouvinte só, para todos os retratos
  function ouvirRetratoQuebrado() {
    document.addEventListener('error', e => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && t.classList && (t.classList.contains('mz-retrato') || t.classList.contains('mz-lerf-retrato'))) t.classList.add('mz-retrato--ruim');
    }, true);
  }

  //  Trocar o endereço atualiza a miniatura NA HORA, sem redesenhar: um
  //  render a cada tecla tiraria o foco do campo no meio do endereço.
  function atualizarRetrato(el, cr) {
    const ficha = el.closest('.mz-criatura');
    if (!ficha) return;
    const cab = ficha.querySelector('.mz-criatura-cabecalho');
    if (!cab) return;
    const atual = cab.querySelector('.mz-retrato');
    const url = String(cr.retrato || '').trim();
    if (!url || !RETRATO_OK.test(url)) { if (atual) atual.remove(); return; }
    if (atual) {
      atual.classList.remove('mz-retrato--ruim');
      if (atual.getAttribute('src') !== url) atual.setAttribute('src', url);
      return;
    }
    const molde = document.createElement('div');
    molde.innerHTML = retratoHtml(cr, 'mz-retrato');
    const img = molde.firstElementChild;
    const toggle = cab.querySelector('.mz-toggle');
    if (img) cab.insertBefore(img, toggle ? toggle.nextSibling : cab.firstChild);
  }

  // ── A FICHA INTEIRA EM MODO LEITURA (📖 no cabeçalho) ────────────
  // A ficha de combate é toda feita de caixas: ótimo para EDITAR, ruim
  // para LER no meio do turno. Este botão mostra a mesma criatura no
  // formato do statblock do livro — uma linha por bloco, fonte grande,
  // sem nenhum campo — com o valor ATUAL ao lado do padrão onde os dois
  // diferem (é o que muda no combate). Nada aqui edita nada.
  function _linhaLeitura(rot, valor) {
    if (valor == null || String(valor).trim() === '') return '';
    return `<div class="mz-lerf-linha"><span class="mz-lerf-rot">${esc(rot)}</span> ${valor}</div>`;
  }
  //  "18" ou "18 (atual 12)" — o padrão manda, o atual entra só quando
  //  é diferente, que é justamente a informação do combate.
  function _valorLeitura(st) {
    const p = String((st || {}).padrao || '').trim();
    const a = String((st || {}).atual || '').trim();
    if (!p && !a) return '';
    if (!p) return esc(a);
    if (!a || a === p) return esc(p);
    return `${esc(p)} <strong class="mz-lerf-atual">(agora ${esc(a)})</strong>`;
  }
  function htmlLeituraCriatura(cr) {
    const st = cr.stats || {};
    const L = [];
    const tipo = [cr.tipoTamanho,
                  (TIPO_POR_CHAVE[cr.tipoCriatura] || {}).nome,
                  (cr.papel ? cr.papel.charAt(0).toUpperCase() + cr.papel.slice(1) : '')]
                 .filter(Boolean).join(' · ');
    if (tipo) L.push(`<div class="mz-lerf-tipo">${esc(tipo)}</div>`);
    // o retrato acima de tudo: é a ficha que o mestre mostra na mesa
    const foto = retratoHtml(cr, 'mz-lerf-retrato');
    if (foto) L.push(`<div class="mz-lerf-foto">${foto}</div>`);

    // sem quebra de linha dentro das tags: a caixa de leitura preserva
    // os espaços do código (white-space), e a indentação viraria recuo
    const conds = (cr.condicoesAtivas || []).map(ch => (COND_POR_CHAVE[ch] || {}).nome || ch);
    L.push(`<div class="mz-lerf-cond ${conds.length ? 'mz-lerf-cond--on' : ''}">` +
           `<span class="mz-lerf-rot">Condições</span> ` +
           `${conds.length ? esc(conds.join(', ')) : 'nenhuma'}</div>`);

    const sentidos = (cr.sentidos || []).map(k => (SENTIDO_POR_CHAVE[k] || {}).nome || k).join(', ');
    // "Iniciativa +1, Percepção +0, visão no escuro" — a linha do livro
    L.push(_linhaLeitura('Iniciativa',
                         [_valorLeitura(st.iniciativa),
                          _valorLeitura(st.percepcao) && 'Percepção ' + _valorLeitura(st.percepcao),
                          sentidos && esc(sentidos)].filter(Boolean).join(', ')));
    L.push(_linhaLeitura('Defesa', [_valorLeitura(st.defesa),
                                    _valorLeitura(st.fortitude) && 'Fort ' + _valorLeitura(st.fortitude),
                                    _valorLeitura(st.reflexos) && 'Ref ' + _valorLeitura(st.reflexos),
                                    _valorLeitura(st.vontade) && 'Von ' + _valorLeitura(st.vontade),
                                    cr.condicoes && esc(cr.condicoes)].filter(Boolean).join(', ')));
    L.push(_linhaLeitura('Pontos de Vida', _valorLeitura(st.pv)));
    L.push(_linhaLeitura('Pontos de Mana', _valorLeitura(st.pm)));
    const desl = [_valorLeitura(st.deslocamento),
                  _valorLeitura(st.desVoo) && 'voo ' + _valorLeitura(st.desVoo),
                  _valorLeitura(st.desNatacao) && 'natação ' + _valorLeitura(st.desNatacao),
                  _valorLeitura(st.desEscalada) && 'escalada ' + _valorLeitura(st.desEscalada),
                  _valorLeitura(st.desEscavacao) && 'escavação ' + _valorLeitura(st.desEscavacao)]
                 .filter(Boolean).join(', ');
    L.push(_linhaLeitura('Deslocamento', desl));

    if ((cr.ataques || '').trim()) L.push(`<div class="mz-lerf-bloco">${cr.ataques}</div>`);
    if (cr.magiasAtivo && (cr.magiasHtml || '').trim()) {
      L.push(`<div class="mz-lerf-bloco">${cr.magiasCab ? '<strong>' + esc(cr.magiasCab) + '</strong><br>' : ''}${cr.magiasHtml}</div>`);
    }

    // os seis atributos, já com o Carisma que a Tormenta desconta
    const atrs = _atributosDaCriatura(cr);
    const perdaCar = carismaPerdidoDaTormenta(cr);
    const linhaAtr = ATRS_CRIATURA.map(a => {
      const bruto = String((cr.atrs || {})[a.k] || '').trim();
      const v = atrs[a.k];
      return `<span class="mz-lerf-atr"><b>${a.k}</b> ${v == null ? esc(bruto || '—') : _maisMenos(v)}</span>`;
    }).join(' ');
    L.push(`<div class="mz-lerf-linha mz-lerf-atrs">${linhaAtr}${perdaCar
      ? ` <em class="mz-lerf-nota">(Car já com –${perdaCar} dos poderes da Tormenta)</em>` : ''}</div>`);

    const nd = _ndDeNaoListadas(cr);
    if (nd != null) {
      L.push(`<div class="mz-lerf-nota">Perícia que não está na lista: metade do ND ` +
             `<b>${_maisMenos(Math.floor(nd / 2))}</b> + o atributo-chave.</div>`);
    }
    L.push(_linhaLeitura('Perícias', esc(cr.pericias || '')));
    L.push(_linhaLeitura('Equipamento', esc(cr.equipamento || '')));
    L.push(_linhaLeitura('Tesouro', (cr.recompensasHtml || esc(cr.recompensas || ''))));

    // poderes da Tormenta e distinções: o valor JÁ somado, que é o que
    // serve na mesa (a conta fica na ficha de edição)
    const G = window.GA_TORMENTA;
    const pods = (cr.poderesTormenta || []).filter(k => G && G.porChave[k]);
    if (pods.length) {
      L.push(`<div class="mz-lerf-bloco"><strong>🩸 Poderes da Tormenta</strong><br>` +
        pods.map(k => {
          const p = G.porChave[k];
          return `<b>${esc(p.nome)}</b> ${esc((p.escala(pods.length) || {}).txt || '')}`;
        }).join('<br>') + '</div>');
    }
    const base = window.GA_PODERES || [];
    const dists = (cr.distincoes || []).map(id => base.find(p => p.id === id)).filter(Boolean);
    if (dists.length) {
      L.push(`<div class="mz-lerf-bloco"><strong>🎖 Distinções</strong><br>` +
        dists.map(p => {
          const n = nDistincaoCriatura(cr, p.distincao);
          const e = window.GA_FICHA_DISTINCOES ? window.GA_FICHA_DISTINCOES.escala(p.id, n) : null;
          return `<b>${p.marca ? '🏷 ' : ''}${esc(p.nome)}</b>${e ? ' ' + esc(e.txt) : ''}`;
        }).join('<br>') + '</div>');
    }
    if ((cr.descricaoHtml || '').trim()) L.push(`<div class="mz-lerf-bloco mz-lerf-desc">${cr.descricaoHtml}</div>`);

    return L.filter(Boolean).join('');
  }

  function abrirLeituraCriatura(cr) {
    const overlay = GA_abrirModal(`
      <div class="mz-ed-cab mz-ler-cab">
        <span class="mz-ed-tit">📖 ${esc(cr.nome || 'Criatura')}${cr.nd ? ' — ND ' + esc(cr.nd) : ''}</span>
        <span class="mz-ler-ferramentas">
          <button type="button" class="mz-ler-az" data-ler-menos title="Letra menor">A−</button>
          <button type="button" class="mz-ler-az" data-ler-mais title="Letra maior">A+</button>
          <button class="mz-cond-modal-x" data-ga-fechar title="Fechar (Esc)">✕</button>
        </span>
      </div>
      <div class="mz-ler-texto mz-lerf">${htmlLeituraCriatura(cr)}</div>`);
    overlay.classList.add('mz-ed-overlay', 'mz-ler-overlay');

    const texto = overlay.querySelector('.mz-ler-texto');
    const aplicarFonte = () => { texto.style.fontSize = _lerFonte.toFixed(2) + 'rem'; };
    aplicarFonte();
    overlay.addEventListener('click', e => {
      if (e.target.closest('[data-ler-mais]'))       _lerFonte = Math.min(_lerFonte + 0.15, 3.2);
      else if (e.target.closest('[data-ler-menos]')) _lerFonte = Math.max(_lerFonte - 0.15, 0.9);
      else return;
      window.GA_guardar('grifosAlados.lerFonte', String(_lerFonte));
      aplicarFonte();
    });
  }

  // ── LIMPEZA DE QUEBRAS DE LINHA (texto colado de PDF) ────────────
  // Texto copiado de livro/PDF traz uma quebra "dura" a cada linha
  // visual. Esta função junta as quebras de uma mesma frase/parágrafo,
  // mantendo apenas as quebras "de verdade": antes de itens com marcador
  // (•, -, 1., …) e entre parágrafos (linhas em branco).
  // ── COLAR (Ataques + textareas): limpa as quebras antes de inserir ─
  function aoColar(e) {
    const textarea = e.target.closest('.mz-textarea');
    const ataques  = e.target.closest('.mz-ataques');
    if (!textarea && !ataques) return;

    e.preventDefault();
    const bruto = (e.clipboardData || window.clipboardData).getData('text/plain');
    const limpo = window.GA_limparQuebras(bruto);

    if (textarea) {
      // insere no textarea, na posição do cursor
      const ini = textarea.selectionStart;
      const fim = textarea.selectionEnd;
      textarea.setRangeText(limpo, ini, fim, 'end');
      autoCrescer(textarea);   // cresce para caber o texto colado
      const campo = textarea.dataset.campo;
      if (campo && textarea.dataset.cr != null) {
        pegarCriatura(textarea)[campo] = textarea.value;
        salvar();
      } else if (campo === 'pg-descricao' && textarea.dataset.pg != null) {
        pegarPerigo(textarea).descricao = textarea.value;
        salvar();
      }
    } else {
      // campo de texto rico (Ataque/Habilidades da criatura ou Efeito/Ações do perigo)
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      sel.deleteFromDocument();
      sel.getRangeAt(0).insertNode(document.createTextNode(limpo));
      sel.collapseToEnd();
      salvarRich(ataques);
    }
  }

  // ── GRIFO (cores + caixa de leitura) ─────────────────────────────
  // Usa mousedown + preventDefault para não perder a seleção do texto.
  // Aplica ('grifar', com a classe `cor`) ou remove ('desgrifar', qualquer
  // estilo) na seleção dentro de `editor`. Retorna true se mexeu em algo.
  // Reusada pela barra inline (aoMousedownToolbar) e pelo modal.
  function aplicarGrifo(editor, acao, cor) {
    const sel = window.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return false;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return false;

    if (acao === 'grifar') {
      const span = document.createElement('span');
      span.className = cor || 'mz-azul';
      try {
        range.surroundContents(span);
      } catch (err) {
        span.appendChild(range.extractContents());
        range.insertNode(span);
      }
    } else {
      // remove qualquer grifo/caixa tocado pela seleção (desembrulha o span)
      editor.querySelectorAll(GRIFO_SELETOR).forEach(span => {
        if (sel.containsNode(span, true)) {
          while (span.firstChild) span.parentNode.insertBefore(span.firstChild, span);
          span.parentNode.removeChild(span);
        }
      });
      editor.normalize();
    }
    return true;
  }

  // ── LIGAR / DESLIGAR O SELO ✦ NA LINHA DO CURSOR ─────────────────
  // A caixa guarda as habilidades separadas por <br>, então "linha" aqui é
  // um pedaço entre dois <br>. Marca todas as linhas que a seleção toca;
  // se TODAS já estiverem marcadas, desmarca (alterna, como um grifo).
  function alternarMagica(editor) {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !editor.contains(sel.anchorNode)) return false;

    // onde a seleção começa e termina, contando só o texto da caixa
    const r = sel.getRangeAt(0);
    const medida = document.createRange();
    medida.selectNodeContents(editor);
    medida.setEnd(r.startContainer, r.startOffset);
    const ini = medida.toString().length;
    medida.setEnd(r.endContainer, r.endOffset);
    const fim = medida.toString().length;

    // separa mantendo os <br> (índices ímpares) para remontar igualzinho
    const partes = editor.innerHTML.split(/(<br\s*\/?>)/i);
    const molde = document.createElement('div');
    const textoDe = html => { molde.innerHTML = html; return molde.textContent || ''; };

    const alvos = [];
    let pos = 0;
    for (let i = 0; i < partes.length; i += 2) {
      const len = textoDe(partes[i]).length;
      // a linha entra se a seleção passa por ela (cursor solto conta como
      // "está nesta linha" mesmo no limite entre duas)
      if (ini <= pos + len && fim >= pos) alvos.push(i);
      pos += len;
    }
    if (!alvos.length) return false;

    const marcada = i => textoDe(partes[i]).trim().indexOf(MARCA_MAGICA) === 0;
    const desmarcar = alvos.every(marcada);
    alvos.forEach(i => {
      if (desmarcar) partes[i] = partes[i].replace(/✦(?:\s|&nbsp;)*/, '');
      else if (!marcada(i)) partes[i] = MARCA_MAGICA + ' ' + partes[i];
    });

    editor.innerHTML = partes.join('');
    return true;
  }

  // A legenda do ✦ mora ao lado do rótulo da caixa e só aparece quando há
  // alguma habilidade marcada. Como marcar/desmarcar não re-renderiza a
  // ficha inteira (perderia o lugar da rolagem), ela é acertada na mão.
  function atualizarLegendaMagica(editor) {
    const dono = editor.closest('.mz-magias') || editor.closest('.mz-campo');
    if (!dono) return;
    const rotulo = dono.querySelector('.mz-rotulo, .mz-amb-titulo');
    if (!rotulo) return;
    const atual = rotulo.querySelector('[data-legenda-magica]');
    const precisa = /✦/.test(editor.innerHTML);
    if (precisa && !atual) {
      // depois do texto do rótulo, mas antes dos botões que moram nele
      // (o "＋ Magia" do bloco de magias) — igual ao que o render monta
      const botao = rotulo.querySelector('button');
      if (botao) botao.insertAdjacentHTML('beforebegin', LEGENDA_MAGICA + ' ');
      else rotulo.insertAdjacentHTML('beforeend', ' ' + LEGENDA_MAGICA);
    } else if (!precisa && atual) atual.remove();
  }

  function aoMousedownToolbar(e) {
    const btn = e.target.closest('[data-acao="grifar"], [data-acao="desgrifar"], [data-acao="descrever"], [data-acao="magica"]');
    if (!btn) return;
    e.preventDefault(); // mantém a seleção viva
    const editor = btn.closest('.mz-campo').querySelector('.mz-ataques');
    if (!editor) return;
    if (btn.dataset.acao === 'descrever') {
      // ※ pendura uma descrição no trecho selecionado (GA_Tip abre o
      // modal; ao concluir, salva o HTML da caixa como qualquer edição)
      if (window.GA_Tip) window.GA_Tip.editarSelecao(editor, () => salvarRich(editor));
      return;
    }
    if (btn.dataset.acao === 'magica') {
      if (alternarMagica(editor)) { salvarRich(editor); atualizarLegendaMagica(editor); }
      else avisarSemCursor(btn);
      return;
    }
    if (aplicarGrifo(editor, btn.dataset.acao, btn.dataset.cor)) salvarRich(editor);
  }

  // Sem cursor dentro da caixa não dá para saber qual habilidade marcar —
  // o botão pisca a dica em vez de não fazer nada em silêncio.
  function avisarSemCursor(btn) {
    const antes = btn.textContent;
    btn.classList.add('mz-grifo--aviso');
    btn.textContent = '↑ clique na habilidade';
    setTimeout(() => { btn.classList.remove('mz-grifo--aviso'); btn.textContent = antes; }, 1800);
  }

  // ═══════════════════════════════════════════════════════════════
  //  ROLAGENS E LOG
  // ═══════════════════════════════════════════════════════════════

  // O rolador mora em js/rolagens.js (GA_Dados), porque a página dos
  // jogadores usa exatamente o mesmo — duas cópias divergiriam no
  // primeiro conserto. Aqui ficam só os apelidos que os chamadores
  // deste arquivo já usavam.
  function rolarDado(lados) { return window.GA_Dados.rolar(lados); }
  function formatarD20(v)   { return window.GA_Dados.formatarD20(v); }

  // Toda rolagem passa por aqui: entra no log local do mestre E vai para
  // a mesa, se ele estiver numa. Quem não está numa mesa não perde nada
  // — o log local é o de sempre.
  function registrarLog(entrada) {
    dados.log.push(entrada);
    while (dados.log.length > MAX_LOG) dados.log.shift();
    try { window.GA_Rolagens && window.GA_Rolagens.publicar(entrada); }
    catch (e) { console.warn('[monstros] não deu para publicar a rolagem:', e && e.message); }
  }

  // Processa o que foi digitado no chat e registra a rolagem no log.
  function processarChat(input) {
    const status = document.querySelector('.mz-chat-status');
    const txt = (input.value || '').trim();
    if (txt === '') return;
    try {
      const r = window.GA_Dados.avaliar(txt);

      registrarLog({ criatura: '💬 Rolador', pericia: txt, formula: r.detalhe, tipo: 'chat' });
      salvar();
      renderLog();

      input.value = '';
      if (status) {
        status.textContent = 'Digite uma expressão e tecle Enter';
        status.classList.remove('mz-chat-status--erro');
      }
    } catch (err) {
      if (status) {
        status.textContent = '⚠ ' + err.message;
        status.classList.add('mz-chat-status--erro');
      }
    }
  }

  // ── ROLAGEM DE PERÍCIA (botões 🎲 das criaturas) ─────────────────
  function rolarPericia(botao) {
    const cr   = pegarCriatura(botao);
    const stat = botao.dataset.stat;
    const sub  = botao.dataset.sub;            // 'padrao' | 'atual'
    const info = STATS.find(s => s.chave === stat) || { rotulo: stat };

    // Fort/Ref/Von/Iniciativa/Percepção: bônus "sempre" de distinção já
    // entra aqui — os condicionais não (ver bonusVivosDistincao) —, e também
    // a cobertura leve e as lesões das regras da mesa.
    const t        = testeDaCriatura(cr, botao.dataset.s, stat, sub);
    const dado     = t.dado, modTotal = t.mod, total = t.total, nota = t.nota;
    const sinal    = modTotal < 0 ? '−' : '+';
    const formula  = `1d20 (${formatarD20(dado)}) ${sinal} ${Math.abs(modTotal)}${nota} = <strong>${total}</strong>`;

    registrarLog({
      criatura: cr.nome || '(criatura sem nome)',
      pericia:  info.rotulo + (sub === 'atual' ? ' · Atual' : ' · Padrão'),
      formula:  formula,
      tipo:     'pericia',
    });

    salvar();
    renderLog();
  }

  // ── ROLAGEM DE ATRIBUTO (os 🎲 das seis caixas) ──────────────────
  //  `comMeioND` = false → teste de atributo puro (1d20 + o atributo);
  //  true → perícia que NÃO está na ficha (1d20 + metade do ND + o
  //  atributo-chave, Ameaças de Arton p. 384). O Carisma já chega aqui
  //  com o desconto dos poderes da Tormenta (_atributosDaCriatura).
  function rolarAtributo(botao, comMeioND) {
    const cr = pegarCriatura(botao);
    if (!cr) return;
    const k = botao.dataset.atr;
    const info = ATRS_CRIATURA.find(a => a.k === k) || { k: k, nome: k };
    const atrs = _atributosDaCriatura(cr);
    const atr = atrs[k];
    if (atr == null) return;                      // caixa vazia ou "—"/"1d20"
    const nd = _ndDeNaoListadas(cr);
    const meio = (nd == null) ? 0 : Math.floor(nd / 2);
    if (comMeioND && nd == null) return;          // sem ND não há metade

    const dado = rolarDado(20);
    const mod = comMeioND ? meio + atr : atr;
    const total = dado + mod;
    const conta = comMeioND
      ? ` (${_maisMenos(meio)} metade do ND ${_maisMenos(atr)} ${info.k})`
      : '';
    const perda = (k === 'Car') ? carismaPerdidoDaTormenta(cr) : 0;
    const formula = `1d20 (${formatarD20(dado)}) ${mod < 0 ? '−' : '+'} ${Math.abs(mod)}${conta}` +
      (perda ? ` (Car já com –${perda} da Tormenta)` : '') +
      ` = <strong>${total}</strong>`;

    registrarLog({
      criatura: cr.nome || '(criatura sem nome)',
      pericia: comMeioND
        ? `Perícia fora da lista · ${info.nome}`
        : `Teste de ${info.nome}`,
      formula: formula,
      tipo: 'pericia',
    });
    salvar();
    renderLog();
  }

  // ── VARIANTE "AMEAÇAS E MORTE" (resolver a sorte da criatura caída) ─
  // Lacaio morre; solo/especial sobrevivem com 50%. Registra no log e
  // marca a ficha (statusMorte) — re-renderiza para refletir o resultado.
  function resolverMorte(alvo) {
    const cr = pegarCriatura(alvo);
    if (!cr) return;
    const papel = cr.papel || 'lacaio';
    let vivo, detalhe, formula;
    if (papel === 'lacaio') {
      vivo = false; detalhe = 'lacaio cai a 0 PV';
      formula = `Lacaio a 0 PV → <strong>MORTA</strong>`;
    } else {
      const d = rolarDado(100);
      vivo = d <= 50; detalhe = '1d100 = ' + d;
      formula = `1d100 (<strong>${d}</strong>) ${vivo ? '≤ 50 → SOBREVIVEU' : '&gt; 50 → MORTA'}`;
    }
    cr.statusMorte = { vivo: vivo, detalhe: detalhe };
    registrarLog({
      criatura: cr.nome || '(criatura sem nome)',
      pericia:  'Teste de morte · ' + (papel.charAt(0).toUpperCase() + papel.slice(1)),
      formula:  formula,
      tipo:     'morte',
    });
    salvar();
    render();
    renderLog();
  }

  // ── MASMORRA ("Dungeon?") — rolagens da cena ─────────────────────
  // Encontro aleatório (dado conforme o barulho), ideia de masmorra
  // (Tabela 6-2) e descanso (2 rolagens). Tudo vai para o log lateral.
  function _masLog(c, pericia, formula) {
    registrarLog({
      criatura: '🏰 ' + (c.nome || 'Masmorra'),
      pericia:  pericia,
      formula:  formula,
      tipo:     'masmorra',
    });
  }

  function rolarEncontroMasmorra(alvo) {
    const c = pegarCena(alvo);
    const m = masmorraDe(c);
    const b = masBarulhoInfo(m.barulho);
    const r = rolarDado(b.dado);
    m.ultimoEncontro = { lados: b.dado, res: r, barulho: b.chave };
    _masLog(c, `Encontro aleatório · ${b.rot}`,
      `1d${b.dado} (<strong>${r}</strong>) → ${r === 1 ? '<strong>⚠ ENCONTRO!</strong>' : 'sem encontro'}`);
    salvar(); render(); renderLog();
  }

  function rolarIdeiaMasmorra(alvo) {
    const G = window.GA_MASMORRA;
    if (!G) return;
    const c = pegarCena(alvo);
    const m = masmorraDe(c);
    const d = rolarDado(20);
    m.ultimaIdeia = { d: d, txt: G.IDEIAS[d - 1] || '' };
    _masLog(c, 'Ideia de masmorra (Tabela 6-2)',
      `1d20 (<strong>${d}</strong>) → ${esc(m.ultimaIdeia.txt)}`);
    salvar(); render(); renderLog();
  }

  function rolarDescansoMasmorra(alvo) {
    const c = pegarCena(alvo);
    const m = masmorraDe(c);
    const lados = masDadoDescanso(m);
    const r1 = rolarDado(lados), r2 = rolarDado(lados);
    m.ultimoDescanso = { lados: lados, r1: r1, r2: r2 };
    const enc = (r1 === 1 ? 1 : 0) + (r2 === 1 ? 1 : 0);
    _masLog(c, 'Descanso (2 rolagens de encontro)',
      `2 × 1d${lados}: <strong>${r1}</strong> e <strong>${r2}</strong> → ` +
      (enc ? `<strong>⚠ ${enc} encontro${enc > 1 ? 's' : ''}!</strong>` : 'noite tranquila'));
    salvar(); render(); renderLog();
  }

  // ── ROLADOR DE CRÍTICOS (efeitos & falhas, regras opcionais) ─────
  // Guarda o resultado em cr.ultimoCritico e re-renderiza (a barra abre
  // sozinha quando há resultado). Efeitos com condição mapeada ganham um
  // botão "aplicar" que adiciona o chip à ficha.
  function _rotTipo(tipo) {
    const G = window.GA_CRITICOS;
    return ((G.TIPO_OPCOES.find(t => t.key === tipo)) || { rot: tipo }).rot;
  }
  //  "Efeitos críticos são cumulativos com os das severidades inferiores (para
  //  condições, use a mais severa)" (Heróis de Arton, p. 300).
  const COND_SUPERA = { debilitado: 'fraco', apavorado: 'abalado', esmorecido: 'frustrado' };
  function condsAte(linha, faixa) {
    const l = [];
    linha.slice(0, faixa + 1).forEach(c => (c.cond ? [].concat(c.cond) : []).forEach(k => { if (l.indexOf(k) < 0) l.push(k); }));
    return l.filter(k => !l.some(x => COND_SUPERA[x] === k));
  }
  function efeitoDaMira(cr, tipo, faixa) {
    const G = window.GA_CRITICOS, linha = G.TABELA[tipo][cr.critLocal], rot = G.LOCAL_ROT[cr.critLocal];
    cr.ultimoCritico = { kind: 'efeito', cab: `Ataque mirado · ${_rotTipo(tipo)} · ${rot}`, rol: faixa ? 'Mirado e crítico: a severidade seguinte' : 'A menor severidade da parte mirada',
      efeito: linha[faixa].txt + (faixa ? ' — e também: ' + linha[0].txt : ''), cond: condsAte(linha, faixa), aplicada: false };
    registrarLog({ criatura: cr.nome || '(criatura sem nome)', pericia: 'Ataque mirado · ' + esc(_rotTipo(tipo)), formula: esc(rot + ': ' + cr.ultimoCritico.efeito), tipo: 'critico' });
    salvar(); render(); renderLog();
  }
  function rolarEfeitoCritico(alvo, mira) {
    const cr = pegarCriatura(alvo);
    const G = window.GA_CRITICOS;
    if (!cr || !G) return;
    const tipo = G.TABELA[cr.critTipo] ? cr.critTipo : 'corte';
    const mult = (cr.critMult in G.SEV_MOD) ? cr.critMult : 'x2';
    if (mira !== undefined) {
      //  a parte mirada é escolha, não sorteio
      if (!G.LOCAL_ROT[cr.critLocal]) { const s = alvo.closest('.mz-ferr-corpo').querySelector('[data-campo="critLocal"]'); if (s) s.focus(); return; }
      return efeitoDaMira(cr, tipo, mira === '1' ? 1 : 0);
    }

    let localKey = cr.critLocal || '';
    let locRot, locTxt, dLoc = null;
    if (localKey && G.LOCAL_ROT[localKey]) {
      locRot = G.LOCAL_ROT[localKey];
      locTxt = `Local: ${locRot} (mirado)`;
    } else {
      dLoc = rolarDado(10);
      const e = G.LOCAL.find(l => dLoc >= l.min && dLoc <= l.max) || G.LOCAL[0];
      localKey = e.key; locRot = e.rot;
      locTxt = `Local 1d10 (${dLoc}) → ${esc(locRot)}`;
    }

    const dSev = rolarDado(10);
    const mod  = G.SEV_MOD[mult];
    const sev  = dSev + mod;
    const faixa = G.faixaSeveridade(sev);
    const cell = G.TABELA[tipo][localKey][faixa];
    const linha = G.TABELA[tipo][localKey], antes = linha.slice(0, faixa).map(c => c.txt).filter((t, i, l) => l.indexOf(t) === i && t !== cell.txt);
    const cond = condsAte(linha, faixa);
    const efeitoTxt = cell.txt + (antes.length ? ' — e também: ' + antes.join('; ') : '');

    const sevTxt = `Sev. 1d10 (${dSev})${mod ? ' + ' + mod : ''} = <strong>${sev}</strong> [${esc(G.SEV_ROTULOS[faixa])}]`;
    cr.ultimoCritico = {
      kind: 'efeito',
      cab: `Efeito crítico · ${esc(_rotTipo(tipo))} · ${esc(locRot.replace(/ (direita|esquerda)$/, ''))}`,
      rol: `${locTxt} · ${sevTxt}`,
      efeito: efeitoTxt,
      cond: cond,
      aplicada: false,
    };
    registrarLog({
      criatura: cr.nome || '(criatura sem nome)',
      pericia: `Efeito crítico · ${esc(_rotTipo(tipo))}`,
      formula: `${esc(locRot)}: ${esc(efeitoTxt)}`,
      tipo: 'critico',
    });
    salvar(); render(); renderLog();
  }

  function rolarFalhaCritica(alvo) {
    const cr = pegarCriatura(alvo);
    const G = window.GA_CRITICOS;
    if (!cr || !G) return;
    const d = rolarDado(100);
    const efeito = G.FALHAS[d - 1] || '—';
    cr.natural1 = '';
    cr.ultimoCritico = {
      kind: 'falha',
      cab: `Falha crítica · 1d100 = ${d}`,
      rol: `Role para resolver os efeitos descritos (alguns pedem outros testes).`,
      efeito: efeito,
      cond: [],
      aplicada: false,
    };
    registrarLog({
      criatura: cr.nome || '(criatura sem nome)',
      pericia: `Falha crítica · 1d100 (${d})`,
      formula: esc(efeito),
      tipo: 'critico',
    });
    salvar(); render(); renderLog();
  }

  function aplicarCondCritico(alvo) {
    const cr = pegarCriatura(alvo);
    if (!cr || !cr.ultimoCritico || !Array.isArray(cr.ultimoCritico.cond)) return;
    cr.ultimoCritico.cond.forEach(ch => {
      if (COND_POR_CHAVE[ch] && cr.condicoesAtivas.indexOf(ch) < 0) cr.condicoesAtivas.push(ch);
    });
    cr.ultimoCritico.aplicada = true;
    salvar(); render();
  }

  function limparCritico(alvo) {
    const cr = pegarCriatura(alvo);
    if (cr) { cr.ultimoCritico = null; salvar(); render(); }
  }

  // ── BARRA LATERAL (log + chat) ───────────────────────────────────
  function montarLateral() {
    const wrapper = document.querySelector('#monstros .wrapper');
    if (!wrapper || document.querySelector('.mz-lateral')) return;
    const lat = document.createElement('aside');
    lat.className = 'mz-lateral';
    lat.innerHTML = `
      <div class="mz-log">
        <div class="mz-log-cabecalho">
          <span>🎲 Rolagens</span>
          <button class="mz-log-limpar" data-acao="limpar-log" title="Limpar o log">✕</button>
        </div>
        <div class="mz-log-lista" id="mz-log-lista"></div>
      </div>
      <div class="mz-chat">
        <div class="mz-chat-cabecalho">💬 Rolador</div>
        <input class="mz-chat-input" type="text" autocomplete="off" aria-label="Rolador: expressão de dados"
               placeholder="ex: 2d6 + 3 * 2">
        <p class="mz-chat-status">Digite uma expressão e tecle Enter</p>
      </div>`;
    wrapper.appendChild(lat);
  }

  // Preenche a lista do log (mais antiga em cima, mais nova embaixo).
  function renderLog() {
    const lista = document.getElementById('mz-log-lista');
    if (!lista) return;

    if (!dados.log || dados.log.length === 0) {
      lista.innerHTML = `<p class="mz-log-vazio">Nenhuma rolagem ainda. Use os 🎲 das perícias ou o chat abaixo.</p>`;
      return;
    }
    lista.innerHTML = dados.log.map(r => `
      <div class="mz-log-item ${r.tipo === 'chat' ? 'mz-log-item--chat' : ''}">
        <div class="mz-log-criatura">${esc(r.criatura)}</div>
        <div class="mz-log-pericia">${esc(r.pericia)}</div>
        <div class="mz-log-formula">${r.formula}</div>
      </div>`).join('');
    lista.scrollTop = lista.scrollHeight;   // mostra a rolagem mais recente
  }

  // ── EVENTO: Enter no chat ────────────────────────────────────────
  // ── NEGRITO / ITÁLICO (Ctrl+B / Ctrl+I) ─────────────────────────
  // Atalhos nas caixas de texto rico (.mz-ataques). Usa execCommand —
  // depreciado, mas é o jeito universal e estável de formatar um
  // contenteditable; envolve a seleção em <b>/<i> e salva no innerHTML.
  function atalhoFormatacao(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    const k = e.key.toLowerCase();
    if (k !== 'b' && k !== 'i') return false;
    e.preventDefault();
    document.execCommand(k === 'b' ? 'bold' : 'italic', false, null);
    return true;
  }

  // ── ENTER = UMA LINHA, NUNCA DUAS (30/10/2026) ───────────────────
  // A caixa guarda as habilidades separadas por <br> — é essa a conta do
  // ✦ Mágica (alternarMagica) e do que o livro imprime. Mas a caixa tem
  // `white-space: pre-wrap`, e aí o Enter do navegador não insere <br>:
  // insere "\n" — e DOIS deles quando o cursor está no fim do texto, para
  // a linha nova aparecer. Resultado: cada habilidade terminada abria um
  // vão de duas linhas, e o ✦ Mágica não reconhecia mais a linha.
  //
  // Aqui o Enter insere UM <br>. Se ele ficou no fim do conteúdo, entra um
  // segundo <br> logo depois — esse não ocupa linha nenhuma (<br> no fim
  // de um bloco não conta para a altura), ele só dá lugar ao cursor. O
  // cursor fica ENTRE os dois.
  function quebraDeLinhaUnica(editor) {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return false;
    range.deleteContents();
    const br = document.createElement('br');
    range.insertNode(br);
    // insertNode PARTE o nó de texto em dois, e com o cursor no fim da
    // linha a segunda metade nasce vazia. Esse nó invisível fazia o <br>
    // parecer que tinha vizinho: a caixa não ganhava o <br> de lugar do
    // cursor e a linha seguinte colava na anterior.
    const vazio = n => n && n.nodeType === 3 && n.textContent === '';
    while (vazio(br.nextSibling)) br.parentNode.removeChild(br.nextSibling);
    // o <br> é o último nó da caixa? então o cursor não teria onde ficar
    let ultimo = !br.nextSibling;
    let pai = br.parentNode;
    while (ultimo && pai && pai !== editor) {
      let prox = pai.nextSibling;
      while (vazio(prox)) prox = prox.nextSibling;
      ultimo = !prox;
      pai = pai.parentNode;
    }
    const depois = document.createRange();
    if (ultimo) {
      const vago = document.createElement('br');
      br.parentNode.insertBefore(vago, br.nextSibling);
      depois.setStartBefore(vago);
    } else {
      depois.setStartAfter(br);
    }
    depois.collapse(true);
    sel.removeAllRanges();
    sel.addRange(depois);
    return true;
  }

  // Cola uma linha no fim de uma caixa rica de habilidades, com DOIS <br>
  // de distância — e sem empilhar os <br> que já estavam lá no fim.
  function anexarLinhaRica(htmlAtual, htmlLinha) {
    const base = String(htmlAtual || '').replace(/(?:\s|&nbsp;|<br\s*\/?>)+$/i, '');
    return base ? base + '<br><br>' + htmlLinha : htmlLinha;
  }

  // Espaçamento inicial de importações e fichas antigas; não reformatar edições.
  function umaLinhaPorHabilidade(html) {
    let h = String(html == null ? '' : html);
    if (!h) return '';
    h = h.replace(/<\/(?:div|p)>\s*<(?:div|p)\b[^>]*>/gi, '<br>')   // fim de um bloco, começo do outro
         .replace(/<(?:div|p)\b[^>]*>/gi, '<br>')                   // bloco que abre sem fechar antes
         .replace(/<\/(?:div|p)>/gi, '')                            // o fechamento já virou quebra
         .replace(/\r\n?|\n/g, '<br>')                              // "\n" do pre-wrap
         .replace(/(?:<br\s*\/?>[ \t]*)+/gi, t => (t.match(/<br/gi) || []).length === 1 ? '<br><br>' : t)  // preserva vãos maiores
         .replace(/^(?:\s|&nbsp;|<br\s*\/?>)+/i, '')                // quebra no começo
         .replace(/(?:\s|&nbsp;|<br\s*\/?>)+$/i, '');               // quebra no fim
    return h;
  }

  function aoTeclar(e) {
    // Ctrl+B / Ctrl+I dentro das caixas de texto rico
    if (e.target.classList && e.target.classList.contains('mz-ataques')) {
      if (atalhoFormatacao(e)) { salvarRich(e.target); return; }
      // Enter = UMA linha só (ver quebraDeLinhaUnica)
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (quebraDeLinhaUnica(e.target)) salvarRich(e.target);
        return;
      }
    }
    if (e.key !== 'Enter') return;
    if (!e.target.classList || !e.target.classList.contains('mz-chat-input')) return;
    e.preventDefault();
    processarChat(e.target);
  }

  // ═══════════════════════════════════════════════════════════════
  //  MODAL DE CONDIÇÕES (botão "＋ Condição")
  // ═══════════════════════════════════════════════════════════════
  let _condAlvo = null;   // {s, c, cr} da criatura com o modal aberto

  function abrirModalCondicoes(si, ci, cri) {
    fecharModalCondicoes();
    _condAlvo = { s: si, c: ci, cr: cri };
    const cr = dados.sessoes[si].cenas[ci].criaturas[cri];
    const nomeCriatura = cr.nome || 'Criatura sem nome';
    const bloqueadas = condicoesBloqueadasDistincao(cr);   // chave -> nome do poder que imuniza

    let grupos = '';
    Object.keys(COND_CATEGORIAS).forEach(catKey => {
      const cat   = COND_CATEGORIAS[catKey];
      const itens = CONDICOES.filter(c => c.cat === catKey);
      if (!itens.length) return;
      let linhas = '';
      itens.forEach(c => {
        const bloqueio = bloqueadas[c.chave];
        if (bloqueio) {
          linhas += `
            <button class="mz-cond-opcao mz-cond-opcao--bloqueada" disabled
                    title="Bloqueada — imune por «${esc(bloqueio)}»" data-nome="${esc(c.nome).toLowerCase()}">
              <span class="mz-cond-opcao-cab">
                <span class="mz-cond-opcao-check">🚫</span>
                <span class="mz-cond-opcao-nome">${esc(c.nome)}</span>
                <span class="mz-cond-opcao-cat">${esc(cat.rotulo)}</span>
              </span>
              <span class="mz-cond-opcao-desc">Bloqueada — imune por «${esc(bloqueio)}».</span>
            </button>`;
          return;
        }
        const ativo = cr.condicoesAtivas.indexOf(c.chave) >= 0;
        linhas += `
          <button class="mz-cond-opcao ${ativo ? 'ativo' : ''}" style="--cor:${cat.cor}"
                  data-cond-toggle="${c.chave}" data-nome="${esc(c.nome).toLowerCase()}">
            <span class="mz-cond-opcao-cab">
              <span class="mz-cond-opcao-check">${ativo ? '✓' : '＋'}</span>
              <span class="mz-cond-opcao-nome">${esc(c.nome)}</span>
              <span class="mz-cond-opcao-cat">${esc(cat.rotulo)}</span>
            </span>
            <span class="mz-cond-opcao-desc">${esc(c.desc)}</span>
          </button>`;
      });
      grupos += `
        <div class="mz-cond-grupo">
          <div class="mz-cond-grupo-titulo" style="--cor:${cat.cor}">${esc(cat.rotulo)}</div>
          ${linhas}
        </div>`;
    });

    const overlay = document.createElement('div');
    overlay.id = 'mzCondModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>Condições — ${esc(nomeCriatura)}</span>
          <button class="mz-cond-modal-x" data-cond-fechar title="Fechar">✕</button>
        </div>
        <input class="mz-cond-busca" type="text" placeholder="Buscar condição…" autocomplete="off">
        <div class="mz-cond-modal-corpo">${grupos}</div>
        <div class="mz-cond-modal-pe">Clique para ativar/desativar · a cor indica a categoria (também escrita ao lado).</div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-cond-fechar]')) {
        fecharModalCondicoes(); return;
      }
      const opc = e.target.closest('[data-cond-toggle]');
      if (opc) toggleCondicao(opc.dataset.condToggle, opc);
    });

    const busca = overlay.querySelector('.mz-cond-busca');
    busca.addEventListener('input', () => {
      const termo = busca.value.trim().toLowerCase();
      overlay.querySelectorAll('.mz-cond-opcao').forEach(o => {
        o.style.display = o.dataset.nome.indexOf(termo) >= 0 ? '' : 'none';
      });
      overlay.querySelectorAll('.mz-cond-grupo').forEach(g => {
        const algum = Array.from(g.querySelectorAll('.mz-cond-opcao'))
                           .some(o => o.style.display !== 'none');
        g.style.display = algum ? '' : 'none';
      });
    });

    document.addEventListener('keydown', _condEsc);
    setTimeout(() => busca.focus(), 50);
  }

  function _condEsc(e) {
    if (e.key === 'Escape') fecharModalCondicoes();
  }

  function fecharModalCondicoes() {
    const el = document.getElementById('mzCondModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _condEsc);
  }

  function toggleCondicao(chave, botaoOpcao) {
    if (!_condAlvo) return;
    const cr = dados.sessoes[_condAlvo.s].cenas[_condAlvo.c].criaturas[_condAlvo.cr];
    const antes = window.GA_HistoricoJogo?.foto(cr, ['condicoesAtivas']);
    const i = cr.condicoesAtivas.indexOf(chave);
    if (i >= 0) cr.condicoesAtivas.splice(i, 1);
    else cr.condicoesAtivas.push(chave);
    if (antes) window.GA_HistoricoJogo.registrar('criatura:' + cr.id, 'Alterou condição ' + chave, antes, cr);
    salvar();
    render();   // atualiza os chips na ficha
    if (botaoOpcao) {
      const ativo = cr.condicoesAtivas.indexOf(chave) >= 0;
      botaoOpcao.classList.toggle('ativo', ativo);
      const chk = botaoOpcao.querySelector('.mz-cond-opcao-check');
      if (chk) chk.textContent = ativo ? '✓' : '＋';
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  MODAL GENÉRICO DE LISTA (Tipo de criatura · Habilidades gerais)
  //  Lista plana, sem categorias. Funciona como single ou multi.
  // ═══════════════════════════════════════════════════════════════
  let _listaAlvo = null;   // { s, c, cr, campo, multi, itens, cor }

  function abrirModalLista(si, ci, cri, tipo) {
    fecharModalLista();
    const cfg = (tipo === 'tipo')
      ? { campo:'tipoCriatura', multi:false, itens:TIPOS_CRIATURA,    cor:'#5c1a04',
          titulo:'Tipo de criatura', dica:'Cada criatura tem um tipo — clique para escolher (clique de novo para remover).' }
      : (tipo === 'sentido')
      ? { campo:'sentidos',     multi:true,  itens:SENTIDOS,           cor:'#1f7a6b',
          titulo:'Sentidos', dica:'Clique para marcar/desmarcar os sentidos da criatura.' }
      : (tipo === 'tormenta')
      ? { campo:'poderesTormenta', multi:true, itens:(window.GA_TORMENTA || {}).PODERES || [], cor:'#8a1c4a',
          titulo:'Poderes da Tormenta', tormenta:true,
          dica:'Clique para marcar/desmarcar. Os valores se somam sozinhos conforme a quantidade de poderes — só a perda de Carisma é na mão.' }
      : (tipo === 'distincao')
      ? { campo:'distincoes', multi:true, itens:_itensDistincaoPicker(), cor:'#caa23e',
          titulo:'Poderes de distinção',
          dica:'Clique para marcar/desmarcar poderes de uma distinção (busque pelo nome da distinção ou do poder). O número final (já contando quantos poderes a criatura tem) aparece no cartão da distinção, embaixo.' }
      : { campo:'habilidades',  multi:true,  itens:HABILIDADES_GERAIS, cor:'#6e5a44',
          titulo:'Habilidades gerais', dica:'Clique para marcar/desmarcar as habilidades que a criatura tem.' };
    _listaAlvo = Object.assign({ s:si, c:ci, cr:cri }, cfg);
    const cr = dados.sessoes[si].cenas[ci].criaturas[cri];
    const nomeCriatura = cr.nome || 'Criatura sem nome';

    const overlay = document.createElement('div');
    overlay.id = 'mzListaModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>${esc(cfg.titulo)} — ${esc(nomeCriatura)}</span>
          <button class="mz-cond-modal-x" data-lista-fechar title="Fechar">✕</button>
        </div>
        <input class="mz-cond-busca" type="text" placeholder="Buscar…" autocomplete="off">
        <div class="mz-cond-modal-corpo">${_listaRowsHtml()}</div>
        <div class="mz-cond-modal-pe">${esc(cfg.dica)}</div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-lista-fechar]')) {
        fecharModalLista(); return;
      }
      const opc = e.target.closest('[data-lista-toggle]');
      if (opc) toggleItemLista(opc.dataset.listaToggle);
    });

    const busca = overlay.querySelector('.mz-cond-busca');
    busca.addEventListener('input', () => {
      const termo = busca.value.trim().toLowerCase();
      overlay.querySelectorAll('.mz-cond-opcao').forEach(o => {
        o.style.display = o.dataset.nome.indexOf(termo) >= 0 ? '' : 'none';
      });
    });

    document.addEventListener('keydown', _listaEsc);
    setTimeout(() => busca.focus(), 50);
  }

  function _listaRowsHtml() {
    const a = _listaAlvo;
    const cr = dados.sessoes[a.s].cenas[a.c].criaturas[a.cr];
    // nos poderes da Tormenta cada linha mostra quanto o poder valeria com
    // ele na ficha (marcado: o total atual; desmarcado: o total + 1)
    const nAtual = a.tormenta ? (cr.poderesTormenta || []).length : 0;
    let linhas = '';
    a.itens.forEach(item => {
      const ativo = a.multi
        ? cr[a.campo].indexOf(item.chave) >= 0
        : cr[a.campo] === item.chave;
      let extra = '';
      if (a.tormenta) {
        const e = item.escala(ativo ? nAtual : nAtual + 1) || {};
        extra = `<span class="mz-cond-opcao-cat mz-torm-opcao-valor">${
          ativo ? 'na ficha' : 'se marcar'}: ${esc(e.txt || '')}</span>`;
      }
      const nomeBusca = item.distincaoNome ? `${item.nome} ${item.distincaoNome}` : item.nome;
      linhas += `
        <button class="mz-cond-opcao ${ativo ? 'ativo' : ''}" style="--cor:${a.cor}"
                data-lista-toggle="${item.chave}" data-nome="${esc(nomeBusca).toLowerCase()}">
          <span class="mz-cond-opcao-cab">
            <span class="mz-cond-opcao-check">${ativo ? '✓' : '＋'}</span>
            <span class="mz-cond-opcao-nome">${item.marca ? '🏷 ' : ''}${esc(item.nome)}</span>
            ${(a.tormenta || item.fonte) ? `<span class="mz-cond-opcao-cat">${esc(item.fonte)}</span>` : ''}
          </span>
          ${extra}
          <span class="mz-cond-opcao-desc">${esc(item.desc)}${
            a.tormenta && item.preReq ? ' <em>Pré-requisito: ' + esc(item.preReq) + '.</em>' : ''}</span>
        </button>`;
    });
    return linhas;
  }

  function _listaEsc(e) { if (e.key === 'Escape') fecharModalLista(); }

  function fecharModalLista() {
    const el = document.getElementById('mzListaModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _listaEsc);
    _listaAlvo = null;
  }

  function toggleItemLista(chave) {
    const a = _listaAlvo;
    if (!a) return;
    const cr = dados.sessoes[a.s].cenas[a.c].criaturas[a.cr];
    if (a.multi) {
      const arr = cr[a.campo];
      const i = arr.indexOf(chave);
      if (i >= 0) arr.splice(i, 1); else arr.push(chave);
    } else {
      cr[a.campo] = (cr[a.campo] === chave) ? '' : chave;   // single-select (alterna)
    }
    if (a.campo === 'distincoes') {
      // removeu o poder: tira também do interruptor de ativo/condicional
      const j = (cr.distincoesAtivos || []).indexOf(chave);
      if (cr.distincoes.indexOf(chave) < 0 && j >= 0) cr.distincoesAtivos.splice(j, 1);
      aplicarBloqueiosImunidade(cr);   // pode ter ganhado (ou perdido) uma imunidade
    }
    salvar();
    render();   // atualiza os chips na ficha

    // atualiza o visual das opções no modal (preserva a busca)
    const overlay = document.getElementById('mzListaModal');
    if (!overlay) return;
    // Tormenta: o valor de TODOS os poderes muda a cada marcação — redesenha
    // a lista inteira e reaplica o filtro de busca que estiver escrito.
    if (a.tormenta) {
      overlay.querySelector('.mz-cond-modal-corpo').innerHTML = _listaRowsHtml();
      const busca = overlay.querySelector('.mz-cond-busca');
      const termo = busca ? busca.value.trim().toLowerCase() : '';
      if (termo) {
        overlay.querySelectorAll('.mz-cond-opcao').forEach(o => {
          o.style.display = o.dataset.nome.indexOf(termo) >= 0 ? '' : 'none';
        });
      }
      return;
    }
    overlay.querySelectorAll('[data-lista-toggle]').forEach(row => {
      const on = a.multi
        ? cr[a.campo].indexOf(row.dataset.listaToggle) >= 0
        : cr[a.campo] === row.dataset.listaToggle;
      row.classList.toggle('ativo', on);
      const chk = row.querySelector('.mz-cond-opcao-check');
      if (chk) chk.textContent = on ? '✓' : '＋';
    });
  }

  // ═══════════════════════════════════════════════════════════════
  //  IMPORTAR FICHA (interpretar statblock do Tormenta 20)
  // ═══════════════════════════════════════════════════════════════

  // remove acentos e baixa caixa — para comparações tolerantes
  function _semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  // tipos de criatura reconhecidos no texto -> chave do chip
  const _TIPO_TEXTO = [
    { re: /mort[oa][- ]?viv[oa]|mort[oa]s[- ]?viv[oa]s/i, chave: 'mortosVivos' },
    { re: /constru(to|tos|ct)/i,              chave: 'construtos' },
    { re: /esp[ií]rito/i,                     chave: 'espiritos' },
    { re: /humanoide/i,                       chave: 'humanoides' },
    { re: /\bmonstro/i,                       chave: 'monstros' },
    { re: /\banima(l|is)\b/i,                 chave: 'animais' },
  ];

  // encontra o índice de uma âncora (regex) no texto; -1 se não houver
  function _idx(txt, re) { const m = txt.match(re); return m ? m.index : -1; }

  //  o parêntese da execução de uma habilidade: "(Livre, 1 PM, sustentada)". A
  //  Recarga fica de fora: ela FECHA a habilidade de cima, não abre texto
  const RE_SO_EXECUCAO = /(?:^|[^a-zà-ú])(?!Recarga\b)[A-ZÀ-Ý][^\s(]*\s*\((?:Livre|Padr[ãa]o|Rea[çc][ãa]o|Movimento|Completa|Reativa|\d+\s*PM)\b[^()]*\)$/i;

  // dá uma quebra de linha antes de marcadores e de "Habilidade (execução)"
  function _formatarAtaques(bloco) {
    let t = ' ' + bloco.trim();
    t = t.replace(/\s*•\s*/g, '\n• ');                       // marcadores de magia
    // ✦ = habilidade mágica (selo das bibliotecas de fichas prontas):
    // sempre abre linha, para o mestre bater o olho e saber o que pode
    // levar Dissipar Magia
    t = t.replace(/\s*✦\s*/g, '\n✦ ');
    t = t.replace(/\s+(Corpo a Corpo|À Distância|Distância)\b/g, '\n$1');
    // "…aumenta em +2. Magias Como um clérigo de 2º nível (CD 18)." — a
    // seção de magias começa aqui; sem a quebra ela gruda na habilidade
    // anterior e _separarMagias() não a acha.
    t = t.replace(/([.)!?])\s+(Magias\b)/g, '$1\n$2');
    // "Nome Da Habilidade (Livre/Padrão/Reação/…)" -> quebra antes (ancorada em pontuação,
    // para não quebrar no meio de nomes de duas palavras como "Agarrar Aprimorado")
    t = t.replace(/([.)!?])\s+(?=[A-ZÀ-Ý][^.•()\n]{0,44}\((?:[Ll]ivre|[Pp]adr[ãa]o|[Rr]ea[çc][ãa]o|[Mm]ovimento|[Cc]ompleta|[Rr]eativa|\d+\s*PM)\b)/g, '$1\n');
    // "…até o fim da cena. Sensibilidade ao Sol Quando exposto…" — nem toda
    // habilidade traz a execução entre parênteses. Nome de habilidade é
    // Título Em Maiúsculas (duas palavras ou mais, ligadas por de/a/com…);
    // frase comum começa com artigo ou pronome em minúscula logo depois
    // ("Uma criatura que…"), e por isso não quebra. O artigo de uma letra
    // fica de fora porque "A vítima fica…" é continuação, não habilidade.
    //  (17/12/2026, ideia 61) logo depois do parêntese da execução vem o TEXTO
    //  dela: «Táticas Supremas (Movimento) Von Krauser grita ordens…» virava uma
    //  habilidade «Von», e a de verdade ficava sem texto. E «Alenn Toren só pode
    //  usar esta habilidade…» é o fim da habilidade de cima
    t = t.replace(
      /([.)!?])\s+(?=(?!A\s|O\s|E\s)[A-ZÀ-Ý][^\s.•()]*(?:\s+(?:d[aeoi]s?|[ao]s?|à|ao|aos|e|com|em|no|na|nos|nas|por|para))*\s+[A-ZÀ-Ý])/g,
      (tudo, p1, pos) => (p1 === ')' && RE_SO_EXECUCAO.test(t.slice(Math.max(0, pos - 90), pos + 1)) ? tudo : p1 + '\n'));
    t = t.replace(/\n(?=[A-ZÀ-Ý][^\n•✦(.]{1,50} só pode (?:usar|ser usad[ao])\b)/g, ' ');
    // habilidade que abre com reticências: "…Para Morrer!" é o par da
    // piada "Burro Demais…" do ogro, e é habilidade separada
    t = t.replace(/([.!?])\s+(?=(?:\.\.\.|…)\s*[A-ZÀ-Ý])/g, '$1\n');
    return t.replace(/\n{2,}/g, '\n').replace(/^\n+/, '').trim();
  }

  // Separa a seção "Magias …" (cabeçalho + linhas •) do resto das
  // habilidades — no livro ela é sempre a última coisa antes dos
  // atributos. Só corta quando há mesmo linhas de magia depois, para
  // não confundir com uma habilidade que cite a palavra.
  //
  // Nem todo conjurador do livro abre o bloco com "Magias": os dragões
  // escrevem "Magia O dragão adulto lança magias como…" e o cavaleiro do
  // Leopardo põe as magias dentro da habilidade "Cavaleiro Místico". Por
  // isso vale como cabeçalho qualquer linha que diga "lança magias como",
  // desde que venha logo antes dos marcadores •.
  const RE_CAB_MAGIAS = /^Magias\b/i;
  const RE_CAB_CONJURA = /\blan[çc]a magias como\b/i;

  // A frase de conjuração costuma vir grudada nas habilidades anteriores
  // ("…(veja quadro ao lado). Magia O dragão lança magias como…"), porque
  // não tem execução entre parênteses para o _formatarAtaques quebrar.
  // Corta na última fronteira de frase antes de "lança magias como".
  function _cortarCabMagias(linha) {
    const m = RE_CAB_CONJURA.exec(linha);
    if (!m) return { antes: '', cab: linha };
    const trecho = linha.slice(0, m.index);
    const re = /[.!?]\)?\s+/g;
    let corte = 0, mm;
    while ((mm = re.exec(trecho)) !== null) corte = mm.index + mm[0].length;
    return { antes: linha.slice(0, corte).trim(), cab: linha.slice(corte).trim() };
  }

  function _separarMagias(texto) {
    const linhas = String(texto || '').split('\n');
    const temBullet = (arr) => arr.some(l => /^\s*•/.test(l));
    let i = linhas.findIndex(l => RE_CAB_MAGIAS.test(l.trim()));
    //  uma HABILIDADE que começa com "Magias" ("Magias Devastadoras As magias
    //  do arcano…") vem antes do cabeçalho de verdade ("Magias Como um mago…
    //  (CD 33)"): vale o último "Magias" antes do primeiro marcador (11/12/2026)
    if (i >= 0) {
      const b = linhas.findIndex((l, k) => k > i && /^\s*•/.test(l));
      for (let k = i + 1; k < b; k++) if (RE_CAB_MAGIAS.test(linhas[k].trim())) i = k;
    }
    let antes = '';
    if (i < 0 || !temBullet(linhas.slice(i + 1))) {
      // sem "Magias": procura a linha de conjuração imediatamente anterior
      // ao primeiro marcador de magia
      const b = linhas.findIndex(l => /^\s*•/.test(l));
      if (b > 0 && RE_CAB_CONJURA.test(linhas[b - 1])) {
        i = b - 1;
        const corte = _cortarCabMagias(linhas[i]);
        antes = corte.antes;
        linhas[i] = corte.cab;
      } else {
        i = -1;
      }
    }
    if (i < 0 || !temBullet(linhas.slice(i + 1))) {
      return { ataques: texto, cab: '', magias: '' };
    }
    const depois = linhas.slice(i + 1), fim = fimDasMagias(depois);
    return {
      ataques: linhas.slice(0, i).concat(antes ? [antes] : [], depois.slice(fim)).join('\n').trim(),
      cab:     linhas[i].trim().replace(RE_CAB_MAGIAS, '').replace(/\s*\.\s*$/, '').trim(),
      magias:  depois.slice(0, fim).join('\n').trim(),
    };
  }
  //  🐉 (17/12/2026, da mesa dele: «Sopro e Varrer não são MAGIA! E estão dentro
  //  da lista de magia») O livro não fecha a lista: depois da última magia vêm o
  //  Sopro, a Recarga e o Varrer dos dragões, o Filactério do lich, a Voz Mítica…
  //  Devolve onde elas começam (o fim da lista, quando não há): a primeira linha
  //  sem • depois da última magia que abre uma habilidade. O que vem sem • no
  //  MEIO da lista é a continuação da magia de cima e fica («Recebe RD 5 até o
  //  final da cena.»). Nas 680 fichas: 24 linhas saem, em 15 fichas; 2 ficam.
  function fimDasMagias(linhas) {
    let u = -1;
    linhas.forEach((l, k) => { if (/^\s*[•·]/.test(l)) u = k; });
    if (u < 0) return linhas.length;
    for (let k = u + 1; k < linhas.length; k++) if (_abreHabilidade(linhas[k])) return k;
    return linhas.length;
  }
  function _abreHabilidade(l) {
    const s = String(l || '').trim();
    if (/^✦/.test(s)) return true;
    const cab = /^([^(.]{2,50}?)\s*\(([^)]*)\)/.exec(s);
    if (cab && /^[A-ZÀ-Ý]/.test(s) && /\b(?:livre|padr[ãa]o|rea[çc][ãa]o|movimento|completa|rodadas?)\b/i.test(cab[2])) return true;
    return !!nomeSemPonto(s) || /^[A-ZÀ-Ý][^.()]{1,48}\.\s+[A-ZÀ-Ý]/.test(s);
  }
  //  A ficha que já estava na cena (o bloco guardado com o Sopro dentro das
  //  magias): as habilidades de depois passam para a caixa de cima, uma vez só
  //  (a marca `magiasSeparadasV1`). Só mexe quando as marcas do texto fecham dos
  //  dois lados do corte: com um grifo aberto no meio, fica como está.
  function separarHabilidadesDasMagias(cr) {
    if (cr.magiasSeparadasV1) return;
    cr.magiasSeparadasV1 = true;
    const h = String(cr.magiasHtml || '');
    if (!/[•·]/.test(h)) return;
    const ped = h.split(/<br\s*\/?>/i), txt = ped.map(p => textoDasLinhas(p).join(' '));
    const fim = fimDasMagias(txt);
    if (fim >= ped.length) return;
    const fecha = l => { const x = l.join(' '); return (x.match(/<[a-z][^>]*>/gi) || []).length === (x.match(/<\/[a-z]+>/gi) || []).length; };
    const ficam = ped.slice(0, fim), saem = ped.slice(fim);
    if (!fecha(ficam) || !fecha(saem)) return;
    cr.magiasHtml = umaLinhaPorHabilidade(ficam.join('<br>'));
    cr.magias = textoDasLinhas(cr.magiasHtml).join('\n');
    cr.ataques = anexarLinhaRica(cr.ataques, umaLinhaPorHabilidade(saem.join('<br>')));
  }

  // texto -> HTML (escapado, com <br>). Marca termos de regra (condições
  // etc.) com tooltip quando ItensDescricoes está disponível.
  function _txtParaHtml(t) {
    const base = window.ItensDescricoes
      ? window.ItensDescricoes.marcar(t || '')
      : esc(t || '');
    return base.replace(/\n/g, '<br>');
  }

  // Interpreta o statblock. Retorna { cr, avisos: [] }.
  function parsearFicha(textoBruto) {
    const avisos = [];
    // 1) colapsa quebras de linha (resolve o "Ctrl+C/V" do PDF) num texto plano
    const t = String(textoBruto || '')
      .replace(/\r/g, '')
      .replace(/\s*\n\s*/g, ' ')
      .replace(/[ \t]+/g, ' ')
      // O PDF usa menos tipográfico e às vezes separa sinal e número.
      // Normalize só sinais seguidos de dígitos: o travessão de um
      // atributo ausente (Int —) precisa continuar sendo um travessão.
      .replace(/[–−]\s*(?=\d)/g, '-')
      .replace(/([+\-])\s+(?=\d)/g, '$1')
      .trim();
    if (!t) return { cr: null, avisos: ['Cole o texto da ficha primeiro.'] };

    // 2) localiza as âncoras
    // Cada âncora exige o FORMATO da linha do statblock, não só a palavra:
    // nas fichas com muito texto de lore antes do bloco (é o caso do Guia
    // de NPCs), uma menção solta a "iniciativa" ou "defesa" no meio da
    // história cortava a ficha no lugar errado.
    const iIni  = _idx(t, /\bIniciativa\s*[+\-–−]\s*\d/i);
    const iDef  = _idx(t, /\bDefesa\s+\d+\s*(?:\([^)]*\))?\s*,\s*Fort/i);
    const iPV   = _idx(t, /\bPontos?\s+de\s+Vida\s+[\d.]/i);
    // "Deslocamento 9m…" e também "Deslocamento Voo 18m…" (a Aparição não
    // anda, só voa, e o livro abre a linha pelo tipo de deslocamento)
    const iDesl = _idx(t, /\bDeslocamento\s+(?:\d|[A-Za-zÀ-ÿ]+\s+\d)/i);
    const iPM   = _idx(t, /\bPontos?\s+de\s+Mana\s+[\d.]/i);
    // "corpo a corpo" em minúsculas aparece muito no texto das habilidades;
    // a linha de ataque começa com o nome da arma em maiúscula (ou com o
    // marcador [Bando] das criaturas em bando).
    let   iAtk  = _idx(t, /\b(?:Corpo a Corpo|À Dist[âa]ncia)\s+[A-ZÀ-Ý[]/);
    // Atributos: exige a linha COMPLETA (For, Des, Con, Int, Sab, Car), assim
    // não casa com menções parciais tipo "For –1, Des 2" dentro de habilidades.
    // O valor pode ser um DADO em vez de um número: o Avatar de Nimb, o Deus
    // do Caos, tem "Sab 1d20" (e "Percepção 1d20+21" lá em cima).
    const _vAtr = '(?:[+\\-–−]?\\d*d\\d+(?:\\s*[+\\-–−]\\s*\\d+)?|[+\\-–−]?\\d+|[—–−-])';
    const reAtr = new RegExp(
      '\\bFor\\s+'+_vAtr+'\\s*,\\s*Des\\s+'+_vAtr+'\\s*,\\s*Con\\s+'+_vAtr +
      '\\s*,\\s*Int\\s+'+_vAtr+'\\s*,\\s*Sab\\s+'+_vAtr+'\\s*,\\s*Car\\b', 'i');
    const iAtr  = _idx(t, reAtr);
    const iPer  = _idx(t, /\bPer[íi]cias\s+[A-ZÀ-Ý]/);
    const iEquip= _idx(t, /\bEquipamento\s+[A-ZÀ-Ý]/);
    const iTes  = _idx(t, /\bTesouro\s+[A-ZÀ-Ý\d]/);

    // menor índice válido a partir de um ponto — para achar o "fim" de um trecho
    const fim = (apos, candidatos) => {
      const vs = candidatos.filter(x => x > apos);
      return vs.length ? Math.min(...vs) : t.length;
    };

    const cr = novaCriatura();
    // valores de "caixinha" entram sem o "+" (só número; negativo mantém "-")
    const setStat = (chave, v) => {
      if (v == null || v === '') return;
      cr.stats[chave].padrao = String(v).trim().replace(/^\+/, '').replace(/^[–—−]/, '-');
    };
    const num = (re, seg) => { const m = (seg).match(re); return m ? m[1].replace(/\s/g, '') : ''; };

    // 3) CABEÇALHO: nome + [ND] + [descrição] + tipo e tamanho
    //    Estrutura do livro: "Nome [ND x] [parágrafo de descrição] Tipo (raça) Tamanho"
    const cab = (iIni > 0 ? t.slice(0, iIni) : t).trim();
    // o Guia de NPCs escreve o tipo no feminino quando a criatura é ("Morta-viva (osteon) Média")
    const reTipo = /\b(Monstro|Mort[oa][- ]?viv[oa]|Mort[oa]s[- ]?viv[oa]s|Constru\w+|Esp[ií]rito|Humanoide|Animal|Animais)\b/gi;
    let mTipoUltimo = null, mm;
    while ((mm = reTipo.exec(cab)) !== null) mTipoUltimo = mm;   // pega a ÚLTIMA ocorrência (a linha de tipo fica logo antes da Iniciativa)
    let tipoTam = '', resto = cab;
    if (mTipoUltimo) {
      tipoTam = cab.slice(mTipoUltimo.index).trim();
      resto   = cab.slice(0, mTipoUltimo.index).trim();   // nome + ND + descrição
    } else {
      avisos.push('Tipo e tamanho não reconhecidos.');
    }
    // ND e descrição: o ND separa o nome do texto de descrição.
    // Aceita número, fração (1/4) ou "S+" (desafios especiais).
    // Aceita número, fração (1/4), os patamares "S" e "S+" (Guia de NPCs)
    // e o travessão que o livro usa em ficha de apoio sem ND próprio.
    const reND = /\bND\s+(S\s*\+|S\b|\d+\s*\/\s*\d+|\d+|[–—-])/i;
    const mND = resto.match(reND);
    if (mND) {
      cr.nd = mND[1].replace(/\s+/g, '');
      cr.nome      = resto.slice(0, mND.index).trim();
      cr.descricao = resto.slice(mND.index + mND[0].length).trim();
    } else {
      cr.nome = resto.trim();
      // Muitas fichas do livro trazem o ND no MEIO do bloco (depois das
      // habilidades, antes de "Magias"). Se não veio no cabeçalho, procura
      // no corpo (a partir da Iniciativa, para não recolher o nome).
      const mNDcorpo = t.slice(iIni >= 0 ? iIni : 0).match(reND);
      if (mNDcorpo) cr.nd = mNDcorpo[1].replace(/\s+/g, '');
    }
    // nome com vírgula colada (artefato do PDF): "Gatzvalith,Lorde" -> ", "
    if (cr.nome) cr.nome = cr.nome.replace(/,(?=\S)/g, ', ');
    cr.tipoTamanho = tipoTam;

    // 4) SENTIDOS (linha da Iniciativa): Iniciativa, Percepção + texto de sentidos
    if (iIni >= 0) {
      const segSent = t.slice(iIni, fim(iIni, [iDef, iPV, iDesl, iPM, iAtk, iAtr]));
      // a Percepção pode ser um dado ("Percepção 1d20+21", do Avatar de Nimb)
      const _vSent = '(?:[+\\-–]?\\d*d\\d+(?:\\s*[+\\-–]\\s*\\d+)?|[+\\-–]?\\d+)';
      setStat('iniciativa', num(/Iniciativa\s*([+\-–]?\d+)/i, segSent));
      setStat('percepcao',  num(new RegExp('Percep[çc][ãa]o\\s*(' + _vSent + ')', 'i'), segSent));
      // texto extra de sentidos (após o número da Percepção) -> campo Tags
      const mP = segSent.match(new RegExp('Percep[çc][ãa]o\\s*' + _vSent + '\\s*,?\\s*(.*)$', 'i'));
      if (mP && mP[1].trim()) cr.tags = mP[1].trim().replace(/[.;]\s*$/, '');
    } else {
      avisos.push('Linha de Iniciativa/Percepção não encontrada.');
    }

    // 5) DEFESA: Defesa, Fort, Ref, Von + defesas especiais (imunidades etc.)
    if (iDef >= 0) {
      const segDef = t.slice(iDef, fim(iDef, [iPV, iDesl, iPM, iAtk, iAtr]));
      setStat('defesa',    num(/Defesa\s*(\d+)/i, segDef));
      setStat('fortitude', num(/\bFort\.?\s*([+\-–]?\d+)/i, segDef));
      setStat('reflexos',  num(/\bRef\.?\s*([+\-–]?\d+)/i, segDef));
      setStat('vontade',   num(/\bVon\.?\s*([+\-–]?\d+)/i, segDef));
      // o que vem depois do valor de Von = defesas especiais
      const mV = segDef.match(/\bVon\.?\s*[+\-–]?\d+\s*,?\s*(.*)$/i);
      if (mV && mV[1].trim()) cr.condicoes = mV[1].trim().replace(/\s*$/,'');
    } else {
      avisos.push('Linha de Defesa não encontrada.');
    }

    // 6) PV e PM — criaturas poderosas usam separador de milhar ("3.700");
    //    captura os dígitos com pontos e remove os pontos.
    setStat('pv', num(/Pontos?\s+de\s+Vida\s*([\d.]+)/i, t).replace(/\./g, ''));
    setStat('pm', num(/Pontos?\s+de\s+Mana\s*([\d.]+)/i, t).replace(/\./g, ''));

    // 7) DESLOCAMENTO (e tipos: voo, natação, escalada, escavação)
    if (iDesl >= 0) {
      // A "linha" de deslocamento é uma sequência de entradas "<tipo> Xm (Nq)".
      // Captura SÓ essas entradas — assim, quando não há âncora de PM/ataque
      // depois (criaturas só com habilidades, ex.: Enxame Infernal), não engole
      // o texto das habilidades para dentro de "voo/natação/...".
      // A distância pode ter decimal ("13,5m") e os parênteses podem trazer
      // mais que os quadrados ("(9q; veja Sorrelfliflo Galunflante)") — as
      // duas coisas acontecem no Deslocamento do Avatar de Nimb.
      const mDesl = t.slice(iDesl).match(/^Deslocamento\s+((?:[^,]*?\d+(?:[.,]\d+)?\s*m\s*\([^)]*\)\s*,?\s*)+)/i);
      const segDesl = mDesl
        ? mDesl[1]
        : t.slice(iDesl, fim(iDesl, [iPM, iAtk, iAtr])).replace(/^Deslocamento\s*/i, '');
      // separa as entradas pela vírgula, menos a que é casa decimal ("13,5m")
      segDesl.split(/,(?!\d)/).forEach((parte, k) => {
        const p = parte.trim();
        if (!p) return;
        let m;
        // \w não pega letra acentuada: sem o [a-zà-ÿ], "escavação" e
        // "natação" escapavam e o deslocamento sumia da ficha.
        if      (m = p.match(/^vo(?:o|ar)\s+(.+)/i))              setStat('desVoo',       m[1]);
        else if (m = p.match(/^(?:nata[çc][ãa]o|nad[a-zà-ÿ]*)\s+(.+)/i)) setStat('desNatacao', m[1]);
        else if (m = p.match(/^escal[a-zà-ÿ]*\s+(.+)/i))         setStat('desEscalada',  m[1]);
        else if (m = p.match(/^escav[a-zà-ÿ]*\s+(.+)/i))         setStat('desEscavacao', m[1]);
        else if (k === 0)                                       setStat('deslocamento', p);
      });
    }

    // 8) BLOCO DE ATAQUES E HABILIDADES (texto livre -> caixa de ataques)
    if (iAtr > 0) {
      const inicioAtk = (iAtk >= 0 && iAtk < iAtr) ? iAtk
                       : (iPM >= 0 && iPM < iAtr ? iPM : (iDesl >= 0 ? iDesl : iPV));
      let bloco = t.slice(inicioAtk, iAtr).trim();
      // se começou no Deslocamento/PM, remove esse trechinho inicial já usado.
      // SEM o /i: a intenção é parar na primeira MAIÚSCULA (onde começa o
      // ataque ou a habilidade). Com o /i, "[A-ZÀ-Ý]" casava minúscula
      // também e o corte parava no "m" de "12m", deixando "m (8q) À
      // Distância…" na caixa de ataques das fichas sem linha de ataque
      // (Enxame Larval, Arqueiro Escravo, Kobold-Mãe, Corgann…).
      bloco = bloco.replace(/^Deslocamento[^]*?(?=Corpo a Corpo|À Dist[âa]ncia|[A-ZÀ-Ý])/, '')
                   .replace(/^Pontos?\s+de\s+Mana\s*\d+\s*/i, '');
      // o ND, quando aparece no meio do bloco, já foi extraído para o campo
      // próprio — remove o token solto para não sujar a caixa de ataques.
      bloco = bloco.replace(/\bND\s+(?:S\s*\+|\d+\s*\/\s*\d+|\d+)\b/gi, ' ')
                   .replace(/\s{2,}/g, ' ').trim();
      if (bloco) {
        // conjuradores: a seção "Magias" ganha o bloco próprio da ficha
        const part = _separarMagias(_formatarAtaques(bloco));
        if (part.ataques) cr.ataques = umaLinhaPorHabilidade(_txtParaHtml(part.ataques));
        if (part.magias) {
          cr.magiasAtivo = true;
          cr.magiasCab   = part.cab;
          cr.magias      = part.magias;
          cr.magiasHtml  = umaLinhaPorHabilidade(_txtParaHtml(part.magias));
        }
      }
    }

    // 9) ATRIBUTOS (vai até Perícias/Equipamento/Tesouro, o que vier antes)
    if (iAtr >= 0) {
      const segAtr = t.slice(iAtr, fim(iAtr, [iPer, iEquip, iTes]));
      cr.atributos = segAtr.replace(/\s*[.;]\s*$/, '').trim();
    } else {
      avisos.push('Atributos (For… Car) não encontrados.');
    }

    // 10) PERÍCIAS (vai até Equipamento, se houver; senão até Tesouro)
    if (iPer >= 0) {
      const fimPer = fim(iPer, [iEquip, iTes]);
      const segPer = t.slice(iPer, fimPer).replace(/^Per[íi]cias\s*/i, '');
      cr.pericias = segPer.replace(/\s*[.;]\s*$/, '').trim();
    }

    // 10b) EQUIPAMENTO (caixa própria — não vai para o Tesouro)
    if (iEquip >= 0) {
      const segEq = t.slice(iEquip, iTes > iEquip ? iTes : t.length).replace(/^Equipamento\s*/i, '');
      cr.equipamento = segEq.replace(/\s*[.;]\s*$/, '').trim();
    }

    // 11) TESOURO -> Recompensas
    if (iTes >= 0) {
      cr.recompensas = t.slice(iTes).replace(/^Tesouro\s*/i, '').trim();
    }

    // 12) CHIPS automáticos -------------------------------------------------
    const tl = _semAcento(t);
    // tipo (um só) — procura SÓ no trecho de tipo+tamanho (evita pegar
    // menções soltas, ex.: "humanoide" dentro da descrição de uma magia)
    for (const tt of _TIPO_TEXTO) { if (tt.re.test(tipoTam)) { cr.tipoCriatura = tt.chave; break; } }
    // sentidos (vários)
    SENTIDOS.forEach(s => { if (tl.indexOf(_semAcento(s.nome)) >= 0) cr.sentidos.push(s.chave); });
    // habilidades gerais (várias) — casa pelo nome; nomes "X a…" casam pelo radical
    HABILIDADES_GERAIS.forEach(h => {
      const base = _semAcento(h.nome).replace(/\s*…\s*$/, '').replace(/\s*\(rd\)\s*/, '');
      if (base && tl.indexOf(base) >= 0) cr.habilidades.push(h.chave);
    });
    // "redução de dano" às vezes aparece como "RD 10"
    if (cr.habilidades.indexOf('reducaoDeDano') < 0 && /\brd\s*\d/i.test(t)) cr.habilidades.push('reducaoDeDano');

    // Atual já nasce igual ao Padrão na importação (o mestre só ajusta em jogo
    // o que mudar) — evita ter de copiar PV/PM/Defesa… um por um.
    STATS.forEach(s => {
      const st = cr.stats[s.chave];
      if (st && st.padrao !== '' && !st.atual) st.atual = st.padrao;
    });

    return { cr, avisos };
  }

  // ── MODAL DE IMPORTAÇÃO ──────────────────────────────────────────
  let _impAlvo = null;   // { s, c }

  function abrirModalImportar(si, ci) {
    fecharModalImportar();
    _impAlvo = { s: si, c: ci };
    const overlay = document.createElement('div');
    overlay.id = 'mzImpModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal mz-imp-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>📋 Importar ficha do livro</span>
          <button class="mz-cond-modal-x" data-imp-fechar title="Fechar">✕</button>
        </div>
        <div class="mz-imp-corpo">
          <label class="mz-imp-rotulo">Cole a ficha (com ou sem quebras de linha):</label>
          <textarea class="mz-imp-entrada" rows="9" placeholder="Ex.: Garra-Zumbi  Morto-vivo Minúsculo  Iniciativa +4, Percepção +1…"></textarea>
          <div class="mz-imp-previa" id="mzImpPrevia">
            <p class="mz-imp-vazio">A pré-visualização aparece aqui conforme você cola o texto.</p>
          </div>
        </div>
        <div class="mz-cond-modal-pe mz-imp-pe">
          <span class="mz-imp-dica">Revise a prévia — campos estruturados saem prontos; o texto de ataques/habilidades vai para a caixa correspondente.</span>
          <button class="mz-imp-criar" data-imp-criar disabled>Criar criatura</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const entrada = overlay.querySelector('.mz-imp-entrada');
    const botaoCriar = overlay.querySelector('[data-imp-criar]');
    let ultimo = null;

    function atualizarPrevia() {
      const r = parsearFicha(entrada.value);
      ultimo = r.cr;
      const previa = overlay.querySelector('#mzImpPrevia');
      if (!r.cr) {
        previa.innerHTML = '<p class="mz-imp-vazio">A pré-visualização aparece aqui conforme você cola o texto.</p>';
        botaoCriar.disabled = true;
        return;
      }
      botaoCriar.disabled = false;
      const cr = r.cr;
      const linha = (rotulo, valor) => valor ? `<div class="mz-imp-campo"><span>${rotulo}</span><b>${esc(valor)}</b></div>` : '';
      const chipNomes = (arr, porChave) => arr.map(k => esc((porChave[k]||{}).nome || k)).join(', ');
      const tipoNome = cr.tipoCriatura ? (TIPO_POR_CHAVE[cr.tipoCriatura]||{}).nome : '';
      const st = cr.stats;
      const desl = [st.deslocamento.padrao && ('base ' + st.deslocamento.padrao),
                    st.desVoo.padrao && ('voo ' + st.desVoo.padrao),
                    st.desNatacao.padrao && ('natação ' + st.desNatacao.padrao),
                    st.desEscalada.padrao && ('escalada ' + st.desEscalada.padrao),
                    st.desEscavacao.padrao && ('escavação ' + st.desEscavacao.padrao)].filter(Boolean).join(', ');
      previa.innerHTML =
        linha('Nome', cr.nome) +
        linha('ND', cr.nd) +
        linha('Tipo e tamanho', cr.tipoTamanho) +
        linha('Tipo (chip)', tipoNome) +
        linha('Sentidos', chipNomes(cr.sentidos, SENTIDO_POR_CHAVE)) +
        linha('Iniciativa', st.iniciativa.padrao) +
        linha('Percepção', st.percepcao.padrao) +
        linha('Defesa', st.defesa.padrao) +
        linha('Fort / Ref / Von', [st.fortitude.padrao, st.reflexos.padrao, st.vontade.padrao].filter(v=>v!=='').join(' / ')) +
        linha('PV / PM', [st.pv.padrao, st.pm.padrao].filter(v=>v!=='').join(' / ')) +
        linha('Deslocamento', desl) +
        linha('Defesas especiais', cr.condicoes) +
        linha('Habilidades (chips)', chipNomes(cr.habilidades, HAB_POR_CHAVE)) +
        linha('Atributos', cr.atributos) +
        linha('Perícias', cr.pericias) +
        linha('Equipamento', cr.equipamento) +
        linha('Tesouro', cr.recompensas) +
        (cr.ataques ? `<div class="mz-imp-campo mz-imp-campo--bloco"><span>Ataque e Habilidades</span><div class="mz-imp-bloco">${cr.ataques}</div></div>` : '') +
        (cr.magiasHtml ? `<div class="mz-imp-campo mz-imp-campo--bloco"><span>✨ Magias${cr.magiasCab ? ' — ' + esc(cr.magiasCab) : ''}</span><div class="mz-imp-bloco">${cr.magiasHtml}</div></div>` : '') +
        (cr.descricao ? `<div class="mz-imp-campo mz-imp-campo--bloco"><span>Descrição</span><div class="mz-imp-bloco">${esc(cr.descricao)}</div></div>` : '') +
        (r.avisos.length ? `<div class="mz-imp-avisos">⚠ ${r.avisos.map(esc).join(' · ')}</div>` : '');
    }

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-imp-fechar]')) { fecharModalImportar(); return; }
      if (e.target.closest('[data-imp-criar]') && ultimo) {
        const cena = dados.sessoes[_impAlvo.s].cenas[_impAlvo.c];
        normalizarCriatura(ultimo);
        cena.criaturas.push(ultimo);
        salvar();
        fecharModalImportar();
        render();
      }
    });
    entrada.addEventListener('input', atualizarPrevia);
    document.addEventListener('keydown', _impEsc);
    setTimeout(() => entrada.focus(), 50);
  }

  function _impEsc(e) { if (e.key === 'Escape') fecharModalImportar(); }

  function fecharModalImportar() {
    const el = document.getElementById('mzImpModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _impEsc);
    _impAlvo = null;
  }

  // ═══════════════════════════════════════════════════════════════
  //  MODAL "⧉ Duplicar / mover ficha"
  //  Leva uma criatura (ou perigo complexo) para QUALQUER cena de
  //  QUALQUER sessão — não só a que a criou. Duplicar clona a ficha
  //  com um id novo (a cópia não herda o pino do painel de combate);
  //  mover leva a mesma ficha, com pino e tudo.
  // ═══════════════════════════════════════════════════════════════
  let _levAlvo = null;          // { tipo, s, c, i }
  let _levModo = 'duplicar';    // 'duplicar' | 'mover'

  // A lista da cena que guarda esse tipo de ficha.
  function _levLista(tipo, cena) {
    if (tipo === 'perigo') {
      if (!Array.isArray(cena.perigos)) cena.perigos = [];
      return cena.perigos;
    }
    if (!Array.isArray(cena.criaturas)) cena.criaturas = [];
    return cena.criaturas;
  }

  function _levFicha() {
    if (!_levAlvo) return null;
    const s = dados.sessoes[_levAlvo.s];
    const c = s && s.cenas[_levAlvo.c];
    return c ? (_levLista(_levAlvo.tipo, c)[_levAlvo.i] || null) : null;
  }

  function abrirModalLevar(tipo, si, ci, idx) {
    fecharModalLevar();
    _levAlvo = { tipo, s: si, c: ci, i: idx };
    _levModo = 'duplicar';
    const ficha = _levFicha();
    if (!ficha) { _levAlvo = null; return; }

    const rotulo = ficha.nome || (tipo === 'perigo' ? 'perigo sem nome' : 'criatura sem nome');
    const overlay = document.createElement('div');
    overlay.id = 'mzLevarModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>⧉ Levar “${esc(rotulo)}” para outra cena</span>
          <button class="mz-cond-modal-x" data-lev-fechar title="Fechar">✕</button>
        </div>
        <div class="mz-lev-modos">
          <button class="mz-lev-modo" data-lev-modo="duplicar">⧉ Duplicar</button>
          <button class="mz-lev-modo" data-lev-modo="mover">➜ Mover</button>
        </div>
        <div class="mz-cond-modal-corpo" id="mzLevarLista"></div>
        <div class="mz-cond-modal-pe" id="mzLevarPe"></div>
      </div>`;
    document.body.appendChild(overlay);
    _levDesenhar();

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-lev-fechar]')) { fecharModalLevar(); return; }
      const modo = e.target.closest('[data-lev-modo]');
      if (modo) { _levModo = modo.dataset.levModo; _levDesenhar(); return; }
      const destino = e.target.closest('[data-lev-ir]');
      if (destino) _levExecutar(+destino.dataset.s2, +destino.dataset.c2);
    });

    document.addEventListener('keydown', _levEsc);
  }

  // Redesenha o conteúdo do modal (a lista muda conforme o modo escolhido).
  function _levDesenhar() {
    const overlay = document.getElementById('mzLevarModal');
    if (!overlay || !_levAlvo) return;
    const duplicando = (_levModo === 'duplicar');

    overlay.querySelectorAll('[data-lev-modo]').forEach(b => {
      b.classList.toggle('ativo', b.dataset.levModo === _levModo);
    });

    let html = '';
    dados.sessoes.forEach((s, si2) => {
      let linhas = '';
      s.cenas.forEach((c, ci2) => {
        const atual = (si2 === _levAlvo.s && ci2 === _levAlvo.c);
        // mover para a própria cena não faria nada; duplicar, sim (vira uma
        // segunda ficha logo abaixo da original)
        const bloqueada = atual && !duplicando;
        const nCr = (c.criaturas || []).length;
        const nPg = (c.perigos || []).length;
        const conteudo = [
          nCr ? `${nCr} criatura${nCr !== 1 ? 's' : ''}` : '',
          nPg ? `${nPg} perigo${nPg !== 1 ? 's' : ''}` : '',
        ].filter(Boolean).join(' · ') || 'vazia';
        linhas += `
          <button class="mz-cond-opcao mz-lev-opcao" style="--cor:#5c1a04"
                  data-lev-ir data-s2="${si2}" data-c2="${ci2}" ${bloqueada ? 'disabled' : ''}>
            <span class="mz-cond-opcao-cab">
              <span class="mz-cond-opcao-check">${duplicando ? '⧉' : '➜'}</span>
              <span class="mz-cond-opcao-nome">${esc(c.nome || 'Cena sem nome')}</span>
              ${atual ? '<span class="mz-cond-opcao-cat">cena atual</span>' : ''}
            </span>
            <span class="mz-cond-opcao-desc">${conteudo}</span>
          </button>`;
      });
      if (!linhas) linhas = '<p class="mz-imp-vazio">Esta sessão ainda não tem cenas.</p>';
      html += `
        <div class="mz-cond-grupo" style="--cor:#5c1a04">
          <div class="mz-cond-grupo-titulo">${esc(s.nome || 'Sessão sem nome')}</div>
          ${linhas}
        </div>`;
    });
    if (!html) html = '<p class="mz-imp-vazio">Nenhuma sessão criada.</p>';
    overlay.querySelector('#mzLevarLista').innerHTML = html;

    overlay.querySelector('#mzLevarPe').textContent = duplicando
      ? 'Clique na cena de destino: uma cópia independente da ficha é criada lá (a original fica onde está). Duplicar na própria cena põe a cópia logo abaixo.'
      : 'Clique na cena de destino: a ficha sai daqui e vai para lá, com anotações, condições e o pino do painel.';
  }

  function _levExecutar(si2, ci2) {
    const a = _levAlvo;
    if (!a) return;
    const cenaOrig = dados.sessoes[a.s] && dados.sessoes[a.s].cenas[a.c];
    const sessDest = dados.sessoes[si2];
    const cenaDest = sessDest && sessDest.cenas[ci2];
    const ficha = _levFicha();
    if (!cenaOrig || !cenaDest || !ficha) { fecharModalLevar(); return; }

    const listaOrig = _levLista(a.tipo, cenaOrig);
    const listaDest = _levLista(a.tipo, cenaDest);
    const mesmaCena = (listaDest === listaOrig);

    if (_levModo === 'duplicar') {
      const copia = JSON.parse(JSON.stringify(ficha));
      copia.id = uid(a.tipo === 'perigo' ? 'pg' : 'cr');   // id novo → não herda o pino
      copia.aberto = true;
      if (a.tipo === 'perigo') normalizarPerigo(copia); else normalizarCriatura(copia);
      if (mesmaCena) listaDest.splice(a.i + 1, 0, copia);
      else           listaDest.push(copia);
    } else {
      if (mesmaCena) { fecharModalLevar(); return; }
      listaOrig.splice(a.i, 1);
      listaDest.push(ficha);
    }
    // abre o caminho até o destino para a ficha não "sumir" da vista
    sessDest.aberto = true;
    cenaDest.aberto = true;

    salvar();
    fecharModalLevar();
    render();
  }

  function _levEsc(e) { if (e.key === 'Escape') fecharModalLevar(); }

  function fecharModalLevar() {
    const el = document.getElementById('mzLevarModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _levEsc);
    _levAlvo = null;
  }

  // ═══════════════════════════════════════════════════════════════
  //  BIBLIOTECA DE PERIGOS COMPLEXOS (botão "⚠ Perigos complexos")
  //  Lista window.PERIGOS_COMPLEXOS; clicar insere o perigo na cena.
  // ═══════════════════════════════════════════════════════════════
  let _perigoAlvo = null;   // { s, c }

  function abrirModalPerigos(si, ci) {
    fecharModalPerigos();
    _perigoAlvo = { s: si, c: ci };
    const lib = Array.isArray(window.PERIGOS_COMPLEXOS) ? window.PERIGOS_COMPLEXOS : [];

    let linhas = '';
    lib.forEach(def => {
      linhas += `
        <button class="mz-cond-opcao mz-perigo-opcao" style="--cor:#5c1a04"
                data-perigo-inserir="${def.chave}" data-nome="${esc(def.nome).toLowerCase()}">
          <span class="mz-cond-opcao-cab">
            <span class="mz-cond-opcao-check">＋</span>
            <span class="mz-cond-opcao-nome">${esc(def.nome)}</span>
            <span class="mz-perigo-nd">ND ${esc(def.nd)}</span>
            ${def.fonte ? `<span class="mz-cond-opcao-cat">${esc(def.fonte)}</span>` : ''}
          </span>
          <span class="mz-cond-opcao-desc"><strong>Objetivo:</strong> ${esc(def.objetivo || '')}</span>
        </button>`;
    });
    if (!linhas) linhas = '<p class="mz-imp-vazio">Nenhum perigo na biblioteca (perigos-data.js não carregou).</p>';

    const overlay = document.createElement('div');
    overlay.id = 'mzPerigoModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>⚠ Perigos complexos — inserir na cena</span>
          <button class="mz-cond-modal-x" data-perigo-fechar title="Fechar">✕</button>
        </div>
        <input class="mz-cond-busca" type="text" placeholder="Buscar perigo…" autocomplete="off">
        <div class="mz-cond-modal-corpo">${linhas}</div>
        <div class="mz-cond-modal-pe">Clique em um perigo para inseri-lo na cena. Depois é só editar o texto ou ajustar o ND.</div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-perigo-fechar]')) { fecharModalPerigos(); return; }
      const opc = e.target.closest('[data-perigo-inserir]');
      if (opc) inserirPerigo(opc.dataset.perigoInserir);
    });

    const busca = overlay.querySelector('.mz-cond-busca');
    busca.addEventListener('input', () => {
      const termo = busca.value.trim().toLowerCase();
      overlay.querySelectorAll('.mz-cond-opcao').forEach(o => {
        o.style.display = o.dataset.nome.indexOf(termo) >= 0 ? '' : 'none';
      });
    });

    document.addEventListener('keydown', _perigoEsc);
    setTimeout(() => busca.focus(), 50);
  }

  function _perigoEsc(e) { if (e.key === 'Escape') fecharModalPerigos(); }

  function fecharModalPerigos() {
    const el = document.getElementById('mzPerigoModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _perigoEsc);
    _perigoAlvo = null;
  }

  function inserirPerigo(chave) {
    if (!_perigoAlvo) return;
    const lib = Array.isArray(window.PERIGOS_COMPLEXOS) ? window.PERIGOS_COMPLEXOS : [];
    const def = lib.find(d => d.chave === chave);
    if (!def) return;
    const cena = dados.sessoes[_perigoAlvo.s].cenas[_perigoAlvo.c];
    if (!Array.isArray(cena.perigos)) cena.perigos = [];
    cena.perigos.push(novoPerigo(def));
    salvar();
    fecharModalPerigos();
    render();
  }

  // ═══════════════════════════════════════════════════════════════
  //  BIBLIOTECA DO GUIA DE NPCS (botão "👤 Guia de NPCs")
  //  Lista window.GUIA_NPCS (js/npcs-data.js); clicar insere uma cópia
  //  completa e editável da ficha na cena. O texto da biblioteca passa
  //  pelo MESMO parser do "📋 Importar do livro" (parsearFicha), então
  //  a criatura nasce com stats, chips e caixas preenchidos.
  // ═══════════════════════════════════════════════════════════════
  let _npcAlvo = null;   // { s, c }

  function _guiaNPCCategorias() {
    const g = window.GUIA_NPCS;
    return (g && Array.isArray(g.categorias)) ? g.categorias : [];
  }
  function _guiaNPCPorChave(chave) {
    let achado = null;
    _guiaNPCCategorias().forEach(cat => (cat.fichas || []).forEach(f => {
      if (f.chave === chave) achado = f;
    }));
    return achado;
  }
  // categoria (chave) de uma ficha do Guia — para as dicas do modal
  function _guiaNPCCatDe(chave) {
    let achada = null;
    _guiaNPCCategorias().forEach(cat => (cat.fichas || []).forEach(f => {
      if (f.chave === chave) achada = cat.chave;
    }));
    return achada;
  }
  // ND em número, para ordenar: "1/4" → 0,25; "10*" → 10; os patamares
  // "S" e "S+" ficam acima de qualquer número, nessa ordem; a ficha de
  // apoio sem ND ("–") vai para o começo; o que sobrar vai pro fim.
  function _ndValor(nd) {
    const s = String(nd || '').trim();
    if (/^[–—-]$/.test(s)) return -1;
    if (/^S\s*\+$/i.test(s)) return 901;
    if (/^S$/i.test(s)) return 900;
    const fr = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (fr) return (+fr[1]) / (+fr[2]);
    const n = parseFloat(s.replace(',', '.'));
    return isNaN(n) ? 999 : n;
  }

  // Monta uma criatura do bestiário a partir de uma ficha da biblioteca.
  function criaturaDeGuiaNPC(def) {
    const r = parsearFicha(def.texto);
    if (!r || !r.cr) return null;
    const cr = r.cr;
    // chips que o parser não pesca pelo texto (ex.: "resistência mental")
    (def.habilidadesExtra || []).forEach(k => {
      if (HAB_POR_CHAVE[k] && cr.habilidades.indexOf(k) < 0) cr.habilidades.push(k);
    });
    normalizarCriatura(cr);
    return cr;
  }

  // ── REGRAS ESPECIAIS DO GUIA (raça / truque mercenário / devoto) ──
  // Aplicadas sobre a criatura recém-parseada, ANTES de entrar na cena.
  // Ajustes numéricos entram direto nas caixinhas; o que é textual vira
  // uma linha rotulada na caixa de Ataque e Habilidades — o mestre vê
  // exatamente o que foi somado e o que ainda é escolha manual.

  // Soma um delta numérico numa caixinha de stat (padrão e atual juntos —
  // a ficha acabou de nascer, os dois ainda são iguais).
  function _somarStat(cr, chave, delta) {
    const st = cr.stats[chave];
    if (!st) return false;
    const v = parseInt(String(st.padrao).replace(/[–—−]/g, '-'), 10);
    if (isNaN(v)) return false;
    st.padrao = String(v + delta);
    st.atual = st.padrao;
    return true;
  }

  // ND numérico para os ajustes de PV por ND (fração "1/4" → 0.25;
  // ilegível → 1, para a raça nunca sair "de graça").
  function _ndNumero(nd) {
    const v = _ndValor(nd);
    return v >= 900 ? 1 : Math.max(v, 0.25);
  }

  // {Con:+1, Des:-1} aplicado nas caixas de atributo (e, por elas, na
  // linha de texto da ficha). Mantém o travessão "–" dos negativos,
  // padrão das fichas do livro. Caixa sem número ("Int —") fica como
  // está: somar 1 a "sem mente" não quer dizer nada.
  function _ajustarAtributos(cr, deltas) {
    if (!cr.atrs) return;
    Object.keys(deltas).forEach(atr => {
      const k = atr[0].toUpperCase() + atr.slice(1, 3).toLowerCase();
      const n = numeroAtr(cr.atrs[k]);
      if (n == null) return;
      const v = n + deltas[atr];
      cr.atrs[k] = (v < 0 ? '–' + Math.abs(v) : String(v));
    });
    cr.atributos = linhaAtributos(cr);
  }

  // Deslocamento base: valor fixo ("6m (4q)") ou delta em metros.
  function _ajustarDeslocamento(cr, raca) {
    const st = cr.stats.deslocamento;
    if (!st) return;
    if (raca.deslocamentoFixo) { st.padrao = raca.deslocamentoFixo; st.atual = st.padrao; return; }
    if (raca.deslocamentoDelta) {
      const m = String(st.padrao).match(/(\d+(?:[.,]\d+)?)\s*m/);
      if (!m) return;
      const metros = Math.max(0, parseFloat(m[1].replace(',', '.')) + raca.deslocamentoDelta);
      st.padrao = metros + 'm (' + Math.round(metros / 1.5) + 'q)';
      st.atual = st.padrao;
    }
  }

  // Linha de tipo: troca a raça entre parênteses, o tamanho e, para
  // suraggel, o tipo Humanoide → Espírito (chip incluído).
  function _ajustarTipoLinha(cr, raca) {
    let t = cr.tipoTamanho || '';
    if (raca.racaTexto) {
      if (/\([^)]*\)/.test(t)) t = t.replace(/\([^)]*\)/, '(' + raca.racaTexto + ')');
      else if (t) t = t + ' (' + raca.racaTexto + ')';
    }
    if (raca.tamanho) {
      const reTam = /\b(Min[úu]sculo|Pequeno|M[ée]dio|Grande|Enorme|Colossal)\b/i;
      t = reTam.test(t) ? t.replace(reTam, raca.tamanho) : (t + ' ' + raca.tamanho).trim();
    }
    if (raca.tipoEspirito) {
      t = t.replace(/^Humanoide/i, 'Espírito');
      cr.tipoCriatura = 'espiritos';
    }
    cr.tipoTamanho = t;
  }

  // Aplica raça (NPCs de Outras Raças), truque mercenário e devoto/poder
  // concedido. Devolve a lista de descrições do que foi aplicado.
  function aplicarRegrasEspeciaisNPC(cr, opcoes) {
    const aplicado = [];
    const g = window.GUIA_NPCS || {};
    const G = window.GA_DEVOTOS;

    // 1) raça — ajustes do quadro "NPCs de Outras Raças"
    const raca = (g.racas || []).find(r => r.chave === (opcoes.raca || ''));
    if (raca) {
      if (raca.atrib) _ajustarAtributos(cr, raca.atrib);
      Object.keys(raca.stats || {}).forEach(k => _somarStat(cr, k, raca.stats[k]));
      if (raca.pvPorND) {
        const delta = Math.max(1, Math.round(Math.abs(raca.pvPorND) * _ndNumero(cr.nd)));
        _somarStat(cr, 'pv', raca.pvPorND < 0 ? -delta : delta);
      }
      _ajustarDeslocamento(cr, raca);
      if (raca.escaladaIgualDesloc && cr.stats.deslocamento.padrao) {
        cr.stats.desEscalada.padrao = cr.stats.deslocamento.padrao;
        cr.stats.desEscalada.atual = cr.stats.desEscalada.padrao;
      }
      if (raca.natacao) { cr.stats.desNatacao.padrao = raca.natacao; cr.stats.desNatacao.atual = raca.natacao; }
      (raca.sentidos || []).forEach(sk => { if (cr.sentidos.indexOf(sk) < 0) cr.sentidos.push(sk); });
      _ajustarTipoLinha(cr, raca);
      cr.ataques = anexarLinhaRica(cr.ataques,
        `<strong>Raça — ${esc(raca.nome)} (Guia de NPCs):</strong> ajustes já aplicados na ficha: ${esc(raca.auto)}.` +
        (raca.linha ? ' ' + _txtParaHtml(raca.linha) : ''));
      cr.nome = ((cr.nome || '') + ' (' + raca.racaTexto + ')').trim();
      aplicado.push('raça ' + raca.nome);
    }

    // 2) truque mercenário — regra das companhias (um truque para todos)
    const truque = (g.truques || []).find(t => t.chave === (opcoes.truque || ''));
    if (truque) {
      Object.keys(truque.stats || {}).forEach(k => _somarStat(cr, k, truque.stats[k]));
      if (truque.critMult) {
        const ordem = ['x2', 'x3', 'x4', 'x5'];
        const i = ordem.indexOf(cr.critMult);
        cr.critMult = ordem[Math.min(ordem.length - 1, (i < 0 ? 0 : i) + truque.critMult)];
      }
      cr.ataques = anexarLinhaRica(cr.ataques,
        `<strong>Truque mercenário — ${esc(truque.nome)}:</strong> ${_txtParaHtml(truque.linha)}`);
      aplicado.push('truque ' + truque.nome);
    }

    // 3) devoto + poder concedido — regra d'O Templo (vale para qualquer ficha)
    if (G && opcoes.deus && G.deusPorChave[opcoes.deus]) {
      const d = G.deusPorChave[opcoes.deus];
      cr.devoto = d.chave;
      let pChave = opcoes.poder || '';
      if (pChave === '~sortear') {
        const lista = G.poderesDoDeus(d.chave);
        pChave = lista.length ? lista[Math.floor(Math.random() * lista.length)].chave : '';
      }
      const p = G.poderPorChave[pChave];
      if (p && p.deuses.indexOf(d.chave) >= 0) {
        cr.ataques = anexarLinhaRica(cr.ataques, _linhaPoderHtml(p, d));
        aplicado.push('devoto de ' + d.nome + ' — poder: ' + p.nome);
      } else {
        aplicado.push('devoto de ' + d.nome);
      }
    }

    return aplicado;
  }

  // "Guarda Palaciano", depois "Guarda Palaciano 2", "… 3" — por cena.
  function _nomeUnicoNaCena(cena, nome) {
    const base = String(nome || 'NPC').trim();
    const existe = n => cena.criaturas.some(cr =>
      String(cr.nome || '').trim().toLowerCase() === n.toLowerCase());
    if (!existe(base)) return base;
    let n = 2;
    while (existe(base + ' ' + n)) n++;
    return base + ' ' + n;
  }

  // Insere o NPC na cena indicada, aplicando as regras especiais pedidas
  // (opcoes = { raca, truque, deus, poder }, todas opcionais).
  // Devolve { cr, aplicado: [descrições] } ou null.
  function inserirNPCNaCena(chave, si, ci, opcoes) {
    const def = _guiaNPCPorChave(chave);
    const sessao = dados.sessoes[si];
    const cena = sessao && sessao.cenas[ci];
    if (!def || !cena) return null;
    const cr = criaturaDeGuiaNPC(def);
    if (!cr) return null;
    const aplicado = aplicarRegrasEspeciaisNPC(cr, opcoes || {});
    cr.nome = _nomeUnicoNaCena(cena, cr.nome || def.nome);
    cr.aberto = false;   // entra recolhida — pronta, sem inundar a tela
    cena.criaturas.push(cr);
    salvar();
    render();
    return { cr: cr, aplicado: aplicado };
  }

  // ═══════════════════════════════════════════════════════════════
  //  BIBLIOTECAS DE FICHAS PRONTAS (aba 📕 Fichas Prontas)
  //  O registro dos livros mora em js/fichas-prontas.js; aqui só
  //  transformamos uma ficha de lá em criatura da cena. O Guia de NPCs
  //  continua tendo caminho próprio (inserirNPCNaCena), porque só ele
  //  tem as regras de raça / truque / devoto.
  // ═══════════════════════════════════════════════════════════════
  function _bibl() { return window.GA_FichasProntas || null; }

  //  ⚗ AS AMEAÇAS QUE O MESTRE CRIOU (28/11/2026, pedido dele): entram no
  //  modal como mais um livro, lidas da aba Criar Ameaça na hora de abrir.
  const LIVRO_CRIADAS = { chave: 'criadas', icone: '⚗', cor: '#6a4a8a',
                          nome: 'Fichas criadas e modificadas', curto: 'Criadas e modificadas' };
  function _criadas() {
    const C = window.GA_CriarAmeaca;
    return C && C.biblioteca ? C.biblioteca() : null;     // null: a oficina não existe nesta página
  }
  function _livroDoModal(chave) {
    const B = _bibl();
    return chave === LIVRO_CRIADAS.chave ? LIVRO_CRIADAS : (B ? B.livro(chave) : null);
  }
  function _catsDoLivro(chave) {
    if (chave === LIVRO_CRIADAS.chave) return _criadas() || [];
    const B = _bibl(), l = B && B.livro(chave);
    return l ? B.categoriasDe(l) : [];
  }
  function _fichaDoLivro(livroChave, chave) {
    if (livroChave !== LIVRO_CRIADAS.chave) { const B = _bibl(); return B ? B.ficha(livroChave, chave) : null; }
    let ref = null;
    _catsDoLivro(livroChave).forEach(cat => cat.fichas.forEach(f => {
      if (f.chave === chave) ref = { livro: LIVRO_CRIADAS, cat: cat, def: f };
    }));
    return ref;
  }

  // Monta a criatura a partir de uma ficha da biblioteca. `ref` é o
  // { livro, cat, def } devolvido por GA_FichasProntas.ficha().
  function criaturaDeFichaPronta(ref) {
    const r = parsearFicha(ref.def.texto);
    if (!r || !r.cr) return null;
    const cr = r.cr;
    (ref.def.habilidadesExtra || []).forEach(k => {
      if (HAB_POR_CHAVE[k] && cr.habilidades.indexOf(k) < 0) cr.habilidades.push(k);
    });
    // papel de combate: no livro é um ícone, então nem toda biblioteca
    // consegue trazê-lo. Sem ele, a ficha nasce como "lacaio" (padrão do
    // bestiário) e o mestre troca no cabeçalho da criatura.
    if (['solo', 'lacaio', 'especial'].indexOf(ref.def.papel) >= 0) cr.papel = ref.def.papel;
    normalizarCriatura(cr);
    return cr;
  }

  // Insere uma ficha de biblioteca na cena. opcoes.comuns !== false anexa
  // o quadro de habilidades que o livro manda aplicar a todo o grupo
  // (Ódio Puro, Habilidades Dracônicas, Habilidades Lefeu…).
  function inserirFichaNaCena(livroChave, chave, si, ci, opcoes) {
    opcoes = opcoes || {};
    if (livroChave === 'npcs') return inserirNPCNaCena(chave, si, ci, opcoes);

    const B = _bibl();
    const ref = _fichaDoLivro(livroChave, chave);
    const sessao = dados.sessoes[si];
    const cena = sessao && sessao.cenas[ci];
    if (!ref || !cena) return null;
    const cr = criaturaDeFichaPronta(ref);
    if (!cr) return null;

    const aplicado = [];
    if (opcoes.comuns !== false && B) {
      const com = B.comunsDe(ref);
      if (com) {
        cr.ataques = anexarLinhaRica(cr.ataques,
          `<strong>${esc(com.titulo)} — vale para todo o grupo ${esc(ref.cat.nome)}:</strong> ` +
          _txtParaHtml(com.texto));
        aplicado.push(com.titulo);
      }
    }
    cr.nome = _nomeUnicoNaCena(cena, cr.nome || ref.def.nome);
    cr.aberto = false;
    cena.criaturas.push(cr);
    salvar();
    render();
    return {
      cr: cr, aplicado: aplicado,
      // false = o livro não trouxe o papel de combate (é ícone no PDF) e a
      // ficha nasceu como "lacaio"; quem chama avisa o mestre para conferir
      papelDoLivro: ['solo', 'lacaio', 'especial'].indexOf(ref.def.papel) >= 0,
    };
  }

  // ── MODAL "📕 Fichas prontas" (uma cena, todos os livros) ─────────
  // Livro ativo entre aberturas do modal — o mestre costuma inserir
  // várias fichas do mesmo bestiário seguidas.
  let _fichaLivro = 't20';

  function _livrosModal() {
    const B = _bibl();
    //  o que o mestre criou vem primeiro; aparece mesmo vazio, para se saber que existe
    return (_criadas() ? [LIVRO_CRIADAS] : []).concat(B ? B.livros().filter(l => l.disponivel) : []);
  }

  function abrirModalNPCs(si, ci, jaEsperou) {
    //  O bestiário chega depois da página (GA_Pacotes, faxina de 25/11/2026):
    //  sem ele o modal mostraria só o Guia de NPCs. Ainda não chegou? Espera
    //  UMA vez (deu certo ou não) e abre com o que tiver.
    if (!jaEsperou && window.GA_Pacotes && !window.GA_Pacotes.pronto('bestiario')) {
      return window.GA_Pacotes.depois('bestiario', () => abrirModalNPCs(si, ci, true));
    }
    fecharModalNPCs();
    _npcAlvo = { s: si, c: ci };

    const livros = _livrosModal();
    if (!livros.length) {
      // sem js/fichas-prontas.js (ou sem nenhum livro carregado): cai no
      // Guia de NPCs puro, que é o que sempre existiu aqui
      _fichaLivro = 'npcs';
    } else if (!livros.some(l => l.chave === _fichaLivro)) {
      _fichaLivro = livros[0].chave;
    }

    const ehNPC = (_fichaLivro === 'npcs');
    const ehCriadas = (_fichaLivro === LIVRO_CRIADAS.chave);
    const cats = livros.length ? _catsDoLivro(_fichaLivro) : _guiaNPCCategorias();
    const temComuns = cats.some(c => c.comuns);

    let grupos = '';
    cats.forEach(cat => {
      const fichas = (cat.fichas || []).slice();
      if (!cat.naOrdem) fichas.sort((a, b) => _ndValor(a.nd) - _ndValor(b.nd) || a.nome.localeCompare(b.nome, 'pt'));
      let linhas = '';
      fichas.forEach(f => {
        const busca = _semAcento([f.nome, f.alias, 'nd ' + f.nd, f.tipo, f.subgrupo, f.resumo, cat.nome].join(' '));
        linhas += `
          <button class="mz-cond-opcao mz-npc-opcao" style="--cor:${cat.cor || '#6e6256'}"
                  data-npc-inserir="${esc(f.chave)}" data-busca="${esc(busca)}">
            <span class="mz-cond-opcao-cab">
              <span class="mz-cond-opcao-check">＋</span>
              <span class="mz-cond-opcao-nome">${esc(f.nome)}</span>
              <span class="mz-perigo-nd">ND ${esc(f.nd)}</span>
              <span class="mz-cond-opcao-cat">${f.subgrupo ? esc(f.subgrupo) + ' · ' : ''}${esc(f.tipo || '')}</span>
            </span>
            <span class="mz-cond-opcao-desc">${esc(f.resumo || '')}</span>
          </button>`;
      });
      grupos += `
        <div class="mz-npc-grupo" data-npc-grupo="${esc(cat.chave)}">
          <div class="mz-npc-grupo-titulo" style="--cor:${cat.cor || '#6e6256'}">${esc(cat.icone || '')} ${esc(cat.nome)}</div>
          ${linhas}
        </div>`;
    });
    if (!grupos) grupos = ehCriadas
      ? '<p class="mz-imp-vazio">Você ainda não criou nenhuma ameaça. O que fizer na aba <strong>⚗ Criar Ameaça</strong> (do zero, modificada ou bando) aparece aqui sozinho.</p>'
      : '<p class="mz-imp-vazio">Nenhuma ficha nesta biblioteca (o arquivo de dados não carregou).</p>';
    //  a porta de ida: criar ou ajustar sem procurar a aba no menu
    if (ehCriadas) grupos += '<p class="mz-npc-oficina"><button type="button" class="mz-npc-cat" data-npc-oficina>⚗ Abrir o Criar Ameaça</button></p>';

    // barra de livros (só quando há mais de um carregado)
    let barraLivros = '';
    if (livros.length > 1) {
      barraLivros = '<div class="mz-npc-livros">' + livros.map(l =>
        `<button class="mz-npc-livro ${l.chave === _fichaLivro ? 'ativo' : ''}" data-npc-livro="${esc(l.chave)}"
                 style="--cor:${l.cor}" title="${esc(l.nome)}">${l.icone} ${esc(l.curto)}</button>`).join('') + '</div>';
    }

    let chips = '<button class="mz-npc-cat ativo" data-npc-cat="">Todas</button>';
    cats.forEach(cat => {
      chips += `<button class="mz-npc-cat" data-npc-cat="${esc(cat.chave)}" style="--cor:${cat.cor || '#6e6256'}">${esc(cat.icone || '')} ${esc(cat.nome)}</button>`;
    });

    // quadro de habilidades comuns do grupo (Ódio Puro, Habilidades
    // Dracônicas…): entra junto na ficha, salvo se o mestre desligar
    const barraComuns = temComuns ? `
        <label class="mz-npc-comuns">
          <input type="checkbox" data-npc-comuns checked>
          <span>Anexar o quadro de habilidades comuns do grupo à ficha inserida
            <em>(Ódio Puro, Habilidades Dracônicas, Habilidades Lefeu… — só nos grupos que têm)</em></span>
        </label>` : '';

    // barra "⚙ Regras especiais": raça (NPCs de Outras Raças), truque
    // mercenário e devoto + poder concedido (regra d'O Templo). Só faz
    // sentido no Guia de NPCs — os bestiários não usam nada disso.
    const RACAS = (window.GUIA_NPCS && window.GUIA_NPCS.racas) || [];
    const TRUQUES = (window.GUIA_NPCS && window.GUIA_NPCS.truques) || [];
    const DEV = window.GA_DEVOTOS;
    let regrasBar = '';
    if (ehNPC && (RACAS.length || TRUQUES.length || DEV)) {
      const optR = ['<option value="">Humano — ficha original</option>']
        .concat(RACAS.map(r =>
          `<option value="${r.chave}" title="${esc(r.auto + (r.linha ? ' · ' + r.linha : ''))}">${esc(r.nome)}</option>`)).join('');
      const optT = ['<option value="">— nenhum —</option>']
        .concat(TRUQUES.map(t => `<option value="${t.chave}" title="${esc(t.linha)}">${esc(t.nome)}</option>`)).join('');
      const optD = ['<option value="">— não é devoto —</option>']
        .concat((DEV ? DEV.deuses : []).map(d =>
          `<option value="${d.chave}">${d.icone} ${esc(d.nome)} — ${esc(d.titulo)}</option>`)).join('');
      regrasBar = `
        <details class="mz-npc-regras">
          <summary class="mz-npc-regras-tit">⚙ Regras especiais — aplicadas a cada NPC inserido</summary>
          <div class="mz-npc-regras-corpo">
            <div class="mz-npc-regras-grade">
              <label class="mz-npc-regra">🧬 Raça (NPCs de Outras Raças)
                <select data-npc-raca>${optR}</select></label>
              <label class="mz-npc-regra">⚔ Truque mercenário
                <select data-npc-truque>${optT}</select></label>
              <label class="mz-npc-regra">🙏 Devoto de
                <select data-npc-deus>${optD}</select></label>
              <label class="mz-npc-regra">Poder concedido
                <select data-npc-poder disabled><option value="">— primeiro escolha o deus —</option></select></label>
            </div>
            <p class="mz-npc-regras-dica">A raça ajusta a ficha automaticamente (atributos, defesas, PV, sentidos, deslocamento — o que não é numérico entra como linha na ficha). O truque é a regra das companhias mercenárias: aplique o <strong>mesmo</strong> truque a toda a companhia. As fichas d'O Templo são devotas por regra: escolha o deus e um poder concedido — a ficha ganha o bloco de devoto com Crenças e Obrigações &amp; Restrições. Consulte a sub-aba 🙏 Poderes Concedidos.</p>
          </div>
        </details>`;
    }

    const nomeLivro = livros.length
      ? (_livroDoModal(_fichaLivro) || {}).nome
      : 'Guia de NPCs';

    const overlay = document.createElement('div');
    overlay.id = 'mzNPCModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal mz-npc-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>📕 Fichas prontas — inserir na cena <em class="mz-npc-livro-atual">${esc(nomeLivro || '')}</em></span>
          <button class="mz-cond-modal-x" data-npc-fechar title="Fechar">✕</button>
        </div>
        ${barraLivros}
        <input class="mz-cond-busca" type="text" placeholder="${ehCriadas ? 'Buscar nas suas ameaças (nome, tipo, ND 2…)' : 'Buscar ficha (orc, dragão, guarda, ND 2…)'}" autocomplete="off">
        <div class="mz-npc-cats">${chips}</div>
        ${barraComuns}
        ${regrasBar}
        <div class="mz-cond-modal-corpo">${grupos}</div>
        <div class="mz-cond-modal-pe" data-npc-pe>Clique em uma ficha para adicioná-la à cena — o modal continua aberto, dá para montar o encontro inteiro. As fichas entram recolhidas e editáveis.</div>
      </div>`;
    document.body.appendChild(overlay);

    // trocar o deus repopula o seletor de poderes concedidos
    overlay.addEventListener('input', e => {
      if (e.target && e.target.matches && e.target.matches('[data-npc-deus]')) {
        const selPoder = overlay.querySelector('[data-npc-poder]');
        if (selPoder) {
          selPoder.innerHTML = _opcoesPoderHtml(e.target.value);
          selPoder.disabled = !e.target.value;
        }
      }
    });
    // o que está escolhido nas barras de opções agora
    function _opcoesEspeciais() {
      const val = sel => { const el = overlay.querySelector(sel); return (el && el.value) || ''; };
      const chk = overlay.querySelector('[data-npc-comuns]');
      return {
        comuns: !chk || chk.checked,
        raca: val('[data-npc-raca]'),
        truque: val('[data-npc-truque]'),
        deus: val('[data-npc-deus]'),
        poder: val('[data-npc-poder]'),
      };
    }

    let catAtiva = '';
    const busca = overlay.querySelector('.mz-cond-busca');

    function aplicarFiltro() {
      const termo = _semAcento(busca.value.trim());
      overlay.querySelectorAll('.mz-npc-grupo').forEach(g => {
        const daCat = !catAtiva || g.dataset.npcGrupo === catAtiva;
        let algum = false;
        g.querySelectorAll('[data-npc-inserir]').forEach(o => {
          const bate = daCat && (!termo || o.dataset.busca.indexOf(termo) >= 0);
          o.style.display = bate ? '' : 'none';
          if (bate) algum = true;
        });
        g.style.display = algum ? '' : 'none';
      });
    }

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-npc-fechar]')) { fecharModalNPCs(); return; }
      if (e.target.closest('[data-npc-oficina]')) { fecharModalNPCs(); window.GA_CriarAmeaca.abrir(); return; }
      const liv = e.target.closest('[data-npc-livro]');
      if (liv) {                       // troca de livro: remonta o modal
        _fichaLivro = liv.dataset.npcLivro;
        const alvo = _npcAlvo;
        abrirModalNPCs(alvo.s, alvo.c);
        return;
      }
      const chip = e.target.closest('[data-npc-cat]');
      if (chip) {
        catAtiva = chip.dataset.npcCat;
        overlay.querySelectorAll('.mz-npc-cat').forEach(b =>
          b.classList.toggle('ativo', b === chip));
        aplicarFiltro();
        return;
      }
      const opc = e.target.closest('[data-npc-inserir]');
      if (opc && _npcAlvo) {
        const opcoes = _opcoesEspeciais();
        const res = inserirFichaNaCena(_fichaLivro, opc.dataset.npcInserir, _npcAlvo.s, _npcAlvo.c, opcoes);
        if (!res) {
          const peErro = overlay.querySelector('[data-npc-pe]');
          if (peErro) peErro.textContent = '⚠ Não consegui pôr esta ficha na cena. Se ela acabou de mudar em outra aba, feche e abra esta janela de novo.';
          return;
        }
        // feedback sem fechar o modal: ✓ na linha + aviso no rodapé
        opc.classList.add('mz-npc-ok');
        const check = opc.querySelector('.mz-cond-opcao-check');
        if (check) check.textContent = '✓';
        setTimeout(() => {
          opc.classList.remove('mz-npc-ok');
          if (check) check.textContent = '＋';
        }, 900);
        const pe = overlay.querySelector('[data-npc-pe]');
        if (pe) {
          const extras = res.aplicado.length ? ' — ' + esc(res.aplicado.join(' · ')) : '';
          // fichas d'O Templo são devotas por regra — lembra o mestre
          const dicaTemplo = (ehNPC && !opcoes.deus && _guiaNPCCatDe(opc.dataset.npcInserir) === 'templo')
            ? '<br>💡 Fichas d\'O Templo são devotas por regra: escolha um deus e um poder concedido em "⚙ Regras especiais".'
            : '';
          // o papel de combate (solo/lacaio/especial) é um ícone no livro e
          // não vem no texto: a ficha nasce como lacaio até o mestre trocar
          const dicaPapel = (!ehNPC && !res.papelDoLivro)
            ? '<br>⚑ Confira o <strong>papel de combate</strong> no cabeçalho da ficha (solo / lacaio / especial) — o livro marca isso com um ícone, que não vem no texto.'
            : '';
          pe.innerHTML = `✓ <strong>${esc(res.cr.nome)}</strong> adicionado à cena${extras}.${dicaTemplo}${dicaPapel}`;
        }
      }
    });

    busca.addEventListener('input', aplicarFiltro);
    document.addEventListener('keydown', _npcEsc);
    setTimeout(() => busca.focus(), 50);
  }

  function _npcEsc(e) { if (e.key === 'Escape') fecharModalNPCs(); }

  function fecharModalNPCs() {
    const el = document.getElementById('mzNPCModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _npcEsc);
    _npcAlvo = null;
  }

  // ═══════════════════════════════════════════════════════════════
  //  COMPÊNDIO DE MAGIAS DA FICHA (botão "＋ Magia")
  //  Lista as magias de window.GA_MAGIAS (as mesmas da sub-aba ✨ das
  //  Consultas). Abrir uma monta a linha enxuta do livro: dá para trocar
  //  a execução, marcar aprimoramentos (que somam PM) e conferir a
  //  prévia antes de inserir. Na ficha vira texto rico comum — grifável
  //  e editável, porque quase nunca a magia entra igualzinha ao livro.
  // ═══════════════════════════════════════════════════════════════
  //  O alvo tem DOIS feitios, e o compêndio não precisa saber qual é:
//    { s, c, cr }           — a criatura de uma cena do Painel de Combate
//    { nome, inserir(ln, m) } — qualquer outro lugar do site (a oficina
//                               ⚗ Criar Ameaça entra por aqui, pelo
//                               window.GA_Compendio lá embaixo)
  let _magAlvo = null;
  let _magEstado = {};         // id -> { pm, execucao, extras: {i:true}, res }
  const _magFiltro = { circulo: '', tipo: '', fav: '' };
  //  ⭐ (09/12/2026, ideia 17) a estrela da magia no compêndio: a lista mora em
  //  js/favoritos.js e é a MESMA da 🔎 busca (tipo 'Magia' + o nome)
  function _magEstrela(m) {
    const F = window.GA_Favoritos;
    if (!F) return '';
    const on = F.tem('Magia', m.nome);
    return `<button type="button" class="mz-mag-fav" data-mag-fav aria-pressed="${on}"
                title="${on ? 'Favorita. Clique para tirar' : 'Marcar como favorita (aparece também na 🔎 busca)'}"
                aria-label="${on ? 'Tirar dos favoritos' : 'Marcar como favorita'}: ${esc(m.nome)}">${on ? '⭐' : '☆'}</button>`;
  }

  function _magCriatura() {
    if (!_magAlvo || _magAlvo.inserir) return null;    // alvo de fora: não há criatura de cena
    const cena = dados.sessoes[_magAlvo.s] && dados.sessoes[_magAlvo.s].cenas[_magAlvo.c];
    return (cena && cena.criaturas[_magAlvo.cr]) || null;
  }
  function _magEstadoDe(m) {
    if (!_magEstado[m.id]) {
      _magEstado[m.id] = { pm: m.pm, execucao: magExecucaoDe(m), extras: {}, res: true, fonte: 'resumo' };
    }
    return _magEstado[m.id];
  }
  // st.extras[i] = quantas vezes o aprimoramento foi comprado (0 = fora).
  // Os "aumenta …" podem ir além de 1; os demais só valem 0 ou 1.
  function _magRecalcPM(m, st) {
    let pm = m.pm;
    (m.aprimoramentos || []).forEach((a, i) => { pm += (a.pm || 0) * (st.extras[i] || 0); });
    st.pm = pm;
  }
  function _magExtras(m, st) {
    const out = [];
    (m.aprimoramentos || []).forEach((a, i) => {
      const n = st.extras[i] || 0;
      if (n) out.push(magAprTexto(a, n));
    });
    return out;
  }
  // limite de compras de um aprimoramento (1 se não for acumulável)
  function _magAprMax(a) { return magAprAcumulavel(a) ? MAG_APR_MAX : 1; }
  function _magOpc(m, st) {
    return { pm: st.pm, execucao: st.execucao, extras: _magExtras(m, st),
             resistencia: st.res, fonte: st.fonte };
  }
  // sincroniza o campo de PM e a prévia com o estado
  function _magAtualizar(item) {
    const m = magiaPorId(item && item.dataset.magId);
    if (!m) return;
    const st = _magEstadoDe(m);
    const pmEl = item.querySelector('.mz-mag-pm');
    if (pmEl && pmEl.value !== String(st.pm)) pmEl.value = st.pm;
    const prev = item.querySelector('.mz-mag-previa');
    if (prev) prev.textContent = magLinhaTexto(m, _magOpc(m, st));
  }

  // Define quantas vezes o aprimoramento `i` foi comprado e redesenha o
  // montador (o PM e o texto do próprio aprimoramento mudam com a conta).
  function _magAprDefinir(item, i, n) {
    const m = magiaPorId(item && item.dataset.magId);
    const a = m && (m.aprimoramentos || [])[i];
    if (!a) return;
    const st = _magEstadoDe(m);
    st.extras[i] = Math.max(0, Math.min(n, _magAprMax(a)));
    _magRecalcPM(m, st);
    const mont = item.querySelector('.mz-mag-montador');
    if (mont) mont.innerHTML = _magMontadorHtml(m, st);
    _magAtualizar(item);
  }

  function _magMontadorHtml(m, st) {
    const exec = MAG_EXEC.map(e =>
      `<option value="${esc(e)}"${e === st.execucao ? ' selected' : ''}>${esc(e)}</option>`).join('');
    let aprs = '';
    (m.aprimoramentos || []).forEach((a, i) => {
      const n = st.extras[i] || 0;
      const cond = a.condicao ? esc(a.condicao) + ' — ' : '';
      const acum = magAprAcumulavel(a);
      // acumulável: mostra o passo (− n× +) para comprar várias vezes
      const passo = acum ? `
                  <span class="mz-mag-apr-passo">
                    <button type="button" class="mz-mag-apr-btn" data-mag-apr-n="${i}" data-delta="-1"
                            title="Comprar uma vez a menos">−</button>
                    <span class="mz-mag-apr-n">${n || 0}×</span>
                    <button type="button" class="mz-mag-apr-btn" data-mag-apr-n="${i}" data-delta="1"
                            title="Comprar mais uma vez (o custo e o valor sobem)">＋</button>
                  </span>` : '';
      aprs += `
                <div class="mz-mag-apr ${n ? 'mz-mag-apr--on' : ''} ${acum ? 'mz-mag-apr--acum' : ''}">
                  <button type="button" class="mz-mag-apr-alvo" data-mag-apr="${i}"
                          title="${acum ? 'Liga/desliga — use − e ＋ para comprar mais de uma vez' : 'Soma o custo e junta o texto ao efeito'}">
                    <span class="mz-mag-apr-pm">+${a.pm * (n || 1)} PM</span>
                    <span class="mz-mag-apr-txt">${cond}${esc(magAprTexto(a, n || 1))}</span>
                  </button>${passo}
                </div>`;
    });
    const res = magResistencia(m);
    return `
            <div class="mz-mag-corpo">
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Execução</span>
                <select class="mz-mag-exec" title="Como a criatura lança">${exec}</select>
                <span class="mz-mag-pm-rot">Custo</span>
                <input type="text" class="mz-mag-pm" inputmode="numeric" value="${esc(st.pm)}"
                       title="PM da magia — os aprimoramentos marcados somam aqui, mas dá para digitar o valor que quiser">
                <span class="mz-mag-pm-rot">PM</span>
                ${res ? `<label class="mz-mag-res" title="Incluir o teste de resistência no fim da linha">
                  <input type="checkbox" class="mz-mag-res-chk"${st.res ? ' checked' : ''}> (${esc(res)})</label>` : ''}
              </div>
              <div class="mz-ferr-linha">
                <span class="mz-ferr-lbl">Efeito</span>
                <button type="button" class="mz-mas-chip ${st.fonte === 'resumo' ? 'mz-mas-chip--on' : ''}"
                        data-mag-fonte="resumo" title="Curto como no Guia de NPCs, mas sem perder dano, condições, bônus nem área">Resumo</button>
                <button type="button" class="mz-mas-chip ${st.fonte === 'livro' ? 'mz-mas-chip--on' : ''}"
                        data-mag-fonte="livro" title="O parágrafo inteiro da magia — corte o que sobrar direto na ficha">Texto do livro</button>
              </div>
              ${aprs ? `<div class="mz-mag-aprs">
                <span class="mz-ferr-lbl">Aprimorar</span>
                <div class="mz-mag-aprs-lista">${aprs}</div>
              </div>` : ''}
              <div class="mz-mag-previa" title="É isto que entra na ficha — depois é só editar"></div>
              <div class="mz-mag-acoes">
                <button type="button" class="mz-ferr-add mz-mag-inserir">＋ Inserir na ficha</button>
                <span class="mz-mag-ok" hidden>✓ inserida</span>
              </div>
            </div>`;
  }

  // acordeão: abre o montador de uma magia por vez (e o 2º clique fecha)
  function _magAbrirItem(item, overlay) {
    if (!item) return;
    const jaAberto = item.classList.contains('mz-mag-item--aberto');
    overlay.querySelectorAll('.mz-mag-item--aberto').forEach(o => {
      o.classList.remove('mz-mag-item--aberto');
      const mo = o.querySelector('.mz-mag-montador');
      if (mo) mo.innerHTML = '';
    });
    if (jaAberto) return;
    const m = magiaPorId(item.dataset.magId);
    if (!m) return;
    item.classList.add('mz-mag-item--aberto');
    const mont = item.querySelector('.mz-mag-montador');
    mont.innerHTML = _magMontadorHtml(m, _magEstadoDe(m));
    _magAtualizar(item);
    // magias com muitos aprimoramentos ficam altas — traz a prévia e o
    // botão de inserir para dentro da janela
    const acoes = item.querySelector('.mz-mag-acoes');
    if (acoes) acoes.scrollIntoView({ block: 'nearest' });
  }

  function _magInserir(item) {
    const m = magiaPorId(item && item.dataset.magId);
    if (!m || !_magAlvo) return;
    const linha = magLinhaTexto(m, _magOpc(m, _magEstadoDe(m)));
    if (_magAlvo.inserir) {
      // alvo de fora (a oficina): quem chamou decide onde a linha mora
      _magAlvo.inserir(linha, m, _magOpc(m, _magEstadoDe(m)));
    } else {
      const cr = _magCriatura();
      if (!cr) return;
      cr.magiasAtivo = true;
      cr.magiasHtml = anexarLinhaRica(cr.magiasHtml, _txtParaHtml(linha));
      cr.magias = htmlParaTexto(cr.magiasHtml);
      salvar();
      render();                     // a ficha atrás do modal já mostra a linha
    }
    const ok = item.querySelector('.mz-mag-ok');
    if (ok) { ok.hidden = false; setTimeout(() => { ok.hidden = true; }, 1600); }
  }

  function _magFiltrar(overlay) {
    const busca = overlay.querySelector('.mz-cond-busca');
    const termo = _semAcento(busca ? busca.value.trim() : '');
    overlay.querySelectorAll('.mz-mag-item').forEach(it => {
      const ok = (!termo || it.dataset.nome.indexOf(termo) >= 0)
              && (!_magFiltro.circulo || it.dataset.circulo === _magFiltro.circulo)
              && (!_magFiltro.tipo    || it.dataset.tipo    === _magFiltro.tipo)
              && (!_magFiltro.fav     || it.dataset.fav     === '1');
      it.style.display = ok ? '' : 'none';
    });
    overlay.querySelectorAll('[data-mag-grupo]').forEach(g => {
      const algum = Array.from(g.querySelectorAll('.mz-mag-item')).some(i => i.style.display !== 'none');
      g.style.display = algum ? '' : 'none';
    });
  }

  //  `alvo` é { s, c, cr } (criatura de cena) ou { nome, inserir } — ver
  //  o comentário em _magAlvo.
  function abrirModalMagias(alvo, jaEsperou) {
    //  A base de magias chega depois da página (pacote "regras" do GA_Pacotes,
    //  09/12/2026, ideia 26): espera UMA vez e abre, como o modal de NPCs
    //  espera o bestiário.
    if (!jaEsperou && window.GA_Pacotes && !window.GA_Pacotes.pronto('regras')) {
      return window.GA_Pacotes.depois('regras', () => abrirModalMagias(alvo, true));
    }
    fecharModalMagias();
    const lista = window.GA_MAGIAS;
    if (!Array.isArray(lista) || !lista.length) {
      alert('O compêndio de magias não carregou (js/magias-data.js).'); return;
    }
    _magAlvo = alvo;
    _magEstado = {};
    _magFiltro.circulo = ''; _magFiltro.tipo = ''; _magFiltro.fav = '';
    const cr = _magCriatura();
    const quem = (alvo && alvo.nome) || (cr && cr.nome) || 'criatura';

    let grupos = '';
    [1, 2, 3, 4, 5].forEach(circ => {
      const itens = lista.filter(m => m.circulo === circ)
                         .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      if (!itens.length) return;
      let linhas = '';
      itens.forEach(m => {
        const busca = _semAcento([m.nome, m.tipo, m.escola, m.resumo].join(' '));
        linhas += `
            <div class="mz-mag-item" data-mag-id="${esc(m.id)}" data-nome="${esc(busca)}"
                 data-circulo="${m.circulo}" data-tipo="${esc(m.tipo)}"
                 data-fav="${window.GA_Favoritos && window.GA_Favoritos.tem('Magia', m.nome) ? 1 : 0}">
              ${_magEstrela(m)}
              <button type="button" class="mz-cond-opcao mz-mag-cab" style="--cor:${MAG_CORES[m.tipo] || '#4a3f6b'}">
                <span class="mz-cond-opcao-cab">
                  <span class="mz-cond-opcao-check">＋</span>
                  <span class="mz-cond-opcao-nome">${esc(m.nome)}</span>
                  <span class="mz-cond-opcao-cat">${esc(m.tipo)} · ${esc(m.escola)} · ${m.pm} PM</span>
                </span>
                <span class="mz-cond-opcao-desc">${esc(m.resumo)}</span>
              </button>
              <div class="mz-mag-montador"></div>
            </div>`;
      });
      grupos += `
          <div class="mz-cond-grupo" data-mag-grupo="${circ}">
            <div class="mz-cond-grupo-titulo" style="--cor:#4a3f6b">${circ}º círculo</div>
            ${linhas}
          </div>`;
    });

    const chipsCirc = [1, 2, 3, 4, 5].map(n =>
      `<button type="button" class="mz-mas-chip" data-mag-filtro="circulo" data-valor="${n}">${n}º</button>`).join('');
    const chipsTipo = ['Arcana', 'Divina', 'Universal'].map(t =>
      `<button type="button" class="mz-mas-chip" data-mag-filtro="tipo" data-valor="${t}">${t}</button>`).join('');

    const overlay = document.createElement('div');
    overlay.id = 'mzMagModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal mz-mag-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>✨ Magias — ${esc(quem)}</span>
          <button class="mz-cond-modal-x" data-mag-fechar title="Fechar">✕</button>
        </div>
        <input class="mz-cond-busca" type="text" placeholder="Buscar por nome, escola ou efeito…" autocomplete="off">
        <div class="mz-mag-filtros">
          <span class="mz-ferr-lbl">Círculo</span>${chipsCirc}
          <span class="mz-ferr-lbl">Tipo</span>${chipsTipo}
          ${window.GA_Favoritos ? '<button type="button" class="mz-mas-chip" data-mag-filtro="fav" data-valor="1">⭐ Favoritas</button>' : ''}
        </div>
        <div class="mz-cond-modal-corpo">${grupos}</div>
        <div class="mz-cond-modal-pe">Clique numa magia para montar a linha. Aprimoramentos que <em>aumentam</em> um valor podem ser comprados várias vezes com − e ＋ — o custo e o efeito sobem junto (+2d6 duas vezes = 4 PM e +4d6).</div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-mag-fechar]')) { fecharModalMagias(); return; }

      const fil = e.target.closest('[data-mag-filtro]');
      if (fil) {
        const campo = fil.dataset.magFiltro, valor = fil.dataset.valor;
        _magFiltro[campo] = (_magFiltro[campo] === valor) ? '' : valor;
        overlay.querySelectorAll(`[data-mag-filtro="${campo}"]`).forEach(b => {
          b.classList.toggle('mz-mas-chip--on', b.dataset.valor === _magFiltro[campo]);
        });
        _magFiltrar(overlay);
        return;
      }
      if (e.target.closest('.mz-mag-inserir')) { _magInserir(e.target.closest('.mz-mag-item')); return; }

      const estrela = e.target.closest('[data-mag-fav]');
      if (estrela && window.GA_Favoritos) {
        const item = estrela.closest('.mz-mag-item');
        const m = magiaPorId(item.dataset.magId);
        if (!m) return;
        const on = window.GA_Favoritos.alternar('Magia', m.nome);
        item.dataset.fav = on ? '1' : '0';
        estrela.outerHTML = _magEstrela(m);
        const nova = item.querySelector('[data-mag-fav]');
        if (nova) nova.focus({ preventScroll: true });
        if (_magFiltro.fav) _magFiltrar(overlay);
        return;
      }

      const fonte = e.target.closest('[data-mag-fonte]');
      if (fonte) {
        const item = fonte.closest('.mz-mag-item');
        const m = magiaPorId(item.dataset.magId);
        if (!m) return;
        _magEstadoDe(m).fonte = fonte.dataset.magFonte;
        item.querySelectorAll('[data-mag-fonte]').forEach(b => {
          b.classList.toggle('mz-mas-chip--on', b === fonte);
        });
        _magAtualizar(item);
        return;
      }

      const passo = e.target.closest('[data-mag-apr-n]');
      if (passo) {
        const item = passo.closest('.mz-mag-item');
        const m = magiaPorId(item.dataset.magId);
        if (!m) return;
        const i = +passo.dataset.magAprN;
        _magAprDefinir(item, i, (_magEstadoDe(m).extras[i] || 0) + (+passo.dataset.delta));
        return;
      }

      const apr = e.target.closest('[data-mag-apr]');
      if (apr) {
        const item = apr.closest('.mz-mag-item');
        const m = magiaPorId(item.dataset.magId);
        if (!m) return;
        const i = +apr.dataset.magApr;
        _magAprDefinir(item, i, _magEstadoDe(m).extras[i] ? 0 : 1);
        return;
      }

      const cab = e.target.closest('.mz-mag-cab');
      if (cab) _magAbrirItem(cab.closest('.mz-mag-item'), overlay);
    });

    // digitação: busca (fora dos itens) e campo de PM (dentro)
    overlay.addEventListener('input', e => {
      const item = e.target.closest('.mz-mag-item');
      if (!item) {
        if (e.target.classList.contains('mz-cond-busca')) _magFiltrar(overlay);
        return;
      }
      if (!e.target.classList.contains('mz-mag-pm')) return;
      const m = magiaPorId(item.dataset.magId);
      if (!m) return;
      const st = _magEstadoDe(m);
      const n = parseInt(String(e.target.value).replace(/[^\d]/g, ''), 10);
      st.pm = isNaN(n) ? 0 : n;
      const prev = item.querySelector('.mz-mag-previa');
      if (prev) prev.textContent = magLinhaTexto(m, _magOpc(m, st));   // sem mexer no campo
    });

    overlay.addEventListener('change', e => {
      const item = e.target.closest('.mz-mag-item');
      if (!item) return;
      const m = magiaPorId(item.dataset.magId);
      if (!m) return;
      const st = _magEstadoDe(m);
      if (e.target.classList.contains('mz-mag-exec'))    st.execucao = e.target.value;
      if (e.target.classList.contains('mz-mag-res-chk')) st.res = e.target.checked;
      _magAtualizar(item);
    });

    document.addEventListener('keydown', _magEsc);
    setTimeout(() => { const b = overlay.querySelector('.mz-cond-busca'); if (b) b.focus(); }, 50);
  }

  function _magEsc(e) { if (e.key === 'Escape') fecharModalMagias(); }

  function fecharModalMagias() {
    const el = document.getElementById('mzMagModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _magEsc);
    _magAlvo = null;
  }

  // ═══════════════════════════════════════════════════════════════
  //  AMBIENTE DA CENA — popup de regras + seletor (multi)
  // ═══════════════════════════════════════════════════════════════

  // Popup com as regras de um ambiente. Se vier com um alvo (cena ou
  // painel), permite editar a narração/efeito daquela instância.
  function verAmbiente(key, alvo) {
    // "Outros" não tem regras de livro para mostrar — abre o editor próprio
    if (ehAmbienteLivre(key)) { editarAmbienteLivre(key, alvo); return; }
    const it = ambientePorKey(key);
    if (!it) return;
    const corpo = esc(it.corpo).replace(/\n/g, '<br>');

    let inst = null, editavel = false, notaTxt = '';
    if (alvo) {
      const arr = _ambArrDe(alvo) || [];
      inst = arr.find(a => a.key === key) || null;
      if (inst) { editavel = true; notaTxt = inst.nota || ''; }
    } else {
      notaTxt = notaAmbienteGlobal(key);   // só leitura
    }

    const blocoNota = editavel
      ? `<div class="mz-amb-nota-bloco">
           <label class="mz-rotulo">📝 Sua narração / efeito personalizado</label>
           <textarea class="mz-amb-nota" rows="4"
             placeholder="Útil para criar narrações ou efeitos personalizados.">${esc(notaTxt)}</textarea>
           <span class="mz-amb-nota-dica">Salvo automaticamente. Aparece marcado com 📝 no chip.</span>
         </div>`
      : (notaTxt
          ? `<div class="mz-amb-nota-ro"><span class="mz-amb-nota-rot">📝 Sua narração</span>${esc(notaTxt).replace(/\n/g, '<br>')}</div>`
          : '');

    const overlay = GA_abrirModal(`
      <div class="mz-amb-pop-cab" style="--cor:${corDaCatAmb(it.cat)}">
        <span class="mz-amb-pop-tag">${it.icone ? esc(it.icone) + ' ' : ''}${esc(it.catNome)}</span>
        <span class="mz-amb-pop-nome">${esc(it.nome)}${it.nd ? ` · ND ${esc(it.nd)}` : ''}</span>
        <button class="mz-cond-modal-x" data-ga-fechar title="Fechar">✕</button>
      </div>
      <div class="mz-amb-regras">${corpo}</div>
      ${blocoNota}`);

    if (editavel && inst) {
      const ta = overlay.querySelector('.mz-amb-nota');
      ta.addEventListener('input', () => { inst.nota = ta.value; salvar(); });
      // ao fechar/sair do campo, re-renderiza para o marcador 📝 do chip atualizar
      ta.addEventListener('blur', () => { render(); });
    }
  }

  // Editor do ambiente "Outros": o mestre escolhe o TÍTULO (é ele que vira
  // o nome do chip — ex.: "Magias permanentes na cena") e escreve o texto
  // livre do que vale ali. Salva a cada tecla; re-renderiza ao sair do campo
  // para o chip acompanhar o título.
  function editarAmbienteLivre(key, alvo) {
    const arr = _ambArrDe(alvo) || [];
    const inst = arr.find(a => a.key === key);
    if (!inst) return;

    const overlay = GA_abrirModal(`
      <div class="mz-amb-pop-cab" style="--cor:${corDaCatAmb('livre')}">
        <span class="mz-amb-pop-tag">✒ Outros</span>
        <span class="mz-amb-pop-nome">Anotação da cena — do seu jeito</span>
        <button class="mz-cond-modal-x" data-ga-fechar title="Fechar">✕</button>
      </div>
      <div class="mz-amb-nota-bloco">
        <label class="mz-rotulo">🏷 Título — é o que aparece no chip</label>
        <input class="mz-amb-livre-tit" type="text" value="${esc(inst.titulo || '')}"
               placeholder="Ex: Magias permanentes na cena">
        <label class="mz-rotulo">📝 O que vale nesta cena</label>
        <textarea class="mz-amb-nota mz-amb-livre-txt" rows="9"
          placeholder="Ex: Santuário sobre o altar (Von evita) · Escuridão no corredor leste, raio de 6m…">${esc(inst.nota || '')}</textarea>
        <span class="mz-amb-nota-dica">Salvo automaticamente. Some da cena pelo ✕ do chip.</span>
      </div>`);

    const tit = overlay.querySelector('.mz-amb-livre-tit');
    const ta  = overlay.querySelector('.mz-amb-livre-txt');
    tit.addEventListener('input', () => { inst.titulo = tit.value; salvar(); });
    ta .addEventListener('input', () => { inst.nota   = ta.value;  salvar(); });
    tit.addEventListener('blur',  () => { render(); });
    ta .addEventListener('blur',  () => { render(); });
    setTimeout(() => tit.focus(), 50);
  }

  // Seletor de ambientes (terreno/clima/perigos) — multi, agrupado.
  let _ambAlvo = null;   // { s, c }

  function abrirModalAmbientes(alvo) {
    fecharModalAmbientes();
    _ambAlvo = alvo;
    const ativos = _ambArrDe(alvo) || [];
    const lib = ambienteLib();
    const noPainel = (alvo && alvo.tipo === 'painel');
    const titulo = noPainel
      ? '🌪 Ambiente em jogo — Painel'
      : '🌪 Ambiente da cena — ' + (dados.sessoes[alvo.s].cenas[alvo.c].nome || 'Cena');
    const pe = noPainel
      ? 'Clique para marcar/desmarcar. Vale só para o painel (palco ao vivo) — não altera suas cenas preparadas.'
      : 'Clique para marcar/desmarcar. Os marcados aparecem na faixa desta cena.';

    const REF = window.PERIGOS_REFERENCIA || { categorias: [] };
    const ordem = (REF.categorias || []).map(c => c.chave).concat(['complexos']);

    // "Outros" vem PRIMEIRO: o mestre escreve o que quiser, com o título que
    // quiser. Não é toggle — cada clique cria mais um (dá para ter vários).
    const grupoLivre = `
        <div class="mz-cond-grupo">
          <div class="mz-cond-grupo-titulo" style="--cor:${corDaCatAmb('livre')}">Do seu jeito</div>
          <button class="mz-cond-opcao mz-cond-opcao--livre" style="--cor:${corDaCatAmb('livre')}"
                  data-amb-livre="1" data-nome="outros livre personalizado anotacao titulo magias permanentes na cena">
            <span class="mz-cond-opcao-cab">
              <span class="mz-cond-opcao-check">✒</span>
              <span class="mz-cond-opcao-nome">Outros</span>
              <span class="mz-cond-opcao-cat">título livre</span>
            </span>
            <span class="mz-cond-opcao-desc">Escreva o que quiser nesta cena e dê o título que quiser — ex.: “Magias permanentes na cena”. Pode adicionar vários.</span>
          </button>
        </div>`;

    let grupos = '';
    ordem.forEach(catKey => {
      const itens = lib.filter(i => i.cat === catKey);
      if (!itens.length) return;
      const cor = corDaCatAmb(catKey);
      let linhas = '';
      itens.forEach(it => {
        const on = ativos.some(a => a.key === it.key);
        const resumo = it.corpo.length > 160 ? it.corpo.slice(0, 160) + '…' : it.corpo;
        linhas += `
          <button class="mz-cond-opcao ${on ? 'ativo' : ''}" style="--cor:${cor}"
                  data-amb-toggle="${esc(it.key)}" data-nome="${esc(_semAcento(it.nome + ' ' + it.corpo))}">
            <span class="mz-cond-opcao-cab">
              <span class="mz-cond-opcao-check">${on ? '✓' : '＋'}</span>
              <span class="mz-cond-opcao-nome">${esc(it.nome)}</span>
              ${it.nd ? `<span class="mz-cond-opcao-cat">ND ${esc(it.nd)}</span>` : ''}
            </span>
            <span class="mz-cond-opcao-desc">${esc(resumo)}</span>
          </button>`;
      });
      grupos += `
        <div class="mz-cond-grupo">
          <div class="mz-cond-grupo-titulo" style="--cor:${cor}">${esc(itens[0].catNome)}</div>
          ${linhas}
        </div>`;
    });

    const overlay = document.createElement('div');
    overlay.id = 'mzAmbModal';
    overlay.className = 'mz-cond-overlay';
    overlay.innerHTML = `
      <div class="mz-cond-modal" role="dialog" aria-modal="true">
        <div class="mz-cond-modal-head">
          <span>${esc(titulo)}</span>
          <button class="mz-cond-modal-x" data-amb-fechar title="Fechar">✕</button>
        </div>
        <input class="mz-cond-busca" type="text" placeholder="Buscar terreno, clima, perigo…" autocomplete="off">
        <div class="mz-cond-modal-corpo">${grupoLivre}${grupos}</div>
        <div class="mz-cond-modal-pe">${pe}</div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-amb-fechar]')) { fecharModalAmbientes(); return; }
      if (e.target.closest('[data-amb-livre]')) { criarAmbienteLivre(); return; }
      const opc = e.target.closest('[data-amb-toggle]');
      if (opc) toggleAmbiente(opc.dataset.ambToggle, opc);
    });

    const busca = overlay.querySelector('.mz-cond-busca');
    busca.addEventListener('input', () => {
      const termo = _semAcento(busca.value.trim());
      overlay.querySelectorAll('.mz-cond-opcao').forEach(o => {
        o.style.display = o.dataset.nome.indexOf(termo) >= 0 ? '' : 'none';
      });
      overlay.querySelectorAll('.mz-cond-grupo').forEach(g => {
        const algum = Array.from(g.querySelectorAll('.mz-cond-opcao')).some(o => o.style.display !== 'none');
        g.style.display = algum ? '' : 'none';
      });
    });

    document.addEventListener('keydown', _ambEsc);
    setTimeout(() => busca.focus(), 50);
  }

  function _ambEsc(e) { if (e.key === 'Escape') fecharModalAmbientes(); }

  function fecharModalAmbientes() {
    const el = document.getElementById('mzAmbModal');
    if (el) el.remove();
    document.removeEventListener('keydown', _ambEsc);
    _ambAlvo = null;
  }

  // Cria um ambiente "Outros" no alvo e já abre o editor para dar o título.
  function criarAmbienteLivre() {
    if (!_ambAlvo) return;
    const alvo = _ambAlvo;                  // fecharModalAmbientes zera _ambAlvo
    const arr = _ambArrDe(alvo);
    if (!arr) return;
    const inst = novoAmbienteLivre();
    arr.push(inst);
    salvar();
    fecharModalAmbientes();
    render();
    editarAmbienteLivre(inst.key, alvo);
  }

  function toggleAmbiente(key, botaoOpcao) {
    if (!_ambAlvo) return;
    const arr = _ambArrDe(_ambAlvo);
    if (!arr) return;
    const i = arr.findIndex(a => a.key === key);
    if (i >= 0) arr.splice(i, 1);
    else arr.push({ key: key, nota: '' });
    salvar();
    render();   // atualiza a faixa na cena/painel
    if (botaoOpcao) {
      const on = arr.some(a => a.key === key);
      botaoOpcao.classList.toggle('ativo', on);
      const chk = botaoOpcao.querySelector('.mz-cond-opcao-check');
      if (chk) chk.textContent = on ? '✓' : '＋';
    }
  }

  // ══════════════════════════════════════════════════════════════════
  //  BACKUP / EXPORTAÇÃO / IMPORTAÇÃO — bestiário inteiro
  //  • JSON  → restauração sem perda (sessões → cenas → criaturas).
  //            Reimporte para restaurar tudo nos devidos lugares
  //            (ex.: depois de limpar o navegador).
  //  • TXT   → versão legível para ler ou imprimir.
  //  • Importar JSON → Substituir tudo OU Adicionar (mesclar backups).
  // ══════════════════════════════════════════════════════════════════
  function _contarBestiario() {
    let cenas = 0, criaturas = 0;
    dados.sessoes.forEach(s => {
      cenas += s.cenas.length;
      s.cenas.forEach(c => { criaturas += c.criaturas.length; });
    });
    return { sessoes: dados.sessoes.length, cenas: cenas, criaturas: criaturas };
  }

  // ── EXPORTAR: JSON (backup completo) ─────────────────────────────
  function exportarBackupMonstros() {
    if (!dados.sessoes.length) { alert('Não há nada para exportar — crie ao menos uma sessão.'); return; }
    const pacote = {
      app: 'Grifos Alados',
      tipo: 'monstros',
      versao: 1,
      exportadoEm: new Date().toISOString(),
      sessoes: dados.sessoes,
    };
    baixarTxt(`bestiario_${carimboArquivo()}.json`, JSON.stringify(pacote, null, 2));
  }

  // ── EXPORTAR: TXT legível ────────────────────────────────────────
  function _txtCriatura(cr) {
    const st  = cr.stats || {};
    const v   = o => (o && o.padrao != null && o.padrao !== '') ? String(o.padrao) : '';
    const out = [];
    const add = (rot, val) => {
      val = (val == null ? '' : String(val)).trim();
      if (val) out.push('      ' + rot + ': ' + val);
    };
    const bloco = (rot, txt) => {
      txt = (txt == null ? '' : String(txt)).trim();
      if (!txt) return;
      out.push('      ' + rot + ':');
      txt.split('\n').forEach(l => out.push('        ' + l.trim()));
    };

    const cabeca = [cr.nome || '(sem nome)', cr.nd ? `[ND ${cr.nd}]` : '', cr.tipoTamanho || '']
                     .filter(Boolean).join('  ');
    out.push('  ▸ ' + cabeca);

    add('Tipo', cr.tipoCriatura ? (TIPO_POR_CHAVE[cr.tipoCriatura] || {}).nome : '');
    const _deusDev = cr.devoto && window.GA_DEVOTOS && window.GA_DEVOTOS.deusPorChave[cr.devoto];
    add('Devoto', _deusDev ? _deusDev.nome + ' — ' + _deusDev.titulo + ' (segue as Obrigações & Restrições do culto)' : '');
    if (_deusDev && cr.fundamentalista && window.GA_Devocao) {
      const _tr = window.GA_Devocao.tradicao(_deusDev.chave, cr.dogma, '');
      add('Fundamentalista', 'dogma de ' + _tr + ': ' + window.GA_Devocao.dogma(_deusDev.chave, _tr) + ' Usa apenas a arma favorita: ' + _deusDev.arma + '.');
    }
    add('Sentidos', (cr.sentidos || []).map(k => (SENTIDO_POR_CHAVE[k] || {}).nome || k).join(', '));
    add('Defesas', [v(st.defesa) && 'Defesa ' + v(st.defesa),
                    v(st.fortitude) && 'Fort ' + v(st.fortitude),
                    v(st.reflexos) && 'Ref ' + v(st.reflexos),
                    v(st.vontade) && 'Von ' + v(st.vontade)].filter(Boolean).join(' · '));
    add('Iniciativa / Percepção', [v(st.iniciativa) && 'Ini ' + v(st.iniciativa),
                    v(st.percepcao) && 'Per ' + v(st.percepcao)].filter(Boolean).join(' · '));
    add('Vida / Mana', [v(st.pv) && 'PV ' + v(st.pv),
                    v(st.pm) && 'PM ' + v(st.pm)].filter(Boolean).join(' · '));
    add('Deslocamento', [v(st.deslocamento) && 'base ' + v(st.deslocamento),
                    v(st.desVoo) && 'voo ' + v(st.desVoo),
                    v(st.desNatacao) && 'natação ' + v(st.desNatacao),
                    v(st.desEscalada) && 'escalada ' + v(st.desEscalada),
                    v(st.desEscavacao) && 'escavação ' + v(st.desEscavacao)].filter(Boolean).join(', '));
    add('Defesas especiais', cr.condicoes);
    add('Habilidades', (cr.habilidades || []).map(k => (HAB_POR_CHAVE[k] || {}).nome || k).join(', '));
    add('Atributos', cr.atributos);
    add('Perícias', cr.pericias);
    add('Equipamento', cr.equipamento);
    add('Tesouro / Recompensas', cr.recompensas);
    // poderes da Tormenta: sai o valor JÁ somado de cada um (é o que
    // interessa na mesa) + o lembrete da perda de Carisma manual
    const _GT = window.GA_TORMENTA;
    const _pods = (cr.poderesTormenta || []).filter(k => _GT && _GT.porChave[k]);
    if (_pods.length) {
      const linhas = _pods.map(k => {
        const p = _GT.porChave[k];
        return `${p.nome}: ${(p.escala(_pods.length) || {}).txt || ''}`;
      });
      const _carB = numeroAtr((cr.atrs || {}).Car);
      const _carP = _GT.carismaPerdido(_pods.length);
      linhas.push(`(Carisma: ${_pods.length} poder(es) custam –${_carP} de Car` +
                  (_carB == null ? '; a caixa Car está vazia.'
                                 : `, então o Car ${_maisMenos(_carB)} da ficha vale ${_maisMenos(_carB - _carP)}.`) + ')');
      bloco(`Poderes da Tormenta (${_pods.length}, valores já somados)`, linhas.join('\n'));
    }
    // a caixa de ataques guarda HTML — converte para texto plano
    bloco('Ataques e Habilidades', cr.ataques ? htmlParaTexto(cr.ataques) : '');
    // só sai no .txt o que a ficha mostra (bloco ligado); o backup .json
    // continua guardando o texto mesmo com o bloco desligado
    if (cr.magiasAtivo && (cr.magias || '').trim()) {
      const cab = (cr.magiasCab || '').trim();
      bloco('Magias' + (cab ? ' — ' + cab : ''), cr.magias);
    }
    bloco('Descrição', cr.descricao);

    return out.join('\n');
  }

  function _txtPerigo(pg) {
    const out = [];
    const add = (rot, val) => {
      val = (val == null ? '' : String(val)).trim();
      if (val) out.push('      ' + rot + ': ' + val);
    };
    const bloco = (rot, txt) => {
      txt = (txt == null ? '' : String(txt)).trim();
      if (!txt) return;
      out.push('      ' + rot + ':');
      txt.split('\n').forEach(l => out.push('        ' + l.trim()));
    };

    const cabeca = ['⚠ ' + (pg.nome || '(perigo sem nome)'),
                    pg.nd ? `[ND ${pg.nd}]` : '', pg.fonte || ''].filter(Boolean).join('  ');
    out.push('  ▸ ' + cabeca);
    add('Objetivo', pg.objetivo);
    bloco('Efeito', pg.efeito ? htmlParaTexto(pg.efeito) : '');
    bloco('Ações', pg.acoes ? htmlParaTexto(pg.acoes) : '');
    bloco('Descrição', pg.descricao);
    return out.join('\n');
  }

  function exportarTextoMonstros() {
    if (!dados.sessoes.length) { alert('Não há nada para exportar — crie ao menos uma sessão.'); return; }
    let txt = [
      '══════════════════════════════════════════════',
      '   GRIFOS ALADOS · BESTIÁRIO DO MESTRE',
      `   Exportado em ${new Date().toLocaleString('pt-BR')}`,
      '══════════════════════════════════════════════',
    ].join('\n') + '\n';

    dados.sessoes.forEach(s => {
      txt += `\n\n■ ${s.nome || '(sessão sem nome)'}\n${'═'.repeat(46)}`;
      if ((s.notas || '').trim()) txt += `\n${s.notas.trim()}`;
      if (!s.cenas.length) txt += `\n  (sem cenas)`;
      s.cenas.forEach(c => {
        txt += `\n\n  ▪ ${c.nome || '(cena sem nome)'}\n  ${'─'.repeat(40)}`;
        if (Array.isArray(c.ambientes) && c.ambientes.length) {
          const nomes = c.ambientes.map(a => { const it = ambienteDeInstancia(a); return it ? (it.nome + (it.nd ? ` (ND ${it.nd})` : '')) : null; }).filter(Boolean);
          if (nomes.length) txt += `\n  🌪 Ambiente: ${nomes.join(' · ')}`;
          c.ambientes.forEach(a => {
            const it = ambienteDeInstancia(a);
            if (it && a.nota && a.nota.trim()) txt += `\n     📝 ${it.nome}: ${a.nota.trim().replace(/\n/g, ' ')}`;
          });
        }
        if (c.masmorra && c.masmorra.ativo) {
          const b = masBarulhoInfo(c.masmorra.barulho);
          const seg = Math.max(0, parseInt(c.masmorra.segmentos, 10) || 0);
          txt += `\n  🏰 Dungeon: ligada · barulho ${b.rot} (1d${b.dado}) · relógio ${seg % 6}/6 segmentos (${Math.floor(seg / 6)} cena(s) completa(s))`;
        }
        if ((c.notas || '').trim()) txt += `\n  ${c.notas.trim()}`;
        if (!c.criaturas.length && !(c.perigos && c.perigos.length)) txt += `\n    (sem criaturas)`;
        c.criaturas.forEach(cr => { txt += '\n' + _txtCriatura(cr); });
        (c.perigos || []).forEach(pg => { txt += '\n' + _txtPerigo(pg); });
      });
    });

    baixarTxt(`bestiario_${carimboArquivo()}.txt`, txt + '\n');
  }

  // ── IMPORTAR: lê o arquivo, valida e abre o modal de modo ────────
  function _normalizarSessaoImport(s) {
    if (!s || typeof s !== 'object') return null;
    const sessao = {
      id: uid('s'),
      aberto: true,
      nome: typeof s.nome === 'string' ? s.nome : 'Sessão',
      notas: typeof s.notas === 'string' ? s.notas : '',
      notasHtml: typeof s.notasHtml === 'string' ? s.notasHtml : esc(typeof s.notas === 'string' ? s.notas : ''),
      notasMin: s.notasMin === true,
      cenas: [],
    };
    (Array.isArray(s.cenas) ? s.cenas : []).forEach(c => {
      if (!c || typeof c !== 'object') return;
      const cena = {
        id: uid('c'),
        aberto: true,
        nome: typeof c.nome === 'string' ? c.nome : 'Cena',
        notas: typeof c.notas === 'string' ? c.notas : '',
        notasHtml: typeof c.notasHtml === 'string' ? c.notasHtml : esc(typeof c.notas === 'string' ? c.notas : ''),
        notasMin: c.notasMin === true,
        criaturas: [],
        perigos: [],
        ambientes: normalizarAmbientes(c.ambientes),
        masmorra: (c.masmorra && typeof c.masmorra === 'object') ? c.masmorra : undefined,
      };
      normalizarMasmorra(cena);
      (Array.isArray(c.criaturas) ? c.criaturas : []).forEach(cr => {
        if (!cr || typeof cr !== 'object') return;
        cr.id = uid('cr');          // reid para nunca colidir com o que já existe
        normalizarCriatura(cr);
        cena.criaturas.push(cr);
      });
      (Array.isArray(c.perigos) ? c.perigos : []).forEach(pg => {
        if (!pg || typeof pg !== 'object') return;
        pg.id = uid('pg');          // reid para nunca colidir com o que já existe
        normalizarPerigo(pg);
        cena.perigos.push(pg);
      });
      sessao.cenas.push(cena);
    });
    return sessao;
  }

  function aoEscolherBackup(e) {
    const input = e.target;
    if (!input || input.id !== 'mzImportFile' || !input.files || !input.files.length) return;
    const arq = input.files[0];
    input.value = '';   // permite reescolher o mesmo arquivo depois

    const leitor = new FileReader();
    leitor.onload = () => {
      let parsed;
      try { parsed = JSON.parse(leitor.result); }
      catch (err) { alert('Arquivo inválido — não é um backup .json do Grifos Alados.'); return; }

      let bruto = Array.isArray(parsed) ? parsed
                : (parsed && Array.isArray(parsed.sessoes)) ? parsed.sessoes : null;
      if (!bruto) { alert('Backup sem sessões — verifique se é o arquivo .json do Bestiário.'); return; }
      if (parsed && parsed.tipo && parsed.tipo !== 'monstros') {
        alert('Este arquivo é um backup de "' + parsed.tipo + '", não do Bestiário.'); return;
      }

      const sessoes = bruto.map(_normalizarSessaoImport).filter(Boolean);
      if (!sessoes.length) { alert('Nenhuma sessão válida encontrada no arquivo.'); return; }
      abrirModalImportarBackup(sessoes);
    };
    leitor.onerror = () => alert('Não foi possível ler o arquivo.');
    leitor.readAsText(arq);
  }

  function abrirModalImportarBackup(sessoes) {
    let nc = 0, ncr = 0;
    sessoes.forEach(s => { nc += s.cenas.length; s.cenas.forEach(c => { ncr += c.criaturas.length; }); });
    const atual = _contarBestiario();

    const overlay = GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>⬆ Importar backup</span>
        <button class="ga-modal-x" data-ga-fechar title="Fechar">✕</button>
      </div>
      <p class="ga-modal-dica">O arquivo traz <strong>${sessoes.length} sessão${sessoes.length !== 1 ? 'es' : ''}</strong>,
        ${nc} cena${nc !== 1 ? 's' : ''} e ${ncr} criatura${ncr !== 1 ? 's' : ''}.
        Você tem ${atual.sessoes} sessão${atual.sessoes !== 1 ? 'es' : ''} no momento.</p>
      <div class="ga-modal-acoes">
        <button class="ga-btn-sec" data-ga-fechar>Cancelar</button>
        <button class="ga-btn-sec" data-imp-modo="adicionar">➕ Adicionar (mesclar)</button>
        <button class="ga-btn-principal" data-imp-modo="substituir">♻ Substituir tudo</button>
      </div>`);

    overlay.addEventListener('click', e => {
      const btn = e.target.closest('[data-imp-modo]');
      if (!btn) return;
      const modo = btn.dataset.impModo;
      if (modo === 'substituir') {
        if (atual.sessoes && !confirm('Isto APAGA as ' + atual.sessoes + ' sessão(es) atuais e coloca as do arquivo no lugar. Continuar?')) return;
        dados.sessoes = sessoes;
        dados.painel = dados.painel.map(() => null);   // pinos antigos não valem mais
        dados.painelAmbientes = [];                    // palco do painel zera
        dados.cenaNarrada = null;
      } else {
        dados.sessoes = dados.sessoes.concat(sessoes);
      }
      salvarAgora();
      overlay._fechar();
      render();
    });
  }

  // ── API PÚBLICA (consumida pelas abas Viagem e Consultas rápidas) ─
  // Cria uma cena de combate ligada a uma viagem, agrupada numa sessão
  // própria, e devolve onde ficou. A aba Viagem chama isto e navega para cá.
  // ═══════════════════════════════════════════════════════════════
  //  O COMPÊNDIO DE MAGIAS, EMPRESTADO (03/11/2026)
  //  O modal das 254 magias — com o montador, os aprimoramentos que
  //  somam PM e a prévia da linha — nasceu aqui, para a criatura de uma
  //  cena. Ele não tem nada de Painel de Combate: quem chama diz o nome
  //  de quem vai receber e o que fazer com a linha pronta. A oficina
  //  ⚗ Criar Ameaça usa exatamente este, e não uma cópia — assim uma
  //  correção de magia vale nos dois lugares no mesmo dia.
  //    GA_Compendio.magias('Goblin Xamã', function (linha, magia) { … })
  // ═══════════════════════════════════════════════════════════════
  window.GA_Compendio = {
    magias: function (nome, inserir) {
      abrirModalMagias({ nome: nome || 'criatura', inserir: inserir || function () {} });
    },
    fechar: fecharModalMagias,
  };

  window.GA_Monstros = {
    // Insere um NPC da biblioteca (js/npcs-data.js) na cena narrada; se
    // nenhuma cena estiver sendo narrada, agrupa numa sessão própria.
    // Usado pela sub-aba "👤 Guia de NPCs" das Consultas rápidas.
    // opcoes (opcional) = { raca, truque, deus, poder } — as mesmas
    // regras especiais do modal (raça do Guia, truque mercenário,
    // devoto + poder concedido).
    // Devolve { sessao, cena, nome, narrada } ou null.
    inserirNPC: function (chave, opcoes) {
      let si = -1, ci = -1;
      if (dados.cenaNarrada) {
        dados.sessoes.forEach((s, i) => s.cenas.forEach((c, j) => {
          if (c.id === dados.cenaNarrada) { si = i; ci = j; }
        }));
      }
      const narrada = si >= 0;
      if (!narrada) {
        const NOME = '👤 NPCs do Guia';
        let s = dados.sessoes.find(x => x.nome === NOME);
        if (!s) { s = novaSessao(dados.sessoes.length + 1); s.nome = NOME; dados.sessoes.push(s); }
        s.aberto = true;
        if (!s.cenas.length) { const c = novaCena(1); c.nome = 'Fichas avulsas'; s.cenas.push(c); }
        si = dados.sessoes.indexOf(s);
        ci = s.cenas.length - 1;
      }
      const res = inserirNPCNaCena(chave, si, ci, opcoes);
      if (!res) return null;
      return {
        sessao: dados.sessoes[si].nome,
        cena: dados.sessoes[si].cenas[ci].nome,
        nome: res.cr.nome,
        narrada: narrada,
        aplicado: res.aplicado,
      };
    },

    // Insere uma ficha de QUALQUER biblioteca (js/fichas-prontas.js) na
    // cena narrada; sem cena narrada, agrupa numa sessão própria por livro.
    // Usado pela aba "📕 Fichas Prontas".
    // opcoes (opcional) = { comuns: false } para não anexar o quadro de
    // habilidades comuns do grupo; para o livro 'npcs' valem também as
    // regras especiais { raca, truque, deus, poder }.
    // Devolve { sessao, cena, nome, narrada, aplicado, papelDoLivro } ou null.
    inserirFichaPronta: function (livroChave, chave, opcoes) {
      if (livroChave === 'npcs') {
        const r = this.inserirNPC(chave, opcoes);
        return r ? Object.assign(r, { papelDoLivro: true }) : null;
      }
      const B = _bibl();
      const ref = B && B.ficha(livroChave, chave);
      if (!ref) return null;

      let si = -1, ci = -1;
      if (dados.cenaNarrada) {
        dados.sessoes.forEach((s, i) => s.cenas.forEach((c, j) => {
          if (c.id === dados.cenaNarrada) { si = i; ci = j; }
        }));
      }
      const narrada = si >= 0;
      if (!narrada) {
        const NOME = '📕 ' + (ref.livro.curto || 'Fichas prontas');
        let s = dados.sessoes.find(x => x.nome === NOME);
        if (!s) { s = novaSessao(dados.sessoes.length + 1); s.nome = NOME; dados.sessoes.push(s); }
        s.aberto = true;
        if (!s.cenas.length) { const c = novaCena(1); c.nome = 'Fichas avulsas'; s.cenas.push(c); }
        si = dados.sessoes.indexOf(s);
        ci = s.cenas.length - 1;
      }
      const res = inserirFichaNaCena(livroChave, chave, si, ci, opcoes);
      if (!res) return null;
      return {
        sessao: dados.sessoes[si].nome,
        cena: dados.sessoes[si].cenas[ci].nome,
        nome: res.cr.nome,
        narrada: narrada,
        aplicado: res.aplicado,
        papelDoLivro: res.papelDoLivro,
      };
    },

    // Insere uma ficha vinda de TEXTO (formato do livro) na cena narrada;
    // sem cena narrada, agrupa numa sessão própria. Passa pelo mesmo
    // parser do "📋 Importar do livro". Usado pela aba "⚗ Criar Ameaça",
    // que monta o statblock e manda a criatura pronta para cá.
    // opcoes = { papel, sessao } (ambos opcionais).
    // Devolve { sessao, cena, nome, narrada } ou null.
    inserirFichaTexto: function (texto, opcoes) {
      opcoes = opcoes || {};
      const r = parsearFicha(texto);
      if (!r || !r.cr) return null;
      const cr = r.cr;
      if (['solo', 'lacaio', 'especial'].indexOf(opcoes.papel) >= 0) cr.papel = opcoes.papel;
      normalizarCriatura(cr);

      let si = -1, ci = -1;
      if (dados.cenaNarrada) {
        dados.sessoes.forEach((s, i) => s.cenas.forEach((c, j) => {
          if (c.id === dados.cenaNarrada) { si = i; ci = j; }
        }));
      }
      const narrada = si >= 0;
      if (!narrada) {
        const NOME = opcoes.sessao || '⚗ Ameaças criadas';
        let s = dados.sessoes.find(x => x.nome === NOME);
        if (!s) { s = novaSessao(dados.sessoes.length + 1); s.nome = NOME; dados.sessoes.push(s); }
        s.aberto = true;
        if (!s.cenas.length) { const c = novaCena(1); c.nome = 'Fichas avulsas'; s.cenas.push(c); }
        si = dados.sessoes.indexOf(s);
        ci = s.cenas.length - 1;
      }
      const cena = dados.sessoes[si].cenas[ci];
      cr.nome = _nomeUnicoNaCena(cena, cr.nome || 'Ameaça');
      cr.aberto = false;
      cena.criaturas.push(cr);
      salvarAgora();
      render();
      return {
        sessao: dados.sessoes[si].nome,
        cena: cena.nome,
        nome: cr.nome,
        narrada: narrada,
      };
    },

    criarCombateViagem: function (nomeViagem, evento, viagemId) {
      const NOME = '🐎 Combates de Viagem';
      let s = dados.sessoes.find(x => x.nome === NOME);
      if (!s) { s = novaSessao(dados.sessoes.length + 1); s.nome = NOME; dados.sessoes.push(s); }
      s.aberto = true;
      const c = novaCena(s.cenas.length + 1);
      c.nome = (nomeViagem || 'Viagem') + (evento ? ' — ' + evento : '');
      c.aberto = true;
      s.cenas.push(c);
      dados.modoPainel = false;        // volta à lista para popular a nova cena
      dados.cenaNarrada = c.id;        // a cena recém-criada vira a "narrada"
      dados.combateViagem = true;      // liga a faixa de regras de combate em viagem
      dados.combateViagemId = viagemId || null;   // veículo desta viagem no painel
      salvarAgora();
      render();
      return { sessao: NOME, cena: c.nome };
    },

    // Lê uma ficha no formato do livro e devolve { cr, avisos } SEM inserir
    // nada na aba. É o mesmo parser do "📋 Importar do livro", emprestado à
    // aba "⚗ Criar Ameaça", que precisa ler a criatura-base de "Como
    // Modificar Criaturas" e "Como Criar Bandos" (Ameaças de Arton, p. 387).
    // Sem isto, aquela aba teria um segundo parser de statblock para manter.
    lerFicha: function (texto) { return parsearFicha(texto); }
  };

  // Trocar a campanha de uma sessão pelo seletor do cabeçalho.
  function aoTrocarCampanhaDaSessao(e) {
    const sel = e.target.closest('select[data-campo="mesa-sessao"]');
    if (!sel) return;
    const s = dados.sessoes[parseInt(sel.dataset.s, 10)];
    if (!s) return;
    //  '*' é o "sem campanha (vale em todas)" de uma sessão que veio de
    //  campanha encerrada; qualquer escolha aqui é do mestre e tira a marca
    s.mesa = sel.value === '*' ? '' : (sel.value || '');
    if (sel.value) delete s.encerrada;
    salvar(); render();
  }

  // ── O QUE A INICIATIVA PERGUNTA AO COMBATE ───────────────────────
  //  A lista de iniciativa (js/iniciativa.js) monta-se com as criaturas
  //  da cena que o mestre está narrando. Daqui sai o MÍNIMO: o nome e o
  //  modificador de Iniciativa de cada uma. PV, defesa, condições e o
  //  resto da ficha não passam por aqui — os jogadores veem essa lista.
  //
  //  A TRAVA DE CAMPANHA (14/10/2026): `cenaNarrada` é um ponteiro ÚNICO
  //  e GLOBAL — vale para todas as sessões, de todas as campanhas, deste
  //  navegador. Sem isto, a última cena narrada numa mesa (ex.: Penitência
  //  de Azgher) ficava valendo mesmo depois de conectar em OUTRA (Nuevo
  //  Sol) e montar o combate ali: a criatura errada entrava na iniciativa
  //  AO VIVO, na tela dos jogadores, sem aviso nenhum — bug real, relatado
  //  por ele em 17/10/2026. Agora só entram cenas de sessões desta mesma
  //  campanha conectada (`s.mesa === conectada`) ou sem campanha marcada
  //  (`s.mesa === ''`, o legado); uma cena de OUTRA campanha é descartada
  //  e vira aviso, nunca silêncio. Fora de mesa (bancada local) não há o
  //  que travar, e vale a aba aberta aqui (`sessoesVisiveis`), como antes.
  //  Extraído p/ `refCenaCompativel()` em 17/10/2026, porque o "📌 fixar
  //  toda a cena no painel" (mais abaixo) precisa da MESMA trava — sem
  //  compartilhar, bastaria um dos dois esquecer de travar pra o bug de
  //  campanha cruzada voltar por uma porta diferente.
  function refCenaCompativel() {
    const conectada = (window.GA_Mesa && window.GA_Mesa.mesaId()) || '';
    //  Sessão de campanha ENCERRADA (09/12/2026) não serve a mesa nenhuma:
    //  ela volta para "Sem campanha", e sem a marca `encerrada` as criaturas
    //  da campanha que acabou entravam na iniciativa da seguinte.
    function compativel(s) { return !conectada || s.mesa === conectada || (!s.mesa && !s.encerrada); }

    let ref = cenaNarradaRef();
    let foraDaCampanha = false;
    //  DE ONDE ELA ERA, para o aviso poder dizer. Sem isto a iniciativa
    //  só sabia "não é desta campanha" — e quem está perdido entre três
    //  mesas precisa é do NOME da campanha certa para onde ir.
    let largada = null;
    if (ref && !compativel(dados.sessoes[ref.si])) {
      foraDaCampanha = true;   // a cena "narrada" é de outra campanha — ignora
      const s = dados.sessoes[ref.si];
      const c = s && s.cenas[ref.ci];
      largada = { mesa: (s && s.mesa) || '', encerrada: (s && !s.mesa && s.encerrada) || '', cena: (c && c.nome) || 'Cena',
                  criaturas: ((c && c.criaturas) || []).length,
                  // a campanha é da SESSÃO, não da cena — então trazer a
                  // cena é trazer a sessão inteira, e o aviso tem de
                  // dizer isso com o nome e o tamanho dela
                  sessaoId: (s && s.id) || '', sessao: (s && s.nome) || 'Sessão',
                  cenas: ((s && s.cenas) || []).length };
      ref = null;
    }
    if (!ref) {
      // ninguém narrando (ou era de outra campanha): a primeira cena com
      // conteúdo, só entre sessões compatíveis com a campanha conectada
      const candidatas = conectada
        ? dados.sessoes.map((s, si) => ({ s: s, si: si })).filter(v => compativel(v.s))
        : sessoesVisiveis();
      for (let i = 0; i < candidatas.length; i++) {
        if (candidatas[i].s.cenas.length) { ref = { si: candidatas[i].si, ci: 0 }; break; }
      }
    }
    return { ref: ref, foraDaCampanha: foraDaCampanha, largada: largada };
  }
  function cenaParaIniciativa() {
    const r = refCenaCompativel();
    const ref = r.ref, foraDaCampanha = r.foraDaCampanha;
    //  O que a iniciativa recebe quando não há cena que sirva. O
    //  `largada` conta de onde era a cena descartada — ver o aviso do
    //  js/iniciativa.js, que desde 02/11/2026 nunca cala.
    const nada = { nome: null, criaturas: [], foraDaCampanha: foraDaCampanha, largada: r.largada || null };
    if (!ref) return foraDaCampanha ? nada : null;
    const c = dados.sessoes[ref.si].cenas[ref.ci];
    if (!c) return foraDaCampanha ? nada : null;
    const fixadas = criaturasFixadas();
    const doPainel = fixadas.length > 0;
    return {
      nome: c.nome || 'Cena',
      doPainel: doPainel,
      foraDaCampanha: false,
      largada: null,
      criaturas: (doPainel ? fixadas : (c.criaturas || [])).map(cr => ({
        //  o id vai junto para a linha da iniciativa saber QUAL criatura ela é
        //  (o 🦉 Owlbear põe a auréola no token ligado a ela)
        id: cr.id,
        nome: cr.nome || '(criatura sem nome)',
        // o modificador de Iniciativa da ficha; em T20 ele é o valor de
        // Destreza da criatura, então serve também de desempate
        mod: parseInt(((cr.stats || {}).iniciativa || {}).padrao, 10) || 0,
      })),
    };
  }
  //  SÓ QUEM ESTÁ NO PAINEL (26/11/2026). Pedido dele: a cena tem várias
  //  criaturas, mas nem todas entram na luta — e o PNJ aliado criado na
  //  hora também tem de entrar. Então: havendo criatura fixada (◫) no
  //  Painel de combate, a iniciativa monta com AS FIXADAS (de qualquer
  //  cena desta campanha). Painel vazio = a cena inteira, como antes.
  function criaturasFixadas() {
    const conectada = (window.GA_Mesa && window.GA_Mesa.mesaId()) || '';
    const fixadas = [];
    (dados.painel || []).forEach(id => {
      if (!id) return;
      dados.sessoes.forEach(s => {
        if (conectada && (s.mesa ? s.mesa !== conectada : s.encerrada)) return;
        (s.cenas || []).forEach(cn => {
          const cr = (cn.criaturas || []).find(x => x.id === id);
          if (cr && fixadas.indexOf(cr) < 0) fixadas.push(cr);
        });
      });
    });
    return fixadas;
  }

  //  ── 🦉 AS CRIATURAS DA LUTA, PARA O OWLBEAR (01/12/2026) ────────
  //  As MESMAS que a iniciativa monta (as fixadas no Painel, ou a cena
  //  inteira), com os números de combate: PV, condições, deslocamento e se
  //  morreu. E a porta para o mestre mexer nelas de dentro do Owlbear —
  //  dano, cura, condição — pelos mesmos caminhos dos botões da ficha
  //  (histórico de jogo, imunidade que barra condição, salvar).
  function criaturasDaLuta() {
    const fixadas = criaturasFixadas();
    if (fixadas.length) return fixadas;
    const r = refCenaCompativel();
    const c = r.ref && dados.sessoes[r.ref.si] && dados.sessoes[r.ref.si].cenas[r.ref.ci];
    return (c && c.criaturas) || [];
  }
  function metrosDe(txt) {
    const m = String(txt == null ? '' : txt).match(/([0-9]+(?:[.,][0-9]+)?)/);
    return m ? Number(m[1].replace(',', '.')) : null;
  }
  //  "45", "-3", "45 (6d10+12)" → o número do começo; vazio → nada
  function numeroDoPv(v) { const m = String(v == null ? '' : v).trim().match(/^[-−]?[0-9]+/); return m ? Number(m[0].replace('−', '-')) : null; }
  //  Em que sessão a criatura mora (as regras da mesa são da campanha dela)
  function sessaoDaCriatura(id) {
    for (let si = 0; si < dados.sessoes.length; si++) {
      if ((dados.sessoes[si].cenas || []).some(c => (c.criaturas || []).some(x => x.id === id))) return si;
    }
    return -1;
  }
  // ── ✨ AS ÁREAS DA CRIATURA PARA O OWLBEAR (04/12/2026, pedido dele) ──
  //  Cada linha de habilidade (e de magia) do bloco que tenha uma área do
  //  livro — cone, linha, esfera, cubo, quadrado ou "todas as criaturas em
  //  alcance curto" — vira um item da lista da vez da criatura no Owlbear:
  //  a forma, o dano, o teste com a CD, o alcance, a duração e o PM.
  //  O texto do livro manda; o que não dá para ler fica fora (mira à mão).
  const ALC_M = { curto: 9, 'médio': 30, medio: 30, longo: 90 };
  function textoDasLinhas(html) {
    //  sem DOM (roda também nos testes): tira as marcas e desfaz as entidades comuns
    const t = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:div|p|li)>/gi, '\n').replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    return t.split(/\n+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  //  O nome, o parêntese e o texto de uma linha. Sem parêntese nem ponto depois
  //  do nome (o PDF perde o ponto), o nome são as palavras com maiúscula do começo.
  //  null: a linha não abre habilidade nenhuma
  function partesDaLinha(s) {
    const cab = /^([^(.]{2,50}?)\s*\(([^)]*)\)\s*(.*)$/.exec(s), ponto = /^([^.(]{2,50})\.\s+(.+)$/.exec(s);
    if (cab && cab[3].replace(/[.\s]/g, '')) return { n: cab[1].trim(), m: cab[2].trim(), t: cab[3].trim() };
    if (ponto) return { n: ponto[1].trim(), m: '', t: ponto[2].trim() };
    const nm = nomeSemPonto(s);
    return nm ? { n: nm.replace(/:$/, ''), m: '', t: s.slice(nm.length).trim() } : null;
  }
  //  🎯 A ÁREA DITA NO TEXTO (refeita em 17/12/2026, pedido dele: "quero que em
  //  TODAS as fichas do livro tenham o botão de mirar"). Das 680 fichas, 349 linhas
  //  com cara de área não eram lidas: "em um raio de 6m", "cubo de 9m", a aura de
  //  30m, as criaturas adjacentes, o alcance longo e os nomes sem ponto do PDF.
  //  Devolve { a, al, bo }: `bo` = medida a partir da BORDA de quem usa (alcance e
  //  adjacente contam do espaço da criatura, não do meio dela).
  const GENTE = '(?:(?:criaturas(?: e objetos)?|inimigos|aliados|seres|alvos|personagens|participantes|subordinados|animais|humanoides|oponentes|orcs|goblins)'
    + '|(?:cada|qualquer|tod[ao]|uma) (?:outr[ao] )?(?:criatura|inimigo|aliado|ser|alvo|personagem|animal|humanoide|oponente))';
  const RE_ADJ = new RegExp('\\b' + GENTE + '(?: e objetos)?[^.;]{0,30}?\\badjacentes?\\b', 'i');
  const RE_ATE = new RegExp('\\b' + GENTE + '\\b[^.;]{0,25}?\\ba (?:at[ée] )?(\\d+(?:,\\d+)?)\\s*m\\b', 'i');
  const RE_NO_ALCANCE = new RegExp('\\b' + GENTE + '\\b[^.;]{0,60}?\\bem alcance (curto|m[eé]dio|longo)\\b', 'i');
  //  "uma criatura em alcance médio" é um alvo só; "uma criatura que comece seu
  //  turno em alcance curto" é a área de quem está perto
  const UM_ALVO = /\b(?:uma?|outra?|at[ée] \S+|\d+|duas|dois|tr[êe]s|quatro|cinco|seis|oito|dez|essa|esta|cada um d[ao]s) (?:[úu]nic[ao] |outras? )?(?:criaturas?|alvos?|inimigos?|aliados?|seres?|anima(?:l|is)|humanoides?|personage(?:m|ns)|oponentes?)\b(?! que (?:comec|inici|entr|termin|est))/i;
  const ATINGE = /\b(?:sofrem?|perdem?|recebem?|ganham?|curam?|recuperam?|caus(?:a|am|ando)|deixa(?:m|ndo)?|afeta(?:m|ndo)?|fi(?:ca|cam|que|quem)|(?:s[ãa]o|[ée]) (?:empurrad|puxad|arremessad|lan[çc]ad|expost)[ao]s?|deve(?:m)? (?:fazer|passar))\b/i;
  //  a primeira vez que o texto fala de um GRUPO (e não de um alvo só)
  function primeiroGrupo(re, t) {
    const g = new RegExp(re.source, 'gi');
    let x;
    while ((x = g.exec(t))) {
      if (!UM_ALVO.test(t.slice(Math.max(0, x.index - 14), x.index + x[0].length)) && !/\bentre criaturas\b/i.test(t.slice(Math.max(0, x.index - 8), x.index + 12))) return x;
      g.lastIndex = x.index + 4;
    }
    return null;
  }
  //  🎯 QUANTOS ALVOS (17/12/2026) a que não é de área pega, e de que distância:
  //  "até 10 criaturas em alcance médio", "uma criatura adjacente", "dois alvos a
  //  até 3m". A que vem com o golpe ("Se acertar, a vítima…") não tem alcance
  //  próprio. Devolve { n (0 = quantas quiser), m } ou null.
  const QUANTOS = { um: 1, uma: 1, outro: 1, outra: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
  const RE_ONDE = '[^.;]{0,70}?\\b(?:em alcance (curto|m[eé]dio|longo)|adjacentes?|a at[ée] (\\d+(?:,\\d+)?)\\s*m)\\b';
  const RE_ALVOS = new RegExp('(?:\\bat[ée] )?\\b(uma?|outr[ao]|dois|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|\\d+)(?: outr[ao]s?| [úu]nic[ao])? (?:criaturas?|alvos?|inimigos?|aliados?|seres?|anima(?:l|is)|humanoides?|personage(?:m|ns)|oponentes?|objeto|pessoas?)\\b' + RE_ONDE, 'i');
  const RE_ENTRE = new RegExp('\\bentre criaturas\\b' + RE_ONDE, 'i');
  function alvosDoTexto(t) {
    const s = String(t || ''), x = RE_ALVOS.exec(s), y = x ? null : RE_ENTRE.exec(s);
    if (!x && !y) return null;
    const al = x ? x[2] : y[1], m = x ? x[3] : y[2];
    return { n: x ? QUANTOS[x[1].toLowerCase()] || Math.min(20, Number(x[1]) || 1) : 0, m: al ? ALC_M[al.toLowerCase()] : m ? Number(m.replace(',', '.')) : 1.5 };
  }
  //  A habilidade cuja linha só diz o teste ("Aura Aterradora Vontade CD 31
  //  evita."): o efeito está no quadro do GRUPO. A dos dragões, Tormenta20 p. 311
  //  (quem começa o turno em alcance longo fica abalado até o fim da cena; com até
  //  4 níveis, apavorado); o Mau Cheiro dos trogs, Ameaças de Arton p. 39 (alcance
  //  curto, enjoado por 1d6 rodadas).
  const QUADROS = { 'aura aterradora': { m: 90, cs: [{ c: 'Abalado', t: 'cena' }], ate4: 'Apavorado' }, 'mau cheiro': { m: 9, cs: [{ c: 'Enjoado', t: '1d6' }] } };
  function quadroDoGrupo(nome, t) {
    const k = String(nome || '').replace(/^✦\s*/, '').trim().toLowerCase(), q = Object.prototype.hasOwnProperty.call(QUADROS, k) ? QUADROS[k] : null;
    return q && !/\bem alcance\b|\d\s*m de raio/i.test(t) ? q : null;
  }
  function areaDoTexto(nome, corpo) {
    const t = String(corpo || ''), num = v => String(v).replace(',', '.'), qd = quadroDoGrupo(nome, t);
    if (qd) return { a: 'esfera com ' + qd.m + 'm de raio centrada em você', al: 'pessoal', bo: 1 };
    //  um muro não é área de efeito; a Visão Mística só enxerga
    if (/\bmuralha\b|^✦?\s*vis[ãa]o m[íi]stica\b/i.test(nome)) return null;
    const fraseDe = i => {
      const a = Math.max(t.lastIndexOf('. ', i), t.lastIndexOf('; ', i)) + 1, fim = t.slice(i).search(/[.;](?:\s|$)/);
      return t.slice(a, fim < 0 ? t.length : i + fim);
    };
    const alcance = i => {
      const f = fraseDe(i), emX = s => (/\bem alcance (curto|m[eé]dio|longo)\b/i.exec(s) || [])[1];
      if (/\b(?:aura|emana|emite|exala|irradia|ao (?:seu )?redor|em volta)\b/i.test(f) && !/\bredor d[ao] alvo\b/i.test(f)) return 'pessoal';
      const x = emX(f) || emX(t);
      return x ? x.toLowerCase().replace('medio', 'médio') : /\bd[ao] alvo\b|\bimpacto\b/i.test(f) ? '' : null;
    };
    let x;
    if ((x = /\bcones?\b[^.;]{0,25}?\b(?:de|com) (\d+(?:,\d+)?)\s*m\b/i.exec(t))) return { a: 'cone de ' + num(x[1]) + 'm', al: 'pessoal' };
    if ((x = /\blinha\b[^.;]{0,20}?\b(?:de|com) (\d+(?:,\d+)?)\s*m\b/i.exec(t))) return { a: 'linha de ' + num(x[1]) + 'm', al: 'pessoal' };
    //  "em uma linha com alcance médio" (o Relâmpago das criaturas): a linha vai até o alcance
    if ((x = /\blinha (?:com|de|em) alcance (curto|m[eé]dio|longo)\b/i.exec(t))) return { a: 'linha de ' + ALC_M[x[1].toLowerCase()] + 'm', al: 'pessoal' };
    if ((x = /\b(?:cubos?|quadrados?)\b[^.;]{0,30}?\b(?:de|com) (\d+(?:,\d+)?)\s*m\b/i.exec(t))) return { a: 'quadrado de ' + num(x[1]) + 'm de lado', al: alcance(x.index) || '' };
    if ((x = /(\d+(?:,\d+)?)\s*m\s+de\s+raio\b|\braio\s+de\s+(\d+(?:,\d+)?)\s*m\b/i.exec(t))) {
      const al = alcance(x.index);
      //  "em um raio de 9m", sem dizer de onde: é em volta de quem usa
      return { a: 'esfera com ' + num(x[1] || x[2]) + 'm de raio', al: al == null ? (x[2] ? 'pessoal' : '') : al };
    }
    //  ("á" não é letra para o \b do JavaScript: a "área de 3m" nunca casava)
    if ((x = /ocupa uma [áa]rea de (\d+(?:,\d+)?)\s*m\b/i.exec(t))) return { a: 'quadrado de ' + num(x[1]) + 'm de lado', al: alcance(x.index) || '' };
    if ((x = /(?:\b(?:esfera|explos[aã]o|nuvem|cilindro|c[ií]rculo|domo|aura)|[áa]rea)\b[^.;]{0,30}?(\d+(?:,\d+)?)\s*m\b/i.exec(t))) return { a: 'esfera com ' + num(x[1]) + 'm de raio', al: alcance(x.index) || '' };
    //  as que só dizem QUEM pega: precisam fazer alguma coisa com eles
    if (!ATINGE.test(t)) return null;
    const gr = [[RE_ATE, y => num(y[1])], [RE_NO_ALCANCE, y => ALC_M[y[1].toLowerCase()]], [RE_ADJ, () => '1.5']]
      .map(g => ({ x: primeiroGrupo(g[0], t), m: g[1] })).filter(g => g.x).sort((p, q) => p.x.index - q.x.index)[0];
    if (!gr) return null;
    //  "a todas as criaturas em alcance curto dele": em volta do ALVO (o alcance é o dele)
    const i = gr.x.index, fim = i + gr.x[0].length, noAlvo = /^\s*(?:a |ao |d)(?:ele|ela|[ao] alvo|[ao] criatura|alvo)\b/i.test(t.slice(fim)) || /\bd[ao] alvo\b/i.test(fraseDe(i));
    const lado = { a: 'esfera com ' + gr.m(gr.x) + 'm de raio', al: 'pessoal', bo: 1 };
    if (!noAlvo) { lado.a += ' centrada em você'; return lado; }
    const y = /\bem alcance (curto|m[eé]dio|longo)\b/i.exec(t.slice(0, i));
    return { a: lado.a, al: y ? y[1].toLowerCase().replace('medio', 'médio') : '' };
  }
  //  `magia`/`cabMag`: a linha é do bloco das magias (a CD dela é a do cabeçalho)
  function areaDaLinha(linha, magia, cabMag, mae) {
    const p = partesDaLinha(String(linha || '').replace(/^[•·\-–]\s*/, ''));
    if (!p) return null;
    const nome = p.n, meta = p.m, corpo = p.t;
    let ar = areaDoTexto(nome, corpo), es = 0;
    if (!ar) {
      //  sem área, mas com alvo a distância: o mapa mostra o alcance e o mestre
      //  marca quem é (`es`: até quantos)
      const av = alvosDoTexto(corpo);
      if (!av) return null;
      es = av.n || 20;
      ar = { a: 'esfera com ' + av.m + 'm de raio centrada em você', al: 'pessoal', bo: 1 };
    }
    const o = { n: nome.slice(0, 60), a: ar.a, al: ar.al };
    if (ar.bo) o.bo = 1;
    const dn = danoDoTexto(corpo);
    if (dn.d) { o.d = dn.d; if (dn.ti) o.ti = dn.ti; } else if (dn.cu) o.cu = dn.cu;
    const te = testeDaHabilidade({ n: nome, t: corpo, mg: !!magia }, cabMag, mae || '', !!magia);
    if (te) {
      //  (12/12/2026, da mesa dele) a frase do teste vai por extenso ("Reflexos
      //  reduz à metade e evita a condição") com a CD; a CONDIÇÃO de quem falha só
      //  vai quando a frase fala dela: "reduz à metade" sozinho é do dano, e a
      //  condição do texto pode ser de outro (o corcel que fica imóvel e explode)
      o.r = ({ reflexos: 'Reflexos', fortitude: 'Fortitude', vontade: 'Vontade' }[te.s] + ' ' + (te.r || '')).trim().slice(0, 60);
      if (te.cd) o.cd = te.cd;
      if (te.co && /\b(?:evita|anula|nega|(?:reduz|muda|diminui) (?:para|a dura[çc][ãa]o|de|o dano|a condi))/.test(te.r || '')) o.co = te.co;
      if (te.cp) o.cp = te.cp;
    } else {
      //  sem teste nenhum, a condição pega quem está dentro ("criaturas dentro da
      //  nuvem ficam ofuscadas e surdas")
      const co = condicaoSemTeste(corpo);
      if (co) o.co = co;
    }
    if (es) {
      if (!o.d && !o.co && !o.cu) return null;      // nada que o mapa aplique
      o.es = es;
    } else {
      const lq = ladoDoEfeito(quemPega(corpo), corpo, !!te, o);
      if (lq && (o.d || o.co || o.cu)) o.lq = lq;
    }
    const pm = /(\d+)\s*PM\b/i.exec(meta);
    if (pm) o.pm = Number(pm[1]);
    if (/sustentad/i.test(meta)) o.du = 'sustentada';
    else if (/at[eé] o fim da cena/i.test(corpo)) o.du = 'cena';
    //  a ÁREA que fica ("a nuvem permanece por 3 rodadas"), não a condição que ela põe
    else { const r = /\b(?:permanec|persist|dur)[a-zà-ú]*\b[^.;]{0,25}?\bpor (\d+) rodadas\b/i.exec(corpo); if (r) o.du = r[1] + ' rodadas'; }
    return o;
  }
  //  o lado que a frase diz pode ser o do bônus ("aliados na área recebem +10 na
  //  Defesa… cada inimigo que entra fica lento, Von evita"): quem faz o teste é o
  //  inimigo, e quem cura ("criaturas escolhidas curam") é o aliado
  function ladoDoEfeito(lq, t, temTeste, o) {
    if (o.cu && !o.d && !o.co) return lq === 'inimigos' ? 'aliados' : lq;
    return temTeste && lq === 'aliados' ? (/\binimig/i.test(t) ? 'inimigos' : '') : lq;
  }
  //  "todos os inimigos que entrem na aura" / "aliados nessa área curam": de que
  //  lado é quem a área pega ('' = todo mundo dentro)
  function quemPega(t) {
    const s = String(t || '');
    if (/\b(?:todas? as|outras|as|qualquer|cada) criaturas?\b|\bcriaturas (?:na|nessa|nesta|dentro|em|a)\b/i.test(s)) return /\bcriaturas? (?:escolhidas?|[àa] (?:sua )?escolha)\b/i.test(s) ? 'inimigos' : '';
    if (/\binimigos\b/i.test(s) && !/\baliados\b[^.;]*\b(?:sofrem|perdem)\b/i.test(s)) return /\baliados\b[^.;]*\b(?:curam|recebem|recuperam|ganham)\b/i.test(s) && !/\binimigos\b[^.;]*\b(?:sofrem|perdem|ficam)\b/i.test(s) ? 'aliados' : 'inimigos';
    if (/\baliados\b[^.;]*\b(?:curam|recebem|recuperam|ganham)\b/i.test(s)) return 'aliados';
    return /\bcriaturas (?:escolhidas|[àa] (?:sua )?escolha)\b/i.test(s) ? 'inimigos' : '';
  }
  //  💥 O NÚMERO DO TEXTO (17/12/2026): o primeiro dano ("6d6+5 pontos de dano de
  //  fogo", "300 pontos de dano", "perdem 4d6 PV"), com o que vem colado nele
  //  ("mais 6d6 pontos de dano de luz" = outra parte, de outro tipo), ou a cura.
  //  O "+2d6 pontos de dano" é bônus de ataque, não é dano de ninguém; e "curam
  //  6d8+6 pontos de vida" saía como perda de vida.
  //  Devolve { d, ti, p, cu }: d soma as partes; p = [{ d, ti }] quando há mais de uma.
  const RE_NUMERO = /(\+\s*)?(\d+d\d+(?:\s*[+−-]\s*\d+)?|\d{1,4})\s+(?:pontos\s+de\s+(dano|vida)\b(?:\s+de\s+([a-zà-ú]+(?:\s+vermelha)?))?|(PV)\b(?!\s+tempor)|(ácido|corte|eletricidade|essência|fogo|frio|impacto|luz|perfuração|psíquico|trevas)\b)/gi;
  function danoDoTexto(t) {
    const s = String(t || ''), o = numerosDoTexto(s, true), q = o.d || o.cu ? o : numerosDoTexto(s, false);
    const pm = /(?:\bperd[a-zà-ú]+\s+|^)(\d+d\d+(?:\s*\+\s*\d+)?)\s+PM\b(?!\s+tempor)/i.exec(s);
    if (pm) q.pm = pm[1].replace(/\s+/g, '');      // a Insanidade da Tormenta: quem falha perde PM
    return q;
  }
  function numerosDoTexto(s, soDado) {
    const junto = v => v.replace(/\s+/g, '').replace('−', '-'), o = {};
    RE_NUMERO.lastIndex = 0;
    let x;
    while ((x = RE_NUMERO.exec(s))) {
      const antes = s.slice(Math.max(0, x.index - 60), x.index), vida = !!(x[5] || /vida/i.test(x[3] || '')), dado = /d/i.test(x[2]);
      if (soDado ? !dado : dado || !/\b(?:sofrem?|causa(?:m|ndo)?|perdem?|curam?|recuperam?)\s+(?:a ele |ao alvo )?$/i.test(antes)) continue;
      if (x[1] || /\b(?:redu[çc][ãa]o de|RD|abaixo de|menos de|mais de|com|a cada|para cada|de seus|reduzid[ao]s? a|at[ée] um (?:limite )?m[áa]ximo de|limite de)\s*$/i.test(antes)) continue;
      const cura = vida && /\b(?:cura(?:m|r|ndo)?|recupera(?:m|r|ndo)?|restaura(?:m|r)?|ganham?|recebem?|regeneram?)\b[^.;]{0,40}$/i.test(antes);
      if (cura) { if (!o.cu && !o.d) o.cu = junto(x[2]); continue; }
      //  "perde 10 PV" conta; "com 100 PV" e "tem 20 pontos de vida" não
      if (vida && !/(?:^|\b(?:perd|sofr|drena|causa|tira|sug)[a-zà-ú]*\b[^.;]{0,40})$/i.test(antes)) continue;
      const tipoDe = y => { const k = String(y || '').toLowerCase(); return TIPOS_DO_DANO.indexOf(k) >= 0 ? k : ''; };
      o.d = junto(x[2]);
      o.ti = vida ? 'perda de vida' : tipoDe(x[4] || x[6]);
      if (!o.ti) { const m = /^\s*(?:pontos de dano)?,?\s*metade (?:de )?([a-zà-ú]+) e (?:a outra )?metade (?:de )?([a-zà-ú]+)/i.exec(s.slice(RE_NUMERO.lastIndex)); if (m && tipoDe(m[1])) { o.ti = tipoDe(m[1]); if (tipoDe(m[2])) o.tx = tipoDe(m[1]) + ' e ' + tipoDe(m[2]); } }
      const partes = [{ d: o.d, ti: o.ti }];
      let resto = s.slice(RE_NUMERO.lastIndex), y;
      while (partes.length < 4 && (y = /^\s*(?:,|,?\s*mais|\be\b|\s)\s*(?:mais\s+)?(\d+d\d+(?:\s*[+−-]\s*\d+)?)\s+(?:pontos\s+de\s+dano\s+)?(?:de\s+)?([a-zà-ú]+)/i.exec(resto)) && tipoDe(y[2])) {
        partes.push({ d: junto(y[1]), ti: tipoDe(y[2]) });
        resto = resto.slice(y[0].length);
      }
      if (partes.length > 1) { o.d = partes.map(q => q.d).join('+'); o.p = partes; }
      break;
    }
    if (!o.ti) delete o.ti;
    return o;
  }
  //  🎯 O TESTE QUE A HABILIDADE PEDE (37b, 11/12/2026): para o painel da vez
  //  abrir o 🎯 Controlador já preenchido. Medido nas 571 fichas prontas: 598
  //  das 2.137 habilidades pedem teste, em quatro formas — "(Ref CD 22 reduz à
  //  metade)"; o teste no meio de um parêntese maior ("…; Fort CD 26 evita)");
  //  "teste de Vontade (CD 29)" ou "Vontade CD 31" soltos; e a magia sem CD na
  //  linha, que usa a da linha que abre a lista ou a do cabeçalho ("CD 26, 28
  //  para necromancia*" dá a segunda às magias com *). Só 2 ficam sem CD (a do
  //  efeito de clima, que o mestre escreve). Sem CD e sem "evita/metade" não é
  //  teste: "+2 em Reflexos, Fortitude e Vontade" e a Evasão (que só DESCREVE
  //  um teste) ficam de fora. Devolve { s, cd, c, r?, d?, ti?, co? } ou null —
  //  s: o teste; c: o que passar faz ('metade' | 'evita' | ''); r: a frase do
  //  livro sobre isso; d/ti: o primeiro dano do texto; co: a primeira condição
  //  de quem falha. É sugestão: quem confere é o mestre.
  const CONDICAO_DO_TEXTO = [['abalad', 'Abalado'], ['agarrad', 'Agarrado'], ['alquebrad', 'Alquebrado'], ['apavorad', 'Apavorado'],
    ['atordoad', 'Atordoado'], ['ca[íi]d', 'Caído'], ['ceg[ao]', 'Cego'], ['confus', 'Confuso'], ['debilitad', 'Debilitado'],
    ['desprevenid', 'Desprevenido'], ['doente', 'Doente'], ['em chamas', 'Em Chamas'], ['enfeiti[çc]ad', 'Enfeitiçado'],
    ['enjoad', 'Enjoado'], ['enredad', 'Enredado'], ['envenenad', 'Envenenado'], ['esmorecid', 'Esmorecido'], ['exaust', 'Exausto'],
    ['fascinad', 'Fascinado'], ['fatigad', 'Fatigado'], ['frac[ao]', 'Fraco'], ['frustrad', 'Frustrado'], ['im[óo]ve', 'Imóvel'],
    ['inconscient', 'Inconsciente'], ['indefes', 'Indefeso'], ['lent[ao]', 'Lento'], ['ofuscad', 'Ofuscado'], ['paralisad', 'Paralisado'],
    ['pasm[ao]', 'Pasmo'], ['petrificad', 'Petrificado'], ['sangrando', 'Sangrando'], ['surd[ao]', 'Surdo'], ['vulner[áa]ve', 'Vulnerável']];
  const RE_CONDICAO = new RegExp('\\bfi(?:ca|cam|que|quem|car)\\s+(?:[a-zà-ú]+\\s+){0,2}?(' + CONDICAO_DO_TEXTO.map(x => x[0]).join('|') + ')', 'i');
  const TIPOS_DO_DANO = ['ácido', 'corte', 'eletricidade', 'essência', 'fogo', 'frio', 'impacto', 'luz', 'perfuração', 'psíquico', 'trevas'];
  //  🌀 AS CONDIÇÕES DE UMA FRASE (17/12/2026): a primeira e as coladas nela
  //  ("ofuscadas e surdas", "caídas e presas (agarradas)"), cada uma com o tempo
  //  que o livro dá ("por 1d4 rodadas"; 'cena'). "…e depois abalado" é outra hora,
  //  e "enfeitiçada ou fascinada" é escolha: ficam de fora. "Inconsciente e caída
  //  ou, se estiver em combate, exausta por 1 rodada": vale a do combate.
  const C_ALT = CONDICAO_DO_TEXTO.map(x => x[0]).join('|');
  const RE_TEMPO = /^(?:\s+por veneno)?(?:\s+por\s+(uma?|\d+(?:d\d+)?(?:\s*\+\s*\d+)?)\s+(?:rodadas?|turnos?)|\s+(?:at[ée] o (?:fim|final) da|pela)\s+(cena)\b)?/i;
  const RE_MAIS_UMA = new RegExp('^\\s*(?:,|e)\\s+(?:pres[ao]s?\\s*\\()?(?:fi(?:ca|cam)\\s+)?(' + C_ALT + ')[a-zà-ú]*\\)?', 'i');
  const RE_EM_COMBATE = new RegExp('\\b(?:ou, se estiver(?:em)?\\s[^,]*\\b(?:combate|perigosa?)\\b[^,]*|criaturas em combate, em vez disso),\\s*(?:fi(?:ca|cam)\\s+)?(' + C_ALT + ')', 'i');
  //  "um discurso que deixa todos os inimigos em alcance curto pasmos por 1 rodada"
  //  ("não o deixa sangrando" é o contrário: o espectro da ilusão não sangra ninguém)
  const RE_DEIXA = new RegExp('(?<!\\bn[ãa]o (?:[oa]s? )?)\\bdeixa(?:m|ndo)?\\s+[^.;]{0,70}?\\b(' + C_ALT + ')', 'i');
  //  o veneno começa pelo efeito: "Paralisado por 1 rodada", "Condição fraco", "urticante (cego e vulnerável…"
  const RE_SO_COND = new RegExp('^(?:[a-zà-ú ]{0,40}\\(|condi[çc][ãa]o\\s+)?(' + C_ALT + ')', 'i');
  const nomeDaCondicao = w => { const k = CONDICAO_DO_TEXTO.find(y => new RegExp('^' + y[0], 'i').test(w)); return k ? k[1] : ''; };
  //  `depois`: o texto logo depois do radical da primeira condição (`primeira`)
  function condicoesSeguidas(primeira, depois) {
    const out = [];
    let w = primeira, resto = String(depois || '').replace(/^[a-zà-ú]*/i, '');
    for (let k = 0; k < 4 && w; k++) {
      const tm = RE_TEMPO.exec(resto), t = tm[1] ? (/^um/i.test(tm[1]) ? '1' : tm[1].replace(/\s+/g, '')) : tm[2] ? 'cena' : '';
      const c = nomeDaCondicao(w);
      if (c && !out.some(y => y.c === c)) out.push(t ? { c: c, t: t } : { c: c });
      resto = resto.slice(tm[0].length);
      const y = RE_MAIS_UMA.exec(resto);
      w = '';
      if (y && !/^\s+ou\s(?!,)/i.test(resto.slice(y[0].length))) { w = y[1]; resto = resto.slice(y[0].length); }
    }
    return out;
  }
  function condicoesDoTexto(t) {
    const s = String(t || ''), luta = RE_EM_COMBATE.exec(s);
    const m = luta || RE_CONDICAO.exec(s) || /\bevita a condi[çc][ãa]o\s+([a-zà-ú]+)/i.exec(s) || RE_DEIXA.exec(s) || RE_SO_COND.exec(s);
    return m ? condicoesSeguidas(m[1], s.slice(m.index + m[0].length)) : [];
  }
  const nomesDasCondicoes = l => (l.length > 1 ? l.slice(0, -1).map(x => x.c).join(', ') + ' e ' + l[l.length - 1].c : l.length ? l[0].c : '');
  //  a condição de quem está na área, quando o texto não pede teste: a frase tem
  //  de falar das criaturas ("O corcel fica imóvel" é de outro)
  function condicaoSemTeste(t) {
    const f = String(t || '').split(/(?<=[.;])\s+/).find(x => (RE_CONDICAO.test(x) || RE_DEIXA.test(x)) && /\b(?:criaturas?|inimigos|alvos?|todos|personagens?|v[ií]tima)\b[^.;]*\bfi(?:ca|cam)\b|\bdeixa(?:m|ndo)?\b/i.test(x) && !/\b(?:se estiver|caso|quando (?:est|for)|que esteja|uma criatura (?:apavorada|abalada))\b/i.test(x));
    return f ? nomesDasCondicoes(condicoesDoTexto(f)) : '';
  }
  //  a CD das magias, pelo cabeçalho: "(CD 26, 28 para necromancia*)" dá a
  //  segunda às magias com *; "(CD 33) … +2 na CD de encantamento*" soma
  function cdDoCabecalho(cab, nome) {
    const c = String(cab || ''), m = /\bCD\s*(\d+)(?:\s*,\s*(\d+)\s+para\s+[^)*]*\*)?/i.exec(c);
    if (!m) return null;
    const asterisco = /\*\s*$/.test(String(nome || ''));
    if (asterisco && m[2]) return Number(m[2]);
    const mais = asterisco && /\+\s*(\d+)\s+na\s+CD\s+de\s+[^)]*\*/i.exec(c);
    return Number(m[1]) + (mais ? Number(mais[1]) : 0);
  }
  //  `mae` (37b): a linha que abre a lista do item com marcador ("Truques
  //  Ninjas O kaijin pode lançar as seguintes magias… (CD 37)"); `naMagia`: o
  //  item está no bloco das magias (lá, sem linha própria, vale o cabeçalho)
  function testeDaHabilidade(h, cab, mae, naMagia) {
    const t = String((h && h.t) || '');
    if (!t) return null;
    const qual = w => { const k = String(w).toLowerCase(); return k.indexOf('ref') === 0 ? 'reflexos' : k.indexOf('fort') === 0 ? 'fortitude' : 'vontade'; };
    //  as abreviações do livro: Ref, Reflexo(s), Fort, Fortitude, Von, Vont, Vontade
    const T = '(Ref(?:lexos?)?|Fort(?:itude)?|Von(?:t(?:ade)?)?)(?![a-zà-ú])';
    let s = '', cd = null, resto = '', x;
    //  ① "(Ref CD 22 …)", "(Von 32 evita)", "(Fortitude reduz à metade)"
    if ((x = new RegExp('\\(' + T + '\\.?\\s*(?:CD\\s*(\\d+)|(\\d+)(?=\\s))?\\s*([^)]*)\\)', 'i').exec(t))) {
      s = qual(x[1]); cd = x[2] || x[3] ? Number(x[2] || x[3]) : null; resto = x[4];
    //  ② no meio de um parêntese maior: "(…; Fort CD 26 evita)" — com CD, sempre
    } else if ((x = new RegExp('[;,]\\s*' + T + '\\.?\\s*CD\\s*(\\d+)\\s*([^);]*)', 'i').exec(t))) {
      s = qual(x[1]); cd = Number(x[2]); resto = x[3];
    //  ③ "teste de Vontade (CD 29)", "Vontade CD 31" — com CD, sempre
    } else if ((x = /\b(Reflexos?|Fortitude|Vontade)\s*\(?\s*CD\s*(\d+)\s*\)?\s*([^);.]*)/i.exec(t))) {
      s = qual(x[1]); cd = Number(x[2]); resto = x[3];
    //  ④ a magia: "a vítima faz um teste de Fortitude" (a CD é a do cabeçalho)
    } else if (h.mg && (x = /\bteste de (Reflexos|Fortitude|Vontade)\b/i.exec(t))) {
      s = qual(x[1]);
    }
    if (!s) return null;
    //  só a primeira frase ("…, Vontade CD 31 evita. Uma vez por cena…")
    //  sem a remissão ("veja o quadro na página 311") e sem a vírgula solta do começo
    const r = resto.split(/\.(?=\s|$)/)[0].replace(/\s+/g, ' ').toLowerCase().replace(/\s*[;,(]*\s*\b(?:veja|tormenta20)\b.*$/, '').replace(/^[\s,;:]+/, '').trim().slice(0, 200);
    const c = /metade/.test(r) ? 'metade' : /\b(?:evita|anula|nega)\b/.test(r) ? 'evita' : '';
    //  o item com marcador sem CD própria: a da linha que abre a lista; se ela
    //  não tiver, a do cabeçalho das magias — mas só se for uma lista de magias
    //  (a lista de armas do Kishinauros não pega a CD das magias de ninguém)
    if (cd == null && h.mg) {
      cd = mae ? cdDoCabecalho(mae, h.n) : null;
      if (cd == null && (naMagia || /\bmagias?\b/i.test(mae || ''))) cd = cdDoCabecalho(cab, h.n);
    }
    //  sem CD e sem dizer o que passar faz, não é um teste (é a regra contada)
    if (cd == null && !c && !(h.mg && r)) return null;
    const o = { s: s, cd: cd, c: c };
    if (r) o.r = r.slice(0, 60);
    const dn = danoDoTexto(t);
    if (dn.d) { o.d = dn.d; if (dn.ti) o.ti = dn.ti; if (dn.tx) o.tx = dn.tx; if (dn.p) o.p = dn.p; }
    if (dn.pm) o.pmx = dn.pm;
    const qd = quadroDoGrupo(h.n, t), cs = qd ? qd.cs : condicoesDoTexto(t);
    if (cs.length) { o.co = nomesDasCondicoes(cs); if (cs.some(x => x.t)) o.cs = cs; }
    if (qd && qd.ate4) o.ate4 = qd.ate4;      // quem tem até 4 níveis fica pior
    //  🌀 A CONDIÇÃO DE QUEM PASSA (17/12/2026; D29): "reduz para abalado por 1d4
    //  rodadas", "muda a condição para lento", "reduz a duração para 1 rodada"
    //  (a mesma, mais curta). E "reduz para 3d12": o dano de quem passa
    const q = /\b(?:reduz|muda|diminui)\b[^.;)]*?\bpara\s+(.+)$/.exec(r);
    if (q) {
      const w = new RegExp('^(?:apenas )?(' + C_ALT + ')', 'i').exec(q[1]);
      //  "evita a condição pasmo e reduz as demais para 1 rodada": o pasmo não entra
      const ev = (/\bevita as? condi[çc](?:[ãa]o|[õo]es)\s+([a-zà-ú]+(?:\s+e\s+[a-zà-ú]+)?)/.exec(r) || [])[1] || '';
      const fora = ev.split(/\s+e\s+/).map(nomeDaCondicao).filter(Boolean);
      const ps = w ? condicoesSeguidas(w[1], q[1].slice(w[0].length)) : /^(?:uma?|\d+(?:d\d+)?)\s+(?:rodadas?|turnos?)\b/.test(q[1]) && cs.length
        ? cs.filter(x => fora.indexOf(x.c) < 0).map(x => ({ c: x.c, t: (/^(?:uma?|(\d+(?:d\d+)?))/.exec(q[1])[1]) || '1' })) : [];
      if (ps.length) { o.cp = nomesDasCondicoes(ps); if (ps.some(x => x.t)) o.cps = ps; }
      else { const dq = /^(\d+d\d+(?:\s*[+−-]\s*\d+)?)(?!\s*(?:rodadas?|turnos?))/.exec(q[1]); if (dq) o.dp = dq[1].replace(/\s+/g, ''); }
    }
    return o;
  }
  //  ⟳ O LIMITE DE USO (37c, 11/12/2026). Tormenta20 p. 284: a habilidade que
  //  termina em "recarga" e um tipo de ação precisa dessa ação para recarregar
  //  antes de ser usada de novo. Nas 571 fichas: Recarga (movimento) 95,
  //  (padrão) 3, (1d4 rodadas) 3 e uns 10 com uma condição ("matar uma
  //  criatura", "jogue um dado; recarrega com um resultado par"). E o "N vez(es)
  //  por rodada/turno/cena/dia" da PRÓPRIA criatura: no começo de uma frase
  //  ("Uma vez por rodada, o chefe…", 183 no começo do texto), entre vírgulas
  //  ("…e, uma vez por rodada, quando sofre…") ou dito do uso ("Esta habilidade
  //  só pode ser usada uma vez por cena"). Fica de fora o que limita o ALVO ("uma
  //  criatura só pode ser alvo desta habilidade uma vez por cena", "(apenas uma
  //  vez por cena)" depois de uma condição) ou conta por alvo ("contra cada
  //  criatura"): marcar isso na criatura estaria errado.
  //  Devolve { k: 'recarga', acao, obs? } | { k: 'rodadas', dado } |
  //  { k: 'cond', txt } | { k: 'vezes', n, por } | null.
  const VEZES_DO_TEXTO = { uma: 1, duas: 2, tres: 3, 'três': 3 };
  function limiteDaHabilidade(h) {
    const t = String((h && h.t) || '');
    if (!t) return null;
    const rc = /\bRecarga\s*\(([^)]*)\)/i.exec(t);
    if (rc) {
      const x = rc[1].replace(/\s+/g, ' ').trim();
      const ac = /^(movimento|padr[ãa]o|completa)\b\s*[,;]?\s*(.*)$/i.exec(x);
      if (ac) {
        const o = { k: 'recarga', acao: ac[1].toLowerCase().replace('padrao', 'padrão') };
        if (ac[2]) o.obs = ac[2].slice(0, 60);
        return o;
      }
      const rd = /^(\d+d\d+|\d+)\s+rodadas?$/i.exec(x);
      if (rd) return { k: 'rodadas', dado: rd[1].toLowerCase() };
      if (x) return { k: 'cond', txt: x.slice(0, 90) };
    }
    const re = /\b(uma|duas|tr[êe]s|\d+)\s+vez(?:es)?\s+por\s+(rodada|turno|cena|dia)\b/gi;
    let m;
    while ((m = re.exec(t))) {
      //  a frase em volta: do último ". " ou "; " até o próximo
      const antes = t.slice(0, m.index), ini = Math.max(antes.lastIndexOf('. '), antes.lastIndexOf('; '));
      const pre = antes.slice(ini + 1).toLowerCase();
      //  dentro de um parêntese ainda aberto ("…atordoada (apenas uma vez por cena)"): fala do alvo
      if ((pre.match(/\(/g) || []).length > (pre.match(/\)/g) || []).length) continue;
      const resto = t.slice(m.index), fimRel = resto.search(/[.;)](?:\s|$)/);
      const frase = pre + (fimRel >= 0 ? resto.slice(0, fimRel) : resto).toLowerCase();
      if (/\b(?:por|contra cada|contra uma mesma|contra a mesma)\s+(?:criatura|personagem|alvo)\b|\bpara a mesma\b|\bs[óo] pode (?:ser (?!usad)|ficar|sofrer)|\bpode ser (?:alvo|afetad)/.test(frase)) continue;
      const noComeco = /^\s*(?:al[ée]m disso,\s*)?(?:apenas\s+)?$/.test(pre);
      const entreVirgulas = /,\s*$/.test(pre) && /^\s*,/.test(resto.slice(m[0].length));
      //  "…e pode lançar Cólera de Azgher uma vez por rodada": o que ELA pode fazer
      const doUso = /\bpode usar (?:esta|essa) habilidade\b|\b(?:esta|essa) habilidade (?:s[óo] )?pode ser usada\b/.test(frase) || /\bpode (?:lan[çc]ar|usar|gastar|fazer)\b/.test(pre);
      if (!noComeco && !entreVirgulas && !doUso) continue;
      const w = m[1].toLowerCase(), n = VEZES_DO_TEXTO[w] || Number(w) || 1;
      return { k: 'vezes', n: n, por: m[2].toLowerCase() };
    }
    return null;
  }

  //  ⟳ O USO MARCADO (37c): `cr.usos[chave]` = { n: quantas vezes já usou (o
  //  "N vezes por"), d: 1 (descarregada), r: a rodada da marca, t: o turno da
  //  marca, ate: a rodada em que a "Recarga (1d4 rodadas)" volta }. Mora na
  //  criatura (vai no JSON do Combates; o resumo do Owlbear não leva). O "por
  //  rodada" e o "por turno" voltam sozinhos na rodada/no turno seguinte; o
  //  "por cena" e as recargas, no 🧹 Fim da cena; o "por dia", só na mão.
  //  Marca e lembra — nunca impede (decisão dele, 11/12/2026).
  function chaveDoUso(h, i) { const n = String((h && h.n) || '').trim().toLowerCase().slice(0, 40); return n ? 'n:' + n : 'h' + i; }
  function agoraDaLuta() {
    const I = window.GA_Iniciativa;
    let rodada = 0, turno = '';
    try { rodada = I && I.rodadaAtual ? Number(I.rodadaAtual()) || 0 : 0; turno = I && I.turnoChave ? String(I.turnoChave() || '') : ''; } catch (e) {}
    return { rodada: rodada, turno: turno };
  }
  //  o estado de agora, sem mexer em nada: { livre, usadas?, ate? }
  function estadoDoUso(li, m, agora) {
    if (!li) return null;
    m = m || {};
    if (li.k === 'vezes') {
      let usadas = Math.max(0, Number(m.n) || 0);
      if (li.por === 'rodada' && m.r !== agora.rodada) usadas = 0;
      if (li.por === 'turno' && m.t !== agora.turno) usadas = 0;
      return { livre: usadas < li.n, usadas: usadas };
    }
    if (!m.d) return { livre: true };
    if (li.k === 'rodadas' && m.ate && agora.rodada >= m.ate) return { livre: true };
    return m.ate ? { livre: false, ate: m.ate } : { livre: false };
  }
  //  os usos de uma criatura, para o painel 🐉: [{ i, livre, usadas?, ate? }] só das que têm limite
  function usosDe(id) {
    const cr = acharPorId(id);
    if (!cr) return [];
    const agora = agoraDaLuta(), marcas = cr.usos || {};
    return habilidadesDaCriatura(cr).map((h, i) => h.li ? Object.assign({ i: i }, estadoDoUso(h.li, marcas[chaveDoUso(h, i)], agora)) : null).filter(Boolean);
  }
  const POR_NA = { rodada: 'nesta rodada', turno: 'neste turno', cena: 'nesta cena', dia: 'hoje' };
  function usarHabilidade(id, i) {
    const cr = acharPorId(id), h = cr ? habilidadesDaCriatura(cr)[i | 0] : null;
    if (!h || !h.li) return null;
    const k = chaveDoUso(h, i | 0), agora = agoraDaLuta(), nome = h.n || 'a habilidade';
    const usos = cr.usos && typeof cr.usos === 'object' ? cr.usos : (cr.usos = {});
    const e = estadoDoUso(h.li, usos[k], agora);
    let msg;
    if (h.li.k === 'vezes') {
      const n = Math.min(h.li.n, e.usadas + 1);
      usos[k] = { n: n, r: agora.rodada, t: agora.turno };
      msg = '✓ ' + nome + ': ' + (h.li.n === 1 ? 'usada ' : n + ' de ' + h.li.n + ' ') + POR_NA[h.li.por];
    } else if (!e.livre) {
      return '⟳ ' + nome + ' já estava descarregada';
    } else if (h.li.k === 'rodadas') {
      let v = 1;
      try { v = Math.max(1, Math.round(window.GA_Dados.avaliar(h.li.dado).total)); } catch (er) {}
      usos[k] = { d: 1, r: agora.rodada, ate: agora.rodada + v };
      msg = '⟳ ' + nome + ': volta em ' + h.li.dado + ' = ' + v + (v === 1 ? ' rodada' : ' rodadas') + (agora.rodada ? ' (na rodada ' + (agora.rodada + v) + ')' : '');
    } else {
      usos[k] = { d: 1, r: agora.rodada };
      msg = '⟳ ' + nome + ': descarregada — ' + (h.li.k === 'recarga' ? 'recarregar gasta uma ação de ' + h.li.acao : 'recarrega quando: ' + h.li.txt);
    }
    //  (15/12/2026) o card redesenha e o Owlbear fica sabendo na hora: o uso
    //  vem do painel 🐉 ou do mapa, e só gravar deixava a linha ⟳ do card de
    //  fora até outra coisa redesenhar a lista
    salvar(); render(); avisarLuta();
    return msg;
  }
  //  recarregar (ou, no "N vezes por", desfazer as marcas)
  function recarregarHabilidade(id, i) {
    const cr = acharPorId(id), h = cr ? habilidadesDaCriatura(cr)[i | 0] : null;
    if (!h || !h.li || !cr.usos) return null;
    const k = chaveDoUso(h, i | 0);
    if (!cr.usos[k]) return null;
    delete cr.usos[k];
    if (!Object.keys(cr.usos).length) delete cr.usos;
    salvar(); render(); avisarLuta();
    const nome = h.n || 'a habilidade';
    return h.li.k === 'vezes' ? '↺ ' + nome + ': a marca saiu' : '⟳ ' + nome + ': recarregada' + (h.li.k === 'recarga' ? ' (a ação de ' + h.li.acao + ')' : '');
  }
  //  ── 🦉 O USO PELO MAPA (12/12/2026, ideia 51) ─────────────────────
  //  "O recarregar dos dragões precisa de um botão?" — o painel 🐉 já tinha, o
  //  Owlbear não: a área que cai no mapa marca o uso da habilidade dela, e o ⟳
  //  de lá recarrega. Do mapa vem o NOME (o da área ou o da habilidade).
  function indicePeloNome(cr, nome) {
    const k = _semAcento(String(nome || '')).trim().toLowerCase();
    if (!cr || !k) return -1;
    const igual = t => _semAcento(String(t || '')).trim().toLowerCase().slice(0, 50) === k.slice(0, 50);
    const habs = habilidadesDaCriatura(cr), ar = areasDaCriatura(cr).find(a => igual(a.n));
    const i = ar ? habs.findIndex(h => h.ar === ar.i) : -1;
    return i >= 0 ? i : habs.findIndex(h => igual(h.n));
  }
  function usarPeloNome(id, nome) { const i = indicePeloNome(acharPorId(id), nome); return i < 0 ? null : usarHabilidade(id, i); }
  function recarregarPeloNome(id, nome) { const i = indicePeloNome(acharPorId(id), nome); return i < 0 ? null : recarregarHabilidade(id, i); }
  //  o limite em poucas letras, para o resumo do mapa e o card: lm = qual é ele,
  //  u = por que ela não está pronta agora ('' = pronta), rc = o rótulo do ⟳
  function usoCurto(h, u) {
    const li = h && h.li;
    if (!li) return null;
    const lm = li.k === 'recarga' ? 'recarga: ' + li.acao : li.k === 'rodadas' ? 'recarga: ' + li.dado + ' rodadas' : li.k === 'cond' ? 'recarga' : li.n + '×/' + li.por;
    const presa = !!u && !u.livre;
    return { lm: lm.slice(0, 30), u: !presa ? '' : li.k === 'vezes' ? 'já usada ' + POR_NA[li.por] : u.ate ? 'volta na rodada ' + u.ate : 'descarregada',
      rc: li.k === 'vezes' ? '↺ Tirar a marca' : '⟳ Recarregar' + (li.k === 'recarga' ? ' (' + li.acao + ')' : '') };
  }
  //  as que não estão prontas, para o card do Combates (uma linha por marca: o quadro
  //  comum do grupo repete o nome, e as duas dividem a marca — ver chaveDoUso)
  function naoProntas(cr) {
    if (!cr || !cr.usos) return [];
    const agora = agoraDaLuta(), vistas = {}, out = [];
    habilidadesDaCriatura(cr).forEach((h, i) => {
      const k = chaveDoUso(h, i), c = h.li && !vistas[k] ? usoCurto(h, estadoDoUso(h.li, cr.usos[k], agora)) : null;
      if (c && c.u) { vistas[k] = 1; out.push({ i: i, nome: h.n || 'Habilidade', u: c.u, rc: c.rc }); }
    });
    return out;
  }
  //  🎯 «MIRAR» (17/12/2026, pedido dele: "em TODAS as fichas do livro tenham o
  //  botão de mirar, tanto habilidades ou magias"): um botão por habilidade que
  //  o leitor entende (área, teste, dano, condição ou cura). A janela é do
  //  js/mira-criatura.js; o recado do último uso fica no card, até fechar.
  const recadoMira = {};
  function blocoMirar(cr, ds, magia) {
    const M = window.GA_MiraCriatura;
    if (!M || !M.miravel || cr.statusMorte && !cr.statusMorte.vivo) return '';
    const habs = habilidadesDaCriatura(cr), l = habs.map((h, i) => ({ h: h, i: i })).filter(x => !!x.h.mg === magia && M.miravel(x.h) && !M.repetida(habs, x.i));
    const rc = !magia && recadoMira[cr.id], rec = rc ? `<p class="mz-rm-recado" role="status">${esc(rc.t)} ${rc.lote ? `<button type="button" class="mz-atk-roll-btn" data-acao="mirar-cancelar" ${ds}>Cancelar o pedido</button> ` : ''}<button type="button" class="mz-cond-x" data-acao="mirar-recado-x" ${ds} aria-label="Fechar">✕</button></p>` : '';
    if (!l.length) return rec;
    return `
          <div class="mz-mirar" role="group" aria-label="${magia ? 'Mirar uma magia' : 'Mirar uma habilidade'}"><span class="mz-mirar-tit">Mirar</span>
            ${l.map(x => { const r = M.rotulo(x.h); return `<button type="button" class="mz-atk-roll-btn" data-acao="mirar-hab" ${ds} data-i="${x.i}"
                    title="${esc(String(x.h.t || '').slice(0, 300))}">${esc(String(x.h.n || 'habilidade').replace(/^✦\s*/, ''))}${r ? ' <small>' + esc(r) + '</small>' : ''}</button>`; }).join('')}
          </div>${rec}`;
  }
  function blocoNaoProntas(cr, ds) {
    const l = naoProntas(cr);
    return l.length ? '<div class="mz-usos">' + l.map(x => `<span class="mz-uso"><strong>${esc(x.nome)}</strong> ${esc(x.u)}
            <button type="button" class="mz-atk-roll-btn" data-acao="recarregar-hab" ${ds} data-i="${x.i}" title="Clique quando ela voltar a estar pronta">${esc(x.rc)}</button></span>`).join('') + '</div>' : '';
  }
  //  🧹 O FIM DA CENA das criaturas (37c): sai a marca de tudo, menos do "por dia"
  //  só conta a marca que vale AGORA e que o 🧹 tira (o "por rodada" de
  //  rodadas atrás e a "1d4 rodadas" que já voltou não pedem 🧹; o "por dia"
  //  o 🧹 não tira, e o botão ficaria preso na tela)
  function marcasDaCena(c) {
    const agora = agoraDaLuta();
    return ((c && c.criaturas) || []).filter(cr => {
      if (!cr || !cr.usos || !Object.keys(cr.usos).length) return false;
      return habilidadesDaCriatura(cr).some((h, i) => {
        const m = h.li && !(h.li.k === 'vezes' && h.li.por === 'dia') && cr.usos[chaveDoUso(h, i)];
        if (!m) return false;
        const e = estadoDoUso(h.li, m, agora);
        return !e.livre || e.usadas > 0;
      });
    });
  }
  function fimDaCenaDasCriaturas(c) {
    let n = 0;
    ((c && c.criaturas) || []).filter(cr => cr && cr.usos).forEach(cr => {
      const dia = new Set(habilidadesDaCriatura(cr).map((h, i) => h.li && h.li.k === 'vezes' && h.li.por === 'dia' ? chaveDoUso(h, i) : '').filter(Boolean));
      Object.keys(cr.usos).forEach(k => { if (!dia.has(k)) { delete cr.usos[k]; n++; } });
      if (!Object.keys(cr.usos).length) delete cr.usos;
    });
    //  🐾 (37d) os capangas somem no fim da cena (decisão dele): o grupo sai
    //  da cena e as linhas dele, da Iniciativa, numa escrita só
    if (c && Array.isArray(c.capangas) && c.capangas.length) {
      const ids = [];
      c.capangas.forEach(g => (g.linhas || []).forEach(id => ids.push(String(id))));
      const I = window.GA_Iniciativa;
      if (ids.length && I && I.tirar) { try { I.tirar(ids); } catch (e) {} }
      n += c.capangas.length;
      delete c.capangas;
    }
    //  🐾 (37e) o reforço com ficha própria fica (é criatura inteira), mas a
    //  chegada dele fica para trás: num combate novo, a rodada do mesmo
    //  número não é a dele (o ⏳ do 🐉 compara só o número). Não conta no n:
    //  sozinha, ela não pede o botão.
    ((c && c.criaturas) || []).forEach(cr => { if (cr && cr.reforco && cr.reforco.rodada) cr.reforco.rodada = 0; });
    return n;
  }

  //  As linhas do card, prontas para ler: { s: sem o marcador, k: a posição (o
  //  "h12" da área), mk: veio com •, mag: é da lista das magias, mae: a linha sem
  //  marcador que abre a lista dela }. Os ataques ficam de fora.
  //  (17/12/2026) O que o PDF (ou a ficha guardada antes do conserto) partiu em
  //  duas volta a ser uma: o nome sozinho ("Táticas Supremas (Movimento)") leva o
  //  texto da linha de baixo, e a linha sem • no meio das magias é da de cima.
  //  a linha curta que fecha a habilidade de cima ("Recarga (movimento).", "Veneno.")
  const linhaSolta = s => /^Recarga\s*\(/i.test(s) || (s.length <= 40 && !/^[^(.]{2,50}?\s*\([^)]*\)\s*[^.\s]/.test(s) && !/^[^.(]{2,50}\.\s+./.test(s));
  const RE_SO_NOME = /^[✦•·\s]*[A-ZÀ-Ý][^(.]{1,49}\((?:Livre|Padr[ãa]o|Rea[çc][ãa]o|Movimento|Completa|Reativa|\d+\s*PM)\b[^()]*\)\.?$/i;
  function linhasDaFicha(cr) {
    if (!cr) return [];
    const hab = textoDasLinhas(cr.ataques), mag = cr.magiasAtivo === false && !cr.magias ? [] : textoDasLinhas(cr.magiasHtml || cr.magias);
    const fim = fimDasMagias(mag), comMarca = mag.some(l => /^[•·]/.test(l)), out = [];
    let mae = '';
    hab.concat(mag).forEach((l, k) => {
      const j = k - hab.length;
      l = l.replace(/^✦\s*[•·]\s*/, '• ✦ ');      // "✦ • Início (Padrão)": o item é poder mágico
      if (j === 0) mae = '';
      if (j < 0 && /^(Corpo a Corpo|À Dist[âa]ncia|A Dist[âa]ncia)\b/i.test(l)) {
        //  "Corpo a Corpo Mordida +12 (2d6+8). Teia (padrão) A aranha…": na ficha
        //  guardada, a habilidade ficou dentro da linha do ataque
        const y = /[.)]\s+([A-ZÀ-Ý][^.•()]{0,44}\((?:[Ll]ivre|[Pp]adr[ãa]o|[Rr]ea[çc][ãa]o|[Mm]ovimento|[Cc]ompleta)\b.*)$/.exec(l);
        if (!y) return;
        l = y[1];
      }
      const mk = /^[•·]/.test(l), s = l.replace(/^[•·\-–]\s*/, ''), ant = out[out.length - 1];
      //  `bloco`: está na caixa das magias; `mag`: é magia (a de antes do fim da
      //  lista; sem marcador nenhum, a caixa inteira é de magias escritas à mão)
      const bloco = j >= 0, naLista = bloco && (j < fim || !comMarca);
      if (ant && ant.bloco === bloco && !mk && !/^✦/.test(s) && (RE_SO_NOME.test(ant.s) && !/^Recarga\b/i.test(ant.s) && !RE_SO_NOME.test(s)
        || (naLista && comMarca && ant.mag) || /^[A-ZÀ-Ý][^•✦(.]{1,50} só pode (?:usar|ser usad[ao])\b/.test(s))) { ant.s = ant.s + ' ' + s; return; }
      const solta = !!ant && linhaSolta(s);
      if (!mk && !naLista && !(solta && !/\bCD\s*\d/i.test(s))) mae = s;
      out.push({ s: s, k: k, mk: mk, mag: naLista, bloco: bloco, mae: mk ? mae : '', solta: solta });
    });
    return out;
  }
  //  ✨ É MAGIA? (17/12/2026, da mesa dele: "Sopro e Varrer não são magia!") Só o
  //  que está na lista das magias, ou o item com • que custa PM ou que a linha de
  //  cima chama de magia ("pode lançar as seguintes magias"). O • sozinho é uma
  //  lista qualquer: as cabeças da Quimera, as mutações do kaijin (149 linhas, em
  //  34 fichas, apareciam como magia).
  const RE_LISTA_DE_MAGIAS = /\blan[çc][a-zà-ú]*\b[^.]*\bmagias?\b|\bmagias? (?:a seguir|seguintes|abaixo)\b|\b(?:seguintes|uma das) magias\b/i;
  const ehMagia = (x, pm) => x.mag || (x.mk && (!!pm || RE_LISTA_DE_MAGIAS.test(x.mae)));
  //  (17/12/2026) A leitura de uma ficha custa uns 0,4 ms, e o card, o painel 🐉
  //  e o resumo do Owlbear a pedem a cada desenho: fica guardada até o texto mudar.
  //  Quem recebe a lista só lê. (`V`: o leitor dos bônus carrega depois deste arquivo.)
  const lidas = new WeakMap();
  function leituraDe(cr, parte, ler) {
    const V = window.GA_VezCriatura, ch = [cr.nome, cr.magiasCab, cr.magiasAtivo, cr.ataques, cr.magiasHtml, cr.magias, !!(V && V.bonusDaHabilidade)].join('\u0001');
    let x = lidas.get(cr);
    if (!x || x.ch !== ch) { x = { ch: ch }; lidas.set(cr, x); }
    return x[parte] || (x[parte] = ler(cr));
  }
  function areasDaCriatura(cr) { return cr ? leituraDe(cr, 'areas', lerAreas) : []; }
  function habilidadesDaCriatura(cr) { return cr ? leituraDe(cr, 'habs', lerHabilidades) : []; }
  //  ✨ (17/12/2026) a habilidade que só mexe em números (a Oração, as Ordens, a
  //  Aura Sagrada) leva os dois lados: no mapa, ela nasce como 🔆. A que dura
  //  ("até o fim da cena") fica em quem foi pego (`fx`); a sem prazo é aura e
  //  anda com a criatura (`au`); a nuvem fica no lugar dela.
  function comBonus(o, s) {
    const V = window.GA_VezCriatura, p = partesDaLinha(s), b = V && V.bonusDaHabilidade && !o.r && p ? V.bonusDaHabilidade({ t: p.t, m: p.m }) : null;
    if (!b) return o;
    if (b.bonus) o.ba = b.bonus;
    if (b.contra) o.bi = b.contra;
    if (!o.du && b.du) o.du = b.du;
    if (o.al === 'pessoal') o[b.du && b.du !== 'sustentada' ? 'fx' : 'au'] = 1;
    if (!b.eu) o.fo = 1;
    return o;
  }
  function lerAreas(cr) {
    const cdMag = (/\bCD\s*(\d+)/i.exec(cr.magiasCab || '') || [])[1];
    const vistos = {}, out = [];
    linhasDaFicha(cr).forEach(x => {
      const o = areaDaLinha(x.s, x.mag || x.mk, x.mag ? cr.magiasCab : /\bmagias?\b/i.test(x.mae) ? cr.magiasCab : '', x.mae);
      if (!o || vistos[o.n]) return;
      if (o.r && !o.cd && x.mag && cdMag) o.cd = Number(cdMag);
      vistos[o.n] = 1;
      comBonus(o, x.s);
      out.push(Object.assign({ i: 'h' + x.k }, o, ehMagia(x, o.pm) ? { g: 1 } : {}, { q: cr.nome || '' }));
    });
    //  a lista do mapa leva 24 (eram 12): as áreas de verdade primeiro
    return out.length > 24 ? out.filter(a => !a.es).concat(out.filter(a => a.es)).slice(0, 24) : out;
  }
  //  ── 🦉 A FICHA DA CRIATURA NO OWLBEAR (08/12/2026, pedido dele) ──────
  //  "É como se eu tivesse a ficha inteira dela no Owlbear": os ataques com o
  //  que a mesa soma (a distinção e a situação da Tab. 5-3 — a MESMA conta
  //  dos botões 🎯/💥 do card, blocoAtaqueBotoes), as habilidades e as
  //  magias em linhas, e os testes. O mestre rola de lá; quem rola é AQUI,
  //  e a rolagem vai para o log da mesa como qualquer outra.
  function ataquesProntos(cr, si) {
    const bd = bonusVivosDistincao(cr), naArea = modsDaArea(cr);
    return ataquesDe(cr).map(a => {
      const arDano = somaDaArea(cr, 'dano', a.corpo ? 'luta' : 'pontaria', naArea);
      const st = situacaoCr(cr, a.corpo, si), dn = lerDentro(a.dentro);
      return { nome: a.nome, corpo: !!a.corpo, bonus: _somarBonusTexto(a.bonus, (bd.ataque || 0) + st.soma),
        dado: _somarDadoDano(a.dado, (bd.danoBonus || 0) + arDano, bd.danoDados), dentro: a.dentro || '', falha: st.falha || 0,
        nota: st.partes.concat(arDano ? ['🔆 dano ' + (arDano > 0 ? '+' : '−') + Math.abs(arDano)] : []).join(', '),
        margem: dn.margem, mult: dn.mult, tipo: dn.tipo || tipoPeloNome(a.nome), extras: dn.extras };
    });
  }
  //  ── O PARÊNTESE DO ATAQUE, POR INTEIRO (08/12/2026) ──────────────────
  //  Levantado nas 827 linhas de ataque dos livros: depois do dado vêm a
  //  margem e o multiplicador do crítico (", 18", ", x3", ", 19/x3"; sem
  //  nada = 20 e ×2), às vezes o TIPO do dano ("1d8+5 impacto") e o dano
  //  EXTRA ("mais 1d6 trevas"). No crítico só os dados da arma multiplicam;
  //  o bônus fixo e os dados extras ficam como estão (T20 p. 142). O extra
  //  com condição ("mais 2d8 contra não lefeu") fica de fora: é o mestre quem sabe.
  const TIPOS_DANO = ['corte', 'perfuração', 'impacto', 'ácido', 'eletricidade', 'essência', 'fogo', 'frio', 'luz', 'psíquico', 'trevas', 'matéria vermelha'];
  const RE_TIPO = new RegExp('^(?:de\\s+)?(' + TIPOS_DANO.join('|') + ')\\b', 'i');
  function lerDentro(dentro) {
    const t = String(dentro || '').replace(/[–−]/g, '-');
    const resto = t.replace(/^\s*\d+d\d+(?:\s*[+-]\s*\d+)?/, '');
    let margem = 20, mult = 2, x;
    if ((x = /(?:^|,)\s*(\d{2})\s*\/\s*x\s*(\d)/i.exec(resto))) { margem = +x[1]; mult = +x[2]; }
    else if ((x = /(?:^|,)\s*x\s*(\d)/i.exec(resto))) mult = +x[1];
    else if ((x = /(?:^|,)\s*(1\d|20)(?!\d|[,.]\d|\s*m\b)/.exec(resto))) margem = +x[1];
    const tm = RE_TIPO.exec(resto.trim());
    const extras = [];
    const re = /\bmais\s+(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)\s+(?:pontos\s+de\s+dano\s+)?(?:de\s+)?([a-zà-ú]+(?:\s+vermelha)?)/gi;
    while ((x = re.exec(resto))) {
      const tipo = TIPOS_DANO.find(k => k === x[2].toLowerCase());
      if (tipo) extras.push({ d: x[1].replace(/\s+/g, ''), tipo: tipo });
    }
    return { margem: margem, mult: mult, tipo: tm ? tm[1].toLowerCase() : '', extras: extras };
  }
  //  Sem o tipo no parêntese: a arma natural (Tabela 2-1 das Ameaças) ou a do
  //  catálogo da Loja ("Espada longa" → corte). Nada achado: sem tipo (a RD
  //  "a todo dano" vale; a de um tipo, não).
  function tipoPeloNome(nome) {
    const n = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const nat = ARMAS_NATURAIS.find(a => n.indexOf(a.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().slice(0, 5)) >= 0);
    if (nat) return nat.tipo;
    if (/\b(?:desarmad|soco|punho|pisao|cabecada|chute)/.test(n)) return 'impacto';   // desarmado: impacto (p. 142)
    const LC = typeof LojaCompleta !== 'undefined' ? LojaCompleta : window.LojaCompleta;
    if (!LC || !LC.statsDeItem) return '';
    //  "[Bando] duas espadas curtas 2x" → "espada curta"; "Adaga da Tormenta" → "adaga"
    const pal = String(nome || '').replace(/^\s*\[[^\]]*\]\s*/, '').replace(/^(?:duas|dois|tr[eê]s|quatro)\s+/i, '')
      .replace(/\s*(?:\d+\s*x|x\s*\d+)\s*$/i, '').trim().split(/\s+/);
    const sing = w => (w.length > 3 && /s$/i.test(w) ? w.slice(0, -1) : w);
    for (let k = pal.length; k >= 1; k--) {
      const parte = pal.slice(0, k);
      const st = LC.statsDeItem(parte.join(' ')) || LC.statsDeItem(parte.map(sing).join(' '));
      if (st && st.tipo) return String(st.tipo).toLowerCase().split(/\s*(?:\/|\bou\b|\be\b)\s*/)[0];
    }
    return '';
  }
  //  "4d10+25+1d6" no crítico ×2 → "8d10+25+1d6": só o PRIMEIRO dado (o da arma)
  function dadoCritico(expr, mult) {
    return String(expr || '').replace(/(\d+)d(\d+)/, (m, q, l) => (+q * (mult || 2)) + 'd' + l);
  }
  //  As linhas de habilidade do bloco (o que não é "Corpo a Corpo"/"À
  //  Distância") e as de magia, uma por habilidade: "Sopro (Padrão) Todas as
  //  criaturas…". A linha solta que vem logo depois ("Recarga (movimento).")
  //  é parte da de cima. `ar`: a área dela na lista de áreas (o 🎯 mira).
  function lerHabilidades(cr) {
    const areas = {};
    areasDaCriatura(cr).forEach(a => { areas[a.i] = a; });
    const out = [], de = [];
    linhasDaFicha(cr).forEach(x => {
      const s = x.s, ant = out[out.length - 1];
      //  ⟳ a linha solta logo depois de uma habilidade é dela: "Recarga (movimento).",
      //  "Recarga (movimento), veneno." (Golem de Ferro) e "Recarga (movimento, apenas
      //  com sobrecarga 0)." (Kishinauros), que pareciam uma habilidade nova (37c)
      if (x.solta && ant) { ant.t = (ant.t + ' ' + s).slice(0, 700); return; }
      const p = partesDaLinha(s) || { n: '', m: '', t: s };
      const pm = (/(\d+)\s*PM\b/.exec(p.m) || [])[1];
      de.push({ mae: x.mae, mag: x.mag, mk: x.mk || x.mag });
      const a = areas['h' + x.k];
      //  `es` (17/12/2026): não é área, é escolher até N alvos no alcance
      out.push(Object.assign({ n: p.n, m: p.m, t: p.t, mg: ehMagia(x, pm), pm: pm ? Number(pm) : 0, ar: a ? a.i : '' }, a && a.es ? { es: a.es } : {}));
    });
    //  🎯 o teste que ela pede (37b) — no fim, porque a linha solta ainda entra no texto
    out.forEach((h, i) => {
      const te = testeDaHabilidade(Object.assign({}, h, { mg: de[i].mk }), cr.magiasCab, de[i].mae, de[i].mag); if (te) h.te = te;
      else { const ef = efeitoSemTeste(h); if (ef) h.ef = ef; }
      const li = limiteDaHabilidade(h); if (li) h.li = li;    // ⟳ 37c
    });
    return out;
  }
  //  🎯 (17/12/2026) O que a habilidade faz com os outros SEM teste: o dano da
  //  aura, do enxame e do sangue ácido, a condição de quem está na nuvem, a cura.
  //  É o que o botão de mirar aplica. null: não atinge ninguém (bônus próprio…).
  function efeitoSemTeste(h) {
    const t = String((h && h.t) || ''), o = {};
    if (!t) return null;
    const dn = danoDoTexto(t), outros = /\b(?:criaturas?|alvos?|inimigos?|v[ií]timas?|personage(?:m|ns)|atacante|aliados?|objetos?|todos|quem)\b/i;
    if (dn.d && (/^✦?\s*enxame\b/i.test(h.n) || outros.test(t))) { o.d = dn.d; if (dn.ti) o.ti = dn.ti; if (dn.tx) o.tx = dn.tx; if (dn.p) o.p = dn.p; }
    else if (dn.cu && outros.test(t)) o.cu = dn.cu;
    const co = condicaoSemTeste(t);
    if (co) o.co = co;
    const lq = ladoDoEfeito(quemPega(t), t, false, o);
    if (dn.pm) o.pmx = dn.pm;
    if (!o.d && !o.cu && !o.co && !o.pmx) return null;
    //  "teste de Intimidação oposto pela Vontade", a manobra: só quem perdeu sofre
    if (/\bopost[oa]s?\b|\bmanobra\b|\b(?:falh|venc)[a-zà-ú]+\b/i.test(t)) o.op = 1;
    if (lq) o.lq = lq;
    return o;
  }
  function fichaParaFora(cr, si) {
    const pm = (cr.stats || {}).pm || {}, pmMax = numeroDoPv(pm.padrao), pmA = numeroDoPv(pm.atual);
    const testes = {};
    ['fortitude', 'reflexos', 'vontade', 'iniciativa', 'percepcao'].forEach(k => { const m = modDoTeste(cr, si, k); if (m.ok) testes[k] = m.mod; });
    const limpar = s => textoDasLinhas(s).join(' ');
    return {
      nd: String(cr.nd || ''), tipo: String(cr.tipoTamanho || cr.tipoCriatura || ''),
      defesa: statDaCriatura(cr, 'defesa'),
      pm: pmMax == null ? null : { atual: pmA == null ? pmMax : pmA, max: pmMax },
      testes: testes,
      sentidos: limpar(cr.tags), defesas: limpar(cr.condicoes), pericias: limpar(cr.pericias),
      cab: String(cr.magiasCab || ''),
      ataques: ataquesProntos(cr, si),
      habilidades: habilidadesDaCriatura(cr),
    };
  }
  const ABRE_FRASE = /^(O|A|Os|As|Um|Uma|Uns|Umas|Ele|Ela|Seu|Sua|Se|Caso|Quando|No|Na|Nos|Nas|Em|Ao|Até|Todas?|Todos|Sempre|Enquanto|Uma|Cada|Vontade|Fortitude|Reflexos|Von|Fort|Ref|Inimigos|Criaturas|Por|Para|Este|Esta|Esse|Essa)$/;
  const LIGA_NOME = /^(de|do|da|dos|das|e|no|na|nos|nas|em|por|pelo|pela|a|o|à|ao|aos|as|os|com|para|sem)$/;
  const MAIUSC = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/;
  function nomeSemPonto(s) {
    const pal = String(s || '').split(' ');
    let k = pal[0] === '✦' ? 1 : 0, ini = k, fimMaiusc = false;
    while (k < pal.length && k - ini < 6) {
      const w = pal[k];
      if (k > ini && (ABRE_FRASE.test(w) || /^[0-9+−-]/.test(w) || pal[ini] === 'Veneno')) break;
      if (k > ini && LIGA_NOME.test(w)) { k++; continue; }
      if (!MAIUSC.test(w)) {
        //  "Veneno Condição fraco…": a frase começou na última palavra com maiúscula
        if (k - ini < 2) return '';
        k--; fimMaiusc = true; break;
      }
      k++;
    }
    if (k <= ini || k >= pal.length) return '';
    if (!fimMaiusc && !/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9+−-]/.test(pal[k])) return '';
    while (k > ini + 1 && LIGA_NOME.test(pal[k - 1])) k--;
    return pal.slice(0, k).join(' ');
  }
  //  Um número do card: o "Atual" quando há, senão o "Padrão" (o mesmo de modDoTeste)
  function statDaCriatura(cr, k) {
    const v = (cr.stats && cr.stats[k]) || {};
    return numeroDoPv(String(v.atual == null ? '' : v.atual).trim() !== '' ? v.atual : v.padrao);
  }
  //  O 🎯 / 💥 / 🎲 que o Owlbear pediu. `o`: { k: 'atq'|'dano'|'teste', i, s,
  //  contra: { nome, defesa } } — com o alvo, o ataque já diz se acertou.
  //  Devolve { msg, total } (msg vai para o registro da aba 🦉).
  function rolarDoMapa(id, o) {
    const mb = membroPorId(id);
    if (mb) return rolarDoMembro(mb, o);
    const cr = acharPorId(id);
    if (!cr || !cr.stats || !o) return null;
    const si = sessaoDaCriatura(cr.id), nome = cr.nome || 'Criatura';
    const D = window.GA_Dados, R = window.GA_Rolagens;
    if (!D || !D.avaliar) return null;
    let expr = '', rot = '', extra = '', a = null;
    if (o.k === 'atq' || o.k === 'dano') {
      a = ataquesProntos(cr, si)[o.i | 0];
      if (!a) return null;
      expr = o.k === 'atq' ? '1d20' + a.bonus : a.dado;
      rot = nome + ' · ' + a.nome + (o.k === 'atq' ? ' (ataque)' : ' (dano)');
      if (o.k === 'atq' && a.nota) extra = 'situação: ' + a.nota;
    } else if (o.k === 'teste') {
      const s = String(o.s || '');
      if (!STATS.some(x => x.chave === s && x.rolavel)) return null;
      const m = modDoTeste(cr, si, s);
      if (!m.ok) return { msg: nome + ': a ficha não tem ' + s, total: null };
      expr = '1d20' + (m.mod >= 0 ? '+' : '') + m.mod;
      rot = nome + ' · ' + STATS.find(x => x.chave === s).rotulo;
    } else return null;
    const r = D.avaliar(expr);
    const d20 = (r.dados || []).find(d => d.lados === 20), nat = d20 ? d20.rolls[0] : null;
    //  🎯 a margem de ameaça do ataque ("19/x3"): o natural dentro dela, se
    //  acertar, é crítico. Um 20 natural sempre acerta e um 1 sempre erra (p. 221).
    const ameaca = o.k === 'atq' && nat != null && nat >= (a.margem || 20);
    let veredito = '', acerta = null;
    if (o.k === 'atq' && o.contra && typeof o.contra.defesa === 'number') {
      acerta = nat === 20 || (nat !== 1 && r.total >= o.contra.defesa);
      //  🧱 (ideia 21) `nota`: a cobertura do alvo pelo mapa (o +5 já está na Defesa)
      veredito = 'contra ' + o.contra.nome + ' (Defesa ' + o.contra.defesa + (o.contra.nota ? ', ' + String(o.contra.nota).slice(0, 80) : '') + '): '
        + (acerta ? (ameaca ? '✔ acerta — 💥 CRÍTICO (' + nat + ' natural, ×' + (a.mult || 2) + ')' : '✔ acerta') : '✖ erra')
        + (!acerta || !ameaca ? (nat === 20 ? ' — 20 natural' : nat === 1 ? ' — 1 natural' : '') : '');
    } else if (ameaca) veredito = nat + ' natural: crítico se acertar (×' + (a.mult || 2) + ')';
    const pericia = [expr, extra, veredito].filter(Boolean).join(' · ');
    if (R && R.publicar) R.publicar({ criatura: '🎲 ' + rot, pericia: pericia, formula: r.detalhe, tipo: 'chat' });
    try { if (window.GA_DadoAnimado && window.GA_DadoAnimado.mostrar) window.GA_DadoAnimado.mostrar(r, rot, expr); } catch (e) {}
    //  💀 1 natural com Falhas Críticas: o mesmo aviso do card
    if (o.k === 'atq' && regraCr(si, 'falhas')) {
      const antes = cr.natural1; cr.natural1 = nat === 1 ? a.nome : '';
      if (cr.natural1 || antes) { salvar(); render(); }
    }
    //  camuflagem/cegueira: o d10 da chance de falha, junto (no "aplicar", ele decide)
    let falhou = false;
    if (o.k === 'atq' && a.falha) {
      const ate = a.falha / 10, rotF = rot + ' — chance de falha ' + a.falha + '% (1' + (ate > 1 ? '–' + ate : '') + ' no d10 = erra)';
      const rf = R && R.rolarEPublicar ? R.rolarEPublicar('1d10', rotF) : D.avaliar('1d10');
      falhou = !!(rf && typeof rf.total === 'number' && rf.total <= ate);
    }
    //  💥 APLICAR NO ALVO (08/12/2026): o ataque que acertou já rola o dano e
    //  devolve um valor por TIPO (a RD de cada tipo é outra conta); a ponte do
    //  Owlbear manda cada um ao alvo. No crítico, só o dado da arma multiplica.
    let danos = null;
    if (o.k === 'atq' && o.aplicar && acerta && !falhou) {
      const crit = ameaca, exprD = crit ? dadoCritico(a.dado, a.mult || 2) : a.dado;
      const em = ' · em ' + o.contra.nome;
      const rd = D.avaliar(exprD);
      if (R && R.publicar) R.publicar({ criatura: '💥 ' + nome + ' · ' + a.nome + ' (dano' + (crit ? ', crítico ×' + (a.mult || 2) : '') + ')',
        pericia: exprD + (a.tipo ? ' de ' + a.tipo : '') + em, formula: rd.detalhe, tipo: 'chat' });
      danos = [{ valor: Math.max(0, rd.total | 0), tipo: a.tipo || '' }];
      (a.extras || []).forEach(x => {
        const rx = D.avaliar(x.d);
        if (R && R.publicar) R.publicar({ criatura: '💥 ' + nome + ' · ' + a.nome + ' (mais ' + x.tipo + ')', pericia: x.d + ' de ' + x.tipo + em, formula: rx.detalhe, tipo: 'chat' });
        const v = Math.max(0, rx.total | 0), igual = danos.find(d => d.tipo === x.tipo);
        if (igual) igual.valor += v; else danos.push({ valor: v, tipo: x.tipo });
      });
    }
    const conta = danos ? ' → 💥 ' + danos.map(d => d.valor + (d.tipo ? ' de ' + d.tipo : '')).join(' + ') : '';
    return { msg: '🎲 ' + rot + ': ' + r.total + (veredito ? ' — ' + veredito : '') + (falhou ? ' — ✖ a chance de falha pegou' : '') + conta,
      total: r.total, nat: nat, acerta: acerta, critico: !!(acerta && ameaca), falhou: falhou, danos: danos, ataque: a ? a.nome : '' };
  }
  function emCombate() {
    const crs = criaturasDaLuta();
    //  🐾 (59) e os capangas das cenas delas, cada um a sua mini-ficha
    return crs.map(criaturaParaFora).concat(membrosDaLuta(crs));
  }
  //  🐾 (59) os capangas das cenas de quem está na luta (mesmo que quem os
  //  chamou tenha saído do card), como criaturas pequenas
  function membrosDaLuta(crs) {
    const cenas = [];
    (crs || []).forEach(cr => { const c = cr && cenaDaCriatura(cr.id); if (c && cenas.indexOf(c) < 0) cenas.push(c); });
    const out = [];
    if (!cenas.some(c => Array.isArray(c.capangas) && c.capangas.length)) return out;
    const comb = combatentesAgora();
    cenas.forEach(c => (Array.isArray(c.capangas) ? c.capangas : []).forEach(g => {
      const v = vistaDoGrupo(g, comb), de = (c.criaturas || []).find(x => x.id === g.de) || null;
      const h = de && g.hab ? habilidadesDaCriatura(de).find(x => x.n === g.hab) : null;
      v.membros.forEach(mb => out.push(membroParaFora(v, mb, de, h)));
    }));
    return out;
  }
  //  a mini-ficha no formato do criaturaParaFora: o Owlbear (o PV no token, o
  //  🐉 Ficha com a Defesa e o 💥), a fila 🗡 (a Defesa e as imunidades) e o
  //  painel da vez leem as duas do mesmo jeito. `capanga` diz de onde veio.
  function membroParaFora(v, mb, de, h) {
    const si = de ? sessaoDaCriatura(de.id) : -1, resist = {};
    //  "falham em todo teste": sem número; "usam os valores de X com −5": os de X menos isso
    if (!v.falham && v.menos && de) ['fortitude', 'reflexos', 'vontade'].forEach(k => { const m = modDoTeste(de, si, k); if (m.ok) resist[k] = m.mod - v.menos; });
    const F = window.GA_Ficha, d = v.desloc != null && isFinite(v.desloc) ? Number(v.desloc) : null;
    const ataques = v.dano ? [{ nome: v.enxame ? 'Enxame' : 'Dano', corpo: true, bonus: '', dado: v.dano, dentro: v.dano + (mb.tipo ? ' ' + mb.tipo : ''),
      falha: 0, nota: '', margem: 20, mult: 2, tipo: mb.tipo || '', extras: [], semAtaque: true, area: v.area || '' }] : [];
    return {
      id: mb.id, nome: mb.nome,
      pv: { atual: mb.pv, max: mb.max },
      condicoes: mb.cond.slice(),
      desloc: d,
      deslocAgora: d == null ? null : (F && F.deslocComCondicoes ? F.deslocComCondicoes(d, mb.conds) : { m: d, notas: [], duasAcoes: true }),
      resist: resist,
      morto: mb.morto,
      areas: [],
      ficha: { nd: '', tipo: 'capanga de ' + String(v.deNome || '?'), defesa: v.defesa != null ? v.defesa : null, pm: null, testes: Object.assign({}, resist),
        sentidos: '', defesas: v.imune ? 'imunidade a ' + v.imune : '', pericias: '', cab: '',
        ataques: ataques, habilidades: h ? [{ n: h.n, m: h.m || '', t: String(h.t || '') }] : [] },
      defesaAlvo: v.defesa != null ? v.defesa : null,
      rdDist: [],
      capanga: { g: String(v.id), k: mb.k, de: String(v.deNome || ''), deId: String(v.de || ''), linha: mb.linha || '' },
    };
  }
  //  a mini-ficha de um id ("<grupo>-k<n>"), como o daCriatura devolve
  function membroForaPorId(mb) {
    const v = vistaDoGrupo(mb.g, combatentesAgora()), eu = v.membros.find(x => x.k === mb.k);
    if (!eu) return null;
    const de = (mb.c.criaturas || []).find(x => x.id === mb.g.de) || null;
    const h = de && mb.g.hab ? habilidadesDaCriatura(de).find(x => x.n === mb.g.hab) : null;
    return membroParaFora(v, eu, de, h);
  }
  //  🐾 (59) o dano, a cura e a condição que chegam numa mini-ficha (pelo
  //  Owlbear, pela fila 🗡, pelo painel da vez): o mesmo recado do card
  function aplicarNoMembro(mb, acao) {
    const g = mb.g, n = v => Math.max(0, Math.round(Number(v) || 0)), partes = [];
    const eu = vistaDoGrupo(g, combatentesAgora()).membros.find(x => x.k === mb.k);
    if (!eu || !acao) return '';
    let pv = eu.pv, mexeu = false;
    if (n(acao.dano)) { pv -= n(acao.dano); mexeu = true; partes.push('−' + n(acao.dano) + ' PV' + (acao.tipoDano ? ' de ' + String(acao.tipoDano).slice(0, 30) : '')); }
    if (n(acao.cura)) {
      //  "desaparecem quando mortos": o que sumiu não volta com cura
      if (eu.morto && g.somem) partes.push('sumiu ao cair: a cura não o traz de volta');
      else { const antes = pv; pv = Math.min(eu.max, Math.max(pv, 0) + n(acao.cura)); mexeu = true; partes.push(pv > antes ? '+' + (pv - antes) + ' PV' : 'PV já no máximo'); }
    }
    if (mexeu) {
      guardarPvDoMembro(g, mb.k, pv);
      if (pv <= 0 && !eu.morto) { marcarMembro(g, mb.k, true); partes.push('💀 caiu'); }
      else if (pv > 0 && eu.morto) { marcarMembro(g, mb.k, false); partes.push('de pé'); }
    }
    const FD = window.GA_FichaData;
    (FD && FD.separarCondicoes ? FD.separarCondicoes(acao.condicao) : acao.condicao ? [acao.condicao] : []).forEach(umaCond => {
      const ch = chaveDaCondicao(umaCond);
      if (!ch) return;
      if (!g.cond || typeof g.cond !== 'object' || Array.isArray(g.cond)) g.cond = {};
      const lista = Array.isArray(g.cond[mb.k]) ? g.cond[mb.k] : (g.cond[mb.k] = []), i = lista.indexOf(ch);
      if (acao.tirar) { if (i >= 0) { lista.splice(i, 1); partes.push('sem ' + COND_POR_CHAVE[ch].nome); } }
      else if (i < 0) { lista.push(ch); partes.push(COND_POR_CHAVE[ch].nome); }
      if (!lista.length) delete g.cond[mb.k];
    });
    if (g.cond && !Object.keys(g.cond).length) delete g.cond;
    if (!partes.length) return '';
    salvar(); repintarCapangas();
    return partes.join(' · ');
  }
  //  🐾 (59) o 💥 e o 🎲 do 🐉 Ficha do Owlbear numa mini-ficha: o capanga não
  //  rola ataque (a ação padrão causa o dano); o teste só com os valores de quem chamou
  function rolarDoMembro(mb, o) {
    if (!o) return null;
    const v = vistaDoGrupo(mb.g, combatentesAgora()), eu = v.membros.find(x => x.k === mb.k);
    if (!eu) return null;
    if (o.k === 'atq' || o.k === 'dano') {
      const r = danoDoCapanga(mb.g.id, eu.nome, o.contra && o.contra.nome ? String(o.contra.nome) : '', eu.tipo);
      return r ? Object.assign(r, { semAtaque: true }) : null;
    }
    if (o.k !== 'teste') return null;
    const s = String(o.s || ''), D = window.GA_Dados, R = window.GA_Rolagens;
    const de = (mb.c.criaturas || []).find(x => x.id === mb.g.de) || null, mod = membroParaFora(v, eu, de, null).resist[s];
    if (typeof mod !== 'number' || !D || !D.avaliar) return { msg: eu.nome + ': ' + (v.falham ? 'falha em todo teste (o texto diz)' : 'a mini-ficha não tem esse teste'), total: null };
    const expr = '1d20' + (mod >= 0 ? '+' : '') + mod, r = D.avaliar(expr), rot = eu.nome + ' · ' + ((STATS.find(x => x.chave === s) || {}).rotulo || s);
    if (R && R.publicar) R.publicar({ criatura: '🎲 ' + rot, pericia: expr, formula: r.detalhe, tipo: 'chat' });
    return { msg: '🎲 ' + rot + ': ' + r.total, total: r.total };
  }
  //  Uma criatura como o Owlbear e o painel 🐉 da vez a leem. `ca` e `inv`
  //  só aparecem quando a ficha tem (o resumo do Owlbear não muda de forma).
  function criaturaParaFora(cr) {
    const st = cr.stats || {}, pv = st.pv || {}, d = st.deslocamento || {};
    const max = numeroDoPv(pv.padrao), atual = numeroDoPv(pv.atual);
    //  🛡 os testes de resistência, já com o que a mesa soma (o ⚡ resolver do Owlbear rola com eles)
    const si = sessaoDaCriatura(cr.id), resist = {};
    ['fortitude', 'reflexos', 'vontade'].forEach(k => { const m = modDoTeste(cr, si, k); if (m.ok) resist[k] = m.mod; });
    const o = {
      id: cr.id, nome: cr.nome || '(criatura sem nome)',
      pv: { atual: atual == null ? max : atual, max: max },
      condicoes: (cr.condicoesAtivas || []).map(ch => (COND_POR_CHAVE[ch] || {}).nome).filter(Boolean),
      desloc: metrosDe(String(d.atual || '').trim() || d.padrao),
      //  🦶 o de AGORA: as condições do livro mexem nele (a mesma regra da ficha)
      deslocAgora: deslocDaCriatura(cr, metrosDe(String(d.atual || '').trim() || d.padrao)),
      resist: resist,
      morto: !!(cr.statusMorte && !cr.statusMorte.vivo),
      areas: areasDaCriatura(cr),
      //  🦉 (08/12/2026) a ficha dela no Owlbear: Defesa, PM, testes, ataques, habilidades
      ficha: fichaParaFora(cr, si),
      //  🗡 (08/12/2026, ideia 1) a fila 🗡 Ataques do mestre: a Defesa de verdade
      //  (com a Épica, se a mesa usa) e a RD que as distinções dão
      defesaAlvo: defesaComEpica(cr, si).total,
      rdDist: rdDaDistincao(cr),
    };
    //  🐾 (37e) chamado por outra criatura: só quando há (o resumo do Owlbear não muda de forma)
    if (cr.reforco && typeof cr.reforco === 'object') {
      const de = cr.reforco.deId && acharPorId(cr.reforco.deId);
      o.reforco = { de: String((de && de.nome) || cr.reforco.de || ''), deId: de ? String(de.id) : '', rodada: Number(cr.reforco.rodada) || 0, turno: !!cr.reforco.turno, proxima: !!cr.reforco.proxima };
    }
    //  🐉 (37a, 11/12/2026) o painel da vez: a cura acelerada e o 🐾 invocar
    const ca = curaAceleradaDe(cr), inv = invocacoesDe(cr);
    if (ca) o.ca = ca;
    if (inv.length) o.inv = inv;
    return o;
  }
  //  ✚ CURA ACELERADA (37a, 11/12/2026): "cura acelerada 10/ácido" na linha
  //  das defesas. Ameaças de Arton p. 14: no início do turno ela recupera
  //  esse tanto de PV; o tipo depois da barra é o dano que ela não cura, e
  //  perda de PV também não. Só a da linha das defesas conta: a que uma
  //  habilidade dá ("o orc recebe cura acelerada 10" de uma mutação) depende
  //  de algo que só o mestre sabe se aconteceu.
  function curaAceleradaDe(cr) {
    const t = textoDasLinhas(cr && cr.condicoes).join(' ');
    const m = /\bcura acelerada\s+(\d+)(?:\s*\/\s*([^,;.()]+))?/i.exec(t);
    const v = m ? Number(m[1]) : 0;
    return v > 0 ? { v: v, exceto: m[2] ? m[2].trim().slice(0, 40) : '' } : null;
  }
  function rdDaDistincao(cr) {
    return efeitosDaCriatura(cr).filter(x => x.ef.tipo === 'rd' && x.ef.modo !== 'condicional')
      .map(x => ({ v: Number(_valorOuFn(x.ef.valorRD, x.n)) || 0, t: String(x.ef.tipoDano || ''), de: (x.poder && x.poder.nome) || '' }))
      .filter(x => x.v > 0);
  }
  function deslocDaCriatura(cr, m) {
    if (m == null) return null;
    const F = window.GA_Ficha;
    m = Math.max(0, m + somaDaArea(cr, 'desloc'));
    return F && F.deslocComCondicoes ? F.deslocComCondicoes(m, cr.condicoesAtivas || []) : { m: m, notas: [], duasAcoes: true };
  }
  function chaveDaCondicao(txt) {
    const t = String(txt == null ? '' : txt).trim();
    if (COND_POR_CHAVE[t]) return t;
    const n = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
    const c = CONDICOES.find(x => n(x.nome) === n(t));
    return c ? c.chave : '';
  }
  function aplicarNaCriatura(id, acao) {
    //  🐾 (59) a mini-ficha de um capanga
    const mb = membroPorId(id);
    if (mb) return aplicarNoMembro(mb, acao);
    const cr = acharPorId(id);
    if (!cr || !cr.stats || !acao) return '';
    const partes = [], n = v => Math.max(0, Math.round(Number(v) || 0)), porQue = String(acao.porQue || '').slice(0, 60);
    const pv = cr.stats.pv;
    if (pv && (n(acao.dano) || n(acao.cura))) {
      const max = numeroDoPv(pv.padrao), atual0 = numeroDoPv(pv.atual), atual = atual0 == null ? max : atual0;
      if (atual != null) {
        const antes = window.GA_HistoricoJogo && window.GA_HistoricoJogo.foto(cr, ['stats.pv.atual']);
        let novo = atual;
        if (n(acao.dano)) { novo -= n(acao.dano); partes.push('−' + n(acao.dano) + ' PV' + (acao.tipoDano ? ' de ' + String(acao.tipoDano).slice(0, 30) : '')); }
        //  o recado diz o que ENTROU (11/12/2026): a cura de 99 num goblin a 5 do
        //  máximo devolve 5, e o eco dizia "+99" — a ficha do jogador já dizia o ganho
        if (n(acao.cura)) {
          const antesDaCura = novo;
          novo = max == null ? novo + n(acao.cura) : Math.max(novo, Math.min(max, novo + n(acao.cura)));
          partes.push(novo > antesDaCura ? '+' + (novo - antesDaCura) + ' PV' : 'PV já no máximo');
        }
        pv.atual = String(novo);
        //  `via`: quem mandou (o 🗡 ataque de um jogador, 08/12/2026); sem ele, foi o Owlbear
        if (antes && novo !== atual) window.GA_HistoricoJogo.registrar('criatura:' + cr.id, (cr.nome || 'Criatura') + ': ' + partes.join(' ') + (porQue ? ' (' + porQue + ')' : '') + ' — ' + (acao.via ? String(acao.via).slice(0, 60) : 'pelo Owlbear'), antes, cr);
      }
    }
    //  🔥 (04/12/2026) a área da criatura caiu no mapa: o PM dela sai (nunca abaixo de 0)
    const pmSt = cr.stats.pm;
    if (pmSt && n(acao.gastaPm)) {
      const max = numeroDoPv(pmSt.padrao), a0 = numeroDoPv(pmSt.atual), atual = a0 == null ? max : a0;
      if (atual != null) {
        const antes = window.GA_HistoricoJogo && window.GA_HistoricoJogo.foto(cr, ['stats.pm.atual']);
        pmSt.atual = String(Math.max(0, atual - n(acao.gastaPm)));
        partes.push('−' + n(acao.gastaPm) + ' PM' + (atual < n(acao.gastaPm) ? ' ⚠ não havia PM bastante' : '') + (porQue ? ' (' + porQue + ')' : ''));
        if (antes) window.GA_HistoricoJogo.registrar('criatura:' + cr.id, (cr.nome || 'Criatura') + ': −' + n(acao.gastaPm) + ' PM' + (porQue ? ' (' + porQue + ')' : '') + ' — ' + (acao.via ? String(acao.via).slice(0, 60) : 'pelo Owlbear'), antes, cr);
      }
    }
    //  🦶 metros a mais (ou a menos) NESTA cena: vira o deslocamento "atual" do card
    //  (vazio = o padrão); o mestre volta ao padrão apagando o campo
    if (Number(acao.desloc)) {
      const d = cr.stats.deslocamento || (cr.stats.deslocamento = { padrao: '', atual: '' });
      const agora = metrosDe(String(d.atual || '').trim() || d.padrao);
      if (agora != null) {
        const novo = Math.max(0, agora + Number(acao.desloc));
        d.atual = String(novo).replace('.', ',') + 'm';
        partes.push('deslocamento ' + d.atual + ' nesta cena');
      }
    }
    //  "Cego e Em Chamas" são duas (12/12/2026)
    const FD = window.GA_FichaData;
    (FD && FD.separarCondicoes ? FD.separarCondicoes(acao.condicao) : acao.condicao ? [acao.condicao] : []).forEach(umaCond => {
      const ch = chaveDaCondicao(umaCond);
      if (ch) {
        if (!Array.isArray(cr.condicoesAtivas)) cr.condicoesAtivas = [];
        const antes = window.GA_HistoricoJogo && window.GA_HistoricoJogo.foto(cr, ['condicoesAtivas']);
        const i = cr.condicoesAtivas.indexOf(ch);
        if (acao.tirar) { if (i >= 0) { cr.condicoesAtivas.splice(i, 1); partes.push('sem ' + COND_POR_CHAVE[ch].nome); } }
        else if (i < 0) {
          cr.condicoesAtivas.push(ch);
          aplicarBloqueiosImunidade(cr);       // imune não fica com a condição
          partes.push(cr.condicoesAtivas.indexOf(ch) >= 0 ? COND_POR_CHAVE[ch].nome : 'imune a ' + COND_POR_CHAVE[ch].nome);
        }
        if (antes && partes.length) window.GA_HistoricoJogo.registrar('criatura:' + cr.id, 'Alterou condição ' + ch + ' — ' + (acao.via ? String(acao.via).slice(0, 60) : 'pelo Owlbear'), antes, cr);
      }
    });
    if (!partes.length) return '';
    salvar(); render();
    return partes.join(' · ');
  }
  const ouvintesLuta = [];
  function avisarLuta() { ouvintesLuta.forEach(fn => { try { fn(); } catch (e) {} }); }
  //  ── QUANDO UMA CAMPANHA É ENCERRADA (29/10/2026) ───────────────
  //  Encerrar uma campanha apaga a SALA no banco, e nada do que o
  //  mestre preparou: as sessões, as cenas, as criaturas e as anotações
  //  continuam inteiras na conta dele (gaveta `bestiario`). Mas cada
  //  sessão guarda o id da campanha em `s.mesa`, e um id de sala que não
  //  existe mais deixaria essas sessões numa sub-aba fantasma — presentes
  //  no dado e invisíveis na tela. Então elas soltam a etiqueta e voltam
  //  para "Sem campanha", que é onde o mestre as reencontra.
  //  MAS "Sem campanha" vale em TODAS as mesas (09/12/2026): solta, a cena
  //  narrada, as fixadas do Painel e a primeira cena da lista entravam na
  //  iniciativa da campanha SEGUINTE. Por isso a sessão leva `encerrada` (o
  //  nome da campanha) e a trava da iniciativa (refCenaCompativel e
  //  criaturasFixadas) a deixa de fora até o mestre escolher uma campanha no
  //  seletor dela, ou trazê-la pelo aviso da iniciativa. Nada é apagado.
  //  Devolve quantas sessões mudaram de dona, para o aviso poder dizer.
  function soltarDaCampanha(mesaId, nome) {
    const alvo = String(mesaId || '');
    if (!alvo) return 0;
    let n = 0;
    (dados.sessoes || []).forEach(s => {
      if (s.mesa === alvo) { s.mesa = ''; s.encerrada = String(nome || alvo); n++; }
    });
    if (!n) return 0;
    if (dados.campanhaAberta === alvo) dados.campanhaAberta = '';
    salvarAgora();
    render();
    return n;
  }
  //  Quantas sessões e cenas são daquela campanha — o aviso de encerrar
  //  precisa dizer ANTES, não depois.
  function contarDaCampanha(mesaId) {
    const alvo = String(mesaId || '');
    let sessoes = 0, cenas = 0, criaturas = 0;
    (dados.sessoes || []).forEach(s => {
      if (s.mesa !== alvo) return;
      sessoes++;
      (s.cenas || []).forEach(c => { cenas++; criaturas += (c.criaturas || []).length; });
    });
    return { sessoes: sessoes, cenas: cenas, criaturas: criaturas };
  }
  //  TRAZER UMA SESSÃO PARA A CAMPANHA ABERTA (02/11/2026). É o que o
  //  aviso da iniciativa oferece quando descarta uma cena por ser de
  //  outra campanha: em vez de mandar o mestre caçar o seletor no meio
  //  do ⚔ Combates, ele resolve dali. Muda UM campo (`s.mesa`) e é
  //  desfazível pelo mesmo seletor — por isso não guarda versão
  //  anterior nem pede rede de segurança.
  function trazerSessaoPara(sessaoId, mesaId) {
    const alvo = String(mesaId || '');
    const s = (dados.sessoes || []).find(x => x && x.id === sessaoId);
    if (!s || !alvo) return null;
    const de = s.mesa || '';
    s.mesa = alvo;
    delete s.encerrada;
    //  A sub-aba aberta segue a sessão: deixá-la na campanha de onde a
    //  sessão saiu faria ela desaparecer da tela no mesmo clique.
    if (dados.campanhaAberta && dados.campanhaAberta !== alvo) dados.campanhaAberta = alvo;
    salvarAgora();
    render();
    return { nome: s.nome || 'Sessão', de: de, para: alvo, cenas: (s.cenas || []).length };
  }

  //  A LISTA DE MESAS CHEGA DEPOIS DO PRIMEIRO DESENHO (02/11/2026).
  //  `minhasMesas()` vem do banco, e até ela chegar o seletor de
  //  campanha de cada sessão escreve o ID («penitencia») em vez do nome
  //  («Penitência de Azgher»). Dava para viver com isso enquanto o
  //  seletor era decoração; agora que ele é o aviso de que as criaturas
  //  não vão entrar na iniciativa, o mestre precisa LER o nome. Então a
  //  aba se redesenha quando a lista muda — e só quando ela muda, que
  //  redesenhar o Combates inteiro a cada piscada do banco seria caro.
  (function () {
    let visto = '';
    function olhar() {
      if (!window.GA_Mesa || !window.GA_Mesa.aoMudar) return false;
      window.GA_Mesa.aoMudar(function () {
        //  O aoMudar responde NA HORA, e este bloco se registra antes do
        //  init (que fica mais abaixo): sem esta espera, o render() rodava
        //  com o esqueleto de `dados` e quebrava em `dados.painel` — um
        //  aviso no console a cada carga (revisão de 25/11/2026).
        if (!jaCarregou) return;
        let agora = '';
        try { agora = JSON.stringify(window.GA_Mesa.minhasMesas() || {}); } catch (e) {}
        agora += '|' + ((window.GA_Mesa.mesaId && window.GA_Mesa.mesaId()) || '');
        if (agora === visto) return;
        visto = agora;
        try { render(); } catch (e) { console.warn('[monstros] redesenho:', e && e.message); }
      });
      return true;
    }
    if (!olhar()) document.addEventListener('DOMContentLoaded', olhar, { once: true });
  })();

  //  As regras da mesa mudaram: a ficha da criatura se redesenha. O
  //  regras-mesa.js carrega DEPOIS deste arquivo, por isso a espera.
  function ouvirRegras() {
    if (window.GA_RegrasMesa) window.GA_RegrasMesa.aoMudar(() => {
      const a = document.activeElement;
      //  quem está digitando numa ficha de criatura não perde o campo
      const digitando = a && a.closest && a.closest('#monstros') && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && a.type !== 'checkbox';
      if (!digitando && document.querySelector('#monstros .mz-criatura')) render();
    });
  }
  if (document.readyState === 'complete') ouvirRegras(); else document.addEventListener('DOMContentLoaded', ouvirRegras);
  window.GA_Combates = {
    cenaParaIniciativa: cenaParaIniciativa,
    soltarDaCampanha: soltarDaCampanha,
    contarDaCampanha: contarDaCampanha,
    trazerSessaoPara: trazerSessaoPara,
    //  🦉 o Owlbear (js/owlbear.js): quem está na luta, mexer nela, e o aviso
    emCombate: emCombate,
    _areaDaLinha: areaDaLinha,
    _habilidades: habilidadesDaCriatura,
    _ataques: ataquesDe,
    _lerDentro: lerDentro,
    _tipoPeloNome: tipoPeloNome,
    aplicar: aplicarNaCriatura,
    //  🦉 o 🎯/💥/🎲 da ficha da criatura no Owlbear (08/12/2026)
    rolarDoMapa: rolarDoMapa,
    //  🐉 o painel da vez (37a, 11/12/2026): qualquer criatura pelo id (a do
    //  🐉 do card pode estar fora da luta) e o 🐾 invocar dela
    daCriatura: id => { const mb = membroPorId(id); if (mb) return membroForaPorId(mb); const cr = acharPorId(id); return cr && cr.stats ? criaturaParaFora(cr) : null; },
    //  🐾 (59) a mini-ficha de um capanga: de que grupo, que índice e que linha
    membro: id => { const mb = membroPorId(id); return mb ? { g: String(mb.g.id), k: mb.k, linha: mb.linha } : null; },
    ehCapanga: id => !!membroPorId(id),
    _nomeDeMembro: nomeDeMembro, _singular: singularDoNome, _membrosDaLuta: () => membrosDaLuta(criaturasDaLuta()), _alternarMembro: alternarMembro,
    invocar: invocarPeloPainel,
    _curaAcelerada: curaAceleradaDe,
    _testeDaHabilidade: testeDaHabilidade, _leitor: { habilidades: habilidadesDaCriatura, areas: areasDaCriatura, areaDoTexto: areaDoTexto, alvosDoTexto: alvosDoTexto, danoDoTexto: danoDoTexto, separar: separarHabilidadesDasMagias },
    //  ⟳ os usos (37c): o painel 🐉 marca, recarrega e lê
    usosDe: usosDe, usar: usarHabilidade, recarregar: recarregarHabilidade,
    usarPeloNome: usarPeloNome, recarregarPeloNome: recarregarPeloNome, usoCurto: usoCurto, _blocoNaoProntas: blocoNaoProntas,
    //  🐾 o grupo de capangas (37d): o painel da vez do capanga e o do invocador
    capangasDe: capangasDe, chamadosDe: chamadosDe, grupoDaLinha: grupoDaLinha, danoDoCapanga: danoDoCapanga,
    capangaCaiu: capangaCaiu, menosUmCapanga: menosUmCapanga,
    _capangaDoTexto: capangaDoTexto, _invocacoesDe: invocacoesDe, _blocoCapangas: blocoCapangas, _reforcoDoTexto: reforcoDoTexto, _fichaDoReforco: fichaDoReforco, _fimDaCenaDasCriaturas: fimDaCenaDasCriaturas, _clonarCena: clonarCena,
    _limite: limiteDaHabilidade, _estadoDoUso: estadoDoUso, _fimDaCena: fimDaCenaDasCriaturas, _marcasDaCena: marcasDaCena,
    condicoes: () => CONDICOES.filter(c => c.cat !== 'item').map(c => ({ chave: c.chave, nome: c.nome })),
    aoMudar: fn => { if (typeof fn === 'function') ouvintesLuta.push(fn); },
  };

  //  ── FIXAR TODA A CENA NO PAINEL (17/10/2026) ───────────────────
  //  O "◫ fixar" de cada ficha, um por um, é rápido pra 2-3 criaturas e
  //  cansativo pra 9. Usa a MESMA cena que a Iniciativa vai pegar
  //  (`refCenaCompativel`, já travada por campanha) e fixa/solta todo
  //  mundo dela — criaturas e perigos complexos — de uma vez.
  function idsDaCenaAtual() {
    const r = refCenaCompativel();
    if (!r.ref) return { ids: [], nome: '' };
    const c = dados.sessoes[r.ref.si].cenas[r.ref.ci];
    if (!c) return { ids: [], nome: '' };
    const ids = (c.criaturas || []).map(cr => cr.id).concat((c.perigos || []).map(pg => pg.id));
    return { ids: ids, nome: c.nome || 'Cena' };
  }
  function alternarFixarCena() {
    const info = idsDaCenaAtual();
    if (!info.ids.length) return;
    const todasFixadas = info.ids.every(id => dados.painel.indexOf(id) >= 0);
    if (todasFixadas) {
      // solta só as DESTA cena — o que foi fixado à mão, de outra cena
      // ou outra sessão, continua no painel
      dados.painel = dados.painel.map(id => (id && info.ids.indexOf(id) >= 0) ? null : id);
    } else {
      info.ids.forEach(id => { if (dados.painel.indexOf(id) < 0) _alternarFixado(id); });
    }
    salvar(); render();
  }

  //  Acha uma criatura/perigo pelo id em QUALQUER sessão — sem passar por
  //  `catalogoFichas()`/`sessoesVisiveis()`, que são filtradas pela aba de
  //  campanha aberta na tela. Quem está FIXADO no painel pode ser de uma
  //  sessão que não é a da aba aberta agora — recolher/expandir "todas"
  //  não pode depender de qual aba o mestre deixou selecionada.
  function acharPorId(id) {
    for (let si = 0; si < dados.sessoes.length; si++) {
      const cenas = dados.sessoes[si].cenas;
      for (let ci = 0; ci < cenas.length; ci++) {
        const c = cenas[ci];
        const cr = (c.criaturas || []).find(x => x.id === id);
        if (cr) return cr;
        const pg = (c.perigos || []).find(x => x.id === id);
        if (pg) return pg;
      }
    }
    return null;
  }
  function alternarAbertasPainel(v) {
    dados.painel.forEach(id => {
      if (!id) return;
      const obj = acharPorId(id);
      if (obj) obj.painelAberto = v;
    });
    salvar(); render();
  }

  // ── INICIALIZAÇÃO ────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const secao = document.getElementById('monstros');
    if (!secao) return;

    ouvirRetratoQuebrado();
    carregar();
    render();
    montarLateral();
    renderLog();

    // os efeitos em área do mestre: quando mudam, redesenha os cards — cada
    // criatura mostra os efeitos que a miram (casados por nome). O guarda do
    // foco evita arrancar o cursor de uma caixa que o mestre está editando.
    if (window.GA_EfeitosArea && window.GA_EfeitosArea.aoMudar) {
      window.GA_EfeitosArea.aoMudar(function () {
        if (secao.contains(document.activeElement)) return;
        render();
      });
    }
    //  🐾 (37d) o 💀 de um capanga na Iniciativa (ou a linha que saiu): o
    //  contador do grupo acompanha, sem redesenhar a página
    if (window.GA_Iniciativa && window.GA_Iniciativa.aoMudar) window.GA_Iniciativa.aoMudar(repintarCapangas);
    //  🐾 (16/12/2026) o bestiário chegou: o molde emprestado ("veja Acólito de
    //  Kally") e o reforço pelo nome agora se acham
    document.addEventListener('ga-pacote', e => {
      if (!(e.detail && e.detail.nome === 'bestiario')) return;
      Object.keys(_moldes).forEach(k => { delete _moldes[k]; });
      if (!secao.contains(document.activeElement)) render();
    });
    //  📦 a base de poderes chega depois da página (pacote "regras" do
    //  GA_Pacotes, 09/12/2026, ideia 26), e as distinções das criaturas (o
    //  bloco 🎖, os bônus nos botões, as imunidades) saem dela: redesenha
    //  quando ela chega, com o mesmo guarda do foco.
    document.addEventListener('ga-pacote', e => {
      if (!(e.detail && e.detail.nome === 'regras') || secao.contains(document.activeElement)) return;
      render();
    });

    // ouvintes na seção inteira — cobrem o conteúdo, o log E o chat
    secao.addEventListener('click',     aoClicar);
    secao.addEventListener('input',     aoDigitar);
    secao.addEventListener('change',    aoEscolherBackup);
    secao.addEventListener('change',    aoTrocarCampanhaDaSessao);
    secao.addEventListener('change',    aoMudarPvCapanga);
    secao.addEventListener('paste',     aoColar);
    secao.addEventListener('mousedown', aoMousedownToolbar);
    secao.addEventListener('keydown',   aoTeclar);

    // ao abrir a aba Combates, re-ajusta a altura das caixas de texto: no
    // load a seção está oculta (display:none → scrollHeight 0), então o
    // auto-ajuste só pega o conteúdo salvo depois que ela fica visível.
    const navMonstros = document.querySelector('.nav-link[data-section="monstros"]');
    if (navMonstros) {
      navMonstros.addEventListener('click', () => {
        requestAnimationFrame(() => secao.querySelectorAll('.mz-textarea').forEach(autoCrescer));
      });
    }

    // Ao fechar/esconder a aba, só grava se ESTA aba tem edição pendente:
    // uma aba parada (com um retrato talvez velho de todo o bestiário) não
    // escreve por cima do que outra aba salvou. Ver GA_SyncAbas.
    window.addEventListener('beforeunload', () => { if (_sujo) salvarAgora(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && _sujo) salvarAgora();
    });

    // conversa entre abas: se outra aba do navegador gravar o bestiário,
    // esta relê — a menos que tenha edição própria pendente. Ver GA_SyncAbas.
    window.GA_SyncAbas({
      chave: STORAGE_KEY,
      sujo: () => _sujo,
      recarregar: () => { carregar(); render(); avisarLuta(); }
    });

    // vida do veículo alterada na aba Viagem → atualiza o campo aqui (sem re-render)
    window.addEventListener('ga-veiculo-pv', function (e) {
      const d = e.detail || {};
      document.querySelectorAll('input[data-vpv="' + d.viagemId + '"]').forEach(function (inp) {
        if (document.activeElement !== inp) inp.value = d.pvAtual;
      });
    });
  });


  // ── A GAVETA DA CONTA (18/09/2026) ──────────────────────────────
  //  O bestiário é a maior área (370 KB) e a que mais se ganha em ter
  //  na conta. Também é a primeira que NÃO pode subir inteira: na mesma
  //  chave moram o acervo (`sessoes`) e o estado desta tela —
  //  `cenaNarrada`, `painel`, `campanhaAberta`, `modoPainel` — que
  //  mudam a cada clique enquanto se narra.
  //
  //  Não é questão de tamanho: as sessões são 370 dos 370 KB. É que sem
  //  a poda, narrar outra cena contaria como mudança de CONTEÚDO — a
  //  cada clique subiriam 370 KB, e a tela do outro aparelho pularia
  //  junto. O `log` também fica de fora: rolagem é registro da sessão,
  //  não acervo (a mesma regra que deixou o fichaRolagens fora).
  function acervoDaqui(texto) {
    const d = JSON.parse(texto);
    return JSON.stringify({ sessoes: Array.isArray(d.sessoes) ? d.sessoes : [] });
  }

  //  O caminho de volta: o acervo vem de lá, o estado de tela fica daqui.
  //  E os ponteiros efêmeros são CONFERIDOS — `painel` e `cenaNarrada`
  //  guardam ids, e um id que veio do outro aparelho pode não existir
  //  mais no acervo que chegou. Apontar para o vazio deixaria o painel
  //  de combate mudo, sem dizer por quê.
  function idsDoAcervo(v, achados) {
    if (!v || typeof v !== 'object') return achados;
    if (Array.isArray(v)) { v.forEach(function (x) { idsDoAcervo(x, achados); }); return achados; }
    Object.keys(v).forEach(function (k) {
      if (k === 'id' && typeof v[k] === 'string') achados[v[k]] = true;
      else idsDoAcervo(v[k], achados);
    });
    return achados;
  }
  function mesclarDaConta(texto) {
    const deLa = JSON.parse(texto);
    let aqui = {};
    try { aqui = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (e) { aqui = {}; }
    aqui.sessoes = Array.isArray(deLa.sessoes) ? deLa.sessoes : [];
    const ids = idsDoAcervo(aqui.sessoes, {});
    if (Array.isArray(aqui.painel)) aqui.painel = aqui.painel.map(function (id) { return ids[id] ? id : null; });
    if (aqui.cenaNarrada && !ids[aqui.cenaNarrada]) aqui.cenaNarrada = null;
    return JSON.stringify(aqui);
  }

  (function () {
    const inscricao = {
      nome: 'bestiario',
      rotulo: 'Bestiário e combates',
      chave: STORAGE_KEY,
      politica: 'perguntar',
      paraGuardar: acervoDaqui,
      mesclar: mesclarDaConta,
      aoReceber: function () { carregar(); render(); }
    };
    if (window.GA_Gaveta) window.GA_Gaveta.registrar(inscricao);
    else (window.GA_GavetaFila = window.GA_GavetaFila || []).push(inscricao);
  })();

})();
