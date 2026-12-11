// ⏱ Usar o poder pelo turno (js/ficha.js + js/iniciativa.js), ideia 35b,
// 10/12/2026. O poder de turno (Combate Defensivo, Mira Apurada, Torre
// Armada…) vale em TODO ataque em que cabe, e na Defesa, até a ⚔ Iniciativa
// virar o turno; o Ataque Poderoso ganha o atalho «↻ todo o turno». O que se
// confere aqui é a CONTA e o estado (funções puras da ficha), com uma rolagem
// e uma iniciativa de mentira.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const INTERNAS = 'valorAtaque, danoComExtras, margemAtq, defesa, usarPoder, usarNoTurno, tirarUso, ' +
  'rolarAtaqueFicha, rolarDanoFicha, controleUso, blocoUsar, linhaAutoAtq, etiquetaAuto, seloPm, pmAtual, ' +
  'limpaUsos, inicioDoTurno, fimDoTurno, fimDoCombate, fimDaCena, usosEmJogo, blocoEfeitosEmJogo, AUTO_Q';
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
  window.GA_Rolagens = { rolarEPublicar: (expr) => { rolados.push(expr); return { total: 10, detalhe: expr, dados: [] }; } };
  //  a iniciativa de mentira: a chave do turno de agora, se é a vez da ficha, se ela luta
  const ini = { K: '', vez: true, luta: true };
  window.GA_Iniciativa = { turnoChave: () => ini.K, vezDe: () => ini.vez, temFicha: () => ini.luta };
  return { api: window.GA_Ficha, t: window.__t, window, rolados, ini };
}
//  O poder como a ficha guarda: o custo em PM vem do texto (uma frase nossa)
const PRECO = { 'cavaleiro--torre-armada': 1, 'bucaneiro--touche': 2 };
const poder = (pid, nome) => ({ id: 'p-' + pid, pid, nome, grupo: 'combate',
  texto: [PRECO[pid] ? 'Na hora, você pode gastar ' + PRECO[pid] + ' PM para o efeito.' : 'Sem custo.'] });
const ESPADA = { id: 'a1', nome: 'Espada longa', pericia: 'luta', dano: '1d8+3', critico: '19' };
const MACHADO = { id: 'a2', nome: 'Machadinha', pericia: 'luta', dano: '1d6+3', critico: 'x3' };
const ARCO = { id: 'a3', nome: 'Arco curto', pericia: 'pontaria', dano: '1d6', critico: 'x3' };
function ficha(poderes) {
  const h = ambiente();
  h.api.criarEabrir({ id: 'f1', nome: 'Teste', classes: [{ classe: 'guerreiro', nivel: 9 }],
    atributos: { for: 3, des: 2, con: 2, sab: 3 }, auto: { ver: 2 }, poderes: poderes || [],
    ataques: [ESPADA, MACHADO, ARCO].map(a => Object.assign({}, a)) });
  return { ...h, f: h.api.minhasFichas()[0] };
}
const usos = (f, k) => ((f.auto.f[k] || {}).u || []);
const json = v => JSON.parse(JSON.stringify(v));
const d20 = n => '1d20' + (n >= 0 ? '+' : '') + n;

