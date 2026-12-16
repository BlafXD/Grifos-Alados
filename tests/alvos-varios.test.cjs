// 🗡 O alvo que chega ao mestre (15/12/2026, ideia 53). Pedido dele: o
// jogador escolhe a criatura e o mestre recebe o ataque e o dano para só
// confirmar. O 🎯 e o dano do cartão já iam com o alvo (ideia 1); o dano
// rolado pelo 🌀 painel do turno ia SEM ele, e a fila do mestre ficava
// esperando o dano para sempre.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente(alvo) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rolagens = [], modal = { h: {} };
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; },
    GA_Dados: { avaliar: () => ({ total: 9, detalhe: '9' }) },
    GA_RegrasMesa: { vale: () => false },
    GA_Rolagens: { rolarEPublicar: (expr, rotulo, extra) => { rolagens.push({ expr, rotulo, extra: j(extra || null) }); return { total: 9, detalhe: '[9]' }; } },
    GA_abrirModal: () => ({ isConnected: true, querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, fn) => { modal.h[t] = fn; } }),
    GA_AtaquesAlvo: { alvoDe: () => (alvo ? Object.assign({ ow: false }, alvo) : null), opcoes: () => (alvo ? [{ id: alvo.l, nome: alvo.n }] : []), escolher() {} },
    removeEventListener() {} };
  //  (16/12/2026, ideia 58) a listinha de alvos é um popover filho do <body>
  const el = () => ({ innerHTML: '', style: {}, hidden: false, querySelector: () => null, querySelectorAll: () => [], firstElementChild: null,
    setAttribute() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0, width: 0, height: 0 }), contains: () => false, focus() {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null,
    createElement: el, body: { appendChild() {}, contains: () => true } },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'magias-efeitos-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { extraAlvoMagia, blocoAlvo, setaAlvo, lancarNaFila, cdDaMagia, escolherDaLista, listaAberta: () => _alvoCfg }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, w: window, rolagens, modal };
}
const GOB = { l: 'l2', c: 'c1', n: 'Goblin 1' };
function ficha(alvo, extra) {
  const h = ambiente(alvo);
  h.api.criarEabrir(Object.assign({ id: 'bh', nome: 'Bhardo', classes: [{ classe: 'guerreiro', nivel: 5 }], atributos: { for: 4, des: 1, con: 2 },
    ataques: [{ nome: 'Espada longa', pericia: 'luta', critico: '19', dano: '1d8+4', tipo: 'corte' }],
    magias: [{ mid: 'toque-chocante', nome: 'Toque Chocante', circulo: 1 }] }, extra));
  const f = h.api.minhasFichas()[0];
  //  o 🌀 painel do turno, aberto como o botão do cartão Vida & Mana abre
  const clicar = (acao, dataset) => h.modal.h.click({ target: { closest: s => (s === '[data-acao]' ? { dataset: Object.assign({ acao }, dataset), closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), contains: () => false } : null) } });
  return Object.assign(h, { f, clicar, abrirTurno: () => h.api.avisoTurno(f.id, 1) });
}

test('🌀 o dano e o crítico rolados no painel do turno levam o alvo, como os do cartão', () => {
  const h = ficha(GOB);
  assert.notEqual(h.abrirTurno(), false, 'o painel abriu');
  h.clicar('turno-dano', { i: '0' });
  h.clicar('turno-crit', { i: '0' });
  assert.equal(h.rolagens.length, 2);
  const [dano, crit] = h.rolagens;
  assert.deepEqual(dano.extra.alvo, GOB, 'o dano vai com o alvo: a fila do mestre junta com o 🎯');
  assert.equal(dano.extra.atq.k, 'dano');
  assert.equal(dano.extra.atq.a, 'Espada longa');
  assert.match(dano.rotulo, /dano de Espada longa → Goblin 1/);
  assert.equal(crit.extra.atq.k, 'crit');
  assert.equal(crit.extra.atq.x, 2, 'o multiplicador vai junto');
  assert.match(crit.rotulo, /CRÍTICO ×2 de Espada longa → Goblin 1/);
});

