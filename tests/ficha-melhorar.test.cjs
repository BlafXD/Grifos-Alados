// ⚒ Melhorar o item (ideia 30, 09/12/2026): melhoria, material especial e
// encanto no item da mochila, pagos ao artesão, fabricados pelo personagem
// ou de graça. As contas são as do livro:
//   Tabela 3-7 (Tormenta20 p. 164) e o item pronto (p. 167): a diferença
//   pelo número novo, um terço para quem fabrica, a CD nova, falhar por 5
//   ou mais estraga; Tabela 8-7 (p. 334): encantos, menor/médio/maior e o
//   sacrifício de PM; munição paga metade do aumento (p. 151).
// Roda com as tabelas DE VERDADE: o catálogo da Loja, a 🔨 Criação de
// Itens, os materiais, o 🎁 gerador e as regras de vaga do 🔮.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const iguais = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const window = { GA_esc: esc, GA_semAcento: s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  GA_nl2br: String, GA_limparHtml: String, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
  GA_RegrasMesa: { vale: () => false, aoMudar() {} } };
const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} },
  document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], activeElement: null } });
for (const a of ['loja_completa.js', 'materiais-data.js', 'animais-data.js', 'servicos-data.js', 'criacao-itens-data.js', 'criacao-itens.js',
  'recompensas.js', 'itens-especiais-data.js', 'itens-especiais.js', 'habilidades-classe-data.js', 'ficha-data.js', 'ficha.js']) {
  let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
  if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', () => 'window.__t = { grupoMelDe, opcoesMelhorar, planoMelhorar, resultadoFabricar, ' +
    'executarMelhorar, aplicarPlano, tirarDaLista, efeitoMelhoria, efeitoEncanto, encantosDoItem, precoDoItemObj, consertoDe, normObjeto, ' +
    'objetoDe, quemFabrica, periciasDeFabricar, htmlMelhorar, linhaObjeto, mostraMelhorar, porItemDoCatalogo, catalogoDaLoja, oficinaPronta, juntarDeVolta }; window.GA_Ficha = {');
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
const grupo = (nome, obj) => T.grupoMelDe({}, { nome, obj });
const plano = (nome, chave, obj) => T.planoMelhorar({}, { nome, obj }, chave);
const opcoes = (nome, obj) => T.opcoesMelhorar({}, { nome, obj }, grupo(nome, obj));
const nomes = l => l.map(x => x.nome);

test('as tabelas do 🎁 e do 🔮 estão carregadas (o pacote "oficina")', () => {
  assert.equal(T.oficinaPronta(), true);
});

test('o grupo do item: a categoria da 🔨 pelo catálogo, à mão ou pelo tipo de objeto', () => {
  const g = (n, obj) => { const G = grupo(n, obj); return G && [G.id, G.cd, G.por]; };
  iguais(g('Espada longa'), ['arma', 20, 'catalogo'], 'arma marcial: CD 20 (p. 122)');
  iguais(g('Adaga'), ['arma-simples', 15, 'catalogo']);
  iguais(g('Flechas (20)'), ['municao', 15, 'catalogo']);
  iguais(g('Couraça'), ['armadura', 15, 'catalogo'], 'o exemplo do livro: CD 15 (p. 167)');
  iguais(g('Armadura completa'), ['armadura-pesada', 20, 'catalogo']);
  iguais(g('Escudo pesado'), ['escudo', 15, 'catalogo'], 'o escudo fica à parte da armadura');
  iguais(g('Cajado arcano'), ['esoterico', 20, 'catalogo']);
  iguais(g('Gazua'), ['ferramenta', 20, 'catalogo']);
  iguais(g('Alaúde élfico'), ['ferramenta', 20, 'catalogo']);
  iguais(g('Luva de pelica'), ['vestuario', 20, 'catalogo']);
  iguais(g('Corda'), ['', 0, ''], 'equipamento de aventura não recebe melhoria (p. 164)');
  iguais(g('Espada do avô', { tipo: 'arma-1mao-metal' }), ['arma', 20, 'tipo'], 'à mão: o tipo de objeto do 🛡 diz arma');
  iguais(g('Varinha da tia', { grupo: 'esoterico' }), ['esoterico', 20, 'mao']);
  iguais(g('Espada longa', { grupo: 'nao' }), ['', 0, 'mao'], 'o jogador pode dizer que não recebe');
  assert.equal(grupo('Espada longa', { tipo: 'nao' }), null, '"não é objeto" não tem ⚒');
});

test('Tabela 3-7 pelo número: a diferença, o terço e a CD nova (p. 164 e 167)', () => {
  let p = plano('Couraça', 'm:Ajustada');
  iguais([p.diff, p.terco, p.cd, p.depois.preco, p.depois.mel], [300, 100, 20, 800, 1]);
  //  o exemplo da p. 167: couraça com duas melhorias, T$ 3.500 e CD 25
  p = plano('Couraça', 'm:Reforçada', { melh: ['Ajustada'], preco: 800 });
  iguais([p.diff, p.depois.preco, p.cd, p.cdMel], [2700, 3500, 25, 10]);
  //  o outro exemplo da p. 167: de duas para três, quem fabrica paga T$ 2.000
  p = plano('Couraça', 'm:Polida', { melh: ['Ajustada', 'Reforçada'], preco: 3500 });
  iguais([p.diff, p.terco, p.cd], [6000, 2000, 30]);
  //  sem preço escrito, o do catálogo com as melhorias que ele tem
  p = plano('Couraça', 'm:Polida', { melh: ['Ajustada', 'Reforçada'] });
  iguais([p.antes.preco, p.antes.estimado, p.depois.preco], [3500, true, 9500]);
});

test('Tabela 8-7: encanto, a categoria mágica e o PM (p. 334)', () => {
  //  o exemplo do livro: espada longa com um encanto, T$ 18.015 e CD 30
  let p = plano('Espada longa', 'e:Flamejante');
  iguais([p.diff, p.depois.preco, p.cd, p.depois.mag, p.pm, p.terco], [18000, 18015, 30, 'menor', 1, 6000]);
  //  e o máximo: quatro melhorias e três encantos, T$ 90.015 e CD 60
  const obj = { melh: ['Certeira', 'Cruel', 'Equilibrada', 'Precisa'], enc: ['Flamejante', 'Congelante'], mag: 'medio' };
  p = plano('Espada longa', 'e:Ameaçadora', obj);
  iguais([p.antes.preco, p.diff, p.depois.preco, p.cd, p.depois.mag], [54015, 36000, 90015, 60, 'maior']);
  //  encanto em item já encantado paga a diferença (decisão dele, 09/12)
  p = plano('Espada longa', 'e:Congelante', { enc: ['Flamejante'], mag: 'menor', preco: 18015 });
  iguais([p.diff, p.depois.mag, p.pm], [18000, 'medio', 1]);
});

test('"conta como dois": duas vagas, médio de uma vez, e o que ele já inclui some', () => {
  let p = plano('Espada longa', 'e:Magnífica');
  iguais([p.pode, p.diff, p.depois.mag, p.pm, p.cd], [true, 36000, 'medio', 2, 35]);
  const op = opcoes('Espada longa', { enc: ['Magnífica'], mag: 'medio' });
  assert.ok(!nomes(op.encantos).includes('Formidável'), 'a Magnífica já traz a Formidável');
  const cheio = opcoes('Espada longa', { mag: 'medio' }).encantos.find(x => x.nome === 'Magnífica');
  iguais([cheio.pode, cheio.porque], [false, 'conta como dois: não cabe'], 'o mágico marcado no 🛡 ocupa as vagas');
  const exige = opcoes('Espada longa').encantos.find(x => x.nome === 'Manáfaga');
  iguais([exige.pode, exige.porque], [false, 'exige Formidável']);
  assert.equal(opcoes('Espada longa', { enc: ['Formidável'], mag: 'menor' }).encantos.find(x => x.nome === 'Manáfaga').pode, true);
});

test('o que cabe: as restrições do verbete (o mapa do 🎁)', () => {
  assert.ok(nomes(opcoes('Arco longo').melhorias).includes('Mira telescópica'));
  assert.ok(!nomes(opcoes('Espada longa').melhorias).includes('Mira telescópica'), 'só arma de disparo');
  assert.ok(nomes(opcoes('Escudo pesado').melhorias).includes('Espinhoso'));
  assert.ok(!nomes(opcoes('Escudo pesado').melhorias).includes('Espinhosa'), 'a espinhosa é a da armadura');
  assert.ok(nomes(opcoes('Couro batido').melhorias).includes('Espinhosa'));
  assert.ok(!nomes(opcoes('Couro batido').melhorias).includes('Delicada'), 'delicada: só armadura pesada');
  assert.ok(nomes(opcoes('Armadura completa').melhorias).includes('Delicada'));
  assert.ok(nomes(opcoes('Flechas (20)').melhorias).includes('Incendiária'));
  assert.ok(!nomes(opcoes('Espada longa').melhorias).includes('Incendiária'), 'incendiária: só munição');
  assert.ok(nomes(opcoes('Luva de pelica').melhorias).includes('Aprimorado'), 'modifica Ladinagem');
  //  fora do catálogo: o grupo responde o que pode; o resto pede conferência
  const mao = opcoes('Escudo do avô', { grupo: 'escudo' });
  assert.ok(nomes(mao.melhorias).includes('Espinhoso') && !nomes(mao.melhorias).includes('Espinhosa'));
  const arco = opcoes('Arco do avô', { grupo: 'arma' }).melhorias.find(x => x.nome === 'Mira telescópica');
  assert.match(arco.confira, /disparo/i, 'sem catálogo, a ficha avisa para conferir');
});

test('pré-requisito, par proibido e o máximo de quatro', () => {
  const atroz = obj => opcoes('Espada longa', obj).melhorias.find(x => x.nome === 'Atroz');
  iguais([atroz().pode, atroz().porque], [false, 'exige Cruel']);
  assert.equal(atroz({ melh: ['Cruel'] }).pode, true);
  const macica = opcoes('Espada longa', { melh: ['Precisa'] }).melhorias.find(x => x.nome === 'Maciça');
  iguais([macica.pode, macica.porque], [false, 'não combina com Precisa']);
  const op = opcoes('Espada longa', { melh: ['Certeira', 'Cruel', 'Equilibrada', 'Precisa'] });
  assert.ok(op.melhorias.every(x => !x.pode) && op.materiais.every(x => !x.pode), 'quatro é o máximo (p. 164)');
  assert.ok(!nomes(opcoes('Espada longa', { melh: ['Certeira'] }).melhorias).includes('Certeira'), 'cada uma, uma vez');
});

test('material especial: uma melhoria, com o preço do material por cima', () => {
  let p = plano('Espada longa', 'mat:Aço-rubi');
  iguais([p.diff, p.extra, p.terco, p.depois.mel], [6300, 6000, 2100, 1]);
  const ob = {};
  T.aplicarPlano(ob, {}, p);
  iguais([ob.melh, ob.mat, ob.preco], [['Material especial'], 'Aço-rubi', 6315]);
  assert.ok(!nomes(opcoes('Espada longa').materiais).includes('Madeira Tollon'), 'Tollon: só arma de madeira');
  assert.ok(nomes(opcoes('Bordão').materiais).includes('Madeira Tollon'));
  iguais([opcoes('Gazua').materiais.length, opcoes('Gazua').encantos.length], [0, 0], 'ferramenta: sem material nem encanto');
  const ja = opcoes('Espada longa', { melh: ['Material especial'], mat: 'Mitral' }).materiais;
  assert.ok(ja.every(x => !x.pode && /já é de Mitral/.test(x.porque)));
});

test('munição: metade do aumento (p. 151), o material inteiro', () => {
  iguais([plano('Flechas (20)', 'm:Certeira').diff, plano('Flechas (20)', 'e:Flamejante').diff], [150, 9000]);
  iguais(plano('Flechas (20)', 'mat:Adamante').diff, 150 + (plano('Espada longa', 'mat:Adamante').extra), 'o material não cai pela metade');
});

test('item mágico específico não recebe encanto', () => {
  const nome = window.GA_ItensNomeados.arma[0].item;
  const op = opcoes(nome, { grupo: 'arma' });
  iguais([op.encantos.length, !!op.especifico], [0, true]);
  assert.ok(op.melhorias.length > 0);
});

test('o teste de quem fabrica: passa, falha, estraga (p. 167); 20 e 1 naturais (p. 221)', () => {
  iguais([25, 24, 21, 20, 19, 3].map(t => T.resultadoFabricar(t, 25, 10)), ['ok', 'falhou', 'falhou', 'estragou', 'estragou', 'estragou']);
  assert.equal(T.resultadoFabricar(30, 25, 1), 'falhou', '1 natural falha, mesmo passando');
  assert.equal(T.resultadoFabricar(10, 25, 20), 'ok', '20 natural passa');
  assert.equal(T.resultadoFabricar(24, 25, null), 'falhou', 'resultado escrito à mão: sem natural');
});

test('🛠 artesão: paga a diferença, grava a melhoria, o preço e o texto do item', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  f.tibares = 1000;
  const r = T.executarMelhorar(f, it, T.planoMelhorar(f, it, 'm:Certeira'), 'artesao');
  iguais([r.res, f.tibares, it.obj.melh, it.obj.preco], ['ok', 700, ['Certeira'], 315]);
  assert.match(it.notas, /<strong>Certeira<\/strong> \(melhoria, Tormenta20, p\. 164\): \+1 nos testes de ataque\./);
  iguais([f.compras[0].preco, f.compras[0].pago], [300, 300]);
  assert.match(f.compras[0].nome, /Certeira em Espada longa \(artesão\)/);
  //  o 🔧 conserto passa a ter a CD de fabricar o item superior
  iguais([T.consertoDe(f, it).cd, T.consertoDe(f, it).custo], [25, 31.5]);
  //  a mesma linha não entra duas vezes no texto
  const antes = it.notas;
  T.aplicarPlano({}, it, T.planoMelhorar(f, Object.assign({}, it, { obj: {} }), 'm:Certeira'));
  assert.equal(it.notas, antes);
});

