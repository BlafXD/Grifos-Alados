// 🎠 O cartão do canto (js/ataques-alvo.js, 17/12/2026, pedido dele): a magia com
// CD do jogador mostra ao mestre o dado para rolar pela criatura; com várias, um
// cartão só, em carrossel, com "rolar todas" e "aplicar em todas". Tudo com a
// tela e a mesa de mentira; nada sai daqui.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => JSON.parse(JSON.stringify(v));

function mesa({ rolagens = [], criaturas = [], oculta = [], abrir = null, janela = false } = {}) {
  let ouvRol = null, abertas = 0, pronto = null, lista = j(rolagens), comJanela = janela, observa = null;
  const ls = abrir == null ? {} : { 'grifosAlados.ataquesAbrir': abrir }, aplicados = [], rolou = [], relogio = [], corpo = { filhos: [], appendChild(c) { this.filhos.push(c); c.pai = this; return c; }, classList: { add() {}, remove() {} } };
  const el = () => {
    const h = {}, sub = {}, cls = new Set();
    return { h, cls, innerHTML: '', textContent: '', dataset: {}, setAttribute() {}, addEventListener: (t, fn) => { h[t] = fn; }, focus() {}, contains: () => false,
      classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), add: c => cls.add(c), contains: c => cls.has(c) },
      querySelector(s) { return /^\[(?:data-car-corpo|role="status")\]$/.test(s) ? (sub[s] = sub[s] || el()) : null; }, querySelectorAll: () => [],
      remove() { if (this.pai) this.pai.filhos = this.pai.filhos.filter(x => x !== this); } };
  };
  const document = { readyState: 'loading', body: corpo, activeElement: null, addEventListener: (t, fn) => { if (t === 'DOMContentLoaded') pronto = fn; }, createElement: el, dispatchEvent() {},
    querySelector: s => (s === '.ga-modal-overlay' && comJanela ? {} : null) };
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    GA_ColunaMesa: () => null,
    GA_Mesa: { db: () => ({ ref: () => ({ on: (ev, cb) => cb, off() {} }) }), aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite: true, usuario: { uid: 'm' } }) },
    GA_Rolagens: { lista: () => j(lista), ocultas: () => [], aoMudar: fn => { ouvRol = fn; }, publicar: () => 'ok',
      rolarOculta: expr => { rolou.push(expr); const o = oculta.shift(); return o ? Object.assign({ id: 'o' + rolou.length }, o) : null; } },
    GA_Iniciativa: { combatentes: () => [], aoMudar() {} },
    GA_Combates: { emCombate: () => j(criaturas), aplicar: (id, a) => { aplicados.push([id, j(a)]); return [a.dano ? '−' + a.dano + ' PV' : '', a.condicao || ''].filter(Boolean).join(' · '); }, aoMudar() {} },
    GA_abrirModal: () => { abertas++; const m = el(); m.isConnected = true; m.querySelector = () => el(); return m; },
    addEventListener() {},
  };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), { window, document, console, CustomEvent: class {},
    MutationObserver: class { constructor(fn) { observa = fn; } observe() {} disconnect() { observa = null; } },
    localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
    setTimeout: (fn, ms) => { if (ms > 1000) { relogio.push(fn); return relogio.length; } fn(); return 0; }, clearTimeout: n => { if (n) relogio[n - 1] = null; } }, { filename: 'ataques-alvo.js' });
  pronto();
  const car = () => corpo.filhos[0] || null;
  return { A: window.GA_AtaquesAlvo, car, tela: () => (car() ? car().querySelector('[data-car-corpo]').innerHTML : null), dito: () => car() && car().querySelector('[role="status"]').textContent,
    janelas: () => abertas, aplicados, rolou, relogio, tarja: () => !!(car() && car().cls.has('aa-car--mini')),
    clicar: (aa, d) => car().h.click({ target: { closest: () => ({ dataset: Object.assign({ aa }, d) }) } }),
    tecla: key => car().h.keydown({ key, target: { dataset: {} }, preventDefault() {} }),
    fecharJanela: () => { comJanela = false; if (observa) observa(); },
    chegar: (...novas) => { lista = lista.concat(j(novas)); ouvRol(); } };
}
const G1 = { id: 'c1', nome: 'Goblin 1', resist: { reflexos: 2, vontade: 0 }, ficha: { defesa: 15, defesas: '' } };
const G2 = { id: 'c2', nome: 'Goblin 2', resist: { reflexos: 5, vontade: 1 }, ficha: { defesa: 15, defesas: 'redução de dano 5' } };
const SEM = { id: 'c3', nome: 'Estátua', ficha: { defesa: 10, defesas: '' } };
const DOIS = { l: 'l1', c: 'c1', n: 'Goblin 1', l2: 'l2', c2: 'c2', n2: 'Goblin 2' };
const magia = (id, alvo, atq, q = 5) => ({ id, uid: 'ana', autor: 'Ana', quando: Date.now() + q, alvo, atq: Object.assign({ k: 'mag', a: 'Bola de Fogo', f: 'bh', fn: 'Bhardo', t: 20, td: 'fogo', rs: 'ref', ef: 'metade', cd: 15 }, atq) });

