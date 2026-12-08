// 🩸 O estado das criaturas para os jogadores (08/12/2026, ideia 2): o mestre
// liga o 🩸 (meta/estadoCriaturas) e cada criatura da iniciativa ganha uma
// palavra — Ileso, Arranhado, Ferido, Muito ferido, Quase caindo, Caído —
// em `iniciativa/estados/<linha>`, sem número nenhum. O Owlbear põe a mesma
// palavra na ordem do jogador e no token.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const raiz = path.join(__dirname, '..');
const j = v => JSON.parse(JSON.stringify(v));

// um Firebase de mentira: uma árvore, `on`, `update` de vários caminhos e `set`
function banco(inicial) {
  const arv = j(inicial || {}), ouv = [];
  const partes = p => p.split('/').filter(Boolean);
  const ler = p => partes(p).reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), arv);
  function por(p, v) {
    const ks = partes(p); let o = arv;
    for (const k of ks.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') { if (v == null) return; o[k] = {}; } o = o[k]; }
    if (v == null) delete o[ks.at(-1)]; else o[ks.at(-1)] = j(v);
    //  como o Firebase: nó que ficou vazio deixa de existir
    for (let n = ks.length - 1; n > 0; n--) { const pai = ler(ks.slice(0, n - 1).join('/')) || arv, k = ks[n - 1]; if (pai[k] && typeof pai[k] === 'object' && !Object.keys(pai[k]).length) delete pai[k]; else break; }
  }
  const avisar = () => ouv.filter(x => x.ativo).forEach(x => x.cb({ val: () => (ler(x.p) === undefined ? null : j(ler(x.p))) }));
  const escritas = [];
  return { arv, escritas, ler,
    ref: p => ({
      on(ev, cb) { const x = { p, cb, ativo: true }; ouv.push(x); cb({ val: () => (ler(p) === undefined ? null : j(ler(p))) }); return cb; },
      off(ev, cb) { ouv.filter(x => x.cb === cb).forEach(x => { x.ativo = false; }); },
      update(patch) { escritas.push([p, j(patch)]); Object.keys(patch).forEach(k => por(p + '/' + k, patch[k])); avisar(); return Promise.resolve(); },
      set(v) { escritas.push([p, j(v)]); por(p, v); avisar(); return Promise.resolve(); },
    }) };
}
function ambiente(b, { transmite = true, mestre = true, criaturas = null } = {}) {
  const fila = [], paineis = [];
  let ouvC = null;
  const mesa = { mesaId: 'sala1', souMembro: true, transmite, usuario: { uid: transmite ? 'm' : 'j' }, membros: {}, minhasMesas: {} };
  const no = () => ({ innerHTML: '', handlers: {}, className: '', classList: { add() {}, remove() {} }, addEventListener(t, cb) { this.handlers[t] = cb; },
    remove() {}, contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; } });
  const window = {
    GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    GA_Ficha: { visiveis: () => [], aoMudar() {} },
    GA_Mesa: { db: () => b, aoMudar(cb) { cb(mesa); } },
  };
  if (criaturas) window.GA_Combates = { emCombate: () => j(criaturas), aoMudar(fn) { ouvC = fn; }, cenaParaIniciativa: () => null };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/iniciativa.js'), 'utf8'), {
    window, console, confirm: () => true,
    setTimeout: fn => { fila.push(fn); return fila.length; }, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { readyState: 'complete', activeElement: null, getElementById: id => (id === 'monstros' && mestre ? {} : null),
      createElement: no, body: { insertBefore(el) { paineis.push(el); } } },
  }, { filename: 'iniciativa.js' });
  return {
    api: window.GA_Iniciativa,
    rodar() { let n = 0; while (fila.length && n++ < 50) fila.shift()(); },
    pvMudou() { ouvC && ouvC(); },
    html: () => (paineis.at(-1) || { innerHTML: '' }).innerHTML,
    clicar(acao, id) { paineis.at(-1).handlers.click({ preventDefault() {}, target: { closest: () => ({ dataset: { ini: acao, id } }) } }); },
  };
}
const LUTA = { iniciativa: { rodada: 1, atual: 'c1', atualizadoEm: 1, linhas: {
  c1: { nome: 'Goblin 1', tipo: 'criatura', ordem: 0, criaturaId: 'g1' },
  c2: { nome: 'Ogro', tipo: 'criatura', ordem: 1, criaturaId: 'og' },
  j1: { nome: 'Bhardo', tipo: 'jogador', ordem: 2, fichaId: 'bh', uid: 'j' } } } };
