// ✨ AS MAGIAS DOS JOGADORES NO MAPA (12/12/2026, ideia 49). Pedido dele:
// "as magias dos jogadores seria muito bom de já colocar na área como Oração,
// dele só aprimorar a magia (aprimoramentos + magia ampliada) e poder colocar
// na área do Owlbear e já contar os benefícios automáticos! Não só do Oração,
// mas de todas as magias que são de área (ou que se tornam de área)."
//
// O que estes testes seguram:
//   1. 👥 a magia de grupo ("aliados", "criaturas escolhidas", "afeta todos os
//      alvos no alcance") vira um círculo do tamanho do alcance, em volta de
//      quem lança — e o alcance ampliado aumenta o círculo;
//   2. 🎯 a área que a ficha manda leva o que a magia soma (com os
//      aprimoramentos e a escolha), quem ela pega e quem fica de fora;
//   3. 🔥 / ☐ eu também: o cartão lança sem o Owlbear — a pessoal entra em você, a
//      que ajuda abre a lista dos amigos (17/12/2026); o PM sai e a ✋ da sustentada
//      fica ligada ao efeito;
//   4. ⏳ o fim: a ✋ largada, o 🧹 de quem lançou e o fim do combate encerram;
//   5. 🦉 o Owlbear: o 🔆 nasce com a área, a magia de alvo guarda quem pegou.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const json = v => JSON.parse(JSON.stringify(v));
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
let L = null;
const logica = async () => (L = L || await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href));

// ═══ A FICHA, com a tabela de efeitos e o 🔆 de verdade (sem mesa) ═══
//  os outros da mesa: dois amigos com ficha e uma criatura na luta
const MUNDO = { amigos: [{ fichaId: 'b', uid: 'u2', nome: 'Bhardo' }, { fichaId: 'c', uid: 'u3', nome: 'Mara' }], criaturas: [{ id: 'l1', nome: 'Ogro', criaturaId: 'og1' }] };
function ficha(magias, dados = {}, mundo = {}) {
  const pub = [], janelas = [];
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: e => { e.id = 'k' + pub.length; pub.push(json(e)); return 'ok'; }, emSegredo: () => false,
      rolarEPublicar: expr => ({ total: 7, detalhe: expr }) },
    GA_Disparos: { aliados: () => mundo.amigos || [], ajudar: () => Promise.resolve('') },
    GA_AtaquesAlvo: { opcoes: () => mundo.criaturas || [], alvoDe: () => null, variosDe: () => [], definirVarios() {}, escolher() {}, marcarVarios() {} }, removeEventListener() {} };
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, contains: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), focus() {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  //  o círculo máximo de quem lança vem das regras do gerador (como na página)
  for (const a of ['condicoes-data.js', 'magias-data.js', 'ficha-data.js', 'ficha-gerador.js', 'magias-efeitos-data.js', 'ficha.js', 'efeitos-area.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { owDaMagia, ampliarOw, pedidoAreaDaMagia, emDoisDe80, cartaoMagia, mirarNoOwlbear, pmAtual, pmDaMagia, largarNoMapa, defesa, sincronizarDeArea, aoClicar, gravarCampo, linhaEfeito, res: () => resultados, cliqueNaListaDeAlvos, lista: () => _alvoCfg }; window.GA_Ficha = {');
    if (a === 'efeitos-area.js') s = s.replace('window.GA_EfeitosArea = {', 'window.__lido = () => { lidoDe = "@local"; }; window.GA_EfeitosArea = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.__lido();
  //  a janela do 🔆 é DOM: aqui fica o que ela recebe
  window.GA_EfeitosArea.abrirCriar = (f, id, ja, pronto) => janelas.push(pronto);
  const mag = (mid, extra) => { const b = window.GA_MAGIAS.find(x => x.id === mid); return Object.assign({ id: 'm-' + mid, mid, nome: b.nome, circulo: b.circulo, pm: b.pm, alcance: '', resistencia: '', apr: [] }, extra); };
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'a', nome: 'Aria', classes: [{ classe: 'clerigo', nivel: 9 }], atributos: { for: 0, des: 0, con: 1, int: 0, sab: 4, car: 0 },
    magias: magias.map(m => mag(m.mid, m)) }, dados));
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0], M = window.GA_MAGIAS, E = window.GA_EfeitosArea, F = window.GA_Ficha;
  const i = mid => f.magias.findIndex(m => m.mid === mid), m = mid => f.magias[i(mid)];
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d), getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }) }) } });
  //  um botão da lista: o nome (`op`), o 🔥 (`ok`), o secundário (`sem`) ou o ✕ (`x`)
  const naLista = q => t.cliqueNaListaDeAlvos({ target: { closest: () => ({ disabled: false, dataset: q.op ? { op: q.op } : {}, hasAttribute: n => !!q[n.replace('data-op-', '')] }) } });
  return { t, f, M, E, F, w: window, pub, janelas, i, m, clicar, naLista, lista: t.lista, base: mid => M.find(x => x.id === mid) };
}

