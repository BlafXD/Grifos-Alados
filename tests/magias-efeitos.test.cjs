// ✨ O QUE CADA MAGIA SOMA (12/12/2026, ideia 49): js/magias-efeitos-data.js
// guarda só o número; o texto do livro está em js/magias-data.js. Estes testes
// seguram um contra o outro:
//   1. toda linha aponta para uma magia que existe, com o mesmo nome;
//   2. cada número da linha está escrito no texto da magia (ou no do aprimoramento
//      de onde ele vem) — o dado errado não passa;
//   3. o "limitado pelo círculo máximo" do livro é o `teto` da tabela, e vice-versa;
//   4. a conta (D.efeitoDaMagia) aplica o que está ligado, quantas vezes está;
//   5. o que a conta escreve, a ficha entende (D.lerEfeito) — ou é lembrete.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const W = (() => { const window = {}, c = vm.createContext({ window, console });
  for (const a of ['ficha-data.js', 'magias-data.js', 'magias-efeitos-data.js', 'condicoes-data.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', a), 'utf8'), c);
  return window; })();
const D = W.GA_FichaData, T = W.GA_MAGIAS_EFEITO, MAG = {};
W.GA_MAGIAS.forEach(m => { MAG[m.id] = m; });
const plano = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ' ');
const baseDe = m => plano(m.descricao.join(' ')), aprDe = (m, k) => plano((m.aprimoramentos[k] || {}).texto);
const numeros = s => [...plano(s).matchAll(/\d+d\d+|\d+/g)].map(x => x[0]);
const nums = s => new Set(numeros(s));

test('✨ toda linha da tabela é uma magia da base, com o mesmo nome e aprimoramentos que existem', () => {
  for (const id of Object.keys(T)) {
    const m = MAG[id];
    assert.ok(m, id + ': não existe na base');
    assert.equal(T[id].n, m.nome, id);
    for (const k of Object.keys(T[id].ap || {})) assert.ok(m.aprimoramentos[k], id + ': aprimoramento ' + k);
  }
});

test('✨ cada número vem do texto da magia', () => {
  const textos = e => [e.a, e.i, e.t].filter(x => typeof x === 'string').concat(e.esc && e.esc.por ? Object.values(e.esc.por).flatMap(Object.values) : []);
  //  10 e 5 do "+10 devotos": o livro dá os dois; o "(devotos…)" é o +10 dele
  for (const id of Object.keys(T)) {
    const e = T[id], m = MAG[id], b = nums(baseDe(m));
    for (const t of textos(e)) for (const n of numeros(t)) assert.ok(b.has(n), id + ': "' + n + '" de "' + t + '" não está no texto');
    if (e.pt) assert.match(baseDe(m), new RegExp('\\b' + e.pt + ' (?:pv|pontos de vida) temporarios'), id);
    if (e.ptd) assert.match(baseDe(m), new RegExp('\\b' + e.ptd + ' pontos de vida temporarios'), id);
    for (const [k, x] of Object.entries(e.ap || {})) {
      const t = aprDe(m, k), n = nums(t), aqui = id + ' [' + k + ']';
      for (const c of ['a', 'i', 't', 'ma', 'mt']) if (typeof x[c] === 'string') for (const v of numeros(x[c])) assert.ok(n.has(v) || b.has(v), aqui + ': "' + v + '" de "' + x[c] + '"');
      for (const s of Object.values(x.por || {})) for (const v of numeros(s)) assert.ok(n.has(v) || b.has(v), aqui + ': "' + v + '" de "' + s + '"');
      //  o que só vale com uma escolha: a opção existe, e o texto do livro diz "se escolheu"
      if (x.se || x.por) { assert.ok(e.esc && e.esc.o.includes(x.se), aqui + ': a escolha ' + x.se); assert.match(t, /^se escolheu/, aqui); }
      const q = ['a', 'i', 't'].map(c => x[c]).find(v => typeof v === 'number' || Array.isArray(v));
      if (q !== undefined) {
        assert.match(t, /^aumenta/, aqui + ': só o que "aumenta" se acumula');
        for (const v of [].concat(q).filter(Boolean)) assert.ok(n.has(String(v)), aqui + ': +' + v);
      }
      if (x.dado) assert.ok(/^aumenta/.test(t) && t.includes(x.dado.replace(/\s/g, '')), aqui + ': ' + x.dado);
      if (x.ptd) assert.ok(/^aumenta/.test(t) && t.includes(x.ptd), aqui + ': ' + x.ptd);
      if (x.pt) assert.ok(n.has(String(x.pt)), aqui + ': PV temporários');
      if (x.nao) assert.match(t, /em vez do (?:efeito )?normal|muda (?:o|a) |como (?:acima|o aprimoramento acima)|em vez do normal/, aqui + ': por que deixa de ser a mesma magia?');
    }
  }
});

