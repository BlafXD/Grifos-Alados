// 🗡 O ataque do jogador direto no alvo (08/12/2026, ideia 1): a ficha
// escolhe a criatura, o 🎯 e o dano vão ao log com o alvo junto, e a aba
// 🗡 Ataques do mestre compara com a Defesa e aplica o dano depois da RD,
// da imunidade e da vulnerabilidade (js/ataques-alvo.js, js/rolagens.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => JSON.parse(JSON.stringify(v));

function puro() {
  const window = {};
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), vm.createContext({ window, console }));
  return window.GA_AtaquesAlvo._puro;
}

test('contas: os tipos de dano citados num texto, na ordem', () => {
  const P = puro();
  assert.deepEqual(j(P.tiposDe('Perfuração')), ['perfuracao']);
  assert.deepEqual(j(P.tiposDe('corte ou perfuração')), ['corte', 'perfuracao']);
  assert.deepEqual(j(P.tiposDe('fogo e ácido')), ['fogo', 'acido']);
  assert.deepEqual(j(P.tiposDe('Psíquico')), ['psiquico']);
  assert.deepEqual(j(P.tiposDe('corpo a corpo')), [], 'palavra nenhuma é tipo');
  assert.deepEqual(j(P.tiposDe('')), []);
});

test('contas: a linha de defesas da criatura — RD, redução de tipo, barra, imunidade, vulnerabilidade', () => {
  const P = puro();
  let d = P.lerDefesas('imunidade a ácido e venenos, redução de dano 5, redução de fogo e frio 10');
  assert.deepEqual(j(d.imune), ['acido']);
  assert.deepEqual(j(d.rd.map(r => [r.v, r.so, r.exceto])), [[5, null, []], [10, ['fogo', 'frio'], []]]);
  d = P.lerDefesas('redução de dano 10/mágico, vulnerabilidade a frio');
  assert.deepEqual(j(d.rd.map(r => [r.v, r.so, r.exceto])), [[10, null, ['magico']]]);
  assert.deepEqual(j(d.vuln), ['frio']);
  d = P.lerDefesas('Redução de corte, frio e perfuração 5; imunidade a acertos críticos, atordoado, cansaço, efeitos de metabolismo, frio e paralisia');
  assert.deepEqual(j(d.rd[0].so), ['corte', 'frio', 'perfuracao']);
  assert.deepEqual(j(d.imune), ['frio']);
  assert.equal(d.criticos, true, 'imune a acertos críticos');
  d = P.lerDefesas('redução de dano 20/luz, resistência a magia +5');
  assert.deepEqual(j(d.rd.map(r => [r.v, r.exceto])), [[20, ['luz']]], 'a resistência não entra na barra');
  assert.deepEqual(j(P.lerDefesas('RD 10/impacto').rd.map(r => [r.v, r.exceto])), [[10, ['impacto']]]);
  assert.equal(P.lerDefesas('redução de dano 0').rd.length, 0, 'RD 0 não é RD');
  assert.equal(P.lerDefesas('imunidade a medo, resistência a magia +3').imune.length, 0, 'medo não é tipo de dano');
  //  o morto-vivo é imune a trevas pelo TIPO (o statblock não repete)
  assert.deepEqual(j(P.lerDefesas('', [], 'Morto-vivo Médio').imune), ['trevas']);
  //  a RD da distinção entra junto
  const dist = P.lerDefesas('', [{ v: 5, t: 'fogo e impacto', de: 'Pele de Pedra' }]);
  assert.deepEqual(j(dist.rd.map(r => [r.v, r.so])), [[5, ['fogo', 'impacto']]]);
  assert.match(dist.rd[0].txt, /Pele de Pedra/);
});

test('contas: o dano que a criatura sofre — imune, vulnerável (+50% para baixo), RDs que valem', () => {
  const P = puro(), D = t => P.lerDefesas(t);
  assert.equal(P.danoFinal(12, 'corte', D('redução de dano 5')).v, 7);
  assert.equal(P.danoFinal(4, 'corte', D('redução de dano 5')).v, 0, 'nunca abaixo de zero');
  assert.equal(P.danoFinal(12, 'fogo', D('imunidade a fogo')).v, 0);
  assert.ok(P.danoFinal(12, 'fogo', D('imunidade a fogo')).imune);
  assert.equal(P.danoFinal(15, 'frio', D('vulnerabilidade a frio')).v, 22, 'o exemplo do livro: 15 vira 22');
  assert.equal(P.danoFinal(15, 'frio', D('vulnerabilidade a frio, redução de dano 5')).v, 17, 'a vulnerabilidade antes da RD');
  //  redução de um tipo só
  assert.equal(P.danoFinal(12, 'fogo', D('redução de fogo 10')).v, 2);
  assert.equal(P.danoFinal(12, 'corte', D('redução de fogo 10')).v, 12, 'contra outro tipo, nada');
  assert.equal(P.danoFinal(12, '', D('redução de fogo 10')).v, 12, 'sem tipo na arma: a redução de tipo não entra');
  assert.equal(P.danoFinal(20, 'fogo', D('redução de dano 5, redução de fogo e frio 10')).v, 5, 'as duas valem contra fogo');
  //  a barra: o tipo (ou a arma mágica) depois dela passa
  assert.equal(P.danoFinal(12, 'impacto', D('redução de dano 10/impacto')).v, 12);
  assert.equal(P.danoFinal(12, 'corte', D('redução de dano 10/impacto')).v, 2);
  assert.equal(P.danoFinal(12, 'corte', D('redução de dano 10/mágico')).v, 2, 'arma comum: a RD vale');
  assert.equal(P.danoFinal(12, 'corte', D('redução de dano 10/mágico'), { magico: true }).v, 12, 'arma mágica passa');
  //  a arma de dois tipos conta o primeiro, e diz
  const dois = P.danoFinal(12, 'corte ou perfuração', D('redução de perfuração 10'));
  assert.equal(dois.v, 12);
  assert.match(dois.passos[0], /contei como corte/);
  //  morto-vivo e trevas
  assert.equal(P.danoFinal(9, 'trevas', P.lerDefesas('', [], 'Morto-vivo')).v, 0);
  assert.equal(P.danoFinal(9, 'corte', null).v, 9, 'sem a ficha da criatura, o dano rolado');
});

