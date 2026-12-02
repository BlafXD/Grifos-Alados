// 🦉 O Owlbear (01/12/2026): a lógica da extensão (owlbear/logica.js), a
// ponte do Grifos (js/owlbear.js), as criaturas da luta (GA_Combates), o elo
// das linhas da iniciativa, e as regras do banco — avaliadas de verdade.
//
// As três regras que estes testes seguram (pedido dele):
//   1. token só mostra ficha LIGADA à mão — o nome é só sugestão;
//   2. número de PV NUNCA vai para a tela de um jogador;
//   3. o que o jogador vê segue a visibilidade do próprio token.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const raiz = path.join(__dirname, '..');
const json = v => JSON.parse(JSON.stringify(v));
let L;
const logica = async () => (L = L || await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href));

// ═══ A LÓGICA DA EXTENSÃO ═════════════════════════════════════════
const tok = (id, nome, x = 0, extra = {}) => ({ id, name: nome, type: 'IMAGE', layer: 'CHARACTER', visible: true, position: { x, y: 0 }, metadata: {}, ...extra });
const ligado = (t, ref) => { t.metadata['com.grifosalados/liga'] = ref; return t; };
const B = (x, y, w = 150) => ({ min: { x: x - w / 2, y: y - w / 2 }, max: { x: x + w / 2, y: y + w / 2 }, center: { x, y }, width: w, height: w });
const MESA = {
  fichas: { bh: { n: 'Bhardo Pedra-Negra', j: 'Ana', pv: { a: 18, m: 30 }, pm: { a: 4, m: 9 }, c: ['Abalado'], d: 9 },
            ma: { n: 'Maria', j: 'Bia', pv: { a: 6, m: 24 }, d: 6 } },
  criaturas: { g1: { n: 'Goblin 1', pv: { a: 7, m: 7 }, d: 9 }, g2: { n: 'Goblin 2', pv: { a: 0, m: 7 }, d: 9 }, g3: { n: 'Goblin 3', pv: { a: 7, m: 7 }, d: 9 },
               og: { n: 'Ogro', pv: { a: 40, m: 50 }, c: ['Sangrando'], d: 12 } },
};

