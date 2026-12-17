// 🎬 OS PODERES «EM FÚRIA» E A MARCA DA PRESA (12/12/2026, ideias 39 e 41).
// Pedido dele: os poderes que só valem em fúria ligam sozinhos com a Fúria;
// a Marca da Presa vale a cena, com o PM a mais trocando o dado.
//
// O que estes testes seguram:
//   1. sem a Fúria, nada do «em fúria» conta; com ela, conta — e só onde o
//      livro diz (arma natural, arremesso atirado);
//   2. a Fúria leva o bônus a mais lugares com a Fúria da Savana (arremesso,
//      Tormenta20 p. 42) e a Rigidez Selvagem (Defesa, Fortitude e RD, Heróis
//      de Arton p. 56), crescendo com o PM a mais, e a RD SOMA com a da classe;
//   3. a Alma de Bronze dá os PV temporários ao entrar (nível + Força, p. 41);
//   4. a Fúria Elemental põe o 1d12 do elemento escolhido onde a fúria vale;
//   5. o que não é número vira lembrete no «afetando agora» e no turno;
//   6. a Marca da Presa: 1 PM e 1d4; com o PM a mais, 1d8, 1d12… (p. 50); o
//      dado só entra com o chip «A presa marcada», que liga ao usar e sai
//      quando a Marca acaba; o Ponto Fraco vem junto (p. 51);
//   7. a versão 4 da tabela, sem derrubar a 3 para a 2.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const json = v => JSON.parse(JSON.stringify(v));   // o que vem do vm é de outro "realm"
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const FURIA = 'fixa:barbaro:Fúria';

function ficha(o) {
  o = o || {};
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: () => 'ok', emSegredo: () => false, rolarEPublicar: expr => ({ total: 7, detalhe: expr, dados: [] }) } };
  window.window = window;
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { inicioDoTurno, usarPoder, tirarUso, fimDaCena, fonteAuto, autoDe, autoPericia, autoAtq, margemAtq, multAtq, passosAutoAtq, extrasDoItemAuto, defesa, rdTotal, deslocamento, valorAtaque, emFuria, lembretesDeFuria, painelFuriaTurno, linhasUsoEmJogo, acoesDeFuria, fazerNaFuria, botoesDeFuria, pvMax, pvAtual, pmAtual, pmMax, controleUso, blocoSituacao, custoDoUso, maisMax, aoClicar, VER_AUTO, recado: () => recadoUso }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir({ id: 'b', nome: 'Korg', classes: [{ classe: o.classe || 'barbaro', nivel: o.nivel || 5 }],
    atributos: Object.assign({ for: 3, des: 1, con: 2, int: 0, sab: 0, car: 0 }, o.atributos || {}),
    auto: { ver: o.ver || 4 }, deslocamento: 9,
    poderes: (o.poderes || []).map(p => ({ id: 'p-' + p, pid: p, nome: p, grupo: /^dist-/.test(p) ? 'distincao' : 'classe', texto: [] })),
    ataques: [{ id: 'a1', nome: 'Garra', pericia: 'luta', dano: '1d6', critico: '' },
      { id: 'a2', nome: 'Machado de Batalha', pericia: 'luta', dano: '1d12', critico: 'x3' },
      { id: 'a3', nome: 'Azagaia', pericia: 'pontaria', dano: '1d6', critico: '' },
      { id: 'a4', nome: 'Arco Longo', pericia: 'pontaria', dano: '1d8', critico: 'x3' }] });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 30;
  const atq = id => f.ataques.find(a => a.id === id);
  const usar = (k, mais) => { if (mais) { f.auto.f[k] = f.auto.f[k] || { l: '', e: {} }; f.auto.f[k].p = { mais }; } return t.usarPoder(f, k); };
  const tirar = k => { const u = (f.auto.f[k].u || []).find(x => x.dur); return t.tirarUso(f, k, u.t, true); };
  return { t, f, w: window, atq, usar, tirar };
}
const soma = l => l.reduce((s, x) => s + x.v, 0);

