// ⬆ O assistente de subir de nível (ideia 7) e o XP que chega do mestre
// (ideia 6) — 08/12/2026. A prévia sai de uma CÓPIA da ficha pelas mesmas
// contas que desenham o PV e o PM; o subir mexe no nível de UMA classe; o
// desfazer volta só o que a subida fez. Regras: Tormenta20 p. 34–35.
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
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'magias-data.js', 'ficha.js', 'ficha-gerador.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { previaSubida, aplicarSubida, desfazerSubida, podeSubirXp, pvMax, pmMax, contaPv, nivel }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
function ficha(dados) {
  const h = ambiente();
  h.api.criarEabrir(Object.assign({ id: 'f1', nome: 'Heliantor' }, dados));
  return Object.assign(h, { f: h.api.minhasFichas()[0] });
}

test('PV: nunca menos de 1 por nível (p. 34), na conta e no texto', () => {
  //  arcanista: 8 + Con no 1º, 2 + Con nos outros. Con −3: 2 − 3 = −1 → 1.
  const { t, f } = ficha({ classes: [{ classe: 'arcanista', nivel: 5 }], atributos: { con: -3, int: 3 } });
  assert.equal(t.pvMax(f), 8 - 3 + 4 * 1);
  assert.match(t.contaPv(f), /4×1 \(o mínimo\)/);
  //  com Con −1 o nível dá 1 de verdade — a conta é a do livro, sem o aviso
  const b = ficha({ classes: [{ classe: 'arcanista', nivel: 5 }], atributos: { con: -1 } });
  assert.equal(b.t.pvMax(b.f), 8 - 1 + 4 * 1);
  assert.doesNotMatch(b.t.contaPv(b.f), /mínimo/);
});

test('a prévia: PV/PM antes e depois, o bônus de perícia, as fixas do nível e o poder', () => {
  const { t, f } = ficha({ classes: [{ classe: 'guerreiro', nivel: 3 }], atributos: { con: 2, for: 3 } });
  const p = t.previaSubida(f, 'guerreiro');
  assert.equal(p.n, 4);
  assert.equal(p.nivel0, 3);
  assert.equal(p.nivel1, 4);
  assert.deepEqual(j(p.pv), [t.pvMax(f), t.pvMax(f) + 5 + 2]);          // guerreiro: 5 por nível + Con 2
  assert.deepEqual(j(p.pm), [t.pmMax(f), t.pmMax(f) + 3]);              // 3 PM por nível
  assert.equal(p.metade, 1, '4 ÷ 2 = 2 contra 3 ÷ 2 = 1: +1 em todas');
  assert.equal(p.treinoMais, 0);
  assert.equal(p.poder, true);
  assert.equal(p.nova, false);
  assert.equal(p.magias, 0);
  //  a prévia NÃO mexe na ficha
  assert.equal(f.classes[0].nivel, 3);
  //  o 7º nível troca o treino de +2 para +4
  const g = ficha({ classes: [{ classe: 'guerreiro', nivel: 6 }] });
  assert.equal(g.t.previaSubida(g.f, 'guerreiro').treinoMais, 2);
  //  as fixas são as da tabela no nível alcançado (guerreiro: Ataque Extra no 6º)
  const h = ficha({ classes: [{ classe: 'guerreiro', nivel: 5 }] });
  assert.deepEqual(j(h.t.previaSubida(h.f, 'guerreiro').fixas.map(a => a.nome)), ['Ataque Extra']);
  assert.deepEqual(j(g.t.previaSubida(g.f, 'guerreiro').fixas), []);
});

test('multiclasse: o 1º nível da classe nova dá PV de nível seguinte e não dá poder de classe', () => {
  const { t, f } = ficha({ classes: [{ classe: 'guerreiro', nivel: 4 }], atributos: { con: 1 } });
  const p = t.previaSubida(f, 'arcanista');
  assert.equal(p.nova, true);
  assert.equal(p.n, 1);
  assert.equal(p.pv[1] - p.pv[0], 2 + 1, 'arcanista: 2 + Con, não os 8 do 1º nível');
  assert.equal(p.poder, false, 'não há poder de classe no 1º nível');
  assert.equal(p.magias, 3, 'arcanista começa com 3 magias');
  assert.equal(p.circ, 1);
  assert.equal(p.lista, 'arcana');
});

