// ⚡ Os poderes que somam sozinhos (js/ficha.js + js/poderes-auto-data.js),
// 10/12/2026. Pedido dele: "todos os poderes que aumentem algo possam ser
// automáticos". O que se confere aqui é a CONTA (funções puras da ficha):
// quem liga sozinho, o que cresce com o nível, a armadura que o poder pede,
// a escolha de ataque, e a ficha de antes, que começa desligada.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const INTERNAS = 'defesa, valorPericia, valorAtaque, pvMax, pmMax, rdTotal, cargaMax, deslocamento, ' +
  'penalidadeArmadura, danoComExtras, danoCriticoExpr, margemAtq, multAtq, fontesAuto, autoLigado, ' +
  'gravaAuto, avisoAuto, faixaAuto, etiquetaAuto, autoAntesDeGanhar, partesBreakdown, contaDefesa, contaPv, ' +
  'linhaAutoAtq, valorAuto';
function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const window = { GA_esc: esc, GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { ' + INTERNAS + ' }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
//  Uma ficha com poderes do livro (pelo pid). `nova` = criada depois de
//  10/12/2026 (auto.ver); sem ela, é a ficha de antes.
function ficha(extra, nova) {
  const h = ambiente();
  const base = { id: 'f1', nome: 'Teste', classes: [{ classe: 'guerreiro', nivel: 5 }], atributos: { for: 2, des: 2, con: 2 } };
  if (nova) base.auto = { ver: 1 };
  h.api.criarEabrir(Object.assign(base, extra || {}));
  return { ...h, f: h.api.minhasFichas()[0] };
}
const poder = (pid, nome, mais) => Object.assign({ id: 'p-' + pid, pid, nome, grupo: 'combate' }, mais || {});
const PESADA = { nome: 'Armadura completa', defesa: 10, penalidade: 5, ativo: true, notas: '', aberto: false, pesada: true };

test('ficha NOVA: o que vale sempre nasce ligado (Esquiva: +2 Defesa e +2 Reflexos)', () => {
  const sem = ficha({}, true);
  const com = ficha({ poderes: [poder('esquiva', 'Esquiva')] }, true);
  assert.equal(com.t.defesa(com.f), sem.t.defesa(sem.f) + 2);
  assert.equal(com.t.valorPericia(com.f, 'reflexos'), sem.t.valorPericia(sem.f, 'reflexos') + 2);
  assert.equal(com.t.valorPericia(com.f, 'vontade'), sem.t.valorPericia(sem.f, 'vontade'), 'só Reflexos');
});

test('ficha de ANTES: nada liga sozinho, a faixa pergunta, e «Ligar» passa a somar', () => {
  const { t, f } = ficha({ poderes: [poder('esquiva', 'Esquiva')], defesa: { outros: 2 } });
  const antes = t.defesa(f);
  assert.match(t.avisoAuto(f), /Esquiva/, 'a faixa cita o poder');
  assert.match(t.avisoAuto(f), /Defesa «outros» \+2/, 'e o que está escrito à mão');
  f.auto.ver = 1;                        // o que o «⚡ Ligar os que valem sempre» faz
  assert.equal(t.defesa(f), antes + 2);
  assert.equal(t.avisoAuto(f), '', 'decidido, a faixa some');
});

test('«Deixar desligados» grava tudo desligado e o poder seguinte nasce ligado', () => {
  const { t, f } = ficha({ poderes: [poder('esquiva', 'Esquiva')] });
  const antes = t.defesa(f);
  t.fontesAuto(f).forEach(fo => t.gravaAuto(f, fo));   // o que o botão faz
  f.auto.ver = 1;
  assert.equal(t.defesa(f), antes, 'a Esquiva continua desligada');
  f.poderes.push(poder('encouracado', 'Encouraçado'));
  f.equipDefesa.armadura = Object.assign({}, PESADA);
  const fo = t.fontesAuto(f).find(x => x.nome === 'Encouraçado');
  assert.ok(t.autoLigado(f, fo, 0), 'o Encouraçado entrou depois: ligado');
});

test('o condicional nasce desligado e liga no clique (Ataque Poderoso: −2 ataque, +5 dano corpo a corpo)', () => {
  const atq = [{ id: 'a1', nome: 'Espada longa', pericia: 'luta', dano: '1d8', critico: '19' },
               { id: 'a2', nome: 'Arco curto', pericia: 'pontaria', dano: '1d6', critico: 'x3' }];
  const { t, f } = ficha({ poderes: [poder('ataque-poderoso', 'Ataque Poderoso')], ataques: atq }, true);
  const [esp, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), a0 = t.valorAtaque(f, arco);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8', 'desligado, não mexe');
  const fo = t.fontesAuto(f)[0];
  const st = t.gravaAuto(f, fo);
  st.l = '11';
  assert.equal(t.valorAtaque(f, esp), v0 - 2);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+5');
  assert.equal(t.danoCriticoExpr(esp, 2, f), '2d8+5', 'no crítico o +5 entra uma vez');
  assert.equal(t.valorAtaque(f, arco), a0, 'o arco é à distância: nada');
  assert.equal(t.danoComExtras(arco, f).expr, '1d6');
  assert.match(t.linhaAutoAtq(f, esp), /Ataque Poderoso/);
  assert.equal(t.linhaAutoAtq(f, arco), '');
});

test('a armadura que o poder pede: Encouraçado só com armadura pesada vestida', () => {
  const { t, f } = ficha({ poderes: [poder('encouracado', 'Encouraçado')] }, true);
  const nua = t.defesa(f);
  f.equipDefesa.armadura = Object.assign({}, PESADA);
  assert.equal(t.defesa(f), nua + 10 + 2, 'a armadura +10 e o poder +2');
  f.equipDefesa.armadura.ativo = false;
  assert.equal(t.defesa(f), nua, 'tirada a armadura, o poder para');
  assert.match(t.faixaAuto(f, t.fontesAuto(f)[0].chave), /não vale agora/);
});

test('o que cresce com os poderes que o têm como pré-requisito: Encouraçado +2 por poder (e Encastelado +1 de RD)', () => {
  const pr = (pid, nome, preReq) => poder(pid, nome, { preReq });
  const { t, f } = ficha({ poderes: [poder('encouracado', 'Encouraçado'),
    pr('encastelado', 'Encastelado', 'Encouraçado, 5º nível de personagem'),
    pr('inexpugnavel', 'Inexpugnável', 'Encouraçado, 6º nível de personagem'),
    pr('dist-batalha-guarda-magica', 'Guarda Mágica', 'treinado em Fortitude, Conjurador Encouraçado')] }, true);
  const nua = t.defesa(f);
  f.equipDefesa.armadura = Object.assign({}, PESADA);
  assert.equal(t.defesa(f), nua + 10 + 2 + 2 * 2, 'Encastelado e Inexpugnável: +4; o Conjurador Encouraçado é outro poder');
  assert.equal(t.rdTotal(f).v, 2 + 1, 'Encastelado: RD 2, +1 pelo Inexpugnável (ele mesmo não conta)');
});

test('o que cresce com o nível na classe: a Redução de Dano do bárbaro (2 no 5º, +2 a cada 3, até 10)', () => {
  const { t, f } = ficha({ classes: [{ classe: 'barbaro', nivel: 5 }] }, true);
  const rd = n => { f.classes[0].nivel = n; return t.rdTotal(f).v; };
  assert.deepEqual([4, 5, 7, 8, 11, 14, 17, 20].map(rd), [0, 2, 2, 4, 6, 8, 10, 10]);
  f.reducoes = [{ peca: '', do_: 'geral', valor: '6' }];
  assert.equal(rd(8), 6, 'RD geral: vale a maior linha, como já era');
});

test('o poder de classe conta o nível na classe, e a variante conta como a básica (Poder Mágico)', () => {
  const pm = (classes) => {
    const { t, f } = ficha({ classes, poderes: [poder('arcanista--poder-magico', 'Poder Mágico', { grupo: 'classe', classe: 'arcanista' })] }, true);
    const { t: t2, f: f2 } = ficha({ classes }, true);
    return t.pmMax(f) - t2.pmMax(f2);
  };
  assert.equal(pm([{ classe: 'arcanista', nivel: 4 }, { classe: 'guerreiro', nivel: 3 }]), 4, '+1 por nível de arcanista');
});

test('a escolha de ataque: Golpe Cruel soma na margem SÓ do ataque escolhido', () => {
  const atq = [{ id: 'a1', nome: 'Desarmado', pericia: 'luta', dano: '1d6', critico: '' },
               { id: 'a2', nome: 'Adaga', pericia: 'luta', dano: '1d4', critico: '19' }];
  const { t, f } = ficha({ classes: [{ classe: 'lutador', nivel: 5 }], ataques: atq }, true);
  const fo = t.fontesAuto(f).find(x => x.nome === 'Golpe Cruel');
  assert.ok(fo, 'a habilidade do 5º nível de lutador é fonte');
  assert.equal(t.margemAtq(f, f.ataques[0]), 20, 'sem escolha, não soma em nada');
  t.gravaAuto(f, fo).e.i0 = 'a1';
  assert.equal(t.margemAtq(f, f.ataques[0]), 19, 'o desarmado passa a ameaçar em 19');
  assert.equal(t.margemAtq(f, f.ataques[1]), 19, 'a adaga fica como estava');
});

test('os poderes da Tormenta crescem com os OUTROS poderes da Tormenta (Antenas)', () => {
  const tor = (pid, nome) => poder(pid, nome, { grupo: 'tormenta' });
  const um = ficha({ poderes: [tor('antenas', 'Antenas')] }, true);
  const tres = ficha({ poderes: [tor('antenas', 'Antenas'), tor('anatomia-insana', 'Anatomia Insana'), tor('asas-insetoides', 'Asas Insetoides')] }, true);
  const base = ficha({}, true);
  const ini = h => h.t.valorPericia(h.f, 'iniciativa') - base.t.valorPericia(base.f, 'iniciativa');
  assert.equal(ini(um), 1);
  assert.equal(ini(tres), 2, 'dois outros poderes: +1');
});

test('o ⓘ e a conta por extenso dizem o nome do poder', () => {
  const { t, f } = ficha({ poderes: [poder('esquiva', 'Esquiva')] }, true);
  assert.ok(t.partesBreakdown(f, 'defesa').linhas.some(l => l.rot === '⚡ Esquiva' && l.val === 2));
  assert.ok(t.partesBreakdown(f, 'pericia', 'reflexos').linhas.some(l => l.rot === '⚡ Esquiva'));
  assert.match(t.contaDefesa(f), /⚡ Esquiva \+2/);
});

test('o normalizar guarda o ligado, varre o poder que saiu e não inventa `ver`', () => {
  const { api, f } = ficha({ poderes: [poder('esquiva', 'Esquiva')], auto: { f: {
    'poder:p-esquiva': { l: '1x0', e: { i1: 'reflexos', 3: 'lixo' } },
    'poder:sumiu': { l: '1' },
    'fixa:barbaro:Redução de Dano': { l: '0' } } } });
  assert.equal(f.auto.ver, undefined, 'a ficha de antes continua de antes');
  assert.deepEqual(JSON.parse(JSON.stringify(f.auto.f)), {
    'poder:p-esquiva': { l: '10', e: { i1: 'reflexos' } },
    'fixa:barbaro:Redução de Dano': { l: '0', e: {} } });
  assert.ok(api);
});

test('poder novo numa ficha de antes que não tinha nada a somar: ela vira "de agora"', () => {
  const { t, f } = ficha({});
  t.autoAntesDeGanhar(f);
  assert.equal(f.auto.ver, 2, 'sem nada pendente vira a de agora, que já sabe dos itens (ideia 32)');
  const g = ficha({ poderes: [poder('esquiva', 'Esquiva')] });
  g.t.autoAntesDeGanhar(g.f);
  assert.equal(g.f.auto.ver, undefined, 'com bônus esperando a pergunta, não decide sozinha');
});

test('a tabela: toda chave é poder do livro ou habilidade de classe, e todo alvo é conhecido', () => {
  const { window } = ambiente();
  const T = window.GA_PODERES_AUTO, H = window.GA_HABILIDADES_CLASSE, D = window.GA_FichaData;
  const ALVOS = ['pericia', 'pericias', 'resist', 'ataque', 'dano', 'margem', 'mult', 'defesa', 'pv', 'pm', 'desloc', 'rd', 'carga', 'penArm', 'passo', 'danoDado'];
  const pericias = new Set(D.PERICIAS.map(p => p.chave));
  for (const [k, efs] of Object.entries(T)) {
    if (k.startsWith('fixa:')) {
      const [, c, n] = k.split(':');
      assert.ok((H[c] || []).some(a => a.nome === n), 'habilidade inexistente: ' + k);
    }
    assert.ok(!/[.#$[\]/]/.test(k), 'chave que o banco recusa: ' + k);
    for (const ef of efs) {
      assert.ok(ALVOS.includes(ef.a), k + ': alvo ' + ef.a);
      if (ef.a === 'pericia' && !ef.e) assert.ok(pericias.has(ef.k), k + ': perícia ' + ef.k);
      //  o dano extra é um dado (Vitória da Ordem: +1d8), não um número
      if (ef.a === 'danoDado') assert.match(ef.d, /^\d+d\d+$/, k + ': dado');
      else assert.equal(typeof ef.v, 'number', k);
    }
  }
});
