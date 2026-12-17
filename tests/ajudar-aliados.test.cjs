// 🤝 A FICHA AJUDA OS AMIGOS (17/12/2026). Da lista dele: "precisamos rever como
// está a ficha dos jogadores em relação a buffar os outros amigos!" e "quero as
// coisas bem automática e fáceis de usar".
//
// O que estes testes seguram:
//   1. quem é amigo: os da luta e, fora dela, as fichas ativas da campanha;
//   2. a ajuda que chega: cura e PV temporários no mesmo aviso, dano nunca;
//   3. o 🔥 da magia: a cura rola uma vez e o total vai a cada um; os PV
//      temporários não se acumulam; o inimigo que testa vai à fila do mestre;
//   4. lançar de novo renova o 🔆, sem deixar dois;
//   5. 💚 os poderes que curam (GA_PODERES_AJUDA): a conta de cada um pelo nível,
//      o limite de PM (Tormenta20 p. 224) e a energia negativa, que não cura;
//   6. 🔆 o aviso curto de quem recebeu.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));
const raiz = path.join(__dirname, '..'), ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const escapa = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const AMIGOS = [{ fichaId: 'b', uid: 'u2', nome: 'Bhardo' }, { fichaId: 'm', uid: 'u3', nome: 'Mara' }], OGRO = [{ id: 'l1', nome: 'Ogro', criaturaId: 'og1' }];
function mesa({ ficha, outra, amigos = AMIGOS, criaturas = [], dado = 9 }) {
  const mandou = [], rolou = [], pub = [], breves = [];
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null,
    appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, contains: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), focus() {} });
  const estado = { usuario: { uid: 'u1' }, souMestre: false };
  const window = { GA_esc: escapa, GA_semAcento: semAcento, addEventListener() {}, removeEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null }, GA_Mesa: { estado: () => estado, aoMudar() {} },
    GA_Rolagens: { publicar: e => { e.id = 'k' + pub.length; pub.push(j(e)); return 'ok'; }, emSegredo: () => false,
      rolarEPublicar: (expr, rotulo) => { rolou.push([expr, rotulo]); return { total: dado, detalhe: expr, dados: [] }; } },
    GA_Disparos: { aliados: () => amigos, ajudar: (a, acao, de) => { mandou.push([a.nome, j(acao), de]); return Promise.resolve(''); }, avisoBreve: a => { breves.push(j(a)); } },
    GA_AtaquesAlvo: { opcoes: () => criaturas, alvoDe: () => null, variosDe: () => [], definirVarios() {}, escolher() {}, marcarVarios() {} } };
  window.window = window;
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['condicoes-data.js', 'magias-data.js', 'ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'magias-efeitos-data.js', 'ficha-tormenta.js', 'ficha.js', 'efeitos-area.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', () => 'window.__t = { aoClicar, pmAtual, pvAtual, pvMax, curaDoPoder, custoPmDe, poderesComPm, ajudaDaMagia, avisarEfeitoNovo, cliqueNaListaDeAlvos, mudouNaListaDeAlvos, lista: () => _alvoCfg, res: () => resultados, recado: () => recadoUso }; window.GA_Ficha = {');
    if (a === 'efeitos-area.js') s = s.replace('window.GA_EfeitosArea = {', () => 'window.__lido = () => { lidoDe = "@local"; }; window.GA_EfeitosArea = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.__lido();
  const nasce = x => { window.GA_Ficha.criarEabrir(Object.assign({ atributos: { for: 0, des: 0, con: 1, int: 0, sab: 4, car: 0 } }, x, { magias: (x.magias || []).map(m => { const b = window.GA_MAGIAS.find(y => y.id === m.mid); return Object.assign({ id: 'm-' + m.mid, nome: b.nome, circulo: b.circulo, pm: b.pm, apr: [] }, m); }),
    poderes: (x.poderes || []).map(p => ({ id: 'p-' + p, pid: p, nome: p, grupo: /tormenta|secrecao|antenas|armamento/.test(p) ? 'tormenta' : 'classe', texto: [] })) })); };
  if (outra) nasce(outra);
  nasce(Object.assign({ id: 'a', nome: 'Aria', classes: [{ classe: 'clerigo', nivel: 9 }] }, ficha));
  const t = window.__t, f = window.GA_Ficha.minhasFichas().find(x => x.id === 'a'), g = outra && window.GA_Ficha.minhasFichas().find(x => x.id === outra.id);
  f.pm.outros = 30;
  const botao = d => ({ dataset: d, classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }) });
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => botao(Object.assign({ acao }, d)) } });
  const naLista = q => t.cliqueNaListaDeAlvos({ target: { closest: () => ({ disabled: false, dataset: q.op ? { op: q.op } : {}, hasAttribute: n => !!q[n.replace('data-op-', '')] }) } });
  const escolher = v => t.mudouNaListaDeAlvos({ target: { value: v, hasAttribute: n => n === 'data-op-esc' } });
  const lancar = mid => clicar('gastar-magia', { i: String(f.magias.findIndex(m => m.mid === mid)) });
  const poder = (chave, nome) => clicar('gastar-pm', { pmchave: chave, pmlivro: '1', pmtipo: 'poder', pmnome: nome || 'Cura' });
  return { t, f, g, w: window, E: window.GA_EfeitosArea, mandou, rolou, pub, breves, estado, clicar, naLista, escolher, lancar, poder, lista: t.lista, aviso: mid => (t.res()['magia:m-' + mid] || {}) };
}

