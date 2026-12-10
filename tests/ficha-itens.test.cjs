// 🎒 A leva dos itens (10/12/2026): a proficiência das armas no catálogo da
// Loja, o 📖 Do catálogo que não passa por cima da armadura vestida, o 🧥
// vestir pela mochila (a que sai guarda os números), a descrição do livro
// achada pelo nome de catálogo, o resumo da mochila e a viagem do item
// (baú e tesouro) levando a armadura guardada.
// As proficiências conferidas no livro: Tormenta20 Tabela 3-3 (p. 144–145),
// Heróis de Arton Tabela 3-1 (p. 218–219) e Ameaças de Arton Tabela 3-1
// (p. 394). Roda com as tabelas DE VERDADE (catálogo e descrições).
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
  'recompensas.js', 'itens-especiais-data.js', 'itens-especiais.js', 'habilidades-classe-data.js',
  'itens-descricoes-data.js', 'itens-descricoes-extra-data.js', 'itens-descricoes.js', 'ficha-data.js', 'ficha.js']) {
  let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
  if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', () => 'window.__t = { vestirItem, pecaDoItem, itemDaPeca, pecaDefesa, ' +
    'chaveCatalogo, statsDoCatalogo, descricaoDoItem, partesDaDescricao, descricaoQueFalta, porDescricao, resumoMochila, textoResumoMochila, ' +
    'vestidosDaFicha, pecasDoItem, porNaMochila, porItemDoCatalogo, catalogoDaLoja, recadoVestir, botaoVestirPeca, trocaDePeca }; ' +
    'window.GA_Ficha = {');
  vm.runInContext(s, ctx, { filename: a });
}
const T = window.__t;
const L = vm.runInContext('LojaCompleta', ctx);
const doCatalogo = nome => { const c = T.catalogoDaLoja().find(x => x.nome === nome); assert(c, nome + ' não está no catálogo'); return c; };
function ficha(...itens) {
  const f = window.GA_Ficha.criarEabrir({ nome: 'Teste', inventario: [], ataques: [], classes: [{ classe: 'guerreiro', nivel: 1 }] });
  f.ataques.length = 0; f.inventario.length = 0;
  itens.forEach(n => T.porItemDoCatalogo(f, doCatalogo(n)));
  return f;
}
const item = (f, nome) => f.inventario.find(i => i.nome === nome);
const numeros = nome => { const s = L.statsDeItem(nome); return { defesa: parseInt(s.bonus, 10) || 0, penalidade: Math.abs(parseInt(s.penalidade, 10) || 0) }; };
const peca = (f, k) => { const p = T.pecaDefesa(f, k); return { nome: p.nome, defesa: p.defesa, penalidade: p.penalidade, ativo: p.ativo }; };

// ── A PROFICIÊNCIA NO CATÁLOGO DA LOJA ──────────────────────────────────
test('cada arma do catálogo tem a proficiência do livro', () => {
  const armas = L.catalogoNomes().filter(x => x.kind === 'weapon');
  const sem = armas.filter(x => !x.prof).map(x => x.nome);
  iguais(sem, [], 'nenhuma arma sem proficiência');
  const conta = {};
  armas.forEach(x => { conta[x.prof] = (conta[x.prof] || 0) + 1; });
  iguais(conta, { simples: 17, marcial: 40, exotica: 30, fogo: 8, municao: 12 });
});

test('as que a ordem da tabela engana: Clava-grão e Espada canora são exóticas (Heróis p. 219)', () => {
  const p = n => L.proficienciaDe(n);
  iguais([p('Adaga'), p('Espada longa'), p('Katana'), p('Pistola'), p('Flechas (20)')],
    ['simples', 'marcial', 'exotica', 'fogo', 'municao']);
  iguais([p('Clava-grão'), p('Espada canora')], ['exotica', 'exotica']);
  iguais([p('clava-grao'), p('ESPADA LONGA')], ['exotica', 'marcial'], 'sem acento e sem caixa');
  assert.equal(p('Corda'), null, 'o que não é arma não tem proficiência');
  assert.equal(L.statsDeItem('Montante').prof, 'marcial', 'a ficha do item também diz');
  iguais(L.PROFICIENCIAS.map(x => x.id), ['simples', 'marcial', 'exotica', 'fogo', 'municao']);
});

