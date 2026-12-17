// 🎯 O «Mirar» da habilidade da criatura (17/12/2026): todas as fichas dos
// livros têm o que mirar. Aqui: o leitor (js/monstros.js) nas 680 fichas, o
// Sopro e o Varrer fora da lista de magia (nas prontas e nas já guardadas), as
// contas da janela (js/mira-criatura.js), o teste com consequência
// (js/disparos.js) e o que o Owlbear faz com os alvos à escolha.
// As frases são escritas aqui, no formato do livro, não copiadas dele.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const raiz = path.join(__dirname, '..');
const j = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const ler = f => fs.readFileSync(path.join(raiz, 'js', f), 'utf8');

// ═══ O LEITOR, COM AS FICHAS DE VERDADE ═══════════════════════════
let tudo = null;
function leitor() {
  if (tudo) return tudo;
  const window = { GA_esc: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), addEventListener() {}, GA_limparHtml: s => s, GA_nl2br: s => String(s || '').replace(/\n/g, '<br>') };
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout,
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null } });
  for (const f of ['condicoes-data.js', 'magias-data.js', 'monstros.js', 'fichas-t20-data.js', 'fichas-ameacas-arton-data.js', 'deuses-arton-data.js', 'deuses-servos-data.js', 'npcs-data.js', 'npcs-lendas-data.js'])
    vm.runInContext(ler(f), ctx, { filename: f });
  const L = window.GA_Combates._leitor;
  const fichas = [window.FICHAS_T20, window.FICHAS_AMEACAS_ARTON, window.FICHAS_DEUSES_ARTON, window.GUIA_NPCS].filter(Boolean)
    .flatMap(l => l.categorias.flatMap(c => c.fichas || [])).map(f => { const cr = window.GA_Monstros.lerFicha(f.texto || f.t).cr; return { nome: f.nome, cr, habs: L.habilidades(cr), areas: L.areas(cr) }; });
  return (tudo = { L, fichas, te: (t, n, cab) => j(window.GA_Combates._testeDaHabilidade({ n: n || 'Golpe', t }, cab || 'CD 30')) });
}

test('🐉 o Sopro e o Varrer são habilidades, não magia: nas fichas prontas dos livros', () => {
  const { fichas } = leitor();
  const dragoes = fichas.filter(f => /^Dragão/.test(f.nome));
  assert.ok(dragoes.length >= 18, 'os dragões dos livros');
  const errados = dragoes.flatMap(f => f.habs.filter(h => h.mg && /^(?:sopro|varrer|recarga|pisotear)/i.test(h.n)).map(h => f.nome + ': ' + h.n));
  assert.deepEqual(errados, []);
  const adulto = dragoes.find(f => f.nome === 'Dragão Adulto');
  const por = n => adulto.habs.find(h => h.n === n);
  assert.deepEqual([por('Sopro').mg, por('Varrer').mg], [false, false]);
  assert.ok(por('Sopro').ar, 'e o Sopro tem o que mirar (o Varrer do dragão é um ataque a mais, sem área)');
});

test('🐉 a criatura que já estava na cena: as habilidades saem das magias uma vez só, e nada se perde', () => {
  const { L } = leitor();
  const cr = { ataques: 'Mordida +10 (2d6+5).', magias: '', magiasHtml: '• <b>Raio</b> (Padrão, 3 PM) 4d8 de frio.<br>Dura mais um pouco.<br>• <b>Escudo</b> (Livre, 1 PM) RD 5.<br><b>Sopro</b> (Padrão) Cone de 9m, 6d6 de frio.<br><b>Varrer</b> (Completa) Cauda nos adjacentes.' };
  const antes = cr.ataques + ' ' + cr.magiasHtml;
  L.separar(cr);
  assert.deepEqual((cr.magiasHtml.match(/<b>[^<]+/g) || []).map(x => x.slice(3)), ['Raio', 'Escudo']);
  assert.match(cr.magiasHtml, /Dura mais um pouco/, 'a linha sem • do meio continua com a magia de cima');
  assert.match(cr.ataques, /Mordida[\s\S]*Sopro[\s\S]*Varrer/);
  for (const w of antes.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean)) assert.ok((cr.ataques + cr.magiasHtml).includes(w), 'sumiu «' + w + '»');
  const depois = JSON.stringify(cr);
  L.separar(cr);
  assert.equal(JSON.stringify(cr), depois, 'a segunda vez não mexe');
  const aberto = { ataques: 'x', magiasHtml: '• <b>Raio (Padrão, 3 PM) frio.<br>Sopro (Padrão) Cone de 9m.</b>' };
  const igual = aberto.magiasHtml;
  L.separar(aberto);
  assert.equal(aberto.magiasHtml, igual, 'um grifo aberto no meio do corte: fica como está');
});

