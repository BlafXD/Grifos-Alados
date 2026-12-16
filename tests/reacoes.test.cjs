// ⚡ A reação no teste de resistência (15/12/2026, ideia 36). Pedido dele: o
// mestre pede um teste de resistência pelo 🎯 Disparador e quem tem magia ou
// poder de reação que ajuda usa na hora — o PM sai de quem lança, e o bônus
// entra no teste ANTES de rolar. O exemplo dele: Proteção Divina com o
// aprimoramento que a torna reação (+5 no próximo teste de resistência).
//   1. a ficha: quais reações valem em qual teste, o custo e o gasto;
//   2. o caminho entre os aparelhos (js/disparos.js): o aviso do mestre, o uso
//      no aliado, o bônus guardado no pedido e a volta que tira o PM.
// Tudo com o Firebase de mentira; nada sai daqui.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');

// ═══ 1. A FICHA ════════════════════════════════════════════════════
function ficha(extra) {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_Rolagens: { rolarEPublicar: () => ({ total: 1, detalhe: '', dados: [] }), publicar: () => 'ok' } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  //  o gerador dá o círculo máximo de cada classe (está sempre na página dos jogadores)
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'poderes-auto-data.js',
    'ficha-gerador-dogmas.js', 'ficha-gerador-equipamento.js', 'ficha-gerador.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pmAtual }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'c', nome: 'Lia', classes: [{ classe: 'clerigo', nivel: 5 }],
    atributos: { for: 0, des: 1, con: 1, int: 0, sab: 4, car: 0 }, auto: { ver: 4 } }, extra || {}));
  const f = window.GA_Ficha.minhasFichas()[0];
  return { F: window.GA_Ficha, f, t: window.__t, w: window };
}
const MAG = (mid, nome, circulo, pm) => ({ id: 'm-' + mid, mid, nome, circulo, pm });
const PD = MAG('protecao-divina', 'Proteção Divina', 1, 1), EU = MAG('euforia-de-valkaria', 'Euforia de Valkaria', 1, 1);
const RES = k => ({ tipo: 'pericia', chave: k });

test('⚡ a tabela: cada reação aponta para uma magia, aprimoramento ou habilidade que existe', () => {
  const { w } = ficha();
  assert.ok(w.GA_REACOES.length >= 5);
  for (const R of w.GA_REACOES) {
    assert.ok(R.v > 0 && ['eu', 'aliado'].includes(R.em), JSON.stringify(R));
    (R.t || []).forEach(t => assert.ok(['fort', 'ref', 'von'].includes(t)));
    if (R.fixa) {
      const [, cl, nome] = R.fixa.split(':');
      assert.ok((w.GA_HABILIDADES_CLASSE[cl] || []).some(h => h.nome === nome), R.fixa);
      continue;
    }
    const m = w.GA_MAGIAS.find(x => x.id === R.magia);
    assert.ok(m, R.magia);
    //  a reação vem do aprimoramento (que diz "reação") ou da própria magia
    if (R.ap != null) assert.match(m.aprimoramentos[R.ap].texto, /reação/, R.magia);
    else assert.match(m.execucao, /reação/i, R.magia);
  }
});

test('⚡ Proteção Divina: vale em qualquer resistência, custa 1 + 2 PM e alcança o aliado', () => {
  const { F } = ficha({ magias: [PD] });
  for (const k of ['fortitude', 'reflexos', 'vontade']) {
    assert.deepEqual(j(F.reacoesDoTeste('c', RES(k))).map(x => [x.nome, x.v, x.pm, x.falta]), [['Proteção Divina', 5, 3, false]], k);
  }
  assert.equal(F.reacoesDoTeste('c', RES('reflexos'), true).length, 1, 'no aliado também');
  assert.deepEqual(j(F.reacoesDoTeste('c', RES('luta'))), [], 'Luta não é teste de resistência');
  assert.deepEqual(j(F.reacoesDoTeste('c', { tipo: 'atributo', chave: 'des' })), [], 'atributo puro também não');
  assert.deepEqual(j(F.reacoesDoTeste('nada', RES('reflexos'))), []);
});