// ═══ 1. QUEM É AMIGO ══════════════════════════════════════════════
function disparos({ luta = [], elenco = [], daqui = [] } = {}) {
  const gravou = [];
  let aoMesa = null;
  const el = () => ({ classList: { add() {}, contains: () => false }, style: {}, dataset: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, insertBefore() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {} });
  const window = { GA_esc: escapa, GA_Iniciativa: { combatentes: () => luta }, GA_Tesouro: { elenco: () => elenco }, GA_Ficha: { ehDaqui: id => daqui.includes(id), aoMudar() {} }, GA_FichaData: { PERICIAS: [], ATRIBUTOS: [] }, GA_CONDICOES: { LISTA: [], TIPOS: [] }, GA_Dados: {},
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => ({ ref: p => ({ on() {}, off() {}, set: v => { gravou.push([p, j(v)]); return Promise.resolve(); } }) }) } };
  vm.runInNewContext(ler('disparos.js'), { window, console, Promise, Date, Math, JSON, Object, Number, String, Set, document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: el() },
    setTimeout: () => 0, clearTimeout() {} }, { filename: 'disparos.js' });
  return { D: window.GA_Disparos, gravou, entrar: () => aoMesa({ mesaId: 'm', souMembro: true, escreve: true, usuario: { uid: 'u1', displayName: 'Ana' } }) };
}
test('🤝 os amigos: os da luta e os da campanha, sem repetir; a criatura e a ficha sem dono não entram', () => {
  const jog = (nome, fichaId, uid) => ({ tipo: 'jogador', nome, fichaId, uid });
  const { D } = disparos({ luta: [jog('Bhardo', 'b', 'u2'), { tipo: 'criatura', nome: 'Ogro', criaturaId: 'og' }, jog('Solto', '', ''), jog('Sem dono', 'x', ''), jog('Daqui', 'd', '')],
    elenco: [{ uid: 'u2', fichaId: 'b', nome: 'Bhardo' }, { uid: 'u3', fichaId: 'm', nome: 'Mara' }], daqui: ['d'] });
  assert.deepEqual(j(D.aliados().map(a => a.nome)), ['Bhardo', 'Daqui', 'Mara']);
  assert.deepEqual(j(disparos({ elenco: [{ uid: 'u3', fichaId: 'm', nome: 'Mara' }] }).D.aliados().map(a => a.nome)), ['Mara'], 'fora do combate: a campanha');
});