test('contas: o 🎯 contra a Defesa — igual acerta, 1 erra sempre, 20 acerta sempre, margem de ameaça', () => {
  const P = puro(), k = (...a) => (P.veredito(...a) || {}).k;
  assert.equal(k(18, 10, 20, 18), 'acerto', 'igual à Defesa acerta');
  assert.equal(k(17, 10, 20, 18), 'erro');
  assert.equal(k(30, 1, 20, 18), 'erro', '1 natural erra sempre');
  assert.equal(k(25, 20, 20, 40), 'crit', '20 natural acerta sempre (e é crítico)');
  assert.match(P.veredito(25, 20, 20, 40).txt, /20 natural acerta sempre/);
  assert.equal(k(26, 19, 19, 20), 'crit', '19 com margem 19');
  assert.equal(k(26, 19, 20, 20), 'acerto', '19 sem margem 19 é só acerto');
  assert.equal(k(15, 19, 19, 20), 'erro', 'na margem mas abaixo da Defesa: erra');
  assert.equal(k(15, 10, 20, null), 'sem', 'sem Defesa no card');
  assert.equal(P.veredito(undefined, 10, 20, 15), null);
});

test('contas: o 🎯 e o dano que vieram depois viram um golpe só', () => {
  const P = puro();
  const alvo = { l: 'l4', c: 'c3', n: 'Ogro' };
  const r = (id, q, k, extra) => Object.assign({ id, uid: 'ana', autor: 'Ana', quando: q, alvo, atq: Object.assign({ k, a: 'Espada', i: 0, f: 'bh', fn: 'Bhardo', t: 10 }, extra) });
  const g = P.golpes([r('d1', 2000, 'dano'), r('a1', 1000, 'atq'), r('a2', 3000, 'atq'), r('x', 3500, 'atq', { i: 1 }), r('d2', 3000 + 6 * 60 * 1000, 'dano'),
    { id: 'semAlvo', uid: 'ana', quando: 1, atq: { k: 'atq' } }]);
  assert.deepEqual(j(g.map(x => [x.id, x.atq && x.atq.id, x.dano && x.dano.id])), [['a1', 'a1', 'd1'], ['a2', 'a2', null], ['x', 'x', null], ['d2', null, 'd2']],
    'dano junta com o 🎯 de antes; outro ataque é outro golpe; dano depois de 5 min fica sozinho; sem alvo não entra');
  const re = P.golpes([r('a1', 1000, 'atq'), r('d1', 1500, 'dano'), r('d1b', 1600, 'dano')]);
  assert.deepEqual(j(re.map(x => x.id)), ['a1', 'd1b'], 'o dano rolado de novo vira outro golpe');
  //  a revelada (🙈 → 👁) conta pela hora em que foi rolada
  const rev = P.golpes([Object.assign(r('d9', 99999999, 'dano'), { roladaEm: 1500 }), r('a1', 1000, 'atq')]);
  assert.deepEqual(j(rev.map(x => [x.id, x.dano && x.dano.id])), [['a1', 'd9']]);
});

// ── a rolagem da ficha leva o alvo (js/rolagens.js) ──
function rolagens(estado) {
  const pushed = [];
  const banco = { ref: () => ({ push: () => ({ key: 'k' + pushed.length, set: v => { pushed.push(j(v)); return Promise.resolve(); } }) }) };
  const window = { GA_esc: s => String(s ?? ''), GA_Mesa: { db: () => banco, aoMudar: fn => fn(Object.assign({ souMembro: false, escreve: true, mesaId: 's1', usuario: { uid: 'u1', displayName: 'Ana' } }, estado)) } };
  const ctx = vm.createContext({ window, console, firebase: { database: { ServerValue: { TIMESTAMP: { '.sv': 'timestamp' } } } }, document: { readyState: 'complete', documentElement: { classList: { toggle() {} } } } });
  vm.runInContext('Math.random = () => 0.5;', ctx);
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/rolagens.js'), 'utf8'), ctx, { filename: 'rolagens.js' });
  return { R: window.GA_Rolagens, pushed };
}