test('🎯 as 680 fichas: quase toda habilidade que atinge alguém tem o que mirar, e nenhuma área sai torta', async () => {
  const { fichas } = leitor();
  assert.ok(fichas.length >= 680);
  const habs = fichas.flatMap(f => f.habs), mira = habs.filter(h => h.ar || h.te || h.ef);
  //  números de 17/12/2026: 2.855 habilidades, 1.319 com mira, 609 de área, 233 de alvos à escolha, 804 com teste
  assert.ok(mira.length >= 1300, 'com mira: ' + mira.length);
  assert.ok(habs.filter(h => h.ar && !h.es).length >= 600, 'com área: ' + habs.filter(h => h.ar && !h.es).length);
  assert.ok(habs.filter(h => h.es).length >= 220, 'alvos à escolha: ' + habs.filter(h => h.es).length);
  assert.ok(habs.filter(h => h.te).length >= 800, 'com teste: ' + habs.filter(h => h.te).length);
  for (const f of fichas) f.habs.forEach(h => {
    if (h.ar) assert.ok(f.areas.some(a => a.i === h.ar), f.nome + ': ' + h.n + ' aponta para uma área que existe');
    const x = h.te || h.ef;
    if (x && x.d) assert.match(x.d, /^\d+(?:d\d+)?(?:[+-]\d+(?:d\d+)?)*$/, f.nome + ': ' + h.n + ' → ' + x.d);
    if (x && x.cd != null) assert.ok(x.cd >= 1 && x.cd <= 99, f.nome + ': ' + h.n + ' CD ' + x.cd);
  });
  //  e o mapa entende todas elas (owlbear/logica.js)
  const O = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  for (const f of fichas) {
    //  o mapa desenha até 300 m: a de 500 m (o Cemitério Vivo) só se resolve pelo Grifos
    const cabem = f.areas.filter(a => Number((/(\d+(?:\.\d+)?)m/.exec(a.a) || [])[1] || 0) <= 300), c = O.limparCatalogo(j(f.areas));
    assert.equal(c.length, Math.min(cabem.length, O.MAX_CATALOGO), f.nome + ': o mapa recusou uma área');
    c.forEach(a => assert.ok(O.areaDoPedido(a), f.nome + ': ' + a.n));
  }
});

test('🎯 o que o texto diz de quem falha e de quem passa: dano, condição, tempo e PM', () => {
  const { te } = leitor();
  const so = (o, ...k) => Object.fromEntries(k.filter(x => o && o[x] !== undefined).map(x => [x, o[x]]));
  let t = te('Quem está num cone de 12m sofre 12d12 pontos de dano de fogo e fica em chamas (Ref CD 32 reduz o dano à metade e evita a condição).');
  assert.deepEqual(so(t, 's', 'cd', 'c', 'd', 'ti', 'co', 'cp'), { s: 'reflexos', cd: 32, c: 'metade', d: '12d12', ti: 'fogo', co: 'Em Chamas' });
  t = te('Inimigos em alcance curto ficam apavorados por 1 rodada (Von CD 20 reduz para abalado por 1d4 rodadas).');
  assert.deepEqual(so(t, 'co', 'cs', 'cp', 'cps'), { co: 'Apavorado', cs: [{ c: 'Apavorado', t: '1' }], cp: 'Abalado', cps: [{ c: 'Abalado', t: '1d4' }] }, 'quem passa também sofre um pouco');
  t = te('As criaturas do cone ficam debilitadas e esmorecidas até o fim da cena e pasmas por 1 rodada (Von CD 30 evita a condição pasmo e reduz as demais para 1 rodada).');
  assert.deepEqual(so(t, 'co', 'cs', 'cp', 'cps'), { co: 'Debilitado, Esmorecido e Pasmo', cs: [{ c: 'Debilitado' }, { c: 'Esmorecido', t: 'cena' }, { c: 'Pasmo', t: '1' }],
    cp: 'Debilitado e Esmorecido', cps: [{ c: 'Debilitado', t: '1' }, { c: 'Esmorecido', t: '1' }] });
  t = te('A vítima sofre 10d6 pontos de dano de trevas (Fort CD 33 reduz para 3d12).');
  assert.deepEqual(so(t, 'd', 'ti', 'dp'), { d: '10d6', ti: 'trevas', dp: '3d12' }, 'o outro número de quem passa');
  //  as três do livro que só dizem o teste (o efeito está no quadro comum)
  assert.deepEqual(so(te('Vontade CD 31 evita (veja quadro ao lado).', 'Aura Aterradora'), 'cd', 'co', 'ate4'), { cd: 31, co: 'Abalado', ate4: 'Apavorado' });
  assert.deepEqual(so(te('Fortitude CD 15 evita.', 'Mau Cheiro'), 'cd', 'co'), { cd: 15, co: 'Enjoado' });
  assert.deepEqual(so(te('1d6 PM (Von CD 17 evita).', 'Insanidade da Tormenta'), 'cd', 'pmx'), { cd: 17, pmx: '1d6' });
  assert.equal(te('O vulto ataca a mente dela (Fort CD 20 reduz à metade): 6d6 pontos de dano de trevas, e isso não o deixa sangrando.').co, undefined, '"não deixa sangrando" não põe Sangrando');
});

