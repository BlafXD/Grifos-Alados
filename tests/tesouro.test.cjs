// 🎁 o tesouro em custódia (js/tesouro.js): nada se perde, nada dobra.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const w = { GA_esc: String, GA_limparHtml: String, addEventListener() {} };
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/tesouro.js'), 'utf8'),
  vm.createContext({ window: w, document: { readyState: 'loading', addEventListener() {} }, setInterval() {}, setTimeout, clearTimeout, console, navigator: {} }));
const T = w.GA_Tesouro.puro;
const igual = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const pacote = o => Object.assign({ tipo: 'mestre', de: 'm', estado: 'aberto', alvos: { a: 'Ana', b: 'Bia' }, t0: 1000, t: 1000,
  itens: { x: { nome: 'Poção', qtd: 3, q: 3, espacos: 0.5, cada: true, pecas: '{}' }, e: { nome: 'Espada', qtd: 1, q: 1, espacos: 1, cada: true, pecas: '{"ataque":{"nome":"Espada"}}' } } }, o);
const ana = { uid: 'a', ficha: 'fa', fichaNome: 'Ana' }, bia = { uid: 'b', ficha: 'fb', fichaNome: 'Bia' };

test('pegar baixa o saldo e grava o recibo juntos; ninguém leva mais do que há', () => {
  let p = T.aplicarPega(pacote(), 'o1', ana, { l: { x: 2 }, t: 500 }, 1);
  assert.equal(p.itens.x.q, 1); assert.equal(p.t, 500); igual(p.pegas.o1.l, { x: 2 });
  p = T.aplicarPega(p, 'o2', bia, { l: { x: 9, e: 1 }, t: 9999 }, 2);
  igual(p.pegas.o2.l, { x: 1, e: 1 }); assert.equal(p.pegas.o2.t, 500);
  assert.equal(p.estado, 'fechado', 'esvaziou, fecha');
  assert.equal(T.aplicarPega(p, 'o3', ana, { l: { x: 1 } }, 3), null);
});
test('o mesmo recibo não vale duas vezes; estranho e pacote fechado não levam', () => {
  const p = T.aplicarPega(pacote(), 'o1', ana, { t: 10 }, 1);
  assert.equal(T.aplicarPega(p, 'o1', ana, { t: 10 }, 1), null);
  assert.equal(T.aplicarPega(pacote(), 'o', { uid: 'z' }, { t: 1 }, 1), null);
  for (const estado of ['preparando', 'fechado']) assert.equal(T.aplicarPega(pacote({ estado }), 'o', ana, { t: 1 }, 1), null);
});
test('dividir igual: cada um só até a sua parte, mesmo em duas vezes', () => {
  let p = pacote({ dividir: true });
  p = T.aplicarPega(p, 'o1', ana, { t: 300 }, 1); p = T.aplicarPega(p, 'o2', ana, { t: 900 }, 2);
  assert.equal(p.t, 500); assert.equal(T.tetoT(p, 'a'), 0); assert.equal(T.tetoT(p, 'b'), 500);
});
test('o total se conserva em qualquer sequência de pegas e na devolução', () => {
  for (let v = 0; v < 300; v++) {
    let p = pacote({ tipo: 'entrega' }), n = 0;
    for (let i = 0; i < 8; i++) p = T.aplicarPega(p, 'o' + n++, i % 2 ? ana : bia, { l: { x: v * i % 4, e: v % 2 }, t: (v * 37 * i) % 400 }, 1) || p;
    p = Object.assign({}, p, { estado: 'fechado' });
    p = T.aplicarPega(p, 'volta', { uid: 'm', volta: true, ficha: 'fm', fichaNome: 'M' }, { l: { x: 99, e: 99 }, t: 1e6 }, 1) || p;
    const g = Object.values(p.pegas || {}), s = k => g.reduce((t, x) => t + (x.l[k] || 0), 0);
    assert.equal(s('x'), 3); assert.equal(s('e'), 1);
    assert.equal(Math.round(g.reduce((t, x) => t + x.t, 0) * 100), 100000); assert(!T.temResto(p));
  }
});
test('só devolve depois de fechar; e só fecha sozinho quando TODOS recusam', () => {
  assert.equal(T.aplicarPega(pacote(), 'o', { uid: 'm', volta: true }, { t: 1 }, 1), null);
  assert(!T.todosRecusaram(pacote({ recusas: { a: true } }))); assert(T.todosRecusaram(pacote({ recusas: { a: true, b: true } })));
});
test('o ataque viaja com o item inteiro; o monte "no total" se reparte', () => {
  const p = pacote(); igual(T.itensDaPega(p, { l: { e: 1 } })[0].pecas, { ataque: { nome: 'Espada' } });
  p.itens.c = { nome: 'Corda', qtd: 4, q: 4, espacos: 2, cada: false, pecas: '{}' };
  assert.equal(T.itensDaPega(p, { l: { c: 1 } })[0].espacos, 0.5);
});
test('colar texto: dinheiro em qualquer moeda, quantidade e itens', () => {
  const r = T.lerTexto('• 1.000 T$\n2 TO\n50 TC\nT$ 350,50\n2x Poção de Curar Ferimentos\nAdaga x3\nEspada longa certeira\nTesouro: 10 tibares\n100 T$ (Tibares de Prata)');
  assert.equal(r.t, 1000 + 20 + 5 + 350.5 + 10 + 100);
  igual(r.itens, [{ nome: 'Poção de Curar Ferimentos', qtd: 2 }, { nome: 'Adaga', qtd: 3 }, { nome: 'Espada longa certeira', qtd: 1 }]);
});

