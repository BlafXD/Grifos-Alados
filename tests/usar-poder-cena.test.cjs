// 🎬 Usar o poder pela cena (js/ficha.js), ideia 35c, 11/12/2026. A Fúria,
// o Duelo, o Sangue de Ferro, as posturas… pagam o PM ao usar e valem em
// TUDO o que o poder soma (ataque, Defesa, perícia, RD) até o 🧹 do «⚡ O que
// está me afetando agora» ou o ✕ — nem a virada do turno nem o fim do
// combate tiram (decisão dele, 10/12/2026). O que se confere aqui é a CONTA e
// o estado (funções puras da ficha), com uma rolagem e uma iniciativa de
// mentira, como em usar-poder-turno.test.cjs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const INTERNAS = 'valorAtaque, danoComExtras, defesa, usarPoder, tirarUso, rolarAtaqueFicha, rolarDanoFicha, ' +
  'controleUso, blocoUsar, faixaAuto, etiquetaAuto, seloPm, pmAtual, limpaUsos, inicioDoTurno, fimDoTurno, ' +
  'fimDoCombate, fimDaCena, blocoEfeitosEmJogo, autoDe, valorPericia, pmSugerido, maisMax, custoDoUso, ' +
  'fraseTirouUso, custoPmDe, fonteAuto, linhaAutoAtq, mudaPilha, pilhaMostra, pilhaMax, gravaAuto, margemAtq';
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
  const rolados = [];
  window.GA_Rolagens = { rolarEPublicar: (expr) => { rolados.push(expr); return { total: 10, detalhe: expr, dados: [] }; } };
  const ini = { K: '', vez: true, luta: true };
  window.GA_Iniciativa = { turnoChave: () => ini.K, vezDe: () => ini.vez, temFicha: () => ini.luta };
  return { api: window.GA_Ficha, t: window.__t, window, rolados, ini };
}
//  O poder como a ficha guarda. O texto é uma frase NOSSA com o preço do
//  jeito que o livro escreve («gastar uma ação de movimento e N PM»).
const PRECO = { 'sangue-de-ferro': 3, 'armadura-de-ossos': 2, 'dom-da-verdade': 2, 'guerreiro--xadrez-de-batalha': 1,
  'mira-apurada': 1, 'cavaleiro--torre-armada': 1, 'bucaneiro--sucesso-atrai-sucesso': 2, 'exercito-de-um-grupo-so': 2,
  'conjurar-arma': 1, 'polvora-sagrada': 1, 'paladino--bloqueio-divino': 2, 'dist-tirano-ira-draconica': 3 };
const poder = (pid, nome, extra) => Object.assign({ id: 'p-' + pid, pid, nome, grupo: 'combate',
  texto: [PRECO[pid] ? 'Você pode gastar uma ação de movimento e ' + PRECO[pid] + ' PM para o efeito.' : 'Sem custo escrito.'] }, extra || {});
const ESPADA = { id: 'a1', nome: 'Espada longa', pericia: 'luta', dano: '1d8+3', critico: '19' };
const ARCO = { id: 'a3', nome: 'Arco curto', pericia: 'pontaria', dano: '1d6', critico: 'x3' };
function ficha(classes, poderes, pm) {
  const h = ambiente();
  h.api.criarEabrir({ id: 'f1', nome: 'Teste', classes: classes,
    atributos: { for: 3, des: 2, con: 2, sab: 3, car: 2 }, auto: { ver: 2 }, poderes: poderes || [],
    ataques: [ESPADA, ARCO].map(a => Object.assign({}, a)) });
  const f = h.api.minhasFichas()[0];
  //  PM de sobra: o «outros» sobe o máximo (o atual em branco é o máximo)
  if (pm) f.pm.outros = pm;
  return { ...h, f };
}
const usos = (f, k) => ((f.auto.f[k] || {}).u || []);
const json = v => JSON.parse(JSON.stringify(v));
const rdTotal = (t, f) => t.autoDe(f, 'rd').reduce((s, x) => s + x.v, 0);
//  o que o resto da ficha já soma no dano (o Instinto Selvagem do bárbaro): o número depois do dado da arma
const extraDano = (t, f, a) => {
  const soma = s => (String(s).replace(/^\d+d\d+/, '').match(/[+-]\d+/g) || []).reduce((x, y) => x + Number(y), 0);
  return soma(t.danoComExtras(a, f).expr) - soma(a.dano);
};

