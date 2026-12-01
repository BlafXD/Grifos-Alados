const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function bau(banco) {
  let m = {};
  const w = { GA_esc: String, GA_nl2br: String, GA_limparHtml: String, GA_semAcento: s => s.toLowerCase(),
    GA_Sala: { id: banco ? 'x' : '' }, GA_guardar: (k, v) => { m = JSON.parse(v); return true; },
    GA_Inbox: { mapa: () => JSON.parse(JSON.stringify(m)), CHAVE: () => 'k' }, addEventListener() {} };
  if (banco) w.GA_Mesa = { estado: () => ({ configurado: true, escreve: banco.escreve !== false, usuario: { displayName: 'Ana' } }), db: () => banco };
  const c = vm.createContext({ window: w, document: { readyState: 'loading', addEventListener() {}, querySelectorAll: () => [] },
    setTimeout, clearTimeout, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/bau.js'), 'utf8'), c);
  return w.GA_Bau;
}
const it = o => Object.assign({ nome: 'Poção', qtd: 3, espacos: 0.5, cada: true, obs: '', notas: 'cura', pecas: {} }, o);

test('baú: guarda, soma monte igual, puxa parte e esvazia com a descrição', async () => {
  const B = bau();
  await B._depositar('b', it()); await B._depositar('b', it({ qtd: 2 }));
  assert.equal(B.ler('b').itens.length, 1); assert.equal(B.ler('b').itens[0].qtd, 5);
  const id = B.ler('b').itens[0].id;
  const s = await B._retirar('b', id, 2);
  assert.equal(s.qtd, 2); assert.equal(s.notas, 'cura');
  assert.equal((await B._retirar('b', id, 99)).qtd, 3, 'não sai mais do que há');
  assert.equal(await B._retirar('b', id, 1), null); assert.equal(B.ler('b').itens.length, 0);
});
test('baú: o ataque viaja só com o monte inteiro, e o total do monte se reparte', async () => {
  const B = bau();
  await B._depositar('b', it({ nome: 'Adaga', qtd: 2, espacos: 4, cada: false, pecas: { ataque: { nome: 'Adaga', dano: '1d4' } } }));
  const id = B.ler('b').itens[0].id;
  const s = await B._retirar('b', id, 1);
  assert.equal(s.espacos, 2); assert.equal(s.pecas.ataque, undefined);
  assert.equal((await B._retirar('b', id, 1)).pecas.ataque.dano, '1d4');
});
test('baú: o dinheiro não fica negativo', async () => {
  const B = bau(); await B._moedas('b', 100);
  await assert.rejects(B._moedas('b', -101)); assert.equal(B.ler('b').t, 100);
});
test('baú no banco: o palpite vazio do cache não some com o item; dois puxando, um leva', async () => {
  let valor = { nome: 'Elixir', qtd: 1, espacos: 1, cada: true };
  const B = bau({ ref: () => ({ child: () => ({ transaction: async fn => { fn(null); await 0; valor = fn(valor); return { committed: true }; } }) }) });
  const r = await Promise.all([B._retirar('b', 'i', 1), B._retirar('b', 'i', 1)]);
  assert.equal(r.filter(Boolean).length, 1);
});
test('baú: espectador não mexe', async () => {
  await assert.rejects(bau({ escreve: false, ref() {} })._depositar('b', it()), /não pode/);
});
