const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const plain = v => JSON.parse(JSON.stringify(v));

//  um sorteio com semente: a falha se repete
function semente(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function ambiente(s = 7) {
  const window = { GA_esc: String, GA_nl2br: String, addEventListener() {}, GA_guardar() { return true; },
    GA_semAcento: v => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), GA_Sala: { chave: k => k } };
  const c = vm.createContext({ window, GA_Sala: window.GA_Sala, console, setTimeout, clearTimeout,
    document: { readyState: 'loading', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {} }, Math: Object.assign(Object.create(Math), { random: semente(s) }) });
  for (const f of ['ficha-data.js', 'loja_completa.js', 'itens-descricoes-data.js', 'itens-descricoes-extra-data.js', 'materiais-data.js', 'itens-descricoes.js',
    'magias-data.js', 'criacao-itens-data.js', 'recompensas.js', 'itens-especiais-data.js', 'itens-especiais.js'])
    vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8') + (f === 'itens-descricoes.js' ? ';window.ItensDescricoes && (globalThis.ItensDescricoes = window.ItensDescricoes);' : ''), c, { filename: f });
  //  a colagem da ficha passa por aqui: usa a função de verdade
  const src = fs.readFileSync(path.join(root, 'js', 'script.js'), 'utf8');
  const a = src.indexOf('window.GA_limparQuebras ='), b = src.indexOf('// ── DOCUMENTO INERTE');
  vm.runInContext(src.slice(a, b), c);
  return { D: window.GA_ITENS_ESPECIAIS, E: window.GA_ItensEspeciais, window, c };
}

test('as tabelas d% de itens inteligentes cobrem 1 a 100 sem buraco nem sobra', () => {
  const { D } = ambiente();
  for (const t of [D.CAPACIDADES, D.PODERES_MENORES, D.PODERES_MAIORES]) {
    let prox = 1;
    for (const x of t) { assert.equal(x.min, prox); prox = x.max + 1; }
    assert.equal(prox, 101);
  }
  assert.equal(D.PODERES_MENORES.length, 16);
  assert.equal(D.PODERES_MAIORES.length, 16);
  assert.equal(D.MALDICOES.filter(m => m.g.includes('arma')).length, 15);
  assert.equal(D.MALDICOES.filter(m => m.g.includes('outros')).length, 17);
});

test('toda magia da Tabela 3-14 existe na base e toda perícia usa o atributo da ficha', () => {
  const { D, window } = ambiente();
  for (const p of [...D.PODERES_MENORES, ...D.PODERES_MAIORES]) if (p.magia) assert.ok(window.GA_MAGIAS.find(m => m.nome === p.magia), p.magia);
  for (const [nome, atr] of Object.entries(D.PERICIA_ATR)) assert.equal(window.GA_FichaData.PERICIAS.find(p => p.nome === nome).atr, atr, nome);
  for (const nome of Object.keys(D.CATEGORIA_NOMEADOS))
    assert.ok(['arma', 'armadura', 'esoterico'].some(t => window.GA_ItensNomeados[t].some(r => r.item === nome)), nome);
});

test('a conta da mente bate com o exemplo e com o Lorde Enxame do livro', () => {
  const { E, D } = ambiente();
  const it = E.novoItem();
  it.base.categoria = 'maior';
  // exemplo da p. 269: maior (15), 3 menores, 1 maior, Int 3 Sab 4 Car 0, fala = 28
  Object.assign(it.mente, { total: { int: 12, sab: 12, car: 8 }, dCap: 80, dCom: 60, dPod: 80, menores: [0, 1, 2], maiores: [0] });
  assert.deepEqual(plain(E.calcMente(it).atr), { int: 3, sab: 4, car: 0 });
  assert.equal(E.calcMente(it).ego, 28);
  assert.equal(E.calcMente(it).pm, 17 + 7);
  // Lorde Enxame (p. 275): artefato, Int 5, Sab 2, Car 4, 31 PM, CD 25 (Int), Conhecimento +21
  it.base.categoria = 'artefato';
  Object.assign(it.mente, { total: { int: 16, sab: 8, car: 14 }, dCap: 80, chave: 'int', menores: [10, 12, 14], maiores: [0] });
  it.mente.total = { int: 16, sab: 8, car: 16 };
  const c = E.calcMente(it);
  assert.deepEqual(plain(c.atr), { int: 5, sab: 2, car: 4 });
  assert.equal(c.pm, 31);
  assert.equal(c.cd, 25);
  assert.equal(c.pericias.find(p => p.nome === 'Conhecimento').bonus, 21);
  assert.equal(c.pericias.find(p => p.nome === 'Enganação').bonus, 20);
  assert.equal(c.pericias.find(p => p.nome === 'Percepção').bonus, 18);
  assert.ok(D.CATEGORIAS.artefato.nivel === 20);
});