test('Fúria: o 🎬 Usar paga 2 PM e vale no corpo a corpo até o 🧹 — a virada do turno e o fim do combate não tiram', () => {
  const { t, f, ini } = ficha([{ classe: 'barbaro', nivel: 5 }], [], 20);
  const k = 'fixa:barbaro:Fúria', [esp, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), va0 = t.valorAtaque(f, arco), d0 = t.defesa(f), pm0 = t.pmAtual(f), x0 = extraDano(t, f, esp), xa0 = extraDano(t, f, arco);
  ini.K = '1:2:a';
  const r = t.usarPoder(f, k);
  assert.deepEqual(json(r), { pm: 2, nome: 'Fúria', dur: 'cena' });
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.equal(t.valorAtaque(f, esp), v0 + 2);
  assert.equal(t.valorAtaque(f, arco), va0, 'o arco não é corpo a corpo');
  assert.equal(extraDano(t, f, esp), x0 + 2);
  assert.equal(extraDano(t, f, arco), xa0, 'nem o dano do arco');
  assert.equal(t.defesa(f), d0, 'a Fúria não mexe na Defesa');
  const x = usos(f, k)[0];
  assert.deepEqual(json(x), { t: x.t, pm: 2, dur: 'cena' }, 'sem chave de turno: não é de turno');
  assert.match(t.usarPoder(f, k).erro, /já está valendo \(até o fim da cena\)/);

  //  o turno vira, outro age, o combate acaba: continua
  assert.equal(t.fimDoTurno(f, '1:2:a'), false);
  assert.equal(t.inicioDoTurno(f, '1:3:a').mudou, false);
  assert.deepEqual(json(t.inicioDoTurno(f, '1:3:a').saiu), []);
  assert.equal(t.fimDoCombate(f), false);
  assert.equal(t.valorAtaque(f, esp), v0 + 2);

  //  o 🧹: sai, e o PM foi gasto de verdade
  assert.deepEqual(json(t.fimDaCena(f)), { n: 1, devolveu: 0 });
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.equal(t.valorAtaque(f, esp), v0);
  assert.equal(f.pmLog.length, 1, 'a linha do «Gastos de PM» fica (o ↩ dela ainda devolve, de propósito)');
});

test('a Fúria do machado-de-pedra («Gaste 2 PM») cobra como a do bárbaro', () => {
  const { t, f } = ficha([{ classe: 'machado-de-pedra', nivel: 6 }], [], 20);
  const fo = t.fonteAuto(f, 'fixa:machado-de-pedra:Fúria');
  assert.ok(fo, 'a habilidade está na ficha');
  assert.equal(t.custoDoUso(f, fo, 0), 2);
  assert.equal(t.maisMax(f, fo), 1, '+3 no 6º');
});

test('Fúria: +1 PM a cada cinco níveis (Tormenta20 p. 41) — a escolha soma em ataque e dano', () => {
  const b5 = ficha([{ classe: 'barbaro', nivel: 5 }], [], 30);
  const fo5 = b5.t.fonteAuto(b5.f, 'fixa:barbaro:Fúria');
  assert.equal(b5.t.maisMax(b5.f, fo5), 0, 'no 5º nível ainda não');
  const { t, f } = ficha([{ classe: 'barbaro', nivel: 11 }], [], 30);
  const k = 'fixa:barbaro:Fúria', fo = t.fonteAuto(f, k), esp = f.ataques[0];
  assert.equal(t.maisMax(f, fo), 2, '+4 no 11º');
  const html = t.controleUso(f, fo);
  assert.match(html, /🎬 Fúria · 2 PM/);
  assert.match(html, /<option value="2"[^>]*>4 PM \(\+4\)<\/option>/);
  f.auto.f[k] = Object.assign(f.auto.f[k] || { l: '', e: {} }, { p: { mais: 2 } });
  const v0 = t.valorAtaque(f, esp), x0 = extraDano(t, f, esp);
  assert.equal(t.usarPoder(f, k).pm, 4);
  assert.equal(t.valorAtaque(f, esp), v0 + 4);
  assert.equal(extraDano(t, f, esp), x0 + 4);
  assert.equal(f.pmLog[0].de, 'Fúria (+2 PM)');
});

test('o ✕ da cena: no primeiro minuto desfaz e devolve; depois, ou se já entrou num ataque, encerra e os PM ficam', () => {
  const { t, f } = ficha([{ classe: 'barbaro', nivel: 5 }], [], 20);
  const k = 'fixa:barbaro:Fúria', pm0 = t.pmAtual(f);
  //  o clique errado: volta tudo, a linha do «Gastos de PM» some
  t.usarPoder(f, k);
  let r = t.tirarUso(f, k, usos(f, k)[0].t);
  assert.deepEqual(json(r), { devolveu: 2, nome: 'Fúria', dur: 'cena' });
  assert.equal(t.pmAtual(f), pm0);
  assert.equal(f.pmLog.length, 0);
  assert.match(t.fraseTirouUso(r), /↩ Fúria desfeito: voltaram 2 PM/);

  //  passou o minuto: encerra, os PM ficam
  t.usarPoder(f, k);
  usos(f, k)[0].t -= 61000;
  f.pmLog[0].quando = usos(f, k)[0].t;
  assert.match(t.controleUso(f, t.fonteAuto(f, k)), /Clique para encerrar \(os 2 PM ficam gastos\)/);
  r = t.tirarUso(f, k, usos(f, k)[0].t);
  assert.deepEqual(json(r), { devolveu: 0, nome: 'Fúria', dur: 'cena', ficou: 2 });
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.match(t.fraseTirouUso(r), /🎬 Fúria encerrado: os 2 PM ficam gastos \(se foi engano, o ↩ do «Gastos de PM» devolve\)/);

  //  dentro do minuto, mas já atacou com ela: serviu
  t.usarPoder(f, k);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  const dura = usos(f, k).find(x => x.dur);
  assert.equal(dura.serviu, 1);
  assert.equal(usos(f, k).filter(x => x.atq === 'a1').length, 1, 'a cópia presa do dano deste ataque');
  r = t.tirarUso(f, k, dura.t);
  assert.equal(r.devolveu, 0);
  assert.equal(t.pmAtual(f), pm0 - 4);
  //  a cópia segura o +2 do dano do ataque já rolado (o Instinto Selvagem +1 é de sempre)
  assert.equal(extraDano(t, f, f.ataques[0]), 3);
});

