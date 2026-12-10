// ════════════════════════════════════════════════════════════════════
//  ITENS-AUTO-DATA.JS — o que as melhorias, os materiais especiais e os
//  encantos dos itens SOMAM na ficha (10/12/2026, ideia 32).
//
//  Pedido dele: a melhoria e o encanto com número entram sozinhos na conta
//  do ataque, do dano e da Defesa ligados ao item — como o −5 do avariado
//  já entra —, com um interruptor por efeito e o condicional desligado.
//  O motor é o mesmo dos poderes (js/ficha.js, "OS PODERES QUE SOMAM
//  SOZINHOS"); esta tabela só diz O QUE cada coisa soma.
//
//  Conferido no PDF de cada livro (página IMPRESSA), em palavras nossas:
//    melhorias  Tormenta20 p. 164–166 (Tabela 3-8) · Heróis de Arton
//               p. 239–240 · Deuses de Arton p. 54
//    materiais  Tormenta20 p. 166–167 · Ameaças de Arton p. 399–401
//    encantos   Tormenta20 p. 335–336 (armas) e 338–339 (armaduras e
//               escudos) · Heróis de Arton p. 256–259
//
//  A chave é o nome como a 🎁 e o ⚒ gravam no item (obj.melh, obj.mat,
//  obj.enc). O nome casa sem acento, sem o parêntese e, por último, sem o
//  gênero ("Banhada a ouro" e "Banhado a ouro" são a mesma melhoria) —
//  por isso "Espinhosa" (a armadura, que não soma) tem linha vazia: sem
//  ela, cairia no "Espinhoso" do escudo.
//
//  Os campos do efeito são os da tabela dos poderes (poderes-auto-data.js):
//    a      o alvo. Os do ATAQUE valem só no ataque feito com o item (a
//           arma, a munição, o escudo usado como arma):
//             ataque · dano · margem · mult · passo (passos de dano,
//             Tabela 3-2) · passoCrit (passos só no crítico) · danoCrit
//             (número só no crítico) · margemX2 (a margem dobra ANTES de
//             qualquer aumento, p. 335) · danoDado (d = o dado, t = o tipo:
//             entra como um dano extra que NÃO multiplica no crítico)
//           Os do PORTADOR valem com o item EM USO — a armadura vestida, o
//           escudo na mão; o esotérico, a ferramenta e o vestuário por
//           estarem na mochila. A arma não: empunhar não é coisa que a
//           ficha saiba, então o que ela dá a quem a empunha (Defensora,
//           Guarda…) nasce condicional:
//             defesa · resist · pericia (k, ou e:'pericia' = o jogador
//             escolhe) · rd · penArm (a penalidade DESTA peça, nunca abaixo
//             de 0) · desDef (até v pontos de Destreza na Defesa com a
//             armadura pesada) · cd (a CD das magias) · limPm (o limite de
//             PM por magia)
//    v      o número
//    c      condicional: nasce desligado (a primeira rodada, contra morto-
//           vivo, gastando PM…)
//    pen    soma de volta a penalidade desta peça nesta perícia
//           (Acrobático, Sombrio: "ignora a penalidade de armadura")
//    todos  o do ataque que vale em TODOS os ataques com o item em uso
//    soma   o livro diz "cumulativo com outros bônus de itens": fica fora
//           da regra de não acumular
//  Uma linha que muda pelo lugar do item é um objeto: arma, armaduraLeve,
//  armaduraPesada, escudo, esoterico (os do material) ou armadura/escudo.
//
//  ACUMULAR (Tormenta20 p. 229 e 334): no MESMO item, as melhorias e o
//  material se somam aos encantos, mas entre os encantos vale o maior
//  ("bônus por encantos não se acumulam": Formidável +2 e Magnífica +4 dão
//  +4). Entre itens DIFERENTES vale o maior; a Defesa soma a da armadura, a
//  do escudo e a de UM outro item.
//
//  FICOU DE FORA o que não é número da ficha: ignorar RD, chance de falha,
//  alcance, custo de PM de habilidade, espaço ocupado, redução de um tipo de
//  dano ("redução de fogo 10") e resistência contra um tipo de efeito
//  ("resistência a magia +5") — esses continuam no texto do item.
// ════════════════════════════════════════════════════════════════════
window.GA_ITENS_AUTO = (function () {
  'use strict';

  //  Matéria vermelha (Tormenta20 p. 167): −2 nas perícias de Carisma de
  //  quem usa o item, menos Intimidação
  const MATERIA_VERMELHA = ['adestramento', 'atuacao', 'diplomacia', 'enganacao', 'jogatina']
    .map(k => ({ a: 'pericia', k: k, v: -2 }));

  // ── MELHORIAS ──────────────────────────────────────────────────────
  const mel = {
    //  Tormenta20 p. 164–166
    'Certeira':           [{ a: 'ataque', v: 1 }],
    'Pungente':           [{ a: 'ataque', v: 2 }],             // pede Certeira; somam (+3)
    'Cruel':              [{ a: 'dano', v: 1 }],
    'Atroz':              [{ a: 'dano', v: 2 }],               // pede Cruel; somam (+3)
    'Maciça':             [{ a: 'mult', v: 1 }],
    'Precisa':            [{ a: 'margem', v: 1 }],
    'Ajustada':           [{ a: 'penArm', v: -1 }],
    'Sob medida':         [{ a: 'penArm', v: -2 }],            // pede Ajustada; somam (−3)
    'Reforçada':          [{ a: 'defesa', v: 1 }, { a: 'penArm', v: 1 }],
    'Delicada':           [{ a: 'desDef', v: 1 }],
    'Polida':             [{ a: 'defesa', v: 5, c: 1 }],       // só na 1ª rodada, com luz
    'Selada':             [{ a: 'resist', v: 1 }],
    'Espinhoso':          [{ a: 'passo', v: 1 }],              // o escudo usado como arma
    'Espinhosa':          [],                                   // a armadura: dano ao agarrar
    'Canalizador':        [{ a: 'limPm', v: 1 }],
    'Poderoso':           [{ a: 'cd', v: 1 }],
    'Vigilante':          [{ a: 'defesa', v: 2 }],
    'Aprimorado':         [{ a: 'pericia', e: 'pericia', v: 1 }],   // a perícia do item
    'Banhado a ouro':     [{ a: 'pericia', k: 'diplomacia', v: 2 }],
    'Cravejado de gemas': [{ a: 'pericia', k: 'enganacao', v: 2 }],
    'Macabro':            [{ a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'pericia', k: 'diplomacia', v: -2 }],
    'Harmonizada':        [],
    'Harmonizado':        [],
    'Material especial':  [],                                   // o material tem a linha dele
    //  Heróis de Arton p. 239–240
    'Guarda':             [{ a: 'defesa', v: 1 }],              // arma: só empunhada
    'Incendiária':        [{ a: 'danoDado', d: '1', t: 'fogo' }],   // munição
    'Fósforo':            [{ a: 'passo', v: -1 }],              // munição
    'Pressurizada':       [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],  // com a câmara cheia
    'Balístico':          [{ a: 'danoDado', d: '2d6', c: 1 }],  // escudo, gastando uma bala
    'Potencializador':    [{ a: 'limPm', v: 2 }],               // pede Canalizador; somam (+3)
    //  Deuses de Arton p. 54
    'Canônico':           [{ a: 'cd', v: 1, c: 1 }],            // sendo devoto do deus do item
    'Inscrito':           [{ a: 'resist', v: 1, c: 1 }],        // o símbolo sagrado, para o devoto
  };

  // ── MATERIAIS ESPECIAIS ────────────────────────────────────────────
  const mat = {
    //  Tormenta20 p. 166–167
    'Adamante':         { arma: [{ a: 'passo', v: 1 }], armaduraLeve: [{ a: 'rd', v: 2 }],
                          armaduraPesada: [{ a: 'rd', v: 5 }], escudo: [{ a: 'rd', v: 2 }] },
    'Gelo eterno':      { arma: [{ a: 'danoDado', d: '2', t: 'frio' }] },
    'Matéria vermelha': { arma: [{ a: 'danoDado', d: '1d6' }].concat(MATERIA_VERMELHA),
                          armaduraLeve: MATERIA_VERMELHA, armaduraPesada: MATERIA_VERMELHA,
                          escudo: MATERIA_VERMELHA, esoterico: MATERIA_VERMELHA },
    'Mitral':           { arma: [{ a: 'margem', v: 1 }], armaduraLeve: [{ a: 'penArm', v: -2 }],
                          armaduraPesada: [{ a: 'penArm', v: -2 }, { a: 'desDef', v: 2 }],
                          escudo: [{ a: 'penArm', v: -2 }] },
    //  Ameaças de Arton p. 399–401
    'Casco de monstro': { armaduraLeve: [{ a: 'penArm', v: -1 }],
                          armaduraPesada: [{ a: 'penArm', v: -1 }, { a: 'desDef', v: 1 }],
                          escudo: [{ a: 'penArm', v: -1 }] },
    'Couraça de kaiju': { arma: [{ a: 'passo', v: 1 }] },
    'Cristal de sol':   { arma: [{ a: 'danoDado', d: '2', t: 'fogo' }] },
    'Pena de kraken':   { arma: [{ a: 'passoCrit', v: 2 }] },
    'Prata':            { arma: [{ a: 'dano', v: 2, c: 1 }] },  // contra espírito e morto-vivo
    'Quitina razza':    { armaduraLeve: [{ a: 'pericia', k: 'percepcao', v: 2 }, { a: 'defesa', v: 1 }],
                          armaduraPesada: [{ a: 'pericia', k: 'percepcao', v: 5 }, { a: 'defesa', v: 2 }],
                          escudo: [{ a: 'pericia', k: 'percepcao', v: 2 }, { a: 'defesa', v: 1 }] },
  };

  // ── ENCANTOS ───────────────────────────────────────────────────────
  const enc = {
    //  Tormenta20 p. 335–336 — armas
    'Ameaçadora':   [{ a: 'margemX2', v: 1 }],
    'Anticriatura': [{ a: 'danoDado', d: '4d8', c: 1 }],        // 2 PM, contra o tipo do encanto
    'Congelante':   [{ a: 'danoDado', d: '1d6', t: 'frio' }],
    'Corrosiva':    [{ a: 'danoDado', d: '1d6', t: 'acido' }],
    'Defensora':    [{ a: 'defesa', v: 2 }],                    // só empunhada
    'Destruidora':  [{ a: 'ataque', v: 2, c: 1 }, { a: 'danoDado', d: '2d8', c: 1 }],  // construto e objeto
    'Dilacerante':  [{ a: 'danoCrit', v: 10 }],                 // a Lancinante troca, mas também dá +10
    'Elétrica':     [{ a: 'danoDado', d: '1d6', t: 'eletricidade' }],
    'Energética':   [{ a: 'ataque', v: 4 }],
    'Flamejante':   [{ a: 'danoDado', d: '1d6', t: 'fogo' }],
    'Formidável':   [{ a: 'ataque', v: 2 }, { a: 'dano', v: 2 }],
    'Magnífica':    [{ a: 'ataque', v: 4 }, { a: 'dano', v: 4 }],
    'Piedosa':      [{ a: 'danoDado', d: '1d8' }],              // todo o dano vira não letal
    'Profana':      [{ a: 'danoDado', d: '2d8', c: 1 }],        // contra devoto do Bem
    'Sagrada':      [{ a: 'danoDado', d: '2d8', c: 1 }],        // contra devoto do Mal
    'Tumular':      [{ a: 'danoDado', d: '1d8', t: 'trevas' }, { a: 'danoDado', d: '1d8', t: 'trevas', c: 1 }],  // 2 PM: +2d8
    //  Heróis de Arton p. 256–257 — armas
    'Alvorada':     [{ a: 'danoDado', d: '1d8', t: 'luz', c: 1 }],     // morto-vivo, sensível à luz
    'Cantante':     [{ a: 'pericia', k: 'atuacao', v: 2 }],             // só empunhada
    'Crescente':    [{ a: 'passo', v: 1, c: 1 }],                       // 2 PM, até o fim do turno
    'Cristalina':   [{ a: 'danoDado', d: '1d6', t: 'luz' }],
    'Horrenda':     [{ a: 'pericia', k: 'intimidacao', v: 2 }],
    'Indignada':    [{ a: 'ataque', v: 2, c: 1, soma: 1 }],             // depois de errar
    'Sombria':      [{ a: 'pericia', k: 'furtividade', v: 2, soma: 1 }],  // só empunhada
    'Vampírica':    [{ a: 'danoDado', d: '2d6', t: 'trevas', c: 1 }],   // 1 PM
    //  Tormenta20 p. 338–339 — armaduras e escudos
    'Acrobático':   [{ a: 'pericia', k: 'acrobacia', v: 5, pen: 1 }],
    'Cáustica':     [{ a: 'danoDado', d: '1d4', t: 'acido', c: 1, todos: 1 }],  // 2 PM, até o fim da cena
    'Defensor':     [{ a: 'defesa', v: 2 }],
    'Escorregadio': [{ a: 'pericia', k: 'acrobacia', v: 10, c: 1 }],    // para escapar
    'Esmagador':    [{ a: 'ataque', v: 2 }, { a: 'dano', v: 2 }, { a: 'passo', v: 1 }],  // o escudo como arma
    'Guardião':     [{ a: 'defesa', v: 4 }],                            // pede Defensor; vale o maior
    'Invulnerável': { armadura: [{ a: 'rd', v: 5 }], escudo: [{ a: 'rd', v: 2 }] },
    'Protetor':     [{ a: 'resist', v: 2 }],
    'Sombrio':      [{ a: 'pericia', k: 'furtividade', v: 5, pen: 1 }],
    //  Heróis de Arton p. 258 — armaduras e escudos
    'Ancorada':     [{ a: 'pericia', k: 'atletismo', v: 5, c: 1 }],     // para escalar
    'Astuto':       [{ a: 'pericia', k: 'intuicao', v: 5 }, { a: 'pericia', k: 'percepcao', v: 5 }],
    'Égide':        [{ a: 'defesa', v: 5, c: 1 }],                      // contra ataque à distância
  };

  return { mel: mel, mat: mat, enc: enc };
})();
