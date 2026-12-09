// 🗡 O dano extra com o tipo dele (08/12/2026, ideia 24): cada extra ligado
// tem um tipo (o escolhido, ou o que o texto da fonte diz, ou o da arma), e
// com um alvo escolhido a rolagem vai em partes — a arma e cada extra — para
// a fila do mestre tirar RD e imunidade de cada parte. O total não muda.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_RegrasMesa: { vale: () => false } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { partesDoDano, exprComPartes, tipoAutoDoExtra, tipoDoExtra, danoComExtras, danoCriticoExpr, selTipoExtra }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t };
}
function ficha(ataques) {
  const h = ambiente();
  h.api.criarEabrir({ id: 'x', nome: 'Bhardo', classes: [{ classe: 'guerreiro', nivel: 1 }], atributos: { for: 3, des: 1, con: 2 }, ataques });
  return Object.assign(h, { f: h.api.minhasFichas()[0] });
}
const ESPADA = (extras) => ({ nome: 'Espada longa', pericia: 'luta', dano: '1d8+3', critico: '19', tipo: 'corte', danoExtra: extras });

test('o tipo do extra sai do texto: a palavra do tipo, o encanto ou o veneno; nada no texto = o da arma', () => {
  const { t } = ficha([ESPADA([])]);
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Imolação Sagrada (fogo)' }), 'fogo');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Flamejante' }), 'fogo');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'arma Congelante' }), 'frio');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Corrosiva' }), 'acido');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Elétrica' }), 'eletricidade');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Peçonha' }), 'veneno');
  assert.equal(t.tipoAutoDoExtra({ fonte: 'Ataque Furtivo' }), '');
  assert.equal(t.tipoDoExtra({ fonte: 'Ataque Furtivo' }), 'arma');
  assert.equal(t.tipoDoExtra({ fonte: 'Flamejante', tipo: 'luz' }), 'luz', 'o escolhido manda');
});

test('o tipo escolhido fica na ficha; o que não existe some', () => {
  const { f } = ficha([ESPADA([{ dado: '1d6', fonte: 'x', ativo: true, tipo: 'fogo' }, { dado: '2', fonte: 'y', ativo: true, tipo: 'inventado' }])]);
  assert.equal(f.ataques[0].danoExtra[0].tipo, 'fogo');
  assert.equal(f.ataques[0].danoExtra[1].tipo, '');
});

test('as partes: a arma e cada extra com o tipo, a mesma conta da expressão de sempre', () => {
  const { t, f } = ficha([ESPADA([{ dado: '1d6', fonte: 'Flamejante', ativo: true }, { dado: '2', fonte: 'veneno da lâmina', ativo: true },
    { dado: '1d4', fonte: 'Ataque Furtivo', ativo: true }, { dado: '9d6', fonte: 'desligado', ativo: false }])]);
  const a = f.ataques[0];
  const n = t.partesDoDano(f, a, 0);
  assert.deepEqual(j(n.partes), [{ e: '1d8+3', td: 'corte' }, { e: '+1d6', td: 'fogo' }, { e: '+2', td: 'veneno' }, { e: '+1d4', td: 'corte' }]);
  assert.equal(n.expr, '1d8+3+1d6+2+1d4');
  assert.equal(t.danoComExtras(a, f).expr, '1d8+3+1d6+2+1d4', 'a expressão de sempre tem os mesmos pedaços');
  //  crítico ×2: os dados da arma dobram; o extra só com o 💥 da linha
  a.danoExtra[0].critico = true;
  const c = t.partesDoDano(f, a, 2);
  assert.deepEqual(j(c.partes.map(p => p.e)), ['2d8+3', '+2d6', '+2', '+1d4']);
  assert.equal(t.danoCriticoExpr(a, 2, f), '2d8+3+2d6+2+1d4');
  //  sem alvo, nada muda; com alvo, as partes vão junto
  assert.equal(t.exprComPartes(f, a, undefined, 'X', 0), 'X');
  const xa = { alvo: {}, atq: {} };
  assert.equal(t.exprComPartes(f, a, xa, 'X', 0), '1d8+3+1d6+2+1d4');
  assert.equal(xa.partes.length, 4);
  //  extra nenhum ligado: a expressão de sempre
  a.danoExtra.forEach(e => { e.ativo = false; });
  const xb = { alvo: {}, atq: {} };
  assert.equal(t.exprComPartes(f, a, xb, 'Y', 0), 'Y');
  assert.equal(xb.partes, undefined);
});

test('a caixa do tipo diz o automático e marca o escolhido', () => {
  const { t, f } = ficha([ESPADA([{ dado: '1d6', fonte: 'Flamejante', ativo: true }, { dado: '1d6', fonte: 'x', ativo: true, tipo: 'luz' }])]);
  const a = f.ataques[0];
  assert.match(t.selTipoExtra(a, a.danoExtra[0], 0, 0), /<option value="">auto: fogo<\/option>/);
  assert.match(t.selTipoExtra(a, a.danoExtra[1], 0, 1), /<option value="luz" selected>/);
  assert.match(t.selTipoExtra(a, a.danoExtra[1], 0, 1), /data-campo="ataques\.0\.danoExtra\.1\.tipo"/);
});
