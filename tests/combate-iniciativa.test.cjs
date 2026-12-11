const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/iniciativa.js'), 'utf8');
const json = value => JSON.parse(JSON.stringify(value));

function ambiente(combate, { online = false, transmite = true, sala = '', mesaExtra = {}, ficha = null, vez = null } = {}) {
  const CHAVE = 'grifosAlados.iniciativaLocal' + (sala ? '@' + sala : '');
  const storage = new Map([[CHAVE, JSON.stringify(combate)]]);
  const avisos = [], subscriptions = [], panels = [];
  let listener;
  let mesa = { mesaId: 'campanha', souMembro: online, transmite,
    usuario: { uid: 'mestre' }, membros: {}, minhasMesas: {}, ...mesaExtra };
  const initial = { ...combate };
  function node() {
    return { innerHTML: '', handlers: {}, classList: { add() {}, remove() {} },
      addEventListener(type, cb) { this.handlers[type] = cb; },
      remove() {}, contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; } };
  }
  function snapshotAt(p) {
    if (p.endsWith('/iniciativa')) return initial;
    if (p.includes('/iniciativa/')) return initial[p.split('/').at(-1)] ?? null;
    return combate.valores || {};
  }
  const db = { ref(p) { return {
    on(event, cb) { subscriptions.push({ path: p, cb, active: true }); cb({ val: () => snapshotAt(p) }); return cb; },
    off(event, cb) { const s = subscriptions.find(s => s.cb === cb); if (s) s.active = false; },
    update(patch) {
      //  o 🧹 do mestre apaga o nó inteiro (a escrita é na mesa, não na iniciativa)
      if (patch.iniciativa === null) Object.keys(initial).forEach(k => delete initial[k]);
      else Object.assign(initial, patch);
      emit(); return Promise.resolve();
    },
  }; } };
  function emit() {
    for (const s of subscriptions.filter(s => s.active && !s.path.endsWith('iniciativaValores'))) {
      s.cb({ val: () => snapshotAt(s.path) });
    }
  }
  const window = {
    GA_esc: s => String(s ?? ''),
    GA_Ficha: ficha || { avisoTurno(id, rodada) { avisos.push({ id, rodada }); }, visiveis: () => [] },
    GA_Mesa: { db: () => db, aoMudar(cb) { listener = cb; cb(mesa); } },
  };
  if (vez) window.GA_VezCriatura = vez;
  if (sala) window.GA_Sala = { id: sala, chave: k => k + '@' + sala };
  vm.runInNewContext(source, {
    window, console, confirm: () => true,
    setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    document: { readyState: 'complete', activeElement: null,
      getElementById: id => id === 'monstros' ? {} : null,
      createElement: node, body: { insertBefore(el) { panels.push(el); } },
    },
  }, { filename: 'iniciativa.js' });
  return { api: window.GA_Iniciativa, avisos, subscriptions,
    change(patch) { mesa = { ...mesa, ...patch }; listener(mesa); },
    click(acao, id) {
      panels.at(-1).handlers.click({ preventDefault() {}, target: { closest: () => ({ dataset: { ini: acao, id } }) } });
    },
    saved() { return JSON.parse(storage.get(CHAVE)); },
    //  outro aparelho (o mestre) escreveu na iniciativa da mesa
    remoto(patch) { Object.assign(initial, patch); emit(); },
  };
}

function combate(extra = {}) {
  return { linhas: {
    a: { nome: 'Aria', fichaId: 'f-a', tipo: 'jogador', ordem: 0 },
    b: { nome: 'Borin', fichaId: 'f-b', tipo: 'jogador', ordem: 1 },
  }, atual: 'a', rodada: 3, valores: {}, ...extra };
}

