// 🎲 O gerador de fichas com método de atributo e filtro de livros (ideia 16,
// 08/12/2026). Os métodos: Tormenta20 p. 17 (10 pontos e 4d6 sem o menor) e
// Heróis de Arton p. 280–281 (Atributos Variados). Os livros desligados saem
// do que é sorteado; o que se fixa à mão entra sempre.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

function motor(seed = 7) {
  //  as sementes pequenas (1, 2, 3…) davam quase o mesmo primeiro sorteio nesta
  //  LCG — e a mesma classe em todas; espalhadas e aquecidas, variam de verdade
  seed = Math.imul(seed, 2654435761) >>> 0;
  const math = Object.create(Math);
  math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 4; i++) math.random();
  const window = { GA_semAcento: s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), GA_Ficha: { criarEabrir: f => f } };
  const ctx = vm.createContext({ window, Math: math, console, localStorage: { getItem: () => null } });
  for (const file of ['ficha-data', 'poderes-data', 'poderes-classe-data', 'poderes-raca-origem-data', 'origens-data', 'devotos-data', 'loja_completa',
    'materiais-data', 'magias-data', 'referencias-magias-data', 'ficha-gerador-dogmas', 'ficha-gerador-equipamento', 'ficha-gerador'])
    vm.runInContext(fs.readFileSync('js/' + file + '.js', 'utf8'), ctx);
  return window;
}
const CUSTO = { '-1': -1, 0: 0, 1: 1, 2: 2, 3: 4, 4: 7 };

test('a Tabela 1-1 (p. 17) e os extremos de Nimb (Heróis p. 281)', () => {
  const A = motor().GA_FichaGerador._atr;
  assert.deepEqual([3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 22].map(A.converter), [-2, -2, -1, -1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([1, 2, 3, 4, 7, 8, 17, 18, 19, 20].map(A.converterNimb), [-3, -3, -3, -2, -2, -1, 3, 4, 4, 5]);
});

test('pontos variados: toda compra gasta tudo (um −1 rende 1 ponto) e concentra', () => {
  const A = motor().GA_FichaGerador._atr;
  for (const [n, piso] of [[5, 2], [15, 4]]) {
    const ms = A.matrizesDePontos(n);
    assert.ok(ms.length >= 5, n + ' pontos: várias opções');
    ms.forEach(m => {
      assert.equal(m.length, 6);
      assert.equal(m.reduce((s, v) => s + CUSTO[v], 0), n, JSON.stringify(m));
      assert.ok(m.filter(v => v < 0).length <= 1, 'no máximo um −1');
      assert.ok(m[0] >= piso && m.every(v => v <= 4));
    });
  }
  //  10 pontos continua com as matrizes de sempre (cabem em 10, ou 11 com o −1)
  A.matrizesDePontos(10).forEach(m => assert.ok(m.reduce((s, v) => s + CUSTO[v], 0) <= 10));
});

test('Valkaria: com os dados do exemplo do livro, o principal chega a 4 e a ordem da classe manda', () => {
  //  O exemplo do livro (2, 2, 3, 3, 4, 5, 5 num bárbaro) termina em 4, 2, 2, 0,
  //  −1, −1 — uma escolha possível. O sorteio vai pela ordem da classe: For 18
  //  (5+5), depois Con 18 (4+3+3), depois Des 12 (2+2): 4, 4, 1, −1, −1, −1, que
  //  é maior na ordem (e soma o mesmo 6).
  const A = motor().GA_FichaGerador._atr;
  const ordem = ['for', 'con', 'des', 'sab', 'int', 'car'];
  const v = A.distribuirValkaria([5, 5, 4, 3, 3, 2, 2], ordem);
  const conv = ordem.map(a => A.converter(v.brutos[a]));
  assert.deepEqual(conv, [4, 4, 1, -1, -1, -1]);
  const livro = [4, 2, 2, 0, -1, -1];
  const i = conv.findIndex((x, k) => x !== livro[k]);
  assert.ok(conv[i] > livro[i], 'na ordem da classe, o sorteio não perde para o exemplo');
  //  os dados entram inteiros: cada atributo é 8 + os seus dados
  ordem.forEach(a => assert.equal(v.brutos[a], 8 + v.partes[a].reduce((s, x) => s + x, 0)));
  assert.equal(ordem.reduce((s, a) => s + v.partes[a].length, 0), 7);
});

test('cada método sai dentro do que o livro permite', () => {
  const w = motor(11), A = w.GA_FichaGerador._atr;
  const perfil = { prim: ['for'], sec: ['con', 'des'], dump: ['car'] };
  const faixa = { pontos: [-1, 4], pontos5: [-1, 3], pontos15: [-1, 4], rolagem: [-2, 4], classica: [-2, 4], epica: [-1, 4], valkaria: [-1, 4], khalmyr: [-1, 3], nimb: [-3, 5] };
  for (const id of Object.keys(faixa)) {
    for (let i = 0; i < 60; i++) {
      const r = A.valoresDoMetodo(id, perfil), vs = Object.values(r.at);
      assert.ok(vs.every(v => v >= faixa[id][0] && v <= faixa[id][1]), id + ': ' + JSON.stringify(r.at));
      if (id === 'rolagem' || id === 'epica') assert.ok(vs.reduce((s, v) => s + v, 0) >= 6, id + ' refaz a menor até somar 6');
      if (id === 'khalmyr') assert.deepEqual(j(vs.sort((a, b) => b - a)), [3, 3, 2, 1, 0, -1]);
      if (id === 'pontos5') assert.equal(vs.reduce((s, v) => s + CUSTO[v], 0), 5);
      assert.match(r.nota, new RegExp(w.GA_FichaGerador.METODOS.find(m => m.id === id).nome.replace(/[()]/g, '.')));
    }
  }
  //  o maior valor vai para o principal e o pior para o de descarte
  const r = A.valoresDoMetodo('khalmyr', perfil);
  assert.equal(r.at.for, 3);
  assert.equal(r.at.car, -1);
});

test('o livro de cada magia vem da referência conferida (198 / 22 / 29 / 5)', () => {
  const w = motor(), A = w.GA_FichaGerador._atr, t = {};
  w.GA_MAGIAS.forEach(m => { const l = A.livroDaMagia(m); t[l] = (t[l] || 0) + 1; });
  assert.deepEqual(t, { t20: 198, herois: 22, deuses: 29, ameacas: 5 });
  assert.equal(A.livroDaClasse({ chave: 'guerreiro' }), 't20');
  assert.equal(A.livroDaClasse({ chave: 'frade' }), 'deuses');
  assert.equal(A.livroDaClasse({ chave: 'treinador' }), 'herois');
  assert.equal(A.livroDaClasse({ chave: 'necromante', de: 'arcanista' }), 'herois');
});

test('só o Tormenta20: raça, classe, origem, poderes e magias do básico', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const w = motor(seed), G = w.GA_FichaGerador;
    const f = G.gerar({ livros: [], nivel: 8, divindade: seed % 2 ? 'nenhuma' : '' });
    const raca = w.GA_PODERES.find(p => p.grupo === 'raca-hab' && p.nome === f.raca);
    assert.equal(raca.livro, 't20', 'raça ' + f.raca);
    assert.equal(G._atr.livroDaClasse(w.GA_FichaData.classe(f.classes[0].classe)), 't20', 'classe ' + f.classes[0].classe);
    const origem = w.GA_ORIGENS.find(o => o.nome === f.origem);
    assert.equal(origem.livro, 't20', 'origem ' + f.origem);
    const todos = w.GA_PODERES.concat(w.GA_PODERES_CLASSE);
    f.poderes.forEach(p => {
      const b = todos.find(x => x.id === p.pid);
      if (b && p.grupo !== 'raca-hab' && p.grupo !== 'origem') assert.equal(b.livro, 't20', p.grupo + ': ' + p.nome);
    });
    f.magias.forEach(m => assert.equal(G._atr.livroDaMagia(w.GA_MAGIAS.find(x => x.id === m.mid)), 't20', m.nome));
  }
});

