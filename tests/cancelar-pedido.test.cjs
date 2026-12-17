// ✕ O mestre cancela o que pediu aos jogadores (js/disparos.js, 17/12/2026): o
// teste ainda sem resposta, o "aplicar" que não chegou e o dano sem decisão.
// Firebase de mentira; nada sai daqui.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente({ uid = 'mestre', mestre = true, banco = {}, aqui = [] } = {}) {
  let aoMesa = null;
  const ouv = [], escritas = [], relogio = [], cartoes = [];
  const ler = p => p.split('/').reduce((o, k) => (o == null ? null : o[k] == null ? null : o[k]), banco);
  const por = (p, v) => { const ks = p.split('/'), ult = ks.pop(); let o = banco; ks.forEach(k => { o = o[k] = o[k] || {}; }); if (v == null) delete o[ult]; else o[ult] = v; };
  const contar = () => ouv.slice().forEach(x => x.cb({ val: () => ler(x.p) }));
  const db = { ref: p => ({
    on(ev, cb) { ouv.push({ p, cb }); cb({ val: () => ler(p) }); return cb; }, off() {},
    set(v) { por(p, j(v)); contar(); return Promise.resolve(); },
    remove() { escritas.push(['remove', p]); por(p, null); contar(); return Promise.resolve(); },
    update(v) { Object.keys(v).forEach(k => { escritas.push(['update', p + '/' + k]); por(p + '/' + k, v[k]); }); contar(); return Promise.resolve(); },
    transaction(fn) { const at = ler(p), n = fn(at == null ? null : j(at)), ok = n !== undefined; if (ok) { escritas.push(['tx', p, n]); por(p, n); contar(); } return Promise.resolve({ committed: ok }); },
  }) };
  const el = () => { const cls = new Set(), e = { style: {}, dataset: {}, _t: '', classList: { add: c => cls.add(c), remove() {}, toggle() {}, contains: c => cls.has(c) }, setAttribute() {}, addEventListener() {},
    set className(v) { v.split(/\s+/).forEach(c => cls.add(c)); if (cls.has('gd-pop')) cartoes.push(e); }, appendChild(c) { c.parentNode = e; }, removeChild(c) { c.parentNode = null; c.fechado = true; }, insertBefore() {},
    querySelector: () => el(), querySelectorAll: () => [], remove() {}, innerHTML: '', textContent: '', value: '' }; return e; };
  const pilha = el();
  const window = {
    GA_esc: s => String(s ?? ''), confirm: () => true, alert(m) { throw new Error(m); },
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: { ehDaqui: id => aqui.includes(id), aplicarDeFora: () => 'ok', aoMudar() {}, vidaDe: () => null, bonusTeste: () => ({ bonus: 4 }) },
    GA_FichaData: { PERICIAS: [{ chave: 'reflexos', nome: 'Reflexos' }], ATRIBUTOS: [] }, GA_CONDICOES: { LISTA: [], TIPOS: [] }, GA_Dados: { avaliar: () => ({ total: 10 }), rolar: () => 12 },
  };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/disparos.js'), 'utf8'), {
    window, console, Promise, Date, Math, JSON, Object, Number, String, Set,
    document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: id => (id === 'gdPilha' ? pilha : null), querySelector: () => null, querySelectorAll: () => [], body: el() },
    setTimeout: fn => { relogio.push(fn); return relogio.length; }, clearTimeout() {},
  }, { filename: 'disparos.js' });
  aoMesa({ mesaId: 'm', souMembro: true, transmite: mestre, escreve: true, usuario: { uid, displayName: uid } });
  return { D: window.GA_Disparos, banco, escritas, cartoes, relogio, contar };
}
const pedido = extra => Object.assign({ tipo: 'rolagem', de: 'mestre', em: Date.now(), lote: 'L1', fichaId: 'fA', fichaNome: 'Lucas', alvo: { tipo: 'pericia', chave: 'reflexos', rotulo: 'Reflexos' }, cd: 20, seFalhar: { dano: 30 } }, extra);
const mesa = disparos => ({ mesas: { m: { disparos, disparosCd: { p1: { cd: 20 }, p2: { cd: 20 } } } } });