// ═══ 1. 👥 O GRUPO NO ALCANCE ═════════════════════════════════════
test('👥 "aliados", "criaturas escolhidas", "todos os alvos no alcance": o círculo do alcance em volta de quem lança', () => {
  const { t, M } = ficha([]);
  const grupo = (b, apr) => !!t.owDaMagia({ mid: b.id, apr }, b).grupo;
  assert.deepEqual(json(M.filter(b => grupo(b, [])).map(b => b.nome)), ['Bênção', 'Caminhos da Natureza', 'Oração', 'Perdição'], 'sem aprimoramento');
  const comApr = [];
  for (const b of M) (b.aprimoramentos || []).forEach((a, k) => { if (grupo(b, [k]) && !grupo(b, [])) comApr.push(b.nome + ' #' + k); });
  assert.deepEqual(comApr, ['Amedrontar #2', 'Curar Ferimentos #3', 'Enfeitiçar #2', 'Físico Divino #0', 'Hipnotismo #1', 'Infligir Ferimentos #3', 'Mente Divina #0',
    'Raio do Enfraquecimento #1', 'Resistência a Energia #2', 'Sussurros Insanos #2', 'Toque da Morte #1', 'Velocidade #1', 'Bofetada de Nimb #4', 'Distração Fugaz #3',
    'Punição do Profano #3', 'Traição Mágica #0'], '"muda o alvo para criaturas escolhidas", "inimigos no alcance", "afeta todos os alvos válidos dentro do alcance"');
  //  o que fica de fora: os dardos divididos da Seta Infalível; o alcance que o livro não dá (Relâmpago: pessoal)
  const seta = M.find(b => b.id === 'seta-infalivel-de-talude'), rel = M.find(b => b.id === 'relampago');
  assert.ok(!(seta.aprimoramentos || []).some((a, k) => grupo(seta, [k])) && !grupo(seta, []));
  assert.equal(grupo(rel, [1]), false, '"muda a área para alvo (criaturas escolhidas)" sem alcance: não se inventa um');
  //  o Sono de "todos os alvos" não tem número na tabela: continua a peça de 1 humanoide
  assert.equal(t.owDaMagia({ mid: 'sono', apr: [2] }, M.find(b => b.id === 'sono')).a, '1 cubo de 1,5m');
  //  o curto é 9 m; ampliado (alcance), 30 m; a ampliação de área não mexe no grupo
  const oracao = M.find(b => b.id === 'oracao'), ow = t.owDaMagia({ mid: 'oracao', apr: [] }, oracao);
  assert.deepEqual([ow.a, ow.al], ['esfera com 9m de raio centrada em você', 'curto']);
  assert.deepEqual(json(t.ampliarOw({ armado: { modo: 'alcance' } }, ow)), Object.assign(json(ow), { al: 'médio', a: 'esfera com 30m de raio centrada em você' }));
  assert.equal(t.ampliarOw({ armado: { modo: 'area' } }, ow), null);
});

