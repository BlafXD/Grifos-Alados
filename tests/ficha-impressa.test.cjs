// 🖨 A folha de papel da ficha (js/ficha.js, 09/12/2026, ideia 14): monta
// com as mesmas contas da tela, escapa o que o jogador escreveu e deixa de
// fora o que é da cena (atributo temporário, efeito em jogo, condição).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const window = { GA_esc: esc, GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { folhaImpressa, semOQueEDaCena, valorPericia, defesa, pvMax };\n  window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t };
}

function guerreira(extra) {
  const h = ambiente();
  h.api.criarEabrir(Object.assign({
    id: 'g', nome: 'Kira <b>a Brava</b>', jogador: 'Mael', raca: 'Humana', origem: 'Soldado',
    classes: [{ classe: 'guerreiro', nivel: 3 }], atributos: { for: 3, des: 1, con: 2, int: 0, sab: 1, car: -1 },
    pericias: { luta: { treinada: true, outros: 0 } },
    ataques: [{ nome: 'Espada longa', pericia: 'luta', dano: '1d8+3', critico: '19', tipo: 'Corte', alcance: '' }],
    inventario: [{ nome: 'Corda', qtd: 1, espacos: 1 }],
  }, extra));
  return { ...h, f: h.api.minhasFichas()[0] };
}

test('a folha traz quem é, os atributos, os números e as perícias da tela', () => {
  const { t, f } = guerreira();
  const html = t.folhaImpressa(f);
  // nada de <section>: o style.css esconde toda <section> que não é a página
  // ativa, e as perícias, os ataques e o resto sumiam do papel
  assert.doesNotMatch(html, /<section/);
  assert.match(html, /Guerreiro 3/);
  assert.match(html, /<span>Força<\/span><strong>\+3<\/strong>/);
  assert.match(html, /<span>Carisma<\/span><strong>-1<\/strong>/);
  assert.match(html, new RegExp('<span>PV</span><strong>' + t.pvMax(f) + ' / ' + t.pvMax(f) + '</strong>'));
  assert.match(html, new RegExp('<span>Defesa</span><strong>' + t.defesa(f) + '</strong>'));
  const luta = t.valorPericia(f, 'luta');
  assert.match(html, new RegExp('Luta <small>For</small></span><strong>\\+' + luta + '</strong>'), 'a perícia com o número da tela');
  assert.match(html, /<strong>Espada longa<\/strong>/);
  assert.match(html, /Corda/);
  assert.doesNotMatch(html, /fora da conta/, 'sem nada da cena, o pé não fala disso');
});

test('o que o jogador escreveu sai escapado', () => {
  const { t, f } = guerreira();
  const html = t.folhaImpressa(f);
  assert.ok(html.includes('Kira &lt;b&gt;a Brava&lt;/b&gt;'));
  assert.ok(!html.includes('<b>a Brava</b>'));
});

test('o que é da cena fica de fora da conta, e o pé diz o quê; a ficha não muda', () => {
  const { t, f } = guerreira();
  const antes = t.valorPericia(f, 'luta');
  f.atributosTemp.for = 2;
  f.efeitosEmJogo.push({ id: 'e1', fonte: 'Heroísmo', valor: 4, alcance: 'tudo', ativo: true, somar: true });
  f.condicoes = ['abalado'];
  assert.notEqual(t.valorPericia(f, 'luta'), antes, 'na tela, a cena muda o número');
  const html = t.folhaImpressa(f);
  assert.match(html, new RegExp('Luta <small>For</small></span><strong>\\+' + antes + '</strong>'), 'no papel, o número de sempre');
  assert.match(html, /fora da conta, por serem da cena: atributo temporário, um efeito em jogo, uma condição/);
  assert.equal(f.atributosTemp.for, 2, 'a ficha aberta continua com o temporário');
  assert.equal(f.efeitosEmJogo.length, 1);
  assert.deepEqual([...f.condicoes], ['abalado']);
});

test('as habilidades fixas da classe entram, com o nível em que chegam', () => {
  const { t, f } = guerreira();
  const html = t.folhaImpressa(f);
  assert.match(html, /<h3>Classe e poderes<\/h3>/);
  assert.match(html, /<small>Guerreiro 1º<\/small>/, 'a do 1º nível, pelo menos');
});