test('lógica: o código da mesa e o nome que ajuda (sem decidir)', async () => {
  const L = await logica();
  assert.deepEqual(L.lerCodigo('  nuevosol.Ab3dEf6hIj9kLmN0pQrStUv '), { sala: 'nuevosol', chave: 'Ab3dEf6hIj9kLmN0pQrStUv' });
  for (const ruim of ['', 'nuevosol', 'nuevosol.curta', 'a/b.Ab3dEf6hIj9kLmN0pQrStUv', 'x.Ab3dEf6hIj9kLmN0pQr$tUv']) assert.equal(L.lerCodigo(ruim), null, ruim);
  assert.ok(L.parecido('Bardo', 'Bhardo') >= 0.86, 'erro de digitação vira sugestão');
  assert.ok(L.parecido('Bhardo', 'Bhardo Pedra-Negra') >= 0.9, 'o primeiro nome basta');
  assert.ok(L.parecido('Bardo', 'Bhardo Pedra-Negra') >= 0.86, 'primeiro nome com erro de digitação');
  assert.equal(L.parecido('Maria', 'MARIA!'), 1);
  assert.ok(L.parecido('Ogro', 'Goblin 1') < 0.6);
});
test('lógica: sugestões — um a um, em grupo, e empate não adivinha', async () => {
  const L = await logica();
  const ents = L.entidades(MESA);
  const ts = [tok('t1', 'Bardo'), tok('t2', 'Goblin', 300), tok('t3', 'Goblin', 100), tok('t4', 'Goblin', 200), tok('t5', 'Supremo')];
  const s = L.sugestoes(ts, ents);
  assert.deepEqual(json(s.um.map(x => [x.token, x.ent.id])), [['t1', 'bh']]);
  assert.equal(s.grupos.length, 1);
  assert.deepEqual(s.grupos[0].pares.map(p => [p.token, p.ent.id]), [['t3', 'g1'], ['t4', 'g2'], ['t2', 'g3']], 'da esquerda para a direita');
  //  "Goblin 2" escrito no token: vai no um a um, não no grupo
  const num = L.sugestoes([tok('a', 'Goblin 2'), tok('b', 'Goblin 3')], ents);
  assert.deepEqual(json(num.um.map(x => [x.token, x.ent.id, x.exato])), [['a', 'g2', true], ['b', 'g3', true]]);
  //  "Mari" serve para Maria e para "Mario": empate, nada
  const emp = L.sugestoes([tok('m', 'Mari')], L.entidades({ fichas: { a: { n: 'Maria' }, b: { n: 'Mario' } } }));
  assert.equal(emp.um.length, 0);
  //  já ligado não é sugerido de novo, nem a ficha que já tem token
  const ja = L.sugestoes([ligado(tok('x', 'Bardo'), { t: 'f', id: 'bh', n: 'Bhardo' }), tok('y', 'Bhardo')], ents);
  assert.equal(ja.um.length, 0);
});
test('lógica: alcance pela grade e pela métrica da própria cena', async () => {
  const L = await logica();
  const m = (multiplier, unit) => ({ multiplier, unit });
  assert.equal(L.celulas(9, m(1.5, 'm')), 6);
  assert.equal(L.celulas(9, m(1, 'm')), 9);
  assert.equal(L.celulas(9, m(5, 'ft')), 5);
  assert.equal(L.celulas(9, m(1, 'q')), 6, 'em quadrados: 1,5 m cada (T20)');
  assert.equal(L.celulas(7.5, m(1.5, 'metros')), 5);
  assert.equal(L.celulas(9, m(1, 'léguas')), null, 'unidade que não sei: não desenho errado');
  assert.equal(L.celulas(9, m(0, 'm')), null);
  assert.deepEqual(L.contorno(2, 'CHEBYSHEV', 'SQUARE').pontos, [[2.5, 2.5], [-2.5, 2.5], [-2.5, -2.5], [2.5, -2.5]]);
  assert.equal(L.contorno(2, 'EUCLIDEAN', 'SQUARE').r, 2.5);
  assert.equal(L.contorno(2, 'MANHATTAN', 'SQUARE').pontos.length, 4);
  const alt = L.contorno(6, 'ALTERNATING', 'SQUARE').pontos;
  assert.equal(alt.length, 8); assert.deepEqual(alt[0], [6.5, 0]); assert.ok(Math.abs(alt[1][0] - 13 / 3) < 1e-9, 'a diagonal custa mais');
  assert.equal(L.contorno(3, 'CHEBYSHEV', 'HEX_VERTICAL').forma, 'circulo');
});
test('lógica: o plano — PV só no aparelho do mestre, e nada sem ligação', async () => {
  const L = await logica();
  const grade = { dpi: 150, escala: { multiplier: 1.5, unit: 'm' }, metrica: 'CHEBYSHEV', tipo: 'SQUARE' };
  const bh = ligado(tok('t1', 'Bardo'), { t: 'f', id: 'bh', n: 'Bhardo' }), og = ligado(tok('t2', 'Ogro', 300, { visible: false }), { t: 'c', id: 'og', n: 'Ogro' });
  const solto = tok('t3', 'Maria');      // nome IGUAL ao da ficha, mas sem ligação
  [bh, og, solto].forEach((t, i) => { t.b = B(i * 300, 0); });
  const todos = (opc, vez) => L.plano({ tokens: [bh, og, solto], mesa: MESA, opc, grade, vez, prox: null, inicioVez: null });
  const p = todos({}, bh);
  assert.ok(!p.some(x => x.token === 't3'), 'nome igual não liga sozinho');
  const pv = p.filter(x => x.tipo === 'rotulo');
  assert.deepEqual(pv.map(x => [x.token, x.camada]), [['t1', 'local'], ['t2', 'local']]);
  assert.equal(pv[0].texto, '❤ 18/30\nAbalado');
  //  NENHUM desenho que vai para a cena leva número
  for (const opc of [{}, { condJog: true }, { aureola: false }, { alcanceJog: false }]) {
    for (const vez of [bh, og]) {
      for (const x of todos(opc, vez).filter(x => x.camada === 'cena')) {
        assert.ok(!/[0-9]+ *[/] *[0-9]+|❤/.test(x.texto || ''), 'cena sem PV: ' + JSON.stringify(x));
      }
    }
  }
  //  condições aparentes: só se o mestre ligar, e o escondido continua escondido
  assert.equal(todos({}, null).filter(x => x.tipo === 'aparente').length, 0);
  const ap = todos({ condJog: true }, null).filter(x => x.tipo === 'aparente');
  assert.deepEqual(ap.map(x => [x.token, x.texto, x.visivel]), [['t1', 'Abalado', true], ['t2', 'Sangrando', false]]);
  //  a auréola vai para todos, mas segue o visível do token
  const aur = todos({}, og).filter(x => x.chave.endsWith(':aureola'))[0];
  assert.deepEqual([aur.camada, aur.visivel], ['cena', false]);
  assert.equal(todos({ aureola: false }, bh).filter(x => x.chave.endsWith(':aureola'))[0].camada, 'local', 'sem auréola para os jogadores: só o mestre vê');
  //  o alcance: de personagem, todos veem; de criatura, só o mestre
  const alcPj = todos({}, bh).find(x => x.tipo === 'alcance'), alcCr = todos({}, og).find(x => x.tipo === 'alcance');
  assert.equal(alcPj.camada, 'cena'); assert.equal(alcCr.camada, 'local');
  assert.deepEqual(alcPj.pontos[0], [975, 975], '9 m / 1,5 m = 6 quadrados, + a casa do token');
  assert.equal(todos({ alcance: false }, bh).filter(x => x.tipo === 'alcance').length, 0);
  assert.equal(todos({}, bh).find(x => x.chave.endsWith(':alcanceTxt')).texto, '🦶 9 m = 6 quadrados · ×2: 12', 'e o dobro (andar duas vezes)');
});
test('lógica: o alcance de AGORA — com o ⚡ da cena, o dobro apagado e o porquê', async () => {
  const L = await logica();
  const grade = { dpi: 150, escala: { multiplier: 1.5, unit: 'm' }, metrica: 'CHEBYSHEV', tipo: 'SQUARE' };
  const bh = ligado(tok('t1', 'Bardo'), { t: 'f', id: 'bh', n: 'Bhardo' }); bh.b = B(0, 0);
  const desenha = (ficha, opc = {}) => L.plano({ tokens: [bh], mesa: { fichas: { bh: Object.assign({ n: 'Bhardo' }, ficha) } }, opc, grade, vez: bh, prox: null, inicioVez: null });
  //  +9 m da cena (Velocidade): 18 m = 12 quadrados; andar duas vezes = 24
  const p = desenha({ d: 18, db: 9, dn: '+9 m Deslocamento (mesa)' });
  const alc = p.filter(x => x.tipo === 'alcance');
  assert.deepEqual(alc.map(x => [x.chave, x.fraco]), [['t1:alcance', false], ['t1:alcance2', true]]);
  assert.deepEqual(alc[0].pontos[0], [1875, 1875], '12 quadrados + a casa do token');
  assert.deepEqual(alc[1].pontos[0], [3675, 3675], '24 quadrados + a casa');
  assert.equal(p.find(x => x.chave === 't1:alcanceTxt').texto, '🦶 18 m = 12 quadrados · ×2: 24\n+9 m Deslocamento (mesa)');
  //  Lento + Enjoado: metade, e não anda duas vezes (n2)
  const lento = desenha({ d: 4.5, db: 9, dn: 'Lento: metade', n2: true });
  assert.equal(lento.filter(x => x.tipo === 'alcance').length, 1, 'sem o dobro');
  assert.equal(lento.find(x => x.chave === 't1:alcanceTxt').texto, '🦶 4,5 m = 3 quadrados\nLento: metade');
  //  Agarrado: não anda — fica só a nota, sem contorno
  const preso = desenha({ d: 0, db: 9, dn: 'Agarrado: não se move', n2: true });
  assert.equal(preso.filter(x => x.tipo === 'alcance').length, 0);
  assert.equal(preso.find(x => x.chave === 't1:alcanceTxt').texto, '🦶 0 m\nAgarrado: não se move');
  //  o mestre desliga o dobro
  assert.equal(desenha({ d: 9 }, { alcance2: false }).filter(x => x.tipo === 'alcance').length, 1);
});
test('lógica: a área de magia — em metros, girada e esticada, e quem está dentro de que lado', async () => {
  const L = await logica();
  const upm = L.unidadesPorMetro({ dpi: 150, escala: { multiplier: 1.5, unit: 'm' } });
  assert.equal(upm, 100, '1,5 m = 150 unidades');
  assert.ok(Math.abs(L.unidadesPorMetro({ dpi: 150, escala: { multiplier: 5, unit: 'ft' } }) - 150 / 1.524) < 1e-9, 'em pés também');
  assert.equal(L.unidadesPorMetro({ dpi: 150, escala: { multiplier: 1, unit: 'léguas' } }), null);
  const area = (forma, m, extra = {}) => Object.assign({ x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 } }, L.formaDaArea(forma, m, upm), extra);
  const dentro = (a, x, y) => L.dentroDaArea({ x, y }, a);
  //  círculo de 6 m de raio
  const c = area('circulo', 6);
  assert.equal(c.r, 600); assert.ok(dentro(c, 590, 0)); assert.ok(!dentro(c, 610, 0)); assert.ok(dentro(c, 420, 420)); assert.ok(!dentro(c, 430, 430));
  //  cone de 6 m: sai da ponta para a direita, tão largo quanto comprido
  const cone = area('cone', 6);
  assert.ok(dentro(cone, 300, 140)); assert.ok(!dentro(cone, 300, 160)); assert.ok(!dentro(cone, -10, 0));
  assert.ok(dentro(area('cone', 6, { rot: 90 }), 0, 300), 'girado 90°: aponta para baixo');
  assert.ok(!dentro(area('cone', 6, { rot: 90 }), 300, 0));
  assert.ok(dentro(area('cone', 6, { escala: { x: 2, y: 2 } }), 1100, 0), 'esticado pelo mestre: o dobro');
  //  linha: 1,5 m de largura; quadrado: pelo lado
  const lin = area('linha', 9);
  assert.ok(dentro(lin, 800, 70)); assert.ok(!dentro(lin, 800, 80)); assert.ok(!dentro(lin, 910, 0));
  const q = area('quadrado', 3);
  assert.ok(dentro(q, 140, -140)); assert.ok(!dentro(q, 160, 0));
  assert.equal(L.formaDaArea('circulo', 0, upm), null);
  //  quem está dentro: só token LIGADO, com o lado de cada um
  const bh = ligado(tok('t1', 'Bardo', 500), { t: 'f', id: 'bh', n: 'Bhardo' }), og = ligado(tok('t2', 'Ogro', 0), { t: 'c', id: 'og', n: 'Ogro' });
  const longe = ligado(tok('t3', 'Goblin', 900), { t: 'c', id: 'g1', n: 'Goblin 1' }), solto = tok('t4', 'Maria', 100);
  og.position.y = 300;
  const ts = [bh, og, longe, solto];
  const quem = lado => json(L.quemEstaDentro(c, ts, MESA, lado)).map(x => [x.id, x.rel, x.token]);
  assert.deepEqual(quem('pj'), [['bh', 'aliado', 't1'], ['og', 'inimigo', 't2']], 'personagem aliado, criatura inimiga; o solto não conta');
  assert.deepEqual(quem('cr'), [['bh', 'inimigo', 't1'], ['og', 'aliado', 't2']], 'a magia da criatura');
  assert.deepEqual(quem('aliados').map(x => x[1]), ['aliado', 'aliado']);
  assert.deepEqual(quem('inimigos').map(x => x[1]), ['inimigo', 'inimigo']);
  bh.b = B(700, 0); assert.deepEqual(quem('pj').map(x => x[0]), ['og'], 'o centro do token manda (a caixa, quando há)');
});
test('lógica: o metadado da área é conferido (vem da cena, qualquer um mexe)', async () => {
  const L = await logica();
  assert.deepEqual(L.limparArea({ nome: '  ', forma: 'estrela', m: -3, efeito: 'a/b', lado: 'x', cor: 'rosa', bonus: 5, nasce: 1 }),
    { nome: 'Área', forma: 'circulo', m: 1.5, efeito: '', nasce: true, criado: false, lado: 'pj', cor: 'ouro', bonus: '5', contra: '' });
  assert.deepEqual(L.limparArea({ nome: 'Oração', forma: 'cone', m: 9000, efeito: 'ow123abc', lado: 'cr', cor: 'verde', contra: 'x'.repeat(300) }).m, 300);
  assert.equal(L.limparArea({ contra: 'x'.repeat(300) }).contra.length, 240);
  assert.equal(L.limparArea({ forma: 'constructor' }).forma, 'circulo', 'nada de propriedade herdada');
  assert.equal(L.limparArea(null).nome, 'Área');
});
test('lógica: o plano das áreas — cria o 🔆, marca, solta, tira, e só manda o que mudou', async () => {
  const L = await logica();
  const bh = { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' }, og = { t: 'c', id: 'og', n: 'Ogro', rel: 'inimigo' };
  const a1 = { id: 'A1', efeito: 'ow1', nasce: true, criado: false, nome: 'Oração', bonus: '+2 em perícias e dano', contra: '−2 em perícias e dano', dentro: [bh, og] };
  const alvos = { f_bh: { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' }, c_og: { t: 'c', id: 'og', n: 'Ogro', rel: 'inimigo' } };
  //  1. a área nasceu agora: o 🔆 ainda não existe → o pedido leva nome e textos para criá-lo
  const p1 = L.planoDasAreas([a1], {}, true, {});
  assert.deepEqual(json(p1.pedidos), [{ efeito: 'ow1', alvos, nome: 'Oração', bonus: '+2 em perícias e dano', contra: '−2 em perícias e dano' }]);
  assert.deepEqual([p1.tirar, p1.soltar, p1.marcarCriado], [[], [], []], 'o que ainda vai nascer não "acabou"');
  //  2. nada mudou: nada vai
  assert.equal(L.planoDasAreas([a1], {}, true, p1.enviadas).pedidos.length, 0);
  //  3. o 🔆 apareceu no Grifos: a área anota (para saber, depois, se ele foi encerrado)
  const p3 = L.planoDasAreas([a1], { ow1: { n: 'Oração' } }, true, p1.enviadas);
  assert.deepEqual([p3.marcarCriado, p3.pedidos.length], [['A1'], 0]);
  //  4. o Ogro saiu: vai a lista nova, já sem nome (o 🔆 existe)
  const a1b = Object.assign({}, a1, { criado: true, dentro: [bh] });
  assert.deepEqual(json(L.planoDasAreas([a1b], { ow1: { n: 'Oração' } }, true, p1.enviadas).pedidos), [{ efeito: 'ow1', alvos: { f_bh: alvos.f_bh } }]);
  //  5. encerrado no Grifos: a área que nasceu com ele sai; a que só estava ligada, se solta
  const lig = { id: 'A2', efeito: 'ea9', nasce: false, criado: false, nome: 'Névoa', dentro: [] };
  const p5 = L.planoDasAreas([a1b, lig], {}, true, {});
  assert.deepEqual([p5.tirar, p5.soltar, p5.pedidos.length], [['A1'], ['A2'], 0]);
  //  6. a lista do Grifos ainda não chegou do banco: ninguém sai do mapa, nada vai
  const p6 = L.planoDasAreas([a1b, lig], {}, false, {});
  assert.deepEqual([p6.tirar, p6.soltar, p6.pedidos], [[], [], []]);
  //  7. a área foi apagada do mapa: o 🔆 que continua fica sem ninguém — uma vez
  const p7 = L.planoDasAreas([], { ow1: { n: 'Oração' } }, true, p1.enviadas);
  assert.deepEqual(json(p7.pedidos), [{ efeito: 'ow1', alvos: {} }]);
  assert.deepEqual(p7.enviadas, {});
  assert.equal(L.planoDasAreas([], { ow1: { n: 'Oração' } }, true, p7.enviadas).pedidos.length, 0);
  //  8. duas áreas no mesmo 🔆 somam; só desenho não manda nada
  const dupla = L.planoDasAreas([Object.assign({}, a1b, { dentro: [bh] }), Object.assign({}, a1b, { id: 'A3', dentro: [og] }), { id: 'A4', efeito: '', dentro: [bh] }], { ow1: { n: 'Oração' } }, true, {});
  assert.deepEqual(json(dupla.pedidos), [{ efeito: 'ow1', alvos }]);
});
test('lógica: só a diferença é refeita', async () => {
  const L = await logica();
  const d = [{ chave: 'a:pv', camada: 'local', tipo: 'rotulo', texto: '❤ 1/2' }, { chave: 'b:pv', camada: 'local', tipo: 'rotulo', texto: '❤ 3/4' }];
  const ja = (x, extra = {}) => ({ id: 'i' + x.chave, metadata: { 'com.grifosalados/item': { chave: x.chave, v: L.DESENHO, sig: L.sig(x), ...extra } } });
  assert.deepEqual(L.diferenca(d, [ja(d[0]), ja(d[1])]), { apagar: [], criar: [] });
  const mudou = L.diferenca([d[0], { ...d[1], texto: '❤ 2/4' }], [ja(d[0]), ja(d[1])]);
  assert.deepEqual([mudou.apagar, mudou.criar.map(x => x.chave)], [['ib:pv'], ['b:pv']]);
  const dup = L.diferenca(d, [ja(d[0]), { ...ja(d[0]), id: 'copia' }, ja(d[1])]);
  assert.deepEqual(dup.apagar, ['copia'], 'token copiado com o desenho junto: a cópia sai');
  assert.deepEqual(L.diferenca(d, [ja(d[0], { v: 0 }), ja(d[1])]).apagar, ['ia:pv'], 'versão velha do desenho é refeita');
  assert.deepEqual(L.diferenca([], [ja(d[0])]).apagar, ['ia:pv']);
});
test('lógica: os eventos do banco (put e patch)', async () => {
  const L = await logica();
  let v = L.aplicarEvento(null, '/', { a: 1, b: { c: 2 } }, false);
  v = L.aplicarEvento(v, '/b/c', 3, false); assert.deepEqual(v, { a: 1, b: { c: 3 } });
  v = L.aplicarEvento(v, '/b', { d: 4, c: null }, true); assert.deepEqual(v, { a: 1, b: { d: 4 } });
  v = L.aplicarEvento(v, '/a', null, false); assert.deepEqual(v, { b: { d: 4 } });
  assert.equal(L.aplicarEvento(v, '/', null, false), null);
});

// ═══ A PONTE DO GRIFOS (js/owlbear.js) ════════════════════════════
function bancoFalso(inicial) {
  const raizB = { v: json(inicial || {}) }, ouv = [], escritas = [];
  const partes = p => String(p).split('/').filter(Boolean);
  const pegar = p => partes(p).reduce((o, k) => (o == null ? undefined : o[k]), raizB.v);
  const por = (p, v) => { const ps = partes(p); let o = raizB.v; ps.slice(0, -1).forEach(k => { o = o[k] = (o[k] && typeof o[k] === 'object') ? o[k] : {}; }); if (v == null) delete o[ps.at(-1)]; else o[ps.at(-1)] = json(v); };
  const avisar = () => ouv.forEach(o => { const j = JSON.stringify(pegar(o.p) ?? null); if (j !== o.u) { o.u = j; o.cb({ val: () => json(pegar(o.p) ?? null) }); } });
  const resolver = v => (Array.isArray(v) ? v.map(resolver) : v && typeof v === 'object' ? (v['.sv'] ? 999 : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolver(x)]))) : v);
  const ref = p => ({
    on(ev, cb) { const o = { p, cb, u: JSON.stringify(pegar(p) ?? null) }; ouv.push(o); cb({ val: () => json(pegar(p) ?? null) }); return cb; },
    off(ev, cb) { const i = ouv.findIndex(o => o.cb === cb); if (i >= 0) ouv.splice(i, 1); },
    set(v) { escritas.push(['set', p, json(resolver(v))]); por(p, resolver(v)); avisar(); return Promise.resolve(); },
    update(patch) { escritas.push(['update', p, json(patch)]); for (const [k, v] of Object.entries(patch)) por(p + '/' + k, resolver(v)); avisar(); return Promise.resolve(); },
    remove() { escritas.push(['remove', p]); por(p, null); avisar(); return Promise.resolve(); },
    transaction(fn) { const r = fn(json(pegar(p) ?? null)); if (r === undefined) return Promise.resolve({ committed: false }); por(p, r); avisar(); return Promise.resolve({ committed: true }); },
  });
  return { ref, escritas, pegar };
}
function ponte({ papel = 'mestre', chave = 'Ab3dEf6hIj9kLmN0pQrStUvWx', fichas, criaturas, ini, efeitos, lidoDe = 's1', emCombate = 0 } = {}) {
  const banco = bancoFalso({ mesas: { s1: { owlbearChave: chave || null } } });
  const feitos = { combate: [], deFora: [], passar: 0, abrir: 0, area: [] };
  const window = {
    GA_esc: s => String(s ?? ''), GA_ColunaMesa: () => null,
    GA_Mesa: { db: () => banco, aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite: papel !== 'jogador', mesa: { nome: 'Penitência' }, usuario: { uid: 'mestreUid', displayName: 'Mestre' } }) },
    GA_Ficha: {
      grupo: () => fichas || [
        { id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', jogador: 'Ana', pv: { atual: 18, max: 30, temp: 0 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: ['Abalado'], livres: ['✋ Escudo da Fé', '✎ Em Chamas'], morto: false },
        { id: 'meu', dono: 'mestreUid', minha: true, nome: 'Aliado do Mestre', jogador: '', pv: { atual: 10, max: 10 }, pm: { atual: 0, max: 0 }, desloc: 9, condicoes: [], livres: [], morto: false },
      ],
      ehDaqui: id => id === 'meu', aplicarDeFora: (id, acao) => { feitos.deFora.push([id, acao]); return 'feito'; }, escutar() {},
    },
    GA_Combates: {
      emCombate: () => criaturas || [
        { id: 'c1', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false },
        { id: 'c2', nome: 'Goblin', pv: { atual: null, max: null }, condicoes: ['Caído'], desloc: null, morto: true },
        { id: 'c3', nome: 'Ogro', pv: { atual: 40, max: 50 }, condicoes: [], desloc: 12, morto: false },
      ],
      aplicar: (id, acao) => { feitos.combate.push([id, acao]); return '−' + (acao.dano || 0) + ' PV'; },
      condicoes: () => [{ chave: 'abalado', nome: 'Abalado' }, { chave: 'caido', nome: 'Caído' }], aoMudar() {},
    },
    GA_Iniciativa: {
      paraFora: () => (ini === undefined ? { rodada: 2, vez: { id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', criaturaId: '' }, prox: { id: 'l2', nome: 'Goblin 2', tipo: 'criatura', fichaId: '', criaturaId: 'c2' },
        ordem: [{ id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', criaturaId: '', vez: true, morto: false }, { id: 'l2', nome: 'Goblin 2', tipo: 'criatura', fichaId: '', criaturaId: 'c2', vez: false, morto: true }, { id: 'l3', nome: 'Zé (à mão)', tipo: 'jogador', fichaId: '', criaturaId: '', vez: false, morto: false }] } : ini),
      podePassar: () => true, passar: () => { feitos.passar++; }, aoMudar() {}, quantas: () => emCombate, abrir: () => { feitos.abrir++; },
    },
    //  os 🔆 efeitos em área (js/efeitos-area.js): só o que a ponte usa, anotado
    GA_EfeitosArea: efeitos === undefined ? undefined : {
      ativos: () => json(efeitos), lidoDe: () => lidoDe, aoMudar() {},
      trocarAlvos: (id, alvos, cb) => { feitos.area.push(['alvos', id, json(alvos)]); cb && cb(null); },
      criarDoMapa: (id, d, cb) => { feitos.area.push(['criar', id, json(d)]); cb && cb(null); },
      remover: id => { feitos.area.push(['remover', id]); },
    },
  };
  let pronto;
  const ctx = vm.createContext({ window, console, crypto: require('node:crypto').webcrypto, location: { origin: 'https://grifos-alados.vercel.app' },
    firebase: { database: { ServerValue: { TIMESTAMP: { '.sv': 'timestamp' } } } },
    setTimeout: fn => { fn(); return 0; }, clearTimeout() {}, setInterval: () => 0,
    document: { readyState: 'loading', addEventListener: (t, fn) => { pronto = fn; }, activeElement: null } });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/owlbear.js'), 'utf8'), ctx, { filename: 'owlbear.js' });
  pronto();
  return { banco, feitos, O: window.GA_Owlbear, chave };
}
const espera = () => new Promise(r => setImmediate(r));

test('ponte: sem chave nada é publicado; com chave, o resumo vai para owlbear/<chave>/mesa', async () => {
  const sem = ponte({ chave: '' });
  assert.equal(sem.banco.escritas.length, 0, 'o Owlbear desligado não escreve nada');
  const p = ponte(); await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.ok(m, 'publicou');
  assert.equal(m.em, 999, 'com a hora do servidor');
  assert.equal(ponte({ papel: 'jogador' }).banco.escritas.length, 0, 'jogador nunca publica');
});
test('ponte: o resumo — números prontos, goblins numerados, elos da iniciativa', async () => {
  const p = ponte(); await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.fichas.bh, { n: 'Bhardo', j: 'Ana', pv: { a: 18, m: 30 }, pm: { a: 4, m: 9 }, c: ['Abalado', 'Em Chamas'], d: 9 }, 'a magia sustentada (✋) não é condição');
  assert.deepEqual(m.criaturas.c1, { n: 'Goblin 1', pv: { a: 7, m: 7 }, d: 9 });
  assert.deepEqual(m.criaturas.c2, { n: 'Goblin 2', pv: {}, c: ['Caído'], x: 'morto' }, 'PV desconhecido fica de fora, sem null');
  assert.deepEqual(m.ini.vez, { t: 'f', id: 'bh', n: 'Bhardo' });
  assert.deepEqual(m.ini.prox, { t: 'c', id: 'c2', n: 'Goblin 2' });
  assert.deepEqual(m.ini.ordem[2], { t: '', id: '', n: 'Zé (à mão)', vez: false, morto: false });
  assert.equal(m.ini.r, 2);
  assert.deepEqual(m.conds, ['Abalado', 'Caído']);
  assert.equal(m.nome, 'Penitência');
  assert.equal(p.O.codigo(), 's1.' + p.chave);
});
test('ponte: os pedidos — criatura muda aqui, jogador recebe o disparo de sempre, e cada um vale UMA vez', async () => {
  const p = ponte(); await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('a', { tipo: 'dano', valor: 5, tipoDano: 'fogo', alvo: { t: 'c', id: 'c3', n: 'Ogro' } }); await espera();
  assert.deepEqual(json(p.feitos.combate), [['c3', { porQue: '', dano: 5, tipoDano: 'fogo' }]]);
  assert.equal(p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/pedidos/a'), undefined, 'feito, some');
  await ped('b', { tipo: 'dano', valor: 7, alvo: { t: 'f', id: 'bh', n: 'Bhardo' } }); await espera();
  const caixa = p.banco.pegar('mesas/s1/disparos/ana');
  const d = Object.values(caixa)[0];
  assert.deepEqual([d.tipo, d.fichaId, d.lote, d.acao.dano, d.de], ['aplicar', 'bh', 'owlbear', 7, 'mestreUid'], 'o dano vira sugestão na caixa do jogador');
  assert.equal(p.feitos.deFora.length, 0, 'ninguém escreve a ficha de outro');
  await ped('c', { tipo: 'cond', cond: 'Abalado', tirar: true, alvo: { t: 'f', id: 'bh' } }); await espera();
  assert.equal(Object.values(p.banco.pegar('mesas/s1/disparos/ana')).filter(x => x.acao.tirarCondicao === 'Abalado').length, 1);
  await ped('d', { tipo: 'cura', valor: 3, alvo: { t: 'f', id: 'meu' } }); await espera();
  assert.deepEqual(json(p.feitos.deFora), [['meu', { porQue: 'pelo Owlbear', cura: 3 }]], 'a ficha do próprio mestre, aberta aqui, muda direto');
  await ped('e', { tipo: 'passar' }); await espera();
  assert.equal(p.feitos.passar, 1);
  await ped('f', { tipo: 'dano', valor: 1, alvo: { t: 'c', id: 'c1' }, feito: 'outraAba' }); await espera();
  assert.equal(p.feitos.combate.length, 1, 'o que outra aba já pegou não roda de novo');
});

test('ponte: o deslocamento de AGORA vai no resumo, com a base e o porquê', async () => {
  const p = ponte({
    fichas: [
      { id: 'bh', dono: 'ana', nome: 'Bhardo', pv: {}, pm: {}, desloc: 9, deslocAgora: { m: 18, notas: ['+9 m Deslocamento (mesa)'], duasAcoes: true }, condicoes: [], livres: [] },
      { id: 'ma', dono: 'bia', nome: 'Maria', pv: {}, pm: {}, desloc: 9, deslocAgora: { m: 4.5, notas: ['Lento: metade'], duasAcoes: false }, condicoes: ['lento'], livres: [] },
      { id: 'ze', dono: 'ze', nome: 'Zé', pv: {}, pm: {}, desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, condicoes: [], livres: [] },
    ],
    criaturas: [{ id: 'c1', nome: 'Goblin', pv: {}, condicoes: ['Agarrado'], desloc: 9, deslocAgora: { m: 0, notas: ['Agarrado: não se move'], duasAcoes: false } }],
  });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual([m.fichas.bh.d, m.fichas.bh.db, m.fichas.bh.dn, m.fichas.bh.n2], [18, 9, '+9 m Deslocamento (mesa)', undefined]);
  assert.deepEqual([m.fichas.ma.d, m.fichas.ma.n2], [4.5, true], 'lento e sem andar duas vezes');
  assert.deepEqual([m.fichas.ze.d, m.fichas.ze.db, m.fichas.ze.dn], [9, undefined, undefined], 'nada mudou: só o número');
  assert.deepEqual([m.criaturas.c1.d, m.criaturas.c1.db, m.criaturas.c1.n2], [0, 9, true]);
  assert.equal(m.v, 2);
});
test('ponte: 🦶 metros nesta cena — a criatura muda aqui, o personagem ganha um ⚡ (pela caixa do jogador)', async () => {
  const p = ponte(); await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('a', { tipo: 'desloc', valor: 9, alvo: { t: 'c', id: 'c3', n: 'Ogro' } }); await espera();
  assert.deepEqual(json(p.feitos.combate), [['c3', { porQue: '', desloc: 9 }]]);
  await ped('b', { tipo: 'desloc', valor: 9, porQue: 'pelo Owlbear', alvo: { t: 'f', id: 'bh', n: 'Bhardo' } }); await espera();
  const d = Object.values(p.banco.pegar('mesas/s1/disparos/ana'))[0];
  assert.deepEqual(json(d.acao.efeito), { fonte: 'Deslocamento (mesa)', valor: 9, alcance: 'deslocamento', duracao: 'cena' });
  assert.equal(d.tipo, 'aplicar');
  await ped('c', { tipo: 'desloc', valor: 6, alvo: { t: 'f', id: 'meu' } }); await espera();
  assert.equal(json(p.feitos.deFora)[0][1].efeito.valor, 6, 'a ficha do mestre, aqui, muda direto');
});
test('ponte: ⚔ montar a iniciativa pelo Owlbear — só quando não há combate', async () => {
  const p = ponte(); await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('a', { tipo: 'montar' }); await espera();
  assert.equal(p.feitos.abrir, 1);
  const q = ponte({ emCombate: 4 }); await espera();
  await q.banco.ref('mesas/s1/owlbear/' + q.chave + '/pedidos/a').set({ em: 1, tipo: 'montar' }); await espera();
  assert.equal(q.feitos.abrir, 0, 'já há combate: não remonta por cima');
});
test('ponte: ✨ a área do mapa — cria o 🔆, troca os alvos, e encerra só o que nasceu nela', async () => {
  const p = ponte({ efeitos: { ea1: { nome: 'Névoa', magia: 'Névoa' }, ow1: { nome: 'Oração', doMapa: true } } }); await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.efeitos, { ea1: { n: 'Névoa', m: 'Névoa' }, ow1: { n: 'Oração' } });
  assert.equal(m.ef, 1, 'a lista já chegou do banco desta mesa');
  assert.equal(ponte({ efeitos: {}, lidoDe: '' }).banco.pegar('mesas/s1/owlbear/Ab3dEf6hIj9kLmN0pQrStUvWx/mesa').ef, undefined, 'ainda carregando: a lista vazia não quer dizer nada');
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  const alvos = { f_bh: { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' }, c_c3: { t: 'c', id: 'c3', n: 'Ogro', rel: 'inimigo' } };
  await ped('a', { tipo: 'area', efeito: 'ea1', alvos }); await espera();
  assert.deepEqual(p.feitos.area[0], ['alvos', 'ea1', {
    ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh', uid: 'ana' },
    ow_c_c3: { rel: 'inimigo', nome: 'Ogro', criaturaId: 'c3' } }], 'a ficha leva o dono; a criatura, o id do card');
  await ped('b', { tipo: 'area', efeito: 'ow9', nome: 'Bênção', bonus: '+1 em ataques', alvos: { f_bh: alvos.f_bh } }); await espera();
  assert.deepEqual(p.feitos.area[1], ['criar', 'ow9', { nome: 'Bênção', bonus: '+1 em ataques', alvos: { ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh', uid: 'ana' } } }]);
  await ped('c', { tipo: 'area', efeito: 'sumiu', alvos }); await espera();
  assert.equal(p.feitos.area.length, 2, 'sem nome e sem o 🔆: nada é criado');
  await ped('d', { tipo: 'area-fim', efeito: 'ea1' }); await ped('e', { tipo: 'area-fim', efeito: 'ow1' }); await espera();
  assert.deepEqual(p.feitos.area.slice(2), [['remover', 'ow1']], 'o 🔆 feito à mão no Grifos continua; o que nasceu da área sai com ela');
});

// ═══ AS CRIATURAS DA LUTA (GA_Combates, js/monstros.js) ═══════════
function combates(dados) {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11 } };
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null } });
  const fonte = fs.readFileSync(path.join(raiz, 'js/monstros.js'), 'utf8');
  vm.runInContext(fonte.replace('window.GA_Monstros = {', 'window.__por = d => { dados = d; }; window.GA_Monstros = {'), ctx, { filename: 'monstros.js' });
  window.__por(dados);
  return window.GA_Combates;
}
const criatura = (id, nome, pv, extra = {}) => Object.assign({ id, nome, nd: '1', situacao: {}, distincoes: [], distincoesAtivos: [], condicoesAtivas: [], statusMorte: null,
  stats: { pv: { padrao: pv[1], atual: pv[0] }, deslocamento: { padrao: '9m', atual: '' } } }, extra);

test('GA_Combates: quem está na luta, com PV, condições, deslocamento e morte', () => {
  const C = combates({ painel: ['a', 'b'], sessoes: [{ mesa: '', cenas: [{ nome: 'Cripta', criaturas: [
    criatura('a', 'Goblin', ['', '7'], { condicoesAtivas: ['abalado'] }),
    criatura('b', 'Ogro', ['-3', '50 (6d10+17)'], { statusMorte: { vivo: false, detalhe: '' }, stats: { pv: { padrao: '50 (6d10+17)', atual: '-3' }, deslocamento: { padrao: '12m', atual: '7,5 m' } } }),
    criatura('c', 'Fora', ['1', '1']),
  ] }] }] });
  assert.deepEqual(json(C.emCombate()), [
    { id: 'a', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: ['Abalado'], desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, morto: false },
    { id: 'b', nome: 'Ogro', pv: { atual: -3, max: 50 }, condicoes: [], desloc: 7.5, deslocAgora: { m: 7.5, notas: [], duasAcoes: true }, morto: true },
  ], 'só as fixadas no Painel; PV vazio = cheio; o número da frente vale');
});
test('GA_Combates: dano, cura com teto, condição que entra e sai — pelo Owlbear', () => {
  const g = criatura('a', 'Goblin', ['7', '7']);
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [g] }] }] });
  assert.equal(C.aplicar('a', { dano: 5, tipoDano: 'fogo' }), '−5 PV de fogo'); assert.equal(g.stats.pv.atual, '2');
  assert.equal(C.aplicar('a', { cura: 99 }), '+99 PV'); assert.equal(g.stats.pv.atual, '7', 'a cura para no máximo');
  assert.equal(C.aplicar('a', { condicao: 'Caído' }), 'Caído'); assert.deepEqual(json(g.condicoesAtivas), ['caido']);
  assert.equal(C.aplicar('a', { condicao: 'caido' }), '', 'de novo: nada muda');
  assert.equal(C.aplicar('a', { condicao: 'Caído', tirar: true }), 'sem Caído'); assert.deepEqual(json(g.condicoesAtivas), []);
  assert.equal(C.aplicar('a', { condicao: 'Inventada' }), '');
  assert.equal(C.aplicar('zzz', { dano: 1 }), '', 'criatura que não existe');
  assert.ok(C.condicoes().length > 10 && C.condicoes().every(c => c.chave !== 'destruido'), 'condição de item não aparece no menu');
});

