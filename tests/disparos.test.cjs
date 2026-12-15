// 💥 O pop-up do dano do jogador (js/disparos.js — 12/12/2026, ideia 50): o que
// fica esperando decisão, a metade que já veio pronta, e o "Aplicar a quem
// faltou" do mestre. Tudo com o Firebase de mentira; nada sai daqui.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente({ uid = 'ana', mestre = false, aqui = [], dados = {}, trazer = [] } = {}) {
  let aoMesa = null;
  const escritas = [], ouvintes = {}, relogio = [], aplicadas = [], chamados = [];
  const db = { ref: p => ({
    on(ev, cb) { ouvintes[p] = cb; cb({ val: () => dados[p] || null }); return cb; }, off() {},
    set(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    update(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    transaction(fn) { const v = fn(null); escritas.push([p, j(v === undefined ? null : v)]); return Promise.resolve({ committed: v !== undefined }); },
  }) };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {},
    appendChild() {}, insertBefore() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {}, innerHTML: '', textContent: '', value: '' });
  const window = {
    GA_esc: s => String(s ?? ''), confirm: () => true, alert(m) { throw new Error(m); },
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: { ehDaqui: id => aqui.includes(id), aplicarDeFora: (id, acao) => { aplicadas.push([id, j(acao)]); return 'ok'; }, aoMudar() {},
      podeTrazer: id => trazer.includes(id), vidaDe: () => ({ atual: 45, temp: 0, max: 60 }) },
    GA_FichaData: { PERICIAS: [{ chave: 'reflexos', nome: 'Reflexos' }], ATRIBUTOS: [] }, GA_CONDICOES: { LISTA: [], TIPOS: [] },
    GA_AvisoVez: { chegou: (t, c) => chamados.push([t, c]) },
    GA_Dados: { avaliar: () => ({ total: 10 * (1 + window.rolagens++) }), rolar: () => 12 }, rolagens: 0,
  };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/disparos.js'), 'utf8'), {
    window, console, Promise, Date, Math, JSON, Object, Number, String, Set,
    document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: el() },
    setTimeout: fn => { relogio.push(fn); return relogio.length; }, clearTimeout() {},
  }, { filename: 'disparos.js' });
  aoMesa({ mesaId: 'm', souMembro: true, transmite: mestre, escreve: true, usuario: { uid, displayName: uid } });
  return { D: window.GA_Disparos, d: window.GA_Disparos._dano, escritas, aplicadas, chamados, window, ouvintes, relogio };
}
const teste = (total, d20, extra) => Object.assign({ tipo: 'rolagem', em: Date.now(), cd: 25, fichaId: 'f1', fichaNome: 'Kally', alvo: { tipo: 'pericia', chave: 'reflexos', rotulo: 'Reflexos' },
  resposta: { total, d20, bonus: 6 }, seFalhar: { dano: 57, tipoDano: 'fogo', condicao: 'Em Chamas' }, sePassar: { dano: 28, tipoDano: 'fogo' }, porQue: 'Sopro (de Dragão)' }, extra);

