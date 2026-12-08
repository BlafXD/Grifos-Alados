// ✨ "O site atualizou" (js/versao.js e api/versao.js, 08/12/2026)
// 📰 ideia 18: a frase do que mudou (novidade.json) embaixo do título
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
function montar(respostas) {
  const ouv = {}, el = { hidden: true, attrs: {}, className: '', innerHTML: '', setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener(t, f) { ouv[t] = f; } };
  let criado = false, recarregou = 0, pedidos = 0;
  const document = { hidden: false, body: { insertAdjacentHTML() { criado = true; } }, getElementById: () => (criado ? el : null), addEventListener() {} };
  const fila = respostas.slice();
  const fetch = () => { pedidos++; const r = fila.shift(); return Promise.resolve({ ok: r.status === 200, status: r.status, json: () => Promise.resolve(r.corpo) }); };
  const w = { addEventListener() {} };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/versao.js'), 'utf8'),
    vm.createContext({ window: w, document, fetch, location: { protocol: 'https:', reload() { recarregou++; } }, setInterval() {}, Date, Promise }));
  const clicar = qual => ouv.click({ target: { closest: () => ({ getAttribute: () => qual }) } });
  return { G: w.GA_Versao, el, clicar, recarregou: () => recarregou, pedidos: () => pedidos };
}
const ok = (v, n) => ({ status: 200, corpo: n === undefined ? { v } : { v, n } });
test('versão nova no ar: o aviso aparece; ✕ esconde até sair outra; 🔄 recarrega', async () => {
  const t = montar([ok('a1'), ok('a1'), ok('b2'), ok('b2'), ok('c3')]);
  await t.G.conferir();                       // a do carregamento: guarda a1
  await t.G.conferir(); assert.equal(t.el.hidden, true, 'mesma versão: nada');
  await t.G.conferir(); assert.equal(t.el.hidden, false, 'b2 no ar: aparece');
  t.clicar('fechar'); assert.equal(t.el.hidden, true);
  await t.G.conferir(); assert.equal(t.el.hidden, true, 'a mesma b2 não volta');
  await t.G.conferir(); assert.equal(t.el.hidden, false, 'c3: volta');
  t.clicar('recarregar'); assert.equal(t.recarregou(), 1);
});
test('fora da Vercel (404) ou sem versão: para de perguntar e não mostra nada', async () => {
  const t = montar([{ status: 404 }]);
  await t.G.conferir(); await t.G.conferir();
  assert.equal(t.pedidos(), 1); assert.equal(t.G._estado().parado, true);
  const u = montar([ok('')]);
  await u.G.conferir(); await u.G.conferir();
  assert.equal(u.pedidos(), 1);
});
test('📰 a frase do que mudou: só aparece se for NOVA (esquecer de trocar não repete a velha)', async () => {
  const t = montar([ok('a1', 'Loja nova'), ok('b2', 'Loja nova'), ok('c3', 'Ataque <b>direto</b> & "alvo"')]);
  await t.G.conferir();
  assert.equal(t.G._estado().textoInicial, 'Loja nova');
  await t.G.conferir();
  assert.equal(t.el.hidden, false, 'versão nova: o aviso sai');
  assert.doesNotMatch(t.el.innerHTML, /ga-versao-nov"/, 'a frase é a mesma de quando a página abriu: sem frase');
  assert.equal(t.el.className, 'ga-versao');
  await t.G.conferir();
  assert.match(t.el.innerHTML, /<span class="ga-versao-nov">Ataque &lt;b&gt;direto&lt;\/b&gt; &amp; &quot;alvo&quot;<\/span>/, 'frase nova, escapada');
  assert.equal(t.el.className, 'ga-versao ga-versao--nov');
  assert.match(t.el.innerHTML, /✨ O site atualizou/);
  //  sem `n` (a Vercel antiga, ou arquivo vazio): o aviso de sempre
  const u = montar([ok('a1'), ok('b2')]);
  await u.G.conferir(); await u.G.conferir();
  assert.equal(u.el.hidden, false);
  assert.doesNotMatch(u.el.innerHTML, /ga-versao-nov"/);
});

// ── api/versao.js com um novidade.json de mentira ────────────────────
function api(novidade, env) {
  const module = { exports: {} };
  const req = p => {
    if (p !== '../novidade.json') throw new Error('require inesperado: ' + p);
    if (novidade instanceof Error) throw novidade;
    return novidade;
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../api/versao.js'), 'utf8'), { module, exports: module.exports, require: req, process: { env: env || {} } });
  const h = {}; let corpo = '';
  module.exports({}, { setHeader(k, v) { h[k] = v; }, end(s) { corpo = s; } });
  return { corpo: JSON.parse(corpo), h };
}
test('api/versao devolve o commit da Vercel, com cache curto na borda', () => {
  const r = api({ texto: '' }, { VERCEL_GIT_COMMIT_SHA: 'abc123' });
  assert.deepEqual(r.corpo, { v: 'abc123' });
  assert.match(r.h['Cache-Control'], /s-maxage=60/);
});
test('📰 api/versao manda a frase do novidade.json (uma linha, no máximo 160)', () => {
  assert.deepEqual(api({ texto: '  Loja nova\n  e  bau  ' }, { VERCEL_GIT_COMMIT_SHA: 'abc' }).corpo, { v: 'abc', n: 'Loja nova e bau' });
  assert.equal(api({ texto: 'x'.repeat(300) }, { VERCEL_GIT_COMMIT_SHA: 'abc' }).corpo.n.length, 160);
  //  arquivo quebrado, sem texto ou com texto que não é texto: a versão sai mesmo assim
  assert.deepEqual(api(new SyntaxError('JSON quebrado'), { VERCEL_GIT_COMMIT_SHA: 'abc' }).corpo, { v: 'abc' });
  assert.deepEqual(api({}, { VERCEL_GIT_COMMIT_SHA: 'abc' }).corpo, { v: 'abc' });
  assert.deepEqual(api({ texto: 42 }, { VERCEL_GIT_COMMIT_SHA: 'abc' }).corpo, { v: 'abc' });
  assert.deepEqual(api(null, {}).corpo, { v: '' });
});
test('📰 o novidade.json de verdade é JSON válido e a API acha o caminho dele', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../novidade.json'), 'utf8'));
  assert.equal(typeof j.texto, 'string', 'o campo "texto" precisa existir (pode ficar vazio)');
  const h = {}; let corpo = '';
  process.env.VERCEL_GIT_COMMIT_SHA = 'abc123';
  delete require.cache[require.resolve('../api/versao.js')];
  require('../api/versao.js')({}, { setHeader(k, v) { h[k] = v; }, end(s) { corpo = s; } });
  delete process.env.VERCEL_GIT_COMMIT_SHA;
  const r = JSON.parse(corpo), esperado = j.texto.replace(/\s+/g, ' ').trim().slice(0, 160);
  assert.equal(r.v, 'abc123');
  assert.equal(r.n, esperado || undefined);
});