test('Combate Defensivo: −2 em todo ataque e +5 na Defesa, do clique até o seu próximo turno', () => {
  const { t, f, ini } = ficha([poder('combate-defensivo', 'Combate Defensivo')]);
  const k = 'poder:p-combate-defensivo', atqs = f.ataques;
  const v0 = atqs.map(a => t.valorAtaque(f, a)), d0 = t.defesa(f);
  ini.K = '1:2:a';
  const r = t.usarPoder(f, k);
  assert.deepEqual(json(r), { pm: 0, nome: 'Combate Defensivo', dur: 'proximo' });
  assert.deepEqual(atqs.map(a => t.valorAtaque(f, a)), v0.map(v => v - 2), 'todo ataque, o arco também');
  assert.equal(t.defesa(f), d0 + 5);
  assert.deepEqual(json(usos(f, k)[0]), { t: usos(f, k)[0].t, pm: 0, dur: 'proximo', k: '1:2:a' });
  assert.match(t.usarPoder(f, k).erro, /já está valendo \(até o seu próximo turno\)/, 'um de cada vez');

  //  dois ataques no turno: os dois com o −2; sem dano no poder, nada de cópia presa
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  t.rolarAtaqueFicha(f, 2, 'atq:2');
  assert.equal(usos(f, k).length, 1);
  assert.equal(t.valorAtaque(f, atqs[0]), v0[0] - 2, 'continua valendo depois do ataque');

  //  o fim do turno dele e o turno inteiro de outro: fica (a Defesa vale contra os ataques do outro)
  assert.equal(t.fimDoTurno(f, '1:2:a'), false);
  assert.equal(t.fimDoTurno(f, '1:2:b'), false);
  assert.equal(t.defesa(f), d0 + 5);
  //  o mesmo turno visto depois por outro aparelho do jogador: fica
  assert.equal(t.inicioDoTurno(f, '1:2:a').mudou, false);
  //  o próximo turno dele: sai, e diz o que saiu
  const r2 = t.inicioDoTurno(f, '1:3:a');
  assert.deepEqual(json(r2), { mudou: true, saiu: ['Combate Defensivo'] });
  assert.equal(usos(f, k).length, 0);
  assert.equal(t.defesa(f), d0);
  assert.deepEqual(atqs.map(a => t.valorAtaque(f, a)), v0);
});

test('Mira Apurada: +2 no ataque e na margem só à distância, até o fim do turno', () => {
  const { t, f, ini } = ficha([poder('mira-apurada', 'Mira Apurada')]);
  const k = 'poder:p-mira-apurada', [esp, , arco] = f.ataques;
  const a0 = t.valorAtaque(f, arco), e0 = t.valorAtaque(f, esp), m0 = t.margemAtq(f, arco);
  ini.K = '5:1:a';
  assert.equal(t.usarPoder(f, k).dur, 'turno');
  assert.equal(t.valorAtaque(f, arco), a0 + 2);
  assert.equal(t.margemAtq(f, arco), m0 - 2);
  assert.equal(t.valorAtaque(f, esp), e0, 'a espada não');
  assert.match(t.linhaAutoAtq(f, arco), /⏱ <strong>Mira Apurada<\/strong>.*até o fim do turno/);
  assert.equal(t.linhaAutoAtq(f, esp), '');
  assert.equal(t.fimDoTurno(f, '5:1:z'), false, 'o fim de outro turno não tira');
  assert.equal(t.fimDoTurno(f, '5:1:a'), true, 'o fim do turno em que nasceu tira');
  assert.equal(t.valorAtaque(f, arco), a0);
  assert.equal(t.margemAtq(f, arco), m0);
});