// ═══ 2. 🎯 O QUE A ÁREA LEVA ══════════════════════════════════════
test('🎯 a área da ficha leva o que a magia soma, para quem, e quem fica de fora', () => {
  const { t, f, m } = ficha([{ mid: 'oracao', apr: [0, 1] }, { mid: 'bencao' }, { mid: 'perdicao' }, { mid: 'toque-da-morte', apr: [1] }, { mid: 'curar-ferimentos', apr: [3] },
    { mid: 'tempestade-divina', apr: [3], esc: 'Granizo' }, { mid: 'circulo-da-restauracao' }]);
  const area = mid => json(t.pedidoAreaDaMagia(f, m(mid)).area);
  assert.deepEqual(area('oracao'), { n: 'Oração', q: 'Aria', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', r: '', d: '', ti: '', cu: '', cd: 0, du: 'sustentada', pm: 7,
    ba: '+3 em perícias, ataque e dano', bi: '−3 em perícias, ataque e dano', au: 1 }, 'a aura anda com quem lança; cada lado com o aprimoramento dele');
  const ben = area('bencao');
  assert.deepEqual([ben.ba, ben.bi, ben.fx, ben.fo, ben.au], ['+1 em ataque e dano', undefined, 1, 1, undefined], 'Bênção: «seus aliados» — quem lança fica de fora');
  m('bencao').eu = true;
  assert.equal(area('bencao').fo, undefined, '☑ eu também');
  assert.deepEqual([area('perdicao').ba, area('perdicao').bi], [undefined, '−1 em ataque e dano']);
  //  (15/12/2026, ideia 45) com o +K do livro: 10d8+10 e 2d8+2 (antes ia sem)
  assert.deepEqual([area('toque-da-morte').d, area('toque-da-morte').lq], ['10d8+10', 'inimigos'], 'o grupo com dano: os inimigos');
  assert.deepEqual([area('curar-ferimentos').cu, area('curar-ferimentos').lq], ['2d8+2', undefined], 'a cura: quem escolhe é a regra de sempre (aliados)');
  //  o dano por turno não sai na hora de pôr; o texto longo vai em dois pedaços de 80
  const tp = area('tempestade-divina');
  assert.deepEqual([tp.d, tp.ba, tp.ba2], ['', '−5 em ataques à distância · −5 em Percepção · 2d6 de dano de impacto por turno', undefined]);
  assert.deepEqual([area('circulo-da-restauracao').cu, area('circulo-da-restauracao').ba], ['', '3d8+3 PV por turno · +1 PM por turno']);
  for (const s of ['+1 · ' + 'x'.repeat(78) + ' · ' + 'y'.repeat(50), 'z'.repeat(120)]) {
    const [a, b] = t.emDoisDe80(s);
    assert.ok(a.length <= 80 && b.length <= 80, s.length + ': ' + a.length + '/' + b.length);
  }
  assert.deepEqual(json(t.emDoisDe80('a · b')), ['a · b', '']);
});

test('🎯 a magia que pede uma escolha não sai sem ela — e sai com ela', () => {
  const { t, f, m, pub } = ficha([{ mid: 'fisico-divino', apr: [0] }], { mesa: 's' });
  t.mirarNoOwlbear(f, m('fisico-divino'));
  assert.equal(pub.length, 0);
  assert.match(t.res()['magia:' + m('fisico-divino').id].erro, /escolha «Atributo»/);
  m('fisico-divino').esc = 'Força';
  t.mirarNoOwlbear(f, m('fisico-divino'));
  assert.deepEqual([pub.length, pub[0].area.ba, pub[0].area.fx, pub[0].area.a], [1, '+2 em Força', 1, 'esfera com 9m de raio centrada em você']);
});
test('🎯 a lista da vez do mestre: a magia que soma vai com o número; a que pede escolha, só depois dela', () => {
  const { f, F, w, m } = ficha([{ mid: 'oracao' }, { mid: 'fisico-divino', apr: [0] }], { mesa: 's' });
  w.GA_FichaMesa.estado = () => ({ sala: 's' });
  const lista = () => json(F.areasDaFicha(f.id)).map(x => [x.n, x.ba || '', x.au || 0, x.fx || 0]);
  assert.deepEqual(lista(), [['Oração', '+2 em perícias, ataque e dano', 1, 0]], 'o Físico Divino sem o atributo não entra');
  m('fisico-divino').esc = 'Destreza';
  assert.deepEqual(lista(), [['Oração', '+2 em perícias, ataque e dano', 1, 0], ['Físico Divino', '+2 em Destreza', 0, 1]]);
});