test('⚡ usar: o PM sai uma vez, e falta de PM não gasta nada', () => {
  const { F, f, t } = ficha({ magias: [PD] });
  const antes = t.pmAtual(f);
  const k = F.reacoesDoTeste('c', RES('vontade'))[0].k;
  assert.deepEqual(j(F.usarReacao('c', k, RES('vontade'))), { v: 5, nome: 'Proteção Divina', pm: 3 });
  assert.equal(t.pmAtual(f), antes - 3);
  f.pm.atual = 2; f.pm.temp = 0;
  assert.equal(F.reacoesDoTeste('c', RES('vontade'))[0].falta, true);
  assert.match(F.usarReacao('c', k, RES('vontade')).erro, /faltam PM/);
  assert.equal(t.pmAtual(f), 2, 'nada saiu');
  assert.match(F.usarReacao('c', 'r99', RES('vontade')).erro, /não vale/);
  assert.match(F.usarReacao('nada', k, RES('vontade')).erro, /não está neste aparelho/);
});

test('⚡ o aprimoramento que pede 2º círculo só aparece para quem o lança; e só na Vontade', () => {
  const nv3 = ficha({ classes: [{ classe: 'clerigo', nivel: 3 }], magias: [EU] });
  assert.deepEqual(j(nv3.F.reacoesDoTeste('c', RES('vontade'))), [], 'nível 3 lança só o 1º círculo');
  const nv5 = ficha({ magias: [EU] });
  assert.deepEqual(j(nv5.F.reacoesDoTeste('c', RES('vontade'))).map(x => [x.nome, x.v, x.pm]), [['Euforia de Valkaria', 5, 3]]);
  assert.deepEqual(j(nv5.F.reacoesDoTeste('c', RES('reflexos'))), []);
  assert.deepEqual(j(nv5.F.reacoesDoTeste('c', RES('vontade'), true)), [], 'em quem lança: não vai ao aliado');
});

test('⚡ Distração Oportuna: duelista de 4º nível, 2 PM, só Reflexos e Vontade', () => {
  const { F } = ficha({ classes: [{ classe: 'bucaneiro', nivel: 1 }, { classe: 'duelista', nivel: 4 }].slice(1) });
  assert.deepEqual(j(F.reacoesDoTeste('c', RES('reflexos'))).map(x => [x.nome, x.v, x.pm]), [['Distração Oportuna', 5, 2]]);
  assert.equal(F.reacoesDoTeste('c', RES('vontade')).length, 1);
  assert.equal(F.reacoesDoTeste('c', RES('fortitude')).length, 0);
  const nv3 = ficha({ classes: [{ classe: 'duelista', nivel: 3 }] });
  assert.equal(nv3.F.reacoesDoTeste('c', RES('reflexos')).length, 0, 'antes do 4º nível não tem');
});

