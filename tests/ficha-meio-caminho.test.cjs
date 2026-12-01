// A mudança a meio caminho (01/12/2026): entre o clique e o envio passam até
// ~1 s. O que chega do banco nesse intervalo não pode apagar o clique.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente({ porEnviar } = {}) {
  const timers = new Map(), writes = [], conta = []; let n = 0;
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_FichaMesa: { publicar: (f, dono, grupos) => writes.push({ ficha: JSON.parse(JSON.stringify(f)), dono, grupos: grupos && [...grupos] }),
      guardarNaConta: f => conta.push(JSON.parse(JSON.stringify(f))), estado: () => ({}), porEnviar: porEnviar || (() => null) } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout(fn) { timers.set(++n, fn); return n; }, clearTimeout: id => timers.delete(id) });
  for (const a of ['ficha-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { sujar, salvar, remota: (u, id) => (remotas[u] || {})[id], fechar: () => { dados.aberta = null; } }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, writes, conta, flush() { const f = [...timers.values()]; timers.clear(); f.forEach(x => x()); } };
}
const copia = x => JSON.parse(JSON.stringify(x));
function comFicha(opc) {
  const h = ambiente(opc);
  h.api.criarEabrir({ id: 'a', nome: 'Aria', mesa: 's', tibares: 10, inventario: [{ id: 'i1', nome: 'Flechas', qtd: 40 }], classes: [{ classe: 'cacador', nivel: 3 }] });
  h.flush();
  return { h, f: () => h.api.minhasFichas()[0], banco: copia(h.writes.at(-1).ficha) };
}

test('o clique ainda não enviado sobrevive ao que o mestre mexeu em outro grupo', () => {
  const { h, f, banco } = comFicha();
  f().inventario[0].qtd = 39; h.t.sujar('a', 'inventario'); h.t.salvar();      // clicou; o envio ainda vai sair
  banco.pv = { ...banco.pv, atual: 5 };                                        // o mestre baixou o PV
  h.api.receberDaMesa({ ana: { a: copia(banco) } }, 'ana');
  assert.equal(f().inventario[0].qtd, 39, 'a flecha gasta não volta');
  assert.equal(f().pv.atual, 5, 'e o PV do mestre entra');
  h.flush();
  assert.equal(h.writes.at(-1).ficha.inventario[0].qtd, 39);
});
test('o grupo que já saiu do salvar mas espera na fila do envio também fica', () => {
  const { h, f, banco } = comFicha({ porEnviar: id => (id === 'a' ? ['tibares'] : null) });
  f().tibares = 3;
  banco.pv = { ...banco.pv, atual: 1 };
  h.api.receberDaMesa({ ana: { a: copia(banco) } }, 'ana');
  assert.equal(f().tibares, 3); assert.equal(f().pv.atual, 1);
});
test('com a ficha inteira na fila, o que chega espera a vez', () => {
  const { h, f, banco } = comFicha({ porEnviar: () => 'tudo' });
  f().nome = 'Aria, a Veloz';
  banco.nome = 'Velha'; h.api.receberDaMesa({ ana: { a: copia(banco) } }, 'ana');
  assert.equal(f().nome, 'Aria, a Veloz');
});
test('sem nada pendente, o banco entra inteiro, como sempre', () => {
  const { h, f, banco } = comFicha();
  banco.inventario[0].qtd = 12; banco.tibares = 99;
  h.api.receberDaMesa({ ana: { a: copia(banco) } }, 'ana');
  assert.equal(f().inventario[0].qtd, 12); assert.equal(f().tibares, 99);
  assert.equal(h.conta.length, 1, 'e a conta fica sabendo');
});
test('mestre: a edição dele na ficha do jogador não some quando o jogador salva', () => {
  const h = ambiente();
  const f = { id: 'j', nome: 'Jô', mesa: 's', tibares: 1, pv: { atual: 10 }, classes: [{ classe: 'guerreiro', nivel: 3 }] };
  h.api.receberDaMesa({ jo: { j: copia(f) } }, 'mestre');
  h.t.remota('jo', 'j').pv.atual = 4; h.t.sujar('j', 'pv');
  h.api.receberDaMesa({ jo: { j: { ...copia(f), tibares: 77 } } }, 'mestre');
  assert.equal(h.t.remota('jo', 'j').pv.atual, 4); assert.equal(h.t.remota('jo', 'j').tibares, 77);
});
test('a mudança numa ficha que não está aberta na tela também sobe', () => {
  const { h, f } = comFicha();
  h.t.fechar();
  const antes = h.writes.length;
  f().tibares = 2; h.t.sujar('a', 'tibares'); h.t.salvar(); h.flush();
  assert.equal(h.writes.length, antes + 1);
  assert.deepEqual(h.writes.at(-1).grupos, ['tibares']); assert.equal(h.writes.at(-1).ficha.tibares, 2);
  h.t.salvar(); h.flush();
  assert.equal(h.writes.length, antes + 1, 'e não sobe de novo sem mudança');
});
