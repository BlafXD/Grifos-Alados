// ⚡ O DESCONTO DE PM DAS MAGIAS (12/12/2026, ideia 46). Pedido dele: "Tem
// efeitos que reduzem o custo de PM do tipo de escola da magia... Se é
// arcana ou divina..." — e conferir no livro o mínimo de PM.
//
// O que estes testes seguram:
//   1. reduções de custo NÃO se acumulam: vale a maior (Tormenta20 p. 226) —
//      até aqui a ficha somava as fontes à mão; a marcada «acumula» soma;
//   2. o mínimo é 1 PM (p. 226), sobre a base + os aprimoramentos;
//   3. os poderes entram sozinhos: Mestre em Escola (a escola escolhida,
//      p. 38), Foco em Magia (a magia escolhida, ACUMULA, p. 131) e Força da
//      Natureza (todas, −2, e +2 na CD, p. 63);
//   4. o catalisador da mochila (Tormenta20 p. 161): só na escola dele, soma
//      por cima (p. 160) e sai da mochila quando a magia é paga — no 🔥 e na
//      que cai do Owlbear.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const json = v => JSON.parse(JSON.stringify(v));
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function ficha(o) {
  o = o || {};
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: () => 'ok', emSegredo: () => false, rolarEPublicar: expr => ({ total: 7, detalhe: expr, dados: [] }) } };
  window.window = window;
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pmDaMagia, reducoesDaMagia, blocoReducaoDaMagia, blocoReducaoPm, cdMagias, faixaAuto, aoClicar }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir({ id: 'x', nome: 'Ilda', classes: [{ classe: o.classe || 'arcanista', nivel: o.nivel || 10 }],
    atributos: { for: 0, des: 1, con: 1, int: 4, sab: 2, car: 1 }, auto: { ver: 4 },
    poderes: (o.poderes || []).map((p, i) => ({ id: 'p' + i + '-' + p, pid: p, nome: p, grupo: 'classe', texto: [] })),
    magias: o.magias || [{ id: 'm1', nome: 'Bola de Fogo', pm: 6, circulo: 2, escola: 'Evocação', tipo: 'Arcana' },
      { id: 'm2', nome: 'Invocar Elemental', pm: 6, circulo: 2, escola: 'Convocação', tipo: 'Arcana' },
      { id: 'm3', nome: 'Seta Infalível', pm: 1, circulo: 1, escola: 'Evocação', tipo: 'Arcana' }],
    inventario: o.inventario || [], pmReducao: o.pmReducao || { fontes: [] } });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 40;
  const mag = id => f.magias.find(m => m.id === id);
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d) }) } });
  return { t, f, w: window, mag, clicar };
}
const custo = (h, id) => h.t.pmDaMagia(h.f, h.mag(id)).total;

// ═══ 1. A REGRA ═══════════════════════════════════════════════════
test('⚡ reduções não se acumulam: vale a maior; a marcada «acumula» soma por cima (Tormenta20 p. 226)', () => {
  const h = ficha({ pmReducao: { fontes: [{ valor: 1, escola: 'todas', de: 'acordo' }, { valor: 2, escola: 'Evocação', de: 'item' }] } });
  assert.equal(custo(h, 'm1'), 4, '6 − 2 (a maior), não 6 − 3');
  assert.equal(custo(h, 'm2'), 5, 'na convocação só vale a de «todas»');
  h.f.pmReducao.fontes[0].acum = true;
  assert.equal(custo(h, 'm1'), 3, 'a que acumula soma: 6 − 2 − 1');
  //  o normalizador guarda a marca
  const g = ficha({ pmReducao: { fontes: [{ valor: 1, escola: 'todas', de: 'Foco', acum: true }, { valor: 1, escola: 'todas', de: 'outra' }] } });
  assert.equal(g.f.pmReducao.fontes[0].acum, true);
  assert.equal(g.f.pmReducao.fontes[1].acum, undefined);
  assert.equal(custo(g, 'm1'), 4);
  assert.match(g.t.blocoReducaoPm(g.f), /não se somam/);
});

test('⚡ o mínimo é 1 PM, sobre a base + os aprimoramentos (Tormenta20 p. 226)', () => {
  const h = ficha({ pmReducao: { fontes: [{ valor: 3, escola: 'todas', de: 'x' }] } });
  assert.equal(custo(h, 'm3'), 1, 'a Seta de 1 PM continua 1');
  assert.equal(custo(h, 'm1'), 3);
});

// ═══ 2. OS PODERES ════════════════════════════════════════════════
test('⚡ Mestre em Escola: −1 PM na escola escolhida no cartão (Tormenta20 p. 38); não soma com outra redução comum', () => {
  const h = ficha({ poderes: ['arcanista--mestre-em-escola'], pmReducao: { fontes: [{ valor: 1, escola: 'todas', de: 'acordo' }] } });
  const k = 'poder:p0-arcanista--mestre-em-escola';
  assert.match(h.t.faixaAuto(h.f, k), /qual escola\?/, 'o cartão pergunta a escola');
  assert.equal(custo(h, 'm1'), 5, 'sem escola escolhida, só a de «todas»');
  h.f.auto.f[k] = { l: '', e: { i0: 'Evocação' } };
  assert.equal(custo(h, 'm1'), 5, 'a do poder e a de «todas» não se somam: −1');
  h.f.pmReducao.fontes = [];
  assert.equal(custo(h, 'm1'), 5, 'só o poder: −1');
  assert.equal(custo(h, 'm2'), 6, 'na convocação, nada');
  const r = json(h.t.reducoesDaMagia(h.f, h.mag('m1')));
  assert.equal(r.maior.de, 'arcanista--mestre-em-escola (Evocação)');
  assert.match(h.t.blocoReducaoDaMagia(h.f, h.mag('m1'), 0), /Redução de custo.*mestre-em-escola \(Evocação\) −1/s);
});

