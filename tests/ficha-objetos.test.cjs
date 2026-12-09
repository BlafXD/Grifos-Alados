// 🛡 O item como objeto (ideia 29, 09/12/2026): PV e RD pela Tabela 5-4
// (Tormenta20 p. 239), +10/+20/+40 do item mágico permanente (p. 334),
// dano menos RD, avariado e destruído (Ameaças de Arton p. 375), o conserto
// (p. 121) e a regra da casa "metade dos PV" (desligada até o mestre ligar).
// Roda com o catálogo DE VERDADE da Loja e a CD da 🔨 Criação de Itens.
const { test } = require('node:test');
const assert = require('node:assert/strict');
//  o que vem do vm tem outro Object.prototype: compara pelo JSON
const iguais = (a, b, msg) => msg === undefined ? assert.deepEqual(JSON.parse(JSON.stringify(a)), b) : assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);
//  a conta aberta (ⓘ) tem de fechar com o número da ficha
const fecha = bd => assert.equal(bd.linhas.reduce((s, l) => s + (l.val || 0), 0), bd.total, JSON.stringify(bd.linhas));
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const casa = {};                                  // as regras ligadas na "mesa"
const window = { GA_esc: esc, GA_semAcento: s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  GA_nl2br: String, GA_limparHtml: String, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
  GA_RegrasMesa: { vale: (f, k) => !!casa[k], aoMudar() {} } };
const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} },
  document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], activeElement: null } });
for (const a of ['loja_completa.js', 'criacao-itens-data.js', 'criacao-itens.js', 'ficha-data.js', 'ficha.js']) {
  let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
  if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', () => 'window.__t = { objetoDe, normObjeto, tipoObjetoPeloNome, danoNoObjeto, avariarObjeto, ' +
    'consertoDe, defesa, valorAtaque, partesBreakdown, contaDefesa, armaDestruida, itemPeloNome, objetoMexido, porItemDoCatalogo, ' +
    'catalogoDaLoja, porNaMochila, pagarServico, normalizar, htmlObjeto, linhaObjeto, chipObjeto, ligacoesDoItem, receberItem }; window.GA_Ficha = {');
  vm.runInContext(s, ctx, { filename: a });
}
const T = window.__t;
const doCatalogo = nome => { const c = T.catalogoDaLoja().find(x => x.nome === nome); assert(c, nome + ' não está no catálogo'); return c; };
function ficha(...itens) {
  const f = window.GA_Ficha.criarEabrir({ nome: 'Teste', inventario: [], ataques: [], classes: [{ classe: 'guerreiro', nivel: 1 }] });
  f.ataques.length = 0; f.inventario.length = 0;
  itens.forEach(n => T.porItemDoCatalogo(f, doCatalogo(n)));
  return f;
}
const item = (f, nome) => f.inventario.find(i => i.nome === nome);

test('o tipo da Tabela 5-4 sai do catálogo: os exemplos do próprio livro', () => {
  const tipo = n => (T.tipoObjetoPeloNome(n) || {}).tipo || null;
  assert.equal(tipo('Machadinha'), 'arma-leve-madeira');
  assert.equal(tipo('Clava'), 'arma-1mao-madeira');
  assert.equal(tipo('Bordão'), 'arma-2maos-madeira');
  assert.equal(tipo('Adaga'), 'arma-leve-metal');
  assert.equal(tipo('Espada longa'), 'arma-1mao-metal');
  assert.equal(tipo('Montante'), 'arma-2maos-metal');
  assert.equal(tipo('Escudo leve'), 'escudo-leve');
  assert.equal(tipo('Escudo pesado'), 'escudo-pesado');
  assert.equal(tipo('Couro batido'), 'armadura-leve');
  assert.equal(tipo('Armadura completa'), 'armadura-pesada');
  assert.equal(tipo('Espada longa de adamante'), 'arma-1mao-metal', 'o nome com material continua sendo a espada');
  assert.equal(tipo('espada LONGA'), 'arma-1mao-metal', 'maiúscula e acento não atrapalham');
  assert.equal(tipo('Flechas (20)'), null, 'munição em pacote não tem linha na tabela');
  assert.equal(tipo('Poção de cura'), null);
  assert.equal(tipo('Espadachim'), null, 'só o nome inteiro conta, não um pedaço da palavra');
});

