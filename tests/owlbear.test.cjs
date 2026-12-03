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
test('lógica: 🎯 a mira — o cone gira em volta da ponta (Shift de 45 em 45°), o círculo anda, e nasce mirando o adversário', async () => {
  const L = await logica();
  const o = { x: 100, y: 100 };
  assert.deepEqual(L.miraPara(true, o, { x: 100, y: 400 }), { rotation: 90 }, 'mouse abaixo: 90°');
  assert.deepEqual(L.miraPara(true, o, { x: -200, y: 110 }), { rotation: 178.09 });
  assert.deepEqual(L.miraPara(true, o, { x: -200, y: 110 }, true), { rotation: 180 }, 'com Shift: a direção da grade mais perto');
  assert.deepEqual(L.miraPara(true, o, { x: 400, y: -150 }, true), { rotation: -45 });
  assert.equal(L.miraPara(true, o, { x: 100.5, y: 100 }), null, 'em cima da própria ponta: não gira');
  assert.deepEqual(L.miraPara(false, o, { x: 7, y: 8 }), { position: { x: 7, y: 8 } }, 'o círculo vai até o mouse');
  assert.equal(L.miraPara(true, o, null), null);
  assert.equal(L.miraPara(false, o, { x: NaN, y: 1 }), null);
  //  o rumo inicial: o adversário mais perto, nunca o do mesmo lado
  const ana = { x: 150, y: 0, t: 'f' }, gob = { x: 0, y: 300, t: 'c' }, solto = { x: -200, y: 0, t: '' }, escondido = { x: 0, y: -50, t: 'c', visivel: false };
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, 'f', [ana, gob, solto, escondido]), 90, 'personagem mira a criatura (a escondida não conta)');
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, 'c', [ana, gob, solto]), 0, 'criatura mira o personagem');
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, 'f', [ana, solto]), 180, 'sem criatura: o token sem ligação');
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, 'f', [ana]), null, 'só aliados: fica para a direita');
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, '', [ana, gob]), 0, 'quem lança sem ligação: o mais perto');
  assert.equal(L.rumoInicial({ x: 0, y: 0 }, 'f', [{ x: 0, y: 0, t: 'c' }]), null, 'em cima de quem lança não dá rumo');
  assert.equal(L.rumoInicial(null, 'f', [gob]), null);
});
test('lógica: o metadado da área é conferido (vem da cena, qualquer um mexe)', async () => {
  const L = await logica();
  assert.deepEqual(L.limparArea({ nome: '  ', forma: 'estrela', m: -3, efeito: 'a/b', lado: 'x', cor: 'rosa', bonus: 5, nasce: 1 }),
    { nome: 'Área', forma: 'circulo', m: 1.5, efeito: '', nasce: true, criado: false, lado: 'pj', cor: 'ouro', bonus: '5', contra: '',
      de: '', origem: '', al: '', lt: '', rq: '', ma: null, mi: null, hora: null, rolado: null, resolvido: false });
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
function ponte({ papel = 'mestre', chave = 'Ab3dEf6hIj9kLmN0pQrStUvWx', fichas, criaturas, ini, efeitos, lidoDe = 's1', emCombate = 0, rolagens } = {}) {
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
    //  🎲 o log de rolagens da mesa (js/rolagens.js)
    GA_Rolagens: rolagens === undefined ? undefined : { lista: () => json(rolagens), aoMudar() {} },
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
    criatura('a', 'Goblin', ['', '7'], { condicoesAtivas: ['abalado'], stats: { pv: { padrao: '7', atual: '' }, deslocamento: { padrao: '9m', atual: '' }, fortitude: { padrao: '+4', atual: '' }, reflexos: { padrao: '+2', atual: '+3' }, vontade: { padrao: '—', atual: '' } } }),
    criatura('b', 'Ogro', ['-3', '50 (6d10+17)'], { statusMorte: { vivo: false, detalhe: '' }, stats: { pv: { padrao: '50 (6d10+17)', atual: '-3' }, deslocamento: { padrao: '12m', atual: '7,5 m' } } }),
    criatura('c', 'Fora', ['1', '1']),
  ] }] }] });
  assert.deepEqual(json(C.emCombate()), [
    { id: 'a', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: ['Abalado'], desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, resist: { fortitude: 4, reflexos: 3 }, morto: false },
    { id: 'b', nome: 'Ogro', pv: { atual: -3, max: 50 }, condicoes: [], desloc: 7.5, deslocAgora: { m: 7.5, notas: [], duasAcoes: true }, resist: {}, morto: true },
  ], 'só as fixadas no Painel; PV vazio = cheio; o número da frente vale; resistência sem número (—) fica de fora');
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