test('o que dura SERVIU se algo dele entrou no ataque, mesmo sem dano (a Mira Apurada, aqui com 1 PM de teste)', () => {
  //  35b: antes o ✕ só deixava de devolver se o poder tinha DANO no ataque
  const { t, f, ini } = ficha([{ classe: 'guerreiro', nivel: 5 }], [poder('mira-apurada', 'Mira Apurada')], 10);
  const k = 'poder:p-mira-apurada', pm0 = t.pmAtual(f);
  ini.K = '1:1:a';
  assert.equal(t.usarPoder(f, k).pm, 1);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(usos(f, k)[0].serviu, undefined, 'a espada não é à distância: não entrou');
  t.rolarAtaqueFicha(f, 1, 'atq:1');
  assert.equal(usos(f, k).length, 1, 'sem dano: nada de cópia');
  assert.equal(usos(f, k)[0].serviu, 1, 'o +2 entrou no teste do arco');
  assert.equal(t.tirarUso(f, k, usos(f, k)[0].t).devolveu, 0);
  assert.equal(t.pmAtual(f), pm0 - 1);
});

test('Sangue de Ferro, Armadura de Ossos: o 🎬 vale também fora do ataque — RD, Defesa, perícia', () => {
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }],
    [poder('sangue-de-ferro', 'Sangue de Ferro'), poder('armadura-de-ossos', 'Armadura de Ossos')], 20);
  const rd0 = rdTotal(t, f), d0 = t.defesa(f), int0 = t.valorPericia(f, 'intimidacao'), pm0 = t.pmAtual(f);
  assert.equal(t.usarPoder(f, 'poder:p-sangue-de-ferro').pm, 3);
  assert.equal(rdTotal(t, f), rd0 + 5);
  assert.equal(extraDano(t, f, f.ataques[1]), 2, 'o dano vale em todo ataque, o arco também');
  assert.equal(t.usarPoder(f, 'poder:p-armadura-de-ossos').pm, 2, 'o preço lido de «uma ação de movimento e 2 PM»');
  assert.equal(t.defesa(f), d0 + 2);
  assert.equal(t.valorPericia(f, 'intimidacao'), int0 + 2);
  assert.equal(t.pmAtual(f), pm0 - 5);
  //  a linha do ataque diz só «pela cena» (a frase inteira vai na dica e no «afetando agora»)
  assert.match(t.linhaAutoAtq(f, f.ataques[0]), /🎬 <strong>Sangue de Ferro<\/strong> \+2 no dano <em title="até o fim da cena">pela cena<\/em>/);
  //  a etiqueta e o «afetando agora»
  assert.match(t.etiquetaAuto(f, 'poder:p-sangue-de-ferro'), /🎬 valendo/);
  const efj = t.blocoEfeitosEmJogo(f);
  assert.match(efj, /🎬 <strong>Sangue de Ferro<\/strong> \+2 no dano, RD 5\s*<em>até o fim da cena<\/em>/);
  assert.match(efj, /🎬 <strong>Armadura de Ossos<\/strong>[^<]*<em>até o fim da cena · ação de movimento; a redução de corte, frio e trevas 5 fica à mão<\/em>/);
  assert.match(efj, /🧹 Limpar os de Cena/);
  //  o 🧹 tira os dois, sem devolver
  assert.deepEqual(json(t.fimDaCena(f)), { n: 2, devolveu: 0 });
  assert.equal(rdTotal(t, f), rd0);
  assert.equal(t.defesa(f), d0);
  assert.equal(t.pmAtual(f), pm0 - 5);
});

test('a faixa dos Ataques: o grupo 🎬 só com o que mexe na luta (o Dom da Verdade fica no cartão dele)', () => {
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }],
    [poder('sangue-de-ferro', 'Sangue de Ferro'), poder('dom-da-verdade', 'Dom da Verdade')], 20);
  const b = t.blocoUsar(f);
  assert.match(b, /🎬 Usar pela cena/);
  assert.match(b, /data-k="poder:p-sangue-de-ferro"/);
  assert.doesNotMatch(b, /Dom da Verdade/);
  assert.match(t.faixaAuto(f, 'poder:p-dom-da-verdade'), /data-acao="usar-poder" data-k="poder:p-dom-da-verdade"[^>]*>🎬 Dom da Verdade · 2 PM/);
  //  no painel do turno vai tudo (a lista 🔥 de lá deixa de fora o que se usa)
  assert.match(t.blocoUsar(f, true), /data-k="poder:p-dom-da-verdade"/);
  //  só o Dom (num ladino, sem habilidade que se use): a faixa dos Ataques nem aparece
  const s = ficha([{ classe: 'ladino', nivel: 1 }], [poder('dom-da-verdade', 'Dom da Verdade')], 20);
  assert.equal(s.t.blocoUsar(s.f), '');
  //  o selo do cabeçalho e a caixa do custo falam da cena
  const sel = t.seloPm(f, 'poder:p-sangue-de-ferro', 3, 'Sangue de Ferro', 'poder');
  assert.match(sel, /data-acao="usar-poder"[^>]*title="Usar Sangue de Ferro \(até o fim da cena\): gasta 3 PM agora/);
  assert.match(sel, />🎬 3 PM</);
  const cx = t.custoPmDe(f, 'poder:p-sangue-de-ferro', '', f.poderes[0].texto.join(' '), 'Sangue de Ferro', 'poder').caixa;
  assert.match(cx, /quem cobra é o 🎬 Usar, que põe o bônus na conta até o fim da cena/);
});