for (const online of [false, true]) {
  test(`aviso de turno usa o combatente e a rodada novos (${online ? 'mesa' : 'local'})`, () => {
    const h = ambiente(combate(), { online });
    assert.equal(h.avisos.length, 0, 'carregar não abre um turno que já estava em andamento');
    h.api.passar();
    h.api.passar();
    assert.deepEqual(h.avisos, [{ id: 'f-b', rodada: 3 }, { id: 'f-a', rodada: 4 }]);
    assert.equal(h.api.rodadaAtual(), 4);
  });

  test(`único sobrevivente recebe aviso a cada rodada (${online ? 'mesa' : 'local'})`, () => {
    const data = combate(); data.linhas.b.morto = true;
    const h = ambiente(data, { online });
    h.api.passar();
    h.api.passar();
    assert.deepEqual(h.avisos, [{ id: 'f-a', rodada: 4 }, { id: 'f-a', rodada: 5 }]);
  });
}

//  ⏱ ideia 35b: a ficha tira o poder "até o seu próximo turno" no começo do
//  turno (com a chave dele) e o "até o fim do turno" quando ele acaba
for (const online of [false, true]) {
  test(`⏱ a chave do turno vai no começo, e o fim do turno e o do combate avisam a ficha (${online ? 'mesa' : 'local'})`, () => {
    const ev = [];
    const ficha = {
      avisoTurno(id, rodada, chave) { ev.push(['começo', id, chave]); },
      fimTurno(chave) { ev.push(['fim', chave]); },
      fimCombate() { ev.push(['combate']); },
      visiveis: () => [],
    };
    const h = ambiente(combate({ montadaEm: 77 }), { online, ficha });
    assert.equal(h.api.turnoChave(), '77:3:a', 'carregar registra a chave do turno em andamento');
    assert.equal(ev.length, 0, 'carregar não acaba nem começa turno');
    h.api.passar();
    assert.deepEqual(ev, [['fim', '77:3:a'], ['começo', 'f-b', '77:3:b']]);
    h.api.passar();
    assert.deepEqual(ev.slice(2), [['fim', '77:3:b'], ['começo', 'f-a', '77:4:a']], 'a rodada nova muda a chave');
    ev.length = 0;
    h.click('limpar');
    assert.deepEqual(ev, [['fim', '77:4:a'], ['combate']]);
    assert.equal(h.api.turnoChave(), '');
  });
}

//  🐉 ideia 37a: a vez de uma CRIATURA abre o painel dela na tela de quem
//  manda na lista; o jogador não recebe, e quem está 💀 não joga
for (const online of [false, true]) {
  test(`🐉 a vez de uma criatura chama o painel dela, com a chave do turno (${online ? 'mesa' : 'local'})`, () => {
    const pedidos = [];
    const vez = { aviso(id, rodada, chave) { pedidos.push([id, rodada, chave]); } };
    const data = combate({ montadaEm: 9 });
    data.linhas.c = { nome: 'Troll', criaturaId: 'cr-1', tipo: 'criatura', ordem: 2 };
    data.linhas.d = { nome: 'Ogro', criaturaId: 'cr-2', tipo: 'criatura', ordem: 3, morto: true };
    data.linhas.e = { nome: 'Lacaio 1', tipo: 'criatura', ordem: 4 };
    const h = ambiente(data, { online, vez });
    assert.equal(pedidos.length, 0, 'carregar não abre a vez que já estava em andamento');
    h.api.passar();
    assert.equal(pedidos.length, 0, 'a vez de um jogador não é da criatura');
    h.api.passar();
    assert.deepEqual(pedidos, [['cr-1', 3, '9:3:c']]);
    assert.equal(h.api.vezDeCriatura('cr-1'), true);
    assert.equal(h.api.vezDeCriatura('cr-2'), false);
    h.api.passar();
    assert.equal(pedidos.length, 1, 'o 💀 é pulado; a linha sem card (capanga) não tem painel');
    assert.equal(h.api.vezDeCriatura('cr-1'), false);
  });
}
for (const transmite of [false, true]) {
  test(`🐉 a vez passada em outro aparelho: ${transmite ? 'o auxiliar recebe' : 'o jogador não recebe'} o painel da criatura`, () => {
    const pedidos = [];
    const data = combate();
    data.linhas.c = { nome: 'Troll', criaturaId: 'cr-1', tipo: 'criatura', ordem: 2 };
    data.atual = 'b';
    const h = ambiente(data, { online: true, transmite, vez: { aviso(id) { pedidos.push(id); } } });
    h.remoto({ atual: 'c' });
    assert.equal(h.api.vezDeCriatura('cr-1'), true, 'os dois veem a vez andar');
    assert.deepEqual(pedidos, transmite ? ['cr-1'] : []);
  });
}

