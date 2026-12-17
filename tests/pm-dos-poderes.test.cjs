// ⚡ O PM QUE O PODER TIRA DA MAGIA (17/12/2026, ideia 62). 40 poderes
// barateiam uma magia e a ficha não somava nenhum. Os que ensinam a magia tiram
// 1 PM de quem a aprendeu de novo (o jogador diz, na própria magia); os de
// situação (numa embarcação, de máscara, o desejo do Qareen) valem com o botão
// ligado. Redução não soma com redução: vale a maior (Tormenta20 p. 226).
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
      'pedidoAreaDaMagia, modificadoresDaFicha, cartaoPoder, cartaoMagia, poderesComPm, ampliarOw, juntaCond, normalizar, daBase, aoClicar, pmDosPoderes, blocoReducaoDaMagia, reducoesDaMagia, pagarMagia }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const B = id => window.GA_MAGIAS.find(x => x.id === id);
  const mag = (b, id) => ({ id: id, mid: b.id, nome: b.nome, pm: b.pm, circulo: b.circulo, escola: b.escola, tipo: b.tipo, execucao: b.execucao,
    alcance: b.alcance, alvo: b.alvo || b.area || b.efeito || '', duracao: b.duracao, resistencia: b.resistencia || '', apr: [] });
  window.GA_Ficha.criarEabrir({ id: 'x', nome: 'Ilda', classes: [{ classe: 'arcanista', nivel: o.nivel || 8 }],
    atributos: { for: 0, des: 1, con: 1, int: 4, sab: 2, car: 1 }, auto: { ver: 4 },
    poderes: (o.poderes || []).map((p, i) => ({ id: 'p' + i, pid: p, nome: p, grupo: 'magia', texto: [] })),
    magias: (o.magias || ['bola-de-fogo', 'curar-ferimentos', 'controlar-plantas']).map((id, i) => mag(B(id), 'm' + (i + 1))) });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 40;
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d) }) } });
  const ks = i => [...t.aprPoderesDaMagia(f, f.magias[i]).map(x => x.k)];
  return { t, f, w: window, clicar, ks, ow: i => t.owDaMagia(f.magias[i], t.daBase(f.magias[i].mid)) };
}

const custo = (h, i) => h.t.pmDaMagia(h.f, h.f.magias[i]).total;
//  Controlar Plantas custa 1 PM, e o mínimo é 1 (p. 226): os aprimoramentos de
//  +1 e +2 PM ligados (4 PM) dão folga à conta
const comFolga = h => { const l = h.w.GA_MAGIAS.find(x => x.id === 'controlar-plantas').aprimoramentos; h.f.magias[2].apr = [l.findIndex(x => x.pm === 1), l.findIndex(x => x.pm === 2)]; return h; };

test('📖 o poder que ensinou a magia tira 1 PM de quem a aprendeu de novo', () => {
  const h = comFolga(ficha({ poderes: ['dedo-verde'] }));
  const antes = custo(h, 2);
  assert.match(h.t.blocoReducaoDaMagia(h.f, h.f.magias[2], 2), /data-acao="mag-denovo"[^>]*aria-pressed="false"/, 'a pergunta mora na magia');
  assert.equal(h.t.blocoReducaoDaMagia(h.f, h.f.magias[0], 0), '', 'Bola de Fogo não tem nada com o Dedo Verde');
  assert.equal(custo(h, 2), antes, 'sem dizer, não muda');
  h.clicar('mag-denovo', { i: '2' });
  assert.equal(custo(h, 2), antes - 1, 'Controlar Plantas aprendida de novo: −1 PM');
  assert.equal(h.f.magias[2].denovo, true);
  h.clicar('mag-denovo', { i: '2' });
  assert.equal(h.f.magias[2].denovo, undefined, 'desmarcar apaga o campo');
});

test('⚡ a situação vale com o botão: Navegador Sagrado −2 nas divinas; não soma com outra redução (p. 226)', () => {
  const h = comFolga(ficha({ poderes: ['navegador-sagrado', 'dedo-verde'] })), cp = h.f.magias[2];
  assert.equal(cp.tipo, 'Divina');
  const antes = custo(h, 2), bola = custo(h, 0);
  h.clicar('pm-agora', { pid: 'navegador-sagrado' });
  assert.deepEqual([...h.f.pmAgora], ['navegador-sagrado']);
  assert.equal(custo(h, 2), antes - 2, 'numa embarcação: −2');
  assert.equal(custo(h, 0), bola, 'a arcana não muda');
  h.clicar('mag-denovo', { i: '2' });
  assert.equal(custo(h, 2), antes - 2, 'o −1 do Dedo Verde não soma com o −2: vale a maior');
  h.clicar('pm-agora', { pid: 'navegador-sagrado' });
  assert.equal(h.f.pmAgora, undefined);
  assert.equal(custo(h, 2), antes - 1);
});

test('⚡ o desejo do Qareen vale para uma magia; o Primeiro Desejo faz −2', () => {
  const h = ficha({ poderes: ['raca-qareen'] });
  const antes = custo(h, 0);
  h.clicar('pm-agora', { pid: 'raca-qareen' });
  assert.equal(custo(h, 0), antes - 1);
  h.t.pagarMagia(h.f, h.f.magias[0]);
  assert.equal(h.f.pmAgora, undefined, 'pagou: o desejo foi usado');
  assert.equal(custo(h, 0), antes);
  const h2 = ficha({ poderes: ['raca-qareen', 'dist-desejos-o-primeiro-desejo'] });
  h2.clicar('pm-agora', { pid: 'raca-qareen' });
  assert.equal(custo(h2, 0), antes - 2);
});

test('⚡ o Mago Branco barateia a magia que cura com luz; a Mente do Devorador, a escolhida', () => {
  const h = ficha({ poderes: ['frade--mago-branco'] });
  const cf = h.f.magias[1];
  assert.equal(custo(h, 1), Math.max(1, cf.pm - 1), 'Curar Ferimentos (luz) −1');
  assert.equal(custo(h, 0), 3, 'Bola de Fogo não');
  const enc = h.w.GA_MAGIAS.find(x => x.tipo === 'Arcana' && x.escola === 'Encantamento' && x.circulo === 1);
  const h2 = ficha({ poderes: ['mente-do-devorador'], magias: ['bola-de-fogo', enc.id] });
  assert.ok(h2.t.pmDosPoderes(h2.f, h2.f.magias[1]).length, enc.nome + ' serve');
  assert.equal(h2.t.pmDosPoderes(h2.f, h2.f.magias[0]).length, 0);
});

test('⚡ a ficha guardada: denovo só quando ligado; pmAgora só com o que é texto', () => {
  const h = ficha({});
  const g = h.t.normalizar({ pmAgora: [3, 'navegador-sagrado'], magias: [{ id: 'a', nome: 'A', denovo: true }, { id: 'b', nome: 'B', denovo: 'sim' }] });
  assert.deepEqual([...g.pmAgora], ['navegador-sagrado']);
  assert.equal(g.magias[0].denovo, true);
  assert.ok(!('denovo' in g.magias[1]));
  assert.ok(!('pmAgora' in h.t.normalizar({ pmAgora: [] })));
});