test('o 📖 Catálogo da Loja: os 458 itens-base pelo preço de tabela, sem desconto', () => {
  const c = L.catalogoCompleto();
  assert.equal(c.length, L.catalogoNomes().length);
  assert.ok(c.length >= 458);
  assert.ok(c.every(x => x.desconto_pct === null && x.preco_final === x.preco_original), 'preço cheio');
  const adaga = c.find(x => x.nome === 'Adaga');
  assert.equal(adaga.prof, 'simples');
});

// ── 📖 DO CATÁLOGO PARA A MOCHILA ───────────────────────────────────────
test('o item do catálogo entra com o nome de catálogo e a proficiência na anotação', () => {
  const f = ficha();
  const r = T.porItemDoCatalogo(f, doCatalogo('Espada longa'));
  assert.equal(r.linha.cat, 'Espada longa', 'é por ele que a descrição se acha');
  assert.match(r.linha.obs, /^Arma marcial · Corpo a Corpo/);
  assert.equal(r.ataque.nome, 'Espada longa', 'a arma vira um ataque pronto');
  const m = T.porItemDoCatalogo(f, doCatalogo('Flechas (20)'));
  assert.equal(m.ataque, null, 'munição não vira ataque');
  assert.equal(f.ataques.length, 1);
});

test('armadura do catálogo: veste se o lugar está vazio, NÃO passa por cima da vestida', () => {
  const f = ficha('Couro batido');
  const couro = item(f, 'Couro batido');
  iguais(peca(f, 'armadura'), Object.assign({ nome: 'Couro batido', ativo: true }, numeros('Couro batido')));
  assert.equal(T.pecaDefesa(f, 'armadura').itemId, couro.id, 'a peça aponta para a linha da mochila');
  const r = T.porItemDoCatalogo(f, doCatalogo('Cota de malha'));
  assert.equal(r.vestiu, null, 'a cota fica só na mochila');
  assert.equal(T.pecaDefesa(f, 'armadura').nome, 'Couro batido', 'o couro continua vestido');
  //  «pôr e vestir»: a nova entra, a velha guarda os números
  const b = T.porItemDoCatalogo(f, doCatalogo('Brunea'), { vestir: true });
  assert.equal(b.vestiu.feito, 'vestiu');
  assert.equal(T.pecaDefesa(f, 'armadura').nome, 'Brunea');
  iguais(couro.peca, Object.assign({ k: 'armadura', notas: '' }, numeros('Couro batido')));
});

test('escudo do catálogo vai para o lugar do escudo, não da armadura', () => {
  const f = ficha('Couro batido', 'Escudo pesado');
  assert.equal(T.pecaDefesa(f, 'escudo').nome, 'Escudo pesado');
  assert.equal(T.pecaDefesa(f, 'armadura').nome, 'Couro batido');
  iguais(numeros('Escudo pesado'), { defesa: T.pecaDefesa(f, 'escudo').defesa, penalidade: T.pecaDefesa(f, 'escudo').penalidade });
});

// ── 🧥 VESTIR PELA MOCHILA ──────────────────────────────────────────────
test('🧥 trocar de armadura guarda os números da que sai e devolve igual na volta', () => {
  const f = ficha('Couro batido', 'Cota de malha');
  const couro = item(f, 'Couro batido'), cota = item(f, 'Cota de malha');
  //  o jogador mexeu no couro: +1 de encanto à mão e um texto
  Object.assign(f.equipDefesa.armadura, { defesa: 4, notas: 'do avô' });
  const r = T.vestirItem(f, cota, 'armadura');
  iguais([r.feito, r.saiu, r.entrou], ['vestiu', 'Couro batido', '']);
  iguais(peca(f, 'armadura'), Object.assign({ nome: 'Cota de malha', ativo: true }, numeros('Cota de malha')));
  assert.equal(T.pecaDefesa(f, 'armadura').itemId, cota.id);
  iguais(couro.peca, { k: 'armadura', defesa: 4, penalidade: numeros('Couro batido').penalidade, notas: 'do avô' });
  assert.equal(cota.peca, undefined, 'a vestida não guarda nada: os números estão no cartão');
  //  de volta ao couro: o +1 e o texto voltam
  T.vestirItem(f, couro, 'armadura');
  iguais(peca(f, 'armadura'), { nome: 'Couro batido', defesa: 4, penalidade: numeros('Couro batido').penalidade, ativo: true });
  assert.equal(T.pecaDefesa(f, 'armadura').notas, 'do avô');
  assert.equal(couro.peca, undefined);
  iguais(cota.peca, Object.assign({ k: 'armadura', notas: '' }, numeros('Cota de malha')));
});

