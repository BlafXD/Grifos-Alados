// Toda arma do catálogo entra na ficha COM o ataque dela; munição entra SEM.
// Existe porque uma expressão regular perdeu as contrabarras e, por um dia,
// 44 armas com a letra "d" (Adaga, Espada longa, Machado…) entraram sem ataque.
// Roda com o catálogo DE VERDADE, nos dois caminhos: o 📖 da ficha e o do
// baú e do Disparador (GA_Bau.doLivro).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const window = { GA_esc: s => String(s ?? ''), GA_semAcento: s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  GA_nl2br: String, GA_limparHtml: String, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} },
  document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], activeElement: null } });
for (const a of ['loja_completa.js', 'ficha-data.js', 'ficha.js', 'bau.js']) {
  let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
  if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { porItemDoCatalogo, catalogoDaLoja }; window.GA_Ficha = {');
  vm.runInContext(s, ctx, { filename: a });
}
const { porItemDoCatalogo, catalogoDaLoja } = window.__t;
const armas = catalogoDaLoja().filter(c => c.kind === 'weapon');
const MUNICAO = ['Flechas', 'Virotes', 'Balas', 'Pedras', 'Dardos', 'Bola de ferro', 'Flechas assobiadoras', 'Flechas de caça', 'Flechas pesadas', 'Virotes pesados'];
const ehMunicao = n => MUNICAO.includes(n.split(' (')[0]);

test('o catálogo tem as armas e as munições do livro', () => {
  assert(armas.length > 90); assert.equal(new Set(armas.filter(a => ehMunicao(a.nome)).map(a => a.nome)).size, MUNICAO.length);
});
test('📖 da ficha: arma traz o ataque, munição não', () => {
  for (const it of armas) {
    const f = window.GA_Ficha.criarEabrir({ nome: 'x', inventario: [], ataques: [], classes: [{ classe: 'guerreiro', nivel: 1 }] });
    f.ataques.length = 0;
    porItemDoCatalogo(f, it);
    assert.equal(f.inventario.some(i => i.nome === it.nome), true, it.nome + ' não entrou na mochila');
    assert.equal(f.ataques.length, ehMunicao(it.nome) ? 0 : 1, it.nome);
    if (f.ataques[0]) { assert.equal(f.ataques[0].nome, it.nome); assert.equal(f.ataques[0].dano, it.s.dano || ''); }
  }
});
test('📦 baú e 🎁 Disparador: arma traz o ataque, munição não', () => {
  for (const it of armas) {
    const d = window.GA_Bau.doLivro(it.nome, 1);
    assert.equal(!!(d.pecas && d.pecas.ataque), !ehMunicao(it.nome), it.nome);
    if (!ehMunicao(it.nome)) assert.equal(window.GA_Bau.doLivro(it.nome, 2).pecas.ataque, undefined, 'de monte não cria ataque');
  }
});
test('nenhuma expressão regular do site perdeu as contrabarras', () => {
  //  o estrago típico: /\(\s*\d+\s*\)/ vira /(s*d+s*)/ — "s*", "d+", "w+" e
  //  "S+" soltos, fora de classe de caracteres e sem contrabarra antes
  const ruim = /[^\\a-zA-ZÀ-ÿ\[]([sdwSDW])[*+](?=[sdwSDW)(|$^?\/]|\\)/;
  const pasta = path.join(__dirname, '../js'), achados = [];
  for (const a of fs.readdirSync(pasta).filter(x => x.endsWith('.js') && !/data\.js$/.test(x))) {
    fs.readFileSync(path.join(pasta, a), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*)/.test(l)) return;
      const r = l.match(/\/(?:[^\/\\\n]|\\.)+\/[gimsuy]*\.(?:test|exec)\(|\.(?:replace|match|split|search)\(\/(?:[^\/\\\n]|\\.)+\//g) || [];
      r.forEach(x => { if (ruim.test(x)) achados.push(a + ':' + (i + 1) + ' ' + x.slice(0, 60)); });
    });
  }
  assert.deepEqual(achados, []);
});