test('conjurador: magias novas pela regra da classe e o círculo novo', () => {
  //  clérigo 4 → 5: +1 magia e o 2º círculo
  const { t, f } = ficha({ classes: [{ classe: 'clerigo', nivel: 4 }], atributos: { sab: 3 } });
  const p = t.previaSubida(f, 'clerigo');
  assert.equal(p.magias, 1);
  assert.equal(p.circ, 2);
  assert.equal(p.circNovo, 2);
  assert.equal(p.lista, 'divina');
  //  bardo 5 → 6: 2 + ⌊6/2⌋ = 5 contra 2 + ⌊5/2⌋ = 4; o 2º círculo do bardo é no 6º
  const b = ficha({ classes: [{ classe: 'bardo', nivel: 5 }] });
  const pb = b.t.previaSubida(b.f, 'bardo');
  assert.equal(pb.magias, 1);
  assert.equal(pb.circNovo, 2);
  assert.equal(pb.lista, 'arcana');
  //  o usurpador não aprende magia sozinho (Heróis p. 41)
  const u = ficha({ classes: [{ classe: 'usurpador', nivel: 3 }] });
  assert.equal(u.t.previaSubida(u.f, 'usurpador').magias, 0);
});

test('a variante ganha o poder da BÁSICA (Necromante: "poder de arcanista")', () => {
  const { t, f } = ficha({ classes: [{ classe: 'necromante', nivel: 2 }] });
  assert.equal(t.previaSubida(f, 'necromante').nomePoder, 'arcanista');
  assert.equal(t.previaSubida(f, 'necromante').lista, 'arcana');
  const g = ficha({ classes: [{ classe: 'guerreiro', nivel: 2 }] });
  assert.equal(g.t.previaSubida(g.f, 'guerreiro').nomePoder, 'guerreiro');
});

test('subir mexe no nível de UMA classe, soma PV/PM aos atuais e o desfazer volta só o que fez', () => {
  const { t, f } = ficha({ classes: [{ classe: 'guerreiro', nivel: 3 }], atributos: { con: 2 } });
  f.pv.atual = 20; f.pm.atual = 4;
  f.poderes.push({ id: 'p-velho', nome: 'Velho' });
  const p = t.previaSubida(f, 'guerreiro');
  const a = t.aplicarSubida(f, p, true);
  assert.equal(f.classes[0].nivel, 4);
  assert.equal(t.nivel(f), 4);
  assert.equal(f.pv.atual, 27);
  assert.equal(f.pm.atual, 7);
  //  escolheu um poder pela busca e levou um dano do mestre no meio
  f.poderes.push({ id: 'p-novo', nome: 'Ataque Especial' });
  f.pv.atual -= 10;
  const e = t.desfazerSubida(f, a);
  assert.deepEqual(j(e.poderes.map(x => x.nome)), ['Ataque Especial']);
  assert.equal(f.classes[0].nivel, 3);
  assert.equal(f.pv.atual, 10, 'o dano do mestre continua: 27 − 10 − 7');
  assert.equal(f.pm.atual, 4);
  assert.deepEqual(j(f.poderes.map(x => x.id)), ['p-velho']);
});

test('sem somar, o PV atual fica; a classe nova entra e sai inteira', () => {
  const { t, f } = ficha({ classes: [{ classe: 'ladino', nivel: 2 }] });
  f.pv.atual = 9;
  const p = t.previaSubida(f, 'bardo');
  const a = t.aplicarSubida(f, p, false);
  assert.equal(f.pv.atual, 9);
  assert.deepEqual(j(f.classes.map(c => [c.classe, c.nivel])), [['ladino', 2], ['bardo', 1]]);
  t.desfazerSubida(f, a);
  assert.deepEqual(j(f.classes.map(c => [c.classe, c.nivel])), [['ladino', 2]]);
});

test('podeSubir: só quando o XP já dá o próximo nível (e nunca no 20º)', () => {
  const { api, t, f } = ficha({ classes: [{ classe: 'guerreiro', nivel: 2 }] });
  f.xp = 2000;
  assert.equal(t.podeSubirXp(f), 0, '2.000 XP ainda é 2º nível');
  f.xp = 3000;
  assert.equal(t.podeSubirXp(f), 3);
  assert.equal(api.podeSubir('f1'), 3);
  assert.equal(api.podeSubir('nao-existe'), 0);
  f.classes[0].nivel = 20; f.xp = 999999;
  assert.equal(t.podeSubirXp(f), 0);
  assert.equal(t.previaSubida(f, 'guerreiro'), null);
});

