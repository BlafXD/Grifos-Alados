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
  'linhaAutoAtq, valorAuto, cartaoPoder, escolheAuto';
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
  const { api, t, f } = ficha({});
  t.autoAntesDeGanhar(f);
  assert.equal(f.auto.ver, api.VER_AUTO, 'sem nada pendente vira a de agora, que já sabe dos itens (ideia 32) e da revisão (ideia 45)');
  const g = ficha({ poderes: [poder('esquiva', 'Esquiva')] });
  g.t.autoAntesDeGanhar(g.f);
  assert.equal(g.f.auto.ver, undefined, 'com bônus esperando a pergunta, não decide sozinha');
});

test('a tabela: toda chave é poder do livro ou habilidade de classe, e todo alvo é conhecido', () => {
  const { window } = ambiente();
  const T = window.GA_PODERES_AUTO, H = window.GA_HABILIDADES_CLASSE, D = window.GA_FichaData;
  const ALVOS = ['pericia', 'pericias', 'resist', 'ataque', 'dano', 'margem', 'mult', 'defesa', 'pv', 'pm', 'desloc', 'rd', 'carga', 'penArm', 'passo', 'danoDado',
    'cd', 'pmMagia',   // (12/12/2026, ideia 46) a Força da Natureza e o desconto de PM das magias
    'area'];           // (16/12/2026, ideia 48) a Erupção Elemental: o ataque vira área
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
      //  o dano extra é um dado (Vitória da Ordem: +1d8), não um número; ou os
      //  dados da própria arma (`d: 'arma'`, `n` deles: a Erupção Elemental)
      if (ef.a === 'danoDado' && ef.d === 'arma') assert.ok(Number.isInteger(ef.n) && ef.n >= 1 && ef.n <= 10, k + ': quantos dados da arma');
      else if (ef.a === 'danoDado') assert.match(ef.d, /^\d+d\d+$/, k + ': dado');
      else assert.equal(typeof ef.v, 'number', k);
    }
  }
});

//  ── Revisão dos poderes (ideia 45, 11/12/2026): o que a conta errava ──
const dist = (pid, nome, slug, mais) => poder(pid, nome, Object.assign({ grupo: 'distincao', distincao: slug }, mais || {}));
const json = v => JSON.parse(JSON.stringify(v));
const liga = (t, f, nome, l) => { t.gravaAuto(f, t.fontesAuto(f).find(x => x.nome === nome)).l = l; };
//  a ficha de hoje: já conhece a versão da tabela em que cada poder entrou
const VER_HOJE = ambiente().api.VER_AUTO;
const deHoje = extra => ficha(Object.assign({ auto: { ver: VER_HOJE } }, extra));

test('45: Rápido no Gatilho dá +2 em Iniciativa POR poder da distinção, e a marca não conta (Heróis de Arton p. 203)', () => {
  const ini = poderes => { const { t, f } = deHoje({ poderes }); return t.valorPericia(f, 'iniciativa'); };
  const nada = ini([]);
  const rg = dist('dist-pistoleiro-rapido-no-gatilho', 'Rápido no Gatilho', 'pistoleiro');
  assert.equal(ini([rg]) - nada, 2, 'só ele: +2');
  assert.equal(ini([rg, dist('x1', 'Outro', 'pistoleiro'), dist('x2', 'Mais um', 'pistoleiro')]) - nada, 6, 'três poderes: +6 (era +2 fixo)');
  assert.equal(ini([rg, dist('x3', 'A marca', 'pistoleiro', { marca: true })]) - nada, 2, 'a marca não é poder da distinção');
});

test('45: Aquele Papinho dá +1, e +1 por OUTRO poder da distinção (Heróis de Arton p. 213)', () => {
  const val = poderes => { const { t, f } = deHoje({ poderes }); return ['diplomacia', 'enganacao', 'intuicao'].map(k => t.valorPericia(f, k)); };
  const nada = val([]), dif = l => l.map((v, i) => v - nada[i]);
  const ap = dist('dist-vigarista-aquele-papinho', 'Aquele Papinho', 'vigarista');
  assert.deepEqual(dif(val([ap])), [1, 1, 1]);
  assert.deepEqual(dif(val([ap, dist('y1', 'Outro', 'vigarista'), dist('y2', 'Mais um', 'vigarista')])), [3, 3, 3], 'era +1 fixo');
});

