// 🎲 O dado das magias com o "+K" (15/12/2026, ideia 45) e o sopro do dragão
// na fila do mestre (ideia 48).
//   1. a ficha lia só "NdM": Curar Ferimentos rolava 2d8 em vez de 2d8+2, e
//      eram 17 magias assim; os aprimoramentos "+1d8+1" perdiam o +1 também;
//   2. a Transformação em Dragão é pessoal (o ⚡ em mim põe os bônus), mas o
//      sopro é um cone de 9 m com Reflexos reduz à metade: o 🎲 vai ao mestre
//      com os 🎯 Na área, a CD da magia e o elemento escolhido.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');

function ficha(magias, alvos) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_AtaquesAlvo: { alvoDe: () => null, opcoes: () => (alvos || []).map(a => ({ id: a.l, nome: a.n })), variosDe: () => (alvos || []).slice(), marcarVarios() {} } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'magias-efeitos-data.js', 'poderes-auto-data.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { dadosDaMagia, bonusDadoApr, extraAlvoMagia, magiaEmMim, cdDaMagia }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir({ id: 'm', nome: 'Ysolde', classes: [{ classe: 'arcanista', nivel: 13 }], atributos: { for: 0, des: 1, con: 1, int: 5, sab: 0, car: 0 },
    magias: magias.map((x, i) => Object.assign({ id: 'g' + i, nome: x.mid, circulo: 1, pm: 1 }, x)) });
  return { w: window, t: window.__t, f: window.GA_Ficha.minhasFichas()[0] };
}

test('🎲 o "+K" entra no dado: as 17 magias que o livro escreve "NdM+K"', () => {
  const casos = { 'curar-ferimentos': ['2d8+2', 'cura'], 'infligir-ferimentos': ['2d8+2', 'trevas'], 'toque-chocante': ['2d8+2', 'eletricidade'],
    'toque-da-morte': ['10d8+10', 'trevas'], 'poeira-da-podridao': ['2d8+8', 'trevas'], 'flecha-de-luz': ['2d8+2', 'luz'],
    'mao-poderosa-de-talude': ['2d6+10', 'impacto'], 'despedacar': ['1d8+2', 'impacto'], 'sopro-da-salvacao': ['2d8+4', 'cura'],
    'circulo-da-restauracao': ['3d8+3', 'cura'], 'transformacao-em-dragao': ['8d6+8', 'dano'] };
  const { t, f } = ficha(Object.keys(casos).map(mid => ({ mid })));
  f.magias.forEach(m => assert.deepEqual(json(t.dadosDaMagia(m).bases[0]), { expr: casos[m.mid][0], rotulo: casos[m.mid][1] }, m.mid));
  //  "1d4+1 rodadas" é duração: não vira 🎲
  const p = ficha([{ mid: 'palavra-primordial' }]);
  assert.equal(p.t.dadosDaMagia(p.f.magias[0]).bases.some(b => /1d4/.test(b.expr)), false);
});

test('🎲 o aprimoramento "+1d8+1" leva o +1, uma vez por aumento', () => {
  const { t, f } = ficha([{ mid: 'curar-ferimentos', apr: [0, 0, 0] }, { mid: 'mao-poderosa-de-talude', apr: [0] }, { mid: 'transformacao-em-dragao', apr: [0, 0] }]);
  assert.equal(t.dadosDaMagia(f.magias[0]).bonus, '+3d8+3', 'Curar Ferimentos com três aumentos: 2d8+2 +3d8+3');
  assert.equal(t.dadosDaMagia(f.magias[1]).bonus, '+1d6+5');
  assert.equal(t.dadosDaMagia(f.magias[2]).bonus, '+2d6+2', 'o sopro: +1d6+1 duas vezes');
  //  o que não tem o +K continua igual
  assert.equal(t.bonusDadoApr({ texto: 'aumenta o dano em +2d6.' }, 2), '+4d6');
});

test('🐉 o sopro da Transformação em Dragão vai ao mestre: cone, Reflexos metade, a CD da magia e o elemento', () => {
  const GOBS = [{ l: 'l1', n: 'Goblin 1' }, { l: 'l2', n: 'Goblin 2' }];
  const { t, f } = ficha([{ mid: 'transformacao-em-dragao', circulo: 4, pm: 10, esc: 'fogo' }], GOBS);
  const m = f.magias[0], dd = t.dadosDaMagia(m);
  const x = t.extraAlvoMagia(f, m, dd.bases[0]);
  assert.ok(x, 'com criaturas marcadas, o 🎲 leva a fila');
  assert.deepEqual([x.alvo.l, x.alvo.l2], ['l1', 'l2']);
  assert.deepEqual([x.atq.k, x.atq.rs, x.atq.ef, x.atq.td, x.atq.cd], ['mag', 'ref', 'metade', 'fogo', t.cdDaMagia(f, m)]);
  assert.equal(t.magiaEmMim(m), true, 'continua pessoal: o ⚡ em mim põe os bônus');
  //  sem ninguém marcado, só rola
  const s = ficha([{ mid: 'transformacao-em-dragao', esc: 'fogo' }], []);
  assert.equal(s.t.extraAlvoMagia(s.f, s.f.magias[0], s.t.dadosDaMagia(s.f.magias[0]).bases[0]), undefined);
});