test('clicado antes da vez: o poder «do turno» espera o turno da ficha (a Torre Armada, reação, não)', () => {
  const { t, f, ini } = ficha([poder('mira-apurada', 'Mira Apurada'), poder('combate-defensivo', 'Combate Defensivo'),
    poder('cavaleiro--torre-armada', 'Torre Armada')]);
  const mira = 'poder:p-mira-apurada', cd = 'poder:p-combate-defensivo', torre = 'poder:p-cavaleiro--torre-armada';
  const arco = f.ataques[2];
  ini.K = '5:1:b'; ini.vez = false;
  t.usarPoder(f, mira); t.usarPoder(f, cd); t.usarPoder(f, torre);
  assert.deepEqual([usos(f, mira)[0].adiante, usos(f, mira)[0].k], [1, undefined]);
  assert.equal(usos(f, cd)[0].adiante, 1);
  assert.deepEqual([usos(f, torre)[0].adiante, usos(f, torre)[0].k], [undefined, '5:1:b'], 'a reação conta do turno do inimigo');
  assert.match(t.linhaAutoAtq(f, arco), /Mira Apurada.*no seu próximo turno/);
  assert.equal(t.fimDoTurno(f, '5:1:b'), false, 'o fim do turno alheio não tira');

  //  começa o turno dele: os dois ganham a chave dele; a Torre marca este como o último
  const r = t.inicioDoTurno(f, '5:1:a');
  assert.deepEqual(json(r), { mudou: true, saiu: [] });
  assert.deepEqual([usos(f, mira)[0].k, usos(f, mira)[0].adiante], ['5:1:a', undefined]);
  assert.equal(usos(f, torre)[0].vira, '5:1:a');
  assert.match(t.linhaAutoAtq(f, arco), /Mira Apurada.*até o fim do turno/);
  //  o fim do turno dele: a Mira e a Torre saem; o Combate Defensivo vai até o próximo
  assert.equal(t.fimDoTurno(f, '5:1:a'), true);
  assert.equal(usos(f, mira).length, 0);
  assert.equal(usos(f, torre).length, 0);
  assert.equal(usos(f, cd).length, 1);
  assert.deepEqual(json(t.inicioDoTurno(f, '5:2:a').saiu), ['Combate Defensivo']);

  //  a ficha fora da lista (ou caída) não tem turno: vale o de agora
  ini.K = '5:3:b'; ini.luta = false;
  t.usarPoder(f, mira);
  assert.deepEqual([usos(f, mira)[0].k, usos(f, mira)[0].adiante], ['5:3:b', undefined]);
});

test('Torre Armada: 1 PM, +5 no dano até o fim do seu próximo turno; o ataque deixa a cópia para o dano', () => {
  const { t, f, ini, rolados } = ficha([poder('cavaleiro--torre-armada', 'Torre Armada')]);
  const k = 'poder:p-cavaleiro--torre-armada', [esp, , arco] = f.ataques, pm0 = t.pmAtual(f);
  ini.K = '9:1:inimigo'; ini.vez = false;
  const r = t.usarPoder(f, k);
  assert.deepEqual([r.pm, r.dur], [1, 'fimProximo']);
  assert.equal(t.pmAtual(f), pm0 - 1);
  assert.equal(f.pmLog[0].de, 'Torre Armada');
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+5');
  assert.equal(t.danoComExtras(arco, f).expr, '1d6+5');
  assert.match(t.linhaAutoAtq(f, esp), /até o fim do seu próximo turno · só contra quem errou você/);
  assert.equal(t.fimDoTurno(f, '9:1:inimigo'), false, 'o turno do inimigo acaba: fica');

  ini.K = '9:2:a'; ini.vez = true;
  assert.deepEqual(json(t.inicioDoTurno(f, '9:2:a')), { mudou: true, saiu: [] });
  assert.equal(usos(f, k)[0].vira, '9:2:a');
  assert.match(t.linhaAutoAtq(f, esp), /até o fim deste turno/);

  //  o ataque com a espada: a Torre serviu (o ✕ não devolve mais) e deixa a cópia presa
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  const dura = usos(f, k).find(u => u.dur), copia = usos(f, k).find(u => u.atq);
  assert.equal(dura.serviu, 1);
  assert.deepEqual(json(copia), { t: copia.t, pm: 0, atq: 'a1', kp: '9:2:a' });
  assert.notEqual(copia.t, dura.t);
  //  o fim do turno dele: a Torre sai; o dano daquele ataque ainda leva
  assert.equal(t.fimDoTurno(f, '9:2:a'), true);
  assert.equal(usos(f, k).length, 1);
  t.rolarDanoFicha(f, 0, false, 'dano:0');
  assert.equal(rolados.pop(), '1d8+3+5');
  assert.equal(t.danoComExtras(arco, f).expr, '1d6', 'os outros ataques, não');
  //  o turno seguinte: a cópia já serviu
  t.inicioDoTurno(f, '9:3:a');
  assert.equal(usos(f, k).length, 0);
  assert.equal(t.pmAtual(f), pm0 - 1, 'o PM foi gasto');
});

