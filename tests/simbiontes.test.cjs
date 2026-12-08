// 🧬 Dádivas de Aharadak (Ameaças de Arton p. 61–62), 08/12/2026: cinco
// simbiontes no grupo Tormenta dos poderes, que "contam como dois poderes da
// Tormenta"; a Armadura do Devorador e o Flagelo viram peça da Defesa.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  window.window = window;
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { totalDaTormenta, blocoTormenta, SIMB_PECA, blocoPecaSimbionte, armaduraPesada, defesa, valorFonteDefesa, novaFonteDeHab, DEF_HABS }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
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
