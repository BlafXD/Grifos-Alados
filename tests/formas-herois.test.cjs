// 🐾 As transformações que faltavam (15/12/2026, ideia 48). Pedido dele, na
// arena de 15/12: "E SEUS BENEFÍCIOS TEMPORÁRIOS! (ATAQUE, DESLOCAMENTO...)".
// A Forma Selvagem (12/12) ganha:
//   1. as formas do Heróis de Arton (p. 66–67), somadas a ela com o PM a mais:
//      Aberrante (dois poderes da Tormenta a mais, menos no Carisma), Cardume,
//      Elemental (o tipo nas armas naturais), Esquelética e Vegetal (a RD);
//   2. a Transformação Repugnante: o dano vai ao mestre com quem foi marcado;
//   3. a fera primal (Forma Primal, Tormenta20 p. 62): duas formas juntas, e
//      de cada bônus igual fica o maior;
//   4. as Presas Afiadas (p. 63) em toda arma natural, também nas da forma;
//   5. o Banquete Selvagem (Heróis p. 66): +2 Força, +5 Intimidação e PV
//      temporários até o fim da cena, só em forma selvagem;
//   6. a categoria de tamanho das magias (Potência Divina, Alterar Tamanho).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));
const ler = a => fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
const FS = 'druida--forma-selvagem', AP = 'druida--forma-selvagem-aprimorada', SU = 'druida--forma-selvagem-superior';

function ficha(poderes, extra, alvos) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const rolagens = [], publicadas = [];
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_Rolagens: { rolarEPublicar: (expr, rotulo, ex) => { rolagens.push({ expr, rotulo, extra: json(ex || null) }); return { total: 11, detalhe: '[11]', dados: [] }; },
      publicar: o => { publicadas.push(json(o)); return 'ok'; } },
    GA_AtaquesAlvo: { alvoDe: () => null, opcoes: () => (alvos || []).map(a => ({ id: a.l, nome: a.n })), variosDe: () => (alvos || []).slice(), marcarVarios() {} } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { entrarNaForma, sairDaForma, formaAtiva, blocoForma, linhaFormaEmJogo, tamanhoAgora, ' +
      'atr, defesa, rdTotal, rdEmJogo, deslocamento, pmAtual, totalDaTormenta, margemAtq, normalizar, aoClicar, banquete, valorPericia }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'd', nome: 'Ravi', classes: [{ classe: 'druida', nivel: 18 }],
    atributos: { for: 1, des: 2, con: 2, int: 0, sab: 4, car: 0 }, deslocamento: 9, auto: { ver: 4 },
    poderes: poderes.map(pid => ({ id: 'p-' + pid, pid, nome: pid, grupo: /^druida--/.test(pid) ? 'classe' : 'tormenta', texto: [] })),
    ataques: [{ id: 'a1', nome: 'Cimitarra', pericia: 'luta', dano: '1d6+1', critico: '18' }] }, extra || {}));
  const f = window.GA_Ficha.minhasFichas()[0], t = window.__t;
  f.pm.outros = 60;
  return { w: window, t, f, rolagens, publicadas };
}
const linhas = f => json((f.efeitosEmJogo || []).filter(x => x.forma).map(x => [x.alcance, x.pericia, x.valor]));
const naturais = f => f.ataques.filter(a => a.forma);

// ═══ 1. AS FORMAS DO HERÓIS ═══════════════════════════════════════
test('🐾 a tabela: seis formas do Heróis, com o PM a mais e o poder de cada uma (Heróis de Arton p. 66–67)', () => {
  const { w } = ficha([FS]);
  const E = w.GA_FORMAS['forma-selvagem'].extras;
  assert.deepEqual(Object.keys(E).map(k => k + ':' + E[k].pm), ['aberrante:2', 'cardume:1', 'elemental:2', 'esqueletica:2', 'vegetal:2', 'repugnante:2']);
  //  cada uma aponta para um poder que existe nos dados do druida
  const classe = ler('poderes-classe-data.js');
  Object.keys(E).forEach(k => assert.ok(classe.includes('"id":"' + E[k].poder + '"'), k + ': ' + E[k].poder));
  assert.equal(w.GA_FORMAS['forma-selvagem'].primal, 'druida--forma-primal');
  //  os pares do próprio Heróis (p. 54): fogo e frio, ácido e eletricidade
  assert.deepEqual(json(E.elemental.oposto), { 'ácido': 'eletricidade', 'eletricidade': 'ácido', 'fogo': 'frio', 'frio': 'fogo' });
});