test('45: Escaramuça +2 e +1d8; com a Superior, +5 e +1d12 (não +7, nem os dois dados); de armadura pesada, nada (Tormenta20 p. 51)', () => {
  const atq = [{ id: 'a1', nome: 'Espada curta', pericia: 'luta', dano: '1d6', critico: '19' }];
  const cls = { grupo: 'classe', classe: 'cacador' };
  const { t, f } = deHoje({ classes: [{ classe: 'cacador', nivel: 12 }], ataques: atq, poderes: [poder('cacador--escaramuca', 'Escaramuça', cls)] });
  const def0 = t.defesa(f), ref0 = t.valorPericia(f, 'reflexos'), d0 = t.danoComExtras(f.ataques[0], f).expr;
  liga(t, f, 'Escaramuça', '111');
  assert.equal(t.defesa(f) - def0, 2);
  assert.equal(t.valorPericia(f, 'reflexos') - ref0, 2);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, d0 + '+1d8', 'o dado que faltava');
  f.poderes.push(poder('cacador--escaramuca-superior', 'Escaramuça Superior', Object.assign({ preReq: 'Escaramuça, 12º nível de caçador' }, cls)));
  assert.equal(t.defesa(f) - def0, 5, 'os bônus aumentam PARA +5');
  assert.equal(t.valorPericia(f, 'reflexos') - ref0, 5);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, d0 + '+1d12', 'o 1d8 vira 1d12');
  f.equipDefesa.armadura = Object.assign({}, PESADA);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, d0, 'de armadura pesada ela não vale');
  const comArmadura = t.defesa(f);
  liga(t, f, 'Escaramuça', '000');
  assert.equal(t.defesa(f), comArmadura, 'nem na Defesa');
});

test('45: a RD do cavaleiro — Bastião e Especialização em Armadura somam; o Bastião do caminho e o poder Bastião são um só (Tormenta20 p. 54–55)', () => {
  const cls = { grupo: 'classe', classe: 'cavaleiro' };
  const bas = poder('cavaleiro--bastiao', 'Bastião', cls);
  const esp = poder('cavaleiro--especializacao-em-armadura', 'Especialização em Armadura', Object.assign({ preReq: '12º nível de cavaleiro' }, cls));
  const gue = poder('guerreiro--especializacao-em-armadura', 'Especialização em Armadura (guerreiro)', { grupo: 'classe', classe: 'guerreiro' });
  const rd = (poderes, caminho, linha) => {
    const { t, f } = deHoje({ classes: [{ classe: 'cavaleiro', nivel: 12 }], poderes });
    f.equipDefesa.armadura = Object.assign({}, PESADA);
    if (caminho) liga(t, f, 'Caminho do Cavaleiro', '100');
    if (linha) f.reducoes = [{ peca: '', do_: 'geral', valor: String(linha) }];
    return t.rdTotal(f).v;
  };
  assert.equal(rd([bas]), 5);
  assert.equal(rd([esp]), 5);
  assert.equal(rd([bas, esp]), 10, 'cumulativas, pelo texto das duas (valia 5)');
  assert.equal(rd([esp], true), 10, 'o Bastião escolhido no Caminho do Cavaleiro também soma');
  assert.equal(rd([bas, esp], true), 10, 'o poder e o caminho são o mesmo Bastião: não vira 15');
  assert.equal(rd([bas], true), 5);
  assert.equal(rd([bas, gue]), 5, 'a do guerreiro não diz cumulativa: vale a maior');
  assert.equal(rd([bas, esp], false, 12), 12, 'a linha geral maior ganha da soma');
  assert.equal(rd([bas, esp], false, 8), 10);
});