test('sem T$ que cubra: entra, e o recibo guarda o "faltou" (como o conserto)', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  f.tibares = 50;
  const r = T.executarMelhorar(f, it, T.planoMelhorar(f, it, 'm:Cruel'), 'artesao');
  iguais([f.tibares, f.compras[0].faltou, it.obj.melh], [50, 300, ['Cruel']]);
  assert.match(r.recado, /faltou T\$ 300/);
});

test('🎁 de graça: entra sem pagar, com o recibo do valor', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  f.tibares = 1000;
  T.executarMelhorar(f, it, T.planoMelhorar(f, it, 'e:Flamejante'), 'gratis');
  iguais([f.tibares, it.obj.enc, it.obj.mag, f.compras[0].pago], [1000, ['Flamejante'], 'menor', 0]);
  const o = T.objetoDe(f, it);
  iguais([o.rd, o.pvMax], [20, 15], 'o mágico menor sobe PV e RD sozinho (ideia 29)');
});

test('🔨 eu fabrico: um terço, o teste, o PM do encanto e o item estragado', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  f.tibares = 10000; f.pm.outros = 0; f.pm.atual = null;
  let p = T.planoMelhorar(f, it, 'm:Certeira');
  let r = T.executarMelhorar(f, it, p, 'fabrico', { total: 22, nat: 12 });
  iguais([r.res, f.tibares, (it.obj || {}).melh || null], ['falhou', 9900, null], 'falhou por 3: perde o T$, nada entra');
  r = T.executarMelhorar(f, it, p, 'fabrico', { total: 25, nat: 15 });
  iguais([r.res, f.tibares, it.obj.melh], ['ok', 9800, ['Certeira']]);
  p = T.planoMelhorar(f, it, 'e:Flamejante');
  const pmAntes = window.GA_Ficha.pmMax ? window.GA_Ficha.pmMax(f) : null;
  r = T.executarMelhorar(f, it, p, 'fabrico', { total: 40, nat: 18 });
  iguais([r.res, f.tibares, f.pm.outros, it.obj.mag], ['ok', 3800, -1, 'menor'], 'encantar sacrifica 1 PM (p. 334)');
  if (pmAntes != null) assert.equal(window.GA_Ficha.pmMax(f), pmAntes - 1);
  p = T.planoMelhorar(f, it, 'm:Cruel');
  r = T.executarMelhorar(f, it, p, 'fabrico', { total: p.cd - 5, nat: 9 });
  iguais([r.res, it.obj.estado, it.obj.melh], ['estragou', 'destruido', ['Certeira']], 'falhou por 5: o item se estraga');
  assert.equal(T.objetoDe(f, it).estado, 'destruido');
});

