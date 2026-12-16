// ⚔ Usar o poder no ataque (js/ficha.js + js/poderes-auto-data.js), ideia 35,
// 10/12/2026. Pedido dele: o poder que se usa num ataque ganha um ⚔ Usar que
// paga o PM na hora (o ↩ devolve), vale no PRÓXIMO ataque em que cabe — o
// teste e o dano dele — e some sozinho. O que se confere aqui é a CONTA e o
// estado (funções puras da ficha), com uma rolagem de mentira.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const INTERNAS = 'valorAtaque, danoComExtras, danoCriticoExpr, margemAtq, fontesAuto, gravaAuto, linhaAutoAtq, ' +
  'usarPoder, tirarUso, usoPrende, usoAntesDoAtaque, usoDaLinhaPm, rolarAtaqueFicha, rolarDanoFicha, ' +
  'controleUso, blocoUsar, faixaAuto, etiquetaAuto, pmAtual, maisMax, custoDoUso, prefUso, limpaUsos, ' +
  'seloPm, custoPmDe, recadoDoUso, linhaRecadoUso';
function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const window = { GA_esc: esc, GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 } };
  //  gastar PM repinta o 🌡 clima da tela (pintarClima): um elemento de mentira basta
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => true,
    insertAdjacentHTML() {}, classList: { toggle() {}, add() {}, remove() {} } });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: el, createElement: el,
    body: { appendChild() {} }, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { ' + INTERNAS + ' }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  //  a rolagem de mentira: guarda a expressão, sempre tira 10
  const rolados = [];
  window.GA_Rolagens = { rolarEPublicar: (expr, rot) => { rolados.push(expr); return { total: 10, detalhe: expr, dados: [] }; } };
  return { api: window.GA_Ficha, t: window.__t, window, rolados };
}
//  O poder como a ficha guarda: o texto vem junto (é dele que o custo em PM
//  é lido, como no 🔥 do cartão). Aqui, uma frase nossa com o preço.
const PRECO = { 'bucaneiro--touche': 2, 'dist-cav-khalmyr-vitoria-da-ordem': 2 };
const poder = (pid, nome) => ({ id: 'p-' + pid, pid, nome, grupo: 'combate',
  texto: [PRECO[pid] ? 'No ataque, você pode gastar ' + PRECO[pid] + ' PM para o efeito.' : 'Sem custo.'] });
const ESPADA = { id: 'a1', nome: 'Espada longa', pericia: 'luta', dano: '1d8+3', critico: '19' };
const MACHADO = { id: 'a2', nome: 'Machadinha', pericia: 'luta', dano: '1d6+3', critico: 'x3' };
const ARCO = { id: 'a3', nome: 'Arco curto', pericia: 'pontaria', dano: '1d6', critico: 'x3' };
//  Um guerreiro 9 (o Ataque Especial já vem pela classe) com os poderes pedidos
function ficha(poderes, extra) {
  const h = ambiente();
  h.api.criarEabrir(Object.assign({ id: 'f1', nome: 'Teste', classes: [{ classe: 'guerreiro', nivel: 9 }],
    atributos: { for: 3, des: 2, con: 2, sab: 3 }, auto: { ver: 2 }, poderes: poderes || [],
    ataques: [ESPADA, MACHADO, ARCO].map(a => Object.assign({}, a)) }, extra || {}));
  return { ...h, f: h.api.minhasFichas()[0] };
}
const usos = (f, k) => ((f.auto.f[k] || {}).u || []);