test('45: a Montaria do caminho não soma de novo quando a ficha tem o poder Montaria', () => {
  const mon = poder('cavaleiro--montaria', 'Montaria', { grupo: 'classe', classe: 'cavaleiro' });
  const { t, f } = deHoje({ classes: [{ classe: 'cavaleiro', nivel: 5 }], poderes: [mon] });
  const a0 = t.valorPericia(f, 'adestramento');
  liga(t, f, 'Montaria', '11');
  liga(t, f, 'Caminho do Cavaleiro', '011');
  assert.equal(t.valorPericia(f, 'adestramento') - a0, 5, 'um cavalo, um +5 (eram +10)');
  assert.match(t.faixaAuto(f, 'fixa:cavaleiro:Caminho do Cavaleiro'), /sem o poder Montaria — não vale agora/);
  f.poderes = [];
  assert.equal(t.valorPericia(f, 'adestramento') - a0, 5, 'sem o poder, vale o do caminho');
});

test('45: a tabela — o que faltava e o que sobrava', () => {
  const T = ambiente().window.GA_PODERES_AUTO;
  const tem = (k, a, v) => assert.ok(T[k].some(ef => ef.a === a && ef.v === v), k + ': ' + a + ' ' + v);
  tem('arsenal-das-profundezas', 'mult', 1);            // Tormenta20 p. 132
  tem('polvora-sagrada', 'margem', 1);                  // Guia de Deuses Menores p. 21
  tem('furia-natural', 'passo', 1);                     // Heróis de Arton p. 88
  tem('dist-pistoleiro-rapido-no-gatilho', 'mult', 1);  // contra desprevenidos
  assert.ok(T['raca-orc'].some(ef => ef.a === 'dano' && ef.v === 2 && ef.c), 'Feroz: +4 depois de sofrer dano (o +2 a mais)');
  assert.equal(T['clerigo--egide-da-fe'], undefined, 'a Égide da Fé dá PV temporários, não Defesa');
  assert.equal(T['cacador--escaramuca-superior'], undefined, 'a Superior mora na conta da Escaramuça');
});

test('45: a tabela cresce sem contar duas vezes — na ficha que já decidiu, o poder que entrou depois começa desligado e a faixa pergunta', () => {
  const sarado = poder('lutador--sarado', 'Sarado', { grupo: 'classe', classe: 'lutador' });
  const cls = [{ classe: 'lutador', nivel: 3 }], atributos = { for: 3, des: 2, con: 2 };
  const sem = deHoje({ classes: cls, atributos });
  //  a de ontem (ver 2): ela pode ter o +3 da Força escrito à mão em «outros»
  const { t, f } = ficha({ classes: cls, atributos, poderes: [sarado], auto: { ver: 2 }, pv: { outros: 3 } });
  const pv0 = t.pvMax(f);
  assert.equal(pv0, sem.t.pvMax(sem.f) + 3, 'só o que está à mão: desligado, não dobra');
  const faixa = t.avisoAuto(f, 'poderes');
  assert.match(faixa, /Mais poderes passaram a somar sozinhos/);
  assert.match(faixa, /Sarado/);
  assert.match(faixa, /PV \+3 à mão/, 'e mostra o que está à mão, para o jogador tirar');
  //  «Deixar desligados»: grava o que está, e a ficha passa a ser de hoje
  t.fontesAuto(f).forEach(fo => t.gravaAuto(f, fo));
  f.auto.ver = VER_HOJE;
  assert.equal(t.pvMax(f), pv0, 'ficou desligado');
  assert.equal(t.avisoAuto(f, 'poderes'), '', 'decidido, a faixa some');
  //  «Ligar»: o padrão de hoje vale
  const g = ficha({ classes: cls, atributos, poderes: [sarado], auto: { ver: 2 } });
  const g0 = g.t.pvMax(g.f), fort0 = g.t.valorPericia(g.f, 'fortitude');
  g.f.auto.ver = VER_HOJE;
  assert.equal(g.t.pvMax(g.f), g0 + 3, 'a Força no PV');
  assert.equal(g.t.valorPericia(g.f, 'fortitude'), fort0 + 3, 'e em Fortitude');
  //  na ficha de hoje, nasce ligado; e o que mudou de número também pergunta
  const h = deHoje({ classes: cls, atributos, poderes: [sarado] });
  assert.equal(h.t.pvMax(h.f), sem.t.pvMax(sem.f) + 3);
  const rg = ficha({ poderes: [dist('dist-pistoleiro-rapido-no-gatilho', 'Rápido no Gatilho', 'pistoleiro')], auto: { ver: 2 } });
  assert.match(rg.t.avisoAuto(rg.f, 'poderes'), /Rápido no Gatilho/);
});