test('atributo negativo desconta do ego, e a soma zero não dá nem tira', () => {
  const { E } = ambiente();
  const it = E.novoItem();
  it.base.categoria = 'artefato';
  Object.assign(it.mente, { total: { int: 12, sab: 3, car: 18 }, dCap: 60, dCom: 60, menores: [0, 1, 2], maiores: [0] });
  const c = E.calcMente(it);   // Int 2, Sab 0, Car 4: soma 6
  assert.equal(c.ego, 20 + 6 + 3 + 2 + 1);
  it.mente.total.sab = 3; it.mente.dCap = 1; // Int 0, Sab -2, Car 2: soma 0
  assert.equal(E.calcMente(it).ego, 20 + 0 + 3 + 2 + 1);
});

test('encanto que conta como dois traz o pré-requisito junto; os que exigem pedem o outro no item', () => {
  const { E } = ambiente();
  const pode = (t, c, l, n) => E.encantoPode(t, c, l, n);
  assert.equal(pode('arma', 'menor', [], 'Magnífica'), false);
  assert.equal(pode('arma', 'medio', [], 'Magnífica'), true);
  assert.equal(pode('arma', 'maior', ['Flamejante'], 'Magnífica'), true);          // a Lança da Fênix
  assert.equal(pode('arma', 'maior', ['Formidável'], 'Magnífica'), false);
  assert.equal(pode('arma', 'maior', ['Magnífica'], 'Formidável'), false);
  assert.equal(pode('arma', 'medio', [], 'Manáfaga'), false);
  assert.equal(pode('arma', 'maior', ['Magnífica'], 'Manáfaga'), true);
  assert.equal(pode('escudo', 'menor', [], 'Ancorada'), false);
  assert.equal(pode('armadura', 'menor', [], 'Animado'), false);
  assert.equal(pode('esoterico', 'medio', [], 'Majestoso'), false);
  assert.equal(pode('esoterico', 'maior', ['Frugal'], 'Majestoso'), true);
});

test('600 itens sorteados, nos três modos, saem sempre legais', () => {
  const { E, D } = ambiente(20261128);
  const vistos = new Set();
  for (let i = 0; i < 600; i++) {
    const it = E.novoItem();
    it.modo = ['inteligente', 'amaldicoado', 'ambos'][i % 3];
    E.gerar(it, {});
    const b = it.base, lim = D.CATEGORIAS[b.categoria].encantos;
    assert.ok(b.nome, 'sem nome ' + JSON.stringify(b));
    assert.doesNotMatch(b.nome, /\(\d+\)$/);
    if (b.origem === 'encantado') {
      assert.ok(E.vagasUsadas(b.tipo, b.encantos.map(e => e.nome)) <= lim);
      if (b.categoria !== 'mundano') assert.ok(b.encantos.length >= 1, JSON.stringify(b));
    } else assert.equal(b.encantos.length, 0);
    if (it.modo !== 'amaldicoado') {
      assert.notEqual(b.categoria, 'mundano');
      const q = D.CAPACIDADES.find(x => it.mente.dPod >= x.min && it.mente.dPod <= x.max);
      assert.equal(new Set(it.mente.menores).size, q.menores);
      assert.equal(new Set(it.mente.maiores).size, q.maiores);
    }
    if (it.modo !== 'inteligente') {
      assert.ok(it.maldicoes.length >= 1 && it.maldicoes.length <= 3);
      assert.equal(new Set(it.maldicoes.map(m => m.id)).size, it.maldicoes.length);
      for (const m of it.maldicoes) assert.ok(D.MALDICOES.find(x => x.id === m.id).g.includes(b.tipo === 'arma' ? 'arma' : 'outros'));
    }
    vistos.add(b.tipo + '/' + b.origem);
    for (const v of ['visto', 'revelado', 'mestre']) {
      const t = E.textoFicha(it, v);
      assert.doesNotMatch(t, /undefined|NaN|\{cd\}|\{esc\}|null/, t);
      for (const p of E.partesDiscord(it, v)) assert.ok(p.length <= 2000 && p.length > 0);
    }
    //  guardar e reabrir não muda nada
    assert.deepEqual(plain(E.completar(plain(it))), plain(it));
  }
  assert.ok(vistos.size >= 9, [...vistos].join());
});