// ═══ 3. O CARTÃO: o 🔥 que entrega / ☐ eu também ══════════════════════
test('🔥 o cartão: um 🔥 só para quem ajuda; o 🔆 fica na que depende do teste; a escolha e o «eu também»', () => {
  const { t, f, m, i } = ficha([{ mid: 'bencao' }, { mid: 'armadura-arcana' }, { mid: 'fisico-divino' }, { mid: 'bola-de-fogo' }, { mid: 'ferver-sangue' }, { mid: 'curar-ferimentos' }]);
  const c = mid => t.cartaoMagia(f, m(mid), i(mid));
  assert.match(c('bencao'), /data-acao="gastar-magia"/);
  assert.doesNotMatch(c('bencao'), /magia-quem|magia-em-mim/, 'quem recebe se marca no 🔥');
  assert.match(c('bencao'), /class="[^"]*fi-mag-eu[^"]*"[^>]*data-acao="magia-eu"[^>]*aria-pressed="false"/);
  assert.doesNotMatch(c('armadura-arcana'), /magia-em-mim|magia-quem/);
  assert.match(c('fisico-divino'), /data-campo="magias\.2\.esc"[\s\S]*— escolha —/);
  assert.doesNotMatch(c('bola-de-fogo'), /fi-mag-soma|magia-quem|magia-em-mim/, 'sem número na tabela: nada muda');
  assert.match(c('ferver-sangue'), /data-acao="magia-quem"/, 'o número só vale para quem falha: o 🔆 continua');
  assert.doesNotMatch(c('curar-ferimentos'), /data-acao="rolar-magia"/, 'a cura rola pelo 🔥');
  assert.match(c('bola-de-fogo'), /data-acao="rolar-magia"/);
});

test('🔥 quem recebe: a lista dos amigos, o PM ao confirmar, a ✋ ligada ao efeito', () => {
  const { t, f, m, E, janelas, clicar, naLista, lista, i } = ficha([{ mid: 'oracao' }, { mid: 'bencao' }, { mid: 'resistencia-a-energia', esc: 'fogo' }, { mid: 'fisico-divino', apr: [0] }], {}, MUNDO);
  const pm = t.pmAtual(f);
  clicar('gastar-magia', { i: String(i('oracao')) });
  let c = lista();
  assert.deepEqual([c.titulo, c.sub, c.um, json(c.grupos.map(g => [g.rot, g.ops.map(o => o.nome)])), json(c.sel)],
    ['🔮 Em quem?', 'Oração · 3 PM', false, [['Aliados', ['Você', 'Bhardo', 'Mara']], ['Inimigos', ['Ogro']]], ['eu', 'f:b', 'f:c', 'c:l1']]);
  assert.match(c.nota(), /^Aliados: \+2 em perícias, ataque e dano · inimigos: −2 em perícias, ataque e dano\. Desmarque quem não está no alcance \(curto\)\.$/);
  //  «mais opções»: a janela inteira do 🔆, preenchida como sempre foi
  c.mais.find(x => x.rot === 'mais opções').fn();
  const p = janelas[0];
  assert.deepEqual([p.nome, p.magia, p.bonus, p.contra, p.duracao, p.pm, p.fora, json(p.marcar)],
    ['Oração', 'Oração', '+2 em perícias, ataque e dano', '−2 em perícias, ataque e dano', 'sustentada', 3, false, { jog: 'aliado', cri: 'inimigo' }]);
  assert.equal(t.pmAtual(f), pm, 'nada sai antes da confirmação');
  naLista({ op: 'f:c' });                    // a Mara está longe
  naLista({ ok: true });
  const [id] = Object.keys(E.ativos()), ef = E.ativos()[id];
  assert.deepEqual([ef.nome, ef.magia, ef.bonus, ef.contrario, ef.duracao, ef.de], ['Oração', 'Oração', '+2 em perícias, ataque e dano', '−2 em perícias, ataque e dano', 'sustentada', 'Aria']);
  assert.deepEqual(json(Object.values(ef.alvos).map(a => [a.rel, a.nome])), [['aliado', 'Aria'], ['aliado', 'Bhardo'], ['inimigo', 'Ogro']]);
  const linha = f.condicoesLivres.find(x => x.tipo === 'sustentada');
  assert.deepEqual([t.pmAtual(f), linha.texto, linha.magia, linha.ea], [pm - 3, 'Oração', true, id]);
  //  ✋ largar encerra o efeito para todos
  t.largarNoMapa(f, [linha]);
  assert.equal(E.ativos()[id], undefined);
  //  Bênção: «seus aliados» — quem lança vem desmarcado, e marcar fica lembrado
  clicar('gastar-magia', { i: String(i('bencao')) });
  assert.deepEqual([json(lista().sel), lista().grupos.length], [['f:b', 'f:c'], 1], 'sem o lado dos inimigos: a Bênção não os toca');
  naLista({ op: 'eu' }); naLista({ ok: true });
  assert.equal(m('bencao').eu, true);
  clicar('gastar-magia', { i: String(i('bencao')) });
  assert.deepEqual(json(lista().sel), ['eu', 'f:b', 'f:c']);
  naLista({ op: 'eu' }); naLista({ ok: true });
  assert.equal(m('bencao').eu, undefined, 'desmarcar também');
  //  lançada de novo nos mesmos: renova, não empilha
  assert.equal(Object.values(E.ativos()).filter(x => x.nome === 'Bênção').length, 2, 'a 1ª (com a Aria) continua nela; a dos outros foi trocada');
  //  a de alvo: um clique no nome escolhe e lança
  clicar('gastar-magia', { i: String(i('resistencia-a-energia')) });
  c = lista();
  assert.deepEqual([c.um, json(c.sel), c.esc.v, c.esc.obriga], [true, [], 'fogo', false]);
  naLista({ op: 'f:b' });
  assert.equal(Object.values(E.ativos()).find(x => x.nome === 'Resistência a Energia').bonus, 'RD fogo 10');
  //  sem a escolha, os nomes esperam; sem PM, nem abre, e diz por quê
  clicar('gastar-magia', { i: String(i('fisico-divino')) });
  assert.deepEqual([lista().esc.r, lista().esc.obriga, lista().esc.v], ['Atributo', true, '']);
  naLista({ x: true });
  f.pm.atual = 0;
  clicar('gastar-magia', { i: String(i('oracao')) });
  assert.equal(lista(), null);
  assert.match(t.res()['magia:' + m('oracao').id].erro, /faltam PM/);
});