test('🧥 clicar na vestida tira e veste de novo, sem trocar nada', () => {
  const f = ficha('Couro batido');
  const couro = item(f, 'Couro batido');
  assert.equal(T.vestirItem(f, couro, 'armadura').feito, 'tirou');
  assert.equal(T.pecaDefesa(f, 'armadura').ativo, false);
  assert.equal(T.vestirItem(f, couro, 'armadura').feito, 'voltou');
  assert.equal(T.pecaDefesa(f, 'armadura').ativo, true);
  assert.equal(couro.peca, undefined);
});

test('🧥 a peça escrita só no cartão entra na mochila; a de linha apagada só sai', () => {
  //  escrita à mão no cartão, sem linha na mochila: entra, com o peso do livro
  let f = ficha('Cota de malha');
  f.equipDefesa.armadura = { nome: 'Brunea', defesa: 5, penalidade: 2, ativo: true, notas: 'herança', aberto: false };
  let r = T.vestirItem(f, item(f, 'Cota de malha'), 'armadura');
  assert.equal(r.entrou, 'Brunea');
  const brunea = item(f, 'Brunea');
  iguais(brunea.peca, { k: 'armadura', defesa: 5, penalidade: 2, notas: 'herança' });
  assert.equal(brunea.espacos, L.statsDeItem('Brunea').peso);
  //  ligada a uma linha que ele apagou (vendeu): não ressuscita
  f = ficha('Couro batido', 'Cota de malha');
  f.inventario.splice(f.inventario.indexOf(item(f, 'Couro batido')), 1);
  r = T.vestirItem(f, item(f, 'Cota de malha'), 'armadura');
  iguais([r.perdeu, r.entrou], ['Couro batido', '']);
  assert.equal(item(f, 'Couro batido'), undefined);
  assert.match(T.recadoVestir(f, item(f, 'Cota de malha'), 'armadura', r), /Histórico \/ desfazer/);
  //  o simbionte não é item de mochila
  f = ficha('Cota de malha');
  f.equipDefesa.armadura = { nome: 'Armadura do Devorador', defesa: 10, penalidade: 3, ativo: true, notas: '', aberto: false, pesada: true };
  r = T.vestirItem(f, item(f, 'Cota de malha'), 'armadura');
  iguais([r.simb, r.entrou], ['Armadura do Devorador', '']);
  assert.equal(f.inventario.length, 1);
});

test('🧥 armadura que a ficha não conhece: veste com zero e pede os números no cartão', () => {
  const f = ficha();
  f.inventario.push({ id: 'x1', nome: 'Pele de basilisco', qtd: 1, espacos: 2, cada: true, obs: '', notas: '', aberto: false,
    vestido: false, obj: { tipo: 'armadura-leve' } });
  const pele = item(f, 'Pele de basilisco');
  assert.equal(T.pecaDoItem(f, pele), 'armadura', 'o tipo de objeto 🛡 diz armadura');
  const r = T.vestirItem(f, pele, 'armadura');
  assert.equal(r.semNumeros, true);
  iguais(peca(f, 'armadura'), { nome: 'Pele de basilisco', defesa: 0, penalidade: 0, ativo: true });
  assert.match(T.recadoVestir(f, pele, 'armadura', r), /escreva o bônus/);
});