// ═══ 2. A AJUDA QUE CHEGA ═════════════════════════════════════════
test('🤝 ajudar: vai à caixa do amigo com o nome do personagem; fora da mesa, diz por quê', async () => {
  const d = disparos();
  assert.match(await d.D.ajudar({ uid: 'u2', fichaId: 'b', nome: 'Bhardo' }, { cura: 9 }, 'Aria'), /entre na mesa/);
  d.entrar();
  assert.match(await d.D.ajudar({ uid: '', fichaId: 'b', nome: 'Bhardo' }, { cura: 9 }, 'Aria'), /não achei o dono/);
  assert.equal(await d.D.ajudar({ uid: 'u2', fichaId: 'b', nome: 'Bhardo' }, { cura: 9, curaExpr: '2d8+2', porQue: 'Curar Ferimentos' }, 'Aria'), '');
  const [p, v] = d.gravou.at(-1);
  assert.match(p, /\/disparos\/u2\//);
  assert.deepEqual([v.tipo, v.de, v.deNome, v.fichaId, v.fichaNome, v.acao], ['efeito', 'u1', 'Aria', 'b', 'Bhardo', { cura: 9, curaExpr: '2d8+2', porQue: 'Curar Ferimentos' }]);
});
test('🤝 o aviso diz a cura e os PV temporários juntos', () => {
  const T = disparos().D._efeito.texto;
  assert.equal(T({ cura: 9, curaExpr: '2d8+2' }), '+9 PV de cura (2d8+2)');
  assert.equal(T({ cura: 9, pvTemp: 30 }), '+9 PV de cura e 30 PV temporários');
  assert.equal(T({ pvTemp: 40, efeito: { valor: 4, alcance: 'ataquedano', duracao: 'cena' } }), '40 PV temporários e +4 em ataque e dano (cena)');
});

// ═══ 3. O 🔥 DA MAGIA ═════════════════════════════════════════════
test('💚 a cura num amigo: um clique no nome rola, paga e manda; em você, entra na hora', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'curar-ferimentos' }] } }), pm = h.t.pmAtual(h.f);
  h.lancar('curar-ferimentos');
  assert.deepEqual([h.lista().um, j(h.lista().grupos[0].ops.map(o => o.nome))], [true, ['Você', 'Bhardo', 'Mara']]);
  h.naLista({ op: 'f:b' });
  assert.deepEqual(h.rolou, [['2d8+2', 'Aria · Curar Ferimentos — cura → Bhardo']]);
  assert.deepEqual(h.mandou, [['Bhardo', { porQue: 'Curar Ferimentos', cura: 9, curaExpr: '2d8+2' }, 'Aria']]);
  assert.equal(h.t.pmAtual(h.f), pm - 1);
  h.f.pv.atual = 5;
  h.lancar('curar-ferimentos'); h.naLista({ op: 'eu' });
  assert.deepEqual([h.f.pv.atual, h.mandou.length, h.t.pmAtual(h.f)], [14, 1, pm - 2]);
  //  sem ninguém: rola para todos verem, e paga
  h.lancar('curar-ferimentos'); h.naLista({ sem: true });
  assert.deepEqual([h.rolou.length, h.mandou.length, h.t.pmAtual(h.f)], [3, 1, pm - 3]);
});
test('💚 a cura em grupo rola UMA vez e o total vai a cada um; a ficha deste aparelho recebe na hora', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'sopro-da-salvacao' }] }, outra: { id: 'm', nome: 'Mara', classes: [{ classe: 'guerreiro', nivel: 5 }], pv: { atual: 3 } } });
  h.lancar('sopro-da-salvacao');
  assert.deepEqual(j(h.lista().sel), ['f:b', 'f:m'], 'o cone sai de quem lança: «Você» vem desmarcado');
  h.naLista({ ok: true });
  assert.equal(h.rolou.length, 1);
  assert.deepEqual([h.mandou.map(x => [x[0], x[1].cura]), h.g.pv.atual], [[['Bhardo', 9]], 12]);
});
test('❤ PV temporários de magia não se acumulam (p. 228): fica o maior, em você e na ficha deste aparelho', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'heroismo' }, { mid: 'campo-de-forca' }] }, outra: { id: 'm', nome: 'Mara', classes: [{ classe: 'guerreiro', nivel: 5 }] } });
  h.g.pv.temp = 10;
  h.lancar('heroismo'); h.naLista({ op: 'f:m' });
  assert.equal(h.g.pv.temp, 40);
  assert.equal(Object.values(h.E.ativos())[0].bonus, '+4 em ataque e dano contra o inimigo de maior ND · imune a medo', 'e o bônus entra pelo 🔆');
  h.lancar('heroismo'); h.naLista({ op: 'f:b' });
  assert.deepEqual(h.mandou, [['Bhardo', { porQue: 'Heroísmo', pvTemp: 40 }, 'Aria']]);
  h.f.pv.temp = 50;
  h.lancar('campo-de-forca');
  assert.equal(h.f.pv.temp, 50, 'a pessoal entra direto, e o maior fica');
});
test('🌀 o lado dos inimigos: a condição sem teste vai à fila do mestre; o número da Perdição entra sozinho', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'anular-a-luz' }, { mid: 'perdicao' }] }, criaturas: OGRO });
  h.lancar('anular-a-luz');
  assert.deepEqual([h.lista().grupos.length, j(h.lista().sel)], [2, ['f:b', 'f:m']], 'o inimigo se marca à mão: só os que estão na área');
  h.naLista({ op: 'c:l1' }); h.naLista({ ok: true });
  const ef = Object.values(h.E.ativos())[0];
  assert.deepEqual([ef.bonus, Object.values(ef.alvos).map(a => a.rel).join()], ['+4 na Defesa', 'aliado,aliado'], 'a Defesa é dos aliados: o Ogro não entra no 🔆');
  const fila = h.pub.at(-1);
  assert.deepEqual([fila.atq.k, fila.atq.co, fila.alvo.n], ['mag', 'Enjoado', 'Ogro']);
  h.lancar('perdicao');
  assert.deepEqual(j(h.lista().grupos.map(g => g.rot)), ['Inimigos'], 'a Perdição não ajuda ninguém: aliado não aparece');
  h.naLista({ ok: true });
  const p = Object.values(h.E.ativos()).find(e => e.nome === 'Perdição');
  assert.deepEqual([p.contrario, Object.values(p.alvos).map(a => a.rel + ' ' + a.nome)], ['−1 em ataque e dano', ['inimigo Ogro']]);
});
test('🔮 a escolha que muda a magia: o Manto do Cruzado troca os aliados pelos inimigos', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'manto-do-cruzado' }] }, criaturas: OGRO });
  h.lancar('manto-do-cruzado');
  assert.deepEqual([h.lista().esc.obriga, h.lista().esc.v], [true, '']);
  h.escolher('Trevas');
  assert.deepEqual(j(h.lista().grupos.map(g => g.rot)), ['Inimigos']);
  h.escolher('Luz');
  assert.deepEqual([j(h.lista().grupos.map(g => g.rot)), j(h.lista().sel)], [['Aliados'], ['eu', 'f:b', 'f:m']]);
  assert.equal(h.f.magias[0].esc, 'Luz', 'a escolha fica na magia');
});

