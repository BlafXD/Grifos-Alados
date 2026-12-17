// ± O NÚMERO DO EFEITO EM ÁREA (12/12/2026, ideia 49): "já contar os benefícios
// automáticos". O texto do 🔆 é a fonte; a ficha de cada um e o card da criatura
// leem o mesmo número dele.
//
// O que estes testes seguram:
//   1. o leitor (D.lerEfeito) só entende o pedaço INTEIRO, e a volta dá o mesmo;
//   2. magias não se acumulam entre si (Tormenta20 p. 228) — nem no ataque, onde
//      o número chega por dois caminhos (a perícia e o ataque);
//   3. na ficha, a linha nasce sozinha, apaga fora da área, some com o 🔆, segue
//      o texto editado — e o que o jogador desligou ou tirou fica como ele deixou;
//   4. na criatura, o mesmo número entra no ataque, no dano, nos testes, na
//      Defesa e no deslocamento, e o ∑ desliga.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const D = (() => { const window = {}; vm.runInNewContext(ler('ficha-data.js'), { window }); return window.GA_FichaData; })();

test('± o leitor entende o que o livro e o site escrevem, e a volta dá o mesmo', () => {
  const le = (t, q) => json(D.lerEfeito(t, q)).map(m => [m.alc, m.v].concat(m.qual ? [m.qual] : []));
  assert.deepEqual(le('+2 em perícias, ataque e dano'), [['tudo', 2]]);
  assert.deepEqual(le('−2 em testes de perícia e rolagens de dano'), [['tudo', -2]]);
  assert.deepEqual(le('+1 em testes de ataque e rolagens de dano'), [['ataquedano', 1]]);
  assert.deepEqual(le('+2 na Defesa · +2 em testes de resistência'), [['defesa', 2], ['resistencia', 2]]);
  assert.deepEqual(le('+5 na Defesa e em testes de resistência'), [['defesa', 5], ['resistencia', 5]]);
  assert.deepEqual(le('RD trevas 10 · RD 5'), [['rd', 10, 'trevas'], ['rd', 5]]);
  assert.deepEqual(le('–1,5 m de deslocamento'), [['deslocamento', -1.5]], 'o traço do PDF e a vírgula');
  assert.deepEqual(le('+2 em Força, Destreza e Constituição'), [['atributo', 2, 'for'], ['atributo', 2, 'des'], ['atributo', 2, 'con']]);
  assert.deepEqual(le('+9 m de deslocamento · +10 em Atletismo'), [['deslocamento', 9], ['pericia', 10, 'atletismo']]);
  assert.deepEqual(le('Enjoado por 1d4 rodadas. +4 na Defesa'), [['defesa', 4]], 'o resto é lembrete');
  //  para quem é: a divindade e o tipo de quem lê
  const aura = '+5 na Defesa (devotos de Khalmyr: +10)';
  assert.deepEqual([le(aura), le(aura, { divindade: 'Khalmyr' }), le(aura, { divindade: 'Marah' })], [[['defesa', 5]], [['defesa', 10]], [['defesa', 5]]]);
  const cons = '−2 na Defesa (só mortos-vivos)';
  assert.deepEqual([le(cons), le(cons, { tipo: 'Morto-Vivo Médio' })], [[], [['defesa', -2]]]);
  //  o que NÃO é um número inteiro desta lista: só lembrete
  for (const t of ['O personagem sofre –2 em testes de perícia.', '+1 em ataque, testes e resistência', '+2 em testes de resistência (contra medo)', 'RD 10/mágico', '+3 em Ofício', 'cura 5 PV', '', null])
    assert.deepEqual(le(t), [], String(t));
  //  ida e volta
  const mods = [{ alc: 'tudo', v: 2 }, { alc: 'pericias', v: -1 }, { alc: 'ataquedano', v: 1 }, { alc: 'ataque', v: 3 }, { alc: 'dano', v: 4 }, { alc: 'defesa', v: 5 }, { alc: 'resistencia', v: 2 },
    { alc: 'deslocamento', v: 4.5 }, { alc: 'rd', v: 10, qual: 'fogo' }, { alc: 'rd', v: 5 }, { alc: 'atributo', v: 2, qual: 'for' }, { alc: 'atributo', v: 2, qual: 'con' }, { alc: 'pericia', v: -5, qual: 'percepcao' }];
  assert.deepEqual(json(D.lerEfeito(D.textoDoEfeito(mods))), mods.slice(0, 12).map(m => ({ alc: m.alc, v: m.v, qual: m.qual || '' })), 'no máximo 12 por texto');
  assert.deepEqual(json(D.porTurnoDoTexto('3d8+3 PV por turno')), { dado: '3d8+3', tipo: 'cura' });
  assert.deepEqual(json(D.porTurnoDoTexto('2d6 de dano de fogo por turno')), { dado: '2d6', tipo: 'dano' });
  assert.equal(D.porTurnoDoTexto('cura 5 PV'), null);
});

