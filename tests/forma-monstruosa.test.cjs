// 🦖 A Forma Monstruosa (16/12/2026, ideia 54). O colecionador monstruoso
// (Deuses de Arton p. 80–81) põe na Forma Selvagem as habilidades dos
// monstros que devorou, cada uma com o seu PM a mais, até o número de poderes
// da distinção que tem. Monta-se no cartão do poder, como o Golpe Pessoal
// (ideia 38); o 🐾 Transformar paga tudo junto. O Vigor Monstruoso dá 3 PV
// temporários por PM gasto na transformação.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
const FS = 'druida--forma-selvagem', FM = 'dist-colecionador-forma-monstruosa';
const DIST = ['dist-colecionador-vigor-monstruoso', 'dist-colecionador-predacao-monstruosa', 'dist-colecionador-selvageria-incontrolavel', 'dist-colecionador-monstro-supremo'];

function ficha(x, outros) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_Rolagens: { rolarEPublicar: () => ({ total: 11, detalhe: '[11]', dados: [] }), publicar: () => 'ok' },
    GA_AtaquesAlvo: { alvoDe: () => null, opcoes: () => [], variosDe: () => [], marcarVarios() {} } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { entrarNaForma, sairDaForma, linhaFormaEmJogo, blocoMonta, blocoForma, mexerMonta, mexerParamMonta, ' +
      'fontesAuto, normalizar, pmAtual }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const pod = (pid, mais) => Object.assign({ id: 'p-' + pid, pid, nome: pid, texto: [] }, /^dist-/.test(pid)
    ? { grupo: 'distincao', distincao: 'colecionador-monstruoso', marca: false } : { grupo: 'classe', classe: 'druida' }, mais || {});
  window.GA_Ficha.criarEabrir({ id: 'd', nome: 'Grom', classes: [{ classe: 'druida', nivel: 12 }], atributos: { for: 1, des: 2, con: 2, int: 0, sab: 4, car: 0 }, auto: { ver: 4 },
    poderes: [pod(FS), pod(FM, { monta: { a: '', x: x || '' } }), pod('dist-colecionador-atraves-da-selvageria', { marca: true })].concat((outros || []).map(p => pod(p))) });
  const f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 60;
  return { w: window, t: window.__t, f, p: f.poderes.find(p => p.pid === FM), i: f.poderes.findIndex(p => p.pid === FM) };
}
const naturais = f => f.ataques.filter(a => a.forma);

test('🦖 a tabela: as onze habilidades do quadro, com o PM de cada uma (Deuses de Arton p. 80)', () => {
  const { w } = ficha();
  const M = w.GA_MONTAGENS[FM];
  assert.equal(M.forma, 'forma-selvagem');
  assert.equal(M.opcoes.length, 11);
  const src = ler('poderes-raca-origem-data.js'), quadro = src.slice(src.indexOf("id: '" + FM + "'"), src.indexOf("id: 'dist-colecionador-monstro-supremo'"));
  M.opcoes.forEach(op => assert.ok(quadro.includes(op.nome + ' (+' + op.pm + ' PM)'), op.nome));
  //  só o que o livro deixa repetir tem max (Borrão: duas vezes)
  assert.deepEqual(json(M.opcoes.filter(o => o.max).map(o => o.id + ':' + o.max)), ['borrao:2', 'carapaca:10', 'orgao:10', 'tentaculos:10', 'veneno:10']);
});

