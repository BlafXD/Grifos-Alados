// 🌀 A CONDIÇÃO DA ÁREA DO PODER (16/12/2026, ideia 53). Pedido dele: "eu quero
// tudo automático e fácil só de aplicar". As magias já levavam ao mapa a
// condição de quem falha (`co`); os poderes com área, não: o mestre punha à mão
// o Vulnerável do Brado Assustador, o Abalado da Aura de Medo, o Em Chamas do
// Bafo de Dragão… Agora o texto do livro diz qual, e o Owlbear põe em quem falha.
//
// O que estes testes seguram:
//   1. as nove áreas de poder que põem condição, cada uma com a condição da
//      lista, a resistência que livra e o «só inimigos» quando a frase diz;
//   2. a Fúria Aterrorizante NÃO leva: o teste só encurta («reduz para 1
//      rodada»), e o mapa só põe em quem falha;
//   3. o «você fica» é de quem usa (nunca da área); a «metade» sem «evita» também fica de fora;
//   4. o Faro (minotauro, gnoll, minauro) e os Sentidos Selvagens (velocis,
//      voracis) deixaram de ser uma esfera de 9 m sem efeito;
//   5. a CD da Aura de Medo é a do Carisma, e o pedido chega ao Owlbear com a
//      condição e o lado.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const json = v => JSON.parse(JSON.stringify(v));
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function ficha(extra) {
  const window = { GA_esc: s => String(s ?? ''), GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 } };
  window.window = window;
  const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    insertAdjacentHTML() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {} });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, createElement: el,
    body: el(), documentElement: el(), activeElement: null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  for (const a of ['condicoes-data.js', 'ficha-data.js', 'habilidades-classe-data.js', 'poderes-data.js', 'poderes-classe-data.js', 'poderes-raca-origem-data.js',
    'poderes-auto-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { areaDoTextoDePoder, areasDosPoderes, condDaAreaDoPoder }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir(Object.assign({ id: 'x', nome: 'Teste', classes: [{ classe: 'bardo', nivel: 6 }],
    atributos: { for: 0, des: 1, con: 2, int: 0, sab: 1, car: 4 }, auto: { ver: 4 } }, extra || {}));
  return { t: window.__t, f: window.GA_Ficha.minhasFichas()[0], w: window };
}
//  o texto do poder como a ficha lê (a raça: um parágrafo, um poder)
function texto(w, id, para) {
  const p = [].concat(...['GA_PODERES', 'GA_PODERES_CLASSE', 'GA_PODERES_RACA', 'GA_PODERES_ORIGEM'].map(k => w[k] || [])).find(x => x.id === id);
  assert.ok(p, id + ' existe');
  if (!para) return { p, nome: p.nome, t: [].concat(p.texto).join(' ') };
  const m = [].concat(p.texto).map(t => /^([^.]{2,40})\.\s+(.*)$/.exec(String(t))).find(m => m && m[1] === para);
  assert.ok(m, id + ' › ' + para);
  return { p, nome: m[1], t: m[2] };
}