// ═══ 4. DE NOVO ═══════════════════════════════════════════════════
test('🔆 lançar de novo nos mesmos renova; em gente a mais, o velho sai também; de outro conjurador, não', () => {
  const h = mesa({ ficha: { magias: [{ mid: 'bencao' }, { mid: 'protecao-divina' }] } });
  const vivos = nome => Object.values(h.E.ativos()).filter(e => e.nome === nome).map(e => e.de + ': ' + Object.values(e.alvos).map(a => a.nome).sort().join(', ')).sort();
  h.E.lancarEm({ nome: 'Proteção Divina', magia: 'Proteção Divina', bonus: '+2 em testes de resistência', duracao: 'cena', de: 'Outro', alvo: { fichaId: 'b', nome: 'Bhardo', uid: 'u2' } });
  h.lancar('protecao-divina'); h.naLista({ op: 'f:b' });
  h.lancar('protecao-divina'); h.naLista({ op: 'f:b' });
  h.lancar('protecao-divina'); h.naLista({ op: 'f:m' });
  assert.deepEqual(vivos('Proteção Divina'), ['Aria: Bhardo', 'Aria: Mara', 'Outro: Bhardo'], 'uma por alvo: a repetida em Bhardo trocou a antiga');
});

// ═══ 5. 💚 OS PODERES QUE CURAM ═══════════════════════════════════
test('💚 a conta de cada poder: os dados por PM e o limite', () => {
  const de = (ficha, chave) => { const h = mesa({ ficha }), c = h.t.curaDoPoder(h.f, chave); return c && [c.max, c.expr(1), c.expr(c.max)]; };
  const pal = (nivel, poderes) => de({ classes: [{ classe: 'paladino', nivel }], poderes }, 'fixa:paladino:Cura pelas Mãos');
  //  Tormenta20 p. 82: 1d8+1 no 2º nível e +1 PM a cada quatro
  assert.deepEqual([pal(2), pal(5), pal(6), pal(10), pal(18)], [[1, '1d8+1', '1d8+1'], [1, '1d8+1', '1d8+1'], [2, '1d8+1', '2d8+2'], [3, '1d8+1', '3d8+3'], [5, '1d8+1', '5d8+5']]);
  assert.deepEqual(pal(6, ['paladino--virtude-paladinesca-compaixao']), [2, '2d6+1', '4d6+2'], 'Compaixão (p. 83): 2d6+1 por PM');
  //  custo variável: até o nível na classe (p. 224); as ervas, até a Sabedoria (p. 51)
  assert.deepEqual(de({ classes: [{ classe: 'bardo', nivel: 5 }], poderes: ['bardo--musica-melodia-curativa'] }, 'poder:p-bardo--musica-melodia-curativa'), [5, '1d6', '5d6']);
  const erva = (sab, poderes) => de({ classes: [{ classe: 'cacador', nivel: 7 }], atributos: { sab }, poderes: ['cacador--ervas-curativas'].concat(poderes || []) }, 'poder:p-cacador--ervas-curativas');
  assert.deepEqual([erva(3), erva(0), erva(3, ['cacador--curandeiro-dos-ermos'])], [[3, '2d6', '6d6'], [1, '2d6', '2d6'], [3, '2d8', '6d8']], 'sem Sabedoria, o custo mínimo continua valendo');
  //  o preço fixo, com os outros poderes da Tormenta (Heróis de Arton p. 83): a cada dois, +1d6+1
  const se = n => de({ poderes: ['secrecao-cicatrizante', 'antenas', 'armamento-aberrante', 'tormenta-x', 'tormenta-y'].slice(0, n) }, 'poder:p-secrecao-cicatrizante');
  assert.deepEqual([se(1), se(3), se(5)], [[1, '2d6+2', '2d6+2'], [1, '3d6+3', '3d6+3'], [1, '4d6+4', '4d6+4']]);
  //  a Aura Restauradora (Tormenta20 p. 132): +1 PV por dado, no poder e na magia
  assert.deepEqual(pal(6, ['aura-restauradora']), [2, '1d8+2', '2d8+4']);
  const h = mesa({ ficha: { poderes: ['aura-restauradora'], magias: [{ mid: 'curar-ferimentos' }] } });
  assert.equal(h.t.ajudaDaMagia(h.f, h.f.magias[0]).cura, '2d8+4');
  //  quem canaliza energia negativa não cura os vivos
  const can = divindade => de({ divindade, poderes: ['clerigo--canalizar-energia-positiva-negativa', 'clerigo--canalizar-poderoso'] }, 'poder:p-clerigo--canalizar-energia-positiva-negativa');
  assert.deepEqual([can('Lena'), can('Tenebra'), can('')], [[9, '1d10', '9d10'], null, [9, '1d10', '9d10']]);
  assert.equal(h.t.curaDoPoder(h.f, 'fixa:clerigo:Magias'), null);
});
test('💚 o poder que só dizia "uma quantidade de PM" ganha o 🔥: o primeiro PM, e a lista pergunta o resto', () => {
  const h = mesa({ ficha: { classes: [{ classe: 'bardo', nivel: 5 }], poderes: ['bardo--musica-melodia-curativa'] } }), k = 'poder:p-bardo--musica-melodia-curativa';
  assert.equal(h.t.custoPmDe(h.f, k, '', 'Criaturas a sua escolha recuperam 1d6 PV.', 'Melodia Curativa', 'poder').s.pm, 1);
  assert.ok(h.t.poderesComPm(h.f).some(x => x.chave === k), 'e entra no painel do turno');
  const pm = h.t.pmAtual(h.f);
  h.poder(k, 'Melodia Curativa');
  const c = h.lista();
  assert.deepEqual([c.titulo, c.um, j(c.sel), c.esc.r, c.esc.o.length, c.esc.o[2]], ['💚 Quem recebe?', false, ['eu', 'f:b', 'f:m'], 'Gastar', 5, '3 PM: 3d6 PV']);
  h.escolher('3 PM: 3d6 PV');
  assert.match(h.lista().nota(), /^Cura 3d6 PV \(em alcance curto\)\./);
  h.naLista({ op: 'f:m' }); h.naLista({ ok: true });
  assert.deepEqual([h.rolou[0][0], h.mandou.map(x => [x[0], x[1].cura]), h.t.pmAtual(h.f)], ['3d6', [['Bhardo', 9]], pm - 3]);
  assert.match(h.t.recado().t, /^💚 Melodia Curativa: 9 PV de cura em você e Bhardo · .* · −3 PM$/);
  //  de novo: a última quantidade fica; com pouco PM, só o que dá para pagar
  h.poder(k, 'Melodia Curativa');
  assert.equal(h.lista().esc.v, '3 PM: 3d6 PV');
  h.naLista({ x: true });
  h.f.pm.atual = 2;
  h.poder(k, 'Melodia Curativa');
  assert.equal(h.lista().esc.o.length, 2);
  h.naLista({ x: true });
  h.f.pm.atual = 0;
  h.poder(k, 'Melodia Curativa');
  assert.equal(h.lista(), null);
  assert.deepEqual([h.t.recado().erro, /faltam PM/.test(h.t.recado().t)], [true, true]);
});
test('💚 o poder de um alvo só: o clique no nome cura; «Só gastar o PM» faz o de antes', () => {
  const h = mesa({ ficha: { classes: [{ classe: 'paladino', nivel: 3 }] } }), k = 'fixa:paladino:Cura pelas Mãos', pm = h.t.pmAtual(h.f);
  h.poder(k, 'Cura pelas Mãos');
  assert.deepEqual([h.lista().um, h.lista().esc], [true, null], 'um PM só neste nível: nada a escolher');
  h.naLista({ op: 'f:b' });
  assert.deepEqual([h.rolou.length, h.mandou.length, h.t.pmAtual(h.f)], [1, 1, pm - 1]);
  h.poder(k, 'Cura pelas Mãos'); h.naLista({ sem: true });
  assert.deepEqual([h.rolou.length, h.mandou.length, h.t.pmAtual(h.f)], [1, 1, pm - 2]);
});