test('✨ "limitado pelo círculo máximo" no livro é teto na tabela, e só ali', () => {
  for (const id of Object.keys(T)) for (const [k, x] of Object.entries(T[id].ap || {})) {
    const t = aprDe(MAG[id], k), limita = /circulo maximo de magia/.test(t), sobe = ['a', 'i', 't'].some(c => typeof x[c] === 'number' || Array.isArray(x[c])) || !!x.dado;
    if (sobe) assert.equal(!!x.teto, limita, id + ' [' + k + ']: ' + t);
    if (x.teto === 2) assert.match(t, /dobro do circulo maximo/, id);
  }
  //  e nenhum aumento de bônus ou de penalidade ficou de fora de uma magia da tabela
  const fora = [];
  for (const id of Object.keys(T)) MAG[id].aprimoramentos.forEach((a, k) => {
    if (/^aumenta (?:o|os|a|as) (?:bonus|penalidades?|reducao)/.test(plano(a.texto)) && !((T[id].ap || {})[k])) fora.push(id + ' [' + k + ']: ' + a.texto);
  });
  assert.deepEqual(fora, []);
});

test('✨ «seus aliados» sem o «você»: quem lança fica de fora só onde o livro não o põe', () => {
  for (const id of Object.keys(T)) {
    const e = T[id], m = MAG[id];
    const marcas = [e.sa ? baseDe(m) : ''].concat(Object.entries(e.ap || {}).filter(([, x]) => x.sa).map(([k]) => aprDe(m, k))).filter(Boolean);
    for (const t of marcas) {
      assert.match(t, /\b(?:seus|os) aliados\b/, id + ': onde está «aliados»?');
      assert.doesNotMatch(t, /\bvoce e (?:os |todos os )?(?:seus )?aliados\b/, id + ': o livro põe você junto');
    }
  }
  //  e as que põem «você e (os seus) aliados» não estão marcadas
  for (const id of ['oracao', 'aura-divina']) assert.ok(!T[id].sa, id);
});

test('✨ as condições da tabela são as do livro, e estão no texto da magia', () => {
  const nomes = new Set(W.GA_CONDICOES.LISTA.map(c => c.nome));
  //  "ficam caídas", "não cair", "fica enredada", "Atletismo… agarradas": a raiz da palavra
  const raiz = c => ({ caido: 'cai', imovel: 'imove', sangrando: 'sangra', cego: 'ceg', 'em chamas': 'em chamas' })[plano(c)] || plano(c).replace(/[oea]$/, '');
  for (const id of Object.keys(T)) {
    const e = T[id], m = MAG[id], todo = baseDe(m) + ' ' + m.aprimoramentos.map(a => plano(a.texto)).join(' ');
    for (const co of [e.co].concat(Object.values(e.ap || {}).map(x => x.co), /\{E\}/.test(e.co || '') ? e.esc.o : []).filter(c => c && c !== '{E}')) {
      for (const c of D.separarCondicoes(co)) { assert.ok(nomes.has(c), id + ': ' + c); assert.ok(todo.includes(raiz(c)), id + ': "' + c + '" não aparece no texto'); }
    }
  }
});

