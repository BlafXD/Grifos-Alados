// ✨ "O site atualizou" (js/versao.js e api/versao.js, 08/12/2026)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
function montar(respostas) {
  const ouv = {}, el = { hidden: true, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener(t, f) { ouv[t] = f; } };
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
const ok = v => ({ status: 200, corpo: { v } });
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
test('api/versao devolve o commit da Vercel, com cache curto na borda', () => {
  const h = {}; let corpo = '';
  process.env.VERCEL_GIT_COMMIT_SHA = 'abc123';
  require('../api/versao.js')({}, { setHeader(k, v) { h[k] = v; }, end(s) { corpo = s; } });
  delete process.env.VERCEL_GIT_COMMIT_SHA;
  assert.deepEqual(JSON.parse(corpo), { v: 'abc123' });
  assert.match(h['Cache-Control'], /s-maxage=60/);
});