test('o texto da ficha sobrevive à colagem: nenhuma linha se junta com a outra', () => {
  const { E, c } = ambiente(99);
  for (let i = 0; i < 90; i++) {
    const it = E.novoItem();
    it.modo = ['inteligente', 'amaldicoado', 'ambos'][i % 3];
    E.gerar(it, {});
    const t = E.textoFicha(it, 'mestre');
    c.entrada = t;
    const colado = vm.runInContext('window.GA_limparQuebras(entrada)', c);
    assert.deepEqual(colado.split('\n'), t.split('\n').map(x => x.trim()).filter(Boolean));
  }
});

test('"o que se vê" não entrega encanto, mente, maldição nem segredo', () => {
  const { E, D } = ambiente(5);
  for (let i = 0; i < 120; i++) {
    const it = E.novoItem();
    it.modo = 'ambos';
    E.gerar(it, {});
    const t = E.textoFicha(it, 'visto');
    assert.doesNotMatch(t, /Ego|MALDI|Pontos de mana|inteligente|amaldiçoado|Preço|ENCANTOS/);
    for (const s of ['objetivo', 'evento', 'origem', 'pista', 'quebra', 'personalidade']) assert.ok(!t.includes(it.historia[s]), s);
    assert.ok(!t.includes(it.historia.nome));
    if (it.base.origem === 'nomeado') assert.ok(!t.includes(it.base.nome), it.base.nome);
    for (const m of it.maldicoes) assert.ok(!t.includes(D.MALDICOES.find(x => x.id === m.id).efeito.slice(0, 25)));
    const r = E.textoFicha(it, 'revelado');
    for (const s of ['objetivo', 'evento', 'origem', 'quebra']) assert.ok(!r.includes(it.historia[s]), 'revelado entrega ' + s);
    assert.ok(E.textoFicha(it, 'mestre').includes(it.historia.quebra));
  }
});

test('o nível do portador vira CD, e o Desengonçado pesa +2 espaços só quando revelado', () => {
  const { E } = ambiente();
  const it = E.novoItem();
  it.modo = 'amaldicoado';
  Object.assign(it.base, { tipo: 'armadura', nome: 'Cota de malha', categoria: 'mundano' });
  it.maldicoes = [{ id: 'desastrado' }, { id: 'desengoncado' }];
  E.arrumar(it);
  assert.match(E.textoFicha(it, 'revelado'), /CD 10 \+ seu nível/);
  it.nivelPortador = 7;
  assert.match(E.textoFicha(it, 'revelado'), /CD 17/);
  const esp = v => parseFloat(E.textoFicha(it, v).match(/Espaços: ([\d,]+)/)[1].replace(',', '.'));
  assert.equal(esp('revelado') - esp('visto'), 2);
});

test('virar inteligente sorteia uma mente, e mexer depois não sorteia de novo', () => {
  const { E } = ambiente(31);
  const it = E.novoItem();
  it.modo = 'amaldicoado';
  E.gerar(it, {});
  it.modo = 'ambos';
  E.arrumar(it);
  assert.notDeepEqual(plain(it.mente.total), { int: 10, sab: 10, car: 10 });
  const antes = plain(it.mente);
  E.arrumar(it);
  assert.deepEqual(plain(it.mente), antes);
});

test('dado salvo estragado não derruba a oficina', () => {
  const { E } = ambiente();
  for (const x of [null, 3, 'x', {}, { base: 5, mente: null, maldicoes: 'a', travas: 1 }, { base: { tipo: 'xyz', origem: 'q', categoria: 'zz', encantos: [null, { nome: 'Inexistente' }] }, maldicoes: [{ id: 'nada' }, null] }])
    assert.ok(E.textoFicha(E.completar(x), 'mestre').length > 10);
});
