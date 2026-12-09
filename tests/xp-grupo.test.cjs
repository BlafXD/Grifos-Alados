// ⭐ XP para o grupo (ideia 6, 08/12/2026): o mestre dá pelo 👥 Grupo, o XP
// vai pela caixa de cada jogador (js/disparos.js) e a ficha soma no caderno do
// XP quando abrir — mesmo dias depois. O 🧹 limpar tudo do controlador não o
// apaga antes de entrar; o mestre pode desistir do que ainda não entrou.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

//  um banco de mentira: on/off/update/set/transaction, síncrono
function banco(inicial) {
  const dados = j(inicial || {}), ouv = [];
  const partes = p => String(p).split('/').filter(Boolean);
  const pegar = p => partes(p).reduce((o, k) => (o == null ? undefined : o[k]), dados);
  function por(p, v) {
    const ks = partes(p); let o = dados;
    ks.slice(0, -1).forEach(k => { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
    if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = j(v);
  }
  const foto = p => ({ val: () => { const v = pegar(p); return v === undefined ? null : j(v); } });
  const avisar = () => ouv.slice().forEach(o => o.cb(foto(o.p)));
  return {
    dados, escritas: [],
    ref(p) {
      const self = this;
      return {
        on(ev, cb) { ouv.push({ p, cb }); cb(foto(p)); return cb; },
        off(ev, cb) { const i = ouv.findIndex(o => o.cb === cb); if (i >= 0) ouv.splice(i, 1); },
        update(patch) { self.escritas.push(['update', p, j(patch)]); Object.keys(patch).forEach(k => por(p + '/' + k, patch[k])); avisar(); return Promise.resolve(); },
        set(v) { self.escritas.push(['set', p, j(v)]); por(p, v); avisar(); return Promise.resolve(); },
        transaction(fn) {
          const atual = pegar(p), novo = fn(atual === undefined ? null : j(atual));
          if (novo === undefined) return Promise.resolve({ committed: false });
          self.escritas.push(['transaction', p, j(novo)]); por(p, novo); avisar();
          return Promise.resolve({ committed: true });
        },
      };
    },
  };
}

function carregar({ uid, mestre, db, fichasAqui = ['f1'] }) {
  let aoMesa = null, aoFicha = null;
  const timers = [], aplicadas = [], cartoes = [];
  const aqui = new Set(fichasAqui);
  const elemento = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {},
    appendChild() {}, insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], remove() {}, parentNode: null, innerHTML: '' });
  const window = {
    GA_esc: s => String(s ?? ''),
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: {
      ehDaqui: id => aqui.has(id),
      aplicarDeFora: (id, acao) => { aplicadas.push([id, j(acao)]); return acao.xp ? '+' + acao.xp + ' XP' : ''; },
      podeSubir: () => 0, subirDeNivel() {},
      aoMudar: cb => { aoFicha = cb; },
    },
    confirm: () => true, alert() {},
  };
  let src = fs.readFileSync(path.join(__dirname, '../js/disparos.js'), 'utf8');
  //  o cartão na tela não interessa aqui: só o que chegou a ele
  src = src.replace('  function mostrarAplicado(id, d, acao, msg) {', '  function mostrarAplicado(id, d, acao, msg) { window.__cartao(id, acao, msg); return;');
  window.__cartao = (id, acao, msg) => cartoes.push([id, j(acao), msg]);
  vm.runInNewContext(src, {
    window, console, Promise, Date, Math, JSON, Object, Number, String, Set,
    document: { readyState: 'complete', addEventListener() {}, createElement: elemento, getElementById: () => null, body: elemento() },
    setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout() {},
  }, { filename: 'disparos.js' });
  const estado = { mesaId: 'm', souMembro: true, transmite: !!mestre, escreve: true, usuario: { uid, displayName: mestre ? 'Mestre' : 'Ana' } };
  aoMesa(estado);
  return { D: window.GA_Disparos, aplicadas, cartoes, timers, aqui, mudouFicha: () => aoFicha && aoFicha(), db };
}
const espera = () => new Promise(r => setImmediate(r));
const DIA = 24 * 60 * 60 * 1000;
const xpDe = (em, extra) => Object.assign({ tipo: 'aplicar', de: 'mestre', deNome: 'Mestre', em, fichaId: 'f1', fichaNome: 'Bhardo',
  acao: { xp: 1250, porQue: 'o ogro da ponte' } }, extra);

test('o mestre dá: uma linha por ficha na caixa do dono, com o XP já dividido', async () => {
  const db = banco({ mesas: { m: {} } });
  const M = carregar({ uid: 'mestre', mestre: true, db });
  const ok = await M.D.darXp([
    { uid: 'ana', fichaId: 'f1', fichaNome: 'Bhardo', xp: 1250 },
    { uid: 'bia', fichaId: 'f2', fichaNome: 'Lyra', xp: 999999 },          // teto
    { uid: 'caio', fichaId: 'f3', fichaNome: 'Zé', xp: 0 },               // nada
    { uid: '', fichaId: 'f4', fichaNome: 'Sem dono', xp: 100 },           // sem dono
  ], 'o ogro da ponte');
  assert.equal(ok, true);
  const caixas = db.dados.mesas.m.disparos;
  assert.deepEqual(Object.keys(caixas).sort(), ['ana', 'bia']);
  const d = Object.values(caixas.ana)[0];
  assert.equal(d.tipo, 'aplicar'); assert.equal(d.de, 'mestre'); assert.equal(d.fichaId, 'f1');
  assert.deepEqual(d.acao, { xp: 1250, porQue: 'o ogro da ponte' });
  assert.equal(Object.values(caixas.bia)[0].acao.xp, 200000);
  //  a lista do mestre: esperando o jogador
  const l = M.D.xpDados();
  assert.equal(l.length, 2);
  assert.ok(l.every(x => !x.aplicado));
  //  jogador não manda XP (o envio é do mestre)
  const J = carregar({ uid: 'ana', mestre: false, db: banco({ mesas: { m: {} } }) });
  assert.equal(await J.D.darXp([{ uid: 'bia', fichaId: 'f2', xp: 10 }], 'x'), false);
});

