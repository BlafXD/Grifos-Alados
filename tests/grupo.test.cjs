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

// ── ⭐ XP para o grupo (ideia 6) — Tormenta20 p. 326 ──────────────────
const T = [null, 0, 1000, 3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000, 55000, 66000, 78000, 91000, 105000, 120000, 136000, 153000, 171000, 190000];
const P = (id, nivel, xp) => ({ id, nome: id, nivel, xp });
test('o ND do livro: "5", "1/2", "0,5"; o resto não é ND', () => {
  assert.equal(G.lerNd('5'), 5); assert.equal(G.lerNd(' 1/2 '), 0.5); assert.equal(G.lerNd('1/4'), 0.25);
  assert.equal(G.lerNd('0,5'), 0.5); assert.equal(G.lerNd(12), 12);
  assert.equal(G.lerNd(''), null); assert.equal(G.lerNd('S'), null); assert.equal(G.lerNd('1/0'), null); assert.equal(G.lerNd('5a'), null);
});
test('pelo ND: ND × 1.000 dividido igualmente (o ogro do livro: 5.000 ÷ 4 = 1.250)', () => {
  const q = [P('a', 5, 10000), P('b', 5, 10000), P('c', 5, 10000), P('d', 5, 10000)];
  const r = json(G.contaXp({ modo: 'nd', nd: '5', res: '1' }, q, T));
  assert.deepEqual(r.porId, { a: 1250, b: 1250, c: 1250, d: 1250 });
  assert.equal(r.conta, 'ND 5 × 1.000 = 5.000 ÷ 4 = 1.250 para cada');
  assert.equal(r.aviso, '');
  //  XP parcial: empate metade, derrota um quarto; a divisão arredonda para baixo
  assert.deepEqual(json(G.contaXp({ modo: 'nd', nd: '5', res: '0.5' }, q.slice(0, 3), T)).porId, { a: 833, b: 833, c: 833 });
  assert.match(G.contaXp({ modo: 'nd', nd: '5', res: '0.25' }, q, T).conta, /× ¼ \(derrota\) = 1\.250 ÷ 4 = 312 para cada/);
  assert.deepEqual(json(G.contaXp({ modo: 'nd', nd: '1/2', res: '1' }, [P('a', 1, 0)], T)).porId, { a: 500 });
});
test('pelo ND: desafio 5 ou mais abaixo do nível do grupo avisa (não bloqueia)', () => {
  const r = G.contaXp({ modo: 'nd', nd: '2', res: '1' }, [P('a', 7, 21000), P('b', 7, 21000)], T);
  assert.match(r.aviso, /5 ou mais abaixo do nível do grupo \(7\)/);
  assert.equal(r.porId.a, 1000, 'o mestre decide: o número continua');
  assert.equal(G.contaXp({ modo: 'nd', nd: '3', res: '1' }, [P('a', 7, 21000)], T).aviso, '', 'ND 3 contra nível 7: vale');
});
test('um valor: para cada um ou dividido; vazio não manda nada', () => {
  const q = [P('a', 1, 0), P('b', 1, 0), P('c', 1, 0)];
  assert.deepEqual(json(G.contaXp({ modo: 'valor', xp: '300', como: 'cada' }, q, T)).porId, { a: 300, b: 300, c: 300 });
  assert.deepEqual(json(G.contaXp({ modo: 'valor', xp: '1000', como: 'dividir' }, q, T)).porId, { a: 333, b: 333, c: 333 });
  assert.deepEqual(json(G.contaXp({ modo: 'valor', xp: '', como: 'cada' }, q, T)).porId, {});
  assert.deepEqual(json(G.contaXp({ modo: 'valor', xp: '900000', como: 'cada' }, q.slice(0, 1), T)).porId, { a: 200000 }, 'teto da regra do banco');
});
test('marco: cada um recebe o que falta para o próximo nível (e o nível 20 não ganha)', () => {
  const q = [P('a', 1, 0), P('b', 3, 4500), P('c', 4, 12000), P('d', 20, 190000)];
  //  c: nível 4 na ficha, mas o XP já dá o 5 (não subiu ainda) — o marco leva ao 6 (09/12/2026)
  assert.deepEqual(json(G.contaXp({ modo: 'marco' }, q, T)).porId, { a: 1000, b: 1500, c: 3000, d: 0 });
  assert.deepEqual(json(G.contaXp({ modo: 'marco' }, [], T)).porId, {});
});

test('🎲 o 20 natural sempre passa e o 1 natural sempre falha (Tormenta20 p. 221)', () => {
  assert.equal(G.veredito(12, 25, 20), true, '20 natural abaixo da CD: passa');
  assert.equal(G.veredito(30, 15, 1), false, '1 natural acima da CD: falha');
  assert.equal(G.veredito(30, null, 1), null, 'sem CD, sem veredito');
  assert.equal(G.veredito(15, 15, 10), true);
  const r = G.resumo({ cd: 25, itens: [{ nome: 'Ana', total: 12, natural: 20 }, { nome: 'Bia', total: 30, natural: 1 }, { nome: 'Caio', total: 26, natural: 9 }] });
  assert.deepEqual(r.passaram.slice().sort(), ['Ana', 'Caio']);
  assert.deepEqual(r.falharam, ['Bia']);
});

test('⭐ o XP mandado que ainda não entrou conta como já dado (o 🏁 Marco duas vezes não repete a diferença)', () => {
  const T = [0, 0, 1000, 3000, 6000, 10000];
  window.GA_Disparos = { xpDados: () => [{ fichaId: 'a', xp: 3000, aplicado: false }, { fichaId: 'a', xp: 500, aplicado: true }, { fichaId: 'b', xp: 100, aplicado: false }] };
  const g = G.comPendente([{ id: 'a', nivel: 3, xp: 3000 }, { id: 'b', nivel: 1, xp: 0 }, { id: 'c', nivel: 1, xp: 0 }]);
  assert.deepEqual(json(g.map(p => [p.id, p.xp, p.pendente])), [['a', 6000, 3000], ['b', 100, 100], ['c', 0, null]], 'só o que não entrou soma');
  const c = G.contaXp({ modo: 'marco' }, [g[0]], T);
  assert.equal(c.porId.a, 4000, 'o segundo marco manda só o que falta de 6.000 para 10.000');
  delete window.GA_Disparos;
  assert.deepEqual(json(G.comPendente([{ id: 'a', nivel: 3, xp: 3000 }])), [{ id: 'a', nivel: 3, xp: 3000 }], 'sem a caixa: igual');
});