test('🎯 o dano, a área e os alvos, sem confundir o que é de outro', () => {
  const { L } = leitor();
  const d = t => j(L.danoDoTexto(t));
  assert.deepEqual(d('Os aliados curam 6d8+6 pontos de vida.'), { cu: '6d8+6' });
  assert.deepEqual(d('A vítima sofre 2d6+16 pontos de dano de impacto, mais 2d10+16 pontos de dano de perfuração.'),
    { d: '2d6+16+2d10+16', ti: 'impacto', p: [{ d: '2d6+16', ti: 'impacto' }, { d: '2d10+16', ti: 'perfuração' }] });
  assert.deepEqual(d('os ataques dela causam +2d6 pontos de dano'), {}, 'bônus no ataque não é dano da habilidade');
  assert.deepEqual(d('recebe RD 5 e 20 PV temporários'), {});
  const a = t => { const x = j(L.areaDoTexto('X', t)); return x ? [x.a, x.al, x.bo || 0] : null; };
  assert.deepEqual(a('Quem está em um raio de 6m sofre'), ['esfera com 6m de raio', 'pessoal', 0]);
  assert.deepEqual(a('enche um cubo de 9m em alcance médio'), ['quadrado de 9m de lado', 'médio', 0]);
  assert.deepEqual(a('Criaturas adjacentes sofrem 2d6'), ['esfera com 1.5m de raio centrada em você', 'pessoal', 1], 'a borda da criatura, não o meio');
  assert.equal(a('Uma criatura em alcance curto fica cega'), null, 'um alvo só não é área');
  assert.deepEqual(j(L.alvosDoTexto('Uma criatura em alcance curto fica cega')), { n: 1, m: 9 });
});

// ═══ AS CONTAS DA JANELA (js/mira-criatura.js) ════════════════════
function puro() {
  const window = {};
  vm.runInContext(ler('mira-criatura.js'), vm.createContext({ window, console }));
  return window.GA_MiraCriatura._puro;
}
const te = x => ({ te: Object.assign({ s: 'reflexos', cd: 25, c: '', r: '' }, x) });

test('🎯 quem falha e quem passa: a metade, o "evita", o outro número e só a condição', () => {
  const P = puro(), rep = (h, r, nv) => j(P.repartir(P.efeitoDe(h), Object.assign({ dano: 0, pm: 0, dp: 0 }, r), nv));
  assert.deepEqual(rep(te({ c: 'metade', r: 'reduz à metade e evita a condição', d: '8d6', ti: 'fogo', co: 'Em Chamas' }), { dano: 29 }),
    { falha: { dano: 29, tipoDano: 'fogo', condicao: 'Em Chamas' }, passa: { dano: 14, tipoDano: 'fogo' } }, 'a metade é para baixo e sem a condição');
  assert.deepEqual(rep(te({ c: 'evita', r: 'evita', d: '4d6', ti: 'frio', co: 'Caído' }), { dano: 12 }), { falha: { dano: 12, tipoDano: 'frio', condicao: 'Caído' }, passa: {} });
  assert.deepEqual(rep(te({ c: 'evita', r: 'evita a condição', d: '4d6', ti: 'frio', co: 'Caído' }), { dano: 12 }), { falha: { dano: 12, tipoDano: 'frio', condicao: 'Caído' }, passa: { dano: 12, tipoDano: 'frio' } }, '"evita a condição": o dano fica inteiro');
  assert.deepEqual(rep(te({ r: 'reduz para 3d12', d: '10d6', ti: 'trevas', dp: '3d12' }), { dano: 35, dp: 18 }), { falha: { dano: 35, tipoDano: 'trevas' }, passa: { dano: 18, tipoDano: 'trevas' } });
  assert.deepEqual(rep(te({ r: 'reduz a duração para 1 rodada', d: '1d12', ti: 'perda de vida' }), { dano: 7 }).passa, { dano: 7, tipoDano: 'perda de vida' }, 'o teste que só encurta a duração não mexe no dano');
  assert.deepEqual(rep(te({ r: 'reduz para abalado', co: 'Apavorado', cp: 'Abalado' }), {}), { falha: { condicao: 'Apavorado' }, passa: { condicao: 'Abalado' } });
  assert.deepEqual(rep(te({ c: 'evita', r: 'evita', pmx: '1d6' }), { pm: 4 }), { falha: { pm: 4 }, passa: {} });
  //  a Aura Aterradora: até o 4º nível, apavorado; acima, abalado
  const aura = te({ s: 'vontade', c: 'evita', r: 'evita', co: 'Abalado', ate4: 'Apavorado' });
  assert.deepEqual([rep(aura, {}, 4).falha.condicao, rep(aura, {}, 5).falha.condicao, rep(aura, {}).falha.condicao], ['Apavorado', 'Abalado', 'Abalado']);
  assert.equal(rep({ ef: { d: '2d6', ti: 'ácido' } }, { dano: 8 }).passa, null, 'sem teste não há quem passe');
});

