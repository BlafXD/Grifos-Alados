// ⏸ Fichas não ativas (js/fichas-ativas.js): a marca do mestre, a fila de quando
// o banco recusa, e o que cada ferramenta passa a mostrar.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const fonte = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
const json = v => JSON.parse(JSON.stringify(v));

function banco(inicial) {
  const b = { nos: inicial || {}, recusa: false, ouvintes: [], escritas: [], mudar(p, v) { b.nos[p] = v; b.ouvintes.filter(o => o.p === p).forEach(o => o.cb({ val: () => json(v ?? null) })); } };
  b.ref = p => ({ on(e, cb, er) { const o = { p, cb, er }; b.ouvintes.push(o); if (b.recusaLer) er({ code: 'PERMISSION_DENIED' }); else cb({ val: () => json(b.nos[p] ?? null) }); }, off() { b.ouvintes = b.ouvintes.filter(o => o.p !== p); },
    update(patch) { if (b.recusa) return Promise.reject({ code: 'PERMISSION_DENIED' }); b.escritas.push([p, json(patch)]); const n = { ...(b.nos[p] || {}) }; for (const k in patch) if (patch[k] === null) delete n[k]; else n[k] = patch[k]; b.mudar(p, n); return Promise.resolve(); } });
  return b;
}
function modulo(b, papel = 'mestre', guardado = new Map(), mesaId = 's') {
  let muda; const estado = (p, s) => ({ mesaId: s, souMembro: !!p, transmite: p === 'mestre' || p === 'auxiliar', usuario: { uid: 'u1' } });
  const window = { GA_guardar: (k, v) => { guardado.set(k, v); return true; }, GA_Mesa: { db: () => b, aoMudar(f) { muda = f; f(estado(papel, mesaId)); } } };
  vm.runInContext(fonte('fichas-ativas.js'), vm.createContext({ window, console, localStorage: { getItem: k => guardado.get(k) ?? null }, document: { readyState: 'complete', addEventListener() {}, querySelectorAll: () => [] } }));
  return { A: window.GA_FichasAtivas, guardado, window, trocar: (p, s) => muda(estado(p, s)) };
}
const NO = 'mesas/s/fichasInativas', tick = () => new Promise(r => setImmediate(r));

test('o mestre marca: vale na hora, e o banco recebe só a marca', async () => {
  const b = banco(), { A } = modulo(b); let avisos = 0; A.aoMudar(() => avisos++);
  const p = A.marcar('f1', true);
  assert.equal(A.inativa('f1'), true, 'antes mesmo de o banco responder'); assert(avisos > 0);
  assert.equal(await p, true); assert.deepEqual(b.escritas, [[NO, { f1: true }]]); assert.equal(A.inativa('f2'), false);
  await A.marcar('f1', false); assert.equal(A.inativa('f1'), false); assert.deepEqual(b.nos[NO], {});
});
test('jogador e espectador leem, mas não marcam', async () => {
  for (const papel of ['jogador', 'espectador']) {
    const b = banco({ [NO]: { f1: true } }), { A } = modulo(b, papel);
    assert.equal(A.inativa('f1'), true); assert.equal(A.pode(), false);
    assert.equal(await A.marcar('f2', true), false); assert.equal(A.inativa('f2'), false); assert.equal(b.escritas.length, 0);
  }
  assert.equal(modulo(banco(), 'auxiliar').A.pode(), true);
});
test('sem a regra no banco: vale neste navegador, sobrevive ao F5, e sobe sozinha depois', async () => {
  const b = banco(); b.recusa = true; b.recusaLer = true;
  const um = modulo(b);
  assert.equal(await um.A.marcar('f1', true), false); assert.equal(um.A.inativa('f1'), true); assert.match(um.A.recusa(), /Cole as regras novas/);
  const f5 = modulo(b, 'mestre', um.guardado); assert.equal(f5.A.inativa('f1'), true); assert.match(f5.A.recusa(), /Cole as regras novas/);
  b.recusa = b.recusaLer = false;
  const depois = modulo(b, 'mestre', um.guardado); await tick(); await tick();
  assert.deepEqual(b.nos[NO], { f1: true }); assert.equal(depois.A.recusa(), ''); assert.equal(depois.A.inativa('f1'), true);
  assert.deepEqual(JSON.parse(um.guardado.get('grifosAlados.fichasInativas@s')).fila, {});
});
test('a marca de outro aparelho chega ao vivo, e a de uma mesa não vaza para outra', () => {
  const b = banco({ [NO]: { f1: true } }), { A, trocar } = modulo(b);
  b.mudar(NO, { f2: true }); assert.equal(A.inativa('f1'), false); assert.equal(A.inativa('f2'), true);
  trocar('mestre', 'outra'); assert.equal(A.inativa('f2'), false);
  trocar('', ''); assert.equal(A.inativa('f2'), false); assert.equal(A.pode(), false);
  trocar('mestre', 's'); assert.equal(A.inativa('f2'), true);
});
test('lixo no banco ou no navegador não vira marca', async () => {
  const b = banco({ [NO]: { f1: 'sim', f2: true, f3: 0 } }), { A } = modulo(b);
  assert.equal(A.inativa('f1'), false); assert.equal(A.inativa('f2'), true); assert.equal(A.inativa('f3'), false); assert.equal(A.inativa('toString'), false); assert.equal(A.inativa(undefined), false);
  assert.equal(await A.marcar('a/b', true), false); assert.equal(await A.marcar('', true), false); assert.equal(b.escritas.length, 0);
  const g = new Map([['grifosAlados.fichasInativas@s', '{"banco":[],"fila":{"x":"sim"}}']]); assert.equal(modulo(banco(), 'mestre', g).A.inativa('x'), false);
  assert.doesNotThrow(() => modulo(banco(), 'mestre', new Map([['grifosAlados.fichasInativas@s', 'não é json']])));
});