// ═══ 1. EM FÚRIA ══════════════════════════════════════════════════
test('🎬 em fúria: a Fúria Natural só conta com a Fúria em uso, e só na arma natural', () => {
  const { t, f, atq, usar, tirar } = ficha({ poderes: ['furia-natural'] });
  const garra = atq('a1'), machado = atq('a2');
  assert.equal(t.emFuria(f), false);
  assert.equal(t.margemAtq(f, garra), 20, 'fora da fúria, a margem do livro');
  assert.equal(t.passosAutoAtq(f, garra), 0);
  const r = usar(FURIA);
  assert.ok(!r.erro, r.erro);
  assert.equal(r.pm, 2, 'a Fúria custa 2 PM (Tormenta20 p. 41)');
  assert.equal(t.emFuria(f), true);
  assert.equal(t.margemAtq(f, garra), 19, '+1 na margem da garra');
  assert.equal(t.passosAutoAtq(f, garra), 1, '+1 passo no dano da garra');
  assert.equal(t.margemAtq(f, machado), 20, 'o machado não é arma natural');
  assert.equal(t.passosAutoAtq(f, machado), 0);
  tirar(FURIA);
  assert.equal(t.emFuria(f), false);
  assert.equal(t.margemAtq(f, garra), 20, 'acabou a fúria, acabou o bônus');
});

test('🎬 em fúria: Fúria Bestial (+2 passos e +1 no multiplicador da arma natural) e Arremesso Violento (+1 passo no arremesso)', () => {
  const { t, f, atq, usar } = ficha({ poderes: ['barbaro--furia-bestial', 'barbaro--arremesso-violento'] });
  usar(FURIA);
  assert.equal(t.passosAutoAtq(f, atq('a1')), 2);
  assert.equal(t.multAtq(f, atq('a1')), 3, 'x2 vira x3');
  assert.equal(t.multAtq(f, atq('a2')), 3, 'o machado fica no x3 dele');
  assert.equal(t.passosAutoAtq(f, atq('a3')), 1, 'a azagaia atirada');
  assert.equal(t.passosAutoAtq(f, atq('a4')), 0, 'o arco não é de arremesso');
});

// ═══ 2. A FÚRIA EM MAIS LUGARES ═══════════════════════════════════
test('🎬 Fúria da Savana: +3 m sempre; com a Fúria, o +2 também no arremesso atirado', () => {
  const sem = ficha(), com = ficha({ poderes: ['barbaro--furia-da-savana'] });
  assert.equal(com.t.deslocamento(com.f) - sem.t.deslocamento(sem.f), 3, 'o deslocamento vale sempre');
  const at0 = com.t.valorAtaque(com.f, com.atq('a3')), arco0 = com.t.valorAtaque(com.f, com.atq('a4'));
  const dano0 = soma(com.t.autoAtq(com.f, com.atq('a3'), 'dano'));   // o Instinto Selvagem já soma +1
  com.usar(FURIA);
  assert.equal(com.t.valorAtaque(com.f, com.atq('a3')) - at0, 2, 'a azagaia atirada ganha o +2');
  assert.equal(soma(com.t.autoAtq(com.f, com.atq('a3'), 'dano')) - dano0, 2, 'e no dano');
  assert.equal(com.t.valorAtaque(com.f, com.atq('a4')) - arco0, 0, 'o arco, não');
  //  sem o poder, o arremesso atirado fica de fora (só corpo a corpo)
  const a0 = sem.t.valorAtaque(sem.f, sem.atq('a3'));
  sem.usar(FURIA);
  assert.equal(sem.t.valorAtaque(sem.f, sem.atq('a3')) - a0, 0);
});

test('🎬 Rigidez Selvagem: o bônus da fúria na Defesa, em Fortitude e na RD — que SOMA com a da classe e cresce com o PM a mais', () => {
  const { t, f, usar, tirar, w } = ficha({ nivel: 6, poderes: ['barbaro--rigidez-selvagem'] });
  const def0 = t.defesa(f), fort0 = soma(t.autoPericia(f, 'fortitude')), rd0 = t.rdTotal(f).v;
  assert.equal(rd0, 2, 'a Redução de Dano do bárbaro no 6º nível (Tormenta20 p. 41)');
  usar(FURIA);
  assert.equal(t.defesa(f) - def0, 2);
  assert.equal(soma(t.autoPericia(f, 'fortitude')) - fort0, 2);
  assert.equal(t.rdTotal(f).v, 4, 'RD 2 da classe + 2 da fúria');
  tirar(FURIA);
  assert.equal(t.maisMax(f, t.fonteAuto(f, FURIA)), 1, 'no 6º nível, um PM a mais (a cada cinco níveis)');
  usar(FURIA, 1);
  assert.equal(t.defesa(f) - def0, 3, 'o bônus é +3 com o PM a mais');
  assert.equal(t.rdTotal(f).v, 5);
  //  sem o poder, nada disso
  const s = ficha({ nivel: 6 });
  const d = s.t.defesa(s.f);
  s.usar(FURIA);
  assert.equal(s.t.defesa(s.f), d);
  assert.equal(s.t.rdTotal(s.f).v, 2);
  assert.ok(w.GA_PODERES_AUTO['fixa:barbaro:Redução de Dano'][0].soma, 'a RD da classe tem a marca que soma');
});