test('🦖 o Transformar paga a montagem junto, até o teto dos poderes da distinção; a arma extra, o órgão e o veneno', () => {
  const X = 'arma:impacto,orgao:fogo,orgao:frio,veneno';
  const a = ficha(X, DIST.slice(0, 1));
  const pm0 = a.t.pmAtual(a.f);
  assert.match(a.t.entrarNaForma(a.f, 'forma-selvagem', 'feroz', 0, 0, {}).erro, /custa 5 PM e o limite é 2/, 'Forma Monstruosa e Vigor: 2 poderes (a marca não conta)');
  assert.equal(a.t.pmAtual(a.f), pm0, 'o erro não gasta PM');
  const b = ficha(X, DIST);
  const r = b.t.entrarNaForma(b.f, 'forma-selvagem', 'feroz', 0, 0, {});
  assert.equal(r.erro, undefined, JSON.stringify(r));
  assert.equal(r.pm, 3 + 5, 'Forma Selvagem 3 + Arma 1 + Órgão 2 + Veneno 2');
  assert.match(r.nome, /· Forma Monstruosa$/);
  assert.equal(r.vigor, 24, 'Vigor Monstruoso: 3 PV temporários por PM');
  assert.equal(b.f.pv.temp, 24);
  const n = naturais(b.f);
  const extra = n.find(x => /Arma Natural Extra/.test(x.nome));
  assert.ok(extra, 'a arma natural a mais');
  assert.equal(extra.tipo, 'impacto');
  assert.match(extra.dano, /^1d6[+−-]?\d*$/);
  assert.deepEqual(json(n[0].danoExtra.map(e => [e.dado, e.tipo, e.ativo])), [['1d6', 'fogo', true], ['1d12', 'veneno', true]], 'o 1º órgão e o veneno na primeira');
  assert.deepEqual(json(n[1].danoExtra.map(e => [e.dado, e.tipo])), [['1d6', 'frio']], 'o 2º órgão em outra arma');
  assert.equal(b.f.forma.mo, undefined, 'nada para lembrar');
  b.t.sairDaForma(b.f);
  assert.equal(naturais(b.f).length, 0, 'voltar ao normal tira todas');
});

test('🦖 o Tentáculo e os lembretes (com a conta deles); o normalizar guarda o que ficou escrito', () => {
  const { t, f } = ficha('tentaculos,borrao,carapaca,carapaca', DIST);
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, {});
  assert.equal(r.pm, 3 + 1 + 2 + 2);
  const w = naturais(f)[0];
  assert.deepEqual([w.tipo, /Tentáculo/.test(w.nome), /\+3 m de alcance/.test(w.notas)], ['impacto', true, true]);
  assert.match(f.forma.mo, /Borrão de Tigre-de-Hyninn: ataques contra você têm 25% de chance de falha/);
  assert.match(f.forma.mo, /Carapaça Espinhosa ×2: quem causa dano a você com ataque corpo a corpo sofre 2d6\+2 de perfuração/, 'Con 2');
  assert.match(t.linhaFormaEmJogo(f), /🦖 Borrão/);
  assert.equal(t.normalizar(json(f)).forma.mo, f.forma.mo);
});

test('🦖 o cartão: montar, o tipo da arma, o aviso do teto; a montagem não vira ⚔ nem efeito de poder', () => {
  const h = ficha('', DIST.slice(0, 2));
  assert.equal(h.t.mexerMonta(h.p, 'arma', 'monta-op'), true);
  assert.equal(h.p.monta.x, 'arma:corte', 'o primeiro tipo da lista');
  assert.equal(h.t.mexerParamMonta(h.p, 'arma', 0, 'perfuracao'), true);
  h.t.mexerMonta(h.p, 'borrao', 'monta-op'); h.t.mexerMonta(h.p, 'borrao', 'monta-mais');
  const html = h.t.blocoMonta(h.f, h.p, h.i);
  assert.match(html, /🦖 Montar a forma<\/strong> · <b>\+5 PM<\/b> na Forma Selvagem/);
  assert.match(html, /aria-label="O tipo de dano do Arma Natural Extra"/);
  assert.match(html, /<option value="perfuracao" selected>perfuração<\/option>/);
  assert.match(html, /Custa 5 PM e o limite é 3/);
  assert.match(html, /Borrão de Tigre-de-Hyninn ×2:<\/strong> ataques contra você têm 50% de chance de falha/);
  assert.equal(h.t.fontesAuto(h.f).some(fo => fo.tab === FM), false);
  assert.match(h.t.blocoForma(h.f, FS), /🦖 Forma Monstruosa: Arma Natural Extra, Borrão de Tigre-de-Hyninn ×2 \(\+5 PM; ⚠ passa do limite de 3/);
});
