// ✨ OS PODERES DE APRIMORAMENTO NA MAGIA (17/12/2026, D10). Pedido dele: «Se
// no poder ele tem o custo e ao lado escrito "Aprimoramento" ele conta para o
// limite de PM da magia sim! Mas a magia recebe os benefícios daquele poder
// usado exemplo: Magia ampliada em Área escorregadia (Dobrando a área de efeito
// ela OU dobrar o alcance...)». O livro diz o mesmo: esses poderes seguem as
// regras dos aprimoramentos e cabem quantos o limite de PM deixar (Tormenta20
// p. 131).
//
// O que estes testes seguram:
//   1. o poder aparece no ✨ só das magias em que serve (a Explosão Fulgente
//      pede dano de fogo e teste; a Magia Venenosa, Fortitude…);
//   2. ligado, soma no custo E no limite da magia, como os aprimoramentos dela;
//   3. a Magia Ampliada é o alcance (curto→médio→longo, sem o toque) OU a área
//      dobrada, no 🎯 e no cartão;
//   4. a condição de quem falha vai à fila do mestre e ao mapa;
//   5. o poder perde o 🔥 próprio (o PM saía à parte, fora do limite).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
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
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(),
    querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'magias-data.js', 'magias-efeitos-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pmDaMagia, aprPoderesDaMagia, owDaMagia, contaApr, limiteDaMagia, blocoAprimoramentos, condicaoDaMagia, atqDaMagia, ' +
      'pedidoAreaDaMagia, modificadoresDaFicha, cartaoPoder, cartaoMagia, poderesComPm, ampliarOw, juntaCond, normalizar, daBase, aoClicar }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const B = id => window.GA_MAGIAS.find(x => x.id === id);
  const mag = (b, id) => ({ id: id, mid: b.id, nome: b.nome, pm: b.pm, circulo: b.circulo, escola: b.escola, tipo: b.tipo, execucao: b.execucao,
    alcance: b.alcance, alvo: b.alvo || b.area || b.efeito || '', duracao: b.duracao, resistencia: b.resistencia || '', apr: [] });
  const fort = window.GA_MAGIAS.find(x => /fortitude/i.test(x.resistencia || '') && /dano/i.test((x.descricao || []).join(' ')));
  window.GA_Ficha.criarEabrir({ id: 'x', nome: 'Ilda', classes: [{ classe: 'arcanista', nivel: o.nivel || 8 }],
    atributos: { for: 0, des: 1, con: 1, int: 4, sab: 2, car: 1 }, auto: { ver: 4 },
    poderes: (o.poderes || []).map((p, i) => ({ id: 'p' + i, pid: p, nome: p, grupo: 'magia', texto: [] })),
    magias: [mag(B('bola-de-fogo'), 'm1'), mag(B('curar-ferimentos'), 'm2'), mag(fort, 'm3')] });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 40;
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d) }) } });
  const ks = i => [...t.aprPoderesDaMagia(f, f.magias[i]).map(x => x.k)];
  return { t, f, w: window, clicar, ks, ow: i => t.owDaMagia(f.magias[i], t.daBase(f.magias[i].mid)), fort };
}
const TODOS = ['magia-ampliada', 'magia-acelerada', 'explosao-fulgente', 'miasma-toxico', 'magia-venenosa', 'magia-discreta'];

test('✨ cada poder só aparece no ✨ da magia em que serve', () => {
  const h = ficha({ poderes: TODOS });
  assert.deepEqual(h.ks(0), ['magia-ampliada:alcance', 'magia-ampliada:area', 'magia-acelerada', 'explosao-fulgente', 'magia-discreta'],
    'Bola de Fogo: médio e esfera (Ampliada), padrão (Acelerada), fogo e Reflexos (Fulgente); nada de ácido nem de Fortitude');
  assert.deepEqual(h.ks(1), ['magia-acelerada', 'magia-discreta'], 'Curar Ferimentos: toque e sem área, a Ampliada não serve (p. 131)');
  assert.ok(h.ks(2).includes('magia-venenosa'), 'a Venenosa entra na magia de Fortitude (' + h.fort.nome + ')');
  assert.ok(!h.ks(0).includes('magia-venenosa'));
  assert.equal(ficha({ poderes: [] }).ks(0).length, 0, 'sem o poder, nada muda');
});

test('✨ ligado, soma no custo e no limite; a Ampliada é o alcance OU a área', () => {
  const h = ficha({ poderes: TODOS, nivel: 8 }), m = h.f.magias[0];
  assert.equal(h.t.pmDaMagia(h.f, m).total, 3);
  h.clicar('apr-poder', { i: '0', k: 'magia-ampliada:area' });
  assert.equal(h.t.pmDaMagia(h.f, m).total, 5, 'Bola de Fogo 3 + Magia Ampliada 2');
  assert.match(h.ow(0).a, /12 ?m de raio/, 'a área dobra: 6 m → 12 m de raio (o exemplo do livro)');
  const pa = h.t.pedidoAreaDaMagia(h.f, m);
  assert.match(pa.area.a, /12 ?m de raio/, 'o 🎯 desenha a área dobrada');
  assert.equal(pa.area.pm, 5, 'e o mapa cobra o PM dela junto');
  h.clicar('apr-poder', { i: '0', k: 'magia-ampliada:alcance' });
  assert.deepEqual([...m.aprP], ['magia-ampliada:alcance'], 'ligar o alcance desliga a área');
  assert.equal(h.ow(0).al, 'longo');
  assert.match(h.ow(0).a, /6 ?m de raio/);
  h.clicar('apr-poder', { i: '0', k: 'magia-acelerada' });
  const p = h.t.pmDaMagia(h.f, m), lim = h.t.limiteDaMagia(h.f, m);
  assert.equal(p.total, 9, '3 + 2 + 4');
  assert.equal(lim, 8);
  assert.match(h.t.contaApr(p, lim), /passa do seu limite de 8/, 'o poder conta no limite de PM da magia');
  const html = h.t.blocoAprimoramentos(h.f, m, 0);
  assert.match(html, /data-acao="apr-poder"[^>]*data-k="magia-acelerada"[^>]*aria-pressed="true"/);
  assert.match(h.t.cartaoMagia(h.f, m, 0), /ação livre \(Magia Acelerada\)/, 'a execução do cartão muda');
  h.clicar('apr-poder', { i: '0', k: 'miasma-toxico' });
  assert.ok(!m.aprP.includes('miasma-toxico'), 'o que não serve não liga');
  h.clicar('apr-limpa', { i: '0' });
  assert.equal(m.aprP, undefined, 'o ✦ limpar tira os poderes também');
  assert.equal(h.t.pmDaMagia(h.f, m).total, 3);
});