// ═══ 02/12/2026: A ÁREA QUE FAZ ALGO NA HORA, A INICIATIVA QUE ESPERA, AS ROLAGENS NO MAPA ═══
test('lógica: o efeito NA HORA da área — dano, cura, PV temporário, condição, teste e CD', async () => {
  const L = await logica();
  assert.equal(L.limparHora(null), null);
  assert.equal(L.limparHora({ teste: 'reflexos', cd: 18 }), null, 'teste sem efeito nenhum não é nada');
  assert.deepEqual(L.limparHora({ dano: ' 6d12 ', tipo: 'fogo', teste: 'reflexos', cd: '18' }),
    { dano: '6d12', tipo: 'fogo', cura: '', temp: 0, cond: '', teste: 'reflexos', cd: 18, passou: 'metade', quem: 'todos' });
  assert.equal(L.limparHora({ dano: '2d6', teste: 'reflexos' }).teste, '', 'teste sem CD não é teste');
  assert.equal(L.limparHora({ dano: '2d6', tipo: 'plasma' }).tipo, '', 'tipo inventado sai');
  assert.equal(L.limparHora({ cura: '2d8', teste: 'vontade', cd: 15 }).teste, '', 'cura não pede teste');
  assert.equal(L.limparHora({ cond: 'Caído', teste: 'fortitude', cd: 120, passou: 'nada', quem: 'inimigos' }).cd, 99);
  assert.equal(L.limparHora({ temp: 'dez' }), null);
  assert.equal(L.limparHora({ temp: 12, quem: 'constructor' }).quem, 'todos', 'nada de propriedade herdada');
  // os dados
  assert.deepEqual(['6d12', '2d8 + 4', '21', 'd20', '1d6-1', '−3+2d4'].map(L.exprDado), ['6d12', '2d8+4', '21', 'd20', '1d6-1', '-3+2d4']);
  assert.deepEqual(['6d', '0d6', '2d8*3', '101d6', '2d1', '', 'abc', '1d6;alert(1)'].map(L.exprDado), ['', '', '', '', '', '', '', '']);
  let i = 0; const seq = [0.5, 0.99, 0];
  assert.deepEqual(L.rolarExpr('3d12+3', () => seq[i++]), { t: 7 + 12 + 1 + 3, d: '3d12 (7, 12, 1) + 3' });
  assert.deepEqual(L.rolarExpr('1d4-10', () => 0), { t: 0, d: '1d4 (1) − 10' }, 'nunca abaixo de zero');
  assert.equal(L.rolarExpr('6d', () => 0), null);
  // metade para baixo, nada, ou tudo
  assert.equal(L.danoSugerido(35, true, 'metade'), 17);
  assert.equal(L.danoSugerido(35, true, 'nada'), 0);
  assert.equal(L.danoSugerido(35, false, 'metade'), 35);
  assert.equal(L.danoSugerido(35, null, 'metade'), 35, 'sem rolar ainda: o todo');
  assert.equal(L.resumoDaHora({ dano: '6d12', tipo: 'fogo', teste: 'reflexos', cd: 18 }, { dano: { t: 34, d: 'x' } }), '💥 34 de fogo · Reflexos CD 18 reduz à metade');
  assert.equal(L.resumoDaHora({ cura: '2d8', temp: 5, cond: 'Abençoado' }, null), '✚ 2d8 PV · 🛡 5 PV temporários · 🌀 Abençoado');
  assert.equal(L.resumoDaHora({ cond: 'Caído', teste: 'fortitude', cd: 15, passou: 'nada' }), '🌀 Caído · Fortitude CD 15 evita');
  // quem a área pega na hora
  assert.deepEqual(['aliado', 'inimigo'].map(r => [L.pegaNaHora(r, 'todos'), L.pegaNaHora(r, 'inimigos'), L.pegaNaHora(r, 'aliados')]), [[true, false, true], [true, true, false]]);
});
test('lógica: o ± enquanto dentro — o número, o alcance e o texto da ficha', async () => {
  const L = await logica();
  assert.deepEqual(L.limparMod({ v: '+2' }), { v: 2, alc: 'tudo' });
  assert.deepEqual(L.limparMod({ v: '−3', alc: 'defesa' }), { v: -3, alc: 'defesa' });
  assert.equal(L.limparMod({ v: 0 }), null); assert.equal(L.limparMod({ v: 'x' }), null);
  assert.deepEqual(L.limparMod({ v: 500, alc: 'pericia' }), { v: 99, alc: 'tudo' }, '"uma perícia" pede o nome dela: não vale aqui');
  assert.equal(L.textoDoMod({ v: 2 }), '+2 em perícias, ataque e dano');
  assert.equal(L.textoDoMod({ v: -2, alc: 'pericias' }), '−2 em perícias');
  assert.equal(L.textoDoMod({ v: 3, alc: 'deslocamento' }), '+3 m de deslocamento');
  assert.equal(L.textoDoMod({ v: 1, alc: 'defesa' }), '+1 na Defesa');
  assert.equal(L.textoDoMod({ v: '' }), '');
});
test('lógica: o cone sai de quem lança — e não o pega; a área nova leva o ± e o autor', async () => {
  const L = await logica();
  const t = [ligado(tok('lu', 'Lucas', 0), { t: 'f', id: 'lu', n: 'Lucas' }), ligado(tok('g', 'Goblin', 300), { t: 'c', id: 'g1', n: 'Goblin 1' })];
  const mesa = { fichas: { lu: { n: 'Lucas' } }, criaturas: { g1: { n: 'Goblin 1' } } };
  const cone = { x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 }, forma: 'poligono', pontos: [[0, 0], [900, -450], [900, 450]] };
  assert.deepEqual(L.quemEstaDentro(cone, t, mesa, 'pj').map(x => x.n), ['Lucas', 'Goblin 1'], 'sem origem: a ponta conta');
  assert.deepEqual(L.quemEstaDentro(Object.assign({ origem: 'lu' }, cone), t, mesa, 'pj').map(x => x.n), ['Goblin 1'], 'com origem: quem lança fica fora');
  const p = L.planoDasAreas([{ id: 'A', efeito: 'owN', nasce: true, criado: false, nome: 'Canção', bonus: '+1', contra: '', ma: { v: 1, alc: 'pericias' }, mi: null, de: 'Lucas', dentro: [] }], {}, true, {});
  assert.deepEqual(json(p.pedidos), [{ efeito: 'owN', alvos: {}, nome: 'Canção', bonus: '+1', contra: '', ma: { v: 1, alc: 'pericias' }, autor: 'Lucas' }]);
});
test('lógica: as rolagens do Grifos na sala — conferidas, as 8 últimas, e o texto do aviso', async () => {
  const L = await logica();
  const l = L.limparRolagens([{ id: 'ok1', a: 'ana', c: 'Bhardo · Luta', p: '1d20+5', t: '17', nat: 20, q: 1000.4 }, { id: '../x', a: 'b' }, null, { id: 'ok2', t: '', nat: 7 }]);
  assert.deepEqual(json(l), [{ id: 'ok1', a: 'ana', c: 'Bhardo · Luta', p: '1d20+5', t: 17, nat: 20, q: 1000 }, { id: 'ok2', a: '', c: '', p: '' }]);
  assert.equal(L.limparRolagens(Array.from({ length: 12 }, (_, i) => ({ id: 'r' + i }))).length, 8);
  assert.equal(L.textoDaRolagem(l[0]), '🎲 Bhardo · Luta · 1d20+5: 17 ✨ 20 natural!');
  assert.equal(L.textoDaRolagem({ a: 'ana', t: 2.5 }), '🎲 ana: 2,5');
});
test('ponte: o resumo leva as resistências das criaturas, quem falta rolar e as últimas rolagens', async () => {
  const p = ponte({
    criaturas: [{ id: 'c1', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, resist: { fortitude: 2, reflexos: 4 }, morto: false }],
    ini: { rodada: 1, vez: null, prox: null, ordem: [{ id: 'l1', nome: 'Goblin', tipo: 'criatura', criaturaId: 'c1', vez: false, morto: false }, { id: 'l2', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', vez: false, morto: false }], esperando: ['Bhardo'] },
    rolagens: [
      { id: 'r0', quando: 1, autor: 'ana', criatura: '🎲 Bhardo · Percepção', pericia: '1d20+3', formula: '1d20 (<span class="mz-d20-min">1</span>) + 3 = <strong>4</strong>' },
      { id: 'r1', quando: 2, autor: 'ana', criatura: '🎲 Bhardo · Iniciativa', pericia: '1d20+10', formula: '1d20 (<span class="mz-d20-max">20</span>) + 10 = <strong>30</strong>' },
      { id: 'sem-hora', autor: 'x', formula: '<strong>1</strong>' },
    ],
  });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.criaturas.c1.r, { f: 2, r: 4 }, 'Fortitude e Reflexos; a Vontade que a ficha não tem fica de fora');
  assert.deepEqual(m.ini.esp, ['Bhardo']);
  assert.equal(m.ini.vez, undefined, '⏳ ninguém na vez ainda');
  assert.deepEqual(m.rol, [{ id: 'r0', a: 'ana', c: 'Bhardo · Percepção', p: '1d20+3', t: 4, nat: 1, q: 1 }, { id: 'r1', a: 'ana', c: 'Bhardo · Iniciativa', p: '1d20+10', t: 30, nat: 20, q: 2 }], 'o total é o último número em negrito; a sem hora não vai');
});
test('ponte: 🎯 o teste de resistência da área — o jogador rola na ficha, com o que acontece se passar e se falhar', async () => {
  const p = ponte(); await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('t1', { tipo: 'teste', teste: 'reflexos', cd: 18, passou: 'metade', valor: 35, tipoDano: 'fogo', cond: 'Em Chamas', porQue: 'Sopro (de Lucas)', lote: 'S1', alvo: { t: 'f', id: 'bh', n: 'Bhardo' } });
  await espera();
  const d = Object.values(p.banco.pegar('mesas/s1/disparos/ana'))[0];
  assert.deepEqual([d.tipo, d.fichaId, d.cd, d.alvo, d.lote, d.porQue], ['rolagem', 'bh', 18, { tipo: 'pericia', chave: 'reflexos', rotulo: 'Reflexos' }, 'owS1', 'Sopro (de Lucas)']);
  assert.deepEqual([d.seFalhar, d.sePassar], [{ dano: 35, tipoDano: 'fogo', condicao: 'Em Chamas' }, { dano: 17, tipoDano: 'fogo' }], 'falhou: tudo e a condição; passou: metade para baixo, sem a condição');
  assert.match(d.motivo, /Sopro \(de Lucas\) — falhou: 35 de dano de fogo e Em Chamas · passou: 17/);
  await ped('t2', { tipo: 'teste', teste: 'vontade', cd: 15, passou: 'nada', cond: 'Apavorado', alvo: { t: 'f', id: 'bh' } });
  await espera();
  const d2 = Object.values(p.banco.pegar('mesas/s1/disparos/ana')).find(x => x.cd === 15);
  assert.deepEqual([d2.seFalhar, d2.sePassar], [{ condicao: 'Apavorado' }, undefined], 'passou no "evita": nada');
  await ped('t3', { tipo: 'teste', teste: 'carisma', cd: 15, valor: 3, alvo: { t: 'f', id: 'bh' } });
  await ped('t4', { tipo: 'teste', teste: 'reflexos', cd: 15, valor: 3, alvo: { t: 'c', id: 'c1' } });
  await espera();
  assert.equal(Object.keys(p.banco.pegar('mesas/s1/disparos/ana')).length, 2, 'teste inventado não vai');
  assert.equal(p.feitos.combate.length, 0, 'a criatura o mestre rola no Owlbear: aqui não muda nada');
});
test('ponte: 🛡 PV temporários — o personagem recebe pela caixa; a criatura não guarda', async () => {
  const p = ponte(); await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('a', { tipo: 'temp', valor: 10, porQue: 'Escudo', alvo: { t: 'f', id: 'bh', n: 'Bhardo' } });
  await ped('b', { tipo: 'temp', valor: 5, alvo: { t: 'f', id: 'meu' } });
  await ped('c', { tipo: 'temp', valor: 5, alvo: { t: 'c', id: 'c3', n: 'Ogro' } });
  await espera();
  const d = Object.values(p.banco.pegar('mesas/s1/disparos/ana'))[0];
  assert.deepEqual([d.tipo, d.acao], ['aplicar', { porQue: 'Escudo', pvTemp: 10 }]);
  assert.deepEqual(json(p.feitos.deFora), [['meu', { porQue: 'pelo Owlbear', pvTemp: 5 }]]);
  assert.equal(p.feitos.combate.length, 0);
});
test('ponte: ✨ a área nova traz o ± de cada lado e quem lançou', async () => {
  const p = ponte({ efeitos: {} }); await espera();
  await p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/x').set({ em: 1, tipo: 'area', efeito: 'owZ', nome: 'Canção', bonus: '+1 em perícias', contra: '',
    ma: { v: 1, alc: 'pericias' }, autor: 'Lucas', alvos: { f_bh: { t: 'f', id: 'bh', n: 'Bhardo', rel: 'aliado' } } });
  await espera();
  const [o, id, d] = p.feitos.area[0];
  assert.deepEqual([o, id, d.nome, d.mod, d.autor], ['criar', 'owZ', 'Canção', { aliado: { v: 1, alc: 'pericias' }, inimigo: null }, 'Lucas']);
  await p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/y').set({ em: 1, tipo: 'area', efeito: 'owW', nome: 'Névoa', alvos: {} });
  await espera();
  assert.ok(!('mod' in p.feitos.area[1][2]) && !('autor' in p.feitos.area[1][2]), 'sem ± nem autor: nada a mais');
});

