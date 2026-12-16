// 🌋 O ataque em área (16/12/2026, ideia 48). A Erupção Elemental do druida
// (Heróis de Arton p. 66): em forma elemental, ação de movimento e 2 PM, e o
// próximo ataque com arma natural da cena pega todas as criaturas num cone de
// 6 m — um único teste de ataque, comparado com a Defesa de cada uma — com
// dois dados de dano a mais. O Amplo do Golpe Pessoal (Tormenta20 p. 66) é o
// mesmo jeito de atacar, em alcance curto. Quem está na área são os marcados
// nos 🎯 Na área; a fila 🗡 do mestre abre um golpe para cada um.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));
const raiz = path.join(__dirname, '..');
const qualquer = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => '' : qualquer()), apply: () => qualquer(), set: () => true });

function ambiente(marcados) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rolagens = [];
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; },
    GA_Dados: { avaliar: () => ({ total: 9, detalhe: '9' }), rolar: () => 1 },
    GA_RegrasMesa: { vale: () => false },
    GA_Rolagens: { rolarEPublicar: (expr, rotulo, extra) => { rolagens.push({ expr, rotulo, extra: j(extra || null) }); return { total: 9, detalhe: '[9]', dados: [{ lados: 20, rolls: [9] }] }; },
      publicar: () => 'ok' },
    GA_AtaquesAlvo: { alvoDe: () => ({ l: 'l9', c: 'c9', n: 'Ogro', ow: false }), opcoes: () => (marcados || []).map(a => ({ id: a.l, nome: a.n })).concat([{ id: 'l9', nome: 'Ogro' }]),
      variosDe: () => (marcados || []).slice(), marcarVarios() {} } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null,
    createElement: () => qualquer(), body: qualquer(), documentElement: qualquer(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { entrarNaForma, usarPoder, usoServe, fonteAuto, rolarAtaqueFicha, rolarDanoFicha, pmAtual, blocoAlvo, rotuloAuto, areaNoAtaque, blocoForma }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, rolagens, w: window };
}
const GOBS = [{ l: 'l1', c: 'c1', n: 'Goblin 1' }, { l: 'l2', c: 'c2', n: 'Goblin 2' }];
const ER = 'druida--erupcao-elemental';
//  o texto como a ficha guarda (o do js/poderes-classe-data.js): o PM sai dele
const TEXTO_ER = JSON.parse(/\{"id":"druida--erupcao-elemental"[^\n]*?\}(?=,\n|\n)/.exec(fs.readFileSync(path.join(raiz, 'js/poderes-classe-data.js'), 'utf8'))[0]).texto;
function druida(marcados, poderes) {
  const h = ambiente(marcados === undefined ? GOBS : marcados);
  h.api.criarEabrir({ id: 'd', nome: 'Ravi', classes: [{ classe: 'druida', nivel: 10 }], atributos: { for: 2, des: 1, con: 2, int: 0, sab: 4, car: 0 }, auto: { ver: 4 },
    poderes: (poderes || ['druida--forma-selvagem', 'druida--forma-elemental', ER]).map(pid => ({ id: 'p-' + pid, pid, nome: pid === ER ? 'Erupção Elemental' : pid, grupo: 'classe', classe: 'druida', texto: pid === ER ? TEXTO_ER : [] })),
    ataques: [{ id: 'a1', nome: 'Cimitarra', pericia: 'luta', dano: '1d6', critico: '18' }] });
  const f = h.api.minhasFichas()[0];
  f.pm.outros = 40;
  return Object.assign(h, { f });
}