// ═══ 2. ENTRE OS APARELHOS ═════════════════════════════════════════
function ambiente({ uid = 'bia', mestre = false, dados = {}, fichas = [], reacoes = [], aqui = [] } = {}) {
  let aoMesa = null;
  const escritas = [], usadas = [];
  const db = { ref: p => ({
    on(ev, cb) { cb({ val: () => dados[p] || null }); return cb; }, off() {},
    set(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    update(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    transaction(fn) { const v = fn(null); escritas.push([p, j(v === undefined ? null : v)]); return Promise.resolve({ committed: v !== undefined }); },
  }) };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {},
    appendChild() {}, insertBefore() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {}, innerHTML: '', textContent: '', value: '' });
  const window = {
    GA_esc: s => String(s ?? ''), confirm: () => true, alert(m) { throw new Error(m); },
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: { ehDaqui: id => aqui.includes(id), aoMudar() {}, visiveis: () => fichas,
      reacoesDoTeste: (id, alvo, aliado) => (aqui.includes(id) ? reacoes.filter(x => !aliado || x.aliado) : []),
      usarReacao: (id, k, alvo, aliado) => { usadas.push([id, k, j(alvo), !!aliado]); return { v: 5, nome: 'Proteção Divina', pm: 3 }; } },
    GA_FichaData: { PERICIAS: [], ATRIBUTOS: [] }, GA_CONDICOES: { LISTA: [], TIPOS: [] },
    GA_Dados: { rolar: () => 12 },
  };
  const relogio = [];
  vm.runInNewContext(ler('disparos.js'), {
    window, console, Promise, Date, Math, JSON, Object, Number, String, Set, Array,
    document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: el() },
    setTimeout: fn => { relogio.push(fn); return relogio.length; }, clearTimeout() {},
  }, { filename: 'disparos.js' });
  aoMesa({ mesaId: 'm', souMembro: true, transmite: mestre, escreve: true, usuario: { uid, displayName: uid } });
  return { D: window.GA_Disparos, R: window.GA_Disparos._reacao, escritas, usadas, relogio };
}
const espera = () => new Promise(r => setImmediate(r));
const FICHAS = [{ id: 'fA', dono: 'ana', mesa: 'm', nome: 'Ana' }, { id: 'fB', dono: 'bia', mesa: 'm', nome: 'Bia' },
  { id: 'fC', dono: 'caio', mesa: 'm', nome: 'Caio' }, { id: 'fX', dono: 'xu', mesa: 'outra', nome: 'Xu' }];
const PEDIDO = (fichaId, uid, nome, id) => ({ uid, fichaId, fichaNome: nome, id, tipo: 'pericia', chave: 'reflexos', cd: 20, lote: 'L1' });

test('⚡ o mestre pede Reflexos a Ana e Bia: cada OUTRA ficha da campanha recebe o aviso de quem vai rolar', () => {
  const { R, escritas } = ambiente({ uid: 'mestre', mestre: true, fichas: FICHAS });
  const patch = R.mandarAvisos([PEDIDO('fA', 'ana', 'Ana', 'pA'), PEDIDO('fB', 'bia', 'Bia', 'pB')]);
  const avisos = Object.keys(patch).map(k => [k.split('/')[1], patch[k].fichaId, patch[k].acao.reacao.alvos.map(a => a.n).join('+'), patch[k].tipo, patch[k].acao.reacao.cd]);
  assert.deepEqual(avisos, [['ana', 'fA', 'Bia', 'efeito', 20], ['bia', 'fB', 'Ana', 'efeito', 20], ['caio', 'fC', 'Ana+Bia', 'efeito', 20]],
    'Ana fica sabendo de Bia, Bia de Ana, Caio das duas; a ficha de outra mesa, de ninguém');
  assert.deepEqual(j(patch[Object.keys(patch)[2]].acao.reacao.alvos[0]), { u: 'ana', f: 'fA', n: 'Ana', p: 'pA' });
  assert.equal(escritas.length, 1, 'um update só');
  assert.equal(R.mandarAvisos([]), null);
  //  só um teste, de quem é o único na mesa: ninguém a avisar
  const so = ambiente({ uid: 'mestre', mestre: true, fichas: FICHAS.slice(0, 1) });
  assert.equal(so.R.mandarAvisos([PEDIDO('fA', 'ana', 'Ana', 'pA')]), null);
});