test('🌀 sem alvo escolhido, o painel do turno rola como sempre (nada vai à fila)', () => {
  const h = ficha(null);
  h.abrirTurno();
  h.clicar('turno-dano', { i: '0' });
  assert.equal(h.rolagens.length, 1);
  assert.equal(h.rolagens[0].extra, null);
  assert.match(h.rolagens[0].rotulo, /dano de Espada longa$/);
});

test('🌀 a magia de um alvo rolada no painel do turno também leva o alvo, a resistência e a CD', () => {
  const h = ficha(GOB);
  h.abrirTurno();
  h.clicar('turno-magia-rolar', { i: '0', b: '0' });
  //  (16/12/2026, ideia 58) a listinha pergunta antes, com o alvo de agora marcado
  assert.equal(h.rolagens.length, 0, 'nada rola antes da escolha');
  assert.deepEqual(j(h.t.listaAberta().sel), ['l2']);
  h.t.escolherDaLista(['l2']);
  const r = h.rolagens[0];
  assert.deepEqual(r.extra.alvo, GOB);
  assert.equal(r.extra.atq.k, 'mag');
  assert.equal(r.extra.atq.rs, 'fort');
  assert.match(r.rotulo, /Toque Chocante.*→ Goblin 1/);
});

// ── 🎯 a magia em várias criaturas e a sem dano que pede teste (ideia 53) ──
const raiz = path.join(__dirname, '..');
function puro() {
  const window = {};
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), vm.createContext({ window, console }));
  return window.GA_AtaquesAlvo._puro;
}
const BOLA = { id: 'm1', uid: 'ana', autor: 'Ana', quando: 1000,
  alvo: { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2', l3: 'l3', n3: 'Lobo' },
  atq: { k: 'mag', a: 'Bola de Fogo', f: 'bh', fn: 'Bhardo', t: 20, rs: 'ref', ef: 'metade', cd: 15, td: 'fogo' } };

test('🎯 a magia em várias criaturas vira um golpe por criatura, todos com o mesmo dano', () => {
  const P = puro();
  assert.deepEqual(j(P.alvosDaLinha(BOLA.alvo)), [{ l: 'l1', n: 'Goblin 1', c: 'c1' }, { l: 'l2', n: 'Goblin 2', c: 'c2' }, { l: 'l3', n: 'Lobo' }]);
  const g = P.golpes([BOLA]);
  assert.deepEqual(j(g.map(x => x.id)), ['m1', 'm1~2', 'm1~3']);
  assert.deepEqual(j(g.map(x => x.alvo.n)), ['Goblin 1', 'Goblin 2', 'Lobo']);
  assert.ok(g.every(x => x.dano.atq.t === 20 && x.grupo === 'm1' && x.nGrupo === 3 && !x.atq));
  assert.equal(P.golpes([Object.assign({}, BOLA, { alvo: { l: 'l1', c: 'c1', n: 'Goblin 1' } })]).length, 1, 'a de um alvo segue sozinha');
  //  (16/12/2026) o dano com vários alvos também se abre: é o do ataque em área
  //  (a Erupção Elemental, o Amplo), um golpe por criatura
  assert.equal(P.golpes([Object.assign({}, BOLA, { atq: Object.assign({}, BOLA.atq, { k: 'dano' }) })]).length, 3, 'o dano em área também se abre');
});

function rolagens() {
  const pushed = [];
  const banco = { ref: () => ({ push: () => ({ key: 'k' + pushed.length, set: v => { pushed.push(j(v)); return Promise.resolve(); } }) }) };
  const window = { GA_esc: s => String(s ?? ''), GA_Mesa: { db: () => banco, aoMudar: fn => fn({ souMembro: false, escreve: true, mesaId: 's1', usuario: { uid: 'u1', displayName: 'Ana' } }) } };
  const ctx = vm.createContext({ window, console, firebase: { database: { ServerValue: { TIMESTAMP: { '.sv': 'timestamp' } } } }, document: { readyState: 'complete', documentElement: { classList: { toggle() {} } } } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/rolagens.js'), 'utf8'), ctx, { filename: 'rolagens.js' });
  return { R: window.GA_Rolagens, pushed };
}

test('rolagem: a magia leva até 12 alvos (sem regra nova no banco) e o «sem dano» com a condição', () => {
  const { R, pushed } = rolagens();
  const alvo = { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2', l3: 'l/3', n3: 'Ruim', l4: 'l4', n4: 'Depois do ruim' };
  const atq = { k: 'mag', a: 'Teia', f: 'bh', fn: 'Bhardo', sd: 1, rs: 'ref', ef: 'anula', cd: 14, co: 'Enredado' };
  R.publicar({ criatura: 'x', tipo: 'chat', alvo, atq });
  assert.deepEqual(pushed[0].alvo, { l: 'l1', n: 'Goblin 1', c: 'c1', l2: 'l2', n2: 'Goblin 2', c2: 'c2' }, 'para no primeiro id que não presta');
  assert.equal(pushed[0].atq.sd, 1);
  assert.equal(pushed[0].atq.co, 'Enredado');
  const muitos = { l: 'a1', n: 'A1' };
  for (let k = 2; k <= 14; k++) { muitos['l' + k] = 'a' + k; muitos['n' + k] = 'A' + k; }
  R.publicar({ criatura: 'x', tipo: 'chat', alvo: muitos, atq });
  assert.equal(pushed[1].alvo.l12, 'a12');
  assert.equal(pushed[1].alvo.l13, undefined, 'no máximo 12');
  //  cada campo do alvo é uma chave curta: a regra `alvo/$k` (texto até 80) já aceita
  assert.ok(Object.values(pushed[1].alvo).every(v => typeof v === 'string' && v.length <= 80));
  R.publicar({ criatura: 'x', tipo: 'chat', alvo, atq: { k: 'dano', a: 'Espada', sd: 1, co: 'Caído' } });
  assert.equal(pushed[2].atq.sd, undefined, 'fora da magia, nada de sd');
  assert.equal(pushed[2].atq.co, undefined);
});

// a fila do mestre, com a tela de mentira
function fila({ rolagens: rs = [], criaturas = [], oculta = [], abrir = null, outroModal = false } = {}) {
  let ouvRol = null, abertas = 0, pronto = null;
  const ls = { 'grifosAlados.ataquesAvisar': '0' }, aplicados = [], ocultas = [], h = {};
  if (abrir != null) ls['grifosAlados.ataquesAbrir'] = abrir;
  const corpo = { innerHTML: '', contains: () => false };
  const col = { filhos: [], appendChild(c) { this.filhos.push(c); c.parentNode = this; return c; } };
  const elemento = () => ({ parentNode: null, addEventListener() {}, remove() { if (this.parentNode) this.parentNode.filhos = this.parentNode.filhos.filter(x => x !== this); this.parentNode = null; } });
  const document = { readyState: 'loading', addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') pronto = fn; }, createElement: elemento, dispatchEvent() {}, activeElement: null,
    querySelector: s => (s === '.ga-modal-overlay' && outroModal ? {} : null) };
  let lista = j(rs);
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    GA_ColunaMesa: () => col,
    GA_Mesa: { db: () => ({ ref: () => ({ on: (ev, cb) => cb, off() {} }) }), aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite: true, usuario: { uid: 'm' } }) },
    GA_Rolagens: { lista: () => j(lista), aoMudar: fn => { ouvRol = fn; }, publicar: () => 'ok',
      rolarOculta: (expr) => { ocultas.push(expr); const o = oculta.shift(); return o ? Object.assign({ id: 'o' + ocultas.length }, o) : null; } },
    GA_Iniciativa: { combatentes: () => [], aoMudar() {} },
    GA_Combates: { emCombate: () => j(criaturas), aplicar: (id, a) => { aplicados.push([id, j(a)]); return a.dano ? '−' + a.dano + ' PV' : a.condicao; }, aoMudar() {} },
    GA_abrirModal: () => { abertas++; return { isConnected: true, querySelector: s => (s === '[data-aa-corpo]' ? corpo : { classList: { add() {} } }), addEventListener: (t, fn) => { h[t] = fn; } }; },
    addEventListener() {},
  };
  const ctx = vm.createContext({ window, document, console, CustomEvent: class { constructor(t) { this.type = t; } },
    localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } }, setTimeout: fn => { fn(); return 0; } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), ctx, { filename: 'ataques-alvo.js' });
  pronto();
  return { A: window.GA_AtaquesAlvo, tela: () => corpo.innerHTML, abertas: () => abertas, aplicados, ocultas, ls,
    clicar: (aa, d) => h.click({ target: { closest: () => ({ dataset: Object.assign({ aa }, d) }) } }),
    chegar: (...novas) => { lista = lista.concat(j(novas)); ouvRol(); } };
}
const G1 = { id: 'c1', nome: 'Goblin 1', resist: { reflexos: 2, vontade: 0 }, ficha: { defesa: 15, defesas: '' } };
const G2 = { id: 'c2', nome: 'Goblin 2', resist: { reflexos: 5, vontade: 1 }, ficha: { defesa: 15, defesas: 'imunidade a fogo' } };
const antes = () => Date.now() - 60 * 1000;