test('45: a versão da ficha nova cobre a tabela, e toda chave marcada existe', () => {
  const { api, window } = ambiente();
  const D = window.GA_PODERES_AUTO_DESDE, T = window.GA_PODERES_AUTO;
  assert.equal(api.VER_AUTO, Math.max(2, ...Object.values(D)), 'subiu a marca, suba o VER_AUTO');
  Object.keys(D).forEach(k => assert.ok(T[k], 'marcada e sem efeito: ' + k));
  const n = ficha({ auto: { ver: api.VER_AUTO } });
  assert.equal(n.f.auto.ver, api.VER_AUTO, 'o normalizar (na criação) guarda a versão');
  assert.equal(ficha({ auto: { ver: 99 } }).f.auto.ver, api.VER_AUTO, 'e não inventa uma maior');
});

test('45: o que faltava somar — Estirpe Arcana, Vitalidade das Fadas, Bolsões Insanos, Citadino, Um Minotauro de Bem, Corpo Ideal', () => {
  const dif = (fn, extra) => { const a = deHoje(extra), b = deHoje(Object.assign({}, extra, { poderes: [] })); return fn(a) - fn(b); };
  //  Estirpe Arcana: +2 PM por patamar (Heróis de Arton p. 87)
  const est = [poder('estirpe-arcana', 'Estirpe Arcana', { grupo: 'raca' })];
  assert.deepEqual([1, 5, 11, 17].map(n => dif(h => h.t.pmMax(h.f), { classes: [{ classe: 'arcanista', nivel: n }], poderes: est })), [2, 4, 6, 8]);
  //  Vitalidade das Fadas: o Carisma nos PV e +1 por nível do 2º em diante (p. 91)
  const vit = [poder('vitalidade-das-fadas', 'Vitalidade das Fadas', { grupo: 'raca' })], at = { for: 0, des: 0, con: 0, car: 2 };
  assert.deepEqual([1, 2, 5].map(n => dif(h => h.t.pvMax(h.f), { classes: [{ classe: 'guerreiro', nivel: n }], atributos: at, poderes: vit })), [2, 3, 6]);
  //  Bolsões Insanos: +2 espaços e +1 por OUTRO poder da Tormenta (p. 83)
  const tor = (pid, nome) => poder(pid, nome, { grupo: 'tormenta' });
  assert.equal(dif(h => h.t.cargaMax(h.f), { poderes: [tor('bolsoes-insanos', 'Bolsões Insanos')] }), 2);
  assert.equal(dif(h => h.t.cargaMax(h.f), { poderes: [tor('bolsoes-insanos', 'Bolsões Insanos'), tor('antenas', 'Antenas'), tor('asas-insetoides', 'Asas Insetoides')] }), 4);
  //  Citadino: +2 nas de Carisma, menos Adestramento (p. 86)
  const cit = { poderes: [poder('citadino', 'Citadino', { grupo: 'raca' })] };
  assert.deepEqual(['atuacao', 'diplomacia', 'enganacao', 'intimidacao', 'jogatina', 'adestramento'].map(k => dif(h => h.t.valorPericia(h.f, k), cit)), [2, 2, 2, 2, 2, 0]);
  //  Um Minotauro de Bem: +1, e +1 por OUTRO poder da distinção (p. 209)
  const sen = [dist('dist-senador-um-minotauro-de-bem', 'Um Minotauro de Bem', 'senador'), dist('s1', 'Outro', 'senador')];
  assert.equal(dif(h => h.t.valorPericia(h.f, 'adestramento'), { poderes: sen }), 2);
  //  Corpo Ideal: RD 10 no 20º nível de atleta
  const rdAtleta = n => { const h = deHoje({ classes: [{ classe: 'atleta', nivel: n }] }); return h.t.rdTotal(h.f).v; };
  assert.deepEqual([rdAtleta(19), rdAtleta(20)], [0, 10]);
});