test('posturas (Tormenta20 p. 54): 2 PM pela regra delas, uma por vez — duas com Mestre das Posturas', () => {
  const muralha = poder('cavaleiro--postura-de-combate-muralha-intransponivel', 'Postura de Combate: Muralha Intransponível', { classe: 'cavaleiro' });
  const pesado = poder('cavaleiro--postura-de-combate-armamento-pesado', 'Postura de Combate: Armamento Pesado', { classe: 'cavaleiro' });
  const kM = 'poder:' + muralha.id, kP = 'poder:' + pesado.id;
  const { t, f } = ficha([{ classe: 'cavaleiro', nivel: 6 }], [muralha, pesado], 30);
  //  o texto não diz preço: vale o da regra, e a caixa diz de onde veio
  assert.equal(t.custoDoUso(f, t.fonteAuto(f, kM), 0), 2);
  assert.match(t.custoPmDe(f, kM, '', muralha.texto.join(' '), muralha.nome, 'poder').caixa, /2 PM <em>pela regra das posturas<\/em>/);
  //  os PM a mais: a Muralha, +1 a cada 2 PM, até o nível de cavaleiro no total (p. 224): ⌊(6 − 2) ÷ 2⌋;
  //  a Armamento Pesado, +1 por PM até +5: 3 a mais
  assert.equal(t.maisMax(f, t.fonteAuto(f, kM)), 2);
  assert.equal(t.maisMax(f, t.fonteAuto(f, kP)), 3);
  const c3 = ficha([{ classe: 'cavaleiro', nivel: 3 }], [muralha, pesado], 30);
  assert.equal(c3.t.maisMax(c3.f, c3.t.fonteAuto(c3.f, kP)), 1, 'no 3º nível: 2 + 1 = 3 PM, o limite');

  const d0 = t.defesa(f), pm0 = t.pmAtual(f), xa0 = extraDano(t, f, f.ataques[1]), xe0 = extraDano(t, f, f.ataques[0]);
  assert.equal(t.usarPoder(f, kM).pm, 2);
  assert.equal(t.defesa(f), d0 + 1);
  const r = t.usarPoder(f, kP);
  assert.deepEqual(json(r.trocou), ['Postura de Combate: Muralha Intransponível']);
  assert.equal(usos(f, kM).length, 0, 'a Muralha saiu');
  assert.equal(t.defesa(f), d0);
  assert.equal(t.pmAtual(f), pm0 - 4, 'e não devolveu (valeu até aqui)');
  //  a Armamento Pesado põe o dano na arma de duas mãos: o arco fica de fora (Heróis de Arton p. 64)
  assert.equal(extraDano(t, f, f.ataques[0]), xe0 + 2);
  assert.equal(extraDano(t, f, f.ataques[1]), xa0);

  //  com Mestre das Posturas, as duas ficam; a terceira tira a mais antiga
  const torre = poder('cavaleiro--torre-armada', 'Torre Armada', { classe: 'cavaleiro' });
  const m = ficha([{ classe: 'cavaleiro', nivel: 11 }], [muralha, pesado,
    { id: 'p-mp', pid: 'cavaleiro--mestre-das-posturas', nome: 'Mestre das Posturas', classe: 'cavaleiro', texto: ['Sem custo escrito.'] }, torre], 30);
  m.t.usarPoder(m.f, kM);
  const r2 = m.t.usarPoder(m.f, kP);
  assert.equal(r2.trocou, undefined);
  assert.equal(usos(m.f, kM).length + usos(m.f, kP).length, 2);
  //  a Torre Armada não é postura: não mexe nelas
  assert.equal(m.t.usarPoder(m.f, 'poder:' + torre.id).trocou, undefined);
  assert.equal(usos(m.f, kM).length + usos(m.f, kP).length, 2);
});

test('Xadrez de Batalha e o limite de PM por uso não atrapalham o que já existia (Ataque Especial)', () => {
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 9 }], [
    poder('guerreiro--xadrez-de-batalha', 'Xadrez de Batalha', { classe: 'guerreiro' })], 20);
  const d0 = t.defesa(f), r0 = t.valorPericia(f, 'reflexos');
  assert.equal(t.usarPoder(f, 'poder:p-guerreiro--xadrez-de-batalha').pm, 1);
  assert.equal(t.defesa(f), d0 + 2);
  assert.equal(t.valorPericia(f, 'reflexos'), r0 + 2);
  //  o Ataque Especial do guerreiro 9: dois a mais pela tabela (1 + 2 = 3 PM ≤ 9)
  assert.equal(t.maisMax(f, t.fonteAuto(f, 'fixa:guerreiro:Ataque Especial')), 2);
});