test('⚡ em você: o efeito entra na ficha e soma; a armadura vestida segura a Armadura Arcana', () => {
  const { t, f, E, clicar, i } = ficha([{ mid: 'armadura-arcana' }, { mid: 'campo-de-forca' }, { mid: 'vitalidade-fantasma' }]);
  const def = t.defesa(f), pm = t.pmAtual(f);
  clicar('gastar-magia', { i: String(i('armadura-arcana')) });
  const ids = Object.keys(E.ativos());
  assert.equal(ids.length, 1);
  assert.match(ids[0], /^eaf/);
  assert.deepEqual(json(E.ativos()[ids[0]].alvos), { f_a: { rel: 'aliado', nome: 'Aria', fichaId: 'a', uid: '' } });
  t.sincronizarDeArea();
  assert.deepEqual([t.defesa(f), t.pmAtual(f)], [def + 5, pm - 1]);
  //  "não cumulativo com armaduras": com +2 de armadura, a magia vale o que passa dela
  f.defesa.armadura = 2;
  assert.equal(t.defesa(f), def + 2 + 3);
  //  PV temporários: o do livro, ou o rolado; magias não se acumulam (p. 228) — fica o maior
  f.pv.temp = 40;
  clicar('gastar-magia', { i: String(i('campo-de-forca')) });
  assert.equal(f.pv.temp, 40);
  f.pv.temp = 0;
  clicar('gastar-magia', { i: String(i('campo-de-forca')) });
  assert.equal(f.pv.temp, 30);
  f.pv.temp = 0;
  clicar('gastar-magia', { i: String(i('vitalidade-fantasma')) });
  assert.equal(f.pv.temp, 7, 'os 2d10 rolados (o dado de mentira dá 7)');
});

