// 🧬 Dádivas de Aharadak (Ameaças de Arton p. 61–62), 08/12/2026: cinco
// simbiontes no grupo Tormenta dos poderes, que "contam como dois poderes da
// Tormenta"; a Armadura do Devorador e o Flagelo viram peça da Defesa.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente(extra) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  window.window = window;
  Object.assign(window, extra || {});
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { totalDaTormenta, blocoTormenta, SIMB_PECA, blocoPecaSimbionte, armaduraPesada, defesa, valorFonteDefesa, novaFonteDeHab, DEF_HABS, cdImplante, blocoImplante, marcarImplante, vestidosDaFicha, linhaVestidos, aoClicar, cartaoPoder }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
const tem = (h, txt, msg) => assert.ok(String(h).includes(txt), msg + ' — faltou: ' + txt);
const poder = (w, id) => { const b = w.GA_PODERES.find(p => p.id === id); return { pid: b.id, nome: b.nome, grupo: b.grupo, texto: b.texto }; };

test('os cinco simbiontes estão no grupo Tormenta, com preço e página', () => {
  const { window } = ambiente();
  const s = window.GA_PODERES.filter(p => p.simbionte);
  assert.deepEqual(JSON.parse(JSON.stringify(s.map(p => p.nome))), ['Armadura do Devorador', 'Asas do Devorador', 'Flagelo do Devorador', 'Mente do Devorador', 'Olhos do Devorador']);
  assert.ok(s.every(p => p.grupo === 'tormenta' && p.vale === 2 && p.livro === 'ameacas' && p.pagina === 62 && p.preco > 0));
  assert.equal(window.GA_PODERES_GRUPOS.find(g => g.chave === 'tormenta').quantos, window.GA_PODERES.filter(p => p.grupo === 'tormenta').length);
});
test('o simbionte conta como DOIS poderes da Tormenta (na escala e no Carisma)', () => {
  const { api, t, window } = ambiente();
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }], poderes: [poder(window, 'armadura-do-devorador'), poder(window, 'antenas')] });
  const f = api.minhasFichas()[0];
  assert.equal(t.totalDaTormenta(f), 3);
  const h = t.blocoTormenta(f);
  assert.match(h, /3 contando/);
  assert.match(h, /simbionte: conta como 2/);
  assert.match(h, /Carisma <strong>−2<\/strong>/, '3 poderes: 1 pelo primeiro + 1 a cada dois outros');
});
test('o botão do cartão põe a Armadura do Devorador desativada, pesada, +10 e penalidade 3', () => {
  const { api, t } = ambiente();
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }], atributos: { con: 4 } });
  const f = api.minhasFichas()[0];
  const s = t.SIMB_PECA['armadura-do-devorador'];
  assert.match(t.blocoPecaSimbionte(f, 'armadura-do-devorador'), /Pôr como armadura/);
  f.equipDefesa.armadura = { nome: s.nome, defesa: s.defesa, penalidade: s.penalidade, ativo: s.ativo, notas: s.notas, aberto: false, pesada: true };
  assert.match(t.blocoPecaSimbionte(f, 'armadura-do-devorador'), /disabled/);
  const casca = t.novaFonteDeHab(t.DEF_HABS.find(h => h.k === 'casca-grossa'));
  f.defesa.fontes.push(casca);
  const d0 = t.defesa(f);
  f.equipDefesa.armadura.ativo = true;
  assert.equal(t.defesa(f), d0 + 10 - 4, 'ativada: +10 da armadura, e a Casca Grossa perde o Con 4 (fica o +1 do 7º)');
});

