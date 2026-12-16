// 🔨 O Golpe Pessoal montado (15/12/2026, ideia 38). Pedido dele: o poder do
// guerreiro ganha uma tabelinha para MONTAR o golpe — a arma e os efeitos da
// lista do livro (Tormenta20 p. 66), cada um com o seu custo; o ⚔ Usar paga a
// soma e põe os efeitos no próximo ataque com a arma do golpe.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));
const raiz = path.join(__dirname, '..');

//  um elemento de mentira que aceita tudo (o 🌡 clima mexe em vários atributos)
const qualquer = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => '' : qualquer()), apply: () => qualquer(), set: () => true });
function ambiente(alvo) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rolagens = [];
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; },
    GA_Dados: { avaliar: () => ({ total: 9, detalhe: '9' }) },
    GA_RegrasMesa: { vale: () => false },
    GA_Rolagens: { rolarEPublicar: (expr, rotulo, extra) => { rolagens.push({ expr, rotulo, extra: j(extra || null) }); return { total: 9, detalhe: '[9]', dados: [{ lados: 20, rolls: [9] }] }; } },
    GA_AtaquesAlvo: { alvoDe: () => (alvo ? Object.assign({ ow: false }, alvo) : null), opcoes: () => (alvo ? [{ id: alvo.l, nome: alvo.n }] : []) } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null,
    //  o 🌡 clima da ficha cria uma camada no body quando o PV muda (o Sacrifício)
    createElement: () => qualquer(), body: qualquer(), documentElement: qualquer() },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { custoMontado, escolhasMontadas, efsMontados, mexerMonta, mexerParamMonta, faltaMontado, travaMontado, fonteAuto, usarPoder, blocoMonta, margemAtq, multAtq, rolarAtaqueFicha, rolarDanoFicha, pvAtual, pvMax, pmAtual }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, rolagens };
}
const GOB = { l: 'l2', c: 'c1', n: 'Goblin 1' };
//  guerreiro de 6º nível, For 4: limite de PM 6, CD For 10 + 3 + 4 = 17
function ficha(monta, alvo, extra) {
  const h = ambiente(alvo === undefined ? GOB : alvo);
  h.api.criarEabrir(Object.assign({ id: 'bh', nome: 'Bhardo', classes: [{ classe: 'guerreiro', nivel: 6 }], atributos: { for: 4, des: 1, con: 2 },
    ataques: [{ id: 'esp', nome: 'Espada longa', pericia: 'luta', critico: '19', dano: '1d8', tipo: 'corte' },
      { id: 'adg', nome: 'Adaga', pericia: 'luta', critico: '19', dano: '1d4', tipo: 'perfuração' }],
    poderes: [{ id: 'gp', pid: 'guerreiro--golpe-pessoal', nome: 'Golpe Pessoal', grupo: 'classe', classe: 'guerreiro', monta: monta }] }, extra));
  const f = h.api.minhasFichas()[0];
  return Object.assign(h, { f, p: f.poderes[0], atq: id => f.ataques.find(a => a.id === id), i: id => f.ataques.findIndex(a => a.id === id) });
}

test('🔨 o custo é a soma dos efeitos: Letal duas vezes dá +5, o Conjurador paga a magia, mínimo 1', () => {
  const t = (x) => { const h = ficha({ a: 'esp', x: x }); return { pm: h.t.custoMontado(h.p), efs: j(h.t.efsMontados(h.f, h.p)), falta: h.t.faltaMontado(h.f, h.t.fonteAuto(h.f, 'poder:gp')) }; };
  const a = t('brutal,letal,letal,lento');
  assert.equal(a.pm, 3, '1 + 2 + 2 − 2');
  assert.deepEqual(a.efs.map(e => e.a), ['golpe', 'danoDado', 'margem']);
  assert.equal(a.efs.find(e => e.a === 'margem').v, 5, 'Letal duas vezes: +5 na margem, não +4 (p. 66)');
  assert.ok(a.efs.every(e => e.atq === 'esp' && e.c === 1), 'só na arma do golpe, e só pelo ⚔ Usar');
  assert.equal(t('lento').pm, 1, 'só limitação: o mínimo de 1 PM');
  assert.match(t('lento').falta, /escolha os efeitos/, 'só limitação não é golpe');
  assert.equal(t('conjurador:1').pm, 2, '1º círculo: 1 PM da magia + 1');
  assert.equal(t('conjurador:2').pm, 4, '2º círculo: 3 PM da magia + 1');
  const el = t('elemental:fogo,elemental:frio');
  assert.equal(el.pm, 4);
  assert.deepEqual(el.efs.filter(e => e.a === 'danoDado').map(e => e.d + ' ' + e.t), ['2d6 fogo', '2d6 frio'], 'cada Elemental com o seu elemento');
  assert.equal(t('letal,letal,letal').efs.find(e => e.a === 'margem').v, 5, 'o terceiro Letal não existe (máx. 2)');
  assert.equal(t('qualquer,brutal').efs.every(e => !e.atq), true, 'Qualquer Arma: vale em todos os ataques');
});