// ═══ 3. ALMA DE BRONZE ════════════════════════════════════════════
test('🎬 Alma de Bronze: ao entrar em fúria, PV temporários = nível + Força (o maior vale)', () => {
  const { t, f, usar, tirar } = ficha({ nivel: 5, poderes: ['barbaro--alma-de-bronze'] });
  f.pv.temp = 0;
  const r = usar(FURIA);
  assert.equal(r.pvTemp, 8, '5 + 3');
  assert.equal(f.pv.temp, 8);
  tirar(FURIA);
  f.pv.temp = 12;
  assert.equal(usar(FURIA).pvTemp, undefined, 'já tinha mais: fica o que tinha');
  assert.equal(f.pv.temp, 12);
  //  sem o poder, nada
  const s = ficha();
  s.f.pv.temp = 0;
  s.usar(FURIA);
  assert.equal(s.f.pv.temp, 0);
});

// ═══ 4. FÚRIA ELEMENTAL ═══════════════════════════════════════════
test('🎬 Fúria Elemental: o 1d12 do elemento escolhido, em fúria, onde a fúria vale', () => {
  const { t, f, atq, usar, tirar, w } = ficha({ poderes: ['barbaro--furia-elemental', 'barbaro--furia-da-savana'] });
  const KE = 'poder:p-barbaro--furia-elemental';   // a chave de um poder na ficha é o id dele
  f.auto.f[KE] = { l: '', e: { i0: 'fogo' } };
  const do_ = a => json(t.extrasDoItemAuto(f, atq(a)).map(x => x.dado + ' ' + x.tipo));
  assert.deepEqual(do_('a2'), [], 'fora da fúria, nada');
  usar(FURIA);
  assert.deepEqual(do_('a2'), ['1d12 fogo'], 'o machado em fúria');
  assert.deepEqual(do_('a3'), ['1d12 fogo'], 'a azagaia atirada, com a Savana');
  assert.deepEqual(do_('a4'), [], 'o arco, não');
  tirar(FURIA);
  //  sem a escolha, não soma (e o cartão pergunta qual)
  f.auto.f[KE] = { l: '', e: {} };
  usar(FURIA);
  assert.deepEqual(do_('a2'), []);
  assert.ok(w.GA_PODERES_AUTO['barbaro--furia-elemental'][0].e === 'energia');
});

// ═══ 5. LEMBRETES ═════════════════════════════════════════════════
test('🎬 os lembretes: só em fúria, só dos poderes que a ficha tem, curtos e de poderes que existem', () => {
  const { t, f, usar, w } = ficha({ poderes: ['barbaro--frenesi', 'barbaro--espirito-inquebravel', 'dist-gigante-terremoto-da-furia'] });
  assert.deepEqual(json(t.lembretesDeFuria(f)), []);
  assert.equal(t.painelFuriaTurno(f), '');
  usar(FURIA);
  const l = t.lembretesDeFuria(f);
  assert.equal(l.length, 3);
  assert.ok(l.some(x => /^Frenesi:/.test(x)) && l.some(x => /^Terremoto da Fúria:/.test(x)));
  assert.match(t.painelFuriaTurno(f), /Em fúria/);
  assert.match(t.linhasUsoEmJogo(f).join(''), /em fúria: .*Frenesi/);
  //  a tabela: todo poder existe, todo lembrete cabe numa linha
  const todos = ler('poderes-classe-data.js') + ler('poderes-data.js') + ler('poderes-raca-origem-data.js');
  const E = w.GA_EM_FURIA;
  for (const pid of Object.keys(E.lembra).concat(Object.keys(E.pvTemp))) assert.ok(todos.includes('"id":"' + pid + '"') || todos.includes("id: '" + pid + "'"), pid + ' existe');
  for (const k of Object.keys(E.lembra)) assert.ok(E.lembra[k].length <= 100, k + ' cabe');
  //  as Fúrias que contam
  const U = w.GA_PODERES_USO;
  assert.deepEqual(Object.keys(U).filter(k => U[k].furia).sort(), ['fixa:barbaro:Fúria', 'fixa:machado-de-pedra:Fúria', 'furia-divina']);
});