test('prévia do turno pula os mortos como o botão de passar', () => {
  const data = combate(); data.linhas.b.morto = true;
  const h = ambiente(data);
  assert.equal(h.api.cenaAgora().proximo.nome, 'Aria');
  assert.equal(h.api.cenaAgora().viraRodada, true);
});

test('todos mortos deixam a prévia sem próximo combatente', () => {
  const data = combate(); data.linhas.a.morto = data.linhas.b.morto = true;
  const h = ambiente(data);
  assert.equal(h.api.cenaAgora().proximo, null);
  h.api.passar();
  assert.equal(h.api.rodadaAtual(), 3);
});

test('promover e rebaixar na mesma mesa atualiza os valores privados da iniciativa', () => {
  const h = ambiente(combate(), { online: true, transmite: false });
  assert.equal(h.subscriptions.filter(s => s.active && s.path.endsWith('iniciativaValores')).length, 0);
  h.change({ transmite: true });
  assert.equal(h.subscriptions.filter(s => s.active && s.path.endsWith('iniciativaValores')).length, 1);
  h.change({ transmite: false });
  assert.equal(h.subscriptions.filter(s => s.active && s.path.endsWith('iniciativaValores')).length, 0);
  assert.equal(h.avisos.length, 0, 'trocar papel não deve disparar início de turno');
});

test('setas conservam ordens únicas quando um morto foi para o fim da lista', () => {
  const data = combate();
  data.linhas.a.morto = true;
  data.linhas.c = { nome: 'Cora', tipo: 'jogador', ordem: 2 };
  const h = ambiente(data);
  h.click('desce', 'b');
  assert.deepEqual(json(h.api.combatentes()).map(x => x.id), ['c', 'b', 'a']);
  assert.equal(new Set(Object.values(h.saved().linhas).map(x => x.ordem)).size, 3);
});

test('resposta de iniciativa de uma sessão encerrada não substitui a lista atual', () => {
  const h = ambiente(combate(), { online: true });
  const antiga = h.subscriptions.find(s => s.path.endsWith('/iniciativa'));
  h.change({ usuario: { uid: 'outra-conta' } });
  antiga.cb({ val: () => ({ linhas: { x: { nome: 'Campanha anterior', ordem: 0 } }, atual: 'x', rodada: 99 }) });
  assert.equal(h.api.rodadaAtual(), 3);
  assert.deepEqual(json(h.api.combatentes()).map(x => x.nome), ['Aria', 'Borin']);
});

// ── Revisão de 25/11/2026: a vez não pode pular ninguém nem voltar ao topo ──
function quatro(atual) {
  return {
    linhas: {
      a: { nome: 'Anão', tipo: 'jogador', ordem: 0 },
      b: { nome: 'Bugbear', tipo: 'criatura', ordem: 1 },
      c: { nome: 'Clériga', tipo: 'jogador', ordem: 2 },
      d: { nome: 'Dragão', tipo: 'criatura', ordem: 3 },
    },
    valores: { a: { valor: 20, mod: 2 }, b: { valor: 15, mod: 1 }, c: { valor: 10, mod: 0 }, d: { valor: 5, mod: 0 } },
    atual, rodada: 1,
  };
}

test('quem morre no próprio turno não rouba a vez de quem vem depois', () => {
  const h = ambiente(quatro('b'));
  h.click('morto', 'b');
  h.api.passar();
  assert.equal(h.saved().atual, 'c', 'a vez segue para a Clériga, não volta ao topo');
  assert.equal(h.saved().rodada, 1, 'a rodada não vira no meio');
  h.api.passar();
  assert.equal(h.saved().atual, 'd');
  h.api.passar();
  assert.deepEqual([h.saved().atual, h.saved().rodada], ['a', 2], 'só depois do último é que vira a rodada');
});