//  (17/12/2026) Da mesa dele: "foi gasto os PM mas o bônus do Armadura arcana não
//  foi aplicado em mim" e "coloquei na Defesa e não foi para o cálculo".
test('⚡ em você numa ficha de OUTRA campanha (ou de nenhuma): soma do mesmo jeito, só pelo id', () => {
  const { t, f, E, clicar, i } = ficha([{ mid: 'armadura-arcana' }], { mesa: 'outra' });
  const def = t.defesa(f), pm = t.pmAtual(f);
  clicar('gastar-magia', { i: String(i('armadura-arcana')) });
  t.sincronizarDeArea();
  assert.deepEqual([t.defesa(f), t.pmAtual(f)], [def + 5, pm - 1], 'a lista lida é a do navegador, e a ficha é da mesa «outra»');
  assert.equal(f.efeitosEmJogo[0].sala, '@local');
  //  o nome igual não basta: o efeito mirou em outra Aria
  E.lancarEm({ nome: 'Bênção', bonus: '+1 na Defesa', duracao: 'cena', de: 'Clérigo', alvo: { fichaId: 'b', nome: 'Aria' } });
  t.sincronizarDeArea();
  assert.equal(t.defesa(f), def + 5);
  //  acabou: a linha sai, como na ficha da própria mesa
  Object.keys(E.ativos()).forEach(id => E.remover(id));
  t.sincronizarDeArea();
  assert.deepEqual([t.defesa(f), f.efeitosEmJogo.length], [def, 0]);
  //  a linha que veio de outra mesa não é desta lista: fica até aquela ser lida
  f.efeitosEmJogo.push({ id: 'ea_x_0', fonte: 'Heroísmo', valor: 2, alcance: 'defesa', pericia: '', duracao: 'cena', somar: true, ativo: true, deArea: 'x', auto: 1, tx: '+2 na Defesa', sala: 'longe' });
  t.sincronizarDeArea();
  assert.equal(t.defesa(f), def + 2);
});

test('🧥 a armadura que cobre a Armadura Arcana: a linha diz por que não soma (ou quanto soma)', () => {
  const { t, f, clicar, i } = ficha([{ mid: 'armadura-arcana' }]);
  clicar('gastar-magia', { i: String(i('armadura-arcana')) });
  t.sincronizarDeArea();
  const ef = f.efeitosEmJogo[0], linha = () => (/data-efj-arm>([^<]*)</.exec(t.linhaEfeito(f, ef, 0)) || [])[1] || '';
  assert.equal(linha(), '', 'sem armadura não há o que dizer');
  f.defesa.armadura = 2;
  assert.match(linha(), /soma só \+3: a sua armadura já dá \+2/);
  f.defesa.armadura = 8;
  assert.match(linha(), /^não soma: a sua armadura já dá \+8/);
});

test('∑ o que se escreve à mão já soma; o lembrete só segue lembrete se o ∑ foi desligado de propósito', () => {
  const { t, f, clicar } = ficha([]);
  const def = t.defesa(f);
  clicar('add-efeito', {});
  t.gravarCampo(f, 'efeitosEmJogo.0.alcance', 'defesa');
  t.gravarCampo(f, 'efeitosEmJogo.0.valor', 5);
  assert.equal(t.defesa(f), def + 5, 'o jogo dele: ⚡, Defesa, 5');
  clicar('efeito-somar', { i: '0' });
  t.gravarCampo(f, 'efeitosEmJogo.0.valor', 6);
  assert.deepEqual([t.defesa(f), f.efeitosEmJogo[0].somar], [def, false], 'desligou o ∑: mexer no número não o liga');
  clicar('efeito-somar', { i: '0' });
  assert.equal(t.defesa(f), def + 6);
  //  o palpite puxado de um 🔆 que a ficha não entendeu: acertar o número faz contar
  f.efeitosEmJogo.push({ id: 'p', fonte: 'estátua', valor: -2, alcance: 'tudo', pericia: '', duracao: 'cena', somar: false, ativo: true, deArea: '' });
  t.gravarCampo(f, 'efeitosEmJogo.1.fonte', 'a estátua da praça');
  assert.equal(f.efeitosEmJogo[1].somar, false, 'mudar o nome não é mexer no número');
  t.gravarCampo(f, 'efeitosEmJogo.1.alcance', 'defesa');
  assert.deepEqual([f.efeitosEmJogo[1].somar, t.defesa(f)], [true, def + 4]);
});