//  A iniciativa NA MESA (com o banco de mentira): montar espera os jogadores
function iniciativaNaMesa({ cena, fichas, rolagens }) {
  const banco = bancoFalso({ mesas: { s1: {} } }), fila = [];
  let ouvinteRol = null;
  const window = { GA_esc: s => String(s ?? ''), GA_Ficha: { avisoTurno() {}, visiveis: () => fichas }, GA_Dados: { rolar: () => 10 },
    GA_Combates: { cenaParaIniciativa: () => cena },
    GA_Rolagens: { lista: () => json(rolagens.publicas), ocultas: () => json(rolagens.ocultas || []), aoMudar(fn) { ouvinteRol = fn; } },
    GA_Mesa: { db: () => banco, aoMudar(cb) { cb({ mesaId: 's1', souMembro: true, transmite: true, usuario: { uid: 'm' }, membros: { m: { papel: 'mestre' }, ana: { papel: 'jogador' }, beto: { papel: 'jogador' } } }); } } };
  const node = () => ({ innerHTML: '', className: '', classList: { add() {}, remove() {} }, addEventListener() {}, remove() {}, contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; } });
  const storage = new Map();
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/iniciativa.js'), 'utf8'), {
    window, console, confirm: () => true, setTimeout: fn => { fila.push(fn); return fila.length; }, clearTimeout() {},
    firebase: { database: { ServerValue: { TIMESTAMP: { '.sv': 'timestamp' } } } },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    document: { readyState: 'complete', activeElement: null, getElementById: id => (id === 'monstros' ? {} : null), createElement: node, body: { insertBefore() {}, appendChild() {} } },
  }, { filename: 'iniciativa.js' });
  const rodar = () => { for (let i = 0; i < 50 && fila.length; i++) fila.shift()(); };
  return { I: window.GA_Iniciativa, banco, rodar, rolou: () => { ouvinteRol && ouvinteRol(); rodar(); } };
}
test('iniciativa: ⏳ montar ESPERA a rolagem dos jogadores — e a Iniciativa rolada na ficha entra sozinha', () => {
  const rolagens = { publicas: [] };
  const fichas = [{ id: 'lu', nome: 'Lucas', dono: 'ana', des: 3, mesa: 's1', pv: { atual: 20, max: 20, temp: 0 } }, { id: 'zo', nome: 'Zoe', dono: 'beto', des: 1, mesa: 's1', pv: { atual: 9, max: 9, temp: 0 } }];
  const n = iniciativaNaMesa({ cena: { nome: 'Cripta', criaturas: [{ id: 'g1', nome: 'Goblin', mod: 10 }] }, fichas, rolagens });
  n.rodar();
  n.I.abrir(); n.rodar();
  assert.equal(n.I.esperando(), true, 'montada sem a vez de ninguém');
  let f = n.I.paraFora();
  assert.equal(f.vez, null);
  assert.deepEqual(json(f.esperando), ['Lucas', 'Zoe']);
  assert.ok(!n.banco.pegar('mesas/s1/iniciativa/atual'), 'o goblin (20) não pegou a vez sozinho');
  assert.equal(n.banco.pegar('mesas/s1/iniciativa/montadaEm'), 999, 'o carimbo de quando montou');
  const linhaDe = nome => Object.entries(n.banco.pegar('mesas/s1/iniciativa/linhas')).find(([, l]) => l.nome === nome);
  assert.equal(linhaDe('Lucas')[1].espera, true, 'a marca ⏳ é pública (o número, não)');
  // o Lucas rola Iniciativa na ficha: 30 — entra sozinho; falta a Zoe
  rolagens.publicas.push({ id: 'r1', quando: 1000, ini: 30, fichaId: 'lu', uid: 'ana' });
  n.rolou();
  assert.equal(n.banco.pegar('mesas/s1/iniciativaValores/' + linhaDe('Lucas')[0] + '/valor'), 30);
  assert.equal(linhaDe('Lucas')[1].espera, undefined);
  assert.deepEqual(json(n.I.paraFora().esperando), ['Zoe']);
  assert.equal(n.I.esperando(), true);
  // a mesma rolagem não vale duas vezes; rolagem sem ficha não entra
  rolagens.publicas.push({ id: 'r2', quando: 1001, ini: 5, uid: 'beto' });
  n.rolou();
  assert.equal(n.I.esperando(), true);
  // a Zoe rola (a do mestre, escondida, também valeria): o último número começa o combate — com quem tirou mais
  rolagens.ocultas = [{ id: 'r3', quando: 1002, ini: 12, fichaId: 'zo' }];
  n.rolou();
  assert.equal(n.I.esperando(), false, 'todo mundo rolou: começou');
  f = n.I.paraFora();
  assert.equal(f.vez.nome, 'Lucas', 'o Lucas (30) age antes do goblin (20)');
  assert.deepEqual(json(f.ordem.map(l => l.nome)), ['Lucas', 'Goblin', 'Zoe']);
  assert.ok(Object.values(n.banco.pegar('mesas/s1/iniciativa/linhas')).every(l => !l.espera), 'nenhuma marca ⏳ sobra');
  // rolar de novo depois de começar não mexe em nada
  rolagens.publicas.push({ id: 'r4', quando: 1003, ini: 1, fichaId: 'lu' });
  n.rolou();
  assert.equal(n.banco.pegar('mesas/s1/iniciativaValores/' + linhaDe('Lucas')[0] + '/valor'), 30, 'o número que já está fica');
});
test('iniciativa: ▶ Começar já — quem não rolou fica no fim, e o mestre pode digitar depois', () => {
  const fichas = [{ id: 'lu', nome: 'Lucas', dono: 'ana', des: 3, mesa: 's1', pv: { atual: 20, max: 20, temp: 0 } }];
  const n = iniciativaNaMesa({ cena: { nome: 'Cripta', criaturas: [{ id: 'g1', nome: 'Goblin', mod: 2 }] }, fichas, rolagens: { publicas: [] } });
  n.rodar(); n.I.abrir(); n.rodar();
  assert.equal(n.I.esperando(), true);
  n.I.passar();      // o ▶ (no Grifos ou o "Começar já" do Owlbear)
  const f = n.I.paraFora();
  assert.equal(f.vez.nome, 'Goblin');
  assert.deepEqual(json(f.esperando), []);
  assert.equal(n.I.esperando(), false);
});
test('iniciativa: rolagem de ANTES de montar (mais de 2 min) não entra', () => {
  const rolagens = { publicas: [{ id: 'velha', quando: 999 - 200000, ini: 25, fichaId: 'lu' }] };
  const n = iniciativaNaMesa({ cena: { nome: 'C', criaturas: [{ id: 'g1', nome: 'Goblin', mod: 0 }] }, fichas: [{ id: 'lu', nome: 'Lucas', dono: 'ana', mesa: 's1', pv: { atual: 20, max: 20, temp: 0 } }], rolagens });
  n.rodar(); n.I.abrir(); n.rodar(); n.rolou();
  assert.equal(n.I.esperando(), true, 'a velha ficou de fora');
});