test('Ataque Poderoso: o ⚔ vale no próximo ataque corpo a corpo (não no arco), prende nele e sai no ataque novo', () => {
  const { t, f, rolados } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  const [esp, mac, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), m0 = t.valorAtaque(f, mac), a0 = t.valorAtaque(f, arco);
  assert.deepEqual(JSON.parse(JSON.stringify(t.usarPoder(f, 'poder:p-ataque-poderoso'))), { pm: 0, nome: 'Ataque Poderoso' });
  assert.equal(t.valorAtaque(f, esp), v0 - 2, 'pronto: todo corpo a corpo mostra o −2');
  assert.equal(t.valorAtaque(f, mac), m0 - 2);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+5');
  assert.equal(t.valorAtaque(f, arco), a0, 'o arco não é corpo a corpo');
  assert.match(t.linhaAutoAtq(f, esp), /⚔ <strong>Ataque Poderoso<\/strong>.*pronto para o próximo ataque/);
  assert.equal(t.linhaAutoAtq(f, arco), '');

  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(rolados.pop(), '1d20' + (v0 - 2 >= 0 ? '+' : '') + (v0 - 2), 'o teste rolado levou o −2');
  assert.equal(usos(f, 'poder:p-ataque-poderoso')[0].atq, 'a1', 'prendeu na espada');
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+5', 'o dano DESTE ataque leva o +5');
  assert.equal(t.valorAtaque(f, esp), v0, 'o botão de ataque volta: o próximo ataque é outro');
  assert.equal(t.valorAtaque(f, mac), m0, 'e a machadinha também');
  assert.equal(t.danoComExtras(mac, f).expr, '1d6+3');
  assert.match(t.linhaAutoAtq(f, esp), /neste ataque/);

  t.rolarDanoFicha(f, 0, false, 'dano:0');
  assert.equal(rolados.pop(), '1d8+3+5');
  t.rolarDanoFicha(f, 0, true, 'crit:0');
  assert.equal(rolados.pop(), '2d8+3+5', 'o crítico depois do dano também leva (o mestre disse que era crítico)');

  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(rolados.pop(), '1d20' + (v0 >= 0 ? '+' : '') + v0, 'o ataque novo com a espada sai sem o poder');
  assert.equal(usos(f, 'poder:p-ataque-poderoso').length, 0);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3');
});

test('dois ataques antes dos danos (Estilo de Duas Armas): cada dano fica com o seu uso', () => {
  const { t, f, rolados } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  const [esp, mac] = f.ataques;
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(t.usarPoder(f, 'poder:p-ataque-poderoso').erro, undefined, 'de novo para o segundo ataque');
  assert.match(t.usarPoder(f, 'poder:p-ataque-poderoso').erro, /já está pronto/, 'mas um pronto por vez');
  t.rolarAtaqueFicha(f, 1, 'atq:1');
  assert.deepEqual(JSON.parse(JSON.stringify(usos(f, 'poder:p-ataque-poderoso').map(x => x.atq))), ['a1', 'a2']);
  t.rolarDanoFicha(f, 0, false, 'dano:0');
  assert.equal(rolados.pop(), '1d8+3+5');
  t.rolarDanoFicha(f, 1, false, 'dano:1');
  assert.equal(rolados.pop(), '1d6+3+5');
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+5');
  assert.equal(t.danoComExtras(mac, f).expr, '1d6+3+5');
});

test('o dano rolado sem o ataque também prende (o mestre deu o acerto)', () => {
  const { t, f, rolados } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  t.rolarDanoFicha(f, 1, false, 'dano:1');
  assert.equal(rolados.pop(), '1d6+3+5');
  assert.equal(usos(f, 'poder:p-ataque-poderoso')[0].atq, 'a2');
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8+3', 'não vale mais na espada');
});

test('Touché: paga 2 PM na hora, soma +5 na margem e um passo; o ✕ do pronto devolve os PM', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché')]);
  const esp = f.ataques[0], pm0 = t.pmAtual(f);
  const r = t.usarPoder(f, 'poder:p-bucaneiro--touche');
  assert.equal(r.pm, 2);
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.equal(f.pmLog[0].quanto, 2);
  assert.equal(f.pmLog[0].de, 'Touché');
  assert.equal(f.pmLog[0].tipo, 'poder');
  assert.equal(usos(f, 'poder:p-bucaneiro--touche')[0].t, f.pmLog[0].quando, 'o uso lembra a linha do PM');
  assert.equal(t.margemAtq(f, esp), 14, '19 − 5');
  assert.equal(t.danoComExtras(esp, f).expr, '1d10+3', 'o d8 anda um passo (Tabela 3-2)');
  assert.equal(t.margemAtq(f, f.ataques[2]), 20, 'o arco não');
  const x = usos(f, 'poder:p-bucaneiro--touche')[0];
  const d = t.tirarUso(f, 'poder:p-bucaneiro--touche', x.t);
  assert.equal(d.devolveu, 2);
  assert.equal(t.pmAtual(f), pm0, 'os PM voltaram');
  assert.equal(f.pmLog.length, 0, 'e a linha saiu');
  assert.equal(t.margemAtq(f, esp), 19);
});