test('Inspiração do bardo: +2 PM por +1 a cada quatro níveis (Tormenta20 p. 44); o bônus entra também no ataque (Luta é perícia)', () => {
  const { t, f } = ficha([{ classe: 'bardo', nivel: 5 }], [], 20);
  const k = 'fixa:bardo:Inspiração', fo = t.fonteAuto(f, k), esp = f.ataques[0];
  assert.equal(t.maisMax(f, fo), 1);
  assert.equal(t.custoDoUso(f, fo, 1), 4);
  f.auto.f[k] = Object.assign(f.auto.f[k] || { l: '', e: {} }, { p: { mais: 1 } });
  const v0 = t.valorAtaque(f, esp), p0 = t.valorPericia(f, 'atletismo');
  assert.equal(t.usarPoder(f, k).pm, 4);
  assert.equal(t.valorPericia(f, 'atletismo'), p0 + 2);
  assert.equal(t.valorAtaque(f, esp), v0 + 2);
  t.rolarAtaqueFicha(f, 0, 'atq:0');
  assert.equal(usos(f, k)[0].serviu, 1, 'entrou no teste de Luta: serviu');
});

test('o normalizar guarda o uso da cena; a leitura do preço entende «gastar uma ação … e N PM»', () => {
  const { t } = ficha([{ classe: 'guerreiro', nivel: 1 }], [], 10);
  assert.deepEqual(json(t.limpaUsos([{ t: 5, pm: 2, dur: 'cena', serviu: 1, k: 'x', mais: 1 }, { t: 6, pm: 0, dur: 'outra' }])),
    [{ t: 5, pm: 2, mais: 1, dur: 'cena', serviu: 1, k: 'x' }, { t: 6, pm: 0 }]);
  assert.equal(t.pmSugerido('', 'Você pode gastar uma ação de movimento e 2 PM para analisar.').pm, 2);
  assert.equal(t.pmSugerido('', 'Pode gastar uma ação padrão e 3 PM.').pm, 3);
  assert.equal(t.pmSugerido('', 'Pode gastar uma ação completa e 1 PM.').pm, 1);
  assert.equal(t.pmSugerido('', 'Pode gastar uma hora e 1 PM.').pm, 1);
  assert.equal(t.pmSugerido('', 'A cada quatro níveis, pode gastar +2 PM para aumentar.').pm, 0, 'o PM a mais não é o preço');
  assert.equal(t.pmSugerido('', 'Você pode gastar 2 PM para invocar.').pm, 2, 'o jeito antigo continua');
  assert.equal(t.pmSugerido('', 'Gaste 2 PM para invocar.').pm, 2, 'o imperativo dos resumos das variantes');
  assert.equal(t.pmSugerido('', 'Gaste uma ação padrão e 1 PM para conversar.').pm, 1);
  //  ideia 45 (11/12/2026): mais 36 poderes diziam o preço de outro jeito
  assert.equal(t.pmSugerido('', 'Quando usa Forma Selvagem, você pode gastar +2 PM para assumir uma forma aberrante.').pm, 2, 'o +2 PM de quem muda outra habilidade é o preço dele');
  assert.equal(t.pmSugerido('', 'Você pode gastar 1 minuto e 2 PM para recuperar 2d4 PM.').pm, 2);
  assert.equal(t.pmSugerido('', 'Usar este poder gasta alguns minutos de interação e 3 PM.').pm, 3);
  assert.equal(t.pmSugerido('', 'Você pode gastar uma ação de movimento, 1 PM e uma bala para cobrir.').pm, 1);
  assert.equal(t.pmSugerido('', 'Pergaminhos permitem gastar +1 PM em aprimoramentos.').pm, 0, 'o que o item deixa fazer não é o preço');
  assert.equal(t.pmSugerido('', 'Recebe +1 PM para gastar em aprimoramentos.').pm, 0);
  assert.equal(t.pmSugerido('', 'Gaste 1 PM para receber +2. A cada quatro níveis, pode gastar +1 PM para aumentar o bônus.').pm, 1, 'a escala depois do preço');
});

test('a tabela: todo 🎬 tem efeito, o PM a mais é coerente e as correções do livro estão lá', () => {
  const { window } = ambiente();
  const U = window.GA_PODERES_USO, A = window.GA_PODERES_AUTO;
  const cena = Object.keys(U).filter(k => U[k].q === 'cena');
  assert.ok(cena.length >= 20);
  for (const k of cena) {
    assert.ok(Array.isArray(A[k]) && A[k].length, k + ' sem efeito');
    assert.ok(A[k].every(ef => ef.c), k + ': todo efeito do poder de cena nasce desligado (é o Usar que liga)');
    const m = U[k].mais;
    //  (ideia 41) o PM a mais soma um número ou troca o dado (os `passos` da Marca da Presa)
    if (m) assert.ok((m.v > 0 || A[k].some(ef => Array.isArray(ef.passos) && ef.passos.length > 1)) && (m.x || m.max != null || m.pm), k + ': o PM a mais precisa de escala, teto ou preço');
    if (U[k].postura) assert.equal(U[k].pm, 2, k + ': a postura custa 2 PM (p. 54)');
    assert.equal(U[k].fim, undefined, k + ': a cena não tem «fim» de turno');
  }
  //  En Garde: +2 na margem E na Defesa (Tormenta20 p. 48)
  assert.deepEqual(json(A['bucaneiro--en-garde'].map(e => e.a)), ['margem', 'defesa']);
  //  Revoada de Texugos: o +2 é no dano corpo a corpo e na Defesa; a RD é de cada texugo gasto (Deuses Menores p. 48)
  assert.deepEqual(json(A['revoada-de-texugos']), [{ a: 'dano', alc: 'cac', v: 2, c: 1 }, { a: 'defesa', v: 2, c: 1 }]);
});