test('regras: os pedidos do ⚡ resolver — teste, PV temporário, o ± e o autor', { skip: SEM }, () => {
  const b = bancoR();
  const ok = (v, msg) => assert.equal(escrever(OW + '/pedidos/n2', v, null, b), true, msg);
  const nao = (v, msg) => assert.equal(escrever(OW + '/pedidos/n2', v, null, b), false, msg);
  ok(pedido({ tipo: 'teste', teste: 'reflexos', cd: 18, passou: 'metade', valor: 35, tipoDano: 'fogo', cond: 'Em Chamas', lote: 'a1b2-c3', alvo: { t: 'f', id: 'bh', n: 'Bhardo' } }), '🎯 teste');
  ok(pedido({ tipo: 'temp', valor: 10 }), '🛡 PV temporários');
  ok({ tipo: 'area', em: 5, efeito: 'ow1', nome: 'Canção', ma: { v: 2, alc: 'pericias' }, mi: { v: -2, alc: 'tudo' }, autor: 'Lucas' }, 'a área com o ± e o autor');
  nao(pedido({ tipo: 'teste', teste: 'carisma', cd: 18 }), 'teste inventado');
  nao(pedido({ tipo: 'teste', teste: 'reflexos', cd: 100 }), 'CD fora');
  nao(pedido({ tipo: 'teste', teste: 'reflexos', cd: 18, passou: 'tudo' }), 'passou inventado');
  nao({ tipo: 'area', em: 5, efeito: 'ow1', ma: { v: 2, alc: 'tudo', extra: 1 } }, 'campo inventado no ±');
  nao({ tipo: 'area', em: 5, efeito: 'ow1', mi: { v: 500, alc: 'tudo' } }, '± fora');
  nao({ tipo: 'area', em: 5, efeito: 'ow1', autor: 'x'.repeat(41) }, 'autor comprido');
});
test('regras: o "se falhar / se passar" do teste só o mestre manda (o jogador só responde)', { skip: SEM }, () => {
  const b = bancoR({ disparos: { ana: { d1: { tipo: 'rolagem', de: 'm', fichaId: 'bh', cd: 18, seFalhar: { dano: 35 } } } } });
  const d = { tipo: 'rolagem', de: 'm', fichaId: 'bh', cd: 18, alvo: { tipo: 'pericia', chave: 'reflexos', rotulo: 'Reflexos' }, seFalhar: { dano: 35, condicao: 'Caído' }, sePassar: { dano: 17 }, porQue: 'Sopro' };
  assert.equal(escrever('mesas/s1/disparos/ana/d2', d, 'm', b), true, 'o mestre');
  assert.equal(escrever('mesas/s1/disparos/ana/d2', d, 'aux', b), true, 'o auxiliar');
  assert.equal(escrever('mesas/s1/disparos/ana/d2', Object.assign({}, d, { de: 'ana', tipo: 'efeito' }), 'ana', b), false, 'o jogador não manda consequência');
  assert.equal(escrever('mesas/s1/disparos/ana/d1/resposta', { d20: 12, bonus: 4, total: 16, em: 9 }, 'ana', b), true, 'o jogador responde o dele');
  assert.equal(escrever('mesas/s1/disparos/ana/d1/aplicado', { em: 9, msg: '', danoPendente: true }, 'ana', b), true, 'e marca o que a ficha aplicou');
  assert.equal(escrever('mesas/s1/disparos/ana/d2', Object.assign({}, d, { porQue: 'x'.repeat(61) }), 'm', b), false, 'motivo comprido');
});
test('disparos: o teste respondido decide sozinho — falhou leva tudo e a condição; passou, o que o mestre pôs', () => {
  const window = { GA_esc: s => String(s ?? '') };
  const src = fs.readFileSync(path.join(raiz, 'js/disparos.js'), 'utf8').replace('window.GA_Disparos = {', 'window.__t = { acaoDoTeste, passouNoTeste }; window.GA_Disparos = {');
  vm.runInNewContext(src, { window, console, document: { readyState: 'complete', addEventListener() {} }, setTimeout: () => 0, clearTimeout() {} }, { filename: 'disparos.js' });
  const { acaoDoTeste, passouNoTeste } = window.__t;
  const d = r => ({ cd: 18, porQue: 'Sopro (de Lucas)', alvo: { rotulo: 'Reflexos' }, resposta: r === undefined ? undefined : { total: r },
    seFalhar: { dano: 35, tipoDano: 'fogo', condicao: 'Em Chamas' }, sePassar: { dano: 17, tipoDano: 'fogo' } });
  assert.deepEqual([passouNoTeste(d(18)), passouNoTeste(d(17)), passouNoTeste(d())], [true, false, false], 'empatar com a CD é passar');
  assert.deepEqual(json(acaoDoTeste(d(12))), { porQue: 'Sopro (de Lucas) — falhou', dano: 35, tipoDano: 'fogo', condicao: 'Em Chamas' });
  assert.deepEqual(json(acaoDoTeste(d(25))), { porQue: 'Sopro (de Lucas) — passou', dano: 17, tipoDano: 'fogo' });
  assert.deepEqual(json(acaoDoTeste(Object.assign(d(25), { sePassar: undefined }))), { porQue: 'Sopro (de Lucas) — passou' }, 'passou no "evita": nada');
  assert.equal(acaoDoTeste(Object.assign(d(2), { seFalhar: { dano: -5 } })).dano, undefined, 'dano negativo não vira cura');
});