test('pilha: a melhoria acerta uma unidade, que vai para uma linha própria', () => {
  const f = ficha('Adaga');
  const it = item(f, 'Adaga');
  it.qtd = 3;
  f.tibares = 1000;
  const r = T.executarMelhorar(f, it, T.planoMelhorar(f, it, 'm:Certeira'), 'artesao');
  iguais([f.inventario.length, it.qtd, r.alvo.qtd, r.alvo.obj.melh, it.obj || null], [2, 2, 1, ['Certeira'], null]);
  assert.equal(T.juntarDeVolta(f, r.alvo), r.alvo, 'a adaga certeira não volta para a pilha das comuns');
});

test('corrigir à mão: tira da lista, e o encanto leva a categoria junto', () => {
  const ob = { melh: ['Certeira', 'Material especial'], mat: 'Mitral', enc: ['Flamejante', 'Congelante'], mag: 'medio' };
  const G = grupo('Espada longa');
  T.tirarDaLista(ob, G, 'm:Certeira');
  T.tirarDaLista(ob, G, 'mat');
  T.tirarDaLista(ob, G, 'e:Congelante');
  iguais(T.normObjeto(ob), { mag: 'menor', enc: ['Flamejante'] });
});

test('normObjeto guarda o ⚒ e limpa o resto', () => {
  iguais(T.normObjeto({ melh: ['Certeira', 'Certeira', ' ', 'Cruel', 'Precisa', 'Equilibrada', 'Atroz'], mat: ' Mitral ', enc: ['A', 'B', 'C', 'D'], grupo: 'arma' }),
    { melh: ['Certeira', 'Cruel', 'Precisa', 'Equilibrada'], mat: 'Mitral', enc: ['A', 'B', 'C'], grupo: 'arma' });
  assert.equal(T.normObjeto({ grupo: 'chapeu' }), null, 'grupo que não existe não entra');
  iguais(T.normObjeto({ grupo: 'nao' }), { grupo: 'nao' });
});