test('🎯 o resumo da janela diz tudo numa linha', () => {
  const P = puro(), r = h => P.resumo(P.efeitoDe(h));
  assert.equal(r(te({ c: 'metade', r: 'reduz à metade', d: '4d6', ti: 'perfuração', co: 'Sangrando' })), '4d6 de perfuração · Sangrando · Reflexos CD 25 reduz à metade');
  assert.equal(r({ ef: { d: '2d12', ti: 'perda de vida' } }), 'perda de 2d12 de vida');
  assert.equal(r({ ef: { d: '2d6+16+2d10+16', ti: 'impacto', p: [{ d: '2d6+16', ti: 'impacto' }, { d: '2d10+16', ti: 'perfuração' }] } }), '2d6+16 de impacto + 2d10+16 de perfuração');
  assert.equal(r({ ef: { cu: '3d8+3' } }), 'cura 3d8+3 PV');
  assert.equal(r(te({ s: 'vontade', cd: null, c: 'evita', r: 'evita', pmx: '1d6' })), 'perda de 1d6 PM · Vontade CD ? evita');
  assert.equal(r({ ar: 'h1' }), '', 'a área sem efeito lido: o texto fala por ela');
});

test('🎯 quem pode ser pego: a luta primeiro, jogadores antes, sem ela mesma nem quem caiu, ninguém duas vezes', () => {
  const P = puro(), cria = { c1: { id: 'c1', nome: 'Dragão' }, c2: { id: 'c2', nome: 'Goblin' }, c3: { id: 'c3', nome: 'Ogro', morto: true } };
  const l = j(P.alvos({ eu: 'c1', cria: id => cria[id] || null,
    combatentes: [{ id: 'l1', nome: 'Goblin 1', criaturaId: 'c2' }, { id: 'l2', nome: 'Aria', fichaId: 'f1' }, { id: 'l3', nome: 'Dragão', criaturaId: 'c1' }, { id: 'l4', nome: 'Ogro', criaturaId: 'c3' }, { id: 'l5', nome: 'Borin', fichaId: 'f2', morto: true }],
    fichas: [{ id: 'f1', nome: 'Aria', dono: 'ana' }, { id: 'f2', nome: 'Borin' }], grupo: [{ id: 'f1', nome: 'Aria' }, { id: 'f3', nome: 'Cora' }], painel: [cria.c1, cria.c2] }));
  assert.deepEqual(l.map(x => [x.k, x.nome, x.linha]), [['f:f1', 'Aria', 'l2'], ['f:f3', 'Cora', ''], ['c:c2', 'Goblin 1', 'l1']]);
});