test('🎠 a magia em várias criaturas: um cartão só, rolar todas e aplicar em todas com dois cliques', () => {
  const M = mesa({ criaturas: [G1, G2], oculta: [{ total: 17, natural: 15 }, { total: 9, natural: 4 }] });
  assert.equal(M.car(), null, 'sem nada chegando, nada na tela');
  M.chegar(magia('m1', DOIS, { co: 'Em Chamas' }));
  assert.equal(M.janelas(), 0, 'a janela inteira não abre mais sozinha');
  assert.equal(M.dito(), 'Bola de Fogo de Bhardo: 2 criaturas para resolver');
  assert.match(M.tela(), /<strong>Bola de Fogo<\/strong> de Bhardo[^]*1 de 2[^]*Goblin 1/);
  assert.match(M.tela(), /ga-btn-principal" data-car-foco data-aa="res-todos" data-grupo="m1">🎲 Rolar as 2</, 'o botão cheio é o do grupo');
  assert.match(M.tela(), /ga-btn-sec aa-res" data-aa="res-rolar"[^>]*>🎲 Rolar \+2</, 'e o de uma só continua ali');
  assert.doesNotMatch(M.tela(), /car-todos|data-aa="car-ok"|data-aa-num/, 'nada para aplicar antes do teste');
  //  passar para o lado, pelas setas do cartão e do teclado
  M.clicar('car-prox'); assert.match(M.tela(), /2 de 2[^]*Goblin 2/);
  M.clicar('car-prox'); assert.match(M.tela(), /1 de 2/, 'dá a volta');
  M.tecla('ArrowLeft'); assert.match(M.tela(), /2 de 2/);
  M.tecla('ArrowRight');
  M.clicar('res-todos', { grupo: 'm1' });
  assert.deepEqual(M.rolou, ['1d20+2', '1d20+5'], 'cada uma com o seu Reflexos');
  assert.match(M.tela(), /1 falhou[^]*1 passou[^]*Aplicar nas 2/);
  assert.match(M.tela(), /Reflexos<\/b> CD 15 · tirou <b>17<\/b>/);
  assert.match(M.tela(), /aa-p-eu aa-p-passou[^]*aa-p-falhou/, 'um ponto por criatura, com a cor do resultado');
  M.clicar('car-todos', { grupo: 'm1' });
  assert.deepEqual(M.aplicados.map(a => [a[0], a[1].dano, a[1].condicao]), [['c1', 10, undefined], ['c2', 15, 'Em Chamas']], 'a metade a quem passou; o dano (menos a RD) e a condição a quem falhou');
  assert.match(M.tela(), /Pronto[^]*Goblin 1: −10 PV[^]*Goblin 2: −15 PV · Em Chamas/, 'o que entrou fica uns segundos');
  assert.equal(M.A.pendentes(), 0);
  M.relogio.filter(Boolean).forEach(fn => fn());
  assert.equal(M.car(), null, 'e o cartão sai sozinho');
});

test('🎠 uma criatura: o botão cheio é o próximo passo (rolar, depois aplicar com a condição junto)', () => {
  const M = mesa({ criaturas: [G1], oculta: [{ total: 8, natural: 6 }] });
  M.chegar(magia('m1', { l: 'l1', c: 'c1', n: 'Goblin 1' }, { co: 'Em Chamas' }));
  assert.doesNotMatch(M.tela(), /aa-car-seta|aa-car-pontos|res-todos/, 'sem carrossel para uma só');
  assert.match(M.tela(), /ga-btn-principal aa-res" data-car-foco data-aa="res-rolar"/);
  M.clicar('res-rolar', { id: 'm1' });
  assert.match(M.tela(), /data-aa-num="m1" value="20"[^]*data-car-foco data-aa="car-ok"[^>]*>Aplicar e pôr Em Chamas</);
  M.clicar('car-ok', { id: 'm1' });
  assert.deepEqual(M.aplicados, [['c1', { dano: 20, tipoDano: 'fogo', condicao: 'Em Chamas', porQue: 'Bola de Fogo de Bhardo', via: 'pelo ataque de Bhardo' }]], 'uma vez só, os dois');
});

test('🎠 a criatura sem o número da resistência: o mestre diz quem passou, e só então aplica', () => {
  const M = mesa({ criaturas: [SEM, G1] });
  M.chegar(magia('m1', { l: 'l3', c: 'c3', n: 'Estátua' }, { ef: 'anula', sd: 1, t: undefined, co: 'Enredado' }));
  assert.doesNotMatch(M.tela(), /res-rolar|car-ok/);
  assert.match(M.tela(), /quem falha fica Enredado/);
  M.clicar('res-falhou', { id: 'm1' });
  assert.match(M.tela(), /data-aa="car-ok"[^>]*>Pôr Enredado</);
  M.clicar('res-falhou', { id: 'm1' });
  assert.doesNotMatch(M.tela(), /car-ok/, 'clicar de novo desmarca');
  M.clicar('res-passou', { id: 'm1' });
  assert.match(M.tela(), />Resolvido</);
  M.clicar('car-ok', { id: 'm1' });
  assert.deepEqual(M.aplicados, []);
  assert.match(M.tela(), /Estátua: resistiu/);
});

test('🎠 o ataque: o cartão espera o dano, o erro sai num clique, e o dano novo volta a chamar', () => {
  const golpe = (id, k, t, nat, q) => ({ id, uid: 'ana', autor: 'Ana', quando: Date.now() + q, alvo: { l: 'l1', c: 'c1', n: 'Goblin 1' }, atq: Object.assign({ k, a: 'Espada', i: 0, f: 'bh', fn: 'Bhardo', t, td: 'corte' }, nat ? { nat } : {}) });
  const M = mesa({ criaturas: [G1] });
  M.chegar(golpe('a1', 'atq', 18, 11, 5));
  assert.match(M.tela(), /acertou<\/b> <span class="aa-det">18 contra Defesa 15[^]*esperando o dano/);
  M.clicar('car-fechar');
  assert.equal(M.car(), null);
  assert.equal(M.A.pendentes(), 1, 'fechar não resolve: continua na aba 🗡');
  M.chegar(golpe('d1', 'dano', 9, 0, 9));
  assert.match(M.tela(), /<b>9<\/b> de corte[^]*data-aa="car-ok"[^>]*>Aplicar</, 'o dano que chegou depois mostra o cartão de novo');
  M.clicar('car-ok', { id: 'a1' });
  assert.deepEqual(M.aplicados.map(a => a[1].dano), [9]);
  M.chegar(golpe('a2', 'atq', 9, 2, 12));
  assert.match(M.tela(), /errou<\/b>[^]*>Ok, errou</);
  M.clicar('car-ok', { id: 'a2' });
  assert.equal(M.A.pendentes(), 0);
});

test('🔔 só o que chega depois de a página abrir; desligado, nada; com uma janela na frente, só a tarja', () => {
  const V = mesa({ rolagens: [magia('velha', DOIS, {}, -60000)], criaturas: [G1, G2] });
  assert.equal(V.car(), null, 'o que já estava no log não aparece');
  V.chegar(magia('nova', { l: 'l1', c: 'c1', n: 'Goblin 1' }, {}));
  assert.doesNotMatch(V.tela(), / de 3| de 2/, 'e a velha não entra no carrossel (continua na aba)');
  const D = mesa({ criaturas: [G1], abrir: '0' });
  D.chegar(magia('m1', DOIS, {}));
  assert.equal(D.car(), null, '🔕 neste aparelho');
  const J = mesa({ criaturas: [G1, G2], janela: true });
  J.chegar(magia('m1', DOIS, {}));
  assert.equal(J.tarja(), true);
  assert.match(J.tela(), /data-aa="car-abrir"><strong>Bola de Fogo<\/strong> <span>2 para resolver/);
  J.fecharJanela();
  assert.equal(J.tarja(), false, 'fechou a janela: o cartão abre');
  const P = mesa({ criaturas: [G1, G2], janela: true });
  P.chegar(magia('m1', DOIS, {}));
  P.clicar('car-abrir');
  assert.match(P.tela(), /Rolar as 2/, 'o clique na tarja o abre por cima da janela');
  P.clicar('car-fila');
  assert.deepEqual([P.janelas(), P.car()], [1, null], 'a fila inteira toma o lugar do cartão');
});

test('🎠 a conta pura: o próximo passo de cada golpe e a condição que ele leva', () => {
  const window = { GA_esc: s => String(s) };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), { window, console }, { filename: 'ataques-alvo.js' });
  const P = window.GA_AtaquesAlvo._puro, cr = {}, res = (s, mod = 3) => ({ mod, salva: s ? { s } : null }), d = { k: 'mag', rs: 'ref', t: 9, co: 'Caído', cp: 'Abalado' };
  const passo = (x, posta) => j(P.passoDoGolpe(x, posta));
  assert.deepEqual(passo({ d }), { k: 'fora' }, 'sem a ficha da criatura, à mão');
  assert.deepEqual(passo({ cr, a: {}, ver: { k: 'erro' }, d }), { k: 'errou' });
  assert.deepEqual(passo({ cr, a: {}, ver: { k: 'acerto' } }), { k: 'espera' });
  assert.deepEqual(passo({ cr, d, res: res('') }), { k: 'rolar' });
  assert.deepEqual(passo({ cr, d, res: res('', null) }), { k: 'decidir' });
  assert.deepEqual(passo({ cr, d, fim: { v: 9 }, res: res('falhou') }), { k: 'aplicar', n: 9, cond: 'Caído' });
  assert.deepEqual(passo({ cr, d, fim: { v: 4 }, res: res('passou') }), { k: 'aplicar', n: 4, cond: 'Abalado' }, 'quem passa sofre a dele');
  assert.deepEqual(passo({ cr, d, fim: { v: 9 }, res: res('falhou') }, true), { k: 'aplicar', n: 9, cond: '' }, 'já posta: não põe de novo');
  assert.deepEqual(passo({ cr, d: { k: 'mag', sd: 1, rs: 'von', co: 'Pasmo' }, res: res('passou') }), { k: 'feito' });
  assert.deepEqual(passo({ cr, d: { k: 'mag', sd: 1, rs: 'von', co: 'Pasmo' }, res: res('falhou') }), { k: 'cond', cond: 'Pasmo' });
  assert.equal(P.condicaoDevida({ co: 'Caído' }, null), 'Caído', 'sem teste: quem é pego fica');
  assert.equal(P.condicaoDevida({ co: 'Caído', rs: 'outra' }, null), '', 'a resistência que a fila não lê fica com o mestre');
});