test('RD e PV: tabela, item mágico permanente, ajuste e indestrutível', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  let o = T.objetoDe(f, it);
  iguais([o.rd, o.pv, o.pvMax, o.estado], [10, 5, 5, 'inteiro']);
  it.obj = { mag: 'medio' };
  o = T.objetoDe(f, it);
  iguais([o.rd, o.pvMax, o.res], [30, 25, 10], 'médio: +20 em PV e RD, resistência +10 (p. 334)');
  it.obj = { mag: 'maior', ajRd: 5, ajPv: -3 };
  o = T.objetoDe(f, it);
  iguais([o.rd, o.pvMax], [55, 42], "maior: 10 + 40 + 5 de RD; 5 + 40 − 3 de PV");
  it.obj = { indestrutivel: true, dano: 99, estado: 'destruido' };
  o = T.objetoDe(f, it);
  iguais([o.ind, o.dano, o.estado], [true, 0, 'inteiro']);
  it.obj = { tipo: 'nao' };
  assert.equal(T.objetoDe(f, it), null, '"não é objeto" esconde o PV e a RD');
  it.obj = { tipo: 'outro', pv: 8, rd: 3 };
  o = T.objetoDe(f, it);
  iguais([o.rd, o.pvMax, o.cat], [3, 8, 'outro']);
  assert.equal(T.objetoDe(f, { nome: 'Corda', qtd: 1 }), null, 'o que não é peça da tabela fica sem');
});

test('dano menos RD; 0 PV destrói; Despedaçar ignora a RD', () => {
  const f = ficha('Espada longa'), o = T.objetoDe(f, item(f, 'Espada longa'));
  iguais(T.danoNoObjeto(o, 8, false), { bruto: 8, passou: 0, pvDepois: 5, destruiu: false });
  iguais(T.danoNoObjeto(o, 12, false), { bruto: 12, passou: 2, pvDepois: 3, destruiu: false });
  iguais(T.danoNoObjeto(o, 15, false), { bruto: 15, passou: 5, pvDepois: 0, destruiu: true });
  iguais(T.danoNoObjeto(o, 6, true), { bruto: 6, passou: 6, pvDepois: 0, destruiu: true });
  assert.equal(T.danoNoObjeto(o, 'x', false).bruto, 0);
  const it = item(f, 'Espada longa');
  it.obj = { dano: 5 };
  iguais([T.objetoDe(f, it).estado, T.objetoDe(f, it).por], ['destruido', 'pv']);
  it.obj = { dano: 4 };
  assert.equal(T.objetoDe(f, it).estado, 'inteiro', 'corrigir os PV perdidos à mão devolve o item');
});

test('avariar: inteiro → avariado → destruído (Ameaças de Arton p. 375)', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  assert.equal(T.avariarObjeto(T.objetoDe(f, it)), 'avariado');
  it.obj = { estado: 'avariado' };
  assert.equal(T.avariarObjeto(T.objetoDe(f, it)), 'destruido');
  it.obj = { indestrutivel: true };
  assert.equal(T.avariarObjeto(T.objetoDe(f, it)), '', 'artefato indestrutível não avaria');
});

test('🏠 regra da casa "metade dos PV": só vale ligada', () => {
  const f = ficha('Montante'), it = item(f, 'Montante');   // PV 10
  it.obj = { dano: 5 };
  assert.equal(T.objetoDe(f, it).estado, 'inteiro', 'desligada (o padrão): metade dos PV não muda nada');
  casa.metadePvAvaria = true;
  try {
    iguais([T.objetoDe(f, it).estado, T.objetoDe(f, it).por], ['avariado', 'metade']);
    it.obj = { dano: 4 };
    assert.equal(T.objetoDe(f, it).estado, 'inteiro', '6 de 10 ainda é mais que a metade');
    it.obj = { dano: 5 };
    assert.equal(T.avariarObjeto(T.objetoDe(f, it)), 'destruido', 'o avariado da metade também se destrói ao avariar');
  } finally { delete casa.metadePvAvaria; }
});