test('🌀 53: as nove áreas de poder que põem condição levam a condição ao mapa (e o «só inimigos» quando o livro diz)', () => {
  const { t, w } = ficha();
  const C = w.GA_CONDICOES.LISTA.map(c => c.nome);
  const casos = [
    ['aura-de-medo', '', 'Abalado', 'inimigos', /^Vontade CD Car evita$/, 't20 132'],
    ['fragrancia-de-rosas', '', 'Pasmo', '', /^Fortitude CD Car evita$/, 'herois 88'],
    ['raca-trog', 'Mau Cheiro', 'Enjoado', '', /^Fortitude CD Con evita$/, 't20 31'],
    ['dist-conclave-icar-a-bandeira-preta', '', 'Abalado', 'inimigos', /evita/, 'herois 135'],
    ['dist-bebado-bafo-de-dragao', '', 'Em Chamas', '', /^Reflexos CD Con/, 'herois 186'],
    ['dist-cav-khalmyr-manto-da-justica', '', 'Enjoado', 'inimigos', /evita/, 'deuses 78'],
    ['barbaro--brado-assustador', '', 'Vulnerável', 'inimigos', null, 't20 41'],
    ['druida--transformacao-repugnante', '', 'Alquebrado e Frustrado', 'inimigos', /metade e evita/, 'herois 67'],
    ['paladino--fulgor-divino', '', 'Ofuscado', 'inimigos', null, 't20 83'],
  ];
  for (const [id, para, co, lq, r, pag] of casos) {
    const x = texto(w, id, para), o = t.areaDoTextoDePoder(x.nome, x.t);
    assert.ok(o, id + ' é área');
    assert.equal(o.co, co, id);
    assert.equal(o.lq || '', lq, id + ' (lado)');
    if (r) assert.match(o.r, r, id + ' (resistência)'); else assert.equal(o.r, undefined, id + ' (sem teste: pega todos)');
    if (!para) assert.equal(x.p.livro + ' ' + x.p.pagina, pag, id + ' (página)');
    co.split(' e ').forEach(n => assert.ok(C.includes(n), n + ' é condição da lista'));
  }
});

test('🌀 53: a Fúria Aterrorizante não leva a condição — o teste só encurta, e quem passa também fica abalado', () => {
  const { t, w } = ficha();
  const x = texto(w, 'furia-aterrorizante'), o = t.areaDoTextoDePoder(x.nome, x.t);
  assert.ok(o, 'continua área');
  assert.match(o.r, /reduz para 1 rodada/);
  assert.equal(o.co, undefined);
});

test('🌀 53: o «você fica» é de quem usa; a «metade» que não diz «evita» também fica de fora', () => {
  const { t } = ficha();
  assert.equal(t.condDaAreaDoPoder('Inimigos em alcance curto sofrem 2d6 pontos de dano. Depois, você fica fatigado.', ''), null);
  assert.equal(t.condDaAreaDoPoder('Contra inimigos que não possa ver, você não fica desprevenido.', ''), null);
  assert.equal(t.condDaAreaDoPoder('Criaturas na área sofrem 4d6 pontos de dano e ficam caídas.', 'Reflexos reduz à metade'), null);
  assert.deepEqual(json(t.condDaAreaDoPoder('Criaturas na área sofrem 4d6 pontos de dano e ficam caídas.', 'Reflexos reduz à metade e evita a condição')), { co: 'Caído', inimigos: false });
  assert.deepEqual(json(t.condDaAreaDoPoder('Os inimigos ficam vulneráveis por 1d4 rodadas e caídas.', '')), { co: 'Vulnerável e Caído', inimigos: true }, 'a segunda depois da duração');
  //  sem a lista de condições (outra página), não inventa
  const s = ficha();
  s.w.GA_CONDICOES = null;
  assert.equal(s.t.condDaAreaDoPoder('Os inimigos ficam abalados.', ''), null);
});

test('🌀 53: o Faro e os Sentidos Selvagens não são área (eram uma esfera de 9 m sem efeito no Owlbear)', () => {
  const { t, w } = ficha();
  for (const [id, para] of [['raca-minotauro', 'Faro'], ['raca-gnoll', 'Faro'], ['raca-minauro', 'Faro'], ['raca-velocis', 'Sentidos Selvagens'], ['raca-voracis', 'Sentidos Selvagens']]) {
    const x = texto(w, id, para);
    assert.equal(t.areaDoTextoDePoder(x.nome, x.t), null, id + ' › ' + para);
  }
  //  na ficha do minotauro (bardo: a Inspiração é área de verdade), nada sobra da raça
  const m = ficha({ poderes: [{ id: 'r1', pid: 'raca-minotauro', nome: 'Minotauro', grupo: 'raca-hab', texto: [] }] });
  assert.deepEqual(json(m.t.areasDosPoderes(m.f).map(x => x.area.n)), ['Inspiração']);
  //  e a área de verdade com «inimigos em alcance curto» continua (Brado Assustador)
  const b = texto(w, 'barbaro--brado-assustador');
  assert.ok(t.areaDoTextoDePoder(b.nome, b.t));
});