test('⚡ o Owlbear manda um teste por vez: os do mesmo lote viram um aviso só; Luta e atributo não avisam', () => {
  const { D, escritas, relogio } = ambiente({ uid: 'mestre', mestre: true, fichas: FICHAS });
  D.avisarTeste(PEDIDO('fA', 'ana', 'Ana', 'pA'));
  D.avisarTeste(PEDIDO('fB', 'bia', 'Bia', 'pB'));
  D.avisarTeste(Object.assign(PEDIDO('fC', 'caio', 'Caio', 'pC'), { chave: 'luta', lote: 'L2' }));
  D.avisarTeste(Object.assign(PEDIDO('fC', 'caio', 'Caio', 'pC'), { tipo: 'atributo', chave: 'reflexos', lote: 'L3' }));
  assert.equal(relogio.length, 2, 'o segundo do lote L1 reinicia a espera; os outros nem entram');
  relogio[relogio.length - 1]();
  assert.equal(escritas.length, 1);
  assert.equal(Object.keys(escritas[0][1]).length, 3);
});

test('⚡ o aviso só aparece no aparelho que tem a ficha E uma reação que alcança o aliado', () => {
  const aviso = { tipo: 'efeito', de: 'mestre', em: Date.now(), fichaId: 'fB', fichaNome: 'Bia',
    acao: { reacao: { t: 'reflexos', cd: 20, alvos: { 0: { u: 'ana', f: 'fA', n: 'Ana', p: 'pA' } } } } };
  const PDr = { k: 'r0', nome: 'Proteção Divina', v: 5, pm: 3, aliado: true };
  assert.equal(ambiente({ aqui: [] , reacoes: [PDr] }).R.popupAviso('a1', aviso), null, 'a ficha não está aqui');
  assert.equal(ambiente({ aqui: ['fB'], reacoes: [] }).R.popupAviso('a1', aviso), null, 'sem reação: nada aparece');
  assert.equal(ambiente({ aqui: ['fB'], reacoes: [Object.assign({}, PDr, { aliado: false })] }).R.popupAviso('a1', aviso), null, 'só em si mesmo: nada');
  assert.ok(ambiente({ aqui: ['fB'], reacoes: [PDr] }).R.popupAviso('a1', aviso), 'com Proteção Divina: o cartão');
  const semAlvo = j(aviso); semAlvo.acao.reacao.alvos = {};
  assert.equal(ambiente({ aqui: ['fB'], reacoes: [PDr] }).R.popupAviso('a1', semAlvo), null);
});