test('quem pode fabricar: Fabricar Item Superior e os poderes de encantar (aviso)', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  const pm = T.planoMelhorar(f, it, 'm:Certeira'), pe = T.planoMelhorar(f, it, 'e:Flamejante');
  assert.equal(T.quemFabrica(f, pm).ok, false, 'o guerreiro não fabrica item superior');
  f.classes = [{ classe: 'inventor', nivel: 5 }];
  const q = T.quemFabrica(f, pm);
  iguais([q.ok, /até 2 melhorias/.test(q.txt)], [true, true], 'inventor 5: duas melhorias');
  assert.equal(T.quemFabrica(f, pe).ok, false, 'inventor 5 ainda não encanta (Fabricar Item Mágico é no 9)');
  f.poderes = [{ pid: 'encantar-itens-menores', nome: 'Encantar Itens Menores' }];
  assert.equal(T.quemFabrica(f, pe).ok, true);
  const pers = T.periciasDeFabricar(f, pe);
  assert.ok(pers.some(x => x.k === 'p:misticismo') && pers.some(x => x.k === 'p:religiao'), 'encantar usa Misticismo ou Religião (Heróis p. 82)');
});

test('toda melhoria e todo encanto das tabelas têm o efeito curto para o texto do item', () => {
  const faltam = [];
  for (const t of ['MELHORIA_ARMA', 'MELHORIA_ARMADURA', 'MELHORIA_ESOTER', 'MELHORIA_FERRAM'])
    vm.runInContext(t, ctx).forEach(r => { if (r.item !== 'Material especial' && !T.efeitoMelhoria(r.item)) faltam.push(r.item); });
  for (const [t, fam] of [['MAGICO_ARMA', 'arma'], ['MAGICO_ARMADURA', 'armadura'], ['MAGICO_ESOTER', 'esoterico']])
    vm.runInContext(t, ctx).forEach(r => { if (!T.efeitoEncanto(r.item, fam)) faltam.push(r.item); });
  iguais(faltam, []);
  assert.equal(T.efeitoMelhoria('Espinhoso'), 'Aumenta dano do escudo', 'o Espinhoso é o do escudo');
  assert.equal(T.efeitoMelhoria('Banhada a ouro'), '+2 em Diplomacia', 'banhada/banhado: a mesma melhoria');
  assert.notEqual(T.efeitoMelhoria('Harmonizada'), T.efeitoMelhoria('Harmonizado'), 'a da arma e a do esotérico são outras');
});