// ═══ O ELO DAS LINHAS DA INICIATIVA (js/iniciativa.js) ════════════
function iniciativa(cena) {
  const storage = new Map();
  const window = { GA_esc: s => String(s ?? ''), GA_Ficha: { avisoTurno() {}, visiveis: () => [] }, GA_Dados: { rolar: () => 10 },
    GA_Combates: { cenaParaIniciativa: () => cena }, GA_Mesa: { db: () => null, aoMudar(cb) { cb({ mesaId: '', souMembro: false, transmite: true, usuario: { uid: 'm' }, membros: {} }); } } };
  const node = () => ({ innerHTML: '', className: '', classList: { add() {}, remove() {} }, addEventListener() {}, remove() {}, contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; } });
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/iniciativa.js'), 'utf8'), {
    window, console, confirm: () => true, setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    document: { readyState: 'complete', activeElement: null, getElementById: id => (id === 'monstros' ? {} : null), createElement: node, body: { insertBefore() {}, appendChild() {} } },
  }, { filename: 'iniciativa.js' });
  return window.GA_Iniciativa;
}
test('iniciativa: cada linha de criatura sabe QUAL criatura é, e a vez sai com o elo', () => {
  let avisos = 0;
  const I = iniciativa({ nome: 'Cripta', criaturas: [{ id: 'g1', nome: 'Goblin', mod: 2 }, { id: 'g2', nome: 'Goblin', mod: 1 }, { id: 'og', nome: 'Ogro', mod: 0 }] });
  I.aoMudar(() => avisos++);
  I.abrir();
  const f = I.paraFora();
  assert.ok(avisos > 0, 'quem está de fora é avisado');
  assert.deepEqual(json(f.ordem.map(l => [l.nome, l.criaturaId]).sort()), [['Goblin 1', 'g1'], ['Goblin 2', 'g2'], ['Ogro', 'og']]);
  assert.equal(f.vez.criaturaId, f.ordem.find(l => l.vez).criaturaId);
  assert.ok(f.prox && f.prox.id !== f.vez.id);
  assert.deepEqual(json(I.combatentes().map(c => c.criaturaId).sort()), ['g1', 'g2', 'og']);
  //  passar a vez: o elo continua (a lista é regravada inteira)
  I.passar();
  assert.deepEqual(json(I.paraFora().ordem.map(l => l.criaturaId).sort()), ['g1', 'g2', 'og']);
});

