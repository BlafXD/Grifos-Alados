// 👥 O PODER QUE VALE PARA OS ALIADOS (12/12/2026, ideia 47). Pedido dele: "o
// Inspiração do bardo poderia selecionar os aliados no Owlbear e aparecer
// automático na ficha deles («O que está me afetando»)".
//
// O que estes testes seguram:
//   1. a tabela (GA_PODERES_GRUPO) só fala de poderes que existem e de
//      lembretes que cabem no pedido do mapa (80 letras);
//   2. ⚔ Usar a Inspiração liga o bônus no bardo; a Marcial e a Resoluta
//      levam o mesmo bônus ao dano e à Defesa dele (Tormenta20 p. 45, Heróis
//      de Arton p. 57) — e só com o poder;
//   3. enquanto o uso vale, 🎯 e 🔆 aparecem: o 🎯 manda ao Owlbear o círculo
//      de 9 m em volta do bardo (ele fora, sem PM, o texto que a ficha dos
//      aliados soma); o 🔆 abre a lista de quem recebe (17/12/2026: e ela abre
//      sozinha depois do «Usar»; a janela inteira ficou em «mais opções»);
//   4. o uso acabou (✕, 🧹): os 🔆 que ele levou saem — só os dele.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const json = v => JSON.parse(JSON.stringify(v));
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const K = 'fixa:bardo:Inspiração';

const AMIGOS = [{ fichaId: 'c1', uid: 'u1', nome: 'Caio' }, { fichaId: 'm1', uid: 'u2', nome: 'Mara' }], OGRO = [{ id: 'l1', nome: 'Ogro', criaturaId: 'og1' }];
function ficha(poderes, nivel, classe, mundo = {}) {
  const pub = [], janelas = [];
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: e => { pub.push(json(e)); return 'ok'; }, emSegredo: () => false,
      rolarEPublicar: expr => ({ total: 7, detalhe: expr, dados: [] }) },
    GA_Disparos: { aliados: () => mundo.amigos || [], ajudar: () => Promise.resolve('') },
    GA_AtaquesAlvo: { opcoes: () => mundo.criaturas || [], alvoDe: () => null, variosDe: () => [], definirVarios() {}, escolher() {}, marcarVarios() {} }, removeEventListener() {} };
  window.window = window;
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, contains: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }), focus() {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js', 'efeitos-area.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { grupoDoPoder, botoesDoGrupo, controleUso, faixaAuto, usarPoder, tirarUso, fimDaCena, fonteAuto, autoDe, autoPericia, autoAtq, pmAtual, aoClicar, defesa, recado: () => recadoUso, cliqueNaListaDeAlvos, lista: () => _alvoCfg }; window.GA_Ficha = {');
    if (a === 'efeitos-area.js') s = s.replace('window.GA_EfeitosArea = {', 'window.__lido = () => { lidoDe = "@local"; }; window.GA_EfeitosArea = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.__lido();
  //  a janela do 🔆 é DOM: aqui fica o que ela recebe
  window.GA_EfeitosArea.abrirCriar = (f, id, ja, pronto) => janelas.push(pronto);
  window.GA_Ficha.criarEabrir({ id: 'b', nome: 'Lira', classes: [{ classe: classe || 'bardo', nivel: nivel || 5 }], atributos: { for: 0, des: 2, con: 1, int: 0, sab: 0, car: 4 },
    auto: { ver: 3 }, poderes: (poderes || []).map(p => typeof p === 'string' ? { id: 'p-' + p, pid: p, nome: p, grupo: 'classe', texto: [] }
      : Object.assign({ id: 'p-' + p.pid, nome: p.pid, grupo: 'distincao', texto: [] }, p)),
    ataques: [{ id: 'a1', nome: 'Florete', pericia: 'luta', dano: '1d6', critico: '18' }] });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0], E = window.GA_EfeitosArea;
  f.pm.outros = 20;
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d), getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }) }) } });
  const naLista = q => t.cliqueNaListaDeAlvos({ target: { closest: () => ({ disabled: false, dataset: q.op ? { op: q.op } : {}, hasAttribute: n => !!q[n.replace('data-op-', '')] }) } });
  return { t, f, E, w: window, pub, janelas, clicar, naLista, lista: t.lista };
}
const soma = l => l.reduce((s, x) => s + x.v, 0);