// ═══ 5b. O LEMBRETE QUE VIRA BOTÃO (16/12/2026, ideia 53) ════════════
//  O que só mexe em PV e PM vira um clique: a conta é da ficha, o momento é
//  do jogador (o crítico, o inimigo a 0 PV, o brado, o começo do turno).
test('🎬 53: Sede Sanguinária, Regeneração Sobrenatural e Recuperação Gutural viram botão na fúria (Heróis de Arton p. 57)', () => {
  const P = ['barbaro--sede-sanguinaria', 'barbaro--regeneracao-sobrenatural', 'barbaro--recuperacao-gutural'];
  const { t, f, usar, w } = ficha({ poderes: P.concat('barbaro--frenesi') });
  //  sem fúria: nem botão nem lembrete
  assert.deepEqual(json(t.acoesDeFuria(f)), []);
  assert.match(t.fazerNaFuria(f, P[0]).erro, /só em fúria/);
  usar(FURIA);
  //  PV cheios: a Regeneração fica no lembrete; os outros dois são botão
  assert.deepEqual(json(t.acoesDeFuria(f).map(x => x.pid)), [P[0], P[2]]);
  const l = t.lembretesDeFuria(f);
  assert.ok(l.some(x => /^Regeneração Sobrenatural:/.test(x)) && l.some(x => /^Frenesi:/.test(x)), 'o resto segue lembrete');
  assert.ok(!l.some(x => /^Sede Sanguinária:|^Recuperação Gutural:/.test(x)), 'quem virou botão sai do lembrete');
  assert.match(t.fazerNaFuria(f, P[1]).erro, /menos da metade/);
  //  menos da metade: a Regeneração vira botão e cura 5 (Cura Acelerada 5)
  const max = t.pvMax(f);
  f.pv.atual = Math.floor(max / 2) - 1;
  assert.deepEqual(json(t.acoesDeFuria(f).map(x => x.pid)), P);
  assert.ok(!t.lembretesDeFuria(f).some(x => /^Regeneração/.test(x)));
  let r = t.fazerNaFuria(f, P[1]);
  assert.equal(t.pvAtual(f), Math.floor(max / 2) + 4);
  assert.match(r.txt, /Regeneração Sobrenatural: \+5 PV/);
  //  Sede Sanguinária: +10 PV e +2 PM, pela cura (não passa do máximo)
  f.pv.atual = max - 3;
  f.pm.atual = t.pmMax(f) - 5;
  r = t.fazerNaFuria(f, P[0]);
  assert.equal(t.pvAtual(f), max, 'só 3 PV cabiam');
  assert.equal(t.pmAtual(f), t.pmMax(f) - 3);
  assert.match(r.txt, /\+3 PV e \+2 PM/);
  //  Recuperação Gutural: metade do nível + Força (5º nível, For 3: 2 + 3 = 5); fica o maior
  f.pv.temp = 0;
  r = t.fazerNaFuria(f, P[2]);
  assert.equal(f.pv.temp, 5);
  assert.match(r.txt, /5 PV temporários/);
  f.pv.temp = 8;
  r = t.fazerNaFuria(f, P[2]);
  assert.equal(f.pv.temp, 8, 'os 8 de antes valem mais');
  assert.match(r.txt, /valem mais/);
  //  ✚ (17/12/2026, D6) a Regeneração cura sozinha no começo do turno, uma vez por turno
  f.pv.atual = Math.floor(max / 2) - 10;
  const pv0 = t.pvAtual(f);
  let ti = t.inicioDoTurno(f, 'r1:fichaX');
  assert.equal(t.pvAtual(f), pv0 + 5, 'começou o turno: +5');
  assert.match(json(ti.fez).join(), /Regeneração Sobrenatural: \+5 PV/);
  ti = t.inicioDoTurno(f, 'r1:fichaX');
  assert.equal(t.pvAtual(f), pv0 + 5, 'o mesmo turno de novo (outro aparelho, a página que reabriu): nada');
  t.inicioDoTurno(f, 'r2:fichaX');
  assert.equal(t.pvAtual(f), pv0 + 10, 'o turno seguinte: +5 de novo');
  f.pv.atual = Math.floor(max / 2) - 10;   // de volta abaixo da metade
  assert.match(t.botoesDeFuria(f), /fi-furia-faz--so[^>]*>✚ Regeneração Sobrenatural: \+5 PV no começo do turno</, 'não é botão: diz que vem');
  assert.ok(!/data-pid="barbaro--regeneracao-sobrenatural"/.test(t.botoesDeFuria(f)));
  //  os botões: no «afetando agora» e no painel do turno (cada um com o seu clique)
  assert.match(t.botoesDeFuria(f), /data-acao="furia-faz" data-pid="barbaro--sede-sanguinaria"/);
  assert.match(t.linhasUsoEmJogo(f).join(''), /fi-efj-furia.*Sede Sanguinária: \+10 PV e \+2 PM/s);
  assert.match(t.painelFuriaTurno(f), /data-acao="turno-furia-faz"/);
  assert.match(t.painelFuriaTurno(f), /Em fúria <em>4<\/em>/, '3 botões e o lembrete do Frenesi');
  //  o clique do «afetando agora»
  f.pv.atual = max - 20;
  const btn = d => ({ dataset: d, classList: { contains: () => false }, closest: () => null, getAttribute: () => null });
  t.aoClicar({ target: { closest: () => btn({ acao: 'furia-faz', pid: P[0] }) } });
  assert.equal(t.pvAtual(f), max - 10);
  //  o lembrete do que só custa PM ganha o 🔥 ao lado (o Frenesi: 2 PM, Tormenta20 p. 42)
  const todosP = ler('poderes-classe-data.js').split('\n');
  const fr = JSON.parse(todosP.find(x => x.includes('"id":"barbaro--frenesi"')).replace(/,\s*$/, ''));
  f.poderes.find(p => p.pid === 'barbaro--frenesi').texto = fr.texto;
  assert.match(t.painelFuriaTurno(f), /<li>Frenesi:[^<]*<button[^>]*data-acao="turno-pm"[^>]*data-pmnome="barbaro--frenesi"[^>]*>🔥 2<\/button><\/li>/s);
  //  fora da fúria, o botão some e o clique só avisa
  t.fimDaCena(f);
  assert.deepEqual(json(t.acoesDeFuria(f)), []);
  assert.equal(t.botoesDeFuria(f), '');
  //  a tabela: o poder existe, tem lembrete (para quando o botão não cabe) e o número está no texto
  const E = w.GA_EM_FURIA, todos = ler('poderes-classe-data.js');
  const texto = pid => JSON.parse(todos.split('\n').find(x => x.includes('"id":"' + pid + '"')).replace(/,\s*$/, ''));
  for (const pid of Object.keys(E.faz)) {
    const p = texto(pid), x = E.faz[pid], s = semAcento(p.texto.join(' '));
    assert.ok(E.lembra[pid], pid + ' tem lembrete');
    assert.equal(p.livro + ' ' + p.pagina, 'herois 57', pid);
    if (x.pv && x.pm) assert.match(s, new RegExp('recupera ' + x.pv + ' pv e ' + x.pm + ' pm'), pid);
    else if (x.pv) assert.match(s, new RegExp('cura acelerada ' + x.pv), pid);
    if (x.abaixo) assert.match(s, /menos da metade de seus pv/, pid);
    if (x.pvTemp) assert.match(s, /pv temporarios igual a metade do seu nivel \+ sua forca/, pid);
    assert.ok(x.quando.length <= 90 && x.nome === p.nome, pid);
  }
});