test('± o painel do Owlbear escreve um texto que a ficha entende (textoDoMod)', async () => {
  const L = await import('file://' + path.join(__dirname, '../owlbear/logica.js').replace(/\\/g, '/'));
  for (const alc of Object.keys(L.ALCANCES_MOD)) for (const v of [-3, 2]) {
    const t = L.textoDoMod({ alc, v });
    assert.deepEqual(json(D.lerEfeito(t)), [{ alc, v, qual: '' }], t);
    assert.equal(D.textoDoEfeito([{ alc, v }]), t, 'e os dois escrevem igual');
  }
});

test('± magias não se acumulam entre si (p. 228): conta a melhor e a pior, também no ataque', () => {
  const c = (l, a, k) => D.contaEfeitos(l, a, k), m = (alc, v, x) => Object.assign({ alc, v, magia: 1 }, x);
  assert.equal(c([m('defesa', 5), m('defesa', 2)], 'defesa'), 5);
  assert.equal(c([m('defesa', 5), m('defesa', -2), { alc: 'defesa', v: 1 }], 'defesa'), 4, 'o bônus e a penalidade contam; o que não é magia soma');
  assert.equal(c([m('tudo', 2, { soma: 1 }), m('pericias', 1)], 'pericia', 'luta'), 3, 'a que diz que se acumula, soma');
  assert.equal(c([m('resistencia', 2)], 'pericia', 'vontade'), 2); assert.equal(c([m('resistencia', 2)], 'pericia', 'luta'), 0);
  //  no ataque: +2 em perícias já entrou pela Luta; o +1 de ataque e dano (magia também) não soma por cima
  assert.equal(c([m('pericias', 2), m('ataquedano', 1)], 'ataque', 'luta'), 0);
  assert.equal(c([m('pericias', 1), m('ataquedano', 3)], 'ataque', 'luta'), 2, 'a Luta deu 1: faltam 2 para o melhor');
  assert.equal(c([{ alc: 'pericias', v: 2 }, { alc: 'ataquedano', v: 1 }], 'ataque', 'luta'), 1, 'sem magia: como sempre foi');
  assert.equal(c([m('atributo', 2, { qual: 'for' })], 'atributo', 'for'), 2); assert.equal(c([m('atributo', 2, { qual: 'for' })], 'atributo', 'des'), 0);
});