test('o PM do poder que dura: o ✕ antes de servir devolve; depois de servir, e no 🧹, não', () => {
  const { t, f, ini } = ficha([poder('cavaleiro--torre-armada', 'Torre Armada')]);
  const k = 'poder:p-cavaleiro--torre-armada', pm0 = t.pmAtual(f);
  ini.K = '2:1:x'; ini.vez = false;
  t.usarPoder(f, k);
  const r = t.tirarUso(f, k, usos(f, k)[0].t);
  assert.deepEqual([r.devolveu, r.dur], [1, 'fimProximo']);
  assert.equal(t.pmAtual(f), pm0, 'o clique errado volta');
  t.usarPoder(f, k);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(t.tirarUso(f, k, usos(f, k).find(u => u.dur).t).devolveu, 0, 'já pôs dano num ataque');
  assert.equal(t.pmAtual(f), pm0 - 1);
  t.usarPoder(f, k);
  const c = t.fimDaCena(f);
  assert.deepEqual(json(c), { n: 2, devolveu: 0 }, 'a Torre e a cópia que sobrou; a cena acabou, o PM foi gasto');
  assert.equal(t.pmAtual(f), pm0 - 2);
});

test('↻ todo o turno (Ataque Poderoso): o mesmo uso em todo ataque corpo a corpo até o fim do turno', () => {
  const { t, f, ini, rolados } = ficha([poder('ataque-poderoso', 'Ataque Poderoso'), poder('bucaneiro--touche', 'Touché')]);
  const k = 'poder:p-ataque-poderoso', [esp, mac, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), m0 = t.valorAtaque(f, mac), a0 = t.valorAtaque(f, arco);
  ini.K = '3:1:a';
  //  o botão: só no poder de ataque sem PM
  const b = t.blocoUsar(f);
  assert.match(b, /data-acao="usar-turno" data-k="poder:p-ataque-poderoso"/);
  assert.doesNotMatch(b, /data-acao="usar-turno" data-k="poder:p-bucaneiro--touche"/);
  assert.match(t.usarNoTurno(f, 'poder:p-bucaneiro--touche').erro, /não vale «todo o turno»/);

  t.usarPoder(f, k);
  assert.deepEqual(json(t.usarNoTurno(f, k)), { pm: 0, nome: 'Ataque Poderoso', dur: 'turno' });
  assert.deepEqual(json(usos(f, k).map(u => [u.dur, u.todo, u.k])), [['turno', 1, '3:1:a']], 'o pronto virou o do turno');
  assert.match(t.usarPoder(f, k).erro, /já vale em todos os ataques deste turno/);
  assert.match(t.usarNoTurno(f, k).erro, /já vale em todos os ataques deste turno/);
  assert.match(t.blocoUsar(f), /data-acao="usar-tira" data-k="poder:p-ataque-poderoso"[^>]*aria-pressed="true"[^>]*>↻ todo o turno ✓/);
  assert.match(t.linhaAutoAtq(f, esp), /⏱ <strong>Ataque Poderoso<\/strong>.*todo o turno/);

  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(rolados.pop(), d20(v0 - 2));
  t.rolarAtaqueFicha(f, 1, 'atq:1');
  assert.equal(rolados.pop(), d20(m0 - 2));
  t.rolarAtaqueFicha(f, 2, 'atq:2');
  assert.equal(rolados.pop(), d20(a0), 'o arco não é corpo a corpo');
  assert.deepEqual(json(usos(f, k).filter(u => u.atq).map(u => [u.atq, u.kp])), [['a1', '3:1:a'], ['a2', '3:1:a']]);
  //  a espada de novo: a cópia velha sai, nasce outra (uma por arma)
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(rolados.pop(), d20(v0 - 2), 'continua valendo');
  assert.equal(usos(f, k).filter(u => u.atq).length, 2);

  //  o fim do turno: o «todo o turno» sai; os danos que faltam ainda levam o +5
  assert.equal(t.fimDoTurno(f, '3:1:a'), true);
  assert.equal(t.valorAtaque(f, esp), v0);
  t.rolarDanoFicha(f, 1, false, 'dano:1');
  assert.equal(rolados.pop(), '1d6+3+5');
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3+5');
  //  o turno seguinte: as cópias já serviram
  t.inicioDoTurno(f, '3:2:a');
  assert.equal(usos(f, k).length, 0);
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+3');
});