test('Defesa: escudo avariado −5; destruído não soma; fora de uso não pesa', () => {
  const f = ficha('Escudo pesado'), it = item(f, 'Escudo pesado');
  const base = T.defesa(f), bonus = f.equipDefesa.escudo.defesa;
  assert.equal(bonus, 2);
  it.obj = { estado: 'avariado' };
  assert.equal(T.defesa(f), base - 5);
  assert(T.contaDefesa(f).includes('avaria −5'));
  assert(T.partesBreakdown(f, 'defesa').linhas.some(l => l.val === -5 && /avaria/.test(l.rot)));
  fecha(T.partesBreakdown(f, 'defesa'));
  it.obj = { estado: 'destruido' };
  assert.equal(T.defesa(f), base - bonus, 'destruído: o escudo some da conta, sem o −5');
  assert(T.contaDefesa(f).includes('(destruído)'));
  fecha(T.partesBreakdown(f, 'defesa'));
  f.equipDefesa.escudo.ativo = false;
  it.obj = { estado: 'avariado' };
  assert.equal(T.defesa(f), base - bonus, 'escudo guardado não dá nem tira');
});

test('ataque: arma avariada −5 com linha na conta; destruída não rola', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa'), a = f.ataques[0];
  const base = T.valorAtaque(f, a);
  it.obj = { estado: 'avariado' };
  assert.equal(T.valorAtaque(f, a), base - 5);
  const L = T.partesBreakdown(f, 'ataque', '0');
  assert(L.linhas.some(l => l.val === -5 && /avaria: Espada longa/.test(l.rot)), JSON.stringify(L));
  fecha(L);
  assert.equal(T.armaDestruida(f, a), false);
  it.obj = { estado: 'destruido' };
  assert.equal(T.armaDestruida(f, a), true);
  assert.equal(T.valorAtaque(f, a), base, 'destruída não soma −5: ela nem rola');
});

test('qual item é a peça: pelo nome, pelo 🎒 escolhido, ou nenhum', () => {
  const f = ficha('Espada longa');
  const velha = item(f, 'Espada longa');
  velha.obj = { estado: 'avariado' };
  f.inventario.push({ id: 'nova', nome: 'Espada longa', qtd: 1, espacos: 1, cada: true, obs: '', notas: '' });
  const a = f.ataques[0], base = T.valorAtaque(f, Object.assign({}, a, { itemId: '-' }));
  assert.equal(T.valorAtaque(f, a), base - 5, 'pelo nome vale o primeiro da lista');
  a.itemId = 'nova';
  assert.equal(T.valorAtaque(f, a), base, 'o 🎒 escolhe a espada inteira');
  a.itemId = '-';
  assert.equal(T.valorAtaque(f, a), base);
  assert.equal(T.itemPeloNome(f, 'Espada longa (duas mãos)'), velha, 'o nome do item aparece inteiro no do ataque');
  assert.equal(T.itemPeloNome(f, 'Espadas'), null);
  delete a.itemId;
  iguais(T.ligacoesDoItem(f, velha), ['⚔ Espada longa']);
});

test('🔧 conserto: CD de fabricar, um décimo do preço (p. 121)', () => {
  const f = ficha('Espada longa', 'Adaga', 'Armadura completa');
  const preco = doCatalogo('Espada longa').s.preco;
  let c = T.consertoDe(f, item(f, 'Espada longa'));
  iguais([c.cd, c.preco, c.custo, c.precoEstimado], [20, preco, Math.round(preco * 10) / 100, true]);
  assert.equal(T.consertoDe(f, item(f, 'Adaga')).cd, 15, 'arma simples');
  assert.equal(T.consertoDe(f, item(f, 'Armadura completa')).cd, 20, 'armadura pesada');
  item(f, 'Espada longa').obj = { mag: 'menor' };
  c = T.consertoDe(f, item(f, 'Espada longa'));
  iguais([c.cd, c.preco], [30, preco + 18000], 'mais o encanto (Tabela 8-7)');
  item(f, 'Espada longa').obj = { mag: 'menor', preco: 500 };
  c = T.consertoDe(f, item(f, 'Espada longa'));
  iguais([c.preco, c.custo, c.precoEstimado], [500, 50, false], 'o preço corrigido à mão manda');
});