test('tirar quem está com a vez passa a vez adiante (e vira a rodada só no fim)', () => {
  const h = ambiente(quatro('c'));
  h.click('tira', 'c');
  assert.equal(h.saved().linhas[h.saved().atual].nome, 'Dragão');
  assert.equal(h.saved().rodada, 1);
  const h2 = ambiente(quatro('d'));
  h2.click('tira', 'd');
  assert.equal(h2.saved().linhas[h2.saved().atual].nome, 'Anão');
  assert.equal(h2.saved().rodada, 2);
});

test('tirar e invocar conservam a ordem feita à mão', () => {
  const data = quatro('a');
  data.linhas.d.ordem = -1;           // o mestre subiu o Dragão para o topo à mão
  const h = ambiente(data);
  const ordem = () => Object.values(h.saved().linhas).sort((x, y) => x.ordem - y.ordem).map(x => x.nome);
  h.click('tira', 'b');
  assert.deepEqual(ordem(), ['Dragão', 'Anão', 'Clériga']);
  h.api.invocar('Capanga', 1, 12);   // sem GA_Dados o d20 vale 0: entra com 12
  assert.deepEqual(ordem().filter(n => n !== 'Capanga'), ['Dragão', 'Anão', 'Clériga'], 'os de antes ficam onde estavam');
  assert.ok(ordem().indexOf('Capanga') > ordem().indexOf('Anão'), 'o 12 entra depois do 20');
  assert.equal(h.saved().linhas[h.saved().atual].nome, 'Anão', 'a vez não mudou de dono');
});

// Faxina de 25/11/2026: no F5 de uma página de campanha, enquanto o login e o
// papel não voltam, a iniciativa não desenha a lista local (o "combate velho").
test('na campanha, nada da lista local aparece enquanto a mesa responde', () => {
  const h = ambiente(quatro('a'), { sala: 'campanha',
    mesaExtra: { configurado: true, pronto: false, papelLido: false, usuario: null, souMembro: false } });
  assert.equal(h.api.combatentes().length, 0, 'login ainda não voltou');
  h.change({ pronto: true, usuario: { uid: 'mestre' } });
  assert.equal(h.api.combatentes().length, 0, 'o papel na mesa ainda não voltou');
  h.change({ papelLido: true });                    // respondeu: não é membro → a lista desta campanha
  assert.equal(h.api.combatentes().length, 4);
});

// ── Surpresa (Tormenta20 p. 231), 26/11/2026 ──
test('surpreendido não age na 1ª rodada e volta a agir na 2ª', () => {
  const data = quatro('a'); data.linhas.b.surpreso = true; data.linhas.d.surpreso = true;
  const h = ambiente(data);
  h.api.passar();
  assert.equal(h.saved().atual, 'c', 'pula o Bugbear surpreso');
  h.api.passar();
  assert.deepEqual([h.saved().atual, h.saved().rodada], ['a', 2], 'pula o Dragão e vira a rodada');
  assert.ok(!h.saved().linhas.b.surpreso, 'a surpresa acaba com a 1ª rodada');
  h.api.passar();
  assert.equal(h.saved().atual, 'b', 'na 2ª rodada o Bugbear age');
});

test('marcar surpreso quem está com a vez passa a vez adiante', () => {
  const h = ambiente(quatro('a'));
  h.click('surpreso', 'a');
  assert.equal(h.saved().atual, 'b');
  assert.equal(h.saved().linhas.a.surpreso, true);
});