// ── as regras do banco ──
const f = ['firebase-rules.json', 'Inútil/firebase-rules.json'].map(x => path.join(__dirname, '..', x)).find(x => fs.existsSync(x));
const SEM = f ? false : 'sem firebase-rules.json';
const R = f && JSON.parse(fs.readFileSync(f, 'utf8')).rules;
const pegar = (o, k) => k.reduce((v, x) => (v == null ? undefined : v[x]), o);
const snap = (o, k) => { const v = pegar(o, k); return { val: () => (v === undefined ? null : v), exists: () => v !== undefined && v !== null,
  child: c => snap(o, k.concat(String(c).split('/'))), hasChildren: l => l.every(x => v && v[x] != null), isString: () => typeof v === 'string', isNumber: () => typeof v === 'number', isBoolean: () => typeof v === 'boolean' }; };
function pode(cam, valor, uid, banco) {
  const k = cam.split('/'), dep = JSON.parse(JSON.stringify(banco)); let o = dep;
  k.slice(0, -1).forEach(x => { o = o[x] = o[x] || {}; }); if (valor === null) delete o[k.at(-1)]; else o[k.at(-1)] = valor;
  const ev = (e, c, caps) => vm.runInNewContext(e, { auth: { uid, token: {} }, root: snap(banco, []), data: snap(banco, c), newData: snap(dep, c), ...caps });
  const desce = (r, x) => (r && Object.hasOwn(r, x) ? x : r && Object.keys(r).find(y => y[0] === '$'));
  let r = R, caps = {}, ok = false;
  for (let i = 0; i <= k.length; i++) {
    const c = k.slice(0, i);
    if (r['.write'] && ev(r['.write'], c, caps)) ok = true;
    if (i < k.length && i && valor !== null && r['.validate'] && !ev(r['.validate'], c, caps)) return false;
    if (i === k.length) break;
    const n = desce(r, k[i]); if (!n) { r = null; break; } if (n[0] === '$') caps[n] = k[i]; r = r[n];
  }
  const val = (r2, c, v, cp) => { if (v === null || v === undefined || !r2) return true;
    if (r2['.validate'] && !ev(r2['.validate'], c, cp)) return false;
    return typeof v !== 'object' || Object.keys(v).every(x => { const n = desce(r2, x); return !n || val(r2[n], c.concat(x), v[x], n[0] === '$' ? { ...cp, [n]: x } : cp); }); };
  return ok && val(r, k, valor, caps);
}
const banco = () => ({ mesas: { s: { dono: 'm', membros: { m: { papel: 'mestre' }, a: { papel: 'jogador' }, b: { papel: 'jogador' }, e: { papel: 'espectador' } },
  tesouros: { p1: pacote({ de: 'm' }) } } } });