test('sem PM bastante: avisa e não usa (nem gasta)', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché')]);
  f.pm.atual = 1;
  const r = t.usarPoder(f, 'poder:p-bucaneiro--touche');
  assert.match(r.erro, /faltam PM: Touché custa 2 e você tem 1/);
  assert.equal(t.pmAtual(f), 1);
  assert.equal(usos(f, 'poder:p-bucaneiro--touche').length, 0);
  assert.match(t.blocoUsar(f), /fi-usar-btn--cara/, 'o botão aparece apagado');
});

test('o ✕ do uso que JÁ serviu não devolve PM (só sai do dano)', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché')]);
  const pm0 = t.pmAtual(f);
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  const x = usos(f, 'poder:p-bucaneiro--touche')[0];
  assert.equal(x.atq, 'a1');
  assert.equal(t.tirarUso(f, 'poder:p-bucaneiro--touche', x.t).devolveu, 0);
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8+3');
});

test('o ↩ do «Gastos de PM» numa linha de ⚔ desfaz o uso; sem a linha, o ✕ não devolve às cegas', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché')]);
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  assert.equal(t.usoDaLinhaPm(f, f.pmLog[0]), true);
  assert.equal(usos(f, 'poder:p-bucaneiro--touche').length, 0);
  //  a linha já devolvida pelo ↩ (ou caída do fim da lista): o ✕ só tira o uso
  const pm1 = t.pmAtual(f);
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  f.pmLog = [];
  const r = t.tirarUso(f, 'poder:p-bucaneiro--touche', usos(f, 'poder:p-bucaneiro--touche')[0].t);
  assert.equal(r.devolveu, 0);
  assert.equal(r.semLinha, true);
  assert.equal(t.pmAtual(f), pm1 - 2, 'nada voltou: devolver às cegas daria PM duas vezes');
});

test('Ataque Especial: PM a mais pelo nível de guerreiro e o bônus no ataque, no dano ou metade em cada', () => {
  const { t, f } = ficha();
  const k = 'fixa:guerreiro:Ataque Especial', esp = f.ataques[0];
  const fo = t.fontesAuto(f).find(x => x.chave === k);
  assert.equal(t.maisMax(f, fo), 2, '9º nível: +4, +8 e +12 (1, 2 ou 3 PM)');
  assert.deepEqual([0, 1, 2].map(n => t.custoDoUso(f, fo, n)), [1, 2, 3]);
  const v0 = t.valorAtaque(f, esp), pm0 = t.pmAtual(f);
  //  o padrão: 1 PM, +4 no ataque
  t.usarPoder(f, k);
  assert.equal(t.valorAtaque(f, esp), v0 + 4);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3');
  t.tirarUso(f, k, usos(f, k)[0].t);
  //  3 PM, metade em cada: +6 e +6 (o livro: +20 vira +10 e +10)
  f.auto.f[k].p = { mais: 2, onde: 'ambos' };
  t.usarPoder(f, k);
  assert.equal(t.pmAtual(f), pm0 - 3);
  assert.equal(f.pmLog[0].de, 'Ataque Especial (+2 PM)');
  assert.equal(f.pmLog[0].tipo, 'habilidade');
  assert.equal(t.valorAtaque(f, esp), v0 + 6);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+6');
  t.tirarUso(f, k, usos(f, k)[0].t);
  //  só no dano: o ataque não muda
  f.auto.f[k].p = { mais: 1, onde: 'dano' };
  t.usarPoder(f, k);
  assert.equal(t.valorAtaque(f, esp), v0);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+8');
  assert.match(t.controleUso(f, fo), /data-usar-mais[\s\S]*3 PM \(\+12\)/, 'a escolha de PM diz o bônus');
  assert.match(t.controleUso(f, fo), /data-usar-onde[\s\S]*metade em cada/);
});