// ═══ A FICHA ═══════════════════════════════════════════════════════
function ficha(efs) {
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {}, GA_MAGIAS_EFEITO: { oracao: { n: 'Oração', soma: 1 }, bencao: { n: 'Bênção' } } };
  const doc = { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null, activeElement: null };
  const ctx = vm.createContext({ window, console, document: doc, localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['condicoes-data.js', 'ficha-data.js', 'ficha.js', 'efeitos-area.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { danoComExtras, danoCriticoExpr, rotuloExtras, sincronizarDeArea, atr, atrBase, valorPericia, valorAtaque, defesa, rdTotal, rdEmJogo, deslocamento, deslocamentoAgora, pvMax, pmMax, linhaEfeito, cobertaPor, blocoEfeitosArea, aoClicar }; window.GA_Ficha = {');
    if (a === 'efeitos-area.js') s = s.replace('window.GA_EfeitosArea = {', 'window.__por = e => { efeitos = e; lidoDe = "@local"; }; window.GA_EfeitosArea = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.__por(efs || {});
  window.GA_Ficha.criarEabrir({ id: 'a', nome: 'Aria', divindade: 'Khalmyr', deslocamento: 9, classes: [{ classe: 'guerreiro', nivel: 5 }], atributos: { for: 3, des: 2, con: 2, int: 0, sab: 1, car: 0 },
    ataques: [{ id: 'q', nome: 'Espada', pericia: 'luta', dano: '1d8' }] });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  return { t, f, window, por: e => { window.__por(e); return t.sincronizarDeArea(); }, clicar: (acao, d) => t.aoClicar({ target: { closest: () => ({ dataset: Object.assign({ acao }, d) }) } }) };
}
const ea = (o) => Object.assign({ nome: 'Oração', bonus: '+2 em perícias, ataque e dano', contrario: '−2 em perícias, ataque e dano', de: 'Bhardo', duracao: 'cena', criadoEm: 1, alvos: { x: { rel: 'aliado', nome: 'Aria', fichaId: 'a' } } }, o);

test('⚡ a linha nasce sozinha e soma; fora da área apaga, e some quando o 🔆 acaba', () => {
  const { t, f, por } = ficha();
  const luta = t.valorPericia(f, 'luta'), atq = t.valorAtaque(f, f.ataques[0]), def = t.defesa(f);
  assert.equal(por({ e1: ea({}) }), true);
  assert.deepEqual(json(f.efeitosEmJogo), [{ id: 'ea_e1_0', fonte: 'Oração (Bhardo)', valor: 2, alcance: 'tudo', pericia: '', duracao: 'cena', somar: true, ativo: true, deArea: 'e1', auto: 1, tx: '+2 em perícias, ataque e dano', magia: 1, soma: 1, sala: '@local' }]);
  assert.deepEqual([t.valorPericia(f, 'luta'), t.valorAtaque(f, f.ataques[0]), t.defesa(f)], [luta + 2, atq + 2, def], 'uma vez só no ataque; a Defesa não é teste');
  assert.equal(por({ e1: ea({}) }), false, 'a mesma lista: nada muda (não fica gravando a ficha)');
  //  saiu da área
  por({ e1: ea({ alvos: { x: { rel: 'aliado', nome: 'Zé', fichaId: 'z' } } }) });
  assert.deepEqual([f.efeitosEmJogo[0].ativo, t.valorPericia(f, 'luta')], [false, luta]);
  //  virou o inimigo: o outro lado do texto
  por({ e1: ea({ alvos: { x: { rel: 'inimigo', nome: 'Aria', fichaId: 'a' } } }) });
  assert.deepEqual([f.efeitosEmJogo[0].ativo, f.efeitosEmJogo[0].valor, t.valorPericia(f, 'luta')], [true, -2, luta - 2]);
  por({});
  assert.deepEqual(json(f.efeitosEmJogo), [], 'a área acabou: a linha que a ficha criou sai');
});

test('⚡ o ∑ desligado fica desligado; a linha tirada não volta, e o botão a traz', () => {
  const { t, f, por, clicar } = ficha();
  por({ e1: ea({ bonus: '+2 na Defesa · +2 em testes de resistência' }) });
  assert.deepEqual(json(f.efeitosEmJogo.map(x => [x.id, x.alcance, x.valor])), [['ea_e1_0', 'defesa', 2], ['ea_e1_1', 'resistencia', 2]]);
  const vont = t.valorPericia(f, 'vontade'), lut = t.valorPericia(f, 'luta');
  clicar('efeito-somar', { i: '1' });
  por({ e1: ea({ bonus: '+2 na Defesa · +2 em testes de resistência' }) });
  assert.deepEqual([t.valorPericia(f, 'vontade'), t.valorPericia(f, 'luta')], [vont - 2, lut], 'a resistência só toca Fortitude, Reflexos e Vontade');
  clicar('efeito-somar', { i: '1' });
  //  o mestre mudou o texto: o número acompanha; o valor que o jogador mexeu à mão fica, se o texto é o mesmo
  f.efeitosEmJogo[0].valor = 7;
  por({ e1: ea({ bonus: '+2 na Defesa · +4 em testes de resistência' }) });
  assert.deepEqual(json(f.efeitosEmJogo.map(x => x.valor)), [7, 4]);
  //  ✕ tirou a Defesa: não volta enquanto este 🔆 existir
  clicar('tira-efeito', { i: '0' });
  por({ e1: ea({ bonus: '+2 na Defesa · +4 em testes de resistência' }) });
  assert.deepEqual(json([f.efeitosEmJogo.map(x => x.id), f.areaNao]), [['ea_e1_1'], ['ea_e1_0']]);
  clicar('tira-efeito', { i: '0' });
  clicar('efeito-puxar', { id: 'e1' });
  assert.deepEqual(json(f.efeitosEmJogo.map(x => [x.id, x.valor])), [['ea_e1_0', 2], ['ea_e1_1', 4]], '«Somar no painel» traz as duas de novo');
  //  🧹 limpar os de cena, com o 🔆 ainda lá: também não voltam sozinhas
  clicar('limpar-cena', {});
  por({ e1: ea({ bonus: '+2 na Defesa · +4 em testes de resistência' }) });
  assert.equal(f.efeitosEmJogo.length, 0);
  por({});
  assert.equal(f.areaNao, undefined, 'o 🔆 acabou: a lista do que foi tirado some');
});

test('⚡ o que foi puxado à mão antes continua dele, e o texto sem número é só lembrete', () => {
  const { f, por } = ficha();
  f.efeitosEmJogo.push({ id: 'm', fonte: 'Oração', valor: 2, alcance: 'tudo', pericia: '', duracao: 'cena', somar: true, ativo: true, deArea: 'e1' });
  por({ e1: ea({}), e2: ea({ nome: 'Abalado', bonus: 'O personagem sofre –2 em testes de perícia.' }) });
  assert.deepEqual(json(f.efeitosEmJogo.map(x => x.id)), ['m'], 'não conta duas vezes, e a condição não vira número por aqui');
});

test('⚡ atributo, RD e deslocamento: entram em tudo o que fazem, menos PV e PM; magia embaixo de magia diz por que não soma', () => {
  const { t, f, por } = ficha();
  const antes = [t.pvMax(f), t.pmMax(f), t.atr(f, 'for'), t.valorPericia(f, 'luta'), t.defesa(f)];
  por({ e1: ea({ nome: 'Físico Divino', magia: 'Físico Divino', bonus: '+2 em Força, Destreza e Constituição' }), e2: ea({ nome: 'Pele', bonus: 'RD 5 · RD trevas 10' }), e3: ea({ nome: 'Trilha', bonus: '+3 m de deslocamento' }) });
  assert.deepEqual([t.pvMax(f), t.pmMax(f), t.atr(f, 'for'), t.valorPericia(f, 'luta'), t.defesa(f)], [antes[0], antes[1], antes[2] + 2, antes[3] + 2, antes[4] + 2], 'a Constituição não dá PV');
  assert.equal(t.atrBase(f, 'for'), 3, 'o atributo escrito não muda');
  assert.equal(t.rdTotal(f).v, 5, 'a RD de um tipo só não entra no total');
  assert.deepEqual(json(t.rdEmJogo(f)), [{ v: 5, tipo: '', fonte: 'Pele (Bhardo)' }, { v: 10, tipo: 'trevas', fonte: 'Pele (Bhardo)' }]);
  assert.equal(t.deslocamentoAgora(f).m, t.deslocamento(f) + 3);
  //  duas magias na Defesa: só a maior, e a outra diz por quê
  por({ e4: ea({ nome: 'Escudo da Fé', magia: 'Escudo da Fé', bonus: '+2 na Defesa' }), e5: ea({ nome: 'Armadura', magia: 'x', bonus: '+5 na Defesa' }) });
  assert.equal(t.defesa(f), antes[4] + 5);
  const menor = f.efeitosEmJogo.find(x => x.deArea === 'e4');
  assert.equal(t.cobertaPor(f, menor).deArea, 'e5');
  assert.match(t.linhaEfeito(f, menor, 0), /não soma: Armadura \(Bhardo\) já vale aqui/);
  assert.match(t.linhaEfeito(f, Object.assign({}, menor, { alcance: 'atributo', pericia: 'for' }), 0), /<option value="for" selected>Força<\/option>/);
});

test('🌀 "Cego e Em Chamas" são duas condições: entram as duas, e saem as duas', () => {
  const { f, window } = ficha();
  assert.deepEqual(json(D.separarCondicoes('Cego e Em Chamas')), ['Cego', 'Em Chamas']);
  assert.deepEqual([json(D.separarCondicoes('Caído')), json(D.separarCondicoes('')), json(D.separarCondicoes(null))], [['Caído'], [], []]);
  const F = window.GA_Ficha;
  assert.equal(F.aplicarDeFora('a', { condicao: 'Cego e Em Chamas' }), 'condição Cego · condição Em Chamas');
  assert.deepEqual(json(f.condicoes), ['cego', 'em-chamas']);
  assert.equal(F.desfazerCondicao('a', { condicao: 'Cego e Em Chamas' }), 'Cego e Em Chamas');
  assert.deepEqual(json(f.condicoes), []);
  F.aplicarDeFora('a', { condicao: 'Caído' });
  assert.match(F.aplicarDeFora('a', { tirarCondicao: 'Caído' }), /Caído retirada/);
});

// ═══ A CRIATURA ════════════════════════════════════════════════════
function combates(efs, criaturas) {
  const pub = [];
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11, avaliar: e => ({ total: 20, detalhe: e, dados: [{ lados: 20, rolls: [11] }] }) },
    GA_Rolagens: { publicar: e => pub.push(e), rolarEPublicar: () => ({}) }, GA_MAGIAS_EFEITO: { oracao: { n: 'Oração', soma: 1 } } };
  const doc = { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null };
  const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, document: doc, localStorage: { getItem: () => null, setItem() {} } });
  for (const a of ['ficha-data.js', 'efeitos-area.js', 'monstros.js']) {
    let s = ler(a);
    if (a === 'efeitos-area.js') s = s.replace('window.GA_EfeitosArea = {', 'window.__efs = e => { efeitos = e; }; window.GA_EfeitosArea = {');
    if (a === 'monstros.js') s = s.replace('window.GA_Monstros = {', 'window.__por = d => { dados = d; }; window.__m = { testeDaCriatura, construirBarraEfeitos, blocoAtaqueBotoes, modsDaArea }; window.GA_Monstros = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.__efs(efs);
  window.__por({ painel: criaturas.map(c => c.id), sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas }] }] });
  return { C: window.GA_Combates, m: window.__m, pub };
}
test('± na criatura: o −2 da Oração entra no ataque, no dano e nos testes; a Defesa vai ao alvo; o ∑ desliga', () => {
  const st = { pv: { padrao: '50', atual: '' }, defesa: { padrao: '20', atual: '' }, fortitude: { padrao: '+8', atual: '' }, percepcao: { padrao: '+4', atual: '' }, deslocamento: { padrao: '9m', atual: '' } };
  const ogro = { id: 'c1', nome: 'Ogro', nd: '3', situacao: {}, distincoes: [], distincoesAtivos: [], condicoesAtivas: [], statusMorte: null, tipoTamanho: 'Humanoide Grande', stats: st, ataques: 'Corpo a Corpo Clava +12 (2d8+8).' };
  const alvo = { y: { rel: 'inimigo', nome: 'Ogro', criaturaId: 'c1' } };
  const efs = { e1: ea({ alvos: alvo }), e2: ea({ nome: 'Lama', contrario: '−3 na Defesa · −3 m de deslocamento', alvos: alvo }), e3: ea({ nome: 'Consagrar', contrario: '−2 na Defesa (só mortos-vivos)', alvos: alvo }) };
  const { C, m } = combates(efs, [ogro]);
  const o = C.emCombate()[0];
  assert.deepEqual([o.ficha.ataques[0].bonus, o.ficha.ataques[0].dado, o.ficha.ataques[0].nota], ['+10', '2d8+6', '🔆 Oração −2, 🔆 dano −2']);
  assert.deepEqual([o.resist.fortitude, o.ficha.testes.percepcao], [6, 2]);
  assert.equal(o.defesaAlvo, 17, 'a Consagrar é só para morto-vivo');
  assert.equal(o.deslocAgora.m, 6);
  assert.equal(m.testeDaCriatura(ogro, 0, 'fortitude').nota, ' (8 base − 2 🔆 Oração)');
  assert.match(m.blocoAtaqueBotoes(ogro, '', 0), /data-expr="1d20\+10"[\s\S]*data-expr="2d8\+6"[\s\S]*🔆 Oração −2">💥 dano 🔆/);
  assert.equal(ogro.ataques, 'Corpo a Corpo Clava +12 (2d8+8).', 'o que está escrito não muda');
  //  o ∑ do chip
  assert.match(m.construirBarraEfeitos(ogro, 'data-x'), /data-acao="area-cr-soma" data-ea="e1" data-x aria-pressed="true"/);
  ogro.areaNao = ['e1'];
  assert.equal(C.emCombate()[0].ficha.ataques[0].bonus, '+12');
  assert.match(m.construirBarraEfeitos(ogro, ''), /data-ea="e1"  aria-pressed="false"/);
  //  duas condições de uma vez também na criatura
  assert.match(C.aplicar('c1', { condicao: 'Cego e Em Chamas' }), /Cego.*Em Chamas/);
  assert.deepEqual([ogro.condicoesAtivas.length, /Cego.*Em Chamas/.test(C.aplicar('c1', { condicao: 'Cego e Em Chamas', tirar: true })), ogro.condicoesAtivas.length], [2, true, 0]);
  //  o morto-vivo
  ogro.areaNao = undefined; ogro.tipoTamanho = 'Morto-vivo Grande';
  assert.equal(C.emCombate()[0].defesaAlvo, 15);
});

test('🎲 63c: o dado no dano dos aliados («+1d8+5 em rolagens de dano») entra na rolagem de dano, sem dobrar no crítico', () => {
  //  o leitor e a volta
  const tx = '+5 em testes de perícia, +1d8+5 em rolagens de dano e +2 em Defesa';
  assert.deepEqual(json(D.lerEfeito(tx)), [{ alc: 'pericias', v: 5, qual: '' }, { alc: 'dano', v: 5, qual: '', dado: '1d8' }, { alc: 'defesa', v: 2, qual: '' }]);
  assert.deepEqual(json(D.lerEfeito('+1d10 em rolagens de dano')), [{ alc: 'dano', v: 0, qual: '', dado: '1d10' }]);
  assert.deepEqual(json(D.lerEfeito('+1d6 no dano corpo a corpo')), [{ alc: 'dano', v: 0, qual: 'luta', dado: '1d6' }]);
  assert.equal(D.textoDoEfeito([{ alc: 'dano', v: 5, qual: '', dado: '1d8' }]), '+1d8+5 em rolagens de dano');
  assert.deepEqual(json(D.lerEfeito(D.textoDoEfeito([{ alc: 'dano', v: 0, qual: '', dado: '1d10' }]))), [{ alc: 'dano', v: 0, qual: '', dado: '1d10' }]);
  //  na ficha: as Táticas Supremas do general nos aliados
  const { t, f, por } = ficha();
  const a = f.ataques[0], antes = t.danoComExtras(a, f).expr;
  por({ e9: ea({ nome: 'Táticas Supremas', de: 'Von Krauser', bonus: tx, duracao: 'cena' }) });
  const l = f.efeitosEmJogo.find(x => x.dado);
  assert.ok(l, 'a linha do dano leva o dado');
  assert.deepEqual([l.valor, l.dado, l.alcance], [5, '1d8', 'dano']);
  const d = t.danoComExtras(a, f).expr;
  assert.match(d, /\+1d8/, 'o dado entra na rolagem');
  assert.match(d, /\+5$|\+5\b/, 'o +5 também');
  assert.notEqual(d, antes);
  assert.match(t.rotuloExtras(a, f), /1d8 Táticas Supremas \(Von Krauser\)/);
  //  no crítico, os dados da arma dobram; o do efeito entra uma vez
  const c = t.danoCriticoExpr(a, 2, f);
  assert.match(c, /^2d8[^d]*\+1d8\b/, 'a espada dobra (2d8) e o 1d8 do efeito entra uma vez: ' + c);
  assert.equal((c.match(/\b1d8\b/g) || []).length, 1, c);
  //  o ∑ desligado: o dado sai junto
  l.somar = false;
  assert.doesNotMatch(t.danoComExtras(a, f).expr.replace(/^1d8/, ''), /1d8/);
});

test('⏱ 63a: o 🔆 de rodadas vence logo antes da mesma Iniciativa, N rodadas depois (Tormenta20 p. 233)', () => {
  const { window } = ficha();
  const E = window.GA_EfeitosArea;
  assert.deepEqual(json(E._rodadasDe('1 rodada')), { n: 1 });
  assert.deepEqual(json(E._rodadasDe('3 rodadas')), { n: 3 });
  assert.deepEqual(json(E._rodadasDe('Até o fim da rodada')), { fim: true });
  assert.equal(E._rodadasDe('cena'), null);
  assert.equal(E._rodadasDe('1d4 rodadas'), null, 'o dado não dá para saber');
  assert.equal(E._rodadasDe('sustentada'), null);
  const efs = { a: { duracao: '1 rodada' }, b: { duracao: '3 rodadas' }, c: { duracao: 'até o fim da rodada' }, d: { duracao: 'cena' } };
  const vistos = { a: { r: 2, v: 'L1' }, b: { r: 2, v: 'L1' }, c: { r: 2, v: 'L3' }, d: { r: 1, v: 'L1' } };
  const v = (r, vez) => json(E._venceram(efs, vistos, r, vez)).sort();
  assert.deepEqual(v(2, 'L2'), [], 'a mesma rodada: nada');
  assert.deepEqual(v(3, 'L0'), ['c'], 'a rodada virou: sai o «até o fim da rodada»; o de 1 rodada espera a vez de L1');
  assert.deepEqual(v(3, 'L1'), ['a', 'c'], 'a vez voltou a L1: 1 rodada depois');
  assert.deepEqual(v(4, 'L2'), ['a', 'c'], 'L1 saiu da lista: na rodada seguinte, sai de qualquer jeito');
  assert.deepEqual(v(5, 'L1'), ['a', 'b', 'c'], '3 rodadas depois, na vez de L1');
  assert.deepEqual(json(E._venceram(efs, {}, 9, 'L1')), [], 'o que não foi visto nascer não sai');
});
