// 🏹 Munição com alternador (js/ficha.js). Livro, p. 151: pacotes de 20, e a
// munição é perdida a cada ataque, acertando ou não.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente() {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['ficha-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pacoteDe, abrirPacote, munItem, pacoteFechado, gastarMunicao, mudarMunicao, textoMunicao, opcoesMunicao }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t };
}
const json = v => JSON.parse(JSON.stringify(v));
function comFicha(inventario, ataque) {
  const h = ambiente();
  h.api.criarEabrir({ id: 'a', nome: 'Aria', inventario, ataques: [Object.assign({ nome: 'Arco longo', pericia: 'pontaria', dano: '1d8' }, ataque)], classes: [{ classe: 'cacador', nivel: 3 }] });
  const f = h.api.minhasFichas()[0];
  return { ...h, f, a: f.ataques[0] };
}

test('o número entre parênteses é o tamanho do pacote', () => {
  const { t } = ambiente();
  assert.deepEqual(json(t.pacoteDe('Flechas (20)')), { n: 20, base: 'Flechas' });
  assert.deepEqual(json(t.pacoteDe('Virotes (20) de prata')), { n: 20, base: 'Virotes de prata' });
  assert.equal(t.pacoteDe('Espada longa'), null); assert.equal(t.pacoteDe('Corda (1)'), null); assert.equal(t.pacoteDe(''), null); assert.equal(t.pacoteDe(undefined), null);
});
test('abrir o pacote: 2 pacotes viram 40 flechas, com o mesmo peso', () => {
  const { t } = ambiente(), it = { id: 'i', nome: 'Flechas (20)', qtd: 2, espacos: 1, cada: true };
  assert(t.abrirPacote(it));
  assert.equal(it.nome, 'Flechas'); assert.equal(it.qtd, 40); assert.equal(it.espacos, 2); assert.equal(it.cada, false); assert.deepEqual(json(it.pacote), { n: 20, esp: 1 });
  assert.equal(t.abrirPacote(it), false, 'não abre duas vezes');
  const total = { id: 'j', nome: 'Flechas (20)', qtd: 2, espacos: 2, cada: false }; t.abrirPacote(total); assert.equal(total.espacos, 2, 'espaço que já era do total continua o mesmo');
});
test('cada ataque tira uma, e o espaço desce quando um pacote esvazia', () => {
  const { t, f, a } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 21, espacos: 2, cada: false, pacote: { n: 20, esp: 1 } }], { municao: { item: 'm', gasta: true } });
  assert.deepEqual(json(t.gastarMunicao(f, a)), { nome: 'Flechas', resta: 20, acabou: false });
  assert.equal(t.munItem(f, a).espacos, 1, '20 flechas cabem num pacote');
});
test('com o alternador desligado nada é gasto', () => {
  const { t, f, a } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 20 }], { municao: { item: 'm', gasta: false } });
  assert.equal(t.gastarMunicao(f, a), null); assert.equal(f.inventario[0].qtd, 20);
});
test('sem munição escolhida, o ataque rola como sempre', () => {
  const { t, f, a } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 20 }], {});
  assert.equal(t.gastarMunicao(f, a), null); assert.equal(f.inventario[0].qtd, 20);
});
test('a última acaba, avisa, e não fica negativa', () => {
  const { t, f, a } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 1 }], { municao: { item: 'm', gasta: true } });
  assert.deepEqual(json(t.gastarMunicao(f, a)), { nome: 'Flechas', resta: 0, acabou: false });
  assert.deepEqual(json(t.gastarMunicao(f, a)), { nome: 'Flechas', resta: 0, acabou: true });
  assert.equal(f.inventario[0].qtd, 0);
  assert.match(t.textoMunicao({ nome: 'Flechas', resta: 0, acabou: false }), /era a última/); assert.match(t.textoMunicao({ nome: 'Flechas', resta: 0, acabou: true }), /acabou/);
  assert.equal(t.textoMunicao(null), '');
});
test('a flecha recolhida volta, e outro pacote fechado é achado na mochila', () => {
  const { t, f, a } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 0 }, { id: 'n', nome: 'Flechas (20)', qtd: 1 }, { id: 'o', nome: 'Virotes (20)', qtd: 1 }], { municao: { item: 'm', gasta: true } });
  t.mudarMunicao(f, f.inventario[0], 1); assert.equal(f.inventario[0].qtd, 1);
  t.mudarMunicao(f, f.inventario[0], -5); assert.equal(f.inventario[0].qtd, 0);
  assert.equal(t.pacoteFechado(f, t.munItem(f, a)).id, 'n');
});
test('a munição zerada continua zerada depois de guardar e abrir', () => {
  const { f } = comFicha([{ id: 'm', nome: 'Flechas', qtd: 0 }], {});
  assert.equal(f.inventario[0].qtd, 0);
  const h = ambiente(); h.api.criarEabrir(json(f)); assert.equal(h.api.minhasFichas()[0].inventario[0].qtd, 0);
});
test('a lista do ataque mostra primeiro a munição da arma', () => {
  const { t, f, a } = comFicha([{ id: 'x', nome: 'Corda', qtd: 1 }, { id: 'b', nome: 'Balas (20)', qtd: 1 }, { id: 'm', nome: 'Flechas (20)', qtd: 1 }], {});
  const ordem = [...t.opcoesMunicao(f, a).matchAll(/value="(\w+)"/g)].map(x => x[1]);
  assert.deepEqual(ordem, ['m', 'b', 'x']);
});