test('🎯 quem já vem marcado: na área, os do outro lado; no alvo único, o do ⚔; na cura, os aliados', () => {
  const P = puro(), ls = [{ k: 'f:a', t: 'f' }, { k: 'f:b', t: 'f' }, { k: 'c:x', t: 'c' }];
  const m = (h, alvo, l) => j(P.marcados(h, P.efeitoDe(h), l || ls, alvo));
  assert.deepEqual(m({ ar: 'h1', te: { s: 'reflexos', cd: 20, d: '6d6' } }), ['f:a', 'f:b'], 'área: todos os jogadores, e o mestre desmarca');
  assert.deepEqual(m({ ar: 'h1', es: 1, te: { s: 'vontade', cd: 20, co: 'Pasmo' } }), [], 'um alvo entre dois: o mestre escolhe');
  assert.deepEqual(m({ ar: 'h1', es: 1, te: { s: 'vontade', cd: 20, co: 'Pasmo' } }, 'f:b'), ['f:b'], 'o alvo que já estava no ⚔');
  assert.deepEqual(m({ ar: 'h1', es: 3, te: { s: 'vontade', cd: 20, co: 'Pasmo' } }), ['f:a', 'f:b'], 'cabem todos em "até 3"');
  assert.deepEqual(m({ ar: 'h1', ef: { cu: '2d8', lq: 'aliados' } }), ['c:x']);
  assert.deepEqual(m({ te: { s: 'fortitude', cd: 18, co: 'Doente' } }, '', [{ k: 'f:a', t: 'f' }]), ['f:a'], 'um só na luta: é ele');
});