test('✨ a Magia Ampliada não sobe o toque; a Liberdade da Pradaria (o 🪄) sobe', () => {
  const h = ficha({ poderes: ['magia-ampliada', 'druida--liberdade-da-pradaria'] }), m2 = h.f.magias[1];
  //  o texto resumido (o 🪄 lê o texto do poder: sem a base aqui, vai o resumo)
  h.f.poderes[0].texto = ['Sobe o alcance da magia em um passo ou dobra a área dela.'];
  h.f.poderes[1].texto = ['Ao ar livre, quando lança uma magia, pode gastar 1 PM e o alcance dela sobe em um passo.'];
  assert.equal(h.ks(1).length, 0);
  const mods = h.t.modificadoresDaFicha(h.f).map(x => x.nome);
  assert.ok(!mods.includes('magia-ampliada'), 'o 🪄 não oferece mais a Ampliada (ela mora no ✨)');
  assert.ok(mods.includes('druida--liberdade-da-pradaria'));
  h.f.armado = { nome: 'Liberdade da Pradaria', modo: 'alcance', pm: 1 };
  assert.equal(h.t.ampliarOw(h.f, h.ow(1), m2).al, 'curto', 'de toque para curto (Liberdade da Pradaria)');
});

test('✨ a condição de quem falha vai à fila do mestre e ao mapa; o recado vai junto', () => {
  const h = ficha({ poderes: TODOS }), m = h.f.magias[0];
  h.clicar('apr-poder', { i: '0', k: 'explosao-fulgente' });
  assert.equal(h.t.condicaoDaMagia(h.f, m), 'Cego');
  const atq = h.t.atqDaMagia(h.f, m, h.ow(0));
  assert.equal(atq.co, 'Cego');
  assert.match(atq.nt, /ofuscado/, 'o mestre sabe do ofuscado');
  assert.equal(h.t.pedidoAreaDaMagia(h.f, m).area.co, 'Cego', 'no mapa também');
  h.clicar('apr-poder', { i: '2', k: 'magia-venenosa' });
  assert.match(h.t.atqDaMagia(h.f, h.f.magias[2], h.ow(2)).nt, /1d12 PV/);
  assert.equal(h.t.juntaCond('Atordoado', 'Cego e Enjoado'), 'Atordoado, Cego e Enjoado');
  assert.equal(h.t.juntaCond('Enjoado', 'Enjoado'), 'Enjoado', 'a mesma condição não repete');
});

test('✨ o poder perde o 🔥 próprio, diz onde serve e não entra no painel do turno', () => {
  const h = ficha({ poderes: ['magia-ampliada'] });
  const html = h.t.cartaoPoder(h.f, h.f.poderes[0], 0, 0, 1);
  assert.ok(!/data-acao="gastar-pm"/.test(html), 'sem o 🔥 que gastava à parte');
  assert.match(html, /Aprimoramento, \+2 PM/);
  assert.match(html, /Serve em: Bola de Fogo/);
  assert.equal(h.t.poderesComPm(h.f).length, 0);
});

test('✨ o poder que sai da ficha sai do ✨; a ficha guardada esquece o que não tem', () => {
  const h = ficha({ poderes: ['magia-ampliada', 'explosao-fulgente'] }), m = h.f.magias[0];
  h.clicar('apr-poder', { i: '0', k: 'magia-ampliada:area' });
  h.clicar('apr-poder', { i: '0', k: 'explosao-fulgente' });
  assert.equal(h.t.pmDaMagia(h.f, m).total, 6);
  h.clicar('tira-poder', { i: '0' });
  assert.deepEqual([...m.aprP], ['explosao-fulgente']);
  assert.match(h.ow(0).a, /6 ?m de raio/, 'a área volta ao livro');
  assert.equal(h.t.pmDaMagia(h.f, m).total, 4);
  const g = h.t.normalizar({ poderes: [{ id: 'a', pid: 'magia-discreta', nome: 'Magia Discreta' }],
    magias: [{ id: 'q', mid: 'bola-de-fogo', nome: 'Bola de Fogo', aprP: ['magia-discreta', 'magia-ampliada:area', 7] }, { id: 'r', nome: 'Outra', aprP: ['magia-ampliada:area'] }] });
  assert.deepEqual([...g.magias[0].aprP], ['magia-discreta']);
  assert.ok(!('aprP' in g.magias[1]), 'vazio, o campo não existe');
});
