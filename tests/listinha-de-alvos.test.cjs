// 🗡 A LISTINHA DE ALVOS NO BOTÃO (16/12/2026, ideias 57 e 58). Pedidos dele:
// "no botão de ataque aparecer uma listinha de quem ele quer atacar" e, nas
// magias, "uma listinha e selecionar os alvos (ou alvo único e etc.)", com o
// aprimoramento que aumenta a quantidade de alvos aumentando a seleção também.
// O 🎯 do ataque e o 🔥/🎲 da magia abrem as criaturas da ⚔ Iniciativa; o
// limite das magias é o do livro mais o dos aprimoramentos LIGADOS (o mesmo
// owDaMagia do 🎯 do Owlbear). Sem criatura na luta, rola como sempre.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

const qualquer = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => '' : qualquer()), apply: () => qualquer(), set: () => true });
const OPS = [{ id: 'l1', nome: 'Goblin 1' }, { id: 'l2', nome: 'Goblin 2' }, { id: 'l3', nome: 'Lobo' }];
function ambiente(ops) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rolagens = [], modal = { h: {} }, estado = { e: {}, v: {} }, chamadas = [];
  const lista = () => ops || [];
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, removeEventListener() {}, GA_guardar() { return true; },
    GA_Dados: { avaliar: () => ({ total: 9, detalhe: '9' }) },
    GA_RegrasMesa: { vale: () => false },
    GA_Rolagens: { rolarEPublicar: (expr, rotulo, extra) => { rolagens.push({ expr, rotulo, extra: j(extra || null) }); return { total: 9, detalhe: '[9]', dados: [{ lados: 20, rolls: [9] }] }; } },
    GA_abrirModal: () => ({ isConnected: true, querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, fn) => { modal.h[t] = fn; } }),
    //  o js/ataques-alvo.js de mentira, com memória: a escolha da lista fica nele
    GA_AtaquesAlvo: {
      opcoes: lista,
      alvoDe: fid => { const o = lista().find(x => x.id === estado.e[fid]); return o ? { l: o.id, c: 'c' + o.id, n: o.nome, ow: false } : null; },
      escolher: (fid, l) => { chamadas.push(['escolher', l]); if (l) estado.e[fid] = l; else delete estado.e[fid]; },
      variosDe: fid => (estado.v[fid] || []).map(l => lista().find(x => x.id === l)).filter(Boolean).map(o => ({ l: o.id, n: o.nome, c: 'c' + o.id })),
      definirVarios: (fid, ls) => { chamadas.push(['varios', ls.slice()]); estado.v[fid] = ls.slice(); },
      marcarVarios() {},
    } };
  //  um elemento de mentira que aceita tudo (o popover da lista, o 🌡 clima do PM gasto)
  const el = () => new Proxy({ innerHTML: '', style: { setProperty() {} }, hidden: false, querySelector: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), contains: () => false }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? qualquer() : undefined) });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null,
    createElement: el, body: { appendChild() {}, contains: () => true } },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'magias-efeitos-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pedidoDeAlvosDaMagia, escolherDaLista, cliqueNaListaDeAlvos, listaAberta: () => _alvoCfg, pmAtual }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, rolagens, modal, estado, chamadas };
}
const MAGIAS = [
  { mid: 'toque-chocante', nome: 'Toque Chocante', circulo: 1 },
  { mid: 'cranio-voador-de-vladislav', nome: 'Crânio Voador de Vladislav', circulo: 2 },
  { mid: 'bola-de-fogo', nome: 'Bola de Fogo', circulo: 2, pm: 3 },
  { mid: 'curar-ferimentos', nome: 'Curar Ferimentos', circulo: 1, pm: 1 },
  { mid: 'enfeiticar', nome: 'Enfeitiçar', circulo: 1 },
];
function maga(ops) {
  const h = ambiente(ops === undefined ? OPS : ops);
  h.api.criarEabrir({ id: 'mg', nome: 'Mira', classes: [{ classe: 'arcanista', nivel: 10 }], atributos: { for: 0, des: 1, con: 1, int: 4, sab: 1, car: 0 },
    ataques: [{ nome: 'Adaga', pericia: 'luta', critico: '19', dano: '1d4', tipo: 'perfuração' }], magias: j(MAGIAS) });
  const f = h.api.minhasFichas()[0];
  const mag = mid => f.magias.find(m => m.mid === mid);
  const btn = { dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), contains: () => false };
  const clicar = (acao, dataset) => h.modal.h.click({ target: { closest: s => (s === '[data-acao]' ? Object.assign({}, btn, { dataset: Object.assign({ acao }, dataset), closest: () => null }) : null) } });
  //  um botão da lista: a opção (`op`), o ✓ (`ok`) ou o "sem alvo" (`sem`)
  const naLista = qual => h.t.cliqueNaListaDeAlvos({ target: { closest: () => ({ disabled: false, dataset: qual.op ? { op: qual.op } : {},
    hasAttribute: n => (n === 'data-op-ok' && !!qual.ok) || (n === 'data-op-sem' && !!qual.sem) }) } });
  h.api.avisoTurno(f.id, 1);
  return Object.assign(h, { f, mag, clicar, naLista, idx: mid => f.magias.indexOf(mag(mid)) });
}