const cri = (g1, og) => [{ id: 'g1', nome: 'Goblin', pv: { atual: g1, max: 8 } }, { id: 'og', nome: 'Ogro', pv: { atual: og, max: 40 } }];

test('as faixas: Ileso, Arranhado, Ferido, Muito ferido, Quase caindo, Caído', () => {
  const b = banco({ mesas: { sala1: j(LUTA) } }), h = ambiente(b, { criaturas: cri(8, 40) });
  const e = h.api._estimativa;
  assert.deepEqual([[40, 40], [41, 40], [31, 40], [30, 40], [21, 40], [20, 40], [11, 40], [10, 40], [1, 40], [0, 40], [-5, 40]].map(([a, m]) => e(a, m)),
    ['Ileso', 'Ileso', 'Arranhado', 'Ferido', 'Ferido', 'Muito ferido', 'Muito ferido', 'Quase caindo', 'Quase caindo', 'Caído', 'Caído']);
  assert.equal(e(5, 0), '', 'sem PV máximo, sem palavra');
  assert.equal(e(undefined, 10), '');
});
test('🩸 desligado: nada no banco; ligado: a palavra de cada criatura, nunca de jogador', () => {
  const b = banco({ mesas: { sala1: j(LUTA) } }), h = ambiente(b, { criaturas: cri(8, 25) });
  h.rodar();
  assert.equal(b.ler('mesas/sala1/iniciativa/estados'), undefined, 'desligado: nada');
  assert.match(h.html(), /data-ini="estado" aria-pressed="false"[^>]*>🩸 Estado escondido/);
  h.clicar('estado'); h.rodar();
  assert.equal(b.ler('mesas/sala1/meta/estadoCriaturas'), true, 'o interruptor vale para a campanha');
  assert.deepEqual(b.ler('mesas/sala1/iniciativa/estados'), { c1: 'Ileso', c2: 'Ferido' });
  assert.match(h.html(), /aria-pressed="true"[^>]*>🩸 Estado à vista/);
  assert.match(h.html(), /<span class="ga-ini-est ga-ini-est--ferido" title="O que os personagens enxergam \(sem número\): Ferido">Ferido<\/span>/);
  assert.equal(b.ler('mesas/sala1/iniciativa/atualizadoEm'), 1, 'a palavra não conta como mexer na lista');
});
test('o PV mudou no Painel de combate: a palavra acompanha (só o que mudou vai ao banco)', () => {
  const b = banco({ mesas: { sala1: Object.assign(j(LUTA), { meta: { estadoCriaturas: true } }) } });
  const vivas = cri(8, 40), h = ambiente(b, { criaturas: vivas });
  h.rodar();
  assert.deepEqual(b.ler('mesas/sala1/iniciativa/estados'), { c1: 'Ileso', c2: 'Ileso' });
  const antes = b.escritas.length;
  h.pvMudou(); h.rodar();
  assert.equal(b.escritas.length, antes, 'nada mudou: nada escrito');
  vivas[0].pv.atual = 1; vivas[1].pv.atual = 0;
  h.pvMudou(); h.rodar();     // o aviso do Painel de combate (GA_Combates.aoMudar)
  assert.deepEqual(b.ler('mesas/sala1/iniciativa/estados'), { c1: 'Quase caindo', c2: 'Caído' });
  assert.deepEqual(b.escritas.at(-1), ['mesas/sala1/iniciativa', { 'estados/c1': 'Quase caindo', 'estados/c2': 'Caído' }]);
});
test('o jogador vê a palavra (e nada do PV); a linha 💀 fora de combate não mostra', () => {
  const b = banco({ mesas: { sala1: Object.assign(j(LUTA), { meta: { estadoCriaturas: true } }) } });
  b.arv.mesas.sala1.iniciativa.estados = { c1: 'Muito ferido', c2: 'Caído' };
  b.arv.mesas.sala1.iniciativa.linhas.c2.morto = true;
  const h = ambiente(b, { transmite: false, mestre: false });
  h.rodar();
  assert.match(h.html(), /ga-ini-est--muito[^>]*>Muito ferido<\/span>/);
  assert.doesNotMatch(h.html(), />Caído<\/span>/, 'o 💀 já diz tudo');
  assert.doesNotMatch(h.html(), /data-ini="estado"/, 'o interruptor é só do mestre');
  assert.equal(b.escritas.length, 0, 'o jogador não escreve nada');
  const o = j(h.api.paraFora());
  assert.deepEqual(o.ordem.map(l => [l.nome, l.estado || '']), [['Goblin 1', 'Muito ferido'], ['Bhardo', ''], ['Ogro', '']]);
});
test('o auxiliar sem as criaturas não apaga a palavra; desligar apaga tudo', () => {
  const b = banco({ mesas: { sala1: Object.assign(j(LUTA), { meta: { estadoCriaturas: true } }) } });
  b.arv.mesas.sala1.iniciativa.estados = { c1: 'Ferido', c2: 'Ileso' };
  const aux = ambiente(b, { mestre: false });          // jogadores.html: sem Painel de combate
  aux.rodar();
  assert.deepEqual(b.ler('mesas/sala1/iniciativa/estados'), { c1: 'Ferido', c2: 'Ileso' }, 'não conhece: não mexe');
  aux.clicar('estado'); aux.rodar();
  assert.equal(b.ler('mesas/sala1/meta/estadoCriaturas'), undefined);
  assert.equal(b.ler('mesas/sala1/iniciativa/estados'), undefined, 'desligado: a palavra sai de todas');
});
test('reordenar (o nó inteiro é regravado) leva a palavra junto, sem piscar', () => {
  const b = banco({ mesas: { sala1: Object.assign(j(LUTA), { meta: { estadoCriaturas: true } }) } });
  const h = ambiente(b, { criaturas: cri(4, 40) });
  h.rodar();
  assert.deepEqual(b.ler('mesas/sala1/iniciativa/estados'), { c1: 'Muito ferido', c2: 'Ileso' });
  h.clicar('ordena');
  const escrita = b.escritas.at(-1);
  assert.equal(escrita[0], 'mesas/sala1');
  assert.deepEqual(escrita[1].iniciativa.estados, { c1: 'Muito ferido', c2: 'Ileso' }, 'a palavra vai na mesma escrita');
});

