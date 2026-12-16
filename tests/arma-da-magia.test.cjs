// 🐉 A arma natural que a magia dá (16/12/2026, ideia 48). A Transformação em
// Dragão com o aprimoramento da mordida e o Toque de Megalokk (Tormenta20,
// capítulo de magias) dão uma arma natural enquanto duram. O ⚡ em mim leva o
// texto da magia à área («arma natural de mordida (1d6, crítico ×2, corte)»),
// e a ficha que está nela ganha a linha nos Ataques — com a Força de agora,
// já somada a da própria magia — e a perde quando a área acaba.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');

function ficha() {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['condicoes-data.js', 'ficha-data.js', 'magias-efeitos-data.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { sincronizarDeArea, atr, normalizar }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, w: window, D: window.GA_FichaData, T: window.GA_MAGIAS_EFEITO };
}
//  a área que o ⚡ em mim criou, com o texto que a conta escreveu
function naArea(h, nome, texto, rel) {
  const a = { existe: true };
  h.w.GA_EfeitosArea = { lidoDe: () => '@local', ativos: () => (a.existe ? { eaf1: { nome } } : {}),
    paraFicha: () => (a.existe ? [{ id: 'eaf1', nome, rel: rel || 'aliado', texto, magia: true }] : []), lerMods: s => h.D.lerEfeito(s) };
  return a;
}

test('🐉 a conta: a mordida só com o aprimoramento dela, o voo com o das asas; os números são os do livro', () => {
  const { D, T } = ficha();
  const dr = T['transformacao-em-dragao'];
  assert.doesNotMatch(D.efeitoDaMagia(dr, { apr: [], esc: 'fogo' }).a, /arma natural|voo/);
  //  (ideia 56) quem já tem mordida: a dela sobe dois passos (tests/poder-em-voce.test.cjs)
  assert.match(D.efeitoDaMagia(dr, { apr: [3], esc: 'fogo' }).a, / · arma natural de mordida \(1d6, crítico ×2, corte; se já tiver, \+2 passos\)$/);
  assert.match(D.efeitoDaMagia(dr, { apr: [2], esc: 'fogo' }).a, / · deslocamento de voo 18m$/);
  const mg = T['toque-de-megalokk'];
  assert.match(D.efeitoDaMagia(mg, {}).a, /arma natural de chifre \(1d6, crítico ×2, perfuração\)$/, 'sem escolher, a primeira do livro');
  assert.match(D.efeitoDaMagia(mg, { esc: 'ferrão' }).a, /arma natural de ferrão /);
  assert.match(D.efeitoDaMagia(mg, { apr: [0, 1], esc: 'mordida' }).a, /arma natural de mordida \(1d8, crítico 19\/×2, perfuração\)$/, '+1 na margem e um passo no dano');
  //  o dado, o tipo e a escolha estão no texto da magia (js/magias-data.js)
  const w = {}; vm.runInNewContext(ler('magias-data.js'), { window: w });
  const L = Object.values(w).find(Array.isArray), texto = id => { const m = L.find(x => x.id === id); return [...m.descricao, ...m.aprimoramentos.map(a => a.texto)].join(' '); };
  for (const id of ['transformacao-em-dragao', 'toque-de-megalokk']) {
    const N = T[id].nat, t = texto(id);
    assert.ok(t.includes('(' + (id === 'toque-de-megalokk' ? 'dano ' : '') + N.d + ', crítico x' + N.x + ', ' + N.t + ')'), id);
    if (T[id].esc && N.n === '{E}') T[id].esc.o.forEach(o => assert.ok(t.includes(o), id + ': ' + o));
  }
});

test('🐉 a mordida da Transformação em Dragão entra nos Ataques com a Força da magia e sai quando a área acaba', () => {
  const h = ficha();
  const area = naArea(h, 'Transformação em Dragão', h.D.efeitoDaMagia(h.T['transformacao-em-dragao'], { apr: [3], esc: 'fogo' }).a);
  h.api.criarEabrir({ id: 'a', nome: 'Aria', classes: [{ classe: 'arcanista', nivel: 13 }], atributos: { for: 1, des: 2, con: 1, int: 4, sab: 0, car: 0 },
    ataques: [{ id: 'c', nome: 'Cajado', pericia: 'luta', dano: '1d6+1' }] });
  const f = h.api.minhasFichas()[0];
  assert.equal(h.t.sincronizarDeArea(), true);
  assert.equal(h.t.atr(f, 'for'), 3, 'For 1 + 2 da magia');
  const m = f.ataques.find(a => a.ea === 'eaf1');
  assert.deepEqual([m.nome, m.dano, m.critico, m.tipo, m.pericia], ['Mordida (Transformação em Dragão)', '1d6+3', '', 'corte', 'luta']);
  assert.match(m.notas, /1 PM para um ataque corpo a corpo extra/);
  assert.equal(h.t.sincronizarDeArea(), false, 'já está: nada muda, nada duplica');
  //  o normalizador guarda o elo com a área (a ficha salva e volta com ele)
  assert.equal(h.t.normalizar(json(f)).ataques.find(a => a.nome === m.nome).ea, 'eaf1');
  area.existe = false;
  assert.equal(h.t.sincronizarDeArea(), true);
  assert.deepEqual(json(f.ataques.map(a => a.nome)), ['Cajado'], 'a área acabou: a mordida sai, o cajado fica');
});

test('🐉 o Toque de Megalokk com a margem e o passo; quem está como inimigo na área não ganha arma', () => {
  const h = ficha();
  naArea(h, 'Toque de Megalokk', h.D.efeitoDaMagia(h.T['toque-de-megalokk'], { apr: [0, 1], esc: 'ferrão' }).a);
  h.api.criarEabrir({ id: 'b', nome: 'Bruk', classes: [{ classe: 'druida', nivel: 5 }], atributos: { for: 3, des: 0, con: 2, int: 0, sab: 3, car: -1 } });
  const f = h.api.minhasFichas()[0];
  h.t.sincronizarDeArea();
  assert.deepEqual(json(f.ataques.filter(a => a.ea).map(a => [a.nome, a.dano, a.critico, a.tipo])), [['Ferrão (Toque de Megalokk)', '1d8+3', '19', 'perfuração']]);
  const g = ficha();
  naArea(g, 'Toque de Megalokk', 'arma natural de chifre (1d6, crítico ×2, perfuração)', 'inimigo');
  g.api.criarEabrir({ id: 'c', nome: 'Cora', classes: [{ classe: 'druida', nivel: 5 }] });
  g.t.sincronizarDeArea();
  assert.equal(g.api.minhasFichas()[0].ataques.some(a => a.ea), false);
});