test('banco: pegar do que é para mim passa; aumentar saldo, trocar dono, pegar em nome de outro e apagar, não', { skip: SEM }, () => {
  const B = banco(), C = 'mesas/s/tesouros/p1', p = B.mesas.s.tesouros.p1;
  const dep = T.aplicarPega(p, 'o1', ana, { l: { x: 1 }, t: 100 }, 1);
  assert(pode(C, dep, 'a', B)); assert(!pode(C, dep, 'b', B), 'recibo da Ana assinado pela Bia'); assert(!pode(C, dep, 'e', B));
  assert(!pode(C, { ...dep, t: 2000 }, 'a', B)); assert(!pode(C, { ...dep, de: 'a' }, 'a', B)); assert(!pode(C, null, 'a', B));
  const q = JSON.parse(JSON.stringify(dep)); q.itens.x.q = 50; assert(!pode(C, q, 'a', B));
  assert(!pode(C + '/recusas/a', true, 'z', B));
  assert(pode(C + '/recusas/a', true, 'a', B));
});
test('banco: jogador cria entrega dele, não tesouro do mestre; desfaz só a que não abriu', { skip: SEM }, () => {
  const B = banco(), C = 'mesas/s/tesouros/e1', e = pacote({ tipo: 'entrega', de: 'a', alvos: { b: 'Bia' }, estado: 'preparando' });
  assert(pode(C, e, 'a', B)); assert(!pode(C, e, 'b', B)); assert(!pode(C, { ...e, tipo: 'mestre' }, 'a', B));
  B.mesas.s.tesouros.e1 = e; assert(pode(C, null, 'a', B)); assert(pode(C + '/estado', 'aberto', 'a', B));
  B.mesas.s.tesouros.e1 = { ...e, estado: 'aberto' }; assert(!pode(C, null, 'a', B)); assert(pode(C, null, 'm', B));
});
test('banco: registro só acrescenta e assinado; relógio secreto e regras são do mestre', { skip: SEM }, () => {
  const B = banco(); B.mesas.s.registro = { r0: { q: 'x', de: 'a' } };
  assert(pode('mesas/s/registro/r1', { q: 'x', de: 'a' }, 'a', B)); assert(!pode('mesas/s/registro/r1', { q: 'x', de: 'b' }, 'a', B));
  assert(!pode('mesas/s/registro/r0', { q: 'y', de: 'a' }, 'a', B)); assert(!pode('mesas/s/registro/r0', null, 'a', B)); assert(pode('mesas/s/registro', null, 'm', B));
  for (const n of ['relogios/r', 'relogiosSecretos/r', 'regrasMesa/x']) { assert(pode('mesas/s/' + n, true, 'm', B)); assert(!pode('mesas/s/' + n, true, 'a', B)); }
  assert(pode('mesas/s/elenco/a', { f: 'Ana' }, 'a', B)); assert(!pode('mesas/s/elenco/b', { f: 'x' }, 'a', B));
});
// 🏺 (08/12/2026) os artefatos dos livros no 📖 Livro do Disparador
test('artefatos: a busca acha pelo nome e por "artefato", e o item leva a fonte e o resumo das regras', () => {
  w.GA_semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  w.GA_nl2br = s => String(s).replace(/\n/g, '<br>');
  const G = w.GA_Tesouro;
  const nomes = h => [...String(h).matchAll(/data-nome="([^"]+)"/g)].map(m => m[1]);
  const todos = nomes(G._buscar('artefato'));
  assert.equal(todos.length, 21, '5 do Tormenta20, 8 do Heróis, 6 do Deuses de Arton e 2 do Ameaças');
  assert.ok(['Espada-Deus', 'Rubi da Virtude', 'Kailash', 'Holy Avenger', 'Coroa da União Púrpura', 'Amuleto do Abutre'].every(n => todos.includes(n)));
  igual(nomes(G._buscar('holy')), ['Holy Avenger']);
  assert.match(G._buscar('holy'), /🏺 Holy Avenger<small>Artefato · Deuses de Arton p\. 247<\/small>/);
  const it = G._itemDaBusca('Escudo Impérvio');
  assert.equal(it.obs, '🏺 Artefato');
  assert.match(it.notas, /^Fonte: Heróis de Arton, p\. 274<br><br>Escudo pesado/);
  assert.match(it.notas, /redução de dano 30/);
  igual(G._itemDaBusca('Coisa que não existe'), { nome: 'Coisa que não existe', qtd: 1 });
});