test('45c: Bastião e Montaria saíram da lista de poderes — no livro são as escolhas do Caminho do Cavaleiro (Tormenta20 p. 55)', () => {
  const w = {};
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/poderes-classe-data.js'), 'utf8'), vm.createContext({ window: w, console }));
  const ids = w.GA_PODERES_CLASSE.map(p => p.id);
  assert.ok(ids.includes('cavaleiro--torre-armada'), 'a lista do cavaleiro continua lá');
  assert.ok(!ids.includes('cavaleiro--bastiao') && !ids.includes('cavaleiro--montaria'), 'as duas escolhas não são poder');
  //  a ficha que já tem o cartão continua somando (a tabela ficou), sem dobrar o Caminho, e o cartão diz onde a escolha mora
  const cls = { grupo: 'classe', classe: 'cavaleiro' };
  const bas = poder('cavaleiro--bastiao', 'Bastião', cls);
  const { t: tt, f } = deHoje({ classes: [{ classe: 'cavaleiro', nivel: 6 }], poderes: [bas],
    armadura: { nome: 'Armadura completa', bonus: 10, penalidade: 5, pesada: true } });
  assert.ok(tt.fontesAuto(f).some(x => x.nome === 'Bastião'));
  assert.match(tt.cartaoPoder(f, f.poderes[0], 0, 0, 1), /Saiu da lista de poderes: no livro, o Bastião é uma das duas escolhas do Caminho do Cavaleiro/);
  const outro = deHoje({ poderes: [poder('cavaleiro--torre-armada', 'Torre Armada', cls)] });
  assert.doesNotMatch(outro.t.cartaoPoder(outro.f, outro.f.poderes[0], 0, 0, 1), /Saiu da lista/, 'o aviso é só deles');
});

test('45d (c): Arsenal das Profundezas e Prata da Casa valem só na arma escolhida; a Prata cresce com a distinção', () => {
  const atq = [{ id: 'a1', nome: 'Tridente', pericia: 'luta', dano: '1d8', critico: 'x2' },
               { id: 'a2', nome: 'Espada longa', pericia: 'luta', dano: '1d8', critico: '19' }];
  const { t, f } = deHoje({ ataques: atq, poderes: [poder('arsenal-das-profundezas', 'Arsenal das Profundezas')] });
  const fo = t.fontesAuto(f).find(x => x.nome === 'Arsenal das Profundezas');
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8', 'sem escolha, em nenhuma arma');
  const st = t.gravaAuto(f, fo); st.e.i0 = 'a1'; st.e.i1 = 'a1';
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8+2', 'o tridente: +2 no dano (Tormenta20 p. 132)');
  assert.equal(t.multAtq(f, f.ataques[0]), 3, 'e ×3 no crítico');
  assert.equal(t.danoComExtras(f.ataques[1], f).expr, '1d8', 'a espada fica de fora');
  assert.equal(t.multAtq(f, f.ataques[1]), 2);
  //  escolher no cartão uma vez basta: a outra vazia vai junto; a escolhida fica
  const h2 = deHoje({ ataques: atq, poderes: [poder('arsenal-das-profundezas', 'Arsenal das Profundezas')] });
  const fo2 = h2.t.fontesAuto(h2.f).find(x => x.nome === 'Arsenal das Profundezas');
  assert.deepEqual(json(h2.t.escolheAuto(h2.f, fo2, 0, 'a1').e), { i0: 'a1', i1: 'a1' });
  assert.deepEqual(json(h2.t.escolheAuto(h2.f, fo2, 1, 'a2').e), { i0: 'a1', i1: 'a2' }, 'trocar uma não mexe na outra');
  //  Prata da Casa: +1, e +1 a cada dois OUTROS poderes da distinção (Deuses de Arton p. 110)
  const prata = n => {
    const outros = Array.from({ length: n }, (_, i) => dist('x' + i, 'Outro ' + i, 'armearia'));
    const h = deHoje({ ataques: [{ id: 'a1', nome: 'Pistola', pericia: 'pontaria', dano: '2d6', critico: '19/x3' }],
      poderes: [dist('dist-armearia-prata-da-casa', 'Prata da Casa', 'armearia')].concat(outros) });
    const s = h.t.gravaAuto(h.f, h.t.fontesAuto(h.f).find(x => x.nome === 'Prata da Casa')); s.e.i0 = 'a1'; s.e.i1 = 'a1';
    return h.t.danoComExtras(h.f.ataques[0], h.f).expr;
  };
  assert.deepEqual([0, 1, 2, 4].map(prata), ['2d6+1', '2d6+1', '2d6+2', '2d6+3'], 'era +1 fixo');
});