test('🔮 quem a magia pede: um alvo, o livro mais os aprimoramentos ligados, a área, e a cura de fora', () => {
  const h = maga();
  const P = m => j(h.t.pedidoDeAlvosDaMagia(h.f, h.mag(m)));
  assert.deepEqual(P('toque-chocante'), { um: true, max: 1, livro: 1 });
  assert.deepEqual(P('cranio-voador-de-vladislav'), { um: true, max: 1, livro: 1 }, 'sem aprimoramento, o crânio é de um alvo');
  //  "aumenta o número de alvos em +1" (o 2º aprimoramento do Crânio Voador), ligado uma e duas vezes
  h.mag('cranio-voador-de-vladislav').apr = [1];
  assert.deepEqual(P('cranio-voador-de-vladislav'), { um: false, max: 2, livro: 1, limite: true });
  h.mag('cranio-voador-de-vladislav').apr = [1, 1];
  assert.deepEqual(P('cranio-voador-de-vladislav'), { um: false, max: 3, livro: 1, limite: true }, 'cada vez que liga, +1');
  assert.deepEqual(P('bola-de-fogo'), { um: false, max: 12, area: true }, 'a área não tem número: quem está nela');
  assert.equal(P('curar-ferimentos'), null, 'a cura não vai ao mestre: sem lista');
  assert.deepEqual(P('enfeiticar'), { um: true, max: 1, livro: 1 }, 'sem dado, mas com teste de resistência');
  h.mag('enfeiticar').apr = [2];
  assert.deepEqual(P('enfeiticar'), { um: false, max: 12, area: true }, '"afeta todos os alvos dentro do alcance" vira o grupo');
});

test('🗡 o 🎯 do painel do turno abre a lista: o alvo de agora primeiro; a escolha rola contra ela', () => {
  const h = maga();
  h.estado.e.mg = 'l2';
  h.clicar('turno-atq', { i: '0' });
  const c = h.t.listaAberta();
  assert.ok(c, 'a lista abriu');
  assert.equal(c.um, true);
  assert.equal(c.titulo, '🗡 Atacar quem?');
  assert.deepEqual(j(c.sel), ['l2'], 'o alvo de agora vem marcado');
  assert.equal(h.rolagens.length, 0, 'nada rola antes da escolha');
  h.t.escolherDaLista(['l3']);
  assert.equal(h.t.listaAberta(), null, 'a lista fecha');
  assert.equal(h.rolagens.length, 1);
  assert.equal(h.rolagens[0].extra.alvo.n, 'Lobo', 'o ataque vai contra a escolhida');
  assert.equal(h.rolagens[0].extra.atq.k, 'atq');
  assert.match(h.rolagens[0].rotulo, /Adaga → Lobo/);
  //  o dano depois vai na mesma (a escolha ficou no 🗡 Alvo)
  h.clicar('turno-dano', { i: '0' });
  assert.equal(h.rolagens[1].extra.alvo.n, 'Lobo');
  //  "só rolar, sem alvo": tira o alvo e rola sem ninguém
  h.clicar('turno-atq', { i: '0' });
  h.t.escolherDaLista([]);
  assert.equal(h.rolagens[2].extra, null);
  assert.deepEqual(h.chamadas.at(-1), ['escolher', '']);
});

test('🗡 sem criatura na luta, o 🎯 rola na hora (nada abre)', () => {
  const h = maga([]);
  h.clicar('turno-atq', { i: '0' });
  assert.equal(h.t.listaAberta(), null);
  assert.equal(h.rolagens.length, 1);
  assert.equal(h.rolagens[0].extra, null);
});