test('o jogador: o XP de dias atrás ainda entra (o dano velho não), e uma vez só', async () => {
  const agora = Date.now();
  const db = banco({ mesas: { m: { disparos: { ana: {
    x1: xpDe(agora - 9 * DIA),
    d1: { tipo: 'aplicar', de: 'mestre', em: agora - 9 * DIA, fichaId: 'f1', fichaNome: 'Bhardo', acao: { condicao: 'Abalado', porQue: 'velho' } },
  } } } } });
  const J = carregar({ uid: 'ana', mestre: false, db });
  await espera(); await espera();
  assert.deepEqual(J.aplicadas, [['f1', { xp: 1250, porQue: 'o ogro da ponte' }]], 'só o XP, e o pedido de 9 dias atrás não');
  assert.ok(db.dados.mesas.m.disparos.ana.x1.aplicado, 'reivindicado no banco');
  assert.equal(db.dados.mesas.m.disparos.ana.x1.aplicado.msg, '+1250 XP');
  assert.equal(J.cartoes.length, 1);
  //  outra aba do mesmo jogador abre depois: não soma de novo
  const J2 = carregar({ uid: 'ana', mestre: false, db });
  await espera(); await espera();
  assert.equal(J2.aplicadas.length, 0);
});

test('a ficha chegou DEPOIS da caixa (outro aparelho): o XP entra quando ela aparece', async () => {
  const db = banco({ mesas: { m: { disparos: { ana: { x1: xpDe(Date.now() - 2 * DIA) } } } } });
  const J = carregar({ uid: 'ana', mestre: false, db, fichasAqui: [] });
  await espera();
  assert.equal(J.aplicadas.length, 0, 'sem a ficha aqui, espera');
  assert.equal(db.dados.mesas.m.disparos.ana.x1.aplicado, undefined, 'e não reivindica');
  J.aqui.add('f1');
  J.mudouFicha();
  assert.equal(J.timers.length > 0, true, 'o aviso da ficha espera um pouco (escrever não dispara a cada tecla)');
  J.timers.splice(0).forEach(fn => fn());
  await espera(); await espera();
  assert.equal(J.aplicadas.length, 1);
});

test('🧹 limpar tudo: leva o resto e deixa o XP que não entrou', () => {
  const db = banco({});
  const M = carregar({ uid: 'mestre', mestre: true, db });
  const P = M.D._xp.patchDeLimpar;
  const todas = {
    ana: { x1: xpDe(1), x2: Object.assign(xpDe(1), { aplicado: { em: 2 } }), r1: { tipo: 'rolagem', de: 'mestre' } },
    bia: { r2: { tipo: 'rolagem', de: 'mestre' }, 'clima-f2': { tipo: 'clima', de: 'mestre' } },
  };
  assert.deepEqual(j(P(todas)), { xps: 1, patch: { disparosCd: null, 'disparos/ana/x2': null, 'disparos/ana/r1': null, 'disparos/bia/r2': null, 'disparos/bia/clima-f2': null } });
  delete todas.ana.x1;
  assert.deepEqual(j(P(todas)), { xps: 0, patch: { disparosCd: null, disparos: null } }, 'sem XP esperando: apaga a caixa inteira, como antes');
  assert.deepEqual(j(P({})), { xps: 0, patch: { disparosCd: null, disparos: null } });
});

test('↩ desistir: só do XP que ainda não entrou', async () => {
  const db = banco({ mesas: { m: { disparos: { ana: { x1: xpDe(1), x2: Object.assign(xpDe(1), { aplicado: { em: 2, msg: '+1250 XP' } }) } } } } });
  const M = carregar({ uid: 'mestre', mestre: true, db });
  assert.equal(await M.D.cancelarXp('ana', 'x2'), false, 'o que entrou, o jogador desfaz no caderno');
  assert.ok(db.dados.mesas.m.disparos.ana.x2);
  assert.equal(await M.D.cancelarXp('ana', 'x1'), true);
  assert.equal(db.dados.mesas.m.disparos.ana.x1, undefined);
  assert.deepEqual(j(M.D.xpDados().map(x => [x.id, x.aplicado])), [['x2', true]]);
});

// 🎲 (09/12/2026) o 20 natural sempre passa e o 1 natural sempre falha, em
// QUALQUER teste (Tormenta20 p. 221) — o pedido de teste do mestre e o teste
// da área do mapa (a ficha aplica o que vier) ignoravam isso.
test('teste: 20 natural passa e 1 natural falha, não importa a CD', () => {
  const { D } = carregar({ uid: 'u1', db: banco({}) });
  const P = D._teste;
  assert.equal(P.passa(25, 20, 30), true, '20 natural: passa mesmo abaixo da CD');
  assert.equal(P.passa(30, 1, 15), false, '1 natural: falha mesmo acima da CD');
  assert.equal(P.passa(15, 8, 15), true, 'igualar passa');
  assert.equal(P.passa(14, 7, 15), false);
  assert.equal(P.passa(16, undefined, 15), true, 'resposta antiga, sem o d20: só o total');
  const d = (total, d20, cd) => ({ cd, resposta: { total, d20 } });
  assert.equal(P.passouNoTeste(d(25, 20, 30)), true);
  assert.equal(P.passouNoTeste(d(30, 1, 15)), false);
  assert.equal(P.passouNoTeste({ cd: 15 }), false, 'sem resposta, não passou');
});