// ═══ AS REGRAS DO BANCO ═══════════════════════════════════════════
const regras = (() => { try { return JSON.parse(fs.readFileSync(path.join(raiz, 'Inútil/firebase-rules.json'), 'utf8')).rules; } catch (e) { return null; } })();
const SEM = regras ? false : 'Inútil/firebase-rules.json não encontrado';
const pegarO = (o, ps) => ps.reduce((v, k) => (v == null ? undefined : v[k]), o);
function foto(o, ps) {
  const v = pegarO(o, ps);
  return { val: () => (v === undefined ? null : v), exists: () => v !== undefined && v !== null, child: p => foto(o, ps.concat(String(p).split('/'))), parent: () => foto(o, ps.slice(0, -1)),
    hasChildren: ks => !!v && typeof v === 'object' && ks.every(k => v[k] != null), isString: () => typeof v === 'string', isNumber: () => typeof v === 'number', isBoolean: () => typeof v === 'boolean' };
}
const avaliar = (e, c) => (typeof e === 'string' ? vm.runInNewContext(e, c) : e);
const bom = (r, c) => !Object.hasOwn(r, '.validate') || !!avaliar(r['.validate'], c);
const AUTH = u => (u ? { uid: u, token: { email_verified: true } } : null);
function descer(regra, k, caps) { const c = Object.hasOwn(regra, k) ? k : Object.keys(regra).find(x => x.startsWith('$')); if (!c) return null; if (c.startsWith('$')) caps[c] = k; return regra[c]; }
function escrever(caminho, valor, u, banco) {
  const ps = caminho.split('/'), depois = json(banco);
  let o = depois; ps.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
  if (valor === null) delete o[ps.at(-1)]; else o[ps.at(-1)] = valor;
  const caps = {}; let regra = regras, ok = false;
  const ctx = aqui => ({ auth: AUTH(u), root: foto(banco, []), data: foto(banco, aqui), newData: foto(depois, aqui), ...caps });
  for (let i = 0; i <= ps.length; i++) {
    const aqui = ps.slice(0, i);
    if (!ok && regra['.write'] && avaliar(regra['.write'], ctx(aqui))) ok = true;
    if (pegarO(depois, aqui) != null && !bom(regra, ctx(aqui))) return false;
    if (i === ps.length) break;
    regra = descer(regra, ps[i], caps); if (!regra) return ok;
  }
  const filhos = (r, aqui, c) => { const v = pegarO(depois, aqui); if (!v || typeof v !== 'object') return true;
    return Object.keys(v).every(k => { const cp = { ...c }, rr = descer(r, k, cp); if (!rr) return true; const p = aqui.concat(k);
      return bom(rr, { auth: AUTH(u), root: foto(banco, []), data: foto(banco, p), newData: foto(depois, p), ...cp }) && filhos(rr, p, cp); }); };
  return ok && filhos(regra, ps, caps);
}
function ler(caminho, u, banco) {
  const ps = caminho.split('/'), caps = {}; let regra = regras;
  for (let i = 0; i <= ps.length; i++) {
    if (typeof regra['.read'] === 'string' ? avaliar(regra['.read'], { auth: AUTH(u), root: foto(banco, []), data: foto(banco, ps.slice(0, i)), ...caps }) : regra['.read'] === true) return true;
    if (i === ps.length || !(regra = descer(regra, ps[i], caps))) return false;
  }
}
const K = 'Ab3dEf6hIj9kLmN0pQrStUvWx', OW = 'mesas/s1/owlbear/' + K;
const bancoR = extra => ({ mesas: { s1: Object.assign({ dono: 'm', membros: { m: { papel: 'mestre' }, aux: { papel: 'auxiliar' }, ana: { papel: 'jogador' } }, owlbearChave: K,
  owlbear: { [K]: { mesa: { fichas: { bh: { n: 'Bhardo', pv: { a: 1, m: 2 } } } }, pedidos: { velho: { tipo: 'dano', em: 1, alvo: { t: 'c', id: 'x' } } } } } }, extra || {}) } });