test('45 (g): o Guardião Celestial não soma +10; Traçar Perfil +1 POR poder da distinção; Transe Dançante +1 a cada dois outros', () => {
  const T = ambiente().window.GA_PODERES_AUTO;
  assert.equal(T['paladino--guardiao-celestial'], undefined, 'o +10 é o bônus de ataque do espírito (Heróis de Arton p. 76)');
  const comDist = (pid, nome, slug, n) => {
    const outros = Array.from({ length: n }, (_, i) => dist('y' + i, 'Outro ' + i, slug));
    const h = deHoje({ poderes: [dist(pid, nome, slug)].concat(outros) });
    const base = { per: h.t.valorPericia(h.f, 'atletismo'), def: h.t.defesa(h.f), ref: h.t.valorPericia(h.f, 'reflexos') };
    liga(h.t, h.f, nome, '11');
    return { per: h.t.valorPericia(h.f, 'atletismo') - base.per, def: h.t.defesa(h.f) - base.def, ref: h.t.valorPericia(h.f, 'reflexos') - base.ref };
  };
  //  Traçar Perfil (Deuses de Arton p. 86): ele mesmo conta
  assert.deepEqual([0, 2].map(n => comDist('dist-detetive-tracar-perfil', 'Traçar Perfil', 'detetive', n).per), [1, 3]);
  //  Transe Dançante (Deuses de Arton p. 84): +2, e +1 a cada dois OUTROS
  assert.deepEqual([0, 2, 4].map(n => comDist('dist-dancarina-transe-dancante', 'Transe Dançante', 'dancarina', n).def), [2, 3, 4]);
  assert.equal(comDist('dist-dancarina-transe-dancante', 'Transe Dançante', 'dancarina', 2).ref, 3, 'e nos testes de resistência');
});

test('45d: o normalizar guarda o N do ×N (de 0 a 20) e o turno em que contou', () => {
  const sg = poder('sanguinario', 'Sanguinário'), ea = poder('estudar-o-adversario', 'Estudar o Adversário'), sq = poder('sequencia-de-golpes', 'Sequência de Golpes');
  const { f } = deHoje({ poderes: [sg, ea, sq], auto: { ver: VER_HOJE, f: {
    'poder:p-sanguinario': { l: '1', n: 99, nk: '3:1:a' },
    'poder:p-estudar-o-adversario': { l: '1', n: 'muito', nk: '3:1:a' },
    'poder:p-sequencia-de-golpes': { l: '11', n: 0 } } } });
  assert.equal(f.auto.f['poder:p-sanguinario'].n, 20);
  assert.equal(f.auto.f['poder:p-sanguinario'].nk, '3:1:a');
  assert.equal(f.auto.f['poder:p-estudar-o-adversario'].n, undefined, 'o que não é número sai');
  assert.equal(f.auto.f['poder:p-estudar-o-adversario'].nk, undefined, 'e o turno sem N também');
  assert.equal(f.auto.f['poder:p-sequencia-de-golpes'].n, 0);
});