// ═══ 🎯 A MAGIA DA FICHA, O 📏 ALCANCE, O ✔ RESULTADO E O 🙋 VOCÊ (02/12/2026) ═══
//  "Alcance curto (posso colocar a área até 9 metros) e a área é 6m de RAIO
//  (na mesa tem que dar o total e não o raio)" — pedido dele, conferido no
//  livro (p. 224–225).
const magiasDoLivro = () => {
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'js/magias-data.js'), 'utf8'), ctx, { filename: 'magias-data.js' });
  return ctx.window.GA_MAGIAS || [];
};
test('lógica: 🎯 a área do livro vira desenho — as 26 que se desenham, e as 3 que não', async () => {
  const L = await logica();
  const casos = {
    'esfera com 6m de raio': ['circulo', 6], 'nuvem com 6m de raio': ['circulo', 6], 'raio de 9m': ['circulo', 9],
    'cilindro com 3m de raio e 30m de altura': ['circulo', 3], 'cone de 4,5m': ['cone', 4.5], 'cone de 9m': ['cone', 9],
    'linha de 30m': ['linha', 30], 'linha de 60m ou duas linhas de 30m': ['linha', 60], 'cubo com 6m de lado': ['quadrado', 6],
    'cubo de até 90m de lado': ['quadrado', 90], 'quadrado com 18m de lado': ['quadrado', 18], 'quadrado de 6m de lado': ['quadrado', 6],
  };
  for (const [txt, [forma, m]] of Object.entries(casos)) assert.deepEqual(L.lerAreaTexto(txt), { forma, m }, txt);
  for (const nao of ['criaturas escolhidas', '9 cubos com 1,5m de lado', 'esfera com 2km de raio', '', 'veja texto', 'esfera com 500m de raio']) assert.equal(L.lerAreaTexto(nao), null, nao);
  //  o livro inteiro: toda área de magia ou se desenha, ou é uma das 3 de fora
  const M = magiasDoLivro(), com = M.filter(m => m.area);
  assert.ok(com.length >= 40, 'as magias de área carregaram');
  const fora = [...new Set(com.filter(m => !L.lerAreaTexto(m.area)).map(m => m.area))].sort();
  assert.deepEqual(fora, ['9 cubos com 1,5m de lado', 'criaturas escolhidas', 'esfera com 2km de raio']);
});
test('lógica: 🎯 alcance e resistência como o livro escreve', async () => {
  const L = await logica();
  assert.deepEqual(['curto', 'médio', 'Longo', 'pessoal', 'pessoal ou toque', 'toque', '2km', 'ilimitado (veja texto)', ''].map(L.lerAlcanceTexto),
    ['curto', 'medio', 'longo', 'pessoal', 'pessoal', '', '', '', '']);
  assert.deepEqual(json(L.lerResistencia('Reflexos reduz à metade')), { teste: 'reflexos', passou: 'metade' });
  assert.deepEqual(json(L.lerResistencia('Vontade anula')), { teste: 'vontade', passou: 'nada' });
  assert.deepEqual(json(L.lerResistencia('Vontade desacredita')), { teste: 'vontade', passou: 'nada' }, 'a ilusão desacreditada não faz nada');
  assert.deepEqual(json(L.lerResistencia('Fortitude parcial')), { teste: 'fortitude', passou: 'metade' }, 'parcial: metade, o mestre acerta');
  assert.deepEqual(json(L.lerResistencia('')), { teste: '', passou: 'metade' });
});
test('lógica: 🎯 o pedido da ficha — o que se desenha, o que faz na hora, e o modelo das ⚡ Rápidas', async () => {
  const L = await logica();
  const p = L.areaDoPedido({ n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6+2d6', ti: 'fogo', cd: 17 });
  assert.deepEqual(json(p), { nome: 'Bola de Fogo', quem: 'Bhardo', forma: 'circulo', m: 6, alcance: 'medio',
    hora: { dano: '6d6+2d6', tipo: 'fogo', cura: '', temp: 0, cond: '', teste: 'reflexos', cd: 17, passou: 'metade', quem: 'todos' } }, 'o dano já com o aprimoramento');
  //  o cone sai de quem lança: sem alcance; dado estranho e tipo fora do T20 caem; a cura pega os aliados
  const c = L.areaDoPedido({ n: 'Leque', a: 'cone de 4,5m', al: 'curto', d: '2d6; drop', ti: 'veneno', cu: '2d8+2' });
  assert.deepEqual([c.forma, c.m, c.alcance, c.hora.dano, c.hora.tipo, c.hora.cura, c.hora.quem], ['cone', 4.5, '', '', '', '2d8+2', 'aliados']);
  assert.equal(L.areaDoPedido({ n: 'Caminhos', a: 'criaturas escolhidas' }), null, 'o que não se desenha não vira pedido');
  assert.equal(L.areaDoPedido({ a: 'cone de 9m' }), null, 'sem nome, nada');
  const mo = L.modeloDoPedido(L.areaDoPedido({ n: 'Leque', a: 'cone de 4,5m', d: '2d6' }));
  assert.deepEqual([mo.nome, mo.forma, mo.m, mo.chDano, mo.dano, mo.mirar, mo.alcance], ['Leque', 'cone', '4,5', true, '2d6', true, ''], 'o metro com vírgula, como no campo');
});
test('lógica: 🎯 o pedido viaja nas rolagens da sala — conferido, com a ficha e o "fui eu"', async () => {
  const L = await logica();
  const l = L.limparRolagens([
    { id: 'r1', a: 'ana', c: 'Bhardo · Bola de Fogo', q: 5, ar: { n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', cd: '17', lixo: 1 }, f: 'bh', m: 1 },
    { id: 'r2', f: 'bh', m: 1, ar: { n: 'x', a: 'criaturas escolhidas' } },
    { id: 'r3', f: '../x', ar: { n: 'Teia', a: 'cubo com 6m de lado' } },
  ]);
  assert.deepEqual(json(l[0]), { id: 'r1', a: 'ana', c: 'Bhardo · Bola de Fogo', p: '', q: 5, ar: { n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', cd: 17 }, f: 'bh', m: 1 });
  assert.deepEqual(json(l[1]), { id: 'r2', a: '', c: '', p: '' }, 'área que não se desenha: nem pedido, nem ficha');
  assert.equal(l[2].f, undefined, 'id de ficha estranho fica de fora');
  assert.equal(L.textoDaRolagem(l[0]), '🎯 Bhardo: Bola de Fogo (círculo de 6 m de raio) — mira no mapa');
});
test('lógica: 📏 o alcance pela métrica da cena — e a área presa dentro dele', async () => {
  const L = await logica();
  assert.deepEqual([[3, 4, 'CHEBYSHEV'], [3, 4, 'MANHATTAN'], [3, 4, 'ALTERNATING'], [3, 4, 'EUCLIDEAN'], [-3, 4, undefined]].map(([x, y, m]) => L.normaNaGrade(x, y, m)), [4, 7, 5.5, 5, 4]);
  assert.equal(L.normaNaGrade(3, 4, 'CHEBYSHEV', 'HEX_VERTICAL'), 5, 'grade hexagonal: em linha reta');
  const m15 = { multiplier: 1.5, unit: 'm' };
  //  curto = 9 m = 6 quadrados, contados da BORDA de quem lança: + meio espaço dele
  assert.deepEqual([L.alcanceEmQuadrados('curto', m15, 1), L.alcanceEmQuadrados('curto', m15, 2), L.alcanceEmQuadrados('medio', m15, 1), L.alcanceEmQuadrados('longo', m15, 1)], [6.5, 7, 20.5, 60.5]);
  assert.equal(L.alcanceEmQuadrados('curto', { multiplier: 5, unit: 'ft' }, 1), 6.5, 'grade em pés: 9 m ≈ 30 ft = 6 casas');
  assert.deepEqual([L.alcanceEmQuadrados('', m15, 1), L.alcanceEmQuadrados('pessoal', m15, 1), L.alcanceEmQuadrados('toque', m15, 1)], [null, null, null]);
  const lim = { c: { x: 0, y: 0 }, h: 6.5, dpi: 150, metrica: 'CHEBYSHEV' };
  assert.deepEqual(L.limitarAoAlcance({ x: 600, y: -300 }, lim), { x: 600, y: -300, preso: false }, 'dentro: fica onde está');
  assert.deepEqual(L.limitarAoAlcance({ x: 1500, y: 0 }, lim), { x: 975, y: 0, preso: true }, 'longe: volta até a borda, na mesma direção');
  assert.deepEqual(L.limitarAoAlcance({ x: 1500, y: 1500 }, lim), { x: 975, y: 975, preso: true }, 'na diagonal o Chebyshev vai até o canto');
  const eu = L.limitarAoAlcance({ x: 1500, y: 1500 }, Object.assign({}, lim, { metrica: 'EUCLIDEAN' }));
  assert.ok(Math.abs(Math.hypot(eu.x, eu.y) - 975) < 1e-6 && eu.preso, 'em linha reta: um círculo');
  assert.deepEqual(L.limitarAoAlcance({ x: 9, y: 9 }, null), { x: 9, y: 9, preso: false }, 'sem limite, nada muda');
  //  o contorno do alcance é o do deslocamento, com a meia-largura dada
  assert.deepEqual(L.contorno(6, 'CHEBYSHEV'), L.contornoH(6.5, 'CHEBYSHEV'));
  assert.deepEqual(L.contornoH(2, 'MANHATTAN'), { forma: 'poligono', pontos: [[2, 0], [0, 2], [-2, 0], [0, -2]] });
  assert.deepEqual(L.contornoH(3, 'EUCLIDEAN'), { forma: 'circulo', r: 3 });
});
test('lógica: 📐 o RAIO é a metade — e o cone e a linha nascem na borda de quem lança', async () => {
  const L = await logica();
  //  6 m de raio, 100 unidades por metro: 600 de raio = 1200 de ponta a ponta (8 quadrados)
  assert.deepEqual(L.formaDaArea('circulo', 6, 100, 50), { forma: 'circulo', r: 600 });
  assert.equal(L.celulasFrac(6, { multiplier: 1.5, unit: 'm' }) * 2, 8, 'o desenho tem o dobro do raio');
  //  cone de 9 m: começa meio token à frente do centro, e abre tão largo quanto é comprido
  assert.deepEqual(L.formaDaArea('cone', 9, 100, 50), { forma: 'poligono', pontos: [[50, 0], [950, -450], [950, 450]] });
  assert.deepEqual(L.formaDaArea('linha', 6, 100, 50), { forma: 'poligono', pontos: [[50, -75], [650, -75], [650, 75], [50, 75]] }, '1,5 m de largura');
  assert.deepEqual(L.formaDaArea('cone', 9, 100), L.formaDaArea('cone', 9, 100, 0), 'sem quem lança: do ponto');
  //  o Shift: a esfera encaixa na interseção de 4 quadrados; o quadrado, pelas casas que cobre
  const m15 = { multiplier: 1.5, unit: 'm' };
  assert.deepEqual([L.encaixeDaArea('circulo', 6, m15), L.encaixeDaArea('quadrado', 6, m15), L.encaixeDaArea('quadrado', 4.5, m15)],
    [{ cantos: true, meio: false }, { cantos: true, meio: false }, { cantos: false, meio: true }]);
});
test('lógica: a área guarda o alcance, quem lança e o pedido da ficha — conferidos', async () => {
  const L = await logica();
  const a = L.limparArea({ nome: 'X', forma: 'circulo', m: 6, al: 'curto', lt: 'tok_1', rq: 'r-9' });
  assert.deepEqual([a.al, a.lt, a.rq], ['curto', 'tok_1', 'r-9']);
  const b = L.limparArea({ nome: 'X', forma: 'circulo', m: 6, al: 'perto', lt: 'a b', rq: '../x' });
  assert.deepEqual([b.al, b.lt, b.rq], ['', '', '']);
});
test('lógica: ✔ o resultado para quem lançou — sem PV, sem o número do teste, e o aviso', async () => {
  const L = await logica();
  const d = { nome: 'Bola de Fogo', teste: 'reflexos', tipo: 'fogo', itens: [{ n: 'Goblin 1', ok: false, dano: 28, cond: 'Em Chamas', pv: 3, total: 9 }, { n: 'Goblin 2', ok: true, dano: 14 }, { n: 'Bhardo', ficha: true }, { n: '' }, 'x'] };
  const r = L.limparResultado(d);
  assert.deepEqual(json(r), { nome: 'Bola de Fogo', teste: 'reflexos', tipo: 'fogo', itens: [{ n: 'Goblin 1', ok: false, dano: 28, cond: 'Em Chamas' }, { n: 'Goblin 2', ok: true, dano: 14 }, { n: 'Bhardo', ficha: true }] }, 'o PV e o total não passam');
  assert.deepEqual(r.itens.map(x => L.linhaDoResultado(x, r)), ['Goblin 1: ✖ falhou · 28 de dano de fogo · Em Chamas', 'Goblin 2: ✔ passou · 14 de dano de fogo', 'Bhardo: 🎯 rola Reflexos na ficha']);
  assert.equal(L.textoDoResultado(d), '✔ Bola de Fogo: aplicada em 3 — 1 falhou, 1 passou');
  assert.equal(L.limparResultado({ nome: 'x', itens: [] }), null, 'sem ninguém, nada');
  assert.equal(L.opcoes().resultado, true, 'o mestre pode desligar; começa ligado');
  assert.equal(L.opcoes({ resultado: false }).resultado, false);
});
test('lógica: 🙋 você — só ficha, e a vez é sua pela ficha (não pelo nome)', async () => {
  const L = await logica();
  assert.deepEqual(L.limparVoce({ t: 'f', id: 'bh', n: '  Bhardo ' }), { t: 'f', id: 'bh', n: 'Bhardo' });
  assert.deepEqual([L.limparVoce({ t: 'c', id: 'g1' }), L.limparVoce({ t: 'f', id: '../x' }), L.limparVoce(null)], [null, null, null], 'criatura não é "você"');
  const v = { n: 'Bhardo', f: 'bh', ordem: [] };
  assert.equal(L.ehMinhaVez(v, { t: 'f', id: 'bh' }), true);
  assert.equal(L.ehMinhaVez(v, { t: 'f', id: 'ma' }), false);
  assert.equal(L.ehMinhaVez({ n: 'Bhardo' }, { t: 'f', id: 'bh' }), false, 'mesmo nome, sem a ficha: não');
  assert.equal(L.ehMinhaVez(v, null), false);
});
test('ficha: o 🎯 aparece só nas magias que o Owlbear desenha (a mesma regra, magia por magia)', async () => {
  const L = await logica();
  const src = fs.readFileSync(path.join(raiz, 'js/ficha.js'), 'utf8');
  const corpo = /function areaDaMagiaOw\(m\) \{([\s\S]*?)\n {2}\}/.exec(src);
  assert.ok(corpo, 'a regra está no js/ficha.js');
  const M = magiasDoLivro(), regra = new Function('m', 'daBase', corpo[1]), base = id => M.find(x => x.id === id) || null;
  const difere = M.filter(m => !!regra({ mid: m.id }, base) !== !!(m.area && L.lerAreaTexto(m.area))).map(m => m.nome);
  assert.deepEqual(json(difere), [], 'a magia que a ficha marca é a que o Owlbear desenha');
  assert.ok(regra({ mid: (M.find(m => m.nome === 'Bola de Fogo') || {}).id }, base), 'Bola de Fogo tem o 🎯');
});
test('ponte: 🎯 a magia mandada pela ficha vai ao Owlbear com a área, a ficha e o "fui eu"', async () => {
  const area = { n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6+2d6', ti: 'fogo', cd: 17 };
  const p = ponte({ rolagens: [
    { id: 'r1', quando: 1, uid: 'ana', autor: 'ana', criatura: '🎯 Bhardo · Bola de Fogo', pericia: 'mirar a área no Owlbear', formula: 'esfera · <strong>17</strong>', fichaId: 'bh', area },
    { id: 'r2', quando: 2, uid: 'mestreUid', autor: 'Mestre', criatura: '🎯 Aliado · Teia', pericia: 'mirar a área no Owlbear', formula: '', fichaId: 'meu', area: { n: 'Teia', a: 'cubo com 6m de lado', cd: 'x' } },
    { id: 'r3', quando: 3, uid: 'ana', autor: 'ana', criatura: '🎲 Bhardo · Luta', pericia: '1d20+5', formula: '<strong>12</strong>', fichaId: 'bh' },
  ] });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.rol[0], { id: 'r1', a: 'ana', c: 'Bhardo · Bola de Fogo', p: 'mirar a área no Owlbear', q: 1, ar: area, f: 'bh' }, 'sem o "total": é um pedido, não uma rolagem');
  assert.deepEqual(m.rol[1].ar, { n: 'Teia', a: 'cubo com 6m de lado' }, 'CD estranha fica de fora');
  assert.equal(m.rol[1].m, 1, 'o mestre mandou daqui: o Owlbear dele mira');
  assert.deepEqual([m.rol[2].t, m.rol[2].ar, m.rol[2].f], [12, undefined, undefined], 'rolagem comum segue igual (sem a ficha)');
  //  a mesa conta que joga no Owlbear: o 🎯 aparece nos cartões de magia
  assert.equal(p.banco.pegar('mesas/s1/meta/owlbear'), true);
  assert.equal(ponte({ chave: '' }).banco.pegar('mesas/s1/meta/owlbear'), undefined, 'sem a ponte ligada, não');
});
//  a ficha de verdade (js/ficha.js), com o GA_Rolagens de mentira: o que o 🎯 publica
function fichaComOwlbear(volta = 'ok') {
  const pub = [];
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: e => { pub.push(json(e)); return volta; }, emSegredo: () => volta === 'escondida' } };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['magias-data.js', 'ficha-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { cartaoMagia, mirarNoOwlbear, cdDaMagia, res: () => resultados }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const mag = (mid, extra) => Object.assign({ id: 'm-' + mid, mid, nome: '', alcance: '', resistencia: '', apr: [] }, extra);
  window.GA_Ficha.criarEabrir({ id: 'a', nome: 'Aria', mesa: 's', classes: [{ classe: 'arcanista', nivel: 5 }],
    magias: [mag('bola-de-fogo', { nome: 'Bola de Fogo', alcance: 'médio', resistencia: 'Reflexos reduz à metade', apr: [0, 0] }),
      mag('abencoar-alimentos', { nome: 'Abençoar Alimentos' })] });
  const f = window.GA_Ficha.minhasFichas()[0];
  return { t: window.__t, f, pub };
}
test('ficha: 🎯 o cartão manda a área ao Owlbear — o dano com os aprimoramentos e a CD da ficha', () => {
  const { t, f, pub } = fichaComOwlbear('ok');
  const bola = f.magias.find(m => m.mid === 'bola-de-fogo'), outra = f.magias.find(m => m.mid === 'abencoar-alimentos');
  assert.ok(bola && outra, 'as duas magias entraram na ficha');
  assert.match(t.cartaoMagia(f, bola, f.magias.indexOf(bola)), /data-acao="owlbear-magia"/, 'magia de área: tem o 🎯');
  assert.doesNotMatch(t.cartaoMagia(f, outra, f.magias.indexOf(outra)), /owlbear-magia/, 'sem área: não tem');
  t.mirarNoOwlbear(f, bola);
  assert.equal(pub.length, 1);
  const cd = t.cdDaMagia(f, bola);
  assert.ok(cd >= 10 && cd <= 99);
  assert.deepEqual(pub[0].area, { n: 'Bola de Fogo', q: 'Aria', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6+4d6', ti: 'fogo', cu: '', cd },
    'o +2d6 aplicado duas vezes vai junto; a CD é a desta ficha');
  assert.deepEqual([pub[0].criatura, pub[0].pericia, pub[0].tipo, pub[0].fichaId], ['🎯 Aria · Bola de Fogo', 'mirar a área no Owlbear', 'chat', 'a']);
  assert.match(t.res()['magia:' + bola.id].detalhe, /foi para o Owlbear/);
});
test('ficha: 🎯 com as rolagens 🙈 escondidas, o pedido não sai — e a ficha diz por quê', () => {
  const { t, f } = fichaComOwlbear('escondida');
  const bola = f.magias.find(m => m.mid === 'bola-de-fogo');
  t.mirarNoOwlbear(f, bola);
  assert.match(t.res()['magia:' + bola.id].erro, /escondidas/);
  const sem = fichaComOwlbear('');
  sem.t.mirarNoOwlbear(sem.f, sem.f.magias[0]);
  assert.match(sem.t.res()['magia:' + sem.f.magias[0].id].erro, /entre na mesa/);
});