test('o que é peça de vestir: armadura e escudo; arma, corda e armadura de cavalo não', () => {
  const f = ficha('Espada longa', 'Couro batido', 'Escudo leve', 'Corda');
  iguais(['Espada longa', 'Couro batido', 'Escudo leve', 'Corda'].map(n => T.pecaDoItem(f, item(f, n))),
    [null, 'armadura', 'escudo', null]);
  const montaria = T.catalogoDaLoja().find(c => /^Armadura de montaria/i.test(c.nome));
  if (montaria) {
    T.porItemDoCatalogo(f, montaria);
    assert.equal(T.pecaDoItem(f, item(f, montaria.nome)), null, 'a armadura do cavalo é do animal');
  }
  //  o 🧥 só aparece onde cabe, e o «vestir outra» lista as outras
  assert.match(T.botaoVestirPeca(f, item(f, 'Couro batido'), 1), /data-acao="inv-vestir"[^>]*data-peca="armadura"/);
  assert.equal(T.botaoVestirPeca(f, item(f, 'Espada longa'), 0), '');
  T.porItemDoCatalogo(f, doCatalogo('Cota de malha'));
  const troca = T.trocaDePeca(f, 'armadura');
  assert.match(troca, /Cota de malha/);
  assert.doesNotMatch(troca, /Couro batido/, 'a vestida não aparece na troca');
});

test('👕 a armadura vestida conta nos itens vestidos sozinha (p. 141), uma vez só', () => {
  const f = ficha('Couro batido', 'Cota de malha', 'Escudo leve');
  const nomes = () => T.vestidosDaFicha(f).lista.map(x => x.nome);
  iguais(nomes(), ['Couro batido'], 'o escudo é empunhado, não conta');
  item(f, 'Couro batido').vestido = true;          // o 👕 de antes, marcado à mão
  iguais(nomes(), ['Couro batido'], 'não conta duas vezes');
  T.vestirItem(f, item(f, 'Couro batido'), 'armadura');   // tirou
  iguais(nomes(), [], 'fora do corpo não conta');
  T.vestirItem(f, item(f, 'Cota de malha'), 'armadura');
  iguais(nomes(), ['Cota de malha']);
  assert.equal(item(f, 'Couro batido').vestido, false, 'o 👕 do couro caiu junto quando ele saiu');
  //  escrita só no cartão também é vestida
  const g = ficha();
  g.equipDefesa.armadura = { nome: 'Gibão de peles', defesa: 4, penalidade: 3, ativo: true, notas: '', aberto: false };
  iguais(T.vestidosDaFicha(g).lista.map(x => x.nome), ['Gibão de peles']);
});

// ── 📖 A DESCRIÇÃO DO LIVRO ────────────────────────────────────────────
test('📖 a descrição se acha pelo nome de catálogo, mesmo com o item renomeado', () => {
  iguais(T.chaveCatalogo({ nome: 'Espada longa do avô' }), 'Espada longa', 'pelo começo do nome');
  iguais(T.chaveCatalogo({ nome: 'Mata-dragões', cat: 'Espada longa' }), 'Espada longa', 'pelo nome guardado');
  iguais(T.chaveCatalogo({ nome: 'Flechas', pacote: { n: 20, esp: 1 } }), 'Flechas (20)', 'o pacote aberto');
  const d = T.descricaoDoItem({ nome: 'Mata-dragões', cat: 'Espada longa' });
  assert.ok(d.texto.length > 20, 'tem o texto do livro');
  assert.match(d.meta, /Arma marcial/);
  iguais(T.descricaoQueFalta({ nome: 'Pingente da mãe' }), [], 'escrito à mão: sem 📖');
  iguais(T.descricaoQueFalta({ nome: '' }), []);
});

test('📖 a descrição traz as melhorias e os encantos do item, e escapa o que vem de fora', () => {
  const d = T.descricaoDoItem({ nome: 'Espada longa', obj: { melh: ['Certeira'], enc: ['Flamejante'] } });
  iguais(d.extras.map(x => [x.ic, x.n, x.h.length > 10]), [['⚒', 'Certeira', true], ['✨', 'Flamejante', true]]);
  iguais(T.partesDaDescricao({ nome: 'x', cat: '<img src=x onerror=alert(1)>' }), [], 'fora do catálogo: nada a pôr');
  const h = T.partesDaDescricao({ nome: 'Espada <b>', cat: 'Espada longa' }).map(x => x.html).join('');
  assert.match(h, /^<b>📖 Espada longa<\/b> — Arma marcial/, 'a ficha do item na primeira linha');
  assert.doesNotMatch(h, /T\$|esp\./, 'sem preço e espaços: a linha do item já tem, e o ⚒ muda o preço');
});

