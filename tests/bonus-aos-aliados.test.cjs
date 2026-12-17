// 🛡 O BÔNUS AOS ALIADOS DA CRIATURA (16/12/2026, ideia 53). Pedido dele: "eu
// quero tudo automático e fácil só de aplicar". «Os aliados em alcance médio do
// capitão-baluarte recebem +4 em testes de ataque e rolagens de dano até o fim
// da rodada» ficava com o mestre, de cabeça. No painel 🐉 da criatura, o
// «🛡 Nos aliados» abre o 🔆 já preenchido (o nome, o bônus, a duração, as
// outras criaturas marcadas como aliadas); o número entra sozinho na conta de
// cada uma (os 🔆 na criatura, ideia 49).
//
// O que estes testes seguram:
//   1. as frases do livro: «recebem» na mesma frase ou no «Eles recebem» da
//      seguinte; quem usa entra só no «e seus aliados» (e na falange); a
//      duração (cena, até o fim da rodada, 1 rodada, sustentada);
//   2. só vira botão o número que o 🔆 soma; o resto do texto segue escrito;
//   3. o singular («recebe +2», o próprio) e o «uma perícia específica» não;
//   4. o botão no painel: só nas habilidades (não nas magias) e só com o 🔆;
//   5. a medida: 26 habilidades nas 680 fichas, todas com número que soma.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const escHtml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ler = a => fs.readFileSync(path.join(raiz, a), 'utf8');

function painel(semFichaData) {
  const window = { GA_esc: escHtml, GA_guardar() { return true; } };
  window.window = window;
  const ctx = vm.createContext({ window, console, localStorage: { getItem: () => null }, document: { readyState: 'complete', addEventListener() {} } });
  if (!semFichaData) vm.runInContext(ler('js/ficha-data.js'), ctx, { filename: 'ficha-data.js' });
  vm.runInContext(ler('js/vez-criatura.js'), ctx, { filename: 'vez-criatura.js' });
  return { V: window.GA_VezCriatura, w: window };
}

test('🛡 53: as frases do livro — quem recebe, o bônus, a duração e se quem usa entra', () => {
  const { V } = painel();
  const b = (t, m) => j(V._bonusAosAliados(t, m));
  //  Capitão-Baluarte, Comandar: os outros, até o fim da rodada
  assert.deepEqual(b('Os aliados em alcance médio do capitão-baluarte recebem +4 em testes de ataque e rolagens de dano até o fim da rodada.'),
    { b: '+4 em testes de ataque e rolagens de dano', du: 'até o fim da rodada', eu: false });
  //  as Ordens: o «Eles recebem» olha a frase de antes
  assert.deepEqual(b('O centurião grita ordens para seus aliados em alcance médio. Eles recebem +2 em testes de perícia até o fim da cena.'),
    { b: '+2 em testes de perícia', du: 'cena', eu: false });
  //  «Niala e todos os seus aliados»: ela entra
  assert.equal(b('Niala e todos os seus aliados em alcance curto recebem +1 em testes de perícia até o fim da cena.').eu, true);
  //  a aura sustentada: a duração vem da linha da ação
  assert.deepEqual(b('Paladina gera uma aura de luz com 9m de raio. Ela e seus aliados dentro da aura recebem +4 em testes de resistência.', 'Livre, 1 PM, sustentada'),
    { b: '+4 em testes de resistência', du: 'sustentada', eu: true });
  //  a falange: os participantes (ela também), sem duração (dura enquanto estiverem juntos)
  assert.deepEqual(b('Se o centurião estiver usando um escudo e adjacente a um aliado com esta habilidade, pode formar uma falange com esse aliado. Enquanto estiverem adjacentes um ao outro, os participantes da falange recebem +2 na Defesa e em testes de resistência.'),
    { b: '+2 na Defesa e em testes de resistência', du: '', eu: true });
  //  «por 1 rodada»
  assert.equal(b('Todos os aliados do governador em alcance médio recebem +5 em testes de perícia e +1d10 em rolagens de dano por 1 rodada.').du, '1 rodada');
});

test('🛡 53: só vira botão o número que o 🔆 soma; o resto do texto segue escrito', () => {
  const { V, w } = painel();
  //  «e 40 PM temporários» estragava o pedaço inteiro: separa e fica o +5
  const m = j(V._bonusAosAliados('Ela e todos os seus aliados em alcance curto recebem +5 em testes de perícia e 40 PM temporários até o fim da cena.'));
  assert.equal(m.b, '+5 em testes de perícia · 40 PM temporários');
  assert.deepEqual(j(w.GA_FichaData.lerEfeito(m.b)), [{ alc: 'pericias', v: 5, qual: '' }]);
  //  «ataque e rolagens de dano» não se separa (o leitor já entende)
  assert.deepEqual(j(w.GA_FichaData.lerEfeito(V._bonusAosAliados('Os aliados recebem +4 em testes de ataque e rolagens de dano.').b)), [{ alc: 'ataquedano', v: 4, qual: '' }]);
  //  sem número que some: sem botão
  assert.equal(V._bonusAosAliados('Ele e seus aliados recebem +5 nos testes de uma perícia específica (exceto testes de ataque).'), null);
  //  o próprio (singular) e o texto sem aliado: nada
  assert.equal(V._bonusAosAliados('Se o recruta estiver adjacente a um aliado que também possua este poder, recebe +2 em testes de ataque e Defesa.'), null);
  assert.equal(V._bonusAosAliados('Os inimigos em alcance curto recebem –2 em testes de ataque.'), null);
  //  sem o leitor de efeitos (outra página), não inventa
  assert.equal(painel(true).V._bonusAosAliados('Os aliados recebem +2 na Defesa.'), null);
});