// ═══ 1. A TABELA ══════════════════════════════════════════════════
test('👥 a tabela fala de poderes que existem, e os lembretes cabem no pedido do mapa', () => {
  const { w } = ficha([]);
  const G = w.GA_PODERES_GRUPO, AUTO = w.GA_PODERES_AUTO, USO = w.GA_PODERES_USO;
  //  os poderes da ficha (a lista que o cartão usa) vêm de poderes-classe-data.js
  const linhas = ler('poderes-classe-data.js');
  assert.ok(Object.keys(G).length >= 1);
  for (const k of Object.keys(G)) {
    assert.ok(AUTO[k] && USO[k], k + ' soma e se usa');
    //  o alcance do livro, o raio da aura ou os adjacentes — um dos três
    assert.equal([['curto', 'médio', 'longo'].includes(G[k].al), G[k].m > 0, !!G[k].adj].filter(Boolean).length, 1, k + ': alcance, raio ou adjacente');
    assert.ok(!G[k].aura || G[k].m > 0, k + ': a aura tem raio');
    assert.ok(!G[k].lembra || G[k].lembra.length <= 80, k + ': o lembrete cabe');
    for (const lado of ['aliados', 'inimigos']) for (const pid of Object.keys(G[k][lado] || {})) {
      assert.ok(linhas.includes('"id":"' + pid + '"'), pid + ' existe');
      assert.ok(G[k][lado][pid].replace(/\{5?B\}/g, '20').length <= 80, pid + ': cabe em 80 letras');
    }
    //  o 'poder:<pid>' das linhas que só valem com outro poder
    for (const ef of AUTO[k]) if (ef.q && ef.q.indexOf('poder:') === 0) assert.ok(linhas.includes('"id":"' + ef.q.slice(6) + '"'), ef.q);
  }
});

// ═══ 2. O BARDO ═══════════════════════════════════════════════════
test('⚔ Inspiração: o uso paga 2 PM e liga o bônus nas perícias; Marcial e Resoluta só com o poder', () => {
  const sem = ficha([]);
  const fo = sem.t.fonteAuto(sem.f, K);
  assert.ok(fo, 'o bardo de 5º nível tem a Inspiração');
  assert.equal(sem.t.botoesDoGrupo(sem.f, fo), '', 'sem usar, nem 🎯 nem 🔆');
  const pm0 = sem.t.pmAtual(sem.f);
  const r = sem.t.usarPoder(sem.f, K);
  assert.deepEqual([r.pm, r.dur, sem.t.pmAtual(sem.f)], [2, 'cena', pm0 - 2]);
  assert.equal(soma(sem.t.autoPericia(sem.f, 'diplomacia').filter(x => x.nome === 'Inspiração')), 1);
  assert.equal(soma(sem.t.autoDe(sem.f, 'defesa').filter(x => x.nome === 'Inspiração')), 0, 'sem a Resoluta, nada na Defesa');
  assert.equal(soma(sem.t.autoAtq(sem.f, sem.f.ataques[0], 'dano').filter(x => x.nome === 'Inspiração')), 0, 'sem a Marcial, nada no dano');
  assert.equal(sem.t.grupoDoPoder(sem.f, fo).ba, '+1 em testes de perícia');

  const com = ficha(['bardo--inspiracao-marcial', 'bardo--inspiracao-resoluta']);
  com.t.usarPoder(com.f, K);
  assert.equal(soma(com.t.autoDe(com.f, 'defesa').filter(x => x.nome === 'Inspiração')), 1, 'Resoluta: o bônus na Defesa');
  assert.equal(soma(com.t.autoAtq(com.f, com.f.ataques[0], 'dano').filter(x => x.nome === 'Inspiração')), 1, 'Marcial: o bônus no dano');
  assert.equal(soma(com.t.autoAtq(com.f, com.f.ataques[0], 'ataque').filter(x => x.nome === 'Inspiração')), 0, 'no teste de ataque, não');
  assert.equal(com.t.grupoDoPoder(com.f, com.t.fonteAuto(com.f, K)).ba, '+1 em testes de perícia · +1 no dano · +1 na Defesa');
  //  as linhas novas nascem desligadas: sem o uso, nada soma (nem com o poder)
  const parado = ficha(['bardo--inspiracao-marcial', 'bardo--inspiracao-resoluta']);
  assert.equal(soma(parado.t.autoDe(parado.f, 'defesa').filter(x => x.nome === 'Inspiração')), 0);
  //  a faixa «⚡ Soma na ficha»: sem o poder, a linha dele nem aparece
  const chips = h => (h.match(/class="fi-auto-item"/g) || []).length;
  assert.equal(chips(sem.t.faixaAuto(sem.f, K)), 1);
  assert.equal(chips(com.t.faixaAuto(com.f, K)), 3);
  assert.match(com.t.faixaAuto(com.f, K), /Só vale com o poder Inspiração Marcial — e vale agora/);
});