test('45c: a Tomada Furtiva segue a regra das posturas (decisão dele) — 2 PM, a cena, e uma postura por vez com as do cavaleiro', () => {
  const corvo = { grupo: 'distincao', distincao: 'cavaleiro-do-corvo' };
  const tf = poder('dist-corvo-tomada-furtiva', 'Postura de Combate: Tomada Furtiva', corvo);
  const outro = poder('dist-corvo-outro', 'Outro do Corvo', corvo);
  const muralha = poder('cavaleiro--postura-de-combate-muralha-intransponivel', 'Postura de Combate: Muralha Intransponível', { classe: 'cavaleiro' });
  const kT = 'poder:' + tf.id, kM = 'poder:' + muralha.id;
  const { t, f } = ficha([{ classe: 'cavaleiro', nivel: 6 }], [tf, outro, muralha], 30);
  assert.equal(t.custoDoUso(f, t.fonteAuto(f, kT), 0), 2);
  assert.match(t.custoPmDe(f, kT, '', tf.texto.join(' '), tf.nome, 'poder').caixa, /2 PM <em>pela regra das posturas<\/em>/);
  const xa0 = extraDano(t, f, f.ataques[1]), xe0 = extraDano(t, f, f.ataques[0]), pm0 = t.pmAtual(f);
  assert.equal(t.usarPoder(f, kT).pm, 2);
  assert.equal(t.pmAtual(f), pm0 - 2);
  //  +2 à distância, e +1 a cada dois OUTROS poderes da distinção: com um só, ainda +2 (Heróis de Arton p. 141)
  assert.equal(extraDano(t, f, f.ataques[1]), xa0 + 2, 'o arco ganha');
  assert.equal(extraDano(t, f, f.ataques[0]), xe0, 'a espada não');
  //  assumir a Muralha tira a Tomada Furtiva (uma postura por vez, Tormenta20 p. 54)
  assert.deepEqual(json(t.usarPoder(f, kM).trocou), ['Postura de Combate: Tomada Furtiva']);
  assert.equal(usos(f, kT).length, 0);
  assert.equal(extraDano(t, f, f.ataques[1]), xa0);
});

// ── ×N (ideia 45d, 11/12/2026): o bônus que cresce na mesa ──
const valorDe = (t, f, alvo, nome) => (t.autoDe(f, alvo).find(x => x.nome === nome) || { v: 0 }).v;

test('45d ×N: Estudar o Adversário — ligar é a primeira vez, o + conta mais um, o − do ×1 desliga (Heróis de Arton p. 79)', () => {
  const ea = poder('estudar-o-adversario', 'Estudar o Adversário');
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }], [ea], 20);
  const k = 'poder:' + ea.id, fo = () => t.fonteAuto(f, k), [esp] = f.ataques;
  const v0 = t.valorAtaque(f, esp);
  assert.equal(t.pilhaMostra(f, fo()), 0, 'desligado: ×0');
  assert.ok(t.mudaPilha(f, fo(), 1));
  assert.equal(t.valorAtaque(f, esp), v0 + 2, 'o + do ×0 liga: o primeiro erro, +2');
  t.mudaPilha(f, fo(), 1); t.mudaPilha(f, fo(), 1);
  assert.equal(t.valorAtaque(f, esp), v0 + 6, 'três erros: +6');
  assert.match(t.faixaAuto(f, k), /×3 erros/);
  assert.match(t.blocoEfeitosEmJogo(f), /Estudar o Adversário[\s\S]*×3 erros/, 'e no «⚡ O que está me afetando agora»');
  t.mudaPilha(f, fo(), -1); t.mudaPilha(f, fo(), -1); t.mudaPilha(f, fo(), -1);
  assert.equal(t.valorAtaque(f, esp), v0, 'o − do ×1 desliga');
  assert.equal(f.auto.f[k].n, undefined, 'e a conta volta ao começo');
  //  quem ligou o interruptor antes do contador segue com o mesmo +2
  f.auto.f[k] = { l: '1', e: {} };
  assert.equal(t.valorAtaque(f, esp), v0 + 2);
  assert.equal(t.pilhaMostra(f, fo()), 1);
});

test('45d ×N: o teto limita o BÔNUS — o Sanguinário para na Força, e com Força 0 não soma (Heróis de Arton p. 79)', () => {
  const sg = poder('sanguinario', 'Sanguinário');
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }], [sg], 20);
  const k = 'poder:' + sg.id, fo = () => t.fonteAuto(f, k);
  for (let i = 0; i < 6; i++) t.mudaPilha(f, fo(), 1);
  assert.equal(t.pilhaMostra(f, fo()), 3, 'Força 3: o + para no ×3');
  assert.equal(valorDe(t, f, 'dano', 'Sanguinário'), 3);
  f.atributos.for = 0;
  assert.equal(valorDe(t, f, 'dano', 'Sanguinário'), 0, 'Força 0: +0, nunca negativo');
});