test('✨ a conta: o que está ligado, quantas vezes, com o teto do círculo', () => {
  const f = (id, o) => json(D.efeitoDaMagia(T[id], o)), so = (r, ...ks) => ks.map(k => r && r[k]);
  //  Bênção: o teto é o círculo — no 1º não sobe; no 3º, três vezes param em +3
  assert.equal(f('bencao').a, '+1 em ataque e dano');
  assert.equal(f('bencao', { apr: [1, 1, 1], circ: 1 }).a, '+1 em ataque e dano');
  assert.equal(f('bencao', { apr: [1, 1, 1], circ: 3 }).a, '+3 em ataque e dano');
  assert.equal(f('bencao', { apr: [0] }), null, 'o cadáver não ganha bônus');
  assert.equal(f('bencao').sa, 1, 'Bênção: «seus aliados»');
  assert.equal(f('protecao-divina').sa, undefined);
  assert.equal(f('protecao-divina', { apr: [2] }).sa, 1, 'o círculo da Proteção Divina: «todos os aliados»');
  //  Oração: os dois lados são aprimoramentos diferentes, e ela se acumula
  assert.deepEqual(so(f('oracao', { apr: [0, 0, 1], circ: 4 }), 'a', 'i', 'soma', 'au'), ['+4 em perícias, ataque e dano', '−3 em perícias, ataque e dano', 1, 1]);
  assert.equal(f('protecao-de-tauron', { apr: [1, 1, 1], circ: 2 }).a, '+4 na Defesa', 'o dobro do círculo');
  //  só o pedaço que cresce: o +1 da Dispersar é da resistência, não da RD
  assert.equal(f('dispersar-as-trevas', { apr: [0, 0] }).a, '+6 em testes de resistência · RD trevas 10');
  assert.equal(f('transformacao-de-guerra', { apr: [0, 0, 1] }).a, '+8 na Defesa · +8 em ataque e dano corpo a corpo · RD 10');
  assert.equal(f('transformacao-de-guerra', { apr: [0, 0] }).pt, 50);
  assert.deepEqual([f('campo-de-forca').pt, f('campo-de-forca', { apr: [1] }).pt, f('campo-de-forca', { apr: [2] }).pt], [30, 50, 70]);
  //  a divindade de quem lança; sem ela, sobra o que é de todos
  assert.equal(f('aura-divina', { apr: [0], deus: 'Khalmyr', esc: 'Lento' }).a, '+6 na Defesa e em testes de resistência (devotos de Khalmyr: +11)');
  assert.deepEqual(so(f('aura-divina', { esc: 'Lento' }), 'a', 'co', 'lq', 'falta'), ['+5 na Defesa e em testes de resistência', 'Lento', 'inimigos', undefined]);
  assert.deepEqual(so(f('aura-divina', {}), 'co', 'falta'), ['', 'Quem falha fica'], 'a condição é escolha: sem ela, nenhuma');
  //  a escolha
  assert.deepEqual(so(f('fisico-divino', {}), 'a', 'falta'), ['+2 em (escolha)', 'Atributo']);
  assert.equal(f('fisico-divino', { esc: 'Destreza' }).a, '+2 em Destreza');
  assert.deepEqual(so(f('fisico-divino', { apr: [1] }), 'a', 'falta'), ['+2 em Força, Destreza e Constituição', undefined], 'os três: não há o que escolher');
  assert.equal(f('resistencia-a-energia', { esc: 'fogo', apr: [0, 0] }).a, 'RD fogo 20');
  assert.equal(f('resistencia-a-energia', { apr: [0, 3] }).a, 'RD 15 contra ácido, eletricidade, fogo, frio, luz e trevas');
  //  o clima da Tempestade tem uma opção de saída; o Manto do Cruzado, não
  assert.deepEqual(so(f('tempestade-divina'), 't', 'falta'), ['−5 em ataques à distância', undefined]);
  assert.equal(f('tempestade-divina', { esc: 'Granizo' }).t, '−5 em ataques à distância · −5 em Percepção · 1 de dano de impacto por turno');
  //  "se escolheu causar granizo, muda o dano para 2d6": troca o 1, e só com granizo
  assert.equal(f('tempestade-divina', { esc: 'Granizo', apr: [3, 4] }).t, '−5 em ataques à distância · −5 em Percepção · 2d6 de dano de impacto por turno');
  assert.equal(f('tempestade-divina', { esc: 'Neve', apr: [3, 4] }).t, '−5 em ataques à distância · −5 em Percepção · 2d6 de dano de frio por turno');
  assert.equal(f('tempestade-divina', { apr: [3, 4] }).t, '−5 em ataques à distância', 'só o vendaval: nem granizo nem neve');
  assert.equal(f('manto-do-cruzado').falta, 'Manto');
  assert.deepEqual(so(f('manto-do-cruzado', { esc: 'Trevas' }), 'a', 'i'), ['', '4d8 de dano de trevas por turno']);
  //  só mortos-vivos, e o teto vale para a penalidade também
  assert.equal(f('consagrar').t, '', 'sem o aprimoramento não há número');
  assert.equal(f('consagrar', { apr: [0, 1, 1, 1], circ: 4 }).t, '−4 em perícias e na Defesa (só mortos-vivos)');
  //  dados que crescem — e a quantidade limitada pelo círculo (Aura de Morte)
  assert.equal(f('circulo-da-restauracao', { apr: [0, 0] }).t, '5d8+5 PV por turno · +1 PM por turno');
  assert.equal(f('aura-de-morte', { apr: [0, 0, 0], circ: 3 }).t, '3d8 de dano por turno');
  assert.equal(f('vitalidade-fantasma', { apr: [0] }).ptd, '3d10');
  assert.equal(f('nevoa', { apr: [3, 4, 5] }).t, '4d4 de dano de ácido por turno · −2 em ataque e dano · deslocamento reduzido para 3m');
  assert.deepEqual(so(f('perturbacao-sombria', { apr: [2] }), 'i', 't', 'fora'), ['−5 em Percepção', '', 1], 'quem escolhe, escolhe os inimigos');
  //  o que depende do atributo de quem recebe
  const atr = v => k => v[k];
  assert.equal(f('aparencia-perfeita', { atr: atr({ car: 2 }) }).a, '+3 em Carisma · +5 em Diplomacia e Enganação');
  assert.equal(f('aparencia-perfeita', { atr: atr({ car: 6 }) }).a, '+2 em Carisma · +5 em Diplomacia e Enganação');
  assert.equal(f('maaais-klunc', { atr: atr({ int: 2 }) }).a, '+10 em Força · −5 em Inteligência');
  assert.equal(f('maaais-klunc', { atr: atr({ int: -4 }) }).a, '+10 em Força · Inteligência −3');
});