test('o recibo do conserto: paga se tem, senão fica o faltou', () => {
  const f = ficha('Espada longa');
  f.tibares = 10; f.compras = [];
  iguais(T.pagarServico(f, '🔧 Conserto de Espada longa', 1.5, true), { pago: 1.5, faltou: 0 });
  assert.equal(f.tibares, 8.5);
  iguais(T.pagarServico(f, 'x', 50, true), { pago: 0, faltou: 50 });
  iguais(T.pagarServico(f, 'y', 50, false), { pago: 0, faltou: 0 });
  assert.equal(f.tibares, 8.5);
  iguais(f.compras.map(c => c.nome), ['y', 'x', '🔧 Conserto de Espada longa']);
});

test('o normalizar guarda o que vale e joga fora o lixo', () => {
  assert.equal(T.normObjeto({}), null);
  assert.equal(T.normObjeto('x'), null);
  iguais(T.normObjeto({ tipo: 'hack', estado: 'quebrado', mag: 'enorme', dano: -4, ajPv: 0, preco: -1 }), null);
  iguais(T.normObjeto({ tipo: 'outro', pv: '12', rd: 99999, dano: 3.6, estado: 'avariado', ajDe: '  Magia  ' }),
    { tipo: 'outro', pv: 12, rd: 999, dano: 4, estado: 'avariado', ajDe: 'Magia' });
  const f = T.normalizar({ inventario: [{ nome: 'Espada', qtd: 1, obj: { estado: 'destruido', lixo: 1 } }, { nome: 'Corda', qtd: 1, obj: { lixo: 1 } }],
    ataques: [{ nome: 'Espada', itemId: 'abc' }], equipDefesa: { escudo: { nome: 'Escudo', itemId: '-' } } });
  iguais(f.inventario[0].obj, { estado: 'destruido' });
  assert.equal('obj' in f.inventario[1], false);
  assert.equal(f.ataques[0].itemId, 'abc');
  assert.equal(f.equipDefesa.escudo.itemId, '-');
});

test('viagem: a espada avariada não se junta à inteira, e leva o estado', () => {
  const f = ficha('Espada longa');
  const g = [];
  T.porNaMochila(f, { nome: 'Espada longa', qtd: 1, espacos: item(f, 'Espada longa').espacos, cada: true, obs: item(f, 'Espada longa').obs,
    obj: { estado: 'avariado' }, pecas: { ataque: { nome: 'Espada longa', itemId: 'id-da-outra-ficha' } } }, g);
  assert.equal(f.inventario.length, 2, 'linhas separadas');
  iguais(f.inventario[1].obj, { estado: 'avariado' });
  assert.equal(f.ataques.length, 1, 'o ataque de mesmo nome não dobra');
  const f2 = ficha();
  T.porNaMochila(f2, { nome: 'Adaga', qtd: 1, espacos: 1, cada: true, pecas: { ataque: { nome: 'Adaga', itemId: 'id-da-outra-ficha' } } }, []);
  assert.equal(f2.ataques[0].itemId, undefined, 'o 🎒 de outra ficha não vem: o ataque acha o item pelo nome');
  T.porNaMochila(f2, { nome: 'Adaga', qtd: 1, espacos: 1, cada: true }, []);
  assert.equal(f2.inventario[0].qtd, 2, 'inteira com inteira continua somando');
  //  a compra na Loja também não cai dentro da espada com história
  const f3 = ficha('Espada longa');
  item(f3, 'Espada longa').obj = { dano: 2 };
  T.receberItem({ nome: 'Espada longa', qtd: 1, espacos: item(f3, 'Espada longa').espacos });
  assert.equal(f3.inventario.filter(i => i.nome === 'Espada longa').length, 2);
  assert.equal(T.objetoMexido({ obj: { tipo: 'arma-leve-metal' } }), false, 'só escolher o tipo não é história');
});