test('Ataque Especial no 4º nível: os PM a mais escolhidos antes não passam do que cabe', () => {
  const { t, f } = ficha(null, { classes: [{ classe: 'guerreiro', nivel: 4 }] });
  const k = 'fixa:guerreiro:Ataque Especial', fo = t.fontesAuto(f).find(x => x.chave === k);
  f.auto.f[k] = { l: '', e: {}, p: { mais: 2 } };
  assert.equal(t.maisMax(f, fo), 0);
  assert.equal(t.prefUso(f, fo).mais, 0);
  assert.equal(t.usarPoder(f, k).pm, 1);
  assert.doesNotMatch(t.controleUso(f, fo), /data-usar-mais/, 'sem PM a mais, sem a escolha');
});

test('Vitória da Ordem: a Sabedoria no ataque e +1d8 no dano, que não multiplica no crítico', () => {
  const { t, f } = ficha([poder('dist-cav-khalmyr-vitoria-da-ordem', 'Vitória da Ordem')]);
  const esp = f.ataques[0], v0 = t.valorAtaque(f, esp), arco0 = t.valorAtaque(f, f.ataques[2]);
  t.usarPoder(f, 'poder:p-dist-cav-khalmyr-vitoria-da-ordem');
  assert.equal(t.valorAtaque(f, esp), v0 + 3, 'Sabedoria 3');
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+1d8');
  assert.equal(t.danoCriticoExpr(esp, 2, f), '2d8+3+1d8', 'só os dados da arma dobram');
  assert.equal(t.valorAtaque(f, f.ataques[2]), arco0, 'o arco não');
  assert.doesNotMatch(t.danoComExtras(f.ataques[2], f).expr, /1d8/);
});

test('Liturgia Marcial (sem PM): só o próximo ataque corpo a corpo', () => {
  const { t, f } = ficha([poder('clerigo--liturgia-marcial', 'Liturgia Marcial')]);
  const pm0 = t.pmAtual(f), a0 = t.valorAtaque(f, f.ataques[2]);
  assert.equal(t.usarPoder(f, 'poder:p-clerigo--liturgia-marcial').pm, 0);
  assert.equal(t.pmAtual(f), pm0);
  t.rolarAtaqueFicha(f, 2, 'atq:2');
  assert.equal(usos(f, 'poder:p-clerigo--liturgia-marcial')[0].atq, undefined, 'o arco não usa: continua pronto');
  assert.equal(t.valorAtaque(f, f.ataques[2]), a0);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(usos(f, 'poder:p-clerigo--liturgia-marcial')[0].atq, 'a1');
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8+3+2');
});

test('o interruptor ⚡ não apaga o uso, e o uso não liga o interruptor', () => {
  const { t, f } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  assert.equal(f.auto.f['poder:p-ataque-poderoso'].l, '', 'o padrão continua o padrão');
  const fo = t.fontesAuto(f)[0];
  t.gravaAuto(f, fo);
  assert.equal(usos(f, 'poder:p-ataque-poderoso').length, 1, 'gravar o interruptor guarda o uso');
  assert.match(t.etiquetaAuto(f, 'poder:p-ataque-poderoso'), /⚔ pronto/);
  assert.match(t.faixaAuto(f, 'poder:p-ataque-poderoso'), /data-acao="usar-tira"[\s\S]*aria-pressed="true"/, 'o cartão do poder tem o ⚔ aceso');
});

