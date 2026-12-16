// ═══════════════════════════════════════════════════════════════════
//  MAGIAS-EFEITOS-DATA.JS — o que cada magia SOMA (12/12/2026, ideia 49)
//
//  "Oração, dele só aprimorar a magia e poder colocar na área do Owlbear e já
//  contar os benefícios automáticos. Não só do Oração, mas de todas as magias
//  que são de área (ou que se tornam de área)."
//
//  Aqui mora só o NÚMERO de cada magia e o que cada aprimoramento faz com ele.
//  O texto do livro continua em js/magias-data.js; o teste
//  tests/magias-efeitos.test.cjs confere cada número contra aquele texto.
//  Quem faz a conta (os aprimoramentos ligados, o teto do círculo, a escolha)
//  é D.efeitoDaMagia, em js/ficha-data.js; quem soma é a ficha de cada um.
//
//  Cada magia (a chave é o `id` dela):
//   n     o nome, igual ao da base (é por ele que o 🔆 sabe que é magia)
//   a     o que os aliados ganham · i  o que os inimigos sofrem ·
//   t     o mesmo para todo mundo dentro (no jeito que D.lerEfeito entende;
//         o que ele não entende aparece como lembrete)
//   co    a condição de quem falha no teste (ou de todos, se não há teste)
//   lq    quem a condição pega: 'inimigos' (sem isto, todos)
//   pt    os PV temporários · ptd  os que se rolam
//   soma  o livro diz que se acumula com outras magias (as outras não: p. 228)
//   au    é uma aura: anda com quem lançou, e vale para quem está dentro agora
//   fx    a área é só o instante: quem foi pego fica com o efeito até o fim
//   fora  quem lança não conta ("as demais criaturas na área")
//   sa    o livro diz «seus aliados», sem o «você» (Bênção): quem lança fica
//         de fora, a menos que o «eu também» do cartão diga outra coisa
//   sh    o dano ou a cura é POR TURNO: nada acontece na hora de pôr a área
//   du    a duração do efeito, quando a do livro diz "veja texto"
//   arm   não soma com a Defesa da armadura vestida
//   esc   a escolha de quem lança: { r: o rótulo, o: [as opções] } → {E}
//         (`d`: a opção de saída · `por`: o que cada opção acrescenta)
//   {D}   a divindade de quem lança · {CAR5} {INT3} as contas que dependem do
//         atributo de quem recebe (Aparência Perfeita, Maaais Klunc)
//   ap    por aprimoramento (a posição dele na lista da magia):
//         a / i / t: TEXTO troca o efeito; NÚMERO aumenta (uma lista aumenta
//         cada pedaço, na ordem) · ma / mt: acrescenta um pedaço a `a` / `t` ·
//         teto: o total não passa do maior círculo que se lança (2 = o dobro) ·
//         dado: soma dados · co, rs (a resistência), pt, ptd: trocam ou
//         aumentam · lq: troca quem · so: só os inimigos dentro · nao: a magia
//         vira outra coisa · se: só vale com aquela escolha ("se escolheu
//         causar granizo") · por: troca o que a escolha acrescenta
//   nat   a arma natural que a magia dá (16/12/2026, ideia 48): { n: o nome
//         ({E} = a escolha), d: o dado, x: o multiplicador, t: o tipo, ap: só
//         com aquele aprimoramento, mg: o aprimoramento que soma +1 na margem
//         de ameaça, ps: o que sobe o dano um passo, ja: quem já tem uma
//         arma natural dessas não ganha outra, a dela sobe tantos passos
//         (ideia 56) }. Vira um pedaço do
//         texto («arma natural de mordida (1d6, crítico ×2, corte)»), e a
//         ficha que está na área a põe nos Ataques enquanto o efeito dura
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const FISICOS = { r: 'Atributo', o: ['Força', 'Destreza', 'Constituição'] }, MENTAIS = { r: 'Atributo', o: ['Inteligência', 'Sabedoria', 'Carisma'] };
  const ENERGIAS = ['ácido', 'eletricidade', 'fogo', 'frio', 'luz', 'trevas'];
  window.GA_MAGIAS_EFEITO = {
    // ── ajudam e atrapalham ───────────────────────────────────────────
    'bencao': { n: 'Bênção', sa: 1, a: '+1 em ataque e dano', ap: { 0: { nao: 1 }, 1: { a: 1, teto: 1 } } },
    'perdicao': { n: 'Perdição', i: '−1 em ataque e dano', ap: { 0: { i: 1, teto: 1 } } },
    'oracao': { n: 'Oração', soma: 1, au: 1, a: '+2 em perícias, ataque e dano', i: '−2 em perícias, ataque e dano', ap: { 0: { a: 1, teto: 1 }, 1: { i: 1, teto: 1 } } },
    'caminhos-da-natureza': { n: 'Caminhos da Natureza', a: '+3 m de deslocamento', ap: { 1: { a: 3 } } },
    'anular-a-luz': { n: 'Anular a Luz', sa: 1, fx: 1, du: 'cena', a: '+4 na Defesa', co: 'Enjoado', lq: 'inimigos', ap: { 0: { a: 1 } } },
    'dispersar-as-trevas': { n: 'Dispersar as Trevas', sa: 1, fx: 1, du: 'cena', a: '+4 em testes de resistência · RD trevas 10', co: 'Cego', lq: 'inimigos', ap: { 0: { a: [1, 0] }, 1: { nao: 1 } } },
    'aura-divina': { n: 'Aura Divina', au: 1, a: '+5 na Defesa e em testes de resistência (devotos de {D}: +10)', co: '{E}', lq: 'inimigos',
      esc: { r: 'Quem falha fica', o: ['Esmorecido', 'Debilitado', 'Lento'] }, ap: { 0: { a: 1 } } },
    'protecao-divina': { n: 'Proteção Divina', a: '+2 em testes de resistência', ap: { 0: { a: 1 }, 1: { nao: 1 }, 2: { sa: 1 }, 3: { ma: 'imune a efeitos mentais e de medo' } } },
    'fisico-divino': { n: 'Físico Divino', a: '+2 em {E}', esc: FISICOS, ap: { 1: { a: '+2 em Força, Destreza e Constituição' }, 2: { a: '+4 em {E}' }, 3: { a: '+4 em Força, Destreza e Constituição' } } },
    'mente-divina': { n: 'Mente Divina', a: '+2 em {E}', esc: MENTAIS, ap: { 1: { a: '+2 em Inteligência, Sabedoria e Carisma' }, 2: { a: '+4 em {E}' }, 3: { a: '+4 em Inteligência, Sabedoria e Carisma' } } },
    'resistencia-a-energia': { n: 'Resistência a Energia', a: 'RD {E} 10', esc: { r: 'Tipo', o: ENERGIAS }, ap: { 0: { a: 5 }, 3: { a: 'RD 10 contra ácido, eletricidade, fogo, frio, luz e trevas' }, 4: { a: 'imunidade a {E}' } } },
    'escudo-da-fe': { n: 'Escudo da Fé', a: '+2 na Defesa', ap: { 1: { ma: 'camuflagem leve contra ataques à distância' }, 2: { a: [1] } } },
    'protecao-contra-magia': { n: 'Proteção contra Magia', a: '+5 em testes de resistência contra magias', ap: { 0: { a: '+10 em testes de resistência contra magias' }, 1: { a: 'imune a uma escola de magia' }, 2: { a: 'imune a duas escolas de magia' } } },
    'manto-do-cruzado': { n: 'Manto do Cruzado', au: 1, sh: 1, esc: { r: 'Manto', o: ['Luz', 'Trevas'], por: { Luz: { a: '2d8 PV por turno' }, Trevas: { i: '4d8 de dano de trevas por turno' } } } },
    'infortunio-de-sszzaas': { n: 'Infortúnio de Sszzaas', i: '−2 em testes da resistência mais baixa', ap: { 1: { i: 1, teto: 1 } } },
    'primor-atletico': { n: 'Primor Atlético', a: '+9 m de deslocamento · +10 em Atletismo', ap: { 2: { nao: 1 } } },
    'heroismo': { n: 'Heroísmo', pt: 40, a: '+4 em ataque e dano contra o inimigo de maior ND · imune a medo', ap: { 0: { a: '+6 em ataque e dano contra o inimigo de maior ND · imune a medo' } } },
    'velocidade': { n: 'Velocidade', a: 'uma ação padrão ou de movimento adicional por turno', ap: { 0: { a: 'uma ação de movimento adicional por turno' } } },
    'protecao-de-tauron': { n: 'Proteção de Tauron', a: '+2 na Defesa', ap: { 1: { a: 2, teto: 2 } } },
    'euforia-de-valkaria': { n: 'Euforia de Valkaria', a: '+1 em testes de ataque quando luta em desvantagem · imune a medo', ap: { 0: { a: [1], teto: 1 }, 1: { a: '+5 em Vontade · imune a medo' } } },
    'maquina-de-combate': { n: 'Máquina de Combate', a: '+5 em Atletismo e Luta', ap: { 1: { ma: '+2 na Defesa' }, 2: { a: [0, 1] } } },
    'couraca-de-allihanna': { n: 'Couraça de Allihanna', soma: 1, a: '+2 na Defesa', ap: { 0: { a: [1], teto: 1 }, 2: { ma: '+5 em Furtividade' }, 3: { a: '+2 na Defesa e em testes de resistência' } } },
    'vestimenta-da-fe': { n: 'Vestimenta da Fé', soma: 1, a: '+2 na Defesa', ap: { 0: { a: '+2 na Defesa e em testes de resistência' }, 1: { a: [1] }, 2: { ma: 'RD 5' } } },
    'alterar-tamanho': { n: 'Alterar Tamanho', ap: { 1: { a: '+2 em Força · aumenta uma categoria de tamanho' }, 2: { a: '+2 em Destreza · diminui uma categoria de tamanho' }, 3: { nao: 1 } } },
    'arma-de-jade': { n: 'Arma de Jade', a: '+1 em ataque e dano com esta arma', ap: { 1: { a: 1, teto: 1 } } },
    'arsenal-de-allihanna': { n: 'Arsenal de Allihanna', a: '+1 em ataque e dano com esta arma', ap: { 0: { a: 1, teto: 1 }, 2: { nao: 1 } } },
    'arma-magica': { n: 'Arma Mágica', a: '+1 em ataque e dano com esta arma', ap: { 0: { a: [1], teto: 1 } } },
    // ── mexem com todo mundo dentro ───────────────────────────────────
    'consagrar': { n: 'Consagrar', ap: { 0: { t: '−2 em perícias e na Defesa (só mortos-vivos)' }, 1: { t: 1, teto: 1 } } },
    'profanar': { n: 'Profanar', ap: { 0: { t: '+2 em perícias e na Defesa (só mortos-vivos)' }, 1: { t: 1, teto: 1 } } },
    'tempestade-divina': { n: 'Tempestade Divina', sh: 1, t: '−5 em ataques à distância',
      esc: { r: 'Clima', d: 'Só o vendaval', o: ['Só o vendaval', 'Chuva', 'Neve', 'Granizo'], por: { Chuva: { t: '−5 em Percepção' }, Neve: { t: '−5 em Percepção' }, Granizo: { t: '−5 em Percepção · 1 de dano de impacto por turno' } } },
      ap: { 3: { se: 'Granizo', por: { t: '−5 em Percepção · 2d6 de dano de impacto por turno' } }, 4: { se: 'Neve', mt: '2d6 de dano de frio por turno' } } },
    'poeira-da-podridao': { n: 'Poeira da Podridão', t: '2d8+8 de dano de trevas por turno (Fortitude reduz à metade)', ap: { 0: { dado: '1d8+4' } } },
    'silencio': { n: 'Silêncio', t: 'surdo na área', ap: { 1: { nao: 1 } } },
    'tentaculos-de-trevas': { n: 'Tentáculos de Trevas', sh: 1 },
    'nevoa': { n: 'Névoa', sh: 1, ap: { 3: { mt: '2d4 de dano de ácido por turno' }, 4: { dado: '2d4' }, 5: { mt: '−2 em ataque e dano · deslocamento reduzido para 3m' } } },
    'perturbacao-sombria': { n: 'Perturbação Sombria', au: 1, fora: 1, t: '−5 em Percepção', ap: { 2: { so: 1 }, 4: { co: 'Abalado', rs: 'Vontade evita' } } },
    'circulo-da-restauracao': { n: 'Círculo da Restauração', sh: 1, t: '3d8+3 PV por turno · +1 PM por turno', ap: { 0: { dado: '1d8+1' } } },
    'aura-de-morte': { n: 'Aura de Morte', au: 1, fora: 1, t: '2d8 de dano por turno', ap: { 0: { dado: '1d8', teto: 1 } } },
    'circulo-da-justica': { n: 'Círculo da Justiça', t: '−10 em Acrobacia, Enganação, Furtividade e Ladinagem (se passar, −5)', ap: { 0: { nao: 1 }, 1: { t: '−20 em Acrobacia, Enganação, Furtividade e Ladinagem (se passar, −10)' } } },
    // ── em quem lança ─────────────────────────────────────────────────
    'armadura-arcana': { n: 'Armadura Arcana', soma: 1, arm: 1, a: '+5 na Defesa', ap: { 0: { nao: 1 }, 1: { a: 1 } } },
    'arma-espiritual': { n: 'Arma Espiritual', ap: { 0: { a: '+1 na Defesa' }, 1: { a: 1 } } },
    'percepcao-rubra': { n: 'Percepção Rubra', a: '+1 em testes de ataque · +1 em Reflexos · +1 na Defesa', ap: { 1: { a: 1, teto: 1 } } },
    'piscar': { n: 'Piscar', a: '+2 em testes de ataque' },
    'toque-de-megalokk': { n: 'Toque de Megalokk', a: '+5 em Intimidação · −5 em Adestramento, Atuação, Diplomacia, Enganação e Jogatina', ap: { 2: { ma: 'RD 5' } },
      esc: { r: 'Arma natural', o: ['chifre', 'ferrão', 'mordida'], d: 'chifre' }, nat: { n: '{E}', d: '1d6', x: 2, t: 'perfuração', mg: 0, ps: 1 } },
    'voz-da-razao': { n: 'Voz da Razão', a: '+5 em Conhecimento, Diplomacia e Intimidação', ap: { 0: { a: '+10 em Conhecimento, Diplomacia e Intimidação' }, 1: { ma: '+5 em Intuição' } } },
    'visao-da-verdade': { n: 'Visão da Verdade', ap: { 1: { ma: '+10 em Percepção' }, 2: { ma: '+10 em Intuição' } } },
    'imagem-espelhada': { n: 'Imagem Espelhada', a: '+6 na Defesa', ap: { 0: { a: 2 } } },
    'campo-de-forca': { n: 'Campo de Força', pt: 30, ap: { 0: { nao: 1 }, 1: { pt: '50' }, 2: { pt: '70' }, 3: { nao: 1 }, 4: { nao: 1 } } },
    'pele-de-pedra': { n: 'Pele de Pedra', a: 'RD 5', ap: { 2: { a: 'RD 10' }, 3: { nao: 1 }, 4: { nao: 1 } } },
    'transformacao-de-guerra': { n: 'Transformação de Guerra', pt: 30, a: '+6 na Defesa · +6 em ataque e dano corpo a corpo', ap: { 0: { a: [1, 1], pt: 10 }, 1: { ma: 'RD 10' } } },
    'potencia-divina': { n: 'Potência Divina', a: '+4 em Força · RD 10 · aumenta uma categoria de tamanho', ap: { 0: { a: [1] }, 1: { a: [0, 5] } } },
    'aparencia-perfeita': { n: 'Aparência Perfeita', a: '{CAR5} · +5 em Diplomacia e Enganação' },
    'maaais-klunc': { n: 'Maaais Klunc', a: '+10 em Força · {INT3}' },
    'paixao-de-marah': { n: 'Paixão de Marah', a: '+2 em Adestramento, Atuação, Diplomacia, Enganação e Jogatina', ap: { 1: { ma: '+1 em Carisma' } } },
    'concentracao-de-combate': { n: 'Concentração de Combate', a: 'rola dois dados no ataque e usa o melhor', ap: { 3: { ma: '+10 na Defesa · +10 em Reflexos' } } },
    'transformacao-em-dragao': { n: 'Transformação em Dragão', a: '+2 em Força, Constituição, Inteligência e Carisma · +5 na Defesa · RD {E} 30', esc: { r: 'Elemento', o: ENERGIAS },
      nat: { n: 'mordida', d: '1d6', x: 2, t: 'corte', ap: 3, ja: 2 }, ap: { 1: { a: [0, 1] }, 2: { ma: 'deslocamento de voo 18m' }, 4: { a: '+4 em Força, Constituição, Inteligência e Carisma · +5 na Defesa · RD {E} 30' } } },
    'ossos-de-adamante': { n: 'Ossos de Adamante', a: 'RD impacto 5 · fortificação 25%', ap: { 0: { a: 'RD 5 · fortificação 50%' } } },
    'punho-de-mitral': { n: 'Punho de Mitral', a: '+1 em testes de ataque e na margem de ameaça desarmado', ap: { 0: { a: '+2 em testes de ataque e na margem de ameaça desarmado' } } },
    'voo': { n: 'Voo', a: 'deslocamento de voo 12m' },
    'vitalidade-fantasma': { n: 'Vitalidade Fantasma', ptd: '2d10', ap: { 0: { ptd: '1d10' }, 1: { nao: 1 } } },
    // ── a condição de quem falha no teste ─────────────────────────────
    'area-escorregadia': { n: 'Área Escorregadia', co: 'Caído' },
    'escuridao': { n: 'Escuridão', ap: { 2: { co: 'Cego' }, 4: { a: '+10 em Furtividade · camuflagem leve' } } },
    'luz': { n: 'Luz', ap: { 3: { co: 'Ofuscado' }, 5: { a: 'imune a sangrando', co: 'Ofuscado', lq: 'inimigos', rs: 'nenhuma', sa: 1 }, 6: { a: '+10 em Diplomacia · RD trevas 10' } } },
    'teia': { n: 'Teia', co: 'Enredado', ap: { 0: { co: 'Enredado e Imóvel' } } },
    'controlar-plantas': { n: 'Controlar Plantas', co: 'Enredado', ap: { 0: { nao: 1 }, 1: { co: 'Enredado e Imóvel' }, 2: { nao: 1 } } },
    'colera-de-azgher': { n: 'Cólera de Azgher', co: 'Cego e Em Chamas' },
    'chuva-de-meteoros': { n: 'Chuva de Meteoros', co: 'Caído e Agarrado' },
    'erupcao-glacial': { n: 'Erupção Glacial', co: 'Caído', ap: { 1: { nao: 1 } } },
    'miasma-mefitico': { n: 'Miasma Mefítico', co: 'Enjoado' },
    'raio-solar': { n: 'Raio Solar', co: 'Ofuscado', ap: { 2: { co: 'Cego' } } },
    'sopro-das-uivantes': { n: 'Sopro das Uivantes', co: 'Caído' },
    'talho-invisivel-de-edauros': { n: 'Talho Invisível de Edauros', co: 'Sangrando', ap: { 1: { nao: 1 } } },
    'katana-celestial': { n: 'Katana Celestial', co: 'Cego e Surdo' },
    'leque-cromatico': { n: 'Leque Cromático', co: 'Atordoado e Ofuscado' },
    'desespero-esmagador': { n: 'Desespero Esmagador', co: 'Fraco e Frustrado', ap: { 0: { co: 'Debilitado e Esmorecido' } } },
    'terremoto': { n: 'Terremoto', co: 'Atordoado' },
    'adaga-mental': { n: 'Adaga Mental', co: 'Atordoado' },
    'amarras-etereas': { n: 'Amarras Etéreas', co: 'Agarrado' },
    'amedrontar': { n: 'Amedrontar', co: 'Apavorado' },
    'despedacar': { n: 'Despedaçar', co: 'Atordoado' },
    'enfeiticar': { n: 'Enfeitiçar', co: 'Enfeitiçado', ap: { 0: { nao: 1 } } },
    'ferver-sangue': { n: 'Ferver Sangue', i: '4d8 de dano de fogo por turno (Fortitude reduz à metade)', co: 'Enjoado', ap: { 0: { dado: '1d8' } } },
    'hipnotismo': { n: 'Hipnotismo', co: 'Fascinado' },
    'imobilizar': { n: 'Imobilizar', co: 'Paralisado' },
    'lanca-ignea-de-aleph': { n: 'Lança Ígnea de Aleph', co: 'Em Chamas' },
    'raio-do-enfraquecimento': { n: 'Raio do Enfraquecimento', co: 'Fatigado', ap: { 0: { co: 'Exausto' }, 1: { co: 'Exausto' } } },
    'raio-polar': { n: 'Raio Polar', co: 'Paralisado' },
    'sussurros-insanos': { n: 'Sussurros Insanos', co: 'Confuso' },
    'cranio-voador-de-vladislav': { n: 'Crânio Voador de Vladislav', co: 'Abalado' },
    'bofetada-de-nimb': { n: 'Bofetada de Nimb', co: 'Desprevenido e Vulnerável', ap: { 2: { nao: 1 } } },
    'dardo-gelido': { n: 'Dardo Gélido', co: 'Lento' },
    'distracao-fugaz': { n: 'Distração Fugaz', co: 'Desprevenido', ap: { 2: { co: 'Atordoado' } } },
    'flecha-de-luz': { n: 'Flecha de Luz', co: 'Ofuscado', ap: { 3: { co: 'Cego' }, 4: { nao: 1 } } },
    'furia-dos-antepassados': { n: 'Fúria dos Antepassados', co: 'Pasmo' },
  };
})();