test('🐾 Elemental: +2 PM, o tipo nas armas naturais e o alcance como lembrete; sem o tipo, nada acontece', () => {
  const { t, f } = ficha([FS, 'druida--forma-elemental']);
  const pm0 = t.pmAtual(f);
  assert.match(t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['elemental'] }).erro, /tipo da Forma Elemental/);
  assert.equal(t.pmAtual(f), pm0, 'o erro não gasta PM');
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['elemental'], elem: 'fogo' });
  assert.equal(r.pm, 5, 'Forma Selvagem 3 + Elemental 2');
  assert.equal(t.pmAtual(f), pm0 - 5);
  assert.deepEqual(naturais(f).map(a => a.tipo), ['fogo']);
  assert.match(naturais(f)[0].notas, /alcance \+1,5 m/);
  assert.deepEqual(json(f.forma), { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0, x: ['elemental'], elem: 'fogo' });
  assert.match(t.linhaFormaEmJogo(f), /Elemental \(fogo\): imune a fogo e vulnerável a frio; as armas naturais causam fogo e alcançam \+1,5 m/, 'os dois {E} trocados');
  t.sairDaForma(f);
  assert.equal(naturais(f).length, 0);
});

test('🐾 sem o poder do Heróis, a forma dele não entra (nem o PM sai a mais)', () => {
  const { t, f } = ficha([FS]);
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['elemental', 'aberrante'], elem: 'fogo' });
  assert.equal(r.pm, 3);
  assert.equal(f.forma.x, undefined);
  assert.equal(naturais(f)[0].tipo, '');
});

test('🐾 Esquelética e Vegetal: a RD de cada tipo (só no cartão) e a que corte e fogo atravessam (no total)', () => {
  const { t, f } = ficha([FS, 'druida--forma-esqueletica', 'druida--forma-vegetal']);
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['vegetal', 'esqueletica'] });
  assert.equal(r.pm, 7, '3 + 2 + 2');
  assert.deepEqual(linhas(f).filter(x => x[0] === 'rd'), [['rd', 'corte', 5], ['rd', 'frio', 5], ['rd', 'perfuração', 5], ['rd', '', 5]]);
  assert.equal(t.rdTotal(f).v, 5, 'a geral (Vegetal) entra no total; as de um tipo, não');
  assert.ok(f.efeitosEmJogo.some(x => /corte e fogo atravessam/.test(x.fonte)), 'a fonte diz o que atravessa');
  assert.deepEqual(json(f.forma.x), ['esqueletica', 'vegetal'], 'na ordem da tabela');
});

test('🐾 Aberrante: dois poderes da Tormenta a mais na escala, enquanto a forma dura', () => {
  const { t, f } = ficha([FS, 'druida--forma-aberrante', 'anatomia-insana']);
  const n0 = t.totalDaTormenta(f);
  t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['aberrante'] });
  assert.equal(t.totalDaTormenta(f), n0 + 2);
  t.sairDaForma(f);
  assert.equal(t.totalDaTormenta(f), n0);
});

// ═══ 2. A TRANSFORMAÇÃO REPUGNANTE ════════════════════════════════
test('😖 Repugnante: 1d6 psíquico por poder da Tormenta (a Aberrante junto conta), Vontade CD Sab, ao mestre com os marcados', () => {
  const GOBS = [{ l: 'l1', n: 'Goblin 1' }, { l: 'l2', n: 'Goblin 2' }];
  const { t, f, rolagens } = ficha([FS, 'druida--forma-aberrante', 'druida--transformacao-repugnante', 'anatomia-insana'], null, GOBS);
  const n0 = t.totalDaTormenta(f);
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0, { x: ['repugnante', 'aberrante'] });
  assert.equal(r.pm, 7, '3 + Aberrante 2 + Repugnante 2');
  assert.equal(r.rep.n, n0 + 2);
  assert.equal(r.rep.cd, 10 + 9 + 4, 'CD Sab: 10 + metade do nível 18 + Sab 4 (Tormenta20 p. 227)');
  const x = rolagens.find(y => /Repugnante/.test(y.rotulo));
  assert.equal(x.expr, (n0 + 2) + 'd6');
  assert.deepEqual([x.extra.atq.k, x.extra.atq.rs, x.extra.atq.ef, x.extra.atq.co, x.extra.atq.td, x.extra.atq.cd], ['mag', 'von', 'metade', 'Alquebrado e Frustrado', 'psíquico', 23]);
  assert.deepEqual([x.extra.alvo.l, x.extra.alvo.l2], ['l1', 'l2'], 'os dois marcados nos 🎯 Na área');
  assert.equal(r.rep.alvos, 2);
  assert.doesNotMatch(t.linhaFormaEmJogo(f), /Repugnante:/, 'sem lembrete, só o nome');
});

