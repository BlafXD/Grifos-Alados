// 🐾 A FORMA SELVAGEM (12/12/2026, ideia 48). Pedido dele: "forma de
// transformação precisa dar aumento de atributo temporário". Um clique no
// cartão do poder e a forma entra: atributos, Defesa, RD, deslocamento,
// tamanho e armas naturais; o ↩ Voltar ao normal desfaz tudo.
//
// O que estes testes seguram:
//   1. a tabela (GA_FORMAS) bate com o Tormenta20 p. 62–63 — os números
//      estão escritos aqui de novo, lidos do livro à parte da tabela;
//   2. transformar: o PM sai, as linhas entram no «afetando agora» (somando),
//      o atributo vale em tudo menos PV e PM, o tamanho é o da forma, as
//      armas naturais entram nos Ataques;
//   3. o patamar pede o poder; já transformado, sem PM ou sem o poder, nada muda;
//   4. ↩ volta tudo ao que era; a forma passa pelo normalizador (salvar e abrir).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
const FS = 'druida--forma-selvagem', AP = 'druida--forma-selvagem-aprimorada', SU = 'druida--forma-selvagem-superior';

function ficha(poderes, extra) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { entrarNaForma, sairDaForma, formaAtiva, blocoForma, linhaFormaEmJogo, tamanhoAgora, tamMod, ' +
      'atr, defesa, rdTotal, deslocamento, pvMax, pmMax, pmAtual, valorPericia, normalizar, aoClicar, aoMudar, recado: () => recadoUso }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'd', nome: 'Ravi', classes: [{ classe: 'druida', nivel: 12 }],
    atributos: { for: 1, des: 2, con: 2, int: 0, sab: 4, car: 0 }, deslocamento: 9, auto: { ver: 3 },
    poderes: poderes.map(pid => ({ id: 'p-' + pid, pid, nome: pid, grupo: 'classe', texto: [] })),
    ataques: [{ id: 'a1', nome: 'Cimitarra', pericia: 'luta', dano: '1d6+1', critico: '18' }] }, extra || {}));
  const f = window.GA_Ficha.minhasFichas()[0], t = window.__t;
  f.pm.outros = 30;
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d) }) } });
  const mudar = (k, v) => t.aoMudar({ target: { dataset: { formaSel: k }, value: String(v) } });
  return { w: window, t, f, clicar, mudar };
}
const linhas = f => json((f.efeitosEmJogo || []).filter(x => x.forma).map(x => [x.alcance, x.pericia, x.valor]));

// ═══ 1. A TABELA CONTRA O LIVRO ═══════════════════════════════════
test('🐾 GA_FORMAS bate com o Tormenta20 p. 62–63: três patamares de cada uma das cinco formas', () => {
  const { w } = ficha([]);
  const F = w.GA_FORMAS['forma-selvagem'], D = w.GA_FichaData;
  assert.deepEqual(json(F.pat.map(p => [p.n, p.pm, p.poder || ''])), [['', 3, ''], ['Aprimorada', 6, AP], ['Superior', 10, SU]], 'o PM é o total (3, 6, 10)');
  const poderes = ler('poderes-classe-data.js');
  [F.poder, AP, SU].forEach(pid => assert.ok(poderes.includes('"id":"' + pid + '"'), pid));
  //  [atributos, Defesa, RD, deslocamento a mais, tamanho, dados das armas naturais, margem]
  const ver = (k, i) => { const p = F.formas[k].p[i]; return [p.atr || {}, p.def || 0, p.rd || 0, p.desl || 0, p.tam || '', (p.armas || []).map(a => a.d), (p.armas || []).map(a => a.m || 20)]; };
  const LIVRO = {
    agil: [[{ des: 2 }, 0, 0, 0, '', ['1d6', '1d6'], [19, 19]], [{ des: 4 }, 0, 0, 3, 'Grande', ['1d8', '1d8'], [19, 19]], [{ des: 6 }, 0, 0, 6, 'Grande', ['1d10', '1d10'], [19, 19]]],
    feroz: [[{ for: 3 }, 2, 0, 0, '', ['1d8'], [20]], [{ for: 5 }, 4, 0, 0, 'Grande', ['2d6'], [20]], [{ for: 10 }, 6, 0, 0, 'Enorme', ['4d6'], [20]]],
    resistente: [[{}, 5, 5, 0, '', ['1d6'], [20]], [{ for: 3 }, 8, 8, 0, 'Grande', ['1d8'], [20]], [{ for: 5 }, 10, 10, 0, 'Enorme', ['2d6'], [20]]],
    sorrateira: [[{ des: 2 }, 0, 0, 0, 'Pequeno', ['1d4'], [20]], [{ des: 4 }, 0, 0, 0, 'Minúsculo', [], []], [{ des: 6 }, 0, 0, 0, 'Minúsculo', [], []]],
    veloz: [[{ des: 2 }, 0, 0, 0, '', ['1d6'], [20]], [{ des: 4 }, 0, 0, 0, '', ['1d6'], [20]], [{ des: 6 }, 0, 0, 0, '', ['1d6'], [20]]],
  };
  assert.deepEqual(Object.keys(F.formas), Object.keys(LIVRO));
  for (const k of Object.keys(LIVRO)) for (let i = 0; i < 3; i++) assert.deepEqual(json(ver(k, i)), LIVRO[k][i], F.formas[k].n + ' #' + i);
  assert.equal(F.formas.sorrateira.p[2].mov, 'voo 18 m');
  assert.deepEqual(json(F.formas.veloz.p.map(p => p.esc.map(e => e.t + ' ' + e.d))),
    [['deslocamento 15', 'escalada 9', 'natação 9'], ['deslocamento 18', 'escalada 12', 'natação 12'], ['natação 18', 'voo 24']]);
  //  todo tamanho é um da Tabela 1-21; todo dado se rola
  for (const k of Object.keys(F.formas)) F.formas[k].p.forEach(p => {
    if (p.tam) assert.ok(D.TAMANHOS.includes(p.tam), p.tam);
    (p.armas || []).forEach(a => assert.match(a.d, /^\d+d\d+$/));
  });
});