test('🌀 53: a Aura de Medo na ficha — CD do Carisma, e o pedido chega ao Owlbear com a condição e o lado', async () => {
  const { t, f } = ficha({ poderes: [{ id: 'am', pid: 'aura-de-medo', nome: 'Aura de Medo', grupo: 'geral', texto: [] }] });
  const a = t.areasDosPoderes(f).find(x => x.area.n === 'Aura de Medo');
  assert.ok(a);
  assert.equal(a.area.cd, 10 + 3 + 4, '10 + metade do 6º nível + Car 4');
  assert.equal(a.area.r, 'Vontade evita');
  assert.equal(a.area.co, 'Abalado');
  assert.equal(a.area.lq, 'inimigos');
  const L = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  const p = L.areaDoPedido(json(a.area));
  assert.equal(p.hora.cond, 'Abalado');
  assert.equal(p.hora.teste, 'vontade');
  assert.equal(p.hora.passou, 'nada', 'passar livra da condição');
  assert.equal(p.hora.quem, 'inimigos');
  assert.equal(p.hora.cd, 17);
});

test('⏱ D30: o Manto da Justiça e a Presença de Muralha testam no começo do turno de cada inimigo, não quando a aura cai', async () => {
  const P = ['dist-cav-khalmyr-manto-da-justica', 'cavaleiro--presenca-de-muralha'];
  const { t, f, w } = ficha({ atributos: { for: 0, des: 1, con: 2, int: 0, sab: 3, car: 4 },
    poderes: P.map((pid, i) => ({ id: 'a' + i, pid, nome: w0(pid), grupo: 'geral', texto: [] })) });
  function w0(pid) { return pid.includes('manto') ? 'Manto da Justiça' : 'Presença de Muralha'; }
  const L = await import(pathToFileURL(path.join(raiz, 'owlbear/logica.js')).href);
  const manto = t.areasDosPoderes(f).find(x => x.area.n === 'Manto da Justiça').area;
  assert.equal(manto.cd, 10 + 3 + 3, '10 + metade do 6º nível + Sab 3');
  assert.equal(manto.co, undefined, 'a condição não vai na hora do mapa');
  assert.equal(manto.au, 1, 'a aura anda com quem usa');
  assert.equal(manto.lq, 'inimigos');
  assert.match(manto.bi, /^no começo do turno: Vontade CD 16 evita Enjoado \(1d6 rodadas\); quem passa fica imune por um dia$/);
  assert.equal(manto.ba, 'RD 3', 'você e os aliados: RD igual à Sabedoria');
  const p = L.areaDoPedido(json(manto));
  assert.equal(p.hora, null, 'quando cai no mapa, ninguém testa');
  assert.equal(p.contra, manto.bi, 'o 🔆 nasce com a CD no texto dos inimigos');
  assert.equal(p.bonus, 'RD 3');
  const muralha = t.areasDosPoderes(f).find(x => x.area.n === 'Presença de Muralha').area;
  assert.equal(muralha.cd, 10 + 3 + 4, 'CD do Carisma');
  assert.match(muralha.bi, /Vontade CD 17 evita o deslocamento à metade/);
  assert.equal(muralha.ba, undefined);
  //  a tabela: as duas existem, com a resistência e o «começar o turno» no texto
  const T = w.GA_AURAS_DO_TURNO;
  assert.deepEqual(Object.keys(T).sort(), P.slice().sort());
  for (const pid of P) {
    const s = semAcento(texto(w, pid).t);
    assert.match(s, /comec\w* seus? turnos?/, pid);
    assert.match(s, new RegExp(T[pid].rs), pid);
    assert.equal(texto(w, pid).nome, T[pid].nome);
  }
});