test('🔨 o ⚔ Usar paga o golpe e ele vale só no próximo ataque com a arma dele', () => {
  const h = ficha({ a: 'esp', x: 'brutal,letal,destruidor,penetrante' });
  const esp = h.atq('esp'), adg = h.atq('adg'), pm0 = h.t.pmAtual(h.f);
  assert.equal(h.t.margemAtq(h.f, esp), 19, 'antes de usar, nada muda');
  const r = h.t.usarPoder(h.f, 'poder:gp');
  assert.equal(r.erro, undefined, JSON.stringify(r));
  assert.equal(r.pm, 6, '1 + 2 + 2 + 1');
  assert.equal(h.t.pmAtual(h.f), pm0 - 6);
  assert.equal(h.t.margemAtq(h.f, esp), 17, 'Letal: 19 vira 17');
  assert.equal(h.t.multAtq(h.f, esp), 3, 'Destruidor: ×2 vira ×3');
  assert.equal(h.t.margemAtq(h.f, adg), 19, 'a adaga não é a arma do golpe');
  h.t.rolarAtaqueFicha(h.f, h.i('esp'), 'atq:0');
  const atq = h.rolagens[0];
  assert.match(atq.expr, /^1d20/, 'sem o Preciso, um d20 só');
  assert.match(atq.rotulo, /🔨 Golpe Pessoal \(Espada longa\)/);
  assert.equal(atq.extra.atq.m, 17);
  assert.equal(atq.extra.atq.x, 3);
  h.t.rolarDanoFicha(h.f, h.i('esp'), false, 'dano:0');
  const dano = h.rolagens[1];
  assert.match(dano.expr, /\+1d8/, 'Brutal: um dado da arma a mais');
  assert.equal(dano.extra.atq.ir, 10, 'Penetrante: o mestre ignora 10 da RD');
  //  um ataque NOVO com a espada já não tem o golpe
  h.t.rolarAtaqueFicha(h.f, h.i('esp'), 'atq:0');
  assert.equal(h.rolagens[2].extra.atq.m, 19, 'o golpe serviu num ataque e acabou');
});

test('🔨 Preciso rola dois d20 e fica com o melhor; Atordoante vai ao mestre com a CD pela Força', () => {
  const h = ficha({ a: 'esp', x: 'preciso,atordoante,impactante' });
  assert.equal(h.t.usarPoder(h.f, 'poder:gp').pm, 4);
  h.t.rolarAtaqueFicha(h.f, h.i('esp'), 'atq:0');
  const r = h.rolagens[0];
  assert.match(r.expr, /^2d20k1[+-]/, 'Preciso: 2d20, fica o maior');
  assert.match(r.extra.atq.nt, /Atordoante \(Fortitude CD 17\)/, '10 + metade de 6 + For 4');
  assert.match(r.extra.atq.nt, /Impactante/);
  assert.ok(r.extra.atq.nt.length <= 120, 'cabe na regra do banco');
});

test('🔨 Perto da Morte só deixa usar com 1/4 dos PV; o Sacrifício tira 10 PV quando o golpe é usado', () => {
  const h = ficha({ a: 'esp', x: 'brutal,perto,sacrificio' });
  assert.equal(h.t.custoMontado(h.p), 1, '1 − 2 − 2, mínimo 1');
  assert.match(h.t.usarPoder(h.f, 'poder:gp').erro, /Perto da Morte/, 'com os PV cheios, não');
  h.f.pv.atual = Math.floor(h.t.pvMax(h.f) / 4);
  const r = h.t.usarPoder(h.f, 'poder:gp');
  assert.equal(r.erro, undefined, JSON.stringify(r));
  const pv = h.t.pvAtual(h.f);
  assert.equal(pv, Math.floor(h.t.pvMax(h.f) / 4), 'usar ainda não tira os PV: o golpe não foi desferido');
  h.t.rolarAtaqueFicha(h.f, h.i('esp'), 'atq:0');
  assert.equal(h.t.pvAtual(h.f), pv - 10, 'o Sacrifício sai no ataque do golpe');
});