test('fila: a Bola de Fogo em duas criaturas — rola as resistências e aplica nas duas de uma vez', () => {
  const F = fila({ rolagens: [Object.assign({}, BOLA, { quando: antes(), alvo: { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2' } })],
    criaturas: [G1, G2], oculta: [{ total: 17, natural: 15 }, { total: 9, natural: 4 }] });
  F.A.abrir();
  assert.match(F.tela(), /Bola de Fogo em <strong>2 criaturas<\/strong>/);
  assert.match(F.tela(), /🎲 Rolar as 2 resistências/);
  assert.match(F.tela(), /Aplicar nos 2/);
  F.clicar('res-todos', { grupo: 'm1' });
  assert.deepEqual(F.ocultas, ['1d20+2', '1d20+5'], 'cada uma com o seu Reflexos, escondido');
  assert.match(F.tela(), /data-aa-num="m1" value="10"/, 'Goblin 1 passou (17 contra CD 15): metade');
  assert.match(F.tela(), /data-aa-num="m1~2" value="0"/, 'Goblin 2 falhou, mas é imune a fogo');
  F.clicar('aplicar-todos', { grupo: 'm1' });
  assert.deepEqual(F.aplicados, [['c1', { dano: 10, tipoDano: 'fogo', porQue: 'Bola de Fogo de Bhardo', via: 'pelo ataque de Bhardo' }]], 'o imune não perde nada');
  assert.equal(F.A.pendentes(), 0);
  assert.match(F.tela(), /Bhardo → Goblin 2: nenhum dano \(imune\)/);
});

test('fila: a Teia (sem dano) — o teste de cada uma e o Enredado em quem falhou', () => {
  const TEIA = { id: 's1', uid: 'ana', autor: 'Ana', quando: antes(), alvo: { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2' },
    atq: { k: 'mag', a: 'Teia', f: 'bh', fn: 'Bhardo', sd: 1, rs: 'ref', ef: 'anula', cd: 15, co: 'Enredado' } };
  const F = fila({ rolagens: [TEIA], criaturas: [G1, G2], oculta: [{ total: 18, natural: 16 }, { total: 6, natural: 1 }] });
  F.A.abrir();
  assert.match(F.tela(), /quem falha fica <b>Enredado<\/b>/);
  assert.doesNotMatch(F.tela(), /esperando o 🎲 dano/, 'a sem dano não espera dano');
  assert.doesNotMatch(F.tela(), /data-aa-num=/, 'nem caixa de PV');
  assert.doesNotMatch(F.tela(), /aplicar-todos/);
  F.clicar('res-todos', { grupo: 's1' });
  assert.match(F.tela(), /🌀 Pôr Enredado em quem falhou \(1\)/);
  F.clicar('cond-todos', { grupo: 's1' });
  assert.deepEqual(F.aplicados, [['c2', { condicao: 'Enredado', porQue: 'Teia de Bhardo', via: 'pela magia de Bhardo' }]]);
  assert.equal(F.A.pendentes(), 0, 'quem passou na «anula» sai como resistiu');
  assert.match(F.tela(), /Goblin 1: resistiu/);
});

test('fila: na resistência parcial quem passa fica para o mestre; o ✔ Resolvido e o 🌀 de um só', () => {
  const MEDO = { id: 'p1', uid: 'ana', autor: 'Ana', quando: antes(), alvo: { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2' },
    atq: { k: 'mag', a: 'Leque Cromático', f: 'bh', fn: 'Bhardo', sd: 1, rs: 'von', ef: 'parcial', cd: 15, co: 'Atordoado e Ofuscado' } };
  const F = fila({ rolagens: [MEDO], criaturas: [G1, G2] });
  F.A.abrir();
  F.clicar('res-passou', { id: 'p1' }); F.clicar('res-falhou', { id: 'p1~2' });
  assert.match(F.tela(), /resistência parcial: quem passa ainda sofre parte/);
  F.clicar('cond-todos', { grupo: 'p1' });
  assert.deepEqual(F.aplicados.map(a => a[0]), ['c2']);
  assert.equal(F.A.pendentes(), 1, 'o que passou na parcial continua na fila');
  F.clicar('feito', { id: 'p1' });
  assert.equal(F.A.pendentes(), 0);
  assert.match(F.tela(), /Goblin 1: passou \(parcial\)/);
  //  um alvo só: o 🌀 do cartão põe a condição e resolve
  const UM = fila({ rolagens: [{ id: 'e1', uid: 'ana', quando: antes(), alvo: { l: 'l1', c: 'c1', n: 'Goblin 1' },
    atq: { k: 'mag', a: 'Enfeitiçar', f: 'bh', fn: 'Bhardo', sd: 1, rs: 'von', ef: 'anula', cd: 14, co: 'Enfeitiçado' } }], criaturas: [G1] });
  UM.A.abrir();
  assert.doesNotMatch(UM.tela(), /aa-grupo/, 'um alvo não tem cabeçalho de grupo');
  UM.clicar('cond', { id: 'e1' });
  assert.deepEqual(UM.aplicados, [['c1', { condicao: 'Enfeitiçado', porQue: 'Enfeitiçar de Bhardo', via: 'pela magia de Bhardo' }]]);
  assert.equal(UM.A.pendentes(), 0);
});

test('🔔 a janela abre sozinha quando chega um golpe novo — não o velho, não por cima de outra, não com o 🔕', () => {
  const golpe = (id, q) => ({ id, uid: 'ana', quando: q, alvo: { l: 'l1', c: 'c1', n: 'Goblin 1' }, atq: { k: 'atq', a: 'Espada', i: 0, f: 'bh', fn: 'Bhardo', t: 18, nat: 11 } });
  const F = fila({ rolagens: [golpe('velho', antes())], criaturas: [G1] });
  assert.equal(F.abertas(), 0, 'o que já estava no log quando a página abriu não abre nada');
  F.chegar(golpe('n1', Date.now() + 5));
  assert.equal(F.abertas(), 1, 'chegou um novo: abre');
  F.chegar(golpe('n2', Date.now() + 6));
  assert.equal(F.abertas(), 1, 'já aberta: só repinta');
  const calado = fila({ criaturas: [G1], abrir: '0' });
  calado.chegar(golpe('n3', Date.now() + 5));
  assert.equal(calado.abertas(), 0, '🔕 neste aparelho');
  const ocupado = fila({ criaturas: [G1], outroModal: true });
  ocupado.chegar(golpe('n4', Date.now() + 5));
  assert.equal(ocupado.abertas(), 0, 'outra janela aberta: espera');
});

// a ficha: os chips e o que vai junto
function fichaVarios(varios, extra) {
  const h = ambiente({ l: 'l1', c: 'c1', n: 'Goblin 1' });
  const marcados = [];
  Object.assign(h.w.GA_AtaquesAlvo, { variosDe: () => varios.slice(), marcarVarios: (fid, l, on) => marcados.push([fid, l, on]),
    opcoes: () => [{ id: 'l1', nome: 'Goblin 1' }, { id: 'l2', nome: 'Goblin 2' }] });
  h.api.criarEabrir(Object.assign({ id: 'mg', nome: 'Mirna', classes: [{ classe: 'arcanista', nivel: 5 }], atributos: { int: 4 },
    magias: [{ mid: 'bola-de-fogo', nome: 'Bola de Fogo', circulo: 2 }, { mid: 'teia', nome: 'Teia', circulo: 1 }, { mid: 'enfeiticar', nome: 'Enfeitiçar', circulo: 1 }] }, extra));
  return Object.assign(h, { f: h.api.minhasFichas()[0], marcados });
}
const DOIS = [{ l: 'l1', c: 'c1', n: 'Goblin 1' }, { l: 'l2', c: 'c2', n: 'Goblin 2' }];

test('🎯 o 🎲 da Bola de Fogo vai com as criaturas marcadas; sem nenhuma, só rola', () => {
  const h = fichaVarios(DOIS);
  const [bola] = h.f.magias;
  const x = h.t.extraAlvoMagia(h.f, bola, { expr: '6d6', rotulo: 'fogo' });
  assert.deepEqual(j(x.alvo), { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', n2: 'Goblin 2', c2: 'c2' });
  assert.equal(x.atq.rs, 'ref');
  assert.equal(x.atq.ef, 'metade');
  assert.equal(x.atq.td, 'fogo');
  assert.equal(h.t.setaAlvo(x), ' → Goblin 1, Goblin 2');
  assert.equal(fichaVarios([]).t.extraAlvoMagia(h.f, bola, { expr: '6d6', rotulo: 'fogo' }), undefined);
});

test('🎯 os chips «Na área» aparecem com a magia de área e ligam/desligam pelo js/ataques-alvo.js', () => {
  const h = fichaVarios([DOIS[1]]);
  const html = h.t.blocoAlvo(h.f, 'varios');
  assert.match(html, /🎯 Na área/);
  assert.match(html, /data-acao="alvo-varios" data-l="l1" aria-pressed="false">Goblin 1/);
  assert.match(html, /fi-sit--on" data-acao="alvo-varios" data-l="l2" aria-pressed="true">Goblin 2/);
  assert.match(html, /alvo-varios-limpar/);
  const sem = fichaVarios([], { magias: [{ mid: 'enfeiticar', nome: 'Enfeitiçar', circulo: 1 }] });
  assert.equal(sem.t.blocoAlvo(sem.f, 'varios'), '', 'sem magia de área, nada de chips');
});

test('🌀 a magia sem dano que pede teste vai à fila ao gastar o PM, com a CD e a condição', () => {
  const h = fichaVarios(DOIS);
  const pub = [];
  h.w.GA_Rolagens = { publicar: e => { pub.push(j(e)); return 'ok'; }, rolarEPublicar: () => ({ total: 1, detalhe: '' }) };
  const [bola, teia, enf] = h.f.magias;
  const r = h.t.lancarNaFila(h.f, teia);
  assert.equal(r.s, 'ok');
  assert.match(r.txt, /foi ao mestre: Reflexos CD \d+ de Goblin 1, Goblin 2/);
  assert.equal(pub[0].tipo, 'chat');
  assert.deepEqual(pub[0].alvo, { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', n2: 'Goblin 2', c2: 'c2' });
  assert.equal(pub[0].atq.sd, 1);
  assert.equal(pub[0].atq.rs, 'ref');
  assert.equal(pub[0].atq.cd, h.t.cdDaMagia(h.f, teia));
  assert.equal(pub[0].atq.co, 'Enredado', 'a condição de quem falha, da tabela das magias');
  assert.match(pub[0].pericia, /quem falha: Enredado/);
  //  a de um alvo usa o 🗡 Alvo (não os chips)
  h.t.lancarNaFila(h.f, enf);
  assert.deepEqual(pub[1].alvo, { l: 'l1', c: 'c1', n: 'Goblin 1' });
  assert.equal(pub[1].atq.rs, 'von');
  //  a de dano vai pelo 🎲, não aqui
  assert.equal(h.t.lancarNaFila(h.f, bola), null);
  assert.equal(pub.length, 2);
});