test('😖 Repugnante sem ninguém marcado só rola; sem poder da Tormenta, só o teste vai (e só com alvo)', () => {
  const a = ficha([FS, 'druida--transformacao-repugnante', 'anatomia-insana']);
  const r = a.t.entrarNaForma(a.f, 'forma-selvagem', 'feroz', 0, 0, { x: ['repugnante'] });
  assert.equal(r.rep.alvos, 0);
  assert.equal(a.rolagens.find(y => /Repugnante/.test(y.rotulo)).extra, null, 'sem alvo, a rolagem vai sem a fila');
  const b = ficha([FS, 'druida--transformacao-repugnante'], null, [{ l: 'l1', n: 'Goblin 1' }]);
  const s = b.t.entrarNaForma(b.f, 'forma-selvagem', 'feroz', 0, 0, { x: ['repugnante'] });
  assert.equal(s.rep.n, 0);
  assert.equal(b.rolagens.filter(y => /Repugnante/.test(y.rotulo)).length, 0, 'zero dados não se rolam');
  assert.equal(b.publicadas.length, 1);
  assert.equal(b.publicadas[0].atq.sd, 1, 'só o teste: a condição ainda vale para quem falhar');
});

// ═══ 3. A FERA PRIMAL ═════════════════════════════════════════════
test('🐾 Forma Primal: duas formas, o maior de cada bônus igual, as armas das duas, o tamanho da primeira', () => {
  const { t, f } = ficha([FS, AP, SU, 'druida--forma-primal']);
  const des0 = t.atr(f, 'des'), for0 = t.atr(f, 'for');
  const r = t.entrarNaForma(f, 'forma-selvagem', 'feroz', 2, 0, { f2: 'agil' });
  assert.equal(r.pm, 10, 'o PM é o do patamar, uma vez só');
  assert.equal(t.atr(f, 'for'), for0 + 10, 'Feroz Superior: Força +10');
  assert.equal(t.atr(f, 'des'), des0 + 6, 'Ágil Superior: Destreza +6');
  assert.equal(t.tamanhoAgora(f), 'Enorme', 'o tamanho da primeira (Feroz Superior)');
  assert.deepEqual(naturais(f).map(a => a.dano.replace(/[+-]\d+$/, '') + '/' + (a.critico || '20')), ['4d6/20', '1d10/19', '1d10/19']);
  assert.match(t.formaAtiva(f).nome, /^Forma Feroz e Ágil Superior$/);
  assert.equal(linhas(f).filter(x => x[0] === 'deslocamento')[0][2], 6, 'o deslocamento da Ágil');
  t.sairDaForma(f);
  //  sem a Forma Primal, a segunda forma não entra
  const h = ficha([FS]);
  h.t.entrarNaForma(h.f, 'forma-selvagem', 'feroz', 0, 0, { f2: 'agil' });
  assert.equal(h.f.forma.f2, undefined);
  assert.equal(naturais(h.f).length, 1);
});

test('🐾 Forma Primal com a Veloz: o deslocamento é o maior dos dois, não a soma', () => {
  const { t, f } = ficha([FS, AP, 'druida--forma-primal']);
  //  Ágil Aprimorada (+3 m) e Veloz Aprimorada ("deslocamento 18 m"): fica 18, não 21
  t.entrarNaForma(f, 'forma-selvagem', 'agil', 1, 0, { f2: 'veloz' });
  assert.deepEqual(linhas(f).filter(x => x[0] === 'deslocamento'), [['deslocamento', '', 9]], '9 m da ficha + 9 = os 18 m da Veloz; os +3 da Ágil não somam');
});

// ═══ 4. AS PRESAS AFIADAS ═════════════════════════════════════════
test('🦷 Presas Afiadas: +2 na margem de toda arma natural, também nas que a forma põe (Tormenta20 p. 63)', () => {
  const { t, f } = ficha([FS, 'druida--presas-afiadas']);
  t.entrarNaForma(f, 'forma-selvagem', 'agil', 0, 0);
  assert.deepEqual(naturais(f).map(a => t.margemAtq(f, a)), [17, 17], 'margem 19 da Ágil, +2');
  assert.equal(t.margemAtq(f, f.ataques.find(a => a.id === 'a1')), 18, 'a cimitarra não é arma natural');
});