test('💥 quem passou recebe a metade pronta, e o cartão sabe de quanto ela é', () => {
  const { d } = ambiente();
  const passou = j(d.acaoDoTeste(teste(27, 15)));
  assert.deepEqual([passou.dano, passou.meiaDe, passou.condicao], [28, 57, undefined]);
  const falhou = j(d.acaoDoTeste(teste(18, 12)));
  assert.deepEqual([falhou.dano, falhou.meiaDe, falhou.condicao], [57, undefined, 'Em Chamas'], 'falhou: o dano todo, e o ½ continua no cartão');
  //  o que passa sofre outro número (não a metade): nada de "já é a metade"
  assert.equal(d.acaoDoTeste(teste(27, 15, { sePassar: { dano: 10 } })).meiaDe, undefined);
  assert.equal(d.textoDoTeste(teste(18, 12)), 'Reflexos: 18 contra CD 25 — ✖ falhou');
  assert.equal(d.textoDoTeste(teste(18, 20)), 'Reflexos: 18 contra CD 25 — ✔ passou', '20 natural passa');
  assert.equal(d.textoDoTeste({ tipo: 'aplicar' }), '');
});
test('💥 em quanto o PV fica: os temporários saem primeiro, e a RD não entra sozinha', () => {
  const { d } = ambiente();
  assert.equal(d.textoDaPrevia({ atual: 45, temp: 0 }, 28), 'PV 45 → 17');
  assert.equal(d.textoDaPrevia({ atual: 45, temp: 10 }, 28), 'PV 45 → 27 (10 saem dos temporários)');
  assert.equal(d.textoDaPrevia({ atual: 20, temp: 0 }, 28), 'PV 20 → -8 · cai');
  assert.equal(d.textoDaPrevia({ atual: 45, temp: 60 }, 28), 'PV 45 → 45 (28 saem dos temporários)');
  assert.equal(d.textoDaPrevia(null, 28), '');
});
test('💥 o que ficou sem decisão espera: o dano fechado no ✕ e o teste não rolado', () => {
  const M = ambiente({ aqui: ['f1'] });
  const ap = extra => Object.assign({ tipo: 'aplicar', em: Date.now(), fichaId: 'f1', fichaNome: 'Kally', acao: { dano: 28, tipoDano: 'fogo' } }, extra);
  M.d.por({ a: ap({ aplicado: { em: 1, danoPendente: true } }), b: ap({ aplicado: { em: 1, danoPendente: true }, danoDecidido: { valor: 28 } }),
    c: ap({ aplicado: { em: 1, danoPendente: true }, fichaId: 'outra' }), d: ap({ aplicado: { em: 1, danoPendente: true }, em: Date.now() - 7 * 3600e3 }) });
  assert.deepEqual(j(M.d.esperando().map(x => x.id)), ['a'], 'decidido, de outra ficha e vencido (6 h) ficam fora');
  assert.equal(M.d.textoDaEspera(M.d.esperando()), '💥 28 de dano de fogo esperando em Kally');
  assert.equal(M.d.textoDaEspera([1, 2]), '💥 2 pedidos do mestre esperando você');
  assert.equal(M.d.textoDaEspera([{ d: { fichaNome: 'Kally', alvo: { rotulo: 'Reflexos' } }, acao: null }]), '🎲 Teste de Reflexos esperando Kally');
});
test('💥 a ficha não está neste aparelho: nada é aplicado, e o jogador fica sabendo', async () => {
  const dados = { 'mesas/m/disparos/ana': { x: { tipo: 'aplicar', em: Date.now(), fichaId: 'f1', fichaNome: 'Kally', acao: { dano: 28, tipoDano: 'fogo' } } } };
  const M = ambiente({ dados });
  await new Promise(r => setImmediate(r));
  assert.equal(M.escritas.length, 0, 'não reivindica: o outro aparelho é que aplica');
  assert.equal(M.relogio.length, 1, 'o aviso espera alguns segundos antes de aparecer');
  const aq = ambiente({ dados, aqui: ['f1'] });
  await new Promise(r => setImmediate(r));
  assert.match(aq.escritas[0][0], /disparos\/ana\/x\/aplicado$/);
  assert.equal(aq.escritas[0][1].danoPendente, true);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(aq.chamados, [['💥 28 de dano de fogo', 'Kally: confira e aplique']], 'avisa quem está em outra aba');
});
test('🎯 o "Aplicar" do mestre: quem rolou depois recebe o MESMO dano, e ninguém recebe duas vezes', async () => {
  const it = (nome, total) => ({ tipo: 'rolagem', lote: 'L', em: Date.now(), fichaId: 'f-' + nome, fichaNome: nome, alvo: { rotulo: 'Reflexos' }, motivo: 'Bola', cd: 15,
    ...(total == null ? {} : { resposta: { total, d20: 10 } }) });
  const caixas = { ana: { a: it('Aria', 18) }, bia: { b: it('Bruno', 9) }, caio: { c: it('Caio') } };
  const M = ambiente({ uid: 'mestre', mestre: true, dados: { 'mesas/m/disparos': caixas } });
  const campo = v => ({ value: v }), el = { querySelector: s => ({ '[data-gd-dano]': campo('6d6'), '[data-gd-tipo]': campo('fogo'), '[data-gd-falhou]': campo('1'), '[data-gd-passou]': campo('0.5'),
    '[data-gd-cond]': campo(''), '[data-gd-cond-quem]': campo('falhou'), '[data-gd-turno-dado]': campo(''), '[data-gd-turnos]': campo('') })[s] };
  const ultima = () => Object.values(M.escritas.at(-1)[1]).map(x => [x.fichaNome, x.acao.dano, x.acao.meiaDe]);
  assert.match(M.D._htmlRespostas(), /data-gd-aplicar="L">Aplicar<\/button>/);
  M.d.aplicarLote(el, 'L');
  assert.deepEqual(ultima(), [['Aria', 5, 10], ['Bruno', 10, undefined]]);
  //  o Caio rola depois: só ele, e com o dano que já saiu (10), não outra rolagem
  caixas.caio.c.resposta = { total: 3, d20: 3 };
  assert.match(M.D._htmlRespostas(), /Aplicar a quem faltou \(Caio\)/);
  M.d.aplicarLote(el, 'L');
  assert.deepEqual(ultima(), [['Caio', 10, undefined]]);
  assert.match(M.D._htmlRespostas(), /Todos que rolaram já receberam/);
  assert.equal(M.window.rolagens, 1, 'o dado saiu uma vez');
  //  o ↻ manda de novo a todos, com outra rolagem
  M.d.aplicarLote(el, 'L', true);
  assert.deepEqual(ultima(), [['Aria', 10, 20], ['Bruno', 20, undefined], ['Caio', 20, undefined]]);
});