// ═══ 4. ⏳ O FIM ═════════════════════════════════════════════════════
test('🧹 o fim da cena de quem lançou encerra as magias de cena dele — só as dele, só as de cena', () => {
  const { f, E, clicar } = ficha([]);
  const lanca = (nome, duracao, de, fichaId) => E.lancarEm({ nome, bonus: '+1 em ataque e dano', duracao, de, alvo: { fichaId, nome: de } });
  const cena = lanca('Bênção', 'cena', 'Aria', 'a'), sust = lanca('Oração', 'sustentada', 'Aria', 'a'), outro = lanca('Bênção', 'cena', 'Bhardo', 'b');
  E.criarDoMapa('eaMao', { nome: 'Feito à mão', bonus: '+1', duracao: 'cena', autor: 'Aria', alvos: {} });
  clicar('limpar-cena', {});
  assert.deepEqual(Object.keys(E.ativos()).sort(), [sust, outro, 'eaMao'].sort());
  assert.ok(f, 'a ficha continua');
});

test('⏳ o fim do combate encerra as magias de cena do 🔆 — no aparelho de quem manda na iniciativa', () => {
  const monta = manda => {
    let ouvinte = null, ini = null;
    const window = { GA_semAcento: semAcento, GA_Iniciativa: { aoMudar: fn => { ouvinte = fn; }, paraFora: () => ini, mando: () => manda } };
    const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, localStorage: { getItem: () => null, setItem() {} },
      document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, querySelector: () => null } });
    for (const a of ['ficha-data.js', 'efeitos-area.js']) vm.runInContext(ler(a), ctx, { filename: a });
    return { E: window.GA_EfeitosArea, combate: v => { ini = v; if (ouvinte) ouvinte(); } };
  };
  for (const manda of [true, false]) {
    const { E, combate } = monta(manda);
    const cena = E.lancarEm({ nome: 'Bênção', bonus: '+1', duracao: 'cena', de: 'Aria', alvo: { fichaId: 'a' } });
    const sust = E.lancarEm({ nome: 'Oração', bonus: '+2', duracao: 'sustentada', de: 'Aria', alvo: { fichaId: 'a' } });
    E.criarDoMapa('owxMapa', { nome: 'Bênção', bonus: '+1', duracao: 'cena', alvos: {} });
    E.criarDoMapa('ow1Area', { nome: 'Névoa', bonus: '', duracao: 'cena', alvos: {} });
    E.criarDoMapa('eaMao', { nome: 'À mão', bonus: '+1', duracao: 'cena', alvos: {} });
    combate(null);
    assert.equal(Object.keys(E.ativos()).length, 5, 'sem combate antes: nada acabou');
    combate({ rodada: 1, ordem: [] });
    combate({ rodada: 2, ordem: [] });
    assert.equal(Object.keys(E.ativos()).length, 5);
    combate(null);
    assert.deepEqual(Object.keys(E.ativos()).sort(), (manda ? [sust, 'ow1Area', 'eaMao'] : [cena, sust, 'owxMapa', 'ow1Area', 'eaMao']).sort(),
      manda ? 'a área do mapa (ow) sai com o desenho; a feita à mão, no ✕' : 'quem não manda na iniciativa não apaga nada');
  }
});