test('a tela: a aba ⚒ lista, conta e oferece os três jeitos de pagar', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  let h = T.htmlMelhorar(f, it, { sel: '' }, '');
  assert.match(h, /data-mel="sel"/);
  assert.match(h, /<option value="m:Atroz" disabled>Atroz — exige Cruel<\/option>/);
  h = T.htmlMelhorar(f, it, { sel: 'm:Certeira' }, '');
  assert.match(h, /🛠 Artesão: pagar T\$\s300/);
  assert.match(h, /🔨 Eu fabrico: T\$\s100 \(um terço\) e um teste contra CD 25/);
  assert.match(h, /data-ob-acao="mel-gratis"/);
  h = T.htmlMelhorar(f, { id: 'x', nome: 'Corda', qtd: 1 }, { sel: '' }, '');
  assert.match(h, /não recebe melhoria/);
  it.obj = { melh: ['Certeira'] };
  assert.match(T.linhaObjeto(f, it, 0), /⚒ 1 melhoria/);
});

test('a aba ⚒ só aparece onde serve', () => {
  const m = (nome, obj) => T.mostraMelhorar({}, { nome, obj });
  iguais([m('Espada longa'), m('Gazua'), m('Espada do avô')], [true, true, true]);
  iguais([m('Corda'), m('Tocha'), m('Essência de mana')], [false, false, false], 'o catálogo diz que não recebe: só o 🛡');
  assert.equal(m('Poção de cura'), true, 'fora da Loja (a poção é do 🎁): a ficha não sabe o que é');
  assert.equal(m('Lembrança do vovô'), true, 'a ficha não conhece: a aba deixa dizer o que é');
  assert.equal(m('Corda', { grupo: 'nao' }), true, 'marcado à mão: a aba fica, para desfazer');
  assert.equal(m('Espada longa', { tipo: 'nao' }), false, '"não é objeto" não tem 🛡 nem ⚒');
});