// ── 📖 A DESCRIÇÃO DENTRO DO TEXTO DO ITEM (pedido dele, 10/12/2026) ───────
test('📖 o item do catálogo já chega com a descrição no texto (✎), e o 📖 da linha some', () => {
  const f = ficha('Espada longa');
  const it = item(f, 'Espada longa');
  assert.match(it.notas, /^<div><b>📖 Espada longa<\/b>/);
  iguais(T.descricaoQueFalta(it), [], 'nada falta: o botão não aparece');
});
test('📖 na Loja também: o item novo chega com a descrição; o repetido só soma', () => {
  const f = ficha();
  window.GA_Ficha.receberItem({ nome: 'Corda', cat: 'Corda', qtd: 1, espacos: 1, preco: 0 });
  const corda = item(f, 'Corda');
  assert.match(corda.notas, /📖 Corda/);
  corda.notas = 'a minha corda';
  window.GA_Ficha.receberItem({ nome: 'Corda', cat: 'Corda', qtd: 1, espacos: 1, preco: 0 });
  assert.equal(corda.qtd, 2);
  assert.equal(corda.notas, 'a minha corda', 'o texto do jogador não é mexido');
});
test('📖 «pôr a descrição» no item antigo: entra em cima, o texto dele fica embaixo, e não repete', () => {
  const it = { id: 'x', nome: 'Espada longa do avô', qtd: 1, espacos: 1, cada: true, obs: '', notas: 'herança da família', aberto: false };
  assert.equal(T.descricaoQueFalta(it).length, 1);
  assert.equal(T.porDescricao(it), true);
  assert.match(it.notas, /^<div><b>📖 Espada longa<\/b>[^]*<div><br><\/div>herança da família$/);
  assert.equal(T.porDescricao(it), false, 'a segunda vez não repete');
  it.notas = it.notas.replace(/<b>📖 Espada longa<\/b>[^<]*/, 'minha espada');
  iguais(T.descricaoQueFalta(it), [], 'cortou o cabeçalho, mas o texto do livro está lá: conta como posto');
});
test('📖 a melhoria que o ⚒ já escreveu não se repete; a que falta entra', () => {
  const it = { id: 'y', nome: 'Espada longa', qtd: 1, espacos: 1, cada: true, obs: '', aberto: false,
    obj: { melh: ['Certeira'], enc: ['Flamejante'] }, notas: '⚒ <strong>Certeira</strong> (melhoria): +1 nos ataques.' };
  const falta = T.descricaoQueFalta(it).map(x => x.marca);
  assert.equal(falta.length, 2, 'a espada e o Flamejante');
  assert.ok(!falta.includes('certeira'), 'a Certeira já tem a linha do ⚒');
});

// ── O RESUMO DA MOCHILA ─────────────────────────────────────────────────
test('o resumo conta por tipo e soma o preço de tabela', () => {
  const f = ficha('Espada longa', 'Adaga', 'Flechas (20)', 'Couro batido', 'Escudo leve', 'Corda');
  f.inventario.push({ id: 'p1', nome: 'Pingente da mãe', qtd: 1, espacos: 0, cada: true, obs: '', notas: '', aberto: false, vestido: false });
  item(f, 'Flechas (20)').qtd = 2;
  const r = T.resumoMochila(f);
  iguais([r.armas, r.municao, r.armaduras, r.escudos, r.gerais, r.outros, r.semPreco], [2, 40, 1, 1, 1, 1, 1]);
  const preco = n => L.statsDeItem(n).preco;
  const total = preco('Espada longa') + preco('Adaga') + 2 * preco('Flechas (20)') + preco('Couro batido') + preco('Escudo leve') + preco('Corda');
  assert.equal(r.valor, Math.round(total * 100) / 100);
  //  o ⚒ grava o preço do item melhorado: vale esse
  item(f, 'Espada longa').obj = { preco: 315 };
  assert.equal(T.resumoMochila(f).valor, Math.round((total - preco('Espada longa') + 315) * 100) / 100);
  assert.match(T.textoResumoMochila(f), /⚔ 2 armas · 🏹 40 munições · 🧥 1 armadura · ✋ 1 escudo · 🎒 1 item geral · ❔ 1 outro/);
});