// ═══ 6. 🔆 O AVISO DE QUEM RECEBEU ════════════════════════════════
test('🔆 o bônus do amigo avisa uma vez, com quem lançou; o meu, o velho e o do mestre não avisam', () => {
  const h = mesa({ ficha: {} }), agora = Date.now();
  const poe = (id, x) => h.E.ativos()[id] || h.E.criarDoMapa(id, Object.assign({ nome: 'Bênção', bonus: '+1 em ataque e dano', contra: '−1 em tudo', autor: 'Bhardo', alvos: { f_a: { rel: 'aliado', nome: 'Aria', fichaId: 'a', uid: 'u1' } } }, x));
  poe('owx1', {});
  Object.assign(h.E.ativos().owx1, { criadoEm: agora, autorUid: 'u2' });
  h.t.avisarEfeitoNovo(); h.t.avisarEfeitoNovo();
  assert.deepEqual(h.breves, [{ de: 'Bhardo', nome: 'Bênção', em: 'Aria', texto: '+1 em ataque e dano', ruim: false }]);
  poe('owx2', { nome: 'Perdição', alvos: { f_a: { rel: 'inimigo', nome: 'Aria', fichaId: 'a', uid: 'u1' } } });
  Object.assign(h.E.ativos().owx2, { criadoEm: agora, autorUid: 'u9' });
  poe('owx3', { nome: 'Minha' }); Object.assign(h.E.ativos().owx3, { criadoEm: agora, autorUid: 'u1' });
  poe('owx4', { nome: 'Velha' }); Object.assign(h.E.ativos().owx4, { criadoEm: agora - 600000, autorUid: 'u2' });
  poe('owx5', { nome: 'De outro', alvos: { f_b: { rel: 'aliado', nome: 'Bhardo', fichaId: 'b', uid: 'u2' } } }); Object.assign(h.E.ativos().owx5, { criadoEm: agora, autorUid: 'u2' });
  h.t.avisarEfeitoNovo();
  assert.deepEqual(h.breves.slice(1), [{ de: 'Bhardo', nome: 'Perdição', em: 'Aria', texto: '−1 em tudo', ruim: true }]);
  h.estado.souMestre = true;
  poe('owx6', {}); Object.assign(h.E.ativos().owx6, { criadoEm: agora, autorUid: 'u2' });
  h.t.avisarEfeitoNovo();
  assert.equal(h.breves.length, 2);
});