test('⚔ os PM a mais sobem o bônus inteiro, e os lembretes (PV/PM temporários, inimigos) vêm com o número do uso', () => {
  const { t, f } = ficha(['bardo--inspiracao-marcial', 'bardo--inspiracao-revigorante', 'bardo--inspiracao-espirituosa', 'bardo--apresentacao-impactante'], 9);
  //  9º nível: +2 PM duas vezes (a cada quatro níveis, Tormenta20 p. 44)
  f.auto.f[K] = Object.assign(f.auto.f[K] || { l: '', e: {} }, { p: { mais: 2 } });
  const r = t.usarPoder(f, K);
  assert.equal(r.pm, 6);
  const g = t.grupoDoPoder(f, t.fonteAuto(f, K));
  assert.equal(g.ba, '+3 em testes de perícia · +3 no dano · 15 PV temporários (à mão) · 3 PM temporários, se é a 1ª Inspiração do combate (à mão)');
  assert.equal(g.bi, 'no próximo ataque ou resistência da cena, rola dois dados e usa o pior');
  assert.equal(g.r, 9, 'alcance curto');
  //  com +1 de bônus, o singular
  const um = ficha(['bardo--inspiracao-espirituosa']);
  um.t.usarPoder(um.f, K);
  assert.match(um.t.grupoDoPoder(um.f, um.t.fonteAuto(um.f, K)).ba, /· 1 PM temporário, se é/);
});

// ═══ 3. 🎯 E 🔆 ═══════════════════════════════════════════════════
test('🎯 o círculo de 9 m em volta do bardo: ele fora, sem PM, o texto que a ficha dos aliados soma', async () => {
  const { t, f, pub, clicar } = ficha(['bardo--inspiracao-marcial', 'bardo--apresentacao-impactante']);
  t.usarPoder(f, K);
  const html = t.controleUso(f, t.fonteAuto(f, K));
  assert.match(html, /data-acao="grupo-mapa" data-k="fixa:bardo:Inspiração" aria-label="Levar Inspiração aos aliados no Owlbear"/);
  assert.match(html, /data-acao="grupo-quem" data-k="fixa:bardo:Inspiração" aria-label="Quem recebe Inspiração"/);
  assert.match(html, /um círculo de 9 m em volta de você/);
  clicar('grupo-mapa', { k: K });
  assert.equal(pub.length, 1);
  assert.deepEqual(pub[0].area, { n: 'Inspiração', q: 'Lira', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', fx: 1, fo: 1,
    ba: '+1 em testes de perícia · +1 no dano', bi: 'no próximo ataque ou resistência da cena, rola dois dados e usa o pior' });
  assert.match(t.recado().t, /^🎯 Inspiração foi para o Owlbear/);
  //  o Owlbear lê: o círculo de 9 m (a esfera) em quem lança, o bardo fora, nada a cobrar nem a rolar
  const L = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  const o = L.areaDoPedido(pub[0].area);
  assert.deepEqual([o.forma, o.m, o.fx, o.fo, o.bonus, o.contra, o.pm, o.du], ['circulo', 9, 1, 1, pub[0].area.ba, pub[0].area.bi, undefined, '']);
  //  e a ficha de quem recebe soma o texto
  const D = ficha([]).w.GA_FichaData;
  assert.deepEqual(json(D.lerEfeito(o.bonus).map(x => [x.alc, x.v])), [['pericias', 1], ['dano', 1]]);
});