test('o ⭐ XP do mestre entra na ficha, anota o caderno e avisa quando dá para subir', () => {
  const { api, f } = ficha({ classes: [{ classe: 'guerreiro', nivel: 1 }] });
  f.xp = 500;
  const r = api.aplicarDeFora('f1', { xp: 1250, porQue: 'o goblin chefe' });
  assert.equal(f.xp, 1750);
  assert.equal(f.xpLog[0].quanto, 1250);
  assert.equal(f.xpLog[0].total, 1750);
  assert.match(f.xpLog[0].nota, /⭐ do mestre: o goblin chefe/);
  assert.match(r, /\+1\.250 XP \(agora 1\.750\)/);
  assert.match(r, /⬆ a tabela já dá o nível 2/);
  //  teto: um número absurdo não passa de 200.000
  api.aplicarDeFora('f1', { xp: 5e9 });
  assert.equal(f.xp, 1750 + 200000);
});

// ── A janela, com um DOM de mentira: as telas saem sem undefined/NaN, o
//    ⬆ sobe, o ↩ desfaz, e a multiclasse não oferece a variante da própria
//    classe (classe e variante "são a mesma classe", Heróis p. 22).
function janela(dados) {
  const h = ambiente();
  function falso() {
    const ouv = {}, filhos = {};
    const el = { innerHTML: '', isConnected: true, dataset: {}, classList: { add() {}, toggle() {} }, _ouv: ouv,
      addEventListener(t, fn) { (ouv[t] = ouv[t] || []).push(fn); },
      querySelector(sel) { return filhos[sel] || (filhos[sel] = falso()); },
      querySelectorAll() { return []; }, contains() { return false; }, matches() { return false; }, focus() {} };
    return el;
  }
  h.window.confirm = () => true;
  h.window.GA_abrirModal = () => falso();
  h.api.criarEabrir(Object.assign({ id: 'j1', nome: 'Heliantor' }, dados));
  const f = h.api.minhasFichas()[0];
  const ov = h.api.subirDeNivel('j1');
  const corpo = ov.querySelector('[data-sn-corpo]');
  const texto = () => corpo.innerHTML;
  const clica = sn => ov._ouv.click.forEach(fn => fn({ target: { closest: s => (s === '[data-sn]' ? { dataset: { sn: sn } } : null) } }));
  const muda = (sel, v) => ov._ouv.change.forEach(fn => fn({ target: { value: v, matches: s => s === sel } }));
  return { f, texto, clica, muda };
}

test('a janela: prévia, ⬆ subir e ↩ desfazer, sem undefined/NaN', () => {
  const { f, texto, clica } = janela({ classes: [{ classe: 'clerigo', nivel: 4 }], atributos: { sab: 3 }, xp: 10000 });
  assert.doesNotMatch(texto(), /undefined|NaN/);
  assert.match(texto(), /o XP já dá o 5º nível/);
  assert.match(texto(), /1 magia nova/);
  assert.match(texto(), /agora você lança magias de 2º círculo/);
  clica('subir');
  assert.equal(f.classes[0].nivel, 5);
  assert.doesNotMatch(texto(), /undefined|NaN/);
  assert.match(texto(), /Clérigo 5/);
  assert.match(texto(), /data-sn="poder"/);
  assert.match(texto(), /0 de 1/);
  clica('desfazer');
  assert.equal(f.classes[0].nivel, 4);
  assert.match(texto(), /Subir para o nível 5/);
});

test('a janela: multiclasse sem a variante da própria classe; a classe nova sobe no 1º nível', () => {
  const { f, texto, clica, muda } = janela({ classes: [{ classe: 'guerreiro', nivel: 4 }], atributos: { con: 1, int: 2 } });
  assert.doesNotMatch(texto(), /value="inovador"/, 'o inovador é o guerreiro (variante)');
  assert.match(texto(), /value="arcanista"/);
  muda('[data-sn-outra]', 'arcanista');
  assert.match(texto(), /Multiclasse/);
  assert.match(texto(), /2 do Arcanista \+ 1 de Constituição/);
  assert.doesNotMatch(texto(), /undefined|NaN/);
  clica('subir');
  assert.deepEqual(j(f.classes.map(c => [c.classe, c.nivel])), [['guerreiro', 4], ['arcanista', 1]]);
  assert.match(texto(), /0 de 3/);
  assert.doesNotMatch(texto(), /data-sn="poder"/, 'no 1º nível da classe não há poder de classe');
});

test('a janela: sem classe e no nível 20 avisa e tem como fechar', () => {
  assert.match(janela({ classes: [{ classe: '', nivel: 1 }] }).texto(), /Escolha a classe[\s\S]*data-ga-fechar/);
  assert.match(janela({ classes: [{ classe: 'guerreiro', nivel: 20 }] }).texto(), /teto do livro[\s\S]*data-ga-fechar/);
});