test('45d ×N: Sucesso Atrai Sucesso — 🎬 2 PM, começa em 0, cada crítico +2 até o Carisma; o ✕ zera (Heróis de Arton p. 60)', () => {
  const sas = poder('bucaneiro--sucesso-atrai-sucesso', 'Sucesso Atrai Sucesso', { grupo: 'classe', classe: 'bucaneiro' });
  const { t, f } = ficha([{ classe: 'bucaneiro', nivel: 5 }], [sas], 20);
  f.atributos.car = 5;
  const k = 'poder:' + sas.id, fo = () => t.fonteAuto(f, k), [esp] = f.ataques, x0 = extraDano(t, f, esp), pm0 = t.pmAtual(f);
  assert.equal(t.usarPoder(f, k).pm, 2);
  assert.equal(t.pmAtual(f), pm0 - 2);
  assert.equal(extraDano(t, f, esp), x0, 'pagou, e nenhum crítico ainda: +0');
  t.mudaPilha(f, fo(), 1);
  assert.equal(extraDano(t, f, esp), x0 + 2, 'um crítico: +2');
  t.mudaPilha(f, fo(), 1); t.mudaPilha(f, fo(), 1);
  assert.equal(t.pilhaMostra(f, fo()), 3, 'o + para em ⌈5 ÷ 2⌉');
  assert.equal(extraDano(t, f, esp), x0 + 5, 'seria +6; o Carisma 5 limita');
  t.tirarUso(f, k, usos(f, k)[0].t, true);
  assert.equal(t.pilhaMostra(f, fo()), 0, 'o ✕ do uso zera a conta');
  assert.equal(extraDano(t, f, esp), x0);
});

test('45d ×N: a virada do turno zera a Sequência de Golpes (menos o que contou neste turno); o Estudar o Adversário espera o 🧹', () => {
  const sg = poder('sequencia-de-golpes', 'Sequência de Golpes'), ea = poder('estudar-o-adversario', 'Estudar o Adversário');
  const { t, f, ini } = ficha([{ classe: 'guerreiro', nivel: 5 }], [sg, ea], 20);
  const kS = 'poder:' + sg.id, kE = 'poder:' + ea.id, n = k => t.pilhaMostra(f, t.fonteAuto(f, k));
  ini.K = '3:1:a';
  t.mudaPilha(f, t.fonteAuto(f, kS), 1); t.mudaPilha(f, t.fonteAuto(f, kS), 1);
  t.mudaPilha(f, t.fonteAuto(f, kE), 1);
  assert.equal(f.auto.f[kS].nk, '3:1:a', 'guarda o turno em que contou');
  assert.equal(t.inicioDoTurno(f, '3:1:a').saiu.length, 0, 'o outro aparelho atrasado não zera o deste turno');
  assert.equal(n(kS), 2);
  assert.deepEqual(json(t.inicioDoTurno(f, '4:1:a').saiu), ['Sequência de Golpes']);
  assert.equal(n(kS), 0, 'acabou o turno, acabou a sequência');
  assert.equal(n(kE), 1, 'o estudo é da cena');
  t.mudaPilha(f, t.fonteAuto(f, kS), 1);
  t.fimDoCombate(f);
  assert.equal(n(kS), 0, 'o fim do combate também zera o de turno');
  assert.equal(n(kE), 1);
  t.fimDaCena(f);
  assert.equal(n(kE), 0, 'o 🧹 zera o da cena');
  assert.doesNotMatch(t.blocoEfeitosEmJogo(f), /Estudar o Adversário/);
});

test('45d: Exército de Um Grupo Só — 🎬 2 PM e +2 POR aliado no bando (Heróis de Arton p. 95)', () => {
  const ex = poder('exercito-de-um-grupo-so', 'Exército de Um Grupo Só');
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }], [ex], 20);
  const k = 'poder:' + ex.id, fo = () => t.fonteAuto(f, k), [esp, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), va0 = t.valorAtaque(f, arco);
  assert.equal(t.usarPoder(f, k).pm, 2);
  assert.equal(t.valorAtaque(f, esp), v0 + 2, 'um aliado: o bando tem pelo menos um');
  t.mudaPilha(f, fo(), 1); t.mudaPilha(f, fo(), 1);
  assert.equal(t.valorAtaque(f, esp), v0 + 6, 'três aliados: +6');
  assert.equal(t.valorAtaque(f, arco), va0 + 6);
  assert.match(t.blocoEfeitosEmJogo(f), /×3 aliados/);
});

test('43: Conjurar Arma e Pólvora Sagrada — 🎬 1 PM, e o bônus só no ataque escolhido no cartão', () => {
  const ca = poder('conjurar-arma', 'Conjurar Arma'), ps = poder('polvora-sagrada', 'Pólvora Sagrada');
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }], [ca, ps], 20);
  const kC = 'poder:' + ca.id, kP = 'poder:' + ps.id, [esp, arco] = f.ataques;
  const v0 = t.valorAtaque(f, esp), va0 = t.valorAtaque(f, arco), xe0 = extraDano(t, f, esp), xa0 = extraDano(t, f, arco);
  assert.equal(t.usarPoder(f, kC).pm, 1);
  assert.equal(t.valorAtaque(f, esp), v0, 'sem o ataque escolhido, em nenhum');
  t.gravaAuto(f, t.fonteAuto(f, kC)).e = { i0: esp.id, i1: esp.id };
  assert.equal(t.valorAtaque(f, esp), v0 + 1, 'a arma conjurada: +1 no ataque');
  assert.equal(extraDano(t, f, esp), xe0 + 1, 'e no dano');
  assert.equal(t.valorAtaque(f, arco), va0, 'o arco não');
  t.gravaAuto(f, t.fonteAuto(f, kP)).e = { i0: arco.id, i1: arco.id };
  assert.equal(t.usarPoder(f, kP).pm, 1);
  assert.equal(extraDano(t, f, arco), xa0 + 2, 'as balas abençoadas: +2 no dano');
  assert.equal(t.margemAtq(f, arco), 19, 'e +1 na margem');
  assert.equal(extraDano(t, f, esp), xe0 + 1, 'a espada fica só com a Conjurar Arma');
});