test('🔆 a lista de quem recebe: os amigos marcados, o bardo fora, os inimigos só com a Apresentação', () => {
  const a = ficha([], 5, 'bardo', { amigos: AMIGOS, criaturas: OGRO });
  a.t.usarPoder(a.f, K);
  a.clicar('grupo-quem', { k: K });
  const l = a.lista();
  assert.deepEqual([l.titulo, json(l.grupos.map(g => [g.rot, g.ops.map(o => o.nome)])), json(l.sel)], ['👥 Quem recebe?', [['Aliados', ['Caio', 'Mara']]], ['f:c1', 'f:m1']]);
  assert.match(l.nota, /^\+1 em testes de perícia\. Você já tem pelo uso\. Desmarque quem está a mais de 9 m\.$/);
  //  «mais opções»: a janela inteira, preenchida como sempre foi
  l.mais.find(x => x.rot === 'mais opções').fn();
  assert.deepEqual(json(a.janelas), [{ nome: 'Inspiração', magia: '', bonus: '+1 em testes de perícia', contra: '', duracao: '', pm: 0, fora: true,
    marcar: { jog: 'aliado', cri: '' } }]);
  //  confirma: um 🔆 com os dois, que acaba com o uso
  a.naLista({ ok: true });
  const meus = () => Object.values(a.E.ativos()).filter(e => e.nome === 'Inspiração').map(e => [e.bonus, e.de, Object.values(e.alvos).map(x => x.rel + ' ' + x.nome).sort().join(', ')]);
  assert.deepEqual(json(meus()), [['+1 em testes de perícia', 'Lira', 'aliado Caio, aliado Mara']]);
  //  de novo: vem quem está, e a correção TROCA o 🔆 (não soma outro)
  a.clicar('grupo-quem', { k: K });
  a.naLista({ op: 'f:m1' }); a.naLista({ ok: true });
  assert.deepEqual(json(meus()), [['+1 em testes de perícia', 'Lira', 'aliado Caio']]);
  a.clicar('grupo-quem', { k: K });
  assert.deepEqual(json(a.lista().sel), ['f:c1']);
  a.naLista({ sem: true });                  // «Tirar de todos»
  assert.deepEqual(meus(), []);
  const b = ficha(['bardo--apresentacao-impactante'], 5, 'bardo', { amigos: AMIGOS, criaturas: OGRO });
  b.t.usarPoder(b.f, K);
  b.clicar('grupo-quem', { k: K });
  assert.deepEqual([b.lista().grupos.length, json(b.lista().sel)], [2, ['f:c1', 'f:m1', 'c:l1']]);
  b.naLista({ ok: true });
  const ef = Object.values(b.E.ativos())[0];
  assert.deepEqual([ef.contrario, Object.values(ef.alvos).find(x => x.criaturaId === 'og1').rel], ['no próximo ataque ou resistência da cena, rola dois dados e usa o pior', 'inimigo']);
  //  ninguém com ficha na mesa: diz, e não abre
  const s = ficha([]);
  s.t.usarPoder(s.f, K);
  s.clicar('grupo-quem', { k: K });
  assert.equal(s.lista(), null);
  assert.match(s.t.recado().t, /nenhum amigo com ficha ativa/);
  //  sem o uso valendo, o clique não faz nada
  const c = ficha([]);
  c.clicar('grupo-quem', { k: K });
  c.clicar('grupo-mapa', { k: K });
  assert.deepEqual([c.lista(), c.pub.length], [null, 0]);
});

test('👥 só o poder da tabela ganha os botões (a Fúria do bárbaro não)', () => {
  const { t, w } = ficha([]);
  //  um bárbaro na mesma página
  w.GA_Ficha.criarEabrir({ id: 'z', nome: 'Rugo', classes: [{ classe: 'barbaro', nivel: 5 }], atributos: { for: 3 }, auto: { ver: 3 } });
  const f = w.GA_Ficha.minhasFichas().find(x => x.id === 'z');
  f.pm.outros = 20;
  t.usarPoder(f, 'fixa:barbaro:Fúria');
  assert.equal(t.grupoDoPoder(f, t.fonteAuto(f, 'fixa:barbaro:Fúria')), null);
  assert.doesNotMatch(t.controleUso(f, t.fonteAuto(f, 'fixa:barbaro:Fúria')), /grupo-/);
});

