// 🗑 Apagar meus dados da nuvem (09/12/2026, ideia 25): o que sai, em que
// ordem, e o que o relatório conta quando o banco recusa um pedaço.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const fonte = fs.readFileSync(path.join(__dirname, '../js/apagar-conta.js'), 'utf8');

function carregar() {
  const window = {};
  vm.runInNewContext(fonte, { window, console });
  return window.GA_ApagarConta.puro;
}

// Um banco de mentira: uma árvore e duas funções de permissão por caminho.
function banco(arvore, { podeLer = () => true, podeApagar = () => true } = {}) {
  const ordem = [];
  const pegar = c => c.split('/').reduce((v, k) => (v == null ? undefined : v[k]), arvore);
  const tirar = c => {
    const ps = c.split('/'), pai = ps.slice(0, -1).reduce((v, k) => (v == null ? undefined : v[k]), arvore);
    if (pai) delete pai[ps.at(-1)];
  };
  const negar = () => Object.assign(new Error('PERMISSION_DENIED: Permission denied'), { code: 'PERMISSION_DENIED' });
  const foto = v => ({ val: () => (v === undefined ? null : v), exists: () => v !== undefined && v !== null });
  const ref = c => ({
    once: async () => { if (!podeLer(c)) throw negar(); return foto(pegar(c)); },
    limitToFirst: () => ({ once: async () => { if (!podeLer(c)) throw negar(); return foto(pegar(c)); } }),
    remove: async () => { if (!podeApagar(c)) throw negar(); ordem.push(c); tirar(c); },
  });
  return { ref, ordem, arvore };
}

const conta = () => ({
  usuarios: { ana: {
    mesas: { penitencia: 'Penitência', velha: 'Mesa velha' }, campanhas: { penitencia: 'Penitência', gazeta2: 'Outra' },
    gaveta: { prefs: { conteudo: '{}' } }, fichas: { f1: { nome: 'Heliantor' } }, cartas: { indice: { c1: { titulo: 'x' } } },
  } },
  mesas: {
    penitencia: { fichas: { ana: { f1: { nome: 'Heliantor' } }, bia: { f2: {} } }, elenco: { ana: { f1: 'Heliantor' } }, pedidos: {} },
    velha: { fichas: { ana: { f9: {} } } },
    gazeta2: {},
    aberta: { pedidos: { ana: { nome: 'Ana', email: 'ana@exemplo.com', quando: 1 } } },
  },
});

test('as mesas a varrer: a lista, as campanhas e a aberta, sem repetir nem chave inválida', () => {
  const { salasDe } = carregar();
  assert.deepEqual([...salasDe({ b: 1, a: 1 }, { a: 1, c: 1 }, 'd')], ['a', 'b', 'c', 'd']);
  assert.deepEqual([...salasDe(null, null, '')], []);
  assert.deepEqual([...salasDe({ 'x.y': 1, ok: 1 }, null, '')], ['ok'], 'chave que o banco não aceitaria fica de fora');
});

test('o que é só da conta em cada mesa: fichas, elenco e o pedido', () => {
  const { caminhosDaMesa } = carregar();
  assert.deepEqual([...caminhosDaMesa('m', 'ana').map(p => p.caminho)], ['mesas/m/fichas/ana', 'mesas/m/elenco/ana', 'mesas/m/pedidos/ana']);
});

test('apaga o que é da pessoa em cada mesa e, por último, a conta inteira', async () => {
  const { apagarTudo } = carregar();
  const b = banco(conta());
  const r = await apagarTudo(b, 'ana', 'aberta');
  assert.equal(r.conta, true);
  assert.equal(b.ordem.at(-1), 'usuarios/ana', 'a conta sai por último (a lista das mesas mora nela)');
  assert.deepEqual([...b.ordem].sort(), ['mesas/aberta/pedidos/ana', 'mesas/penitencia/elenco/ana', 'mesas/penitencia/fichas/ana',
    'mesas/velha/fichas/ana', 'usuarios/ana'].sort());
  assert.ok(b.arvore.mesas.penitencia.fichas.bia, 'a ficha da Bia fica');
  assert.equal(b.arvore.usuarios.ana, undefined);
  assert.deepEqual([...r.mesas.map(m => m.sala)], ['aberta', 'penitencia', 'velha']);
  assert.deepEqual([...r.mesas.find(m => m.sala === 'penitencia').saiu], ['fichas', 'elenco']);
  assert.equal(r.mesas.find(m => m.sala === 'penitencia').nome, 'Penitência');
  assert.deepEqual([...r.falhas], []);
});

test('mesa sem acesso e pedaço que só o mestre apaga viram recado; o resto segue', async () => {
  const { apagarTudo } = carregar();
  const b = banco(conta(), {
    podeLer: c => !c.startsWith('mesas/velha/elenco'),                // não é mais membro da velha
    podeApagar: c => !c.startsWith('mesas/velha/'),                   // e lá só o mestre apaga
  });
  const r = await apagarTudo(b, 'ana', '');
  assert.equal(r.conta, true);
  assert.deepEqual([...r.semAcesso], ['velha']);
  assert.deepEqual([...r.falhas], ['velha (fichas: só o mestre)']);
  assert.ok(b.arvore.mesas.velha.fichas.ana, 'o que o banco recusou ficou onde estava');
  assert.ok(!b.ordem.includes('mesas/velha/fichas/ana'));
});

test('se o banco recusar apagar a conta, o erro sobe para o modal avisar', async () => {
  const { apagarTudo } = carregar();
  const b = banco(conta(), { podeApagar: c => c !== 'usuarios/ana' });
  await assert.rejects(apagarTudo(b, 'ana', ''), /PERMISSION_DENIED/);
  assert.ok(b.arvore.usuarios.ana, 'a conta continua lá');
});

test('conta sem nada: só o nó da conta, sem erro', async () => {
  const { apagarTudo } = carregar();
  const b = banco({ usuarios: { ana: {} }, mesas: {} });
  const r = await apagarTudo(b, 'ana', '');
  assert.deepEqual([...b.ordem], ['usuarios/ana']);
  assert.deepEqual([...r.mesas], []);
});