test('🌋 Erupção Elemental: só em forma elemental; paga 2 PM e o próximo ataque natural vai aos marcados, com 2 dados a mais', () => {
  const h = druida();
  const fo = h.t.fonteAuto(h.f, 'poder:p-' + ER);
  assert.ok(fo, 'a Erupção é uma fonte da ficha');
  assert.equal(h.t.usoServe(h.f, fo), false, 'fora da forma, o ⚔ Usar nem aparece');
  assert.match(h.t.usarPoder(h.f, 'poder:p-' + ER).erro, /só em forma elemental/);
  //  a Forma Selvagem sem a Elemental também não serve
  h.t.entrarNaForma(h.f, 'forma-selvagem', 'feroz', 0, 0, {});
  assert.equal(h.t.usoServe(h.f, fo), false);
  const pm0 = h.t.pmAtual(h.f);
  h.f.forma = { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0, x: ['elemental'], elem: 'fogo' };
  assert.equal(h.t.usoServe(h.f, fo), true);
  const r = h.t.usarPoder(h.f, 'poder:p-' + ER);
  assert.equal(r.erro, undefined, JSON.stringify(r));
  assert.equal(r.pm, 2, 'gaste uma ação de movimento e 2 PM');
  assert.equal(h.t.pmAtual(h.f), pm0 - 2);
  //  a cimitarra não é arma natural: a área não vale nela
  const cim = h.f.ataques.findIndex(a => a.id === 'a1');
  assert.equal(h.t.areaNoAtaque(h.f, h.f.ataques[cim]), null);
  h.t.rolarAtaqueFicha(h.f, cim, 'atq:x');
  assert.deepEqual([h.rolagens[0].extra.alvo.l, h.rolagens[0].extra.alvo.l2], ['l9', undefined], 'a cimitarra vai só ao 🗡 Alvo');
  //  a arma natural da forma: um 🎯 com os dois marcados
  const nat = h.f.ataques.findIndex(a => a.forma);
  assert.ok(nat >= 0, 'a forma pôs a arma natural');
  h.t.rolarAtaqueFicha(h.f, nat, 'atq:n');
  const atq = h.rolagens[1];
  assert.deepEqual([atq.extra.atq.k, atq.extra.alvo.l, atq.extra.alvo.l2, atq.extra.alvo.n2], ['atq', 'l1', 'l2', 'Goblin 2']);
  assert.match(atq.rotulo, /→ Goblin 1, Goblin 2/);
  //  o dano do mesmo ataque: dois dados da arma a mais, aos mesmos dois
  h.t.rolarDanoFicha(h.f, nat, false, 'dano:n');
  const dano = h.rolagens[2], dado = /^(\d*)d(\d+)/.exec(dano.expr);
  assert.ok(dado, dano.expr);
  assert.ok(dano.expr.indexOf('+2d' + dado[2]) > 0, 'dois dados da arma: ' + dano.expr);
  assert.deepEqual([dano.extra.atq.k, dano.extra.alvo.l, dano.extra.alvo.l2], ['dano', 'l1', 'l2']);
  //  o ataque seguinte já é outro: a Erupção serviu
  h.t.rolarAtaqueFicha(h.f, nat, 'atq:n');
  assert.equal(h.rolagens[3].extra.alvo.l2, undefined);
  assert.equal(h.rolagens[3].extra.alvo.l, 'l9');
});

test('🌋 sem ninguém marcado, a Erupção vale no 🗡 Alvo de sempre; os textos do efeito', () => {
  const h = druida([]);
  h.f.forma = { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0, x: ['elemental'], elem: 'fogo' };
  assert.equal(h.t.usarPoder(h.f, 'poder:p-' + ER).pm, 2);
  const nat = h.f.ataques.findIndex(a => a.forma);
  h.f.ataques.push({ id: 'gar', nome: 'Garra', pericia: 'luta', dano: '1d6', critico: '20' });
  h.t.rolarAtaqueFicha(h.f, h.f.ataques.length - 1, 'atq:g');
  assert.deepEqual([h.rolagens[0].extra.alvo.l, h.rolagens[0].extra.alvo.l2], ['l9', undefined], 'ninguém marcado: o 🗡 Alvo');
  assert.equal(nat, -1, 'sem entrar pela forma, a garra é a arma natural (pelo nome)');
  const fo = h.t.fonteAuto(h.f, 'poder:p-' + ER);
  assert.equal(h.t.rotuloAuto(fo.efs[0], 0, ''), '+2 dados da arma no dano com arma natural');
  assert.match(h.t.rotuloAuto(fo.efs[1], 1, ''), /^o ataque vira área \(cone de 6 m\): um teste só, contra a Defesa de cada uma com arma natural$/);
});

test('🌋 os chips: no bloco da forma elemental e no cartão de Ataques com a área armada', () => {
  const h = druida();
  assert.equal(h.t.blocoAlvo(h.f, 'varios-atq'), '', 'nada armado: sem chips nos Ataques');
  assert.equal(h.t.blocoAlvo(h.f, 'varios-forma'), '', 'fora da forma: sem chips');
  const r = h.t.entrarNaForma(h.f, 'forma-selvagem', 'feroz', 0, 0, { x: ['elemental'], elem: 'fogo' });
  assert.equal(r.erro, undefined, JSON.stringify(r));
  assert.match(h.t.blocoAlvo(h.f, 'varios-forma'), /Erupção Elemental: o próximo 🎯 natural vai ao mestre com as 2, um teste só contra a Defesa de cada uma/);
  assert.match(h.t.blocoAlvo(h.f, 'varios-forma'), /id="fi-varios-rot-forma"/);
  h.t.usarPoder(h.f, 'poder:p-' + ER);
  const atq = h.t.blocoAlvo(h.f, 'varios-atq');
  assert.match(atq, /id="fi-varios-rot-atq"/);
  assert.match(atq, /Erupção Elemental: o próximo 🎯 vai ao mestre com as 2, um teste só contra a Defesa de cada uma/);
  assert.match(atq, /data-acao="alvo-varios" data-l="l1" aria-pressed="true"/);
});

