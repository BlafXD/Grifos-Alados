// 🗑 Campanha encerrada não vaza para a próxima (js/monstros.js, 09/12/2026).
// Encerrar uma campanha devolve as sessões do ⚔ Combates para "Sem campanha",
// que vale em todas as mesas: a cena narrada, as fixadas do Painel e a
// primeira cena da lista entravam na iniciativa da campanha SEGUINTE. Agora a
// sessão leva a marca `encerrada` e só volta a valer quando o mestre escolhe.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente(guardado) {
  let conectada = '';
  const loja = new Map(guardado ? [['grifosAlados.monstros', JSON.stringify(guardado)]] : []);
  const window = { GA_esc: s => String(s ?? ''), GA_nl2br: s => String(s ?? ''), GA_GRIFOS: [], addEventListener() {}, GA_guardar: (k, v) => { loja.set(k, String(v)); return true; },
    GA_Mesa: { mesaId: () => conectada, minhasMesas: () => ({ nova: 'Campanha Nova' }) } };
  const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {},
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null },
    localStorage: { getItem: k => (loja.has(k) ? loja.get(k) : null), setItem: (k, v) => loja.set(k, String(v)), removeItem: k => loja.delete(k) } });
  const fonte = fs.readFileSync(path.join(__dirname, '../js/monstros.js'), 'utf8');
  vm.runInContext(fonte.replace('window.GA_Monstros = {', 'window.__m = { soltarDaCampanha, cenaParaIniciativa, criaturasFixadas, trazerSessaoPara, ' +
    'aoTrocarCampanhaDaSessao, construirSessao, carregar, por: d => { dados = d; }, dados: () => dados }; window.GA_Monstros = {'), ctx, { filename: 'monstros.js' });
  return { m: window.__m, conectar: id => { conectada = id; } };
}

// a campanha velha (um goblin no covil) e a nova (um lobo na estrada),
// entrando pela carga de verdade (que completa os campos de cada sessão)
function duasCampanhas(extra) {
  const h = ambiente(Object.assign({
    sessoes: [
      { id: 's1', nome: 'Sessão velha', mesa: 'velha', cenas: [{ id: 'c1', nome: 'Covil', criaturas: [{ id: 'g1', nome: 'Goblin', stats: {} }] }] },
      { id: 's2', nome: 'Sessão nova', mesa: 'nova', cenas: [{ id: 'c2', nome: 'Estrada', criaturas: [{ id: 'l1', nome: 'Lobo', stats: {} }] }] },
    ],
    painel: [], cenaNarrada: null, campanhaAberta: '',
  }, extra));
  h.m.carregar();
  return h;
}
// [...]: o array que nasce dentro do vm não é deepEqual a um daqui
const nomes = cena => [...(cena ? cena.criaturas : [])].map(c => c.nome);

test('encerrar marca as sessões com o nome da campanha, e não apaga nada', () => {
  const h = duasCampanhas();
  assert.equal(h.m.soltarDaCampanha('velha', 'Campanha Velha'), 1);
  const s1 = h.m.dados().sessoes[0];
  assert.equal(s1.mesa, '');
  assert.equal(s1.encerrada, 'Campanha Velha');
  assert.equal(s1.cenas[0].criaturas.length, 1, 'as criaturas continuam lá');
  assert.equal(h.m.dados().sessoes[1].encerrada, undefined, 'a outra campanha não muda');
});

test('a cena narrada na campanha encerrada não entra na iniciativa da seguinte', () => {
  const h = duasCampanhas({ cenaNarrada: 'c1' });
  h.conectar('velha');
  assert.deepEqual(nomes(h.m.cenaParaIniciativa()), ['Goblin'], 'antes de encerrar, vale');
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  h.conectar('nova');
  assert.deepEqual(nomes(h.m.cenaParaIniciativa()), ['Lobo']);
});

test('sem cena narrada, a primeira cena da lista não é mais a da campanha encerrada', () => {
  const h = duasCampanhas();
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  h.conectar('nova');
  assert.deepEqual(nomes(h.m.cenaParaIniciativa()), ['Lobo']);
});

test('as fixadas do Painel que eram da campanha encerrada ficam de fora', () => {
  const h = duasCampanhas({ painel: ['g1', 'l1'] });
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  h.conectar('nova');
  assert.deepEqual([...h.m.criaturasFixadas()].map(c => c.nome), ['Lobo']);
});

test('trazer pela iniciativa, ou escolher no seletor, tira a marca', () => {
  const h = duasCampanhas({ cenaNarrada: 'c1' });
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  h.conectar('nova');
  h.m.trazerSessaoPara('s1', 'nova');
  const s1 = h.m.dados().sessoes[0];
  assert.equal(s1.mesa, 'nova');
  assert.equal(s1.encerrada, undefined);
  assert.deepEqual(nomes(h.m.cenaParaIniciativa()), ['Goblin'], 'trazida, a cena narrada volta a valer');
  // o "sem campanha (vale em todas)" de quem veio de uma encerrada é o valor '*'
  const h2 = duasCampanhas();
  h2.m.soltarDaCampanha('velha', 'Campanha Velha');
  h2.m.aoTrocarCampanhaDaSessao({ target: { closest: () => ({ dataset: { s: '0' }, value: '*' }) } });
  assert.equal(h2.m.dados().sessoes[0].mesa, '');
  assert.equal(h2.m.dados().sessoes[0].encerrada, undefined, 'escolhida à mão, vale em todas de novo');
});

test('o seletor da sessão diz de onde ela veio', () => {
  const h = duasCampanhas();
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  const html = h.m.construirSessao(h.m.dados().sessoes[0], 0);
  assert.match(html, /<option value="" selected>— encerrada: «Campanha Velha» —<\/option>/);
  assert.match(html, /<option value="\*">— sem campanha \(vale em todas\) —<\/option>/);
  assert.match(html, /não entram na iniciativa de mesa nenhuma/);
});

test('fora de mesa (a bancada local), nada muda', () => {
  const h = duasCampanhas({ cenaNarrada: 'c1' });
  h.m.soltarDaCampanha('velha', 'Campanha Velha');
  h.conectar('');
  assert.deepEqual(nomes(h.m.cenaParaIniciativa()), ['Goblin']);
});

test('a carga guarda a marca só em sessão sem campanha', () => {
  const h = ambiente({ sessoes: [
    { id: 'a', mesa: '', encerrada: 'Campanha Velha', cenas: [] },
    { id: 'b', mesa: 'nova', encerrada: 'Campanha Velha', cenas: [] },
    { id: 'c', mesa: '', encerrada: 7, cenas: [] },
  ] });
  h.m.carregar();
  const [a, b, c] = h.m.dados().sessoes;
  assert.equal(a.encerrada, 'Campanha Velha');
  assert.equal(b.encerrada, undefined);
  assert.equal(c.encerrada, undefined);
});