// ═══ 6. A MARCA DA PRESA ══════════════════════════════════════════
test('🎯 Marca da Presa: 1 PM e 1d4 pela cena; cada PM a mais troca o dado (1d8, 1d12, 2d8, 2d10)', () => {
  const K = 'fixa:cacador:Marca da Presa';
  const { t, f, atq, usar, tirar } = ficha({ classe: 'cacador', nivel: 9 });
  const fo = t.fonteAuto(f, K);
  assert.ok(fo, 'a Marca é uma fonte');
  assert.equal(t.maisMax(f, fo), 2, 'no 9º nível, até +2 PM');
  assert.equal(t.custoDoUso(f, fo, 0), 1);
  assert.equal(t.custoDoUso(f, fo, 2), 3);
  assert.match(t.controleUso(f, fo), /3 PM \(\+1d12\)/, 'a escolha mostra o dado');
  const r = usar(K, 1);
  assert.ok(!r.erro, r.erro);
  assert.equal(r.pm, 2);
  assert.ok(f.situacao.presa, 'o chip «A presa marcada» liga sozinho');
  assert.match(t.blocoSituacao(f), /A presa marcada/, 'o chip aparece para quem tem a Marca');
  assert.deepEqual(json(t.extrasDoItemAuto(f, atq('a4')).map(x => x.dado)), ['1d8'], 'o dado do passo');
  assert.match(t.linhasUsoEmJogo(f).join(''), /\+1d8 no dano contra a presa marcada/);
  //  o chip desligado: a Marca vale, mas este ataque não é na presa
  delete f.situacao.presa;
  assert.deepEqual(json(t.extrasDoItemAuto(f, atq('a4'))), []);
  f.situacao.presa = true;
  //  acabou a Marca: sai o dado e sai o chip
  tirar(K);
  assert.deepEqual(json(t.extrasDoItemAuto(f, atq('a4'))), []);
  assert.ok(!f.situacao.presa, 'o chip sai junto');
  //  no 17º nível, até +4 PM: 2d10
  const g = ficha({ classe: 'cacador', nivel: 17 });
  assert.equal(g.t.maisMax(g.f, g.t.fonteAuto(g.f, K)), 4);
  g.usar(K, 4);
  assert.deepEqual(json(g.t.extrasDoItemAuto(g.f, g.atq('a2')).map(x => x.dado)), ['2d10']);
});

