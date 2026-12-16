// 🔍 A conferência MEDIDA dos poderes (15/12/2026, ideia 45). Os textos já
// batiam com o livro (as sondas de 22/09); o que faltava medir eram os números
// que o site TIRA deles: o PM do 🔥, a CD e o dado das áreas. Mediu-se tudo
// (726 textos com PM, 58 áreas) e sobraram estes, cada um conferido no livro:
//   1. «gastar 1 hora e 1 PM» (Pedagogia Mágica, Heróis p. 205) e «Custo: +2 PM»
//      (Magia Traiçoeira, p. 172) saíam a 0;
//   2. a aura da Ladainha de Combate do santo («Gaste … 2 PM») saía sem preço;
//   3. a Transformação Repugnante (p. 67) rolava 1d6 fixo, e é 1d6 por poder
//      da Tormenta;
//   4. o Bafo de Dragão do mestre bêbado (p. 184): a CD soma o número de
//      poderes da distinção, e o dano é 2d6 por gole (até esse mesmo número).
// (O +K do dado das magias, também da 45, está em dados-das-magias.test.cjs.)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');

function ficha(extra) {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'poderes-classe-data.js', 'poderes-raca-origem-data.js',
    'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { pmSugerido, areaDoTextoDePoder, areasDosPoderes, totalDaTormenta }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'x', nome: 'Teste', classes: [{ classe: 'druida', nivel: 10 }],
    atributos: { for: 0, des: 1, con: 3, int: 0, sab: 4, car: 0 }, auto: { ver: 4 } }, extra || {}));
  return { t: window.__t, f: window.GA_Ficha.minhasFichas()[0], w: window };
}
const PODER = (pid, grupo, extra) => Object.assign({ id: 'p-' + pid, pid, nome: pid, grupo, texto: [] }, extra || {});

test('🔍 o PM do 🔥: «1 hora e 1 PM» e «Custo: +2 PM» (os dois únicos textos assim)', () => {
  const { t, w } = ficha();
  const texto = id => [].concat(w.GA_PODERES_DISTINCAO || [], w.GA_PODERES || []).concat(...Object.keys(w).filter(k => /^GA_/.test(k) && Array.isArray(w[k])).map(k => w[k]))
    .find(p => p && p.id === id).texto.join(' ');
  assert.equal(t.pmSugerido('', texto('dist-professor-pedagogia-magica')).pm, 1);
  assert.equal(t.pmSugerido('', texto('dist-infiltrador-magia-traicoeira')).pm, 2);
  //  e o que já se lia continua igual
  assert.equal(t.pmSugerido('', 'Você pode gastar uma hora e 2 PM para algo.').pm, 2);
  assert.equal(t.pmSugerido('', 'A cada quatro níveis, pode gastar +2 PM para aumentar o bônus.').pm, 0, 'a escala não é o preço');
  assert.equal(t.pmSugerido('', 'Escolha uma magia. Seu custo diminui em –1 PM.').pm, 0, 'redução não é preço');
});

test('🔍 a área da Ladainha do santo cobra 2 PM; o preço por aliado (Estrategista) continua de fora', () => {
  const { t, w } = ficha();
  const h = w.GA_HABILIDADES_CLASSE.santo.find(x => x.nome === 'Ladainha de Combate');
  assert.equal(t.areaDoTextoDePoder(h.nome, [].concat(h.texto).join(' ')).pm, 2);
  const e = w.GA_PODERES_CLASSE.find(x => x.id === 'nobre--estrategista');
  const o = t.areaDoTextoDePoder(e.nome, e.texto.join(' '));
  assert.ok(!o || o.pm == null, '«1 PM por aliado» não é um número só');
});

test('🔍 Transformação Repugnante: 1d6 por poder da Tormenta; sem nenhum, só o teste', () => {
  const com = ficha({ poderes: [PODER('druida--transformacao-repugnante', 'classe'), PODER('anatomia-insana', 'tormenta'), PODER('mente-caotica', 'tormenta')] });
  const n = com.t.totalDaTormenta(com.f);
  assert.ok(n >= 2);
  const a = com.t.areasDosPoderes(com.f).find(x => /repugnante/i.test(x.area.n));
  assert.equal(a.area.d, n + 'd6');
  assert.match(a.area.r, /Vontade/);
  assert.equal(a.area.cd, 10 + 5 + 4, 'CD Sab: 10 + metade do nível 10 + Sab 4');
  const sem = ficha({ poderes: [PODER('druida--transformacao-repugnante', 'classe')] });
  const b = sem.t.areasDosPoderes(sem.f).find(x => /repugnante/i.test(x.area.n));
  assert.equal(b.area.d, undefined, 'sem poder da Tormenta não há dano');
  assert.match(b.area.r, /Vontade/, 'mas o teste das condições continua');
});

test('🔍 Bafo de Dragão: CD Con + poderes da distinção, e uma linha por gole até esse número', () => {
  const D = (pid, nome) => PODER(pid, 'distincao', { distincao: 'mestre-bebado', nome });
  const { t, f } = ficha({ classes: [{ classe: 'lutador', nivel: 10 }],
    poderes: [D('dist-bebado-bafo-de-dragao', 'Bafo de Dragão'), D('dist-bebado-bafo-de-troll', 'Bafo de Troll'), D('dist-bebado-logica-alcoolica', 'Lógica Alcoólica')] });
  const l = t.areasDosPoderes(f).filter(x => /bafo de drag/i.test(x.area.n));
  assert.deepEqual(JSON.parse(JSON.stringify(l.map(x => [x.area.n, x.area.d]))), [['Bafo de Dragão (1 gole)', '2d6'], ['Bafo de Dragão (2 goles)', '4d6'], ['Bafo de Dragão (3 goles)', '6d6']]);
  l.forEach(x => assert.equal(x.area.cd, 10 + 5 + 3 + 3, '10 + metade do nível 10 + Con 3 + 3 poderes da distinção'));
  assert.doesNotMatch(l[0].area.r, /CD|número/, 'a CD sai do texto da resistência');
  assert.match(l[0].area.r, /Reflexos/);
});