test('⚡ Bia usa em Ana: o bônus vai para a caixa de Ana, e o pedido fica guardado para a volta', async () => {
  const { R, escritas } = ambiente({ aqui: ['fB'] });
  const msg = { textContent: '' }, c = { querySelector: s => (s === '[data-gd-reac-msg]' ? msg : null), querySelectorAll: () => [] };
  const aviso = { fichaId: 'fB', fichaNome: 'Bia' };
  assert.equal(await R.usarNoAliado(c, 'a1', aviso, { k: 'r0', nome: 'Proteção Divina', v: 5, pm: 3 }, { u: 'ana', f: 'fA', n: 'Ana', p: 'pA' }, 'reflexos'), true);
  const [p, v] = escritas.find(e => /disparos\/ana\//.test(e[0]));
  assert.equal(v.tipo, 'efeito');
  assert.deepEqual(v.acao, { reacaoUsada: { p: 'pA', nome: 'Proteção Divina', v: 5, por: 'Bia' } });
  const ref = p.split('/').pop(), pend = R.pendentes()[ref];
  assert.deepEqual([pend.u, pend.f, pend.k, pend.t], ['ana', 'fB', 'r0', 'reflexos']);
  assert.ok(escritas.some(e => e[0] === 'mesas/m/disparos/bia/a1/resposta'), 'o aviso fica respondido (as outras abas fecham)');
  assert.match(msg.textContent, /a caminho de Ana/);
});

test('⚡ Ana ainda não rolou: o bônus entra no pedido e a volta diz que valeu; já rolou: não vale', async () => {
  const teste = { tipo: 'rolagem', em: Date.now(), fichaId: 'fA', fichaNome: 'Ana', alvo: { tipo: 'pericia', chave: 'reflexos', rotulo: 'Reflexos' }, cd: 20 };
  const usada = { tipo: 'efeito', de: 'bia', deNome: 'bia', em: Date.now(), fichaId: 'fA', acao: { reacaoUsada: { p: 'pA', nome: 'Proteção Divina', v: 5, por: 'Bia' } } };
  const a = ambiente({ uid: 'ana', aqui: ['fA'], dados: { 'mesas/m/disparos/ana': { pA: teste, r1: usada } } });
  await espera(); await espera();
  assert.deepEqual(a.escritas.find(e => e[0] === 'mesas/m/disparos/ana/pA/reacoes/r1')[1], { nome: 'Proteção Divina', v: 5, por: 'Bia' });
  const volta = a.escritas.find(e => /^mesas\/m\/disparos\/bia\//.test(e[0]));
  assert.deepEqual(volta[1].acao, { reacaoVolta: { ref: 'r1', ok: true } });
  //  o cartão do teste soma o que chegou
  assert.deepEqual(j(a.R.somar({ reacoes: { r1: { nome: 'Proteção Divina', v: 5, por: 'Bia' }, r2: { nome: 'x', v: 0 } } })), [{ nome: 'Proteção Divina', por: 'Bia', v: 5 }]);
  //  já rolou
  const b = ambiente({ uid: 'ana', aqui: ['fA'], dados: { 'mesas/m/disparos/ana': { pA: Object.assign({}, teste, { resposta: { total: 18, d20: 12 } }), r1: usada } } });
  await espera(); await espera();
  assert.equal(b.escritas.some(e => /reacoes/.test(e[0])), false);
  assert.deepEqual(b.escritas.find(e => /^mesas\/m\/disparos\/bia\//.test(e[0]))[1].acao, { reacaoVolta: { ref: 'r1', ok: false } });
});

test('⚡ a volta: só de quem recebeu, e o PM sai uma vez; "já rolou" não gasta', async () => {
  const { R, usadas } = ambiente({ aqui: ['fB'] });
  const c = { querySelector: s => (s === '[data-gd-reac-msg]' ? { textContent: '' } : null), querySelectorAll: () => [] };
  await R.usarNoAliado(c, 'a1', { fichaId: 'fB', fichaNome: 'Bia' }, { k: 'r0', nome: 'Proteção Divina', v: 5, pm: 3 }, { u: 'ana', f: 'fA', n: 'Ana', p: 'pA' }, 'reflexos');
  const ref = Object.keys(R.pendentes())[0];
  assert.equal(await R.voltaDaReacao('v0', { tipo: 'efeito', de: 'caio', acao: { reacaoVolta: { ref, ok: true } } }), false, 'de outro jogador: nada');
  assert.equal(usadas.length, 0);
  assert.match(await R.voltaDaReacao('v1', { tipo: 'efeito', de: 'ana', acao: { reacaoVolta: { ref, ok: true } } }), /Proteção Divina em Ana: \+5 no teste, −3 PM/);
  assert.deepEqual(usadas, [['fB', 'r0', { tipo: 'pericia', chave: 'reflexos' }, true]]);
  assert.equal(R.pendentes()[ref], undefined, 'gastou: o pedido sai');
  assert.equal(await R.voltaDaReacao('v2', { tipo: 'efeito', de: 'ana', acao: { reacaoVolta: { ref, ok: true } } }), false, 'a mesma volta de novo: nada');
  //  chegou tarde
  const t = ambiente({ aqui: ['fB'] });
  await t.R.usarNoAliado(c, 'a1', { fichaId: 'fB', fichaNome: 'Bia' }, { k: 'r0', nome: 'Proteção Divina', v: 5, pm: 3 }, { u: 'ana', f: 'fA', n: 'Ana', p: 'pA' }, 'reflexos');
  const ref2 = Object.keys(t.R.pendentes())[0];
  assert.match(await t.R.voltaDaReacao('v3', { tipo: 'efeito', de: 'ana', acao: { reacaoVolta: { ref: ref2, ok: false } } }), /Ana já tinha rolado.*nada foi gasto/);
  assert.equal(t.usadas.length, 0);
});
