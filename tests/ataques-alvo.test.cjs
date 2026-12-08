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
function fila({ rolagens: rs = [], criaturas = [], combatentes = [], transmite = true, avisar = false, comCombates = true, alvos = null } = {}) {
  let ouvAlvos = null, ouvStorage = null;
  const ls = { 'grifosAlados.ataquesAvisar': avisar ? '1' : '0' }, aplicados = [], publicados = [], h = {};
  let pronto = null;
  const corpo = { innerHTML: '', contains: () => false };
  const col = { filhos: [], appendChild(c) { this.filhos.push(c); c.parentNode = this; return c; } };
  const elemento = () => ({ parentNode: null, addEventListener() {}, remove() { if (this.parentNode) this.parentNode.filhos = this.parentNode.filhos.filter(x => x !== this); this.parentNode = null; } });
  const document = { readyState: 'loading', addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') pronto = fn; }, createElement: elemento, dispatchEvent() {}, activeElement: null };
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    GA_ColunaMesa: () => col,
    GA_Mesa: { db: () => ({ ref: c => ({ on: (ev, cb) => { if (/alvos$/.test(c)) { ouvAlvos = cb; cb({ val: () => j(alvos) }); } return cb; }, off() {} }) }), aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite, usuario: { uid: 'm' } }) },
    GA_Rolagens: { lista: () => j(rs), aoMudar() {}, publicar: e => { publicados.push(j(e)); return 'ok'; } },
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
    mudar: (dataset, extra) => h.change(Object.assign({ target: Object.assign({ dataset, matches: () => false }, extra) })), aplicados, publicados, ls };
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