test('✕ o que dá para cancelar: o teste sem resposta, o aplicar que não chegou e o dano sem decisão', () => {
  const O = ambiente({ banco: mesa({}) }).D._cancelar.oQue;
  assert.equal(O(pedido()), 'pedido');
  assert.equal(O(pedido({ resposta: { total: 12, d20: 8 } })), '', 'já rolou');
  assert.equal(O(pedido({ resposta: { total: 12, d20: 8 }, aplicado: { danoPendente: true } })), 'dano');
  assert.equal(O(pedido({ resposta: { total: 12, d20: 8 }, aplicado: { danoPendente: true }, danoDecidido: { valor: 30 } })), '');
  assert.equal(O({ tipo: 'aplicar', acao: { dano: 9 } }), 'pedido');
  assert.equal(O({ tipo: 'aplicar', acao: { xp: 500 } }), '', 'o XP tem o desistir dele');
  assert.equal(O({ tipo: 'aplicar', aplicado: { msg: 'Abalado' } }), '');
  assert.equal(O({ tipo: 'clima', nivel: 2 }), '');
  assert.equal(O(null), '');
});

test('✕ cancelar para quem falta: sai o que espera, fica o que já foi respondido, e o aviso de reação vai junto', async () => {
  const aviso = ps => ({ tipo: 'efeito', de: 'mestre', em: Date.now(), acao: { reacao: { t: 'reflexos', alvos: ps.map(p => ({ u: 'x', f: 'fx', n: 'X', p })) } } });
  const M = ambiente({ banco: mesa({ ana: { p1: pedido(), r1: aviso(['p2']) }, bia: { p2: pedido({ fichaId: 'fB', fichaNome: 'Bhardo' }), r2: aviso(['p1']), r3: aviso(['p1', 'outro']) },
    caio: { p3: pedido({ fichaId: 'fC', fichaNome: 'Kally', resposta: { total: 25, d20: 15 } }) }, dani: { p4: pedido({ lote: 'L2' }) } }) });
  const html = M.D._cancelar.html();
  assert.match(html, /data-gd-cancelar-lote="L1">cancelar para quem falta \(2\)</);
  assert.match(html, /Lucas<\/span>[^]*?data-gd-cancelar="ana\/p1"/);
  assert.doesNotMatch(html, /data-gd-cancelar="caio\/p3"/, 'quem rolou não tem o que cancelar');
  assert.equal(await M.D.cancelarLote('L1'), 2);
  const d = M.banco.mesas.m.disparos;
  assert.deepEqual([!!d.ana.p1, !!d.bia.p2, !!d.caio.p3, !!d.dani.p4], [false, false, true, true], 'só os dois que esperavam, só deste pedido');
  assert.deepEqual(M.banco.mesas.m.disparosCd, {}, 'a CD guardada sai também');
  assert.deepEqual([!!d.ana.r1, !!d.bia.r2, !!d.bia.r3], [false, false, true], 'o aviso com outro alvo continua');
  assert.equal(await M.D.cancelarLote('L1'), 0, 'de novo: nada');
});

test('✕ o dano sugerido é retirado sem apagar o resultado do teste', async () => {
  const M = ambiente({ banco: mesa({ ana: { p1: pedido({ resposta: { total: 8, d20: 4 }, aplicado: { em: 1, danoPendente: true } }) } }) });
  assert.match(M.D._cancelar.html(), /data-gd-cancelar="ana\/p1"[^>]*>retirar</);
  assert.equal(await M.D._cancelar.um('ana', 'p1'), true);
  const p = M.banco.mesas.m.disparos.ana.p1;
  assert.deepEqual([p.resposta.total, p.danoDecidido.valor, p.danoDecidido.cancelado], [8, 0, true]);
  assert.match(M.D._cancelar.html(), /retirado por você/);
});

test('✕ jogador não cancela; e o cartão dele diz que o mestre voltou atrás', async () => {
  const b = mesa({ ana: { p1: pedido() } });
  const J = ambiente({ uid: 'ana', mestre: false, banco: b, aqui: ['fA'] });
  assert.equal(J.cartoes.length, 1, 'o pedido apareceu');
  assert.equal(await J.D.cancelarLote('L1'), 0);
  assert.ok(b.mesas.m.disparos.ana.p1, 'continua lá');
  delete b.mesas.m.disparos.ana.p1; J.contar();
  assert.match(J.cartoes[0].innerHTML, /O mestre cancelou este pedido/);
  assert.equal(J.cartoes[0]._respondiAqui, true, 'fechar não pergunta nada');
  J.relogio.splice(0).forEach(fn => fn());
  assert.equal(J.cartoes[0].fechado, true);
});

test('✕ o recado do «Mirar» leva o lote: o card e o painel da vez oferecem cancelar', () => {
  const mon = fs.readFileSync(path.join(raiz, 'js/monstros.js'), 'utf8'), vez = fs.readFileSync(path.join(raiz, 'js/vez-criatura.js'), 'utf8');
  assert.match(mon, /data-acao="mirar-cancelar"/); assert.match(mon, /G\.cancelarLote\(rc\.lote\)/);
  assert.match(vez, /data-vc="cancelar-pedido"/); assert.match(vez, /D\.cancelarLote\(lote\)/);
});