test('o normalizar guarda o uso e a escolha, e joga fora o lixo', () => {
  const { f, t } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')], { auto: { ver: 2, f: {
    'poder:p-ataque-poderoso': { l: '', e: {}, p: { mais: 3, onde: 'lixo' },
      u: { 0: { t: 5, pm: 2, atq: 'a1', onde: 'dano', extra: 'x' }, 1: { t: 'x' }, 2: null } } } } });
  assert.deepEqual(JSON.parse(JSON.stringify(f.auto.f['poder:p-ataque-poderoso'])),
    { l: '', e: {}, u: [{ t: 5, pm: 2, onde: 'dano', atq: 'a1' }], p: { mais: 3 } });
  //  12 desde a 35b: os presos de cada arma do turno contam
  assert.equal(t.limpaUsos(Array.from({ length: 20 }, (_, i) => ({ t: i, pm: 0 }))).length, 12, 'no máximo 12');
});

test('a faixa ⚔ do cartão Ataques: um botão por poder que se usa, aceso enquanto pronto', () => {
  const { t, f } = ficha([poder('ataque-poderoso', 'Ataque Poderoso'), poder('bucaneiro--touche', 'Touché'), poder('esquiva', 'Esquiva')]);
  const b = t.blocoUsar(f);
  assert.match(b, /⚔ Ataque Poderoso</);
  assert.match(b, /⚔ Touché · 2 PM/);
  assert.match(b, /⚔ Ataque Especial · 1 PM/);
  assert.doesNotMatch(b, /Esquiva/, 'o poder que não se usa não entra');
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  assert.match(t.blocoUsar(f), /data-acao="usar-tira" data-k="poder:p-bucaneiro--touche"[^>]*aria-pressed="true"[^>]*>⚔ Touché · 2 PM ✓/);
});

test('a tabela do ⚔ Usar: toda chave tem efeito em GA_PODERES_AUTO e o que divide tem ataque e dano', () => {
  const { window } = ambiente();
  const U = window.GA_PODERES_USO, T = window.GA_PODERES_AUTO;
  assert.ok(Object.keys(U).length >= 6);
  for (const [k, u] of Object.entries(U)) {
    //  🔨 (ideia 38) o poder montado (o Golpe Pessoal) tira os efeitos de GA_MONTAGENS
    assert.ok((Array.isArray(T[k]) && T[k].length) || (u.monta && (window.GA_MONTAGENS || {})[k] && window.GA_MONTAGENS[k].opcoes.length), k + ' sem efeito');
    assert.ok(['ataque', 'turno', 'cena'].includes(u.q), k + ': quando ' + u.q);
    //  ⏱ (35b) o de turno diz até quando; o atalho «todo o turno» é só do de ataque
    if (u.q === 'turno') assert.ok(['turno', 'proximo', 'fimProximo'].includes(u.fim), k + ': fim ' + u.fim);
    if (u.q === 'ataque' && u.fim) assert.equal(u.fim, 'turno', k + ': fim do de ataque');
    if (u.turno) assert.equal(u.q, 'ataque', k + ': «todo o turno» num poder de turno');
    //  🎬 (35c) o PM a mais sem contador tem teto fixo ou o limite de PM por uso;
    //  (ideia 41) ou soma um número, ou troca o dado (os `passos` da Marca da Presa)
    if (u.mais) assert.ok((u.mais.v > 0 || T[k].some(e => Array.isArray(e.passos) && e.passos.length > 1)) &&
      (u.mais.x ? !u.mais.cada || u.mais.cada > 0 : u.mais.max != null || u.mais.pm > 0), k + ': mais');
    if (u.q === 'cena') assert.equal(u.fim, undefined, k + ': a cena não tem «fim» de turno');
    if (u.divide) assert.equal(T[k].map(e => e.a).sort().join(','), 'ataque,dano', k + ': divide');
    //  (o montado nasce desligado na própria ficha: efsMontados põe o c em todos)
    if (!u.monta) assert.ok(T[k].some(e => e.c), k + ': o efeito de usar é condicional (nasce desligado)');
  }
});