test('rolagem: o 🎯 com alvo leva o alvo, o total e o d20; sem alvo, nada muda', () => {
  const { R, pushed } = rolagens();
  const alvo = { l: 'l4', c: 'c3', n: 'Ogro' }, atq = { k: 'atq', a: 'Espada longa', i: 0, f: 'bh', fn: 'Bhardo', m: 19, x: 2, td: 'corte', ex: '' };
  R.rolarEPublicar('1d20+7', 'Bhardo · Espada longa → Ogro', { alvo, atq });
  assert.deepEqual(pushed[0].alvo, alvo);
  assert.deepEqual(pushed[0].atq, { k: 'atq', a: 'Espada longa', f: 'bh', fn: 'Bhardo', i: 0, t: 18, nat: 11, m: 19, x: 2, td: 'corte' }, 'o total e o d20 vão junto; extra vazio não');
  R.rolarEPublicar('2d6+4', 'dano', { alvo, atq: Object.assign({}, atq, { k: 'dano', ex: '1d6 Flamejante' }) });
  assert.equal(pushed[1].atq.k, 'dano');
  assert.equal(pushed[1].atq.t, 12);
  assert.equal(pushed[1].atq.nat, undefined, 'o dano não tem d20');
  assert.equal(pushed[1].atq.ex, '1d6 Flamejante');
  R.rolarEPublicar('1d20+7', 'sem alvo');
  assert.equal(pushed[2].alvo, undefined);
  assert.equal(pushed[2].atq, undefined);
  //  o que não presta não vai
  R.rolarEPublicar('1d20', 'x', { alvo: { l: 'a/b', n: 'x' }, atq });
  R.rolarEPublicar('1d20', 'x', { alvo, atq: Object.assign({}, atq, { k: 'cura' }) });
  assert.equal(pushed[3].alvo, undefined, 'linha com barra no id');
  assert.equal(pushed[4].alvo, undefined, 'tipo de rolagem inventado');
});