test('🛡 53: o botão no painel — só nas habilidades, só com o 🔆 à mão', () => {
  const { V } = painel();
  const cr = { id: 'c1', nome: 'Capitão-Baluarte', pv: { atual: 40, max: 60 }, condicoes: [], desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, morto: false, defesaAlvo: 17,
    ficha: { defesa: 17, pm: null, cab: '', ataques: [], habilidades: [
      { n: 'Comandar', m: 'Padrão', t: 'Os aliados em alcance médio do capitão-baluarte recebem +4 em testes de ataque e rolagens de dano até o fim da rodada.' },
      { n: 'Bênção', mg: 1, t: 'Os aliados recebem +1 em testes de ataque.' }] } };
  const o = x => Object.assign({ cr, cena: null, vez: true, rodada: 2, alvos: [], alvoK: '', abertos: new Set(), saidas: [], curou: false, ligado: true, podePassar: true }, x);
  let h = V._htmlPainel(o({ podeAliados: true }));
  assert.equal((h.match(/data-vc="aliados"/g) || []).length, 1, 'na habilidade, não na magia');
  assert.match(h, /data-vc="aliados" data-i="0"/);
  assert.match(h, /🛡 Nos aliados/);
  assert.match(h, /\+4 em testes de ataque e rolagens de dano \(até o fim da rodada\)/, 'o title diz o que vai');
  h = V._htmlPainel(o({}));
  assert.doesNotMatch(h, /data-vc="aliados"/, 'sem o 🔆 na página, sem botão');
});

test('🛡 53: a medida — 26 habilidades nas 680 fichas, todas com um número que o 🔆 soma', () => {
  const htmlParaTexto = h => String(h ?? '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/\s*(div|p|li)\s*>/gi, '\n').replace(/<[^>]*>/g, '').trim();
  const window = { GA_esc: escHtml, addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11 } };
  window.window = window;
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout, htmlParaTexto, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null, setItem() {} } });
  vm.runInContext(ler('js/ficha-data.js'), ctx);
  vm.runInContext(ler('js/monstros.js').replace('window.GA_Monstros = {', 'window.__hab = habilidadesDaCriatura; window.__por = d => { dados = d; }; window.GA_Monstros = {'), ctx);
  window.__por({ painel: [], sessoes: [] });
  vm.runInContext(ler('js/vez-criatura.js'), ctx);
  const M = window.GA_Monstros, V = window.GA_VezCriatura, D = window.GA_FichaData;
  const win = {}, ctxD = vm.createContext({ window: win });
  for (const f of fs.readdirSync(path.join(raiz, 'js')).filter(f => /-data\.js$/.test(f) && /fichas|npcs|deuses|devotos/.test(f))) vm.runInContext(ler('js/' + f), ctxD);
  let n = 0; const achou = [];
  for (const L of Object.values(win)) {
    if (!L || !Array.isArray(L.categorias)) continue;
    for (const cat of L.categorias) for (const fi of (cat.fichas || [])) {
      if (!fi.texto) continue;
      n++;
      const cr = (M.lerFicha(fi.texto) || {}).cr;
      if (!cr) continue;
      (window.__hab(cr) || []).forEach(h => { if (h.mg) return; const b = V._bonusAosAliados(h.t, h.m); if (b) achou.push({ q: fi.nome + ' · ' + h.n, b }); });
    }
  }
  assert.equal(n, 680);
  //  eram 26 em 16/12; em 17/12 entraram a RD («recebem redução de dano 5»), o
  //  «cada aliado recebe», os orcs «sob comando» e a lista de três («na Defesa, em
  //  testes de perícia e em rolagens de dano»)
  assert.equal(achou.length, 33, achou.map(x => x.q).join('\n'));
  achou.forEach(x => assert.ok(D.lerEfeito(x.b.b).length, x.q + ' soma'));
  const capitao = achou.filter(x => /^Capitão-Baluarte/.test(x.q)).map(x => x.b.b);
  assert.deepEqual(j(capitao), ['+4 em testes de ataque e rolagens de dano', '+2 na Defesa']);
});