// ═══ O Amplo do Golpe Pessoal ═══════════════════════════════════════
test('🔨 Amplo: o golpe montado com ele vira área (alcance curto), um 🎯 só aos marcados', () => {
  const h = ambiente(GOBS);
  h.api.criarEabrir({ id: 'g', nome: 'Bhardo', classes: [{ classe: 'guerreiro', nivel: 6 }], atributos: { for: 4, des: 1, con: 2 },
    ataques: [{ id: 'esp', nome: 'Espada longa', pericia: 'luta', critico: '19', dano: '1d8', tipo: 'corte' }],
    poderes: [{ id: 'gp', pid: 'guerreiro--golpe-pessoal', nome: 'Golpe Pessoal', grupo: 'classe', classe: 'guerreiro', monta: { a: 'esp', x: 'amplo' } }] });
  const f = h.api.minhasFichas()[0];
  f.pm.outros = 20;
  assert.equal(h.t.usarPoder(f, 'poder:gp').pm, 3);
  h.t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.deepEqual([h.rolagens[0].extra.alvo.l, h.rolagens[0].extra.alvo.l2], ['l1', 'l2']);
  assert.match(h.rolagens[0].extra.atq.nt, /Amplo/, 'o 🔨 Amplo continua dito ao mestre');
});

// ═══ A fila do mestre (js/ataques-alvo.js) ═══════════════════════════
function fila(rs, criaturas) {
  let pronto = null;
  const ls = { 'grifosAlados.ataquesAvisar': '0' }, aplicados = [], h = {};
  const corpo = { innerHTML: '', contains: () => false };
  const col = { filhos: [], appendChild(c) { this.filhos.push(c); c.parentNode = this; return c; } };
  const elemento = () => ({ parentNode: null, addEventListener() {}, remove() {} });
  const document = { readyState: 'loading', addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') pronto = fn; }, createElement: elemento, dispatchEvent() {}, activeElement: null, querySelector: () => null };
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    GA_ColunaMesa: () => col,
    GA_Mesa: { db: () => ({ ref: () => ({ on: (ev, cb) => cb, off() {} }) }), aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite: true, usuario: { uid: 'm' } }) },
    GA_Rolagens: { lista: () => j(rs), aoMudar() {}, publicar: () => 'ok', rolarOculta: () => null },
    GA_Iniciativa: { combatentes: () => [], aoMudar() {} },
    GA_Combates: { emCombate: () => j(criaturas), aplicar: (id, a) => { aplicados.push([id, j(a)]); return '−' + a.dano + ' PV'; }, aoMudar() {} },
    GA_abrirModal: () => ({ isConnected: true, querySelector: s => (s === '[data-aa-corpo]' ? corpo : { classList: { add() {} } }), addEventListener: (t, fn) => { h[t] = fn; } }),
    addEventListener() {},
  };
  const ctx = vm.createContext({ window, document, console, CustomEvent: class { constructor(t) { this.type = t; } },
    localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } }, setTimeout: fn => { fn(); return 0; } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), ctx, { filename: 'ataques-alvo.js' });
  pronto();
  return { A: window.GA_AtaquesAlvo, tela: () => corpo.innerHTML, aplicados,
    clicar: (aa, d) => h.click({ target: { closest: () => ({ dataset: Object.assign({ aa }, d) }) } }) };
}

test('🗡 fila: o ataque em área vira um golpe por criatura, o mesmo 🎯 contra a Defesa de cada uma; o dano vai a cada golpe', () => {
  const q = Date.now() - 60000, ALVO = { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2' };
  const rs = [
    { id: 'r1', uid: 'ana', autor: 'Ana', quando: q, alvo: ALVO, atq: { k: 'atq', a: 'Mordida', i: 1, f: 'd', fn: 'Ravi', t: 16, nat: 12, m: 20, x: 2, td: 'fogo' } },
    { id: 'r2', uid: 'ana', autor: 'Ana', quando: q + 1000, alvo: ALVO, atq: { k: 'dano', a: 'Mordida', i: 1, f: 'd', fn: 'Ravi', t: 14, td: 'fogo' } },
  ];
  const P = fila(rs, [{ id: 'c1', nome: 'Goblin 1', ficha: { defesa: 15, defesas: '' } }, { id: 'c2', nome: 'Goblin 2', ficha: { defesa: 18, defesas: '' } }]);
  const gs = j(P.A._puro.golpes(rs));
  assert.deepEqual(gs.map(g => [g.id, g.alvo.n, !!g.atq, !!g.dano, g.grupo]), [['r1', 'Goblin 1', true, true, 'r1'], ['r1~2', 'Goblin 2', true, true, 'r1']]);
  P.A.abrir();
  assert.match(P.tela(), /Mordida em <strong>2 criaturas<\/strong> <span class="aa-det">· um 🎯 só, contra a Defesa de cada uma/);
  assert.match(P.tela(), /✔ acertou<\/b> <span class="aa-det">16 contra Defesa 15/);
  assert.match(P.tela(), /✖ errou<\/b> <span class="aa-det">16 contra Defesa 18/);
  assert.match(P.tela(), /Aplicar no acertado · 1 errou/);
  P.clicar('aplicar-todos', { grupo: 'r1' });
  assert.deepEqual(P.aplicados, [['c1', { dano: 14, tipoDano: 'fogo', porQue: 'Mordida de Ravi', via: 'pelo ataque de Ravi' }]], 'só quem o 🎯 acertou perde PV');
  assert.equal(P.A.pendentes(), 0, 'o que errou sai como erro');
});