// ── o Owlbear ────────────────────────────────────────────────────────
test('🦉 logica: a mesma faixa; o token da criatura ganha a palavra (o do personagem, não)', async () => {
  const L = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  const e = (a, m, extra) => Object.assign({ t: 'c', id: 'g1', pv: { a, m } }, extra);
  assert.deepEqual([[40, 40], [31, 40], [30, 40], [20, 40], [10, 40], [0, 40]].map(([a, m]) => L.estimativa(e(a, m))),
    ['Ileso', 'Arranhado', 'Ferido', 'Muito ferido', 'Quase caindo', 'Caído']);
  assert.equal(L.textoAparente(e(20, 40, { c: ['Abalado'] })), 'Abalado', 'sem opção: como sempre (só condições)');
  assert.equal(L.textoAparente(e(20, 40, { c: ['Abalado'] }), { cond: false, est: true }), 'Muito ferido');
  assert.equal(L.textoAparente(e(20, 40, { c: ['Abalado'] }), { cond: true, est: true }), 'Muito ferido · Abalado');
  assert.equal(L.textoAparente(e(0, 40), { cond: false, est: true }), 'Caído', 'Caído uma vez só');
  assert.equal(L.textoAparente(e(0, 40, { x: 'morto' }), { est: true }), '💀 Morto');
  assert.equal(L.textoAparente({ t: 'f', id: 'bh', pv: { a: 5, m: 30 } }, { est: true }), '', 'personagem: o jogador vê a ficha, não a palavra');
  const tok = { id: 't1', visible: true, metadata: { 'com.grifosalados/liga': { t: 'c', id: 'g1', n: 'Goblin 1' } }, b: { center: { x: 0, y: 0 }, min: { x: -75, y: -75 }, max: { x: 75, y: 75 }, width: 150, height: 150 } };
  const mesa = { criaturas: { g1: { n: 'Goblin 1', pv: { a: 3, m: 8 } } } };
  const ap = p => p.find(x => x.tipo === 'aparente');
  assert.equal(ap(L.plano({ tokens: [tok], mesa, opc: {} })), undefined, 'sem o 🩸 e sem condições: nada para os jogadores');
  const x = ap(L.plano({ tokens: [tok], mesa: Object.assign({ est: 1 }, mesa), opc: {} }));
  assert.equal(x.texto, 'Muito ferido'); assert.equal(x.camada, 'cena');
  assert.equal(L.classeDaEstimativa('Quase caindo'), 'quase');
});