test('✨ o que a conta escreve, a ficha entende — ou fica como lembrete, por uma razão', () => {
  //  o que o leitor não soma, de propósito: depende do alvo, da arma ou de um dado
  const LEMBRETE = /^(?:imune|imunidade|camuflagem|fortificação|uma ação|deslocamento (?:de voo|reduzido)|(?:aumenta|diminui) uma categoria|rola dois dados|surdo|\+1 PM|[+−]\d+ em testes de ataque (?:quando|e na margem)|[+−]\d+ em (?:ataque e dano (?:com esta arma|contra)|testes de resistência contra|testes da resistência|Acrobacia, Enganação)|\d+(?:d\d+(?:\+\d+)?)? (?:PV|de dano)[^·]*por turno|\(escolha\)|arma natural de )/;
  for (const id of Object.keys(T)) {
    const e = T[id], n = MAG[id].aprimoramentos.length, atr = k => ({ car: 1, int: 1 })[k] || 0;
    for (const esc of (e.esc ? e.esc.o : [''])) for (const apr of [[]].concat(Array.from({ length: n }, (_, k) => [k]), [Array.from({ length: n }, (_, k) => k).filter(k => !((e.ap || {})[k] || {}).nao)])) {
      const r = D.efeitoDaMagia(e, { apr, circ: 5, esc, deus: 'Khalmyr', atr });
      if (!r) continue;
      for (const t of [r.a, r.i, r.t]) for (const p of t.split(' · ').filter(Boolean)) {
        const li = D.lerEfeito(p, { tipo: 'Morto-vivo' });
        assert.ok(li.length || LEMBRETE.test(p), id + ' ' + JSON.stringify(apr) + ': "' + p + '"');
      }
    }
  }
});