test('🎯 Ponto Fraco: +2 na margem só com a Marca em uso e o chip da presa; o seteiro tem a mesma Marca', () => {
  const K = 'fixa:cacador:Marca da Presa';
  const { t, f, atq, usar } = ficha({ classe: 'cacador', nivel: 3, poderes: ['cacador--ponto-fraco'] });
  const arco = atq('a4');
  assert.equal(t.margemAtq(f, arco), 20);
  f.situacao.presa = true;
  assert.equal(t.margemAtq(f, arco), 20, 'o chip sem a Marca não basta');
  usar(K);
  assert.equal(t.margemAtq(f, arco), 18);
  delete f.situacao.presa;
  assert.equal(t.margemAtq(f, arco), 20, 'outro alvo');
  //  sem a Marca, o chip nem aparece
  const g = ficha();
  assert.doesNotMatch(g.t.blocoSituacao(g.f), /A presa marcada/);
  //  o seteiro (variante do caçador)
  const s = ficha({ classe: 'seteiro', nivel: 5 });
  const KS = 'fixa:seteiro:Marca da Presa';
  assert.ok(s.t.fonteAuto(s.f, KS), 'a do seteiro');
  assert.ok(!s.usar(KS, 1).erro);
  assert.deepEqual(json(s.t.extrasDoItemAuto(s.f, s.atq('a4')).map(x => x.dado)), ['1d8']);
});

// ═══ 7. A VERSÃO ══════════════════════════════════════════════════
test('🎬 versão 4: a ficha da versão 3 fica na 3 (não cai para a 2) e não liga o que é novo', () => {
  const v3 = ficha({ ver: 3, poderes: ['barbaro--furia-da-savana'] });
  assert.equal(v3.t.VER_AUTO, 4);
  assert.equal(v3.f.auto.ver, 3, 'continua 3');
  const v4 = ficha({ ver: 4, poderes: ['barbaro--furia-da-savana'] });
  assert.equal(v4.t.deslocamento(v4.f) - v3.t.deslocamento(v3.f), 3, 'na 3, a Savana nova espera o jogador decidir');
});