test('42: o Baluarte é reação — vale do turno de quem ataca até o começo do seu, +2 por PM a mais a cada quatro níveis (Tormenta20 p. 53)', () => {
  const { t, f, ini } = ficha([{ classe: 'cavaleiro', nivel: 9 }], [], 20);
  const k = 'fixa:cavaleiro:Baluarte', fo = () => t.fonteAuto(f, k);
  assert.ok(fo(), 'a habilidade do 1º nível é fonte');
  assert.equal(t.maisMax(f, fo()), 2, 'no 9º: dois PM a mais (+4 no 5º, +6 no 9º)');
  const d0 = t.defesa(f), r0 = t.valorPericia(f, 'reflexos'), pm0 = t.pmAtual(f);
  ini.K = '2:1:inimigo'; ini.vez = false;
  assert.equal(t.usarPoder(f, k).pm, 1);
  assert.equal(t.defesa(f), d0 + 2);
  assert.equal(t.valorPericia(f, 'reflexos'), r0 + 2, 'e nos testes de resistência');
  assert.equal(usos(f, k)[0].k, '2:1:inimigo', 'nasce no turno de quem ataca, sem esperar o da ficha');
  t.fimDoTurno(f, '2:1:inimigo');
  assert.equal(t.defesa(f), d0 + 2, 'o fim do turno do inimigo não tira');
  ini.vez = true;
  t.inicioDoTurno(f, '2:2:a');
  assert.equal(t.defesa(f), d0, 'o começo do seu turno tira');
  assert.equal(t.pmAtual(f), pm0 - 1);
});

test('42: o Bloqueio Divino vale só contra aquele ataque — sai no fim do turno de quem atacou (Heróis de Arton p. 75)', () => {
  const bd = poder('paladino--bloqueio-divino', 'Bloqueio Divino', { grupo: 'classe', classe: 'paladino' });
  const { t, f, ini } = ficha([{ classe: 'paladino', nivel: 6 }], [bd], 20);
  const k = 'poder:' + bd.id, d0 = t.defesa(f);
  ini.K = '1:1:inimigo'; ini.vez = false;
  assert.equal(t.usarPoder(f, k).pm, 2);
  assert.equal(t.defesa(f), d0 + 5);
  t.fimDoTurno(f, '1:1:inimigo');
  assert.equal(t.defesa(f), d0);
});

test('42: o Feroz do orc — o ⏱ põe só o +2 do dano, de graça, até o fim do seu próximo turno (Ameaças de Arton p. 33)', () => {
  const orc = poder('raca-orc', 'Orc', { grupo: 'raca' });
  const { t, f, ini } = ficha([{ classe: 'guerreiro', nivel: 5 }], [orc], 20);
  const k = 'poder:' + orc.id, [esp, arco] = f.ataques;
  const x0 = extraDano(t, f, esp), xa0 = extraDano(t, f, arco), p0 = t.valorPericia(f, 'percepcao'), pm0 = t.pmAtual(f);
  ini.K = '1:1:inimigo'; ini.vez = false;
  assert.equal(t.usarPoder(f, k).pm, 0, 'de graça');
  assert.equal(extraDano(t, f, esp), x0 + 2, 'o +2 de sempre vira +4');
  assert.equal(extraDano(t, f, arco), xa0, 'o arco não é corpo a corpo nem de arremesso');
  assert.equal(t.valorPericia(f, 'percepcao'), p0, 'os outros efeitos da raça ficam como estavam');
  t.fimDoTurno(f, '1:1:inimigo');
  ini.vez = true; t.inicioDoTurno(f, '1:2:a');
  assert.equal(extraDano(t, f, esp), x0 + 2, 'no seu turno, ainda vale');
  t.fimDoTurno(f, '1:2:a');
  assert.equal(extraDano(t, f, esp), x0, 'e acaba no fim dele');
  assert.equal(t.pmAtual(f), pm0);
});

test('(g): a Ira Dracônica não soma sem pagar — 🎬 3 PM: RD 5 e +2 no ataque e no dano (Deuses de Arton p. 141)', () => {
  const ira = poder('dist-tirano-ira-draconica', 'Ira Dracônica', { grupo: 'distincao', distincao: 'tirano' });
  const { t, f } = ficha([{ classe: 'guerreiro', nivel: 5 }], [ira], 20);
  const k = 'poder:' + ira.id, [esp] = f.ataques, v0 = t.valorAtaque(f, esp), x0 = extraDano(t, f, esp);
  assert.equal(rdTotal(t, f), 0, 'sem pagar, nada');
  assert.equal(t.usarPoder(f, k).pm, 3);
  assert.equal(rdTotal(t, f), 5);
  assert.equal(t.valorAtaque(f, esp), v0 + 2);
  assert.equal(extraDano(t, f, esp), x0 + 2);
});