//  o leitor dos bônus mora no painel da vez (js/vez-criatura.js) e lê com o da ficha
function bonus() {
  const window = { GA_esc: s => String(s ?? '') }; window.window = window;
  const ctx = vm.createContext({ window, console, localStorage: { getItem: () => null }, document: { readyState: 'complete', addEventListener() {} } });
  for (const f of ['ficha-data.js', 'vez-criatura.js', 'mira-criatura.js']) vm.runInContext(ler(f), ctx, { filename: f });
  return { b: (t, m, x) => j(window.GA_VezCriatura.bonusDaHabilidade(Object.assign({ n: 'X', t, m }, x))), M: window.GA_MiraCriatura };
}
test('✨ a habilidade que só mexe em números: os dois lados, o prazo e quem entra', () => {
  const { b, M } = bonus();
  assert.deepEqual(b('A sacerdotisa e seus aliados em alcance curto recebem +3 em testes de perícia e rolagens de dano, e todos os seus inimigos em alcance curto sofrem -3 em testes de perícia e rolagens de dano.', 'Padrão, 6 PM, sustentada'),
    { bonus: '+3 em testes de perícia e rolagens de dano', contra: '−3 em testes de perícia e rolagens de dano', du: 'sustentada', eu: true });
  assert.deepEqual(b('Criaturas escolhidas em alcance curto sofrem -2 em testes de ataque e rolagens de dano até o fim da cena.'), { bonus: '', contra: '−2 em testes de ataque e rolagens de dano', du: 'cena', eu: false });
  assert.equal(b('Outros orcs sob comando do chefe em um raio de 30m recebem +2 na Defesa, em testes de perícia e em rolagens de dano.').bonus, '+2 na Defesa · +2 em testes de perícia · +2 em rolagens de dano', 'o número vale para cada item da lista');
  assert.equal(b('Os aliados adjacentes recebem redução de dano 5.').bonus, 'redução de dano 5');
  assert.equal(b('Criaturas à escolha dela em alcance curto recebem +1 em testes de ataque e de resistência até o fim da cena.').bonus, '+1 em testes de ataque e testes de resistência');
  assert.equal(b('As criaturas na área sofrem -5 em testes de perícia (Von CD 20 evita).', '', { te: { s: 'vontade', cd: 20 } }), null, 'com teste, quem decide é o teste');
  assert.equal(b('O ogro sofre -5 em testes de Intuição.'), null, 'a penalidade dele mesmo não é de ninguém');
  assert.equal(M.miravel({ n: 'Falange', t: 'Enquanto adjacentes, os participantes da falange recebem +2 na Defesa.' }), true, 'sem área, mas dá para escolher quem');
  assert.equal(M.miravel({ n: 'Faro', t: 'Sente cheiros de longe.' }), false);
  //  o quadro comum do grupo repete o nome, sem a CD: só a da própria ficha tem botão
  const habs = [{ n: 'Aura Aterradora', te: { s: 'vontade', cd: 31 } }, { n: 'Sopro', te: { s: 'reflexos', cd: 32 } }, { n: 'Aura Aterradora', te: { s: 'vontade', cd: null } }, { n: 'Sopro', mg: true, te: { s: 'reflexos', cd: 20 } }];
  assert.deepEqual(habs.map((h, i) => M.repetida(habs, i)), [false, false, true, false], 'a magia de mesmo nome é outra lista');
});
test('✨ quem vem marcado quando há bônus: os aliados, os inimigos ou os dois; e a que luta com o grupo', () => {
  const P = puro(), ls = [{ k: 'f:a', t: 'f' }, { k: 'f:b', t: 'f' }, { k: 'c:x', t: 'c' }];
  const m = (b, pj, h) => { const x = Object.assign({ ar: 'h1' }, h); return j(P.marcados(x, P.efeitoDe(x), ls, '', b, pj)); };
  assert.deepEqual(m({ bonus: '+2' }), ['c:x'], 'as Ordens: as outras criaturas');
  assert.deepEqual(m({ bonus: '+2' }, true), ['f:a', 'f:b'], 'o capelão que anda com o grupo: os jogadores');
  assert.deepEqual(m({ contra: '−1' }), ['f:a', 'f:b']);
  assert.deepEqual(m({ contra: '−1' }, true), ['c:x']);
  assert.deepEqual(m({ bonus: '+2', contra: '−2' }), ['f:a', 'f:b', 'c:x'], 'a Oração pega os dois lados');
  assert.deepEqual(m(null, true, { te: { s: 'reflexos', cd: 20, d: '6d6' } }), ['c:x'], 'o dano de quem luta com o grupo: as criaturas');
  assert.deepEqual([P.ladoDe(ls[0]), P.ladoDe(ls[2]), P.ladoDe(ls[0], true)], ['inimigo', 'aliado', 'aliado']);
  assert.equal(P.resumo(P.efeitoDe({}), { bonus: '+3 na Defesa', contra: '−3 na Defesa', du: 'sustentada' }), 'aliados: +3 na Defesa · inimigos: −3 na Defesa · sustentada');
  assert.equal(P.resumo(P.efeitoDe({}), { contra: '−1 em testes de ataque', du: '' }), '−1 em testes de ataque · até o fim da cena', 'sem prazo, sai no fim do combate');
  assert.equal(P.resumo(P.efeitoDe({}), { bonus: '+5', du: '1 rodada' }), 'aliados: +5 · por 1 rodada');
});
test('✨ o 🔆 em vários de uma vez: cada um do seu lado, a criatura pelo id do card', () => {
  const grav = {}, window = { GA_esc: s => String(s ?? ''), GA_Mesa: { aoMudar() {}, db: () => null }, GA_guardar(k, v) { grav[k] = v; return true; } };
  vm.runInContext(ler('efeitos-area.js'), vm.createContext({ window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, localStorage: { getItem: () => null },
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null } }));
  const E = window.GA_EfeitosArea;
  const id = E.lancarEmVarios({ nome: 'Oração', bonus: '+3 em testes de perícia', contra: '−3 em testes de perícia', duracao: 'sustentada', magia: 'Oração', de: 'Sacerdotisa' },
    [{ rel: 'inimigo', nome: 'Aria', fichaId: 'f1', uid: 'ana' }, { rel: 'aliado', nome: 'Orc', criaturaId: 'c9' }, { rel: 'fora', nome: 'x', fichaId: 'f2' }, { rel: 'aliado', nome: 'sem id' }]);
  assert.match(id, /^eaf/, 'o prefixo que sai no fim do combate');
  const ef = j(E.ativos())[id];
  //  (17/12/2026) a linha escrita à mão na Iniciativa (sem ficha nem card) entra pelo nome
  assert.deepEqual(ef.alvos, { f_f1: { rel: 'inimigo', nome: 'Aria', fichaId: 'f1', uid: 'ana' }, c_c9: { rel: 'aliado', nome: 'Orc', fichaId: '', uid: '', criaturaId: 'c9' },
    n_sem_id: { rel: 'aliado', nome: 'sem id', fichaId: '', uid: '' } });
  assert.deepEqual([ef.bonus, ef.contrario, ef.magia, ef.de], ['+3 em testes de perícia', '−3 em testes de perícia', 'Oração', 'Sacerdotisa']);
  assert.equal(E.lancarEmVarios({ nome: 'x' }, []), '', 'sem ninguém, não nasce');
});

