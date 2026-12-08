// 🛡 Fontes de Defesa (js/ficha.js), 08/12/2026: o ◉ liga/desliga e a fonte
// que soma um ATRIBUTO (Casca Grossa, p. 77: Con limitado pelo nível, só sem
// armadura pesada, +1 no 7º nível de lutador e a cada quatro).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente(comLoja) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  const arqs = ['ficha-data.js', 'habilidades-classe-data.js'].concat(comLoja ? ['loja_completa.js'] : [], ['ficha.js']);
  for (const a of arqs) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { defesa, valorFonteDefesa, contaFonteDefesa, novaFonteDeHab, DEF_HABS, temHabDefesa, armaduraPesada, blocoFontesDefesa }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t };
}
const hab = (t, k) => t.DEF_HABS.find(h => h.k === k);
function lutador(nivel, extra) {
  const h = ambiente(extra && extra.loja);
  h.api.criarEabrir(Object.assign({ id: 'l', nome: 'Brakk', classes: [{ classe: 'lutador', nivel }], atributos: { for: 3, des: 1, con: 4 } }, extra && extra.f));
  const f = h.api.minhasFichas()[0];
  return { ...h, f };
}

test('Casca Grossa: Con na Defesa, limitado pelo nível de personagem', () => {
  const { t, f } = lutador(3);
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa'));
  assert.equal(t.valorFonteDefesa(f, x).v, 3, 'Con 4, mas nível 3: soma 3');
  f.classes[0].nivel = 5;
  assert.equal(t.valorFonteDefesa(f, x).v, 4, 'nível 5: a Con 4 inteira');
});
test('Casca Grossa: a escada de +1 no 7º, 11º, 15º e 19º nível de lutador', () => {
  const { t, f } = lutador(6);
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa'));
  const v = n => { f.classes[0].nivel = n; return t.valorFonteDefesa(f, x).v; };
  assert.deepEqual([6, 7, 10, 11, 15, 19, 20].map(v), [4, 5, 5, 6, 7, 8, 8]);
});
test('a escada conta o nível de LUTADOR, não o de personagem', () => {
  const { t, f } = lutador(3, { f: { classes: [{ classe: 'lutador', nivel: 3 }, { classe: 'guerreiro', nivel: 8 }] } });
  const r = t.valorFonteDefesa(f, t.novaFonteDeHab(hab(t, 'casca-grossa')));
  assert.equal(r.esc, 0, 'lutador 3 não tem escada, mesmo no 11º de personagem');
  assert.equal(r.v, 4, 'o limite é o nível de personagem (11), então a Con 4 entra inteira');
});
test('armadura pesada vestida corta o Con; tirada, volta', () => {
  const { t, f } = lutador(7);
  f.equipDefesa.armadura = { nome: 'Armadura do Devorador', defesa: 10, penalidade: 3, ativo: true, notas: '', aberto: false };
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa'));
  const r = t.valorFonteDefesa(f, x);
  assert.ok(t.armaduraPesada(f), 'a Armadura do Devorador é pesada pelo nome');
  assert.equal(r.v, 1, 'sobra só o +1 da escada ("Além disso")');
  assert.match(r.bloq, /armadura pesada/);
  x.auto.armTudo = true;
  assert.equal(t.valorFonteDefesa(f, x).v, 0, 'com «corta o +1 também», nada');
  f.equipDefesa.armadura.ativo = false;
  assert.equal(t.valorFonteDefesa(f, x).v, 5, 'desativada a bioarmadura, Con 4 + 1');
});
test('o ⚖ à mão manda sobre o nome', () => {
  const { t, f } = lutador(3);
  f.equipDefesa.armadura = { nome: 'Gibão de peles', defesa: 4, penalidade: 3, ativo: true, notas: '', aberto: false };
  assert.equal(t.armaduraPesada(f), false);
  f.equipDefesa.armadura.pesada = true;
  assert.equal(t.armaduraPesada(f), true);
});
test('com o catálogo do livro, armadura completa (e a espinhosa) é pesada', () => {
  const { t, f } = lutador(3, { loja: true });
  f.equipDefesa.armadura = { nome: 'Armadura completa espinhosa', defesa: 10, penalidade: 5, ativo: true, notas: '', aberto: false };
  assert.equal(t.armaduraPesada(f), true);
  f.equipDefesa.armadura.nome = 'Couro batido';
  assert.equal(t.armaduraPesada(f), false);
});
test('⏱ temporário: soma com ele por padrão; desligado, só o base', () => {
  const { t, f } = lutador(10, { f: { atributosTemp: { con: 2 } } });
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa'));
  assert.equal(t.valorFonteDefesa(f, x).v, 6 + 1, 'Con 4 + 2 temporário, e +1 do 7º');
  x.auto.temp = false;
  assert.equal(t.valorFonteDefesa(f, x).v, 4 + 1);
});
test('◉ desligada não entra na Defesa, mas fica guardada', () => {
  const { t, f } = lutador(5);
  const base = t.defesa(f);
  f.defesa.fontes.push(t.novaFonteDeHab(hab(t, 'casca-grossa')), { id: 'b', valor: 2, de: 'Bênção', ativo: true });
  assert.equal(t.defesa(f), base + 4 + 2);
  f.defesa.fontes[1].ativo = false;
  assert.equal(t.defesa(f), base + 4);
  f.defesa.fontes[0].ativo = false;
  assert.equal(t.defesa(f), base);
  assert.equal(f.defesa.fontes.length, 2);
});
test('a fonte guardada volta igual depois de salvar e abrir (e a velha nasce ligada)', () => {
  const { t, f } = lutador(7);
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa')); x.auto.temp = false; x.ativo = false;
  f.defesa.fontes.push(x, { id: 'v', valor: 1, de: 'velha' });
  const h = ambiente(); h.api.criarEabrir(JSON.parse(JSON.stringify(f)));
  const g = h.api.minhasFichas()[0];
  assert.equal(g.defesa.fontes[0].ativo, false);
  assert.equal(g.defesa.fontes[0].auto.temp, false);
  assert.deepEqual(JSON.parse(JSON.stringify(g.defesa.fontes[0].auto.escada)), { classes: ['lutador', 'atleta'], ini: 7, cada: 4 });
  assert.equal(g.defesa.fontes[1].ativo, true, 'a fonte de antes do ◉ nasce ligada');
});
test('o bloco oferece a Casca Grossa a quem tem (e para de oferecer depois de pôr)', () => {
  const { t, f } = lutador(3);
  assert.ok(t.temHabDefesa(f, hab(t, 'casca-grossa')));
  assert.ok(!t.temHabDefesa(f, hab(t, 'insolencia')));
  assert.match(t.blocoFontesDefesa(f), /Você tem <b>Casca Grossa/);
  f.defesa.fontes.push(t.novaFonteDeHab(hab(t, 'casca-grossa')));
  assert.doesNotMatch(t.blocoFontesDefesa(f), /Você tem <b>Casca Grossa/);
  const l2 = lutador(2);
  assert.ok(!l2.t.temHabDefesa(l2.f, hab(l2.t, 'casca-grossa')), 'lutador 2 ainda não tem');
});
test('a conta por extenso diz o limite, a escada e o corte', () => {
  const { t, f } = lutador(7);
  f.atributos.con = 9;
  const x = t.novaFonteDeHab(hab(t, 'casca-grossa'));
  assert.match(t.contaFonteDefesa(f, x), /limitado ao nível \(7\)/);
  assert.match(t.contaFonteDefesa(f, x), /\+1 \(Lutador 7º\)/);
});