test('🔮 o 🔥 do Crânio Voador com +1 alvo: marca até 2, o terceiro não entra; o 🎲 depois não pergunta de novo', () => {
  const h = maga();
  h.mag('cranio-voador-de-vladislav').apr = [1];
  const pm0 = h.t.pmAtual(h.f);
  h.clicar('turno-magia-pm', { i: String(h.idx('cranio-voador-de-vladislav')) });
  const c = h.t.listaAberta();
  assert.ok(c && !c.um, 'a lista de vários');
  assert.equal(c.max, 2);
  assert.match(c.nota, /^Até 2: 1 do livro \+ 1 dos aprimoramentos ligados/);
  assert.equal(h.t.pmAtual(h.f), pm0, 'o PM só sai depois da escolha');
  h.naLista({ op: 'l1' }); h.naLista({ op: 'l2' }); h.naLista({ op: 'l3' });
  assert.deepEqual(j(h.t.listaAberta().sel), ['l1', 'l2'], 'o terceiro passa do limite');
  h.naLista({ op: 'l1' }); h.naLista({ op: 'l3' });
  assert.deepEqual(j(h.t.listaAberta().sel), ['l2', 'l3'], 'desmarcar abre a vaga');
  assert.equal(c.ok(2), '🔥 Lançar em 2 criaturas');
  assert.equal(c.ok(0), '🔥 Lançar (marque acima)');
  h.naLista({ ok: true });
  assert.deepEqual(h.chamadas.at(-1), ['varios', ['l2', 'l3']]);
  const pm1 = h.t.pmAtual(h.f);
  assert.ok(pm1 < pm0, 'o PM saiu');
  //  (17/12/2026) o dano rola junto: lançar é um clique só
  assert.equal(h.rolagens.length, 1);
  const r = h.rolagens.at(-1);
  assert.deepEqual([r.extra.alvo.n, r.extra.alvo.n2], ['Goblin 2', 'Lobo']);
  assert.equal(r.extra.atq.k, 'mag');
  //  o 🎲 de novo é outro lançamento: pergunta, e desligar o «gastar» só rola
  h.clicar('turno-magia-rolar', { i: String(h.idx('cranio-voador-de-vladislav')), b: '0' });
  const c2 = h.t.listaAberta();
  assert.deepEqual([c2.pm.n, c2.gasta], [pm0 - pm1, true], 'o custo, já ligado');
  c2.gasta = false;                                       // o ☐ da lista
  h.naLista({ op: 'l2' }); h.naLista({ op: 'l1' }); h.naLista({ ok: true });
  assert.deepEqual([h.rolagens.length, h.t.pmAtual(h.f)], [2, pm1], 'rolou sem gastar');
  //  ... e o 🔥 logo depois completa aquele, sem perguntar nem rolar de novo
  h.clicar('turno-magia-pm', { i: String(h.idx('cranio-voador-de-vladislav')) });
  assert.deepEqual([h.t.listaAberta(), h.rolagens.length, h.t.pmAtual(h.f)], [null, 2, pm1 - (pm0 - pm1)]);
});

//  (17/12/2026, defeito dele: "eu tinha 22 PM, mirei, apliquei e ainda ficou 22")
test('🔮 o 🎲 com a lista LANÇA: gasta e rola; "só rolar" não gasta; a cura pergunta quem recebe', () => {
  const h = maga();
  const pm0 = h.t.pmAtual(h.f);
  h.clicar('turno-magia-rolar', { i: String(h.idx('bola-de-fogo')), b: '0' });
  const c = h.t.listaAberta();
  assert.ok(c && !c.um && !c.limite, 'a Bola de Fogo: quem está na área, sem número');
  assert.equal(c.titulo, '🔮 Quem a magia pega?');
  h.naLista({ op: 'l1' }); h.naLista({ op: 'l3' });
  assert.equal(c.ok(2), '🎲 Lançar em 2 criaturas');
  h.naLista({ ok: true });
  const r = h.rolagens.at(-1);
  assert.deepEqual([r.extra.alvo.n, r.extra.alvo.n2], ['Goblin 1', 'Lobo']);
  assert.equal(r.extra.atq.rs, 'ref');
  assert.equal(pm0 - h.t.pmAtual(h.f), c.pm.n, 'os PM da magia saíram');
  //  "só rolar (sem alvo nem gasto)"
  const pm1 = h.t.pmAtual(h.f);
  h.clicar('turno-magia-rolar', { i: String(h.idx('bola-de-fogo')), b: '0' });
  h.naLista({ sem: true });
  assert.deepEqual([h.t.pmAtual(h.f), h.rolagens.length, h.rolagens.at(-1).extra], [pm1, 2, null]);
  //  (17/12/2026) a cura também lança, em quem recebe: aqui, sem amigos na mesa, só você
  const n = h.rolagens.length;
  h.clicar('turno-magia-rolar', { i: String(h.idx('curar-ferimentos')), b: '0' });
  assert.deepEqual([h.t.listaAberta().um, j(h.t.listaAberta().grupos)], [true, [{ rot: 'Aliados', ops: [{ id: 'eu', nome: 'Você' }] }]]);
  assert.match(h.t.listaAberta().nota(), /^Cura 2d8\+2 PV\. Nenhum amigo com ficha ativa nesta campanha\.$/);
  h.naLista({ op: 'eu' });
  assert.deepEqual([h.rolagens.length, h.rolagens.at(-1).extra, h.t.pmAtual(h.f)], [n + 1, null, pm1 - 1], 'rolou uma vez, e o PM saiu');
});