test('↻ todo o turno fora de combate: vale até o ✕ ou o 🧹', () => {
  const { t, f } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  const k = 'poder:p-ataque-poderoso', esp = f.ataques[0], v0 = t.valorAtaque(f, esp);
  t.usarNoTurno(f, k);
  assert.equal(usos(f, k)[0].k, undefined);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(t.fimDoTurno(f, ''), false);
  assert.equal(t.valorAtaque(f, esp), v0 - 2);
  assert.deepEqual(json(t.fimDaCena(f)), { n: 2, devolveu: 0 });
  assert.equal(t.valorAtaque(f, esp), v0);
});

test('o pronto da 35a atravessa o turno; o preso sai no começo do turno seguinte', () => {
  const { t, f, ini } = ficha([poder('ataque-poderoso', 'Ataque Poderoso')]);
  const k = 'poder:p-ataque-poderoso';
  ini.K = '4:1:a';
  t.usarPoder(f, k);
  assert.equal(t.fimDoTurno(f, '4:1:a'), false);
  assert.equal(t.inicioDoTurno(f, '4:2:a').mudou, false, 'vale no próximo ataque, seja quando for');
  ini.K = '4:2:a';
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.deepEqual(json(usos(f, k).map(u => [u.atq, u.kp])), [['a1', '4:2:a']]);
  assert.equal(t.fimDoTurno(f, '4:2:a'), false, 'o dano pode vir depois de passar a vez');
  assert.deepEqual(json(t.inicioDoTurno(f, '4:3:a')), { mudou: true, saiu: [] }, 'o preso sai calado: já serviu');
  assert.equal(usos(f, k).length, 0);
});

test('Liturgia Marcial: o pronto vale só NESTE turno', () => {
  const { t, f, ini } = ficha([poder('clerigo--liturgia-marcial', 'Liturgia Marcial')]);
  const k = 'poder:p-clerigo--liturgia-marcial';
  ini.K = '2:1:a';
  t.usarPoder(f, k);
  assert.equal(usos(f, k)[0].k, '2:1:a');
  assert.equal(t.fimDoTurno(f, '2:1:z'), false);
  assert.equal(t.fimDoTurno(f, '2:1:a'), true);
  //  a que sobrou de antes do combate sai no começo do turno
  ini.K = '';
  t.usarPoder(f, k);
  assert.deepEqual(json(t.inicioDoTurno(f, '2:2:a').saiu), ['Liturgia Marcial']);
});

test('o fim do combate: sai o que é de turno e os presos; o pronto fica', () => {
  const { t, f, ini } = ficha([poder('combate-defensivo', 'Combate Defensivo'), poder('ataque-poderoso', 'Ataque Poderoso'),
    poder('bucaneiro--touche', 'Touché'), poder('clerigo--liturgia-marcial', 'Liturgia Marcial')]);
  ini.K = '6:1:a';
  t.usarPoder(f, 'poder:p-combate-defensivo');
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  t.usarPoder(f, 'poder:p-clerigo--liturgia-marcial');
  assert.equal(t.fimDoCombate(f), true);
  assert.equal(usos(f, 'poder:p-combate-defensivo').length, 0);
  assert.deepEqual(json(usos(f, 'poder:p-ataque-poderoso').map(u => u.atq || 'pronto')), ['pronto']);
  assert.equal(usos(f, 'poder:p-bucaneiro--touche').length, 1, 'o Touché pago fica para o próximo ataque');
  assert.equal(usos(f, 'poder:p-clerigo--liturgia-marcial').length, 0, 'a Liturgia era deste turno');
  assert.equal(t.fimDoCombate(f), false);
});