// ═══ 2. TRANSFORMAR ═══════════════════════════════════════════════
test('🐾 Forma Feroz: 3 PM, Força +3 em tudo (menos PV e PM), +2 na Defesa, a arma natural nos Ataques', () => {
  const { t, f, clicar } = ficha([FS]);
  const antes = { for: t.atr(f, 'for'), def: t.defesa(f), pv: t.pvMax(f), pm: t.pmMax(f), pmA: t.pmAtual(f), atl: t.valorPericia(f, 'atletismo'), n: f.ataques.length };
  assert.match(t.blocoForma(f, FS), /data-acao="forma-entrar" data-forma="forma-selvagem">🐾 Transformar · 3 PM/);
  assert.doesNotMatch(t.blocoForma(f, FS), /data-forma-sel="pat"/, 'sem a Aprimorada, nada de escolher patamar');
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0);
  assert.deepEqual(json(r), { pm: 3, nome: 'Forma Feroz' });
  assert.deepEqual([t.atr(f, 'for'), t.defesa(f), t.pvMax(f), t.pmMax(f), t.pmAtual(f), t.valorPericia(f, 'atletismo')],
    [antes.for + 3, antes.def + 2, antes.pv, antes.pm, antes.pmA - 3, antes.atl + 3], 'a Força sobe o Atletismo; PV e PM máximos não mudam');
  assert.deepEqual(linhas(f), [['atributo', 'for', 3], ['defesa', '', 2]]);
  assert.ok(f.efeitosEmJogo.filter(x => x.forma).every(x => x.somar && x.ativo && x.fonte === 'Forma Feroz' && x.duracao === 'outro'), 'somando; o 🧹 da cena não tira');
  const nat = f.ataques.filter(a => a.forma);
  assert.deepEqual(json(nat.map(a => [a.nome, a.pericia, a.dano, a.critico])), [['🐾 Arma natural (Forma Feroz)', 'luta', '1d8+4', '']], 'o dano leva a Força já da forma (1 + 3)');
  assert.equal(f.pmLog[0].de, 'Forma Selvagem (Forma Feroz)');
  assert.deepEqual(json(f.forma), { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0 });
  assert.match(t.linhaFormaEmJogo(f), /🐾 Em <strong>Forma Feroz<\/strong> — Força \+3 · \+2 na Defesa · arma natural de 1d8/);
  assert.match(t.blocoForma(f, FS), /data-acao="forma-sair"/);
  //  ↩ Voltar ao normal
  clicar('forma-sair');
  assert.deepEqual([t.atr(f, 'for'), t.defesa(f), f.ataques.length, linhas(f).length, f.forma], [antes.for, antes.def, antes.n, 0, undefined]);
  assert.match(t.recado().t, /^↩ Forma Feroz acabou/);
  assert.equal(t.pmAtual(f), antes.pmA - 3, 'o PM gasto não volta');
});