test('a classe fixada à mão vale mesmo com o livro dela desligado, e traz os poderes de classe dele', () => {
  const w = motor(3), G = w.GA_FichaGerador;
  const f = G.gerar({ livros: [], classe: 'treinador', nivel: 6, divindade: 'nenhuma' });
  assert.equal(f.classes[0].classe, 'treinador');
  const deClasse = f.poderes.filter(p => p.grupo === 'classe');
  assert.ok(deClasse.length >= 1, 'o treinador ganhou poderes de treinador');
  deClasse.forEach(p => assert.equal(w.GA_PODERES_CLASSE.find(x => x.id === p.pid).livro, 'herois'));
  //  os gerais continuam só do básico
  f.poderes.filter(p => ['combate', 'destino', 'magia', 'tormenta'].indexOf(p.grupo) >= 0)
    .forEach(p => assert.equal(w.GA_PODERES.find(x => x.id === p.pid).livro, 't20', p.nome));
});

test('o filtro desliga depois do sorteio (mesmo com erro) e o padrão continua sendo todos os livros', () => {
  const w = motor(5), G = w.GA_FichaGerador;
  assert.throws(() => G.gerar({ livros: [], divindade: 'nenhuma', fundamentalista: true }), /Escolha/);
  let viuOutroLivro = false;
  for (let seed = 1; seed <= 60 && !viuOutroLivro; seed++) {
    const m = motor(seed), f = m.GA_FichaGerador.gerar({ nivel: 10 });
    const raca = m.GA_PODERES.find(p => p.grupo === 'raca-hab' && p.nome === f.raca);
    viuOutroLivro = raca.livro !== 't20' || m.GA_FichaGerador._atr.livroDaClasse(m.GA_FichaData.classe(f.classes[0].classe)) !== 't20';
  }
  assert.ok(viuOutroLivro, 'sem `livros`, os outros livros continuam no sorteio');
});

test('as notas do sorteio vão para o cartão 📜 Anotações, uma por linha, com a do método primeiro', () => {
  const w = motor(9), f = w.GA_FichaGerador.gerar({ metodo: 'valkaria', classe: 'bardo', nivel: 4, divindade: 'nenhuma', origem: 'acolito' });
  assert.equal(f.anotacoes, undefined, 'f.anotacoes não existe mais: a ficha não desenhava');
  const linhas = f.blocos.anotacoes.split('<br>');
  assert.match(linhas[0], /^Atributos — Valkaria \(7d6 sobre 8\), Heróis de Arton p\. 281: rolou /);
  assert.ok(linhas.some(l => /^Origem Acólito|Escolas de magia \(Bardo\)/.test(l)));
  assert.ok(linhas.every(l => l.trim()), 'sem linha vazia');
});
