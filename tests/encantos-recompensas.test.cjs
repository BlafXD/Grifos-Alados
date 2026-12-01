const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

test('recompensas: vagas, pré-requisito e só-armadura/só-escudo valem em 12.000 itens', () => {
  const window = { GA_esc: String, GA_nl2br: String, GA_guardar: () => true, addEventListener() {}, GA_Sala: { chave: k => k },
    GA_semAcento: s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() };
  const c = vm.createContext({ window, GA_Sala: window.GA_Sala, console, setTimeout, clearTimeout,
    localStorage: { getItem: () => null, setItem() {} },
    document: { readyState: 'loading', getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} } });
  for (const f of ['loja_completa', 'criacao-itens-data', 'recompensas', 'itens-especiais-data', 'itens-especiais'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), c);
  const IE = window.GA_ItensEspeciais;
  assert.ok(IE);
  let dobros = 0;
  for (const tipo of ['arma', 'armadura', 'escudo', 'esoterico']) for (const [tier, n] of [['menor', 1], ['medio', 2], ['maior', 3]])
    for (let k = 0; k < 1000; k++) {
      c.a = [{ arma: 'Arma', armadura: 'Armadura', escudo: 'Armadura', esoterico: 'Esotérico' }[tipo], n, false, tipo, tier];
      const e = vm.runInContext('sorteiaMagicoPadrao(...a)', c).encantos;
      const vagas = e.reduce((s, x) => s + (x.item.doisEncantos ? 2 : 1), 0);
      assert.ok(e.length && vagas <= n, tipo + ' ' + tier);
      e.forEach((x, i) => {
        if (x.item.doisEncantos) dobros++;
        assert.ok(IE.encantoPode(tipo, tier, e.slice(0, i).map(y => y.item.item), x.item.item), x.item.item);
      });
    }
  assert.ok(dobros > 0);
});