test('🔨 o golpe acima do limite de PM, sem arma ou sem efeito não se usa (e diz por quê)', () => {
  const caro = ficha({ a: 'esp', x: 'amplo,atordoante,destruidor' });   // 3 + 2 + 2 = 7 > 6
  assert.match(caro.t.usarPoder(caro.f, 'poder:gp').erro, /custa 7 PM e o seu limite de PM é 6/);
  assert.match(caro.t.blocoMonta(caro.f, caro.p, 0), /limite de PM é 6: não dá para usar/);
  const semArma = ficha({ a: '', x: 'brutal' });
  assert.match(semArma.t.usarPoder(semArma.f, 'poder:gp').erro, /escolha a arma/);
  const vazio = ficha(undefined);
  assert.match(vazio.t.usarPoder(vazio.f, 'poder:gp').erro, /monte Golpe Pessoal/);
  assert.match(vazio.t.blocoMonta(vazio.f, vazio.p, 0), /data-acao="monta-op" data-i="0" data-op="brutal"/, 'o cartão oferece os efeitos');
});

test('🔨 montar: pôr, tirar, mais um, menos um, e o elemento de cada vez', () => {
  const h = ficha({ a: 'esp', x: '' });
  const x = () => h.p.monta.x;
  assert.equal(h.t.mexerMonta(h.p, 'elemental', 'monta-op'), true);
  assert.equal(x(), 'elemental:fogo', 'nasce de fogo');
  h.t.mexerMonta(h.p, 'elemental', 'monta-mais');
  assert.equal(h.t.mexerParamMonta(h.p, 'elemental', 1, 'frio'), true);
  assert.equal(x(), 'elemental:fogo,elemental:frio');
  h.t.mexerMonta(h.p, 'letal', 'monta-op');
  h.t.mexerMonta(h.p, 'letal', 'monta-mais');
  assert.equal(h.t.mexerMonta(h.p, 'letal', 'monta-mais'), false, 'Letal vai até 2');
  h.t.mexerMonta(h.p, 'elemental', 'monta-menos');
  assert.equal(x(), 'elemental:fogo,letal,letal', 'o menos tira o último');
  h.t.mexerMonta(h.p, 'letal', 'monta-op');
  assert.equal(x(), 'elemental:fogo', 'o chip ligado tira todos');
  assert.equal(h.t.mexerMonta(h.p, 'inventado', 'monta-op'), false);
  assert.equal(h.t.mexerParamMonta(h.p, 'elemental', 0, 'fogo<b>'), false, 'só elemento de verdade');
  assert.equal(h.p.monta.a, 'esp', 'a arma fica');
});

test('🔨 o normalizar guarda a montagem e joga fora o que não presta', () => {
  const h = ficha({ a: 'esp', x: 'brutal, letal,<script>,elemental:fogo,x' });
  assert.deepEqual(j(h.p.monta), { a: 'esp', x: 'brutal,letal,elemental:fogo' });
  const sem = ficha(null);
  assert.equal(sem.p.monta, undefined, 'poder sem montagem fica sem o campo');
});

//  o rolador: XdYk fica com o maior (o Preciso)
test('🎲 2d20k1 rola dois d20 e fica com o maior; o «natural» é o que vale', () => {
  const window = { GA_esc: s => String(s ?? '') };
  const seq = [0.1, 0.9];   // 3 e 19
  const ctx = vm.createContext({ window, console, Math: Object.assign(Object.create(Math), { random: () => seq.shift() }), document: { readyState: 'loading', addEventListener() {} } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/rolagens.js'), 'utf8'), ctx, { filename: 'rolagens.js' });
  const r = window.GA_Dados.avaliar('2d20k1+5');
  assert.equal(r.total, 24, '19 + 5');
  assert.match(r.detalhe, /^melhor de 2d20 \(/);
  assert.equal(r.dados[0].rolls[0], 19, 'quem lê rolls[0] (o 20 natural) vê o que ficou');
  seq.push(0.5, 0.5, 0.5);
  assert.equal(window.GA_Dados.avaliar('3d6').total, 12, 'sem k, soma todos como sempre');
});

//  a fila do mestre: o Penetrante ignora até 10 da RD que vale
test('🗡 a fila do mestre desconta a RD menos o que o golpe ignora', () => {
  const window = {};
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/ataques-alvo.js'), 'utf8'), vm.createContext({ window, console }));
  const P = window.GA_AtaquesAlvo._puro;
  const rd = n => P.lerDefesas('RD ' + n, null, '');
  assert.equal(P.danoFinal(20, 'corte', rd(5), {}).v, 15);
  assert.equal(P.danoFinal(20, 'corte', rd(5), { ign: 10 }).v, 20, 'RD 5 inteira ignorada');
  const f15 = P.danoFinal(20, 'corte', rd(15), { ign: 10 });
  assert.equal(f15.v, 15, 'RD 15: só 5 valem');
  assert.match(f15.passos.join(' '), /o golpe ignora 10/);
  const partes = P.danoPartes([{ t: 12, td: 'corte' }, { t: 7, td: 'fogo' }], rd(15), { ign: 10 });
  assert.equal(partes.v, 14, '19 − (15 − 10)');
});