test('🗡 a criatura pega vai à fila: o dano, a resistência e a condição na língua dela', () => {
  const P = puro(), cr = { id: 'c1', nome: 'Dragão' };
  const fila = (h, r) => { const e = P.efeitoDe(h), x = Object.assign({ dano: 0, pm: 0, dp: 0, partes: null }, r); return j(P.atqDaFila('Sopro', cr, e, x, P.repartir(e, x))); };
  assert.deepEqual(fila(te({ c: 'metade', r: 'reduz à metade', d: '8d6', ti: 'fogo', co: 'Em Chamas' }), { dano: 30 }),
    { k: 'mag', a: 'Sopro', f: 'c1', fn: 'Dragão', t: 30, td: 'fogo', rs: 'ref', cd: 25, ef: 'metade', co: 'Em Chamas' });
  assert.deepEqual(fila(te({ s: 'vontade', r: 'reduz para abalado', co: 'Apavorado', cp: 'Abalado' }), {}), { k: 'mag', a: 'Sopro', f: 'c1', fn: 'Dragão', sd: 1, t: 0, rs: 'von', cd: 25, ef: 'parcial', cp: 'Abalado', co: 'Apavorado' });
  const v = fila(te({ s: 'fortitude', r: 'reduz a duração para 1 rodada', d: '1d12', ti: 'perda de vida' }), { dano: 7 });
  assert.deepEqual([v.td, v.ef, v.tp], ['perda', 'parcial', 7], 'a perda de vida não tem RD, e quem passa sofre igual (só dura menos)');
  assert.deepEqual(fila(te({ r: 'reduz para 3d12', d: '10d6', ti: 'trevas', dp: '3d12' }), { dano: 35, dp: 18 }).tp, 18);
  assert.deepEqual(fila({ ef: { d: '2d6+1d8', ti: 'corte', p: [{ d: '2d6', ti: 'corte' }, { d: '1d8', ti: 'frio' }] } }, { dano: 12, partes: [{ t: 8, ti: 'corte' }, { t: 4, ti: 'frio' }] }).p, [{ t: 8, td: 'corte' }, { t: 4, td: 'frio' }]);
});

test('🗡 a fila: a metade em partes, a perda de vida sem RD e a condição de quem passa', () => {
  const window = {};
  vm.runInContext(ler('ataques-alvo.js'), vm.createContext({ window, console }));
  const A = window.GA_AtaquesAlvo._puro, D = t => A.lerDefesas(t);
  assert.deepEqual(j(A.metadeDasPartes([{ t: 9, td: 'corte' }, { t: 6, td: 'fogo' }])), [{ t: 4, td: 'corte' }, { t: 3, td: 'fogo' }], '15 vira 7');
  assert.deepEqual(j(A.metadeDasPartes([{ t: 9, td: 'corte' }, { t: 7, td: 'fogo' }])), [{ t: 5, td: 'corte' }, { t: 3, td: 'fogo' }], '16 vira 8: o que sobrou dos dois arredondamentos volta');
  assert.equal(A.danoUm(12, 'perda de vida', D('redução de dano 10'), {}).v, 12, 'RD nenhuma reduz');
  assert.equal(A.danoUm(12, 'perda de PV', D('redução de dano 10'), {}).v, 12);
  assert.equal(A.condDoGolpe({ co: 'Apavorado', cp: 'Abalado' }, { s: 'passou' }), 'Abalado');
  assert.equal(A.condDoGolpe({ co: 'Apavorado', cp: 'Abalado' }, { s: 'falhou' }), 'Apavorado');
  assert.equal(A.condDoGolpe({ co: 'Apavorado' }, { s: 'passou' }), 'Apavorado', 'sem a de quem passa, o botão continua o de sempre');
});

test('📜 o log guarda o que a fila precisa: o dano e a condição de quem passa', () => {
  const window = { GA_esc: s => String(s ?? ''), GA_Mesa: { aoMudar() {}, db: () => null } };
  const fonte = ler('rolagens.js').replace('window.GA_Rolagens = {', 'window.__atq = limparAtq; window.GA_Rolagens = {');
  vm.runInContext(fonte, vm.createContext({ window, console, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} },
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelector: () => null, documentElement: { classList: { toggle() {} } } } }));
  const a = j(window.__atq({ k: 'mag', a: 'Sopro', f: 'c1', fn: 'Dragão', t: 35, td: 'trevas', rs: 'fort', cd: 33, ef: 'parcial', tp: 18, cp: 'Abalado', co: 'Apavorado' }));
  assert.deepEqual([a.tp, a.cp, a.co, a.ef], [18, 'Abalado', 'Apavorado', 'parcial']);
  assert.equal(j(window.__atq({ k: 'mag', t: 3, tp: 'x', cp: '' })).tp, undefined);
});