test('o pacote de munição aberto vale a fração que sobrou', () => {
  const f = ficha();
  f.inventario.push({ id: 'm1', nome: 'Flechas', qtd: 10, espacos: 1, cada: false, obs: '', notas: '', aberto: false, vestido: false,
    pacote: { n: 20, esp: 1 } });
  const r = T.resumoMochila(f);
  assert.equal(r.municao, 10);
  assert.equal(r.valor, Math.round(L.statsDeItem('Flechas (20)').preco / 2 * 100) / 100);
});

// ── A VIAGEM DO ITEM (BAÚ E TESOURO) ───────────────────────────────────
test('a armadura guardada viaja nas peças do item e chega com os números', () => {
  const de = ficha('Couro batido', 'Cota de malha');
  Object.assign(de.equipDefesa.armadura, { notas: 'do avô' });
  T.vestirItem(de, item(de, 'Cota de malha'), 'armadura');       // o couro sai e guarda
  const couro = item(de, 'Couro batido'), cota = item(de, 'Cota de malha');
  const pCouro = JSON.parse(JSON.stringify(T.pecasDoItem(de, couro)));
  const pCota = JSON.parse(JSON.stringify(T.pecasDoItem(de, cota)));
  assert.equal(pCouro.guardada.notas, 'do avô', 'a guardada vai nas peças');
  assert.equal(pCota.armadura.nome, 'Cota de malha', 'a vestida vai como peça (pelo id, não pelo nome)');
  //  o baú e o tesouro guardam as peças em texto: ida e volta
  const viagem = (nome, pecas) => ({ nome, qtd: 1, espacos: 1, cada: true, obs: '', notas: '', pecas: JSON.parse(JSON.stringify(pecas)) });
  //  chega numa ficha de mochila vazia: a vestida veste e se liga à linha nova
  const para = ficha();
  T.porNaMochila(para, viagem('Cota de malha', pCota), []);
  assert.equal(T.pecaDefesa(para, 'armadura').nome, 'Cota de malha');
  assert.equal(T.pecaDefesa(para, 'armadura').itemId, item(para, 'Cota de malha').id);
  //  a guardada não veste sozinha: fica na mochila com os números
  T.porNaMochila(para, viagem('Couro batido', pCouro), []);
  assert.equal(T.pecaDefesa(para, 'armadura').nome, 'Cota de malha');
  assert.equal(item(para, 'Couro batido').peca.notas, 'do avô');
  //  e o 🧥 dela devolve o texto
  T.vestirItem(para, item(para, 'Couro batido'), 'armadura');
  assert.equal(T.pecaDefesa(para, 'armadura').notas, 'do avô');
});

test('a vestida que chega onde já há outra vestida vira guardada, sem perder os números', () => {
  const de = ficha('Brunea');
  Object.assign(de.equipDefesa.armadura, { defesa: 6, notas: 'polida' });
  const p = JSON.parse(JSON.stringify(T.pecasDoItem(de, item(de, 'Brunea'))));
  const para = ficha('Couro batido');
  T.porNaMochila(para, { nome: 'Brunea', qtd: 1, espacos: 1, cada: true, obs: '', notas: '', pecas: p }, []);
  assert.equal(T.pecaDefesa(para, 'armadura').nome, 'Couro batido');
  iguais(item(para, 'Brunea').peca, { k: 'armadura', defesa: 6, penalidade: numeros('Brunea').penalidade, notas: 'polida' });
});

test('o normalizar guarda o nome de catálogo e a armadura guardada, e joga fora o lixo', () => {
  const f = window.GA_Ficha.criarEabrir({ nome: 'N', inventario: [
    { id: 'a', nome: 'Cota de malha', qtd: 1, cat: '  Cota de malha ', peca: { k: 'armadura', defesa: '6', penalidade: -2, notas: 'x', pesada: false } },
    { id: 'b', nome: 'Coisa', qtd: 1, cat: 42, peca: { k: 'capacete', defesa: 1 } },
  ] });
  const [a, b] = f.inventario;
  assert.equal(a.cat, 'Cota de malha');
  iguais(a.peca, { k: 'armadura', defesa: 6, penalidade: 2, notas: 'x', pesada: false });
  assert.equal(b.cat, undefined, 'cat que não é texto sai');
  assert.equal(b.peca, undefined, 'peça que não é armadura nem escudo sai');
});