test('🧹 Fim da cena: tira todo uso; o pronto que não serviu devolve o PM', () => {
  const { t, f, ini } = ficha([poder('bucaneiro--touche', 'Touché'), poder('combate-defensivo', 'Combate Defensivo')]);
  const pm0 = t.pmAtual(f);
  ini.K = '7:1:a';
  t.usarPoder(f, 'poder:p-bucaneiro--touche');
  t.usarPoder(f, 'poder:p-combate-defensivo');
  assert.equal(t.usosEmJogo(f).length, 2);
  assert.deepEqual(json(t.fimDaCena(f)), { n: 2, devolveu: 2 });
  assert.equal(t.pmAtual(f), pm0);
  assert.equal(t.usosEmJogo(f).length, 0);
});

test('Estilo de Duas Armas e Ambidestria: quem tem os dois ataca sem penalidade (Tormenta20 p. 125)', () => {
  const so = ficha([poder('estilo-de-duas-armas', 'Estilo de Duas Armas')]);
  assert.match(so.t.blocoUsar(so.f), /⏱ Estilo de Duas Armas</);
  const amb = ficha([poder('guerreiro--ambidestria', 'Ambidestria')]);
  assert.match(amb.t.blocoUsar(amb.f), /⏱ Ambidestria</);
  const dois = ficha([poder('estilo-de-duas-armas', 'Estilo de Duas Armas'), poder('guerreiro--ambidestria', 'Ambidestria')]);
  const { t, f } = dois, esp = f.ataques[0], v0 = t.valorAtaque(f, esp);
  assert.doesNotMatch(t.blocoUsar(f), /Estilo de Duas Armas|Ambidestria/, 'nenhum botão: não há penalidade a contar');
  assert.match(t.usarPoder(f, 'poder:p-estilo-de-duas-armas').erro, /não muda nada agora/);
  assert.match(t.usarPoder(f, 'poder:p-guerreiro--ambidestria').erro, /não muda nada agora/);
  assert.equal(t.valorAtaque(f, esp), v0);
  assert.equal(t.AUTO_Q.semAmbidestria, 'sem Ambidestria');
});