// ── o que as ferramentas passam a ver ────────────────────────────────
function ficha(inativas) {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {}, GA_FichasAtivas: { inativa: id => inativas.includes(id), aoMudar() {}, pode: () => true, recusa: () => '' },
    GA_FichaMesa: { estado: () => ({ sala: 's' }), publicar() {}, guardarNaConta() {} }, GA_Mesa: { estado: () => ({ transmite: true, mesaId: 's' }), transmite: () => true } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null }, localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['ficha-data.js', 'ficha.js']) vm.runInContext(fonte(a), ctx, { filename: a });
  const F = window.GA_Ficha, nova = (id, nome) => ({ id, nome, mesa: 's', pv: { atual: 10 }, inventario: [], classes: [{ classe: 'guerreiro', nivel: 2 }] });
  F.receberDaMesa({ ana: { aelin: nova('aelin', 'Aelin'), kael: nova('kael', 'Kael') } }, 'mestre');
  return F;
}
test('Grupo e rolagem secreta: a não ativa some', () => {
  assert.deepEqual(json(ficha([]).grupo().map(f => f.nome).sort()), ['Aelin', 'Kael']);
  const F = ficha(['kael']); assert.deepEqual(json(F.grupo().map(f => f.nome)), ['Aelin']); assert.equal(F.bonusDe('kael', { tipo: 'pericia', chave: 'percepcao' }), null);
});
test('iniciativa, baú e Caderno: a não ativa continua à vista, mas marcada', () => {
  const F = ficha(['kael']), m = l => json(l.map(f => [f.nome, f.inativa]).sort());
  assert.deepEqual(m(F.visiveis()), [['Aelin', false], ['Kael', true]]); assert.deepEqual(m(F.bau.fichas()), [['Aelin', false], ['Kael', true]]); assert.deepEqual(m(F.referenciasCaderno()), [['Aelin', false], ['Kael', true]]);
});
test('a ficha em si não muda: nada é gravado nela', () => {
  assert.equal(JSON.stringify(ficha(['kael']).visiveis().find(f => f.id === 'kael').pv), JSON.stringify(ficha([]).visiveis().find(f => f.id === 'kael').pv));
  assert(!/f\.(inativa|fora) *=[^=]/.test(fonte('ficha.js')), 'a marca não pode morar na ficha');
});
test('iniciativa: a ficha de teste, mesmo mexida por último, não toma o lugar da que está em jogo', () => {
  const src = fonte('iniciativa.js'), i = src.indexOf('  function maisNova('), j = src.indexOf('  // ── ASSINATURAS');
  const aqui = { chave: s => String(s || '').trim().toLowerCase(), window: {}, mesa: { mesaId: 's' }, fichasVisiveis: () => [] };
  const ini = vm.runInNewContext('(function(){' + src.slice(i, j) + '; return { fichaDaLinha, fichaDoMembro }; })()', aqui);
  const L = [{ id: 'a', dono: 'ana', nome: 'Aelin', jogador: 'Ana', mesa: 's', atualizadoEm: 1 }, { id: 'k', dono: 'ana', nome: 'Kael', jogador: 'Ana', mesa: 's', atualizadoEm: 9, inativa: true }];
  assert.equal(ini.fichaDoMembro('ana', L).id, 'a'); assert.equal(ini.fichaDaLinha({ tipo: 'jogador', uid: 'ana', nome: 'qualquer' }, L).id, 'a'); assert.equal(ini.fichaDaLinha({ tipo: 'jogador', nome: 'Ana' }, L).id, 'a');
  assert.equal(ini.fichaDaLinha({ tipo: 'jogador', fichaId: 'k', nome: 'Kael' }, L).id, 'k', 'quem já está na lista continua com o PV');
  assert.equal(ini.fichaDaLinha({ tipo: 'jogador', nome: 'Kael' }, L).id, 'k', 'o nome escrito à mão pelo mestre vale');
  assert.equal(ini.fichaDoMembro('ana', [L[1]]), null, 'só fichas de teste: a pessoa não entra na montagem');
});
