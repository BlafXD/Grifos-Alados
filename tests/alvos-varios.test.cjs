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
    GA_AtaquesAlvo: { alvoDe: () => (alvo ? Object.assign({ ow: false }, alvo) : null), opcoes: () => (alvo ? [{ id: alvo.l, nome: alvo.n }] : []) } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null,
    createElement: () => ({ innerHTML: '', querySelector: () => null, firstElementChild: null }) },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { extraAlvoMagia }; window.GA_Ficha = {');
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
  const clicar = (acao, dataset) => h.modal.h.click({ target: { closest: s => (s === '[data-acao]' ? { dataset: Object.assign({ acao }, dataset), closest: () => null } : null) } });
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
  const r = h.rolagens[0];
  assert.deepEqual(r.extra.alvo, GOB);
  assert.equal(r.extra.atq.k, 'mag');
  assert.equal(r.extra.atq.rs, 'fort');
  assert.match(r.rotulo, /Toque Chocante.*→ Goblin 1/);
});