// ── a fila do mestre (js/ataques-alvo.js, com a tela de mentira) ──
function fila({ rolagens: rs = [], criaturas = [], combatentes = [], transmite = true, avisar = false, comCombates = true, alvos = null, oculta = null } = {}) {
  let ouvAlvos = null, ouvStorage = null;
  const ls = { 'grifosAlados.ataquesAvisar': avisar ? '1' : '0' }, aplicados = [], publicados = [], ocultas = [], h = {};
  let pronto = null;
  const corpo = { innerHTML: '', contains: () => false };
  const col = { filhos: [], appendChild(c) { this.filhos.push(c); c.parentNode = this; return c; } };
  const elemento = () => ({ parentNode: null, addEventListener() {}, remove() { if (this.parentNode) this.parentNode.filhos = this.parentNode.filhos.filter(x => x !== this); this.parentNode = null; } });
  const document = { readyState: 'loading', addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') pronto = fn; }, createElement: elemento, dispatchEvent() {}, activeElement: null };
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    GA_ColunaMesa: () => col,
    GA_Mesa: { db: () => ({ ref: c => ({ on: (ev, cb) => { if (/alvos$/.test(c)) { ouvAlvos = cb; cb({ val: () => j(alvos) }); } return cb; }, off() {} }) }), aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite, usuario: { uid: 'm' } }) },
    GA_Rolagens: { lista: () => j(rs), aoMudar() {}, publicar: e => { publicados.push(j(e)); return 'ok'; },
      rolarOculta: (expr, c, per) => { ocultas.push([expr, c, per]); return oculta ? Object.assign({ id: 'o1' }, oculta) : null; } },
    GA_Iniciativa: { combatentes: () => j(combatentes), aoMudar() {} },
    GA_Combates: comCombates ? { emCombate: () => j(criaturas), aplicar: (id, a) => { aplicados.push([id, j(a)]); return '−' + a.dano + ' PV de ' + a.tipoDano; }, aoMudar() {} } : undefined,
    GA_abrirModal: () => ({ isConnected: true, querySelector: s => (s === '[data-aa-corpo]' ? corpo : { classList: { add() {} } }), addEventListener: (t, fn) => { h[t] = fn; } }),
    addEventListener: (t, fn) => { if (t === 'storage') ouvStorage = fn; },
  };
  const ctx = vm.createContext({ window, document, console, CustomEvent: class { constructor(t) { this.type = t; } },
    localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } }, setTimeout: fn => { fn(); return 0; } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), ctx, { filename: 'ataques-alvo.js' });
  pronto();
  const selo = () => { const b = col.filhos.find(x => x.id === 'gaAtaquesAlvo'); return b ? ((b.innerHTML.match(/ga-lanc-selo">(\d+)/) || [])[1] || '0') : null; };
  return { A: window.GA_AtaquesAlvo, col, selo, tela: () => corpo.innerHTML, clicar: (aa, id) => h.click({ target: { closest: () => ({ dataset: { aa, id } }) } }),
    mapa: v => ouvAlvos({ val: () => j(v) }),
    storage: (key, newValue) => ouvStorage({ key, newValue }),
    digitar: (id, v) => h.input({ target: { dataset: { aaNum: id }, value: v } }),
    mudar: (dataset, extra) => h.change(Object.assign({ target: Object.assign({ dataset, matches: () => false }, extra) })), aplicados, publicados, ocultas, ls };
}
const agora = Date.now();
const GOBLIN = { id: 'c1', nome: 'Goblin 1', pv: { atual: 9, max: 9 }, defesaAlvo: 16, rdDist: [], ficha: { defesa: 16, defesas: 'redução de dano 5', tipo: 'Humanoide Pequeno' } };
const ALVO = { l: 'l2', c: 'c1', n: 'Goblin 1' };
const rol = (id, k, t, extra) => Object.assign({ id, uid: 'ana', autor: 'Ana', quando: agora - 1000 + (k === 'atq' ? 0 : 100), alvo: ALVO,
  atq: Object.assign({ k, a: 'Espada longa', i: 0, f: 'bh', fn: 'Bhardo', t, m: 19, x: 2, td: 'corte' }, k === 'atq' ? { nat: t - 7 } : {}) }, extra);

test('fila: o golpe chega, compara com a Defesa, tira a RD e aplica com um clique', () => {
  const F = fila({ rolagens: [rol('a1', 'atq', 18), rol('d1', 'dano', 12)], criaturas: [GOBLIN], combatentes: [{ id: 'l2', nome: 'Goblin 1', tipo: 'criatura', criaturaId: 'c1' }] });
  assert.equal(F.selo(), '1', 'o lançador da doca conta o golpe esperando');
  F.A.abrir();
  assert.match(F.tela(), /✔ acertou/);
  assert.match(F.tela(), /18 contra Defesa 16/);
  assert.match(F.tela(), /RD 5 = 7/);
  assert.match(F.tela(), /data-aa-num="a1" value="7"/, 'a sugestão: 12 − 5');
  F.clicar('aplicar', 'a1');
  assert.deepEqual(F.aplicados, [['c1', { dano: 7, tipoDano: 'corte', porQue: 'Espada longa de Bhardo', via: 'pelo ataque de Bhardo' }]]);
  assert.equal(F.selo(), '0', 'resolvido sai da conta');
  assert.match(F.tela(), /Resolvidos/);
  assert.match(F.tela(), /−7 PV de corte/);
  assert.deepEqual(F.publicados, [], 'sem o 📣 ligado, a mesa não fica sabendo');
  assert.ok(JSON.parse(F.ls['grifosAlados.ataquesFeitos']).s1.a1, 'o resolvido fica guardado (outra aba e o F5 sabem)');
});

test('fila: o número da caixa manda; o erro se dispensa e o 📣 conta à mesa só a palavra', () => {
  const F = fila({ rolagens: [rol('a1', 'atq', 18), rol('d1', 'dano', 12), rol('a2', 'atq', 12, { id: 'a2', quando: agora - 500 })], criaturas: [GOBLIN], avisar: true });
  F.A.abrir();
  assert.match(F.tela(), /✖ errou/);
  F.mudar({}, {}); // um change qualquer não quebra
  F.clicar('errou', 'a2');
  assert.deepEqual(F.publicados.map(p => p.criatura), ['🗡 Bhardo errou Goblin 1']);
  assert.equal(F.publicados[0].formula, '', 'sem números');
  assert.equal(F.selo(), '1');
  //  o mestre corrigiu o número antes de aplicar (e o Enter aplica)
  F.digitar('a1', '3');
  F.clicar('aplicar', 'a1');
  assert.equal(F.aplicados[0][1].dano, 3);
  assert.deepEqual(F.publicados.map(p => p.criatura), ['🗡 Bhardo errou Goblin 1', '🗡 Bhardo acertou Goblin 1']);
  assert.equal(F.selo(), null, 'sem luta e sem golpe esperando, a aba sai da doca');
});

test('fila: só para quem manda e tem o Painel de combate; sem luta e sem golpe, nada de aba', () => {
  assert.equal(fila({ rolagens: [rol('a1', 'atq', 18)], transmite: false }).selo(), null, 'jogador não tem a fila');
  assert.equal(fila({ rolagens: [rol('a1', 'atq', 18)], comCombates: false }).selo(), null, 'página sem o Painel de combate');
  assert.equal(fila({}).selo(), null, 'sem luta e sem golpe');
  assert.equal(fila({ combatentes: [{ id: 'l2', nome: 'Goblin 1', tipo: 'criatura', criaturaId: 'c1' }] }).selo(), '0', 'com luta, a aba existe vazia');
  //  golpe velho (de outra sessão) não é da luta de agora
  assert.equal(fila({ rolagens: [rol('a1', 'atq', 18, { quando: agora - 4 * 3600 * 1000 })] }).selo(), null);
});

test('fila: avisos — crítico, criatura fora do Painel, imune a críticos, arma mágica', () => {
  const imune = Object.assign({}, GOBLIN, { ficha: { defesa: 16, defesas: 'imunidade a acertos críticos; redução de dano 10/mágico', tipo: '' } });
  let F = fila({ rolagens: [rol('a1', 'atq', 27), rol('d1', 'crit', 20, { atq: { k: 'crit', a: 'Espada longa', i: 0, f: 'bh', fn: 'Bhardo', t: 20, x: 2, td: 'corte' } })], criaturas: [imune] });
  F.A.abrir();
  assert.match(F.tela(), /💥 crítico/, 'nat 20 na margem 19');
  assert.match(F.tela(), /imune a acertos críticos/);
  assert.match(F.tela(), /✨ arma mágica/, 'a RD /mágico pergunta se a arma é mágica');
  assert.match(F.tela(), /value="10"/);
  F.mudar({ aaMagico: 'a1' }, { checked: true });
  assert.match(F.tela(), /value="20"/, 'arma mágica: a RD não vale');
  F = fila({ rolagens: [rol('a1', 'atq', 18), rol('d1', 'dano', 12)], criaturas: [] });
  F.A.abrir();
  assert.match(F.tela(), /não está na luta do Painel de combate/);
  assert.doesNotMatch(F.tela(), /data-aa="aplicar"/, 'sem a criatura, não há o que aplicar');
});

test('escolha: o alvo de cada ficha — à mão, pelo mapa (só o novo), e some quando a criatura cai', () => {
  const comb = [{ id: 'l2', nome: 'Goblin 1', tipo: 'criatura', criaturaId: 'c1' }, { id: 'l3', nome: 'Ogro', tipo: 'criatura', criaturaId: 'c3' },
    { id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh' }, { id: 'l9', nome: 'Caído', tipo: 'criatura', criaturaId: 'c9', morto: true }];
  const F = fila({ combatentes: comb, transmite: false });
  assert.deepEqual(F.A.opcoes().map(l => l.id), ['l2', 'l3'], 'só criaturas de pé');
  assert.equal(F.A.alvoDe('bh'), null);
  F.A.escolher('bh', 'l3');
  assert.deepEqual(j(F.A.alvoDe('bh')), { l: 'l3', c: 'c3', n: 'Ogro', ow: false });
  F.A.escolher('bh', 'l9');
  assert.equal(F.A.alvoDe('bh'), null, 'quem caiu não é alvo');
  F.A.escolher('bh', '');
  assert.equal(F.A.alvoDe('bh'), null);
  assert.ok(JSON.parse(F.ls['grifosAlados.alvos']).e, 'a escolha fica guardada (o F5 não perde)');

  //  🦉 o token selecionado no mapa (a ponte do mestre grava em alvos/<ficha>)
  const M = fila({ combatentes: comb, transmite: false, alvos: { bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 5 } } });
  assert.deepEqual(j(M.A.alvoDe('bh')), { l: 'l3', c: 'c3', n: 'Ogro', ow: true });
  M.A.escolher('bh', 'l2');
  M.mapa({ bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 5 }, outra: { l: 'l2', c: 'c1', n: 'Goblin 1', em: 7 } });
  assert.equal(M.A.alvoDe('bh').l, 'l2', 'o mesmo clique de antes não desfaz a escolha à mão');
  assert.equal(M.A.alvoDe('outra').l, 'l2');
  M.mapa({ bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 9 } });
  assert.deepEqual(j(M.A.alvoDe('bh')), { l: 'l3', c: 'c3', n: 'Ogro', ow: true }, 'clicou de novo no mapa: vale o mapa');
  //  o F5: o que já se viu do mapa não volta por cima da escolha à mão
  M.A.escolher('bh', 'l2');
  const ls = M.ls['grifosAlados.alvos'];
  assert.equal(JSON.parse(ls).v.bh, 'l3@9');
});

test('escolha: a outra aba do navegador escolheu — esta acompanha e não grava a velha por cima', () => {
  const comb = [{ id: 'l2', nome: 'Goblin 1', tipo: 'criatura', criaturaId: 'c1' }, { id: 'l3', nome: 'Ogro', tipo: 'criatura', criaturaId: 'c3' }];
  const F = fila({ combatentes: comb, transmite: false });
  F.A.escolher('bh', 'l2');
  //  a outra aba trocou a da bh para o Ogro e escolheu para uma ficha nova
  const em = Date.now();
  F.storage('grifosAlados.alvos', JSON.stringify({ e: { bh: { l: 'l3', em, ow: false }, zz: { l: 'l2', em, ow: false } }, v: { bh: 'l3@9' } }));
  assert.equal(F.A.alvoDe('bh').l, 'l3', 'vale a escolha da outra aba');
  assert.equal(F.A.alvoDe('zz').l, 'l2');
  //  esta aba escolhe para outra ficha: a gravação leva junto o que a outra fez
  F.A.escolher('yy', 'l3');
  const g = JSON.parse(F.ls['grifosAlados.alvos']);
  assert.equal(g.e.bh.l, 'l3', 'não voltou a escolha velha');
  assert.equal(g.e.zz.l, 'l2');
  assert.equal(g.v.bh, 'l3@9', 'o que já se viu do mapa também acompanha');
  //  o armazenamento limpo (newValue null) limpa a escolha
  F.storage('grifosAlados.alvos', null);
  assert.equal(F.A.alvoDe('bh'), null);
});

// ── 🗡 ideia 24: o dano extra com o tipo dele ─────────────────────────
test('contas (ideia 24): o dano em partes — imunidade, vulnerabilidade, redução do tipo e RD do golpe', () => {
  const P = puro();
  const d = txt => P.lerDefesas(txt, [], 'Humanoide');
  const partes = [{ t: 10, td: 'corte' }, { t: 4, td: 'fogo' }];
  //  RD comum: vale contra o golpe (as duas partes juntas)
  let r = P.danoPartes(partes, d('redução de dano 5'));
  assert.equal(r.v, 9);
  assert.equal(r.passos[0], '10 corte + 4 fogo');
  //  imune ao fogo do extra; a redução de corte só come o corte
  r = P.danoPartes(partes, d('imunidade a fogo; redução de corte 5'));
  assert.equal(r.v, 5);
  assert.ok(r.passos.some(p => /imune a fogo/.test(p)));
  //  vulnerável a fogo: +50% só na parte de fogo, para baixo
  r = P.danoPartes(partes, d('vulnerabilidade a fogo'));
  assert.equal(r.v, 16);
  //  RD com barra: não vale contra o tipo da barra (o fogo passa inteiro)
  r = P.danoPartes([{ t: 3, td: 'corte' }, { t: 6, td: 'fogo' }], d('RD 5/fogo'));
  assert.equal(r.v, 6, 'a RD só tem os 3 de corte para comer');
  assert.ok(r.passos.some(p => /só 3/.test(p)));
  //  /mágico com a caixinha ✨: a RD inteira não vale
  assert.equal(P.danoPartes(partes, d('RD 10/mágico'), { magico: true }).v, 14);
  assert.equal(P.danoPartes(partes, d('RD 10/mágico')).v, 4);
  //  veneno é perda de PV: RD não reduz; imunidade a veneno anula
  r = P.danoPartes([{ t: 8, td: 'corte' }, { t: 2, td: 'veneno' }], d('redução de dano 5'));
  assert.equal(r.v, 5);
  r = P.danoPartes([{ t: 8, td: 'corte' }, { t: 2, td: 'veneno' }], d('redução de dano 5; imunidade a veneno'));
  assert.equal(r.v, 3);
  //  tudo imune: o recado é "imune"
  assert.equal(P.danoPartes([{ t: 6, td: 'fogo' }, { t: 2, td: 'fogo' }], d('imunidade a fogo')).imune, true);
  assert.equal(P.tiposDasPartes([{ t: 1, td: 'Corte' }, { t: 2, td: 'fogo' }, { t: 3, td: 'fogo' }, { t: 1, td: 'veneno' }]), 'corte + fogo + veneno');
});

test('rolagem (ideia 24): o dano em partes rola pedaço a pedaço; o total é a soma e cada parte leva o tipo', () => {
  const { R, pushed } = rolagens();
  const alvo = { l: 'l4', c: 'c3', n: 'Ogro' };
  const atq = { k: 'dano', a: 'Espada longa', i: 0, f: 'bh', fn: 'Bhardo', m: 19, x: 2, td: 'corte' };
  //  Math.random 0,5: d8 = 5, d6 = 4
  const r = R.rolarEPublicar('1d8+3+1d6+2', 'dano', { alvo, atq, partes: [{ e: '1d8+3', td: 'corte' }, { e: '+1d6', td: 'fogo' }, { e: '+2', td: 'veneno' }] });
  assert.equal(r.total, 14);
  assert.equal(pushed[0].atq.t, 14);
  assert.deepEqual(j(pushed[0].atq.p), [{ t: 8, td: 'corte' }, { t: 4, td: 'fogo' }, { t: 2, td: 'veneno' }]);
  assert.match(pushed[0].formula, /^1d8 \(5\) \+ 3 \+ 1d6 \(4\) \+ 2 = <strong>14<\/strong>$/);
  //  sem alvo, as partes não mudam nada: rola a expressão de sempre
  R.rolarEPublicar('1d8+3+1d6', 'dano', { partes: [{ e: '1d8+3', td: 'corte' }, { e: '+1d6', td: 'fogo' }] });
  assert.equal(pushed[1].atq, undefined);
  //  uma parte só não é "partes"
  R.rolarEPublicar('1d8+3', 'dano', { alvo, atq, partes: [{ e: '1d8+3', td: 'corte' }] });
  assert.equal(pushed[2].atq.p, undefined);
});

test('fila (ideia 24): o golpe com partes mostra cada tipo e aplica o que sobra', () => {
  const IMUNE = Object.assign({}, GOBLIN, { ficha: Object.assign({}, GOBLIN.ficha, { defesas: 'imunidade a fogo; redução de dano 5' }) });
  const F = fila({ rolagens: [rol('r1', 'atq', 20), rol('r2', 'dano', 14, { atq: { k: 'dano', a: 'Espada longa', i: 0, f: 'bh', fn: 'Bhardo', t: 14, td: 'corte', ex: '1d6 Flamejante',
    p: [{ t: 10, td: 'corte' }, { t: 4, td: 'fogo' }] } })], criaturas: [IMUNE] });
  F.A.abrir();
  const t = F.tela();
  assert.match(t, /10 corte \+ 4 fogo/);
  assert.match(t, /imune a fogo/);
  assert.doesNotMatch(t, /acerte o número/, 'com as partes, o extra não vem misturado');
  F.clicar('aplicar', 'r1');
  assert.equal(F.aplicados[0][1].dano, 5, '10 de corte − RD 5; o fogo não passa');
  assert.equal(F.aplicados[0][1].tipoDano, 'corte + fogo');
});

test('contas (ideia 22): o golpe do melhor amigo não se mistura com o do dono', () => {
  const P = puro();
  const base = (id, k, q, quando) => ({ id, uid: 'ana', quando, alvo: { l: 'l2', c: 'c1', n: 'Goblin 1' },
    atq: Object.assign({ k, a: k === 'atq' ? 'Mordida' : 'Mordida', i: 0, f: 'bh', fn: q ? 'Rex (Bhardo)' : 'Bhardo', t: 12 }, q ? { q } : {}) });
  const g = j(P.golpes([base('r1', 'atq', '', 1), base('r2', 'atq', 'am0', 2), base('r3', 'dano', 'am0', 3), base('r4', 'dano', '', 4)]));
  assert.equal(g.length, 2, 'dois golpes: o do dono e o do amigo');
  const dono = g.find(x => x.id === 'r1'), amigo = g.find(x => x.id === 'r2');
  assert.equal(dono.dano.id, 'r4');
  assert.equal(amigo.dano.id, 'r3');
});

// ── 🔮 ideia 23: a magia de um alvo só ───────────────────────────────
const MAGIA = (id, extra) => ({ id, uid: 'ana', autor: 'Ana', quando: agora - 500, alvo: ALVO,
  atq: Object.assign({ k: 'mag', a: 'Toque Chocante', i: 2, q: 'mag', f: 'bh', fn: 'Bhardo', t: 12, td: 'eletricidade', rs: 'fort', ef: 'metade', cd: 15 }, extra) });
const GOB_RES = Object.assign({}, GOBLIN, { resist: { fortitude: 6, reflexos: 3, vontade: 1 } });

test('fila (ideia 23): a magia pede a Fortitude da criatura; passou = metade, para baixo, antes da RD', () => {
  const F = fila({ rolagens: [MAGIA('m1')], criaturas: [GOB_RES], oculta: { total: 21, natural: 15 } });
  F.A.abrir();
  let t = F.tela();
  assert.match(t, /Fortitude<\/b> CD 15 · reduz à metade/);
  assert.match(t, /🎲 Fortitude \+6/, 'o bônus da criatura, do Painel');
  assert.match(t, /aa-golpe--mag/);
  assert.match(t, /value="7"/, 'sem decidir: o dano inteiro (12 − RD 5)');
  F.clicar('res-passou', 'm1');
  assert.match(F.tela(), /value="1"/, 'passou: 12 → 6, − RD 5 = 1');
  assert.match(F.tela(), /passou: metade = 6/);
  F.clicar('res-falhou', 'm1');
  assert.match(F.tela(), /value="7"/);
  //  o 🎲 rola escondido (só o mestre vê) e decide sozinho
  F.clicar('res-rolar', 'm1');
  assert.deepEqual(F.ocultas[0].slice(0, 1), ['1d20+6']);
  assert.match(F.ocultas[0][1], /Goblin 1 · Fortitude contra Toque Chocante \(CD 15\)/);
  t = F.tela();
  assert.match(t, /✔ passou<\/b> <span class="aa-det">21 \(d20 = 15\)/);
  F.clicar('aplicar', 'm1');
  assert.equal(F.aplicados[0][1].dano, 1);
  assert.equal(F.aplicados[0][1].tipoDano, 'eletricidade');
});

test('fila (ideia 23): 1 natural falha sempre; "anula" que passou não tira nada; sem bônus, só passou/falhou', () => {
  const F = fila({ rolagens: [MAGIA('m1', { ef: 'anula', rs: 'von', cd: 2 })], criaturas: [GOB_RES], oculta: { total: 2, natural: 1 } });
  F.A.abrir();
  F.clicar('res-rolar', 'm1');
  assert.match(F.tela(), /✖ falhou/, 'o 1 natural falha mesmo batendo a CD');
  F.clicar('res-passou', 'm1');
  assert.match(F.tela(), /value="0"/);
  F.clicar('aplicar', 'm1');
  assert.equal(F.aplicados.length, 0, 'nada a aplicar');
  assert.match(F.tela(), /nenhum dano \(resistiu\)/);
  //  a criatura sem o número de Vontade: sem o 🎲, os botões à mão continuam
  const G = fila({ rolagens: [MAGIA('m2', { rs: 'von' })], criaturas: [GOBLIN] });
  G.A.abrir();
  assert.doesNotMatch(G.tela(), /🎲 Vontade/);
  assert.match(G.tela(), /data-aa="res-passou"/);
  //  magia sem resistência: o dano é inteiro, sem botões
  const H = fila({ rolagens: [MAGIA('m3', { rs: undefined, ef: undefined })], criaturas: [GOB_RES] });
  H.A.abrir();
  assert.match(H.tela(), /sem teste de resistência/);
  assert.doesNotMatch(H.tela(), /res-passou/);
});

// ═══ 09/12/2026, IDEIA 21: A COBERTURA QUE O MAPA MEDIU ═════════════
test('contas (ideia 21): a cobertura leve soma +5 na Defesa e o veredito diz de onde veio', () => {
  const P = puro();
  assert.deepEqual(j(P.defesaComCobertura(16, 'l')), { def: 21, nota: '16 + 5 de cobertura leve' });
  assert.deepEqual(j(P.defesaComCobertura(16, 't')), { def: 16, nota: '' }, 'a total não muda o número (vira aviso)');
  assert.deepEqual(j(P.defesaComCobertura(16, '')), { def: 16, nota: '' });
  assert.deepEqual(j(P.defesaComCobertura(null, 'l')), { def: null, nota: '' }, 'sem Defesa no card, nada a somar');
  assert.equal(P.veredito(20, 13, 20, 21, '16 + 5 de cobertura leve').txt, '20 contra Defesa 21 (16 + 5 de cobertura leve)');
  assert.equal(P.veredito(19, 12, 20, 21, '16 + 5 de cobertura leve').k, 'erro', '19 acertaria sem a cobertura');
  assert.equal(P.veredito(18, 11, 20, 16).txt, '18 contra Defesa 16', 'sem nota, como antes');
});
test('rolagem (ideia 21): a cobertura vai junto do alvo (só l ou t)', () => {
  const { R, pushed } = rolagens();
  const atq = { k: 'atq', a: 'Arco curto', i: 0, f: 'bh', fn: 'Bhardo', m: 20, x: 3, td: 'perfuração', ex: '' };
  R.rolarEPublicar('1d20+5', 'x', { alvo: { l: 'l4', c: 'c3', n: 'Ogro', cob: 'l' }, atq });
  R.rolarEPublicar('1d20+5', 'x', { alvo: { l: 'l4', c: 'c3', n: 'Ogro', cob: 'muita' }, atq });
  assert.equal(pushed[0].alvo.cob, 'l');
  assert.equal(pushed[1].alvo.cob, undefined, 'valor estranho não vai');
});
test('fila (ideia 21): o 🎯 com cobertura leve enfrenta a Defesa +5; a total vira aviso', () => {
  const comCob = cob => Object.assign({}, ALVO, { cob });
  let F = fila({ rolagens: [rol('a1', 'atq', 22, { alvo: comCob('l') }), rol('d1', 'dano', 12, { alvo: comCob('l') })], criaturas: [GOBLIN] });
  F.A.abrir();
  assert.match(F.tela(), /✔ acertou/);
  assert.match(F.tela(), /22 contra Defesa 21 \(16 \+ 5 de cobertura leve\)/);
  F = fila({ rolagens: [rol('a1', 'atq', 18, { alvo: comCob('l') })], criaturas: [GOBLIN] });
  F.A.abrir();
  assert.match(F.tela(), /✖ errou/, '18 acertaria a Defesa 16; com a cobertura, não');
  F = fila({ rolagens: [rol('a1', 'atq', 18, { alvo: comCob('t') })], criaturas: [GOBLIN] });
  F.A.abrir();
  assert.match(F.tela(), /Cobertura total pelo mapa/);
  assert.match(F.tela(), /18 contra Defesa 16/, 'a total não mexe no número');
});
test('escolha (ideia 21): a cobertura do mapa acompanha a MESMA criatura — e some quando o mapa tira', () => {
  const comb = [{ id: 'l2', nome: 'Goblin 1', tipo: 'criatura', criaturaId: 'c1' }, { id: 'l3', nome: 'Ogro', tipo: 'criatura', criaturaId: 'c3' }];
  const M = fila({ combatentes: comb, transmite: false, alvos: { bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 5, cob: 'l' } } });
  assert.deepEqual(j(M.A.alvoDe('bh')), { l: 'l3', c: 'c3', n: 'Ogro', ow: true, cob: 'l' });
  M.A.escolher('bh', 'l2');
  assert.equal(M.A.alvoDe('bh').cob, undefined, 'outra criatura à mão: a cobertura medida era contra o Ogro');
  M.A.escolher('bh', 'l3');
  assert.equal(M.A.alvoDe('bh').cob, 'l', 'o Ogro de novo, à mão: a medida vale');
  M.mapa({ bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 5, cob: 't' } });
  assert.equal(M.A.alvoDe('bh').cob, 't', 'alguém andou: só a cobertura mudou');
  assert.equal(M.A.alvoDe('bh').ow, false, 'e a escolha à mão continua sendo à mão (o mesmo `em`)');
  M.mapa({ bh: { l: 'l3', c: 'c3', n: 'Ogro', em: 5 } });
  assert.equal(M.A.alvoDe('bh').cob, undefined);
  M.mapa({});
  assert.equal(M.A.alvoDe('bh').cob, undefined);
});
test('fila (ideia 21): na magia de um alvo, a parede do mapa é linha de efeito (p. 225), não cobertura', () => {
  const r = MAGIA('m1'); r.alvo = Object.assign({}, ALVO, { cob: 't' });
  const F = fila({ rolagens: [r], criaturas: [GOB_RES], oculta: { total: 21, natural: 15 } });
  F.A.abrir();
  assert.match(F.tela(), /sem linha de efeito, a magia não chegava \(p\. 225\)/);
  assert.doesNotMatch(F.tela(), /não podia ser atacado/);
  const r2 = MAGIA('m2'); r2.alvo = Object.assign({}, ALVO, { cob: 'l' });
  const G = fila({ rolagens: [r2], criaturas: [GOB_RES], oculta: { total: 21, natural: 15 } });
  G.A.abrir();
  assert.doesNotMatch(G.tela(), /🧱/, 'a leve não muda a magia (não há Defesa)');
});