// ═══ 🐾 37d: O GRUPO DE CAPANGAS ═══════════════════════════════════
test('🐾 invocar devolve os ids das linhas novas (o grupo do Combates guarda quais são dele)', () => {
  const h = ambiente(quatro('a'));
  const ids = h.api.invocar('Kobolds', 3, 4);
  assert.equal(ids.length, 3);
  assert.deepEqual(json(ids.map(id => h.saved().linhas[id].nome)), ['Kobolds 1', 'Kobolds 2', 'Kobolds 3']);
  assert.ok(ids.every(id => /^l[0-9a-z]+_[0-9a-z]+$/.test(id)), 'o "_" separa do id que o gravarLista inventa');
  assert.deepEqual(json(h.api.invocar('Nada', 0, 1)), [], 'zero não cria nada');
  assert.equal(h.api.linhaDaVez(), 'a');
});

test('🐾 marcarMorto põe e tira o 💀 (e não alterna à toa)', () => {
  const h = ambiente(quatro('a'));
  assert.equal(h.api.marcarMorto('b', true), true);
  assert.equal(h.saved().linhas.b.morto, true);
  h.api.marcarMorto('b', true);
  assert.equal(h.saved().linhas.b.morto, true, 'pedir de novo não revive');
  h.api.marcarMorto('b', false);
  assert.ok(!h.saved().linhas.b.morto);
  assert.equal(h.api.marcarMorto('zz', true), false, 'linha que não existe');
});

test('🐾 tirar várias numa escrita só: a vez de quem sai passa ao próximo que fica (e vira a rodada no fim)', () => {
  const h = ambiente(quatro('b'));
  assert.equal(h.api.tirar(['b', 'c', 'zz']), 2, 'só as que existem contam');
  assert.deepEqual(Object.values(h.saved().linhas).map(l => l.nome).sort(), ['Anão', 'Dragão']);
  assert.equal(h.saved().linhas[h.saved().atual].nome, 'Dragão', 'pulou a Clériga, que também saiu');
  assert.equal(h.saved().rodada, 1);
  const h2 = ambiente(quatro('c'));
  h2.api.tirar(['c', 'd']);
  assert.deepEqual([h2.saved().linhas[h2.saved().atual].nome, h2.saved().rodada], ['Anão', 2], 'deu a volta: a rodada vira');
  const h3 = ambiente(quatro('a'));
  h3.api.tirar(['b']);
  assert.equal(h3.saved().atual, 'a', 'quem estava com a vez e fica, fica');
});

for (const online of [false, true]) {
  test(`🐾 a vez de uma linha sem card nem ficha pergunta ao painel se é capanga (${online ? 'mesa' : 'local'})`, () => {
    const linhas = [], criaturas = [];
    const vez = { aviso(id) { criaturas.push(id); }, avisoLinha(id, rodada, chave) { linhas.push([id, rodada, chave]); } };
    const data = combate({ montadaEm: 9 });
    data.linhas.c = { nome: 'Kobolds 1', tipo: 'criatura', ordem: 2 };
    data.linhas.d = { nome: 'Kobolds 2', tipo: 'criatura', ordem: 3, morto: true };
    data.linhas.e = { nome: 'Troll', criaturaId: 'cr-1', tipo: 'criatura', ordem: 4 };
    const h = ambiente(data, { online, vez });
    h.api.passar();
    assert.deepEqual(linhas, [], 'a vez de um jogador não pergunta');
    h.api.passar();
    assert.deepEqual(linhas, [['c', 3, '9:3:c']]);
    assert.equal(h.api.linhaDaVez(), 'c');
    h.api.passar();
    assert.deepEqual([linhas.length, criaturas], [1, ['cr-1']], 'o 💀 é pulado; a criatura com card vai pelo aviso de sempre');
  });
}

test('🐾 o reforço com ficha própria entra com o elo de cada criatura (o nome dela, não "X 1, X 2")', () => {
  const h = ambiente(quatro('a'));
  const ids = h.api.invocar('Guarda', 2, 3, [{ criaturaId: 'cr-9', nome: 'Guarda' }, { criaturaId: 'cr-10', nome: 'Guarda 2' }]);
  assert.deepEqual(json(ids.map(id => [h.saved().linhas[id].nome, h.saved().linhas[id].criaturaId])), [['Guarda', 'cr-9'], ['Guarda 2', 'cr-10']]);
});