test('tela: tira, aviso e janela escapam o nome e mostram os números', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  it.nome = 'Espada longa <img src=x onerror=alert(1)>';
  it.obj = { tipo: 'arma-1mao-metal', estado: 'avariado' };
  const tira = T.linhaObjeto(f, it, 0);
  assert(tira.includes('RD 10 · PV 5/5') && tira.includes('Avariado'), tira);
  const janela = T.htmlObjeto(f, it, 'recado <b>');
  const chip = T.chipObjeto({ it, o: T.objetoDe(f, it) });
  for (const h of [tira, janela, chip]) assert(!/<img/.test(h), 'o nome entrou sem esc()');
  assert(janela.includes('recado &lt;b&gt;'));
  assert(janela.includes('CD 20') && janela.includes('desligada'), 'a janela mostra a CD e o estado da regra da casa');
  assert.equal(T.chipObjeto({ it, o: Object.assign({}, T.objetoDe(f, it), { estado: 'inteiro' }) }), '', 'inteiro não tem aviso');
  //  o item que não é da tabela só ganha o botão com o ✎ aberto
  const corda = { id: 'c', nome: 'Corda', qtd: 1 };
  assert.equal(T.linhaObjeto(f, corda, 1), '');
  assert(T.linhaObjeto(f, Object.assign({ aberto: true }, corda), 1).includes('Dar PV e RD'));
});

test('a 🔨 Criação de Itens empresta a categoria pelo nome', () => {
  const C = window.GA_CriacaoItens;
  assert.equal(C.categoriaDoNome('Espada longa').cd, 20);
  assert.equal(C.categoriaDoNome('lança').cd, 15, 'sem acento e minúscula também acha');
  assert.equal(C.categoriaDoNome('Escudo pesado').id, 'armadura-leve', 'escudo fabrica como armadura leve');
  assert.equal(C.categoriaDoNome('Nada disso'), null);
});

test('baú e tesouro: o estado do item vai e volta inteiro', async () => {
  //  o tesouro lê o texto do banco; texto estragado não derruba a pega
  const w = { GA_esc: String, GA_limparHtml: String, addEventListener() {} };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/tesouro.js'), 'utf8'),
    vm.createContext({ window: w, document: { readyState: 'loading', addEventListener() {} }, setInterval() {}, setTimeout, clearTimeout, console, navigator: {} }));
  const P = w.GA_Tesouro.puro;
  const p = { itens: { e: { nome: 'Espada', qtd: 1, q: 1, espacos: 1, cada: true, pecas: '{}', obj: '{"estado":"avariado","dano":2}' },
                       r: { nome: 'Escudo', qtd: 1, q: 1, espacos: 1, cada: true, pecas: '{}', obj: '{estragado' } } };
  const [e, r] = P.itensDaPega(p, { l: { e: 1, r: 1 } });
  iguais(e.obj, { estado: 'avariado', dano: 2 });
  assert.equal('obj' in r, false);
  //  o baú: guarda com o estado, não junta com a inteira, devolve com o estado
  let m = {};
  const wb = { GA_esc: String, GA_nl2br: String, GA_limparHtml: String, GA_semAcento: s => s.toLowerCase(), GA_Sala: { id: '' },
    GA_guardar: (k, v) => { m = JSON.parse(v); return true; }, GA_Inbox: { mapa: () => JSON.parse(JSON.stringify(m)), CHAVE: () => 'k' }, addEventListener() {} };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/bau.js'), 'utf8'),
    vm.createContext({ window: wb, document: { readyState: 'loading', addEventListener() {}, querySelectorAll: () => [] }, setTimeout, clearTimeout, console }));
  const B = wb.GA_Bau, espada = o => Object.assign({ nome: 'Espada', qtd: 1, espacos: 1, cada: true, obs: '', notas: '', pecas: {} }, o);
  await B._depositar('b', espada());
  await B._depositar('b', espada({ obj: { estado: 'avariado' } }));
  await B._depositar('b', espada());
  const itens = B.ler('b').itens;
  assert.equal(itens.length, 2);
  const av = itens.find(i => i.obj);
  iguais(av.obj, { estado: 'avariado' });
  assert.equal(itens.find(i => !i.obj).qtd, 2);
  iguais((await B._retirar('b', av.id, 1)).obj, { estado: 'avariado' });
});
