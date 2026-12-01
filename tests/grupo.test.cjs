// 👥 Visão do grupo e 🙈 rolagem secreta (js/grupo.js), a parte que é só conta.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const window = { GA_esc: s => String(s ?? ''), GA_guardar() { return true; } };
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/grupo.js'), 'utf8'), vm.createContext({
  window, console, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} },
  document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null },
}), { filename: 'grupo.js' });
const G = window.GA_Grupo.puro, json = v => JSON.parse(JSON.stringify(v));

test('sem CD não há veredito; com CD, igualar já passa', () => {
  assert.equal(G.veredito(30, null), null); assert.equal(G.veredito(30, undefined), null);
  assert.equal(G.veredito(15, 15), true); assert.equal(G.veredito(14, 15), false);
  assert.equal(G.veredito(0, 0), true, 'CD 0 é uma CD, não é a falta dela');
});
test('o resumo põe o maior primeiro, separa quem passou e não mexe no lote', () => {
  const itens = [{ nome: 'Brom', total: 9 }, { nome: 'Dorna', total: 21 }, { nome: 'Cael', total: 15 }, { nome: 'Aria', total: 15 }];
  const r = json(G.resumo({ cd: 15, itens }));
  assert.deepEqual(r.itens.map(x => x.nome), ['Dorna', 'Aria', 'Cael', 'Brom'], 'empate sai por ordem alfabética');
  assert.deepEqual(r.passaram, ['Dorna', 'Aria', 'Cael']); assert.deepEqual(r.falharam, ['Brom']);
  assert.equal(itens[0].nome, 'Brom');
  const livre = json(G.resumo({ cd: null, itens })); assert.deepEqual([livre.passaram, livre.falharam], [[], []]);
});
test('campo vazio não vira CD 0', () => {
  assert.equal(G.numero(''), null); assert.equal(G.numero('   '), null); assert.equal(G.numero('abc'), null);
  assert.equal(G.numero('0'), 0); assert.equal(G.numero(' 18 '), 18); assert.equal(G.numero('-2'), -2); assert.equal(G.numero(20), 20);
});
test('a faixa de vida: morto, caído, um quarto, metade e bem', () => {
  const f = (atual, max, morto) => G.faixaVida({ pv: { atual, max }, morto });
  assert.equal(f(10, 40, true), 'morto'); assert.equal(f(0, 40), 'caido'); assert.equal(f(-7, 40), 'caido');
  assert.equal(f(10, 40), 'mal'); assert.equal(f(11, 40), 'meio'); assert.equal(f(20, 40), 'meio'); assert.equal(f(21, 40), ''); assert.equal(f(40, 40), '');
  assert.equal(f(5, 0), '', 'ficha sem PV máximo não fica vermelha à toa');
});