test('o selo do cabeçalho do poder que se usa num ataque USA (⚔), e o 🔥 Gastar sai do cartão', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché'), poder('ataque-poderoso', 'Ataque Poderoso')]);
  const k = 'poder:p-bucaneiro--touche';
  //  o selo: o ⚔ com o preço, e não o 🔥 que só pagaria
  const selo = t.seloPm(f, k, 2, 'Touché', 'poder');
  assert.match(selo, /data-acao="usar-poder"/);
  assert.match(selo, />⚔ 2 PM</);
  assert.doesNotMatch(selo, /gastar-pm/);
  //  a caixa de custo continua (o custo da mesa), sem o 🔥 Gastar
  const caixa = t.custoPmDe(f, k, '', 'No ataque, você pode gastar 2 PM para o efeito.', 'Touché', 'poder').caixa;
  assert.match(caixa, /data-pmcusto="poder:p-bucaneiro--touche"/);
  assert.doesNotMatch(caixa, /gastar-pm/);
  assert.match(caixa, /quem cobra é o ⚔ Usar/);
  //  pronto: o selo acende e desfaz
  t.usarPoder(f, k);
  const aceso = t.seloPm(f, k, 2, 'Touché', 'poder');
  assert.match(aceso, /data-acao="usar-tira"/);
  assert.match(aceso, /aria-pressed="true"/);
  assert.match(aceso, /⚔ ✓/);
  //  o custo da mesa (1 PM, escrito no cartão) vale no ⚔ também
  f.pmCustos = { [k]: 1 };
  t.tirarUso(f, k, usos(f, k)[0].t);
  assert.match(t.seloPm(f, k, 2, 'Touché', 'poder'), />⚔ 1 PM</);
  assert.match(t.custoPmDe(f, k, '', 'gastar 2 PM', 'Touché', 'poder').caixa, /o ⚔ Usar cobra <strong>1<\/strong>/);
  //  o Ataque Poderoso não custa PM: sem selo, e a nota não manda escrever um custo para o ⚔ acender
  assert.equal(t.seloPm(f, 'poder:p-ataque-poderoso', 0, 'Ataque Poderoso', 'poder'), '');
  assert.match(t.custoPmDe(f, 'poder:p-ataque-poderoso', '', 'Sem custo.', 'Ataque Poderoso', 'poder').caixa, /o ⚔ Usar não cobra PM/);
  //  e o poder que NÃO se usa num ataque guarda o 🔥 de sempre
  const outro = t.seloPm(f, 'poder:p-qualquer', 3, 'Outro', 'poder');
  assert.match(outro, /data-acao="gastar-pm"/);
  assert.match(t.custoPmDe(f, 'poder:p-qualquer', '', 'gastar 3 PM', 'Outro', 'poder').caixa, /🔥 Gastar/);
});

test('o recado do ⚔ aparece onde se clicou, e o leitor de tela o ouve uma vez só', () => {
  const { t, f } = ficha([poder('bucaneiro--touche', 'Touché')]);
  const k = 'poder:p-bucaneiro--touche';
  t.recadoDoUso(f, '⚠ faltam PM', true, k, 'cartao');
  assert.equal(t.linhaRecadoUso(f, '', 'atq'), '', 'clicou no cartão: a faixa dos Ataques não repete');
  assert.equal(t.linhaRecadoUso(f, 'poder:p-outro', 'cartao'), '', 'nem o cartão de outro poder');
  const l1 = t.linhaRecadoUso(f, k, 'cartao');
  assert.match(l1, /role="alert"/);
  assert.match(l1, /faltam PM/);
  const l2 = t.linhaRecadoUso(f, k, 'cartao');
  assert.match(l2, /faltam PM/, 'a linha fica enquanto vale');
  assert.doesNotMatch(l2, /role=/, 'mas sem o role: a repintura não é anunciada de novo');
  //  da faixa dos Ataques
  t.recadoDoUso(f, '↩ Touché desfeito', false, k, 'atq');
  assert.match(t.linhaRecadoUso(f, '', 'atq'), /role="status"/);
  assert.equal(t.linhaRecadoUso(f, k, 'cartao'), '');
});
