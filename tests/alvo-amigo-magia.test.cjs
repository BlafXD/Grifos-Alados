// 🗡 O alvo também para o melhor amigo (ideia 22) e para a magia de um alvo
// só (ideia 23) — 08/12/2026. O amigo mira o alvo da ficha e leva `q` (a fila
// não mistura o golpe dele com o do dono); a magia sem área e com 1 alvo leva
// a resistência que o livro pede e a CD da ficha.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente(alvo) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_RegrasMesa: { vale: () => false },
    GA_AtaquesAlvo: { alvoDe: () => (alvo ? Object.assign({ ow: false }, alvo) : null), opcoes: () => (alvo ? [{ id: alvo.l, nome: alvo.n }] : []) } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { extraAlvoAmigo, extraAlvoMagia, magiaDeUmAlvo, resistenciaDaMagia, blocoAlvo, cdDaMagia, rolarAtaqueFicha }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, w: window };
}
const GOB = { l: 'l2', c: 'c1', n: 'Goblin 1' };
function ficha(alvo, extra) {
  const h = ambiente(alvo);
  h.api.criarEabrir(Object.assign({ id: 'bh', nome: 'Bhardo', classes: [{ classe: 'arcanista', nivel: 5 }], atributos: { int: 4, des: 1, con: 1 },
    magias: [{ mid: 'toque-chocante', nome: 'Toque Chocante', circulo: 1 }, { mid: 'bola-de-fogo', nome: 'Bola de Fogo', circulo: 2 },
      { mid: 'seta-infalivel-de-talude', nome: 'Seta Infalível de Talude', circulo: 1 }, { mid: 'curar-ferimentos', nome: 'Curar Ferimentos', circulo: 1 }] }, extra));
  return Object.assign(h, { f: h.api.minhasFichas()[0] });
}

test('a resistência do livro vira rs/ef', () => {
  const { t } = ficha(GOB);
  assert.deepEqual(j(t.resistenciaDaMagia('Fortitude reduz à metade')), { rs: 'fort', ef: 'metade' });
  assert.deepEqual(j(t.resistenciaDaMagia('Vontade anula')), { rs: 'von', ef: 'anula' });
  assert.deepEqual(j(t.resistenciaDaMagia('Reflexos parcial')), { rs: 'ref', ef: 'parcial' });
  assert.deepEqual(j(t.resistenciaDaMagia(null)), { rs: '', ef: '' });
});

test('só a magia SEM área e com UM alvo vai à fila (com a resistência e a CD da ficha)', () => {
  const { t, f } = ficha(GOB);
  const [toque, bola, seta, curar] = f.magias;
  assert.ok(t.magiaDeUmAlvo(toque), 'Toque Chocante: 1 criatura, toque');
  assert.equal(t.magiaDeUmAlvo(bola), null, 'Bola de Fogo é área');
  assert.equal(t.magiaDeUmAlvo(seta), null, 'Seta Infalível: criaturas escolhidas');
  const x = t.extraAlvoMagia(f, toque, { expr: '2d8', rotulo: 'eletricidade' });
  assert.deepEqual(j(x.alvo), GOB);
  assert.equal(x.atq.k, 'mag');
  assert.equal(x.atq.q, 'mag');
  assert.equal(x.atq.rs, 'fort');
  assert.equal(x.atq.ef, 'metade');
  assert.equal(x.atq.td, 'eletricidade');
  assert.equal(x.atq.cd, t.cdDaMagia(f, toque));
  assert.equal(x.atq.fn, 'Bhardo');
  //  cura não é golpe; sem alvo escolhido, nada
  assert.equal(t.extraAlvoMagia(f, curar, { expr: '2d8', rotulo: 'cura' }), undefined);
  assert.equal(t.extraAlvoMagia(f, bola, { expr: '6d6', rotulo: 'fogo' }), undefined);
  const s = ficha(null);
  assert.equal(s.t.extraAlvoMagia(s.f, s.f.magias[0], { expr: '2d8', rotulo: 'eletricidade' }), undefined);
});