// ═══ 5. SALVAR E ABRIR ═══════════════════════════════════════════
test('🐾 o normalizador guarda a segunda forma, as do Heróis e o tipo; o lixo sai', () => {
  const { t } = ficha([FS]);
  const g = t.normalizar({ forma: { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0, f2: 'agil', x: ['elemental', 'elemental', '<b>', 'aberrante'], elem: 'fogo' } });
  assert.deepEqual(json(g.forma), { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0, f2: 'agil', x: ['elemental', 'aberrante'], elem: 'fogo' });
  const h = t.normalizar({ forma: { id: 'forma-selvagem', f: 'feroz', f2: 'feroz', x: 'elemental', elem: '<i>' } });
  assert.deepEqual(json(h.forma), { id: 'forma-selvagem', f: 'feroz', pat: 0, esc: 0 }, 'a mesma forma duas vezes, x que não é lista e o tipo estranho saem');
});

// ═══ 6. O BANQUETE SELVAGEM ══════════════════════════════════════
test('🍖 Banquete Selvagem: só em forma; Força +2, Intimidação +5 e 2 PV temporários por nível até o fim da cena', () => {
  const { t, f } = ficha([FS, 'druida--banquete-selvagem']);
  assert.match(t.banquete(f).erro, /em forma selvagem/);
  t.entrarNaForma(f, 'forma-selvagem', 'feroz', 0, 0);
  const for0 = t.atr(f, 'for'), int0 = t.valorPericia(f, 'intimidacao');
  assert.deepEqual(json(t.banquete(f)), { pt: 36, novo: true }, '2 PV temporários × nível 18');
  assert.equal(f.pv.temp, 36);
  assert.equal(t.atr(f, 'for'), for0 + 2);
  assert.equal(t.valorPericia(f, 'intimidacao'), int0 + 5, 'Intimidação é de Carisma: a Força não mexe nela');
  assert.match(t.banquete(f).erro, /já vale/, 'de novo não soma');
  assert.ok(f.efeitosEmJogo.filter(x => x.fonte === 'Banquete Selvagem').every(x => x.duracao === 'cena' && !x.forma));
  t.sairDaForma(f);
  assert.equal(t.atr(f, 'for'), for0 - 3 + 2, 'a forma saiu (Força +3), o banquete fica até o fim da cena');
  //  os PV temporários que já eram maiores ficam
  const h = ficha([FS, 'druida--banquete-selvagem']);
  h.t.entrarNaForma(h.f, 'forma-selvagem', 'feroz', 0, 0);
  h.f.pv.temp = 50;
  assert.equal(h.t.banquete(h.f).novo, false);
  assert.equal(h.f.pv.temp, 50);
  //  sem o poder, nada
  const s = ficha([FS]);
  s.t.entrarNaForma(s.f, 'forma-selvagem', 'feroz', 0, 0);
  assert.match(s.t.banquete(s.f).erro, /não tem o poder/);
});

// ═══ 7. A CATEGORIA DE TAMANHO DAS MAGIAS ═════════════════════════
test('📏 "aumenta uma categoria de tamanho" (Potência Divina) anda uma casa na Tabela 1-21; magias não se acumulam', () => {
  const { w, t, f } = ficha([FS, AP]);
  const D = w.GA_FichaData;
  assert.deepEqual(json(D.lerEfeito('+4 em Força · RD 10 · aumenta uma categoria de tamanho')),
    [{ alc: 'atributo', v: 4, qual: 'for' }, { alc: 'rd', v: 10, qual: '' }, { alc: 'tamanho', v: 1, qual: '' }]);
  assert.deepEqual(json(D.lerEfeito('+2 em Destreza · diminui uma categoria de tamanho')).pop(), { alc: 'tamanho', v: -1, qual: '' });
  assert.equal(D.textoDoEfeito([{ alc: 'tamanho', v: 1 }]), 'aumenta uma categoria de tamanho', 'e volta ao mesmo texto');
  const linha = (fonte, v) => ({ id: fonte, fonte, valor: v, alcance: 'tamanho', pericia: '', duracao: 'cena', somar: true, ativo: true, magia: 1 });
  f.efeitosEmJogo = [linha('Potência Divina', 1)];
  assert.equal(t.tamanhoAgora(f), 'Grande', 'Médio + 1');
  f.efeitosEmJogo.push(linha('Alterar Tamanho', 1));
  assert.equal(t.tamanhoAgora(f), 'Grande', 'duas magias que aumentam valem uma (Tormenta20 p. 228)');
  t.entrarNaForma(f, 'forma-selvagem', 'feroz', 1, 0);
  assert.equal(t.tamanhoAgora(f), 'Enorme', 'a forma dá Grande, a magia anda mais uma');
  //  o normalizar guarda o alcance (fora da lista fechada, virava +1 em «tudo»)
  assert.equal(t.normalizar(json(f)).efeitosEmJogo.find(x => x.fonte === 'Potência Divina').alcance, 'tamanho');
});