// ── A IMPLANTAÇÃO QUE FALHOU (pedido dele, 08/12/2026: o Flagelo de um jogador
//    falhou no teste de Con). Na falha, o livro troca o "vale por dois poderes
//    da Tormenta" pela perda de 1 ponto de Carisma (Ameaças p. 61).
test('o simbionte que FALHOU não conta como poder da Tormenta e custa 1 de Carisma', () => {
  const { api, t, window } = ambiente();
  const flagelo = Object.assign(poder(window, 'flagelo-do-devorador'), { implante: 'falhou' });
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }], poderes: [flagelo, poder(window, 'antenas')] });
  const f = api.minhasFichas()[0];
  assert.equal(f.poderes[0].implante, 'falhou', 'o estado sobrevive ao normalizar');
  assert.equal(t.totalDaTormenta(f), 1, 'só as Antenas contam');
  const h = t.blocoTormenta(f);
  tem(h, 'Carisma <strong>−2</strong>', '1 pelas Antenas + 1 pelo simbionte que falhou');
  assert.match(h, /simbionte que falhou: não conta; custa 1 de Carisma/);
  assert.match(h, /o que falhou não conta/);
  f.poderes.splice(1, 1);
  assert.equal(t.totalDaTormenta(f), 0);
  tem(t.blocoTormenta(f), 'Carisma <strong>−1</strong>', 'sozinho: só o 1 de Carisma (como a mesa dele já fazia)');
  tem(t.blocoTormenta(f), '+ 1 por simbionte que falhou na implantação', 'e diz de onde vem');
  f.poderes[0].implante = 'ok';
  assert.equal(t.totalDaTormenta(f), 2, 'passou: volta a valer 2');
  tem(t.blocoTormenta(f), 'Carisma <strong>−1</strong>', 'passou: 1 pelo primeiro poder');
  api.criarEabrir({ id: 'b', nome: 'X', poderes: [Object.assign(poder(window, 'olhos-do-devorador'), { implante: 'talvez' })] });
  assert.equal(api.minhasFichas().find(x => x.id === 'b').poderes[0].implante, '', 'valor estranho vira "não marcado"');
});
test('a CD da implantação, o 🎲 que marca o resultado, e o que falhou desliga a peça na Defesa', () => {
  let total = 15;
  const pub = [];
  const { api, t, window } = ambiente({ GA_Dados: { avaliar() {} }, GA_Rolagens: { rolarEPublicar: (e, r) => { pub.push([e, r]); return { total, detalhe: '' }; } } });
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }], atributos: { con: 2 },
    poderes: [poder(window, 'antenas'), poder(window, 'armadura-do-devorador'), poder(window, 'flagelo-do-devorador')] });
  const f = api.minhasFichas()[0];
  assert.equal(t.cdImplante(f, f.poderes[2]), 13, '10 + Antenas (1) + Armadura (2): o próprio Flagelo fica de fora');
  tem(t.blocoImplante(f, f.poderes[2], 2), 'Constituição <strong>CD 13</strong>', 'a CD');
  tem(t.blocoImplante(f, f.poderes[2], 2), '🎲 Rolar 1d20+2', 'o botão com a Con');
  const clicar = (acao, i, v) => t.aoClicar({ target: { closest: () => ({ dataset: { acao, i: String(i), v } }) } });
  clicar('simb-rolar', 2);
  assert.deepEqual(pub[0], ['1d20+2', 'Brakk · implantar Flagelo do Devorador (Constituição, CD 13)']);
  assert.equal(f.poderes[2].implante, 'ok', '15 contra 13: passou');
  //  o Flagelo vira escudo; aí a implantação "falha" à mão: o escudo sai da conta
  const s = t.SIMB_PECA['flagelo-do-devorador'];
  f.equipDefesa.escudo = { nome: s.nome, defesa: s.defesa, penalidade: s.penalidade, ativo: true, notas: '', aberto: false };
  const d0 = t.defesa(f);
  clicar('simb-implante', 2, 'falhou');
  assert.equal(f.poderes[2].implante, 'falhou');
  assert.equal(f.equipDefesa.escudo.ativo, false, 'o escudo que não funciona fica desligado');
  assert.equal(t.defesa(f), d0 - 1);
  tem(t.blocoImplante(f, f.poderes[2], 2), 'ficou <strong>desligada</strong>', 'avisa da peça');
  assert.doesNotMatch(t.cartaoPoder(f, f.poderes[2], 2, 0, 1), /Pôr como escudo/, 'o que falhou não oferece a peça');
  assert.match(t.cartaoPoder(f, f.poderes[2], 2, 0, 1), /✖ implantação falhou/);
  clicar('simb-implante', 2, '');
  assert.equal(f.poderes[2].implante, '', '↺ volta a não marcado');
  total = 4;
  clicar('simb-rolar', 1);
  assert.equal(f.poderes[1].implante, 'falhou', '4 contra a CD da Armadura: falhou');
  assert.equal(t.totalDaTormenta(f), 3, 'sobram Antenas (1) + Flagelo (2)');
});
test('🎲 a implantação: 20 natural passa e 1 natural falha, não importa a CD (p. 221)', () => {
  let total = 15, nat = 13;
  const { api, t, window } = ambiente({ GA_Dados: { avaliar() {} },
    GA_Rolagens: { rolarEPublicar: () => ({ total, detalhe: '', dados: [{ lados: 20, rolls: [nat] }] }) } });
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }], atributos: { con: 2 },
    poderes: [poder(window, 'antenas'), poder(window, 'armadura-do-devorador'), poder(window, 'flagelo-do-devorador')] });
  const f = api.minhasFichas()[0];
  const clicar = (acao, i, v) => t.aoClicar({ target: { closest: () => ({ dataset: { acao, i: String(i), v } }) } });
  total = 30; nat = 1;
  clicar('simb-rolar', 2);
  assert.equal(f.poderes[2].implante, 'falhou', '1 natural: falha, mesmo com 30 contra 13');
  total = 5; nat = 20;
  clicar('simb-rolar', 2);
  assert.equal(f.poderes[2].implante, 'ok', '20 natural: passa, mesmo com 5 contra 13');
});
test('👕 os itens vestidos: os marcados na mochila e os simbiontes, mesmo o que falhou; Costas Largas dá mais um', () => {
  const { api, t, window } = ambiente();
  api.criarEabrir({ id: 'a', nome: 'Brakk', classes: [{ classe: 'lutador', nivel: 7 }],
    inventario: [{ nome: 'Anel de Proteção', vestido: true }, { nome: 'Manto Élfico', vestido: true }, { nome: 'Corda' }],
    poderes: [Object.assign(poder(window, 'flagelo-do-devorador'), { implante: 'falhou' }), poder(window, 'armadura-do-devorador')] });
  const f = api.minhasFichas()[0];
  assert.equal(f.inventario[2].vestido, false);
  const v = t.vestidosDaFicha(f);
  assert.deepEqual(JSON.parse(JSON.stringify(v.lista.map(x => [x.nome, x.simb, x.falho]))),
    [['Anel de Proteção', false, false], ['Manto Élfico', false, false], ['Flagelo do Devorador', true, true], ['Armadura do Devorador', true, false]]);
  assert.equal(v.limite, 4);
  tem(t.linhaVestidos(f), '4 de 4</strong> itens vestidos', 'a conta');
  tem(t.linhaVestidos(f), 'Flagelo do Devorador <em>(simbionte, falhou)</em>', 'o que falhou conta');
  assert.doesNotMatch(t.linhaVestidos(f), /passou do limite/);
  f.inventario[2].vestido = true;
  tem(t.linhaVestidos(f), '5 de 4', 'um a mais');
  tem(t.linhaVestidos(f), '⚠ passou do limite', 'o aviso');
  f.poderes.push(poder(window, 'costas-largas'));
  tem(t.linhaVestidos(f), '5 de 5</strong> itens vestidos <em>(+1 de Costas Largas)</em>', 'Costas Largas');
  tem(t.blocoImplante(f, f.poderes[0], 0), 'ocupa 1 dos 5 itens vestidos (5 em uso', 'o cartão do simbionte diz quantos');
  f.inventario.forEach(it => { it.vestido = false; });
  f.poderes = [];
  assert.equal(t.linhaVestidos(f), '', 'nada vestido: nada na tela');
});