// ═══ O TESTE COM CONSEQUÊNCIA (js/disparos.js) ════════════════════
function disparos(mestre) {
  let aoMesa = null;
  const escritas = [];
  const db = { ref: p => ({ on(ev, cb) { cb({ val: () => null }); return cb; }, off() {}, set(v) { escritas.push([p, j(v)]); return Promise.resolve(); }, update(v) { escritas.push([p, j(v)]); return Promise.resolve(); } }) };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, addEventListener() {}, appendChild() {}, insertBefore() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {} });
  const window = { GA_esc: s => String(s ?? ''), GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db } };
  vm.runInNewContext(ler('disparos.js'), { window, console, setTimeout: () => 1, clearTimeout() {},
    document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: el() } });
  aoMesa({ mesaId: 'm', souMembro: true, transmite: mestre, escreve: true, usuario: { uid: 'mestre', displayName: 'Hadson' } });
  return { D: window.GA_Disparos, escritas };
}
test('🎯 pedirTeste: o jogador recebe a CD, o que acontece se falhar e se passar; só o mestre pede', () => {
  const M = disparos(true), f = { id: 'f1', dono: 'ana', nome: 'Aria' };
  const r = M.D.pedirTeste(f, { teste: 'vontade', cd: 31, porQue: 'Insanidade (Horror)', lote: 'mc1', falha: { dano: 12, tipoDano: 'psíquico', condicao: 'Confuso', pm: 4 }, passa: { condicao: 'Abalado' } });
  assert.equal(r.txt, 'Vontade CD 31');
  const [p, d] = M.escritas.at(-1);
  assert.match(p, /^mesas\/m\/disparos\/ana\/d/);
  assert.deepEqual([d.tipo, d.fichaId, d.cd, d.lote, d.alvo.chave], ['rolagem', 'f1', 31, 'mc1', 'vontade']);
  assert.deepEqual([d.seFalhar, d.sePassar], [{ dano: 12, tipoDano: 'psíquico', condicao: 'Confuso', pm: 4 }, { condicao: 'Abalado' }]);
  assert.equal(d.motivo, 'Insanidade (Horror) — falhou: 12 de dano de psíquico e Confuso e −4 PM · passou: Abalado');
  assert.equal(M.D.pedirTeste(f, { teste: 'carisma', cd: 10 }), null, 'só as três resistências');
  assert.equal(M.D.pedirTeste({ id: 'f1', nome: 'sem dono' }, { teste: 'vontade', cd: 10 }), null);
  assert.equal(disparos(false).D.pedirTeste(f, { teste: 'vontade', cd: 10 }), null, 'jogador não pede teste a ninguém');
  //  e a ficha dele aplica: o PM que a habilidade tira sai junto
  const ac = j(M.D._dano.acaoDoTeste({ tipo: 'rolagem', cd: 31, alvo: { rotulo: 'Vontade' }, resposta: { total: 10, d20: 5 }, seFalhar: { condicao: 'Confuso', pm: 4 }, porQue: 'x' }));
  assert.deepEqual([ac.condicao, ac.gastaPm], ['Confuso', 4]);
});

// ═══ O OWLBEAR: ALVOS À ESCOLHA E O ALCANCE PELA BORDA ════════════
test('🦉 no mapa: a habilidade de até N alvos mostra o alcance e deixa o mestre marcar', async () => {
  const O = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  const x = O.limparCatalogo([{ i: 'h2', n: 'Raio', a: 'esfera com 9m de raio centrada em você', al: 'pessoal', bo: 1, es: 3, d: '4d6', ti: 'frio', r: 'Reflexos reduz à metade', cd: 20 }])[0];
  assert.deepEqual([x.bo, x.es], [1, 3]);
  assert.equal(O.limparPedidoArea(Object.assign({}, x, { es: 99 })).es, 20, 'no máximo 20');
  assert.equal(O.limparPedidoArea(Object.assign({}, x, { es: 'todos' })).es, undefined);
  const p = O.areaDoPedido(x);
  assert.equal(p.hora.quem, 'escolhe');
  assert.match(O.detalhesDaMira(x), /^até 3 alvos a até 9 m · 4d6 frio · Reflexos CD 20/);
  const um = [{ rel: 'inimigo' }, { rel: 'aliado' }], dois = [{ rel: 'inimigo' }, { rel: 'inimigo' }];
  assert.equal(O.pegaNaHora('inimigo', 'escolhe', p.hora, um), true, 'um adversário só: não há escolha a fazer');
  assert.equal(O.pegaNaHora('aliado', 'escolhe', p.hora, um), false);
  assert.equal(O.pegaNaHora('inimigo', 'escolhe', p.hora, dois), false, 'dois: o mestre marca');
  assert.equal(O.pegaNaHora('aliado', 'escolhe', { cura: '2d8' }, um), true, 'a cura olha o outro lado');
});