// ═══ 5. 🦉 O OWLBEAR ════════════════════════════════════════════════
test('🦉 o pedido da ficha: os dois pedaços se juntam, o 🔆 nasce com a área, e o lado vem do que ela faz', async () => {
  const L = await logica();
  const p = L.limparPedidoArea({ n: 'Tempestade', a: 'esfera com 9m de raio centrada em você', ba: 'x'.repeat(80), ba2: 'y'.repeat(80), bi: '−1', lq: 'inimigos', fx: 1, au: true, fo: 'sim', co: 'Lento' });
  assert.deepEqual([p.ba, p.bi, p.lq, p.fx, p.au, p.fo, p.co], ['x'.repeat(80) + ' · ' + 'y'.repeat(80), '−1', 'inimigos', 1, 1, undefined, 'Lento']);
  assert.equal(L.limparPedidoArea({ n: 'x', a: 'esfera com 3m de raio', lq: 'todos' }).lq, undefined);
  const o = L.areaDoPedido({ n: 'Oração', q: 'Aria', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', du: 'sustentada', ba: '+2 em perícias', bi: '−2 em perícias', au: 1 });
  assert.deepEqual([o.bonus, o.contra, o.au, o.fx, o.lado], ['+2 em perícias', '−2 em perícias', 1, undefined, undefined]);
  //  a magia de alvo com o dano no grupo: a hora pega os inimigos; a peça em cima de quem recebe: o lado do que ela faz
  assert.equal(L.areaDoPedido({ n: 'Toque', a: 'esfera com 9m de raio centrada em você', d: '10d8', lq: 'inimigos' }).hora.quem, 'inimigos');
  assert.equal(L.areaDoPedido({ n: 'Físico', a: '1 cubo de 1,5m', ba: '+2 em Força', fx: 1 }).lado, 'aliados');
  assert.equal(L.areaDoPedido({ n: 'Raio', a: '2 cubos de 1,5m', bi: '−2 em Força', fx: 1 }).lado, 'inimigos');
  assert.equal(L.areaDoPedido({ n: 'Escorregadia', a: 'quadrado de 3m', bi: '−2', fx: 1 }).lado, undefined, 'a área de verdade: o lado de sempre');
  assert.equal(L.limparArea({ fx: 1, nasce: true }).fx, true);
  assert.deepEqual(['cena', 'sust', 'r1', 'r3', '', 'xyz'].map(L.textoDaDuracao), ['cena', 'sustentada', '1 rodada', '3 rodadas', '', '']);
});

test('🦉 a lista de quem recebe: a Bênção só os aliados; a magia de alvo guarda quem pegou', async () => {
  const L = await logica();
  const bh = { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' }, og = { t: 'c', id: 'og', n: 'Ogro', rel: 'inimigo' };
  const chaves = l => Object.keys(l).sort();
  assert.deepEqual(chaves(L.alvosPorEfeito([{ efeito: 'e', rq: 'r1', nasce: true, bonus: '+1', contra: '', dentro: [bh, og] }]).e), ['f_bh']);
  assert.deepEqual(chaves(L.alvosPorEfeito([{ efeito: 'e', rq: 'r1', nasce: true, bonus: '', contra: '−1', dentro: [bh, og] }]).e), ['c_og']);
  assert.deepEqual(chaves(L.alvosPorEfeito([{ efeito: 'e', rq: 'r1', nasce: true, bonus: '+1', contra: '−1', dentro: [bh, og] }]).e), ['c_og', 'f_bh']);
  assert.deepEqual(chaves(L.alvosPorEfeito([{ efeito: 'e', bonus: '+1', contra: '', dentro: [bh, og] }]).e), ['c_og', 'f_bh'], 'a área do mestre: como sempre');
  //  a magia de alvo: o 1º plano cria o 🔆 com quem está dentro (e a duração para o fim do combate)
  const a = { id: 'A1', efeito: 'owx1', nasce: true, criado: false, fx: true, nome: 'Bênção', bonus: '+1 em ataque e dano', contra: '', rq: 'r1', du: 'cena', de: 'Aria', dentro: [bh] };
  const p1 = L.planoDasAreas([a], {}, true, {});
  assert.deepEqual(json(p1.pedidos), [{ efeito: 'owx1', alvos: { f_bh: bh }, nome: 'Bênção', bonus: '+1 em ataque e dano', contra: '', autor: 'Aria', texto: 'cena' }]);
  //  o 🔆 nasceu; a área andou para cima de outro: a lista NÃO muda
  const ma = { t: 'f', id: 'ma', n: 'Mara', rel: 'aliado' };
  const p2 = L.planoDasAreas([Object.assign({}, a, { dentro: [ma] })], { owx1: { nome: 'Bênção' } }, true, p1.enviadas);
  assert.deepEqual([p2.marcarCriado, p2.pedidos], [['A1'], []]);
  const p3 = L.planoDasAreas([Object.assign({}, a, { criado: true, dentro: [] })], { owx1: { nome: 'Bênção' } }, true, p2.enviadas);
  assert.deepEqual([p3.pedidos, p3.tirar], [[], []]);
  //  o desenho saiu do mapa (a magia de alvo sai sozinha): o 🔆 fica com quem pegou
  assert.deepEqual(L.planoDasAreas([], { owx1: { nome: 'Bênção' } }, true, p3.enviadas).pedidos, []);
  //  a área comum que sai do mapa continua esvaziando o 🔆 (como sempre)
  assert.deepEqual(json(L.planoDasAreas([], { ow9: { nome: 'Névoa' } }, true, { ow9: '{"x":1}' }).pedidos), [{ efeito: 'ow9', alvos: {} }]);
});
