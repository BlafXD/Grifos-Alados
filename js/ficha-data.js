// ════════════════════════════════════════════════════════════════════
//  FICHA-DATA.JS — as tabelas da ficha DE PERSONAGEM (Tormenta 20 JdA)
//  Localização: /grifos-alados/js/ficha-data.js
//
//  ⚠ ESTE ARQUIVO É SÓ DOS JOGADORES. Ele não conhece criatura, ameaça
//  nem bestiário, e nada daqui é importado por js/monstros.js ou pela
//  aba ⚗ Criar Ameaça — decisão dele, em 08/09/2026: "qualquer coisa
//  que se relacione a ficha dos jogadores é somente dos JOGADORES".
//  Sim, as 29 perícias também estão em js/criar-ameaca-data.js, com os
//  mesmos atributos-chave; a duplicação é de propósito e está anotada em
//  docs/ficha-do-jogador.md ("O que eu NÃO juntei").
//
//  Fonte: Tormenta 20 — Edição Jogo do Ano. Conferido no PDF em
//  08/09/2026: Tabela 2-1 (p. 115) para as perícias, e o bloco
//  "Pontos de Vida / Pontos de Mana" de cada classe no Capítulo 2.
//  As classes de fora do básico (10/09/2026) vêm do Deuses de Arton
//  (o Frade) e do Heróis de Arton (o Treinador e as 14 variantes).
// ════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // ── ATRIBUTOS ──────────────────────────────────────────────────
  //  Em T20 o valor do atributo JÁ É o modificador: Força 3 soma +3.
  //  Não há a conta de (valor − 10) ÷ 2 de outros sistemas.
  const ATRIBUTOS = [
    { chave: 'for', nome: 'Força',        curto: 'For' },
    { chave: 'des', nome: 'Destreza',     curto: 'Des' },
    { chave: 'con', nome: 'Constituição', curto: 'Con' },
    { chave: 'int', nome: 'Inteligência', curto: 'Int' },
    { chave: 'sab', nome: 'Sabedoria',    curto: 'Sab' },
    { chave: 'car', nome: 'Carisma',      curto: 'Car' },
  ];

  // ── AS 29 PERÍCIAS (Tabela 2-1, p. 115) ────────────────────────
  //  atr        atributo-chave
  //  treinada   só pode ser USADA se for treinada (o site avisa, não proíbe)
  //  armadura   sofre a penalidade de armadura — são só três
  //  resist     é um dos três testes de resistência (destaque próprio)
  //  ataque     é com ela que se faz teste de ataque (Luta / Pontaria)
  //  multipla   pode ser tomada VÁRIAS vezes, cada uma com a sua
  //             especialidade — só Ofício, e é o próprio livro que diz:
  //             "Ofício na verdade são várias perícias diferentes"
  //             (p. 121). Um alquimista e um engenhoqueiro são duas
  //             perícias, com treino e bônus separados.
  const PERICIAS = [
    { chave: 'acrobacia',     nome: 'Acrobacia',     atr: 'des', treinada: false, armadura: true  },
    { chave: 'adestramento',  nome: 'Adestramento',  atr: 'car', treinada: true,  armadura: false },
    { chave: 'atletismo',     nome: 'Atletismo',     atr: 'for', treinada: false, armadura: false },
    { chave: 'atuacao',       nome: 'Atuação',       atr: 'car', treinada: true,  armadura: false },
    { chave: 'cavalgar',      nome: 'Cavalgar',      atr: 'des', treinada: false, armadura: false },
    { chave: 'conhecimento',  nome: 'Conhecimento',  atr: 'int', treinada: true,  armadura: false },
    { chave: 'cura',          nome: 'Cura',          atr: 'sab', treinada: false, armadura: false },
    { chave: 'diplomacia',    nome: 'Diplomacia',    atr: 'car', treinada: false, armadura: false },
    { chave: 'enganacao',     nome: 'Enganação',     atr: 'car', treinada: false, armadura: false },
    { chave: 'fortitude',     nome: 'Fortitude',     atr: 'con', treinada: false, armadura: false, resist: true },
    { chave: 'furtividade',   nome: 'Furtividade',   atr: 'des', treinada: false, armadura: true  },
    { chave: 'guerra',        nome: 'Guerra',        atr: 'int', treinada: true,  armadura: false },
    { chave: 'iniciativa',    nome: 'Iniciativa',    atr: 'des', treinada: false, armadura: false },
    { chave: 'intimidacao',   nome: 'Intimidação',   atr: 'car', treinada: false, armadura: false },
    { chave: 'intuicao',      nome: 'Intuição',      atr: 'sab', treinada: false, armadura: false },
    { chave: 'investigacao',  nome: 'Investigação',  atr: 'int', treinada: false, armadura: false },
    { chave: 'jogatina',      nome: 'Jogatina',      atr: 'car', treinada: true,  armadura: false },
    { chave: 'ladinagem',     nome: 'Ladinagem',     atr: 'des', treinada: true,  armadura: true  },
    { chave: 'luta',          nome: 'Luta',          atr: 'for', treinada: false, armadura: false, ataque: 'corpo a corpo' },
    { chave: 'misticismo',    nome: 'Misticismo',    atr: 'int', treinada: true,  armadura: false },
    { chave: 'nobreza',       nome: 'Nobreza',       atr: 'int', treinada: true,  armadura: false },
    { chave: 'oficio',        nome: 'Ofício',        atr: 'int', treinada: true,  armadura: false, multipla: true },
    { chave: 'percepcao',     nome: 'Percepção',     atr: 'sab', treinada: false, armadura: false },
    { chave: 'pilotagem',     nome: 'Pilotagem',     atr: 'des', treinada: true,  armadura: false },
    { chave: 'pontaria',      nome: 'Pontaria',      atr: 'des', treinada: false, armadura: false, ataque: 'à distância' },
    { chave: 'reflexos',      nome: 'Reflexos',      atr: 'des', treinada: false, armadura: false, resist: true },
    { chave: 'religiao',      nome: 'Religião',      atr: 'sab', treinada: true,  armadura: false },
    { chave: 'sobrevivencia', nome: 'Sobrevivência', atr: 'sab', treinada: false, armadura: false },
    { chave: 'vontade',       nome: 'Vontade',       atr: 'sab', treinada: false, armadura: false, resist: true },
  ];

  // ── AS 16 CLASSES BÁSICAS: só o que é conta ────────────────────
  //  pvBase   PV do 1º nível (+ Constituição)
  //  pvNivel  PV por nível depois do 1º (+ Constituição)
  //  pmNivel  PM por nível
  //  pmAtr    o atributo que a classe SOMA no total de PM — uma vez, não
  //           por nível: "você soma seu Carisma no seu total de PM"
  //           (bardo, p. 44). Faltou na primeira leva, e era o PM a menos
  //           de todo conjurador da mesa (10/09/2026).
  //           'chave' é o arcanista: o atributo é o do Caminho (Bruxo e
  //           Mago, Int; Feiticeiro, Car — p. 37), e a ficha usa o da CD,
  //           que é esse mesmo. O paladino entra pelo Abençoado (p. 82).
  //           O MESMO atributo não soma duas vezes: "um clérigo/druida
  //           não soma duas vezes sua Sabedoria nos pontos de mana"
  //           (p. 226). Atributos diferentes, sim.
  //  Poder, proficiência e habilidade de classe NÃO estão aqui: viram
  //  texto no bloco "Habilidades de classe e poderes", que é o combinado.
  //  As 14 do livro básico e mais duas, que os livros trazem como classe
  //  nova, e não como variante de nenhuma:
  //    Frade      Deuses de Arton, p. 39
  //    Treinador  Heróis de Arton, p. 16 ("nova classe básica")
  //  O suplemento que ele usa na mesa traz as duas com os mesmos números.
  const BASICAS = [
    { chave: 'arcanista', nome: 'Arcanista', pvBase:  8, pvNivel: 2, pmNivel: 6, pmAtr: 'chave' },  // p. 37
    { chave: 'barbaro',   nome: 'Bárbaro',   pvBase: 24, pvNivel: 6, pmNivel: 3 },
    { chave: 'bardo',     nome: 'Bardo',     pvBase: 12, pvNivel: 3, pmNivel: 4, pmAtr: 'car' },    // p. 44
    { chave: 'bucaneiro', nome: 'Bucaneiro', pvBase: 16, pvNivel: 4, pmNivel: 3 },
    { chave: 'cacador',   nome: 'Caçador',   pvBase: 16, pvNivel: 4, pmNivel: 4 },
    { chave: 'cavaleiro', nome: 'Cavaleiro', pvBase: 20, pvNivel: 5, pmNivel: 3 },
    { chave: 'clerigo',   nome: 'Clérigo',   pvBase: 16, pvNivel: 4, pmNivel: 5, pmAtr: 'sab' },    // p. 57
    { chave: 'druida',    nome: 'Druida',    pvBase: 16, pvNivel: 4, pmNivel: 4, pmAtr: 'sab' },    // p. 61
    { chave: 'frade',     nome: 'Frade',     pvBase: 12, pvNivel: 3, pmNivel: 6, pmAtr: 'sab' },    // Deuses, p. 39
    { chave: 'guerreiro', nome: 'Guerreiro', pvBase: 20, pvNivel: 5, pmNivel: 3 },
    { chave: 'inventor',  nome: 'Inventor',  pvBase: 12, pvNivel: 3, pmNivel: 4 },
    { chave: 'ladino',    nome: 'Ladino',    pvBase: 12, pvNivel: 3, pmNivel: 4 },
    { chave: 'lutador',   nome: 'Lutador',   pvBase: 20, pvNivel: 5, pmNivel: 3 },
    { chave: 'nobre',     nome: 'Nobre',     pvBase: 16, pvNivel: 4, pmNivel: 4 },
    { chave: 'paladino',  nome: 'Paladino',  pvBase: 20, pvNivel: 5, pmNivel: 3, pmAtr: 'car' },    // Abençoado, p. 82
    { chave: 'treinador', nome: 'Treinador', pvBase: 12, pvNivel: 3, pmNivel: 4 },
  ];

  // ── AS 14 CLASSES VARIANTES (Heróis de Arton, p. 22–44) ─────────
  //  "Classes variantes são modificações de suas versões básicas; as
  //  características e habilidades descritas aqui substituem as da
  //  classe básica" (p. 22). O `de` é a básica: sai do cabeçalho de
  //  cada seção e da Tabela 1-2, e as duas coisas batem. (No suplemento,
  //  a mesma tabela sai TORTA do pdftotext e casa guerreiro com
  //  alquimista — nunca tire o par de lá.)
  //  Quando o livro diz "como o inventor básico", o número NÃO está
  //  escrito aqui: vem da básica. Os que estão escritos são os quatro
  //  que o livro troca, e são justamente os que passariam batido:
  //    Burguês, Ermitão   12 PV e 3 por nível (o nobre e o druida: 16 e 4)
  //    Magimarcialista    16 PV e 4 por nível (o bardo: 12 e 3)
  //    Santo              4 PM por nível      (o paladino: 3)
  //  E dois trocam o atributo que somam no PM:
  //    Necromante         Int — "Seu atributo-chave para magias é
  //                       Inteligência" (p. 35), sem Caminho a escolher
  //    Usurpador          Car — "você soma seu Carisma no seu total de
  //                       PM" (p. 41); o clérigo soma Sabedoria
  //  A página ao lado é a do bloco de PV e PM de cada uma.
  const VARIANTES = [
    { chave: 'alquimista',       nome: 'Alquimista',       de: 'inventor'  },                          // p. 22
    { chave: 'atleta',           nome: 'Atleta',           de: 'lutador'   },                          // p. 24
    { chave: 'burgues',          nome: 'Burguês',          de: 'nobre',     pvBase: 12, pvNivel: 3 },  // p. 25
    { chave: 'duelista',         nome: 'Duelista',         de: 'bucaneiro' },                          // p. 27
    { chave: 'ermitao',          nome: 'Ermitão',          de: 'druida',    pvBase: 12, pvNivel: 3 },  // p. 29
    { chave: 'inovador',         nome: 'Inovador',         de: 'guerreiro' },                          // p. 31
    { chave: 'machado-de-pedra', nome: 'Machado de Pedra', de: 'barbaro'   },                          // p. 32
    { chave: 'magimarcialista',  nome: 'Magimarcialista',  de: 'bardo',     pvBase: 16, pvNivel: 4 },  // p. 34
    { chave: 'necromante',       nome: 'Necromante',       de: 'arcanista', pmAtr: 'int' },            // p. 35
    { chave: 'santo',            nome: 'Santo',            de: 'paladino',  pmNivel: 4 },              // p. 37
    { chave: 'seteiro',          nome: 'Seteiro',          de: 'cacador'   },                          // p. 39
    { chave: 'usurpador',        nome: 'Usurpador',        de: 'clerigo',   pmAtr: 'car' },            // p. 40
    { chave: 'vassalo',          nome: 'Vassalo',          de: 'cavaleiro' },                          // p. 41
    { chave: 'ventanista',       nome: 'Ventanista',       de: 'ladino'    },                          // p. 44
  ];

  // As 30 numa lista só. A variante herda da básica o que não reescreve:
  // é o "como o básico" do livro, feito conta.
  const BASICA_POR_CHAVE = {}; BASICAS.forEach(c => { BASICA_POR_CHAVE[c.chave] = c; });
  const CLASSES = BASICAS.concat(VARIANTES.map(v => Object.assign({}, BASICA_POR_CHAVE[v.de], v)));

  // ── O QUE A CLASSE INICIAL DÁ (p. 35 e a ficha de cada classe) ───
  //  Pedido dele em 01/11/2026: "poder escolher a classe inicial, para
  //  receber as perícias iniciais, proficiência, vida inicial…".
  //  PV e PM já estavam aqui desde sempre (pvBase/pvNivel/pmNivel) e a
  //  ficha já os calculava. O que faltava eram as duas linhas que todo
  //  livro imprime em "Características de Classe":
  //    fixas    as perícias treinadas que vêm de graça
  //    ou       quando o livro dá a escolha entre duas ("Luta ou
  //             Pontaria", no bucaneiro, caçador, guerreiro, duelista,
  //             inovador; "Diplomacia ou Intimidação", no nobre)
  //    escolhe  quantas a mais o jogador escolhe
  //    entre    de onde escolher (a lista do livro, na ordem dele)
  //    prof     a linha de proficiências, como o livro escreve
  //  Lidas do -raw dos três livros em 01/11/2026: Tormenta20 JdA (as 14),
  //  Deuses de Arton p. 39 (frade) e Heróis de Arton (treinador + as 14
  //  variantes).
  //  QUEM NÃO ESTÁ AQUI HERDA DA BÁSICA, que é como o livro resolve:
  //  "Perícias. Como o cavaleiro básico" (vassalo), "Como o inventor
  //  básico, mas seu Ofício inicial é alquimista". O mesmo vale para a
  //  proficiência: sem `prof`, vem a da básica — e por isso o VASSALO
  //  tem `prof` próprio, já que ele PERDE a armadura pesada do cavaleiro.
  //  SÓ A PRIMEIRA CLASSE DÁ ISSO: "Quando você ganha o primeiro nível
  //  em uma nova classe, não ganha as perícias treinadas ou proficiências
  //  da nova classe" (p. 35). A ficha diz isso na tela.
  const TREINO_INICIAL = {
    arcanista: { fixas: ['misticismo', 'vontade'], escolhe: 2, entre: ['conhecimento', 'diplomacia', 'enganacao', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'nobreza', 'oficio', 'percepcao'], prof: 'Nenhuma.' },
    barbaro: { fixas: ['fortitude', 'luta'], escolhe: 4, entre: ['adestramento', 'atletismo', 'cavalgar', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pontaria', 'sobrevivencia', 'vontade'], prof: 'Armas marciais e escudos.' },
    bardo: { fixas: ['atuacao', 'reflexos'], escolhe: 6, entre: ['acrobacia', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'furtividade', 'iniciativa', 'intuicao', 'investigacao', 'jogatina', 'ladinagem', 'luta', 'misticismo', 'nobreza', 'percepcao', 'pontaria', 'vontade'], prof: 'Armas marciais.' },
    bucaneiro: { fixas: ['reflexos'], ou: ['luta', 'pontaria'], escolhe: 4, entre: ['acrobacia', 'atletismo', 'atuacao', 'enganacao', 'fortitude', 'furtividade', 'iniciativa', 'intimidacao', 'jogatina', 'luta', 'oficio', 'percepcao', 'pilotagem', 'pontaria'], prof: 'Armas marciais.' },
    cacador: { fixas: ['sobrevivencia'], ou: ['luta', 'pontaria'], escolhe: 6, entre: ['adestramento', 'atletismo', 'cavalgar', 'cura', 'fortitude', 'furtividade', 'iniciativa', 'investigacao', 'luta', 'oficio', 'percepcao', 'pontaria', 'reflexos'], prof: 'Armas marciais e escudos.' },
    cavaleiro: { fixas: ['fortitude', 'luta'], escolhe: 2, entre: ['adestramento', 'atletismo', 'cavalgar', 'diplomacia', 'guerra', 'iniciativa', 'intimidacao', 'nobreza', 'percepcao', 'vontade'], prof: 'Armas marciais, armaduras pesadas e escudos.' },
    clerigo: { fixas: ['religiao', 'vontade'], escolhe: 2, entre: ['conhecimento', 'cura', 'diplomacia', 'fortitude', 'iniciativa', 'intuicao', 'luta', 'misticismo', 'nobreza', 'oficio', 'percepcao'], prof: 'Armaduras pesadas e escudos.' },
    druida: { fixas: ['sobrevivencia', 'vontade'], escolhe: 4, entre: ['adestramento', 'atletismo', 'cavalgar', 'conhecimento', 'cura', 'fortitude', 'iniciativa', 'intuicao', 'luta', 'misticismo', 'oficio', 'percepcao', 'religiao'], prof: 'Escudos.' },
    frade: { fixas: ['religiao', 'vontade'], escolhe: 4, entre: ['adestramento', 'atuacao', 'conhecimento', 'cura', 'diplomacia', 'fortitude', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'misticismo', 'oficio', 'percepcao', 'nobreza'], prof: 'Nenhuma.' },
    guerreiro: { fixas: ['fortitude'], ou: ['luta', 'pontaria'], escolhe: 2, entre: ['adestramento', 'atletismo', 'cavalgar', 'guerra', 'iniciativa', 'intimidacao', 'luta', 'oficio', 'percepcao', 'pontaria', 'reflexos'], prof: 'Armas marciais, armaduras pesadas e escudos.' },
    inventor: { fixas: ['oficio', 'vontade'], escolhe: 4, entre: ['conhecimento', 'cura', 'diplomacia', 'fortitude', 'iniciativa', 'investigacao', 'luta', 'misticismo', 'oficio', 'pilotagem', 'percepcao', 'pontaria'], prof: 'Nenhuma.' },
    ladino: { fixas: ['ladinagem', 'reflexos'], escolhe: 8, entre: ['acrobacia', 'atletismo', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'luta', 'oficio', 'percepcao', 'pilotagem', 'pontaria'], prof: 'Nenhuma.' },
    lutador: { fixas: ['fortitude', 'luta'], escolhe: 4, entre: ['acrobacia', 'adestramento', 'atletismo', 'enganacao', 'furtividade', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pontaria', 'reflexos'], prof: 'Nenhuma.' },
    nobre: { fixas: ['vontade'], ou: ['diplomacia', 'intimidacao'], escolhe: 4, entre: ['adestramento', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'fortitude', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'luta', 'nobreza', 'oficio', 'percepcao', 'pontaria'], prof: 'Armas marciais, armaduras pesadas e escudos.' },
    paladino: { fixas: ['luta', 'vontade'], escolhe: 2, entre: ['adestramento', 'atletismo', 'cavalgar', 'cura', 'diplomacia', 'fortitude', 'guerra', 'iniciativa', 'intuicao', 'nobreza', 'percepcao', 'religiao'], prof: 'Armas marciais, armaduras pesadas e escudos.' },
    treinador: { fixas: ['adestramento', 'vontade'], escolhe: 4, entre: ['atletismo', 'cavalgar', 'diplomacia', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'luta', 'oficio', 'percepcao', 'pontaria', 'reflexos', 'religiao', 'sobrevivencia'], prof: 'Nenhuma.' },
    atleta: { fixas: ['atletismo', 'luta'], escolhe: 4, entre: ['acrobacia', 'adestramento', 'cavalgar', 'cura', 'fortitude', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pilotagem', 'pontaria', 'reflexos'], prof: 'Nenhuma.' },
    burgues: { fixas: ['diplomacia', 'vontade'], escolhe: 6, entre: ['adestramento', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'fortitude', 'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'luta', 'nobreza', 'oficio', 'percepcao', 'pontaria'], prof: 'Nenhuma.' },
    duelista: { fixas: ['reflexos'], ou: ['luta', 'pontaria'], escolhe: 2, entre: ['acrobacia', 'atletismo', 'atuacao', 'diplomacia', 'fortitude', 'iniciativa', 'intimidacao', 'luta', 'oficio', 'percepcao', 'pilotagem', 'pontaria'] },
    ermitao: { fixas: ['sobrevivencia', 'vontade'], escolhe: 2, entre: ['adestramento', 'atletismo', 'cavalgar', 'conhecimento', 'cura', 'fortitude', 'iniciativa', 'intuicao', 'luta', 'misticismo', 'oficio', 'percepcao', 'religiao'], prof: 'Nenhuma.' },
    inovador: { fixas: ['acrobacia'], ou: ['luta', 'pontaria'], escolhe: 2, entre: ['adestramento', 'atletismo', 'conhecimento', 'fortitude', 'guerra', 'iniciativa', 'intimidacao', 'investigacao', 'luta', 'oficio', 'pontaria', 'reflexos'] },
    'machado-de-pedra': { fixas: ['fortitude', 'luta'], escolhe: 2, entre: ['adestramento', 'atletismo', 'cavalgar', 'iniciativa', 'intimidacao', 'oficio', 'percepcao', 'pontaria', 'sobrevivencia', 'vontade'], prof: 'Escudos.' },
    magimarcialista: { fixas: ['atuacao', 'luta'], escolhe: 6, entre: ['acrobacia', 'atletismo', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'fortitude', 'guerra', 'iniciativa', 'jogatina', 'misticismo', 'reflexos'] },
    necromante: { fixas: ['misticismo', 'vontade'], escolhe: 2, entre: ['conhecimento', 'cura', 'diplomacia', 'enganacao', 'fortitude', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'nobreza', 'oficio', 'percepcao'] },
    santo: { fixas: ['religiao', 'vontade'], escolhe: 2, entre: ['adestramento', 'atletismo', 'conhecimento', 'cura', 'diplomacia', 'fortitude', 'guerra', 'iniciativa', 'intuicao', 'luta', 'oficio', 'percepcao'] },
    seteiro: { fixas: ['pontaria', 'sobrevivencia'], escolhe: 6, entre: ['adestramento', 'atletismo', 'cavalgar', 'cura', 'fortitude', 'furtividade', 'iniciativa', 'investigacao', 'luta', 'oficio', 'percepcao', 'reflexos'], prof: 'Armas marciais.' },
    usurpador: { fixas: ['enganacao', 'vontade'], escolhe: 2, entre: ['atuacao', 'conhecimento', 'cura', 'diplomacia', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao', 'misticismo', 'nobreza', 'oficio', 'percepcao', 'reflexos', 'religiao'], prof: 'Nenhuma.' },
    ventanista: { fixas: ['ladinagem', 'reflexos'], escolhe: 8, entre: ['acrobacia', 'atletismo', 'atuacao', 'cavalgar', 'conhecimento', 'diplomacia', 'enganacao', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'nobreza', 'oficio', 'percepcao', 'pilotagem'] },
    alquimista: { nota: 'o Ofício inicial é alquimista' },   // herda o resto da básica
    vassalo: { prof: 'Armas marciais e escudos.' },   // herda o resto da básica
  };
  //  Costura o treino em cada classe: a variante leva o da básica e
  //  escreve por cima só o que o livro dela muda.
  CLASSES.forEach(function (c) {
    const base = TREINO_INICIAL[c.de] || null;
    const meu  = TREINO_INICIAL[c.chave] || null;
    if (base || meu) c.treino = Object.assign({}, base, meu);
  });

  // ── O CAMINHO DO ARCANISTA (p. 37) ──────────────────────────────
  //  "A magia é um poder incrível… Esse poder tem fontes distintas e cada
  //  uma opera conforme suas próprias regras. Escolha uma das opções a
  //  seguir. Uma vez feita, essa escolha não pode ser mudada."
  //  Pedido dele em 01/11/2026: "poder escolher os caminhos do Arcanista e
  //  fazer as coisas automáticas". O Caminho decide quatro coisas que são
  //  CONTA, e é por isso que ele virou dado e não texto:
  //    atr          o atributo-chave, que vai para o total de PM e para a
  //                 CD das magias ("Seu atributo-chave para lançar magias
  //                 é definido pelo seu Caminho… e você soma seu
  //                 atributo-chave no seu total de PM")
  //    magiasBase   quantas magias ele tem no 1º nível (o mago começa com
  //                 uma adicional, "para um total de 4")
  //    soImpar      o feiticeiro aprende "uma magia nova a cada nível
  //                 ímpar (3º, 5º, 7º etc.), em vez de a cada nível"
  //    porCirculo   o mago aprende uma magia adicional "sempre que ganha
  //                 acesso a um novo círculo de magias"
  //  O Caminho mora na LINHA DA CLASSE (c.caminho), não na ficha: quem é
  //  arcanista E outra classe conjuradora tem DOIS atributos-chave, um por
  //  classe, e a ficha guarda um só no campo das CDs.
  //  A variante NECROMANTE não tem Caminho: "Seu atributo-chave para
  //  magias é Inteligência" (Heróis de Arton, p. 35), sem escolha — é por
  //  isso que ela já tem pmAtr: 'int' na tabela acima, e não 'chave'.
  const CAMINHOS = [
    { chave: 'bruxo', nome: 'Bruxo', atr: 'int',
      item: 'foco', itemEx: 'uma varinha, um cajado, um chapéu…',
      magiasBase: 3, soImpar: false, porCirculo: 0,
      texto: 'Você lança magias através de um foco — uma varinha, cajado, chapéu… Para lançar uma magia, precisa empunhar o foco com uma mão (e gesticular com a outra) ou fazer um teste de Misticismo (CD 20 + o custo em PM da magia; se falhar, a magia não funciona, mas você gasta os PM mesmo assim). O foco tem RD 10 e PV iguais à metade dos seus, independentemente de seu material ou forma. Se for danificado, é totalmente restaurado na próxima vez que você recuperar seus PM. Se for destruído (reduzido a 0 PV), você fica atordoado por uma rodada; recuperar um foco destruído ou perdido exige uma semana de trabalho e T$ 100.' },
    { chave: 'feiticeiro', nome: 'Feiticeiro', atr: 'car',
      item: '', itemEx: '',
      magiasBase: 3, soImpar: true, porCirculo: 0,
      texto: 'Você lança magias através de um poder inato que corre em seu sangue. Escolha uma linhagem como origem de seus poderes; você recebe a herança básica da linhagem escolhida. Você não depende de nenhum item ou estudo, mas sua capacidade de aprender magias é limitada — aprende uma magia nova a cada nível ímpar (3º, 5º, 7º etc.), em vez de a cada nível.' },
    { chave: 'mago', nome: 'Mago', atr: 'int',
      item: 'grimório', itemEx: 'as mesmas estatísticas de um foco',
      magiasBase: 4, soImpar: false, porCirculo: 1,
      texto: 'Você lança magias através de estudo e memorização de fórmulas arcanas. Só pode lançar magias MEMORIZADAS; as outras não podem ser lançadas, mesmo que você tenha pontos de mana para tal. Para memorizar, precisa estudar seu grimório por uma hora, e escolhe metade das magias que conhece (se conhece 7, escolhe 3). Pode memorizar uma vez por dia; sem poder estudar, não troca as memorizadas. O grimório tem as mesmas estatísticas de um foco (RD 10 e PV iguais à metade dos seus). Você começa com uma magia adicional (para um total de 4) e, sempre que ganha acesso a um novo círculo de magias, aprende uma magia adicional daquele círculo.' },
  ];

  // ── LINHAGENS SOBRENATURAIS (p. 39) — só o feiticeiro ───────────
  //  "Ao escolher o caminho do feiticeiro, escolha uma linhagem da lista a
  //  seguir. Você recebe a herança básica de sua linhagem e pode
  //  desenvolver as demais através de poderes de arcanista."
  //  São QUATRO nos livros desta casa: as três do básico (Dracônica,
  //  Feérica, Rubra) e a ABENÇOADA, do Deuses de Arton (p. 33, "Nova
  //  Linhagem"). A "linhagem celestial" aparece como pré-requisito da
  //  Apoteose Celestial (Heróis de Arton, p. 54), mas NÃO está impressa em
  //  nenhum dos livros daqui — por isso não está na lista, e a ficha deixa
  //  escrever uma à mão.
  //  As heranças aprimorada e superior vêm pelos poderes Herança
  //  Aprimorada (6º) e Herança Superior (11º), que já estão no
  //  js/poderes-classe-data.js; aqui elas são texto para ler.
  const LINHAGENS = [
    { chave: 'draconica', nome: 'Dracônica',
      sangue: 'Um de seus antepassados foi um majestoso dragão. Escolha um tipo de dano entre ácido, eletricidade, fogo ou frio.',
      //  A única herança básica que é CONTA. A ficha mostra o número já
      //  somado e diz em que campo pô-lo; não entra sozinha no PV porque
      //  "pontos de vida iniciais" é o PV do 1º nível, e o campo que o
      //  recebe (＋ PV máximo) é do jogador.
      pvCarisma: true,
      basica: 'Você soma seu Carisma em seus pontos de vida iniciais e recebe redução de dano 5 ao tipo escolhido.',
      aprimorada: 'Suas magias do tipo escolhido custam −1 PM e causam +1 ponto de dano por dado.',
      superior: 'Você passa a somar o dobro do seu Carisma em seus pontos de vida iniciais e se torna imune a dano do tipo escolhido. Além disso, sempre que reduz um ou mais inimigos a 0 PV ou menos com uma magia do tipo escolhido, recebe uma quantidade de PM temporários igual ao círculo da magia.' },
    { chave: 'feerica', nome: 'Feérica',
      sangue: 'Seu sangue foi tocado pelas fadas.',
      basica: 'Você se torna treinado em Enganação e aprende uma magia de 1º círculo de encantamento ou ilusão, arcana ou divina, a sua escolha.',
      aprimorada: 'A CD para resistir a suas magias de encantamento e ilusão aumenta em +2 e suas magias dessas escolas custam −1 PM.',
      superior: 'Você recebe +2 em Carisma. Se uma criatura passar no teste de resistência contra uma magia de encantamento ou ilusão lançada por você, você fica alquebrado até o final da cena.' },
    { chave: 'rubra', nome: 'Rubra',
      sangue: 'Seu sangue foi corrompido pela Tormenta.',
      basica: 'Você recebe um poder da Tormenta. Além disso, pode perder outro atributo em vez de Carisma por poderes da Tormenta.',
      aprimorada: 'Escolha uma magia para cada poder da Tormenta que você possui. Essas magias custam −1 PM. Sempre que recebe um novo poder da Tormenta, você pode escolher uma nova magia. Esta herança conta como um poder da Tormenta (exceto para perda de Carisma).',
      superior: 'Você recebe +4 PM para cada poder da Tormenta que tiver. Esta herança conta como um poder da Tormenta (exceto para perda de Carisma).' },
    //  Deuses de Arton, p. 33. O feiticeiro abençoado já nasce com a
    //  centelha divina no sangue. A básica também dá uma magia divina de
    //  1º círculo e, no 2º nível, um poder concedido do deus escolhido —
    //  tudo isso fica no texto, como nas outras linhagens, para ler.
    { chave: 'abencoada', nome: 'Abençoada',
      sangue: 'Você já nasceu com a centelha divina no sangue: é contemplado com dons de um deus sem precisar lhe dedicar devoção, orações ou ritos — sequer seguir suas crenças e Obrigações & Restrições.',
      basica: 'Escolha um deus maior. Uma vez feita, essa escolha não pode ser mudada. Você aprende uma magia divina de 1º círculo e pode aprender magias divinas de 1º círculo como magias de feiticeiro. No 2º nível, você recebe um poder concedido do deus escolhido, aprovado pelo mestre, sem precisar ser devoto dele (mas você ainda pode ser devoto desse ou de outro deus).',
      aprimorada: 'Suas magias divinas de círculo igual ou menor que sua Sabedoria custam −1 PM e você pode aprender magias divinas de 2º e 3º círculos como magias de feiticeiro.',
      superior: 'Você recebe +1 em Sabedoria e aprende uma magia divina de cada círculo a que tenha acesso, limitado por sua Sabedoria. A cada dia, após descansar, pode trocar essas magias por outras dos mesmos círculos. Por fim, pode aprender magias divinas de 4º e 5º círculos como magias de feiticeiro.' },
  ];

  //  "Você pode lançar magias arcanas de 1º círculo. A cada quatro níveis,
  //  pode lançar magias de um círculo maior (2º círculo no 5º nível, 3º
  //  círculo no 9º nível e assim por diante)" — 1º/5º/9º/13º/17º, e o 5º
  //  é o teto porque o 20º é o último nível.
  function circulosDoArcanista(nivelArcanista) {
    const n = Math.max(0, parseInt(nivelArcanista, 10) || 0);
    if (!n) return 0;
    return Math.min(5, 1 + Math.floor((n - 1) / 4));
  }
  //  Quantas magias um arcanista deste Caminho conhece neste nível DE
  //  ARCANISTA — "Você começa com três magias de 1º círculo. A cada nível,
  //  aprende uma magia de qualquer círculo que possa lançar" (p. 37), mais
  //  o que o Caminho muda. NÃO conta as magias que vêm de poder
  //  (Conhecimento Mágico dá duas de cada vez), de raça, de origem ou de
  //  item: a ficha diz isso na tela, para o número não parecer errado.
  function magiasDoArcanista(caminho, nivelArcanista) {
    const C = CAMINHO_POR_CHAVE[caminho];
    const n = Math.max(0, parseInt(nivelArcanista, 10) || 0);
    if (!C || !n) return null;
    const ganhas = C.soImpar ? Math.floor((n - 1) / 2) : (n - 1);
    const circ = circulosDoArcanista(n);
    const extra = C.porCirculo * (circ - 1);
    return { total: C.magiasBase + ganhas + extra, base: C.magiasBase,
             ganhas: ganhas, porCirculo: extra, circulos: circ };
  }

  // ── O MELHOR AMIGO DO TREINADOR (Heróis de Arton, p. 17–22) ─────
  //  "Ao contrário de outros parceiros, seu melhor amigo possui uma
  //  ficha completa, com as características a seguir — mesmo que sejam
  //  diferentes da ficha de sua espécie" (p. 20). Por isso ele mora
  //  aqui, na ficha do jogador, e não no bestiário: um gorlogg melhor
  //  amigo NÃO é o gorlogg da p. 291.
  //  Tudo o que depende de nível usa o nível de TREINADOR ("Nível. Para
  //  efeitos baseados no nível do melhor amigo, use o nível do
  //  treinador") — ou o de personagem, com o poder Treinador Eclético
  //  (p. 19), mas só para PV, perícias e Defesa.
  const AMIGO = {
    atributos: { for: 1, des: 1, con: 1, int: -4, sab: 1, car: 0 },
    pvBase: 16, pvNivel: 4,          // "Começa com 16 pontos de vida + Constituição e ganha 4 PV + Con por nível"
    deslocamento: 12,                // "12m (8q)" — a montaria usa o que ela fornece
    tamanhos: ['Pequeno', 'Médio', 'Grande', 'Enorme'],   // Enorme só com o truque Amigão
    // "Perícias Treinadas. Escolha 3 entre…"
    pericias: ['acrobacia', 'atletismo', 'fortitude', 'furtividade', 'luta',
               'percepcao', 'pontaria', 'reflexos', 'sobrevivencia', 'vontade'],
    escolhe: 3,
    // "Possui uma arma natural (dano 1d8, crítico x2, corte, impacto ou
    // perfuração, escolhido ao criar o melhor amigo)"
    arma: { nome: 'arma natural', dano: '1d8', critico: '×2' },
  };

  //  As armas naturais de Ameaças de Arton, Tabela 2-1 (p. 374) — a lista
  //  de onde o livro deixa o treinador tirar a do amigo ("Se você tiver o
  //  suplemento Ameaças de Arton, pode escolher uma das armas naturais
  //  descritas na p. 374"). São DOZE, conferidas no -raw e no -layout; a
  //  tabela dá o nome e o tipo de dano, e mais nada.
  //  O dano do amigo continua 1d8 ×2, que é a regra DELE (p. 20): o
  //  "1d6 para uma criatura Pequena ou Média" da mesma página é regra de
  //  ameaça, e o amigo "possui uma ficha completa… mesmo que sejam
  //  diferentes da ficha de sua espécie".
  //  Duplicada de propósito: o js/criar-ameaca-data.js tem uma lista
  //  parecida, mas a ficha do jogador não puxa dado do bestiário (ver
  //  docs/ficha-do-jogador.md, "O que eu NÃO juntei"). E a de lá tem uma
  //  13ª, o Pseudópode, que não está na tabela — vem de uma ficha.
  //  ⚗ (12/12/2026, ideia 46) os catalisadores que baixam o custo das magias de
  //  uma escola em 1 PM (Tormenta20 p. 161). São de uso único e a redução deles
  //  ACUMULA com as outras (p. 160)
  const CATALISADORES_PM = [
    { nome: 'Pó de Cristal',  escola: 'Encantamento' },
    { nome: 'Pó de Giz',      escola: 'Convocação' },
    { nome: 'Seixo de Âmbar', escola: 'Transmutação' },
  ];
  const ARMAS_NATURAIS = [
    { nome: 'Cascos',    tipo: 'impacto' },
    { nome: 'Cauda',     tipo: 'impacto' },
    { nome: 'Chifres',   tipo: 'perfuração' },
    { nome: 'Ferrão',    tipo: 'perfuração' },
    { nome: 'Garra',     tipo: 'corte' },
    { nome: 'Marrada',   tipo: 'impacto' },
    { nome: 'Mordida',   tipo: 'perfuração' },
    { nome: 'Pancada',   tipo: 'impacto' },
    { nome: 'Pinça',     tipo: 'corte' },
    { nome: 'Presas',    tipo: 'perfuração' },
    { nome: 'Tentáculo', tipo: 'impacto' },
    { nome: 'Tromba',    tipo: 'impacto' },
  ];

  //  O tipo dá um pacote fixo (p. 20–21). `atr` e `treina` a ficha aplica
  //  sozinha ao trocar de tipo; o resto é texto, porque é regra de mesa.
  const TIPOS_AMIGO = [
    { chave: 'animal', nome: 'Animal', atr: { for: 1, des: 1, sab: 1 }, treina: ['percepcao', 'sobrevivencia'],
      texto: '+1 em Força, Destreza e Sabedoria, faro, visão na penumbra, treinamento em Percepção e Sobrevivência e +1 na margem de ameaça com suas armas naturais.' },
    { chave: 'construto', nome: 'Construto', atr: { con: 2 },
      texto: '+2 em Constituição, visão no escuro e imunidade a efeitos de cansaço, metabólicos e de veneno. Não respira, alimenta-se ou dorme; não é afetado por condições de descanso, não se beneficia de cura mundana e itens de alimentação e a perícia Cura não funciona com ele, mas Ofício (artesão) pode ser usada com os mesmos efeitos.' },
    { chave: 'espirito', nome: 'Espírito', atr: { sab: 1, car: 1 },
      texto: '+1 em Sabedoria e Carisma. Pode assumir uma forma incorpórea Minúscula de energia positiva ou negativa (escolhida ao ser criado) com deslocamento de voo 9m, que não pode atacar ou usar habilidades. Nessa forma, fornece +2 em perícias baseadas em Sabedoria (energia positiva) ou +2 em perícias baseadas em Carisma (energia negativa). Você pode gastar uma ação de movimento para fazê-lo mudar entre sua forma normal e sua forma incorpórea.' },
    { chave: 'monstro', nome: 'Monstro', atr: { for: 1, des: 1 },
      texto: '+1 em Força e Destreza, visão no escuro e uma segunda arma natural (quando o melhor amigo faz a ação agredir com outra arma, você pode gastar 1 PM para que ele faça um ataque corpo a corpo extra com essa arma).' },
    { chave: 'morto-vivo', nome: 'Morto-vivo', atr: { con: 2 },
      texto: '+2 em Constituição, visão no escuro e imunidade a efeitos de cansaço, metabólicos, de trevas e de veneno; não respira, alimenta-se ou dorme; não é afetado por condições de descanso, sofre dano por efeitos mágicos de cura de luz e recupera PV com dano de trevas.' },
  ];

  //  Os 22 truques (p. 21–22). "Ele começa com dois truques a sua escolha
  //  e recebe um novo truque a cada três níveis seguintes" (p. 17).
  //  `vezes`: o livro deixa tomar de novo. `atr`/`tamanho`: a ficha
  //  aplica ao ligar e desfaz ao desligar. Os que mexem em Defesa,
  //  ataque, dano, deslocamento e RD entram nas contas pela chave — ver
  //  as funções do amigo no ficha.js. O resto é texto.
  const TRUQUES = [
    { chave: 'alado', nome: 'Alado', req: 'Asas, 5º nível de treinador',
      texto: 'Seu melhor amigo ganha deslocamento de voo 15m.' },
    { chave: 'amigao', nome: 'Amigão', req: 'melhor amigo Grande, 7º nível de treinador', atr: { for: 1 }, tamanho: 'Enorme',
      texto: 'Seu melhor amigo recebe +1 em Força e o tamanho dele muda para Enorme. Isso aumenta o dano de suas armas naturais em um passo e afeta seu modificador de Furtividade e manobras (Tormenta20, p. 107).' },
    { chave: 'amigo-feroz', nome: 'Amigo Feroz',
      texto: 'Seu melhor amigo recebe +2 em testes de ataque e na margem de ameaça com suas armas naturais, e o dano delas aumenta em um passo.' },
    { chave: 'amigo-protetor', nome: 'Amigo Protetor',
      texto: 'Quando você sofre dano, caso seu melhor amigo esteja em alcance curto, você pode gastar 2 PM para que ele salte em sua defesa. Se fizer isso, você sofre apenas metade do dano e o melhor amigo sofre o restante.' },
    { chave: 'amigo-veterano', nome: 'Amigo Veterano', req: '5º nível de treinador',
      texto: 'Seu amigo vira um parceiro veterano de seu tipo.' },
    { chave: 'amigo-mestre', nome: 'Amigo Mestre', req: 'Amigo Veterano, 11º nível de treinador',
      texto: 'Seu amigo veterano vira um parceiro mestre de seu tipo.' },
    { chave: 'anatomia-humanoide', nome: 'Anatomia Humanoide', req: 'construto ou morto-vivo', atr: { int: 2 },
      texto: 'Seu melhor amigo tem uma forma humanoide e Int –2 (em vez de –4). Ele não recebe uma arma natural inicial, mas tem proficiência com armas simples e armaduras leves, pode empunhar dois itens e vestir um item adicional, e tem um limite de carga de 10 espaços. Este truque só pode ser escolhido na criação do melhor amigo.' },
    { chave: 'arma-natural-adicional', nome: 'Arma Natural Adicional', req: 'animal ou monstro',
      texto: 'Seu melhor amigo recebe uma arma natural adicional. Quando ele faz a ação agredir com outra arma, você pode gastar 1 PM para que ele faça um ataque corpo a corpo extra com essa arma.' },
    { chave: 'asas', nome: 'Asas',
      texto: 'Seu melhor amigo possui asas que podem ser usadas para pairar a 1,5m do chão com deslocamento 12m. Isso permite que ele ignore terreno difícil e o torna imune a dano por queda (a menos que esteja inconsciente). Você pode gastar 1 PM por rodada para que ele voe com deslocamento 12m.' },
    { chave: 'bote', nome: 'Bote', req: 'duas armas naturais',
      texto: 'Quando faz uma investida, seu melhor amigo pode atacar com todas as suas armas naturais. Todos os ataques recebem o bônus de +2 da investida, mas devem ser feitos contra o mesmo alvo.' },
    { chave: 'condicionamento-especial', nome: 'Condicionamento Especial', vezes: true,
      texto: 'O melhor amigo recebe +2 em um atributo e +1 em outro atributo, exceto Inteligência. Você pode escolher este truque uma vez por patamar.' },
    { chave: 'deslocamento-especial', nome: 'Deslocamento Especial', vezes: true,
      texto: 'Seu melhor amigo recebe deslocamento de escalada ou de natação igual a seu deslocamento base. Você pode escolher este truque uma segunda vez para que ele tenha ambos os deslocamentos.' },
    { chave: 'magia-inata', nome: 'Magia Inata', req: 'espírito', vezes: true,
      texto: 'Escolha uma magia de 1º círculo, arcana ou divina. Seu melhor amigo aprende e pode lançar essa magia (atributo-chave Carisma do treinador). Você pode escolher este truque outras vezes para magias diferentes.' },
    { chave: 'manobra-ensaiada', nome: 'Manobra Ensaiada',
      texto: 'Escolha uma manobra de combate. Seu melhor amigo recebe +2 em testes de ataque para executar essa manobra e, uma vez por rodada, quando ele acerta um ataque com uma arma natural, você pode gastar 1 PM para que ele faça essa manobra contra o alvo do ataque como uma ação livre.' },
    { chave: 'reanimacao-sombria', nome: 'Reanimação Sombria', req: 'morto-vivo',
      texto: 'Uma vez por cena, se seu melhor amigo estiver com 0 PV ou menos, você pode gastar 3 PM por patamar para reanimá-lo. Se você fizer isso, ele é reerguido com pontos de vida iguais à metade do seu máximo.' },
    { chave: 'reducao-de-dano', nome: 'Redução de Dano', req: '5º nível de treinador',
      texto: 'Seu melhor amigo recebe redução de dano 5.' },
    { chave: 'sopro', nome: 'Sopro', req: 'construto, espírito ou monstro',
      texto: 'Seu melhor amigo recebe um sopro de um tipo a sua escolha entre ácido, fogo, frio ou eletricidade. Você pode gastar uma ação padrão e uma quantidade de PM limitada pelo seu Carisma para que seu melhor amigo sopre um cone de 6m de energia do tipo escolhido. Para cada PM gasto, criaturas na área sofrem 2d8 pontos de dano do tipo escolhido (Reflexos CD Car do treinador reduz à metade).' },
    { chave: 'taticas-de-matilha', nome: 'Táticas de Matilha',
      texto: 'Se seu melhor amigo estiver flanqueando um inimigo, além do bônus normal por flanquear, recebe +2 nos testes de ataque (total +4) e nas rolagens de dano contra ele. Se você estiver flanqueando com ele, recebe os mesmos bônus.' },
    { chave: 'treinamento-de-companhia', nome: 'Treinamento de Companhia', req: 'animal',
      texto: 'Seu melhor amigo recebe uma ação de movimento adicional nos turnos dele (apenas para se deslocar).' },
    { chave: 'treinamento-defensivo', nome: 'Treinamento Defensivo',
      texto: 'Seu melhor amigo passa a receber um bônus na Defesa igual ao seu nível (em vez de metade do nível).' },
    { chave: 'treinamento-marcial', nome: 'Treinamento Marcial',
      texto: 'Seu melhor amigo recebe +2 em testes de ataque e rolagens de dano. Para cada patamar acima de iniciante, esse bônus aumenta em +1. Se ele possuir o truque Anatomia Humanoide, também recebe proficiência com armas marciais, armaduras pesadas e escudos.' },
    { chave: 'veloz', nome: 'Veloz',
      texto: 'Seu melhor amigo recebe +2 na Defesa e +3m em seus deslocamentos e se torna treinado em Atletismo (se já for, recebe +2 nessa perícia).' },
  ];

  //  "Em termos de regras, é um parceiro iniciante de um tipo a sua
  //  escolha" (p. 20) — e o parceiro dá um bônus ao treinador, que é o
  //  que se consulta no meio do combate. Os tipos e as montarias são os
  //  de Tormenta20, p. 260–262; Amigo Veterano e Amigo Mestre sobem o
  //  degrau. "Seu melhor amigo só fornece seus benefícios de parceiro se
  //  estiver em alcance curto de você."
  const PARCEIROS = [
    { chave: 'adepto', nome: 'Adepto',
      iniciante: 'o custo para lançar suas magias de 1º círculo diminui –1 PM.',
      veterano: 'como acima, mas também reduz o custo de suas magias de 2º círculo.',
      mestre: 'como acima, e esta redução se torna cumulativa com outras reduções.' },
    { chave: 'ajudante', nome: 'Ajudante',
      iniciante: 'você recebe +2 em duas perícias.',
      veterano: 'muda para +2 em três perícias.',
      mestre: 'muda para +4 em três perícias.',
      nota: 'As perícias são definidas pelo parceiro. Um ajudante não pode fornecer bônus em Luta ou Pontaria.' },
    { chave: 'assassino', nome: 'Assassino',
      iniciante: 'você pode usar a habilidade Ataque Furtivo +1d6. Se já possui a habilidade, o bônus é cumulativo.',
      veterano: 'além do Ataque Furtivo, fornece bônus por flanquear contra um inimigo por rodada.',
      mestre: 'muda o dano do Ataque Furtivo para +2d6.' },
    { chave: 'atirador', nome: 'Atirador',
      iniciante: 'uma vez por rodada, você recebe +1d6 em uma rolagem de dano à distância.',
      veterano: 'muda para +1d10.',
      mestre: 'muda para +2d8.' },
    { chave: 'combatente', nome: 'Combatente',
      iniciante: '+2 em testes de ataque.',
      veterano: 'muda para +3 em testes de ataque.',
      mestre: 'muda para +4 em testes de ataque e, uma vez por rodada, você pode gastar 5 PM para fazer um ataque extra.' },
    { chave: 'destruidor', nome: 'Destruidor',
      iniciante: 'uma vez por rodada, como uma ação livre, você pode gastar 1 PM para causar 2d6 pontos de dano de ácido, eletricidade, fogo ou frio (de acordo com o parceiro) em um alvo em alcance curto.',
      veterano: 'como acima, mas você também pode gastar 2 PM para causar 4d6 pontos de dano.',
      mestre: 'como acima, mas você também pode gastar 4 PM para causar 6d6 pontos de dano em uma área de 6m de raio em alcance médio.' },
    { chave: 'fortao', nome: 'Fortão',
      iniciante: 'uma vez por rodada, você recebe +1d8 em uma rolagem de dano corpo a corpo.',
      veterano: 'muda para +1d12.',
      mestre: 'muda para +3d6.' },
    { chave: 'guardiao', nome: 'Guardião',
      iniciante: 'você recebe +2 na Defesa.',
      veterano: 'muda para +3.',
      mestre: 'muda para +4 na Defesa e +2 em testes de resistência.' },
    { chave: 'magivocador', nome: 'Magivocador',
      iniciante: 'o dano de suas magias aumenta em +1 dado do mesmo tipo.',
      veterano: 'como acima, e a CD para resistir a suas magias aumenta em +1.',
      mestre: 'como acima, mas dobra os bônus (para um total de +2 dados de dano e +2 na CD).' },
    { chave: 'medico', nome: 'Médico',
      iniciante: 'uma vez por rodada você pode gastar 1 PM para curar 1d8+1 PV de uma criatura adjacente.',
      veterano: 'como acima, mas você pode gastar 3 PM para curar 3d8+3 PV ou remover uma condição prejudicial (como abalado ou fatigado).',
      mestre: 'como acima, mas você também pode gastar 5 PM para curar 6d8+6 PV.' },
    { chave: 'perseguidor', nome: 'Perseguidor',
      iniciante: '+2 em Percepção e Sobrevivência.',
      veterano: 'você pode usar Sentidos Aguçados.',
      mestre: 'você pode usar Percepção às Cegas.' },
    { chave: 'vigilante', nome: 'Vigilante',
      iniciante: '+2 em Percepção e Iniciativa.',
      veterano: 'você pode usar Esquiva Sobrenatural.',
      mestre: 'você pode usar Olhos nas Costas.' },
    // as montarias (p. 262): o bônus é o de montar nelas
    { chave: 'cavalo', nome: 'Montaria: cavalo', montaria: true,
      iniciante: 'seu deslocamento muda para 12m e você recebe uma ação de movimento extra por turno (apenas para se deslocar).',
      veterano: 'como acima, mas seu deslocamento muda para 15m e você recebe +2 em ataques corpo a corpo.',
      mestre: 'como acima, mas você recebe uma segunda ação de movimento extra por turno (novamente, apenas para se deslocar).' },
    { chave: 'cao-de-caca', nome: 'Montaria: cão de caça', montaria: true,
      iniciante: 'seu deslocamento muda para 9m, você pode usar faro e recebe uma ação de movimento extra por turno (apenas para se deslocar).',
      veterano: 'como acima, mas seu deslocamento muda para 12m e você recebe +2 na Defesa.',
      mestre: 'como acima; além disso, uma vez por rodada, quando acerta um ataque corpo a corpo, você pode fazer a manobra derrubar como uma ação livre.' },
    { chave: 'lobo-das-cavernas', nome: 'Montaria: lobo-das-cavernas', montaria: true,
      iniciante: 'seu deslocamento muda para 12m e você recebe uma ação de movimento extra por turno (apenas para se deslocar).',
      veterano: 'como acima, mas seu deslocamento muda para 15m e, uma vez por rodada, você recebe +1d8 em uma rolagem de dano corpo a corpo.',
      mestre: 'como acima; além disso, uma vez por rodada, quando acerta um ataque corpo a corpo, você pode fazer a manobra derrubar como uma ação livre.' },
    { chave: 'grifo', nome: 'Montaria: grifo', montaria: true,
      iniciante: 'uma vez por rodada, você recebe +1d8 em uma rolagem de dano corpo a corpo (um grifo iniciante é um filhote e não pode ser usado como montaria).',
      veterano: 'como acima, mas pode ser usado como montaria, mudando seu deslocamento para voo 18m.',
      mestre: 'como acima, mas você recebe uma ação de movimento extra por turno (apenas para se deslocar).' },
    { chave: 'gorlogg', nome: 'Montaria: gorlogg', montaria: true,
      iniciante: 'seu deslocamento muda para 12m e, uma vez por rodada, você recebe +1d6 em uma rolagem de dano corpo a corpo.',
      veterano: 'como acima, mas o bônus em rolagens de dano corpo a corpo muda para +1d10.',
      mestre: 'seu deslocamento muda para 15m e o bônus em rolagens de dano corpo a corpo muda para +2d8.' },
    { chave: 'trobo', nome: 'Montaria: trobo', montaria: true,
      iniciante: 'seu deslocamento muda para 9m e você recebe uma ação de movimento extra por turno (apenas para se deslocar) e +1 em testes de resistência.',
      veterano: 'como acima, mas seu deslocamento muda para 12m e o bônus em testes de resistência muda para +2.',
      mestre: 'como acima, mas o bônus em testes de resistência muda para +5.' },
  ];

  // ── TAMANHO (Tabela 1-21: Tamanho de Criaturas, p. 107) ─────────
  //  Até 01/11/2026 isto era só uma lista de rótulos, com um comentário
  //  dizendo que "o modificador de Furtividade/manobras fica de fora de
  //  propósito, é conta que a ficha não faz sozinha". Deixou de ser, a
  //  pedido dele: "o tamanho deve ter seus benefícios automáticos".
  //  A linha inteira da tabela mora aqui, e cada coluna tem um destino:
  //    furtividade  entra SOZINHO na perícia (ver calcPericia no ficha.js)
  //    manobras     entra no TESTE DE MANOBRA, que é um teste de ataque
  //                 corpo a corpo feito com Luta (p. 234) — e não no
  //                 ataque comum, que a tabela não toca
  //    espaco       espaço ocupado e alcance natural; `quadrados` é a
  //                 mesma medida em quadrados de mapa (q = m ÷ 1,5)
  //    passoArma    armas reduzidas (−1 passo), aumentadas (+1) ou
  //                 gigantes (+2). Este NÃO entra sozinho: depende da
  //                 arma que está na mão, e quem empunha uma de outra
  //                 categoria sofre −5 no ataque em vez de ganhar passo.
  //  A mesma tabela está no js/criar-ameaca-data.js (TAMANHOS). Duplicada
  //  de propósito: lá ela monta criatura, aqui é a ficha do jogador —
  //  dado de regra se duplica, ferramenta se compartilha.
  const TAMANHOS = ['Minúsculo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Colossal'];
  const TAMANHO_MOD = {
    'Minúsculo': { furtividade:   5, manobras:  -5, espaco: '1,5m', quadrados: '1×1', passoArma: -1,
                   arma: 'reduzidas',  exemplos: 'falcão, rato, sílfide' },
    'Pequeno':   { furtividade:   2, manobras:  -2, espaco: '1,5m', quadrados: '1×1', passoArma:  0,
                   arma: '',           exemplos: 'cão, goblin, hynne' },
    'Médio':     { furtividade:   0, manobras:   0, espaco: '1,5m', quadrados: '1×1', passoArma:  0,
                   arma: '',           exemplos: 'humano, anão, elfo' },
    'Grande':    { furtividade:  -2, manobras:   2, espaco: '3m',   quadrados: '2×2', passoArma:  1,
                   arma: 'aumentadas', exemplos: 'cavalo, ogro, serpe' },
    'Enorme':    { furtividade:  -5, manobras:   5, espaco: '4,5m', quadrados: '3×3', passoArma:  1,
                   arma: 'aumentadas', exemplos: 'ente, gigante, hidra' },
    'Colossal':  { furtividade: -10, manobras:  10, espaco: '9m',   quadrados: '6×6', passoArma:  2,
                   arma: 'gigantes',   exemplos: 'colosso, dragão, kraken' },
  };
  //  A perícia que o tamanho mexe, e a que o teste de manobra usa. Ficam
  //  nomeadas aqui para que ninguém precise procurar a string no meio do
  //  ficha.js se um livro novo mudar isso.
  const PERICIA_DO_TAMANHO = 'furtividade';
  const PERICIA_DA_MANOBRA = 'luta';
  //  As manobras da p. 234, para a dica do botão dizer o que ele serve.
  //  Fintar NÃO está na lista: ela é um teste de Enganação contra Reflexos,
  //  e não um teste de manobra — o modificador de tamanho não entra nela.
  const MANOBRAS = ['Agarrar', 'Derrubar', 'Desarmar', 'Empurrar', 'Atropelar'];

  // ── OS OFÍCIOS DO LIVRO (p. 121) ───────────────────────────────
  //  São só uma sugestão de preenchimento: o livro diz "Você pode
  //  inventar outros tipos de Ofício: carpinteiro, pedreiro, ourives,
  //  fazendeiro, pescador, estalajadeiro, escriba, escultor, pintor…".
  //  A ficha não policia — a lista é atalho, não regra.
  const OFICIOS = [
    { nome: 'armeiro',     faz: 'Armas e Armaduras & Escudos' },
    { nome: 'artesão',     faz: 'Equipamento de Aventura, Ferramentas, Esotéricos e Veículos' },
    { nome: 'alquimista',  faz: 'Alquímicos' },
    { nome: 'cozinheiro',  faz: 'Alimentação' },
    { nome: 'alfaiate',    faz: 'Vestuário' },
  ];

  // ── ESPAÇOS (p. 141) ───────────────────────────────────────────
  //  "Por padrão, um item ocupa 1 espaço. Porém, há exceções" — e as
  //  exceções são estas quatro. A conta usa espaços em vez de peso
  //  para medir peso e volume ao mesmo tempo.
  const ESPACOS = [
    { v: 0.5, rot: '½',  ex: 'alquímicos, poções, pergaminhos e outros itens muito leves — dois deles ocupam 1 espaço' },
    { v: 1,   rot: '1',  ex: 'o padrão: 1 item = 1 espaço' },
    { v: 2,   rot: '2',  ex: 'armas de duas mãos, armaduras leves, escudos pesados, criaturas Minúsculas' },
    { v: 5,   rot: '5',  ex: 'armaduras pesadas, criaturas Pequenas, um barril ou baú' },
    { v: 10,  rot: '10', ex: 'itens extremamente pesados, como uma criatura Média' },
  ];

  // "Cada mil moedas, independentemente do tipo, ocupam 1 espaço" (p. 141).
  const MOEDAS_POR_ESPACO = 1000;

  // ── XP: a Tabela 1-4, Níveis de Personagem (p. 34) ───────────────
  //  "Você começa no 1º nível e com 0 XP. Quando acumula XP suficiente
  //  (conforme a tabela) você sobe de nível." Lido do PDF do Tormenta
  //  20 — Edição Jogo do Ano em 10/09/2026; é a MESMA tabela de onde
  //  sai o bônus de perícia (+2/+0, +3/+1…), que a ficha já calcula
  //  pela fórmula e bate linha a linha.
  //  O índice é o nível: XP_POR_NIVEL[1] = 0, XP_POR_NIVEL[20] = 190000.
  const XP_POR_NIVEL = [
    null,
    0,      1000,   3000,   6000,   10000,
    15000,  21000,  28000,  36000,  45000,
    55000,  66000,  78000,  91000,  105000,
    120000, 136000, 153000, 171000, 190000,
  ];

  // ── PASSOS DE DANO (Tabela 3-2: Dano de Armas, p. 143) ─────────
  //  "Alguns efeitos podem aumentar ou diminuir o dano da arma em um ou
  //  mais 'passos'. […] Sempre que precisar aumentar ou diminuir o dano
  //  de uma arma em um ou mais passos, consulte a Tabela 3-2: Dano de
  //  Armas." Lida do PDF em 15/09/2026 (PDF 149, impressa 143). É a
  //  MESMA tabela da aba 📚 Consultas → ⚔ Arsenal & Regras, duplicada
  //  aqui de propósito (ver o cabeçalho deste arquivo): lá ela é texto
  //  para ler, aqui é conta.
  //  Cada linha: –2, –1, NORMAL, +1, +2, +3. A coluna Normal pode ter
  //  mais de um dado — "1d8 ou 2d4", "1d12, 2d6 ou 3d4" —, e todos eles
  //  andam pela mesma linha.
  const PASSOS_DANO = [
    ['1',    '1d2',  ['1d3'],                '1d4',  '1d6',  '1d8'],
    ['1d2',  '1d3',  ['1d4'],                '1d6',  '1d8',  '1d10'],
    ['1d3',  '1d4',  ['1d6'],                '1d8',  '1d10', '1d12'],
    ['1d4',  '1d6',  ['1d8', '2d4'],         '1d10', '1d12', '3d6'],
    ['1d6',  '1d8',  ['1d10'],               '1d12', '3d6',  '4d6'],
    ['1d8',  '1d10', ['1d12', '2d6', '3d4'], '3d6',  '4d6',  '4d8'],
    ['1d10', '2d6',  ['2d8'],                '3d8',  '4d8',  '4d10'],
    ['2d6',  '2d8',  ['2d10'],               '3d10', '4d10', '4d12'],
  ];
  //  Além das pontas da tabela (mais de +3, mais de −2) anda-se passo a
  //  passo pela própria tabela: um dado da coluna Normal sobe e desce
  //  pela linha dele; os que só aparecem nas pontas seguem a escada que
  //  as linhas desenham — 3d6 → 4d6 → 4d8 → 4d10 → 4d12, que é o máximo
  //  ("4d12 (máximo)"), e 1d2 → 1, que é o chão.
  //  Duas descidas são escolha nossa, porque a tabela chega a elas por
  //  dois caminhos: 4d8 desce para 4d6 (e não 3d8) e 4d10 para 4d8 (e
  //  não 3d10). Só pesam para uma arma que JÁ nasce com esse dado.
  const PASSO_ACIMA  = { '1': '1d2', '1d2': '1d3', '3d6': '4d6', '4d6': '4d8', '3d8': '4d8',
                         '4d8': '4d10', '3d10': '4d10', '4d10': '4d12', '4d12': '4d12' };
  const PASSO_ABAIXO = { '1': '1', '1d2': '1', '3d6': '1d12', '4d6': '3d6', '3d8': '2d8',
                         '4d8': '4d6', '3d10': '2d10', '4d10': '4d8', '4d12': '4d10' };

  // "1D8", "d8", " 1d8 " → "1d8"; "1" → "1"; o resto → ''
  function dadoLimpo(txt) {
    const s = String(txt == null ? '' : txt).trim().toLowerCase();
    const m = /^(\d*)d(\d+)$/.exec(s);
    if (m) return (parseInt(m[1], 10) || 1) + 'd' + parseInt(m[2], 10);
    return s === '1' ? '1' : '';
  }
  function linhaDoPasso(d) {
    for (let i = 0; i < PASSOS_DANO.length; i++) if (PASSOS_DANO[i][2].indexOf(d) >= 0) return i;
    return -1;
  }
  function umPasso(d, sobe) {
    const i = linhaDoPasso(d);
    if (i >= 0) return PASSOS_DANO[i][sobe ? 3 : 1];
    return (sobe ? PASSO_ACIMA : PASSO_ABAIXO)[d] || null;
  }

  //  passoDeDano('1d8', 2) → { ok: true, dado: '1d12' }
  //   ok        o dado está na tabela (senão ele volta como veio)
  //   limitado  sobraram passos: bateu no 4d12 ou no 1
  function passoDeDano(dado, passos) {
    const d = dadoLimpo(dado);
    const n = parseInt(passos, 10) || 0;
    if (!d || (linhaDoPasso(d) < 0 && !PASSO_ACIMA[d])) return { ok: false, dado: d || String(dado || '') };
    if (!n) return { ok: true, dado: d };
    let atual = d, falta = n;
    const i = linhaDoPasso(d);
    if (i >= 0) {
      const col = 2 + n;
      if (col >= 0 && col <= 5) return { ok: true, dado: PASSOS_DANO[i][col] };
      atual = PASSOS_DANO[i][col > 5 ? 5 : 0];      // a ponta da linha…
      falta = col > 5 ? col - 5 : col;              // …e o que ainda falta andar
    }
    while (falta) {
      const prox = umPasso(atual, falta > 0);
      if (!prox || prox === atual) break;
      atual = prox;
      falta += falta > 0 ? -1 : 1;
    }
    return { ok: true, dado: atual, limitado: falta !== 0 };
  }

  //  O dano inteiro de um ataque: "1d8+3" com +2 passos → "1d12+3". Só
  //  o PRIMEIRO dado da expressão é o da arma e anda na tabela; o resto
  //  (o +1d6 de um encanto, o +3 da Força) fica como está — a tabela é
  //  do dano da arma, e o crítico também só multiplica os dados dela.
  //   { expr, ok, base, dado, limitado, semDado }
  function danoComPassos(expr, passos) {
    const txt = String(expr == null ? '' : expr);
    const n = parseInt(passos, 10) || 0;
    const m = /(\d*)d(\d+)/i.exec(txt);
    if (!m) return { expr: txt, ok: !n, base: '', dado: '', semDado: true };
    const base = (parseInt(m[1], 10) || 1) + 'd' + parseInt(m[2], 10);
    if (!n) return { expr: txt, ok: true, base: base, dado: base };
    const p = passoDeDano(base, n);
    if (!p.ok) return { expr: txt, ok: false, base: base, dado: base };
    return {
      expr: txt.slice(0, m.index) + p.dado + txt.slice(m.index + m[0].length),
      ok: true, base: base, dado: p.dado, limitado: !!p.limitado,
    };
  }

  // ── ± O NÚMERO DENTRO DO TEXTO DO EFEITO (12/12/2026, ideia 49) ─────
  //  "+2 na Defesa · +2 em testes de resistência": o texto que o 🔆 mostra é
  //  também o que a ficha e o card da criatura somam. O texto é a fonte, e por
  //  isso não há campo novo no banco (o número à parte, de 02/12/2026, era
  //  recusado pela regra do banco e a área inteira ia junto). Só entra na conta
  //  o pedaço entendido POR INTEIRO; o resto continua lembrete.
  //  Um número: { alc, v, qual } — alc é o alcance do ⚡ da ficha; qual é a
  //  perícia (chave), o atributo (chave) ou o tipo de dano da RD. No ataque e no
  //  dano, qual 'luta' é só corpo a corpo e 'pontaria', só à distância.
  const EF_RESIST = ['fortitude', 'reflexos', 'vontade'];
  const EF_TIPOS = ['ácido', 'corte', 'eletricidade', 'essência', 'fogo', 'frio', 'impacto', 'luz', 'perfuração', 'psíquico', 'trevas'];
  const efPlano = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ' ').trim();
  //  o "em quê", do jeito que o livro e o site escrevem
  const EF_ALVOS = {
    'pericias, ataque e dano': 'tudo', 'testes e rolagens de dano': 'tudo', 'testes e dano': 'tudo', 'pericias e dano': 'tudo',
    'testes de pericia e rolagens de dano': 'tudo', 'testes de pericias e rolagens de dano': 'tudo', 'pericias e rolagens de dano': 'tudo',
    'pericias': 'pericias', 'testes de pericia': 'pericias', 'testes de pericias': 'pericias', 'testes': 'pericias',
    'ataque e dano': 'ataquedano', 'ataques e dano': 'ataquedano', 'testes de ataque e rolagens de dano': 'ataquedano',
    'ataque': 'ataque', 'ataques': 'ataque', 'testes de ataque': 'ataque', 'dano': 'dano', 'rolagens de dano': 'dano',
    'resistencia': 'resistencia', 'resistencias': 'resistencia', 'testes de resistencia': 'resistencia',
    'defesa': 'defesa',
  };
  //  um pedaço → os números dele, ou null (não entendido)
  function efPedaco(p, quem) {
    let s = efPlano(p).replace(/[.,;]+$/, ''), m;
    const q = quem || {};
    //  "(devotos de Khalmyr: +10)" e "(só mortos-vivos)": o livro diz para quem
    let outro = null;
    if ((m = /^(.*?)\s*\(([^()]*)\)$/.exec(s))) {
      const r = /^(?:so )?devotos d[eao]s? ([^:]+): \+?(\d+)$/.exec(m[2]);
      if (r) outro = { deus: r[1].trim(), v: Number(r[2]) };
      else if (/^(?:so )?mortos-vivos$/.test(m[2])) { if (!/mort[oa]s?-viv[oa]/.test(efPlano(q.tipo))) return []; }
      else if ((m[2].match(/^so devotos d[eao]s? (.+)$/) || [])[1]) { if (efPlano(q.divindade) !== m[2].replace(/^so devotos d[eao]s? /, '').trim()) return []; }
      else return null;
      s = m[1].trim();
    }
    const val = (sinal, n) => {
      let v = parseFloat(String(n).replace(',', '.'));
      if (outro && efPlano(q.divindade) && efPlano(q.divindade) === outro.deus) v = outro.v;
      v = Math.max(0, Math.min(99, v)) * (sinal === '-' ? -1 : 1);
      return isFinite(v) && v ? v : null;
    };
    //  RD 10 · RD trevas 10 · RD 10 a trevas · redução de trevas 10
    if ((m = /^(?:rd|reducao(?: de dano)?)(?: (?:de |a |contra )?([a-z]+))? (\d+)(?: (?:a|de|contra) ([a-z]+))?$/.exec(s))) {
      const t = m[1] || m[3] || '', tipo = t ? EF_TIPOS.find(x => efPlano(x) === t) : '', v = val('+', m[2]);
      return v && (!t || tipo) ? [{ alc: 'rd', v: v, qual: tipo || '' }] : null;
    }
    //  (15/12/2026, ideia 48) "aumenta uma categoria de tamanho" (Potência
    //  Divina, Alterar Tamanho): o tamanho de agora anda uma casa na Tabela 1-21
    if ((m = /^(aumenta|diminui) (uma|duas|\d) categorias? de tamanho$/.exec(s))) {
      const n = m[2] === 'uma' ? 1 : m[2] === 'duas' ? 2 : Number(m[2]);
      return n ? [{ alc: 'tamanho', v: m[1] === 'aumenta' ? n : -n, qual: '' }] : null;
    }
    //  "RD 10 contra ácido, fogo e frio": uma RD para cada tipo dito
    if ((m = /^(?:rd|reducao(?: de dano)?) (\d+) (?:a|de|contra) ([a-z, ]+)$/.exec(s))) {
      const ts = m[2].split(/, | e /).map(t => EF_TIPOS.find(x => efPlano(x) === t.trim())), v = val('+', m[1]);
      return v && ts.every(Boolean) ? ts.map(t => ({ alc: 'rd', v: v, qual: t })) : null;
    }
    if ((m = /^([+-])\s?(\d+(?:,\d+)?)\s?m (?:de|no) deslocamento$/.exec(s))) { const v = val(m[1], m[2]); return v ? [{ alc: 'deslocamento', v: v, qual: '' }] : null; }
    //  🎲 (17/12/2026, ideia 63c) O DADO NO DANO: «+1d10 em rolagens de dano» (o
    //  Incitar do governador), «+1d8+5 em rolagens de dano» (as Táticas Supremas
    //  do General Supremo). O número soma como sempre; o dado entra na rolagem
    //  de dano da ficha, como dano extra (`dado`)
    if ((m = /^\+\s?(\d{1,2}d\d{1,3})(?:\s?\+\s?(\d+))? (?:em|n[ao]s?|de) (?:rolagens de dano|dano)(?: (corpo a corpo|a distancia))?$/.exec(s))) {
      const v = m[2] ? val('+', m[2]) || 0 : 0;
      return [{ alc: 'dano', v: v, qual: m[3] === 'a distancia' ? 'pontaria' : m[3] ? 'luta' : '', dado: m[1] }];
    }
    if (!(m = /^([+-])\s?(\d+) (?:em|n[ao]s?|de) (.+)$/.exec(s))) return null;
    const v = val(m[1], m[2]), onde = m[3].trim();
    if (!v) return null;
    if (EF_ALVOS[onde]) return [{ alc: EF_ALVOS[onde], v: v, qual: '' }];
    //  "ataque e dano corpo a corpo" (Transformação de Guerra), "ataques à distância"
    if ((m = /^(.+?) (corpo a corpo|a distancia)$/.exec(onde)) && /^(?:ataquedano|ataque|dano)$/.test(EF_ALVOS[m[1]] || '')) return [{ alc: EF_ALVOS[m[1]], v: v, qual: m[2] === 'a distancia' ? 'pontaria' : 'luta' }];
    //  "Defesa e testes de resistência": os dois de uma vez
    const dois = onde.split(/ e (?:em |n[ao] )?/);
    if (dois.length === 2 && EF_ALVOS[dois[0]] && EF_ALVOS[dois[1]]) return dois.map(x => ({ alc: EF_ALVOS[x], v: v, qual: '' }));
    //  nomes: "Força, Destreza e Constituição", "Enganação e Furtividade"
    const nomes = onde.replace(/^testes de /, '').split(/, | e /).map(x => x.trim()).filter(Boolean);
    const achados = nomes.map(x => {
      const a = ATRIBUTOS.find(k => efPlano(k.nome) === x); if (a) return { alc: 'atributo', v: v, qual: a.chave };
      const pr = PERICIAS.find(k => !k.multipla && efPlano(k.nome) === x); return pr ? { alc: 'pericia', v: v, qual: pr.chave } : null;
    });
    return achados.length && achados.every(Boolean) ? achados : null;
  }
  //  corta em " · ", ";", fim de frase e "e +2…": cada pedaço diz um número só
  const efPedacos = t => String(t == null ? '' : t).split(/\s*[·;\n]\s*|\.\s+|,\s+(?=[+\-−–]\s?\d)|\s+e\s+(?=[+\-−–]\s?\d|RD\b)/).map(x => x.trim()).filter(Boolean);
  function lerEfeito(texto, quem) {
    const out = [];
    efPedacos(texto).forEach(p => { const r = efPedaco(p, quem); if (r) r.forEach(x => out.push(x)); });
    return out.slice(0, 12);
  }
  const efSinal = v => (v < 0 ? '−' : '+') + String(Math.abs(v)).replace('.', ',');
  const EF_ROT = { tudo: 'em perícias, ataque e dano', pericias: 'em perícias', ataquedano: 'em ataque e dano', ataque: 'em testes de ataque', dano: 'em rolagens de dano',
    defesa: 'na Defesa', resistencia: 'em testes de resistência', deslocamento: 'm de deslocamento' };
  const EF_MODO = { luta: 'corpo a corpo', pontaria: 'à distância' };
  //  a volta: os números → o texto que se lê (e que lerEfeito entende)
  function textoDoEfeito(mods) {
    const out = [], juntos = {};
    (mods || []).forEach(m => {
      const v = Number(m && m.v);
      //  🎲 (ideia 63c) o dado no dano, com o número junto («+1d8+5 em rolagens de dano»)
      if (m && m.dado && m.alc === 'dano') return void out.push('+' + m.dado + (v ? efSinal(v) : '') + ' ' + EF_ROT.dano + (EF_MODO[m.qual] ? ' ' + EF_MODO[m.qual] : ''));
      if (!v) return;
      if (m.alc === 'rd') return void out.push('RD ' + (m.qual ? m.qual + ' ' : '') + Math.abs(v));
      if (m.alc === 'tamanho') return void out.push((v > 0 ? 'aumenta ' : 'diminui ') + (Math.abs(v) > 1 ? Math.abs(v) + ' categorias' : 'uma categoria') + ' de tamanho');
      if (m.alc === 'atributo' || m.alc === 'pericia') {
        const l = m.alc === 'atributo' ? ATRIBUTOS : PERICIAS, x = l.find(k => k.chave === m.qual);
        if (!x) return;
        const k = m.alc + v; if (!juntos[k]) { juntos[k] = { v: v, n: [] }; out.push(juntos[k]); }
        return void juntos[k].n.push(x.nome);
      }
      if (EF_ROT[m.alc]) out.push(efSinal(v) + ' ' + EF_ROT[m.alc] + (/^(?:ataquedano|ataque|dano)$/.test(m.alc) && EF_MODO[m.qual] ? ' ' + EF_MODO[m.qual] : ''));
    });
    return out.map(x => (typeof x === 'string' ? x : efSinal(x.v) + ' em ' + (x.n.length > 1 ? x.n.slice(0, -1).join(', ') + ' e ' : '') + x.n[x.n.length - 1])).join(' · ');
  }
  //  o que cada alcance toca. O ataque é um teste de Luta ou Pontaria: 'tudo' e
  //  'pericias' chegam a ele pela perícia, e 'ataque' aqui é só o que é dele.
  function efToca(alc, qual, alvo, chave) {
    if (alvo === 'pericia') return alc === 'tudo' || alc === 'pericias' || (alc === 'pericia' && qual === chave) || (alc === 'resistencia' && EF_RESIST.indexOf(chave) >= 0);
    const modo = !EF_MODO[qual] || !chave || qual === chave;     // só corpo a corpo, só à distância
    if (alvo === 'ataque') return (alc === 'ataquedano' || alc === 'ataque') && modo;
    if (alvo === 'dano') return alc === 'tudo' || ((alc === 'ataquedano' || alc === 'dano') && modo);
    if (alvo === 'defesa') return alc === 'defesa';
    if (alvo === 'desloc') return alc === 'deslocamento';
    if (alvo === 'atributo') return alc === 'atributo' && qual === chave;
    if (alvo === 'tamanho') return alc === 'tamanho';
    return false;
  }
  //  Efeitos de MAGIA não se acumulam entre si: conta o melhor bônus e a pior
  //  penalidade (Tormenta20 p. 228). Os de outra origem somam, e a magia que diz
  //  que se acumula (`soma`) também.
  function efSoma(lista) {
    let s = 0, bom = 0, ruim = 0;
    (lista || []).forEach(x => {
      const v = Number(x.v) || 0;
      if (x.magia && !x.soma) { if (v > 0) bom = Math.max(bom, v); else ruim = Math.min(ruim, v); } else s += v;
    });
    return s + bom + ruim;
  }
  //  o total de uma lista [{ alc, qual, v, magia, soma }] num alvo. No ataque,
  //  `chave` é a perícia dele: o que ela já somou não soma de novo por aqui.
  function contaEfeitos(lista, alvo, chave) {
    const l = lista || [], de = (a, k) => l.filter(x => efToca(x.alc, x.qual, a, k));
    if (alvo !== 'ataque') return efSoma(de(alvo, chave));
    const per = de('pericia', chave || 'luta');
    return efSoma(per.concat(de('ataque'))) - efSoma(per);
  }
  //  "3d8+3 PV por turno", "2d6 de dano de fogo por rodada": o que se rola no
  //  começo da vez de quem está na área
  //  "Cego e Em Chamas" (Cólera de Azgher) são DUAS condições: cada uma entra
  //  por si. Nenhuma condição do livro tem " e " nem vírgula no nome.
  function separarCondicoes(texto) {
    return String(texto == null ? '' : texto).split(/\s*,\s*|\s+e\s+/i).map(s => s.trim()).filter(Boolean).slice(0, 4);
  }
  function porTurnoDoTexto(texto) {
    const m = /(\d+d\d+(?:\s*[+\-−]\s*\d+)?|\d+)\s*(PV|pontos de vida|(?:pontos )?de dano|de cura)[^.;·]{0,30}?\bpor (?:turno|rodada)\b/i.exec(String(texto || ''));
    return m ? { dado: m[1].replace(/\s+/g, '').replace('−', '-'), tipo: /dano/i.test(m[2]) ? 'dano' : 'cura' } : null;
  }

  // ── ✨ O EFEITO DE UMA MAGIA, JÁ APRIMORADA (12/12/2026, ideia 49) ────
  //  `e` é a linha dela em js/magias-efeitos-data.js. `o`: { apr: os
  //  aprimoramentos ligados (a posição de cada um, repetida quantas vezes foi
  //  ligado), circ: o maior círculo que quem lança alcança (o teto de "bônus
  //  máximo limitado pelo círculo máximo"), esc: a escolha (atributo, tipo de
  //  dano, condição), deus: a divindade de quem lança, atr: função que dá o
  //  atributo de quem recebe (só nas de alcance pessoal) }.
  //  Devolve { a, i, t, co, rs, lq, pt, ptd, falta, soma, au, fx, fora, sh, du,
  //  arm } ou null, quando um aprimoramento ligado faz dela outra coisa.
  //  `falta` é a escolha que ainda não foi feita: sem ela, nada é aplicado.
  function cresceEfeito(txt, quanto, teto) {
    return String(txt || '').split(' · ').map((p, k) => {
      const n = Array.isArray(quanto) ? (quanto[k] || 0) : quanto;
      if (!n) return p;
      return p.replace(/([+−-])(\d+)|\b(RD (?:\S+ )?)(\d+)/g, (s, sn, v, rd, w) => {
        const b = Number(v || w);
        return (sn || rd) + (teto ? Math.max(b, Math.min(b + n, teto)) : b + n);
      });
    }).join(' · ');
  }
  //  '3d8+3' com mais 2 de '1d8+1' = '5d8+5'; `teto` limita a quantidade de dados
  function somaDados(base, mais, vezes, teto) {
    const ler = t => /(\d+)d(\d+)(?:\s*\+\s*(\d+))?/.exec(String(t || '')), a = ler(base), b = ler(mais);
    if (!b || !vezes) return String(base || '');
    if (!a) return vezes * Number(b[1]) + 'd' + b[2] + (b[3] ? '+' + vezes * Number(b[3]) : '');
    let q = Number(a[1]) + vezes * Number(b[1]);
    if (teto) q = Math.max(Number(a[1]), Math.min(q, teto));
    const fixo = Number(a[3] || 0) + vezes * Number(b[3] || 0);
    return String(base).replace(a[0], q + 'd' + a[2] + (fixo ? '+' + fixo : ''));
  }
  function efeitoDaMagia(e, o) {
    if (!e) return null;
    const q = o || {}, apr = Array.isArray(q.apr) ? q.apr : [], ap = e.ap || {};
    const E = e.esc || { o: [] }, esc = E.o.indexOf(q.esc) >= 0 ? q.esc : E.d || '';
    //  `se`: o aprimoramento que só vale com uma escolha ("se escolheu causar granizo")
    const ks = [...new Set(apr)].filter(k => ap[k] && (!ap[k].se || ap[k].se === esc)).sort((x, y) => x - y), vezes = k => apr.filter(x => x === k).length;
    if (ks.some(k => ap[k].nao)) return null;
    const r = { a: e.a || '', i: e.i || '', t: e.t || '', co: e.co || '', rs: '', lq: e.lq || '', pt: e.pt || 0, ptd: e.ptd || '' };
    //  e o que troca o que a escolha acrescenta ("muda o dano [do granizo] para 2d6")
    const por = Object.assign({}, (E.por || {})[esc] || {}, ...ks.map(k => ap[k].por).filter(Boolean));
    const teto = x => (x && q.circ ? x * q.circ : 0), junta = (a, b) => [a, b].filter(Boolean).join(' · ');
    //  1º o que troca, depois o que acrescenta, por fim o que aumenta
    ks.forEach(k => { const x = ap[k];
      ['a', 'i', 't', 'co', 'rs', 'lq'].forEach(c => { if (typeof x[c] === 'string') r[c] = x[c]; });
      if (typeof x.pt === 'string') r.pt = Number(x.pt);
    });
    ['a', 'i', 't'].forEach(c => { r[c] = junta(r[c], por[c]); });
    ks.forEach(k => { r.a = junta(r.a, ap[k].ma); r.t = junta(r.t, ap[k].mt); });
    ks.forEach(k => { const x = ap[k], n = vezes(k), v = c => (Array.isArray(x[c]) ? x[c].map(y => y * n) : x[c] * n);
      ['a', 'i', 't'].forEach(c => { if (r[c] && (typeof x[c] === 'number' || Array.isArray(x[c]))) r[c] = cresceEfeito(r[c], v(c), teto(x.teto)); });
      if (typeof x.pt === 'number') r.pt += x.pt * n;
      if (x.ptd) r.ptd = somaDados(r.ptd, x.ptd, n, 0);
      if (x.dado) ['a', 'i', 't'].forEach(c => { if (/\dd\d/.test(r[c])) r[c] = somaDados(r[c], x.dado, n, teto(x.teto)); });
    });
    if (ks.some(k => ap[k].so)) { r.i = junta(r.i, r.t); r.t = ''; }
    //  🐉 (16/12/2026, ideia 48) a arma natural (`nat`): um pedaço do texto, que
    //  o ⚡ em mim leva à área e a ficha lê (armaDaArea, em js/ficha.js). Os
    //  aprimoramentos do Toque de Megalokk mexem na margem e no passo DELA.
    //  `ja` (ideia 56): quem já tem uma arma natural dessas não ganha outra; a
    //  dela sobe tantos passos (a mordida do dragão: Ameaças de Arton p. 405)
    const N = e.nat, ligado = k => k != null && apr.indexOf(k) >= 0;
    if (N && (N.ap == null || ligado(N.ap))) {
      const ps = ligado(N.ps) ? passoDeDano(N.d, 1) : null;
      r.a = junta(r.a, 'arma natural de ' + N.n + ' (' + (ps && ps.ok ? ps.dado : N.d) + ', crítico ' + (ligado(N.mg) ? '19/' : '') + '×' + (N.x || 2) + ', ' + N.t +
        (N.ja ? '; se já tiver, +' + N.ja + ' passos' : '') + ')');
    }
    const usaE = !!E.por || [r.a, r.i, r.t, r.co].some(s => s.indexOf('{E}') >= 0);
    const menos = v => '−' + v, A = k => (typeof q.atr === 'function' ? Number(q.atr(k)) || 0 : null);
    const pronto = s => String(s).replace(/\{E\}/g, () => esc || '(escolha)')
      .replace(/ \(devotos de \{D\}: \+\d+\)/, x => (q.deus ? x.replace('{D}', () => String(q.deus)) : ''))
      .replace('{CAR5}', () => { const c = A('car'); return c == null ? 'Carisma vira 5 (se já é 5 ou mais, +2)' : '+' + (c >= 5 ? 2 : 5 - c) + ' em Carisma'; })
      .replace('{INT3}', () => { const n = A('int'); return n == null ? 'Inteligência vira −3' : n > -3 ? menos(n + 3) + ' em Inteligência' : 'Inteligência −3'; });
    ['a', 'i', 't', 'co'].forEach(c => { r[c] = pronto(r[c]); });
    if (usaE) { r.esc = esc; if (!esc) r.falta = E.r; if (/\(escolha\)/.test(r.co)) r.co = ''; }
    ['soma', 'au', 'fx', 'fora', 'sh', 'arm', 'sa'].forEach(c => { if (e[c]) r[c] = 1; });
    if (ks.some(k => ap[k].sa)) r.sa = 1;
    if (e.du) r.du = e.du;
    return r;
  }

  const PERICIA_POR_CHAVE  = {}; PERICIAS.forEach(p => { PERICIA_POR_CHAVE[p.chave]  = p; });
  const CAMINHO_POR_CHAVE  = {}; CAMINHOS.forEach(c => { CAMINHO_POR_CHAVE[c.chave]  = c; });
  const LINHAGEM_POR_CHAVE = {}; LINHAGENS.forEach(l => { LINHAGEM_POR_CHAVE[l.chave] = l; });
  const CLASSE_POR_CHAVE  = {}; CLASSES.forEach(c  => { CLASSE_POR_CHAVE[c.chave]  = c;  });
  const porChave = lista => { const m = {}; lista.forEach(x => { m[x.chave] = x; }); return k => m[k] || null; };

  window.GA_FichaData = {
    ATRIBUTOS: ATRIBUTOS,
    PERICIAS: PERICIAS,
    //  ± o número no texto do efeito (12/12/2026, ideia 49)
    lerEfeito: lerEfeito, textoDoEfeito: textoDoEfeito, contaEfeitos: contaEfeitos, efeitoToca: efToca, porTurnoDoTexto: porTurnoDoTexto, separarCondicoes: separarCondicoes, efeitoDaMagia: efeitoDaMagia, TIPOS_DE_DANO: EF_TIPOS,
    CLASSES: CLASSES,
    AMIGO: AMIGO,
    ARMAS_NATURAIS: ARMAS_NATURAIS,
    CATALISADORES_PM: CATALISADORES_PM,
    TIPOS_AMIGO: TIPOS_AMIGO,
    TRUQUES: TRUQUES,
    PARCEIROS: PARCEIROS,
    tipoAmigo: porChave(TIPOS_AMIGO),
    truque:    porChave(TRUQUES),
    parceiro:  porChave(PARCEIROS),
    TAMANHOS: TAMANHOS,
    TAMANHO_MOD: TAMANHO_MOD,
    PERICIA_DO_TAMANHO: PERICIA_DO_TAMANHO,
    PERICIA_DA_MANOBRA: PERICIA_DA_MANOBRA,
    MANOBRAS: MANOBRAS,
    CAMINHOS: CAMINHOS,
    LINHAGENS: LINHAGENS,
    caminho:  function (chave) { return CAMINHO_POR_CHAVE[chave]  || null; },
    linhagem: function (chave) { return LINHAGEM_POR_CHAVE[chave] || null; },
    //  O modificador da Tabela 1-21 para este tamanho; o que não está na
    //  tabela cai em Médio, que é o padrão do livro e não mexe em nada.
    tamanhoMod: function (nome) { return TAMANHO_MOD[nome] || TAMANHO_MOD['Médio']; },
    TREINO_INICIAL: TREINO_INICIAL,
    circulosDoArcanista: circulosDoArcanista,
    magiasDoArcanista: magiasDoArcanista,
    OFICIOS: OFICIOS,
    ESPACOS: ESPACOS,
    MOEDAS_POR_ESPACO: MOEDAS_POR_ESPACO,
    XP_POR_NIVEL: XP_POR_NIVEL,
    PASSOS_DANO: PASSOS_DANO,
    passoDeDano: passoDeDano,
    danoComPassos: danoComPassos,
    pericia: function (chave) { return PERICIA_POR_CHAVE[chave] || null; },
    classe:  function (chave) { return CLASSE_POR_CHAVE[chave]  || null; },
    // A classe que conta para as regras: a variante responde pela básica
    // — "para todos os efeitos, ambas são a mesma classe" (Heróis, p. 22).
    basicaDe: function (chave) {
      const c = CLASSE_POR_CHAVE[chave];
      return c ? (c.de || c.chave) : '';
    },
    // Em que nível esse tanto de XP põe o personagem (1 a 20).
    nivelDoXp: function (xp) {
      let n = 1;
      for (let i = 2; i < XP_POR_NIVEL.length; i++) if ((xp || 0) >= XP_POR_NIVEL[i]) n = i;
      return n;
    },
  };
})();