test('item destruído: pagar ou fabricar espera o 🔧; o 🎁 ainda anota', () => {
  const f = ficha('Espada longa'), it = item(f, 'Espada longa');
  f.tibares = 1000;
  it.obj = { estado: 'destruido' };
  const p = T.planoMelhorar(f, it, 'm:Certeira');
  iguais([p.pode, p.destruido], [true, true]);
  let r = T.executarMelhorar(f, it, p, 'artesao');
  iguais([r.res, f.tibares, 'melh' in it.obj, (f.compras || []).length], ['destruido', 1000, false, 0], 'nada pago, nada entrou');
  r = T.executarMelhorar(f, it, p, 'fabrico', { total: 40, nat: 15 });
  assert.equal(r.res, 'destruido');
  assert.match(T.htmlMelhorar(f, it, { sel: 'm:Cruel' }, ''), /data-ob-acao="mel-artesao" disabled/);
  r = T.executarMelhorar(f, it, p, 'gratis');
  iguais([r.res, it.obj.melh, it.obj.estado], ['ok', ['Certeira'], 'destruido'], 'o 🎁 anota o que ele já tinha');
});

test('item fora do catálogo sem preço: soma a diferença e não inventa preço', () => {
  const p = plano('Espada do avô', 'm:Certeira');
  iguais([p.semPreco, p.diff], [true, 300]);
  const ob = {};
  T.aplicarPlano(ob, {}, p);
  iguais([ob.melh, 'preco' in ob], [['Certeira'], false]);
  const p2 = plano('Espada do avô', 'm:Certeira', { preco: 50 });
  iguais([p2.semPreco, p2.depois.preco], [false, 350], 'com o preço escrito no 🛡, a conta parte dele');
  const ob2 = { preco: 50 };
  T.aplicarPlano(ob2, {}, p2);
  assert.equal(ob2.preco, 350);
  assert.match(T.htmlMelhorar({}, { id: 'a', nome: 'Espada do avô', qtd: 1 }, { sel: 'm:Certeira' }, ''), /sem preço: escreva no 🛡 Estado/);
});