const pedido = o => Object.assign({ tipo: 'dano', em: 5, valor: 3, de: 'GM', porQue: 'pelo Owlbear', alvo: { t: 'c', id: 'g1', n: 'Goblin 1' } }, o);

test('regras: o resumo só se lê com a chave certa — e ninguém lista as chaves', { skip: SEM }, () => {
  const b = bancoR();
  assert.equal(ler(OW + '/mesa', null, b), true, 'a extensão, sem login, com a chave');
  assert.equal(ler('mesas/s1/owlbear/OutraChaveQueNaoEhAVez123', null, b), false, 'chave errada (ou a velha, depois de trocar)');
  for (const u of [null, 'ana']) assert.equal(ler('mesas/s1/owlbear', u, b), false, 'listar as chaves: não');
  assert.equal(ler('mesas/s1/owlbearChave', 'ana', b), false, 'o jogador não lê a chave');
  assert.equal(ler('mesas/s1/owlbearChave', 'aux', b), true);
  assert.equal(ler(OW + '/mesa', null, bancoR({ owlbearChave: null })), false, 'Owlbear desligado: nada se lê');
});
test('regras: só mestre e auxiliar publicam e guardam a chave', { skip: SEM }, () => {
  const b = bancoR();
  assert.equal(escrever(OW + '/mesa', { x: 1 }, 'm', b), true);
  assert.equal(escrever(OW + '/mesa', { x: 1 }, 'aux', b), true);
  for (const u of ['ana', null]) assert.equal(escrever(OW + '/mesa', { x: 1 }, u, b), false, 'jogador ou anônimo não publica: ' + u);
  assert.equal(escrever('mesas/s1/owlbearChave', 'NovaChave1234567890123456', 'm', b), true);
  assert.equal(escrever('mesas/s1/owlbearChave', 'NovaChave1234567890123456', 'ana', b), false);
  assert.equal(escrever('mesas/s1/owlbearChave', 'curta', 'm', b), false);
});
test('regras: o pedido da extensão — com a chave, novo, no feitio; e só o mestre apaga', { skip: SEM }, () => {
  const b = bancoR();
  assert.equal(escrever(OW + '/pedidos/p1', pedido(), null, b), true, 'a extensão manda, sem login');
  assert.equal(escrever(OW + '/pedidos/p1', { tipo: 'passar', em: 5 }, null, b), true);
  assert.equal(escrever('mesas/s1/owlbear/ChaveErradaChaveErrada12/pedidos/p1', pedido(), null, b), false, 'sem a chave: não');
  assert.equal(escrever(OW + '/pedidos/velho', pedido(), null, b), false, 'não reescreve pedido que já existe');
  assert.equal(escrever(OW + '/pedidos/velho', null, null, b), false, 'nem apaga');
  assert.equal(escrever(OW + '/pedidos/velho', null, 'm', b), true, 'o mestre apaga o que fez');
  assert.equal(escrever(OW + '/pedidos/p2', pedido({ tipo: 'curaTudo' }), null, b), false, 'tipo inventado');
  assert.equal(escrever(OW + '/pedidos/p2', pedido({ valor: 100000 }), null, b), false);
  assert.equal(escrever(OW + '/pedidos/p2', pedido({ extra: 'x' }), null, b), false, 'campo inventado');
  assert.equal(escrever(OW + '/pedidos/p2', pedido({ alvo: { t: 'z', id: 'g1' } }), null, b), false);
  assert.equal(escrever(OW + '/pedidos/p2', pedido({ em: 'agora' }), null, b), false);
  assert.equal(escrever(OW + '/mesa', { fichas: {} }, null, b), false, 'com a chave, a extensão NÃO escreve o resumo');
});
test('regras: os pedidos novos — metros, montar, a área e o fim dela', { skip: SEM }, () => {
  const b = bancoR();
  const ok = (v, msg) => assert.equal(escrever(OW + '/pedidos/n1', v, null, b), true, msg);
  const nao = (v, msg) => assert.equal(escrever(OW + '/pedidos/n1', v, null, b), false, msg);
  ok(pedido({ tipo: 'desloc', valor: 9 }), '🦶 metros');
  ok({ tipo: 'montar', em: 5 }, '⚔ montar');
  const al = { f_bh: { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' }, c_og: { t: 'c', id: 'og', n: 'Ogro', rel: 'inimigo' } };
  ok({ tipo: 'area', em: 5, efeito: 'ow1abc', alvos: al }, 'a lista de quem está dentro');
  ok({ tipo: 'area', em: 5, efeito: 'ow1abc', alvos: al, nome: 'Oração', bonus: '+2 em perícias e dano', contra: '−2' }, 'a área que cria o 🔆');
  ok({ tipo: 'area', em: 5, efeito: 'ow1abc' }, 'ninguém dentro');
  ok({ tipo: 'area-fim', em: 5, efeito: 'ow1abc' });
  nao({ tipo: 'area', em: 5, efeito: 'ow1abc', alvos: { x: { t: 'f', id: 'bh', rel: 'chefe' } } }, 'lado inventado');
  nao({ tipo: 'area', em: 5, efeito: 'ow1abc', alvos: { x: { t: 'f', id: 'bh', rel: 'aliado', pv: 3 } } }, 'campo inventado no alvo');
  nao({ tipo: 'area', em: 5, efeito: 'ow1abc', nome: 'x'.repeat(61) }, 'nome comprido');
  nao({ tipo: 'area', em: 5, efeito: 'ow1abc', nome: 'Oração', bonus: 'x'.repeat(241) }, 'texto comprido');
  nao({ tipo: 'area', em: 5, efeito: '' }, 'efeito vazio');
});
test('regras: o "visto" da extensão (para o Grifos saber que o Owlbear está ligado)', { skip: SEM }, () => {
  const b = bancoR();
  assert.equal(escrever(OW + '/visto', { em: 5, quem: 'GM', v: '1.0.0' }, null, b), true);
  assert.equal(escrever(OW + '/visto', { em: 5, quem: 'GM', hack: 1 }, null, b), false);
  assert.equal(escrever('mesas/s1/owlbear/ChaveErradaChaveErrada12/visto', { em: 5 }, null, b), false);
  assert.equal(ler(OW + '/visto', 'm', b), true);
});
