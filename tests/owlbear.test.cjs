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
test('lógica: 💥 o que vai para a ficha de um jogador vira recado no mapa dele (ideia 50)', async () => {
  const L = await logica(), al = { t: 'f', id: 'ma', n: 'Maria' }, x = p => (L.avisoDoPedido(Object.assign({ alvo: al }, p)) || {}).x;
  assert.equal(x({ tipo: 'dano', valor: 28, tipoDano: 'fogo', porQue: 'Sopro (de Dragão)' }), '💥 28 de dano de fogo (Sopro (de Dragão)): confira na sua ficha do Grifos');
  assert.equal(x({ tipo: 'teste', teste: 'reflexos', cd: 25, valor: 57, porQue: 'Sopro' }), '🎯 Reflexos CD 25 (Sopro): role na sua ficha do Grifos');
  assert.equal(x({ tipo: 'cond', cond: 'Caído' }), '🌀 Caído entrou na sua ficha');
  assert.equal(L.avisoDoPedido({ tipo: 'dano', valor: 5, alvo: al }).f, 'ma');
  for (const p of [{ tipo: 'cond', cond: 'Caído', tirar: true }, { tipo: 'dano', valor: 0 }, { tipo: 'teste', teste: 'x', cd: 5 }, { tipo: 'cura', valor: 5 }, { tipo: 'dano', valor: 9, alvo: { t: 'c', id: 'g1' } }, { tipo: 'passar', alvo: null }]) assert.equal(L.avisoDoPedido(Object.assign({ alvo: al }, p)), null, JSON.stringify(p));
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
    { nome: 'Área', forma: 'circulo', m: 1.5, efeito: '', nasce: true, criado: false, fx: false, lado: 'pj', cor: 'ouro', bonus: '5', contra: '',
      de: '', origem: '', al: '', lt: '', rq: '', ma: null, mi: null, hora: null, rolado: null, resolvido: false,
      n: 0, partes: [], du: '', r0: 0, n0: '', pm: 0, fp: '', ft: 'f', pago: false });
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
    once() { return Promise.resolve({ val: () => json(pegar(p) ?? null) }); },
    off(ev, cb) { const i = ouv.findIndex(o => o.cb === cb); if (i >= 0) ouv.splice(i, 1); },
    set(v) { escritas.push(['set', p, json(resolver(v))]); por(p, resolver(v)); avisar(); return Promise.resolve(); },
    update(patch) { escritas.push(['update', p, json(patch)]); for (const [k, v] of Object.entries(patch)) por(p + '/' + k, resolver(v)); avisar(); return Promise.resolve(); },
    remove() { escritas.push(['remove', p]); por(p, null); avisar(); return Promise.resolve(); },
    transaction(fn) { const r = fn(json(pegar(p) ?? null)); if (r === undefined) return Promise.resolve({ committed: false }); por(p, r); avisar(); return Promise.resolve({ committed: true }); },
  });
  return { ref, escritas, pegar };
}
//  `disparos`: com o js/disparos.js de verdade (o teste com consequência mora nele)
function ponte({ disparos = false, papel = 'mestre', chave = 'Ab3dEf6hIj9kLmN0pQrStUvWx', fichas, criaturas, ini, efeitos, lidoDe = 's1', emCombate = 0, rolagens, areas, rolarResp, usos, capangas, aqui = [] } = {}) {
  const banco = bancoFalso({ mesas: { s1: { owlbearChave: chave || null } } });
  const feitos = { combate: [], deFora: [], passar: 0, abrir: 0, area: [], log: [], rolar: [], uso: [] };
  const window = {
    GA_esc: s => String(s ?? ''), GA_ColunaMesa: () => null,
    GA_Mesa: { db: () => banco, aoMudar: fn => fn({ mesaId: 's1', souMembro: true, transmite: papel !== 'jogador', mesa: { nome: 'Penitência' }, usuario: { uid: 'mestreUid', displayName: 'Mestre' } }) },
    GA_Ficha: {
      grupo: () => fichas || [
        { id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', jogador: 'Ana', pv: { atual: 18, max: 30, temp: 0 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: ['Abalado'], livres: ['✋ Escudo da Fé', '✎ Em Chamas'], morto: false },
        { id: 'meu', dono: 'mestreUid', minha: true, nome: 'Aliado do Mestre', jogador: '', pv: { atual: 10, max: 10 }, pm: { atual: 0, max: 0 }, desloc: 9, condicoes: [], livres: [], morto: false },
      ],
      ehDaqui: id => id === 'meu' || aqui.indexOf(id) >= 0, aplicarDeFora: (id, acao) => { feitos.deFora.push([id, acao]); return 'feito'; }, escutar() {},
      //  ✨ a lista da vez (ideia 3): as magias de área de cada ficha
      areasDaFicha: areas === undefined ? undefined : id => json(areas[id] || []),
    },
    GA_Combates: {
      emCombate: () => criaturas || [
        { id: 'c1', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false },
        { id: 'c2', nome: 'Goblin', pv: { atual: null, max: null }, condicoes: ['Caído'], desloc: null, morto: true },
        { id: 'c3', nome: 'Ogro', pv: { atual: 40, max: 50 }, condicoes: [], desloc: 12, morto: false },
      ],
      aplicar: (id, acao) => { feitos.combate.push([id, acao]); return '−' + (acao.dano || 0) + ' PV'; },
      rolarDoMapa: (id, o) => { feitos.rolar.push([id, json(o)]); return rolarResp ? rolarResp(o) : { msg: '🎲 rolou' }; },
      //  🐾 (16/12/2026, ideia 59) as mini-fichas dos capangas
      ehCapanga: capangas ? id => capangas.indexOf(id) >= 0 : undefined,
      //  ⟳ (12/12/2026, ideia 51) os usos das habilidades da criatura
      usosDe: () => json(usos || []), usoCurto: (h, u) => (h && h.li ? { lm: 'recarga: movimento', u: u && !u.livre ? 'descarregada' : '', rc: '⟳ Recarregar (movimento)' } : null),
      usarPeloNome: (id, n) => { feitos.uso.push(['usar', id, n]); return n === 'Mordida' ? null : '⟳ ' + n + ': descarregada'; },
      recarregarPeloNome: (id, n) => { feitos.uso.push(['recarregar', id, n]); return '⟳ ' + n + ': recarregada'; },
      condicoes: () => [{ chave: 'abalado', nome: 'Abalado' }, { chave: 'caido', nome: 'Caído' }], aoMudar() {},
    },
    GA_Iniciativa: {
      paraFora: () => (ini === undefined ? { rodada: 2, vez: { id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', criaturaId: '' }, prox: { id: 'l2', nome: 'Goblin 2', tipo: 'criatura', fichaId: '', criaturaId: 'c2' },
        ordem: [{ id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', criaturaId: '', vez: true, morto: false }, { id: 'l2', nome: 'Goblin 2', tipo: 'criatura', fichaId: '', criaturaId: 'c2', vez: false, morto: true }, { id: 'l3', nome: 'Zé (à mão)', tipo: 'jogador', fichaId: '', criaturaId: '', vez: false, morto: false }] } : ini),
      podePassar: () => true, passar: () => { feitos.passar++; }, aoMudar() {}, quantas: () => emCombate, abrir: () => { feitos.abrir++; },
      //  🗡 a lista de combate (o pedido `alvo` acha a linha da criatura)
      combatentes: () => [{ id: 'l1', nome: 'Bhardo', tipo: 'jogador', fichaId: 'bh', uid: 'ana', criaturaId: '', morto: false },
        { id: 'l2', nome: 'Goblin 2', tipo: 'criatura', fichaId: '', uid: '', criaturaId: 'c2', morto: true },
        { id: 'l4', nome: 'Ogro', tipo: 'criatura', fichaId: '', uid: '', criaturaId: 'c3', morto: false }],
    },
    //  🎲 o log de rolagens da mesa (js/rolagens.js)
    GA_Rolagens: rolagens === undefined ? undefined : { lista: () => json(rolagens), aoMudar() {}, publicar: e => { feitos.log.push(json(e)); return 'ok'; } },
    //  os 🔆 efeitos em área (js/efeitos-area.js): só o que a ponte usa, anotado
    GA_EfeitosArea: efeitos === undefined ? undefined : {
      ativos: () => json(efeitos), lidoDe: () => lidoDe, aoMudar() {},
      trocarAlvos: (id, alvos, cb) => { feitos.area.push(['alvos', id, json(alvos)]); cb && cb(null); },
      criarDoMapa: (id, d, cb) => { feitos.area.push(['criar', id, json(d)]); cb && cb(null); },
      remover: id => { feitos.area.push(['remover', id]); },
    },
  };
  let pronto;
  if (disparos) {
    const el = () => ({ parentNode: {}, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {}, appendChild() {}, insertBefore() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {} });
    vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/disparos.js'), 'utf8'), { window, console, setTimeout: fn => { fn(); return 0; }, clearTimeout() {},
      document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: el() } }, { filename: 'disparos.js' });
  }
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
  //  ✨ (12/12/2026, ideia 49) a magia da ficha: a duração vai para o 🔆 (o fim do combate encerra a de cena)
  await ped('c2', { tipo: 'area', efeito: 'owx7', nome: 'Bênção', bonus: '+1 em ataque e dano', texto: 'cena', alvos: { f_bh: alvos.f_bh } }); await espera();
  assert.deepEqual([p.feitos.area[2][0], p.feitos.area[2][1], p.feitos.area[2][2].duracao], ['criar', 'owx7', 'cena']);
  p.feitos.area.pop();
  await ped('d', { tipo: 'area-fim', efeito: 'ea1' }); await ped('e', { tipo: 'area-fim', efeito: 'ow1' }); await espera();
  assert.deepEqual(p.feitos.area.slice(2), [['remover', 'ow1']], 'o 🔆 feito à mão no Grifos continua; o que nasceu da área sai com ela');
});

// ═══ AS CRIATURAS DA LUTA (GA_Combates, js/monstros.js) ═══════════
function combates(dados, extra) {
  const window = Object.assign({ GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11 } }, extra || {});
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
  const lista = json(C.emCombate());
  assert.deepEqual(lista[0].ficha, { nd: '1', tipo: '', defesa: null, pm: null, testes: { fortitude: 4, reflexos: 3 }, sentidos: '', defesas: '', pericias: '', cab: '', ataques: [], habilidades: [] }, '🐉 a ficha do cartão do Owlbear');
  assert.deepEqual(lista.map(({ ficha, ...x }) => x), [
    { id: 'a', nome: 'Goblin', pv: { atual: 7, max: 7 }, condicoes: ['Abalado'], desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, resist: { fortitude: 4, reflexos: 3 }, morto: false, areas: [], defesaAlvo: null, rdDist: [] },
    { id: 'b', nome: 'Ogro', pv: { atual: -3, max: 50 }, condicoes: [], desloc: 7.5, deslocAgora: { m: 7.5, notas: [], duasAcoes: true }, resist: {}, morto: true, areas: [], defesaAlvo: null, rdDist: [] },
  ], 'só as fixadas no Painel; PV vazio = cheio; o número da frente vale; resistência sem número (—) fica de fora');
});
test('GA_Combates: as áreas do bloco da criatura (sopro, magias) vão para o Owlbear, e o PM sai do card', () => {
  const g = criatura('a', 'Dragão', ['7', '7'], {
    ataques: 'Mordida +15 (2d6+5).<br>Sopro (Padrão) Todas as criaturas em um cone de 6m sofrem 2d12 pontos de dano de fogo e ficam em chamas (Ref CD 18 reduz à metade e evita a condição).<br>Mau Cheiro (Padrão) Todas as criaturas em alcance curto ficam enjoadas.',
    magiasAtivo: true, magiasCab: 'Magias (CD 20)', magias: '• Relâmpago (Padrão, 5 PM) A nagah causa 8d6 pontos de dano de eletricidade em todas as criaturas em uma linha com alcance médio (Reflexos reduz à metade).<br>• Velocidade (Padrão, 3 PM, sustentada) Uma ação a mais.',
    stats: { pv: { padrao: '7', atual: '' }, pm: { padrao: '10', atual: '' } } });
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [g] }] }] });
  const ar = json(C.emCombate()[0].areas);
  assert.deepEqual(ar.map(x => [x.n, x.a, x.al]), [['Sopro', 'cone de 6m', 'pessoal'], ['Mau Cheiro', 'esfera com 9m de raio centrada em você', 'pessoal'], ['Relâmpago', 'linha de 30m', 'pessoal']]);
  assert.deepEqual([ar[0].d, ar[0].ti, ar[0].cd, ar[0].r], ['2d12', 'fogo', 18, 'Reflexos reduz à metade e evita a condição']);
  assert.deepEqual([ar[2].pm, ar[2].cd, ar[2].d, ar[2].ti], [5, 20, '8d6', 'eletricidade'], 'magia: PM do cabeçalho e a CD das magias');
  assert.equal(C.aplicar('a', { gastaPm: 5, porQue: 'Relâmpago' }), '−5 PM (Relâmpago)'); assert.equal(g.stats.pm.atual, '5');
  assert.equal(C.aplicar('a', { gastaPm: 9 }), '−9 PM ⚠ não havia PM bastante'); assert.equal(g.stats.pm.atual, '0', 'nunca abaixo de 0');
});
test('GA_Combates: 🐉 a ficha da criatura para o Owlbear — ataques com a situação somada, habilidades, e o 🎯 que já diz se acerta', () => {
  const pub = [];
  const g = criatura('a', 'Dragão', ['7', '7'], {
    situacao: { flanqueando: true },
    ataques: 'Corpo a Corpo Mordida +15 (2d6+5, 19).<br>À Distância Espinho +10 (1d6).<br>Sopro (Padrão) Todas as criaturas em um cone de 6m sofrem 2d12 pontos de dano de fogo (Ref CD 18 reduz à metade).<br>Recarga (movimento).<br>Frenesi O dragão recebe +2 em testes de ataque.',
    magiasAtivo: true, magiasCab: 'Lança magias (CD 20)', magias: '• Velocidade (Padrão, 3 PM, sustentada) Uma ação a mais.',
    stats: { pv: { padrao: '7', atual: '' }, pm: { padrao: '10', atual: '6' }, defesa: { padrao: '22', atual: '' }, fortitude: { padrao: '+9', atual: '' } } });
  let nat = 8;
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [g] }] }] },
    { GA_Dados: { avaliar: e => ({ total: nat + (parseInt(e.slice(4), 10) || 0), detalhe: '<strong>x</strong>', dados: [{ lados: 20, rolls: [nat] }] }) }, GA_Rolagens: { publicar: e => pub.push(json(e)) } });
  const fx = json(C.emCombate()[0].ficha);
  assert.deepEqual([fx.defesa, fx.pm, fx.testes, fx.cab], [22, { atual: 6, max: 10 }, { fortitude: 9 }, 'Lança magias (CD 20)']);
  assert.deepEqual(fx.ataques.map(a => [a.nome, a.corpo, a.bonus, a.dado, a.nota]), [['Mordida', true, '+17', '2d6+5', 'Flanqueando +2'], ['Espinho', false, '+10', '1d6', '']],
    'flanqueando só soma no corpo a corpo — a mesma conta do 🎯 do card');
  assert.deepEqual(fx.habilidades.map(h => [h.n, h.m, h.mg, h.pm, !!h.ar]), [['Sopro', 'Padrão', false, 0, true], ['Frenesi', '', false, 0, false], ['Velocidade', 'Padrão, 3 PM, sustentada', true, 3, false]],
    'Corpo a Corpo/À Distância ficam nos ataques; o nome sem ponto do PDF ("Frenesi O dragão…") se separa');
  assert.match(fx.habilidades[0].t, /Recarga \(movimento\)\.$/, 'a linha solta de baixo é da habilidade de cima');
  //  🎯 com o alvo: 8 + 17 = 25 contra Defesa 20 acerta; contra 26 erra; 1 natural sempre erra
  assert.match(C.rolarDoMapa('a', { k: 'atq', i: 0, contra: { nome: 'Bhardo', defesa: 20 } }).msg, /Dragão · Mordida \(ataque\): 25 — contra Bhardo \(Defesa 20\): ✔ acerta/);
  assert.match(pub[0].pericia, /^1d20\+17 · situação: Flanqueando \+2 · contra Bhardo/);
  assert.match(C.rolarDoMapa('a', { k: 'atq', i: 0, contra: { nome: 'Bhardo', defesa: 26 } }).msg, /✖ erra/);
  nat = 1;
  assert.match(C.rolarDoMapa('a', { k: 'atq', i: 0, contra: { nome: 'Bhardo', defesa: 2 } }).msg, /✖ erra — 1 natural/);
  nat = 8;
  assert.equal(pub.length, 3);
  assert.equal(C.rolarDoMapa('a', { k: 'dano', i: 1 }).msg, '🎲 Dragão · Espinho (dano): 8');
  assert.equal(pub[3].pericia, '1d6');
  assert.match(C.rolarDoMapa('a', { k: 'teste', s: 'fortitude' }).msg, /Fortitude: 17$/);
  assert.equal(pub[4].pericia, '1d20+9');
  assert.equal(C.rolarDoMapa('a', { k: 'teste', s: 'defesa' }), null, 'Defesa não se rola');
  assert.equal(C.rolarDoMapa('a', { k: 'atq', i: 9 }), null, 'ataque que não existe');
  assert.equal(C.rolarDoMapa('zzz', { k: 'atq', i: 0 }), null);
  assert.equal(pub.length, 5);
});
test('GA_Combates: 💥 o parêntese do ataque — margem, multiplicador, tipo e o dano extra', () => {
  const C = combates({ painel: [], sessoes: [] });
  const L = s => json(C._lerDentro(s));
  assert.deepEqual(L('2d6+5'), { margem: 20, mult: 2, tipo: '', extras: [] }, 'sem nada: 20 e ×2');
  assert.deepEqual(L('4d10+25, 18'), { margem: 18, mult: 2, tipo: '', extras: [] });
  assert.deepEqual(L('1d12+8, x3'), { margem: 20, mult: 3, tipo: '', extras: [] });
  assert.deepEqual(L('2d8+10, 19/x3, mais 2d8 trevas'), { margem: 19, mult: 3, tipo: '', extras: [{ d: '2d8', tipo: 'trevas' }] });
  assert.deepEqual(L('1d8+10 impacto, x2, mais 1d8 ácido'), { margem: 20, mult: 2, tipo: 'impacto', extras: [{ d: '1d8', tipo: 'ácido' }] });
  assert.deepEqual(L('2d8+18 mais 2d6 de fogo'), { margem: 20, mult: 2, tipo: '', extras: [{ d: '2d6', tipo: 'fogo' }] });
  assert.deepEqual(L('2d6+5, 19, mais 2d6+2 matéria vermelha'), { margem: 19, mult: 2, tipo: '', extras: [{ d: '2d6+2', tipo: 'matéria vermelha' }] });
  assert.deepEqual(L('4d12+31, x3, mais 2d8 contra não lefeu'), { margem: 20, mult: 3, tipo: '', extras: [] }, 'o extra com condição fica com o mestre');
  assert.deepEqual(L('1d6+4, alcance 12m'), { margem: 20, mult: 2, tipo: '', extras: [] }, 'alcance não é margem');
  assert.equal(C._lerDentro('1d6 perfuração, alcance curto').tipo, 'perfuração');
  assert.equal(C._tipoPeloNome('Mordida'), 'perfuração');
  assert.equal(C._tipoPeloNome('Garras'), 'corte');
  assert.equal(C._tipoPeloNome('Ataque desarmado'), 'impacto');
  assert.equal(C._tipoPeloNome('Coisa estranha'), '', 'sem arma natural e sem a Loja: sem tipo');
});
test('GA_Combates: ⚔ atacar e aplicar — acertou, rola o dano por tipo; no crítico só o dado da arma multiplica', () => {
  const pub = [], exprs = [];
  let nat = 10, d10 = 5;
  const g = criatura('a', 'Dragão', ['7', '7'], {
    ataques: 'Corpo a Corpo Mordida +15 (2d6+5, 19/x3, mais 1d6 fogo).<br>À Distância Espinho +10 (1d6 perfuração).',
    stats: { pv: { padrao: '7', atual: '' }, defesa: { padrao: '22', atual: '' } } });
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [g] }] }] },
    { GA_Dados: { avaliar: e => { exprs.push(e);
      if (e.startsWith('1d20')) return { total: nat + (parseInt(e.slice(4), 10) || 0), detalhe: '', dados: [{ lados: 20, rolls: [nat] }] };
      if (e === '1d10') return { total: d10, detalhe: '', dados: [{ lados: 10, rolls: [d10] }] };
      return { total: 9, detalhe: '', dados: [] }; } },
      GA_Rolagens: { publicar: e => pub.push(json(e)) } });
  const alvo = { nome: 'Bhardo', defesa: 20 };
  const atacar = (i, o) => { exprs.length = 0; return json(C.rolarDoMapa('a', Object.assign({ k: 'atq', i: i, contra: alvo, aplicar: true }, o))); };
  //  10 + 15 = 25 contra 20: acerta — 2d6+5 de perfuração (mordida) e o 1d6 de fogo à parte
  let r = atacar(0);
  assert.deepEqual(exprs, ['1d20+15', '2d6+5', '1d6']);
  assert.deepEqual(r.danos, [{ valor: 9, tipo: 'perfuração' }, { valor: 9, tipo: 'fogo' }]);
  assert.deepEqual([r.acerta, r.critico, r.ataque], [true, false, 'Mordida']);
  assert.match(r.msg, /✔ acerta → 💥 9 de perfuração \+ 9 de fogo$/);
  //  19 natural na margem 19/x3: crítico — 6d6+5; o fogo extra não multiplica
  nat = 19; r = atacar(0);
  assert.deepEqual(exprs, ['1d20+15', '6d6+5', '1d6']);
  assert.equal(r.critico, true);
  assert.match(r.msg, /💥 CRÍTICO \(19 natural, ×3\)/);
  assert.equal(pub.find(p => /crítico ×3/.test(p.criatura)).pericia, '6d6+5 de perfuração · em Bhardo');
  //  sem o "aplicar": o crítico só é dito, nada de dano
  r = atacar(0, { aplicar: false });
  assert.deepEqual([exprs, r.danos], [['1d20+15'], null]);
  r = atacar(0, { contra: null });
  assert.match(r.msg, /19 natural: crítico se acertar \(×3\)/, 'sem alvo, avisa');
  //  errou: nada rola
  nat = 2; r = atacar(0);
  assert.deepEqual([exprs, r.danos, r.acerta], [['1d20+15'], null, false]);
  //  20 natural sempre acerta (p. 221): o Espinho (20, ×2) vira 2d6
  nat = 20; r = atacar(1, { contra: { nome: 'Muralha', defesa: 99 } });
  assert.deepEqual([exprs, r.danos], [['1d20+10', '2d6'], [{ valor: 9, tipo: 'perfuração' }]]);
  //  camuflagem total (50%): o d10 decide — 1 a 5 erra
  g.situacao = { camTotal: true };
  nat = 10; d10 = 3; r = atacar(1);
  assert.deepEqual([r.falhou, r.danos, exprs], [true, null, ['1d20+10', '1d10']]);
  assert.match(r.msg, /a chance de falha pegou/);
  d10 = 8; r = atacar(1);
  assert.deepEqual([r.falhou, exprs], [false, ['1d20+10', '1d10', '1d6']]);
});
test('GA_Combates: dano, cura com teto, condição que entra e sai — pelo Owlbear', () => {
  const g = criatura('a', 'Goblin', ['7', '7']);
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [g] }] }] });
  assert.equal(C.aplicar('a', { dano: 5, tipoDano: 'fogo' }), '−5 PV de fogo'); assert.equal(g.stats.pv.atual, '2');
  assert.equal(C.aplicar('a', { cura: 99 }), '+5 PV', 'o recado diz o que entrou'); assert.equal(g.stats.pv.atual, '7', 'a cura para no máximo');
  assert.equal(C.aplicar('a', { cura: 3 }), 'PV já no máximo'); assert.equal(g.stats.pv.atual, '7');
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
//  (12/12/2026, ideia 49) a área com ± de cada lado levava um campo `mod` que a
//  regra recusa — e o 🔆 inteiro não nascia. Aqui o que o módulo MANDA passa
//  pelo avaliador da regra de verdade.
test('regras: o 🔆 que nasce do mapa, com o ± de cada lado, cabe na regra do banco', { skip: SEM }, () => {
  const idas = [];
  const window = { GA_Mesa: { aoMudar() {}, estado: () => ({ souMembro: true, mesaId: 's1', escreve: true, usuario: { uid: 'm', email: 'x@y' } }),
    db: () => ({ ref: c => ({ set: v => { idas.push([c, json(v)]); return Promise.resolve(); }, on() {}, off() {} }) }) } };
  const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, localStorage: { getItem: () => null, setItem() {} },
    document: { readyState: 'complete', addEventListener() {}, getElementById: () => null } });
  for (const a of ['ficha-data.js', 'efeitos-area.js']) vm.runInContext(fs.readFileSync(path.join(raiz, 'js', a), 'utf8'), ctx, { filename: a });
  window.GA_EfeitosArea.criarDoMapa('ow1abc', { nome: 'Oração', bonus: '', contra: 'e o medo aperta', autor: 'Bhardo', mod: { aliado: { v: 2, alc: 'tudo' }, inimigo: { v: -2, alc: 'tudo' } },
    alvos: { ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh', uid: 'ana' }, ow_c_c1: { rel: 'inimigo', nome: 'Goblin', criaturaId: 'c1' } } }, () => {});
  const [caminho, ef] = idas[0];
  assert.equal(caminho, 'mesas/s1/efeitosArea/ow1abc');
  assert.deepEqual([ef.bonus, ef.contrario], ['+2 em perícias, ataque e dano', '−2 em perícias, ataque e dano · e o medo aperta']);
  for (const u of ['m', 'ana']) assert.equal(escrever(caminho, ef, u, bancoR()), true, u + ': a regra aceita');
  assert.equal(escrever(caminho, Object.assign({ mod: { aliado: { v: 2, alc: 'tudo' } } }, ef), 'm', bancoR()), false, 'o campo de antes: a regra recusa a área inteira');
});
//  ⚡ (12/12/2026, ideia 49) a magia que o jogador lança em si mesmo, pelo cartão:
//  o 🔆 que ele grava passa pela regra de hoje (nada a colar no console)
test('regras: o ⚡ da magia em você (o 🔆 do jogador) cabe na regra do banco', { skip: SEM }, () => {
  const idas = [];
  const window = { GA_Mesa: { aoMudar() {}, estado: () => ({ souMembro: true, mesaId: 's1', escreve: true, usuario: { uid: 'ana', email: 'x@y' } }),
    db: () => ({ ref: c => ({ set: v => { idas.push([c, json(v)]); return Promise.resolve(); }, on() {}, off() {} }) }) } };
  const ctx = vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, localStorage: { getItem: () => null, setItem() {} },
    document: { readyState: 'complete', addEventListener() {}, getElementById: () => null } });
  for (const a of ['ficha-data.js', 'efeitos-area.js']) vm.runInContext(fs.readFileSync(path.join(raiz, 'js', a), 'utf8'), ctx, { filename: a });
  const id = window.GA_EfeitosArea.lancarEm({ nome: 'Armadura Arcana', magia: 'Armadura Arcana', bonus: '+5 na Defesa', duracao: 'cena', de: 'Bhardo',
    alvo: { fichaId: 'bh', nome: 'Bhardo', uid: 'ana' } }, () => {});
  const [caminho, ef] = idas[0];
  assert.equal(caminho, 'mesas/s1/efeitosArea/' + id);
  assert.match(id, /^eaf/);
  assert.equal(escrever(caminho, ef, 'ana', bancoR()), true, 'o jogador grava');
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
  ok({ tipo: 'area', em: 5, efeito: 'owx1abc', alvos: al, nome: 'Bênção', bonus: '+1 em ataque e dano', contra: '', autor: 'Aria', texto: 'cena' }, 'a magia da ficha leva a duração (ideia 49)');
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
  const p = ponte({ disparos: true }); await espera();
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
  assert.deepEqual(json(acaoDoTeste(d(25))), { porQue: 'Sopro (de Lucas) — passou', dano: 17, tipoDano: 'fogo', meiaDe: 35 });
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
test('lógica: 🎯 a área do livro vira desenho — com os cubos e as linhas, e as 2 que não', async () => {
  const L = await logica();
  const casos = {
    'esfera com 6m de raio': ['circulo', 6], 'nuvem com 6m de raio': ['circulo', 6], 'raio de 9m': ['circulo', 9],
    'cilindro com 3m de raio e 30m de altura': ['circulo', 3], 'cone de 4,5m': ['cone', 4.5], 'cone de 9m': ['cone', 9],
    'linha de 30m': ['linha', 30], 'cubo com 6m de lado': ['quadrado', 6],
    'cubo de até 90m de lado': ['quadrado', 90], 'quadrado com 18m de lado': ['quadrado', 18], 'quadrado de 6m de lado': ['quadrado', 6],
    //  (03/12/2026) o Refúgio, a Runa de Proteção e a Perturbação Sombria aprimorada
    'domo com 6m de raio': ['circulo', 6], 'área de 6m de raio': ['circulo', 6], 'aura de 9m': ['circulo', 9],
  };
  for (const [txt, [forma, m]] of Object.entries(casos)) assert.deepEqual(L.lerAreaTexto(txt), { forma, m }, txt);
  for (const nao of ['criaturas escolhidas', 'esfera com 2km de raio', '', 'veja texto', 'esfera com 500m de raio', '90 cubos com 1,5m de lado']) assert.equal(L.lerAreaTexto(nao), null, nao);
  //  🧩 as de várias peças (03/12/2026)
  assert.deepEqual(json(L.lerAreaTexto('9 cubos com 1,5m de lado')), { forma: 'cubos', m: 1.5, n: 9 });
  assert.deepEqual(json(L.lerAreaTexto('linha de 60m ou duas linhas de 30m')), { forma: 'linha', m: 60, alt: { forma: 'linhas', m: 30, n: 2 } }, 'a Katana: a outra forma vai junto');
  //  o livro inteiro: toda área de magia ou se desenha, ou é uma das 2 de fora
  const M = magiasDoLivro(), com = M.filter(m => m.area);
  assert.ok(com.length >= 40, 'as magias de área carregaram');
  const fora = [...new Set(com.filter(m => !L.lerAreaTexto(m.area)).map(m => m.area))].sort();
  assert.deepEqual(fora, ['criaturas escolhidas', 'esfera com 2km de raio']);
});
test('lógica: 🎯 alcance e resistência como o livro escreve', async () => {
  const L = await logica();
  assert.deepEqual(['curto', 'médio', 'Longo', 'pessoal', 'pessoal ou toque', 'toque', '2km', 'ilimitado (veja texto)', ''].map(L.lerAlcanceTexto),
    ['curto', 'medio', 'longo', 'pessoal', 'pessoal', 'toque', '', '', '']);
  assert.deepEqual(json(L.lerResistencia('Reflexos reduz à metade')), { teste: 'reflexos', passou: 'metade' });
  assert.deepEqual(json(L.lerResistencia('Vontade anula')), { teste: 'vontade', passou: 'nada' });
  assert.deepEqual(json(L.lerResistencia('Vontade desacredita')), { teste: 'vontade', passou: 'nada' }, 'a ilusão desacreditada não faz nada');
  assert.deepEqual(json(L.lerResistencia('Fortitude parcial')), { teste: 'fortitude', passou: 'metade' }, 'parcial: metade, o mestre acerta');
  assert.deepEqual(json(L.lerResistencia('')), { teste: '', passou: 'metade' });
  //  (12/12/2026, da mesa dele) o sopro do dragão: a metade é do DANO, o "evita" é da condição
  assert.deepEqual(json(L.lerResistencia('Reflexos reduz à metade e evita a condição')), { teste: 'reflexos', passou: 'metade' });
  assert.deepEqual(json(L.lerResistencia('Fortitude reduz o dano à metade e anula a condição')), { teste: 'fortitude', passou: 'metade' });
  assert.deepEqual(json(L.lerResistencia('Fort evita')), { teste: '', passou: 'nada' }, 'sem metade escrita, o "evita" continua valendo');
});
test('lógica: 🌀 a condição de quem falha viaja com a área (o Em Chamas do sopro, 12/12/2026)', async () => {
  const L = await logica();
  const p = L.areaDoPedido({ n: 'Sopro de Fogo', q: 'Dragão Adulto', a: 'cone de 18m', r: 'Reflexos reduz à metade e evita a condição', d: '12d12', ti: 'fogo', cd: 32, co: 'Em Chamas' });
  assert.deepEqual(json(p.hora), { dano: '12d12', tipo: 'fogo', cura: '', temp: 0, cond: 'Em Chamas', teste: 'reflexos', cd: 32, passou: 'metade', quem: 'todos' });
  assert.equal(L.resumoDaHora(p.hora), '💥 12d12 de fogo · 🌀 Em Chamas · Reflexos CD 32 reduz à metade e evita a condição');
  //  só condição, sem dano: o teste EVITA (não há o que reduzir)
  const r = L.areaDoPedido({ n: 'Rugido', a: 'cone de 9m', r: 'Vontade parcial', cd: 18, co: 'Abalado' });
  assert.equal(L.resumoDaHora(r.hora), '🌀 Abalado · Vontade CD 18 evita');
  assert.equal(r.hora.quem, 'todos');
});
test('lógica: 🎯 o pedido da ficha — o que se desenha, o que faz na hora, e o modelo das ⚡ Rápidas', async () => {
  const L = await logica();
  const p = L.areaDoPedido({ n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6+2d6', ti: 'fogo', cd: 17 });
  assert.deepEqual(json(p), { nome: 'Bola de Fogo', quem: 'Bhardo', forma: 'circulo', m: 6, alcance: 'medio',
    hora: { dano: '6d6+2d6', tipo: 'fogo', cura: '', temp: 0, cond: '', teste: 'reflexos', cd: 17, passou: 'metade', quem: 'todos' }, du: '' }, 'o dano já com o aprimoramento');
  //  o cone sai de quem lança: sem alcance; dado estranho e tipo fora do T20 caem; a cura pega os aliados
  const c = L.areaDoPedido({ n: 'Leque', a: 'cone de 4,5m', al: 'curto', d: '2d6; drop', ti: 'veneno', cu: '2d8+2' });
  assert.deepEqual([c.forma, c.m, c.alcance, c.hora.dano, c.hora.tipo, c.hora.cura, c.hora.quem], ['cone', 4.5, '', '', '', '2d8+2', 'aliados']);
  assert.equal(L.areaDoPedido({ n: 'Caminhos', a: 'criaturas escolhidas' }), null, 'o que não se desenha não vira pedido');
  assert.equal(L.areaDoPedido({ a: 'cone de 9m' }), null, 'sem nome, nada');
  const mo = L.modeloDoPedido(L.areaDoPedido({ n: 'Leque', a: 'cone de 4,5m', d: '2d6' }));
  assert.deepEqual([mo.nome, mo.forma, mo.m, mo.chDano, mo.dano, mo.mirar, mo.alcance], ['Leque', 'cone', '4,5', true, '2d6', true, ''], 'o metro com vírgula, como no campo');
});
//  (17/12/2026, defeito dele: "eu tinha 22 PM, mirei, apliquei e ainda ficou 22")
test('lógica: 🔥 a Rápida guarda o custo e de quem sai; do token de outro, é só o desenho', async () => {
  const L = await logica();
  const p = L.areaDoPedido({ n: 'Teia', a: 'cubo com 6m de lado', pm: 1 });
  const mo = L.modeloDoPedido(p, { fp: 'fLu', ft: 'f' });
  assert.deepEqual([mo.pm, mo.fp, mo.ft], [1, 'fLu', 'f']);
  assert.deepEqual([L.modeloDoPedido(p).pm, L.modeloDoPedido(p).fp], [0, ''], 'sem dono, sem custo');
  const lu = { t: 'f', id: 'fLu' };
  assert.deepEqual([L.cobraDaRapida(mo, lu), L.cobraDaRapida(mo, null), L.cobraDaRapida(mo, { t: 'f', id: 'fAna' }), L.cobraDaRapida(mo, { t: 'c', id: 'fLu' }), L.cobraDaRapida(L.modeloDoPedido(p), lu)], [true, true, false, false, false]);
});
test('lógica: 🎯 a linha da lista de mira — curta, e só o que a área tem', async () => {
  const L = await logica();
  const d = x => L.detalhesDaMira(x);
  assert.equal(d({ n: 'Bola de Fogo', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6', ti: 'fogo', cd: 17 }), 'círculo 6 m · alcance médio · 6d6 fogo · Reflexos CD 17');
  assert.equal(d({ n: 'Sopro', a: 'cone de 18m', al: 'pessoal', r: 'Reflexos reduz à metade', d: '24d12', ti: 'fogo', cd: 46 }), 'cone 18 m · 24d12 fogo · Reflexos CD 46', 'o cone sai de quem lança: sem alcance');
  assert.equal(d({ n: 'Oração', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', ba: '+2 na Defesa', bi: '−2 na Defesa', du: 'sustentada' }), 'círculo 9 m · em quem lança · +2 na Defesa (aliados) · −2 na Defesa (inimigos) · sustentada');
  assert.equal(d({ n: 'Bênção', a: 'esfera com 9m de raio', al: 'curto', ba: '+1 na Defesa', du: 'cena' }), 'círculo 9 m · alcance curto · +1 na Defesa · cena');
  assert.equal(d({ n: 'Nada' }), '');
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
  assert.deepEqual([L.alcanceEmQuadrados('', m15, 1), L.alcanceEmQuadrados('pessoal', m15, 1), L.alcanceEmQuadrados('toque', m15, 1)], [null, null, 1.5]);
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
// 🏷 (15/12/2026, a guardada do rótulo) o nome no MEIO do cone e da linha, onde
// quer que a área esteja girada ou esticada; o círculo e o quadrado não mudam
test('lógica: 🏷 o rótulo vai ao meio do cone e da linha, girados ou esticados', async () => {
  const L = await logica();
  const geo = (feitio, m, extra) => Object.assign({ feitio, x: 1000, y: 500, rot: 0, escala: { x: 1, y: 1 } }, L.formaDaArea(feitio, m, 100, 50), extra);
  //  cone de 9 m: cantos (50,0) (950,−450) (950,450) → o meio a 650 da ponta
  assert.deepEqual(L.lugarDoRotulo(geo('cone', 9)), { x: 1650, y: 500 });
  assert.deepEqual(L.lugarDoRotulo(geo('cone', 9, { rot: 90 })), { x: 1000, y: 1150 }, 'girado 90°: o meio desce junto');
  assert.deepEqual(L.lugarDoRotulo(geo('cone', 9, { rot: 180 })), { x: 350, y: 500 });
  assert.deepEqual(L.lugarDoRotulo(geo('cone', 9, { escala: { x: 2, y: 2 } })), { x: 2300, y: 500 }, 'esticado: o meio vai junto');
  assert.deepEqual(L.lugarDoRotulo(geo('linha', 6)), { x: 1350, y: 500 }, 'a linha: o meio dela');
  assert.equal(L.lugarDoRotulo(geo('circulo', 6)), null, 'o círculo fica como era');
  assert.equal(L.lugarDoRotulo(geo('quadrado', 6)), null, 'o quadrado também');
  assert.equal(L.lugarDoRotulo(Object.assign(geo('cone', 9), { forma: 'multi' })), null, 'a de várias peças também');
  assert.equal(L.lugarDoRotulo(Object.assign(geo('cone', 9), { x: NaN })), null);
  assert.equal(L.lugarDoRotulo(null), null);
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
  const { t } = fichaComOwlbear('ok'), M = magiasDoLivro();
  const difere = M.filter(m => !!t.areaDaMagiaOw({ mid: m.id, apr: [] }) !== !!L.lerAreaTexto(t.owDaMagia({ mid: m.id, apr: [] }, m).a)).map(m => m.nome);
  assert.deepEqual(json(difere), [], 'a magia que a ficha marca é a que o Owlbear desenha');
  assert.ok(t.areaDaMagiaOw({ mid: 'bola-de-fogo', apr: [] }), 'Bola de Fogo tem o 🎯');
  assert.ok(t.areaDaMagiaOw({ mid: 'controlar-terra', apr: [] }), 'os 9 cubos do Controlar Terra também (03/12/2026)');
  //  🦉 "todas as magias?" (03/12/2026): toda magia com campo "Área" desenhável entra; e entram as que
  //  têm a área no "Alvo ou Área", no "Efeito" ou só no texto — com a medida do livro
  const doCampo = M.filter(m => m.area && L.lerAreaTexto(m.area)).map(m => m.id);
  assert.deepEqual(json(doCampo.filter(id => !t.areaDaMagiaOw({ mid: id, apr: [] }))), [], 'nenhuma do campo "Área" ficou de fora');
  const deFora = M.filter(m => !doCampo.includes(m.id) && t.areaDaMagiaOw({ mid: m.id, apr: [] }) && !t.owDaMagia({ mid: m.id, apr: [] }, m).alvos)
    .map(m => [m.nome, t.owDaMagia({ mid: m.id, apr: [] }, m).a, t.owDaMagia({ mid: m.id, apr: [] }, m).al]);
  assert.deepEqual(json(deFora), [
    ['Área Escorregadia', 'quadrado de 3m', 'curto'], ['Campo Antimagia', 'esfera com 3m de raio centrada em você', 'pessoal'],
    ['Criar Ilusão', '4 cubos de 1,5m', 'médio'], ['Dissipar Magia', 'esfera com 3m de raio', 'médio'],
    ['Enxame de Pestes', 'quadrado de 1,5m', 'médio'], ['Enxame Rubro de Ichabod', 'quadrado de 3m', 'médio'], ['Escuridão', 'esfera com 6m de raio', 'curto'],
    ['Globo de Invulnerabilidade', 'esfera com 3m de raio centrada em você', 'pessoal'], ['Luz', 'esfera com 6m de raio', 'curto'],
    ['Névoa', 'nuvem com 6m de raio e 6m de altura', 'curto'], ['Refúgio', 'domo com 6m de raio', 'curto'],
    ['Runa de Proteção', 'área de 6m de raio', 'toque'], ['Desfazer Engenhoca', 'esfera com 3m de raio', 'médio'],
    ['Perturbação Sombria', 'esfera com 6m de raio centrada em você', 'pessoal'],
  ], 'as 14 de fora do campo "Área"');
  assert.deepEqual(json(['refugio', 'runa-de-protecao', 'criar-ilusao'].map(id => L.lerAreaTexto(t.owDaMagia({ mid: id, apr: [] }, M.find(m => m.id === id)).a))),
    [{ forma: 'circulo', m: 6 }, { forma: 'circulo', m: 6 }, { forma: 'cubos', m: 1.5, n: 4 }], 'o domo, a "área de 6m de raio" e os cubos da ilusão');
  //  o bloco que juntou a resistência na duração: separa (a CD do Enxame de Pestes volta)
  const ep = json(t.owDaMagia({ mid: 'enxame-de-pestes', apr: [] }, M.find(m => m.id === 'enxame-de-pestes')));
  assert.deepEqual([ep.du, ep.r], ['sustentada', 'Fortitude reduz à metade']);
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
function fichaComOwlbear(volta = 'ok', extras = [], dados = {}) {
  const pub = [];
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {},
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: e => { if (volta === 'ok') e.id = 'k' + pub.length; pub.push(json(e)); return volta; }, emSegredo: () => volta === 'escondida' } };
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['magias-data.js', 'ficha-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { modificadoresDaFicha, ampliarOw, blocoArmar, seloArmado, cartaoMagia, mirarNoOwlbear, cdDaMagia, pmDaMagia, pmAtual, areaDaMagiaOw, owDaMagia, largarNoMapa, res: () => resultados }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  const mag = (mid, extra) => Object.assign({ id: 'm-' + mid, mid, nome: '', alcance: '', resistencia: '', apr: [] }, extra);
  window.GA_Ficha.criarEabrir({ id: 'a', nome: 'Aria', mesa: 's', classes: [{ classe: 'arcanista', nivel: 5 }],
    magias: [mag('bola-de-fogo', { nome: 'Bola de Fogo', alcance: 'médio', resistencia: 'Reflexos reduz à metade', apr: [0, 0] }),
      mag('abencoar-alimentos', { nome: 'Abençoar Alimentos' }), ...extras.map(e => mag(e.mid, e))], ...dados });
  const f = window.GA_Ficha.minhasFichas()[0];
  return { t: window.__t, f, pub, F: window.GA_Ficha, w: window };
}
test('ficha: 🎯 o cartão manda a área ao Owlbear — o dano com os aprimoramentos e a CD da ficha', () => {
  const { t, f, pub } = fichaComOwlbear('ok');
  const bola = f.magias.find(m => m.mid === 'bola-de-fogo'), outra = f.magias.find(m => m.mid === 'abencoar-alimentos');
  assert.ok(bola && outra, 'as duas magias entraram na ficha');
  assert.match(t.cartaoMagia(f, bola, f.magias.indexOf(bola)), /data-acao="owlbear-magia"/, 'magia de área: tem o 🎯');
  assert.doesNotMatch(t.cartaoMagia(f, outra, f.magias.indexOf(outra)), /owlbear-magia/, 'sem área: não tem');
  const pmAntes = t.pmAtual(f), custo = t.pmDaMagia(f, bola).total;
  assert.ok(custo > 0 && pmAntes >= custo, 'a ficha tem PM para lançar');
  t.mirarNoOwlbear(f, bola);
  assert.equal(pub.length, 1);
  assert.equal(t.pmAtual(f), pmAntes, '🎯 só mira: o PM sai quando a área cai no mapa (ideia 3, 03/12/2026)');
  const cd = t.cdDaMagia(f, bola);
  assert.ok(cd >= 10 && cd <= 99);
  assert.deepEqual(pub[0].area, { n: 'Bola de Fogo', q: 'Aria', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6+4d6', ti: 'fogo', cu: '', cd, du: 'instantânea', pm: custo },
    'o +2d6 aplicado duas vezes vai junto; a CD e o custo são os desta ficha');
  assert.match(pub[0].formula, new RegExp('🔥 ' + custo + ' PM'), 'o log da mesa diz quanto custa');
  assert.deepEqual([pub[0].criatura, pub[0].pericia, pub[0].tipo, pub[0].fichaId], ['🎯 Aria · Bola de Fogo', 'mirar a área no Owlbear', 'chat', 'a']);
  assert.match(t.res()['magia:' + bola.id].detalhe, new RegExp('foi para o Owlbear.*os ' + custo + ' PM saem quando a área cair'));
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

// ═══ 03/12/2026: AS PEÇAS, A DURAÇÃO, O LOG E O 🎯 QUE LANÇA ═══════
//  Pedido dele: o 🎯 da ficha já gasta o PM (1), o resultado da área vai ao
//  log de rolagens (4), a área de rodadas/cena/sustentada sai sozinha (5) e
//  os moldes dos 9 cubos do Controlar Terra e das linhas da Katana (6).
test('lógica: 🧩 as áreas de várias peças — quantas, o texto, a outra forma e de onde saem', async () => {
  const L = await logica();
  assert.deepEqual([L.ehDeVarias('cubos'), L.ehDeVarias('linhas'), L.ehDeVarias('linha'), L.ehDeVarias('constructor')], [true, true, false, false]);
  assert.deepEqual([L.quantasPecas('cubos', ''), L.quantasPecas('linhas', null), L.quantasPecas('cubos', 13), L.quantasPecas('cubos', 999), L.quantasPecas('linhas', 9), L.quantasPecas('circulo', 5)],
    [9, 2, 13, 60, 4, 0], 'sem número: 9 cubos, 2 linhas; o teto segura');
  assert.deepEqual([L.textoDaForma('cubos', 1.5, 9), L.textoDaForma('cubos', 1.5, 1), L.textoDaForma('linhas', 30, 4)], ['9 cubos de 1,5 m', '1 cubo de 1,5 m', '4 linhas de 30 m']);
  assert.deepEqual(json(L.limparAlt({ forma: 'linhas', m: 30, n: 4 })), { forma: 'linhas', m: 30, n: 4 });
  assert.equal(L.limparAlt({ forma: 'circulo', m: 3 }), null, 'só a de várias peças vira a outra forma');
  assert.equal(L.limparAlt({ forma: 'linhas', m: 900 }), null);
  assert.deepEqual(['cone', 'linha', 'linhas', 'cubos', 'circulo'].map(L.saiDeQuemLanca), [true, true, true, false, false], 'as linhas da Katana saem de quem lança; os cubos, não');
  assert.deepEqual(json(L.encaixeDaArea('cubos', 1.5, null)), { cantos: false, meio: true, sempre: true }, 'o cubo vai sempre no meio da casa');
});
test('lógica: 🧩 as peças no mapa — o bloco de cubos, o V e o X das linhas, e quem está dentro de qualquer uma', async () => {
  const L = await logica();
  assert.deepEqual(json(L.pecasPadrao('cubos', 5, { x: 0, y: 0 }, 0, 150)).map(p => [p.x, p.y]), [[0, 0], [150, 0], [300, 0], [0, 150], [150, 150]], 'linha por linha, num quadrado');
  assert.deepEqual(json(L.pecasPadrao('linhas', 2, { x: 0, y: 0 }, 90, 150)).map(p => p.rot), [60, 120], 'duas: um V de 60°');
  assert.deepEqual(json(L.pecasPadrao('linhas', 4, { x: 0, y: 0 }, 0, 150)).map(p => p.rot), [45, 135, 225, 315], 'quatro: o X');
  assert.deepEqual(json(L.pecasPadrao('circulo', 3, { x: 0, y: 0 }, 0, 150)), []);
  //  a 1ª peça é a área (no lugar e no giro dela); as outras vão no referencial dela
  const casa = [[-75, -75], [75, -75], [75, 75], [-75, 75]];
  const partes = L.partesDaArea(casa, [{ x: 100, y: 50, rot: 90 }, { x: 400, y: 50, rot: 0 }], { x: 100, y: 50, rot: 90 });
  assert.deepEqual(json(partes[0]), casa, 'a peça da área fica como é');
  const area = { x: 100, y: 50, rot: 90, forma: 'multi', partes };
  assert.deepEqual([{ x: 100, y: 50 }, { x: 400, y: 50 }, { x: 460, y: 110 }, { x: 250, y: 50 }, { x: 700, y: 50 }].map(p => L.dentroDaArea(p, area)),
    [true, true, true, false, false], 'dentro de uma peça qualquer; o vão entre elas, não');
  //  o que a cena guarda: até 60 peças, de 3 a 8 pontos, arredondadas
  const a = L.limparArea({ nome: 'Controlar Terra', forma: 'cubos', m: 1.5, n: 70, partes: [[[0, 0], [1.26, 0], [1, 1]], [[0, 0]], 'x', [[0, 0], [1, 0], [NaN, 1]]] });
  assert.deepEqual(json([a.n, a.partes]), [60, [[[0, 0], [1.3, 0], [1, 1]]]]);
  assert.deepEqual(json(L.limparArea({ forma: 'circulo', n: 5, partes: [casa] })).partes, [], 'a área de uma peça só não guarda peças');
});
test('lógica: ⏳ a duração da área — o texto do livro, o que falta e o que o mestre tira (p. 226)', async () => {
  const L = await logica();
  const livro = { 'sustentada': 'sust', 'Sustentada': 'sust', '3 rodadas': 'r3', '1 rodada': 'r1', 'cena': 'cena', 'cena, até ser descarregada': 'cena',
    'instantânea': '', '1 dia': '', 'permanente': '', '1d4 rodadas': '', '': '' };
  for (const [txt, du] of Object.entries(livro)) assert.equal(L.lerDuracaoTexto(txt), du, txt);
  assert.deepEqual(['cena', 'sust', 'r3', 'r10', 'r0', 'x', 'constructor', null].map(L.limparDuracao), ['cena', 'sust', 'r3', 'r10', '', '', '', '']);
  //  Teia lançada na rodada 2, na vez da Aria: 3 rodadas = até a vez dela na rodada 5
  const teia = { nome: 'Teia', forma: 'quadrado', m: 6, de: 'Aria', du: 'r3', r0: 2, n0: 'Aria' };
  const em = (r, n) => json(L.estadoDaDuracao(teia, { r, n }));
  assert.deepEqual(em(2, 'Goblin'), { txt: '⏳ 3 rodadas', acabou: false });
  assert.deepEqual(em(4, 'Aria'), { txt: '⏳ 1 rodada', acabou: false });
  assert.deepEqual(em(5, 'Goblin'), { txt: '⏳ até a vez de Aria', acabou: false });
  assert.deepEqual(em(5, 'Aria'), { txt: '⏳ acabou', acabou: true });
  assert.deepEqual(em(6, 'Goblin'), { txt: '⏳ acabou', acabou: true }, 'a vez dela passou (saiu da luta): acaba na rodada seguinte');
  assert.deepEqual(json(L.estadoDaDuracao({ du: 'r3' }, null)), { txt: '⏳ 3 rodadas', acabou: false }, 'fora do combate ainda não conta');
  assert.deepEqual([L.estadoDaDuracao({ du: 'cena' }, null).txt, L.estadoDaDuracao({ du: 'sust' }, null).txt, L.estadoDaDuracao({ du: '' }, null)], ['cena', '✋ sustentada', null]);
  assert.equal(L.rotuloDaArea(teia, { r: 3, n: 'Goblin' }), '✨ Teia · 6 m · Aria · ⏳ 2 rodadas');
  assert.equal(L.rotuloDaArea({ nome: 'Controlar Terra', forma: 'cubos', m: 1.5, n: 11 }, null), '✨ Controlar Terra · 11 cubos');
  assert.equal(L.rotuloDaArea({ nome: 'Katana Celestial', feitio: 'linhas', forma: 'multi', m: 30, n: 4, de: 'Aria' }, null), '✨ Katana Celestial · 4 × 30 m · Aria', 'a geometria lida da cena tem o feitio');
  //  o plano do fundo do mestre
  const areas = [{ id: 'a', nome: 'Névoa', forma: 'circulo', m: 6, du: 'r2' }, { id: 'b', nome: 'Silêncio', forma: 'circulo', m: 6, du: 'sust' },
    { id: 'c', nome: 'Fogo', forma: 'circulo', m: 3, du: '' }, Object.assign({ id: 'd' }, teia)];
  const p = json(L.planoDaDuracao(areas, { r: 5, n: 'Aria' }, false, true));
  assert.deepEqual(p.comecar, [{ id: 'a', r0: 5, n0: 'Aria' }], 'posta fora do combate: começa a contar agora');
  assert.deepEqual(p.tirar, ['d'], 'a Teia acabou');
  assert.deepEqual(p.rotulos.map(x => x.id), ['a', 'b'], 'a sem duração não ganha rótulo de tempo');
  assert.deepEqual(json(L.planoDaDuracao(areas, null, true, true)).tirar, ['a', 'b', 'd'], 'o combate acabou: cena, sustentada e rodadas saem; a sem duração fica');
  assert.deepEqual(json(L.planoDaDuracao(areas, { r: 5, n: 'Aria' }, false, false)).tirar, [], 'o mestre desligou: só os rótulos contam');
});
test('lógica: 📜 o resultado da área numa linha só, para o log do Grifos — e o "largou" da ficha', async () => {
  const L = await logica();
  assert.equal(L.textoDoLog({ nome: 'Bola de Fogo', teste: 'reflexos', tipo: 'fogo', itens: [{ n: 'Goblin 1', ok: false, dano: 28 }, { n: 'Goblin 2', ok: true, dano: 14 }, { n: 'Bhardo', ficha: true }, { n: '' }] }),
    'Goblin 1: ✖ falhou · 28 de dano de fogo; Goblin 2: ✔ passou · 14 de dano de fogo; Bhardo: 🎯 rola Reflexos na ficha');
  assert.equal(L.textoDoLog({ nome: 'X', itens: [] }), '', 'ninguém: nada vai ao log');
  const longo = L.textoDoLog({ nome: 'X', itens: Array.from({ length: 20 }, (_, i) => ({ n: 'Criatura de nome comprido ' + i, ok: false, dano: 100 + i, cond: 'Em Chamas' })) });
  assert.ok(longo.length <= 500 && longo.endsWith(' …'), 'cabe no banco (500)');
  assert.ok(longo.slice(0, -2).split('; ').every(s => /^Criatura de nome comprido \d+: ✖ falhou · \d+ de dano · Em Chamas$/.test(s)), 'cortado entre um e outro, nunca no meio');
  //  ✋ a chave da área que sai, conferida; e o aviso sem o 🎲
  assert.deepEqual(json(L.limparRolagens([{ id: 'a', c: '✋ Aria', p: 'largou a magia Silêncio', af: 'k-1' }, { id: 'b', af: '../x' }])).map(r => r.af ?? null), ['k-1', null]);
  assert.equal(L.textoDaRolagem({ id: 'a', c: '✋ Aria', p: 'largou a magia Silêncio' }), '✋ Aria · largou a magia Silêncio');
  assert.equal(L.textoDaRolagem({ id: 'b', c: 'Aria · Luta', t: 12 }), '🎲 Aria · Luta: 12');
  //  🎯 os pedidos que já viraram área (`fe`, publicado pelo mestre): conferidos, sem repetir, os 8 últimos
  assert.deepEqual(json(L.limparFeitos(['k-1', '../x', 7, 'k-1', 'k_2'])), ['k-1', 'k_2']);
  assert.deepEqual(json(L.limparFeitos(null)), []);
  assert.equal(L.limparFeitos(Array.from({ length: 12 }, (_, i) => 'r' + i)).length, 8);
});
test('lógica: 🎯 o pedido da ficha leva a duração, os cubos e a outra forma da Katana', async () => {
  const L = await logica();
  const ct = L.areaDoPedido({ n: 'Controlar Terra', q: 'Aria', a: '11 cubos com 1,5m de lado', al: 'longo', du: 'instantânea' });
  assert.deepEqual(json([ct.forma, ct.m, ct.n, ct.alcance, ct.du]), ['cubos', 1.5, 11, 'longo', '']);
  const k = L.areaDoPedido({ n: 'Katana Celestial', a: 'linha de 120m ou quatro linhas de 30m em direções opostas, formando um “X”', al: 'pessoal' });
  assert.deepEqual(json([k.forma, k.m, k.alt]), ['linha', 120, { forma: 'linhas', m: 30, n: 4 }], 'com o aprimoramento: a linha de 120 m, e o X no V');
  assert.equal(L.areaDoPedido({ n: 'Silêncio', a: 'esfera com 6m de raio', du: 'sustentada' }).du, 'sust');
  const mo = L.modeloDoPedido(L.areaDoPedido({ n: 'Teia', a: 'cubo com 6m de lado', du: '3 rodadas' }));
  assert.deepEqual([mo.du, mo.n], ['r3', ''], 'a ⚡ Rápida guarda a duração');
  assert.deepEqual([L.modeloDoPedido(ct).n, L.modeloDoPedido(ct).forma], ['11', 'cubos']);
});
test('lógica: ✨ a lista da vez e o custo — o pedido leva o PM, a área guarda de quem cobrar', async () => {
  const L = await logica();
  const bola = { n: 'Bola de Fogo', a: 'esfera com 6m de raio' };
  assert.deepEqual([6, 0, 500, -2, '3'].map(pm => L.limparPedidoArea(Object.assign({ pm }, bola)).pm), [6, undefined, undefined, undefined, 3], 'de 1 a 99; o resto fica de fora');
  assert.equal(L.areaDoPedido(Object.assign({ pm: 6 }, bola)).pm, 6);
  const cat = json(L.limparCatalogo([Object.assign({ i: 'm-1', pm: 6 }, bola), { i: '../x', n: 'Teia', a: 'cubo com 6m de lado' },
    { i: 'm-2', n: 'Teia', a: 'cubo com 6m de lado', pm: 3, s: 1, du: 'cena' }, { i: 'm-3', n: 'Sem área', a: 'você' }, null]));
  assert.deepEqual(cat, [{ i: 'm-1', n: 'Bola de Fogo', a: 'esfera com 6m de raio', pm: 6 }, { i: 'm-2', n: 'Teia', a: 'cubo com 6m de lado', du: 'cena', pm: 3, s: 1 }],
    'a chave estranha e a magia sem área caem');
  const muitas = (n, ba) => L.limparCatalogo(Array.from({ length: n }, (_, k) => ({ i: 'm' + k, n: 'X', a: 'esfera com 3m de raio', ba })));
  assert.equal(muitas(30, '').length, 24, 'cabe no token: até 24 (17/12/2026; eram 12, e a magia do arcanista sumia)');
  const pesadas = muitas(24, 'a'.repeat(240) + ' · ' + 'b'.repeat(240));
  assert.ok(JSON.stringify(pesadas).length < 12100, 'ou 12 mil letras');
  assert.deepEqual(json(L.limparCatalogo('x')), []);
  const a = L.limparArea({ nome: 'Bola de Fogo', forma: 'circulo', m: 6, pm: 6, fp: 'f-aria_1', pago: 1 });
  assert.deepEqual([a.pm, a.fp, a.pago], [6, 'f-aria_1', true]);
  const b = L.limparArea({ pm: -3, fp: '../x' });
  assert.deepEqual([b.pm, b.fp, b.pago], [0, '', false], 'sem custo, sem ficha: o mestre não cobra');
  assert.equal(L.K.CAT, 'com.grifosalados/magias');
});
test('regras: 📜 o pedido "log" do Owlbear — o texto até 500 e só o teste do livro', { skip: SEM }, () => {
  const b = bancoR();
  const ok = (v, msg) => assert.equal(escrever(OW + '/pedidos/n3', v, null, b), true, msg);
  const nao = (v, msg) => assert.equal(escrever(OW + '/pedidos/n3', v, null, b), false, msg);
  ok({ tipo: 'log', em: 5, de: 'GM', nome: 'Bola de Fogo', autor: 'Aria', teste: 'reflexos', texto: 'Goblin 1: ✖ falhou · 28 de dano de fogo' }, 'o resultado');
  ok({ tipo: 'log', em: 5, nome: 'Bola de Fogo', texto: 'x'.repeat(500) }, '500 cabem');
  nao({ tipo: 'log', em: 5, nome: 'Bola de Fogo', texto: 'x'.repeat(501) }, 'mais que 500');
  nao({ tipo: 'log', em: 5, nome: 'Bola de Fogo', texto: '' }, 'vazio');
  nao({ tipo: 'log', em: 5, nome: 'Bola de Fogo', teste: 'carisma', texto: 'a' }, 'teste inventado');
  nao({ tipo: 'logs', em: 5, nome: 'X', texto: 'a' }, 'tipo inventado');
});
test('ponte: 📜 o resultado da área vira linha no log da mesa — e o que o mapa mandou não volta a ele', async () => {
  const p = ponte({ rolagens: [
    { id: 'r1', quando: 1, uid: 'ana', autor: 'ana', criatura: '🎲 Bhardo · Luta', pericia: '1d20+5', formula: '<strong>12</strong>' },
    { id: 'r2', quando: 2, uid: 'mestreUid', autor: 'Mestre', criatura: '✨ Bola de Fogo (de Aria)', pericia: 'área no mapa · Reflexos', formula: 'Goblin 1: ✖ falhou', tipo: 'chat', doMapa: true },
    { id: 'r3', quando: 3, uid: 'ana', autor: 'ana', criatura: '✋ Aria', pericia: 'largou a magia Silêncio', formula: 'Silêncio', fimArea: 'k-9' },
    { id: 'r4', quando: 4, uid: 'ana', autor: 'ana', criatura: '🎯 Aria · Silêncio', pericia: 'mirar a área no Owlbear', formula: '', fichaId: 'bh', area: { n: 'Silêncio', a: 'esfera com 6m de raio', du: 'sustentada' } },
  ] });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.rol.map(r => r.id), ['r1', 'r3', 'r4'], 'a linha que o mapa mandou não volta');
  assert.deepEqual([m.rol[1].c, m.rol[1].af], ['✋ Aria', 'k-9'], 'o ✋ fica no nome; a chave da área que sai vai junto');
  assert.equal(m.rol[2].ar.du, 'sustentada', 'a duração da magia vai com a área');
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1 }, v));
  await ped('l1', { tipo: 'log', nome: 'Bola de Fogo', autor: 'Aria', teste: 'reflexos', texto: 'Goblin 1: ✖ falhou · 28 de dano de fogo' });
  await ped('l2', { tipo: 'log', nome: 'Névoa', teste: 'carisma', texto: 'Goblin 2: nada' });
  await ped('l3', { tipo: 'log', nome: 'Vazio', texto: '' });
  await espera();
  assert.deepEqual(p.feitos.log, [
    { criatura: '✨ Bola de Fogo (de Aria)', pericia: 'área no mapa · Reflexos', formula: 'Goblin 1: ✖ falhou · 28 de dano de fogo', tipo: 'chat', doMapa: true },
    { criatura: '✨ Névoa', pericia: 'área no mapa', formula: 'Goblin 2: nada', tipo: 'chat', doMapa: true },
  ], 'o teste inventado cai; sem texto, nada');
  assert.equal(p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/pedidos/l3'), undefined, 'feito (ou nada a fazer), some');
});
//  (17/12/2026, defeito dele) a ficha nasce SEM campanha, e o 🎯 do cartão mira
//  assim mesmo: o gasto era recusado em silêncio
test('ponte: 🔥 a ficha fora da mesa também paga — a daqui, aqui; a do jogador, na caixa dele; e o que não deu aparece no mapa', async () => {
  const p = ponte({ rolagens: [{ id: 'rQ', quando: 1, uid: 'bia', autor: 'bia', criatura: '🎯 Solta · Teia', pericia: 'mirar a área no Owlbear', formula: '', fichaId: 'solta', area: { n: 'Teia', a: 'cubo com 6m de lado' } }], aqui: ['minhaSolta'] });
  await espera();
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1, tipo: 'gasto' }, v));
  await ped('a1', { valor: 1, nome: 'Teia', alvo: { t: 'f', id: 'minhaSolta', n: 'Lucas' }, rq: 'rX' });
  await ped('a2', { valor: 1, nome: 'Teia', alvo: { t: 'f', id: 'solta', n: 'Solta' }, rq: 'rQ' });
  await espera();
  assert.deepEqual(json(p.feitos.deFora), [['minhaSolta', { porQue: 'Teia (mapa)', magia: 'Teia', gastaPm: 1 }]]);
  const ds = Object.values(p.banco.pegar('mesas/s1/disparos/bia') || {});
  assert.deepEqual(ds.map(d => [d.fichaId, d.acao.gastaPm]), [['solta', 1]], 'quem mandou mirar recebe na caixa dele');
  assert.equal((p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa') || {}).av, undefined, 'deu certo: sem recado');
  await ped('a3', { valor: 2, nome: 'Fantasma', alvo: { t: 'f', id: 'zz', n: 'Zé' }, rq: 'rNada' });
  await espera();
  const av = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa').av;
  assert.equal(av.t, 'Fantasma: não deu para tirar 2 PM de Zé (a ficha não está ativa nesta mesa). Desconte à mão');
});
test('ponte: ✨ a lista da vez vai no resumo; 🔥 o pedido "gasto" desconta na ficha certa — a do mestre aqui, a do jogador pelo disparo', async () => {
  const p = ponte({ areas: { bh: [{ i: 'm-bola', n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', al: 'médio', d: '6d6', ti: 'fogo', cd: 17, du: 'instantânea', pm: 6, extra: 'x' },
    { i: 'm-sil', n: 'Silêncio', a: 'esfera com 6m de raio', du: 'sustentada', pm: 3, sem: true }, { i: '', n: 'Sem chave', a: 'esfera com 3m de raio' }] } });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.fichas.bh.ar, [{ i: 'm-bola', n: 'Bola de Fogo', q: 'Bhardo', a: 'esfera com 6m de raio', al: 'médio', d: '6d6', ti: 'fogo', cd: 17, du: 'instantânea', pm: 6 },
    { i: 'm-sil', n: 'Silêncio', a: 'esfera com 6m de raio', du: 'sustentada', pm: 3, s: 1 }], 'o que o mapa usa; sem a chave da magia, nada');
  assert.equal(m.fichas.meu.ar, undefined, 'sem magia de área: nada');
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1, tipo: 'gasto' }, v));
  await ped('g1', { valor: 4, nome: 'Teia', alvo: { t: 'f', id: 'meu', n: 'Aliado do Mestre' }, rq: 'cAbc' });
  await ped('g2', { valor: 6, nome: 'Silêncio', alvo: { t: 'f', id: 'bh', n: 'Bhardo' }, rq: 'k-9', sust: true });
  await ped('g3', { valor: 0, nome: 'Nada', alvo: { t: 'f', id: 'bh' } });
  await ped('g4', { valor: 2, nome: 'Fantasma', alvo: { t: 'f', id: 'zz', n: 'Zé' } });
  await ped('g5', { valor: 0, nome: 'Silêncio', alvo: { t: 'f', id: 'bh' }, sust: true, rq: '../x' });
  await espera();
  assert.deepEqual(json(p.feitos.deFora), [['meu', { porQue: 'Teia (mapa)', magia: 'Teia', gastaPm: 4 }]], 'a ficha do mestre, aberta aqui: direto');
  const caixa = p.banco.pegar('mesas/s1/disparos/ana') || {};
  const ds = Object.values(caixa);
  assert.equal(ds.length, 1, 'a do jogador: um disparo (sem custo nem sustentada, nada vai)');
  assert.deepEqual([ds[0].tipo, ds[0].fichaId, ds[0].lote, ds[0].de], ['aplicar', 'bh', 'owlbear', 'mestreUid']);
  assert.deepEqual(ds[0].acao, { porQue: 'Silêncio (mapa)', magia: 'Silêncio', gastaPm: 6, sustenta: { n: 'Silêncio', ow: 'k-9' } }, 'a ✋ nasce ligada à área');
  assert.ok(['g1', 'g2', 'g3', 'g4', 'g5'].every(id => p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id) === undefined), 'feito (ou nada a fazer), some');
});
test('ponte: 🐉 a ficha da criatura vai no resumo, e o pedido "rolar" chega ao card com a Defesa do alvo', async () => {
  const fx = { nd: '5', tipo: 'Monstro Grande', defesa: 22, pm: { atual: 6, max: 10 }, testes: { fortitude: 9 }, sentidos: 'visão no escuro', defesas: '', pericias: '', cab: '',
    ataques: [{ nome: 'Mordida', corpo: true, bonus: '+17', dado: '2d6+5', dentro: '2d6+5, 19', falha: 0, nota: '' }],
    habilidades: [{ n: 'Sopro', m: 'Padrão', t: 'x'.repeat(400), mg: false, pm: 0, ar: 'h2' }] };
  const p = ponte({ criaturas: [{ id: 'c1', nome: 'Dragão', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false, ficha: fx }],
    fichas: [{ id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', pv: { atual: 18, max: 30 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: [], livres: [], defesa: 19 }] });
  await espera();
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.equal(m.fichas.bh.df, 19, 'a Defesa do personagem vai junto (o 🎯 da criatura usa)');
  assert.deepEqual(m.criaturas.c1.fx, { nd: '5', tp: 'Monstro Grande', d: 22, pm: { a: 6, m: 10 }, ts: { f: 9 }, se: 'visão no escuro',
    at: [{ n: 'Mordida', c: 1, b: '+17', d: '2d6+5', x: '2d6+5, 19' }], h: [{ n: 'Sopro', m: 'Padrão', t: 'x'.repeat(320), ar: 'h2' }] }, 'curta, com teto no texto');
  const ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1, tipo: 'rolar', alvo: { t: 'c', id: 'c1', n: 'Dragão' } }, v));
  await ped('r1', { rk: 'atq', ri: 0, ct: 'bh' });
  await ped('r2', { rk: 'teste', rs: 'fortitude' });
  await ped('r3', { rk: 'inventado' });
  await ped('r4', { rk: 'atq', ri: 0, alvo: { t: 'f', id: 'bh' } });
  await espera();
  assert.deepEqual(p.feitos.rolar, [['c1', { k: 'atq', i: 0, s: '', contra: { nome: 'Bhardo', defesa: 19 }, aplicar: false }], ['c1', { k: 'teste', i: 0, s: 'fortitude', contra: null, aplicar: false }]],
    'o alvo vira a Defesa dele; o tipo inventado e o "rolar" numa ficha caem');
});
test('ponte: ⚔ "atacar e aplicar" — o dano de cada tipo vai ao alvo (o jogador confere; a criatura, direto)', async () => {
  const p = ponte({
    rolarResp: o => (o.aplicar ? { msg: '🎲 Garra: 25 — ✔ acerta → 💥 12 de corte + 3 de fogo', danos: [{ valor: 12, tipo: 'corte' }, { valor: 3, tipo: 'fogo' }, { valor: 0, tipo: 'frio' }], ataque: 'Garra' } : { msg: '🎲 rolou' }),
    criaturas: [{ id: 'c1', nome: 'Dragão', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false, ficha: { defesa: 22 } },
      { id: 'c3', nome: 'Ogro', pv: { atual: 40, max: 50 }, condicoes: [], desloc: 12, morto: false, ficha: { defesa: 15 } },
      { id: 'c4', nome: 'Sombra', pv: { atual: 9, max: 9 }, condicoes: [], desloc: 9, morto: false, ficha: { defesa: null } }],
    fichas: [{ id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', pv: { atual: 18, max: 30 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: [], livres: [], defesa: 19 },
      { id: 'meu', dono: 'mestreUid', minha: true, nome: 'Aliado', pv: { atual: 10, max: 10 }, pm: { atual: 0, max: 0 }, desloc: 9, condicoes: [], livres: [], defesa: 12 }] });
  await espera();
  const x = v => p.O._executar(Object.assign({ tipo: 'rolar', em: 1, alvo: { t: 'c', id: 'c1', n: 'Dragão' }, rk: 'atq', ri: 0, ap: true }, v));
  assert.equal(x({ ct: 'bh' }), '🎲 Garra: 25 — ✔ acerta → 💥 12 de corte + 3 de fogo · Bhardo: enviado (o jogador confere o dano de corte) · Bhardo: enviado (o jogador confere o dano de fogo)');
  const ds = Object.values(p.banco.pegar('mesas/s1/disparos/ana') || {}).sort((a, b) => b.acao.dano - a.acao.dano);
  assert.deepEqual(ds.map(d => [d.tipo, d.fichaId, d.lote, d.acao]), [['aplicar', 'bh', 'owlbear', { porQue: 'Dragão · Garra', dano: 12, tipoDano: 'corte' }], ['aplicar', 'bh', 'owlbear', { porQue: 'Dragão · Garra', dano: 3, tipoDano: 'fogo' }]],
    'um disparo por tipo (a RD de cada um é outra conta); o 0 não vai');
  assert.equal(x({ ct: 'c3' }), '🎲 Garra: 25 — ✔ acerta → 💥 12 de corte + 3 de fogo · Ogro: −12 PV · Ogro: −3 PV');
  assert.deepEqual(json(p.feitos.combate), [['c3', { porQue: 'Dragão · Garra', dano: 12, tipoDano: 'corte' }], ['c3', { porQue: 'Dragão · Garra', dano: 3, tipoDano: 'fogo' }]], 'a criatura: direto no card');
  x({ ct: 'meu' });
  assert.deepEqual(json(p.feitos.deFora).map(([id, a]) => [id, a.dano, a.tipoDano]), [['meu', 12, 'corte'], ['meu', 3, 'fogo']], 'a ficha do mestre, aberta aqui: direto');
  assert.equal(x({ ct: 'c4' }), '🎲 rolou — 💥 sem a Defesa do alvo no Grifos: o dano fica à mão');
  assert.equal(x({ ct: 'bh', rk: 'dano' }), '🎲 rolou', 'o "ap" só vale no ataque');
  assert.deepEqual(p.feitos.rolar.map(([, o]) => [o.k, o.aplicar, o.contra && o.contra.nome]),
    [['atq', true, 'Bhardo'], ['atq', true, 'Ogro'], ['atq', true, 'Aliado'], ['atq', false, null], ['dano', false, null]]);
});
test('ponte: 🐾 o 💥 do capanga com alvo já vai ao alvo — ele não rola ataque (ideia 59)', async () => {
  const p = ponte({
    capangas: ['cg_a-k0'],
    rolarResp: o => (o.aplicar ? { msg: '💥 Esqueleto 1 (dano): 7 de trevas', danos: [{ valor: 7, tipo: 'trevas' }], ataque: 'dano', semAtaque: true } : { msg: '💥 rolou' }),
    criaturas: [{ id: 'cg_a-k0', nome: 'Esqueleto 1', pv: { atual: 1, max: 1 }, condicoes: [], desloc: 9, morto: false,
      ficha: { defesa: 15, ataques: [{ nome: 'Dano', corpo: true, bonus: '', dado: '2d8', dentro: '2d8 trevas', semAtaque: true }, { nome: 'Enxame', dado: '1d6', semAtaque: true, area: 'cone de 6 m' }] } },
    { id: 'c3', nome: 'Ogro', pv: { atual: 40, max: 50 }, condicoes: [], desloc: 12, morto: false, ficha: { defesa: 15 } }],
    fichas: [{ id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', pv: { atual: 18, max: 30 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: [], livres: [], defesa: 19 }] });
  await espera();
  //  o resumo: o ataque do capanga sai marcado (o card mostra só o 💥), com a área quando há
  const m = p.banco.pegar('mesas/s1/owlbear/' + p.chave + '/mesa');
  assert.deepEqual(m.criaturas['cg_a-k0'].fx.at, [{ n: 'Dano', c: 1, b: '', d: '2d8', x: '2d8 trevas', sa: 1 }, { n: 'Enxame', b: '', d: '1d6', sa: 1, ae: 'cone de 6 m' }]);
  const x = v => p.O._executar(Object.assign({ tipo: 'rolar', em: 1, alvo: { t: 'c', id: 'cg_a-k0', n: 'Esqueleto 1' }, rk: 'dano', ri: 0, ap: true }, v));
  assert.equal(x({ ct: 'c3' }), '💥 Esqueleto 1 (dano): 7 de trevas · Ogro: −7 PV', 'a criatura: direto no card');
  assert.deepEqual(json(p.feitos.combate), [['c3', { porQue: 'Esqueleto 1 · dano', dano: 7, tipoDano: 'trevas' }]]);
  assert.equal(x({ ct: 'bh' }), '💥 Esqueleto 1 (dano): 7 de trevas · Bhardo: enviado (o jogador confere o dano de trevas)', 'o jogador confere a RD');
  assert.equal(x({ ct: 'c3', ap: undefined }), '💥 rolou', 'sem o "e aplicar": só rola');
  assert.equal(x({ ct: 'c3', alvo: { t: 'c', id: 'c3', n: 'Ogro' } }), '💥 rolou', 'o 💥 de uma criatura comum não aplica (ela rola ataque)');
  assert.deepEqual(p.feitos.rolar.map(([id, o]) => [id, o.k, o.aplicar, o.contra && o.contra.nome]),
    [['cg_a-k0', 'dano', true, 'Ogro'], ['cg_a-k0', 'dano', true, 'Bhardo'], ['cg_a-k0', 'dano', false, null], ['c3', 'dano', false, null]]);
});
test('regras: 🐉 o pedido "rolar" do Owlbear', { skip: SEM }, () => {
  const b = bancoR();
  const ok = (v, msg) => assert.equal(escrever(OW + '/pedidos/n5', v, null, b), true, msg);
  const nao = (v, msg) => assert.equal(escrever(OW + '/pedidos/n5', v, null, b), false, msg);
  const r = o => Object.assign({ tipo: 'rolar', em: 5, de: 'GM', alvo: { t: 'c', id: 'c1', n: 'Dragão' }, rk: 'atq', ri: 0 }, o);
  ok(r({}), 'o ataque');
  ok(r({ ct: 'bh' }), 'com o alvo');
  const t = r({ rk: 'teste', rs: 'fortitude' }); delete t.ri;
  ok(t, 'o teste');
  nao(r({ rk: 'magia' }), 'rolagem inventada');
  nao(r({ ri: 99 }), 'índice fora');
  nao(r({ ct: 'x'.repeat(81) }), 'alvo comprido');
  ok(r({ ct: 'bh', ap: true }), '⚔ atacar e aplicar');
  nao(r({ ct: 'bh', ap: 'sim' }), 'o "ap" é sim/não');
});
//  ⟳ (12/12/2026, ideia 51) "o recarregar dos dragões precisa de um botão?"
test('ponte: ⟳ o uso da habilidade vai no resumo; a área que caiu marca (com ou sem PM) e o ⟳ do mapa recarrega', async () => {
  const fx = { nd: '9', tipo: '', defesa: 30, pm: null, testes: {}, sentidos: '', defesas: '', pericias: '', cab: '', ataques: [],
    habilidades: [{ n: 'Mordida', m: '', t: 'x', mg: false, pm: 0, ar: '' }, { n: 'Sopro', m: 'Padrão', t: 'cone de 9m', mg: false, pm: 0, ar: 'h1', li: { k: 'recarga', acao: 'movimento' } }] };
  const cr = { id: 'c1', nome: 'Dragão', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false, ficha: fx, areas: [{ i: 'h1', n: 'Sopro', a: 'cone de 9m', al: 'pessoal', d: '6d12', ti: 'frio', cd: 25 }] };
  const gasto = ponte({ criaturas: [cr], usos: [{ i: 1, livre: false }] });
  await espera();
  const m = gasto.banco.pegar('mesas/s1/owlbear/' + gasto.chave + '/mesa').criaturas.c1;
  assert.deepEqual(m.ar, [{ i: 'h1', n: 'Sopro', a: 'cone de 9m', al: 'pessoal', d: '6d12', ti: 'frio', cd: 25, lm: 'recarga: movimento', u: 'descarregada', rc: '⟳ Recarregar (movimento)' }]);
  assert.deepEqual(m.fx.h, [{ n: 'Mordida', t: 'x' }, { lm: 'recarga: movimento', u: 'descarregada', rc: '⟳ Recarregar (movimento)', n: 'Sopro', m: 'Padrão', t: 'cone de 9m', ar: 'h1' }]);
  const pronta = ponte({ criaturas: [cr], usos: [{ i: 1, livre: true }] });
  await espera();
  const m2 = pronta.banco.pegar('mesas/s1/owlbear/' + pronta.chave + '/mesa').criaturas.c1;
  assert.deepEqual([m2.ar[0].lm, m2.ar[0].u, m2.ar[0].rc], ['recarga: movimento', undefined, undefined], 'pronta: só o limite (o mestre sabe que a área que cair marca)');
  //  os pedidos: a área sem PM que caiu marca; a com PM desconta E marca; `tirar` recarrega
  const p = pronta, ped = (id, v) => p.banco.ref('mesas/s1/owlbear/' + p.chave + '/pedidos/' + id).set(Object.assign({ em: 1, tipo: 'gasto', alvo: { t: 'c', id: 'c1', n: 'Dragão' } }, v));
  await ped('g1', { valor: 0, nome: 'Sopro' });
  await ped('g2', { valor: 5, nome: 'Relâmpago' });
  await ped('g3', { valor: 0, nome: 'Sopro', tirar: true });
  await ped('g4', { valor: 0, nome: 'Mordida' });
  await espera();
  assert.deepEqual(json(p.feitos.uso), [['usar', 'c1', 'Sopro'], ['usar', 'c1', 'Relâmpago'], ['recarregar', 'c1', 'Sopro'], ['usar', 'c1', 'Mordida']]);
  assert.deepEqual(json(p.feitos.combate), [['c1', { gastaPm: 5, porQue: 'Relâmpago' }]], 'só a que custa PM desconta');
  const L = await logica();
  //  a extensão lê o resumo: só a área da criatura com limite pede o gasto sem PM
  const mesa = { criaturas: { c1: m, c9: { ar: [{ i: 'h1', n: 'Bola de Fogo', a: 'esfera com 6m de raio' }] } } };
  assert.equal(L.temLimite({ ft: 'c', fp: 'c1', nome: 'Sopro' }, mesa), true);
  assert.equal(L.temLimite({ ft: 'c', fp: 'c9', nome: 'Bola de Fogo' }, mesa), false, 'sem limite');
  assert.equal(L.temLimite({ fp: 'c1', nome: 'Sopro' }, mesa), false, 'a área de uma ficha, não');
  assert.equal(L.temLimite({ ft: 'c', fp: 'zz', nome: 'Sopro' }, mesa), false); assert.equal(L.temLimite(null, null), false);
  assert.deepEqual(json(L.limparCatalogo(m.ar)), [Object.assign({ i: 'h1' }, json(L.limparPedidoArea(m.ar[0])), { lm: 'recarga: movimento', u: 'descarregada', rc: '⟳ Recarregar (movimento)' })]);
  assert.equal(json(L.limparCatalogo([{ i: 'a', n: 'X', a: 'cone de 6m', lm: 7, u: { x: 1 }, rc: 'y'.repeat(99) }]))[0].rc.length, 40, 'vem do token: conferido');
});
test('regras: 🔥 o pedido "gasto" do Owlbear — com a chave da área e o ✋ da sustentada', { skip: SEM }, () => {
  const b = bancoR();
  const ok = (v, msg) => assert.equal(escrever(OW + '/pedidos/n4', v, null, b), true, msg);
  const nao = (v, msg) => assert.equal(escrever(OW + '/pedidos/n4', v, null, b), false, msg);
  const g = o => Object.assign({ tipo: 'gasto', em: 5, de: 'GM', valor: 6, nome: 'Silêncio', alvo: { t: 'f', id: 'bh', n: 'Bhardo' } }, o);
  ok(g({}), 'o custo');
  ok(g({ rq: 'cmio2x1ab', sust: true }), 'com a sustentada');
  nao(g({ rq: 'x'.repeat(41) }), 'chave comprida');
  nao(g({ sust: 'sim' }), 'sustentada que não é sim/não');
  nao(g({ valor: -1 }), 'custo negativo');
  nao(g({ pmExtra: 3 }), 'campo inventado');
  //  ⟳ (12/12/2026, ideia 51) a da criatura cabe na regra que já está colada
  ok({ tipo: 'gasto', em: 5, de: 'GM', valor: 0, nome: 'Sopro', alvo: { t: 'c', id: 'c1', n: 'Dragão' } }, 'marcar o uso');
  ok({ tipo: 'gasto', em: 5, de: 'GM', valor: 0, tirar: true, nome: 'Sopro', alvo: { t: 'c', id: 'c1', n: 'Dragão' } }, 'recarregar');
});
test('ficha: 🔥 o PM sai quando a área CAI (temporários primeiro) — mirar não gasta, e sem PM bastante nada vai', () => {
  const sem = fichaComOwlbear('ok', [], { pm: { atual: 0, temp: 0 } });
  const bola = sem.f.magias.find(m => m.mid === 'bola-de-fogo');
  sem.t.mirarNoOwlbear(sem.f, bola);
  assert.equal(sem.pub.length, 0, 'nada foi ao log');
  assert.match(sem.t.res()['magia:' + bola.id].erro, /faltam PM: Bola de Fogo custa \d+ e você tem 0/);
  const tmp = fichaComOwlbear('ok', [], { pm: { atual: 0, temp: 50 } });
  const b2 = tmp.f.magias.find(m => m.mid === 'bola-de-fogo'), custo = tmp.t.pmDaMagia(tmp.f, b2).total;
  tmp.t.mirarNoOwlbear(tmp.f, b2);
  assert.equal(tmp.pub.length, 1);
  assert.equal(tmp.f.pm.temp, 50, 'mirar não gasta (Esc no Owlbear desiste de graça)');
  //  a área caiu no mapa: o mestre pede o gasto e a ficha desconta (aplicarDeFora)
  assert.equal(tmp.F.aplicarDeFora(tmp.f.id, { gastaPm: custo, magia: 'Bola de Fogo', porQue: 'Bola de Fogo (mapa)' }), '−' + custo + ' PM (Bola de Fogo)');
  assert.deepEqual([tmp.f.pm.temp, tmp.t.pmAtual(tmp.f)], [50 - custo, 0], 'os temporários pagam primeiro (p. 105)');
  //  duas miradas antes de cair: desconta o que tem e avisa
  assert.match(tmp.F.aplicarDeFora(tmp.f.id, { gastaPm: 999, magia: 'Bola de Fogo' }), /⚠ não havia PM bastante/);
  assert.deepEqual([tmp.f.pm.temp, tmp.t.pmAtual(tmp.f)], [0, 0], 'o PM não desce de 0');
});
test('ficha: ✨ a lista da vez — as magias de área da ficha, com o custo e o "faltam PM", só nesta mesa', () => {
  const { f, F, w, t } = fichaComOwlbear('ok', [{ mid: 'silencio', nome: 'Silêncio' }]);
  assert.deepEqual(json(F.areasDaFicha(f.id)), [], 'sem a mesa aberta, a ficha não é do grupo: nada');
  w.GA_FichaMesa.estado = () => ({ sala: 's' });
  const l = json(F.areasDaFicha(f.id));
  const bola = f.magias.find(m => m.mid === 'bola-de-fogo'), sil = f.magias.find(m => m.mid === 'silencio');
  assert.deepEqual(l.map(x => [x.i, x.n, x.pm, !!x.sem]), [['m-bola-de-fogo', 'Bola de Fogo', t.pmDaMagia(f, bola).total, false], ['m-silencio', 'Silêncio', t.pmDaMagia(f, sil).total, false]],
    'só as de área (a Abençoar Alimentos fica de fora), na ordem da ficha');
  assert.deepEqual([l[0].a, l[0].d, l[0].cd, l[1].du], ['esfera com 6m de raio', '6d6+4d6', t.cdDaMagia(f, bola), 'sustentada'], 'o mesmo pedido do 🎯 (aprimoramentos ligados)');
  assert.deepEqual(json(F.areasDaFicha('outra')), []);
  f.pm.atual = 0; f.pm.temp = 0;
  assert.deepEqual(json(F.areasDaFicha(f.id)).map(x => [x.n, !!x.sem]), [['Bola de Fogo', true], ['Silêncio', t.pmDaMagia(f, sil).total > 0]], 'sem PM: a que custa fica apagada');
});
test('ficha: 🎯 a magia de ALVO vai ao mapa como peças de 1,5m no alcance — o aprimoramento dá mais alvos', async () => {
  const L = await logica();
  const { t } = fichaComOwlbear('ok'), M = magiasDoLivro();
  const ow = (id, apr) => t.owDaMagia({ mid: id, apr }, M.find(m => m.id === id));
  assert.deepEqual(json(ow('amarras-etereas', [])), Object.assign(json(ow('amarras-etereas', [])), { a: '1 cubo de 1,5m', alvos: 1 }));
  assert.equal(ow('amarras-etereas', []).al, 'médio');
  assert.deepEqual([ow('amarras-etereas', [0, 0]).a, ow('amarras-etereas', [0, 0]).alvos], ['3 cubos de 1,5m', 3], '+1 alvo duas vezes');
  assert.deepEqual(json(L.lerAreaTexto(ow('amarras-etereas', [0, 0]).a)), { forma: 'cubos', m: 1.5, n: 3 });
  assert.equal(L.lerAlcanceTexto('toque'), 'toque');
  const comAlvo = M.filter(m => ow(m.id, []).alvos).length;
  assert.ok(comAlvo >= 90, 'muitas magias de alvo ganham o 🎯: ' + comAlvo);
  assert.equal(ow('bola-de-fogo', []).alvos, undefined, 'a de área continua área');
});
test('ficha: 🪄 o poder armado amplia a próxima magia — área dobrada ou alcance um passo, com o PM dele', () => {
  const { f, F, w, t } = fichaComOwlbear('ok', [], { poderes: [{ nome: 'Magia Ampliada', grupo: 'livre', texto: ['Aumenta o alcance da magia em um passo (de curto para médio, de médio para longo) ou dobra a área de efeito da magia.'], custo: '+2 PM' }] });
  w.GA_FichaMesa.estado = () => ({ sala: 's' });
  const mods = json(t.modificadoresDaFicha(f));
  assert.deepEqual(mods.map(x => [x.nome, x.modos]), [['Magia Ampliada', ['alcance', 'area']]]);
  const antes = json(F.areasDaFicha(f.id)).find(x => x.n === 'Bola de Fogo');
  assert.match(t.blocoArmar(f), /data-acao="armar" data-n="Magia Ampliada" data-modo="area"/);
  f.armado = { nome: 'Magia Ampliada', modo: 'area', pm: 2 };
  const dep = json(F.areasDaFicha(f.id)).find(x => x.n === 'Bola de Fogo');
  assert.deepEqual([antes.a, dep.a, dep.pm - antes.pm], ['esfera com 6m de raio', 'esfera com 12m de raio', 2], 'a Bola de Fogo do livro: 12m de raio');
  assert.match(t.blocoArmar(f), /Armado para a próxima magia/);
  f.armado = { nome: 'Magia Ampliada', modo: 'alcance', pm: 2 };
  assert.equal(json(F.areasDaFicha(f.id)).find(x => x.n === 'Bola de Fogo').al, 'longo', 'médio → longo');
  const pessoal = { a: 'cone de 6m', al: 'pessoal' };
  assert.equal(t.ampliarOw(f, pessoal), null, 'alcance pessoal não sobe: não serve, sai normal');
  f.armado = { nome: 'Magia Ampliada', modo: 'area', pm: 2 };
  assert.equal(t.ampliarOw(f, { a: '1 cubo de 1,5m', al: 'curto', alvos: 1 }), null, 'magia de alvo não tem área para dobrar');
  F.aplicarDeFora(f.id, { gastaPm: 8, magia: 'Bola de Fogo', porQue: 'Bola de Fogo (mapa)' });
  assert.equal(F.minhasFichas()[0].armado, null, 'a magia do mapa saiu ampliada: desarmou');
});
test('ficha: ✨ os poderes com área entram na lista (sacrário, herança, sopro), com o custo e a CD', () => {
  const { f, F, w } = fichaComOwlbear('ok', [], { poderes: [
    { nome: 'Sopro do Mar', grupo: 'livre', texto: ['Você pode gastar uma ação padrão e 1 PM para soprar vento marinho em um cone de 6m. Criaturas na área sofrem 2d6 pontos de dano de frio (Reflexos CD Sab reduz à metade).'] },
    { nome: 'Sacrário da Misericórdia', grupo: 'classe', texto: ['No início dos seus turnos, cada criatura a sua escolha dentro do sacrário recupera PV. Este sacrário tem duração sustentada.'] },
    { nome: 'Herança do Leão', grupo: 'raca-hab', texto: ['Mordida. Você tem uma arma natural.', 'Rugido Imponente. Você pode gastar uma ação de movimento e 1 PM para emitir um rugido assustador. Todos os inimigos em alcance curto sofrem –2 em rolagens de dano por 1 rodada. Medo.'] },
    { nome: 'Ampliar Sacrário', grupo: 'classe', texto: ['Você pode criar sacrários em alcance médio e eles passam a ocupar uma esfera de 6m de raio.'] },
  ] });
  w.GA_FichaMesa.estado = () => ({ sala: 's' });
  const l = json(F.areasDaFicha(f.id)).filter(x => /^p/.test(x.i));
  assert.deepEqual(l.map(x => [x.n, x.a, x.al, x.pm, x.du]), [
    ['Sopro do Mar', 'cone de 6m', 'pessoal', 1, undefined],
    ['Sacrário da Misericórdia', 'esfera com 6m de raio', 'médio', 3, 'sustentada'],
    ['Rugido Imponente', 'esfera com 9m de raio centrada em você', 'pessoal', 1, '1 rodada'],
  ], 'o Ampliar não vira botão, mas aumenta o sacrário');
  assert.deepEqual([l[0].d, l[0].ti, l[0].r, typeof l[0].cd], ['2d6', 'frio', 'Reflexos reduz à metade', 'number'], 'CD Sab vira número');
});
//  🐉 (12/12/2026, da mesa dele) o Sopro de Dragão do kallyanach (Ameaças p. 151): a
//  CD é a da Constituição mesmo em quem usa outro atributo, o dado cresce com o PM
//  a mais que o nível permite, e o tipo é o da Herança Dracônica
test('ficha: 🐉 o Sopro de Dragão — CD Constituição, +1 PM por +1d12 a cada quatro níveis e o tipo da herança', async () => {
  const L = await logica();
  const sopro = ['Herança Dracônica. Você recebe redução 5 contra um tipo de dano a sua escolha entre ácido, eletricidade, fogo, frio, luz ou trevas.',
    'Sopro de Dragão. Você pode gastar uma ação padrão e 1 PM para soprar um cone de 6m que causa 1d12 pontos de dano do tipo de sua Herança Dracônica (Ref CD Constituição reduz à metade). A cada quatro níveis após o 1º, você pode gastar +1 PM para aumentar o dano do sopro em +1d12.'];
  const de = (niv, extra) => {
    const { f, F, w } = fichaComOwlbear('ok', [], Object.assign({ classes: [{ classe: 'guerreiro', nivel: niv }], cdAtributo: 'car', atributos: { for: 4, des: 1, con: 3, int: 0, sab: 0, car: 2 },
      poderes: [{ nome: 'Kallyanach', grupo: 'raca-hab', texto: sopro }] }, extra));
    w.GA_FichaMesa.estado = () => ({ sala: 's' });
    return json(F.areasDaFicha(f.id)).filter(x => /^p/.test(x.i));
  };
  const l = de(9, { reducoes: [{ valor: '5', do_: 'fogo' }] });
  assert.deepEqual(l.map(x => [x.n, x.d, x.pm, x.cd, x.ti, x.r]), [
    ['Sopro de Dragão', '1d12', 1, 17, 'fogo', 'Reflexos reduz à metade'],
    ['Sopro de Dragão +1 PM', '2d12', 2, 17, 'fogo', 'Reflexos reduz à metade'],
    ['Sopro de Dragão +2 PM', '3d12', 3, 17, 'fogo', 'Reflexos reduz à metade']], 'CD 10 + 4 + Con 3, e não a do Carisma');
  assert.equal(new Set(l.map(x => x.i)).size, 3, 'cada passo com a sua chave');
  assert.equal(L.areaDoPedido(l[2]).hora.passou, 'metade', 'no mapa: quem passa leva metade');
  assert.deepEqual([4, 5, 13, 17].map(n => de(n).length), [1, 2, 4, 5]);
  assert.equal(de(9)[0].ti, undefined, 'sem dizer o tipo, o dano sai sem tipo (não chuta)');
  //  o feiticeiro de linhagem dracônica pode usar o Carisma no sopro
  const car5 = { for: 0, des: 0, con: 1, int: 0, sab: 0, car: 5 };
  assert.equal(de(9, { classes: [{ classe: 'arcanista', nivel: 9, caminho: 'feiticeiro', linhagem: 'Dracônica' }], atributos: car5 })[0].cd, 19);
  assert.equal(de(9, { classes: [{ classe: 'arcanista', nivel: 9, caminho: 'feiticeiro', linhagem: 'Feérica' }], atributos: car5 })[0].cd, 15, 'só a dracônica');
});
test('ficha: ✨ a Saraivada Florestal cresce pelo patamar (Heróis p. 91)', () => {
  const t = ['Você pode gastar uma ação de movimento e 2 PM para disparar folhas em um cone de 9m. Todas as criaturas nessa área sofrem 2d8+2 pontos de dano de corte (Ref CD Sab reduz à metade). Para cada patamar acima de iniciante, você pode gastar +1 PM para aumentar o dano em +1d8+1.'];
  const { f, F, w } = fichaComOwlbear('ok', [], { classes: [{ classe: 'druida', nivel: 11 }], poderes: [{ nome: 'Saraivada Florestal', grupo: 'raca', texto: t }] });
  w.GA_FichaMesa.estado = () => ({ sala: 's' });
  assert.deepEqual(json(F.areasDaFicha(f.id)).filter(x => /^p/.test(x.i)).map(x => [x.d, x.pm]), [['2d8+2', 2], ['3d8+3', 3], ['4d8+4', 4]]);
});
test('ficha: 🎯 os aprimoramentos ligados mudam a área que vai — conferido nas magias do livro', async () => {
  const L = await logica();
  const { t } = fichaComOwlbear('ok'), M = magiasDoLivro();
  const ganha = [], perde = [], difere = [];
  for (const m of M) (m.aprimoramentos || []).forEach((a, k) => {
    //  (04/12/2026) a magia de ALVO também desenha (peças de 1,5m): aqui só conta ÁREA
    const ehArea = apr => !!t.areaDaMagiaOw({ mid: m.id, apr }) && !t.owDaMagia({ mid: m.id, apr }, m).alvos;
    const sem = ehArea([]), com = ehArea([k]);
    if (!!t.areaDaMagiaOw({ mid: m.id, apr: [k] }) !== !!L.lerAreaTexto(t.owDaMagia({ mid: m.id, apr: [k] }, m).a)) difere.push(m.nome + ' #' + k);
    if (com && !sem) ganha.push(m.nome + ' #' + k);
    if (!com && sem) perde.push(m.nome + ' #' + k);
  });
  assert.deepEqual(difere, [], 'o 🎯 da ficha é o desenho do Owlbear, com qualquer aprimoramento');
  //  (03/12/2026) Criar Ilusão, Dissipar Magia, Desfazer Engenhoca e Perturbação Sombria já são
  //  área sem aprimoramento (o "Efeito", o "Alvo ou Área", o texto): saíram desta lista
  //  (12/12/2026, ideia 49) e as que passam a pegar um grupo no alcance ("muda o alcance para
  //  curto e o alvo para criaturas escolhidas", "inimigos no alcance"): o círculo de 9 m
  assert.deepEqual(ganha, ['Âncora Dimensional #0', 'Âncora Dimensional #3', 'Âncora Dimensional #4', 'Controlar Madeira #1', 'Curar Ferimentos #3', 'Despedaçar #5',
    'Dificultar Detecção #0', 'Infligir Ferimentos #3', 'Lágrimas de Wynna #0', 'Proteção Divina #2', 'Raio Polar #1', 'Toque Chocante #2', 'Toque da Morte #1', 'Vitalidade Fantasma #1',
    'Euforia de Valkaria #2', 'Poção Explosiva #1', 'Punição do Profano #3', 'Siroco de Azgher #2', 'Traição Mágica #0'], '"muda o alvo para área…": vira área');
  //  (03/12/2026) Escuridão #2 e Luz #3/#6 vão nos olhos (ou num halo) de 1 criatura, Luz #4 vira
  //  4 globos, Escuridão #4 e Runa de Proteção #1 mudam o alvo para "você": deixam de ser área
  assert.deepEqual(perde, ['Bola de Fogo #1', 'Círculo da Justiça #0', 'Controlar Plantas #2', 'Controlar Terra #1', 'Dispersar as Trevas #1',
    'Escuridão #2', 'Escuridão #4', 'Luz #3', 'Luz #4', 'Luz #6', 'Relâmpago #1', 'Runa de Proteção #1',
    'Silêncio #0', 'Talho Invisível de Edauros #1', 'Frescor de Lena #1', 'Frescor de Lena #3', 'Momento de Tormenta #2'], '"a área para alvo…", "o alvo para você", km: deixa de ser');
  const ow = (mid, apr) => json(t.owDaMagia({ mid, apr }, M.find(m => m.id === mid)));
  //  (03/12/2026) os aumentos de raio escritos de outro jeito, e os cubos a mais da ilusão
  assert.equal(ow('escuridao', [0, 0, 0, 0, 0, 0]).a, 'esfera com 15m de raio', '"+1,5m de raio" seis vezes: +9 m');
  assert.equal(ow('luz', [0, 0]).a, 'esfera com 12m de raio', '"a área iluminada em +3m de raio", duas vezes');
  assert.equal(ow('criar-ilusao', [1, 1]).a, '6 cubos de 1,5m', '+1 cubo, duas vezes');
  assert.equal(ow('perturbacao-sombria', [0]).a, 'aura de 9m');
  assert.deepEqual(json(L.lerAreaTexto(ow('perturbacao-sombria', [0]).a)), { forma: 'circulo', m: 9 }, 'a aura de 9 m é o raio');
  assert.equal(ow('teia', [2]).a, 'cubo com 6m de lado', 'os cubos de 1,5 m a mais da Teia não se desenham (vão à mão)');
  assert.equal(ow('controlar-terra', [0, 0, 0]).a, '15 cubos com 1,5m de lado', '+2 cubos, três vezes');
  assert.equal(ow('tentaculos-de-trevas', [0, 0]).a, 'esfera com 12m de raio', '+3 m de raio, duas vezes');
  assert.equal(ow('colera-de-azgher', [1]).a, 'esfera com 12m de raio');
  assert.equal(ow('katana-celestial', [1]).a, 'linha de 120m ou quatro linhas de 30m em direções opostas, formando um “X”');
  assert.deepEqual(ow('erupcao-glacial', [1]), { a: 'cilindro com 6m de raio e 6m de altura', al: 'médio', du: 'sustentada', r: 'Reflexos parcial' });
  assert.deepEqual(ow('vitalidade-fantasma', [1]), { a: 'esfera com 6m de raio centrada em você', al: 'pessoal', du: 'instantânea', r: 'Fortitude reduz à metade' });
  assert.deepEqual(ow('toque-chocante', [2]), { a: 'esfera com 6m de raio', al: 'pessoal', du: 'instantânea', r: 'Fortitude reduz à metade' });
});
test('ficha: ✋ a sustentada entra nas condições quando a área CAI, ligada a ela — largar tira a área do mapa', () => {
  const { t, f, pub, F } = fichaComOwlbear('ok', [{ mid: 'silencio', nome: 'Silêncio' }]);
  const sil = f.magias.find(m => m.mid === 'silencio');
  const linhas = () => json(f.condicoesLivres.filter(c => c.tipo === 'sustentada').map(c => [c.texto, c.magia, c.ow]));
  t.mirarNoOwlbear(f, sil);
  assert.equal(pub[0].area.du, 'sustentada');
  assert.deepEqual(linhas(), [], 'mirar não sustenta nada (Esc desiste)');
  assert.match(t.res()['magia:' + sil.id].detalhe, /sustentada entra nas condições quando a área cair/);
  //  caiu no mapa: o mestre manda o gasto com a chave da área (aplicarDeFora)
  assert.match(F.aplicarDeFora(f.id, { magia: 'Silêncio', sustenta: { n: 'Silêncio', ow: 'k0' } }), /✋ Silêncio sustentada/);
  assert.deepEqual(linhas(), [['Silêncio', true, 'k0']], 'a linha ✋ nasce com a chave da área');
  //  lançou de novo: a área velha sai do mapa, a linha passa a ser a da nova
  t.mirarNoOwlbear(f, sil);
  F.aplicarDeFora(f.id, { magia: 'Silêncio', sustenta: { n: 'Silêncio', ow: 'k1' } });
  assert.deepEqual(linhas(), [['Silêncio', true, 'k1']]);
  assert.deepEqual([pub[2].fimArea, pub[2].criatura, pub[2].pericia], ['k0', '✋ Aria', 'largou a magia Silêncio']);
  //  largar (o painel do turno, o ✕ da linha, o 🧹): a linha "largou" com a chave
  t.largarNoMapa(f, f.condicoesLivres);
  assert.equal(pub.at(-1).fimArea, 'k1');
  const antes = pub.length;
  t.largarNoMapa(f, [{ tipo: 'outros', texto: 'Em Chamas' }, { tipo: 'sustentada', texto: 'Escudo da Fé' }]);
  assert.equal(pub.length, antes, 'a linha escrita à mão não mexe no mapa');
});
test('ficha: ✋ a chave da área sobrevive ao salvar e abrir (e a estranha cai)', () => {
  const { f } = fichaComOwlbear('ok', [], { condicoesLivres: [{ tipo: 'sustentada', texto: 'Silêncio', magia: true, ow: '-NxA9_b' }, { tipo: 'sustentada', texto: 'Teia', ow: '../x' }] });
  assert.deepEqual(json(f.condicoesLivres.map(c => c.ow ?? null)), ['-NxA9_b', null]);
});

// ═══ 08/12/2026, IDEIA 1: O ALVO DO ATAQUE PELO MAPA ═══════════════
test('lógica: 🗡 o token de criatura que o jogador selecionou vira o pedido `alvo`', async () => {
  const L = await logica();
  const og = ligado(tok('t1', 'Ogro'), { t: 'c', id: 'c3', n: 'Ogro' });
  const jog = (f, sel) => ({ connectionId: 'x', role: 'PLAYER', selection: sel, metadata: f === undefined ? {} : { [L.K.EXT]: { v: '1', f } } });
  assert.deepEqual(json(L.pedidoDeAlvo(jog('bh', ['t1']), og)), { tipo: 'alvo', alvo: { t: 'c', id: 'c3', n: 'Ogro' }, fi: 'bh' });
  assert.equal(L.pedidoDeAlvo(jog(undefined, ['t1']), og), null, 'o fundo do jogador não contou a ficha (🙋 você)');
  assert.equal(L.pedidoDeAlvo(jog('bh', ['t1', 't2']), og), null, 'dois selecionados: não é um alvo');
  assert.equal(L.pedidoDeAlvo(jog('bh', ['t9']), og), null, 'o item não é o selecionado');
  assert.equal(L.pedidoDeAlvo(jog('bh', ['t1']), ligado(tok('t1', 'Bhardo'), { t: 'f', id: 'bh' })), null, 'token de personagem não é alvo');
  assert.equal(L.pedidoDeAlvo(jog('bh', ['t1']), tok('t1', 'Sem ligação')), null);
  assert.equal(L.pedidoDeAlvo(jog('../x', ['t1']), og), null, 'ficha com nome estranho');
  assert.equal(L.pedidoDeAlvo(null, og), null);
});
test('ponte: 🗡 o alvo escolhido no mapa vai para alvos/<ficha>, com a linha da iniciativa', async () => {
  const p = ponte(); await espera();
  const x = v => p.O._executar(Object.assign({ tipo: 'alvo', em: 1, alvo: { t: 'c', id: 'c3', n: 'Ogro' }, fi: 'bh' }, v));
  assert.match(x(), /Bhardo mira Ogro/);
  await espera();
  assert.deepEqual(json(p.banco.pegar('mesas/s1/alvos/bh')), { l: 'l4', c: 'c3', n: 'Ogro', em: 999 });
  assert.match(x({ alvo: { t: 'c', id: 'c2', n: 'Goblin 2' }, fi: 'meu' }), /não está na iniciativa/, 'quem caiu não vira alvo');
  assert.equal(p.banco.pegar('mesas/s1/alvos/meu'), undefined);
  assert.equal(x({ fi: '../x' }), '', 'ficha com nome estranho');
  assert.equal(x({ alvo: { t: 'f', id: 'bh' } }), '', 'só criatura é alvo');
});
test('regras: 🗡 os alvos dos ataques — a mesa lê, só mestre e auxiliar gravam; o pedido `alvo` da extensão', { skip: SEM }, () => {
  const b = bancoR(), A = 'mesas/s1/alvos/bh', v = { l: 'l4', c: 'c3', n: 'Ogro', em: 5 };
  assert.equal(escrever(A, v, 'm', b), true);
  assert.equal(escrever(A, v, 'aux', b), true);
  assert.equal(escrever(A, v, 'ana', b), false, 'o jogador não grava o próprio alvo por aqui');
  assert.equal(escrever(A, v, null, b), false);
  assert.equal(escrever(A, Object.assign({}, v, { pv: 3 }), 'm', b), false, 'campo inventado');
  assert.equal(escrever(A, { c: 'c3', em: 5 }, 'm', b), false, 'sem a linha');
  assert.equal(escrever(A, Object.assign({}, v, { l: 'x'.repeat(61) }), 'm', b), false);
  assert.equal(escrever(A, Object.assign({}, v, { em: 'agora' }), 'm', b), false);
  assert.equal(ler('mesas/s1/alvos', 'ana', b), true, 'o jogador da mesa lê');
  assert.equal(ler('mesas/s1/alvos', 'estranho', b), false);
  assert.equal(ler('mesas/s1/alvos', null, b), false);
  assert.equal(escrever(OW + '/pedidos/a1', { tipo: 'alvo', em: 5, de: 'Ana', alvo: { t: 'c', id: 'c3', n: 'Ogro' }, fi: 'bh' }, null, b), true, 'a extensão manda o alvo');
  assert.equal(escrever(OW + '/pedidos/a2', { tipo: 'alvo', em: 5, alvo: { t: 'c', id: 'c3' }, fi: 'x'.repeat(81) }, null, b), false);
  assert.equal(escrever(OW + '/pedidos/a3', { tipo: 'alvo', em: 5, alvo: { t: 'c', id: 'c3' }, fi: '' }, null, b), false);
});
test('GA_Combates: 🗡 a Defesa que a fila de ataques compara (o Atual manda) e a RD da distinção', () => {
  const ef = { pp: [{ tipo: 'rd', modo: 'sempre', valorRD: n => 5 + n, tipoDano: 'fogo e impacto' }], pc: [{ tipo: 'rd', modo: 'condicional', valorRD: 10 }] };
  const C = combates({ painel: ['a'], sessoes: [{ mesa: '', cenas: [{ nome: 'Cripta', criaturas: [
    criatura('a', 'Golem', ['', '40'], { distincoes: ['pp', 'pc'], stats: { pv: { padrao: '40', atual: '' }, defesa: { padrao: '18', atual: '20' }, deslocamento: { padrao: '9m', atual: '' } } }),
  ] }] }] }, { GA_PODERES: [{ id: 'pp', nome: 'Pele de Pedra', grupo: 'distincao', distincao: 'x' }, { id: 'pc', nome: 'Casca', grupo: 'distincao', distincao: 'x' }], GA_DISTINCOES_EFEITOS: ef });
  const c = json(C.emCombate())[0];
  assert.equal(c.defesaAlvo, 20, 'a Defesa de agora (o Atual do card)');
  assert.equal(c.rdDist.length, 1, 'a condicional fica de fora');
  assert.equal(c.rdDist[0].t, 'fogo e impacto');
  assert.equal(c.rdDist[0].de, 'Pele de Pedra');
  assert.ok(c.rdDist[0].v >= 5);
});

// ═══ 09/12/2026, IDEIA 21: AS PAREDES DA NÉVOA ═════════════════════
//  O Dynamic Fog e o Smoke & Spectre põem itens WALL na cena local: a área
//  para na parede (p. 225) e o ataque vê a cobertura (p. 239).
const PAREDE = (pts, fechada, extra = {}) => ({ type: 'WALL', position: { x: 0, y: 0 }, rotation: 0, scale: { x: 1, y: 1 }, doubleSided: true, blocking: true,
  points: (fechada ? pts.concat([pts[0]]) : pts).map(([x, y]) => ({ x, y })), ...extra });
const area2 = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
test('lógica: 🧱 o item WALL vira a parede na cena (lugar, giro, escala) e fecha quando repete o primeiro ponto', async () => {
  const L = await logica();
  const w = L.paredeDoItem(PAREDE([[0, 0], [10, 0]], false, { position: { x: 100, y: 50 }, rotation: 90, scale: { x: 2, y: 1 } }));
  assert.deepEqual(w.pts.map(p => p.map(v => Math.round(v))), [[100, 50], [100, 70]], 'escala, depois giro, depois o lugar');
  assert.equal(w.fechada, false);
  assert.deepEqual([w.x0, w.y0, w.x1, w.y1].map(Math.round), [100, 50, 100, 70]);
  const sala = L.paredeDoItem(PAREDE([[0, 0], [10, 0], [10, 10], [0, 10]], true));
  assert.equal(sala.fechada, true);
  assert.equal(sala.pts.length, 4, 'o ponto repetido sai');
  assert.equal(L.paredeDoItem(PAREDE([[0, 0], [5, 0], [0, 0]])).fechada, false, 'ida e volta não é um quarto');
  assert.equal(L.paredeDoItem({ type: 'CURVE', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }), null, 'só WALL');
  assert.equal(L.paredeDoItem(PAREDE([[3, 3]])), null, 'um ponto só não é parede');
  assert.equal(L.paredeDoItem(PAREDE([[3, 3], [3, 3]])), null, 'dois pontos iguais também não');
  assert.equal(L.paredeDoItem(PAREDE([[0, 0], [10, 0]], false, { blocking: false })), null, 'a que não tapa (porta aberta, janela) não corta nada');
  assert.ok(L.paredeDoItem(PAREDE([[0, 0], [10, 0]], false, { blocking: undefined })), 'sem o campo: parede');
  assert.equal(L.paredesDosItens([PAREDE([[0, 0], [1, 0]]), { type: 'IMAGE' }, null]).length, 1);
  assert.notEqual(L.sigParedes([w]), L.sigParedes([sala]));
  assert.equal(L.sigParedes([w]), L.sigParedes([L.paredeDoItem(PAREDE([[0, 0], [10, 0]], false, { position: { x: 100, y: 50 }, rotation: 90, scale: { x: 2, y: 1 } }))]));
  assert.equal(L.sigParedes([]), L.sigParedes(null));
});
test('lógica: 🧱 a linha corta a parede — atravessar sim; encostar na ponta, correr rente ou começar nela, não', async () => {
  const L = await logica();
  const W = (pts, f) => [L.paredeDoItem(PAREDE(pts, f))];
  const muro = W([[0, -300], [0, 300]]);
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 100, y: 0 }, muro), true);
  assert.equal(L.cruzaParede([-100, 0], [100, 0], muro), true, 'aceita [x, y]');
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: -10, y: 0 }, muro), false, 'não chega');
  assert.equal(L.cruzaParede({ x: -100, y: -400 }, { x: 100, y: -400 }, muro), false, 'passa além da ponta');
  assert.equal(L.cruzaParede({ x: -100, y: -500 }, { x: 100, y: -100 }, muro), false, 'só encosta na ponta');
  assert.equal(L.cruzaParede({ x: 0, y: -100 }, { x: 0, y: 100 }, muro), false, 'corre rente');
  assert.equal(L.cruzaParede({ x: 0, y: 0 }, { x: 100, y: 0 }, muro), false, 'começa em cima da parede');
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 0, y: 0 }, muro), false, 'termina em cima da parede');
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 100, y: 0 }, []), false);
  //  o canto entre dois trechos: atravessar por ele conta; o bico que encosta, não
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 100, y: 0 }, W([[0, -300], [0, 0], [0, 300]])), true, 'pelo canto entre dois trechos');
  assert.equal(L.cruzaParede({ x: -200, y: 0 }, { x: 200, y: 0 }, W([[-100, -200], [0, 0], [100, -200]])), false, 'o bico do V encosta');
  assert.equal(L.cruzaParede({ x: -200, y: 0 }, { x: 200, y: 0 }, W([[-100, -200], [0, 0], [100, 200]])), true, 'o zigue-zague atravessa pelo canto');
  //  o quarto fechado
  const quarto = W([[0, 0], [300, 0], [300, 300], [0, 300]], true);
  assert.equal(L.cruzaParede({ x: 150, y: 150 }, { x: 450, y: 150 }, quarto), true, 'de dentro para fora');
  assert.equal(L.cruzaParede({ x: 50, y: 50 }, { x: 250, y: 250 }, quarto), false, 'dentro do quarto');
  assert.equal(L.cruzaParede({ x: -100, y: -100 }, { x: 150, y: 150 }, quarto), true, 'entra pelo canto do quarto');
  assert.equal(L.cruzaParede({ x: -100, y: 100 }, { x: 100, y: -100 }, quarto), false, 'raspa o canto por fora');
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 400, y: 0 }, quarto), false, 'corre pela parede do quarto');
  assert.equal(L.cruzaParede({ x: -100, y: 0 }, { x: 400, y: 0 }, W([[0, 0], [300, 0], [300, 300], [-50, -200]], true)), true, 'entra rente e sai do outro lado');
});
test('lógica: 🧱 cobertura (p. 239) — parede ou criatura no meio dá a leve; nenhuma linha livre de parede, a total', async () => {
  const L = await logica();
  const W = pts => [L.paredeDoItem(PAREDE(pts))];
  const at = { c: { x: 75, y: 75 }, lado: 150 }, alvo = { c: { x: 675, y: 75 }, lado: 150 };
  assert.equal(L.cobertura(at, alvo, [], []), '', 'campo aberto');
  assert.equal(L.cobertura(at, alvo, W([[375, -300], [375, 300]]), []), 'total', 'a parede tapa tudo');
  assert.equal(L.cobertura(at, alvo, W([[375, -300], [375, 100]]), []), 'leve', 'tapa um pedaço: de todo canto meu, alguma linha bate');
  assert.equal(L.cobertura(at, alvo, W([[375, -300], [375, 40]]), []), '', 'pouca parede: o canto de baixo vê tudo');
  assert.equal(L.cobertura(at, alvo, W([[375, -300], [375, 0]]), []), '', 'a parede termina na linha de cima: só encosta');
  const meio = { c: { x: 375, y: 75 }, lado: 150 };
  assert.equal(L.cobertura(at, alvo, [], [meio]), 'leve', 'criatura no meio');
  assert.equal(L.cobertura(at, alvo, W([[375, -300], [375, 300]]), [meio]), 'total');
  assert.equal(L.cobertura(at, alvo, [], [{ c: { x: 75, y: 75 }, lado: 300 }]), '', 'a montaria de quem ataca não está no meio');
  assert.equal(L.cobertura(at, alvo, [], [{ c: { x: 675, y: 75 }, lado: 150 }]), '', 'quem divide o espaço do alvo também não');
  assert.equal(L.cobertura(at, { c: { x: 225, y: 75 }, lado: 150 }, [], [meio]), '', 'corpo a corpo, lado a lado');
  assert.equal(L.cobertura(at, { c: { x: 375, y: 375 }, lado: 150 }, [], [{ c: { x: 225, y: 225 }, lado: 150 }]), 'leve', 'na diagonal, com alguém no caminho');
  assert.equal(L.cobertura(at, at, [], [meio]), '', 'o mesmo lugar');
  assert.equal(L.cobertura(null, alvo, [], []), '');
  assert.equal(L.ladoDoEspaco({ width: 150, height: 150 }, 150), 150);
  assert.equal(L.ladoDoEspaco({ width: 300, height: 290 }, 150), 300, 'o Grande: 2×2');
  assert.equal(L.ladoDoEspaco({ width: 70, height: 70 }, 150), 150, 'o Minúsculo ocupa uma casa');
  assert.equal(L.letraDaCobertura('leve') + L.letraDaCobertura('total') + L.letraDaCobertura(''), 'lt');
});
test('lógica: 🧱 quem a área pega — atrás da parede fica fora (e vai para `atras`); o cubo se espalha do próprio meio', async () => {
  const L = await logica();
  const muro = [L.paredeDoItem(PAREDE([[150, -600], [150, 600]]))];
  const toks = [Object.assign(ligado(tok('t1', 'G1', -300), { t: 'c', id: 'g1', n: 'Goblin 1' }), { b: B(-300, 0) }),
    Object.assign(ligado(tok('t2', 'Ogro', 300), { t: 'c', id: 'og', n: 'Ogro' }), { b: B(300, 0) })];
  const esfera = { forma: 'circulo', r: 450, x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 } };
  assert.deepEqual(L.quemEstaDentro(esfera, toks, MESA, 'pj').map(x => x.id), ['g1', 'og'], 'sem parede: os dois');
  const atras = [];
  assert.deepEqual(L.quemEstaDentro(esfera, toks, MESA, 'pj', muro, atras).map(x => x.id), ['g1']);
  assert.deepEqual(json(atras), [{ t: 'c', id: 'og', n: 'Ogro', rel: 'inimigo', token: 't2' }]);
  assert.deepEqual(L.quemEstaDentro(esfera, toks, MESA, 'pj', muro).map(x => x.id), ['g1'], 'sem a lista de fora, só não conta');
  //  o cone sai de quem lança (o ponto da área é o centro dele)
  const cone = { forma: 'poligono', pontos: [[75, 0], [675, -300], [675, 300]], x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 }, origem: 'eu' };
  const longe = [Object.assign(ligado(tok('t3', 'Ogro', 500), { t: 'c', id: 'og', n: 'Ogro' }), { b: B(500, 0) })];
  assert.deepEqual(L.quemEstaDentro(cone, longe, MESA, 'pj').map(x => x.id), ['og']);
  assert.deepEqual(L.quemEstaDentro(cone, longe, MESA, 'pj', [L.paredeDoItem(PAREDE([[300, -400], [300, 400]]))]).map(x => x.id), []);
  //  🧩 cubos: cada um se espalha do próprio meio — o de lá da parede pega quem está nele
  const cubo = (cx) => [[cx - 75, -75], [cx + 75, -75], [cx + 75, 75], [cx - 75, 75]];
  const cubos = { forma: 'multi', feitio: 'cubos', x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 }, partes: [cubo(0), cubo(600)] };
  const noCubo = [Object.assign(ligado(tok('t4', 'Ogro', 600), { t: 'c', id: 'og', n: 'Ogro' }), { b: B(600, 0) })];
  const muro2 = [L.paredeDoItem(PAREDE([[300, -400], [300, 400]]))];
  assert.deepEqual(L.quemEstaDentro(cubos, noCubo, MESA, 'pj', muro2).map(x => x.id), ['og'], 'o cubo do outro lado pega');
  assert.deepEqual(L.quemEstaDentro(Object.assign({}, cubos, { feitio: 'linhas' }), noCubo, MESA, 'pj', muro2).map(x => x.id), [], 'a linha sai de quem lança: a parede tapa');
  assert.equal(L.alcancaNaArea(esfera, { x: 300, y: 0 }, []), true, 'sem paredes, sempre');
});
test('lógica: 🧱 a sombra da área — o pedaço atrás da parede, dentro da forma, nos comandos do Path', async () => {
  const L = await logica();
  const esfera = { forma: 'circulo', r: 450, x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 } };
  assert.deepEqual(L.sombrasDaArea(esfera, []), []);
  assert.deepEqual(L.sombrasDaArea(esfera, [L.paredeDoItem(PAREDE([[600, -600], [600, 600]]))]), [], 'parede fora da área: nada');
  const s = L.sombrasDaArea(esfera, [L.paredeDoItem(PAREDE([[150, -600], [150, 600]]))]);
  assert.ok(s.length >= 1);
  for (const p of s) for (const [x, y] of p) { assert.ok(x >= 149.8, 'atrás da parede: ' + x); assert.ok(Math.hypot(x, y) <= 450.5, 'dentro da esfera'); }
  //  a área da sombra ≈ o segmento do círculo além da corda x = 150
  const r = 450, d = 150, segmento = r * r * Math.acos(d / r) - d * Math.sqrt(r * r - d * d);
  const soma = s.reduce((t, p) => t + area2(p), 0);
  assert.ok(Math.abs(soma - segmento) / segmento < 0.03, 'sombra ' + Math.round(soma) + ' × segmento ' + Math.round(segmento));
  //  o desenho: MOVE (0), LINE (1)…, CLOSE (5), relativo ao lugar do item
  const c = L.comandosDaSombra(s, { x: 10, y: 20 });
  assert.equal(c[0][0], 0); assert.equal(c[1][0], 1); assert.deepEqual(c.at(-1), [5]);
  assert.equal(c.filter(x => x[0] === 0).length, s.length, 'um contorno por pedaço');
  assert.equal(c[0][1], Math.round((s[0][0][0] - 10) * 10) / 10);
  //  todos no mesmo sentido (a regra "nonzero" junta sem escurecer duas vezes)
  const sentido = p => Math.sign(p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0));
  assert.equal(new Set(s.map(sentido)).size, 1);
  //  a parede em cima da origem não tapa nada daquele trecho
  assert.deepEqual(L.sombrasDaArea(esfera, [L.paredeDoItem(PAREDE([[0, -600], [0, 600]]))]), []);
  //  🧩 o cubo do outro lado da parede não ganha sombra do muro (ele se espalha do próprio meio)
  const cubo = (cx) => [[cx - 75, -75], [cx + 75, -75], [cx + 75, 75], [cx - 75, 75]];
  const cubos = { forma: 'multi', feitio: 'cubos', x: 0, y: 0, rot: 0, escala: { x: 1, y: 1 }, partes: [cubo(0), cubo(600)] };
  assert.deepEqual(L.sombrasDaArea(cubos, [L.paredeDoItem(PAREDE([[300, -400], [300, 400]]))]), []);
  assert.equal(L.assinatura('abc'), L.assinatura('abc'));
  assert.notEqual(L.assinatura('abc'), L.assinatura('abd'));
});
test('ponte: 🧱 a cobertura do mapa vai junto do alvo — e a mesma criatura de novo não troca a escolha (o `em` fica)', async () => {
  const p = ponte(); await espera();
  const x = v => p.O._executar(Object.assign({ tipo: 'alvo', em: 1, alvo: { t: 'c', id: 'c3', n: 'Ogro' }, fi: 'bh' }, v));
  await p.banco.ref('mesas/s1/alvos/bh').set({ l: 'l4', c: 'c3', n: 'Ogro', em: 5 });
  assert.match(x({ cob: 'l' }), /Bhardo mira Ogro · 🧱 cobertura leve \(\+5 na Defesa\)/);
  await espera(); await espera();
  assert.deepEqual(json(p.banco.pegar('mesas/s1/alvos/bh')), { l: 'l4', c: 'c3', n: 'Ogro', em: 5, cob: 'l' }, 'só a cobertura mudou');
  assert.match(x({ cob: 't' }), /cobertura total/);
  await espera(); await espera();
  assert.equal(p.banco.pegar('mesas/s1/alvos/bh').cob, 't');
  x({});
  await espera(); await espera();
  assert.deepEqual(json(p.banco.pegar('mesas/s1/alvos/bh')), { l: 'l4', c: 'c3', n: 'Ogro', em: 5 }, 'sem cobertura: o campo sai');
  x({ cob: 'zz' });
  await espera(); await espera();
  assert.equal(p.banco.pegar('mesas/s1/alvos/bh').cob, undefined, 'valor estranho não entra');
});
test('ponte: 🧱 o 🎯 da criatura com cobertura leve enfrenta a Defesa +5 (e a total vai como aviso)', async () => {
  const p = ponte({
    criaturas: [{ id: 'c1', nome: 'Dragão', pv: { atual: 7, max: 7 }, condicoes: [], desloc: 9, morto: false, ficha: { defesa: 22 } }],
    fichas: [{ id: 'bh', dono: 'ana', minha: false, nome: 'Bhardo', pv: { atual: 18, max: 30 }, pm: { atual: 4, max: 9 }, desloc: 9, condicoes: [], livres: [], defesa: 19 }] });
  await espera();
  const x = v => p.O._executar(Object.assign({ tipo: 'rolar', em: 1, alvo: { t: 'c', id: 'c1', n: 'Dragão' }, rk: 'atq', ri: 0, ct: 'bh' }, v));
  x({ cob: 'l' }); x({ cob: 't' }); x({ cob: 'l', rk: 'dano' }); x({});
  assert.deepEqual(p.feitos.rolar.map(([, o]) => o.contra), [
    { nome: 'Bhardo', defesa: 24, nota: '+5 de cobertura leve' },
    { nome: 'Bhardo', defesa: 19, nota: '🧱 cobertura total: pelo livro, não podia ser atacado' },
    null,
    { nome: 'Bhardo', defesa: 19 }]);
});
test('regras: 🧱 a cobertura (`cob`) no alvo e no pedido da extensão — só l ou t', { skip: SEM }, () => {
  const b = bancoR(), A = 'mesas/s1/alvos/bh', v = { l: 'l4', c: 'c3', n: 'Ogro', em: 5 };
  assert.equal(escrever(A, Object.assign({}, v, { cob: 'l' }), 'm', b), true);
  assert.equal(escrever(A, Object.assign({}, v, { cob: 't' }), 'aux', b), true);
  assert.equal(escrever(A, Object.assign({}, v, { cob: 'x' }), 'm', b), false);
  assert.equal(escrever(A, Object.assign({}, v, { cob: 5 }), 'm', b), false);
  assert.equal(escrever(A, Object.assign({}, v, { cob: 'l' }), 'ana', b), false, 'o jogador continua sem gravar');
  assert.equal(escrever(OW + '/pedidos/c1', { tipo: 'alvo', em: 5, alvo: { t: 'c', id: 'c3', n: 'Ogro' }, fi: 'bh', cob: 'l' }, null, b), true);
  assert.equal(escrever(OW + '/pedidos/c2', { tipo: 'rolar', em: 5, alvo: { t: 'c', id: 'c1' }, rk: 'atq', ri: 0, ct: 'bh', cob: 't' }, null, b), true);
  assert.equal(escrever(OW + '/pedidos/c3', { tipo: 'alvo', em: 5, alvo: { t: 'c', id: 'c3' }, fi: 'bh', cob: 'leve' }, null, b), false);
});