test('🐾 o patamar pede o poder; Grande e Enorme mudam Furtividade e manobras; a RD da Resistente entra no total', () => {
  const { t, f, clicar, mudar } = ficha([FS, AP, SU]);
  const furt0 = t.valorPericia(f, 'furtividade');
  //  o cartão: escolher a forma e o patamar
  mudar('f', 'resistente'); mudar('pat', 2);
  const bloco = t.blocoForma(f, FS);
  assert.match(bloco, /<option value="resistente" selected>Forma Resistente<\/option>/);
  assert.match(bloco, /<option value="2" selected>Superior · 10 PM<\/option>/);
  assert.match(bloco, /\+10 na Defesa · RD 10 · tamanho Enorme · arma natural de 2d6/);
  clicar('forma-entrar', { forma: 'forma-selvagem' });
  assert.equal(t.formaAtiva(f).nome, 'Forma Resistente Superior');
  assert.deepEqual([t.tamanhoAgora(f), f.tamanho, t.tamMod(f).manobras, t.valorPericia(f, 'furtividade') - furt0], ['Enorme', 'Médio', 5, -5]);
  assert.equal(t.rdTotal(f).v, 10);
  assert.match(t.recado().t, /^🐾 Forma Resistente Superior: 10 PM gastos/);
  //  já transformado: não entra outra
  assert.match(t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0).erro, /já está em Forma Resistente Superior/);
  clicar('forma-sair');
  assert.deepEqual([t.tamanhoAgora(f), t.rdTotal(f).v, t.valorPericia(f, 'furtividade')], ['Médio', 0, furt0]);
  //  sem o poder do patamar
  const s = ficha([FS]);
  assert.match(s.t.entrarNaForma(s.f, 'forma-selvagem', 'feroz', 1, 0).erro, /Aprimorada pede o poder Forma Selvagem Aprimorada/);
  //  sem o poder nenhum
  const n = ficha([]);
  assert.match(n.t.entrarNaForma(n.f, 'forma-selvagem', 'feroz', 0, 0).erro, /não tem o poder Forma Selvagem/);
  assert.equal(n.t.blocoForma(n.f, 'outro-poder'), '');
  //  sem PM: nada muda
  const p = ficha([FS]);
  p.f.pm.atual = 2;
  assert.match(p.t.entrarNaForma(p.f, 'forma-selvagem', 'feroz', 0, 0).erro, /faltam PM: Forma Feroz custa 3 e você tem 2/);
  assert.deepEqual([p.f.forma, linhas(p.f).length, p.f.pm.atual], [undefined, 0, 2]);
});

test('🐾 Veloz: "deslocamento 15 m" vira o que falta; a escalada é lembrete. Ágil: duas armas de margem 19', () => {
  const v = ficha([FS]);
  v.mudar('f', 'veloz');
  assert.match(v.t.blocoForma(v.f, FS), /data-forma-sel="esc"><option value="0" selected>deslocamento 15 m<\/option><option value="1">escalada 9 m/);
  v.clicar('forma-entrar', { forma: 'forma-selvagem' });
  assert.deepEqual(linhas(v.f), [['atributo', 'des', 2], ['deslocamento', '', 6]], '9 m da ficha + 6 = 15 m');
  v.clicar('forma-sair');
  v.mudar('f', 'veloz'); v.mudar('esc', 1);
  v.clicar('forma-entrar', { forma: 'forma-selvagem' });
  assert.deepEqual(linhas(v.f), [['atributo', 'des', 2]]);
  assert.match(v.t.linhaFormaEmJogo(v.f), /escalada 9 m/);
  const a = ficha([FS, AP]);
  a.t.entrarNaForma(a.f, 'forma-selvagem', 'agil', 1, 0);
  assert.deepEqual(linhas(a.f), [['atributo', 'des', 4], ['deslocamento', '', 3]]);
  assert.deepEqual(json(a.f.ataques.filter(x => x.forma).map(x => [x.nome, x.dano, x.critico, /−2 em todos os ataques/.test(x.notas)])),
    [['🐾 Arma natural 1 (Forma Ágil Aprimorada)', '1d8+1', '19', true], ['🐾 Arma natural 2 (Forma Ágil Aprimorada)', '1d8+1', '19', true]]);
  assert.equal(a.t.tamanhoAgora(a.f), 'Grande');
});

// ═══ 3. SALVAR E ABRIR ════════════════════════════════════════════
test('🐾 a forma passa pelo normalizador (salvar e abrir), e o lixo sai', () => {
  const { t, f, w } = ficha([FS]);
  t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0);
  const g = t.normalizar(json(f));
  assert.deepEqual(json(g.forma), { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0 });
  assert.equal(g.efeitosEmJogo.filter(x => x.forma).length, 2);
  assert.equal(g.ataques.filter(x => x.forma).length, 1);
  assert.equal(t.normalizar({ forma: { id: '<script>', f: 'feroz' } }).forma, undefined);
  assert.equal(t.normalizar({ forma: 'feroz' }).forma, undefined);
  assert.deepEqual(json(t.normalizar({ forma: { id: 'forma-selvagem', f: 'veloz', pat: 9, esc: -3 } }).forma), { id: 'forma-selvagem', f: 'veloz', pat: 2, esc: 0 });
  //  a ficha numa forma que a tabela não conhece (ou sem a tabela): nada soma de errado e o ↩ ainda limpa
  const h = ficha([FS], { forma: { id: 'forma-selvagem', f: 'dragao', pat: 0, esc: 0 } });
  assert.equal(h.t.formaAtiva(h.f), null);
  assert.ok(w);
});