test('⚡ Foco em Magia: −1 PM na magia escolhida, que ACUMULA (Tormenta20 p. 131); duas vezes, duas magias', () => {
  const h = ficha({ poderes: ['arcanista--mestre-em-escola', 'foco-em-magia', 'foco-em-magia'] });
  h.f.auto.f['poder:p0-arcanista--mestre-em-escola'] = { l: '', e: { i0: 'Evocação' } };
  h.f.auto.f['poder:p1-foco-em-magia'] = { l: '', e: { i0: 'Bola de Fogo' } };
  h.f.auto.f['poder:p2-foco-em-magia'] = { l: '', e: { i0: 'Invocar Elemental' } };
  assert.equal(custo(h, 'm1'), 4, '6 − 1 (escola) − 1 (Foco, que acumula)');
  assert.equal(custo(h, 'm2'), 5, 'o segundo Foco, na outra magia');
  assert.match(h.t.blocoReducaoDaMagia(h.f, h.mag('m1'), 0), /foco-em-magia −1 <em>\(acumula\)<\/em>/);
});

test('⚡ Força da Natureza (druida 20º): −2 PM em todas e +2 na CD (Tormenta20 p. 63)', () => {
  const d19 = ficha({ classe: 'druida', nivel: 19 }), d20 = ficha({ classe: 'druida', nivel: 20 });
  assert.equal(custo(d19, 'm1'), 6);
  assert.equal(custo(d20, 'm1'), 4);
  assert.equal(custo(d20, 'm2'), 4);
  assert.equal(d20.t.cdMagias(d20.f) - d19.t.cdMagias(d19.f), 1 + 2, '+1 da metade do nível (9 → 10) e +2 da Força da Natureza');
});

// ═══ 3. O CATALISADOR ═════════════════════════════════════════════
test('⚗ catalisador: só na escola dele, soma por cima e sai da mochila quando a magia é paga', () => {
  const h = ficha({ poderes: ['arcanista--mestre-em-escola'], inventario: [{ id: 'i1', nome: 'Pó de Giz', qtd: 2 }, { id: 'i2', nome: 'Seixo de Âmbar', qtd: 1 }] });
  h.f.auto.f['poder:p0-arcanista--mestre-em-escola'] = { l: '', e: { i0: 'Convocação' } };
  assert.doesNotMatch(h.t.blocoReducaoDaMagia(h.f, h.mag('m1'), 0), /Pó de Giz/, 'a Bola de Fogo é evocação');
  const b = h.t.blocoReducaoDaMagia(h.f, h.mag('m2'), 1);
  assert.match(b, /⚗ Pó de Giz −1 PM <small>\(2\)<\/small>/);
  assert.doesNotMatch(b, /Seixo/, 'o seixo é de transmutação');
  assert.equal(custo(h, 'm2'), 5, 'sem escolher o catalisador, só o Mestre em Escola');
  h.clicar('mag-cat', { i: '1', cat: 'Pó de Giz' });
  assert.equal(h.mag('m2').cat, 'Pó de Giz');
  assert.equal(custo(h, 'm2'), 4, '6 − 1 (Mestre em Escola) − 1 (o catalisador acumula)');
  h.clicar('gastar-magia', { i: '1' });
  assert.equal(h.f.inventario.find(i => i.nome === 'Pó de Giz').qtd, 1, 'gastou um');
  assert.ok(!h.mag('m2').cat, 'o chip desliga');
  assert.equal(custo(h, 'm2'), 5);
  assert.equal((h.f.pmLog[0] || {}).quanto, 4, 'cobrou 4');
  //  a magia que cai do Owlbear: o custo já vinha com o desconto; o catalisador sai junto
  h.mag('m2').cat = 'Pó de Giz';
  h.w.GA_Ficha.aplicarDeFora(h.f.id, { gastaPm: 4, magia: 'Invocar Elemental', porQue: 'Invocar Elemental' });
  assert.equal(h.f.inventario.find(i => i.nome === 'Pó de Giz').qtd, 0);
  //  acabou: o chip some, e o escolhido não vale mais
  h.mag('m2').cat = 'Pó de Giz';
  assert.equal(custo(h, 'm2'), 5, 'sem catalisador na mochila, nada');
  assert.doesNotMatch(h.t.blocoReducaoDaMagia(h.f, h.mag('m2'), 1), /Pó de Giz/);
});

test('⚗ a tabela dos catalisadores: escolas que existem, e o normalizador guarda o escolhido', () => {
  const h = ficha();
  const C = h.w.GA_FichaData.CATALISADORES_PM;
  assert.deepEqual(json(C.map(c => c.nome)), ['Pó de Cristal', 'Pó de Giz', 'Seixo de Âmbar']);
  const escolas = ['Abjuração', 'Adivinhação', 'Convocação', 'Encantamento', 'Evocação', 'Ilusão', 'Necromancia', 'Transmutação'];
  C.forEach(c => assert.ok(escolas.includes(c.escola), c.nome));
  //  o 'cat' passa pelo normalizar (a criação normaliza, como a volta da mesa)
  const g = ficha({ magias: [{ id: 'm8', nome: 'Invocar Elemental', pm: 6, escola: 'Convocação', cat: 'Pó de Giz' },
    { id: 'm9', nome: 'Bola de Fogo', pm: 6, escola: 'Evocação', cat: 7 }] });
  assert.equal(g.mag('m8').cat, 'Pó de Giz');
  assert.equal(g.mag('m9').cat, undefined, 'o que não é texto não fica');
});
