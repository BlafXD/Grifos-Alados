// 🤸 Armas Leves e Ágeis (Heróis p. 296) e Mais Armas Ágeis (p. 304) na
// ficha — 08/12/2026, ideia 15. Com a regra ligada (ou o poder Acuidade com
// Arma), a arma leve, ágil ou de arremesso usa a Des no lugar da For no
// ataque corpo a corpo e no dano. O dano escrito leva a For: soma a diferença.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const j = v => JSON.parse(JSON.stringify(v));

function ambiente(regras) {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_RegrasMesa: { vale: (f, k) => !!(regras && regras[k]) } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { valorAtaque, agilDe, agilAtaque, agilDano, armaDoNome, danoComExtras, danoCriticoExpr, rotuloExtras, botaoAgil, explicar: typeof partesBreakdown === "function" ? partesBreakdown : null }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t };
}
function ficha(regras, extra) {
  const h = ambiente(regras);
  h.api.criarEabrir(Object.assign({ id: 'x', nome: 'Lin', classes: [{ classe: 'ladino', nivel: 1 }], atributos: { for: 1, des: 4, con: 1 },
    ataques: [
      { nome: 'Florete', pericia: 'luta', dano: '1d6+1', critico: '18' },
      { nome: 'Adaga (arremesso)', pericia: 'pontaria', dano: '1d4+1', critico: '19' },
      { nome: 'Lança montada', pericia: 'luta', dano: '1d8+1', critico: 'x3' },
      { nome: 'Lança', pericia: 'luta', dano: '1d6+1', critico: 'x2' },
      { nome: 'Espada longa', pericia: 'luta', dano: '1d8+1', critico: '19' },
    ] }, extra));
  return Object.assign(h, { f: h.api.minhasFichas()[0] });
}

test('o nome diz a arma: o mais comprido que aparece inteiro', () => {
  const { t } = ficha({});
  assert.equal(t.armaDoNome('Florete +1 de mitral'), 'florete');
  assert.equal(t.armaDoNome('Adaga (arremesso)'), 'adaga');
  assert.equal(t.armaDoNome('Lança montada'), 'lanca montada', 'a lança montada não é a lança');
  assert.equal(t.armaDoNome('Bordão'), 'bordao');
  assert.equal(t.armaDoNome('Espada-gadanho'), 'espada-gadanho');
  assert.equal(t.armaDoNome('Ataque desarmado'), 'ataque desarmado');
  assert.equal(t.armaDoNome('Espada longa'), '');
  assert.equal(t.armaDoNome('Adagas gêmeas'), '', 'palavra inteira: "adagas" não é "adaga"');
});
test('regra desligada (e sem o poder): nada muda, nem aparece o 🤸', () => {
  const { t, f } = ficha({});
  assert.equal(t.agilDe(f, f.ataques[0]), null);
  assert.equal(t.agilAtaque(f, f.ataques[0]), 0);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d6+1');
  assert.equal(t.botaoAgil(f, f.ataques[0], 0), '');
});
test('regra ligada: florete troca For por Des no ataque (+3) e no dano (+3)', () => {
  const { t, f } = ficha({ armasAgeis: true });
  const fl = f.ataques[0], semRegra = ficha({});
  assert.equal(t.valorAtaque(f, fl) - semRegra.t.valorAtaque(semRegra.f, semRegra.f.ataques[0]), 3, 'Des 4 − For 1');
  assert.deepEqual(j(t.agilDe(f, fl)), { liga: true, por: 'arma ágil', arma: 'florete' });
  assert.equal(t.danoComExtras(fl, f).expr, '1d6+1+3');
  assert.equal(t.danoCriticoExpr(fl, 2, f), '2d6+1+3', 'no crítico os dados dobram; a diferença entra uma vez');
  assert.match(t.rotuloExtras(fl, f), /\+ 3 🤸 Des no lugar de For/);
  assert.match(t.botaoAgil(f, fl, 0), /fi-mini--on[^>]*aria-pressed="true"/);
});
test('arremesso: Pontaria já é Des — muda só o dano', () => {
  const { t, f } = ficha({ armasAgeis: true });
  const ad = f.ataques[1], semRegra = ficha({});
  assert.equal(t.valorAtaque(f, ad), semRegra.t.valorAtaque(semRegra.f, semRegra.f.ataques[1]), 'o ataque não muda');
  assert.equal(t.agilDe(f, ad).por, 'arma de arremesso');
  assert.equal(t.danoComExtras(ad, f).expr, '1d4+1+3');
});
test('lança montada e espada longa não entram; a lança só com Mais Armas Ágeis', () => {
  const a = ficha({ armasAgeis: true });
  assert.equal(a.t.agilDe(a.f, a.f.ataques[2]).liga, false);
  assert.equal(a.t.agilDe(a.f, a.f.ataques[3]).liga, false, 'lança comum: não é leve nem ágil');
  assert.equal(a.t.agilDe(a.f, a.f.ataques[4]).liga, false);
  const b = ficha({ armasAgeis: true, maisAgeis: true });
  assert.deepEqual(j(b.t.agilDe(b.f, b.f.ataques[3])), { liga: true, por: 'arma ágil', arma: 'lanca' });
  assert.equal(b.t.agilDe(b.f, b.f.ataques[2]).liga, false, 'a montada continua fora');
});
test('o 🤸 à mão vence o nome e sobrevive ao normalizar', () => {
  const { t, f, api } = ficha({ armasAgeis: true });
  f.ataques[4].agil = true;            // a espada longa marcada à mão
  f.ataques[0].agil = false;           // o florete desligado à mão
  assert.equal(t.agilDe(f, f.ataques[4]).liga, true);
  assert.equal(t.agilDe(f, f.ataques[0]).liga, false);
  const dados = JSON.parse(JSON.stringify(f));
  const h = ficha({ armasAgeis: true }, dados);
  const g = h.f;
  assert.equal(g.ataques[4].agil, true); assert.equal(g.ataques[0].agil, false);
  assert.equal('agil' in g.ataques[1], false, 'sem marcar à mão, a chave nem existe (o Firebase não aceita undefined)');
});
test('Des menor que For: "pode usar" — nada muda', () => {
  const { t, f } = ficha({ armasAgeis: true }, { atributos: { for: 4, des: 2, con: 1 } });
  assert.equal(t.agilAtaque(f, f.ataques[0]), 0);
  assert.equal(t.agilDano(f, f.ataques[0]), 0);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d6+1');
});
test('sem a regra, o PODER Acuidade com Arma faz a troca (a lança, não)', () => {
  const { t, f } = ficha({}, { poderes: [{ nome: 'Acuidade com Arma', grupo: 'combate' }] });
  assert.equal(t.agilDe(f, f.ataques[0]).liga, true, 'o florete é ágil: entra com o poder');
  assert.equal(t.agilAtaque(f, f.ataques[0]), 3);
  assert.equal(t.agilDe(f, f.ataques[3]).liga, false);
  assert.match(t.botaoAgil(f, f.ataques[0], 0), /Acuidade com Arma \(p\. 124\)/);
});
test('Luta já trocada para Des na perícia: o ataque não soma de novo', () => {
  const { t, f } = ficha({ armasAgeis: true });
  f.pericias.luta = Object.assign({}, f.pericias.luta, { atr: 'des' });
  assert.equal(t.agilAtaque(f, f.ataques[0]), 0);
  assert.equal(t.agilDano(f, f.ataques[0]), 3, 'o dano continua: o campo leva a For');
});
