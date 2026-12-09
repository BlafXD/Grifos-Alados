// ⭐ Favoritos fora da ficha (09/12/2026, ideia 17): a lista que o compêndio
// de magias e a 🔎 busca dividem, guardada no aparelho e inscrita na gaveta.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const fonte = fs.readFileSync(path.join(__dirname, '../js/favoritos.js'), 'utf8');
const CHAVE = 'grifosAlados.favoritos';
const j = v => JSON.parse(JSON.stringify(v));      // o vm tem outro Array: compara pelo conteúdo

function carregar(inicial) {
  const guardado = new Map(inicial ? [[CHAVE, inicial]] : []);
  const localStorage = { getItem: k => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)) };
  const eventos = {};
  const window = { addEventListener: (n, fn) => { eventos[n] = fn; }, GA_guardar: (k, v) => { localStorage.setItem(k, v); return true; } };
  vm.runInNewContext(fonte, { window, localStorage, console });
  return { F: window.GA_Favoritos, guardado, window, eventos, localStorage };
}

test('marca, desmarca e guarda no aparelho', () => {
  const { F, guardado } = carregar();
  assert.equal(F.tem('Magia', 'Bola de Fogo'), false);
  assert.equal(F.alternar('Magia', 'Bola de Fogo'), true);
  assert.equal(F.tem('Magia', 'Bola de Fogo'), true);
  assert.equal(F.tem('Poder', 'Bola de Fogo'), false, 'o tipo conta: magia e poder com o mesmo nome são dois');
  assert.deepEqual(JSON.parse(guardado.get(CHAVE)).itens, [{ t: 'Magia', n: 'Bola de Fogo' }]);
  F.alternar('Condição', 'Caído');
  assert.deepEqual(j(F.lista().map(x => x.n)), ['Caído', 'Bola de Fogo'], 'o mais novo vem primeiro');
  assert.equal(F.alternar('Magia', 'Bola de Fogo'), false);
  assert.deepEqual(j(F.lista().map(x => x.n)), ['Caído']);
  assert.equal(F.alternar('', 'x'), false, 'sem tipo não marca');
});

test('lê o que já estava guardado e ignora lixo', () => {
  const { F } = carregar(JSON.stringify({ v: 1, itens: [{ t: 'Magia', n: 'Luz' }, null, { t: 1, n: 'x' }, { t: 'Poder' }, 'texto'] }));
  assert.deepEqual(j(F.lista()), [{ t: 'Magia', n: 'Luz' }]);
  assert.deepEqual(j(carregar('{quebrado').F.lista()), [], 'JSON estragado vira lista vazia, sem erro');
});

test('avisa quem ouve, e acompanha outra aba e a gaveta', () => {
  const h = carregar();
  let vezes = 0; const fn = () => { vezes++; };
  h.F.aoMudar(fn);
  h.F.alternar('Magia', 'Luz');
  assert.equal(vezes, 1);
  // outra aba gravou
  h.guardado.set(CHAVE, JSON.stringify({ v: 1, itens: [{ t: 'Poder', n: 'Ataque Poderoso' }] }));
  h.eventos.storage({ key: CHAVE });
  assert.equal(vezes, 2);
  assert.equal(h.F.tem('Poder', 'Ataque Poderoso'), true);
  // a inscrição na gaveta ficou na fila (o gaveta.js carrega depois)
  const ins = h.window.GA_GavetaFila[0];
  assert.equal(ins.nome, 'favoritos');
  assert.equal(ins.chave, CHAVE);
  h.guardado.set(CHAVE, JSON.stringify({ v: 1, itens: [] }));
  ins.aoReceber();
  assert.equal(vezes, 3);
  assert.deepEqual(j(h.F.lista()), []);
  h.F.tirarOuvinte(fn); h.F.alternar('Magia', 'x');
  assert.equal(vezes, 3, 'quem saiu não ouve mais');
});

test('a lista tem teto (300) e corta texto gigante', () => {
  const muitos = Array.from({ length: 400 }, (_, i) => ({ t: 'Magia', n: 'M' + i }));
  const { F } = carregar(JSON.stringify({ v: 1, itens: muitos }));
  assert.equal(F.lista().length, 300);
  F.alternar('Magia', 'nova');
  assert.equal(F.lista().length, 300);
  assert.equal(F.lista()[0].n, 'nova');
  const g = carregar(JSON.stringify({ v: 1, itens: [{ t: 'Magia', n: 'x'.repeat(5000) }] })).F;
  assert.equal(g.lista()[0].n.length, 200);
});