test('🌀 as auras (Ladainha de Combate, Transe Dançante) andam com quem usou; a Presença do Bem (adjacentes) vai só pela lista', () => {
  //  o santo (Heróis de Arton p. 38): aura de 9 m, +1 em ataque, dano e Defesa
  const s = ficha([], 5, 'santo'), KL = 'fixa:santo:Ladainha de Combate';
  s.t.usarPoder(s.f, KL);
  const gs = s.t.grupoDoPoder(s.f, s.t.fonteAuto(s.f, KL));
  assert.deepEqual([gs.ba, gs.r], ['+1 no ataque · +1 no dano · +1 na Defesa', 9]);
  assert.match(s.t.controleUso(s.f, s.t.fonteAuto(s.f, KL)), /uma aura de 9 m que anda com você/);
  s.clicar('grupo-mapa', { k: KL });
  assert.deepEqual(s.pub[0].area, { n: 'Ladainha de Combate', q: 'Lira', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', au: 1, fo: 1,
    ba: '+1 no ataque · +1 no dano · +1 na Defesa' }, 'a aura (au), não a de alvo (fx)');
  //  a dançarina de Marah (Deuses de Arton p. 84): a ação a mais é lembrete; o texto longo vai em duas partes
  const KT = 'poder:p-dist-dancarina-transe-dancante';
  const d = ficha([{ pid: 'dist-dancarina-transe-dancante', custo: '3 PM' }]);
  assert.equal(d.t.usarPoder(d.f, KT).pm, 3);
  d.clicar('grupo-mapa', { k: KT });
  assert.deepEqual([d.pub[0].area.au, d.pub[0].area.ba, d.pub[0].area.ba2],
    [1, '+2 em testes de resistência · +2 na Defesa', 'uma ação de movimento a mais por turno (à mão)']);
  //  o pacificador (Deuses de Arton p. 117): adjacente não tem círculo
  const KP = 'poder:p-dist-pacificador-presenca-do-bem';
  const p = ficha([{ pid: 'dist-pacificador-presenca-do-bem', custo: '1 PM' }], 5, 'bardo', { amigos: AMIGOS });
  p.t.usarPoder(p.f, KP);
  const html = p.t.controleUso(p.f, p.t.fonteAuto(p.f, KP));
  assert.doesNotMatch(html, /grupo-mapa/);
  assert.match(html, /data-acao="grupo-quem"/);
  p.clicar('grupo-mapa', { k: KP });
  p.clicar('grupo-quem', { k: KP });
  p.naLista({ ok: true });
  assert.deepEqual([p.pub.length, Object.values(p.E.ativos())[0].bonus], [0, '+2 na Defesa · +2 em testes de resistência · acaba para quem causar dano letal']);
});

// ═══ 4. O FIM ═════════════════════════════════════════════════════
test('⏳ o uso acabou (✕ ou 🧹): os 🔆 que ele levou saem — os de outro bardo e os de outro nome ficam', () => {
  const { t, f, E } = ficha([]);
  const poe = (id, nome, de) => E.criarDoMapa(id, { nome, bonus: '+1 em testes de perícia', autor: de, alvos: {} });
  const encher = () => {
    t.usarPoder(f, K);
    poe('owxaa11', 'Inspiração', 'Lira');                       // pelo mapa
    E.lancarEm({ nome: 'Inspiração', bonus: '+1 em testes de perícia', de: 'Lira', alvo: { fichaId: 'c1', nome: 'Caio' } });   // como a janela grava
    poe('owxbb22', 'Inspiração', 'Outro Bardo');                // outro bardo
    poe('owxcc33', 'Bênção', 'Lira');                           // outra coisa da Lira
    poe('eamzz44', 'Inspiração', 'Lira');                       // o 🔆 feito à mão (ea + a hora: «eam…») não é do uso
    poe('owk9zz', 'Inspiração', 'Lira');                        // a aura do mapa (id ow…) é do uso
  };
  const meus = () => Object.keys(E.ativos()).filter(id => E.ativos()[id].nome === 'Inspiração' && E.ativos()[id].de === 'Lira' && /^(?:eaf|ow)/.test(id));
  encher();
  assert.equal(meus().length, 3, 'os três que o uso levou');
  //  ✕ no botão do uso
  const x = f.auto.f[K].u[0];
  t.tirarUso(f, K, x.t);
  assert.equal(meus().length, 0);
  assert.deepEqual(Object.keys(E.ativos()).sort(), ['eamzz44', 'owxbb22', 'owxcc33']);
  //  🧹 o fim da cena
  encher();
  assert.equal(meus().length, 3);
  t.fimDaCena(f);
  assert.equal(meus().length, 0);
  assert.equal((f.auto.f[K].u || []).length, 0);
});