test('o que está me afetando agora: o poder que dura aparece com o que soma, até quando e o ✕', () => {
  const { t, f, ini } = ficha([poder('combate-defensivo', 'Combate Defensivo'), poder('ataque-poderoso', 'Ataque Poderoso')]);
  ini.K = '8:1:a';
  t.usarPoder(f, 'poder:p-ataque-poderoso');
  assert.doesNotMatch(t.blocoEfeitosEmJogo(f), /fi-efj-uso"/, 'o pronto mora no cartão Ataques');
  assert.match(t.blocoEfeitosEmJogo(f), /data-acao="limpar-cena"/, 'mas o 🧹 já serve');
  t.usarPoder(f, 'poder:p-combate-defensivo');
  const b = t.blocoEfeitosEmJogo(f);
  assert.match(b, /<li class="fi-efj-item fi-efj-uso">.*⏱ <strong>Combate Defensivo<\/strong>/s);
  assert.match(b, /Defesa/);
  assert.match(b, /até o seu próximo turno/);
  assert.match(b, /data-acao="usar-tira" data-k="poder:p-combate-defensivo"/);
  assert.match(t.etiquetaAuto(f, 'poder:p-combate-defensivo'), /⏱ valendo/);
});

test('o selo do cabeçalho do poder de turno é ⏱ (e acende enquanto vale)', () => {
  const { t, f, ini } = ficha([poder('cavaleiro--torre-armada', 'Torre Armada')]);
  const k = 'poder:p-cavaleiro--torre-armada';
  ini.K = '1:1:a';
  const selo = t.seloPm(f, k, 1, 'Torre Armada', 'poder');
  assert.match(selo, /data-acao="usar-poder"/);
  assert.match(selo, />⏱ 1 PM</);
  assert.match(selo, /até o fim do seu próximo turno/);
  t.usarPoder(f, k);
  assert.match(t.seloPm(f, k, 1, 'Torre Armada', 'poder'), /data-acao="usar-tira"[^>]*aria-pressed="true"[^>]*>⏱ ✓</);
  assert.match(t.controleUso(f, { chave: k, nome: 'Torre Armada', tab: 'cavaleiro--torre-armada', efs: [{ a: 'dano', v: 5, c: 1 }] }),
    /só contra quem errou você/, 'a nota do que a conta não faz');
});

test('o normalizar guarda os campos do que dura e joga fora o resto', () => {
  const { t } = ambiente();
  const l = json(t.limpaUsos([
    { t: 1, pm: 1, dur: 'fimProximo', k: '1:1:x', vira: '1:2:a', serviu: 1, extra: 'x' },
    { t: 2, pm: 0, dur: 'turno', todo: 1, adiante: 1 },
    { t: 3, pm: 0, atq: 'a1', kp: '1:2:a', dur: 'turno', todo: 1, adiante: 1, vira: 'z' },
    { t: 4, pm: 0, dur: 'sempre', todo: 1, serviu: 1, vira: 'z' },
  ]));
  assert.deepEqual(l, [
    { t: 1, pm: 1, dur: 'fimProximo', serviu: 1, k: '1:1:x', vira: '1:2:a' },
    { t: 2, pm: 0, dur: 'turno', todo: 1, adiante: 1 },
    { t: 3, pm: 0, atq: 'a1', kp: '1:2:a' },
    { t: 4, pm: 0 },
  ]);
  assert.equal(t.limpaUsos([{ t: 1, pm: 0, k: 'x'.repeat(200) }])[0].k.length, 80);
});

test('toda condição (q) dos poderes que somam sozinhos tem nome para o jogador', () => {
  const { t, window } = ambiente();
  const qs = new Set();
  Object.values(window.GA_PODERES_AUTO).forEach(l => l.forEach(ef => { if (ef.q) qs.add(ef.q); }));
  assert.ok(qs.has('semAmbidestria') && qs.has('semEstiloDuas'));
  qs.forEach(q => assert.ok(t.AUTO_Q[q], q + ' sem nome em AUTO_Q'));
});

test('a ⚔ Iniciativa chama a ficha pela API: o começo (com a chave), o fim do turno e o do combate', () => {
  const { api, t, f, ini } = ficha([poder('combate-defensivo', 'Combate Defensivo'), poder('mira-apurada', 'Mira Apurada')]);
  ini.K = '1:1:a';
  t.usarPoder(f, 'poder:p-mira-apurada');
  t.usarPoder(f, 'poder:p-combate-defensivo');
  api.fimTurno('1:1:a');
  assert.equal(usos(f, 'poder:p-mira-apurada').length, 0);
  assert.equal(usos(f, 'poder:p-combate-defensivo').length, 1);
  api.avisoTurno('outra-ficha', 2, '1:2:a');
  assert.equal(usos(f, 'poder:p-combate-defensivo').length, 1, 'o turno de outra ficha não mexe nesta');
  api.avisoTurno(f.id, 2, '1:2:a');
  assert.equal(usos(f, 'poder:p-combate-defensivo').length, 0, 'o começo do turno dela tira');
  ini.K = '1:2:a';
  t.usarPoder(f, 'poder:p-combate-defensivo');
  api.fimCombate();
  assert.equal(usos(f, 'poder:p-combate-defensivo').length, 0);
});
