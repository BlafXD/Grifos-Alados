// ════════════════════════════════════════════════════════════════════
//  PODERES-AUTO-DATA.JS — o que cada poder SOMA sozinho na ficha
//  Localização: /grifos-alados/js/poderes-auto-data.js
//
//  Pedido dele (10/12/2026): "todos os poderes que aumentem algo possam
//  ser automáticos". Cada poder da ficha que tem um número ganha, no
//  cartão, um interruptor por efeito: ligado, o número entra na conta
//  (perícia, ataque, dano, Defesa, PV, PM, deslocamento, RD…) e aparece
//  no ⓘ com o nome do poder.
//
//  DE ONDE SAIU. Os textos de js/poderes-data.js, poderes-classe-data.js,
//  poderes-raca-origem-data.js e habilidades-classe-data.js (os do livro,
//  já conferidos no PDF) foram lidos por um roteiro que acha "+N em X",
//  "+N PV por nível", "redução de dano N"… e depois revisados um a um
//  (10/12/2026). Ficou DE FORA o que a ficha não tem como aplicar sem
//  inventar: bônus que depende de rolagem, de quantos inimigos, do nível
//  do parceiro, de PM gasto a cada uso; resistência a um tipo ("+5 contra
//  veneno", que mora no cartão 🛡 Resistências); Ofício (tem
//  especialidade); e o que JÁ é automático em outro lugar (Casca Grossa e
//  as outras de atributo na Defesa: Fontes de Defesa; tamanho: Furtividade).
//  Daqui em diante a tabela se edita À MÃO; a página citada é a IMPRESSA.
//
//  CHAVE: o id do poder no livro (o `pid` guardado na ficha); habilidade
//  fixa de classe é 'fixa:<classe>:<nome>'.
//
//  CADA EFEITO
//    a     alvo: pericia (com k) · pericias (todas) · resist (Fortitude,
//          Reflexos e Vontade) · ataque · dano · margem (de ameaça) · mult
//          (multiplicador de crítico) · defesa · pv · pm · desloc (metros)
//          · rd · carga (espaços) · penArm (penalidade de armadura) ·
//          passo (passos no dado de dano, Tabela 3-2) · danoDado (dados
//          extras no dano, com d: '1d8'; não multiplicam no crítico; com
//          req e dReq, o dado vira dReq quando a ficha tem um poder que
//          tem req de pré-requisito — a Escaramuça e a Superior; d: 'arma'
//          é o dado da própria arma, n deles) · area (16/12/2026: o ataque
//          vira área — um teste só, contra a Defesa de cada criatura
//          marcada nos 🎯 Na área; rot diz qual área)
//    alc   só para ataque/dano/margem/mult: cac (corpo a corpo, Luta) ·
//          dist (à distância, Pontaria) · cacArr (corpo a corpo e de
//          arremesso)
//    v     o valor
//    p, x, cada, desde, max   a ESCALA: valor = v + p × ⌊(C − desde) ÷ cada⌋,
//          até max. C pelo x: nivel (do personagem) · classe (nível na
//          classe do poder) · tormenta (OUTROS poderes da Tormenta) · dist
//          (poderes da distinção) · distOutros (os outros) · patamar (0 no
//          iniciante a 3 no lenda) · impar (níveis ímpares) · req (os OUTROS
//          poderes da ficha que têm `req` como pré-requisito: Encouraçado) ·
//          pilha (o ×N que o jogador conta no cartão; ver GA_PODERES_PILHA).
//          max também pode ser 'nivel' ou um atributo ('for', 'car'…): o
//          «limitado pela sua Força» do livro limita o BÔNUS, não as vezes
//    atr   soma também este atributo (o CRU, como o PV soma a Constituição)
//    q     condição que a ficha MEDE sozinha: pesada (armadura pesada
//          vestida) · semPesada · semArmadura · armadura (alguma vestida) ·
//          semAmbidestria (a ficha não tem o poder Ambidestria) ·
//          semEstiloDuas (a ficha não tem o poder Estilo de Duas Armas)
//    e     escolha do jogador no cartão: ataque (qual arma) · pericia (qual)
//    c     condicional: depende do que acontece na mesa, nasce DESLIGADO
//    soma  (RD de poder) a marca de um grupo que SOMA em vez de valer a
//          maior: marcas diferentes somam (o Bastião e a Especialização
//          em Armadura do cavaleiro, que o texto de cada uma chama de
//          cumulativas); a mesma marca é o mesmo benefício por dois
//          caminhos e vale uma vez (o Bastião do Caminho do Cavaleiro e o
//          poder Bastião) (11/12/2026)
//  Efeito novo entra no FIM da lista do poder: o ligado/desligado guardado
//  na ficha (`l`) é por posição, e um efeito no meio trocaria os dos outros.
// ════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  window.GA_PODERES_AUTO = {
    // ── Poderes de combate ────────────────────────────────────────────────
    'ataque-poderoso': [{ a: 'ataque', alc: 'cac', v: -2, c: 1 }, { a: 'dano', alc: 'cac', v: 5, c: 1 }],   // Ataque Poderoso — Tormenta20 p. 124
    'ataque-preciso': [{ a: 'margem', alc: 'cac', v: 2, c: 1 }, { a: 'mult', alc: 'cac', v: 1, c: 1 }],   // Ataque Preciso — Tormenta20 p. 124
    'bravura-indomita': [{ a: 'ataque', v: 2, c: 1 }, { a: 'margem', v: 2, c: 1 }],   // Bravura Indômita — Heróis de Arton p. 78
    'combate-defensivo': [{ a: 'ataque', v: -2, c: 1 }, { a: 'defesa', v: 5, c: 1 }],   // Combate Defensivo — Tormenta20 p. 125
    'combate-montado': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Combate Montado — Ameaças de Arton p. 223
    'coragem-aguerrida': [{ a: 'pericias', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // Coragem Aguerrida — Heróis de Arton p. 78
    'defesa-armada': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'fortitude', v: 2, c: 1 }],   // Defesa Armada — Heróis de Arton p. 78
    'disparo-rapido': [{ a: 'ataque', v: -2, c: 1 }],   // Disparo Rápido — Tormenta20 p. 125
    'encastelado': [{ a: 'rd', v: 2, p: 1, x: 'req', req: 'Encouraçado', q: 'pesada' }],   // Encastelado — Heróis de Arton p. 78
    'encouracado': [{ a: 'defesa', v: 2, p: 2, x: 'req', req: 'Encouraçado', q: 'pesada' }],   // Encouraçado — Tormenta20 p. 125
    'esquiva': [{ a: 'defesa', v: 2 }, { a: 'pericia', k: 'reflexos', v: 2 }],   // Esquiva — Tormenta20 p. 125
    'estilo-de-arma-longa': [{ a: 'ataque', v: 2, c: 1 }],   // Estilo de Arma Longa — Tormenta20 p. 125
    'estilo-de-arremesso': [{ a: 'dano', v: 2, c: 1 }, { a: 'ataque', v: 2, c: 1 }],   // Estilo de Arremesso — Tormenta20 p. 125
    'estilo-de-duas-armas': [{ a: 'ataque', v: -2, c: 1, q: 'semAmbidestria' }],   // Estilo de Duas Armas — Tormenta20 p. 125 (com Ambidestria, sem penalidade)
    'estilo-de-duas-maos': [{ a: 'dano', alc: 'cac', v: 5, c: 1 }],   // Estilo de Duas Mãos — Tormenta20 p. 128
    'estilo-de-uma-arma': [{ a: 'defesa', v: 2, c: 1 }, { a: 'ataque', alc: 'cac', v: 2, e: 'ataque', c: 1 }],   // Estilo de Uma Arma — Tormenta20 p. 128
    'estudar-o-adversario': [{ a: 'ataque', v: 0, p: 2, x: 'pilha', c: 1 }],   // Estudar o Adversário — Heróis de Arton p. 79
    'firula-inspiradora': [{ a: 'pericias', v: 1, c: 1 }, { a: 'defesa', v: 1, c: 1 }],   // Firula Inspiradora — Heróis de Arton p. 79
    'foco-em-arma': [{ a: 'ataque', v: 2, e: 'ataque' }],   // Foco em Arma — Tormenta20 p. 128
    'inexpugnavel': [{ a: 'resist', v: 2, q: 'pesada' }],   // Inexpugnável — Tormenta20 p. 128
    'mira-apurada': [{ a: 'ataque', alc: 'dist', v: 2, c: 1 }, { a: 'margem', alc: 'dist', v: 2, c: 1 }],   // Mira Apurada — Tormenta20 p. 128
    'mobilidade': [{ a: 'ataque', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // Mobilidade — Heróis de Arton p. 79
    'precisao-letal': [{ a: 'margem', v: 1 }],   // Precisão Letal — Heróis de Arton p. 79
    'sanguinario': [{ a: 'dano', v: 0, p: 1, x: 'pilha', max: 'for', c: 1 }],   // Sanguinário — Heróis de Arton p. 79
    'saque-rapido': [{ a: 'pericia', k: 'iniciativa', v: 2 }],   // Saque Rápido — Tormenta20 p. 129
    'sequencia-de-golpes': [{ a: 'ataque', alc: 'cac', v: 0, p: 1, x: 'pilha', max: 'for', c: 1 }, { a: 'dano', alc: 'cac', v: 0, p: 1, x: 'pilha', max: 'for', c: 1 }],   // Sequência de Golpes — Heróis de Arton p. 79
    'vitalidade': [{ a: 'pv', v: 0, p: 1, x: 'nivel', cada: 1 }, { a: 'pericia', k: 'fortitude', v: 2 }],   // Vitalidade — Tormenta20 p. 129

    // ── Poderes de destino ────────────────────────────────────────────────
    'adestrar-montaria': [{ a: 'pericia', k: 'adestramento', v: 2 }],   // Adestrar Montaria — Ameaças de Arton p. 223
    'andarilho-urbano': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'enganacao', v: 2, c: 1 }, { a: 'pericia', k: 'investigacao', v: 2, c: 1 }],   // Andarilho Urbano — Heróis de Arton p. 80
    'atletico': [{ a: 'pericia', k: 'atletismo', v: 2 }, { a: 'desloc', v: 3 }],   // Atlético — Tormenta20 p. 130
    'coracao-de-dragao': [{ a: 'pv', v: 2 }, { a: 'pm', v: 2 }],   // Coração de Dragão — Ameaças de Arton p. 67
    'investigador': [{ a: 'pericia', k: 'investigacao', v: 2 }],   // Investigador — Tormenta20 p. 130
    'lobo-solitario': [{ a: 'pericias', v: 1, c: 1 }, { a: 'defesa', v: 1, c: 1 }],   // Lobo Solitário — Tormenta20 p. 130
    'pose-assustadora': [{ a: 'pericia', k: 'intimidacao', v: 2 }],   // Pose Assustadora — Heróis de Arton p. 80
    'sentidos-agucados': [{ a: 'pericia', k: 'percepcao', v: 2 }],   // Sentidos Aguçados — Tormenta20 p. 130
    'torcida': [{ a: 'pericias', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // Torcida — Tormenta20 p. 131
    'vontade-de-ferro': [{ a: 'pm', v: 0, p: 1, x: 'nivel', cada: 2 }, { a: 'pericia', k: 'vontade', v: 2 }],   // Vontade de Ferro — Tormenta20 p. 131

    // ── Poderes de magia ──────────────────────────────────────────────────
    'barreira-mistica': [{ a: 'defesa', v: 4, c: 1 }],   // Barreira Mística — Heróis de Arton p. 82

    // ── Poderes concedidos ────────────────────────────────────────────────
    'afinidade-com-a-tormenta': [{ a: 'resist', v: 10, c: 1 }],   // Afinidade com a Tormenta — Tormenta20 p. 132
    'armadura-de-ossos': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'intimidacao', v: 2, c: 1 }],   // Armadura de Ossos — Deuses de Arton p. 42
    'armas-da-ambicao': [{ a: 'ataque', v: 1, c: 1 }, { a: 'margem', v: 1, c: 1 }],   // Armas da Ambição — Tormenta20 p. 132
    'armas-da-destruicao': [{ a: 'dano', v: 1, c: 1 }, { a: 'mult', v: 1, c: 1 }],   // Armas da Destruição — Deuses de Arton p. 42
    'armas-da-selvageria': [{ a: 'dano', v: 2, c: 1 }],   // Armas da Selvageria — Deuses de Arton p. 42
    'arsenal-das-profundezas': [{ a: 'dano', v: 2, e: 'ataque' }, { a: 'mult', v: 1, e: 'ataque' }],   // Arsenal das Profundezas — Tormenta20 p. 132
    'arsenal-do-oceano': [{ a: 'ataque', v: 1, e: 'ataque' }, { a: 'margem', v: 1, e: 'ataque' }],   // Arsenal do Oceano — Guia de Deuses Menores p. 46
    'astucia-da-serpente': [{ a: 'pericia', k: 'enganacao', v: 2 }, { a: 'pericia', k: 'furtividade', v: 2 }, { a: 'pericia', k: 'intuicao', v: 2 }],   // Astúcia da Serpente — Tormenta20 p. 132
    'barreira-de-coral': [{ a: 'defesa', v: 5, c: 1 }],   // Barreira de Coral — Deuses de Arton p. 42
    'bencao-do-mana': [{ a: 'pm', v: 0, p: 1, x: 'impar', cada: 1 }],   // Bênção do Mana — Tormenta20 p. 132
    'bolha-hidrica': [{ a: 'rd', v: 15, c: 1 }],   // Bolha Hídrica — Guia de Deuses Menores p. 39
    'casco-de-tartaruga': [{ a: 'rd', v: 20, c: 1 }],   // Casco de Tartaruga — Guia de Deuses Menores p. 44
    'compreender-os-ermos': [{ a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Compreender os Ermos — Tormenta20 p. 132
    'conjurar-arma': [{ a: 'ataque', v: 1, e: 'ataque', c: 1 }, { a: 'dano', v: 1, e: 'ataque', c: 1 }],   // Conjurar Arma — Tormenta20 p. 132
    'conjurar-cristal': [{ a: 'rd', v: 20, c: 1 }],   // Conjurar Cristal — Guia de Deuses Menores p. 37
    'conviccao-ambiciosa': [{ a: 'pericias', v: 2, c: 1 }],   // Convicção Ambiciosa — Deuses de Arton p. 44
    'curandeira-perfeita': [{ a: 'pericia', k: 'cura', v: 2, c: 1 }],   // Curandeira Perfeita — Tormenta20 p. 133
    'dom-da-verdade': [{ a: 'pericia', k: 'intuicao', v: 5, c: 1 }],   // Dom da Verdade — Tormenta20 p. 133
    'dom-da-vontade': [{ a: 'pericia', k: 'vontade', v: 2 }],   // Dom da Vontade — Deuses de Arton p. 44
    'dominio-do-medo': [{ a: 'pericia', k: 'intimidacao', v: 2 }],   // Domínio do Medo — Guia de Deuses Menores p. 39
    'escamas-draconicas': [{ a: 'defesa', v: 2 }, { a: 'pericia', k: 'fortitude', v: 2 }],   // Escamas Dracônicas — Tormenta20 p. 133
    'espadachim-divino': [{ a: 'dano', v: 1, c: 1 }, { a: 'mult', v: 1, c: 1 }],   // Espadachim Divino — Guia de Deuses Menores p. 5
    'espirito-da-alcateia': [{ a: 'dano', v: 2, c: 1 }],   // Espírito da Alcateia — Guia de Deuses Menores p. 6
    'furia-divina': [{ a: 'ataque', alc: 'cac', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 }],   // Fúria Divina — Tormenta20 p. 134
    'ginete-altivo': [{ a: 'ataque', v: 2, c: 1 }, { a: 'pericia', k: 'cavalgar', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Ginete Altivo — Guia de Deuses Menores p. 25
    'golpista-divino': [{ a: 'pericia', k: 'enganacao', v: 2 }, { a: 'pericia', k: 'jogatina', v: 2 }, { a: 'pericia', k: 'ladinagem', v: 2 }],   // Golpista Divino — Tormenta20 p. 134
    'inimigo-dos-deuses': [{ a: 'ataque', v: 2, c: 1 }],   // Inimigo dos Deuses — Guia de Deuses Menores p. 42
    'irmao-da-coragem': [{ a: 'pericia', k: 'vontade', v: 2, c: 1 }],   // Irmão da Coragem — Guia de Deuses Menores p. 51
    'jubilo-na-dor': [{ a: 'rd', v: 0, p: 1, x: 'pilha', max: 'sab', c: 1 }],   // Júbilo na Dor — Deuses de Arton p. 45
    'liberdade-das-montanhas': [{ a: 'pericias', v: 2, c: 1 }],   // Liberdade das Montanhas — Guia de Deuses Menores p. 7
    'mediador-da-tempestade': [{ a: 'pericia', k: 'diplomacia', v: 5, c: 1 }, { a: 'pericia', k: 'intuicao', v: 5, c: 1 }],   // Mediador da Tempestade — Deuses de Arton p. 46
    'mente-analitica': [{ a: 'pericia', k: 'intuicao', v: 2 }, { a: 'pericia', k: 'investigacao', v: 2 }, { a: 'pericia', k: 'vontade', v: 2 }],   // Mente Analítica — Tormenta20 p. 134
    'mente-vazia': [{ a: 'pericia', k: 'iniciativa', v: 2 }, { a: 'pericia', k: 'percepcao', v: 2 }, { a: 'pericia', k: 'vontade', v: 2 }],   // Mente Vazia — Tormenta20 p. 134
    'natureza-gloriosa': [{ a: 'defesa', v: 2, c: 1 }, { a: 'desloc', v: 6, c: 1 }, { a: 'pericia', k: 'atletismo', v: 5, c: 1 }, { a: 'pericia', k: 'fortitude', v: 5, c: 1 }],   // Natureza Gloriosa — Guia de Deuses Menores p. 51
    'olhos-do-vigia': [{ a: 'pericia', k: 'percepcao', v: 2 }],   // Olhos do Vigia — Guia de Deuses Menores p. 12
    'passo-do-cacador': [{ a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Passo do Caçador — Guia de Deuses Menores p. 33
    'perceber-farsas': [{ a: 'pericia', k: 'intuicao', v: 5 }],   // Perceber Farsas — Deuses de Arton p. 46
    'pilar-de-heredrimm': [{ a: 'defesa', v: 2, c: 1 }, { a: 'rd', v: 5, c: 1 }],   // Pilar de Heredrimm — Deuses de Arton p. 46
    'poder-da-amizade': [{ a: 'pericias', v: 2, c: 1 }],   // Poder da Amizade — Guia de Deuses Menores p. 9
    'polvora-sagrada': [{ a: 'dano', v: 2, e: 'ataque', c: 1 }, { a: 'margem', v: 1, e: 'ataque', c: 1 }],   // Pólvora Sagrada — Guia de Deuses Menores p. 21
    'revoada-de-texugos': [{ a: 'dano', alc: 'cac', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // Revoada de Texugos — Guia de Deuses Menores p. 48 (11/12/2026: era RD 5 fixa; a RD é de cada texugo gasto)
    'sangue-de-ferro': [{ a: 'dano', v: 2, c: 1 }, { a: 'rd', v: 5, c: 1 }],   // Sangue de Ferro — Tormenta20 p. 135
    'selvageria-marcial': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Selvageria Marcial — Guia de Deuses Menores p. 26
    'talento-artistico': [{ a: 'pericia', k: 'acrobacia', v: 2 }, { a: 'pericia', k: 'atuacao', v: 2 }, { a: 'pericia', k: 'diplomacia', v: 2 }],   // Talento Artístico — Tormenta20 p. 135
    'terror-profundo': [{ a: 'pericia', k: 'intimidacao', v: 2 }],   // Terror Profundo — Deuses de Arton p. 47
    'tradicao-de-lin-wu': [{ a: 'margem', v: 1, c: 1 }],   // Tradição de Lin-Wu — Tormenta20 p. 135
    'um-contra-um': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Um Contra Um — Guia de Deuses Menores p. 17
    'ushultt': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Ushultt — Deuses de Arton p. 47
    'veu-de-toris': [{ a: 'pericia', k: 'furtividade', v: 5 }],   // Véu de Toris — Guia de Deuses Menores p. 47

    // ── Poderes da Tormenta (escala pelos OUTROS poderes da Tormenta, Tormenta20 p. 136) ────
    'antenas': [{ a: 'pericia', k: 'iniciativa', v: 1, p: 1, x: 'tormenta', cada: 2 }, { a: 'pericia', k: 'percepcao', v: 1, p: 1, x: 'tormenta', cada: 2 }, { a: 'pericia', k: 'vontade', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Antenas — Tormenta20 p. 136
    'articulacoes-flexiveis': [{ a: 'pericia', k: 'acrobacia', v: 1, p: 1, x: 'tormenta', cada: 2 }, { a: 'pericia', k: 'furtividade', v: 1, p: 1, x: 'tormenta', cada: 2 }, { a: 'pericia', k: 'reflexos', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Articulações Flexíveis — Tormenta20 p. 136
    'carapaca': [{ a: 'defesa', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Carapaça — Tormenta20 p. 136
    'carapaca-corrompida': [{ a: 'rd', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Carapaça Corrompida — Heróis de Arton p. 83
    'empunhadura-rubra': [{ a: 'pericia', k: 'luta', v: 1, p: 1, x: 'tormenta', cada: 2, c: 1 }],   // Empunhadura Rubra — Tormenta20 p. 137
    'maos-membranosas': [{ a: 'pericia', k: 'atletismo', v: 1, p: 1, x: 'tormenta', cada: 2 }, { a: 'pericia', k: 'fortitude', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Mãos Membranosas — Tormenta20 p. 137
    'olhos-vermelhos': [{ a: 'pericia', k: 'intimidacao', v: 1, p: 1, x: 'tormenta', cada: 2 }],   // Olhos Vermelhos — Tormenta20 p. 137
    'visco-rubro': [{ a: 'dano', alc: 'cac', v: 1, p: 1, x: 'tormenta', cada: 2, c: 1 }],   // Visco Rubro — Tormenta20 p. 137
    'olhos-do-devorador': [{ a: 'pericia', k: 'percepcao', v: 5 }],   // Olhos do Devorador — Ameaças de Arton p. 62

    // ── Poderes de raça (Heróis de Arton) ─────────────────────────────────
    'amo': [{ a: 'pericias', v: -2, c: 1 }],   // Amo — Heróis de Arton p. 84
    'arma-amada': [{ a: 'dano', v: 2, e: 'ataque' }],   // Arma Amada — Heróis de Arton p. 84
    'arquearia-elfica': [{ a: 'dano', v: 2, c: 1 }],   // Arquearia Élfica — Heróis de Arton p. 84
    'atracao-pela-polvora': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Atração pela Pólvora — Heróis de Arton p. 84
    'canto-da-sereia': [{ a: 'pericia', k: 'atuacao', v: 2 }],   // Canto da Sereia — Heróis de Arton p. 86
    'chassi-gracioso': [{ a: 'pericia', k: 'diplomacia', v: 2 }],   // Chassi Gracioso — Heróis de Arton p. 86
    'conforto-do-aco': [{ a: 'defesa', v: 2, q: 'pesada' }],   // Conforto do Aço — Heróis de Arton p. 86
    'coracao-de-pedra': [{ a: 'pv', v: 0, p: 1, x: 'nivel', cada: 1 }],   // Coração de Pedra — Heróis de Arton p. 86
    'devocao-iluminada': [{ a: 'pericia', k: 'vontade', v: 2 }],   // Devoção Iluminada — Heróis de Arton p. 86
    'esgrima-elfica': [{ a: 'ataque', v: 1, c: 1 }],   // Esgrima Élfica — Heróis de Arton p. 87
    'estilo-classico': [{ a: 'dano', v: 2, e: 'ataque', c: 1 }],   // Estilo Clássico — Heróis de Arton p. 87
    'faro-aprimorado': [{ a: 'pericia', k: 'intuicao', v: 2 }, { a: 'pericia', k: 'investigacao', v: 2 }, { a: 'pericia', k: 'percepcao', v: 2 }],   // Faro Aprimorado — Heróis de Arton p. 88
    'fragrancia-de-rosas': [{ a: 'pericia', k: 'diplomacia', v: 2 }],   // Fragrância de Rosas — Heróis de Arton p. 88
    //  (12/12/2026, ideia 39) só nas armas naturais e só em fúria: a ficha liga sozinha
    'foco-em-magia': [{ a: 'pmMagia', v: 1, e: 'magia', acum: 1 }],   // Foco em Magia — Tormenta20 p. 131: «cumulativo com outras reduções»
    'furia-natural': [{ a: 'margem', alc: 'natural', v: 1, q: 'furia' }, { a: 'passo', alc: 'natural', v: 1, q: 'furia' }],   // Fúria Natural — Heróis de Arton p. 88
    'golpe-no-joelho': [{ a: 'margem', alc: 'cac', v: 2, c: 1 }],   // Golpe no Joelho — Heróis de Arton p. 89
    'ossos-afiados': [{ a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'dano', v: 2, c: 1 }],   // Ossos Afiados — Heróis de Arton p. 90
    'pirata-oceanico': [{ a: 'ataque', v: 2, c: 1 }],   // Pirata Oceânico — Heróis de Arton p. 90
    'valentia-nata': [{ a: 'pericia', k: 'iniciativa', v: 5 }],   // Valentia Nata — Heróis de Arton p. 91

    // ── Poderes de grupo (Heróis de Arton) ────────────────────────────────
    'exercito-de-um-grupo-so': [{ a: 'ataque', v: 0, p: 2, x: 'pilha', c: 1 }],   // Exército de Um Grupo Só — Heróis de Arton p. 95

    // ── Habilidades de raça (uma entrada por raça) ────────────────────────
    'raca-anao': [{ a: 'pericia', k: 'percepcao', v: 2, c: 1 }, { a: 'pericia', k: 'sobrevivencia', v: 2, c: 1 }, { a: 'pv', v: 2, p: 1, x: 'nivel', cada: 1 }, { a: 'ataque', v: 2, c: 1 }],   // Anão — Tormenta20 p. 20
    'raca-dahllan': [{ a: 'defesa', v: 2, c: 1 }],   // Dahllan — Tormenta20 p. 21
    'raca-elfo': [{ a: 'pericia', k: 'misticismo', v: 2 }, { a: 'pericia', k: 'percepcao', v: 2 }],   // Elfo — Tormenta20 p. 22
    'raca-goblin': [{ a: 'pericia', k: 'fortitude', v: 2 }],   // Goblin — Tormenta20 p. 23
    'raca-lefou': [{ a: 'resist', v: 5, c: 1 }, { a: 'pericia', v: 2, e: 'pericia' }, { a: 'pericia', v: 2, e: 'pericia' }],   // Lefou — Tormenta20 p. 24
    'raca-minotauro': [{ a: 'defesa', v: 1 }],   // Minotauro — Tormenta20 p. 25
    'raca-golem': [{ a: 'defesa', v: 2 }, { a: 'penArm', v: 2 }],   // Golem — Tormenta20 p. 27
    'raca-hynne': [{ a: 'pericia', k: 'enganacao', v: 2 }],   // Hynne — Tormenta20 p. 27
    'raca-sereia-tritao': [{ a: 'dano', v: 2, c: 1 }],   // Sereia/Tritão — Tormenta20 p. 29
    'raca-suraggel': [{ a: 'pericia', k: 'diplomacia', v: 2, c: 1 }, { a: 'pericia', k: 'intuicao', v: 2, c: 1 }, { a: 'pericia', k: 'enganacao', v: 2, c: 1 }, { a: 'pericia', k: 'furtividade', v: 2, c: 1 }],   // Suraggel — Tormenta20 p. 30
    'raca-trog': [{ a: 'defesa', v: 1 }, { a: 'pericia', k: 'furtividade', v: 5, q: 'semArmadura' }],   // Trog — Tormenta20 p. 31
    'raca-meio-orc': [{ a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'pericia', k: 'percepcao', v: 2, c: 1 }, { a: 'pericia', k: 'sobrevivencia', v: 2, c: 1 }, { a: 'dano', alc: 'cacArr', v: 1 }],   // Meio-Orc — Ameaças de Arton p. 31
    'raca-orc': [{ a: 'dano', alc: 'cacArr', v: 2 }, { a: 'pericia', k: 'percepcao', v: 2, c: 1 }, { a: 'pericia', k: 'sobrevivencia', v: 2, c: 1 }, { a: 'pericia', k: 'fortitude', v: 2 }, { a: 'pv', v: 0, atr: 'for' }, { a: 'dano', alc: 'cacArr', v: 2, c: 1 }],   // Orc — Ameaças de Arton p. 33
    'raca-ogro': [{ a: 'pericia', k: 'intuicao', v: -5 }, { a: 'pericia', k: 'vontade', v: -5 }],   // Ogro — Ameaças de Arton p. 40
    'raca-hobgoblin': [{ a: 'pericia', k: 'furtividade', v: 2 }],   // Hobgoblin — Ameaças de Arton p. 84
    'raca-gnoll': [{ a: 'dano', v: 2, c: 1 }],   // Gnoll — Ameaças de Arton p. 115
    'raca-kaijin': [{ a: 'rd', v: 2 }, { a: 'resist', v: 5, c: 1 }],   // Kaijin — Ameaças de Arton p. 157
    'raca-nezumi': [{ a: 'pericia', k: 'intimidacao', v: 2, c: 1 }],   // Nezumi — Ameaças de Arton p. 162
    'raca-tengu': [{ a: 'pericia', k: 'percepcao', v: 2 }],   // Tengu — Ameaças de Arton p. 164
    'raca-minauro': [{ a: 'pericia', k: 'diplomacia', v: 2 }, { a: 'pericia', k: 'investigacao', v: 2 }],   // Minauro — Ameaças de Arton p. 175
    'raca-harpia': [{ a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Harpia — Ameaças de Arton p. 201
    'raca-ceratops': [{ a: 'defesa', v: 1 }],   // Ceratops — Ameaças de Arton p. 265
    'raca-pteros': [{ a: 'pericia', k: 'percepcao', v: 2 }, { a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Pteros — Ameaças de Arton p. 267
    'raca-velocis': [{ a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Velocis — Ameaças de Arton p. 268
    'raca-voracis': [{ a: 'pericia', k: 'atletismo', v: 2 }, { a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Voracis — Ameaças de Arton p. 270
    'raca-yidishan': [{ a: 'defesa', v: 2 }, { a: 'penArm', v: 2 }],   // Yidishan — Ameaças de Arton p. 300
    'raca-elfo-do-mar': [{ a: 'ataque', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'furtividade', v: 2, c: 1 }, { a: 'pericia', k: 'sobrevivencia', v: 2, c: 1 }],   // Elfo-do-Mar — Ameaças de Arton p. 316
    'raca-nagah': [{ a: 'pericia', k: 'enganacao', v: 2 }, { a: 'defesa', v: 1 }],   // Nagah — Ameaças de Arton p. 333
    'raca-finntroll': [{ a: 'pericia', k: 'misticismo', v: 2 }],   // Finntroll — Ameaças de Arton p. 339
    'raca-duende': [{ a: 'pericia', v: -5, e: 'pericia' }],   // Duende — Heróis de Arton p. 8
    'raca-satiro': [{ a: 'pericia', k: 'atuacao', v: 2 }, { a: 'pericia', k: 'fortitude', v: 2 }],   // Sátiro — Heróis de Arton p. 15

    // ── Poderes de origem ─────────────────────────────────────────────────
    'origem-amigo-especial': [{ a: 'pericia', k: 'adestramento', v: 5, c: 1 }],   // Amigo Especial — Tormenta20 p. 85
    'origem-dom-artistico': [{ a: 'pericia', k: 'atuacao', v: 2 }],   // Dom Artístico — Tormenta20 p. 87
    'origem-esse-cheiro': [{ a: 'pericia', k: 'fortitude', v: 2 }],   // Esse Cheiro... — Tormenta20 p. 88
    'origem-coracao-heroico': [{ a: 'pm', v: 3, p: 3, x: 'patamar', cada: 1 }],   // Coração Heroico — Tormenta20 p. 92
    'origem-escavador': [{ a: 'dano', v: 1, c: 1 }],   // Escavador — Tormenta20 p. 93

    // ── Distinções (Heróis de Arton) ──────────────────────────────────────
    'dist-aeronauta-cabeca-nas-nuvens': [{ a: 'pericias', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Cabeça nas Nuvens — Heróis de Arton p. 106
    'dist-algoz-lar-infernal': [{ a: 'pericias', v: 5, c: 1 }],   // Lar Infernal — Heróis de Arton p. 111
    'dist-amazona-armadura-das-amazonas': [{ a: 'defesa', v: 2, q: 'semPesada' }],   // Armadura das Amazonas — Heróis de Arton p. 113
    'dist-amazona-predadora': [{ a: 'pericias', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Predadora — Heróis de Arton p. 114
    'dist-armadilheiro-experiente': [{ a: 'pericias', v: 2, c: 1 }],   // Armadilheiro Experiente — Heróis de Arton p. 116
    'dist-cacador-cabecas-terror-de-lamnor': [{ a: 'pericia', k: 'furtividade', v: 2 }, { a: 'margem', v: 2, c: 1 }],   // Terror de Lamnor — Heróis de Arton p. 126
    'dist-cacador-dragoes-destemor-inflamado': [{ a: 'pericias', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Destemor Inflamado — Heróis de Arton p. 128
    'dist-campeao-dojo-caminhar-do-dragao': [{ a: 'pericia', k: 'atletismo', v: 5 }],   // Caminhar do Dragão — Heróis de Arton p. 131
    'dist-conclave-membro-do-conclave': [{ a: 'pericia', k: 'acrobacia', v: 2 }, { a: 'pericia', k: 'pilotagem', v: 2 }],   // Membro do Conclave — Heróis de Arton p. 134
    'dist-conclave-sentenca-de-bolso': [{ a: 'pericia', k: 'intimidacao', v: 2, c: 1 }, { a: 'margem', v: 2, c: 1 }],   // Sentença de Bolso — Heróis de Arton p. 134
    'dist-corvo-tomada-furtiva': [{ a: 'ataque', alc: 'dist', v: 2, p: 1, x: 'distOutros', cada: 2, c: 1 }, { a: 'dano', alc: 'dist', v: 2, p: 1, x: 'distOutros', cada: 2, c: 1 }],   // Postura de Combate: Tomada Furtiva — Heróis de Arton p. 141
    'dist-chapeu-esse-maldito-chapeu': [{ a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'pericia', k: 'adestramento', v: -2 }, { a: 'pericia', k: 'atuacao', v: -2 }, { a: 'pericia', k: 'diplomacia', v: -2 }],   // Esse Maldito Chapéu — Heróis de Arton p. 146
    'dist-chapeu-coracao-duro': [{ a: 'dano', v: 2, c: 1 }],   // Coração Duro — Heróis de Arton p. 146
    'dist-chapeu-bala-nas-costas': [{ a: 'margem', v: 10, c: 1 }],   // Bala nas Costas — Heróis de Arton p. 147 (o site cita a 146, onde a distinção começa)
    'dist-chapeu-rapido-ou-morto': [{ a: 'pericia', k: 'iniciativa', v: 2 }, { a: 'desloc', v: 3 }],   // Rápido ou Morto — Heróis de Arton p. 147
    'dist-dracomante-dracomancia': [{ a: 'rd', v: 5, c: 1 }],   // Dracomancia — Heróis de Arton p. 152
    'dist-drogadora-perfume-intoxicante': [{ a: 'pericia', k: 'adestramento', v: 2 }, { a: 'pericia', k: 'diplomacia', v: 2 }, { a: 'ataque', alc: 'cac', v: 2, c: 1 }],   // Perfume Intoxicante — Heróis de Arton p. 155
    'dist-gigante-desprezar-os-pequenos': [{ a: 'rd', v: 2, c: 1 }],   // Desprezar os Pequenos — Heróis de Arton p. 164
    'dist-ginete-amalkhan': [{ a: 'defesa', v: 1, c: 1 }, { a: 'pericia', k: 'reflexos', v: 1, c: 1 }],   // Amalkhan — Heróis de Arton p. 167
    'dist-guerreiro-magico-arma-arcana': [{ a: 'dano', alc: 'cac', v: 2, c: 1 }],   // Arma Arcana — Heróis de Arton p. 169
    'dist-guerreiro-magico-estilo-de-combate-arcano': [{ a: 'resist', v: 1, c: 1 }, { a: 'defesa', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Estilo de Combate Arcano — Heróis de Arton p. 170
    'dist-infiltrador-disfarce-mental': [{ a: 'resist', v: 5, c: 1 }],   // Disfarce Mental — Heróis de Arton p. 173
    'dist-batalha-conjurador-encouracado': [{ a: 'defesa', v: 0, p: 1, x: 'distOutros', cada: 1, q: 'pesada' }],   // Conjurador Encouraçado — Heróis de Arton p. 178
    'dist-medico-saude-perfeita': [{ a: 'pm', v: 0, p: 2, x: 'dist', cada: 1 }],   // Saúde Perfeita — Heróis de Arton p. 183
    'dist-mahou-palma-mistica': [{ a: 'ataque', alc: 'cac', v: 2, c: 1 }],   // Palma Mística — Heróis de Arton p. 195
    'dist-mosqueteiro-equipamento-real': [{ a: 'pericia', k: 'diplomacia', v: 1, c: 1 }, { a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }, { a: 'defesa', v: 1, c: 1 }],   // Equipamento Real — Heróis de Arton p. 197
    'dist-mutagenista-preparacao-corporal': [{ a: 'pericia', k: 'fortitude', v: 2 }],   // Preparação Corporal — Heróis de Arton p. 200
    'dist-pistoleiro-honra-do-pistoleiro': [{ a: 'dano', v: 2, c: 1 }],   // Honra do Pistoleiro — Heróis de Arton p. 203
    //  +2 em Iniciativa POR poder da distinção (o próprio conta; a marca, não)
    //  e o multiplicador +1 contra desprevenidos — somava +2 fixo (11/12/2026)
    'dist-pistoleiro-rapido-no-gatilho': [{ a: 'pericia', k: 'iniciativa', v: 0, p: 2, x: 'dist', cada: 1 }, { a: 'mult', v: 1, c: 1 }],   // Rápido no Gatilho — Heróis de Arton p. 203
    'dist-pistoleiro-morrer-nao-e-muita-vida': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'reflexos', v: 2, c: 1 }],   // Morrer não é Muita Vida — Heróis de Arton p. 203
    'dist-professor-introducao-a-magia': [{ a: 'pericia', k: 'misticismo', v: 2 }, { a: 'pericia', k: 'vontade', v: 2 }],   // Introdução à Magia — Heróis de Arton p. 206
    'dist-senador-retorica-impecavel': [{ a: 'pericia', k: 'nobreza', v: 2 }],   // Retórica Impecável — Heróis de Arton p. 208
    //  +1, e mais +1 por OUTRO poder da distinção — somava +1 fixo (11/12/2026)
    'dist-vigarista-aquele-papinho': [{ a: 'pericia', k: 'diplomacia', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'enganacao', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'intuicao', v: 1, p: 1, x: 'distOutros', cada: 1 }],   // Aquele Papinho — Heróis de Arton p. 213
    'dist-bufao-chapeu-do-bobo': [{ a: 'pericia', k: 'atuacao', v: 2 }, { a: 'pericia', k: 'enganacao', v: 2 }, { a: 'pericia', k: 'diplomacia', v: -2 }, { a: 'pericia', k: 'intimidacao', v: -2 }],   // Chapéu do Bobo — Deuses de Arton p. 71
    'dist-bufao-quem-ri-por-ultimo': [{ a: 'pericias', v: 1, c: 1 }],   // Quem Ri Por Último… — Deuses de Arton p. 72
    'dist-cav-khalmyr-seguir-a-norma': [{ a: 'pericia', k: 'fortitude', v: 2 }, { a: 'pericia', k: 'vontade', v: 2 }],   // Seguir a Norma — Deuses de Arton p. 78
    'dist-cav-khalmyr-vitoria-da-ordem': [{ a: 'ataque', alc: 'cac', v: 0, atr: 'sab', c: 1 }, { a: 'danoDado', alc: 'cac', d: '1d8', c: 1 }],   // Vitória da Ordem — Deuses de Arton p. 78
    'dist-colecionador-atraves-da-selvageria': [{ a: 'mult', v: 1, c: 1 }],   // Através da Selvageria — Deuses de Arton p. 80
    'dist-colecionador-predacao-monstruosa': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Predação Monstruosa — Deuses de Arton p. 81
    'dist-dancarina-transe-dancante': [{ a: 'resist', v: 2, p: 1, x: 'distOutros', cada: 2, c: 1 }, { a: 'defesa', v: 2, p: 1, x: 'distOutros', cada: 2, c: 1 }],   // Transe Dançante — Deuses de Arton p. 84
    'dist-detetive-nada-alem-de-fatos': [{ a: 'pericia', k: 'intuicao', v: 5 }, { a: 'pericia', k: 'investigacao', v: 5 }],   // Nada Além de Fatos — Deuses de Arton p. 86
    'dist-detetive-tracar-perfil': [{ a: 'pericias', v: 0, p: 1, x: 'dist', cada: 1, c: 1 }],   // Traçar Perfil — Deuses de Arton p. 86
    'dist-guardiao-escudo-da-realidade': [{ a: 'resist', v: 5 }],   // Escudo da Realidade — Deuses de Arton p. 97
    'dist-armearia-dominio-da-polvora': [{ a: 'pericias', v: 2, c: 1 }],   // Domínio da Pólvora — Deuses de Arton p. 110
    'dist-armearia-prata-da-casa': [{ a: 'ataque', v: 1, p: 1, x: 'distOutros', cada: 2, e: 'ataque' }, { a: 'dano', v: 1, p: 1, x: 'distOutros', cada: 2, e: 'ataque' }],   // Prata da Casa — Deuses de Arton p. 110
    'dist-pacificador-armas-da-paz': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Armas da Paz — Deuses de Arton p. 117
    'dist-pacificador-presenca-do-bem': [{ a: 'defesa', v: 2, c: 1 }, { a: 'resist', v: 2, c: 1 }],   // Presença do Bem — Deuses de Arton p. 117
    'dist-sumo-autoridade-divina': [{ a: 'pericia', k: 'religiao', v: 2, c: 1 }],   // Autoridade Divina — Deuses de Arton p. 129
    'dist-sumo-evolucao-espiritual': [{ a: 'pv', v: 0, p: 5, x: 'dist', cada: 1 }, { a: 'pm', v: 0, p: 2, x: 'dist', cada: 1 }],   // Evolução Espiritual — Deuses de Arton p. 129
    'dist-taumaturgista-invocacao-corrompida': [{ a: 'pericia', k: 'percepcao', v: 5, c: 1 }],   // Invocação Corrompida — Deuses de Arton p. 132
    'dist-tirano-aspecto-de-kallyadranoch': [{ a: 'rd', v: 10, c: 1 }],   // Aspecto de Kallyadranoch — Deuses de Arton p. 141
    'dist-tirano-ira-draconica': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }, { a: 'rd', v: 5, c: 1 }],   // Ira Dracônica — Deuses de Arton p. 141

    // ── Poderes de classe ─────────────────────────────────────────────────
    'arcanista--envolto-em-misterio': [{ a: 'pericia', k: 'enganacao', v: 5, c: 1 }, { a: 'pericia', k: 'intimidacao', v: 5, c: 1 }],   // Envolto em Mistério — Tormenta20 p. 38
    'arcanista--poder-magico': [{ a: 'pm', v: 0, p: 1, x: 'classe', cada: 1 }],   // Poder Mágico — Tormenta20 p. 38
    //  (12/12/2026, ideia 46) 'pmMagia': quanto baixa o custo da magia; não acumula
    //  com outra redução (vale a maior, Tormenta20 p. 226), a não ser com `acum`
    'arcanista--mestre-em-escola': [{ a: 'pmMagia', v: 1, e: 'escola' }],   // Mestre em Escola — Tormenta20 p. 38
    'barbaro--pele-de-ferro': [{ a: 'defesa', v: 4, q: 'semPesada' }],   // Pele de Ferro — Tormenta20 p. 42
    'barbaro--sangue-dos-inimigos': [{ a: 'ataque', v: 0, p: 1, x: 'pilha', max: 'nivel', c: 1 }, { a: 'dano', v: 0, p: 1, x: 'pilha', max: 'nivel', c: 1 }],   // Sangue dos Inimigos — Tormenta20 p. 42
    'barbaro--enigma-do-aco': [{ a: 'ataque', v: 5, c: 1 }],   // Enigma do Aço — Heróis de Arton p. 55
    'barbaro--espiritualista': [{ a: 'pm', v: 0, p: 1, x: 'impar', cada: 1 }],   // Espiritualista — Heróis de Arton p. 55
    //  (12/12/2026, ideia 39) o deslocamento da Savana vale sempre; o resto, só em
    //  fúria (a condição 'furia': a ficha liga sozinha enquanto a Fúria vale)
    'barbaro--furia-da-savana': [{ a: 'desloc', v: 3 }],   // Fúria da Savana — Tormenta20 p. 42
    'barbaro--arremesso-violento': [{ a: 'passo', alc: 'arr', v: 1, q: 'furia' }],   // Arremesso Violento — Heróis de Arton p. 55
    'barbaro--furia-bestial': [{ a: 'passo', alc: 'natural', v: 2, q: 'furia' }, { a: 'mult', alc: 'natural', v: 1, q: 'furia' }],   // Fúria Bestial — Heróis de Arton p. 55
    'barbaro--furia-elemental': [{ a: 'danoDado', d: '1d12', e: 'energia', alc: 'furia', q: 'furia' }],   // Fúria Elemental — Heróis de Arton p. 56
    'barbaro--impiedoso': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Impiedoso — Heróis de Arton p. 56
    'barbaro--invocar-os-ancestrais': [{ a: 'dano', v: 0, p: 2, x: 'pilha', c: 1 }],   // Invocar os Ancestrais — Heróis de Arton p. 56
    'bardo--celebridade-artoniana': [{ a: 'pericias', v: 5, c: 1 }],   // Celebridade Artoniana — Heróis de Arton p. 57
    'bucaneiro--bravata-imprudente': [{ a: 'ataque', v: 2, c: 1 }, { a: 'margem', v: 2, c: 1 }],   // Bravata Imprudente — Tormenta20 p. 48
    'bucaneiro--en-garde': [{ a: 'margem', alc: 'cac', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // En Garde — Tormenta20 p. 48 (11/12/2026: faltava o +2 na Defesa)
    'bucaneiro--foliao': [{ a: 'pericias', v: 2, c: 1 }],   // Folião — Tormenta20 p. 48
    'bucaneiro--pernas-do-mar': [{ a: 'pericia', k: 'acrobacia', v: 2 }, { a: 'pericia', k: 'atletismo', v: 2 }],   // Pernas do Mar — Tormenta20 p. 48
    'bucaneiro--pistoleiro': [{ a: 'dano', v: 2, c: 1 }],   // Pistoleiro — Tormenta20 p. 48
    'bucaneiro--touche': [{ a: 'margem', alc: 'cac', v: 5, c: 1 }, { a: 'passo', alc: 'cac', v: 1, c: 1 }],   // Touché — Tormenta20 p. 48
    'bucaneiro--cortejo-de-espadas': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'reflexos', v: 2, c: 1 }],   // Cortejo de Espadas — Heróis de Arton p. 58
    'bucaneiro--pirouette': [{ a: 'defesa', v: 5, c: 1 }],   // Pirouette — Heróis de Arton p. 59
    'bucaneiro--sucesso-atrai-sucesso': [{ a: 'dano', v: 0, p: 2, x: 'pilha', max: 'car', c: 1 }],   // Sucesso Atrai Sucesso — Heróis de Arton p. 60
    'cacador--ambidestria': [{ a: 'ataque', v: -2, c: 1, q: 'semEstiloDuas' }],   // Ambidestria — Tormenta20 p. 50 (quem tem também o Estilo de Duas Armas ataca por ele, sem penalidade: p. 125)
    //  Com a Escaramuça Superior (o único poder que a tem de pré-requisito) os
    //  +2 «aumentam para» +5 e o +1d8, para +1d12: não somam. Ligadas as
    //  duas, davam +7; a conta agora mora só na Escaramuça, pela escala `req`.
    //  O dado faltava, e de armadura pesada ela não vale (11/12/2026)
    'cacador--escaramuca': [{ a: 'defesa', v: 2, p: 3, x: 'req', req: 'Escaramuça', q: 'semPesada', c: 1 }, { a: 'pericia', k: 'reflexos', v: 2, p: 3, x: 'req', req: 'Escaramuça', q: 'semPesada', c: 1 }, { a: 'danoDado', d: '1d8', req: 'Escaramuça', dReq: '1d12', q: 'semPesada', c: 1 }],   // Escaramuça — Tormenta20 p. 51 (e a Superior, p. 51)
    'cacador--espreitar': [{ a: 'pericias', v: 1, c: 1 }],   // Espreitar — Tormenta20 p. 51
    //  (12/12/2026, ideia 41) só com a Marca em uso e o chip «A presa marcada» ligado
    'cacador--ponto-fraco': [{ a: 'margem', v: 2, alc: 'presa' }],   // Ponto Fraco — Tormenta20 p. 51
    'cacador--heroi-do-povo': [{ a: 'defesa', v: 2 }, { a: 'resist', v: 2 }],   // Herói do Povo — Heróis de Arton p. 60
    'cacador--identificar-presas': [{ a: 'dano', v: 0, p: 1, x: 'pilha', c: 1 }],   // Identificar Presas — Heróis de Arton p. 60
    'cacador--laminas-guardias': [{ a: 'defesa', v: 2, c: 1 }, { a: 'resist', v: 2, c: 1 }],   // Lâminas Guardiãs — Heróis de Arton p. 60
    'cacador--lanceiro': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Lanceiro — Heróis de Arton p. 60
    'cacador--primeiro-sangue': [{ a: 'ataque', v: 2, c: 1 }],   // Primeiro Sangue — Heróis de Arton p. 61
    'cacador--tiro-de-abate': [{ a: 'ataque', alc: 'dist', v: 2, c: 1 }, { a: 'margem', alc: 'dist', v: 2, c: 1 }],   // Tiro de Abate — Heróis de Arton p. 62 (o site cita a 61, onde a lista do caçador começa)
    'cavaleiro--desprezar-os-covardes': [{ a: 'rd', v: 5, c: 1 }],   // Desprezar os Covardes — Tormenta20 p. 54
    'cavaleiro--escudeiro': [{ a: 'dano', v: 1 }, { a: 'defesa', v: 1, q: 'armadura' }],   // Escudeiro — Tormenta20 p. 54
    'cavaleiro--especializacao-em-armadura': [{ a: 'rd', v: 5, q: 'pesada', soma: 'especializacao' }],   // Especialização em Armadura — Tormenta20 p. 54
    'cavaleiro--etiqueta': [{ a: 'pericia', v: 2, e: 'pericia' }],   // Etiqueta — Tormenta20 p. 54
    'cavaleiro--pajem': [{ a: 'pericia', k: 'diplomacia', v: 2 }],   // Pajem — Tormenta20 p. 54
    'cavaleiro--postura-de-combate-muralha-intransponivel': [{ a: 'defesa', v: 1, c: 1 }, { a: 'pericia', k: 'reflexos', v: 1, c: 1 }],   // Postura de Combate: Muralha Intransponível — Tormenta20 p. 54
    'cavaleiro--torre-armada': [{ a: 'dano', v: 5, c: 1 }],   // Torre Armada — Tormenta20 p. 55
    //  Bastião e Montaria SAÍRAM da lista de poderes (11/12/2026, ideia 45): no
    //  livro são as duas escolhas do Caminho do Cavaleiro (5º nível), que já
    //  soma pela habilidade fixa. Ficam aqui para a ficha que já os tem não
    //  perder o número calada; o cartão dela diz onde a escolha mora.
    'cavaleiro--bastiao': [{ a: 'rd', v: 5, q: 'pesada', soma: 'bastiao' }],   // Bastião — Tormenta20 p. 55
    'cavaleiro--montaria': [{ a: 'pericia', k: 'adestramento', v: 5, c: 1 }, { a: 'pericia', k: 'cavalgar', v: 5, c: 1 }],   // Montaria — Tormenta20 p. 55
    'cavaleiro--armas-da-cavalaria': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Armas da Cavalaria — Heróis de Arton p. 61
    'cavaleiro--grao-mestre': [{ a: 'pericia', k: 'diplomacia', v: 5 }, { a: 'pericia', k: 'nobreza', v: 5 }],   // Grão-Mestre — Heróis de Arton p. 61
    'cavaleiro--postura-de-combate-armamento-pesado': [{ a: 'pericia', k: 'fortitude', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 }],   // Postura de Combate: Armamento Pesado — Heróis de Arton p. 64 (o dano é o da arma de duas mãos: corpo a corpo)
    'clerigo--autoridade-eclesiastica': [{ a: 'pericia', k: 'diplomacia', v: 5, c: 1 }],   // Autoridade Eclesiástica — Tormenta20 p. 57
    'clerigo--acolito-escudeiro': [{ a: 'pericia', k: 'religiao', v: 2 }],   // Acólito Escudeiro — Heróis de Arton p. 63
    //  A Égide da Fé (Heróis de Arton p. 64) saiu: ela dá PV temporários ao
    //  lançar Escudo da Fé, não Defesa — o +1 daqui não existe (11/12/2026)
    'clerigo--liturgia-marcial': [{ a: 'ataque', alc: 'cac', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 }],   // Liturgia Marcial — Heróis de Arton p. 65 (o site cita a 64, onde a lista do clérigo começa)
    'druida--forca-dos-penhascos': [{ a: 'pericia', k: 'fortitude', v: 2 }],   // Força dos Penhascos — Tormenta20 p. 62
    'druida--liberdade-da-pradaria': [{ a: 'pericia', k: 'reflexos', v: 2 }],   // Liberdade da Pradaria — Tormenta20 p. 62
    //  (15/12/2026, ideia 48) "suas armas naturais": todas, também as que a forma põe
    //  (cada transformação cria armas novas, e a escolha de uma arma ficava para trás)
    'druida--presas-afiadas': [{ a: 'margem', v: 2, alc: 'natural' }],   // Presas Afiadas — Tormenta20 p. 63
    'druida--erupcao-elemental': [{ a: 'danoDado', d: 'arma', n: 2, alc: 'natural', c: 1 }, { a: 'area', v: 1, alc: 'natural', c: 1, rot: 'cone de 6 m' }],   // Erupção Elemental — Heróis de Arton p. 66
    'druida--tranquilidade-dos-lagos': [{ a: 'pericia', k: 'vontade', v: 2 }],   // Tranquilidade dos Lagos — Tormenta20 p. 63
    'druida--banquete-selvagem': [{ a: 'pericia', k: 'intimidacao', v: 5, c: 1 }],   // Banquete Selvagem — Heróis de Arton p. 65
    'druida--xama-mistico': [{ a: 'pm', v: 0, p: 1, x: 'classe', cada: 1 }],   // Xamã Místico — Heróis de Arton p. 66
    'guerreiro--ambidestria': [{ a: 'ataque', v: -2, c: 1, q: 'semEstiloDuas' }],   // Ambidestria — Tormenta20 p. 65 (quem tem também o Estilo de Duas Armas ataca por ele, sem penalidade: p. 125)
    'guerreiro--especializacao-em-arma': [{ a: 'dano', v: 2, e: 'ataque' }],   // Especialização em Arma — Tormenta20 p. 65
    'guerreiro--especializacao-em-armadura': [{ a: 'rd', v: 5, q: 'pesada' }],   // Especialização em Armadura — Tormenta20 p. 65
    'guerreiro--valentao': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Valentão — Tormenta20 p. 66
    'guerreiro--analise-tatica': [{ a: 'pericia', k: 'guerra', v: 2 }],   // Análise Tática — Heróis de Arton p. 67
    'guerreiro--determinacao-inabalavel': [{ a: 'resist', v: 2, c: 1 }],   // Determinação Inabalável — Heróis de Arton p. 67
    'guerreiro--resiliencia-marcial': [{ a: 'rd', v: 0, p: 1, x: 'pilha', max: 'nivel', c: 1 }],   // Resiliência Marcial — Heróis de Arton p. 69
    'guerreiro--soldado-de-infantaria': [{ a: 'desloc', v: 3 }, { a: 'carga', v: 6 }],   // Soldado de Infantaria — Heróis de Arton p. 69
    'guerreiro--velho-de-guerra': [{ a: 'pericia', k: 'intimidacao', v: 5 }],   // Velho de Guerra — Heróis de Arton p. 69
    'guerreiro--xadrez-de-batalha': [{ a: 'defesa', v: 2, p: 1, x: 'req', req: 'Xadrez de Batalha', c: 1 }, { a: 'pericia', k: 'reflexos', v: 2, p: 1, x: 'req', req: 'Xadrez de Batalha', c: 1 }],   // Xadrez de Batalha — Heróis de Arton p. 69
    'inventor--cano-raiado': [{ a: 'margem', v: 1, e: 'ataque' }],   // Cano Raiado — Tormenta20 p. 69
    'ladino--fuga-formidavel': [{ a: 'desloc', v: 3, c: 1 }, { a: 'pericia', k: 'acrobacia', v: 5, c: 1 }, { a: 'pericia', k: 'atletismo', v: 5, c: 1 }],   // Fuga Formidável — Tormenta20 p. 73
    'ladino--gatuno': [{ a: 'pericia', k: 'atletismo', v: 2 }],   // Gatuno — Tormenta20 p. 74
    'ladino--sombra': [{ a: 'pericia', k: 'furtividade', v: 2 }],   // Sombra — Tormenta20 p. 74
    'ladino--precisao-furtiva': [{ a: 'margem', v: 2, c: 1 }],   // Precisão Furtiva — Heróis de Arton p. 71
    'ladino--senhor-do-submundo': [{ a: 'pericia', k: 'intimidacao', v: 5 }],   // Senhor do Submundo — Heróis de Arton p. 71
    'lutador--ate-acertar': [{ a: 'ataque', v: 0, p: 2, x: 'pilha', c: 1 }, { a: 'dano', v: 0, p: 2, x: 'pilha', c: 1 }],   // Até Acertar — Tormenta20 p. 76
    'lutador--golpe-imprudente': [{ a: 'defesa', v: -5, c: 1 }],   // Golpe Imprudente — Tormenta20 p. 77
    'lutador--valentao': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Valentão — Tormenta20 p. 77
    'lutador--gingado-elusivo': [{ a: 'defesa', v: 5, c: 1 }, { a: 'pericia', k: 'reflexos', v: 5, c: 1 }],   // Gingado Elusivo — Heróis de Arton p. 73
    'lutador--sequencia-defensiva': [{ a: 'defesa', v: 0, p: 2, x: 'pilha', c: 1 }],   // Sequência Defensiva — Heróis de Arton p. 73
    'nobre--voz-poderosa': [{ a: 'pericia', k: 'diplomacia', v: 2 }, { a: 'pericia', k: 'intimidacao', v: 2 }],   // Voz Poderosa — Tormenta20 p. 80
    'paladino--bloqueio-divino': [{ a: 'defesa', v: 5, c: 1 }],   // Bloqueio Divino — Heróis de Arton p. 75
    //  O Guardião Celestial (Heróis de Arton p. 76) saiu: o +10 que ele
    //  somava no dano é o bônus de ATAQUE do espírito convocado, não do
    //  paladino (11/12/2026, ideia 45)
    'frade--sacrario-da-resiliencia': [{ a: 'resist', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }],   // Sacrário da Resiliência — Deuses de Arton p. 41
    'frade--sacrario-das-sombras': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericias', v: 2, c: 1 }],   // Sacrário das Sombras — Deuses de Arton p. 41

    // ── Habilidades FIXAS de classe (aparecem pela classe e pelo nível) ────
    'fixa:barbaro:Fúria': [{ a: 'ataque', alc: 'cac', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 },
      //  (12/12/2026, ideia 39) o bônus da fúria em mais lugares, com o poder:
      //  Fúria da Savana, também nas armas de arremesso (Tormenta20 p. 42);
      //  Rigidez Selvagem, na Defesa, em Fortitude e em RD (Heróis de Arton p. 56)
      { a: 'ataque', alc: 'arr', v: 2, c: 1, q: 'poder:barbaro--furia-da-savana' }, { a: 'dano', alc: 'arr', v: 2, c: 1, q: 'poder:barbaro--furia-da-savana' },
      { a: 'defesa', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem' }, { a: 'pericia', k: 'fortitude', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem' },
      { a: 'rd', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem', soma: 'furia' }],   // Fúria — barbaro, 1º nível
    'fixa:barbaro:Instinto Selvagem': [{ a: 'dano', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }, { a: 'pericia', k: 'percepcao', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }, { a: 'pericia', k: 'reflexos', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }],   // Instinto Selvagem — barbaro, 3º nível
    //  `soma` (12/12/2026, ideia 39): a Rigidez Selvagem soma o bônus da fúria NESTA RD
    //  (Heróis de Arton p. 56), não disputa com ela
    'fixa:barbaro:Redução de Dano': [{ a: 'rd', v: 2, p: 2, x: 'classe', cada: 3, desde: 5, max: 10, soma: 'barbaro' }],   // Redução de Dano — barbaro, 5º nível
    //  (12/12/2026, ideia 47) a Inspiração Marcial (Tormenta20 p. 45) e a Resoluta
    //  (Heróis de Arton p. 57) levam o mesmo bônus ao dano e à Defesa: valem só na
    //  ficha que tem o poder (`q: 'poder:…'`), e o PM a mais sobe os três juntos
    'fixa:bardo:Inspiração': [{ a: 'pericias', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1, q: 'poder:bardo--inspiracao-marcial' },
      { a: 'defesa', v: 1, c: 1, q: 'poder:bardo--inspiracao-resoluta' }],   // Inspiração — bardo, 1º nível
    'fixa:bucaneiro:Esquiva Sagaz': [{ a: 'defesa', v: 1, p: 1, x: 'classe', cada: 4, desde: 3, q: 'semPesada' }, { a: 'pericia', k: 'reflexos', v: 1, p: 1, x: 'classe', cada: 4, desde: 3, q: 'semPesada' }],   // Esquiva Sagaz — bucaneiro, 3º nível
    'fixa:cacador:Rastreador': [{ a: 'pericia', k: 'sobrevivencia', v: 2 }],   // Rastreador — cacador, 1º nível
    //  (12/12/2026, ideia 46) −2 PM em todas as magias e +2 na CD delas (Tormenta20 p. 63)
    'fixa:druida:Força da Natureza': [{ a: 'pmMagia', v: 2 }, { a: 'cd', v: 2 }],   // Força da Natureza — druida, 20º nível
    //  (12/12/2026, ideia 41) a Marca da Presa: o 🎬 Usar paga o PM e o dado vale a
    //  cena, só contra a presa (o chip «A presa marcada» dos Ataques); cada PM a
    //  mais TROCA o dado pelo do passo seguinte (`passos`, Tormenta20 p. 50)
    'fixa:cacador:Marca da Presa': [{ a: 'danoDado', d: '1d4', passos: ['1d4', '1d8', '1d12', '2d8', '2d10'], alc: 'presa', c: 1 }],   // Marca da Presa — cacador, 1º nível
    'fixa:seteiro:Marca da Presa': [{ a: 'danoDado', d: '1d4', passos: ['1d4', '1d8', '1d12', '2d8', '2d10'], alc: 'presa', c: 1 }],   // Marca da Presa — seteiro, 1º nível (como a do caçador)
    'fixa:cavaleiro:Baluarte': [{ a: 'defesa', v: 2, c: 1 }, { a: 'resist', v: 2, c: 1 }],   // Baluarte — cavaleiro, 1º nível
    'fixa:cavaleiro:Duelo': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Duelo — cavaleiro, 2º nível
    //  O Bastião e a Montaria do caminho também estão na lista de poderes do
    //  cavaleiro: quem marcou o poder e ligou o interruptor não ganha duas
    //  vezes (a mesma marca de `soma`; o `semMontaria`) (11/12/2026)
    'fixa:cavaleiro:Caminho do Cavaleiro': [{ a: 'rd', v: 5, q: 'pesada', c: 1, soma: 'bastiao' }, { a: 'pericia', k: 'adestramento', v: 5, q: 'semMontaria', c: 1 }, { a: 'pericia', k: 'cavalgar', v: 5, q: 'semMontaria', c: 1 }],   // Caminho do Cavaleiro — cavaleiro, 5º nível
    'fixa:guerreiro:Ataque Especial': [{ a: 'ataque', v: 4, c: 1 }, { a: 'dano', v: 4, c: 1 }],   // Ataque Especial — guerreiro, 1º nível (Tormenta20 p. 65)
    'fixa:inventor:Encontrar Fraqueza': [{ a: 'ataque', v: 2, c: 1 }],   // Encontrar Fraqueza — inventor, 7º nível
    'fixa:lutador:Golpe Cruel': [{ a: 'margem', v: 1, e: 'ataque' }],   // Golpe Cruel — lutador, 5º nível
    'fixa:atleta:Mais Alto e Mais Rápido': [{ a: 'desloc', v: 3 }],   // Mais Alto e Mais Rápido — atleta, 5º nível
    'fixa:duelista:Duelo': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Duelo — duelista, 1º nível
    'fixa:duelista:Escola de Duelo': [{ a: 'defesa', v: 2, c: 1 }, { a: 'pericia', k: 'reflexos', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 }],   // Escola de Duelo — duelista, 2º nível
    'fixa:duelista:Esquiva Sagaz': [{ a: 'defesa', v: 1, p: 1, x: 'classe', cada: 4, desde: 3, q: 'semPesada' }, { a: 'pericia', k: 'reflexos', v: 1, p: 1, x: 'classe', cada: 4, desde: 3, q: 'semPesada' }],   // Esquiva Sagaz — duelista, 3º nível
    'fixa:machado-de-pedra:Fúria': [{ a: 'ataque', alc: 'cac', v: 2, c: 1 }, { a: 'dano', alc: 'cac', v: 2, c: 1 },
      //  (12/12/2026, ideia 39) o bônus da fúria em mais lugares, com o poder:
      //  Fúria da Savana, também nas armas de arremesso (Tormenta20 p. 42);
      //  Rigidez Selvagem, na Defesa, em Fortitude e em RD (Heróis de Arton p. 56)
      { a: 'ataque', alc: 'arr', v: 2, c: 1, q: 'poder:barbaro--furia-da-savana' }, { a: 'dano', alc: 'arr', v: 2, c: 1, q: 'poder:barbaro--furia-da-savana' },
      { a: 'defesa', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem' }, { a: 'pericia', k: 'fortitude', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem' },
      { a: 'rd', v: 2, c: 1, q: 'poder:barbaro--rigidez-selvagem', soma: 'furia' }],   // Fúria — machado-de-pedra, 1º nível
    'fixa:machado-de-pedra:Machado de Pedra': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }],   // Machado de Pedra — machado-de-pedra, 1º nível
    'fixa:machado-de-pedra:Instinto Selvagem': [{ a: 'dano', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }, { a: 'pericia', k: 'percepcao', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }, { a: 'pericia', k: 'reflexos', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }],   // Instinto Selvagem — machado-de-pedra, 3º nível
    'fixa:machado-de-pedra:Resiliência Primal': [{ a: 'rd', v: 3, p: 3, x: 'classe', cada: 3, desde: 5, max: 15 }],   // Resiliência Primal — machado-de-pedra, 5º nível
    'fixa:magimarcialista:Magificação': [{ a: 'ataque', v: 2, c: 1 }, { a: 'dano', v: 2, c: 1 }],   // Magificação — magimarcialista, 1º nível
    'fixa:necromante:Necrologia': [{ a: 'pericia', k: 'cura', v: 2 }, { a: 'pericia', k: 'fortitude', v: 2 }],   // Necrologia — necromante, 3º nível
    'fixa:santo:Ladainha de Combate': [{ a: 'ataque', v: 1, c: 1 }, { a: 'dano', v: 1, c: 1 }, { a: 'defesa', v: 1, c: 1 }],   // Ladainha de Combate — santo, 1º nível
    'fixa:usurpador:Discrição Divina': [{ a: 'pericia', k: 'furtividade', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }, { a: 'resist', v: 1, p: 1, x: 'classe', cada: 6, desde: 3 }],   // Discrição Divina — usurpador, 3º nível
    'fixa:vassalo:Baluarte': [{ a: 'defesa', v: 2, c: 1 }, { a: 'resist', v: 2, c: 1 }],   // Baluarte — vassalo, 1º nível
    'fixa:vassalo:Suserano': [{ a: 'pericia', k: 'diplomacia', v: 5, c: 1 }, { a: 'pericia', k: 'intimidacao', v: 5, c: 1 }],   // Suserano — vassalo, 1º nível
    'fixa:vassalo:Marquês': [{ a: 'defesa', v: 2, c: 1 }, { a: 'rd', v: 5, c: 1 }],   // Marquês — vassalo, 13º nível
    //  ── Ideia 45 (11/12/2026): o que soma SEMPRE e faltava aqui ─────────
    //  Cada um está em GA_PODERES_AUTO_DESDE (lá embaixo): na ficha que já
    //  decidiu, ele começa desligado e a faixa pergunta.
    'dupla-prontidao': [{ a: 'pericia', k: 'percepcao', v: 2 }],   // Dupla Prontidão — Heróis de Arton p. 87
    //  o +5 em Ladinagem para esconder itens nesses espaços fica à mão
    'bolsoes-insanos': [{ a: 'carga', v: 2, p: 1, x: 'tormenta', cada: 1 }],   // Bolsões Insanos — Heróis de Arton p. 83
    //  as perícias de Carisma, menos Adestramento
    'citadino': [{ a: 'pericia', k: 'atuacao', v: 2 }, { a: 'pericia', k: 'diplomacia', v: 2 }, { a: 'pericia', k: 'enganacao', v: 2 }, { a: 'pericia', k: 'intimidacao', v: 2 }, { a: 'pericia', k: 'jogatina', v: 2 }],   // Citadino — Heróis de Arton p. 86
    'estirpe-arcana': [{ a: 'pm', v: 2, p: 2, x: 'patamar', cada: 1 }, { a: 'pericia', k: 'misticismo', v: 2 }],   // Estirpe Arcana — Heróis de Arton p. 87
    //  o Carisma nos PV iniciais e em Fortitude, e +1 PV por nível do 2º em diante
    'vitalidade-das-fadas': [{ a: 'pv', v: 0, atr: 'car' }, { a: 'pericia', k: 'fortitude', v: 0, atr: 'car' }, { a: 'pv', v: 0, p: 1, x: 'nivel', desde: 1, cada: 1 }],   // Vitalidade das Fadas — Heróis de Arton p. 91
    //  a Força no lugar do Carisma na Diplomacia de quem se atrai fica à mão
    'lutador--sarado': [{ a: 'pv', v: 0, atr: 'for' }, { a: 'pericia', k: 'fortitude', v: 0, atr: 'for' }],   // Sarado — Tormenta20 p. 77
    //  +1 nas perícias de Carisma, e +1 por OUTRO poder da distinção (a CD
    //  da Vontade contra as suas habilidades fica à mão)
    'dist-senador-um-minotauro-de-bem': [{ a: 'pericia', k: 'adestramento', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'atuacao', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'diplomacia', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'enganacao', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'intimidacao', v: 1, p: 1, x: 'distOutros', cada: 1 }, { a: 'pericia', k: 'jogatina', v: 1, p: 1, x: 'distOutros', cada: 1 }],   // Um Minotauro de Bem — Heróis de Arton p. 209
    //  com o traje de combate vestido (uma armadura ou um vestuário)
    'dist-henshin-armadura-especial': [{ a: 'defesa', v: 1, c: 1 }, { a: 'penArm', v: -1, c: 1 }],   // Armadura Especial — Deuses de Arton p. 100
    'fixa:atleta:Corpo Ideal': [{ a: 'rd', v: 10 }],   // Corpo Ideal — atleta, 20º nível
  };

  // ══ ⚔ USAR O PODER (10/12/2026, ideia 35) ══════════════════════════════
  //  Pedido dele: o poder que se USA (paga o PM, escolhe a hora) ganha um
  //  botão ⚔ Usar, em vez de o jogador ligar o interruptor e lembrar de
  //  desligar. Os efeitos são os de GA_PODERES_AUTO, pela mesma chave; aqui
  //  mora só QUANDO o uso acaba e o que ele deixa escolher.
  //    q      ataque: vale no PRÓXIMO ataque em que o efeito cabe (o teste e
  //           o dano dele) e some sozinho
  //           turno (⏱, 35b): vale em tudo (todo ataque, a Defesa) até o
  //           `fim`; quem tira é a ⚔ Iniciativa, quando o turno vira
  //           cena (🎬, 35c): vale em tudo o que o poder soma até o 🧹 Fim
  //           da cena ou o ✕ (o fim do combate não tira: a cena é do mestre)
  //    fim    no q ataque — 'turno': o pronto acaba no fim do turno
  //           (Liturgia Marcial: o próximo ataque NESSE turno)
  //           no q turno — 'turno': até o fim deste turno · 'proximo': até
  //           o (começo do) seu próximo turno · 'fimProximo': até o FIM do
  //           seu próximo turno
  //    turno  no q ataque sem PM: o atalho «↻ todo o turno» (o mesmo uso em
  //           todos os ataques até o fim do turno; decisão dele, 10/12)
  //    mais   PM a mais por bônus a mais: até ⌊(C − desde) ÷ cada⌋ vezes
  //           (C pelo x, como na escala de GA_PODERES_AUTO; sem x, só o
  //           teto), no máximo `max` vezes, cada vez custando `pm` PM (1)
  //           e somando v em cada efeito do poder. Teto de todos: o PM do
  //           uso inteiro não passa do nível na classe que dá a habilidade
  //           (o de personagem nas outras fontes) — Tormenta20 p. 224
  //    pm     o custo quando nem o texto nem o «Custo:» do poder dizem (a
  //           postura, que cobra pela regra geral delas)
  //    postura  uma postura de combate do cavaleiro: assumir uma tira a
  //           outra (duas valem juntas com Mestre das Posturas)
  //    divide os efeitos são alternativas (ataque OU dano): o uso escolhe
  //           um deles, ou metade do bônus em cada
  //    nota   o que a conta NÃO faz e o jogador lembra (sai junto do uso)
  //    reacao a reação a um ataque ou teste (o Baluarte): acontece no
  //           turno de quem ataca e vale dali, sem esperar o da ficha
  //    so     os efeitos (pela posição) que o uso põe, quando a fonte tem
  //           outros (o Feroz do orc é um dos seis efeitos da raça)
  //    forma  (16/12/2026) só se usa nesta forma do Heróis de Arton, ativa
  //           na Forma Selvagem (a Erupção Elemental: 'elemental')
  //  O custo em PM é o do livro (lido do texto, como o 🔥 do cartão) ou o
  //  que o jogador escreveu no «⚡ Custo em PM» do cartão.
  window.GA_PODERES_USO = {
    'ataque-poderoso': { q: 'ataque', turno: 1 },           // Tormenta20 p. 124: em cada ataque corpo a corpo
    'fixa:guerreiro:Ataque Especial': { q: 'ataque', mais: { x: 'classe', desde: 1, cada: 4, v: 4 }, divide: 1 },   // Tormenta20 p. 65
    //  🔨 o Golpe Pessoal (ideia 38, 15/12/2026): o custo e os efeitos saem do
    //  golpe MONTADO no cartão (GA_MONTAGENS), e valem só na arma dele
    'guerreiro--golpe-pessoal': { q: 'ataque', monta: 1 },   // Tormenta20 p. 65
    'bucaneiro--touche': { q: 'ataque' },                   // Tormenta20 p. 48: neste ataque
    'dist-cav-khalmyr-vitoria-da-ordem': { q: 'ataque' },   // Deuses de Arton p. 78
    'dist-chapeu-bala-nas-costas': { q: 'ataque' },         // Heróis de Arton p. 147: o primeiro ataque contra cada oponente na cena
    'clerigo--liturgia-marcial': { q: 'ataque', fim: 'turno' },   // Heróis de Arton p. 65: o próximo ataque corpo a corpo nesse turno
    //  🌋 (16/12/2026, ideia 48) em forma elemental, o próximo ataque natural da
    //  cena vira um cone: um teste só, contra a Defesa de cada criatura na área
    'druida--erupcao-elemental': { q: 'ataque', forma: 'elemental' },   // Heróis de Arton p. 66
    //  ⏱ POR TURNO (35b). Os sem PM são a escolha do jogador ao agir (agredir
    //  com duas armas, mirar, movimentar-se); a Torre Armada é reação.
    'combate-defensivo': { q: 'turno', fim: 'proximo' },         // Tormenta20 p. 125: até o seu próximo turno
    'disparo-rapido': { q: 'turno', fim: 'proximo' },            // Tormenta20 p. 125: até o seu próximo turno
    'estilo-de-duas-armas': { q: 'turno', fim: 'proximo' },      // Tormenta20 p. 125: até o seu próximo turno
    'cacador--ambidestria': { q: 'turno', fim: 'proximo' },      // Tormenta20 p. 50: até o seu próximo turno
    'guerreiro--ambidestria': { q: 'turno', fim: 'proximo' },    // Tormenta20 p. 65: até o seu próximo turno
    'mobilidade': { q: 'turno', fim: 'proximo' },                // Heróis de Arton p. 79: até o início do seu próximo turno
    'mira-apurada': { q: 'turno', fim: 'turno' },                // Tormenta20 p. 128: até o fim do turno
    'fixa:cacador:Marca da Presa': { q: 'cena', presa: 1, mais: { x: 'classe', desde: 1, cada: 4, v: 0 }, nota: 'só nos ataques contra a criatura analisada: o chip «A presa marcada» da 🎯 Situação' },   // Tormenta20 p. 50
    'fixa:seteiro:Marca da Presa': { q: 'cena', presa: 1, mais: { x: 'classe', desde: 1, cada: 4, v: 0 }, nota: 'só nos ataques contra a criatura analisada: o chip «A presa marcada» da 🎯 Situação' },
    'cacador--tiro-de-abate': { q: 'turno', fim: 'turno', nota: 'a Marca da Presa multiplicada no crítico fica à mão' },   // Heróis de Arton p. 62: até o fim do turno
    'cavaleiro--torre-armada': { q: 'turno', fim: 'fimProximo', nota: 'só contra quem errou você' },   // Tormenta20 p. 55: até o fim do seu próximo turno, contra quem errou
    //  🎬 PELA CENA (35c, 11/12/2026). O Usar paga e liga; o bônus vale em
    //  tudo o que o poder soma (ataque, Defesa, perícia, RD) até o 🧹 Fim da
    //  cena ou o ✕. A nota diz o que a conta não sabe: contra quem, com que
    //  arma, a ação que custa, quando acaba antes.
    'fixa:barbaro:Fúria': { q: 'cena', furia: 1, mais: { x: 'classe', desde: 1, cada: 5, v: 1 }, nota: 'acaba antes se, no fim da rodada, você não tiver atacado nem sido alvo de efeito hostil' },   // Tormenta20 p. 41: +1 PM a cada cinco níveis
    'fixa:machado-de-pedra:Fúria': { q: 'cena', furia: 1, mais: { x: 'classe', desde: 1, cada: 5, v: 1 }, nota: 'acaba antes se, no fim da rodada, você não tiver atacado nem sido alvo de efeito hostil' },   // a do bárbaro
    'furia-divina': { q: 'cena', furia: 1, nota: 'com a Fúria junto, ela também dura a cena' },   // Tormenta20 p. 134
    'fixa:cavaleiro:Duelo': { q: 'cena', mais: { x: 'classe', desde: 2, cada: 5, v: 1 }, nota: 'só contra o oponente escolhido; atacar outro encerra' },   // Tormenta20 p. 53: +3 no 7º nível
    'fixa:duelista:Duelo': { q: 'cena', mais: { x: 'classe', desde: 1, cada: 5, v: 1 }, nota: 'só contra o oponente escolhido; atacar outro encerra' },   // +3 no 6º nível
    'um-contra-um': { q: 'cena', nota: 'só contra o oponente escolhido; atacar outro encerra (com a habilidade Duelo, o livro troca este bônus por −1 PM)' },   // Guia de Deuses Menores p. 17
    'sangue-de-ferro': { q: 'cena' },                         // Tormenta20 p. 135
    'visco-rubro': { q: 'cena' },                             // Tormenta20 p. 137
    'empunhadura-rubra': { q: 'cena' },                       // Tormenta20 p. 137
    'armadura-de-ossos': { q: 'cena', nota: 'ação de movimento; a redução de corte, frio e trevas 5 fica à mão' },   // Deuses de Arton p. 42
    'barreira-de-coral': { q: 'cena', nota: 'ação de movimento; o dano em quem ataca você corpo a corpo fica à mão' },   // Deuses de Arton p. 42
    'raca-dahllan': { q: 'cena', nota: 'a Armadura de Allihanna, com uma ação de movimento' },   // Tormenta20 p. 21
    'dom-da-verdade': { q: 'cena', nota: 'a Percepção contra Enganação e Furtividade fica à mão' },   // Tormenta20 p. 133
    'fixa:inventor:Encontrar Fraqueza': { q: 'cena', nota: 'ação de movimento; só contra o inimigo analisado, se de armadura ou construto' },   // Tormenta20 p. 70
    'dist-amazona-predadora': { q: 'cena', mais: { x: 'distOutros', v: 1 }, nota: 'ação de movimento; só contra o inimigo analisado e os do mesmo tipo' },   // Heróis de Arton p. 114: +1 PM por outro poder da distinção
    'guerreiro--xadrez-de-batalha': { q: 'cena', nota: 'ação de movimento; só contra a criatura analisada' },   // Heróis de Arton p. 69
    'ladino--fuga-formidavel': { q: 'cena', nota: 'ação completa; acaba se você fizer algo que não seja fugir' },   // Tormenta20 p. 73
    'fixa:bardo:Inspiração': { q: 'cena', mais: { x: 'classe', desde: 1, cada: 4, v: 1, pm: 2 }, nota: 'ação padrão; vale também para os aliados em alcance curto (o 🎯 e o 🔆 levam a eles)' },   // Tormenta20 p. 44: +2 PM a cada quatro níveis
    'pilar-de-heredrimm': { q: 'cena', nota: 'o deslocamento cai à metade' },   // Deuses de Arton p. 46
    'dist-pacificador-presenca-do-bem': { q: 'cena', nota: 'ação de movimento; vale também para os aliados adjacentes (o 🔆 leva a eles) e acaba para quem causar dano letal' },   // Deuses de Arton p. 117
    'revoada-de-texugos': { q: 'cena', nota: 'ação de movimento; a RD 5 de cada texugo gasto fica à mão' },   // Guia de Deuses Menores p. 48
    'bucaneiro--en-garde': { q: 'cena', nota: 'ação de movimento; só com arma corpo a corpo leve ou ágil' },   // Tormenta20 p. 48
    //  As posturas do cavaleiro (Tormenta20 p. 54): ação de movimento e 2 PM,
    //  até o fim da cena, uma de cada vez.
    'cavaleiro--postura-de-combate-muralha-intransponivel': { q: 'cena', pm: 2, postura: 1, mais: { v: 1, pm: 2 }, nota: 'com escudo; o deslocamento cai para 3m' },   // Tormenta20 p. 54: +1 a cada 2 PM a mais
    'cavaleiro--postura-de-combate-armamento-pesado': { q: 'cena', pm: 2, postura: 1, mais: { max: 3, v: 1 }, nota: 'com arma corpo a corpo de duas mãos; ataque todo turno para mantê-la' },   // Heróis de Arton p. 64: +1 por PM a mais, até +5
    //  A Tomada Furtiva é postura de uma distinção, e o texto dela não diz
    //  preço nem duração: segue a regra geral das posturas (Tormenta20 p. 54),
    //  decisão dele em 11/12/2026 (ideia 45)
    'dist-corvo-tomada-furtiva': { q: 'cena', pm: 2, postura: 1, nota: 'ação de movimento; o mirar como ação livre e a Furtividade sem penalidade ao se mover ficam à mão' },   // Heróis de Arton p. 141
    //  ×N que se paga (ideia 45, 11/12/2026): o 🎬 cobra o PM, e o ×N do
    //  cartão conta (os críticos, os ancestrais, os aliados do bando)
    'bucaneiro--sucesso-atrai-sucesso': { q: 'cena', nota: 'conte cada acerto crítico no ×N' },   // Heróis de Arton p. 60
    'barbaro--invocar-os-ancestrais': { q: 'cena', nota: 'ação completa; conte no ×N os ancestrais adjacentes que dão o bônus a você' },   // Heróis de Arton p. 56
    'exercito-de-um-grupo-so': { q: 'cena', nota: 'cada aliado também gasta uma ação padrão e 2 PM; a metade do dano no erro e o dano dos aliados ficam à mão' },   // Heróis de Arton p. 95
    //  Ideia 43 (11/12/2026): o bônus mora na arma conjurada e nas balas
    //  abençoadas — o ataque se escolhe no cartão (e: 'ataque' na tabela)
    'conjurar-arma': { q: 'cena', nota: 'só no ataque escolhido no cartão: a arma conjurada, que é mágica' },   // Tormenta20 p. 132
    'polvora-sagrada': { q: 'cena', nota: 'até 10 balas; só no ataque escolhido no cartão, o que dispara as balas abençoadas' },   // Guia de Deuses Menores p. 21
    // ══ (g) e ideia 42 (11/12/2026): o que se paga e soma, e não tinha Usar ══
    //  ⏱ as reações: valem dali até o começo do seu próximo turno, ou só
    //  contra aquele ataque (até o fim do turno de quem atacou)
    'fixa:cavaleiro:Baluarte': { q: 'turno', fim: 'proximo', reacao: 1, mais: { x: 'classe', desde: 1, cada: 4, v: 2 }, nota: 'do 7º nível, +2 PM dão o mesmo bônus aos aliados adjacentes (à mão)' },   // Tormenta20 p. 53
    'fixa:vassalo:Baluarte': { q: 'turno', fim: 'proximo', reacao: 1, mais: { x: 'classe', desde: 1, cada: 4, v: 2 } },   // como o do cavaleiro
    'paladino--bloqueio-divino': { q: 'turno', fim: 'turno', reacao: 1, nota: 'só contra esse ataque, empunhando um escudo' },   // Heróis de Arton p. 75
    'lutador--gingado-elusivo': { q: 'turno', fim: 'turno', reacao: 1, nota: 'só contra esse efeito, sob a Dança Marcial; depois, o salto para um espaço adjacente' },   // Heróis de Arton p. 73
    'bolha-hidrica': { q: 'turno', fim: 'turno', reacao: 1, nota: 'só contra esse dano (RD 30 se for de fogo); o +5 no teste de resistência e a bolha num aliado ficam à mão' },   // Guia de Deuses Menores p. 39
    'casco-de-tartaruga': { q: 'turno', fim: 'turno', reacao: 1, nota: 'só contra esse dano' },   // Guia de Deuses Menores p. 44
    'raca-orc': { q: 'turno', fim: 'fimProximo', reacao: 1, so: [5], nota: 'Feroz: depois de sofrer dano de um inimigo' },   // Ameaças de Arton p. 33
    //  ⏱ no seu turno, até o começo do próximo
    'barreira-mistica': { q: 'turno', fim: 'proximo', nota: 'ao lançar uma magia' },   // Heróis de Arton p. 82
    'firula-inspiradora': { q: 'turno', fim: 'proximo', nota: 'se passar no teste de Atuação (CD 10); o +1 a cada 10 acima da CD fica à mão' },   // Heróis de Arton p. 79
    'cacador--escaramuca': { q: 'turno', fim: 'proximo', nota: 'depois de se mover 6m ou mais; o dano extra só em alcance curto' },   // Tormenta20 p. 51
    'lutador--golpe-imprudente': { q: 'turno', fim: 'proximo', nota: 'com o Golpe Relâmpago; o dado de dano a mais nos ataques desarmados fica à mão' },   // Tormenta20 p. 77
    'dist-dracomante-dracomancia': { q: 'turno', fim: 'proximo', nota: 'ao lançar uma magia; a resistência a magia +5 fica à mão' },   // Heróis de Arton p. 152
    //  🎬 pela cena
    'dist-tirano-ira-draconica': { q: 'cena', nota: 'o +2 na CD do Sopro Compartilhado e das habilidades mágicas fica à mão' },   // Deuses de Arton p. 141
    'dist-dancarina-transe-dancante': { q: 'cena', nota: 'mova-se 6m por turno para manter; a ação de movimento a mais fica à mão; os aliados na aura recebem pelo 🎯 ou pelo 🔆' },   // Deuses de Arton p. 84
    'dist-detetive-tracar-perfil': { q: 'cena', nota: 'só contra a criatura do perfil; a CD das suas habilidades contra ela fica à mão' },   // Deuses de Arton p. 86
    'fixa:santo:Ladainha de Combate': { q: 'cena', mais: { x: 'classe', desde: 1, cada: 4, v: 1, pm: 2 }, nota: 'sustentada: 1 PM no começo de cada turno seu para manter (Tormenta20 p. 227); os aliados na aura recebem pelo 🎯 ou pelo 🔆' },
  };

  // ══ 🔨 O PODER MONTADO (15/12/2026, ideia 38) ═══════════════════════
  //  Pedido dele: o Golpe Pessoal do guerreiro ganha uma tabelinha para
  //  MONTAR o golpe — a arma e os efeitos da lista do livro, cada um com o
  //  seu custo; a soma é o custo do golpe (mínimo 1 PM), e o ⚔ Usar do
  //  cartão paga e põe os efeitos no próximo ataque com a arma do golpe.
  //  "Depois procure para ver se tem outros poderes como ele": li os 1.766
  //  poderes e habilidades. O outro que monta assim é a Forma Monstruosa do
  //  colecionador (Deuses de Arton p. 80: traços somados à Forma Selvagem).
  //  A tabela é por poder para ela entrar aqui depois, do mesmo jeito.
  //    min    o custo mínimo do que foi montado
  //    arma   o montado vale só no ataque escolhido no cartão
  //    opcoes cada efeito da lista:
  //      pm    o custo (os de −2 são as limitações do livro)
  //      max   quantas vezes se escolhe (sem max no livro, o teto é o
  //            limite de PM)
  //      efs   o que a ficha soma sozinha no ataque (os alvos de
  //            GA_PODERES_AUTO, mais: preciso, rola dois d20 e fica com o
  //            melhor; ignRd, ignora tantos pontos da RD do alvo). Em
  //            danoDado, d 'arma' é um dado da arma; t 'energia', o
  //            elemento escolhido em cada vez. vs: o valor por quantas
  //            vezes foi escolhido
  //      nota  o que fica com a mesa e vai junto do ataque para o mestre
  //            ({cdFor}: a CD pela Força; {circ}: o círculo escolhido)
  //      circ  o custo é o da magia (1º círculo 1 PM, 2º 3 PM; Tormenta20
  //            p. 170) mais pm
  //      arr   só com arma de arremesso
  //      quarto  só se usa com 1/4 dos PV ou menos
  //      perde   PV perdidos a cada uso (saem quando o golpe é usado)
  window.GA_MONTAGENS = {
    'guerreiro--golpe-pessoal': { min: 1, arma: 1, opcoes: [   // Tormenta20 p. 66
      //  (16/12/2026) um teste só, comparado com a Defesa de cada criatura: o 🎯 vai com os marcados nos 🎯 Na área
      { id: 'amplo', nome: 'Amplo', pm: 3, nota: 'atinge todas as criaturas em alcance curto, aliados também (não você): um único teste de ataque, comparado com a Defesa de cada uma', efs: [{ a: 'area', v: 1, rot: 'alcance curto' }] },
      { id: 'atordoante', nome: 'Atordoante', pm: 2, nota: 'quem sofrer dano fica atordoado por 1 rodada (uma vez por cena; Fortitude CD {cdFor} anula)' },
      { id: 'brutal', nome: 'Brutal', pm: 1, efs: [{ a: 'danoDado', d: 'arma' }] },
      { id: 'conjurador', nome: 'Conjurador', pm: 1, circ: 1, nota: 'acertando, lança como ação livre a magia de {circ}º círculo escolhida, na criatura atingida ou com a área no ponto atingido' },
      { id: 'destruidor', nome: 'Destruidor', pm: 2, efs: [{ a: 'mult', v: 1 }] },
      { id: 'distante', nome: 'Distante', pm: 1, nota: 'alcance um passo maior (corpo a corpo vira curto, depois médio e longo); o resto do ataque não muda' },
      { id: 'elemental', nome: 'Elemental', pm: 2, max: 10, efs: [{ a: 'danoDado', d: '2d6', t: 'energia' }] },
      { id: 'impactante', nome: 'Impactante', pm: 1, nota: 'empurra o alvo 1,5 m a cada 10 pontos de dano' },
      { id: 'letal', nome: 'Letal', pm: 2, max: 2, efs: [{ a: 'margem', v: 2, vs: [2, 5] }] },   // duas vezes: +5, não +4
      { id: 'penetrante', nome: 'Penetrante', pm: 1, efs: [{ a: 'ignRd', v: 10 }] },
      { id: 'preciso', nome: 'Preciso', pm: 1, efs: [{ a: 'preciso', v: 1 }] },
      { id: 'qualquer', nome: 'Qualquer Arma', pm: 1 },
      { id: 'ricocheteante', nome: 'Ricocheteante', pm: 1, arr: 1, nota: 'a arma volta para você depois do ataque' },
      { id: 'teleguiado', nome: 'Teleguiado', pm: 1, nota: 'ignora as penalidades de camuflagem e cobertura leves' },
      { id: 'lento', nome: 'Lento', pm: -2, nota: 'o ataque exige uma ação completa' },
      { id: 'perto', nome: 'Perto da Morte', pm: -2, quarto: 1, nota: 'só com 1/4 dos PV ou menos' },
      { id: 'sacrificio', nome: 'Sacrifício', pm: -2, perde: 10, nota: 'perde 10 PV a cada uso' },
    ] },
    //  🦖 (16/12/2026, ideia 54) A FORMA MONSTRUOSA do colecionador (Deuses de
    //  Arton p. 80–81): as habilidades dos monstros que ele devorou entram na
    //  Forma Selvagem, cada uma com o seu PM a mais. Não tem ⚔ Usar: o 🐾
    //  Transformar paga a montagem junto com a forma, e o total dela não passa
    //  do número de poderes da distinção que a ficha tem (a marca não conta).
    //    forma  a forma em que ela entra (a chave de GA_FORMAS)
    //    dist   a distinção cujos poderes dão o teto
    //    esc    o que se escolhe a cada vez ([chave, nome]); escR: o rótulo
    //    faz    o que a ficha faz na forma: arma (uma arma natural a mais, de
    //           1d6 do tipo escolhido), orgao (+1d6 do elemento), tent (vira
    //           tentáculo, de impacto) e veneno (+1d12 de perda de vida por
    //           veneno) — cada vez numa arma natural diferente, na ordem
    //    lembra o que fica escrito na forma ({n}: as vezes; {25n}: 25% por
    //           vez; {con}: a Constituição)
    'dist-colecionador-forma-monstruosa': { forma: 'forma-selvagem', dist: 'colecionador-monstruoso', opcoes: [
      { id: 'agarrar', nome: 'Agarrar Aprimorado', pm: 1, lembra: 'um tipo de arma natural ganha +2 para agarrar; ao acertar com ele, 1 PM para agarrar como ação livre (uma vez por rodada)' },
      { id: 'arma', nome: 'Arma Natural Extra', pm: 1, faz: 'arma', escR: 'O tipo de dano', esc: [['corte', 'corte'], ['impacto', 'impacto'], ['perfuracao', 'perfuração']] },
      { id: 'borrao', nome: 'Borrão de Tigre-de-Hyninn', pm: 2, max: 2, lembra: 'ataques contra você têm {25n}% de chance de falha' },
      { id: 'brutalidade', nome: 'Brutalidade Incontida de Razza’kham', pm: 1, lembra: 'dado de dano de arma natural no máximo rola mais um, até tantos extras quanto o máximo do dado' },
      { id: 'carapaca', nome: 'Carapaça Espinhosa', pm: 1, max: 10, lembra: 'quem causa dano a você com ataque corpo a corpo sofre {n}d6{con} de perfuração' },
      { id: 'dilacerar', nome: 'Dilacerar', pm: 1, lembra: 'acertar dois ataques de garra na mesma criatura numa rodada causa +2d8 de corte a ela' },
      { id: 'meiose', nome: 'Meiose Glópica', pm: 1, lembra: 'ao transformar, 1d4+2 glops capangas em alcance curto (Defesa 10, 1 PV, falham em todo teste); uma vez por rodada, sacrificar um para sofrer metade do dano' },
      { id: 'orgao', nome: 'Órgão Elemental', pm: 1, max: 10, faz: 'orgao', esc: [['acido', 'ácido'], ['eletricidade', 'eletricidade'], ['fogo', 'fogo'], ['frio', 'frio']] },
      { id: 'regeneracao', nome: 'Regeneração', pm: 1, lembra: 'uma vez por cena, 1 PM para Cura Acelerada 5 (até curar 30 PV ou o fim da cena)' },
      { id: 'tentaculos', nome: 'Tentáculos', pm: 1, max: 10, faz: 'tent' },
      { id: 'veneno', nome: 'Veneno', pm: 2, max: 10, faz: 'veneno' },
    ] },
  };

  // ══ ×N: O BÔNUS QUE CRESCE NA MESA (ideia 45, 11/12/2026) ═══════════
  //  Pedido dele: o interruptor com contador. O efeito com x: 'pilha' soma
  //  p a cada vez que o jogador conta no − / + do cartão (o N mora na ficha,
  //  em auto.f[chave].n). Ligar o interruptor é a primeira vez: o número de
  //  antes do contador não muda.
  //    conta  o que se conta [singular, plural]
  //    n0     o N do começo, quando não é 1 (o poder que se paga antes e
  //           só depois começa a contar: Sucesso Atrai Sucesso)
  //    ate    o N máximo que o livro dá (os ancestrais: 1d4+1)
  //    dura   turno (só neste turno) · proximo (até o começo do seu próximo
  //           turno) · cena. A virada do seu turno zera os dois primeiros;
  //           o 🧹 do «⚡ O que está me afetando agora» zera todos
  //    quando o que faz contar mais um · fim  o que mais encerra (a ficha
  //           não vê: fica escrito para o jogador)
  window.GA_PODERES_PILHA = {
    'estudar-o-adversario':             { conta: ['erro', 'erros'], dura: 'cena', quando: 'na primeira vez na rodada em que erra um ataque', fim: 'só contra o mesmo alvo' },   // Heróis de Arton p. 79
    'sanguinario':                      { conta: ['vez', 'vezes'], dura: 'cena', quando: 'quando causa 10 ou mais pontos de dano' },   // Heróis de Arton p. 79
    'sequencia-de-golpes':              { conta: ['acerto', 'acertos'], dura: 'turno', quando: 'quando acerta um ataque corpo a corpo', fim: 'só contra a mesma criatura' },   // Heróis de Arton p. 79
    'barbaro--sangue-dos-inimigos':     { conta: ['vez', 'vezes'], dura: 'cena', quando: 'em fúria, quando faz um acerto crítico ou leva um inimigo a 0 PV' },   // Tormenta20 p. 42
    'bucaneiro--sucesso-atrai-sucesso': { conta: ['crítico', 'críticos'], n0: 0, dura: 'cena', quando: 'quando faz um acerto crítico em um inimigo' },   // Heróis de Arton p. 60
    'barbaro--invocar-os-ancestrais':   { conta: ['ancestral', 'ancestrais'], n0: 0, ate: 5, dura: 'cena', quando: 'cada ancestral adjacente que dá o bônus a você', fim: 'o ancestral gasto num ataque adicional deixa de contar' },   // Heróis de Arton p. 56
    'lutador--ate-acertar':             { conta: ['erro', 'erros'], dura: 'cena', quando: 'quando erra um ataque desarmado', fim: 'acaba quando você acerta um ataque; só contra o mesmo oponente e no ataque desarmado' },   // Tormenta20 p. 76
    'lutador--sequencia-defensiva':     { conta: ['acerto', 'acertos'], dura: 'proximo', quando: 'quando acerta um ataque desarmado', fim: 'só contra essa criatura' },   // Heróis de Arton p. 73
    'guerreiro--resiliencia-marcial':   { conta: ['dano sofrido', 'danos sofridos'], dura: 'cena', quando: 'quando sofre dano letal', fim: 'acaba também quando você recupera PV' },   // Heróis de Arton p. 69
    'cacador--identificar-presas':      { conta: ['informação', 'informações'], dura: 'cena', quando: 'cada informação do teste de identificar', fim: 'só contra criaturas dessa espécie' },   // Heróis de Arton p. 60
    'jubilo-na-dor':                    { conta: ['vez', 'vezes'], dura: 'cena', quando: 'quando causa ou sofre dano', fim: 'acaba se você passar uma rodada sem causar nem sofrer dano' },   // Deuses de Arton p. 45
    'exercito-de-um-grupo-so':          { conta: ['aliado', 'aliados'], dura: 'cena', quando: 'cada aliado que forma o bando com você' },   // Heróis de Arton p. 95
  };

  //  ═══ 👥 O PODER QUE VALE PARA OS ALIADOS (12/12/2026, ideia 47) ═══
  //  "A Inspiração do bardo poderia selecionar os aliados no Owlbear e aparecer
  //  automático na ficha deles." Quem usa (⚔ Usar) leva o mesmo bônus do uso aos
  //  aliados: o 🎯 desenha um círculo do alcance em volta dele no Owlbear, o 🔆
  //  abre a janela de quem recebe. Quem usou fica de fora (o bônus dele já vale
  //  pelo uso). O efeito acaba quando o uso acaba (o 🧹 da cena, o ✕).
  //    al        o alcance ('curto' = 9 m, Tormenta20 p. 225); `m`: o raio da aura
  //    aura      a aura anda com quem usou, e quem entra ou sai dela ganha ou perde
  //              (sem ela, quem estava no círculo quando usou fica com o bônus)
  //    adj       os aliados adjacentes: sem círculo no mapa (marque na janela do 🔆)
  //    lembra    o que vale para todos e a ficha não soma sozinha
  //    aliados   { pid: lembrete } — o que o poder da ficha acrescenta e a ficha
  //              de quem recebe não soma sozinha ({B}: o bônus do uso; {5B}: 5 ×)
  //    inimigos  { pid: lembrete } — o que ele leva aos inimigos do alcance
  //  Os lembretes cabem em 80 letras (o pedido do mapa corta ali).
  window.GA_PODERES_GRUPO = {
    //  "Você e todos os aliados em alcance curto" (Tormenta20 p. 44). Heróis de Arton
    //  p. 57: a Revigorante dá PV temporários (5 × o bônus), a Espirituosa PM
    //  temporários (o bônus, na primeira do combate); a Apresentação Impactante
    //  alcança também os inimigos
    'fixa:bardo:Inspiração': { al: 'curto',
      aliados: { 'bardo--inspiracao-revigorante': '{5B} PV temporários (à mão)',
        'bardo--inspiracao-espirituosa': '{B} PM temporários, se é a 1ª Inspiração do combate (à mão)' },
      inimigos: { 'bardo--apresentacao-impactante': 'no próximo ataque ou resistência da cena, rola dois dados e usa o pior' } },
    //  aura de 9 m, sustentada: você e os aliados dentro (Heróis de Arton p. 38)
    'fixa:santo:Ladainha de Combate': { m: 9, aura: 1 },
    //  aura de 9 m: você e os aliados dentro; a ação de movimento a mais (Deuses de Arton p. 84)
    'dist-dancarina-transe-dancante': { m: 9, aura: 1, lembra: 'uma ação de movimento a mais por turno (à mão)' },
    //  você e os aliados adjacentes; acaba para quem causar dano letal (Deuses de Arton p. 117)
    'dist-pacificador-presenca-do-bem': { adj: 1, lembra: 'acaba para quem causar dano letal' },
  };

  //  ═══ ⚡ AS REAÇÕES NO TESTE DE RESISTÊNCIA (15/12/2026, ideia 36) ═══
  //  Pedido dele: quem tem magia ou poder de reação que ajuda num teste de
  //  resistência usa na hora, e o bônus entra ANTES de rolar. A lista saiu
  //  de uma busca por "reação" nas magias e nos poderes (15/12): as que
  //  somam um número no teste. As que mandam rolar de novo (Alterar Destino,
  //  Premonição) ficaram de fora: quando entram, o teste já foi ao mestre.
  //    magia   o id da magia; ap: o aprimoramento que a faz reação (sem ap, ela já é)
  //    fixa    a habilidade de classe ('fixa:classe:nome'), n: o nome do uso, pm: o custo
  //    v       o bônus no teste     t: os testes em que vale (fort, ref, von; sem t, todos)
  //    em      'eu': só em quem usa · 'aliado': em quem está em alcance curto (você também)
  //    nota    o que a ficha não confere sozinha (curto)
  window.GA_REACOES = [
    { magia: 'protecao-divina', ap: 1, v: 5, em: 'aliado', nota: 'em alcance curto; soma com a Proteção Divina de sempre' },   // Tormenta20 p. 202
    { magia: 'salto-dimensional', ap: 2, v: 5, t: ['ref'], em: 'eu', nota: 'contra o efeito prestes a atingir você; depois, salta 1,5 m' },   // Tormenta20 p. 205
    { magia: 'escapatoria-de-hyninn', v: 5, t: ['ref'], em: 'eu' },   // Deuses de Arton p. 61
    { magia: 'euforia-de-valkaria', ap: 1, v: 5, t: ['von'], em: 'eu', nota: 'e imune a medo por 1 rodada' },   // Deuses de Arton p. 61
    { fixa: 'fixa:duelista:Truques de Capa', n: 'Distração Oportuna', pm: 2, v: 5, t: ['ref', 'von'], em: 'eu', nota: 'com uma capa esvoaçante' },   // Heróis de Arton p. 28
  ];

  //  ═══ 🐾 AS FORMAS (12/12/2026, ideia 48) ═══
  //  Pedido dele: "forma de transformação precisa dar aumento de atributo
  //  temporário". O que cada forma dá, só em números (o texto é o do livro,
  //  no cartão do poder). Três patamares: o normal, o Aprimorado e o Superior
  //  (os poderes de mesmo nome); \`pm\` é o total de cada um.
  //    atr   os atributos (valem em tudo, menos PV e PM)   def  Defesa   rd  RD
  //    desl  metros a mais de deslocamento   tam  o tamanho na forma
  //    mov   o outro deslocamento que ela dá (lembrete)
  //    armas as armas naturais (d: o dano; m: a margem de ameaça)
  //    esc   "um dos benefícios a seguir": t o deslocamento, d os metros
  //  (15/12/2026) primal: o poder da fera primal (duas formas juntas) ·
  //  extras: as formas do Heróis de Arton que se somam a esta (ver lá)
  window.GA_FORMAS = {
    //  Tormenta20 p. 62–63
    'forma-selvagem': { nome: 'Forma Selvagem', poder: 'druida--forma-selvagem',
      pat: [{ n: '', pm: 3 }, { n: 'Aprimorada', pm: 6, poder: 'druida--forma-selvagem-aprimorada' },
        { n: 'Superior', pm: 10, poder: 'druida--forma-selvagem-superior' }],
      formas: {
        agil: { n: 'Forma Ágil', nota: 'atacando com as duas: −2 em todos os ataques até o seu próximo turno', p: [
          { atr: { des: 2 }, armas: [{ d: '1d6', m: 19 }, { d: '1d6', m: 19 }] },
          { atr: { des: 4 }, desl: 3, tam: 'Grande', armas: [{ d: '1d8', m: 19 }, { d: '1d8', m: 19 }] },
          { atr: { des: 6 }, desl: 6, tam: 'Grande', armas: [{ d: '1d10', m: 19 }, { d: '1d10', m: 19 }] }] },
        feroz: { n: 'Forma Feroz', p: [
          { atr: { for: 3 }, def: 2, armas: [{ d: '1d8' }] },
          { atr: { for: 5 }, def: 4, tam: 'Grande', armas: [{ d: '2d6' }] },
          { atr: { for: 10 }, def: 6, tam: 'Enorme', armas: [{ d: '4d6' }] }] },
        resistente: { n: 'Forma Resistente', p: [
          { def: 5, rd: 5, armas: [{ d: '1d6' }] },
          { atr: { for: 3 }, def: 8, rd: 8, tam: 'Grande', armas: [{ d: '1d8' }] },
          { atr: { for: 5 }, def: 10, rd: 10, tam: 'Enorme', armas: [{ d: '2d6' }] }] },
        //  a Aprimorada não fala de arma natural: o livro só dá a Destreza e o tamanho
        sorrateira: { n: 'Forma Sorrateira', p: [
          { atr: { des: 2 }, tam: 'Pequeno', armas: [{ d: '1d4' }] },
          { atr: { des: 4 }, tam: 'Minúsculo' },
          { atr: { des: 6 }, tam: 'Minúsculo', mov: 'voo 18 m' }] },
        veloz: { n: 'Forma Veloz', p: [
          { atr: { des: 2 }, armas: [{ d: '1d6' }], esc: [{ t: 'deslocamento', d: 15 }, { t: 'escalada', d: 9 }, { t: 'natação', d: 9 }] },
          { atr: { des: 4 }, armas: [{ d: '1d6' }], esc: [{ t: 'deslocamento', d: 18 }, { t: 'escalada', d: 12 }, { t: 'natação', d: 12 }] },
          { atr: { des: 6 }, armas: [{ d: '1d6' }], esc: [{ t: 'natação', d: 18 }, { t: 'voo', d: 24 }] }] },
      },
      //  (15/12/2026, ideia 48) a fera primal (Tormenta20 p. 62): com o poder, a
      //  forma junta os benefícios de DOIS tipos de animal (a conta: juntarFormas)
      primal: 'druida--forma-primal',
      //  (15/12/2026, ideia 48) as formas do Heróis de Arton (p. 66–67): o druida
      //  devoto que tem o poder soma a dele à Forma Selvagem, pagando o PM a mais.
      //  Só o que é número entra na conta; o resto é lembrete curto (o texto é o
      //  do livro, no cartão de cada poder).
      //    pm        o PM a mais        tormenta  conta como N poderes da Tormenta a mais
      //    rd        [{ v, t }]: RD contra o tipo t; sem t, contra tudo, e `passa`
      //              é o que a atravessa (a "RD 5/corte ou fogo" da Vegetal)
      //    elem      os tipos que se escolhem: as armas naturais causam o dano dele.
      //              `oposto`: o par de cada um, o do próprio Heróis de Arton
      //              (p. 54, Apoteose Dracônica: fogo e frio, ácido e eletricidade)
      //    area      ao transformar, o dano nos inimigos em alcance curto: d6 por
      //              poder da Tormenta, a resistência, a CD (pelo atributo) e a
      //              condição de quem falha
      //    lembra    o lembrete ({E}: o tipo escolhido; {O}: o oposto)
      extras: {
        aberrante: { n: 'Aberrante', poder: 'druida--forma-aberrante', pm: 2, tormenta: 2,
          lembra: 'conta como dois poderes da Tormenta a mais (não na perda de Carisma)' },
        cardume: { n: 'Cardume', poder: 'druida--forma-de-cardume', pm: 1,
          lembra: 'sustentada; imune a manobras; metade do dano de armas; entra no espaço de inimigos, e quem está no seu fica em condição ruim para lançar magias' },
        elemental: { n: 'Elemental', poder: 'druida--forma-elemental', pm: 2, elem: ['ácido', 'eletricidade', 'fogo', 'frio'],
          oposto: { 'ácido': 'eletricidade', 'eletricidade': 'ácido', 'fogo': 'frio', 'frio': 'fogo' },
          lembra: 'imune a {E} e vulnerável a {O}; as armas naturais causam {E} e alcançam +1,5 m' },
        esqueletica: { n: 'Esquelética', poder: 'druida--forma-esqueletica', pm: 2, rd: [{ v: 5, t: 'corte' }, { v: 5, t: 'frio' }, { v: 5, t: 'perfuração' }],
          lembra: 'tipo morto-vivo; imune a cansaço, metabólicos e veneno; cura mágica de luz fere (Vontade reduz à metade) e dano de trevas cura' },
        vegetal: { n: 'Vegetal', poder: 'druida--forma-vegetal', pm: 2, rd: [{ v: 5, passa: 'corte e fogo' }],
          lembra: 'imune a atordoamento e metamorfose; o que afeta plantas monstruosas afeta você (sem teste, Fortitude)' },
        repugnante: { n: 'Repugnante', poder: 'druida--transformacao-repugnante', pm: 2,
          area: { d: 6, td: 'psíquico', rs: 'von', ef: 'metade', cd: 'sab', co: 'Alquebrado e Frustrado' } },
      },
      nota: 'na forma você não fala, não empunha itens nem lança magias (a Magia Natural deixa); o equipamento some, mas o que está vestido continua valendo; a forma acaba se você ficar inconsciente ou morrer' },
  };

  // ══ ⚡ A TABELA CRESCE (ideia 45, 11/12/2026) ═════════════════════════
  //  A ficha guarda em `auto.ver` a versão da tabela que já conhece (1: os
  //  poderes de 10/12; 2: os itens; 3: a revisão de 11/12; 4: os poderes em
  //  fúria e a Marca da Presa, 12/12). Aqui fica a versão em que cada chave
  //  entrou ou mudou de número. Na ficha de versão menor, o poder que ela já
  //  tem começa DESLIGADO e a faixa dos ✨ Poderes pergunta, como na ficha de
  //  antes: o jogador pode ter escrito o bônus à mão em «outros», e ele
  //  contaria duas vezes. Chave nova entra aqui com a versão seguinte, e o
  //  VER_AUTO do js/ficha.js sobe junto (um teste confere).
  window.GA_PODERES_AUTO_DESDE = {
    //  o que faltava
    'dupla-prontidao': 3, 'bolsoes-insanos': 3, 'citadino': 3, 'estirpe-arcana': 3, 'vitalidade-das-fadas': 3,
    'lutador--sarado': 3, 'dist-senador-um-minotauro-de-bem': 3, 'dist-henshin-armadura-especial': 3,
    'fixa:atleta:Corpo Ideal': 3,
    //  o que somava menos que o livro (e o jogador pode ter completado à mão)
    'dist-pistoleiro-rapido-no-gatilho': 3, 'dist-vigarista-aquele-papinho': 3,
    //  (12/12/2026, ideia 39) o que só vale em fúria, e o deslocamento da Savana
    'barbaro--furia-da-savana': 4, 'barbaro--arremesso-violento': 4, 'barbaro--furia-bestial': 4, 'barbaro--furia-elemental': 4, 'furia-natural': 4,
    //  (ideia 41) o Ponto Fraco, contra a presa marcada
    'cacador--ponto-fraco': 4,
    //  (ideia 46) o que baixa o custo das magias
    'arcanista--mestre-em-escola': 4, 'foco-em-magia': 4, 'fixa:druida:Força da Natureza': 4,
  };

  //  ═══ 🎬 EM FÚRIA (12/12/2026, ideia 39) ═══
  //  Enquanto a Fúria (ou a Fúria Divina) está valendo, a condição 'furia' dos
  //  poderes que somam sozinhos é verdadeira: eles entram na conta sem ligar um
  //  por um. Aqui, o que não é número vira lembrete no «afetando agora» e no
  //  painel do turno (paráfrase curta; o texto é o do livro, no cartão), e os
  //  PV temporários de quem entra em fúria.
  window.GA_EM_FURIA = {
    pvTemp: { 'barbaro--alma-de-bronze': 'nivel+for' },   // nível + Força (Tormenta20 p. 41)
    lembra: {
      'barbaro--espirito-inquebravel': 'Espírito Inquebrável: 0 PV ou menos não o deixa inconsciente',
      'barbaro--frenesi': 'Frenesi: uma vez por rodada, ao agredir, 2 PM por mais um ataque',
      'barbaro--furia-raivosa': 'Fúria Raivosa: 1 PM para seguir em fúria na rodada sem ataque',
      'barbaro--revide': 'Revide: ferido corpo a corpo, 2 PM para atacar de volta (uma vez por rodada)',
      'barbaro--sede-sanguinaria': 'Sede Sanguinária: crítico ou inimigo a 0 PV devolve 10 PV e 2 PM',
      'barbaro--regeneracao-sobrenatural': 'Regeneração Sobrenatural: Cura Acelerada 5 abaixo da metade dos PV',
      'barbaro--brado-vitorioso': 'Brado Vitorioso: crítico ou inimigo a 0 PV libera um brado como ação livre',
      'barbaro--recuperacao-gutural': 'Recuperação Gutural: o brado dá PV temporários (metade do nível + Força)',
      'barbaro--sangue-dos-inimigos': 'Sangue dos Inimigos: crítico ou inimigo a 0 PV soma +1 no ×N',
      'furia-aterrorizante': 'Fúria Aterrorizante: ao entrar, inimigos em alcance curto abalados (Vontade CD Con)',
      'dist-gigante-furia-dos-gigantes': 'Fúria dos Gigantes: ao entrar, 2 PM para crescer uma categoria (+2 For)',
      'dist-gigante-arremesso-de-rochas': 'Arremesso de Rochas: movimento e 1 PM para arremessar uma rocha',
      'dist-gigante-golpes-pesados': 'Golpes Pesados: 1 PM no ataque corpo a corpo para empurrar',
      'dist-gigante-terremoto-da-furia': 'Terremoto da Fúria: movimento e 3 PM para a onda de choque de 9 m',
    },
    //  (16/12/2026, ideia 53) O LEMBRETE QUE VIRA BOTÃO: o que só mexe em PV e
    //  PM. O jogador clica quando o gatilho acontece (o crítico, o inimigo a 0
    //  PV, o brado, o começo do turno); a conta fica com a ficha.
    //    pv / pm   recupera tanto (pela cura: não passa do máximo)
    //    pvTemp    'metade+for': metade do nível + Força em PV temporários (fica o maior)
    //    abaixo    o botão só aparece com menos da metade dos PV máximos
    //    quando    o gatilho, no título do botão
    faz: {
      'barbaro--sede-sanguinaria': { nome: 'Sede Sanguinária', ic: '🩸', pv: 10, pm: 2, quando: 'Clique no acerto crítico ou ao levar um inimigo a 0 PV ou menos' },   // Heróis de Arton p. 57
      //  turno: cura sozinha no começo do turno (17/12/2026, D6), uma vez por turno
      'barbaro--regeneracao-sobrenatural': { nome: 'Regeneração Sobrenatural', ic: '✚', pv: 5, abaixo: 1, turno: 1, quando: 'Cura Acelerada 5 (Tormenta20 p. 228): sozinha no começo do seu turno' },   // Heróis de Arton p. 57
      'barbaro--recuperacao-gutural': { nome: 'Recuperação Gutural', ic: '🛡', pvTemp: 'metade+for', quando: 'Clique ao usar um brado' },   // Heróis de Arton p. 57
    },
  };

  //  ═══ 🩹 O PODER QUE PÕE CONDIÇÃO EM VOCÊ (16/12/2026, ideia 56) ═══
  //  Pedido dele: tudo automático e fácil de aplicar. Medidos os poderes e as
  //  habilidades, 12 dizem que você fica com uma condição; estes 4 dependem só
  //  de usar o poder. O 🔥 do cartão (e o do painel do turno) gasta o PM e põe
  //  a condição; o que não custa PM ganha o 💪 Usar. O ↩ do mini-log (ou o ✓
  //  do Usar) desfaz. Os outros 8 dependem da cena (perto de um penhasco, o
  //  companheiro morrer, um alvo passar no teste) e ficam no texto do cartão.
  //    cond     a condição (o nome em js/condicoes-data.js)
  //    cresce   a mesma de novo vira a seguinte, como o livro manda (fraco,
  //             debilitado, inconsciente; fatigado, exausto, inconsciente:
  //             Tormenta20 p. 394–395)
  //    desde    só a partir deste uso NA CENA (o 🧹 Fim da cena zera a conta)
  //    nota     o que a ficha não faz (vai no recado)
  //    menosPm  não custa PM: o 💪 Usar baixa tanto a próxima magia da cena
  //             (acumula com as outras reduções, e a magia ainda custa 1 PM)
  window.GA_PODERES_EM_VOCE = {
    'ladino--rolamento-defensivo': { cond: 'Caído', nota: 'o dano que provocou o uso cai à metade (tire à mão, no PV)' },   // Tormenta20 p. 74
    'explosao-ossea': { cond: 'Fraco', cresce: 1, nota: 'o dano que provocou o uso cai à metade (tire à mão, no PV); a condição fica até você recolher os ossos (ação completa) ou o fim do dia' },   // Heróis de Arton p. 87
    'dist-vazio-conhecimento-obscuro': { cond: 'Fatigado', cresce: 1, desde: 2, nota: 'o teste sai com Misticismo no lugar da perícia, mesmo sem treino nela' },   // Heróis de Arton p. 177
    'dist-vazio-exercitar-os-musculos-arcanos': { cond: 'Fatigado', cresce: 1, desde: 2, menosPm: 1 },   // Heróis de Arton p. 177
  };

  //  ═══ 💚 O PODER QUE CURA OUTRA PESSOA (17/12/2026) ═══
  //  Da lista dele: "precisamos rever como está a ficha dos jogadores em relação
  //  a buffar os outros amigos". O 🔥 destes só tirava o PM; agora abre a lista de
  //  quem recebe (e de quantos PM), rola e leva a cura à ficha de cada um.
  //    n, d, b    o que CADA PM cura: n dados de d faces, mais b
  //    fixo       um preço só (o PM não cresce)
  //    classe     a classe que dá o limite de PM (Tormenta20 p. 224)
  //    de, cada   a partir do nível `de`, +1 PM a cada `cada` níveis
  //    sab        também limitado pela Sabedoria
  //    tormenta   +1 dado e +1 para cada dois outros poderes da Tormenta
  //    um         um alvo só (sem ele, criaturas a sua escolha no alcance)
  //    onde       até onde vai, na frase da lista
  //    com        o poder que melhora a conta, e o que ele troca
  //    menos      as divindades de energia negativa (o Canalizar delas não cura os vivos)
  //    nota       o que quem recebe ainda faz à mão
  window.GA_PODERES_AJUDA = {
    'fixa:paladino:Cura pelas Mãos': { n: 1, d: 8, b: 1, classe: 'paladino', de: 2, cada: 4, um: 1, onde: 'em você ou em quem você toca',   // Tormenta20 p. 82
      com: { 'paladino--virtude-paladinesca-compaixao': { n: 2, d: 6, onde: 'em alcance curto' } } },   // p. 83
    'bardo--musica-melodia-curativa': { n: 1, d: 6, classe: 'bardo', onde: 'em alcance curto' },   // p. 45
    'cacador--ervas-curativas': { n: 2, d: 6, classe: 'cacador', sab: 1, um: 1, onde: 'em você ou em quem está ao seu lado',   // p. 51
      com: { 'cacador--curandeiro-dos-ermos': { d: 8 } } },   // Heróis de Arton p. 61
    'clerigo--canalizar-energia-positiva-negativa': { n: 1, d: 6, classe: 'clerigo', onde: 'em alcance curto; a luz cura quem está vivo',   // Tormenta20 p. 57
      menos: ['aharadak', 'kallyadranoch', 'megalokk', 'sszzaas', 'tenebra', 'garth', 'hurlaagh', 'kurur lianth', 'lamashtu', 'luvithy', 'mzzileyn',
        'o deus do medo', 'piscigeros', 'sartan', 'sckhar', 'yasshara', 'zadbblein'],
      com: { 'clerigo--canalizar-poderoso': { d: 10 } } },   // Heróis de Arton p. 65
    'pureza-corporal': { n: 2, d: 6, b: 2, fixo: 1, um: 1, onde: 'em quem você toca' },   // Guia de Deuses Menores p. 13
    'secrecao-cicatrizante': { n: 2, d: 6, b: 2, fixo: 1, tormenta: 1, um: 1, onde: 'em você ou em quem está ao seu lado',   // Heróis de Arton p. 83
      nota: 'quem recebeu testa Fortitude: se falhar, fica enjoado por 1 rodada' },
  };

  //  ✨ OS PODERES DE APRIMORAMENTO (17/12/2026, D10). Pedido dele: «Se no poder
  //  ele tem o custo e ao lado escrito "Aprimoramento" ele conta para o limite de
  //  PM da magia sim! Mas a magia recebe os benefícios daquele poder.» O livro
  //  manda o mesmo: seguem as regras dos aprimoramentos e cabem quantos o limite
  //  deixar (Tormenta20 p. 131). Os poderes que DÃO um aprimoramento às magias
  //  («suas magias … recebem o seguinte aprimoramento: +1 PM…») entram também.
  //  A ficha mostra cada um no ✨ das magias em que ele serve (ver
  //  aprPoderesDaMagia em js/ficha.js). O texto daqui é resumo nosso.
  //    pm     o PM a mais
  //    modos  (Magia Ampliada) o alcance um passo acima OU a área dobrada
  //    exec   só na magia de execução de movimento, padrão ou completa
  //    area   só na magia de área (a que o mapa desenha)
  //    dano   só na magia de dano: o tipo ('fogo'…) ou '' (qualquer um)
  //    teste  só na magia com teste de resistência ('fortitude': só nessa)
  //    dado   só na magia com dado
  //    magia  só nesta magia (o id da base)
  //    co     a condição de quem falha (vai à fila do mestre com o teste)
  //    me     o recado ao mestre, quando a ficha não faz a conta sozinha
  //  ⏱ A AURA QUE AGE NO COMEÇO DO TURNO (17/12/2026, D30 e ideia 63): o
  //  inimigo que COMEÇA o turno dentro dela faz o teste a cada turno (não só
  //  quando ela nasce), e quem passa fica imune a ela por um dia. A ficha leva a
  //  CD no texto do 🔆 (o Owlbear diz quem está dentro); o painel da vez da
  //  criatura (js/vez-criatura.js) mostra o teste.
  //    rs    a resistência
  //    co    a condição de quem falha, por `dur` rodadas
  //    meio  quem falha anda à metade enquanto a aura durar
  //    rd    você e os aliados dentro ganham RD igual a este atributo
  window.GA_AURAS_DO_TURNO = {
    //  Deuses de Arton p. 78
    'dist-cav-khalmyr-manto-da-justica': { nome: 'Manto da Justiça', rs: 'vontade', co: 'Enjoado', dur: '1d6', rd: 'sab' },
    //  Heróis de Arton p. 64
    'cavaleiro--presenca-de-muralha': { nome: 'Presença de Muralha', rs: 'vontade', meio: 1 },
  };

  //  ⚡ O PM QUE O PODER TIRA DA MAGIA (17/12/2026, ideia 62). Os poderes que
  //  ensinam uma magia barateiam quem a aprende DE NOVO («caso aprenda
  //  novamente…»); os outros, numa situação (numa embarcação, de máscara). Como
  //  toda redução, não somam entre si: vale a maior (Tormenta20 p. 226).
  //    mg    as magias (ids da base) que o poder ensina: o −1 só vale depois que
  //          o jogador diz, na própria magia, que a aprendeu de novo
  //    qual  em vez de mg, a magia que o poder deixa escolher (o filtro)
  //    v     quanto tira (1 quando não diz)
  //    qd    a situação: só vale com o botão dela ligado
  //    uma   o botão desliga quando a magia é paga (o desejo do Qareen)
  //    com   o poder que muda o valor (o Primeiro Desejo: −2)
  //    tipo  só nas magias deste tipo; luz: só nas que curam com luz
  window.GA_PM_PODERES = {
    'cancao-divina': { mg: ['despedacar'] },                                                    // Canção Divina — Guia de Deuses Menores p. 14
    'chamado-monstruoso': { mg: ['conjurar-monstro'] },                                         // Chamado Monstruoso — Deuses de Arton p. 43
    'dedo-verde': { mg: ['controlar-plantas'] },                                                // Dedo Verde — Tormenta20 p. 133
    'dom-da-profecia': { mg: ['augurio'] },                                                     // Dom da Profecia — Tormenta20 p. 133
    'farsa-do-fingidor': { mg: ['criar-ilusao'] },                                              // Farsa do Fingidor — Tormenta20 p. 133
    'fisgar-coracoes': { mg: ['enfeiticar'] },                                                  // Fisgar Corações — Guia de Deuses Menores p. 29
    'manto-ardiloso': { mg: ['disfarce-ilusorio'] },                                            // Manto Ardiloso — Deuses de Arton p. 45
    'manto-da-penumbra': { mg: ['escuridao'] },                                                 // Manto da Penumbra — Tormenta20 p. 134
    'mar-aberto': { mg: ['caminhos-da-natureza'] },                                             // Mar Aberto — Guia de Deuses Menores p. 34
    'mestre-dos-mares': { mg: ['acalmar-animal'] },                                             // Mestre dos Mares — Tormenta20 p. 134
    'olhar-amedrontador': { mg: ['amedrontar'] },                                               // Olhar Amedrontador — Tormenta20 p. 134
    'palavra-de-poder': { mg: ['comando'] },                                                    // Palavra de Poder — Deuses de Arton p. 46
    'palavras-de-bondade': { mg: ['enfeiticar'] },                                              // Palavras de Bondade — Tormenta20 p. 134
    'pureza-corporal': { mg: ['purificacao'] },                                                 // Pureza Corporal — Guia de Deuses Menores p. 13
    'toque-pestilento': { mg: ['infligir-ferimentos'] },                                        // Toque Pestilento — Guia de Deuses Menores p. 34
    'transmissao-da-loucura': { mg: ['sussurros-insanos'] },                                    // Transmissão da Loucura — Tormenta20 p. 135
    'trilha-desimpedida': { mg: ['caminhos-da-natureza'] },                                     // Trilha Desimpedida — Deuses de Arton p. 47
    'voz-da-natureza': { mg: ['acalmar-animal'] },                                              // Voz da Natureza — Tormenta20 p. 136
    'mente-do-devorador': { qual: { tipo: 'Arcana', escola: 'Encantamento', circulo: 1 } },     // Mente do Devorador — Ameaças de Arton p. 62
    'olhos-do-devorador': { mg: ['visao-da-verdade'] },                                         // Olhos do Devorador — Ameaças de Arton p. 62
    'arsenal-de-lisandra': { mg: ['armamento-da-natureza'] },                                   // Arsenal de Lisandra — Heróis de Arton p. 84
    'raca-dahllan': { mg: ['controlar-plantas'] },                                              // Dahllan — Tormenta20 p. 21
    'raca-kappa': { mg: ['curar-ferimentos'] },                                                 // Kappa — Ameaças de Arton p. 158
    'raca-sereia-tritao': { mg: ['amedrontar', 'comando', 'despedacar', 'enfeiticar', 'hipnotismo', 'sono'] },// Sereia/Tritão — Tormenta20 p. 29
    'raca-silfide': { mg: ['criar-ilusao', 'enfeiticar', 'luz', 'sono'] },                      // Sílfide — Tormenta20 p. 30
    'raca-suraggel': { mg: ['luz', 'escuridao'] },                                              // Suraggel — Tormenta20 p. 30
    'raca-satiro': { mg: ['amedrontar', 'enfeiticar', 'hipnotismo', 'sono'] },                  // Sátiro — Heróis de Arton p. 15
    'dist-arqueiro-energizar-arco': { mg: ['arma-magica'] },                                    // Energizar Arco — Heróis de Arton p. 120
    'dist-bruxo-resistencia-a-tormenta': { mg: ['resistencia-a-energia'] },                     // Resistência à Tormenta — Heróis de Arton p. 123
    'dist-dracomante-verdadeiro-poder': { mg: ['metamorfose', 'transformacao-em-dragao'] },     // Verdadeiro Poder — Heróis de Arton p. 153
    'dist-infiltrador-criar-armadilha-magica': { mg: ['conjurar-armadilha'] },                  // Criar Armadilha Mágica — Heróis de Arton p. 174
    'dist-desejos-sempre-disponivel': { mg: ['salto-dimensional'] },                            // Sempre Disponível — Heróis de Arton p. 192
    'dist-sombra-caminhar-nas-trevas': { mg: ['manto-de-sombras'] },                            // Caminhar nas Trevas — Deuses de Arton p. 123
    'dist-taumaturgista-auxiliar-divino': { mg: ['conjurar-monstro', 'montaria-arcana', 'servos-invisiveis'] },// Auxiliar Divino — Deuses de Arton p. 132
    'mascara-mistica': { mg: ['disfarce-ilusorio', 'protecao-divina'], qd: 'de máscara' },      // Máscara Mística — Guia de Deuses Menores p. 12
    'dist-dancarina-no-ritmo-da-magia': { mg: ['salto-dimensional'], qd: 'em Transe Dançante' },// No Ritmo da Magia — Deuses de Arton p. 84
    'navegador-sagrado': { v: 2, qd: 'numa embarcação', tipo: 'Divina' },                       // Navegador Sagrado — Deuses de Arton p. 46
    'raca-qareen': { qd: 'alguém pediu esta magia', uma: 1, com: { 'dist-desejos-o-primeiro-desejo': 2 } },// Qareen — Tormenta20 p. 26
    'frade--mago-branco': { luz: 1 },                                                           // Mago Branco — Deuses de Arton p. 40
  };

  window.GA_PODERES_APR = {
    'magia-acelerada': { pm: 4, exec: 1, faz: 'a execução vira ação livre (uma magia como ação livre por rodada)' },   // Tormenta20 p. 131
    'magia-ampliada': { pm: 2, modos: ['alcance', 'area'] },                                                      // Tormenta20 p. 131
    'magia-discreta': { pm: 2, faz: 'sem gesto nem palavra: serve preso ou amordaçado, e a arcana de armadura dispensa o teste de Misticismo; quem quiser perceber testa Misticismo (CD 20)' },   // Tormenta20 p. 131
    'explosao-fulgente': { pm: 1, dano: 'fogo', teste: 1, co: 'Cego', faz: 'quem falha fica cego por 1 rodada (ofuscado, se já ficou cego por ele nesta cena)',
      me: 'quem já ficou cego por ela nesta cena fica ofuscado no lugar' },                                       // Heróis de Arton p. 82
    'genese-elemental': { pm: 3, dano: '', faz: '1d4 capangas elementais Pequenos (+1 por círculo) aparecem junto do alvo ou na área, até o fim da cena',
      me: '1d4 (+1 por círculo) capangas elementais do tipo da magia, até o fim da cena' },                         // Heróis de Arton p. 82
    'magia-dividida': { pm: 2, area: 1, faz: 'a área vira duas, cada uma com metade do tamanho, sem se sobrepor (o 🎯 desenha a área inteira: divida no mapa)',
      me: 'são duas áreas com metade do tamanho cada' },                                                         // Heróis de Arton p. 82
    'miasma-toxico': { pm: 1, dano: 'ácido', teste: 1, co: 'Enjoado', faz: 'quem falha fica enjoado por 1 rodada' },   // Heróis de Arton p. 82
    'prisao-gelida': { pm: 1, dano: 'frio', teste: 1, co: 'Enredado', faz: 'quem falha fica enredado por 1 rodada' },  // Heróis de Arton p. 83
    'trovao-retumbante': { pm: 1, dano: 'eletricidade', teste: 1, co: 'Caído e Surdo', faz: 'quem falha fica caído (só uma vez por cena) e surdo',
      me: 'o caído só uma vez por cena' },                                                                       // Heróis de Arton p. 83
    'dist-infiltrador-magia-traicoeira': { pm: 2, dano: '', faz: 'contra alvos desprevenidos, o seu ataque furtivo entra em um deles',
      me: 'ataque furtivo em um alvo desprevenido' },                                                            // Heróis de Arton p. 174
    'dist-arqueiro-flecha-explosiva': { pm: 2, area: 1, faz: 'um ataque à distância com o arco arcano faz parte da magia: acertando, causa o dano do ataque e a área nasce no alvo' },   // Heróis de Arton p. 120
    'dist-bruxo-resistencia-a-tormenta': { pm: 2, magia: 'resistencia-a-energia', faz: 'o alvo fica protegido de certos efeitos das áreas de Tormenta e dos templos de Aharadak' },   // Heróis de Arton p. 123
    'magia-venenosa': { pm: 1, teste: 'fortitude', faz: 'quem falha perde 1d12 PV por veneno; quem passa, 1d6',
      me: 'quem falha perde 1d12 PV por veneno; quem passa, 1d6' },                                              // Deuses de Arton p. 45
    'proeminencia-solar': { pm: 1, dano: 'fogo', teste: 1, co: 'Em Chamas e Lento', faz: 'quem falha fica em chamas e lento até apagar as chamas' },   // Deuses de Arton p. 47
    'dist-numeromante-aplicar-constante-m': { pm: 2, teste: 1, faz: 'quem falha sofre −M (a sua Constante M) na Defesa e nos testes de resistência',
      me: 'quem falha sofre −M (a Constante M de quem lançou) na Defesa e nos testes de resistência' },          // Deuses de Arton p. 114
    'dist-numeromante-correcao-do-desvio-padrao': { pm: 3, dado: 1, faz: 'cada dado que rolar abaixo da metade do máximo vale a metade do máximo' },   // Deuses de Arton p. 114
    'dist-numeromante-matriz-da-equacao-final': { pm: 2, dano: '', faz: 'no lugar dos dados de dano, role um só e multiplique pela quantidade' },   // Deuses de Arton p. 114
    'dist-sombra-miragem-de-sombras': { pm: 2, magia: 'criar-ilusao', faz: 'as ilusões ganham uma aura de 3 m que dá camuflagem leve aos adjacentes (pede três outros poderes da distinção)' },   // Deuses de Arton p. 123
  };
})();
