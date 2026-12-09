// Os botões da ficha moram em TABELAS por assunto (js/ficha.js, 09/12/2026,
// decisão 8 da auditoria): o data-acao do botão aponta para a função que ele
// chama. Com a corrente de `if` de antes, a ORDEM decidia quem atendia; agora
// a ordem das tabelas não pode importar. Este teste guarda isso: nenhuma ação
// em duas tabelas, nenhuma engolida pelo prefixo (ro-*, am-*…) de outra, e o
// clique chegando à função certa, com e sem ficha aberta.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente() {
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const window = { GA_esc: esc, GA_semAcento: s => String(s || '').toLowerCase(), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], activeElement: null },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { ACOES_BARRA, ACOES_COM_FICHA, acaoNa, aoClicar };\n  window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const t = window.__t;
  return { api: window.GA_Ficha, t, todas: [t.ACOES_BARRA, ...t.ACOES_COM_FICHA] };
}

// o clique de mentira: o botão só precisa do dataset
const clique = (acao, ds) => ({ target: { closest: () => ({ dataset: Object.assign({ acao }, ds), closest: () => null }) } });

test('nenhuma ação mora em duas tabelas nem cai no prefixo de outra', () => {
  const { todas } = ambiente();
  const donos = new Set();
  todas.forEach(t => Object.keys(t.exatas).forEach(a => {
    assert.ok(!donos.has(a), a + ' está em duas tabelas');
    donos.add(a);
  }));
  const prefixos = [];
  todas.forEach(t => t.prefixos.forEach(p => prefixos.push(p[0])));
  assert.ok(donos.size > 10, 'as tabelas foram lidas');
  for (const a of donos) prefixos.forEach(p => assert.ok(a.indexOf(p) !== 0, a + ' cai no prefixo ' + p + '*'));
  prefixos.forEach((p, i) => prefixos.forEach((q, j) => {
    if (i !== j) assert.ok(p.indexOf(q) !== 0, p + '* cai dentro de ' + q + '*');
  }));
});

test('toda entrada das tabelas é uma função que recebe (e, btn, acao, f)', () => {
  const { todas } = ambiente();
  todas.forEach(t => {
    Object.keys(t.exatas).forEach(a => assert.equal(typeof t.exatas[a], 'function', a));
    t.prefixos.forEach(p => assert.equal(typeof p[1], 'function', p[0] + '*'));
    [...Object.values(t.exatas), ...t.prefixos.map(p => p[1])].forEach(fn => assert.equal(fn.length, 4));
  });
});

test('a barra vale sem ficha aberta; o resto só com uma', () => {
  const { api, t } = ambiente();
  assert.equal(api.minhasFichas().length, 0);
  // sem ficha, um botão de dentro da ficha não faz nada (era o `if (!f) return`)
  assert.equal(t.aoClicar(clique('add-ataque')), undefined);
  assert.equal(api.minhasFichas().length, 0);
  // o ＋ Nova ficha é da barra: cria e abre
  t.aoClicar(clique('nova'));
  assert.equal(api.minhasFichas().length, 1);
  // com a ficha aberta, o mesmo botão chega à tabela dos ataques
  const antes = api.minhasFichas()[0].ataques.length;
  t.aoClicar(clique('add-ataque'));
  assert.equal(api.minhasFichas()[0].ataques.length, antes + 1);
  // ação que ninguém atende: nada acontece, nada quebra
  assert.equal(t.aoClicar(clique('acao-que-nao-existe')), undefined);
  assert.equal(api.minhasFichas()[0].ataques.length, antes + 1);
});

// atendidos fora das tabelas, desde antes da troca: o seletor de campanha e
// os das complicações vão pelo aoMudar ('change'); os botões do painel do
// turno, pelo clique do próprio painel (avisoDeTurno)
const DE_FORA = /^(campanha-sel|escolher-complicacao(-idade)?|turno-[a-z-]+)$/;

test('todo data-acao escrito por extenso na ficha tem quem o atenda', () => {
  const { t, todas } = ambiente();
  const src = fs.readFileSync(path.join(__dirname, '../js/ficha.js'), 'utf8');
  const lits = [...new Set([...src.matchAll(/data-acao="([a-z0-9-]+)"/g)].map(m => m[1]))];
  assert.ok(lits.length > 150, 'a busca ainda acha os botões');
  const semDono = lits.filter(a => !DE_FORA.test(a) && !todas.some(tab => t.acaoNa(tab, a)));
  assert.deepEqual(semDono, []);
});