test('o melhor amigo mira o alvo da ficha, com q e o nome do dono', () => {
  const { t, f } = ficha(GOB);
  const am = { nome: 'Rex' }, x = { nome: 'Mordida', critico: '19/×2', tipo: 'perfuração' };
  const a = t.extraAlvoAmigo(f, 0, am, 1, x, 'atq');
  assert.equal(a.atq.q, 'am0');
  assert.equal(a.atq.i, 1);
  assert.equal(a.atq.fn, 'Rex (Bhardo)');
  assert.equal(a.atq.m, 19);
  assert.equal(a.atq.x, 2);
  assert.equal(a.atq.td, 'perfuração');
  assert.equal(t.extraAlvoAmigo(f, 0, am, 1, x, 'crit', 3).atq.x, 3);
  assert.equal(ficha(null).t.extraAlvoAmigo(f, 0, am, 1, x, 'atq'), undefined);
});

test('o seletor do cartão de Magias explica que só a magia de um alvo vai', () => {
  const { t, f } = ficha(GOB);
  assert.match(t.blocoAlvo(f, 'mag'), /magia de um alvo só/);
  assert.match(t.blocoAlvo(f), /o 🎯 e o dano vão ao mestre/);
});

// 🧱 (09/12/2026, ideia 21) a cobertura que o mapa mediu vai junto do alvo
test('a cobertura do mapa vai na rolagem e o seletor avisa', () => {
  const { t, f } = ficha(Object.assign({ cob: 'l' }, GOB));
  const [toque] = f.magias;
  assert.deepEqual(j(t.extraAlvoMagia(f, toque, { expr: '2d8', rotulo: 'eletricidade' }).alvo), Object.assign({ cob: 'l' }, GOB));
  assert.match(t.blocoAlvo(f, 'atq'), /🧱 cobertura leve pelo mapa: \+5 na Defesa dele/);
  const tot = ficha(Object.assign({ cob: 't' }, GOB));
  assert.match(tot.t.blocoAlvo(tot.f, 'atq'), /🧱 cobertura total pelo mapa/);
  const sem = ficha(GOB);
  assert.doesNotMatch(sem.t.blocoAlvo(sem.f, 'atq'), /🧱/);
  assert.equal(j(sem.t.extraAlvoMagia(sem.f, sem.f.magias[0], { expr: '2d8', rotulo: 'eletricidade' }).alvo).cob, undefined);
  const estranho = ficha(Object.assign({ cob: 'x' }, GOB));
  assert.equal(j(estranho.t.extraAlvoMagia(estranho.f, estranho.f.magias[0], { expr: '2d8', rotulo: 'eletricidade' }).alvo).cob, undefined, 'só l ou t');
});

test('🧱 o chip "Alvo com cobertura leve" e a cobertura do mapa contam UMA vez; o amigo não leva a do dono', () => {
  const h = ficha(Object.assign({ cob: 'l' }, GOB), { ataques: [{ nome: 'Espada longa', pericia: 'luta', critico: '19', dano: '1d8', tipo: 'corte' }] });
  const vai = [];
  h.w.GA_Rolagens = { rolarEPublicar: (e, r, x) => { vai.push({ e, x: j(x) }); return { total: 10, detalhe: '' }; } };
  h.t.rolarAtaqueFicha(h.f, 0, 'a');
  assert.equal(vai[0].x.alvo.cob, 'l', 'sem o chip: a do mapa vai (a fila soma +5 na Defesa)');
  h.f.situacao = { alvoCobertura: true };
  h.t.rolarAtaqueFicha(h.f, 0, 'a');
  const bonus = e => Number(String(e).replace(/^1d20/, '') || 0);
  assert.equal(bonus(vai[0].e) - bonus(vai[1].e), 5, 'o chip tira 5 do ataque…');
  assert.equal(vai[1].x.alvo.cob, undefined, '…e a do mapa não vai de novo');
  assert.match(h.t.blocoAlvo(h.f, 'atq'), /já conta: vale uma vez só/);
  //  o amigo: a cobertura foi medida do token da ficha
  const am = h.t.extraAlvoAmigo(h.f, 0, { nome: 'Lobo' }, 0, { nome: 'Mordida', critico: '20' }, 'atq');
  assert.deepEqual(j(am.alvo), GOB);
  //  na magia: a leve não diz nada (não há Defesa); a total vira linha de efeito
  assert.doesNotMatch(h.t.blocoAlvo(h.f, 'mag'), /🧱/);
  const tot = ficha(Object.assign({ cob: 't' }, GOB));
  assert.match(tot.t.blocoAlvo(tot.f, 'mag'), /sem linha de efeito/);
});