// ── 09/12/2026: consertos da revisão ─────────────────────────────────
test('contas: veneno ou perda de PV num dano de um tipo só não leva RD; a imunidade a veneno zera', () => {
  const P = puro();
  const d = P.lerDefesas('redução de dano 5');
  assert.equal(P.danoUm(12, 'veneno', d).v, 12, 'veneno: nenhuma RD reduz');
  assert.equal(P.danoUm(12, 'perda de PV', d).v, 12);
  assert.equal(P.danoUm(12, 'fogo', d).v, 7, 'o resto: a conta de sempre');
  const imune = P.lerDefesas('imunidade a venenos, redução de dano 5');
  const r = P.danoUm(12, 'veneno', imune);
  assert.equal(r.v, 0);
  assert.equal(r.imune, true);
  assert.equal(P.danoUm(9, 'veneno', null).v, 9, 'sem a ficha da criatura: o número cru');
});
test('contas: a parte NEGATIVA do dano desconta das outras (a soma bate com o 🎲)', () => {
  const P = puro();
  const r = P.danoPartes([{ t: -2, td: 'corte' }, { t: 4, td: 'fogo' }], P.lerDefesas(''));
  assert.equal(r.v, 2, '−2 de corte + 4 de fogo = 2, não 4');
  assert.match(r.passos.join(' · '), /a parte negativa desconta das outras: 0 corte \+ 2 fogo/);
  assert.equal(P.danoPartes([{ t: -5, td: 'corte' }, { t: 3, td: 'fogo' }], null).v, 0, 'nunca abaixo de zero');
});
test('fila (revisão 09/12): o 📣 da magia resistida não diz só "atingiu"; magia de veneno não leva RD', () => {
  const F = fila({ rolagens: [MAGIA('m1', { ef: 'anula', rs: 'von' }), MAGIA('m2', { quando: agora - 400, ef: 'metade' })], criaturas: [GOB_RES], avisar: true });
  F.A.abrir();
  F.clicar('res-passou', 'm1'); F.clicar('aplicar', 'm1');
  F.clicar('res-passou', 'm2'); F.clicar('aplicar', 'm2');
  assert.deepEqual(F.publicados.map(p => p.criatura), ['🗡 Bhardo não afetou Goblin 1 (resistiu)', '🗡 Bhardo atingiu Goblin 1, que resistiu em parte']);
  //  veneno numa magia de um alvo só: 12 inteiros, a RD 5 do Goblin não reduz
  const V = fila({ rolagens: [MAGIA('m3', { td: 'veneno', rs: undefined, ef: undefined })], criaturas: [GOB_RES] });
  V.A.abrir();
  assert.match(V.tela(), /data-aa-num="m3" value="12"/);
  assert.match(V.tela(), /veneno: nenhuma RD reduz/);
  const imune = Object.assign({}, GOB_RES, { ficha: Object.assign({}, GOB_RES.ficha, { defesas: 'imunidade a venenos; redução de dano 5' }) });
  const W = fila({ rolagens: [MAGIA('m4', { td: 'veneno', rs: undefined, ef: undefined })], criaturas: [imune] });
  W.A.abrir();
  assert.match(W.tela(), /data-aa-num="m4" value="0"/, 'imune a veneno: nada');
});
